const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadEngine() {
  const code = fs.readFileSync(path.join(__dirname, 'anova-input-panel.js'), 'utf8');
  const ctx = {
    window: {},
    console,
    Math,
    Number,
    JSON,
    isFinite,
    parseFloat,
    parseInt,
    String,
    Object,
    Set,
    Array,
    Date
  };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return ctx;
}

function roundTrip(value) {
  return JSON.parse(JSON.stringify(value));
}

describe('ANOVA empty designs', () => {
  const engine = loadEngine();

  test('an empty two-way model does not become a significant F test after JSON', () => {
    const result = roundTrip(engine.twoWayAnova({}, [], []));
    expect(result.estimable).toBe(false);
    expect(result.N).toBe(0);
    expect(result.FA).toBeNull();
    expect(result.pA).toBeNull();
    expect(result.pB).toBeNull();
    expect(result.pAB).toBeNull();
    expect(result.dfA).toBeNull();
    expect(result.dfError).toBeNull();
    expect(result.etaSqA).toBeNull();
    expect(engine.reportedP(result.pA)).toBe(false);
    expect(engine.reportedSig(result.pA, 0.05)).toBe(false);
    expect(isFinite(result.pA)).toBe(true);
  });

  test('columns that match no rows do not report Factor A as significant', () => {
    const headers = ['id', 'x', 'y'];
    const rows = Array.from({ length: 144 }, function (_, i) { return [i, i, i * 2]; });
    const bundle = roundTrip(engine.buildAnovaBundle(headers, rows, {
      type: 'two-way',
      dv: 'outcome',
      factor1: 'Factor A',
      factor2: 'Factor B',
      posthocMethod: 'tukey',
      alpha: 0.05
    }));
    expect(bundle.aLevels).toEqual([]);
    expect(bundle.bLevels).toEqual([]);
    expect(bundle.spec.dv).toBeUndefined();
    expect(bundle.twoWay.pA).toBeNull();
    expect(bundle.twoWay.dfA).toBeNull();
    expect(bundle.twoWay.dfError).toBeNull();
    expect(bundle.interactionSig).toBe(false);
    expect(bundle.report.apa).toMatch(/was not computed/);
    expect(bundle.report.apa).not.toMatch(/p < \.001/);
    expect(bundle.report.apa).not.toMatch(/significant main effect/);
  });

  test('one observation in every cell has no residual degrees of freedom', () => {
    const cells = { 'A::X': [1], 'A::Y': [2], 'B::X': [3], 'B::Y': [4] };
    const result = engine.twoWayAnova(cells, ['A', 'B'], ['X', 'Y']);
    expect(result.estimable).toBe(false);
    expect(result.pA).toBeNull();
    expect(result.dfError).toBeNull();
  });

  test('one-way and repeated-measures models with no groups are not tests', () => {
    const one = engine.oneWayAnova({}, []);
    const repeated = engine.repeatedMeasuresAnova([], []);
    expect(one.estimable).toBe(false);
    expect(one.p).toBeNull();
    expect(one.df1).toBeNull();
    expect(repeated.estimable).toBe(false);
    expect(repeated.p).toBeNull();
    expect(repeated.dfConditions).toBeNull();
    expect(engine.buildReport_1way(one, { H: NaN, df: -1, p: NaN }, [], [], 0.05).apa).toMatch(/was not computed/);
    expect(engine.buildReport_rm(repeated, [], 0.05).apa).toMatch(/was not computed/);
  });
});

describe('ANOVA estimable designs keep the existing F test', () => {
  const engine = loadEngine();

  test('balanced two-way sums of squares, degrees of freedom, and p-values stay put', () => {
    const cells = {
      'A::X': [1, 2, 3],
      'A::Y': [2, 3, 4],
      'B::X': [4, 5, 6],
      'B::Y': [5, 6, 7]
    };
    const result = engine.twoWayAnova(cells, ['A', 'B'], ['X', 'Y']);
    expect(result.estimable).toBe(true);
    expect(result.N).toBe(12);
    expect(result.dfA).toBe(1);
    expect(result.dfB).toBe(1);
    expect(result.dfAB).toBe(1);
    expect(result.dfError).toBe(8);
    expect(result.ssA).toBe(27);
    expect(result.ssError).toBe(8);
    expect(result.FA).toBe(27);
    expect(result.FB).toBe(3);
    expect(result.FAB).toBe(0);
    expect(result.pA).toBeCloseTo(0.0000012156634894289198, 12);
    expect(result.pB).toBeCloseTo(0.07933523985994484, 12);
    expect(result.pAB).toBeCloseTo(0.9505199383665665, 12);
    expect(result.etaSqA).toBeCloseTo(0.7105263157894737, 12);
    expect(engine.reportedSig(result.pA, 0.05)).toBe(true);
    expect(engine.reportedSig(result.pB, 0.05)).toBe(false);
  });

  test('one-way F, df, and p stay on the Wilson-Hilferty values', () => {
    const result = engine.oneWayAnova({ a: [1, 2, 3], b: [4, 5, 6] }, ['a', 'b']);
    expect(result.estimable).toBe(true);
    expect(result.N).toBe(6);
    expect(result.df1).toBe(1);
    expect(result.df2).toBe(4);
    expect(result.F).toBe(13.5);
    expect(result.etaSq).toBeCloseTo(0.7714285714285715, 12);
    expect(result.p).toBeCloseTo(0.0003355500293202862, 12);
  });

  test('a reported p-value is a finite probability, including a real zero', () => {
    expect(engine.reportedP(0)).toBe(true);
    expect(engine.reportedSig(0, 0.05)).toBe(true);
    expect(engine.reportedP(null)).toBe(false);
    expect(engine.reportedP(undefined)).toBe(false);
    expect(engine.reportedP(NaN)).toBe(false);
    expect(engine.reportedP(-0.01)).toBe(false);
    expect(engine.reportedP(1.2)).toBe(false);
    expect(engine.finiteP(NaN)).toBeNull();
    expect(engine.finiteP(1.2)).toBe(1);
  });
});

describe('ANOVA summary refuses a missing p-value', () => {
  const html = fs.readFileSync(
    path.join(__dirname, '../../dialogs/views/anova/anova-results.html'),
    'utf8'
  );

  test('the summary treats only a real probability as a p-value', () => {
    expect(html).toMatch(/function _pReported\(p\) \{\s*return typeof p === 'number' && Number\.isFinite\(p\) && p >= 0 && p <= 1;/);
    expect(html).toMatch(/function fmtP\(p\) \{\s*if \(!_pReported\(p\)\) return '—';/);
    expect(html).toMatch(/cannot be tested/);
    expect(html).toMatch(/Each factor needs at least two groups/);
  });
});
