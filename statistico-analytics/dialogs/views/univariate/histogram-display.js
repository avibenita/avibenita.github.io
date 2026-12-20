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

  function boundDigits(lo, hi, preference) {
    var start = getFmt().resolveDecimals('measurement', preference);
    var d = start;
    while (d < 8 && getFmt().formatFixedAscii(lo, d) === getFmt().formatFixedAscii(hi, d) && lo !== hi) d += 1;
    return d;
  }

  function formatBound(value, digits, locale) {
    return getFmt().formatNumber({
      value: value,
      role: 'measurement',
      preference: String(digits),
      locale: locale,
      scientific: false
    });
  }

  function inclusionText(bin) {
    return bin.last ? 'includes both ends' : 'includes the lower bound, excludes the upper bound';
  }

  function tooltipHtml(bin, plottedN, options) {
    var opts = options || {};
    var format = getFmt();
    var digits = boundDigits(bin.lo, bin.hi, opts.preference);
    var lo = formatBound(bin.lo, digits, opts.locale);
    var hi = formatBound(bin.hi, digits, opts.locale);
    var preciseLo = format.formatFixedAscii(bin.lo, Math.max(digits, 6));
    var preciseHi = format.formatFixedAscii(bin.hi, Math.max(digits, 6));
    var approx = format.formatFixedAscii(bin.lo, digits) !== preciseLo || format.formatFixedAscii(bin.hi, digits) !== preciseHi;
    var count = format.formatCount(bin.count, opts.locale);
    var pct = plottedN ? (100 * bin.count) / plottedN : 0;
    var pctText = format.formatPercent(pct, opts.preference, opts.locale);
    var range = (bin.last ? '[' : '[') + lo + ', ' + hi + (bin.last ? ']' : ')');
    return {
      range: range,
      inclusion: inclusionText(bin),
      count: count,
      percent: pctText,
      approximate: approx,
      precise: '[' + preciseLo + ', ' + preciseHi + (bin.last ? ']' : ')'),
      html: '<span style="font-size:12px;opacity:.7">' + range + '</span><br/>' +
        '<span>' + inclusionText(bin) + '</span><br/>' +
        '<b>' + count + '</b> observations · ' + pctText +
        (approx ? '<br/><span style="opacity:.7">Precise bounds ' + preciseLo + ' to ' + preciseHi + '</span>' : '')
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

  return {
    buildBins: buildBins,
    tooltipHtml: tooltipHtml,
    seriesPoints: seriesPoints,
    boundDigits: boundDigits,
    sameBins: sameBins
  };
});
