/**
 * Shared descriptives workspace.
 * Overview keeps the host summary table. The other views replace that table
 * with one variable toolbar, a short KPI row, and the existing univariate page.
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'statistico.descriptivesExplorer';
  var VIEW_KEY = 'statistico.descriptivesWorkspaceView';
  var MAIN = [
    { id: 'overview', label: 'Overview' },
    { id: 'distribution', label: 'Distribution' },
    { id: 'location', label: 'Summary & Location' },
    { id: 'outliers', label: 'Outliers' },
    { id: 'normality', label: 'Normality' },
    { id: 'transform', label: 'Transformations' }
  ];
  var SUBS = {
    outliers: [
      { id: 'outliers', label: 'Outliers' },
      { id: 'impact', label: 'Impact' }
    ],
    normality: [
      { id: 'tests', label: 'Tests' },
      { id: 'qq', label: 'Q–Q' },
      { id: 'pp', label: 'P–P' }
    ]
  };
  var FILES = {
    distribution: 'univariate/histogram-standalone-v2.html',
    location: 'univariate/boxplot-standalone.html?classic=1',
    outliers: 'univariate/boxplot-standalone.html',
    impact: 'univariate/outlier-impact.html',
    tests: 'univariate/normality-standalone.html',
    qq: 'univariate/qqplot-standalone.html?plot=qq',
    pp: 'univariate/qqplot-standalone.html?plot=pp',
    transform: 'univariate/transformations.html'
  };

  var state = {
    wrap: null,
    table: null,
    host: null,
    getRows: null,
    onSelect: null,
    name: '',
    values: [],
    stats: { n: null, mean: null, sd: null, median: null },
    signature: '',
    view: 'overview',
    sub: { outliers: 'outliers', normality: 'tests' },
    pendingView: '',
    theme: '',
    listening: false,
    summaryOpen: false
  };

  function viewsBase() {
    var script = document.querySelector('script[src*="descriptives-explorer.js"]');
    if (script && script.src) return new URL('../', script.src);
    return new URL('../', window.location.href);
  }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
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

  function finite(value) {
    var n = typeof value === 'number' ? value : parseFloat(value);
    return Number.isFinite(n) ? n : null;
  }

  function fillStats(values, given) {
    var n = values.length;
    var count = finite(given.n);
    var mean = finite(given.mean);
    var sd = finite(given.sd);
    var median = finite(given.median);
    if (count == null) count = n;
    if (!n) return { n: count, mean: mean, sd: sd, median: median };
    if (mean == null) {
      var sum = 0;
      for (var i = 0; i < n; i++) sum += values[i];
      mean = sum / n;
    }
    if (median == null) {
      var sorted = values.slice().sort(function (a, b) { return a - b; });
      median = n % 2 === 0
        ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2
        : sorted[Math.floor(n / 2)];
    }
    if (sd == null) {
      if (n < 2) sd = null;
      else {
        var acc = 0;
        for (var j = 0; j < n; j++) acc += Math.pow(values[j] - mean, 2);
        sd = Math.sqrt(acc / (n - 1));
      }
    }
    return { n: count, mean: mean, sd: sd, median: median };
  }

  function fmtStat(value, digits) {
    var n = typeof value === 'number' ? value : parseFloat(value);
    if (!Number.isFinite(n)) return '—';
    return n.toLocaleString(undefined, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  }

  function readRows() {
    if (typeof state.getRows !== 'function') return [];
    try {
      return state.getRows() || [];
    } catch (_e) {
      return [];
    }
  }

  function rowIndex() {
    var rows = readRows();
    var index = -1;
    rows.forEach(function (row, i) {
      if (row && row.name === state.name) index = i;
    });
    return { rows: rows, index: index };
  }

  function activeStep() {
    if (state.view === 'outliers') return state.sub.outliers || 'outliers';
    if (state.view === 'normality') return state.sub.normality || 'tests';
    if (state.view === 'location') return 'location';
    if (state.view === 'transform') return 'transform';
    return 'distribution';
  }

  function stepFromFile(file) {
    var raw = String(file || '');
    var classic = /(?:\?|&)classic=1(?:&|$)/.test(raw);
    var plot = '';
    var plotMatch = raw.match(/(?:\?|&)plot=([^&]+)/);
    if (plotMatch) plot = plotMatch[1];
    var name = raw.split('?')[0].split('#')[0].split('/').pop();
    if (name === 'histogram-standalone-v2.html' || name === 'histogram-standalone.html') return 'distribution';
    if (name === 'boxplot-standalone.html') return classic ? 'location' : 'outliers';
    if (name === 'outlier-impact.html') return 'impact';
    if (name === 'normality-standalone.html') return 'tests';
    if (name === 'qqplot-standalone.html') return plot === 'pp' ? 'pp' : 'qq';
    if (name === 'transformations.html') return 'transform';
    return '';
  }

  function viewForStep(step) {
    if (step === 'impact' || step === 'outliers') return 'outliers';
    if (step === 'tests' || step === 'qq' || step === 'pp') return 'normality';
    if (step === 'location') return 'location';
    if (step === 'transform') return 'transform';
    return 'distribution';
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
    var url = new URL(FILES[step] || FILES.distribution, viewsBase());
    url.searchParams.set('embed', '1');
    url.searchParams.set('parent', 'descriptives');
    url.searchParams.set('theme', currentTheme());
    url.searchParams.set('cb', String(Date.now()));
    return url.href;
  }

  function persistView() {
    try { sessionStorage.setItem(VIEW_KEY, state.view); } catch (_e) {}
  }

  function ensureChrome() {
    if (!document.getElementById('dx-explorer-css')) {
      var link = document.createElement('link');
      link.id = 'dx-explorer-css';
      link.rel = 'stylesheet';
      link.href = new URL('shared/descriptives-explorer.css?v=20261208dx4', viewsBase()).href;
      document.head.appendChild(link);
    }
    if (state.listening) return;
    state.listening = true;
    window.addEventListener('message', function (event) {
      if (event.origin !== window.location.origin) return;
      var data = event.data || {};
      if (data.type !== 'statistico-descriptives-nav') return;
      var step = stepFromFile(data.file);
      if (!step || !state.host) return;
      applyStep(step);
    });
    if (window.MutationObserver) {
      new MutationObserver(function () {
        var theme = currentTheme();
        if (!state.host || theme === state.theme || state.view === 'overview') return;
        state.theme = theme;
        paint();
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
  }

  function applyStep(step) {
    state.view = viewForStep(step);
    if (step === 'outliers' || step === 'impact') state.sub.outliers = step;
    if (step === 'tests' || step === 'qq' || step === 'pp') state.sub.normality = step;
    persistView();
    applyMode();
    paint();
  }

  function applyMode() {
    if (!state.wrap) return;
    state.wrap.classList.add('dx-workspace');
    var overview = state.view === 'overview';
    state.wrap.classList.toggle('is-overview', overview);
    state.wrap.classList.toggle('is-analysis', !overview);
    var tabs = state.wrap.querySelector(':scope > .dx-tabs');
    if (!tabs) return;
    tabs.querySelectorAll('[data-dx-view]').forEach(function (button) {
      var on = button.getAttribute('data-dx-view') === state.view;
      button.classList.toggle('is-on', on);
      if (on) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
  }

  function ensureTabs() {
    if (!state.wrap || state.wrap.querySelector(':scope > .dx-tabs')) return;
    var nav = document.createElement('nav');
    nav.className = 'dx-tabs';
    nav.setAttribute('aria-label', 'Descriptives');
    nav.innerHTML = MAIN.map(function (item) {
      return '<button type="button" class="dx-tab" data-dx-view="' + item.id + '">' + item.label + '</button>';
    }).join('');
    state.wrap.insertBefore(nav, state.wrap.firstChild);
    nav.addEventListener('click', function (event) {
      var button = event.target.closest('[data-dx-view]');
      if (!button) return;
      setView(button.getAttribute('data-dx-view'));
    });
  }

  function ensureOpenButton() {
    if (!state.table) return;
    var head = state.table.querySelector('.card-head, .xp-hdr');
    if (!head || head.querySelector('.dx-open')) return;
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'dx-open';
    button.textContent = 'Open distribution';
    button.addEventListener('click', function () { openView('distribution'); });
    head.appendChild(button);
  }

  function ensureRowOpen() {
    if (!state.table) return;
    var body = state.table.querySelector('tbody');
    if (!body || body.dataset.dxOpen === '1') return;
    body.dataset.dxOpen = '1';
    body.addEventListener('dblclick', function (event) {
      if (!event.target.closest('tr')) return;
      openView('distribution');
    });
  }

  function toolbarHtml() {
    var located = rowIndex();
    var rows = located.rows;
    var index = located.index;
    var options = rows.map(function (row) {
      var name = row && row.name ? row.name : '';
      var selected = name === state.name ? ' selected' : '';
      return '<option value="' + esc(name) + '"' + selected + '>' + esc(name) + '</option>';
    }).join('');
    var position = index >= 0 ? (index + 1) + ' / ' + rows.length : (rows.length ? '— / ' + rows.length : '—');
    var subs = SUBS[state.view] || [];
    var subHtml = subs.length
      ? '<div class="dx-sub" role="tablist" aria-label="' + esc(MAIN.filter(function (item) { return item.id === state.view; })[0].label) + '">'
        + subs.map(function (item) {
          var on = item.id === activeStep();
          return '<button type="button" class="dx-subtab' + (on ? ' is-on' : '') + '" data-dx-sub="' + item.id + '"'
            + (on ? ' aria-current="page"' : '') + '>' + item.label + '</button>';
        }).join('')
        + '</div>'
      : '';
    return '<div class="dx-toolbar">'
      + '<label class="dx-var">Variable'
      + '<select class="dx-select" aria-label="Variable">' + options + '</select>'
      + '</label>'
      + '<button type="button" class="dx-navbtn" data-dx-move="-1" aria-label="Previous variable"' + (index <= 0 ? ' disabled' : '') + '>&#9664;</button>'
      + '<span class="dx-pos">' + esc(position) + '</span>'
      + '<button type="button" class="dx-navbtn" data-dx-move="1" aria-label="Next variable"' + (index < 0 || index >= rows.length - 1 ? ' disabled' : '') + '>&#9654;</button>'
      + '<button type="button" class="dx-summary" data-dx-summary>Summary</button>'
      + '</div>'
      + '<div class="dx-kpis">'
      + '<div>N<b>' + esc(fmtStat(state.stats.n, 0)) + '</b></div>'
      + '<div>Mean<b>' + esc(fmtStat(state.stats.mean, 2)) + '</b></div>'
      + '<div>SD<b>' + esc(fmtStat(state.stats.sd, 2)) + '</b></div>'
      + '<div>Median<b>' + esc(fmtStat(state.stats.median, 2)) + '</b></div>'
      + '</div>'
      + subHtml;
  }

  function summaryHtml() {
    var rows = readRows();
    var body = rows.map(function (row) {
      var name = row && row.name ? row.name : '';
      var on = name === state.name ? ' is-on' : '';
      return '<tr class="' + on.trim() + '" data-dx-name="' + esc(name) + '">'
        + '<td>' + esc(name) + '</td>'
        + '<td>' + esc(fmtStat(row.n, 0)) + '</td>'
        + '<td>' + esc(fmtStat(row.mean, 2)) + '</td>'
        + '<td>' + esc(fmtStat(row.sd, 2)) + '</td>'
        + '<td>' + esc(fmtStat(row.median, 2)) + '</td>'
        + '</tr>';
    }).join('');
    return '<div class="dx-drawer"' + (state.summaryOpen ? '' : ' hidden') + '>'
      + '<div class="dx-drawer-card" role="dialog" aria-label="Variable summary">'
      + '<div class="dx-drawer-head"><span>Variables</span><button type="button" class="dx-navbtn" data-dx-close aria-label="Close summary">×</button></div>'
      + '<div class="dx-drawer-body"><table><thead><tr><th>Variable</th><th>N</th><th>Mean</th><th>SD</th><th>Median</th></tr></thead><tbody>'
      + body
      + '</tbody></table></div></div></div>';
  }

  function bindSummary(root) {
    var closer = root.querySelector('[data-dx-close]');
    if (closer) closer.addEventListener('click', function () {
      state.summaryOpen = false;
      var drawer = root.querySelector('.dx-drawer');
      if (drawer) drawer.hidden = true;
    });
    root.querySelectorAll('[data-dx-name]').forEach(function (row) {
      row.addEventListener('click', function () {
        state.summaryOpen = false;
        choose(row.getAttribute('data-dx-name'));
      });
    });
  }

  function bindStage(root) {
    var select = root.querySelector('.dx-select');
    if (select) {
      select.addEventListener('change', function () {
        choose(select.value);
      });
    }
    root.querySelectorAll('[data-dx-move]').forEach(function (button) {
      button.addEventListener('click', function () {
        var located = rowIndex();
        var next = located.index + Number(button.getAttribute('data-dx-move'));
        if (located.rows[next]) choose(located.rows[next].name);
      });
    });
    var summary = root.querySelector('[data-dx-summary]');
    if (summary) {
      summary.addEventListener('click', function () {
        state.summaryOpen = true;
        var existing = root.querySelector('.dx-drawer');
        if (existing) existing.hidden = false;
        else {
          root.insertAdjacentHTML('beforeend', summaryHtml());
          bindSummary(root);
        }
      });
    }
    root.querySelectorAll('[data-dx-sub]').forEach(function (button) {
      button.addEventListener('click', function () {
        var step = button.getAttribute('data-dx-sub');
        if (state.view === 'outliers') state.sub.outliers = step;
        if (state.view === 'normality') state.sub.normality = step;
        paint();
      });
    });
    bindSummary(root);
    var frame = root.querySelector('iframe.dx-frame');
    if (frame) {
      frame.addEventListener('load', function () {
        try { frame.contentWindow.dispatchEvent(new Event('resize')); } catch (_e) {}
      });
    }
  }

  function choose(name) {
    if (!name) return;
    if (typeof state.onSelect === 'function') state.onSelect(name);
  }

  function paint() {
    var host = state.host;
    if (!host) return;
    ensureChrome();
    state.theme = currentTheme();
    applyMode();
    if (state.view === 'overview') return;
    var step = activeStep();
    if (!state.values.length) {
      host.innerHTML = toolbarHtml()
        + '<p class="dx-empty">Select a variable whose case values are available.</p>';
      bindStage(host);
      state.signature = '';
      return;
    }
    host.innerHTML = toolbarHtml()
      + '<iframe class="dx-frame" title="' + esc(state.name) + ' ' + esc(step) + '"></iframe>'
      + summaryHtml();
    bindStage(host);
    var frame = host.querySelector('iframe.dx-frame');
    var src = '';
    try {
      writePayload(state.name, state.values);
      src = frameSrc(step);
    } catch (_e) {
      frame.replaceWith(Object.assign(document.createElement('p'), {
        className: 'dx-empty',
        textContent: 'These case values are too large to open in the distribution views.'
      }));
      return;
    }
    setTimeout(function () {
      if (frame.isConnected) frame.src = src;
    }, 0);
  }

  function setView(viewId) {
    state.summaryOpen = false;
    state.view = viewId || 'overview';
    persistView();
    applyMode();
    if (state.view === 'overview') return;
    if (!state.values.length) {
      var rows = readRows();
      if (rows[0] && typeof state.onSelect === 'function') {
        state.pendingView = state.view;
        state.onSelect(rows[0].name);
        return;
      }
    }
    paint();
  }

  function openView(viewId) {
    if (!state.values.length) {
      var rows = readRows();
      if (rows[0] && typeof state.onSelect === 'function') {
        state.pendingView = viewId || 'distribution';
        state.onSelect(rows[0].name);
        return;
      }
    }
    setView(viewId || 'distribution');
  }

  function show(host, options) {
    if (!host) return;
    var opts = options || {};
    if (!state.host) state.host = host;
    if (state.host !== host) state.host = host;
    var name = String(opts.name || opts.variable || 'Variable');
    var values = numericValues(opts.values || opts.vector || []);
    var signature = signatureOf(name, values) + ':' + activeStep();
    state.name = name;
    state.values = values;
    state.stats = fillStats(values, {
      n: opts.n,
      mean: opts.mean,
      sd: opts.sd != null ? opts.sd : opts.std,
      median: opts.median
    });
    if (state.pendingView) {
      state.view = state.pendingView;
      state.pendingView = '';
      opts.open = true;
    }
    if (opts.open && state.view === 'overview') state.view = 'distribution';
    if (!state.wrap) {
      if (signature === state.signature && host.querySelector('iframe.dx-frame') && !opts.force && !opts.open) return;
      state.signature = signature;
      if (state.view === 'overview') state.view = 'distribution';
      paint();
      return;
    }
    applyMode();
    if (state.view === 'overview') {
      state.signature = signature;
      return;
    }
    if (signature === state.signature && host.querySelector('iframe.dx-frame') && !opts.force && !opts.open) return;
    state.signature = signature;
    paint();
  }

  function workspace(options) {
    var opts = options || {};
    state.wrap = opts.wrap || state.wrap;
    state.table = opts.table || state.table;
    state.host = opts.stage || opts.host || state.host;
    state.getRows = opts.getRows || state.getRows;
    state.onSelect = opts.onSelect || state.onSelect;
    ensureChrome();
    ensureTabs();
    ensureOpenButton();
    ensureRowOpen();
    applyMode();
  }

  function rowsFromTable(bodyId) {
    var body = document.getElementById(bodyId);
    if (!body) return [];
    return Array.prototype.map.call(body.querySelectorAll('tr'), function (tr) {
      var cells = tr.cells;
      return {
        name: cells[0] ? cells[0].textContent.trim() : '',
        n: cells[1] ? cells[1].textContent.trim() : null,
        mean: cells[2] ? cells[2].textContent.trim() : null,
        sd: cells[3] ? cells[3].textContent.trim() : null,
        median: cells[5] ? cells[5].textContent.trim() : null
      };
    }).filter(function (row) { return row.name; });
  }

  function clickNamedRow(bodyId, name) {
    var body = document.getElementById(bodyId);
    if (!body) return;
    var rows = body.querySelectorAll('tr');
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].cells[0] && rows[i].cells[0].textContent.trim() === name) {
        rows[i].click();
        return;
      }
    }
  }

  global.DescriptivesExplorer = {
    show: show,
    workspace: workspace,
    open: openView,
    workspaceActive: function () { return !!state.wrap; },
    rowsFromTable: rowsFromTable,
    clickNamedRow: clickNamedRow,
    stepFromFile: stepFromFile
  };
})(window);
