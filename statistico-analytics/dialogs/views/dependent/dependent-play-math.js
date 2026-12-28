/* Client-side what-if math for repeated measures.
   Univariate RM-ANOVA, Mauchly, Greenhouse–Geisser / Huynh–Feldt, Friedman.
   Pure functions: no DOM. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.DependentPlayMath = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function lnGamma(z) {
    var p = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - lnGamma(1 - z);
    z -= 1;
    var x = p[0];
    for (var i = 1; i < 9; i++) x += p[i] / (z + i);
    var t = z + 7.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }

  function fUpperTail(f, df1, df2) {
    if (typeof StatisticoDependentDist !== "undefined" && StatisticoDependentDist.fUpperTail) {
      return StatisticoDependentDist.fUpperTail(f, df1, df2);
    }
    if (f === Infinity && isFinite(df1) && isFinite(df2) && df1 > 0 && df2 > 0) return 0;
    if (!isFinite(f) || !isFinite(df1) || !isFinite(df2) || df1 <= 0 || df2 <= 0) return NaN;
    if (f <= 0) return 1;
    var x = df2 / (df2 + df1 * f);
    var tail = regBeta(df2 / 2, df1 / 2, x);
    return isFinite(tail) ? Math.max(0, Math.min(1, tail)) : NaN;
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
    if (x === Infinity) return 0;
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

  function mean(xs) {
    var s = 0;
    for (var i = 0; i < xs.length; i++) s += xs[i];
    return s / xs.length;
  }

  function sampleSd(xs) {
    if (xs.length < 2) return NaN;
    var m = mean(xs);
    var s = 0;
    for (var i = 0; i < xs.length; i++) {
      var d = xs[i] - m;
      s += d * d;
    }
    return Math.sqrt(s / (xs.length - 1));
  }

  function asMatrix(rows) {
    if (!rows || rows.length < 2 || !rows[0] || rows[0].length < 2) return null;
    var k = rows[0].length;
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      if (!rows[i] || rows[i].length !== k) return null;
      var line = [];
      for (var j = 0; j < k; j++) {
        var raw = rows[i][j];
        var v = (typeof StatisticoDependentDist !== "undefined" && StatisticoDependentDist.parseMissingValue)
          ? StatisticoDependentDist.parseMissingValue(raw)
          : (raw === null || raw === undefined || String(raw).trim() === "" ? NaN : Number(raw));
        if (!isFinite(v)) return null;
        line.push(v);
      }
      out.push(line);
    }
    return out;
  }

  function rmAnova(rows) {
    var y = asMatrix(rows);
    if (!y) return null;
    var n = y.length;
    var k = y[0].length;
    var grand = 0;
    var occasion = [];
    var subject = [];
    for (var j = 0; j < k; j++) occasion[j] = 0;
    for (var i = 0; i < n; i++) {
      subject[i] = 0;
      for (var c = 0; c < k; c++) {
        grand += y[i][c];
        occasion[c] += y[i][c];
        subject[i] += y[i][c];
      }
      subject[i] /= k;
    }
    grand /= n * k;
    for (var t = 0; t < k; t++) occasion[t] /= n;

    var ssTime = 0, ssSub = 0, ssTotal = 0;
    for (var j2 = 0; j2 < k; j2++) {
      var d = occasion[j2] - grand;
      ssTime += d * d;
    }
    ssTime *= n;
    for (var i2 = 0; i2 < n; i2++) {
      var ds = subject[i2] - grand;
      ssSub += ds * ds;
    }
    ssSub *= k;
    for (var r = 0; r < n; r++) {
      for (var c2 = 0; c2 < k; c2++) {
        var dt = y[r][c2] - grand;
        ssTotal += dt * dt;
      }
    }
    var ssError = 0;
    for (var re = 0; re < n; re++) {
      for (var ce = 0; ce < k; ce++) {
        var resid = y[re][ce] - occasion[ce] - subject[re] + grand;
        ssError += resid * resid;
      }
    }
    if (ssError < 0 && ssError > -1e-12 * Math.max(1, ssTotal)) ssError = 0;
    var dfTime = k - 1;
    var dfSub = n - 1;
    var dfError = dfTime * dfSub;
    var msTime = ssTime / dfTime;
    var msSub = dfSub > 0 ? ssSub / dfSub : NaN;
    var msError = dfError > 0 ? ssError / dfError : NaN;
    var scale = Math.max(Math.abs(ssTotal), Math.abs(ssTime), Math.abs(ssError), 1e-300);
    var F = msError > 0 ? msTime / msError : (msTime > 0 ? Infinity : NaN);
    var p = fUpperTail(F, dfTime, dfError);
    var partialEta = (ssTime + ssError) > 0 ? ssTime / (ssTime + ssError) : NaN;
    var cohenF = isFinite(partialEta) && partialEta > 0 && partialEta < 1 ? Math.sqrt(partialEta / (1 - partialEta)) : (partialEta >= 1 ? Infinity : 0);
    return {
      n: n,
      k: k,
      grandMean: grand,
      occasionMeans: occasion,
      ssTime: ssTime,
      ssSubjects: ssSub,
      ssError: ssError,
      ssTotal: ssTotal,
      dfTime: dfTime,
      dfSubjects: dfSub,
      dfError: dfError,
      msTime: msTime,
      msSubjects: msSub,
      msError: msError,
      F: F,
      p: p,
      partialEta: partialEta,
      cohenF: cohenF
    };
  }

  function helmert(k) {
    var C = [];
    for (var i = 0; i < k; i++) C[i] = [];
    for (var j = 0; j < k - 1; j++) {
      var a = Math.sqrt((k - j - 1) / (k - j));
      var b = -1 / Math.sqrt((k - j - 1) * (k - j));
      for (var r = 0; r < k; r++) {
        if (r < j) C[r][j] = 0;
        else if (r === j) C[r][j] = a;
        else C[r][j] = b;
      }
    }
    return C;
  }

  function covariance(rows) {
    var y = asMatrix(rows);
    if (!y) return null;
    var n = y.length;
    var k = y[0].length;
    var means = [];
    for (var j = 0; j < k; j++) {
      var s = 0;
      for (var i = 0; i < n; i++) s += y[i][j];
      means[j] = s / n;
    }
    var S = [];
    for (var a = 0; a < k; a++) {
      S[a] = [];
      for (var b = 0; b < k; b++) {
        var v = 0;
        for (var r = 0; r < n; r++) v += (y[r][a] - means[a]) * (y[r][b] - means[b]);
        S[a][b] = v / (n - 1);
      }
    }
    return S;
  }

  function multiplyGram(C, S) {
    var k = S.length;
    var q = C[0].length;
    var SC = [];
    for (var i = 0; i < k; i++) {
      SC[i] = [];
      for (var j = 0; j < q; j++) {
        var s = 0;
        for (var t = 0; t < k; t++) s += S[i][t] * C[t][j];
        SC[i][j] = s;
      }
    }
    var out = [];
    for (var a = 0; a < q; a++) {
      out[a] = [];
      for (var b = 0; b < q; b++) {
        var v = 0;
        for (var u = 0; u < k; u++) v += C[u][a] * SC[u][b];
        out[a][b] = v;
      }
    }
    return out;
  }

  function trace(M) {
    var s = 0;
    for (var i = 0; i < M.length; i++) s += M[i][i];
    return s;
  }

  function frobenius2(M) {
    var s = 0;
    for (var i = 0; i < M.length; i++) {
      for (var j = 0; j < M[i].length; j++) s += M[i][j] * M[i][j];
    }
    return s;
  }

  function determinant(M) {
    var n = M.length;
    var A = [];
    for (var i = 0; i < n; i++) A[i] = M[i].slice();
    var sign = 1;
    for (var col = 0; col < n; col++) {
      var pivot = col;
      for (var r = col + 1; r < n; r++) {
        if (Math.abs(A[r][col]) > Math.abs(A[pivot][col])) pivot = r;
      }
      var scale = 0;
      for (var si = 0; si < n; si++) for (var sj = 0; sj < n; sj++) scale = Math.max(scale, Math.abs(M[si][sj]));
      if (!(Math.abs(A[pivot][col]) > (scale > 0 ? 1e-12 * scale : 0))) return 0;
      if (pivot !== col) {
        var tmp = A[col];
        A[col] = A[pivot];
        A[pivot] = tmp;
        sign = -sign;
      }
      for (var r2 = col + 1; r2 < n; r2++) {
        var f = A[r2][col] / A[col][col];
        for (var c = col; c < n; c++) A[r2][c] -= f * A[col][c];
      }
    }
    var det = sign;
    for (var d = 0; d < n; d++) det *= A[d][d];
    return det;
  }

  function sphericityFromCovariance(S, n) {
    if (!S || S.length < 2 || !(n > S.length)) return null;
    var k = S.length;
    var q = k - 1;
    var M = multiplyGram(helmert(k), S);
    var tr = trace(M);
    var det = determinant(M);
    var avg = tr / q;
    var W = avg > 0 ? det / Math.pow(avg, q) : NaN;
    if (isFinite(W)) W = Math.max(0, Math.min(1, W));
    var df = k * (k - 1) / 2 - 1;
    var factor = 1 - (2 * q * q + q + 2) / (6 * q * (n - 1));
    var chi2 = isFinite(W) && W > 0 ? -(n - 1) * factor * Math.log(Math.max(W, 1e-15)) : Infinity;
    var p = df > 0 ? chiSquareUpper(chi2, df) : 1;
    if (q > 2 && isFinite(chi2) && isFinite(factor) && factor !== 0) {
      var w2 = (q + 2) * (q - 1) * (q - 2) * (2 * q * q * q + 6 * q * q + 3 * q + 2) / (288 * Math.pow((n - 1) * q * factor, 2));
      var pr2 = chiSquareUpper(chi2, df + 4);
      if (isFinite(p) && isFinite(pr2) && isFinite(w2)) p = Math.max(0, Math.min(1, p + w2 * (pr2 - p)));
    }
    var fro = frobenius2(M);
    var gg = fro > 0 ? (tr * tr) / (q * fro) : 1;
    var lower = 1 / q;
    if (!isFinite(gg)) gg = 1;
    gg = Math.max(lower, Math.min(1, gg));
    var hf = (n * q * gg - 2) / (q * ((n - 1) - q * gg));
    if (!isFinite(hf)) hf = gg;
    hf = Math.max(gg, Math.min(1, hf));
    return {
      W: W,
      chi2: chi2,
      df: df,
      p: p,
      epsilonGG: gg,
      epsilonHF: hf,
      met: !(isFinite(p) && p < 0.05)
    };
  }

  function mauchly(rows) {
    var y = asMatrix(rows);
    if (!y) return null;
    if (typeof StatisticoDependentDist !== "undefined" && StatisticoDependentDist.mauchly) {
      var m = StatisticoDependentDist.mauchly(y);
      if (!m) return null;
      return {
        W: m.W,
        chi2: m.chiSq,
        df: m.df,
        p: m.p,
        epsilonGG: m.epsilonGG,
        epsilonHF: m.epsilonHF,
        met: m.sphericityMet,
        singular: m.singular
      };
    }
    return sphericityFromCovariance(covariance(y), y.length);
  }

  function correctedP(anova, epsilon) {
    if (!anova || !(epsilon > 0)) return NaN;
    return fUpperTail(anova.F, anova.dfTime * epsilon, anova.dfError * epsilon);
  }

  function rankRow(values) {
    var order = values.map(function (v, i) { return i; }).sort(function (a, b) { return values[a] - values[b]; });
    var ranks = new Array(values.length);
    var i = 0;
    while (i < order.length) {
      var j = i;
      while (j + 1 < order.length && values[order[j + 1]] === values[order[i]]) j++;
      var avg = (i + 1 + j + 1) / 2;
      for (var t = i; t <= j; t++) ranks[order[t]] = avg;
      i = j + 1;
    }
    return ranks;
  }

  function friedman(rows) {
    var y = asMatrix(rows);
    if (!y) return null;
    if (typeof StatisticoDependentDist !== "undefined" && StatisticoDependentDist.friedman) {
      var shared = StatisticoDependentDist.friedman(y);
      return {
        n: y.length,
        k: y[0].length,
        chi2: shared.chiSquare,
        df: shared.df,
        p: shared.p,
        kendallW: shared.kendallW,
        meanRanks: Object.keys(shared.meanRanks || {}).map(function (key) { return shared.meanRanks[key]; }),
        available: shared.available,
        reason: shared.reason || ""
      };
    }
    var n = y.length;
    var k = y[0].length;
    var rankSum = [];
    var ties = 0;
    for (var j = 0; j < k; j++) rankSum[j] = 0;
    for (var i = 0; i < n; i++) {
      var ranks = rankRow(y[i]);
      var counts = {};
      for (var c = 0; c < k; c++) {
        rankSum[c] += ranks[c];
        counts[y[i][c]] = (counts[y[i][c]] || 0) + 1;
      }
      Object.keys(counts).forEach(function (key) {
        var t = counts[key];
        if (t > 1) ties += t * t * t - t;
      });
    }
    var sumSq = 0;
    for (var t = 0; t < k; t++) sumSq += rankSum[t] * rankSum[t];
    var raw = (12 / (n * k * (k + 1))) * sumSq - 3 * n * (k + 1);
    var denom = 1 - ties / (n * k * (k * k - 1));
    var chi2 = denom > 0 ? raw / denom : NaN;
    if (chi2 < 0 && chi2 > -1e-8) chi2 = 0;
    var df = k - 1;
    var p = isFinite(chi2) ? chiSquareUpper(chi2, df) : NaN;
    var W = n * df > 0 && isFinite(chi2) ? chi2 / (n * df) : NaN;
    return {
      n: n,
      k: k,
      chi2: chi2,
      df: df,
      p: p,
      kendallW: W,
      meanRanks: rankSum.map(function (s) { return s / n; }),
      available: isFinite(chi2),
      reason: isFinite(chi2) ? "" : "Every subject has identical occasion values, so Friedman inference is unavailable."
    };
  }

  function columnStats(rows) {
    var y = asMatrix(rows);
    if (!y) return [];
    var n = y.length;
    var k = y[0].length;
    var cols = [];
    for (var j = 0; j < k; j++) {
      var xs = [];
      for (var i = 0; i < n; i++) xs.push(y[i][j]);
      xs.sort(function (a, b) { return a - b; });
      var m = mean(xs);
      cols.push({
        mean: m,
        sd: sampleSd(xs),
        n: n,
        min: xs[0],
        max: xs[xs.length - 1]
      });
    }
    return cols;
  }

  function analyze(rows) {
    var anova = rmAnova(rows);
    if (!anova) return null;
    var sphere = mauchly(rows);
    var ranks = friedman(rows);
    return {
      anova: anova,
      sphere: sphere,
      friedman: ranks,
      columns: columnStats(rows),
      pGG: sphere ? correctedP(anova, sphere.epsilonGG) : NaN,
      pHF: sphere ? correctedP(anova, sphere.epsilonHF) : NaN
    };
  }

  function toOmnibus(fit, names) {
    if (!fit) return {};
    var a = fit.anova;
    var s = fit.sphere || {};
    var f = fit.friedman || {};
    var labels = names && names.length === a.k ? names : a.occasionMeans.map(function (_, i) { return "Time " + (i + 1); });
    return {
      N: a.n,
      n: a.n,
      grandMean: a.grandMean,
      anovaF: a.F,
      anovaP: a.p,
      anovaDf1: a.dfTime,
      anovaDf2: a.dfError,
      anovaDfSubjects: a.dfSubjects,
      anovaSSTime: a.ssTime,
      anovaSSBetween: a.ssTime,
      anovaSSSubjects: a.ssSubjects,
      anovaSSError: a.ssError,
      anovaSSWithin: a.ssError,
      anovaSSTotal: a.ssTotal,
      anovaMSTime: a.msTime,
      anovaMSBetween: a.msTime,
      anovaMSSubjects: a.msSubjects,
      anovaMSError: a.msError,
      anovaMSWithin: a.msError,
      partialEtaSquared: a.partialEta,
      cohenF: a.cohenF,
      anovaPGG: fit.pGG,
      anovaPHF: fit.pHF,
      friedmanChiSquare: f.chi2,
      friedmanDf: f.df,
      friedmanP: f.p,
      kwH: f.chi2,
      kwDf: f.df,
      kwP: f.p,
      kendallW: f.kendallW,
      friedmanW: f.kendallW,
      sphericity: {
        W: s.W,
        p: s.p,
        epsilonGG: s.epsilonGG,
        epsilonHF: s.epsilonHF,
        sphericityMet: s.met
      },
      groupDescriptives: fit.columns.map(function (col, i) {
        return { name: labels[i], mean: col.mean, sd: col.sd, n: col.n, min: col.min, max: col.max };
      })
    };
  }

  function joinNames(names) {
    var list = (names || []).filter(Boolean);
    if (!list.length) return "the timepoints";
    if (list.length === 1) return list[0];
    if (list.length === 2) return list[0] + " and " + list[1];
    return list.slice(0, -1).join(", ") + ", and " + list[list.length - 1];
  }

  function num(v, digits) {
    if (!isFinite(v)) return "—";
    var d = digits == null ? 4 : digits;
    if (Math.abs(v) > 0 && Math.abs(v) < 0.001) return v.toExponential(2);
    return Number(v).toFixed(d);
  }

  function pPhrase(p, alpha) {
    if (!isFinite(p)) return "the p-value is unavailable";
    if (p < alpha) return "this is below α = " + num(alpha, 3) + ", so the equal-means hypothesis is rejected";
    return "this is not below α = " + num(alpha, 3) + ", so the equal-means hypothesis is kept";
  }

  function etaWord(eta) {
    if (!isFinite(eta) || eta < 0.01) return "negligible";
    if (eta < 0.06) return "small";
    if (eta < 0.14) return "medium";
    return "large";
  }

  function explain(kind, ctx) {
    ctx = ctx || {};
    var names = joinNames(ctx.names);
    var alpha = isFinite(ctx.alpha) ? ctx.alpha : 0.05;
    var fit = ctx.fit;
    var a = fit && fit.anova;
    var s = fit && fit.sphere;
    if (kind === "f" && a) {
      return {
        title: "F statistic",
        body: "F(" + num(ctx.df1 != null ? ctx.df1 : a.dfTime, 2) + ", " + num(ctx.df2 != null ? ctx.df2 : a.dfError, 2) + ") = " + num(a.F, 4) +
          " compares the spread of the occasion means for " + names + " with how much each person wiggles around their own path. " +
          "A larger F means the occasions differ more than the person-to-person noise."
      };
    }
    if (kind === "p" && a) {
      var used = isFinite(ctx.p) ? ctx.p : a.p;
      return {
        title: "p-value",
        body: "p = " + num(used, 4) + " is the chance of an F at least this large for " + names + " if every occasion truly had the same mean. " +
          pPhrase(used, alpha) + "." +
          (ctx.gg ? " Degrees of freedom have been multiplied by the Greenhouse–Geisser epsilon, which makes the test stricter when sphericity fails." : "")
      };
    }
    if ((kind === "eta" || kind === "partialEta") && a) {
      return {
        title: "Partial η²",
        body: "Partial η² = " + num(a.partialEta, 4) + " means the differences among " + names +
          " account for " + num(a.partialEta * 100, 2) + "% of the variance that is not already explained by stable differences between people. That is a " +
          etaWord(a.partialEta) + " time effect."
      };
    }
    if (kind === "cohenf" && a) {
      return {
        title: "Cohen's f",
        body: "Cohen's f = " + num(a.cohenF, 4) + " restates the partial η² for " + names + " on the scale used for power calculations. Rough guides: 0.10 small, 0.25 medium, 0.40 large."
      };
    }
    if (kind === "mauchly" && s) {
      return {
        title: "Mauchly's W",
        body: "Mauchly's W = " + num(s.W, 4) + " (p = " + num(s.p, 4) + ") asks whether the pairwise differences among " + names +
          " all have the same variance. " +
          (s.p < alpha
            ? "p is below α = " + num(alpha, 3) + ", so sphericity looks violated. A Greenhouse–Geisser or Huynh–Feldt correction is the usual next step."
            : "p is not below α = " + num(alpha, 3) + ", so the uncorrected repeated-measures F test is appropriate. A non-significant Mauchly test does not prove the variances are identical.")
      };
    }
    if (kind === "epsilon" && s) {
      return {
        title: "Greenhouse–Geisser ε",
        body: "Greenhouse–Geisser ε = " + num(s.epsilonGG, 4) + " (Huynh–Feldt ε = " + num(s.epsilonHF, 4) +
          "). Epsilon is 1 when sphericity holds and falls toward " + num(1 / Math.max(1, (ctx.names || []).length - 1), 2) +
          " as the occasion variances diverge. Multiplying both degrees of freedom by ε makes the F test more conservative."
      };
    }
    if (kind === "kendall" && fit && fit.friedman) {
      return {
        title: "Kendall's W",
        body: "Kendall's W = " + num(fit.friedman.kendallW, 4) + " is how consistently people ordered " + names +
          " the same way. 0 means the rank orders disagree; 1 means every person ranked the occasions identically."
      };
    }
    if (kind === "friedman" && fit && fit.friedman) {
      var fr = fit.friedman;
      return {
        title: "Friedman test",
        body: "χ²(" + fr.df + ") = " + num(fr.chi2, 4) + ", p = " + num(fr.p, 4) +
          " compares the mean ranks of " + names + ". " + pPhrase(fr.p, alpha).replace("equal-means", "equal-rank") + "."
      };
    }
    return {
      title: "This number",
      body: "This value describes the repeated measurements on " + names + "."
    };
  }

  var PINGOUIN_ADJUST = { holm: "holm", bonferroni: "bonf", bh: "fdr_bh", none: "none" };
  var R_ADJUST = { holm: "holm", bonferroni: "bonferroni", bh: "BH", none: "none" };

  function codePreview(spec) {
    spec = spec || {};
    var cols = spec.columns && spec.columns.length ? spec.columns : ["Item_1", "Item_2", "Item_3"];
    var quoted = cols.map(function (c) { return JSON.stringify(String(c)); }).join(", ");
    var correction = String(spec.correction || "holm").toLowerCase();
    var posthoc = String(spec.posthoc || "paired").toLowerCase();
    var nonparametric = spec.framework === "nonparametric" || posthoc === "wilcoxon" || posthoc === "conover" || posthoc === "nemenyi";
    var pgAdj = PINGOUIN_ADJUST[correction] || "holm";
    var rAdj = R_ADJUST[correction] || "holm";
    var alpha = isFinite(spec.alpha) ? spec.alpha : 0.05;
    var parametric = nonparametric ? "False" : "True";
    var methodNote = posthoc === "conover" ? "Conover" : posthoc === "nemenyi" ? "Nemenyi" : nonparametric ? "Wilcoxon signed-rank" : "paired t-tests";
    var python = [
      "import pandas as pd",
      "import pingouin as pg",
      "from statsmodels.stats.anova import AnovaRM",
      "",
      "cols = [" + quoted + "]",
      "long = df.melt(id_vars='subject', value_vars=cols, var_name='time', value_name='score')",
      nonparametric
        ? "aov = pg.friedman(data=long, dv='score', within='time', subject='subject')"
        : "aov = pg.rm_anova(data=long, dv='score', within='time', subject='subject', correction=True, detailed=True)",
      "post = pg.pairwise_tests(data=long, dv='score', within='time', subject='subject',",
      "    parametric=" + parametric + ", padjust=" + JSON.stringify(pgAdj) + ", alpha=" + alpha + ")  # " + methodNote,
      nonparametric
        ? "# statsmodels AnovaRM is the parametric companion; Friedman above is the rank omnibus."
        : "AnovaRM(long, depvar='score', subject='subject', within=['time']).fit()"
    ].join("\n");
    var r = [
      "library(afex)",
      "library(emmeans)",
      "cols <- c(" + cols.map(function (c) { return JSON.stringify(String(c)); }).join(", ") + ")",
      "long <- tidyr::pivot_longer(df, all_of(cols), names_to = 'time', values_to = 'score')",
      nonparametric
        ? "fit <- friedman.test(score ~ time | subject, data = long)"
        : "fit <- aov_ez(id = 'subject', dv = 'score', within = 'time', data = long)",
      nonparametric
        ? "# Pairwise Wilcoxon. p.adjust method = " + JSON.stringify(rAdj === "BH" ? "BH" : rAdj)
        : "emmeans(fit, pairwise ~ time, adjust = " + JSON.stringify(rAdj) + ")",
      nonparametric
        ? "pairwise.wilcox.test(long$score, long$time, paired = TRUE, p.adjust.method = " + JSON.stringify(rAdj === "BH" ? "BH" : rAdj) + ")"
        : "# afex reports Greenhouse–Geisser and Huynh–Feldt corrections with the omnibus test."
    ].join("\n");
    return { python: python, r: r, methodNote: methodNote, adjust: pgAdj };
  }

  function apaParagraph(fit, spec) {
    spec = spec || {};
    var names = joinNames(spec.columns);
    var alpha = isFinite(spec.alpha) ? spec.alpha : 0.05;
    var n = fit && fit.anova ? fit.anova.n : "—";
    var held = spec.heldOut && spec.heldOut.length ? " This what-if holds out subject " + spec.heldOut.join(", ") + "." : "";
    if (!fit || !fit.anova) {
      return "A repeated-measures analysis of " + names + " could not be summarized because the subject-by-occasion table is incomplete.";
    }
    if (spec.framework === "nonparametric" && fit.friedman) {
      var fr = fit.friedman;
      return "A Friedman test on " + names + " (n = " + n + ") gave χ²(" + fr.df + ") = " + num(fr.chi2, 2) +
        ", p = " + num(fr.p, 3) + ", Kendall's W = " + num(fr.kendallW, 2) + "." + held;
    }
    var a = fit.anova;
    var s = fit.sphere;
    var df1 = spec.gg && s ? a.dfTime * s.epsilonGG : a.dfTime;
    var df2 = spec.gg && s ? a.dfError * s.epsilonGG : a.dfError;
    var p = spec.gg && isFinite(fit.pGG) ? fit.pGG : a.p;
    var corr = spec.gg ? " Greenhouse–Geisser corrected" : "";
    var sphereBit = s && isFinite(s.W)
      ? " Mauchly's W = " + num(s.W, 2) + ", p = " + num(s.p, 3) + (s.met ? ", so sphericity was retained." : ", so sphericity was not retained.")
      : "";
    return "A repeated-measures ANOVA" + corr + " on " + names + " (n = " + n + ") gave F(" +
      num(df1, 2) + ", " + num(df2, 2) + ") = " + num(a.F, 2) + ", p = " + num(p, 3) +
      ", partial η² = " + num(a.partialEta, 3) + "." + sphereBit + held + " Tests used α = " + num(alpha, 3) + ".";
  }

  return {
    fUpperTail: fUpperTail,
    chiSquareUpper: chiSquareUpper,
    helmert: helmert,
    rmAnova: rmAnova,
    mauchly: mauchly,
    sphericityFromCovariance: sphericityFromCovariance,
    friedman: friedman,
    analyze: analyze,
    toOmnibus: toOmnibus,
    correctedP: correctedP,
    explain: explain,
    codePreview: codePreview,
    apaParagraph: apaParagraph,
    joinNames: joinNames
  };
});
