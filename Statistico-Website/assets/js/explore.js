(function () {
  'use strict';

  var SYNONYMS = {
    roc: 'logistic roc classification',
    auc: 'logistic roc auc',
    classification: 'logistic classification',
    'odds ratio': 'logistic odds',
    binary: 'logistic binary',
    't test': 'independent means',
    ttest: 'independent means',
    'mann whitney': 'independent means',
    welch: 'independent means',
    'paired t': 'paired repeated',
    wilcoxon: 'paired repeated',
    friedman: 'paired repeated mixed',
    kruskal: 'anova',
    'post hoc': 'anova post hoc',
    tukey: 'anova post hoc',
    cronbach: 'reliability cronbach alpha',
    alpha: 'reliability cronbach alpha',
    omega: 'reliability omega',
    questionnaire: 'reliability factor',
    'internal consistency': 'reliability',
    'sample size': 'power sample size',
    power: 'power sample size',
    forest: 'meta forest',
    efa: 'factor analysis',
    pca: 'principal component',
    bubble: 'multivariable visualisation',
    recode: 'data manipulation',
    'chi square': 'contingency',
    crosstab: 'contingency',
    ezpaste: 'ezpaste paste powerpoint',
    'split index': 'split index drivers',
    'gage r&r': 'gage rr',
    'gage': 'gage rr',
    map: 'geographic analysis map',
    taylor: 'taylor diagram',
    'open ended': 'survey text explorer'
  };

  var STOP = {
    a: 1, an: 1, and: 1, for: 1, of: 1, or: 1, the: 1, to: 1, with: 1
  };

  var state = {
    query: '',
    sort: 'family',
    sortDir: 'asc'
  };

  var GROUP_ORDER = ['analytics', 'calculators', 'applications'];
  var els = {};
  var openGroups = {};

  function normalize(text) {
    return String(text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function expandQuery(raw) {
    var text = normalize(raw);
    if (!text) return '';
    var keys = Object.keys(SYNONYMS).sort(function (a, b) { return b.length - a.length; });
    keys.forEach(function (phrase) {
      var re = new RegExp('\\b' + phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g');
      text = text.replace(re, SYNONYMS[phrase]);
    });
    return text;
  }

  function tokensOf(text) {
    return normalize(text).split(' ').filter(function (t) { return t && !STOP[t]; });
  }

  function readRows(scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll('.method-row'));
  }

  function readGroups() {
    return Array.prototype.slice.call(document.querySelectorAll('.product-group'));
  }

  function itemHaystack(el) {
    if (el._hay) return el._hay;
    var nameEl = el.querySelector('.row-name, h3');
    var blurbEl = el.querySelector('.row-blurb, .cap-blurb');
    el._hay = normalize([
      el.getAttribute('data-id'),
      el.getAttribute('data-parent'),
      el.getAttribute('data-keywords'),
      el.getAttribute('data-tags'),
      el.getAttribute('data-goals'),
      el.getAttribute('data-name'),
      nameEl && nameEl.textContent,
      blurbEl && blurbEl.textContent
    ].join(' '));
    return el._hay;
  }

  function scoreItem(el, tokens) {
    if (!tokens.length) return 1;
    var hay = itemHaystack(el);
    var title = normalize((el.getAttribute('data-name') || (el.querySelector('.row-name, h3') || {}).textContent || ''));
    var hits = 0;
    tokens.forEach(function (token) {
      if (title === token || title.indexOf(token) >= 0) hits += 3;
      else if (hay.indexOf(token) >= 0) hits += 1;
    });
    return hits / tokens.length;
  }

  function sortValue(row, key) {
    if (key === 'name') return normalize(row.getAttribute('data-name'));
    return String(row.getAttribute('data-family-order') || '99').padStart(2, '0') + ' ' + normalize(row.getAttribute('data-name'));
  }

  function sortRows() {
    var table = document.getElementById('method-table');
    if (!table) return;
    var groups = readGroups().sort(function (a, b) {
      var cmp = GROUP_ORDER.indexOf(a.getAttribute('data-group')) - GROUP_ORDER.indexOf(b.getAttribute('data-group'));
      return state.sort === 'product' && state.sortDir === 'desc' ? -cmp : cmp;
    });
    groups.forEach(function (group) {
      table.appendChild(group);
      var key = state.sort === 'product' ? 'family' : state.sort;
      var dir = state.sort !== 'product' && state.sortDir === 'desc' ? -1 : 1;
      var rows = readRows(group);
      rows.sort(function (a, b) {
        var av = sortValue(a, key);
        var bv = sortValue(b, key);
        return (av < bv ? -1 : av > bv ? 1 : 0) * dir;
      });
      rows.forEach(function (row) { group.appendChild(row); });
    });
  }

  function syncSortUi() {
    document.querySelectorAll('.sort-btn').forEach(function (btn) {
      var on = btn.getAttribute('data-sort') === state.sort;
      btn.classList.toggle('is-active', on);
      var th = btn.closest('th');
      if (th) {
        if (on) th.setAttribute('aria-sort', state.sortDir === 'desc' ? 'descending' : 'ascending');
        else th.removeAttribute('aria-sort');
      }
      var icon = btn.querySelector('i');
      if (!icon) return;
      icon.className = on
        ? (state.sortDir === 'desc' ? 'fa-solid fa-sort-down' : 'fa-solid fa-sort-up')
        : 'fa-solid fa-sort';
    });
  }

  function setGroupOpen(group, open) {
    group.classList.toggle('is-open', open);
    var toggle = group.querySelector('.product-group-toggle');
    if (toggle) toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function applyFilters() {
    var tokens = tokensOf(expandQuery(state.query));
    var shown = 0;

    readGroups().forEach(function (group) {
      var count = 0;
      readRows(group).forEach(function (row) {
        var score = scoreItem(row, tokens);
        var visible = score > 0;
        row.hidden = !visible;
        row.classList.toggle('is-hit', visible && tokens.length > 0 && score >= 1);
        if (visible) count += 1;
      });
      shown += count;
      group.hidden = count === 0;
      var counter = group.querySelector('.product-group-count');
      if (counter) counter.textContent = count + (count === 1 ? ' module' : ' modules');
      setGroupOpen(group, tokens.length ? count > 0 : Boolean(openGroups[group.getAttribute('data-group')]));
    });

    if (els.wrap) els.wrap.hidden = shown === 0;
    if (els.empty) els.empty.classList.toggle('is-visible', shown === 0);
    if (els.clearBtn) els.clearBtn.classList.toggle('is-visible', Boolean(state.query));
  }

  function writeUrl() {
    var params = new URLSearchParams();
    if (state.query) params.set('q', state.query);
    if (state.sort && state.sort !== 'family') params.set('sort', state.sort);
    if (state.sortDir && state.sortDir !== 'asc') params.set('dir', state.sortDir);
    var next = params.toString();
    var url = next ? window.location.pathname + '?' + next : window.location.pathname;
    window.history.replaceState(null, '', url);
  }

  function setSort(key) {
    if (state.sort === key) {
      state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      state.sort = key;
      state.sortDir = 'asc';
    }
    sortRows();
    syncSortUi();
    writeUrl();
  }

  function readUrl() {
    var params = new URLSearchParams(window.location.search);
    state.query = params.get('q') || '';
    var sort = params.get('sort');
    state.sort = ['product', 'family', 'name'].indexOf(sort) >= 0 ? sort : 'family';
    state.sortDir = params.get('dir') === 'desc' ? 'desc' : 'asc';
    var product = params.get('product') || '';
    if (product === 'specialized-tools') product = 'applications';
    if (GROUP_ORDER.indexOf(product) >= 0) {
      openGroups = {};
      openGroups[product] = true;
    }
    if (els.input) els.input.value = state.query;
  }

  function clearSearch() {
    state.query = '';
    if (els.input) els.input.value = '';
    applyFilters();
    writeUrl();
    if (els.input) els.input.focus();
  }

  function bind() {
    els.input = document.getElementById('explore-q');
    els.clearBtn = document.getElementById('explore-clear');
    els.empty = document.getElementById('explore-empty');
    els.wrap = document.getElementById('method-table-wrap');

    readGroups().forEach(function (group) {
      var toggle = group.querySelector('.product-group-toggle');
      if (!toggle) return;
      toggle.addEventListener('click', function () {
        var open = !group.classList.contains('is-open');
        setGroupOpen(group, open);
        if (!state.query) openGroups[group.getAttribute('data-group')] = open;
      });
    });

    document.querySelectorAll('.sort-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setSort(btn.getAttribute('data-sort'));
      });
    });

    readRows().forEach(function (row) {
      row.addEventListener('click', function (event) {
        if (event.target.closest('a, button')) return;
        var href = row.getAttribute('data-href');
        if (href) window.location.href = href;
      });
    });

    if (els.input) {
      els.input.addEventListener('input', function () {
        state.query = els.input.value.trim();
        applyFilters();
        writeUrl();
      });
    }

    if (els.clearBtn) els.clearBtn.addEventListener('click', clearSearch);

    var reset = document.getElementById('explore-reset');
    if (reset) reset.addEventListener('click', clearSearch);
  }

  document.addEventListener('DOMContentLoaded', function () {
    bind();
    readUrl();
    sortRows();
    syncSortUi();
    applyFilters();

    var cap = new URLSearchParams(window.location.search).get('cap');
    if (cap) {
      var target = readRows().filter(function (row) { return row.getAttribute('data-id') === cap; })[0];
      if (target) {
        var group = target.closest('.product-group');
        openGroups[group.getAttribute('data-group')] = true;
        setGroupOpen(group, true);
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  });
})();
