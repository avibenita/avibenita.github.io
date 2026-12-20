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

  function buildBins(values, numBins) {
    var data = finiteValues(values);
    var bins = [];
    if (!data.length) {
      return { min: null, max: null, binWidth: 0, bins: bins, n: 0 };
    }
    var min = Math.min.apply(null, data);
    var max = Math.max.apply(null, data);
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
      marginBottom: mode === 'line' ? 52 : 72,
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
    var font = Math.max(12, fontPx || 13);
    var width = Math.max(120, plotWidth || 640);
    var list = labels || [];
    var n = Math.max(1, list.length || 1);
    var slot = width / n;
    var lineFits = list.length > 0 && list.every(function (label) {
      return measureText(label.text, font) + 10 <= slot;
    });
    if (lineFits) {
      return layoutResult('line', font, width, allIndices(list.length), list.length);
    }
    var stackFits = list.length > 0 && list.every(function (label) {
      return stackedWidth(label, font) + 10 <= slot;
    });
    if (stackFits) {
      return layoutResult('stack', font, width, allIndices(list.length), list.length);
    }
    var widest = list.reduce(function (max, label) {
      return Math.max(max, stackedWidth(label, font));
    }, 48);
    var start = Math.min(list.length, Math.max(1, Math.floor(width / (widest + 8))));
    var chosen = null;
    for (var count = start; count >= 1; count--) {
      var indices = spacedIndices(list.length, count, activeIndex);
      if (labelBoxesClear(indices, list, width, font, 8)) {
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
    var pctText = format.formatPercent(pct, opts.preference, opts.locale);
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

  return {
    buildBins: buildBins,
    tooltipHtml: tooltipHtml,
    seriesPoints: seriesPoints,
    boundDigits: boundDigits,
    sameBins: sameBins,
    orderedEdges: orderedEdges,
    rangePlan: rangePlan,
    labelLayout: labelLayout,
    spacedIndices: spacedIndices,
    binForTick: binForTick
  };
});
