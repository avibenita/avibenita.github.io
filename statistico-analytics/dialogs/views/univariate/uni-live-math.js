/**
 * Live univariate math: power transforms, density, robust location, and group tests.
 * Self-contained so the task pane can update while a slider moves.
 */
(function (global) {
  'use strict';

  function mean(xs) {
    var s = 0;
    for (var i = 0; i < xs.length; i++) s += xs[i];
    return xs.length ? s / xs.length : NaN;
  }

  function quantile(sorted, p) {
    if (!sorted.length) return NaN;
    var pos = (sorted.length - 1) * p;
    var lo = Math.floor(pos);
    var hi = Math.ceil(pos);
    if (lo === hi) return sorted[lo];
    return sorted[lo] * (hi - pos) + sorted[hi] * (pos - lo);
  }

  function sampleMoments(xs) {
    var n = xs.length;
    var sorted = xs.slice().sort(function (a, b) { return a - b; });
    var m = mean(xs);
    var m2 = 0;
    var m3 = 0;
    var m4 = 0;
    for (var i = 0; i < n; i++) {
      var d = xs[i] - m;
      m2 += d * d;
      m3 += d * d * d;
      m4 += d * d * d * d;
    }
    var variance = n > 1 ? m2 / (n - 1) : 0;
    var sd = Math.sqrt(variance);
    var skew = 0;
    var kurt = 0;
    if (n >= 3 && sd > 0) {
      skew = (n / ((n - 1) * (n - 2))) * xs.reduce(function (acc, v) {
        return acc + Math.pow((v - m) / sd, 3);
      }, 0);
    }
    if (n >= 4 && sd > 0) {
      kurt = ((n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3))) * xs.reduce(function (acc, v) {
        return acc + Math.pow((v - m) / sd, 4);
      }, 0) - (3 * (n - 1) * (n - 1)) / ((n - 2) * (n - 3));
    }
    var q1 = quantile(sorted, 0.25);
    var q3 = quantile(sorted, 0.75);
    var med = quantile(sorted, 0.5);
    var absDev = xs.map(function (v) { return Math.abs(v - med); }).sort(function (a, b) { return a - b; });
    return {
      n: n,
      mean: m,
      sd: sd,
      variance: variance,
      skewness: skew,
      kurtosis: kurt,
      min: sorted[0],
      max: sorted[n - 1],
      q1: q1,
      median: med,
      q3: q3,
      iqr: q3 - q1,
      mad: quantile(absDev, 0.5) * 1.4826
    };
  }

  function normalCdf(z) {
    var t = 1 / (1 + 0.2316419 * Math.abs(z));
    var d = 0.3989422804014327 * Math.exp(-z * z / 2);
    var p = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return z >= 0 ? 1 - p : p;
  }

  function normalInv(p) {
    var a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    var b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    var c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    var d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    var plow = 0.02425;
    var phigh = 1 - plow;
    var q;
    var r;
    if (p < plow) {
      q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
        ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    if (p > phigh) {
      q = Math.sqrt(-2 * Math.log(1 - p));
      return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
        ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    q = p - 0.5;
    r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }

  function boxCox(y, lambda) {
    if (!(y > 0)) return NaN;
    if (Math.abs(lambda) < 1e-8) return Math.log(y);
    return (Math.pow(y, lambda) - 1) / lambda;
  }

  function yeoJohnson(y, lambda) {
    if (y >= 0) {
      if (Math.abs(lambda) < 1e-8) return Math.log(y + 1);
      return (Math.pow(y + 1, lambda) - 1) / lambda;
    }
    if (Math.abs(lambda - 2) < 1e-8) return -Math.log(1 - y);
    return -(Math.pow(1 - y, 2 - lambda) - 1) / (2 - lambda);
  }

  function transformKind(values) {
    for (var i = 0; i < values.length; i++) {
      if (!(values[i] > 0)) return 'yeojohnson';
    }
    return 'boxcox';
  }

  function transformOne(y, lambda, kind) {
    return kind === 'yeojohnson' ? yeoJohnson(y, lambda) : boxCox(y, lambda);
  }

  function transformSeries(values, lambda, kind) {
    var use = kind || transformKind(values);
    var out = [];
    for (var i = 0; i < values.length; i++) {
      var z = transformOne(values[i], lambda, use);
      if (isFinite(z)) out.push(z);
    }
    return out;
  }

  function profileLogLik(values, lambda, kind) {
    var n = values.length;
    var z = [];
    var jac = 0;
    for (var i = 0; i < n; i++) {
      var y = values[i];
      var t = transformOne(y, lambda, kind);
      if (!isFinite(t)) return -Infinity;
      z.push(t);
      if (kind === 'boxcox') jac += Math.log(y);
      else jac += (y >= 0 ? 1 : -1) * Math.log(Math.abs(y) + 1);
    }
    var m = mean(z);
    var ss = 0;
    for (var j = 0; j < n; j++) ss += (z[j] - m) * (z[j] - m);
    var sigma2 = ss / n;
    if (!(sigma2 > 0)) return -Infinity;
    return -n / 2 * Math.log(sigma2) + (lambda - 1) * jac;
  }

  function familyBlock(values, mode) {
    var neg = 0;
    var zero = 0;
    for (var i = 0; i < values.length; i++) {
      if (!(values[i] > 0)) {
        if (values[i] < 0) neg++;
        else zero++;
      }
    }
    if (mode === 'sqrt' && neg) {
      return 'Square root needs every value to be zero or positive. '
        + neg + (neg === 1 ? ' value is negative' : ' values are negative')
        + ', so no offset is added.';
    }
    if ((mode === 'log' || mode === 'boxcox') && (neg || zero)) {
      var bits = [];
      if (zero) bits.push(zero + (zero === 1 ? ' value is zero' : ' values are zero'));
      if (neg) bits.push(neg + (neg === 1 ? ' value is negative' : ' values are negative'));
      var name = mode === 'log' ? 'Natural log' : 'Box–Cox';
      return name + ' needs every value to be positive. ' + bits.join(' and ') + ', so no offset is added.';
    }
    return '';
  }

  function applyFamily(y, mode, lambda) {
    if (mode === 'log') return y > 0 ? Math.log(y) : NaN;
    if (mode === 'sqrt') return y >= 0 ? Math.sqrt(y) : NaN;
    if (mode === 'boxcox') return boxCox(y, lambda);
    return y;
  }

  function estimateBoxCoxLambda(values) {
    if (familyBlock(values, 'boxcox')) return null;
    var best = 1;
    var bestLl = -Infinity;
    for (var step = -40; step <= 40; step++) {
      var lambda = step / 20;
      var ll = profileLogLik(values, lambda, 'boxcox');
      if (ll > bestLl) {
        bestLl = ll;
        best = lambda;
      }
    }
    return { lambda: Math.round(best * 100) / 100, logLik: bestLl };
  }

  function optimalLambda(values) {
    var kind = transformKind(values);
    var best = 1;
    var bestLl = -Infinity;
    for (var step = -40; step <= 40; step++) {
      var lambda = step / 20;
      var ll = profileLogLik(values, lambda, kind);
      if (ll > bestLl) {
        bestLl = ll;
        best = lambda;
      }
    }
    return { lambda: Math.round(best * 100) / 100, kind: kind, logLik: bestLl };
  }

  function jarqueBera(xs) {
    var n = xs.length;
    var stats = sampleMoments(xs);
    if (!(n >= 3) || !(stats.sd > 0)) return { statistic: NaN, pValue: NaN };
    var m = stats.mean;
    var sd = Math.sqrt(xs.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0) / n);
    var s3 = 0;
    var s4 = 0;
    for (var i = 0; i < n; i++) {
      var u = (xs[i] - m) / sd;
      s3 += u * u * u;
      s4 += u * u * u * u;
    }
    s3 /= n;
    s4 /= n;
    var jb = (n / 6) * (s3 * s3 + Math.pow(s4 - 3, 2) / 4);
    return { statistic: jb, pValue: Math.exp(-jb / 2) };
  }

  function andersonDarling(xs) {
    var n = xs.length;
    if (n < 8) return { statistic: NaN, pValue: NaN };
    var stats = sampleMoments(xs);
    if (!(stats.sd > 0)) return { statistic: NaN, pValue: NaN };
    var sorted = xs.slice().sort(function (a, b) { return a - b; });
    var sum = 0;
    for (var i = 0; i < n; i++) {
      var Fi = normalCdf((sorted[i] - stats.mean) / stats.sd);
      var Fni = normalCdf((sorted[n - 1 - i] - stats.mean) / stats.sd);
      sum += (2 * i + 1) * (Math.log(Math.max(Fi, 1e-12)) + Math.log(Math.max(1 - Fni, 1e-12)));
    }
    var a2 = -n - sum / n;
    var adj = a2 * (1 + 0.75 / n + 2.25 / (n * n));
    var p;
    if (adj < 0.2) p = 1 - Math.exp(-13.436 + 101.14 * adj - 223.73 * adj * adj);
    else if (adj < 0.34) p = 1 - Math.exp(-8.318 + 42.796 * adj - 59.938 * adj * adj);
    else if (adj < 0.6) p = Math.exp(0.9177 - 4.279 * adj - 1.38 * adj * adj);
    else p = Math.exp(1.2937 - 5.709 * adj + 0.0186 * adj * adj);
    return { statistic: adj, pValue: Math.max(0, Math.min(1, p)) };
  }

  function shapiroWilk(data) {
    var n = data.length;
    if (n < 3 || n > 5000) return { statistic: NaN, pValue: NaN };
    var sorted = data.slice().sort(function (a, b) { return a - b; });
    var xm = mean(sorted);
    var scores = [];
    for (var i = 0; i < n; i++) scores.push(normalInv((i + 1 - 0.375) / (n + 0.25)));
    var sm = mean(scores);
    var num = 0;
    var dx = 0;
    var ds = 0;
    for (var j = 0; j < n; j++) {
      var xv = sorted[j] - xm;
      var sv = scores[j] - sm;
      num += xv * sv;
      dx += xv * xv;
      ds += sv * sv;
    }
    if (!(dx > 0) || !(ds > 0)) return { statistic: NaN, pValue: NaN };
    var W = (num * num) / (dx * ds);
    W = Math.min(1 - 1e-12, Math.max(0, W));
    var u = Math.log(n);
    var v = Math.log(u);
    var mu = -1.2725 + 1.0521 * (v - u);
    var sig = 1.0308 - 0.26758 * (v + 2 / u);
    var z = (Math.log(1 - W) - mu) / sig;
    var pValue = 1 - normalCdf(z);
    if (n <= 11) {
      var lnW = Math.log(1 - W);
      var lnN = Math.log(n);
      z = (-lnW - 0.8 - 0.15 * lnN) / (0.6 + 0.12 * lnN);
      pValue = 1 - normalCdf(z);
    }
    return { statistic: W, pValue: Math.max(1e-12, Math.min(1 - 1e-12, pValue)) };
  }

  function normality(xs) {
    return {
      shapiro: shapiroWilk(xs),
      anderson: andersonDarling(xs),
      jarque: jarqueBera(xs)
    };
  }

  function normalityHolds(report, alpha) {
    var a = alpha == null ? 0.05 : alpha;
    var tests = [report.shapiro, report.anderson, report.jarque];
    var seen = 0;
    for (var i = 0; i < tests.length; i++) {
      if (!isFinite(tests[i].pValue)) continue;
      seen++;
      if (tests[i].pValue < a) return false;
    }
    return seen > 0;
  }

  function silvermanBandwidth(xs) {
    var stats = sampleMoments(xs);
    var sigma = Math.min(stats.sd, stats.iqr / 1.34 || stats.sd);
    if (!(sigma > 0)) sigma = stats.sd || 1;
    return 0.9 * sigma * Math.pow(xs.length, -0.2);
  }

  function kde(xs, multiplier, pointCount) {
    var n = xs.length;
    var min = Math.min.apply(null, xs);
    var max = Math.max.apply(null, xs);
    var pad = (max - min) * 0.08 || 1;
    var h = Math.max(silvermanBandwidth(xs) * (multiplier || 1), 1e-9);
    var count = pointCount || 80;
    var gridX = [];
    var gridY = [];
    var inv = 1 / (n * h * Math.sqrt(2 * Math.PI));
    for (var i = 0; i <= count; i++) {
      var x = (min - pad) + (max - min + 2 * pad) * (i / count);
      var sum = 0;
      for (var j = 0; j < n; j++) {
        var u = (x - xs[j]) / h;
        sum += Math.exp(-0.5 * u * u);
      }
      gridX.push(x);
      gridY.push(sum * inv);
    }
    return { xs: gridX, ys: gridY, bandwidth: h };
  }

  function findPeaks(grid) {
    var ys = grid.ys;
    var xs = grid.xs;
    var maxY = 0;
    for (var i = 0; i < ys.length; i++) if (ys[i] > maxY) maxY = ys[i];
    var raw = [];
    for (var k = 1; k < ys.length - 1; k++) {
      if (ys[k] >= ys[k - 1] && ys[k] > ys[k + 1] && ys[k] >= maxY * 0.15) {
        raw.push({ index: k, x: xs[k], y: ys[k] });
      }
    }
    raw.sort(function (a, b) { return b.y - a.y; });
    var span = xs[xs.length - 1] - xs[0] || 1;
    var kept = [];
    raw.forEach(function (peak) {
      var near = kept.some(function (other) { return Math.abs(other.x - peak.x) < span * 0.08; });
      if (!near) kept.push(peak);
    });
    kept.sort(function (a, b) { return a.x - b.x; });
    kept.forEach(function (peak, idx) {
      var left = idx === 0 ? 0 : Math.floor((kept[idx - 1].index + peak.index) / 2);
      var right = idx === kept.length - 1 ? ys.length - 1 : Math.floor((peak.index + kept[idx + 1].index) / 2);
      var valley = peak.y;
      for (var v = left; v <= right; v++) if (v !== peak.index && ys[v] < valley) valley = ys[v];
      peak.lo = xs[left];
      peak.hi = xs[right];
      peak.secondary = peak.y < maxY * 0.98;
      peak.separated = valley < peak.y * 0.72;
    });
    return kept;
  }

  function binCount(method, xs) {
    var n = xs.length;
    var stats = sampleMoments(xs);
    var range = stats.max - stats.min;
    var count = 10;
    if (method === 'sturges') count = Math.ceil(Math.log(n) / Math.LN2 + 1);
    else if (method === 'scott') {
      var h = 3.5 * stats.sd * Math.pow(n, -1 / 3);
      count = h > 0 ? Math.ceil(range / h) : 10;
    } else if (method === 'fd') {
      var width = 2 * stats.iqr * Math.pow(n, -1 / 3);
      count = width > 0 ? Math.ceil(range / width) : binCount('scott', xs);
    }
    if (!isFinite(count) || count < 1) count = 10;
    return Math.max(5, Math.min(60, count));
  }

  function tailLimits(xs, proportion) {
    var sorted = xs.slice().sort(function (a, b) { return a - b; });
    var p = Math.max(0, Math.min(0.25, proportion || 0));
    return { lo: quantile(sorted, p), hi: quantile(sorted, 1 - p), p: p };
  }

  function winsorize(xs, proportion) {
    var lim = tailLimits(xs, proportion);
    return xs.map(function (v) { return Math.min(lim.hi, Math.max(lim.lo, v)); });
  }

  function trimMask(xs, proportion) {
    var lim = tailLimits(xs, proportion);
    return xs.map(function (v) { return v < lim.lo || v > lim.hi; });
  }

  function chi2Survival(x, df) {
    if (!(x > 0)) return 1;
    if (df === 2) return Math.exp(-x / 2);
    var h = 2 / (9 * df);
    var z = (Math.pow(x / df, 1 / 3) - (1 - h)) / Math.sqrt(h);
    return 1 - normalCdf(z);
  }

  function logGamma(z) {
    var p = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
    z -= 1;
    var x = 0.99999999999980993;
    for (var i = 0; i < p.length; i++) x += p[i] / (z + i + 1);
    var t = z + p.length - 0.5;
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
    for (var m = 1; m <= 120; m++) {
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
      if (Math.abs(del - 1) < 3e-8) break;
    }
    return h;
  }

  function regularizedBeta(x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var lnBeta = logGamma(a) + logGamma(b) - logGamma(a + b);
    if (x < (a + 1) / (a + b + 2)) {
      var front = Math.exp(a * Math.log(x) + b * Math.log(1 - x) - lnBeta) / a;
      return front * betacf(a, b, x);
    }
    var back = Math.exp(b * Math.log(1 - x) + a * Math.log(x) - lnBeta) / b;
    return 1 - back * betacf(b, a, 1 - x);
  }

  function fSurvival(F, d1, d2) {
    if (!(F > 0) || !(d1 > 0) || !(d2 > 0)) return 1;
    var x = d2 / (d2 + d1 * F);
    return regularizedBeta(x, d2 / 2, d1 / 2);
  }

  function oneWayAnova(groups) {
    var grand = [];
    groups.forEach(function (g) { grand = grand.concat(g); });
    var n = grand.length;
    var k = groups.length;
    if (k < 2 || n <= k) return { f: NaN, pValue: NaN, df1: k - 1, df2: n - k };
    var gm = mean(grand);
    var ssb = 0;
    var ssw = 0;
    groups.forEach(function (g) {
      if (!g.length) return;
      var m = mean(g);
      ssb += g.length * (m - gm) * (m - gm);
      for (var i = 0; i < g.length; i++) ssw += (g[i] - m) * (g[i] - m);
    });
    var df1 = k - 1;
    var df2 = n - k;
    var f = (ssb / df1) / (ssw / df2);
    return { f: f, pValue: fSurvival(f, df1, df2), df1: df1, df2: df2 };
  }

  function levene(groups) {
    var abs = groups.map(function (g) {
      var sorted = g.slice().sort(function (a, b) { return a - b; });
      var med = quantile(sorted, 0.5);
      return g.map(function (v) { return Math.abs(v - med); });
    });
    var anova = oneWayAnova(abs);
    return { w: anova.f, pValue: anova.pValue, df1: anova.df1, df2: anova.df2 };
  }

  function kruskalWallis(groups) {
    var tagged = [];
    groups.forEach(function (g, gi) {
      g.forEach(function (v) { tagged.push({ v: v, g: gi }); });
    });
    tagged.sort(function (a, b) { return a.v - b.v; });
    var i = 0;
    while (i < tagged.length) {
      var j = i;
      while (j < tagged.length && tagged[j].v === tagged[i].v) j++;
      var avg = (i + 1 + j) / 2;
      for (var t = i; t < j; t++) tagged[t].rank = avg;
      i = j;
    }
    var n = tagged.length;
    var k = groups.length;
    var rankSum = groups.map(function () { return 0; });
    var counts = groups.map(function () { return 0; });
    tagged.forEach(function (row) {
      rankSum[row.g] += row.rank;
      counts[row.g] += 1;
    });
    var h = 0;
    for (var g = 0; g < k; g++) {
      if (!counts[g]) continue;
      h += (rankSum[g] * rankSum[g]) / counts[g];
    }
    h = (12 / (n * (n + 1))) * h - 3 * (n + 1);
    return { h: h, pValue: chi2Survival(h, k - 1), df: k - 1 };
  }

  function theoreticalQuantiles(n) {
    var out = [];
    for (var i = 1; i <= n; i++) out.push(normalInv((i - 0.375) / (n + 0.25)));
    return out;
  }

  global.UniLiveMath = {
    mean: mean,
    quantile: quantile,
    sampleMoments: sampleMoments,
    normalCdf: normalCdf,
    normalInv: normalInv,
    boxCox: boxCox,
    yeoJohnson: yeoJohnson,
    transformKind: transformKind,
    transformSeries: transformSeries,
    familyBlock: familyBlock,
    applyFamily: applyFamily,
    estimateBoxCoxLambda: estimateBoxCoxLambda,
    optimalLambda: optimalLambda,
    normality: normality,
    normalityHolds: normalityHolds,
    kde: kde,
    findPeaks: findPeaks,
    binCount: binCount,
    tailLimits: tailLimits,
    winsorize: winsorize,
    trimMask: trimMask,
    levene: levene,
    oneWayAnova: oneWayAnova,
    kruskalWallis: kruskalWallis,
    theoreticalQuantiles: theoreticalQuantiles
  };
})(typeof window !== 'undefined' ? window : globalThis);
