/* Client-side what-if recalculation for Independent Means (k groups).
   Pure functions: ANOVA, Welch, Levene, Kruskal-Wallis, and pairwise intervals. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.IndependentWhatIf = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var RANGE_DQ = 0.05;
  var RANGE_STEPS = 400;
  var rangeGrid = {};
  var qcritCache = {};

  function mean(values) {
    var n = values.length;
    if (!n) return NaN;
    var s = 0;
    for (var i = 0; i < n; i++) s += values[i];
    return s / n;
  }

  function sampleVariance(values) {
    var n = values.length;
    if (n < 2) return NaN;
    var m = mean(values);
    var s = 0;
    for (var i = 0; i < n; i++) {
      var d = values[i] - m;
      s += d * d;
    }
    return s / (n - 1);
  }

  function median(values) {
    if (!values.length) return NaN;
    var s = values.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  function lnGamma(z) {
    var p = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - lnGamma(1 - z);
    z -= 1;
    var x = p[0];
    for (var i = 1; i < 9; i++) x += p[i] / (z + i);
    var t = z + 7.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }

  function erf(x) {
    var sign = x < 0 ? -1 : 1;
    x = Math.abs(x);
    var a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
    var t = 1 / (1 + p * x);
    var y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
    return sign * y;
  }

  function normalCdf(z) {
    return 0.5 * (1 + erf(z / Math.SQRT2));
  }

  function normalPdf(z) {
    return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
  }

  function fUpperTail(f, df1, df2) {
    if (!isFinite(f) || !isFinite(df1) || !isFinite(df2) || df1 <= 0 || df2 <= 0) return NaN;
    if (f <= 0) return 1;
    var x = (df1 * f) / (df1 * f + df2);
    var cdf = regBeta(df1 / 2, df2 / 2, x);
    return isFinite(cdf) ? Math.max(0, Math.min(1, 1 - cdf)) : NaN;
  }

  function regBeta(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    if (x > (a + 1) / (a + b + 2)) return 1 - regBeta(b, a, 1 - x);
    var front = Math.exp(Math.log(x) * a + Math.log(1 - x) * b - (lnGamma(a) + lnGamma(b) - lnGamma(a + b))) / a;
    var tiny = 1e-30, stop = 1e-12, qab = a + b, qap = a + 1, qam = a - 1;
    var c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < tiny) d = tiny;
    d = 1 / d;
    var h = d;
    for (var i = 1; i <= 200; i++) {
      var m2 = 2 * i;
      var aa = i * (b - i) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d;
      if (Math.abs(d) < tiny) d = tiny;
      c = 1 + aa / c;
      if (Math.abs(c) < tiny) c = tiny;
      d = 1 / d;
      h *= d * c;
      aa = -(a + i) * (qab + i) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d;
      if (Math.abs(d) < tiny) d = tiny;
      c = 1 + aa / c;
      if (Math.abs(c) < tiny) c = tiny;
      d = 1 / d;
      var del = d * c;
      h *= del;
      if (Math.abs(del - 1) < stop) break;
    }
    return Math.max(0, Math.min(1, front * h));
  }

  function chiSquareUpper(x, df) {
    if (!isFinite(x) || !isFinite(df) || df <= 0) return NaN;
    if (x <= 0) return 1;
    var a = df / 2, xx = x / 2;
    var q = xx < a + 1 ? 1 - gammaLower(a, xx) : gammaUpper(a, xx);
    return isFinite(q) ? Math.max(0, Math.min(1, q)) : NaN;
  }

  function gammaLower(a, x) {
    var ap = a, sum = 1 / a, del = sum;
    for (var n = 1; n <= 200; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-12) break;
    }
    return sum * Math.exp(-x + a * Math.log(x) - lnGamma(a));
  }

  function gammaUpper(a, x) {
    var b = x + 1 - a, c = 1 / 1e-30, d = 1 / b, h = d;
    for (var i = 1; i <= 200; i++) {
      var an = -i * (i - a);
      b += 2;
      d = an * d + b;
      if (Math.abs(d) < 1e-30) d = 1e-30;
      c = b + an / c;
      if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1 / d;
      var del = d * c;
      h *= del;
      if (Math.abs(del - 1) < 1e-12) break;
    }
    return Math.exp(-x + a * Math.log(x) - lnGamma(a)) * h;
  }

  function rangeCdf(q, k) {
    if (!(q > 0) || k < 2) return 0;
    var n = 80, lo = -8, hi = 8, dz = (hi - lo) / n, sum = 0;
    for (var i = 0; i <= n; i++) {
      var x = lo + i * dz;
      var w = (i === 0 || i === n) ? 0.5 : 1;
      var inner = normalCdf(x) - normalCdf(x - q);
      if (inner < 0) inner = 0;
      if (inner > 1) inner = 1;
      sum += w * normalPdf(x) * Math.pow(inner, k - 1);
    }
    return Math.max(0, Math.min(1, k * sum * dz));
  }

  function rangeCdfFast(q, k) {
    if (!(q > 0)) return 0;
    var grid = rangeGrid[k];
    if (!grid) {
      grid = new Float64Array(RANGE_STEPS + 1);
      for (var i = 0; i <= RANGE_STEPS; i++) grid[i] = rangeCdf(i * RANGE_DQ, k);
      rangeGrid[k] = grid;
    }
    var x = q / RANGE_DQ;
    if (x >= RANGE_STEPS) return 1;
    var i0 = Math.floor(x);
    var t = x - i0;
    return grid[i0] * (1 - t) + grid[i0 + 1] * t;
  }

  function studentizedCdf(q, k, df) {
    if (!(q > 0)) return 0;
    if (!(df > 0) || df > 5000) return rangeCdfFast(q, k);
    var sigma = 1 / Math.sqrt(2 * df);
    var sLo = Math.max(1e-4, 1 - 12 * sigma);
    var sHi = 1 + 12 * sigma;
    var steps = 64;
    var ds = (sHi - sLo) / steps;
    var logC = (df / 2) * Math.log(df) - lnGamma(df / 2) - (df / 2 - 1) * Math.log(2);
    var total = 0;
    var mass = 0;
    for (var j = 1; j <= steps; j++) {
      var s = sLo + (j - 0.5) * ds;
      var dens = Math.exp(logC + (df - 1) * Math.log(s) - (df * s * s) / 2);
      if (!isFinite(dens) || dens <= 0) continue;
      mass += dens * ds;
      total += rangeCdfFast(q * s, k) * dens * ds;
    }
    if (!(mass > 0)) return rangeCdfFast(q, k);
    return Math.max(0, Math.min(1, total / mass));
  }

  function studentizedCrit(alpha, k, df) {
    if (!(alpha > 0) || alpha >= 1) alpha = 0.05;
    var key = alpha.toFixed(4) + "|" + k + "|" + Math.round(df * 100);
    if (qcritCache[key]) return qcritCache[key];
    var lo = 0.01;
    var hi = 20;
    for (var i = 0; i < 36; i++) {
      var mid = (lo + hi) / 2;
      if ((1 - studentizedCdf(mid, k, df)) > alpha) lo = mid;
      else hi = mid;
    }
    var q = (lo + hi) / 2;
    qcritCache[key] = q;
    return q;
  }

  function studentizedSurvival(q, k, df) {
    if (!isFinite(q)) return NaN;
    return Math.max(0, Math.min(1, 1 - studentizedCdf(Math.abs(q), k, df)));
  }

  function oneWay(groups) {
    var k = groups.length;
    var allN = 0;
    var gmNum = 0;
    for (var i = 0; i < k; i++) {
      allN += groups[i].length;
      for (var j = 0; j < groups[i].length; j++) gmNum += groups[i][j];
    }
    if (k < 2 || allN <= k) return null;
    var gm = gmNum / allN;
    var ssb = 0;
    var ssw = 0;
    var descriptives = [];
    for (var g = 0; g < k; g++) {
      var vals = groups[g];
      var m = mean(vals);
      var v = sampleVariance(vals);
      ssb += vals.length * (m - gm) * (m - gm);
      for (var t = 0; t < vals.length; t++) {
        var d = vals[t] - m;
        ssw += d * d;
      }
      descriptives.push({
        n: vals.length,
        mean: m,
        variance: v,
        sd: isFinite(v) ? Math.sqrt(Math.max(v, 0)) : NaN
      });
    }
    var df1 = k - 1;
    var df2 = allN - k;
    var msb = ssb / df1;
    var msw = ssw / df2;
    var f = msw > 0 ? msb / msw : NaN;
    var sst = ssb + ssw;
    return {
      f: f,
      df1: df1,
      df2: df2,
      p: fUpperTail(f, df1, df2),
      ssBetween: ssb,
      ssWithin: ssw,
      ssTotal: sst,
      msBetween: msb,
      msWithin: msw,
      eta: sst > 0 ? ssb / sst : NaN,
      N: allN,
      k: k,
      grandMean: gm,
      descriptives: descriptives
    };
  }

  function welchAnova(groups) {
    var k = groups.length;
    if (k < 2) return { f: NaN, df1: NaN, df2: NaN, p: NaN };
    var stats = [];
    var W = 0;
    for (var i = 0; i < k; i++) {
      var n = groups[i].length;
      var v = sampleVariance(groups[i]);
      if (!(n > 1) || !(v > 0)) return { f: NaN, df1: k - 1, df2: NaN, p: NaN };
      var w = n / v;
      stats.push({ n: n, m: mean(groups[i]), w: w });
      W += w;
    }
    var gm = 0;
    for (var g = 0; g < k; g++) gm += stats[g].w * stats[g].m;
    gm /= W;
    var sb = 0;
    var lambda = 0;
    for (var j = 0; j < k; j++) {
      sb += stats[j].w * Math.pow(stats[j].m - gm, 2);
      lambda += (1 / (stats[j].n - 1)) * Math.pow(1 - stats[j].w / W, 2);
    }
    var df1 = k - 1;
    if (!(lambda > 0)) return { f: NaN, df1: df1, df2: NaN, p: NaN };
    var df2 = (k * k - 1) / (3 * lambda);
    var denom = 1 + (2 * (k - 2) / (k * k - 1)) * lambda;
    var f = (sb / df1) / denom;
    return { f: f, df1: df1, df2: df2, p: fUpperTail(f, df1, df2) };
  }

  function deviationAnova(groups, center) {
    var abs = groups.map(function (g) {
      var c = center(g);
      return g.map(function (v) { return Math.abs(v - c); });
    });
    var fit = oneWay(abs);
    if (!fit) return { f: NaN, df1: NaN, df2: NaN, p: NaN };
    return { f: fit.f, df1: fit.df1, df2: fit.df2, p: fit.p };
  }

  function holm(pValues) {
    var items = pValues.map(function (p, i) { return { i: i, p: p }; });
    items.sort(function (a, b) { return a.p - b.p; });
    var m = items.length;
    var out = new Array(pValues.length);
    var running = 0;
    for (var rank = 0; rank < items.length; rank++) {
      var adj = isFinite(items[rank].p) ? Math.min(1, (m - rank) * items[rank].p) : NaN;
      if (isFinite(adj) && adj < running) adj = running;
      if (isFinite(adj)) running = adj;
      out[items[rank].i] = adj;
    }
    return out;
  }

  function pooledD(a, b, diff) {
    var n1 = a.length, n2 = b.length;
    if (n1 < 2 || n2 < 2) return NaN;
    var v1 = sampleVariance(a), v2 = sampleVariance(b);
    var sp = ((n1 - 1) * v1 + (n2 - 1) * v2) / (n1 + n2 - 2);
    return sp > 0 ? diff / Math.sqrt(sp) : NaN;
  }

  function tukeyRows(names, groups, fit, alpha) {
    var k = names.length;
    var qcrit = studentizedCrit(alpha, k, fit.df2);
    var rows = [];
    for (var i = 0; i < k; i++) {
      for (var j = i + 1; j < k; j++) {
        var ni = groups[i].length, nj = groups[j].length;
        var diff = mean(groups[i]) - mean(groups[j]);
        var se = Math.sqrt(fit.msWithin * 0.5 * (1 / ni + 1 / nj));
        var q = se > 0 ? diff / se : NaN;
        var half = qcrit * se;
        var seT = Math.sqrt(fit.msWithin * (1 / ni + 1 / nj));
        var t = seT > 0 ? diff / seT : NaN;
        rows.push({
          comparison: names[i] + " vs " + names[j],
          statistic: q,
          rawP: fUpperTail(t * t, 1, fit.df2),
          adjP: studentizedSurvival(q, k, fit.df2),
          estimate: diff,
          estimateKind: "mean-difference",
          intervalKind: "simultaneous",
          ciLower: diff - half,
          ciUpper: diff + half,
          cohenD: pooledD(groups[i], groups[j], diff)
        });
      }
    }
    return rows;
  }

  function gamesHowellRows(names, groups, alpha) {
    var k = names.length;
    var stats = groups.map(function (g) {
      return { n: g.length, m: mean(g), v: sampleVariance(g) };
    });
    var rows = [];
    for (var i = 0; i < k; i++) {
      for (var j = i + 1; j < k; j++) {
        if (!(stats[i].n > 1) || !(stats[j].n > 1)) continue;
        var vi = stats[i].v / stats[i].n;
        var vj = stats[j].v / stats[j].n;
        var se = Math.sqrt((vi + vj) / 2);
        var diff = stats[i].m - stats[j].m;
        var df = Math.pow(vi + vj, 2) / (Math.pow(vi, 2) / (stats[i].n - 1) + Math.pow(vj, 2) / (stats[j].n - 1));
        var q = se > 0 ? diff / se : NaN;
        var qcrit = isFinite(df) ? studentizedCrit(alpha, k, df) : NaN;
        var half = qcrit * se;
        var t = (se > 0) ? diff / (se * Math.SQRT2) : NaN;
        rows.push({
          comparison: names[i] + " vs " + names[j],
          statistic: q,
          rawP: fUpperTail(t * t, 1, df),
          adjP: studentizedSurvival(q, k, df),
          estimate: diff,
          estimateKind: "mean-difference",
          intervalKind: "simultaneous",
          ciLower: diff - half,
          ciUpper: diff + half,
          cohenD: pooledD(groups[i], groups[j], diff)
        });
      }
    }
    return rows;
  }

  function rankAll(groups) {
    var tagged = [];
    groups.forEach(function (g, gi) {
      g.forEach(function (v) { tagged.push({ v: v, g: gi }); });
    });
    tagged.sort(function (a, b) { return a.v - b.v; });
    var i = 0;
    var tieSum = 0;
    while (i < tagged.length) {
      var j = i;
      while (j < tagged.length && tagged[j].v === tagged[i].v) j++;
      var avg = (i + 1 + j) / 2;
      var t = j - i;
      if (t > 1) tieSum += t * t * t - t;
      for (var u = i; u < j; u++) tagged[u].rank = avg;
      i = j;
    }
    var rankSum = groups.map(function () { return 0; });
    var counts = groups.map(function () { return 0; });
    tagged.forEach(function (row) {
      rankSum[row.g] += row.rank;
      counts[row.g] += 1;
    });
    return { rankSum: rankSum, counts: counts, n: tagged.length, tieSum: tieSum };
  }

  function kruskal(groups) {
    var ranked = rankAll(groups);
    var n = ranked.n;
    var k = groups.length;
    if (n <= k) return { h: NaN, df: k - 1, p: NaN, epsilon: NaN, tieCorrection: false, meanRanks: {} };
    var h = 0;
    for (var g = 0; g < k; g++) {
      if (!ranked.counts[g]) continue;
      h += (ranked.rankSum[g] * ranked.rankSum[g]) / ranked.counts[g];
    }
    h = (12 / (n * (n + 1))) * h - 3 * (n + 1);
    var uncorrected = h;
    var tieCorrection = false;
    var denom = 1 - ranked.tieSum / (n * n * n - n);
    if (ranked.tieSum > 0 && denom > 0) {
      h = h / denom;
      tieCorrection = true;
    }
    return {
      h: h,
      hUncorrected: uncorrected,
      df: k - 1,
      p: chiSquareUpper(h, k - 1),
      epsilon: n > 1 ? Math.max(0, h / (n - 1)) : NaN,
      tieCorrection: tieCorrection,
      ranked: ranked
    };
  }

  function dunnRows(names, groups, alpha) {
    var kw = kruskal(groups);
    var ranked = kw.ranked || rankAll(groups);
    var n = ranked.n;
    var rows = [];
    var base = n * (n + 1) / 12;
    var tieAdj = ranked.tieSum > 0 ? ranked.tieSum / (12 * (n - 1)) : 0;
    var variance = Math.max(0, base - tieAdj);
    for (var i = 0; i < names.length; i++) {
      for (var j = i + 1; j < names.length; j++) {
        var ni = ranked.counts[i], nj = ranked.counts[j];
        var mi = ni ? ranked.rankSum[i] / ni : NaN;
        var mj = nj ? ranked.rankSum[j] / nj : NaN;
        var diff = mi - mj;
        var se = (ni && nj) ? Math.sqrt(variance * (1 / ni + 1 / nj)) : NaN;
        var z = se > 0 ? diff / se : NaN;
        var raw = isFinite(z) ? 2 * (1 - normalCdf(Math.abs(z))) : NaN;
        var zCrit = normalCdf(1 - alpha / 2) ? inverseNormal(1 - alpha / 2) : 1.96;
        rows.push({
          comparison: names[i] + " vs " + names[j],
          statistic: z,
          rawP: raw,
          adjP: raw,
          estimate: diff,
          estimateKind: "mean-rank-difference",
          intervalKind: "wald",
          ciLower: isFinite(zCrit) && isFinite(se) ? diff - zCrit * se : NaN,
          ciUpper: isFinite(zCrit) && isFinite(se) ? diff + zCrit * se : NaN,
          cohenD: NaN,
          _holm: true
        });
      }
    }
    applyHolm(rows, alpha);
    return { rows: rows, kw: kw };
  }

  function inverseNormal(p) {
    if (p <= 0) return -Infinity;
    if (p >= 1) return Infinity;
    var a = [ -3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00 ];
    var b = [ -5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01 ];
    var c = [ -7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00 ];
    var d = [ 7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00 ];
    var plow = 0.02425, phigh = 1 - plow;
    var q, r;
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

  function applyHolm(rows, alpha) {
    var adj = holm(rows.map(function (r) { return r.rawP; }));
    rows.forEach(function (r, i) {
      if (r._holm) r.adjP = adj[i];
      r.significant = isFinite(r.adjP) && r.adjP < alpha;
    });
  }

  function mannWhitneyRows(names, groups, alpha) {
    var rows = [];
    var zCrit = inverseNormal(1 - alpha / 2);
    for (var i = 0; i < names.length; i++) {
      for (var j = i + 1; j < names.length; j++) {
        var a = groups[i], b = groups[j];
        var n1 = a.length, n2 = b.length;
        var tagged = [];
        a.forEach(function (v) { tagged.push({ v: v, g: 1 }); });
        b.forEach(function (v) { tagged.push({ v: v, g: 2 }); });
        tagged.sort(function (x, y) { return x.v - y.v; });
        var t = 0;
        while (t < tagged.length) {
          var u = t;
          while (u < tagged.length && tagged[u].v === tagged[t].v) u++;
          var avg = (t + 1 + u) / 2;
          for (var s = t; s < u; s++) tagged[s].rank = avg;
          t = u;
        }
        var r1 = 0;
        tagged.forEach(function (row) { if (row.g === 1) r1 += row.rank; });
        var U = r1 - n1 * (n1 + 1) / 2;
        var rrb = (n1 && n2) ? (2 * U / (n1 * n2) - 1) : NaN;
        var seU = Math.sqrt(n1 * n2 * (n1 + n2 + 1) / 12);
        var seR = (n1 && n2) ? 2 * seU / (n1 * n2) : NaN;
        var z = seR > 0 ? rrb / seR : NaN;
        var raw = isFinite(z) ? 2 * (1 - normalCdf(Math.abs(z))) : NaN;
        rows.push({
          comparison: names[i] + " vs " + names[j],
          statistic: U,
          rawP: raw,
          adjP: raw,
          estimate: rrb,
          estimateKind: "rank-biserial",
          intervalKind: "wald",
          ciLower: isFinite(seR) ? rrb - zCrit * seR : NaN,
          ciUpper: isFinite(seR) ? rrb + zCrit * seR : NaN,
          cohenD: NaN,
          _holm: true
        });
      }
    }
    applyHolm(rows, alpha);
    return rows;
  }

  function emptyTest() {
    return { f: NaN, df1: NaN, df2: NaN, p: NaN };
  }

  function compute(spec) {
    spec = spec || {};
    var alpha = spec.alpha;
    if (!isFinite(alpha) || alpha <= 0 || alpha >= 1) alpha = 0.05;
    var named = (spec.groups || []).filter(function (g) { return g && g.values && g.values.length; });
    var names = named.map(function (g) { return g.name; });
    var groups = named.map(function (g) { return g.values; });
    if (names.length < 2) {
      return { ok: false, reason: "At least two groups with observations are needed.", alpha: alpha };
    }
    var fit = oneWay(groups);
    if (!fit) return { ok: false, reason: "Not enough observations remain to recompute the model.", alpha: alpha };
    var method = String(spec.method || "tukey").toLowerCase();
    var kwPack = kruskal(groups);
    var posthocRows;
    var estimateLabel = "Mean difference";
    if (method === "games-howell") {
      posthocRows = gamesHowellRows(names, groups, alpha);
    } else if (method === "dunn") {
      var dunn = dunnRows(names, groups, alpha);
      posthocRows = dunn.rows;
      kwPack = dunn.kw || kwPack;
      estimateLabel = "Mean rank difference";
    } else if (method === "mann-whitney") {
      posthocRows = mannWhitneyRows(names, groups, alpha);
      estimateLabel = "Rank-biserial r";
    } else {
      method = "tukey";
      posthocRows = tukeyRows(names, groups, fit, alpha);
    }
    posthocRows.forEach(function (r) {
      r.significant = isFinite(r.adjP) && r.adjP < alpha;
    });
    var meanRanks = {};
    if (kwPack.ranked) {
      names.forEach(function (name, i) {
        var c = kwPack.ranked.counts[i];
        meanRanks[name] = c ? kwPack.ranked.rankSum[i] / c : NaN;
      });
    }
    return {
      ok: true,
      alpha: alpha,
      method: method,
      estimateLabel: estimateLabel,
      anova: fit,
      welch: welchAnova(groups),
      levene: deviationAnova(groups, mean),
      brownForsythe: deviationAnova(groups, median),
      kw: {
        h: kwPack.h,
        hUncorrected: kwPack.hUncorrected,
        df: kwPack.df,
        p: kwPack.p,
        epsilon: kwPack.epsilon,
        tieCorrection: kwPack.tieCorrection,
        meanRanks: meanRanks
      },
      groups: names.map(function (name, i) {
        return {
          name: name,
          n: fit.descriptives[i].n,
          mean: fit.descriptives[i].mean,
          sd: fit.descriptives[i].sd,
          variance: fit.descriptives[i].variance
        };
      }),
      posthocRows: posthocRows
    };
  }

  return {
    compute: compute,
    studentizedCrit: studentizedCrit,
    studentizedSurvival: studentizedSurvival,
    oneWay: oneWay,
    emptyTest: emptyTest
  };
});
