/* Planning helpers for logistic classification, target search, and costs.
   The page supplies the fitted linear predictor; this file does not fit a model. */
(function (root) {
  "use strict";

  function sigmoid(x) {
    if (!isFinite(x)) return NaN;
    if (x >= 0) {
      var z = Math.exp(-x);
      return 1 / (1 + z);
    }
    var z2 = Math.exp(x);
    return z2 / (1 + z2);
  }

  function logit(p) {
    if (!(p > 0 && p < 1)) return NaN;
    return Math.log(p / (1 - p));
  }

  function oddsText(eta) {
    if (!isFinite(eta)) return "unavailable";
    if (eta > 40) return "very large";
    if (eta < -40) return "near 0";
    var odds = Math.exp(eta);
    if (!isFinite(odds)) return eta > 0 ? "very large" : "near 0";
    if (odds >= 1000) return odds.toExponential(2);
    return String(Math.round(odds * 1000) / 1000);
  }

  function cellOf(y, p, threshold) {
    var pred = p >= threshold ? 1 : 0;
    var obs = y >= 0.5 ? 1 : 0;
    if (pred === 1 && obs === 1) return "tp";
    if (pred === 1 && obs === 0) return "fp";
    if (pred === 0 && obs === 0) return "tn";
    return "fn";
  }

  function confusionCounts(cases, threshold) {
    var counts = { tp: 0, fp: 0, tn: 0, fn: 0 };
    (cases || []).forEach(function (d) {
      if (!isFinite(d.p) || !isFinite(d.y)) return;
      counts[cellOf(d.y, d.p, threshold)]++;
    });
    return counts;
  }

  function rate(num, den) {
    return den > 0 ? num / den : NaN;
  }

  function mannWhitneyAuc(cases) {
    var pos = [];
    var neg = [];
    (cases || []).forEach(function (d) {
      if (!isFinite(d.p)) return;
      if (d.y >= 0.5) pos.push(d.p);
      else neg.push(d.p);
    });
    if (!pos.length || !neg.length) return NaN;
    var wins = 0;
    for (var i = 0; i < pos.length; i++) {
      for (var j = 0; j < neg.length; j++) {
        if (pos[i] > neg[j]) wins += 1;
        else if (pos[i] === neg[j]) wins += 0.5;
      }
    }
    return wins / (pos.length * neg.length);
  }

  function decisionCost(counts, costFp, costFn, nCases) {
    if (!isFinite(costFp) || !isFinite(costFn) || costFp < 0 || costFn < 0) {
      return { ok: false, reason: "Costs must be nonnegative numbers." };
    }
    if (costFp === 0 && costFn === 0) {
      return { ok: false, reason: "At least one cost has to be greater than zero." };
    }
    var total = counts.fp * costFp + counts.fn * costFn;
    var n = nCases > 0 ? nCases : (counts.tp + counts.fp + counts.tn + counts.fn);
    return { ok: true, total: total, perCase: n > 0 ? total / n : NaN };
  }

  function solveAffineTarget(opts) {
    var target = opts.targetP;
    if (!(target > 0 && target < 1)) return { status: "invalid-target" };
    var min = opts.min;
    var max = opts.max;
    var current = opts.current;
    if (!(isFinite(min) && isFinite(max) && isFinite(current) && max > min)) return { status: "unreachable", maxP: NaN };
    var e0 = opts.etaAt(min);
    var e1 = opts.etaAt(max);
    var mid = (min + max) / 2;
    var em = opts.etaAt(mid);
    if (![e0, e1, em].every(isFinite)) return { status: "unreachable", maxP: NaN };
    var b = (e1 - e0) / (max - min);
    if (Math.abs(em - (e0 + b * (mid - min))) > 1e-6) return { status: "nonlinear" };
    function pAt(x) { return sigmoid(opts.etaAt(x)); }
    var currentP = pAt(current);
    if (currentP + 1e-12 >= target) return { status: "already", x: current, p: currentP };
    if (Math.abs(b) <= 1e-12) {
      if (currentP + 1e-12 >= target) return { status: "already", x: current, p: currentP };
      return { status: "unreachable", maxP: currentP };
    }
    var xStar = (logit(target) - (e0 - b * min)) / b;
    function maxP() { return b > 0 ? pAt(max) : pAt(min); }
    var step = opts.step > 0 ? opts.step : 0;
    if (step) {
      var start = Math.ceil((min - 1e-9) / step) * step;
      var best = NaN;
      var bestDist = Infinity;
      for (var x = start; x <= max + 1e-9; x += step) {
        var feasible = b > 0 ? x + 1e-9 >= xStar : x - 1e-9 <= xStar;
        if (!feasible) continue;
        var dist = Math.abs(x - current);
        if (dist < bestDist - 1e-12) { best = x; bestDist = dist; }
      }
      if (!isFinite(best)) return { status: "unreachable", maxP: maxP() };
      var guard = 0;
      while (guard++ < 100000 && pAt(best) + 1e-9 < target) {
        var next = b > 0 ? best + step : best - step;
        if (next < min - 1e-9 || next > max + 1e-9) return { status: "unreachable", maxP: maxP() };
        best = next;
      }
      if (Math.abs(best - current) <= 1e-9) return { status: "already", x: current, p: currentP };
      return { status: "ok", x: best, p: pAt(best), currentP: currentP };
    }
    var lo = b > 0 ? Math.max(min, xStar) : min;
    var hi = b > 0 ? max : Math.min(max, xStar);
    if (lo > hi + 1e-12) return { status: "unreachable", maxP: maxP() };
    if (current + 1e-12 >= lo && current - 1e-12 <= hi && currentP + 1e-12 >= target) {
      return { status: "already", x: current, p: currentP };
    }
    var chosen = current < lo ? lo : (current > hi ? hi : current);
    if (pAt(chosen) + 1e-8 < target) return { status: "unreachable", maxP: maxP() };
    return { status: "ok", x: chosen, p: pAt(chosen), currentP: currentP, xStar: xStar };
  }

  root.StatisticoLogisticExplore = {
    sigmoid: sigmoid,
    logit: logit,
    oddsText: oddsText,
    cellOf: cellOf,
    confusionCounts: confusionCounts,
    rate: rate,
    mannWhitneyAuc: mannWhitneyAuc,
    decisionCost: decisionCost,
    solveAffineTarget: solveAffineTarget
  };
})(typeof window !== "undefined" ? window : globalThis);
