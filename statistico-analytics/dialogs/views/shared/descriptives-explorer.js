/**
 * Shared distribution explorer for Descriptives.
 * The table stays on the host page. Under it, a path opens the univariate
 * histogram, summary and location, outlier impact, and normality views.
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'statistico.descriptivesExplorer';
  var STEP_KEY = 'statistico.descriptivesExplorerStep';
  var GROUPS = [
    {
      id: 'distribution',
      label: 'Distribution',
      steps: [
        { id: 'histogram', label: 'Histogram', file: 'univariate/histogram-standalone-v2.html' },
        { id: 'location', label: 'Summary & location', file: 'univariate/boxplot-standalone.html?classic=1' }
      ]
    },
    {
      id: 'outliers',
      label: 'Outliers impact',
      steps: [
        { id: 'outliers', label: 'Outliers', file: 'univariate/boxplot-standalone.html' },
        { id: 'impact', label: 'Impact', file: 'univariate/outlier-impact.html' }
      ]
    },
    {
      id: 'normality',
      label: 'Normality',
      steps: [
        { id: 'tests', label: 'Tests', file: 'univariate/normality-standalone.html' },
        { id: 'qq', label: 'PP / QQ', file: 'univariate/qqplot-standalone.html' },
        { id: 'transform', label: 'Transformations', file: 'univariate/transformations.html' }
      ]
    }
  ];

  var state = {
    host: null,
    name: '',
    values: [],
    signature: '',
    stepId: 'histogram',
    theme: '',
    listening: false
  };

  function viewsBase() {
    var script = document.querySelector('script[src*="descriptives-explorer.js"]');
    if (script && script.src) return new URL('../', script.src);
    return new URL('../', window.location.href);
  }

  function allSteps() {
    var list = [];
    GROUPS.forEach(function (group) {
      group.steps.forEach(function (step) {
        list.push({ group: group, step: step });
      });
    });
    return list;
  }

  function findStep(id) {
    var found = null;
    allSteps().forEach(function (item) {
      if (item.step.id === id) found = item;
    });
    return found || allSteps()[0];
  }

  function stepFromFile(file) {
    var raw = String(file || '');
    var classic = /(?:\?|&)classic=1(?:&|$)/.test(raw);
    var name = raw.split('?')[0].split('#')[0].split('/').pop();
    if (name === 'histogram-standalone-v2.html' || name === 'histogram-standalone.html') return 'histogram';
    if (name === 'boxplot-standalone.html') return classic ? 'location' : 'outliers';
    if (name === 'outlier-impact.html') return 'impact';
    if (name === 'normality-standalone.html') return 'tests';
    if (name === 'qqplot-standalone.html') return 'qq';
    if (name === 'transformations.html') return 'transform';
    return '';
  }

  function numericValues(values) {
    var out = [];
    (values || []).forEach(function (value) {
      var n = typeof value === 'number' ? value : parseFloat(value);
      if (Number.isFinite(n)) out.push(n);
    });
    return out;
  }

  function signatureOf(name, values) {
    var hash = 0;
    for (var i = 0; i < values.length; i++) {
      hash = (Math.imul(hash, 33) + Math.round(values[i] * 1000) + i) | 0;
    }
    return String(name) + ':' + values.length + ':' + hash;
  }

  function currentTheme() {
    var theme = document.documentElement.getAttribute('data-theme');
    return theme === 'light' ? 'light' : 'dark';
  }

  function readSavedStep() {
    try {
      var saved = sessionStorage.getItem(STEP_KEY);
      if (saved && findStep(saved).step.id === saved) return saved;
    } catch (_e) {}
    return 'histogram';
  }

  function writePayload(name, values) {
    var rows = values.map(function (value) { return [value]; });
    var payload = {
      column: name,
      variableName: name,
      values: values,
      data: values,
      n: values.length,
      columnIndex: 0,
      sourceHeaders: [name],
      sourceRows: rows,
      sourceRowsAll: rows,
      dataSource: 'Descriptives selection',
      descriptivesEmbed: true,
      transform: 'none',
      trim: { min: 0, max: 100 }
    };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }

  function frameSrc(step) {
    var url = new URL(step.file, viewsBase());
    url.searchParams.set('embed', '1');
    url.searchParams.set('parent', 'descriptives');
    url.searchParams.set('theme', currentTheme());
    url.searchParams.set('cb', String(Date.now()));
    return url.href;
  }

  function ensureChrome() {
    if (!document.getElementById('dx-explorer-css')) {
      var link = document.createElement('link');
      link.id = 'dx-explorer-css';
      link.rel = 'stylesheet';
      link.href = new URL('shared/descriptives-explorer.css?v=20261208dx1', viewsBase()).href;
      document.head.appendChild(link);
    }
    if (state.listening) return;
    state.listening = true;
    window.addEventListener('message', function (event) {
      if (event.origin !== window.location.origin) return;
      var data = event.data || {};
      if (data.type !== 'statistico-descriptives-nav') return;
      var next = stepFromFile(data.file);
      if (!next || !state.host) return;
      state.stepId = next;
      try { sessionStorage.setItem(STEP_KEY, next); } catch (_e) {}
      paint(true);
    });
    if (window.MutationObserver) {
      new MutationObserver(function () {
        var theme = currentTheme();
        if (!state.host || theme === state.theme) return;
        state.theme = theme;
        paint(true);
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
  }

  function pathHtml() {
    return '<nav class="dx-path" aria-label="Distribution path">' + GROUPS.map(function (group) {
      var steps = group.steps.map(function (step, index) {
        var current = step.id === state.stepId;
        var sep = index ? '<span class="dx-sep" aria-hidden="true">›</span>' : '';
        return sep + '<button type="button" class="dx-step" data-dx-step="' + step.id + '"'
          + (current ? ' aria-current="step"' : '') + '>' + step.label + '</button>';
      }).join('');
      var groupOn = group.steps.some(function (step) { return step.id === state.stepId; });
      return '<div class="dx-branch' + (groupOn ? ' is-current' : '') + '">'
        + '<button type="button" class="dx-root" data-dx-step="' + group.steps[0].id + '">' + group.label + '</button>'
        + '<span class="dx-sep" aria-hidden="true">›</span>'
        + steps
        + '</div>';
    }).join('') + '</nav>';
  }

  function bindPath(root) {
    root.querySelectorAll('[data-dx-step]').forEach(function (button) {
      button.addEventListener('click', function () {
        state.stepId = button.getAttribute('data-dx-step');
        try { sessionStorage.setItem(STEP_KEY, state.stepId); } catch (_e) {}
        paint(true);
      });
    });
  }

  function paint(forceFrame) {
    var host = state.host;
    if (!host) return;
    ensureChrome();
    state.theme = currentTheme();
    if (!state.values.length) {
      host.innerHTML = pathHtml()
        + '<p class="dx-empty">Select a variable whose case values are available.</p>';
      bindPath(host);
      state.signature = '';
      return;
    }
    var item = findStep(state.stepId);
    state.stepId = item.step.id;
    host.innerHTML = pathHtml() + '<iframe class="dx-frame" title="'
      + item.group.label + ', ' + item.step.label
      + '" data-dx-step="' + item.step.id + '"></iframe>';
    bindPath(host);
    var frame = host.querySelector('iframe.dx-frame');
    var src = '';
    try {
      writePayload(state.name, state.values);
      src = frameSrc(item.step);
    } catch (_e) {
      frame.replaceWith(Object.assign(document.createElement('p'), {
        className: 'dx-empty',
        textContent: 'These case values are too large to open in the distribution views.'
      }));
      return;
    }
    // Setting src during the host page's DOMContentLoaded deadlocks the
    // univariate document.write bootstrap. Yield once so that parser is finished.
    setTimeout(function () {
      if (frame.isConnected) frame.src = src;
    }, 0);
  }

  function show(host, options) {
    if (!host) return;
    var opts = options || {};
    var name = String(opts.name || opts.variable || 'Variable');
    var values = numericValues(opts.values || opts.vector || []);
    var signature = signatureOf(name, values);
    if (state.host !== host) {
      state.host = host;
      state.stepId = readSavedStep();
      state.signature = '';
    }
    state.name = name;
    state.values = values;
    if (signature === state.signature && host.querySelector('iframe.dx-frame') && !opts.force) return;
    state.signature = signature;
    paint(false);
  }

  global.DescriptivesExplorer = {
    show: show,
    stepFromFile: stepFromFile
  };
})(window);
