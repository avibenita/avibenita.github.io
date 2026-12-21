/**
 * Display-only number formatting for Statistico results.
 * Calculations, sorting, thresholds, and exports keep full precision.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.StatisticoNumberFormat = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var STORAGE_KEY = 'statistico-decimals';
  var DEFAULT_PREFERENCE = '3';
  var DEFAULT_VERSION_KEY = 'statistico-decimals-default';
  var DEFAULT_VERSION = '3';
  var PERCENT_STORAGE_KEY = 'statistico-percent-digits';
  var DEFAULT_PERCENT_DIGITS = 1;
  var ROLE_AUTO = {
    measurement: 2,
    coefficient: 3,
    statistic: 3,
    percent: 1,
    pvalue: 3,
    count: 0,
    axis: null
  };

  var memoryPreference = null;
  var memoryPercentDigits = undefined;
  var storageFailed = false;
  var percentStorageFailed = false;

  function originalToFixed(value, digits) {
    var fn = Number.prototype.__statisticoToFixedOriginal || Number.prototype.toFixed;
    return fn.call(value, digits);
  }

  function isFiniteNumber(value) {
    return typeof value === 'number' ? Number.isFinite(value) : Number.isFinite(Number(value));
  }

  function isMissingValue(value) {
    return value === null || value === undefined || value === '' || (typeof value === 'number' && !Number.isFinite(value));
  }

  function normalizePreference(value) {
    if (value === undefined || value === null || value === '') return DEFAULT_PREFERENCE;
    var text = String(value).trim().toLowerCase();
    if (text === 'auto') return 'auto';
    var n = parseInt(text, 10);
    if (!Number.isFinite(n) || n < 0 || n > 6) return DEFAULT_PREFERENCE;
    return String(n);
  }

  function readStoredPreference() {
    if (memoryPreference != null) return memoryPreference;
    try {
      return normalizePreference(rootStorageGet());
    } catch (_e) {
      storageFailed = true;
      return DEFAULT_PREFERENCE;
    }
  }

  function rootStorageGet() {
    if (typeof localStorage === 'undefined') return DEFAULT_PREFERENCE;
    var stored = localStorage.getItem(STORAGE_KEY);
    var version = localStorage.getItem(DEFAULT_VERSION_KEY);
    if (version !== DEFAULT_VERSION) {
      if (stored == null || stored === '' || String(stored).trim().toLowerCase() === 'auto') {
        stored = DEFAULT_PREFERENCE;
      }
      try {
        localStorage.setItem(STORAGE_KEY, normalizePreference(stored));
        localStorage.setItem(DEFAULT_VERSION_KEY, DEFAULT_VERSION);
      } catch (_e) {
        storageFailed = true;
      }
    }
    return stored || DEFAULT_PREFERENCE;
  }

  function getPreference() {
    return readStoredPreference();
  }

  function setPreference(value) {
    var normalized = normalizePreference(value);
    memoryPreference = normalized;
    storageFailed = false;
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, normalized);
    } catch (_e) {
      storageFailed = true;
    }
    return { value: normalized, persisted: !storageFailed, storageFailed: storageFailed };
  }

  function storageStatus() {
    return { preference: getPreference(), storageFailed: storageFailed };
  }

  function autoDecimals(role) {
    var key = role || 'measurement';
    return ROLE_AUTO[key] == null ? 2 : ROLE_AUTO[key];
  }

  function normalizePercentDigits(value) {
    if (value === undefined || value === null || value === '') return null;
    var n = typeof value === 'number' ? value : parseInt(String(value).trim(), 10);
    if (!Number.isFinite(n) || n < 0 || n > 6 || Math.floor(n) !== n) return null;
    return n;
  }

  function readStoredPercentDigits() {
    if (memoryPercentDigits !== undefined) return memoryPercentDigits;
    try {
      if (typeof localStorage === 'undefined') return null;
      return normalizePercentDigits(localStorage.getItem(PERCENT_STORAGE_KEY));
    } catch (_e) {
      percentStorageFailed = true;
      return null;
    }
  }

  function getPercentDigits() {
    return readStoredPercentDigits();
  }

  function setPercentDigits(value) {
    if (value === undefined || value === null || value === '') {
      memoryPercentDigits = null;
      percentStorageFailed = false;
      try {
        if (typeof localStorage !== 'undefined') localStorage.removeItem(PERCENT_STORAGE_KEY);
      } catch (_e) {
        percentStorageFailed = true;
      }
      return { value: null, persisted: !percentStorageFailed, storageFailed: percentStorageFailed };
    }
    var normalized = normalizePercentDigits(value);
    if (normalized == null && value !== 0 && value !== '0') {
      return setPercentDigits(null);
    }
    memoryPercentDigits = normalized;
    percentStorageFailed = false;
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(PERCENT_STORAGE_KEY, String(normalized));
    } catch (_e) {
      percentStorageFailed = true;
    }
    return { value: normalized, persisted: !percentStorageFailed, storageFailed: percentStorageFailed };
  }

  function resolvePercentDigits(explicit) {
    if (explicit === 0 || explicit === '0') return 0;
    var named = normalizePercentDigits(explicit);
    if (named != null) return named;
    var stored = getPercentDigits();
    if (stored === 0 || stored) return stored;
    return DEFAULT_PERCENT_DIGITS;
  }

  function resolveDecimals(role, preference) {
    if (role === 'percent') return resolvePercentDigits();
    var pref = normalizePreference(preference == null ? getPreference() : preference);
    if (role === 'count' || role === 'identifier' || role === 'category') return 0;
    if (pref === 'auto') return autoDecimals(role);
    return parseInt(pref, 10);
  }

  function localeInfo(locale) {
    var loc = locale || (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
    var decimal = '.';
    var group = ',';
    try {
      var parts = new Intl.NumberFormat(loc).formatToParts(12345.6);
      parts.forEach(function (part) {
        if (part.type === 'decimal') decimal = part.value;
        if (part.type === 'group') group = part.value;
      });
    } catch (_e) {}
    return { locale: loc, decimal: decimal, group: group };
  }

  function applyLocale(ascii, locale) {
    var info = localeInfo(locale);
    var negative = ascii.charAt(0) === '-';
    var body = negative ? ascii.slice(1) : ascii;
    var bits = body.split('.');
    var grouped = bits[0].replace(/\B(?=(\d{3})+(?!\d))/g, info.group);
    var out = grouped + (bits.length > 1 ? info.decimal + bits[1] : '');
    return negative ? '-' + out : out;
  }

  function stripNegativeZero(text, decimalChar) {
    var dec = decimalChar || '.';
    var escaped = dec.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var zero = new RegExp('^-0(?:' + escaped + '0+)?$');
    return zero.test(text) ? text.slice(1) : text;
  }

  function formatFixedAscii(value, digits) {
    var n = Number(value);
    var d = Math.max(0, Math.min(12, digits | 0));
    var text = originalToFixed(n, d);
    if (text === '-0' || /^-0\.0+$/.test(text)) text = originalToFixed(0, d);
    return text;
  }

  function roundedEqualsZero(value, digits) {
    return Number(formatFixedAscii(value, digits)) === 0;
  }

  function digitsToReveal(value, startDigits, maxDigits) {
    var d = startDigits;
    var n = Number(value);
    var cap = maxDigits == null ? 8 : maxDigits;
    if (!Number.isFinite(n) || n === 0) return d;
    while (d < cap && roundedEqualsZero(n, d)) d += 1;
    return d;
  }

  function useScientific(value) {
    var a = Math.abs(Number(value));
    return a !== 0 && (a >= 1e6 || a < 1e-4);
  }

  function formatScientific(value, digits, locale) {
    var n = Number(value);
    var text = n.toExponential(Math.max(0, digits));
    var parts = text.split('e');
    var mantissa = applyLocale(formatFixedAscii(Number(parts[0]), Math.max(0, digits)), locale);
    mantissa = stripNegativeZero(mantissa, localeInfo(locale).decimal);
    var exp = String(parseInt(parts[1], 10));
    return mantissa + ' × 10^' + exp;
  }

  function unavailable(reason) {
    return reason ? '— (' + reason + ')' : '—';
  }

  function formatCount(value, locale) {
    if (!isFiniteNumber(value)) return unavailable();
    var n = Math.round(Number(value));
    return applyLocale(String(n), locale);
  }

  function percentOptions(preference, locale) {
    var opts = { unit: 'percent', locale: locale };
    if (preference && typeof preference === 'object' && !Array.isArray(preference)) {
      if (preference.unit) opts.unit = preference.unit;
      if (preference.locale) opts.locale = preference.locale;
      if (preference.digits === 0 || preference.digits === '0' || preference.digits != null) opts.digits = preference.digits;
      if (preference.reason) opts.reason = preference.reason;
    } else if (typeof preference === 'string' && preference.indexOf('/') !== -1) {
      opts.locale = preference;
    }
    return opts;
  }

  function declaredPercentPoints(value, unit) {
    var n = Number(value);
    if (unit === 'fraction') return n * 100;
    return n;
  }

  function formatPercentBody(value, preference, locale) {
    var opts = percentOptions(preference, locale);
    if (value && typeof value === 'object' && !Array.isArray(value) && Object.prototype.hasOwnProperty.call(value, 'value')) {
      opts = percentOptions(value, value.locale || locale);
      value = value.value;
    }
    if (isMissingValue(value) || !isFiniteNumber(value)) return { missing: true, reason: opts.reason, locale: opts.locale };
    var digits = resolvePercentDigits(opts.digits);
    var points = declaredPercentPoints(value, opts.unit === 'fraction' ? 'fraction' : 'percent');
    var text = stripNegativeZero(formatFixedAscii(points, digits));
    return {
      missing: false,
      text: applyLocale(text, opts.locale),
      digits: digits,
      locale: opts.locale,
      unit: opts.unit === 'fraction' ? 'fraction' : 'percent'
    };
  }

  function formatPercent(value, preference, locale) {
    var body = formatPercentBody(value, preference, locale);
    if (body.missing) return unavailable(body.reason);
    return body.text + '%';
  }

  function formatPercentagePoints(value, preference, locale) {
    var body = formatPercentBody(value, preference, locale);
    if (body.missing) return unavailable(body.reason);
    return body.text + ' pp';
  }

  function excelDigitMask(digits) {
    var d = Math.max(0, digits | 0);
    return d > 0 ? '0.' + new Array(d + 1).join('0') : '0';
  }

  function excelPercentFormat(options) {
    var opts = options && typeof options === 'object' ? options : {};
    var digits = resolvePercentDigits(opts.digits);
    var mask = excelDigitMask(digits);
    return opts.unit === 'percent' ? mask + '"%"' : mask + '%';
  }

  function excelPercentagePointsFormat(options) {
    var opts = options && typeof options === 'object' ? options : {};
    return excelDigitMask(resolvePercentDigits(opts.digits)) + '" pp"';
  }

  function excelPercentCell(value, options) {
    var opts = options && typeof options === 'object' ? options : {};
    if (isMissingValue(value) || !isFiniteNumber(value)) {
      return { value: null, numberFormat: '@', text: unavailable(opts.reason) };
    }
    var unit = opts.unit === 'fraction' ? 'fraction' : 'percent';
    var numeric = Number(value);
    if (opts.asPercentagePoints) {
      var points = declaredPercentPoints(numeric, unit);
      return {
        value: points,
        numberFormat: excelPercentagePointsFormat(opts),
        text: formatPercentagePoints(numeric, opts)
      };
    }
    return {
      value: unit === 'fraction' ? numeric : numeric / 100,
      numberFormat: excelPercentFormat({ digits: opts.digits, unit: 'fraction' }),
      text: formatPercent(numeric, opts)
    };
  }

  function formatPValue(value, options) {
    var opts = options || {};
    if (!isFiniteNumber(value)) return unavailable(opts.reason);
    var p = Number(value);
    if (p < 0) return unavailable('invalid');
    if (p === 0 || (p > 0 && p < 0.001) || opts.underflow) return 'p < .001';
    var digits = 3;
    var alpha = opts.alpha;
    var shown = Number(formatFixedAscii(p, digits));
    if (isFiniteNumber(alpha)) {
      var a = Number(alpha);
      if ((p < a && shown >= a) || (p >= a && shown < a) || (p !== a && shown === Number(formatFixedAscii(a, digits)))) {
        digits = digitsToReveal(p, 4, 6);
        shown = Number(formatFixedAscii(p, digits));
        if ((p < a && shown >= a) || (p > a && shown <= a)) {
          return p < a ? 'p < ' + formatFixedAscii(a, 3) : 'p > ' + formatFixedAscii(a, 3);
        }
      }
    }
    return 'p = ' + applyLocale(formatFixedAscii(p, digits), opts.locale);
  }

  function formatNumber(input) {
    var opts = input && typeof input === 'object' && !Array.isArray(input) ? input : { value: input };
    var role = opts.role || 'measurement';
    var locale = opts.locale;
    if (opts.value === null || opts.value === undefined || opts.value === '') return unavailable(opts.reason);
    if (role === 'identifier' || role === 'category') return String(opts.value);
    if (role === 'count') return formatCount(opts.value, locale);
    if (role === 'percent') return formatPercent(opts);
    if (role === 'pvalue') return formatPValue(opts.value, opts);
    if (!isFiniteNumber(opts.value)) return unavailable(opts.reason);
    var n = Number(opts.value);
    var digits = resolveDecimals(role, opts.preference);
    digits = digitsToReveal(n, digits, opts.maxDigits);
    if (opts.scientific !== false && useScientific(n) && role !== 'axis') {
      return formatScientific(n, Math.max(2, digits), locale);
    }
    var text = stripNegativeZero(formatFixedAscii(n, digits));
    var out = applyLocale(text, locale);
    if (opts.unit) out += ' ' + opts.unit;
    return out;
  }

  function niceStep(span, targetCount) {
    var raw = span / Math.max(1, targetCount);
    if (!(raw > 0) || !Number.isFinite(raw)) return 1;
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var residual = raw / mag;
    var nice = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 2.5 ? 2.5 : residual <= 5 ? 5 : 10;
    return nice * mag;
  }

  function nearlyEqual(a, b) {
    return Math.abs(a - b) <= 1e-10 * Math.max(1, Math.abs(a), Math.abs(b));
  }

  function buildTicks(min, max, step) {
    var ticks = [];
    var start = Math.ceil((min - step * 1e-10) / step) * step;
    var guard = 0;
    for (var v = start; v <= max + step * 1e-10 && guard < 40; v += step, guard++) {
      var tick = Number(originalToFixed(v, 12));
      if (tick < min - step * 1e-8 || tick > max + step * 1e-8) continue;
      if (!ticks.length || !nearlyEqual(ticks[ticks.length - 1], tick)) ticks.push(tick);
    }
    if (!ticks.length) ticks.push(min, max);
    return ticks;
  }

  function decimalsForTicks(ticks) {
    var d;
    for (d = 0; d <= 8; d++) {
      var labels = ticks.map(function (tick) { return formatFixedAscii(tick, d); });
      var unique = {};
      var ok = true;
      for (var i = 0; i < ticks.length; i++) {
        if (unique[labels[i]]) { ok = false; break; }
        unique[labels[i]] = true;
        if (!nearlyEqual(Number(labels[i]), ticks[i]) && Math.abs(Number(labels[i]) - ticks[i]) > Math.pow(10, -d) / 2 + 1e-12) {
          ok = false;
          break;
        }
      }
      if (ok) return d;
    }
    return 8;
  }

  function estimateLabelWidth(label, fontPx) {
    return String(label).length * (fontPx || 12) * 0.62;
  }

  function niceTicks(min, max, pixelWidth) {
    var lo = Number(min);
    var hi = Number(max);
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return { ticks: [], step: 1, decimals: 0, scale: 1, offset: 0 };
    if (nearlyEqual(lo, hi)) {
      return { ticks: [lo], step: 1, decimals: decimalsForTicks([lo]), scale: 1, offset: 0 };
    }
    if (lo > hi) {
      var tmp = lo; lo = hi; hi = tmp;
    }
    var span = hi - lo;
    var width = Math.max(120, pixelWidth || 640);
    var target = Math.max(2, Math.min(8, Math.floor(width / 78)));
    var step = niceStep(span, target);
    var ticks = buildTicks(lo, hi, step);
    var decimals = decimalsForTicks(ticks);
    var labels = ticks.map(function (tick) { return formatFixedAscii(tick, decimals); });
    var needed = labels.reduce(function (sum, label) { return sum + estimateLabelWidth(label) + 16; }, 0);
    var guard = 0;
    while (needed > width && ticks.length > 2 && guard < 8) {
      step = niceStep(span, Math.max(2, ticks.length - 2));
      if (step <= 0) break;
      ticks = buildTicks(lo, hi, step);
      decimals = decimalsForTicks(ticks);
      labels = ticks.map(function (tick) { return formatFixedAscii(tick, decimals); });
      needed = labels.reduce(function (sum, label) { return sum + estimateLabelWidth(label) + 16; }, 0);
      guard += 1;
    }
    var scale = 1;
    var offset = 0;
    var absMax = Math.max(Math.abs(lo), Math.abs(hi));
    if (absMax >= 1e6 || (span > 0 && span < 1e-4 && absMax > 0)) {
      scale = Math.pow(10, Math.floor(Math.log10(absMax)));
    } else if (absMax >= 1000 && span / absMax < 0.01) {
      offset = Math.floor(lo);
    }
    return { ticks: ticks, step: step, decimals: decimals, scale: scale, offset: offset, labels: labels };
  }

  function formatAxisTick(value, tickPlan, locale) {
    var plan = tickPlan || {};
    var n = Number(value);
    if (!Number.isFinite(n)) return '';
    var scaled = plan.scale && plan.scale !== 1 ? n / plan.scale : n;
    if (plan.offset) scaled = n - plan.offset;
    var digits = plan.decimals == null ? decimalsForTicks([n]) : plan.decimals;
    return applyLocale(stripNegativeZero(formatFixedAscii(scaled, digits)), locale);
  }

  function axisTitle(name, unit, tickPlan) {
    var title = name || 'Value';
    if (unit) title += ' (' + unit + ')';
    if (tickPlan && tickPlan.scale && tickPlan.scale !== 1) {
      title += ' × ' + formatScientific(tickPlan.scale, 0).replace(' × 10^', '10^');
    } else if (tickPlan && tickPlan.offset) {
      title += ' − ' + formatCount(tickPlan.offset);
    }
    return title;
  }

  function integerTicks(min, max, pixelHeight) {
    var lo = Math.max(0, Math.floor(Number(min) || 0));
    var hi = Math.max(lo, Math.ceil(Number(max) || 0));
    if (hi === lo) hi = lo + 1;
    var target = Math.max(2, Math.min(6, Math.floor((pixelHeight || 240) / 48)));
    var step = Math.max(1, Math.round(niceStep(hi - lo, target)));
    var ticks = [];
    for (var v = 0; v <= hi + step && ticks.length < 20; v += step) ticks.push(v);
    if (ticks[ticks.length - 1] < hi) ticks.push(ticks[ticks.length - 1] + step);
    return ticks;
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    PERCENT_STORAGE_KEY: PERCENT_STORAGE_KEY,
    DEFAULT_PREFERENCE: DEFAULT_PREFERENCE,
    DEFAULT_PERCENT_DIGITS: DEFAULT_PERCENT_DIGITS,
    normalizePreference: normalizePreference,
    getPreference: getPreference,
    setPreference: setPreference,
    getPercentDigits: getPercentDigits,
    setPercentDigits: setPercentDigits,
    storageStatus: storageStatus,
    resolveDecimals: resolveDecimals,
    resolvePercentDigits: resolvePercentDigits,
    formatNumber: formatNumber,
    formatCount: formatCount,
    formatPercent: formatPercent,
    formatPercentagePoints: formatPercentagePoints,
    excelPercentFormat: excelPercentFormat,
    excelPercentagePointsFormat: excelPercentagePointsFormat,
    excelPercentCell: excelPercentCell,
    formatPValue: formatPValue,
    formatFixedAscii: formatFixedAscii,
    niceTicks: niceTicks,
    formatAxisTick: formatAxisTick,
    axisTitle: axisTitle,
    integerTicks: integerTicks,
    localeInfo: localeInfo
  };
});
