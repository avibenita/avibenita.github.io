/** @jest-environment node */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
const JSTAT_CANDIDATES = [
  process.env.JSTAT_PATH,
  path.join(ROOT, 'dialogs', 'shared', 'vendor', 'jstat.min.js'),
  'C:/Users/benit/AppData/Local/Temp/jstat-1.9.4.min.js'
].filter(Boolean);

function loadJStatPath() {
  for (let i = 0; i < JSTAT_CANDIDATES.length; i++) {
    if (fs.existsSync(JSTAT_CANDIDATES[i])) return JSTAT_CANDIDATES[i];
  }
  throw new Error('jStat 1.9.4 is required for Shapiro-Wilk validation');
}

function loadRuntime(options) {
  const opts = options || {};
  const sandbox = { console, module: { exports: {} }, exports: {} };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  sandbox.global = sandbox;
  vm.createContext(sandbox);
  if (opts.jStat !== false) {
    sandbox.jStat = require(loadJStatPath());
  }
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'shapiro-wilk.js'), 'utf8'), sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'lilliefors.js'), 'utf8'), sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'cramer-von-mises.js'), 'utf8'), sandbox);
  if (opts.liveMath) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'views', 'univariate', 'uni-live-math.js'), 'utf8'), sandbox);
  }
  if (opts.sharedBattery) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, 'uni-normality-tests.js'), 'utf8'), sandbox);
  }
  return sandbox;
}

const PREFIX = [2, 5, 8, 9, 12, 14, 14, 21, 25, 39, 50, 81];
const PREFIX_REF = {
  3: { W: 1.000000000000000, p: 0.9999999999999933 },
  4: { W: 0.939820168635240, p: 0.6532303277364468 },
  5: { W: 0.985374083123376, p: 0.9611411387882368 },
  6: { W: 0.980458584310377, p: 0.9538143711116238 },
  11: { W: 0.875374676605280, p: 0.0908458586973150 },
  12: { W: 0.814014024067190, p: 0.0135817506844083 }
};

function readSpeed() {
  const csvPath = 'C:/Users/benit/AppData/Local/Temp/statistico-speed.csv';
  if (!fs.existsSync(csvPath)) return null;
  return fs.readFileSync(csvPath, 'utf8')
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .map((line) => Number(line))
    .filter((v) => Number.isFinite(v));
}

function decision(p, alpha) {
  return p >= alpha ? 'Do not reject normality' : 'Reject normality';
}

