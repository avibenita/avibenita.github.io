/**
 * Display-only decimals for Univariate results.
 * Calculations keep full precision. Counts stay integers.
 * p-values follow the shared reporting rule.
 */
(function (root) {
  'use strict';

  function formatApi() {
    return root.StatisticoNumberFormat || null;
  }

  function missing(value) {
    return value === null || value === undefined || value === '' || !Number.isFinite(Number(value));
  }

  function preference() {
    var api = formatApi();
    if (api && typeof api.getPreference === 'function') return api.getPreference();
    try { return localStorage.getItem('statistico-decimals') || '3'; } catch (_e) { return '3'; }
  }

  function fallbackDigits(role) {
    var pref = preference();
    if (role === 'count') return 0;
    if (pref === 'auto') {
      if (role === 'statistic' || role === 'coefficient' || role === 'pvalue') return 3;
      if (role === 'percent') return 1;
      return 2;
    }
    if (role === 'percent') return 1;
    var n = parseInt(pref, 10);
    return Number.isFinite(n) ? Math.max(0, Math.min(6, n)) : 3;
  }

  function number(value, role) {
    if (missing(value)) return '—';
    var api = formatApi();
    if (api && typeof api.formatNumber === 'function') {
      return api.formatNumber({ value: Number(value), role: role || 'measurement' });
    }
    return Number(value).toFixed(fallbackDigits(role || 'measurement'));
  }

  function pValue(value, alpha) {
    if (missing(value)) return '—';
    var api = formatApi();
    var text;
    if (api && typeof api.formatPValue === 'function') {
      text = api.formatPValue(Number(value), alpha == null ? {} : { alpha: alpha });
    } else if (Number(value) > 0 && Number(value) < 0.001) {
      return '< .001';
    } else {
      text = 'p = ' + Number(value).toFixed(3);
    }
    if (text.indexOf('p <') === 0) return '< ' + text.slice(3).trim();
    if (text.indexOf('p >') === 0) return '> ' + text.slice(3).trim();
    if (text.indexOf('p =') === 0) return text.slice(3).trim();
    return text;
  }

  function count(value) {
    if (missing(value)) return '—';
    var api = formatApi();
    if (api && typeof api.formatCount === 'function') return api.formatCount(value);
    return String(Math.round(Number(value)));
  }

  function percent(value, unit) {
    if (missing(value)) return '—';
    var api = formatApi();
    var declared = unit === 'fraction' ? 'fraction' : 'percent';
    if (api && typeof api.formatPercent === 'function') return api.formatPercent(value, { unit: declared });
    var shown = declared === 'fraction' ? Number(value) * 100 : Number(value);
    return shown.toFixed(1) + '%';
  }

  function bind(rerender) {
    if (typeof rerender !== 'function') return;
    root.setDecimalPrecision = function () { rerender(); };
    if (!root.__statisticoUniDecimalsBound) {
      root.__statisticoUniDecimalsBound = true;
      document.addEventListener('statistico-decimals-changed', function () {
        if (typeof root.setDecimalPrecision === 'function') root.setDecimalPrecision();
      });
    }
  }

  root.StatisticoUniDecimals = {
    preference: preference,
    number: number,
    pValue: pValue,
    count: count,
    percent: percent,
    bind: bind
  };
})(typeof window !== 'undefined' ? window : this);
