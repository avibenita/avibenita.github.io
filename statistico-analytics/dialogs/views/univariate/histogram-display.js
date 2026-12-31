/**
 * Histogram display helpers. Bin membership stays independent of label formatting.
 */
(function (root, factory) {
  var api = factory(root && root.StatisticoNumberFormat);
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../shared/number-format.js'));
  }
  if (root) root.StatisticoHistogramDisplay = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (fmt) {
  'use strict';

  function getFmt() {
    if (fmt) return fmt;
    if (typeof globalThis !== 'undefined' && globalThis.StatisticoNumberFormat) return globalThis.StatisticoNumberFormat;
    throw new Error('StatisticoNumberFormat is required');
  }

  function finiteValues(values) {
    return (values || []).map(Number).filter(function (v) { return Number.isFinite(v); });
  }

  function buildBinsOnRange(values, min, max, numBins) {
    var data = finiteValues(values);
    var bins = [];
    if (!data.length || !Number.isFinite(min) || !Number.isFinite(max)) {
      return { min: null, max: null, binWidth: 0, bins: bins, n: 0 };
    }
    var count = Math.max(1, numBins | 0);
    if (min === max) {
      bins.push({
        index: 0,
        lo: min,
        hi: max,
        last: true,
        count: data.length,
        center: min,
        width: 0
      });
      return { min: min, max: max, binWidth: 0, bins: bins, n: data.length };
    }
    var binWidth = (max - min) / count;
    for (var i = 0; i < count; i++) {
      var lo = min + i * binWidth;
      var hi = i === count - 1 ? max : min + (i + 1) * binWidth;
      var last = i === count - 1;
      var hits = 0;
      for (var j = 0; j < data.length; j++) {
        var v = data[j];
        if (v < min) v = min;
        if (v > max) v = max;
        if (v >= lo && (last ? v <= hi : v < hi)) hits += 1;
      }
      bins.push({
        index: i,
        lo: lo,
        hi: hi,
        last: last,
        count: hits,
        center: (lo + hi) / 2,
        width: hi - lo
      });
    }
    return { min: min, max: max, binWidth: binWidth, bins: bins, n: data.length };
  }

  function buildBins(values, numBins) {
    var data = finiteValues(values);
    if (!data.length) {
      return { min: null, max: null, binWidth: 0, bins: [], n: 0 };
    }
    return buildBinsOnRange(data, Math.min.apply(null, data), Math.max.apply(null, data), numBins);
  }

  function orderedEdges(model) {
    if (!model || !model.bins || !model.bins.length) return [];
    var edges = [model.bins[0].lo];
    for (var i = 0; i < model.bins.length; i++) edges.push(model.bins[i].hi);
    return edges;
  }

  function scaleValue(value, scale, offset) {
    var n = Number(value);
    if (scale && scale !== 1) return n / scale;
    if (offset) return n - offset;
    return n;
  }

  function unscaleValue(value, scale, offset) {
    var n = Number(value);
    if (scale && scale !== 1) return n * scale;
    if (offset) return n + offset;
    return n;
  }

  function isIntegral(value) {
    return Number.isFinite(value) && Math.abs(value - Math.round(value)) < 1e-9;
  }

  function startDigits(edges, preference, scale, offset) {
    var pref = getFmt().normalizePreference(preference);
    if (pref !== 'auto') return parseInt(pref, 10);
    if (!edges.length) return 2;
    var integral = edges.every(function (edge) {
      return isIntegral(scaleValue(edge, scale, offset));
    });
    return integral ? 0 : 2;
  }

  function displayAscii(value, digits, scale, offset) {
    var scaled = scaleValue(value, scale, offset);
    var text = getFmt().formatFixedAscii(scaled, digits);
    if (text === '-0' || /^-0\.0+$/.test(text)) text = getFmt().formatFixedAscii(0, digits);
    return text;
  }

  function edgesDistinct(edges, digits, scale, offset) {
    var seen = [];
    for (var i = 0; i < edges.length; i++) {
      var label = displayAscii(edges[i], digits, scale, offset);
      if (i > 0 && label === seen[i - 1] && edges[i] !== edges[i - 1]) return false;
      seen.push(label);
    }
    return true;
  }

  function withinTolerance(model, digits, scale, offset) {
    var bins = (model && model.bins) || [];
    var edges = orderedEdges(model);
    for (var i = 0; i < edges.length; i++) {
      var adjoining = [];
      if (i > 0 && bins[i - 1] && bins[i - 1].width > 0) adjoining.push(bins[i - 1].width);
      if (i < bins.length && bins[i] && bins[i].width > 0) adjoining.push(bins[i].width);
      if (!adjoining.length) continue;
      var smaller = Math.min.apply(null, adjoining);
      var shown = unscaleValue(Number(displayAscii(edges[i], digits, scale, offset)), scale, offset);
      if (Math.abs(shown - edges[i]) > 0.05 * smaller + 1e-12) return false;
    }
    return true;
  }

  function unicodeMinus(text) {
    return String(text).replace(/^-/, '\u2212');
  }

  function formatEdge(value, digits, scale, offset, locale) {
    var ascii = displayAscii(value, digits, scale, offset);
    var info = getFmt().localeInfo(locale);
    var negative = ascii.charAt(0) === '-';
    var body = negative ? ascii.slice(1) : ascii;
    var bits = body.split('.');
    var grouped = bits[0].replace(/\B(?=(\d{3})+(?!\d))/g, info.group);
    var localized = grouped + (bits.length > 1 ? info.decimal + bits[1] : '');
    if (negative) localized = '-' + localized;
    return unicodeMinus(localized);
  }

  function estimateWidth(text, fontPx) {
    return String(text || '').length * (fontPx || 13) * 0.62;
  }

  function measureText(text, fontPx) {
    var font = Math.max(12, fontPx || 13);
    if (typeof document !== 'undefined') {
      measureText._canvas = measureText._canvas || document.createElement('canvas');
      var ctx = measureText._canvas.getContext && measureText._canvas.getContext('2d');
      if (ctx) {
        ctx.font = font + 'px "JetBrains Mono", Consolas, monospace';
        return ctx.measureText(String(text || '')).width;
      }
    }
    return estimateWidth(text, font);
  }

  function stackedWidth(label, fontPx) {
    return Math.max(measureText(label.lo, fontPx), measureText('to ' + label.hi, fontPx));
  }

  function allIndices(n) {
    var idx = [];
    for (var i = 0; i < n; i++) idx.push(i);
    return idx;
  }

  function spacedIndices(n, count, activeIndex) {
    var total = Math.max(1, n | 0);
    var want = Math.max(1, Math.min(total, count | 0));
    var active = Math.max(0, Math.min(total - 1, activeIndex == null ? 0 : activeIndex | 0));
    if (want === 1) return [active];
    var seen = {};
    var idx = [];
    for (var j = 0; j < want; j++) {
      var at = Math.round(j * (total - 1) / (want - 1));
      if (!seen[at]) {
        seen[at] = true;
        idx.push(at);
      }
    }
    return idx;
  }

  function labelBoxesClear(indices, labels, plotWidth, fontPx, clearance) {
    var n = Math.max(1, labels.length);
    var boxes = indices.map(function (index) {
      var half = stackedWidth(labels[index], fontPx) / 2 + 2;
      var center = ((index + 0.5) / n) * plotWidth;
      var left = center - half;
      var right = center + half;
      if (left < 0) {
        right -= left;
        left = 0;
      }
      if (right > plotWidth) {
        left -= right - plotWidth;
        right = plotWidth;
      }
      if (left < 0) left = 0;
      return { left: left, right: right };
    });
    for (var i = 1; i < boxes.length; i++) {
      if (boxes[i].left < boxes[i - 1].right + clearance) return false;
    }
    return boxes.every(function (box) {
      return box.right - box.left > 0 && box.left >= -0.5 && box.right <= plotWidth + 0.5;
    });
  }

  function layoutResult(mode, font, width, shown, total) {
    var sparse = shown.length < total;
    return {
      mode: mode,
      fontPx: font,
      marginBottom: 64,
      rotation: 0,
      minWidth: width,
      scroll: false,
      shown: shown,
      shownCount: shown.length,
      totalCount: total,
      caption: sparse ? ('Showing ' + shown.length + ' of ' + total + ' ranges') : ''
    };
  }

  function labelLayout(labels, plotWidth, fontPx, activeIndex) {
    var font = Math.max(14, fontPx || 14);
    var width = Math.max(120, plotWidth || 640);
    var list = labels || [];
    var stackFits = list.length > 0 && labelBoxesClear(allIndices(list.length), list, width, font, 10);
    if (stackFits) {
      return layoutResult('stack', font, width, allIndices(list.length), list.length);
    }
    var widest = list.reduce(function (max, label) {
      return Math.max(max, stackedWidth(label, font));
    }, 48);
    var start = Math.min(list.length, Math.max(1, Math.floor(width / (widest + 10))));
    var chosen = null;
    for (var count = start; count >= 1; count--) {
      var indices = spacedIndices(list.length, count, activeIndex);
      if (labelBoxesClear(indices, list, width, font, 10)) {
        chosen = indices;
        break;
      }
    }
    if (!chosen) chosen = spacedIndices(list.length, 1, activeIndex);
    var mode = chosen.length === list.length ? 'stack' : 'sparse';
    return layoutResult(mode, font, width, chosen, list.length);
  }

  function rangePlan(model, preference, locale, plotWidth, fontPx, activeIndex) {
    var format = getFmt();
    var pref = format.normalizePreference(preference);
    var edges = orderedEdges(model);
    if (!edges.length) {
      return {
        digits: 0,
        start: 0,
        scale: 1,
        offset: 0,
        edges: [],
        labels: [],
        overrideNote: '',
        layout: labelLayout([], plotWidth, fontPx, activeIndex),
        preference: pref
      };
    }
    var tick = format.niceTicks(model.min, model.max, plotWidth || 640);
    var scale = tick.scale || 1;
    var offset = tick.offset || 0;
    var start = startDigits(edges, pref, scale, offset);
    var digits = start;
    while (digits < 10 && (!edgesDistinct(edges, digits, scale, offset) || !withinTolerance(model, digits, scale, offset))) {
      digits += 1;
    }
    var labels = model.bins.map(function (bin) {
      var lo = formatEdge(bin.lo, digits, scale, offset, locale);
      var hi = formatEdge(bin.hi, digits, scale, offset, locale);
      return {
        index: bin.index,
        lo: lo,
        hi: hi,
        text: lo + ' to ' + hi,
        html: '<span class="hist-range-label"><span class="hist-range-lo">' + lo +
          '</span><span class="hist-range-to">to ' + hi + '</span></span>'
      };
    });
    return {
      digits: digits,
      start: start,
      scale: scale,
      offset: offset,
      edges: edges,
      labels: labels,
      overrideNote: digits > start ? ('Ranges need ' + digits + ' decimals to distinguish these bins.') : '',
      layout: labelLayout(labels, plotWidth, fontPx, activeIndex),
      preference: pref
    };
  }

  function boundDigits(lo, hi, preference) {
    var start = getFmt().resolveDecimals('measurement', preference);
    var d = start;
    while (d < 8 && getFmt().formatFixedAscii(lo, d) === getFmt().formatFixedAscii(hi, d) && lo !== hi) d += 1;
    return d;
  }

  function formatBound(value, digits, locale) {
    return unicodeMinus(getFmt().formatNumber({
      value: value,
      role: 'measurement',
      preference: String(digits),
      locale: locale,
      scientific: false
    }));
  }

  function inclusionText(bin) {
    return bin.last ? 'includes both ends' : 'includes the lower bound, excludes the upper bound';
  }

  function tooltipHtml(bin, plottedN, options) {
    var opts = options || {};
    var format = getFmt();
    var plan = opts.plan || (opts.model ? rangePlan(opts.model, opts.preference, opts.locale) : null);
    var digits = plan ? plan.digits : boundDigits(bin.lo, bin.hi, opts.preference);
    var scale = plan ? plan.scale : 1;
    var offset = plan ? plan.offset : 0;
    var lo = plan ? formatEdge(bin.lo, digits, scale, offset, opts.locale) : formatBound(bin.lo, digits, opts.locale);
    var hi = plan ? formatEdge(bin.hi, digits, scale, offset, opts.locale) : formatBound(bin.hi, digits, opts.locale);
    var preciseLo = format.formatFixedAscii(bin.lo, Math.max(digits, 6));
    var preciseHi = format.formatFixedAscii(bin.hi, Math.max(digits, 6));
    var approx = format.formatFixedAscii(bin.lo, digits) !== preciseLo || format.formatFixedAscii(bin.hi, digits) !== preciseHi;
    var count = format.formatCount(bin.count, opts.locale);
    var pct = plottedN ? (100 * bin.count) / plottedN : 0;
    var pctText = format.formatPercent(pct, { unit: 'percent', locale: opts.locale });
    var range = lo + ' to ' + hi;
    return {
      range: range,
      inclusion: inclusionText(bin),
      count: count,
      percent: pctText,
      approximate: approx,
      precise: unicodeMinus(preciseLo) + ' to ' + unicodeMinus(preciseHi),
      html: '<span style="font-size:12px;opacity:.7">' + range + '</span><br/>' +
        '<span>' + inclusionText(bin) + '</span><br/>' +
        '<b>' + count + '</b> observations · ' + pctText +
        (approx ? '<br/><span style="opacity:.7">Precise bounds ' + unicodeMinus(preciseLo) + ' to ' + unicodeMinus(preciseHi) + '</span>' : '')
    };
  }

  function seriesPoints(model) {
    return model.bins.map(function (bin) {
      return {
        x: bin.center,
        y: bin.count,
        custom: {
          lo: bin.lo,
          hi: bin.hi,
          last: bin.last,
          count: bin.count,
          index: bin.index
        }
      };
    });
  }

  function sameBins(a, b) {
    if (!a || !b || a.bins.length !== b.bins.length) return false;
    if (a.min !== b.min || a.max !== b.max || a.n !== b.n) return false;
    for (var i = 0; i < a.bins.length; i++) {
      if (a.bins[i].count !== b.bins[i].count || a.bins[i].lo !== b.bins[i].lo || a.bins[i].hi !== b.bins[i].hi) return false;
    }
    return true;
  }

  function binForTick(model, value) {
    if (!model || !model.bins || !model.bins.length) return null;
    var best = model.bins[0];
    var bestDist = Math.abs(best.center - value);
    for (var i = 1; i < model.bins.length; i++) {
      var dist = Math.abs(model.bins[i].center - value);
      if (dist < bestDist) {
        best = model.bins[i];
        bestDist = dist;
      }
    }
    return best;
  }

  var MANUAL_BIN_MIN = 2;
  var MANUAL_BIN_MAX = 100;
  var BIN_ENTRY_ERROR = 'Enter a whole number from 2 to 100.';

  function finiteSample(values) {
    return finiteValues(values);
  }

  function sampleMomentsLite(xs) {
    var n = xs.length;
    var min = xs[0];
    var max = xs[0];
    var sum = 0;
    for (var i = 0; i < n; i++) {
      var v = xs[i];
      sum += v;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    var mean = n ? sum / n : NaN;
    var m2 = 0;
    for (var j = 0; j < n; j++) m2 += (xs[j] - mean) * (xs[j] - mean);
    var sd = n > 1 ? Math.sqrt(m2 / (n - 1)) : 0;
    var sorted = xs.slice().sort(function (a, b) { return a - b; });
    function q(p) {
      if (!sorted.length) return NaN;
      var pos = (sorted.length - 1) * p;
      var lo = Math.floor(pos);
      var hi = Math.ceil(pos);
      if (lo === hi) return sorted[lo];
      return sorted[lo] * (hi - pos) + sorted[hi] * (pos - lo);
    }
    return { n: n, min: min, max: max, sd: sd, iqr: q(0.75) - q(0.25) };
  }

  function formulaBinCount(method, values) {
    var xs = finiteSample(values);
    var n = xs.length;
    if (!n) return 0;
    var stats = sampleMomentsLite(xs);
    var range = stats.max - stats.min;
    var count = 10;
    if (method === 'sturges') count = Math.ceil(Math.log(n) / Math.LN2 + 1);
    else if (method === 'scott') {
      var h = 3.5 * stats.sd * Math.pow(n, -1 / 3);
      count = h > 0 ? Math.ceil(range / h) : 10;
    } else if (method === 'fd') {
      var width = 2 * stats.iqr * Math.pow(n, -1 / 3);
      count = width > 0 ? Math.ceil(range / width) : formulaBinCount('scott', xs);
    }
    if (!isFinite(count) || count < 1) count = 10;
    return count;
  }

  function automaticBinCount(method, values) {
    var xs = finiteSample(values);
    if (!xs.length) return 0;
    if (xs.every(function (v) { return v === xs[0]; })) return 1;
    return Math.max(5, formulaBinCount(method, xs));
  }

  function parseBinEntry(raw) {
    var text = String(raw == null ? '' : raw).trim();
    if (!/^[0-9]+$/.test(text)) return { ok: false, error: BIN_ENTRY_ERROR };
    var value = parseInt(text, 10);
    if (value < MANUAL_BIN_MIN || value > MANUAL_BIN_MAX) return { ok: false, error: BIN_ENTRY_ERROR };
    return { ok: true, value: value };
  }

  function formatCountPlain(n, locale) {
    try {
      return Number(n).toLocaleString(locale || undefined);
    } catch (_e) {
      return String(n);
    }
  }

  function hoverLine(bin, plottedN, options) {
    var opts = options || {};
    var digits = opts.digits;
    if (digits == null) digits = boundDigits(bin.lo, bin.hi, opts.preference);
    digits = Math.max(digits, 4);
    var lo = formatBound(bin.lo, digits, opts.locale);
    var hi = formatBound(bin.hi, digits, opts.locale);
    var close = bin.last ? ']' : ')';
    var pct = plottedN ? (100 * bin.count) / plottedN : 0;
    var pctText = getFmt().formatPercent(pct, { unit: 'percent', locale: opts.locale }).replace(/%$/, '');
    return 'Bin ' + (bin.index + 1) + ' · [' + lo + ', ' + hi + close +
      ' · ' + formatCountPlain(bin.count, opts.locale) + ' of ' + formatCountPlain(plottedN, opts.locale) +
      ' · ' + pctText + '%';
  }

  function boundsExplanation(bin) {
    return inclusionText(bin);
  }

  function niceStep(raw) {
    if (!(raw > 0)) return 1;
    var exp = Math.floor(Math.log(raw) / Math.LN10);
    var base = Math.pow(10, exp);
    var n = raw / base;
    var nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    var step = nice * base;
    return step < 1 ? 1 : step;
  }

  function previousNiceStep(step) {
    if (!(step > 1)) return 1;
    var exp = Math.floor(Math.log(step) / Math.LN10);
    var base = Math.pow(10, exp);
    var n = step / base;
    if (n > 5) return 5 * base;
    if (n > 2.5) return 2.5 * base;
    if (n > 2) return 2 * base;
    if (n > 1) return 1 * base;
    return 5 * base / 10;
  }

  function yTicks(max, step) {
    var ticks = [];
    for (var value = 0; value <= max + step * 0.001; value += step) {
      ticks.push(Math.round(value * 1000) / 1000);
    }
    if (ticks[ticks.length - 1] !== max) ticks.push(max);
    return ticks;
  }

  function yCandidate(peak, needed, target, intervals, forcedStep) {
    var step = forcedStep || niceStep(target / intervals);
    var max = Math.ceil(target / step) * step;
    while (max < needed) max += step;
    while (max < needed * 1.10) max += step;
    while (max - step >= needed && ((max - peak) / peak) > 0.15 && ((max - step) - peak) / peak >= 0.10) {
      max -= step;
    }
    return {
      max: max,
      tickInterval: step,
      ticks: yTicks(max, step),
      peak: peak,
      headroom: (max - peak) / peak
    };
  }

  function yScale(counts, curvePeak, markerClearance) {
    var peak = 0;
    (counts || []).forEach(function (c) { if (c > peak) peak = c; });
    if (curvePeak > peak) peak = curvePeak;
    if (!(peak > 0)) return { max: 1, tickInterval: 1, ticks: [0, 1], peak: 0 };
    var clearance = markerClearance > 0 ? markerClearance : 0;
    var needed = peak + clearance;
    var target = needed * 1.12;
    var chosen = yCandidate(peak, needed, target, 5);
    if (chosen.headroom > 0.20) {
      var finer = previousNiceStep(chosen.tickInterval);
      [finer, previousNiceStep(finer)].forEach(function (step) {
        var candidate = yCandidate(peak, needed, target, 5, step);
        if (candidate.ticks.length > 10) return;
        var chosenGap = Math.abs(chosen.headroom - 0.12);
        var candidateGap = Math.abs(candidate.headroom - 0.12);
        var chosenInBand = chosen.headroom >= 0.10 && chosen.headroom <= 0.15;
        var candidateInBand = candidate.headroom >= 0.10 && candidate.headroom <= 0.15;
        if (candidateInBand && !chosenInBand) chosen = candidate;
        else if (candidateInBand === chosenInBand && candidateGap < chosenGap) chosen = candidate;
      });
    }
    return {
      max: chosen.max,
      tickInterval: chosen.tickInterval,
      ticks: chosen.ticks,
      peak: peak
    };
  }

  function yLimit(counts, curvePeak) {
    return yScale(counts, curvePeak).max;
  }

  return {
    buildBins: buildBins,
    buildBinsOnRange: buildBinsOnRange,
    tooltipHtml: tooltipHtml,
    seriesPoints: seriesPoints,
    boundDigits: boundDigits,
    sameBins: sameBins,
    orderedEdges: orderedEdges,
    rangePlan: rangePlan,
    labelLayout: labelLayout,
    spacedIndices: spacedIndices,
    binForTick: binForTick,
    finiteSample: finiteSample,
    formulaBinCount: formulaBinCount,
    automaticBinCount: automaticBinCount,
    parseBinEntry: parseBinEntry,
    hoverLine: hoverLine,
    boundsExplanation: boundsExplanation,
    yScale: yScale,
    yLimit: yLimit,
    MANUAL_BIN_MIN: MANUAL_BIN_MIN,
    MANUAL_BIN_MAX: MANUAL_BIN_MAX,
    BIN_ENTRY_ERROR: BIN_ENTRY_ERROR
  };
});
