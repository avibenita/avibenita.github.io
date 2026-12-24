/**
 * Shared Correlations calculations.
 * Pearson/Spearman/Biweight coefficients, Kendall tau-b, stable t tails,
 * and complete-case rank-aware partial correlation.
 * Browser pages load jStat; tests may inject it on globalThis.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.StatisticoCorrelationStats = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var QR_TOL = 1e-7;
  var RESID_EPS = 1e-20;

  function getJStat() {
    if (typeof jStat !== 'undefined' && jStat) return jStat;
    if (typeof globalThis !== 'undefined' && globalThis.jStat) return globalThis.jStat;
    return null;
  }

  function finiteNumber(value) {
    if (value == null || value === '') return null;
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    var n = parseFloat(String(value).replace(/,/g, '').replace(/^\uFEFF/, '').trim());
    return Number.isFinite(n) ? n : null;
  }

  function rowField(row, header) {
    if (row == null || header == null) return undefined;
    if (Array.isArray(row)) return row[header];
    if (Object.prototype.hasOwnProperty.call(row, header)) return row[header];
    var wanted = String(header).replace(/^\uFEFF/, '').trim();
    var keys = Object.keys(row);
    for (var i = 0; i < keys.length; i++) {
      if (String(keys[i]).replace(/^\uFEFF/, '').trim() === wanted) return row[keys[i]];
    }
    return undefined;
  }

  function columnValues(rows, header) {
    return (rows || []).map(function (row) { return finiteNumber(rowField(row, header)); });
  }

  function completePairs(x, y) {
    var xs = [];
    var ys = [];
    var n = Math.min(x.length, y.length);
    for (var i = 0; i < n; i++) {
      var xi = finiteNumber(x[i]);
      var yi = finiteNumber(y[i]);
      if (xi == null || yi == null) continue;
      xs.push(xi);
      ys.push(yi);
    }
    return { x: xs, y: ys, n: xs.length };
  }

  function mean(values) {
    var s = 0;
    for (var i = 0; i < values.length; i++) s += values[i];
    return values.length ? s / values.length : NaN;
  }

  function sampleSd(values) {
    var moments = sampleMoments(values);
    return moments.sd == null ? NaN : moments.sd;
  }

  function sampleMoments(values) {
    var finite = [];
    for (var i = 0; i < (values || []).length; i++) {
      var v = finiteNumber(values[i]);
      if (v != null) finite.push(v);
    }
    var n = finite.length;
    if (!n) {
      return { n: 0, mean: null, sd: null, skew: null, kurt: null, reason: 'no-complete-observations' };
    }
    var origin = finite[0];
    var shifted = new Array(n);
    var sum = 0;
    for (var j = 0; j < n; j++) {
      shifted[j] = finite[j] - origin;
      sum += shifted[j];
    }
    var meanShift = sum / n;
    var meanValue = origin + meanShift;
    if (n < 2) {
      return { n: n, mean: meanValue, sd: null, skew: null, kurt: null, reason: 'insufficient-observations' };
    }
    var m2 = 0;
    var m3 = 0;
    var m4 = 0;
    for (var k = 0; k < n; k++) {
      var d = shifted[k] - meanShift;
      var d2 = d * d;
      m2 += d2;
      m3 += d2 * d;
      m4 += d2 * d2;
    }
    var sd = Math.sqrt(m2 / (n - 1));
    if (!(sd > 0)) {
      return { n: n, mean: meanValue, sd: 0, skew: null, kurt: null, reason: 'zero-variance' };
    }
    var skew = n >= 3 ? (n / ((n - 1) * (n - 2))) * (m3 / (sd * sd * sd)) : null;
    var kurt = n >= 4
      ? ((n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3))) * (m4 / (sd * sd * sd * sd))
        - (3 * (n - 1) * (n - 1)) / ((n - 2) * (n - 3))
      : null;
    return {
      n: n,
      mean: meanValue,
      sd: sd,
      skew: skew,
      kurt: kurt,
      reason: skew == null || kurt == null ? 'insufficient-observations' : null
    };
  }

  function centeredPearson(x, y) {
    var n = x.length;
    if (n < 2) return { r: null, reason: 'insufficient-observations' };
    var mx = mean(x);
    var my = mean(y);
    var num = 0;
    var denX = 0;
    var denY = 0;
    for (var i = 0; i < n; i++) {
      var dx = x[i] - mx;
      var dy = y[i] - my;
      num += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }
    if (denX === 0 || denY === 0) return { r: null, reason: 'zero-variance' };
    var r = num / Math.sqrt(denX * denY);
    if (!Number.isFinite(r)) return { r: null, reason: 'undefined-correlation' };
    if (r > 1) r = 1;
    if (r < -1) r = -1;
    return { r: r, reason: null };
  }

  function rStyleCorrelation(x, y) {
    var n = x.length;
    if (n < 2) return null;
    var mx = mean(x);
    var my = mean(y);
    var sxx = 0;
    var syy = 0;
    var sxy = 0;
    for (var i = 0; i < n; i++) {
      var dx = x[i] - mx;
      var dy = y[i] - my;
      sxx += dx * dx;
      syy += dy * dy;
      sxy += dx * dy;
    }
    var sdx = Math.sqrt(sxx / (n - 1));
    var sdy = Math.sqrt(syy / (n - 1));
    if (!(sdx > 0) || !(sdy > 0)) return null;
    var r = (sxy / (n - 1)) / (sdx * sdy);
    return Number.isFinite(r) ? r : null;
  }

  function pValueCorrelation(centeredR, x, y) {
    if (!Number.isFinite(centeredR)) return centeredR;
    if (Math.abs(centeredR) < 1) return centeredR;
    var alt = rStyleCorrelation(x, y);
    if (Number.isFinite(alt) && Math.abs(alt) < 1) return alt;
    // Exact linear dependence can round to |r| = 1. Use the same unit-roundoff
    // R's cov/sd correlation produces so the two-sided t tail stays positive.
    var unit = 1 - Number.EPSILON;
    return centeredR < 0 ? -unit : unit;
  }

  function logGamma(z) {
    var cof = [76.18009172947146, -86.50532032941678, 24.01409824083091, -1.231739572450155, 0.001208650973866179, -0.000005395239384953];
    var x = z;
    var y = z;
    var tmp = x + 5.5;
    tmp -= (x + 0.5) * Math.log(tmp);
    var ser = 1.000000000190015;
    for (var j = 0; j < 6; j++) ser += cof[j] / ++y;
    return -tmp + Math.log(2.5066282746310005 * ser / x);
  }

  function betaContinuedFraction(a, b, x) {
    var maxIter = 200;
    var eps = 3e-14;
    var fpmin = 1e-300;
    var qab = a + b;
    var qap = a + 1;
    var qam = a - 1;
    var c = 1;
    var d = 1 - qab * x / qap;
    if (Math.abs(d) < fpmin) d = fpmin;
    d = 1 / d;
    var h = d;
    for (var m = 1; m <= maxIter; m++) {
      var m2 = 2 * m;
      var aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d;
      if (Math.abs(d) < fpmin) d = fpmin;
      c = 1 + aa / c;
      if (Math.abs(c) < fpmin) c = fpmin;
      d = 1 / d;
      h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d;
      if (Math.abs(d) < fpmin) d = fpmin;
      c = 1 + aa / c;
      if (Math.abs(c) < fpmin) c = fpmin;
      d = 1 / d;
      var del = d * c;
      h *= del;
      if (Math.abs(del - 1) < eps) break;
    }
    return h;
  }

  function regularizedIncompleteBeta(x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var logBt = logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x);
    if (x < (a + 1) / (a + b + 2)) {
      var cf = betaContinuedFraction(a, b, x);
      if (!(cf > 0)) return 0;
      return Math.exp(logBt + Math.log(cf) - Math.log(a));
    }
    var cfUpper = betaContinuedFraction(b, a, 1 - x);
    if (!(cfUpper > 0)) return 1;
    var upper = Math.exp(logBt + Math.log(cfUpper) - Math.log(b));
    if (!Number.isFinite(upper)) return 1;
    return 1 - upper;
  }

  function normalSurvival(z) {
    var x = Math.abs(z);
    if (x < 6) {
      var js = getJStat();
      if (js && js.normal && typeof js.normal.cdf === 'function') {
        var upper = js.normal.cdf(-x, 0, 1);
        if (Number.isFinite(upper) && upper > 0) return upper;
      }
    }
    var u = x / Math.SQRT2;
    var t = 1 / (1 + 0.5 * u);
    var ans = t * Math.exp(-u * u - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
      t * (-0.82215223 + t * 0.17087277)))))))));
    return 0.5 * ans;
  }

  function twoSidedTPValue(r, df) {
    if (!Number.isFinite(r) || !Number.isFinite(df) || df <= 0) return null;
    if (Math.abs(r) === 1) return 0;
    var denom = 1 - r * r;
    if (!(denom > 0)) return 0;
    var t = Math.abs(r) * Math.sqrt(df / denom);
    if (!Number.isFinite(t)) return 0;
    var js = getJStat();
    var p = null;
    if (js && js.studentt && typeof js.studentt.cdf === 'function') {
      var upper = js.studentt.cdf(-t, df);
      if (Number.isFinite(upper) && upper > 1e-12) p = 2 * upper;
    }
    if (p == null || p === 0) {
      var x = df / (df + t * t);
      p = regularizedIncompleteBeta(x, df / 2, 0.5);
    }
    if (!Number.isFinite(p)) return null;
    if (p > 1) p = 1;
    if (p < 0) p = 0;
    return p;
  }

  function twoSidedNormalP(z) {
    if (!Number.isFinite(z)) return null;
    var p = 2 * normalSurvival(z);
    if (!Number.isFinite(p)) return null;
    if (p > 1) p = 1;
    if (p < 0) p = 0;
    return p;
  }

  function unavailable(n, reason, extra) {
    var out = {
      r: null,
      p: null,
      n: n,
      df: extra && extra.df != null ? extra.df : null,
      available: false,
      reason: reason,
      method: extra && extra.method ? extra.method : null
    };
    if (extra) {
      Object.keys(extra).forEach(function (key) {
        if (out[key] === undefined) out[key] = extra[key];
      });
    }
    return out;
  }

  function pearsonFromVectors(x, y, options) {
    var pairs = completePairs(x, y);
    var n = pairs.n;
    var method = (options && options.method) || 'Pearson';
    if (n < 2) return unavailable(n, n === 0 ? 'no-complete-pairs' : 'insufficient-observations', { method: method, df: n > 2 ? n - 2 : 0 });
    var coeff = centeredPearson(pairs.x, pairs.y);
    if (coeff.r == null) return unavailable(n, coeff.reason, { method: method, df: n - 2 });
    var df = n - 2;
    var p = df > 0 ? twoSidedTPValue(pValueCorrelation(coeff.r, pairs.x, pairs.y), df) : null;
    return {
      r: coeff.r,
      p: p,
      n: n,
      df: df,
      available: true,
      reason: df > 0 ? null : 'nonpositive-df',
      method: method,
      approximation: method === 'Spearman' || method === 'Biweight' ? 't' : null
    };
  }

  function averageRanks(values) {
    var sorted = values.map(function (val, idx) { return { val: val, idx: idx }; })
      .sort(function (a, b) { return a.val - b.val; });
    var ranks = new Array(values.length);
    for (var i = 0; i < sorted.length; i++) {
      var j = i;
      while (j < sorted.length - 1 && sorted[j].val === sorted[j + 1].val) j++;
      var avgRank = (i + j + 2) / 2;
      for (var k = i; k <= j; k++) ranks[sorted[k].idx] = avgRank;
      i = j;
    }
    return ranks;
  }

  function spearmanFromVectors(x, y) {
    var pairs = completePairs(x, y);
    if (pairs.n < 2) return unavailable(pairs.n, pairs.n === 0 ? 'no-complete-pairs' : 'insufficient-observations', { method: 'Spearman' });
    var result = pearsonFromVectors(averageRanks(pairs.x), averageRanks(pairs.y), { method: 'Spearman' });
    result.n = pairs.n;
    result.approximation = 't';
    result.methodLabel = 'Spearman rho, t approximation';
    return result;
  }

  function median(values) {
    var s = values.slice().sort(function (a, b) { return a - b; });
    var m = Math.floor(s.length / 2);
    return s.length % 2 === 0 ? (s[m - 1] + s[m]) / 2 : s[m];
  }

  function madUnscaled(values, med) {
    return median(values.map(function (v) { return Math.abs(v - med); }));
  }

  function biweightFromVectors(x, y) {
    var pairs = completePairs(x, y);
    var n = pairs.n;
    if (n < 2) return unavailable(n, n === 0 ? 'no-complete-pairs' : 'insufficient-observations', { method: 'Biweight' });
    var mx = median(pairs.x);
    var my = median(pairs.y);
    var madX = madUnscaled(pairs.x, mx);
    var madY = madUnscaled(pairs.y, my);
    if (madX === 0 || madY === 0) return unavailable(n, 'zero-mad', { method: 'Biweight', df: n - 2 });
    var xp = [];
    var yp = [];
    for (var i = 0; i < n; i++) {
      var ux = (pairs.x[i] - mx) / (9 * madX);
      var uy = (pairs.y[i] - my) / (9 * madY);
      var wx = Math.abs(ux) < 1 ? Math.pow(1 - ux * ux, 2) : 0;
      var wy = Math.abs(uy) < 1 ? Math.pow(1 - uy * uy, 2) : 0;
      xp.push((pairs.x[i] - mx) * wx);
      yp.push((pairs.y[i] - my) * wy);
    }
    var num = 0;
    var denX = 0;
    var denY = 0;
    for (var k = 0; k < n; k++) {
      num += xp[k] * yp[k];
      denX += xp[k] * xp[k];
      denY += yp[k] * yp[k];
    }
    if (denX === 0 || denY === 0) return unavailable(n, 'zero-variance', { method: 'Biweight', df: n - 2 });
    var r = num / Math.sqrt(denX * denY);
    if (r > 1) r = 1;
    if (r < -1) r = -1;
    var df = n - 2;
    return {
      r: r,
      p: df > 0 ? twoSidedTPValue(r, df) : null,
      n: n,
      df: df,
      available: true,
      reason: df > 0 ? null : 'nonpositive-df',
      method: 'Biweight',
      approximation: 't',
      methodLabel: 'Biweight midcorrelation, t approximation'
    };
  }

  function tieMoments(values) {
    var freq = Object.create(null);
    for (var i = 0; i < values.length; i++) {
      var key = String(values[i]);
      freq[key] = (freq[key] || 0) + 1;
    }
    var ties = 0;
    var vt = 0;
    var v1 = 0;
    var v2 = 0;
    Object.keys(freq).forEach(function (key) {
      var t = freq[key];
      if (t < 2) return;
      ties += t * (t - 1) / 2;
      vt += t * (t - 1) * (2 * t + 5);
      v1 += t * (t - 1);
      v2 += t * (t - 1) * (t - 2);
    });
    return { ties: ties, vt: vt, v1: v1, v2: v2 };
  }

  function kendallFromVectors(x, y) {
    var pairs = completePairs(x, y);
    var n = pairs.n;
    if (n < 2) return unavailable(n, n === 0 ? 'no-complete-pairs' : 'insufficient-observations', { method: 'Kendall' });
    var concordant = 0;
    var discordant = 0;
    for (var i = 0; i < n - 1; i++) {
      for (var j = i + 1; j < n; j++) {
        var dx = pairs.x[j] - pairs.x[i];
        var dy = pairs.y[j] - pairs.y[i];
        var prod = dx * dy;
        if (prod > 0) concordant++;
        else if (prod < 0) discordant++;
      }
    }
    var tx = tieMoments(pairs.x);
    var ty = tieMoments(pairs.y);
    var n0 = n * (n - 1) / 2;
    var denom = Math.sqrt((n0 - tx.ties) * (n0 - ty.ties));
    if (!(denom > 0)) return unavailable(n, 'zero-variance', { method: 'Kendall' });
    var tau = (concordant - discordant) / denom;
    if (tau > 1) tau = 1;
    if (tau < -1) tau = -1;
    var S = tau * denom;
    var v0 = n * (n - 1) * (2 * n + 5);
    var varS = (v0 - tx.vt - ty.vt) / 18;
    if (n > 1) varS += (tx.v1 * ty.v1) / (2 * n * (n - 1));
    if (n > 2) varS += (tx.v2 * ty.v2) / (9 * n * (n - 1) * (n - 2));
    var p = null;
    if (n >= 3 && varS > 0) p = twoSidedNormalP(S / Math.sqrt(varS));
    return {
      r: tau,
      p: p,
      n: n,
      df: null,
      available: true,
      reason: p == null ? 'unavailable-variance' : null,
      method: 'Kendall',
      approximation: 'normal-ties',
      methodLabel: 'Kendall tau-b, tie-corrected normal approximation'
    };
  }

  function diagonalResult(values, method) {
    var finite = [];
    for (var i = 0; i < values.length; i++) {
      var v = finiteNumber(values[i]);
      if (v != null) finite.push(v);
    }
    var n = finite.length;
    if (n < 2) return unavailable(n, n === 0 ? 'no-complete-pairs' : 'insufficient-observations', { method: method, diagonal: true });
    if (sampleSd(finite) === 0) return unavailable(n, 'zero-variance', { method: method, diagonal: true });
    return { r: 1, p: null, n: n, df: n - 2, available: true, reason: null, method: method, diagonal: true };
  }

  function correlateVectors(x, y, method) {
    if (method === 'Spearman') return spearmanFromVectors(x, y);
    if (method === 'Kendall') return kendallFromVectors(x, y);
    if (method === 'Biweight') return biweightFromVectors(x, y);
    return pearsonFromVectors(x, y, { method: 'Pearson' });
  }

  function correlationMatrix(rows, headers, method) {
    var n = headers.length;
    var matrix = [];
    for (var i = 0; i < n; i++) {
      matrix[i] = [];
      var colI = columnValues(rows, headers[i]);
      for (var j = 0; j < n; j++) {
        if (i === j) matrix[i][j] = diagonalResult(colI, method || 'Pearson');
        else matrix[i][j] = correlateVectors(colI, columnValues(rows, headers[j]), method || 'Pearson');
      }
    }
    return matrix;
  }

  function completeCaseTable(rows, names) {
    var table = [];
    (rows || []).forEach(function (row) {
      var values = names.map(function (name) { return finiteNumber(rowField(row, name)); });
      if (values.some(function (v) { return v == null; })) return;
      table.push(values);
    });
    return table;
  }

  function columnOf(table, index) {
    return table.map(function (row) { return row[index]; });
  }

  function scaledCenteredColumns(columns) {
    return columns.map(function (col) {
      var m = mean(col);
      var centered = col.map(function (v) { return v - m; });
      var ss = 0;
      for (var i = 0; i < centered.length; i++) ss += centered[i] * centered[i];
      var scale = Math.sqrt(ss);
      if (!(scale > 0)) scale = 1;
      return centered.map(function (v) { return v / scale; });
    });
  }

  function qrResidualize(y, predictors) {
    var n = y.length;
    var cols = [new Array(n).fill(1)].concat(scaledCenteredColumns(predictors));
    var p = cols.length;
    var A = [];
    for (var i = 0; i < n; i++) {
      A[i] = [];
      for (var j = 0; j < p; j++) A[i][j] = cols[j][i];
    }
    var pivot = [];
    for (var c = 0; c < p; c++) pivot[c] = c;
    var qty = y.slice();
    var rank = 0;
    var leadNorm = 0;
    var maxSteps = Math.min(n, p);
    for (var k = 0; k < maxSteps; k++) {
      var best = k;
      var bestNorm = -1;
      for (var j = k; j < p; j++) {
        var ss = 0;
        for (var r = k; r < n; r++) ss += A[r][j] * A[r][j];
        if (ss > bestNorm) {
          bestNorm = ss;
          best = j;
        }
      }
      if (best !== k) {
        for (var rr = 0; rr < n; rr++) {
          var tmp = A[rr][k];
          A[rr][k] = A[rr][best];
          A[rr][best] = tmp;
        }
        var tp = pivot[k];
        pivot[k] = pivot[best];
        pivot[best] = tp;
      }
      var norm = 0;
      for (var i2 = k; i2 < n; i2++) norm += A[i2][k] * A[i2][k];
      norm = Math.sqrt(norm);
      if (k === 0) leadNorm = norm;
      if (!(norm > QR_TOL * (leadNorm || 1))) break;

      var alpha = A[k][k] >= 0 ? -norm : norm;
      var v = [];
      for (var i3 = k; i3 < n; i3++) v[i3 - k] = A[i3][k];
      v[0] -= alpha;
      var vNorm = 0;
      for (var t = 0; t < v.length; t++) vNorm += v[t] * v[t];
      if (!(vNorm > 0)) break;
      for (var col = k; col < p; col++) {
        var dot = 0;
        for (var i4 = k; i4 < n; i4++) dot += v[i4 - k] * A[i4][col];
        var scale = 2 * dot / vNorm;
        for (var i5 = k; i5 < n; i5++) A[i5][col] -= scale * v[i5 - k];
      }
      var yDot = 0;
      for (var i6 = k; i6 < n; i6++) yDot += v[i6 - k] * qty[i6];
      var yScale = 2 * yDot / vNorm;
      for (var i7 = k; i7 < n; i7++) qty[i7] -= yScale * v[i7 - k];
      A[k][k] = alpha;
      rank++;
    }

    var fittedQ = qty.slice();
    for (var z = rank; z < n; z++) fittedQ[z] = 0;
    for (var k2 = rank - 1; k2 >= 0; k2--) {
      var v2 = [];
      v2[0] = A[k2][k2] >= 0 ? A[k2][k2] : A[k2][k2];
      // Reconstruct Householder vector from stored R diagonal is incomplete.
      // Residuals are recovered below from the transformed y instead.
    }

    var residual = y.slice();
    var used = [];
    for (var u = 0; u < rank; u++) used.push(pivot[u]);
    var independentPredictors = [];
    used.forEach(function (idx) {
      if (idx > 0) independentPredictors.push(idx - 1);
    });
    independentPredictors.sort(function (a, b) { return a - b; });

    var fitted = fitLeastSquares(y, predictors, independentPredictors);
    for (var i8 = 0; i8 < n; i8++) residual[i8] = y[i8] - fitted[i8];
    var dropped = [];
    for (var d = 0; d < predictors.length; d++) {
      if (independentPredictors.indexOf(d) === -1) dropped.push(d);
    }
    return {
      residual: residual,
      rank: Math.max(0, rank - 1),
      designRank: rank,
      dropped: dropped,
      independent: independentPredictors
    };
  }

  function fitLeastSquares(y, predictors, independent) {
    var n = y.length;
    var cols = [new Array(n).fill(1)];
    independent.forEach(function (idx) { cols.push(predictors[idx]); });
    var p = cols.length;
    var xtx = [];
    var xty = [];
    for (var a = 0; a < p; a++) {
      xtx[a] = [];
      xty[a] = 0;
      for (var b = 0; b < p; b++) xtx[a][b] = 0;
    }
    var means = cols.map(function (col, idx) { return idx === 0 ? 0 : mean(col); });
    var scales = cols.map(function (col, idx) {
      if (idx === 0) return 1;
      var ss = 0;
      for (var i = 0; i < n; i++) {
        var d = col[i] - means[idx];
        ss += d * d;
      }
      var s = Math.sqrt(ss);
      return s > 0 ? s : 1;
    });
    var yMean = mean(y);
    for (var i = 0; i < n; i++) {
      var row = [];
      for (var c = 0; c < p; c++) row[c] = c === 0 ? 1 : (cols[c][i] - means[c]) / scales[c];
      var yi = y[i] - yMean;
      for (var a2 = 0; a2 < p; a2++) {
        xty[a2] += row[a2] * yi;
        for (var b2 = a2; b2 < p; b2++) xtx[a2][b2] += row[a2] * row[b2];
      }
    }
    for (var a3 = 0; a3 < p; a3++) {
      for (var b3 = 0; b3 < a3; b3++) xtx[a3][b3] = xtx[b3][a3];
    }
    var beta = solveSymmetric(xtx, xty);
    return y.map(function (yi, i) {
      var pred = yMean + beta[0];
      for (var c2 = 1; c2 < p; c2++) pred += beta[c2] * ((cols[c2][i] - means[c2]) / scales[c2]);
      return pred;
    });
  }

  function solveSymmetric(matrix, rhs) {
    var n = matrix.length;
    var A = matrix.map(function (row, i) { return row.concat([rhs[i]]); });
    for (var i = 0; i < n; i++) {
      var maxRow = i;
      for (var k = i + 1; k < n; k++) {
        if (Math.abs(A[k][i]) > Math.abs(A[maxRow][i])) maxRow = k;
      }
      var tmp = A[i];
      A[i] = A[maxRow];
      A[maxRow] = tmp;
      var pivot = A[i][i];
      if (Math.abs(pivot) < 1e-18) pivot = pivot < 0 ? -1e-18 : 1e-18;
      for (var j = i; j <= n; j++) A[i][j] /= pivot;
      for (var r = 0; r < n; r++) {
        if (r === i) continue;
        var factor = A[r][i];
        for (var c = i; c <= n; c++) A[r][c] -= factor * A[i][c];
      }
    }
    return A.map(function (row) { return row[n]; });
  }

  function fisherInterval(r, n, q) {
    var denom = n - q - 3;
    if (!Number.isFinite(r) || denom < 1) return null;
    if (Math.abs(r) >= 1) return { lo: r > 0 ? 1 : -1, hi: r > 0 ? 1 : -1 };
    var z = Math.atanh(r);
    var se = 1 / Math.sqrt(denom);
    var z95 = 1.959963984540054;
    return { lo: Math.tanh(z - z95 * se), hi: Math.tanh(z + z95 * se) };
  }

  function residualSumSquares(values) {
    var ss = 0;
    for (var i = 0; i < values.length; i++) ss += values[i] * values[i];
    return ss;
  }

  function partialCorrelation(rows, xName, yName, controlNames) {
    var controls = (controlNames || []).filter(function (name) {
      return name && name !== xName && name !== yName;
    });
    var names = [xName, yName].concat(controls);
    var table = completeCaseTable(rows, names);
    var n = table.length;
    var x = columnOf(table, 0);
    var y = columnOf(table, 1);
    var unadjusted = pearsonFromVectors(x, y, { method: 'Pearson' });
    var base = {
      x: xName,
      y: yName,
      controls: controls.slice(),
      n: n,
      unadjusted: unadjusted,
      droppedControls: [],
      q: 0,
      method: 'partial-pearson'
    };
    if (n < 2) {
      return Object.assign(base, unavailable(n, n === 0 ? 'no-complete-pairs' : 'insufficient-observations', { df: 0 }), {
        correlation: null,
        pValue: null,
        lo: null,
        hi: null
      });
    }
    if (!controls.length) {
      var ordinaryCi = fisherInterval(unadjusted.r, n, 0);
      return Object.assign(base, unadjusted, {
        correlation: unadjusted.r,
        pValue: unadjusted.p,
        lo: ordinaryCi ? ordinaryCi.lo : null,
        hi: ordinaryCi ? ordinaryCi.hi : null,
        q: 0
      });
    }

    var predictors = controls.map(function (_, idx) { return columnOf(table, idx + 2); });
    var rx = qrResidualize(x, predictors);
    var ry = qrResidualize(y, predictors);
    var q = Math.max(rx.rank, ry.rank);
    var dropped = [];
    var droppedIdx = {};
    rx.dropped.concat(ry.dropped).forEach(function (idx) { droppedIdx[idx] = true; });
    Object.keys(droppedIdx).forEach(function (key) { dropped.push(controls[Number(key)]); });
    var df = Math.max(0, n - q - 2);
    base.q = q;
    base.droppedControls = dropped;
    base.df = df;
    base.residuals = { x: rx.residual, y: ry.residual };

    if (sampleSd(x) === 0 || sampleSd(y) === 0) {
      return Object.assign(base, unavailable(n, 'zero-variance', { df: df }), {
        correlation: null, pValue: null, lo: null, hi: null
      });
    }
    if (residualSumSquares(rx.residual) <= RESID_EPS || residualSumSquares(ry.residual) <= RESID_EPS) {
      return Object.assign(base, unavailable(n, 'zero-residual-variance', { df: df }), {
        correlation: null, pValue: null, lo: null, hi: null
      });
    }
    var coeff = centeredPearson(rx.residual, ry.residual);
    if (coeff.r == null) {
      return Object.assign(base, unavailable(n, coeff.reason, { df: df }), {
        correlation: null, pValue: null, lo: null, hi: null
      });
    }
    var p = df > 0 ? twoSidedTPValue(pValueCorrelation(coeff.r, rx.residual, ry.residual), df) : null;
    var ci = fisherInterval(coeff.r, n, q);
    return Object.assign(base, {
      r: coeff.r,
      correlation: coeff.r,
      p: p,
      pValue: p,
      df: df,
      available: true,
      reason: df > 0 ? null : 'nonpositive-df',
      lo: ci ? ci.lo : null,
      hi: ci ? ci.hi : null
    });
  }

  function formatExportP(p) {
    if (p == null || !Number.isFinite(p)) return '';
    if (p === 0) return '0';
    if (p < 1e-4) return p.toExponential(6);
    return String(p);
  }

  return {
    finiteNumber: finiteNumber,
    rowField: rowField,
    columnValues: columnValues,
    completePairs: completePairs,
    pearson: pearsonFromVectors,
    spearman: spearmanFromVectors,
    kendall: kendallFromVectors,
    biweight: biweightFromVectors,
    correlateVectors: correlateVectors,
    correlationMatrix: correlationMatrix,
    partialCorrelation: partialCorrelation,
    fisherInterval: fisherInterval,
    twoSidedTPValue: twoSidedTPValue,
    formatExportP: formatExportP,
    averageRanks: averageRanks,
    sampleMoments: sampleMoments
  };
});
