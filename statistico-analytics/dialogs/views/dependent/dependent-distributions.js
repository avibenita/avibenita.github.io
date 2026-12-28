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

  function matrixScale(matrix) {
    var scale = 0;
    var i;
    var j;
    for (i = 0; i < matrix.length; i++) {
      for (j = 0; j < matrix[i].length; j++) {
        var v = Math.abs(matrix[i][j]);
        if (v > scale) scale = v;
      }
    }
    return scale;
  }

  function determinant(matrix) {
    var n = matrix.length;
    var a = matrix.map(function (row) { return row.slice(); });
    var sign = 1;
    var scale = matrixScale(matrix);
    var floor = scale > 0 ? 1e-12 * scale : 0;
    var k;
    for (k = 0; k < n; k++) {
      var pivot = k;
      var max = Math.abs(a[k][k]);
      var i;
      for (i = k + 1; i < n; i++) {
        var v = Math.abs(a[i][k]);
        if (v > max) { max = v; pivot = i; }
      }
      if (!(max > floor)) return 0;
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
      return { chiSquare: null, df: df, p: null, calibration: 'R stats::mauchly.test second-order' };
    }
    var w = Math.min(W, 1);
    var nu = n - 1;
    var factor = 1 - (2 * p * p + p + 2) / (6 * p * nu);
    var chi = -nu * factor * Math.log(w);
    if (!isFinite(chi) || chi < 0) chi = 0;
    var pr1 = chiSquareUpperTail(chi, df);
    var pValue = pr1;
    if (p > 2 && isFinite(factor) && factor !== 0) {
      var w2 = (p + 2) * (p - 1) * (p - 2) * (2 * p * p * p + 6 * p * p + 3 * k + 2) / (288 * Math.pow(nu * p * factor, 2));
      var pr2 = chiSquareUpperTail(chi, df + 4);
      if (isFinite(pr1) && isFinite(pr2) && isFinite(w2)) pValue = pr1 + w2 * (pr2 - pr1);
    }
    if (isFinite(pValue)) pValue = Math.max(0, Math.min(1, pValue));
    return { chiSquare: chi, df: df, p: pValue, factor: factor, calibration: 'R stats::mauchly.test second-order' };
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
    var scale = matrixScale(S);
    var occasionVar = 0;
    for (a = 0; a < k; a++) {
      var colMean = 0;
      for (b = 0; b < n; b++) colMean += cases[b][a];
      colMean /= n;
      var colVar = 0;
      for (b = 0; b < n; b++) colVar += Math.pow(cases[b][a] - colMean, 2);
      colVar /= (n - 1);
      if (colVar > occasionVar) occasionVar = colVar;
    }
    var singular = !(trace > 0) || !(frobenius > 0) || !(det > 0) || (occasionVar > 0 && scale <= 1e-10 * occasionVar) || (scale > 0 && det < 1e-12 * Math.pow(scale, p));
    if (singular) {
      var noiseFloor = occasionVar > 0 ? 1e-10 * occasionVar : 0;
      var numericalNoise = occasionVar > 0 && scale <= noiseFloor;
      var limitingW = (numericalNoise || (trace > 0 && frobenius > 0 && occasionVar > 0)) ? 0 : null;
      var limitingGG = null;
      var limitingHF = null;
      if (limitingW === 0) {
        limitingGG = 1 / p;
        limitingHF = 1 / p;
      }
      return {
        applicable: true,
        singular: true,
        W: limitingW,
        chiSq: limitingW === 0 ? Infinity : null,
        chiSquare: limitingW === 0 ? Infinity : null,
        df: p * (p + 1) / 2 - 1,
        p: null,
        epsilonGG: limitingGG,
        epsilonHF: limitingHF,
        sphericityMet: limitingW === 0 ? false : null,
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
      calibration: 'R stats::mauchly.test second-order',
      note: met ? 'No evidence of a sphericity violation' : 'Sphericity test is significant at 0.05'
    };
  }

  function parseMissingValue(v) {
    if (v === null || v === undefined) return NaN;
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    var s = String(v).trim();
    if (!s) return NaN;
    var n = Number(s.replace(',', '.'));
    return isFinite(n) ? n : NaN;
  }

  function isMissingValue(v) {
    return !isFinite(parseMissingValue(v));
  }

  function averageRanks(values) {
    var indexed = values.map(function (val, idx) { return { val: val, idx: idx }; });
    indexed.sort(function (a, b) { return a.val - b.val; });
    var ranks = new Array(values.length);
    var i = 0;
    while (i < indexed.length) {
      var j = i;
      while (j + 1 < indexed.length && indexed[j + 1].val === indexed[i].val) j++;
      var avg = (i + 1 + j + 1) / 2;
      var t;
      for (t = i; t <= j; t++) ranks[indexed[t].idx] = avg;
      i = j + 1;
    }
    return ranks;
  }

  function tieTerm(values) {
    var counts = {};
    var i;
    for (i = 0; i < values.length; i++) {
      var key = String(values[i]);
      counts[key] = (counts[key] || 0) + 1;
    }
    var sum = 0;
    Object.keys(counts).forEach(function (key) {
      var t = counts[key];
      if (t > 1) sum += t * t * t - t;
    });
    return sum;
  }

  function halfNormalTail(zAbs) {
    return 0.5 * gammaQ(0.5, 0.5 * zAbs * zAbs);
  }

  function normalUpperTail(z) {
    if (!isFinite(z)) return NaN;
    if (z === Infinity) return 0;
    if (z === -Infinity) return 1;
    if (z >= 0) return halfNormalTail(z);
    return 1 - halfNormalTail(-z);
  }

  function normalCdf(z) {
    if (!isFinite(z)) return NaN;
    if (z === Infinity) return 1;
    if (z === -Infinity) return 0;
    if (z <= 0) return halfNormalTail(-z);
    return 1 - halfNormalTail(z);
  }

  function normalPdf(z) {
    return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
  }

  function twoSidedStudentP(t, df) {
    if (!isFinite(t) || !(df > 0)) return NaN;
    return regularizedBeta(df / 2, 0.5, df / (df + t * t));
  }

  function studentTUpper(t, df) {
    var two = twoSidedStudentP(t, df);
    if (!isFinite(two)) return NaN;
    return t >= 0 ? 0.5 * two : 1 - 0.5 * two;
  }

  function tukeyRangeCdfInf(q, nmeans) {
    // R 4.5 ptukey(..., df=Inf) uses wprob() with nranges=1.
    var nleg = 12;
    var ihalf = 6;
    var C1 = -30;
    var C2 = -50;
    var C3 = 60;
    var bb = 8;
    var wlar = 3;
    var xleg = [
      0.981560634246719250690549090149,
      0.904117256370474856678465866119,
      0.769902674194304687036893833213,
      0.587317954286617447296702418941,
      0.367831498998180193752691536644,
      0.125233408511468915472441369464
    ];
    var aleg = [
      0.047175336386511827194615961485,
      0.106939325995318430960254718194,
      0.160078328543346226334652529543,
      0.203167426723065921749064455810,
      0.233492536538354808760849898925,
      0.249147045813402785000562436043
    ];
    var qsqz = q * 0.5;
    if (qsqz >= bb) return 1;
    var pr_w = 2 * normalCdf(qsqz) - 1;
    if (pr_w >= Math.exp(C2 / nmeans)) pr_w = Math.pow(pr_w, nmeans);
    else pr_w = 0;
    var wincr = q > wlar ? 2 : 3;
    var blb = qsqz;
    var binc = (bb - qsqz) / wincr;
    var bub = blb + binc;
    var einsum = 0;
    var cc1 = nmeans - 1;
    var wi;
    for (wi = 1; wi <= wincr; wi++) {
      var elsum = 0;
      var a = 0.5 * (bub + blb);
      var b = 0.5 * (bub - blb);
      var jj;
      for (jj = 1; jj <= nleg; jj++) {
        var j = ihalf < jj ? (nleg - jj) + 1 : jj;
        var xx = ihalf < jj ? xleg[j - 1] : -xleg[j - 1];
        var ac = a + b * xx;
        var qexpo = ac * ac;
        if (qexpo > C3) break;
        var pplus = 2 * normalCdf(ac);
        var pminus = 2 * normalCdf(ac - q);
        var rinsum = (pplus * 0.5) - (pminus * 0.5);
        if (rinsum >= Math.exp(C1 / cc1)) {
          elsum += (aleg[j - 1] * Math.exp(-(0.5 * qexpo))) * Math.pow(rinsum, cc1);
        }
      }
      elsum *= ((2 * b) * nmeans) / Math.sqrt(2 * Math.PI);
      einsum += elsum;
      blb = bub;
      bub += binc;
    }
    pr_w += einsum;
    if (pr_w <= Math.exp(C1)) return 0;
    if (pr_w >= 1) return 1;
    return pr_w;
  }

  function studentizedRangeUpper(q, k) {
    if (!(k >= 2) || !isFinite(q)) return NaN;
    if (!(q > 0)) return 1;
    var cdf = tukeyRangeCdfInf(q, k);
    return isFinite(cdf) ? Math.max(0, Math.min(1, 1 - cdf)) : NaN;
  }

  function friedman(cases, levelNames) {
    var unavailable = {
      available: false,
      H: NaN,
      chiSquare: NaN,
      df: NaN,
      p: NaN,
      meanRanks: {},
      W: NaN,
      kendallW: NaN,
      epsilonSquared: NaN,
      etaSquaredH: NaN,
      reason: 'Friedman inference is unavailable.'
    };
    if (!cases || cases.length < 2 || !cases[0] || cases[0].length < 2) {
      unavailable.reason = 'Friedman needs at least two complete subjects and two occasions.';
      return unavailable;
    }
    var n = cases.length;
    var k = cases[0].length;
    var rankSums = new Array(k);
    var j;
    for (j = 0; j < k; j++) rankSums[j] = 0;
    var ties = 0;
    var i;
    for (i = 0; i < n; i++) {
      var ranks = averageRanks(cases[i]);
      ties += tieTerm(cases[i]);
      for (j = 0; j < k; j++) rankSums[j] += ranks[j];
    }
    var sumSq = 0;
    for (j = 0; j < k; j++) sumSq += rankSums[j] * rankSums[j];
    var raw = (12 / (n * k * (k + 1))) * sumSq - 3 * n * (k + 1);
    var denom = 1 - ties / (n * k * (k * k - 1));
    var meanRanks = {};
    for (j = 0; j < k; j++) {
      var name = (levelNames && levelNames[j]) ? levelNames[j] : ('Timepoint ' + (j + 1));
      meanRanks[name] = rankSums[j] / n;
    }
    if (!(denom > 0)) {
      unavailable.meanRanks = meanRanks;
      unavailable.df = k - 1;
      unavailable.reason = 'Every subject has identical occasion values, so Friedman inference is unavailable.';
      return unavailable;
    }
    var chiSquare = raw / denom;
    if (chiSquare < 0 && chiSquare > -1e-10) chiSquare = 0;
    var df = k - 1;
    var p = chiSquareUpperTail(chiSquare, df);
    var kendallW = n * df > 0 ? chiSquare / (n * df) : NaN;
    return {
      available: true,
      H: chiSquare,
      chiSquare: chiSquare,
      df: df,
      p: p,
      meanRanks: meanRanks,
      W: kendallW,
      kendallW: kendallW,
      epsilonSquared: kendallW,
      etaSquaredH: n * k > 1 ? chiSquare / (n * k - 1) : NaN,
      rankSums: rankSums,
      ties: ties,
      reason: ''
    };
  }

  function wilcoxonSignedRank(a, b, alt) {
    var diffs = [];
    var minLen = Math.min(a.length, b.length);
    var i;
    for (i = 0; i < minLen; i++) {
      var d = a[i] - b[i];
      if (isFinite(d) && d !== 0) diffs.push(d);
    }
    var n = diffs.length;
    if (n < 1) {
      return { w: 0, p: NaN, z: NaN, n: 0, rankBiserial: NaN, variance: NaN, method: 'asymptotic-normal', continuity: false, zerosExcluded: true };
    }
    var abs = diffs.map(function (d) { return Math.abs(d); });
    var ranks = averageRanks(abs);
    var wPlus = 0;
    for (i = 0; i < n; i++) if (diffs[i] > 0) wPlus += ranks[i];
    var mu = n * (n + 1) / 4;
    var variance = n * (n + 1) * (2 * n + 1) / 24 - tieTerm(abs) / 48;
    var sigma = variance > 0 ? Math.sqrt(variance) : NaN;
    var z = sigma > 0 ? (wPlus - mu) / sigma : NaN;
    var p;
    if (alt === 'greater') p = normalUpperTail(z);
    else if (alt === 'less') p = normalCdf(z);
    else p = 2 * normalUpperTail(Math.abs(z));
    if (isFinite(p)) p = Math.max(0, Math.min(1, p));
    var rankTotal = n * (n + 1) / 2;
    return {
      w: wPlus,
      p: p,
      z: z,
      n: n,
      rankBiserial: rankTotal > 0 ? (2 * wPlus / rankTotal) - 1 : NaN,
      variance: variance,
      method: 'asymptotic-normal',
      continuity: false,
      zerosExcluded: true
    };
  }

  function logBinomHalf(k, n) {
    if (k < 0 || k > n) return -Infinity;
    return logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1) - n * Math.LN2;
  }

  function signTest(a, b, alt) {
    var positive = 0;
    var negative = 0;
    var zero = 0;
    var minLen = Math.min(a.length, b.length);
    var i;
    for (i = 0; i < minLen; i++) {
      var d = a[i] - b[i];
      if (!isFinite(d)) continue;
      if (d > 0) positive++;
      else if (d < 0) negative++;
      else zero++;
    }
    var n = positive + negative;
    if (n < 1) return { positive: positive, negative: negative, zero: zero, n: 0, p: NaN, note: 'No nonzero differences.' };
    var p = 0;
    var k;
    if (alt === 'greater') {
      var logs = [];
      for (k = positive; k <= n; k++) logs.push(logBinomHalf(k, n));
      p = logSumExp(logs);
    } else if (alt === 'less') {
      var logsLess = [];
      for (k = 0; k <= positive; k++) logsLess.push(logBinomHalf(k, n));
      p = logSumExp(logsLess);
    } else {
      var logObs = logBinomHalf(positive, n);
      var rel = Math.log(1 + 1e-7);
      var logsTwo = [];
      for (k = 0; k <= n; k++) {
        var logPk = logBinomHalf(k, n);
        if (logPk <= logObs + rel) logsTwo.push(logPk);
      }
      p = logSumExp(logsTwo);
    }
    if (isFinite(p)) p = Math.max(0, Math.min(1, p));
    return { positive: positive, negative: negative, zero: zero, n: n, p: p, note: '' };
  }

  function logSumExp(logs) {
    if (!logs.length) return 0;
    var max = logs[0];
    var i;
    for (i = 1; i < logs.length; i++) if (logs[i] > max) max = logs[i];
    if (!isFinite(max)) return 0;
    var sum = 0;
    for (i = 0; i < logs.length; i++) sum += Math.exp(logs[i] - max);
    return Math.exp(max) * sum;
  }

  function friedmanRankMatrix(cases) {
    return cases.map(function (row) { return averageRanks(row); });
  }

  function conoverAllPairs(cases) {
    var fried = friedman(cases);
    if (!fried.available) return { available: false, pairs: [], reason: fried.reason };
    var n = cases.length;
    var k = cases[0].length;
    var ranks = friedmanRankMatrix(cases);
    var rs = fried.rankSums;
    var sumSq = 0;
    var i;
    var j;
    for (i = 0; i < n; i++) for (j = 0; j < k; j++) sumSq += ranks[i][j] * ranks[i][j];
    var S2 = (sumSq - k * n * Math.pow(k + 1, 2) / 4) / (k - 1);
    var T2num = 0;
    for (j = 0; j < k; j++) T2num += Math.pow(rs[j] - n * (k + 1) / 2, 2);
    var T2 = S2 > 0 ? T2num / S2 : NaN;
    var A = S2 * 2 * n * (k - 1) / ((n - 1) * (k - 1));
    var B = 1 - T2 / (n * (k - 1));
    var se = Math.sqrt(A * B);
    var df = (n - 1) * (k - 1);
    var pairs = [];
    if (!(df > 0)) return { available: false, pairs: [], reason: 'Conover residual rank variance is unavailable.' };
    for (i = 0; i < k - 1; i++) {
      for (j = i + 1; j < k; j++) {
        var stat;
        var rawP;
        if (se > 0) {
          stat = (rs[i] - rs[j]) / se;
          rawP = twoSidedStudentP(stat, df);
        } else if (rs[i] === rs[j]) {
          stat = NaN;
          rawP = NaN;
        } else {
          stat = rs[i] > rs[j] ? Infinity : -Infinity;
          rawP = 0;
        }
        pairs.push({
          i: i,
          j: j,
          statistic: stat,
          rawP: rawP,
          df: df,
          estimate: meanDiff(cases, i, j),
          medianDiff: medianDiff(cases, i, j),
          ciLower: NaN,
          ciUpper: NaN,
          effectSize: NaN
        });
      }
    }
    return { available: true, pairs: pairs, df: df, method: 'Conover', calibration: 't', reason: '' };
  }

  function nemenyiAllPairs(cases) {
    var fried = friedman(cases);
    if (!fried.available) return { available: false, pairs: [], reason: fried.reason };
    var n = cases.length;
    var k = cases[0].length;
    var meanRanks = [];
    var j;
    for (j = 0; j < k; j++) meanRanks[j] = fried.rankSums[j] / n;
    var se = Math.sqrt(k * (k + 1) / (6 * n));
    var pairs = [];
    var i;
    if (!(se > 0)) return { available: false, pairs: [], reason: 'Nemenyi rank standard error is unavailable.' };
    for (i = 0; i < k - 1; i++) {
      for (j = i + 1; j < k; j++) {
        var q = Math.abs(meanRanks[i] - meanRanks[j]) / se * Math.SQRT2;
        pairs.push({
          i: i,
          j: j,
          statistic: q,
          rawP: studentizedRangeUpper(q, k),
          df: Infinity,
          estimate: meanDiff(cases, i, j),
          medianDiff: medianDiff(cases, i, j),
          ciLower: NaN,
          ciUpper: NaN,
          effectSize: NaN
        });
      }
    }
    return { available: true, pairs: pairs, method: 'Nemenyi', calibration: 'studentized-range', reason: '' };
  }

  function meanDiff(cases, i, j) {
    var s = 0;
    var n = 0;
    var r;
    for (r = 0; r < cases.length; r++) {
      var d = cases[r][i] - cases[r][j];
      if (isFinite(d)) { s += d; n++; }
    }
    return n ? s / n : NaN;
  }

  function medianDiff(cases, i, j) {
    var diffs = [];
    var r;
    for (r = 0; r < cases.length; r++) {
      var d = cases[r][i] - cases[r][j];
      if (isFinite(d)) diffs.push(d);
    }
    if (!diffs.length) return NaN;
    diffs.sort(function (a, b) { return a - b; });
    var mid = Math.floor(diffs.length / 2);
    return diffs.length % 2 ? diffs[mid] : (diffs[mid - 1] + diffs[mid]) / 2;
  }

  function pearsonCorrelation(x, y) {
    var n = Math.min(x.length, y.length);
    if (n < 2) return { r: NaN, p: NaN, n: n, method: 'pearson' };
    var sx = 0;
    var sy = 0;
    var i;
    for (i = 0; i < n; i++) { sx += x[i]; sy += y[i]; }
    var mx = sx / n;
    var my = sy / n;
    var num = 0;
    var dx = 0;
    var dy = 0;
    for (i = 0; i < n; i++) {
      var a = x[i] - mx;
      var b = y[i] - my;
      num += a * b;
      dx += a * a;
      dy += b * b;
    }
    var den = Math.sqrt(dx * dy);
    if (!(den > 0)) return { r: NaN, p: NaN, n: n, method: 'pearson', reason: 'A constant series has no defined Pearson correlation.' };
    var r = num / den;
    if (r > 1) r = 1;
    if (r < -1) r = -1;
    var df = n - 2;
    var p = NaN;
    if (df > 0 && Math.abs(r) < 1) {
      var t = r * Math.sqrt(df / (1 - r * r));
      p = twoSidedStudentP(t, df);
    } else if (Math.abs(r) === 1) p = 0;
    return { r: r, p: p, n: n, method: 'pearson' };
  }

  function spearmanCorrelation(x, y) {
    if (x.length !== y.length || x.length < 2) return { r: NaN, p: NaN, n: x.length, method: 'spearman' };
    var out = pearsonCorrelation(averageRanks(x), averageRanks(y));
    out.method = 'spearman';
    return out;
  }

  function kendallCorrelation(x, y) {
    var n = Math.min(x.length, y.length);
    if (n < 2) return { r: NaN, p: NaN, n: n, method: 'kendall-tau-b' };
    var concordant = 0;
    var discordant = 0;
    var tiesX = 0;
    var tiesY = 0;
    var i;
    var j;
    for (i = 0; i < n - 1; i++) {
      for (j = i + 1; j < n; j++) {
        var dx = x[j] - x[i];
        var dy = y[j] - y[i];
        if (dx === 0 && dy === 0) { tiesX++; tiesY++; }
        else if (dx === 0) tiesX++;
        else if (dy === 0) tiesY++;
        else if (dx * dy > 0) concordant++;
        else discordant++;
      }
    }
    var n0 = n * (n - 1) / 2;
    var den = Math.sqrt((n0 - tiesX) * (n0 - tiesY));
    if (!(den > 0)) return { r: NaN, p: NaN, n: n, method: 'kendall-tau-b', reason: 'Kendall tau-b is undefined when one series is constant.' };
    var tau = (concordant - discordant) / den;
    var xt = tieCounts(x);
    var yt = tieCounts(y);
    var T0 = n * (n - 1) * (2 * n + 5);
    var T1 = 0;
    var T2 = 0;
    var U1 = 0;
    var U2 = 0;
    var V1 = 0;
    var V2 = 0;
    xt.forEach(function (t) {
      T1 += t * (t - 1) * (2 * t + 5);
      U1 += t * (t - 1);
      V1 += t * (t - 1) * (t - 2);
    });
    yt.forEach(function (t) {
      T2 += t * (t - 1) * (2 * t + 5);
      U2 += t * (t - 1);
      V2 += t * (t - 1) * (t - 2);
    });
    var v = (T0 - T1 - T2) / 18 + (U1 * U2) / (2 * n * (n - 1)) + (V1 * V2) / (9 * n * (n - 1) * (n - 2));
    var p = NaN;
    if (v > 0) {
      var z = (concordant - discordant) / Math.sqrt(v);
      p = 2 * normalUpperTail(Math.abs(z));
    }
    return { r: tau, p: p, n: n, method: 'kendall-tau-b' };
  }

  function tieCounts(values) {
    var counts = {};
    var i;
    for (i = 0; i < values.length; i++) {
      var key = String(values[i]);
      counts[key] = (counts[key] || 0) + 1;
    }
    return Object.keys(counts).map(function (key) { return counts[key]; });
  }

  return {
    fUpperTail: fUpperTail,
    chiSquareUpperTail: chiSquareUpperTail,
    mauchly: mauchly,
    mauchlyFromW: mauchlyFromW,
    parseMissingValue: parseMissingValue,
    isMissingValue: isMissingValue,
    averageRanks: averageRanks,
    friedman: friedman,
    wilcoxonSignedRank: wilcoxonSignedRank,
    signTest: signTest,
    conoverAllPairs: conoverAllPairs,
    nemenyiAllPairs: nemenyiAllPairs,
    pearsonCorrelation: pearsonCorrelation,
    spearmanCorrelation: spearmanCorrelation,
    kendallCorrelation: kendallCorrelation,
    normalUpperTail: normalUpperTail,
    twoSidedStudentP: twoSidedStudentP,
    studentizedRangeUpper: studentizedRangeUpper
  };
});
