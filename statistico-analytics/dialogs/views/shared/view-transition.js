/**
 * Shared view-transition shell for Statistico results views.
 * View switches navigate to a new document, so this file paints the
 * destination background, pending menu, placeholders, and reveal.
 */
(function (global) {
  'use strict';

  if (global.StatisticoViewTransition && global.StatisticoViewTransition.__ready) return;

  var document = global.document;
  var getComputedStyle = global.getComputedStyle;
  var STORAGE_KEY = 'statistico.viewTransition';
  var CACHE_KEY = 'statistico.viewDerivedCache';
  var PLACEHOLDER_DELAY_MS = 150;
  var REVEAL_MS = 140;
  var READY_POLL_MS = 50;
  var READY_TIMEOUT_MS = 12000;
  var parsedMemo = Object.create(null);
  var derivedMemo = Object.create(null);
  var state = {
    token: 0,
    pending: null,
    startedAt: 0,
    placeholderTimer: null,
    pollTimer: null,
    timeoutTimer: null,
    revealed: false,
    failed: false,
    inPage: false,
    switchingCharts: false
  };

  function now() {
    return Date.now();
  }

  function reduceMotion() {
    try {
      return typeof global.matchMedia === 'function'
        && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (_e) {
      return false;
    }
  }

  function embedMode() {
    try {
      var params = new URLSearchParams(global.location.search || '');
      return params.get('embed') === '1' || params.get('parent') === 'descriptives';
    } catch (_e) {
      return false;
    }
  }

  function readStore(key) {
    try { return global.sessionStorage.getItem(key); } catch (_e) { return null; }
  }

  function writeStore(key, value) {
    try { global.sessionStorage.setItem(key, value); } catch (_e) {}
  }

  function removeStore(key) {
    try { global.sessionStorage.removeItem(key); } catch (_e) {}
  }

  function parseJson(raw) {
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (_e) { return null; }
  }

  function currentTheme() {
    var root = global.document && document.documentElement;
    if (root && root.getAttribute('data-theme') === 'light') return 'light';
    try {
      var saved = global.localStorage.getItem('statistico-theme');
      if (saved === 'light') return 'light';
      if (saved === 'auto' && global.matchMedia && global.matchMedia('(prefers-color-scheme: light)').matches) {
        return 'light';
      }
    } catch (_e) {}
    return 'dark';
  }

  function applyThemeEarly() {
    var root = document.documentElement;
    if (!root) return;
    var theme = currentTheme();
    if (!root.getAttribute('data-theme')) root.setAttribute('data-theme', theme);
    root.classList.toggle('highcharts-dark', theme !== 'light');
    root.classList.toggle('highcharts-light', theme === 'light');
  }

  var CRITICAL_CSS = [
    'html,body{background:#0E141B;color:#e5eff7;}',
    'html[data-theme="light"],html[data-theme="light"] body{background:#E8EEF4;color:#0D2137;}',
    'html.st-vt-switch .dialog-loading-overlay,html.st-vt-switch .loading-overlay{opacity:0!important;pointer-events:none!important;}',
    'html.st-vt-pending .right-col #results-container,html.st-vt-pending .results-container,html.st-vt-pending #results-container{visibility:hidden;}',
    'html.st-vt-pending .right-col,html.st-vt-pending .results-container{min-height:240px;}',
    '#stViewTransition{position:absolute;inset:0;z-index:40;display:flex;flex-direction:column;gap:12px;padding:16px;box-sizing:border-box;background:var(--surface-0,#0E141B);color:var(--text-primary,#e5eff7);}',
    'html[data-theme="light"] #stViewTransition{background:#E8EEF4;color:#0D2137;}',
    '#stViewTransition[hidden]{display:none!important;}',
    '.st-vt-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;}',
    '.st-vt-card,.st-vt-plot{border-radius:10px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);}',
    'html[data-theme="light"] .st-vt-card,html[data-theme="light"] .st-vt-plot{background:#fff;border-color:rgba(13,33,55,.12);}',
    '.st-vt-card{height:72px;}',
    '.st-vt-plot{flex:1 1 auto;min-height:175px;}',
    '.st-vt-status{display:flex;align-items:center;gap:10px;font:600 13px/1.4 "Segoe UI",system-ui,sans-serif;}',
    '.st-vt-spin{width:16px;height:16px;border-radius:50%;border:2px solid rgba(72,96,116,.9);border-top-color:#60e3cd;animation:st-vt-spin .8s linear infinite;}',
    '.st-vt-retry{margin-left:auto;border:1px solid rgba(255,165,120,.55);background:transparent;color:inherit;border-radius:8px;padding:4px 10px;cursor:pointer;font:inherit;}',
    '@keyframes st-vt-spin{to{transform:rotate(360deg)}}',
    'html.st-vt-reveal .right-col #results-container,html.st-vt-reveal .results-container,html.st-vt-reveal #results-container{animation:st-vt-fade .14s ease-out;}',
    '@keyframes st-vt-fade{from{opacity:0}to{opacity:1}}',
    '.ws-mode-tab.is-pending,.header-tab.is-pending,.sb-item.is-pending{opacity:.92;}',
    '.ws-mode-tab.is-pending .ws-tab-label,.header-tab.is-pending,.sb-item.is-pending .sb-item-label{text-decoration:underline;text-underline-offset:3px;}',
    '@media (prefers-reduced-motion:reduce){.st-vt-spin,html.st-vt-reveal .right-col #results-container,html.st-vt-reveal .results-container,html.st-vt-reveal #results-container{animation:none!important;}}'
  ].join('');

  function ensureCriticalCss() {
    if (document.getElementById('st-view-boot-css')) return;
    var style = document.createElement('style');
    style.id = 'st-view-boot-css';
    style.textContent = CRITICAL_CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function readPending() {
    return parseJson(readStore(STORAGE_KEY));
  }

  function writePending(pending) {
    if (!pending) {
      removeStore(STORAGE_KEY);
      return;
    }
    writeStore(STORAGE_KEY, JSON.stringify(pending));
  }

  function labelFromFile(file) {
    var name = String(file || '').split('?')[0].split('/').pop() || '';
    var map = {
      'histogram-standalone-v2.html': 'Histogram',
      'histogram-standalone.html': 'Histogram',
      'cumulative-distribution.html': 'Cumulative',
      'percentile-standalone.html': 'Percentiles',
      'boxplot-standalone.html': 'Outliers impact',
      'outlier-impact.html': 'Outliers impact',
      'kernel-standalone.html': 'Kernel',
      'by-group.html': 'By Group',
      'outliers-standalone.html': 'Outliers',
      'normality-standalone.html': 'Tests',
      'qqplot-standalone.html': 'PP / QQ',
      'confidence-standalone.html': 'Confidence intervals',
      'hypothesis-standalone.html': 'One-sample test',
      'transformations.html': 'Transformations',
      'correlation-matrix.html': 'Correlation Matrix',
      'correlation-matrix-v2.html': 'Correlation Matrix',
      'correlation-network.html': 'Correlation Network',
      'correlation-partial.html': 'Partial Correlations',
      'correlation-results.html': 'Correlation Results',
      'descriptive-stats.html': 'Descriptive Statistics',
      'regression-coefficients.html': 'Regression Results',
      'regression-residuals.html': 'Residual Diagnostics',
      'regression-by-group.html': 'By Group',
      'anova-results.html': 'ANOVA',
      'independent-results.html': 'Independent Means',
      'independent-results-kplus.html': 'K+ Groups',
      'dependent-results.html': 'Repeated Measures',
      'dependent-results-kplus.html': 'K+ Groups',
      'contingency-results.html': 'Contingency Tables',
      'factor-analysis.html': 'Factor Analysis',
      'pca-analysis.html': 'PCA',
      'cluster-analysis.html': 'Cluster Analysis',
      'reliability-analysis.html': 'Reliability',
      'logistic-results.html': 'Logistic Regression',
      'logistic-results-v3.html': 'Logistic Regression',
      'mixed-results.html': 'Mixed Models',
      'meta-results.html': 'Meta-analysis',
      'power-results.html': 'Power',
      'capability.html': 'Capability',
      'sampling.html': 'Sampling',
      'survey-text-results.html': 'Survey Text'
    };
    if (/[?&]classic=1(?:&|$)/.test(String(file || ''))) return 'Summary & location';
    return map[name] || name.replace(/\.html$/i, '').replace(/[-_]/g, ' ') || 'this view';
  }

  function destinationLabel(file, explicit) {
    var label = String(explicit || '').trim();
    if (label) return label;
    return labelFromFile(file);
  }

  function markPendingMenu(file, label) {
    var needle = String(file || '').split('?')[0];
    var nodes = document.querySelectorAll('.ws-mode-tab, .header-tab, .sb-item, [data-nav-file]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var hay = [
        el.getAttribute('data-nav-file') || '',
        el.getAttribute('onclick') || '',
        el.getAttribute('data-uni-tab') || '',
        (el.textContent || '')
      ].join(' ');
      var match = (needle && hay.indexOf(needle) !== -1)
        || (label && (el.textContent || '').indexOf(label) !== -1);
      el.classList.toggle('is-pending', !!match);
      if (match) el.setAttribute('aria-busy', 'true');
      else el.removeAttribute('aria-busy');
    }
  }

  function hostForPlaceholder() {
    return document.querySelector('.right-col')
      || document.getElementById('results-container')
      || document.querySelector('.results-container')
      || document.body;
  }

  function ensurePlaceholder() {
    var host = hostForPlaceholder();
    if (!host) return null;
    if (host !== document.body && getComputedStyle(host).position === 'static') {
      host.style.position = 'relative';
    }
    var el = document.getElementById('stViewTransition');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'stViewTransition';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.hidden = true;
    el.innerHTML = ''
      + '<div class="st-vt-cards" aria-hidden="true"><div class="st-vt-card"></div><div class="st-vt-card"></div><div class="st-vt-card"></div><div class="st-vt-card"></div></div>'
      + '<div class="st-vt-plot" aria-hidden="true"></div>'
      + '<div class="st-vt-status"><i class="st-vt-spin" aria-hidden="true"></i><span id="stViewTransitionText"></span>'
      + '<button type="button" class="st-vt-retry" id="stViewTransitionRetry" hidden>Retry</button></div>';
    host.appendChild(el);
    var retry = document.getElementById('stViewTransitionRetry');
    if (retry) retry.addEventListener('click', function () { api.retry(); });
    return el;
  }

  function setBusy(on, message) {
    var root = document.documentElement;
    var body = document.body;
    if (root) root.setAttribute('aria-busy', on ? 'true' : 'false');
    if (body) body.setAttribute('aria-busy', on ? 'true' : 'false');
    var host = hostForPlaceholder();
    if (host && host !== document.body) host.setAttribute('aria-busy', on ? 'true' : 'false');
    var text = document.getElementById('stViewTransitionText');
    if (text && message) text.textContent = message;
  }

  function showPlaceholder(message, withRetry) {
    var el = ensurePlaceholder();
    if (!el) return;
    el.hidden = false;
    setBusy(true, message);
    var retry = document.getElementById('stViewTransitionRetry');
    if (retry) retry.hidden = !withRetry;
    document.documentElement.classList.add('st-vt-pending');
  }

  function hidePlaceholder() {
    var el = document.getElementById('stViewTransition');
    if (el) el.hidden = true;
    document.documentElement.classList.remove('st-vt-pending');
    setBusy(false);
  }

  function clearTimers() {
    if (state.placeholderTimer) {
      clearTimeout(state.placeholderTimer);
      state.placeholderTimer = null;
    }
    if (state.pollTimer) {
      clearTimeout(state.pollTimer);
      state.pollTimer = null;
    }
    if (state.timeoutTimer) {
      clearTimeout(state.timeoutTimer);
      state.timeoutTimer = null;
    }
  }

  function visibleText(el) {
    if (!el) return '';
    return String(el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function overlayOpen() {
    var overlays = document.querySelectorAll('.dialog-loading-overlay, .loading-overlay, #dialogLoading');
    for (var i = 0; i < overlays.length; i++) {
      var el = overlays[i];
      if (el.classList.contains('hidden') || el.hidden) continue;
      var style = global.getComputedStyle ? getComputedStyle(el) : null;
      if (style && (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0)) continue;
      return true;
    }
    return false;
  }

  function chartsReady() {
    if (!global.Highcharts) return true;
    var hosts = document.querySelectorAll('.highcharts-container, #histogram-chart, #histogramChart, #oi-chart, [id$="-chart"], [id$="Chart"]');
    if (!hosts.length) return true;
    var charts = (Highcharts.charts || []).filter(Boolean);
    if (!charts.length) return false;
    return charts.some(function (chart) {
      return chart && chart.series && chart.series.length;
    });
  }

  function usefulPaint() {
    if (!document.body) return false;
    if (!state.pending && overlayOpen()) return false;
    var results = document.getElementById('results-container')
      || document.querySelector('.results-container')
      || document.querySelector('.right-col')
      || document.body;
    var text = visibleText(results);
    if (!text) return false;
    if (/still loading|preparing /i.test(text) && text.length < 120) return false;
    if (!chartsReady()) return false;
    var stats = results.querySelectorAll('.sc-value, [data-source-stat], .oi-detect-value');
    if (stats.length) {
      var filled = 0;
      for (var i = 0; i < stats.length; i++) {
        var value = visibleText(stats[i]);
        if (value && value !== '--' && value !== '—') filled += 1;
      }
      if (!filled && !chartsReady()) return false;
      if (!filled && stats.length >= 3 && !document.querySelector('.highcharts-container')) return false;
    }
    return true;
  }

  function disableChartEntrance() {
    state.switchingCharts = true;
    if (!global.Highcharts || Highcharts.__stViewTransitionPatched) return;
    var original = Highcharts.chart;
    if (typeof original !== 'function') return;
    Highcharts.chart = function (renderTo, options, callback) {
      if (state.switchingCharts && options && typeof options === 'object') {
        options.chart = options.chart || {};
        options.chart.animation = false;
        options.plotOptions = options.plotOptions || {};
        options.plotOptions.series = options.plotOptions.series || {};
        if (options.plotOptions.series.animation == null) options.plotOptions.series.animation = false;
      }
      return original.call(this, renderTo, options, callback);
    };
    Highcharts.__stViewTransitionPatched = true;
    try {
      Highcharts.setOptions({
        chart: { animation: false },
        plotOptions: { series: { animation: false } }
      });
    } catch (_e) {}
  }

  function reveal(token) {
    if (token !== state.token || state.revealed) return;
    state.revealed = true;
    state.failed = false;
    clearTimers();
    hidePlaceholder();
    var results = document.getElementById('results-container') || document.querySelector('.results-container');
    if (results) {
      results.removeAttribute('aria-busy');
      results.removeAttribute('inert');
    }
    document.documentElement.classList.remove('st-vt-switch');
    if (!reduceMotion()) {
      document.documentElement.classList.add('st-vt-reveal');
      global.setTimeout(function () {
        document.documentElement.classList.remove('st-vt-reveal');
      }, REVEAL_MS + 40);
    }
    markPendingMenu('', '');
    writePending(null);
    state.switchingCharts = false;
    state.inPage = false;
  }

  function fail(token, message) {
    if (token !== state.token) return;
    state.failed = true;
    clearTimers();
    document.documentElement.classList.add('st-vt-switch');
    showPlaceholder(message || 'This view could not be prepared.', true);
  }

  function watchReady(token) {
    if (token !== state.token || state.revealed || state.failed) return;
    if (usefulPaint()) {
      reveal(token);
      return;
    }
    state.pollTimer = global.setTimeout(function () { watchReady(token); }, READY_POLL_MS);
  }

  function armWait(pending) {
    clearTimers();
    state.revealed = false;
    state.failed = false;
    state.startedAt = now();
    state.pending = pending;
    var label = destinationLabel(pending && pending.file, pending && pending.label);
    document.documentElement.classList.add('st-vt-switch');
    disableChartEntrance();
    setBusy(true, 'Preparing ' + label + '…');
    if (document.body) markPendingMenu(pending && pending.file, label);

    state.placeholderTimer = global.setTimeout(function () {
      if (state.token !== pending.token || state.revealed) return;
      showPlaceholder('Preparing ' + label + '…', false);
    }, PLACEHOLDER_DELAY_MS);

    state.timeoutTimer = global.setTimeout(function () {
      if (state.token !== pending.token || state.revealed) return;
      if (usefulPaint()) reveal(pending.token);
      else fail(pending.token, 'Preparing ' + label + ' timed out.');
    }, READY_TIMEOUT_MS);

    var startWatch = function () {
      var kick = function () { watchReady(pending.token); };
      if (typeof global.requestAnimationFrame === 'function') {
        global.requestAnimationFrame(function () { global.requestAnimationFrame(kick); });
      } else {
        global.setTimeout(kick, 0);
      }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startWatch);
    else startWatch();
  }

  function beginNavigation(file, label) {
    var token = now();
    var pending = {
      token: token,
      file: String(file || ''),
      label: destinationLabel(file, label),
      from: String((global.location && location.pathname) || ''),
      startedAt: token
    };
    state.token = token;
    writePending(pending);
    markPendingMenu(pending.file, pending.label);
    return pending;
  }

  function beginInPage(label) {
    var token = now();
    var pending = {
      token: token,
      file: '',
      label: destinationLabel('', label || 'this view'),
      inPage: true,
      startedAt: token
    };
    state.token = token;
    state.inPage = true;
    writePending(pending);
    var current = document.getElementById('results-container') || document.querySelector('.results-container');
    if (current) {
      current.setAttribute('aria-busy', 'true');
      current.setAttribute('inert', '');
    }
    armWait(pending);
    return pending;
  }

  function bootDestination() {
    applyThemeEarly();
    ensureCriticalCss();
    if (embedMode()) return;
    var pending = readPending();
    if (!pending || !pending.token) {
      state.token = now();
      return;
    }
    if (pending.startedAt && now() - pending.startedAt > 30000) {
      writePending(null);
      return;
    }
    if (state.pending && state.pending.token === pending.token && !state.revealed && !state.failed) {
      if (document.body) markPendingMenu(pending.file, destinationLabel(pending.file, pending.label));
      return;
    }
    state.token = pending.token;
    armWait(pending);
  }

  function fingerprint(payload) {
    var p = payload || {};
    var filter = p.columnFilters || p.filters || p.rowFilter || '';
    try { filter = typeof filter === 'string' ? filter : JSON.stringify(filter); } catch (_e) { filter = ''; }
    return [
      p.workbook || p.workbookName || '',
      p.sheet || p.sheetName || p.worksheet || '',
      p.range || p.sourceRange || p.address || '',
      p.dataRevision || p.revision || p.transferId || '',
      p.column || p.variableName || p.variable || '',
      p.rowFilterActive ? '1' : '0',
      filter,
      p.splitBy || p.split || '',
      p.method || p.transform || p.rule || ''
    ].join('\u001f');
  }

  function readPayload(storageKey) {
    var raw = null;
    try { raw = global.sessionStorage.getItem(storageKey); } catch (_e) {}
    if (raw == null) {
      try { raw = global.localStorage.getItem(storageKey); } catch (_e2) {}
    }
    var memo = parsedMemo[storageKey];
    if (memo && memo.raw === raw) return memo.value;
    var value = parseJson(raw);
    parsedMemo[storageKey] = { raw: raw, value: value };
    return value;
  }

  function cacheGet(view, payload) {
    var key = String(view || '') + '|' + fingerprint(payload);
    if (derivedMemo[key]) return derivedMemo[key];
    var stored = parseJson(readStore(CACHE_KEY)) || {};
    if (stored.key === key) {
      derivedMemo[key] = stored.value;
      return stored.value;
    }
    return null;
  }

  function cacheSet(view, payload, value) {
    var key = String(view || '') + '|' + fingerprint(payload);
    derivedMemo = Object.create(null);
    derivedMemo[key] = value;
    writeStore(CACHE_KEY, JSON.stringify({ key: key, value: value }));
  }

  function invalidateCache() {
    derivedMemo = Object.create(null);
    parsedMemo = Object.create(null);
    removeStore(CACHE_KEY);
  }

  function yieldToMain() {
    if (global.scheduler && typeof global.scheduler.yield === 'function') {
      return global.scheduler.yield();
    }
    return new Promise(function (resolve) { global.setTimeout(resolve, 0); });
  }

  var api = {
    __ready: true,
    PLACEHOLDER_DELAY_MS: PLACEHOLDER_DELAY_MS,
    REVEAL_MS: REVEAL_MS,
    beginNavigation: beginNavigation,
    beginInPage: beginInPage,
    markReady: function (token) { reveal(token == null ? state.token : token); },
    fail: function (message, token) { fail(token == null ? state.token : token, message); },
    retry: function () {
      writePending(state.pending || readPending());
      global.location.reload();
    },
    labelFromFile: labelFromFile,
    fingerprint: fingerprint,
    readPayload: readPayload,
    cacheGet: cacheGet,
    cacheSet: cacheSet,
    invalidateCache: invalidateCache,
    yieldToMain: yieldToMain,
    usefulPaint: usefulPaint,
    boot: bootDestination,
    _state: state
  };

  global.StatisticoViewTransition = api;

  if (document.documentElement) {
    applyThemeEarly();
    ensureCriticalCss();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootDestination);
  } else {
    bootDestination();
  }

  global.addEventListener('error', function () {
    if (!state.pending || state.revealed) return;
    fail(state.token, 'This view could not be prepared.');
  });
})(typeof window !== 'undefined' ? window : globalThis);
