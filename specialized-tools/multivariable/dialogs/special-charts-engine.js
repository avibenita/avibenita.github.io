/**
 * Special Charts math for Radar and Violin.
 * Quantiles follow Excel PERCENTILE.INC / R type 7.
 * Violin density is a Gaussian KDE; it is an estimate, not a count.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.StatisticoSpecialCharts = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var MISSING_GROUP = "Group not specified";
  var POINT_CAP = 400;

  function isFiniteNumber(value) {
    return typeof value === "number" && isFinite(value);
  }

  function parseNumber(value) {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "number") return isFinite(value) ? value : null;
    var text = String(value).trim().replace(",", ".");
    if (!text) return null;
    var n = Number(text);
    return isFinite(n) ? n : null;
  }

  function sortedCopy(values) {
    return values.slice().sort(function (a, b) { return a - b; });
  }

  function quantileType7(values, p) {
    if (!values || !values.length) return null;
    var a = sortedCopy(values);
    if (a.length === 1) return a[0];
    var i = (a.length - 1) * p;
    var j = Math.floor(i);
    var next = Math.min(j + 1, a.length - 1);
    return a[j] + (a[next] - a[j]) * (i - j);
  }

  function sampleSd(values) {
    if (!values || values.length < 2) return 0;
    var mean = 0;
    for (var i = 0; i < values.length; i++) mean += values[i];
    mean /= values.length;
    var ss = 0;
    for (var j = 0; j < values.length; j++) {
      var d = values[j] - mean;
      ss += d * d;
    }
    return Math.sqrt(ss / (values.length - 1));
  }

  function distinctCount(values) {
    var seen = {};
    var n = 0;
    for (var i = 0; i < values.length; i++) {
      var key = String(values[i]);
      if (!seen[key]) {
        seen[key] = 1;
        n++;
      }
    }
    return n;
  }

  function gaussianKernel(u) {
    return Math.exp(-0.5 * u * u) / Math.sqrt(2 * Math.PI);
  }

  function kdeAt(x, values, h) {
    if (!values || !values.length || !isFiniteNumber(h) || h <= 0) return null;
    var sum = 0;
    for (var i = 0; i < values.length; i++) sum += gaussianKernel((x - values[i]) / h);
    return sum / (values.length * h);
  }

  function kdeCurve(values, h, count) {
    var n = Math.max(129, count || 129);
    var lo = Math.min.apply(null, values);
    var hi = Math.max.apply(null, values);
    if (lo === hi) return [{ x: lo, density: kdeAt(lo, values, h) }];
    var points = [];
    for (var i = 0; i < n; i++) {
      var x = lo + (hi - lo) * i / (n - 1);
      points.push({ x: x, density: kdeAt(x, values, h) });
    }
    return points;
  }

  function bandwidthFromGroups(groups) {
    var centered = [];
    (groups || []).forEach(function (group) {
      var values = group.values || [];
      if (values.length < 10 || distinctCount(values) < 3) return;
      var median = quantileType7(values, 0.5);
      values.forEach(function (v) { centered.push(v - median); });
    });
    if (centered.length < 2) return { h: null, m: centered.length, reason: "Not enough observations for a density." };
    var s = sampleSd(centered);
    var iqr = quantileType7(centered, 0.75) - quantileType7(centered, 0.25);
    var spread = iqr > 0 ? Math.min(s, iqr / 1.34) : s;
    var h = 0.9 * spread * Math.pow(centered.length, -0.2);
    if (!isFiniteNumber(h) || h <= 0) return { h: null, m: centered.length, reason: "The density bandwidth could not be computed." };
    return { h: h, m: centered.length, s: s, iqr: iqr };
  }

  function boundsOk(lower, upper) {
    return isFiniteNumber(lower) && isFiniteNumber(upper) && upper > lower;
  }

  function radarScore(value, lower, upper) {
    return 100 * (value - lower) / (upper - lower);
  }

  function profileLabel(name, rowNumber, duplicates) {
    var text = name == null || name === "" ? ("Row " + rowNumber) : String(name);
    if (duplicates && duplicates[text] > 1) return text + " · row " + rowNumber;
    return text;
  }

  function evaluateRadar(options) {
    var headers = options.headers || [];
    var rows = options.rows || [];
    var dimensions = options.dimensions || [];
    var profiles = options.profiles || [];
    var scale = options.scale === "normalized" ? "normalized" : "shared";
    var sharedLower = parseNumber(options.sharedLower);
    var sharedUpper = parseNumber(options.sharedUpper);
    var dimBounds = options.dimensionBounds || {};
    var errors = [];
    var drawn = [];
    var excluded = [];

    if (dimensions.length < 3 || dimensions.length > 8) {
      errors.push("Choose 3 to 8 numeric dimensions.");
    }
    if (!profiles.length || profiles.length > 4) {
      errors.push("Choose 1 to 4 profiles.");
    }

    var bounds = [];
    dimensions.forEach(function (dim) {
      var lower;
      var upper;
      if (scale === "shared") {
        lower = sharedLower;
        upper = sharedUpper;
      } else {
        var pair = dimBounds[dim.name] || {};
        lower = parseNumber(pair.lower);
        upper = parseNumber(pair.upper);
      }
      if (!boundsOk(lower, upper)) {
        errors.push((scale === "shared" ? "Shared scale" : dim.name) + " needs a finite lower bound and a higher upper bound.");
      }
      bounds.push({ name: dim.name, index: dim.index, lower: lower, upper: upper });
    });

    var nameCounts = {};
    profiles.forEach(function (profile) {
      var key = profile.name == null || profile.name === "" ? ("Row " + profile.rowNumber) : String(profile.name);
      nameCounts[key] = (nameCounts[key] || 0) + 1;
    });

    profiles.forEach(function (profile) {
      var row = rows[profile.rowIndex];
      var issues = [];
      var raw = [];
      var scores = [];
      if (!row) {
        excluded.push({ rowNumber: profile.rowNumber, name: profile.name, issues: ["The profile row is missing."] });
        return;
      }
      bounds.forEach(function (bound) {
        var value = parseNumber(row[bound.index]);
        raw.push(value);
        if (value == null) {
          issues.push(bound.name + " is missing or not numeric");
          scores.push(null);
          return;
        }
        if (!boundsOk(bound.lower, bound.upper) || value < bound.lower || value > bound.upper) {
          issues.push(bound.name + " is outside the chosen bounds");
          scores.push(null);
          return;
        }
        scores.push(scale === "normalized" ? radarScore(value, bound.lower, bound.upper) : value);
      });
      var label = profileLabel(profile.name, profile.rowNumber, nameCounts);
      if (issues.length) {
        excluded.push({ rowNumber: profile.rowNumber, name: label, issues: issues, raw: raw });
        return;
      }
      drawn.push({
        rowIndex: profile.rowIndex,
        rowNumber: profile.rowNumber,
        name: label,
        raw: raw,
        scores: scores
      });
    });

    return {
      ok: errors.length === 0 && drawn.length > 0,
      errors: errors,
      scale: scale,
      bounds: bounds,
      drawn: drawn,
      excluded: excluded
    };
  }

  function groupKey(value) {
    if (value === null || value === undefined || value === "") {
      return { key: "__missing__", label: MISSING_GROUP, missing: true };
    }
    var text = String(value);
    return { key: "v:" + text, label: text, missing: false };
  }

  function collectViolinGroups(headers, rows, valueIndex, groupIndex) {
    var order = [];
    var map = {};
    var invalid = 0;
    rows.forEach(function (row, rowIndex) {
      var value = parseNumber(row[valueIndex]);
      if (value == null) {
        invalid++;
        return;
      }
      var grouped = groupIndex == null || groupIndex < 0
        ? { key: "__all__", label: headers[valueIndex] || "Values", missing: false }
        : groupKey(row[groupIndex]);
      if (!map[grouped.key]) {
        map[grouped.key] = { key: grouped.key, label: grouped.label, values: [], rows: [] };
        order.push(grouped.key);
      }
      map[grouped.key].values.push(value);
      map[grouped.key].rows.push(rowIndex);
    });
    return {
      invalid: invalid,
      groups: order.map(function (key) { return map[key]; })
    };
  }

  function frequencyMarks(values) {
    var order = [];
    var counts = {};
    values.forEach(function (v) {
      var key = String(v);
      if (!counts[key]) {
        counts[key] = { value: v, n: 0 };
        order.push(key);
      }
      counts[key].n++;
    });
    return order.map(function (key) { return counts[key]; });
  }

  function capPoints(values, cap) {
    var limit = cap || POINT_CAP;
    if (values.length <= limit) return { values: values.slice(), shown: values.length, total: values.length, capped: false };
    var step = values.length / limit;
    var picked = [];
    for (var i = 0; i < limit; i++) picked.push(values[Math.floor(i * step)]);
    return { values: picked, shown: picked.length, total: values.length, capped: true };
  }

  function summarizeGroup(group) {
    var values = group.values || [];
    var n = values.length;
    var summary = {
      key: group.key,
      label: group.label,
      n: n,
      median: n ? quantileType7(values, 0.5) : null,
      q1: n ? quantileType7(values, 0.25) : null,
      q3: n ? quantileType7(values, 0.75) : null,
      distinct: distinctCount(values),
      values: values
    };
    if (n === 0) summary.display = "empty";
    else if (n === 1) summary.display = "singleton";
    else if (n < 10 || summary.distinct < 3) summary.display = "points";
    else summary.display = "density";
    summary.marks = frequencyMarks(values);
    return summary;
  }

  function evaluateViolin(options) {
    var headers = options.headers || [];
    var rows = options.rows || [];
    var valueIndex = options.valueIndex;
    var groupIndex = options.groupIndex;
    var selectedKeys = options.selectedKeys || null;
    var collected = collectViolinGroups(headers, rows, valueIndex, groupIndex);
    var available = collected.groups.filter(function (g) { return g.values.length > 0; });
    var needsSelection = available.length > 8;
    var active = available;
    if (selectedKeys && selectedKeys.length) {
      active = available.filter(function (g) { return selectedKeys.indexOf(g.key) >= 0; });
    } else if (needsSelection) {
      active = [];
    }
    var summaries = active.map(summarizeGroup);
    var eligible = summaries.filter(function (g) { return g.display === "density"; });
    var bandwidth = bandwidthFromGroups(eligible);
    var curves = {};
    var dMax = 0;
    if (bandwidth.h) {
      eligible.forEach(function (group) {
        var curve = kdeCurve(group.values, bandwidth.h, 129);
        curves[group.key] = curve;
        curve.forEach(function (pt) { if (pt.density > dMax) dMax = pt.density; });
      });
    } else {
      summaries.forEach(function (group) {
        if (group.display === "density") group.display = "points";
      });
    }
    return {
      invalid: collected.invalid,
      available: available.map(function (g) { return { key: g.key, label: g.label, n: g.values.length }; }),
      needsSelection: needsSelection,
      groups: summaries,
      bandwidth: bandwidth,
      curves: curves,
      densityMax: dMax,
      showPointsCap: POINT_CAP
    };
  }

  return {
    MISSING_GROUP: MISSING_GROUP,
    POINT_CAP: POINT_CAP,
    parseNumber: parseNumber,
    quantileType7: quantileType7,
    sampleSd: sampleSd,
    kdeAt: kdeAt,
    kdeCurve: kdeCurve,
    bandwidthFromGroups: bandwidthFromGroups,
    radarScore: radarScore,
    evaluateRadar: evaluateRadar,
    collectViolinGroups: collectViolinGroups,
    evaluateViolin: evaluateViolin,
    capPoints: capPoints,
    frequencyMarks: frequencyMarks
  };
});
