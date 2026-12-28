/**
 * Shared univariate normality test battery (Royston Shapiro–Wilk, matches normality-standalone).
 */
(function (global) {
  'use strict';

  function mean(arr) {
    return arr.reduce((s, v) => s + v, 0) / arr.length;
  }

  function sampleStd(arr) {
    const m = mean(arr);
    return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / (arr.length - 1));
  }

  function countUnique(values) {
    const seen = new Set();
    for (let i = 0; i < values.length; i++) {
      seen.add(values[i]);
    }
    return seen.size;
  }

  function hasTies(values) {
    return countUnique(values) < values.length;
  }

  function shapiroWilkTest(data, opts) {
    const options = opts || {};
    if (!global.StatisticoShapiroWilk || typeof global.StatisticoShapiroWilk.test !== 'function') {
      return { statistic: NaN, pValue: NaN, unreliable: false, available: false, reason: 'missing' };
    }
    const result = global.StatisticoShapiroWilk.test(data, options);
    return {
      statistic: result.statistic,
      pValue: result.pValue,
      unreliable: !!result.unreliable,
      tied: !!result.tied,
      uniqueN: countUnique(data),
      available: !!result.available,
      reason: result.reason || null
    };
  }

  function chiSquareUpper(stat, df) {
    if (!global.jStat || !global.jStat.chisquare) return NaN;
    if (typeof global.jStat.chisquare.cdf !== 'function') return NaN;
    if (!Number.isFinite(stat) || !(df > 0)) return NaN;
    if (stat <= 0) return 1;
    if (global.StatisticoDependentDist && typeof global.StatisticoDependentDist.chiSquareUpperTail === 'function') {
      return global.StatisticoDependentDist.chiSquareUpperTail(stat, df);
    }
    return chiSquareSurvival(stat, df);
  }

  function logGamma(z) {
    const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
    z -= 1;
    let x = c[0];
    for (let i = 1; i < c.length; i++) x += c[i] / (z + i);
    const t = z + 7.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }

  function chiSquareSurvival(x, df) {
    const a = df / 2;
    const xx = x / 2;
    if (xx < a + 1) {
      let ap = a;
      let sum = 1 / a;
      let del = sum;
      for (let n = 0; n < 200; n++) {
        ap += 1;
        del *= xx / ap;
        sum += del;
        if (Math.abs(del) < Math.abs(sum) * 1e-14) break;
      }
      const lower = sum * Math.exp(-xx + a * Math.log(xx) - logGamma(a));
      return Math.max(0, Math.min(1, 1 - lower));
    }
    let b = xx + 1 - a;
    let c = 1 / 1e-30;
    let d = 1 / b;
    let h = d;
    for (let n = 1; n <= 200; n++) {
      const an = -n * (n - a);
      b += 2;
      d = an * d + b;
      if (Math.abs(d) < 1e-30) d = 1e-30;
      c = b + an / c;
      if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1 / d;
      const delta = d * c;
      h *= delta;
      if (Math.abs(delta - 1) < 1e-14) break;
    }
    const upper = Math.exp(-xx + a * Math.log(xx) - logGamma(a)) * h;
    return Number.isFinite(upper) ? Math.max(0, Math.min(1, upper)) : 0;
  }

  function constantOrInsufficient(data, minN) {
    if (!data || data.length < minN) return true;
    const sd = sampleStd(data);
    return !(sd > 0);
  }

  function jarqueBeraTest(data) {
    const n = data.length;
    if (constantOrInsufficient(data, 3) || typeof global.jStat === 'undefined') {
      return { statistic: NaN, pValue: NaN, available: false, reason: 'Jarque-Bera needs at least three non-constant values.' };
    }
    const m = mean(data);
    const s2 = data.reduce((s, v) => s + (v - m) ** 2, 0) / n;
    const sd = Math.sqrt(s2);
    const s3 = data.reduce((s, v) => s + ((v - m) / sd) ** 3, 0) / n;
    const s4 = data.reduce((s, v) => s + ((v - m) / sd) ** 4, 0) / n;
    const JB = (n / 6) * (s3 ** 2 + (s4 - 3) ** 2 / 4);
    return { statistic: JB, pValue: chiSquareUpper(JB, 2), available: true };
  }

  function kolmogorovSmirnovTest(data) {
    const n = data.length;
    if (n < 5) return { statistic: NaN, pValue: NaN, available: false, reason: 'Lilliefors follows the nortest n ≥ 5 contract.' };
    const sorted = [...data].sort((a, b) => a - b);
    const m = mean(data);
    const sd = sampleStd(data);
    if (!(sd > 0)) return { statistic: NaN, pValue: NaN, available: false, reason: 'Kolmogorov-Smirnov is unavailable for constant data.' };

    let maxD = 0;
    for (let i = 0; i < n; i++) {
      const Ft = global.jStat.normal.cdf((sorted[i] - m) / sd, 0, 1);
      maxD = Math.max(maxD, Math.abs((i + 1) / n - Ft), Math.abs(i / n - Ft));
    }
    const pValue = global.StatisticoLilliefors && typeof global.StatisticoLilliefors.pValue === 'function'
      ? global.StatisticoLilliefors.pValue(maxD, n)
      : NaN;
    return { statistic: maxD, pValue: pValue };
  }

  // Displayed Anderson-Darling statistic is the adjusted A²* used by the p-value.
  // R nortest::ad.test returns the raw A; A²* = A * (1 + 0.75/n + 2.25/n²).
  function andersonDarlingTest(data) {
    const n = data.length;
    if (constantOrInsufficient(data, 8)) {
      return { statistic: NaN, pValue: NaN, available: false, reason: 'Anderson-Darling follows the nortest n ≥ 8 contract and needs non-constant data.' };
    }
    const sorted = [...data].sort((a, b) => a - b);
    const m = mean(data);
    const sd = sampleStd(data);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const Fi = global.jStat.normal.cdf((sorted[i] - m) / sd, 0, 1);
      const Fni = global.jStat.normal.cdf((sorted[n - 1 - i] - m) / sd, 0, 1);
      sum += (2 * i + 1) * (Math.log(Math.max(Fi, 1e-300)) + Math.log(Math.max(1 - Fni, 1e-300)));
    }
    const A2s = (-n - sum / n) * (1 + 0.75 / n + 2.25 / (n * n));
    let pValue;
    if (A2s < 0.2) pValue = 1 - Math.exp(-13.436 + 101.14 * A2s - 223.73 * A2s ** 2);
    else if (A2s < 0.34) pValue = 1 - Math.exp(-8.318 + 42.796 * A2s - 59.938 * A2s ** 2);
    else if (A2s < 0.6) pValue = Math.exp(0.9177 - 4.279 * A2s - 1.38 * A2s ** 2);
    else if (A2s < 10) pValue = Math.exp(1.2937 - 5.709 * A2s + 0.0186 * A2s ** 2);
    else pValue = 3.7e-24;
    return { statistic: A2s, pValue: Math.max(0, Math.min(1, pValue)), available: true };
  }

  function cramerVonMisesTest(data) {
    if (!global.StatisticoCramerVonMises || typeof global.StatisticoCramerVonMises.test !== 'function') {
      return { statistic: NaN, pValue: NaN, pBound: false, available: false };
    }
    const result = global.StatisticoCramerVonMises.test(data);
    return {
      statistic: result.statistic,
      pValue: result.pValue,
      pBound: !!result.pBound,
      available: !!result.available,
      reason: result.reason || null
    };
  }

  function dagostinoPearsonTest(data) {
    const n = data.length;
    if (constantOrInsufficient(data, 8)) return { statistic: NaN, pValue: NaN, available: false, reason: "D'Agostino-Pearson needs at least eight non-constant values." };

    const m = mean(data);
    const s2 = data.reduce((s, v) => s + (v - m) ** 2, 0) / n;
    const sd = Math.sqrt(s2);
    const b1 = data.reduce((s, v) => s + ((v - m) / sd) ** 3, 0) / n;
    const Y = b1 * Math.sqrt((n + 1) * (n + 3) / (6 * (n - 2)));
    const B2s = 3 * (n * n + 27 * n - 70) * (n + 1) * (n + 3) / ((n - 2) * (n + 5) * (n + 7) * (n + 9));
    const W2 = -1 + Math.sqrt(2 * (B2s - 1));
    const del = 1 / Math.sqrt(Math.log(Math.sqrt(W2)));
    const A = Math.sqrt(2 / (W2 - 1));
    const Zs = del * Math.log(Y / A + Math.sqrt((Y / A) ** 2 + 1));
    const b2 = data.reduce((s, v) => s + ((v - m) / sd) ** 4, 0) / n;
    const Ek = 3 * (n - 1) / (n + 1);
    const Vk = 24 * n * (n - 2) * (n - 3) / ((n + 1) ** 2 * (n + 3) * (n + 5));
    const X = (b2 - Ek) / Math.sqrt(Vk);
    const sqb = 6 * (n * n - 5 * n + 2) / ((n + 7) * (n + 9)) * Math.sqrt(6 * (n + 3) * (n + 5) / (n * (n - 2) * (n - 3)));
    const Ak = 6 + (8 / sqb) * (2 / sqb + Math.sqrt(1 + 4 / sqb ** 2));
    const t1 = 2 / (9 * Ak);
    const t2 = (1 - 2 / Ak) / (1 + X * Math.sqrt(2 / (Ak - 4)));
    const Zk = ((1 - t1) - Math.cbrt(t2 < 0 ? -Math.abs(t2) : t2)) / Math.sqrt(t1);
    const K2 = Zs ** 2 + Zk ** 2;
    return { statistic: K2, pValue: Math.max(0, Math.min(1, chiSquareUpper(K2, 2))), available: true };
  }

  function runAll(data, alpha) {
    const sw = shapiroWilkTest(data);
    const tests = [
      { name: 'Shapiro-Wilk', id: 'sw', ...sw, weight: sw.unreliable ? 0.35 : 1.0 },
      { name: 'Anderson-Darling', id: 'ad', ...andersonDarlingTest(data), weight: 0.9 },
      { name: 'Kolmogorov-Smirnov', id: 'ks', ...kolmogorovSmirnovTest(data), weight: 0.8 },
      { name: 'Cramer-von Mises', id: 'cvm', ...cramerVonMisesTest(data), weight: 0.7 },
      { name: "D'Agostino-Pearson", id: 'dp', ...dagostinoPearsonTest(data), weight: 1.0 },
      { name: 'Jarque-Bera', id: 'jb', ...jarqueBeraTest(data), weight: 0.9 }
    ];
    tests.alpha = typeof alpha === 'number' ? alpha : 0.05;
    tests.hasTies = hasTies(data);
    tests.uniqueN = countUnique(data);
    tests.n = data.length;
    return tests;
  }

  function calculateNSI(tests) {
    let totalWeight = 0;
    let weightedScore = 0;
    tests.forEach((test) => {
      const p = test.pValue;
      const w = test.weight;
      if (p === null || !Number.isFinite(p)) return;
      let score = 0;
      if (p < 0.001) score = 0;
      else if (p < 0.05) {
        const logScale = Math.log10(p) - Math.log10(0.001);
        const maxLogScale = Math.log10(0.05) - Math.log10(0.001);
        score = 10 + (30 * logScale / maxLogScale);
      } else if (p < 0.5) {
        const logScale = Math.log10(p) - Math.log10(0.05);
        const maxLogScale = Math.log10(0.5) - Math.log10(0.05);
        score = 40 + (40 * logScale / maxLogScale);
      } else {
        score = 80 + (20 * (p - 0.5) / 0.5);
      }
      weightedScore += score * w;
      totalWeight += w;
    });
    return Math.round(totalWeight > 0 ? weightedScore / totalWeight : 50);
  }

  /**
   * Plain-English normality verdict from the test battery.
   * Unreliable Shapiro-Wilk (ties/discrete data) is excluded from the vote.
   */
  function calculateVerdict(tests, alpha) {
    const cutoff = typeof alpha === 'number' ? alpha : 0.05;
    let pool = tests.filter((t) => {
      if (t.name === 'Shapiro-Wilk' && t.unreliable) return false;
      return Number.isFinite(t.pValue);
    });
    if (!pool.length) {
      pool = tests.filter((t) => Number.isFinite(t.pValue));
    }
    if (!pool.length) return { label: 'Insufficient Data', tone: 'na' };

    const pass = pool.filter((t) => t.pValue >= cutoff).length;
    const ratio = pass / pool.length;
    if (ratio >= 0.67) return { label: 'Approximately Normal', tone: 'pass' };
    if (ratio >= 0.4) return { label: 'Mixed Evidence', tone: 'mixed' };
    return { label: 'Likely Non-Normal', tone: 'fail' };
  }

  function getCritical(testId, alpha, n) {
    const a = typeof alpha === 'number' ? alpha : 0.05;
    switch (testId) {
      case 'sw':
        return null;
      case 'ad':
        return null;
      case 'ks':
        return null;
      case 'cvm':
        return null;
      case 'dp':
        return typeof global.jStat !== 'undefined'
          ? global.jStat.chisquare.inv(1 - a, 2)
          : null;
      case 'jb':
        return typeof global.jStat !== 'undefined'
          ? global.jStat.chisquare.inv(1 - a, 2)
          : null;
      default:
        return null;
    }
  }

  /** Legacy card shape used by descriptive-stats modals and VB6 callbacks. */
  function toCardResults(tests, alpha) {
    const a = typeof alpha === 'number' ? alpha : (tests.alpha || 0.05);
    const n = tests.n;
    return tests
      .filter((t) => t && t.name)
      .map((t) => ({
        name: t.name,
        stat: Number.isFinite(t.statistic) ? t.statistic : null,
        pval: Number.isFinite(t.pValue) ? t.pValue : null,
        pBound: !!t.pBound,
        crit: getCritical(t.id, a, n)
      }));
  }

  function countPassFail(tests, alpha) {
    const cutoff = typeof alpha === 'number' ? alpha : 0.05;
    let pass = 0;
    let fail = 0;
    tests.forEach((t) => {
      if (!Number.isFinite(t.pValue)) return;
      if (t.pValue >= cutoff) pass += 1;
      else fail += 1;
    });
    return { pass, fail };
  }

  global.UniNormalityTests = {
    runAll,
    calculateNSI,
    calculateVerdict,
    countPassFail,
    getCritical,
    toCardResults,
    hasTies,
    countUnique,
    shapiroWilkTest
  };
}(typeof window !== 'undefined' ? window : globalThis));
