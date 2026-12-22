/**
 * Fitted-normal Cramér–von Mises test.
 * Matches R nortest::cvm.test (nortest 1.0-4): raw W is the displayed statistic,
 * and the p-value uses the modified statistic W * (1 + 0.5/n).
 * Requires n >= 8 and a positive sample SD. When the modified statistic is
 * at least 1.1, nortest returns 7.37e-10 as an upper bound.
 */
(function (global) {
  'use strict';

  var P_BOUND = 7.37e-10;

  function unavailable(reason, n) {
    return {
      statistic: NaN,
      pValue: NaN,
      pBound: false,
      available: false,
      reason: reason,
      n: n
    };
  }

  function mean(values) {
    var s = 0;
    for (var i = 0; i < values.length; i++) s += values[i];
    return s / values.length;
  }

  function sampleStd(values, m) {
    var ss = 0;
    for (var i = 0; i < values.length; i++) {
      var d = values[i] - m;
      ss += d * d;
    }
    return Math.sqrt(ss / (values.length - 1));
  }

  function normalCdf(z) {
    if (global.jStat && global.jStat.normal && typeof global.jStat.normal.cdf === 'function') {
      return global.jStat.normal.cdf(z, 0, 1);
    }
    return NaN;
  }

  function pFromModified(WW) {
    if (WW < 0.0275) {
      return { pValue: 1 - Math.exp(-13.953 + 775.5 * WW - 12542.61 * WW * WW), pBound: false };
    }
    if (WW < 0.051) {
      return { pValue: 1 - Math.exp(-5.903 + 179.546 * WW - 1515.29 * WW * WW), pBound: false };
    }
    if (WW < 0.092) {
      return { pValue: Math.exp(0.886 - 31.62 * WW + 10.897 * WW * WW), pBound: false };
    }
    if (WW < 1.1) {
      return { pValue: Math.exp(1.111 - 34.242 * WW + 12.832 * WW * WW), pBound: false };
    }
    return { pValue: P_BOUND, pBound: true };
  }

  function test(data) {
    if (!Array.isArray(data)) return unavailable('input', 0);
    var values = [];
    for (var i = 0; i < data.length; i++) {
      var v = Number(data[i]);
      if (Number.isFinite(v)) values.push(v);
    }
    var n = values.length;
    if (n < 8) return unavailable('n', n);
    var m = mean(values);
    var sd = sampleStd(values, m);
    if (!(sd > 0)) return unavailable('constant', n);

    var sorted = values.slice().sort(function (a, b) { return a - b; });
    var sum = 0;
    for (var j = 0; j < n; j++) {
      var Fi = normalCdf((sorted[j] - m) / sd);
      if (!Number.isFinite(Fi)) return unavailable('distribution', n);
      var d = Fi - (2 * (j + 1) - 1) / (2 * n);
      sum += d * d;
    }
    var W = sum + 1 / (12 * n);
    var WW = W * (1 + 0.5 / n);
    var tail = pFromModified(WW);
    return {
      statistic: W,
      modified: WW,
      pValue: tail.pValue,
      pBound: tail.pBound,
      available: true,
      reason: null,
      n: n
    };
  }

  var api = { test: test, P_BOUND: P_BOUND };
  global.StatisticoCramerVonMises = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}(typeof window !== 'undefined' ? window : globalThis));