describe('Shapiro-Wilk AS R94', () => {
  const runtime = loadRuntime({ liveMath: true, sharedBattery: true });
  const sw = runtime.StatisticoShapiroWilk;

  test('prefix fixtures match published R 4.5.0 W and p', () => {
    Object.keys(PREFIX_REF).forEach((nKey) => {
      const n = Number(nKey);
      const result = sw.test(PREFIX.slice(0, n));
      expect(result.available).toBe(true);
      expect(Math.abs(result.statistic - PREFIX_REF[n].W)).toBeLessThanOrEqual(1e-8);
      expect(Math.abs(result.pValue - PREFIX_REF[n].p)).toBeLessThanOrEqual(1e-6);
    });
  });

  test('asymmetric n = 3 case matches R', () => {
    const result = sw.test([2, 5, 9]);
    expect(Math.abs(result.statistic - 0.9932432432432434)).toBeLessThanOrEqual(1e-8);
    expect(Math.abs(result.pValue - 0.8428332015350565)).toBeLessThanOrEqual(1e-6);
  });

  test('sorts a copy and leaves the original vector unchanged', () => {
    const original = [9, 2, 5];
    const snapshot = original.slice();
    sw.test(original);
    expect(original).toEqual(snapshot);
  });

  test('constant, n = 2, and n = 5001 are unavailable', () => {
    expect(sw.test([4, 4, 4, 4]).available).toBe(false);
    expect(sw.test([4, 4, 4, 4]).reason).toBe('constant');
    expect(sw.test([1, 2]).available).toBe(false);
    expect(sw.test([1, 2]).reason).toBe('n');
    const tooLong = Array.from({ length: 5001 }, (_, i) => i);
    expect(sw.test(tooLong).available).toBe(false);
    expect(sw.test(tooLong).reason).toBe('n');
  });

  test('tied data still returns a finite W and p', () => {
    const result = sw.test(PREFIX);
    expect(result.available).toBe(true);
    expect(result.tied).toBe(true);
    expect(Number.isFinite(result.statistic)).toBe(true);
    expect(Number.isFinite(result.pValue)).toBe(true);
  });

  test('clear non-normal sample rejects and is not floored at 1e-6', () => {
    const sample = [1, 1, 1, 1, 1, 1, 1, 1, 1, 50];
    const result = sw.test(sample);
    expect(result.available).toBe(true);
    expect(result.pValue).toBeLessThan(0.05);
    expect(result.pValue).not.toBe(1e-6);
    expect(result.pValue).toBeGreaterThan(0);
    expect(decision(result.pValue, 0.05)).toBe('Reject normality');
  });

  test('location and scale changes leave W and p unchanged', () => {
    const base = sw.test(PREFIX);
    const shifted = sw.test(PREFIX.map((v) => v + 17.5));
    const scaled = sw.test(PREFIX.map((v) => v * -3.2));
    expect(Math.abs(shifted.statistic - base.statistic)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(shifted.pValue - base.pValue)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(scaled.statistic - base.statistic)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(scaled.pValue - base.pValue)).toBeLessThanOrEqual(1e-12);
  });

  test('n = 5000 returns a finite result', () => {
    const values = Array.from({ length: 5000 }, (_, i) => Math.sin(i / 17) + i / 5000);
    const result = sw.test(values);
    expect(result.available).toBe(true);
    expect(result.n).toBe(5000);
    expect(result.statistic).toBeGreaterThan(0);
    expect(result.statistic).toBeLessThanOrEqual(1);
    expect(Number.isFinite(result.pValue)).toBe(true);
  });

  test('decision uses the unrounded p and selected alpha', () => {
    const result = sw.test(PREFIX.slice(0, 12));
    expect(result.pValue).toBeCloseTo(0.0135817506844083, 6);
    expect(decision(result.pValue, 0.05)).toBe('Reject normality');
    expect(decision(result.pValue, 0.01)).toBe('Do not reject normality');
    expect(decision(0.05, 0.05)).toBe('Do not reject normality');
  });

  test('shared battery, live math, and AS R94 agree on the same vector', () => {
    const values = PREFIX.slice();
    const core = sw.test(values);
    const shared = runtime.UniNormalityTests.shapiroWilkTest(values);
    const live = runtime.UniLiveMath.normality(values).shapiro;
    expect(shared.statistic).toBe(core.statistic);
    expect(shared.pValue).toBe(core.pValue);
    expect(live.statistic).toBe(core.statistic);
    expect(live.pValue).toBe(core.pValue);
    expect(runtime.UniNormalityTests.getCritical('sw', 0.05, values.length)).toBeNull();
  });

  test('unavailable Shapiro-Wilk stays out of pass/fail and NSI', () => {
    const tests = runtime.UniNormalityTests.runAll([7, 7, 7, 7], 0.05);
    const swTest = tests.find((t) => t.id === 'sw');
    expect(swTest.available).toBe(false);
    expect(Number.isFinite(swTest.pValue)).toBe(false);
    const counts = runtime.UniNormalityTests.countPassFail(tests, 0.05);
    const finite = tests.filter((t) => Number.isFinite(t.pValue)).length;
    expect(counts.pass + counts.fail).toBe(finite);
    const nsi = runtime.UniNormalityTests.calculateNSI(tests);
    expect(Number.isFinite(nsi)).toBe(true);
  });

  test('two-decimal Speed matches the published R values', () => {
    const full = readSpeed();
    if (!full) {
      throw new Error('Speed CSV is missing');
    }
    expect(full.length).toBe(5000);
    const rounded = full.map((v) => Math.round(v * 100) / 100);
    const result = sw.test(rounded);
    expect(Math.abs(result.statistic - 0.9994587455430066)).toBeLessThanOrEqual(1e-8);
    expect(Math.abs(result.pValue - 0.1575210566833376)).toBeLessThanOrEqual(1e-6);
    expect(decision(result.pValue, 0.05)).toBe('Do not reject normality');
  });

  test('full-precision Speed formula check is recorded separately from R', () => {
    const full = readSpeed();
    if (!full) {
      throw new Error('Speed CSV is missing');
    }
    const result = sw.test(full);
    expect(result.available).toBe(true);
    expect(Math.abs(result.statistic - 0.9995)).toBeLessThan(5e-4);
    expect(Math.abs(result.pValue - 0.3008)).toBeLessThan(5e-4);
    expect(decision(result.pValue, 0.05)).toBe('Do not reject normality');
  });

  test('UniLiveMath fallback without jStat still returns the prefix n = 12 result', () => {
    const fallback = loadRuntime({ jStat: false, liveMath: true });
    const result = fallback.UniLiveMath.normality(PREFIX).shapiro;
    expect(Math.abs(result.statistic - PREFIX_REF[12].W)).toBeLessThanOrEqual(1e-8);
    expect(Math.abs(result.pValue - PREFIX_REF[12].p)).toBeLessThanOrEqual(1e-6);
  });

  test('tiny-p edge case keeps a positive tail on both provider paths', () => {
    const edge = Array(99).fill(0).concat([100]);
    const jstatRuntime = loadRuntime({ liveMath: false });
    const fallbackRuntime = loadRuntime({ jStat: false, liveMath: true });
    const jstatResult = jstatRuntime.StatisticoShapiroWilk.test(edge);
    const fallbackResult = fallbackRuntime.StatisticoShapiroWilk.test(edge);
    const rW = 0.075192575607123779;
    const rP = 3.3711422979834025e-22;
    expect(Math.abs(jstatResult.statistic - rW)).toBeLessThanOrEqual(1e-8);
    expect(Math.abs(fallbackResult.statistic - rW)).toBeLessThanOrEqual(1e-8);
    expect(jstatResult.pValue).toBeGreaterThan(0);
    expect(fallbackResult.pValue).toBeGreaterThan(0);
    expect(Math.abs(Math.log(jstatResult.pValue) - Math.log(rP))).toBeLessThan(1e-10);
    expect(Math.abs(jstatResult.pValue - rP) / rP).toBeLessThan(1e-8);
    expect(Math.abs(Math.log(fallbackResult.pValue) - Math.log(rP))).toBeLessThan(1e-6);
    expect(Math.abs(fallbackResult.pValue - rP) / rP).toBeLessThan(1e-6);
  });

  test('provider CDFs underflow in the far tail, so survival is computed directly', () => {
    const jStat = runtime.jStat;
    expect(1 - jStat.normal.cdf(9.617542272535273, 0, 1)).toBe(0);
    expect(jStat.normal.cdf(-9.617542272535273, 0, 1)).toBe(0);
    expect(1 - runtime.UniLiveMath.normalCdf(9.617542272535273)).toBe(0);
  });
});

