/**
 * Tail probabilities and Mauchly's sphericity for repeated measures.
 * F and chi-square tails are survival functions on full precision.
 * Mauchly's W, Greenhouse-Geisser, and Huynh-Feldt use the covariance
 * of orthonormal within-subject contrasts (the R / SPSS definition).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.StatisticoDependentDist = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var LANCZOS = [
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7
  ];

  function logGamma(z) {
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
    z -= 1;
    var x = LANCZOS[0];
    var i;
    for (i = 1; i < LANCZOS.length; i++) x += LANCZOS[i] / (z + i);
    var t = z + 7.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }

  function betacf(a, b, x) {
    var qab = a + b;
    var qap = a + 1;
    var qam = a - 1;
    var c = 1;
    var d = 1 - qab * x / qap;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    d = 1 / d;
    var h = d;
    var m;
    for (m = 1; m <= 200; m++) {
      var m2 = 2 * m;
      var aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d;
      if (Math.abs(d) < 1e-30) d = 1e-30;
      c = 1 + aa / c;
      if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1 / d;
      h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d;
      if (Math.abs(d) < 1e-30) d = 1e-30;
      c = 1 + aa / c;
      if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1 / d;
      var del = d * c;
      h *= del;
      if (Math.abs(del - 1) < 3e-14) break;
    }
    return h;
  }

  function regularizedBeta(a, b, x) {
    if (!(a > 0) || !(b > 0) || !isFinite(x)) return NaN;
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (!isFinite(bt)) return x < (a + 1) / (a + b + 2) ? 0 : 1;
    if (x < (a + 1) / (a + b + 2)) return bt * betacf(a, b, x) / a;
    return 1 - bt * betacf(b, a, 1 - x) / b;
  }

  function gammaQ(a, x) {
    if (!(a > 0) || !isFinite(x)) return NaN;
    if (x <= 0) return 1;
    var gln = logGamma(a);
    var n;
    if (x < a + 1) {
      var ap = a;
      var sum = 1 / a;
      var del = sum;
      for (n = 0; n < 200; n++) {
        ap += 1;
        del *= x / ap;
        sum += del;
        if (Math.abs(del) < Math.abs(sum) * 1e-14) break;
      }
      var lower = sum * Math.exp(-x + a * Math.log(x) - gln);
      if (!isFinite(lower)) return 0;
      return Math.max(0, Math.min(1, 1 - lower));
    }
    var b = x + 1 - a;
    var c = 1 / 1e-30;
    var d = 1 / b;
    var h = d;
    for (n = 1; n <= 200; n++) {
      var an = -n * (n - a);
      b += 2;
      d = an * d + b;
      if (Math.abs(d) < 1e-30) d = 1e-30;
      c = b + an / c;
      if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1 / d;
      var delta = d * c;
      h *= delta;
      if (Math.abs(delta - 1) < 1e-14) break;
    }
    var upper = Math.exp(-x + a * Math.log(x) - gln) * h;
    if (!isFinite(upper)) return 0;
    return Math.max(0, Math.min(1, upper));
  }

  function fUpperTail(f, df1, df2) {
    if (!(df1 > 0) || !(df2 > 0) || !isFinite(f)) return NaN;
    if (!(f > 0)) return 1;
    var x = df2 / (df2 + df1 * f);
    return regularizedBeta(df2 / 2, df1 / 2, x);
  }

  function chiSquareUpperTail(x, df) {
    if (!(df > 0) || !isFinite(x)) return NaN;
    if (!(x > 0)) return 1;
    return gammaQ(df / 2, x / 2);
  }

  function orthonormalHelmert(k) {
    var cols = [];
    var j;
    for (j = 0; j < k - 1; j++) {
      var col = new Array(k);
      var s = Math.sqrt((j + 1) * (j + 2));
      var i;
      for (i = 0; i < k; i++) col[i] = 0;
      for (i = 0; i <= j; i++) col[i] = 1 / s;
      col[j + 1] = -(j + 1) / s;
      cols.push(col);
    }
    return cols;
  }

  function determinant(matrix) {
    var n = matrix.length;
    var a = matrix.map(function (row) { return row.slice(); });
    var sign = 1;
    var k;
    for (k = 0; k < n; k++) {
      var pivot = k;
      var max = Math.abs(a[k][k]);
      var i;
      for (i = k + 1; i < n; i++) {
        var v = Math.abs(a[i][k]);
        if (v > max) { max = v; pivot = i; }
      }
      if (!(max > 1e-12)) return 0;
      if (pivot !== k) {
        var tmp = a[k];
        a[k] = a[pivot];
        a[pivot] = tmp;
        sign = -sign;
      }
      var r;
      for (r = k + 1; r < n; r++) {
        var factor = a[r][k] / a[k][k];
        var c;
        for (c = k; c < n; c++) a[r][c] -= factor * a[k][c];
      }
    }
    var det = sign;
    for (k = 0; k < n; k++) det *= a[k][k];
    return det;
  }

  function contrastCovariance(cases) {
    var n = cases.length;
    var k = cases[0].length;
    var cols = orthonormalHelmert(k);
    var p = cols.length;
    var z = new Array(n);
    var i;
    var c;
    for (i = 0; i < n; i++) {
      z[i] = new Array(p);
      for (c = 0; c < p; c++) {
        var sum = 0;
        var r;
        for (r = 0; r < k; r++) sum += cases[i][r] * cols[c][r];
        z[i][c] = sum;
      }
    }
    var mean = new Array(p);
    for (c = 0; c < p; c++) {
      var m = 0;
      for (i = 0; i < n; i++) m += z[i][c];
      mean[c] = m / n;
    }
    var S = [];
    var a;
    var b;
    for (a = 0; a < p; a++) {
      S[a] = new Array(p);
      for (b = 0; b < p; b++) {
        var cov = 0;
        for (i = 0; i < n; i++) cov += (z[i][a] - mean[a]) * (z[i][b] - mean[b]);
        S[a][b] = cov / (n - 1);
      }
    }
    return S;
  }

  function mauchlyFromW(W, n, k) {
    var p = k - 1;
    var df = p * (p + 1) / 2 - 1;
    if (!(n > p) || !(W > 0) || W > 1 + 1e-10 || !(df > 0)) {
      return { chiSquare: null, df: df, p: null };
    }
    var w = Math.min(W, 1);
    var factor = 1 - (2 * p * p + p + 2) / (6 * p * (n - 1));
    var chi = -(n - 1) * factor * Math.log(w);
    if (!isFinite(chi) || chi < 0) chi = 0;
    return { chiSquare: chi, df: df, p: chiSquareUpperTail(chi, df), factor: factor };
  }

  function mauchly(cases) {
    var unavailable = {
      applicable: false,
      singular: false,
      W: null,
      chiSq: null,
      chiSquare: null,
      df: null,
      p: null,
      epsilonGG: null,
      epsilonHF: null,
      sphericityMet: null,
      note: ''
    };
    if (!cases || !cases.length || !cases[0] || cases[0].length < 3) {
      unavailable.note = 'Mauchly’s test does not apply with fewer than three occasions.';
      unavailable.reason = unavailable.note;
      return unavailable;
    }
    var n = cases.length;
    var k = cases[0].length;
    var p = k - 1;
    if (n < k) {
      unavailable.applicable = true;
      unavailable.singular = true;
      unavailable.reason = 'Not enough complete subjects to estimate the contrast covariance.';
      unavailable.note = unavailable.reason;
      return unavailable;
    }
    var S = contrastCovariance(cases);
    var trace = 0;
    var frobenius = 0;
    var a;
    var b;
    for (a = 0; a < p; a++) {
      trace += S[a][a];
      for (b = 0; b < p; b++) frobenius += S[a][b] * S[a][b];
    }
    var det = determinant(S);
    if (!(trace > 0) || !(det > 0) || !(frobenius > 0)) {
      return {
        applicable: true,
        singular: true,
        W: 0,
        chiSq: null,
        chiSquare: null,
        df: p * (p + 1) / 2 - 1,
        p: null,
        epsilonGG: null,
        epsilonHF: null,
        sphericityMet: null,
        reason: 'The contrast covariance is singular, so Mauchly’s W is not defined.',
        note: 'The contrast covariance is singular, so Mauchly’s W is not defined.'
      };
    }
    var W = det / Math.pow(trace / p, p);
    if (W > 1) W = 1;
    var stat = mauchlyFromW(W, n, k);
    var epsilonGG = (trace * trace) / (p * frobenius);
    if (!isFinite(epsilonGG) || epsilonGG < 0) epsilonGG = null;
    else epsilonGG = Math.min(1, epsilonGG);
    var epsilonHF = null;
    if (epsilonGG != null) {
      var denom = p * (n - 1 - p * epsilonGG);
      epsilonHF = denom !== 0 ? (n * p * epsilonGG - 2) / denom : null;
      if (!isFinite(epsilonHF)) epsilonHF = null;
      else epsilonHF = Math.min(1, Math.max(epsilonGG, epsilonHF));
    }
    var met = isFinite(stat.p) ? stat.p > 0.05 : null;
    return {
      applicable: true,
      singular: false,
      W: W,
      chiSq: stat.chiSquare,
      chiSquare: stat.chiSquare,
      df: stat.df,
      p: stat.p,
      epsilonGG: epsilonGG,
      epsilonHF: epsilonHF,
      sphericityMet: met,
      note: met ? 'No evidence of a sphericity violation' : 'Sphericity test is significant at 0.05'
    };
  }

  return {
    fUpperTail: fUpperTail,
    chiSquareUpperTail: chiSquareUpperTail,
    mauchly: mauchly,
    mauchlyFromW: mauchlyFromW
  };
});