describe('Normality dashboard calibration', () => {
  const runtime = loadRuntime({ liveMath: true, sharedBattery: true });

  test('DAgostino-Pearson cutoff is the chi-square(2) quantile', () => {
    const cut05 = runtime.UniNormalityTests.getCritical('dp', 0.05, 5000);
    const cut01 = runtime.UniNormalityTests.getCritical('dp', 0.01, 5000);
    expect(Math.abs(cut05 - 5.991464547108)).toBeLessThan(1e-9);
    expect(cut05.toFixed(2)).toBe('5.99');
    expect(Math.abs(cut01 - 9.210340371976184)).toBeLessThan(1e-9);
    expect(cut01.toFixed(2)).toBe('9.21');
    expect(runtime.UniNormalityTests.getCritical('ks', 0.05, 5000)).toBeNull();
    expect(runtime.UniNormalityTests.getCritical('cvm', 0.05, 5000)).toBeNull();
    expect(runtime.UniNormalityTests.getCritical('ad', 0.07, 5000)).toBeNull();
  });

  test('rounded Speed Lilliefors p matches the verified R value', () => {
    const full = readSpeed();
    if (!full) throw new Error('Speed CSV is missing');
    const rounded = full.map((v) => Math.round(v * 100) / 100);
    const tests = runtime.UniNormalityTests.runAll(rounded, 0.05);
    const ks = tests.find((t) => t.id === 'ks');
    const dp = tests.find((t) => t.id === 'dp');
    expect(Number.isFinite(ks.statistic)).toBe(true);
    expect(Math.abs(ks.pValue - 0.009120512392)).toBeLessThan(1e-8);
    expect(ks.pValue).toBeLessThan(0.05);
    expect(dp.pValue).toBeGreaterThan(0.05);
    expect(runtime.UniNormalityTests.getCritical('dp', 0.05, rounded.length).toFixed(2)).toBe('5.99');
  });

  test('full-precision Speed Lilliefors formula stays above 5 percent', () => {
    const full = readSpeed();
    if (!full) throw new Error('Speed CSV is missing');
    const tests = runtime.UniNormalityTests.runAll(full, 0.05);
    const ks = tests.find((t) => t.id === 'ks');
    expect(Math.abs(ks.pValue - 0.2040)).toBeLessThan(5e-4);
    expect(ks.pValue).toBeGreaterThan(0.05);
  });

  test('Lilliefors is unavailable below n = 5 and leaves D defined', () => {
    expect(Number.isNaN(runtime.StatisticoLilliefors.pValue(0.2, 4))).toBe(true);
    const tests = runtime.UniNormalityTests.runAll([1, 2, 3, 4], 0.05);
    const ks = tests.find((t) => t.id === 'ks');
    expect(Number.isFinite(ks.statistic)).toBe(true);
    expect(Number.isFinite(ks.pValue)).toBe(false);
  });

  test('rounded Speed Cramer-von Mises matches nortest raw W and p', () => {
    const full = readSpeed();
    if (!full) throw new Error('Speed CSV is missing');
    const rounded = full.map((v) => Math.round(v * 100) / 100);
    const tests = runtime.UniNormalityTests.runAll(rounded, 0.05);
    const cvm = tests.find((t) => t.id === 'cvm');
    const cards = runtime.UniNormalityTests.toCardResults(tests, 0.05);
    const card = cards.find((t) => t.name === 'Cramer-von Mises');
    expect(Math.abs(cvm.statistic - 0.131509379474)).toBeLessThan(1e-9);
    expect(Math.abs(cvm.pValue - 0.041977383583)).toBeLessThan(1e-9);
    expect(cvm.pValue).toBeLessThan(0.05);
    expect(card.stat).toBe(cvm.statistic);
    expect(card.crit).toBeNull();
  });

  test('extreme Cramer-von Mises tail uses the nortest upper bound', () => {
    const x = [];
    for (let i = 1; i <= 99; i++) x.push((i - 50) * 0.001);
    x.push(5);
    const shared = runtime.UniNormalityTests.runAll(x, 0.05).find((t) => t.id === 'cvm');
    const core = runtime.StatisticoCramerVonMises.test(x);
    expect(Math.abs(shared.statistic - 6.975315371364)).toBeLessThan(1e-9);
    expect(shared.pValue).toBe(7.37e-10);
    expect(shared.pBound).toBe(true);
    expect(core.statistic).toBe(shared.statistic);
    expect(core.pBound).toBe(true);
    expect(shared.pValue).toBeLessThan(0.05);
  });

  test('Cramer-von Mises is unavailable for constant data and n = 7, and available at n = 8', () => {
    const constant = runtime.StatisticoCramerVonMises.test([3, 3, 3, 3, 3, 3, 3, 3]);
    const seven = runtime.StatisticoCramerVonMises.test([1, 2, 3, 4, 5, 6, 7]);
    const eight = runtime.StatisticoCramerVonMises.test([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(constant.available).toBe(false);
    expect(seven.available).toBe(false);
    expect(seven.reason).toBe('n');
    expect(eight.available).toBe(true);
    const tests = runtime.UniNormalityTests.runAll([3, 3, 3, 3, 3, 3, 3, 3], 0.05);
    const cvm = tests.find((t) => t.id === 'cvm');
    expect(Number.isFinite(cvm.pValue)).toBe(false);
    const counts = runtime.UniNormalityTests.countPassFail(tests, 0.05);
    expect(counts.pass + counts.fail).toBe(tests.filter((t) => Number.isFinite(t.pValue)).length);
  });

  test('Anderson-Darling badge follows the unrounded p when alpha changes', () => {
    const jStat = runtime.jStat;
    const x = [];
    for (let i = 1; i <= 29; i++) x.push(jStat.normal.inv((i - 0.5) / 29, 0, 1));
    x.push(5.3);
    const ad = runtime.UniNormalityTests.runAll(x, 0.05).find((t) => t.id === 'ad');
    expect(Math.abs(ad.statistic - 0.70805838)).toBeLessThan(5e-6);
    expect(Math.abs(ad.pValue - 0.06461684)).toBeLessThan(5e-6);
    expect(ad.pValue).toBeGreaterThan(0.05);
    expect(ad.pValue).toBeLessThan(0.07);
    expect(runtime.UniNormalityTests.getCritical('ad', 0.07, x.length)).toBeNull();
  });
});
