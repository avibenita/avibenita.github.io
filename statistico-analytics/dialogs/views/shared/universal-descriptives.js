/**
 * Shared Universal Descriptives workspace.
 * Compact scope strip, summary table, and one linked graphic.
 * Calculations keep full precision. Display formatting is applied last.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.UniversalDescriptives = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var FULL_FILES = {
    distribution: 'univariate/histogram-standalone-v2.html',
    location: 'univariate/boxplot-standalone.html?classic=1',
    outliers: 'univariate/boxplot-standalone.html',
    tests: 'univariate/normality-standalone.html',
    transform: 'univariate/transformations.html'
  };

  function isMissing(value) {
    return value === null || value === undefined || value === '' || value === '—' || value === '-';
  }

  function toNum(value) {
    if (isMissing(value)) return NaN;
    var n = typeof value === 'number' ? value : parseFloat(value);
    return Number.isFinite(n) ? n : NaN;
  }

  function levelKey(value) {
    return String(value == null ? '' : value).trim();
  }

  function percentileInc(sorted, p) {
    if (!sorted || !sorted.length) return NaN;
    if (sorted.length === 1) return sorted[0];
    var index = p * (sorted.length - 1);
    var lo = Math.floor(index);
    var hi = Math.ceil(index);
    var w = index - lo;
    if (lo === hi) return sorted[lo];
    return sorted[lo] * (1 - w) + sorted[hi] * w;
  }

  function describeNumeric(values) {
    var nums = [];
    var missing = 0;
    (values || []).forEach(function (value) {
      if (isMissing(value)) {
        missing += 1;
        return;
      }
      var n = toNum(value);
      if (Number.isFinite(n)) nums.push(n);
      else missing += 1;
    });
    var out = {
      kind: 'numeric',
      n: nums.length,
      missing: missing,
      eligible: (values || []).length,
      mean: NaN,
      sd: NaN,
      median: NaN,
      min: NaN,
      q1: NaN,
      q3: NaN,
      max: NaN,
      iqr: NaN,
      skewness: NaN,
      kurtosis: NaN,
      flags: [],
      values: nums
    };
    if (!nums.length) return out;
    var sum = 0;
    for (var i = 0; i < nums.length; i++) sum += nums[i];
    out.mean = sum / nums.length;
    var sorted = nums.slice().sort(function (a, b) { return a - b; });
    out.min = sorted[0];
    out.max = sorted[sorted.length - 1];
    out.median = percentileInc(sorted, 0.5);
    out.q1 = percentileInc(sorted, 0.25);
    out.q3 = percentileInc(sorted, 0.75);
    out.iqr = out.q3 - out.q1;
    if (nums.length >= 2) {
      var ss = 0;
      for (var j = 0; j < nums.length; j++) {
        var d = nums[j] - out.mean;
        ss += d * d;
      }
      out.sd = Math.sqrt(ss / (nums.length - 1));
    }
    if (out.sd > 0 && nums.length >= 3) {
      var m3 = 0;
      for (var s = 0; s < nums.length; s++) m3 += Math.pow((nums[s] - out.mean) / out.sd, 3);
      out.skewness = (nums.length / ((nums.length - 1) * (nums.length - 2))) * m3;
    }
    if (out.sd > 0 && nums.length >= 4) {
      var m4 = 0;
      for (var k = 0; k < nums.length; k++) m4 += Math.pow((nums[k] - out.mean) / out.sd, 4);
      out.kurtosis = ((nums.length * (nums.length + 1)) / ((nums.length - 1) * (nums.length - 2) * (nums.length - 3))) * m4
        - (3 * Math.pow(nums.length - 1, 2)) / ((nums.length - 2) * (nums.length - 3));
    }
    if (Number.isFinite(out.iqr)) {
      var low = out.q1 - 1.5 * out.iqr;
      var high = out.q3 + 1.5 * out.iqr;
      nums.forEach(function (value, idx) {
        if (value < low || value > high) out.flags.push({ index: idx, value: value });
      });
    }
    return out;
  }

  function describeCategorical(values, ordinalOrder) {
    var counts = {};
    var order = [];
    var missing = 0;
    (values || []).forEach(function (value) {
      if (isMissing(value)) {
        missing += 1;
        return;
      }
      var key = levelKey(value);
      if (!key) {
        missing += 1;
        return;
      }
      if (!counts[key]) {
        counts[key] = 0;
        order.push(key);
      }
      counts[key] += 1;
    });
    var n = 0;
    order.forEach(function (key) { n += counts[key]; });
    var levels = order.map(function (key) {
      return { level: key, count: counts[key], share: n ? counts[key] / n : NaN };
    });
    if (Array.isArray(ordinalOrder) && ordinalOrder.length) {
      var rank = {};
      ordinalOrder.forEach(function (name, i) { rank[String(name)] = i; });
      levels.sort(function (a, b) {
        var ia = rank[a.level];
        var ib = rank[b.level];
        if (ia == null && ib == null) return a.level.localeCompare(b.level, undefined, { numeric: true });
        if (ia == null) return 1;
        if (ib == null) return -1;
        return ia - ib;
      });
    } else {
      levels.sort(function (a, b) {
        if (b.count !== a.count) return b.count - a.count;
        return a.level.localeCompare(b.level, undefined, { numeric: true });
      });
    }
    var topCount = 0;
    levels.forEach(function (row) { if (row.count > topCount) topCount = row.count; });
    var modes = levels.filter(function (row) { return row.count === topCount && topCount > 0; });
    return {
      kind: 'categorical',
      n: n,
      missing: missing,
      eligible: (values || []).length,
      levels: levels,
      levelCount: levels.length,
      modes: modes,
      top: modes[0] || null,
      tied: modes.length > 1
    };
  }

  function histogram(values, binCount) {
    var nums = [];
    (values || []).forEach(function (value) {
      var n = toNum(value);
      if (Number.isFinite(n)) nums.push(n);
    });
    if (!nums.length) return null;
    var min = Math.min.apply(null, nums);
    var max = Math.max.apply(null, nums);
    var bins = Math.max(1, Math.round(binCount || Math.min(12, Math.max(1, Math.ceil(Math.sqrt(nums.length))))));
    if (min === max) bins = 1;
    var width = bins === 1 ? 0 : (max - min) / bins;
    var counts = new Array(bins).fill(0);
    nums.forEach(function (value) {
      var idx = bins === 1 ? 0 : Math.floor((value - min) / width);
      if (idx < 0) idx = 0;
      if (idx >= bins || value === max) idx = bins - 1;
      counts[idx] += 1;
    });
    var edges = [];
    for (var i = 0; i < bins; i++) {
      edges.push({
        lo: min + i * width,
        hi: i === bins - 1 ? max : min + (i + 1) * width,
        count: counts[i],
        last: i === bins - 1
      });
    }
    return { min: min, max: max, bins: bins, width: width, counts: counts, edges: edges, n: nums.length };
  }

  function looksNumeric(values) {
    var seen = 0;
    var numeric = 0;
    (values || []).forEach(function (value) {
      if (isMissing(value)) return;
      seen += 1;
      if (Number.isFinite(toNum(value)) && String(value).trim() !== '') numeric += 1;
    });
    return seen > 0 && numeric === seen;
  }

  function isIdName(name) {
    return /(^id$|_id$|^case$|^subject$)/i.test(String(name || ''));
  }

  function isDummyName(name, factors) {
    var text = String(name || '');
    return (factors || []).some(function (factor) {
      return factor && text.indexOf(String(factor) + '_') === 0;
    });
  }

  function cell(row, variable) {
    if (!row) return null;
    if (Array.isArray(row)) return row[variable.index];
    if (variable.name && Object.prototype.hasOwnProperty.call(row, variable.name)) return row[variable.name];
    return row[variable.index];
  }

  function valuesFor(rows, variable, mask) {
    var out = [];
    (rows || []).forEach(function (row, i) {
      if (mask && !mask[i]) return;
      out.push(cell(row, variable));
    });
    return out;
  }

  function completeMask(rows, variables) {
    return (rows || []).map(function (row) {
      return (variables || []).every(function (variable) {
        return !isMissing(cell(row, variable));
      });
    });
  }

  function exclusionReasons(rows, variables) {
    var reasons = [];
    (variables || []).forEach(function (variable) {
      var count = 0;
      (rows || []).forEach(function (row) {
        if (isMissing(cell(row, variable))) count += 1;
      });
      if (count) reasons.push({ reason: 'Missing ' + variable.name, count: count });
    });
    return reasons;
  }

  function fmtCount(value) {
    if (!Number.isFinite(value)) return '—';
    if (rootFmt() && rootFmt().formatCount) return rootFmt().formatCount(value);
    return String(Math.round(value));
  }

  function fmtNumber(value, role) {
    if (!Number.isFinite(value)) return '—';
    if (rootFmt() && rootFmt().formatNumber) {
      return rootFmt().formatNumber({ value: value, role: role || 'measurement' });
    }
    return String(value);
  }

  function fmtPercent(share) {
    if (!Number.isFinite(share)) return '—';
    if (rootFmt() && rootFmt().formatPercent) return rootFmt().formatPercent(share, { unit: 'fraction' });
    return (share * 100).toFixed(1) + '%';
  }

  function rootFmt() {
    return (typeof globalThis !== 'undefined' && globalThis.StatisticoNumberFormat) || null;
  }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function viewsBase() {
    var script = document.querySelector('script[src*="universal-descriptives.js"]');
    if (script && script.src) return new URL('../', script.src);
    return new URL('../', window.location.href);
  }

  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }

  function niceTicks(min, max) {
    if (rootFmt() && typeof rootFmt().niceTicks === 'function') {
      try {
        var plan = rootFmt().niceTicks(min, max, 4);
        if (plan && Array.isArray(plan.ticks) && plan.ticks.length) return plan.ticks;
        if (Array.isArray(plan) && plan.length) return plan;
      } catch (_e) {}
    }
    if (min === max) return [min];
    var span = max - min;
    var step = Math.pow(10, Math.floor(Math.log10(span / 4 || 1)));
    var ticks = [];
    var start = Math.ceil(min / step) * step;
    for (var v = start; v <= max + step * 1e-9 && ticks.length < 8; v += step) ticks.push(v);
    if (!ticks.length) ticks = [min, max];
    return ticks;
  }

  function ensureCss() {
    if (document.getElementById('ud-desc-css')) return;
    var link = document.createElement('link');
    link.id = 'ud-desc-css';
    link.rel = 'stylesheet';
    link.href = new URL('shared/universal-descriptives.css?v=20261221ud1', viewsBase()).href;
    document.head.appendChild(link);
  }

  function classifyVariables(headers, rows, declared) {
    var factors = (declared || []).filter(function (item) { return item.kind === 'categorical'; }).map(function (item) { return item.name; });
    var declaredMap = {};
    (declared || []).forEach(function (item) { declaredMap[item.name] = item; });
    var variables = [];
    (headers || []).forEach(function (name, index) {
      if (!name || isIdName(name) || isDummyName(name, factors)) return;
      var spec = declaredMap[name] || {};
      var values = (rows || []).map(function (row) { return Array.isArray(row) ? row[index] : row[name]; });
      var kind = spec.kind || (looksNumeric(values) ? 'numeric' : 'categorical');
      variables.push({
        id: spec.id || name,
        name: name,
        index: index,
        kind: kind,
        role: spec.role || '',
        unit: spec.unit || '',
        ordinalOrder: spec.ordinalOrder || null,
        eventLevel: spec.eventLevel || null
      });
    });
    return variables;
  }

  function summarizeVariable(rows, variable, mask) {
    var values = valuesFor(rows, variable, mask);
    var summary = variable.kind === 'categorical'
      ? describeCategorical(values, variable.ordinalOrder)
      : describeNumeric(values);
    summary.id = variable.id;
    summary.name = variable.name;
    summary.role = variable.role;
    summary.unit = variable.unit;
    summary.eventLevel = variable.eventLevel;
    summary.raw = values;
    return summary;
  }

  function mount(host, options) {
    if (!host) return null;
    options = options || {};
    ensureCss();
    var state = {
      host: host,
      options: options,
      scopeId: options.defaultScope || ((options.scopes && options.scopes[0] && options.scopes[0].id) || 'analysis'),
      selectedId: options.selectedId || '',
      query: '',
      sortKey: '',
      sortDir: 1,
      inspect: false,
      full: false,
      fullView: 'distribution',
      details: false,
      showFlags: false
    };

    function scopes() {
      return options.scopes && options.scopes.length ? options.scopes : [{
        id: 'analysis',
        label: options.scopeLabel || 'Analysis sample',
        rows: options.rows || [],
        eligible: (options.rows || []).length,
        exclusions: options.exclusions || []
      }];
    }

    function currentScope() {
      var list = scopes();
      return list.filter(function (scope) { return scope.id === state.scopeId; })[0] || list[0];
    }

    function variables() {
      if (typeof options.getVariables === 'function') return options.getVariables(currentScope()) || [];
      return options.variables || [];
    }

    function summaries() {
      var scope = currentScope();
      var rows = scope.rows || options.rows || [];
      var mask = scope.mask || null;
      return variables().map(function (variable) {
        return summarizeVariable(rows, variable, mask);
      });
    }

    function selectedSummary(list) {
      var found = list.filter(function (row) { return row.id === state.selectedId; })[0];
      return found || list[0] || null;
    }

    function persistSelection(list) {
      if (!list.length) {
        state.selectedId = '';
        return;
      }
      if (!list.some(function (row) { return row.id === state.selectedId; })) {
        state.selectedId = list[0].id;
      }
    }

    function filtered(list) {
      var q = state.query.trim().toLowerCase();
      var rows = q ? list.filter(function (row) { return String(row.name).toLowerCase().indexOf(q) >= 0; }) : list.slice();
      if (state.sortKey) {
        rows.sort(function (a, b) {
          var av = a[state.sortKey];
          var bv = b[state.sortKey];
          if (state.sortKey === 'top') {
            av = a.top ? a.top.level : '';
            bv = b.top ? b.top.level : '';
          }
          if (state.sortKey === 'share') {
            av = a.top ? a.top.share : NaN;
            bv = b.top ? b.top.share : NaN;
          }
          if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * state.sortDir;
          return String(av == null ? '' : av).localeCompare(String(bv == null ? '' : bv), undefined, { numeric: true }) * state.sortDir;
        });
      }
      return rows;
    }

    function scopeStrip(scope, list) {
      var included = scope.included;
      if (included == null) {
        if (options.pairwise) included = (scope.rows || options.rows || []).length;
        else included = (scope.mask ? scope.mask.filter(Boolean).length : (scope.rows || options.rows || []).length);
      }
      var eligible = scope.eligible != null ? scope.eligible : included;
      var excluded = Math.max(0, eligible - included);
      var html = '<div class="ud-scope">';
      html += '<div class="ud-scope-text"><strong>' + esc(scope.label || 'Analysis sample') + '</strong>';
      if (options.pairwise) {
        html += '<span>Pairwise valid counts · ' + fmtCount(eligible) + ' eligible rows</span>';
      } else {
        html += '<span>' + fmtCount(included) + ' of ' + fmtCount(eligible) + ' included</span>';
        if (excluded) html += '<span>' + fmtCount(excluded) + ' excluded</span>';
      }
      if (scope.note) html += '<span>' + esc(scope.note) + '</span>';
      if (options.weightNote) html += '<span>' + esc(options.weightNote) + '</span>';
      html += '</div><div class="ud-scope-actions">';
      scopes().forEach(function (item) {
        if (item.id !== 'eligible' || item.meaningful !== false) {
          html += '<button type="button" class="ud-btn' + (item.id === scope.id ? ' on' : '') + '" data-ud-scope="' + esc(item.id) + '">' + esc(item.label) + '</button>';
        }
      });
      if ((scope.exclusions || []).length) {
        html += '<button type="button" class="ud-btn" data-ud-reasons>Exclusion reasons</button>';
      }
      html += '<button type="button" class="ud-btn ud-swap" data-ud-swap>' + (state.inspect ? 'Summary' : 'Selected variable') + '</button>';
      html += '</div></div>';
      if (state.reasonsOpen && (scope.exclusions || []).length) {
        html += '<ul class="ud-reasons">' + scope.exclusions.map(function (item) {
          return '<li>' + esc(item.reason) + ' · ' + fmtCount(item.count) + '</li>';
        }).join('') + '</ul>';
      }
      return html;
    }

    function tableHtml(list) {
      var numeric = list.filter(function (row) { return row.kind === 'numeric'; });
      var categorical = list.filter(function (row) { return row.kind === 'categorical'; });
      var showMissing = list.some(function (row) { return row.missing > 0; });
      var html = '';
      if (numeric.length) {
        html += '<div class="ud-table-wrap"><table class="ud-table"><thead><tr>';
        html += '<th data-ud-sort="name">Variable</th><th data-ud-sort="n">Valid n</th>';
        if (showMissing) html += '<th data-ud-sort="missing">Missing</th>';
        html += '<th data-ud-sort="mean">Mean</th><th data-ud-sort="sd">Sample SD</th><th data-ud-sort="median">Median</th>';
        html += '</tr></thead><tbody>';
        numeric.forEach(function (row) {
          html += rowHtml(row, showMissing, 'numeric');
        });
        html += '</tbody></table></div>';
      }
      if (categorical.length) {
        html += '<div class="ud-table-wrap"><table class="ud-table"><thead><tr>';
        html += '<th data-ud-sort="name">Variable</th><th data-ud-sort="n">Valid n</th>';
        if (showMissing) html += '<th data-ud-sort="missing">Missing</th>';
        html += '<th data-ud-sort="levelCount">Levels</th><th data-ud-sort="top">Most frequent</th><th data-ud-sort="share">Share</th>';
        html += '</tr></thead><tbody>';
        categorical.forEach(function (row) {
          html += rowHtml(row, showMissing, 'categorical');
        });
        html += '</tbody></table></div>';
      }
      if (!numeric.length && !categorical.length) {
        html += '<p class="ud-empty">No variables in this scope.</p>';
      }
      return html;
    }

    function rowHtml(row, showMissing, kind) {
      var active = row.id === state.selectedId ? ' active' : '';
      var html = '<tr class="' + active + '" tabindex="0" data-ud-id="' + esc(row.id) + '">';
      html += '<td title="' + esc(row.name) + '">' + esc(row.name) + (row.role ? '<small>' + esc(row.role) + '</small>' : '') + '</td>';
      html += '<td>' + fmtCount(row.n) + '</td>';
      if (showMissing) html += '<td>' + fmtCount(row.missing) + '</td>';
      if (kind === 'numeric') {
        html += '<td>' + fmtNumber(row.mean) + '</td><td>' + fmtNumber(row.sd) + '</td><td>' + fmtNumber(row.median) + '</td>';
      } else {
        var modeText = row.tied ? row.modes.map(function (item) { return item.level; }).join(', ') : (row.top ? row.top.level : '—');
        var share = row.tied ? row.modes.map(function (item) { return fmtPercent(item.share); }).join(', ') : (row.top ? fmtPercent(row.top.share) : '—');
        html += '<td>' + fmtCount(row.levelCount) + '</td><td>' + esc(modeText) + '</td><td>' + share + '</td>';
      }
      html += '</tr>';
      return html;
    }

    function chartHtml(row) {
      if (!row) return '<div class="ud-chart-empty">Select a variable.</div>';
      var html = '<div class="ud-chart-head"><h3>' + esc(row.name) + '</h3>';
      html += '<p>' + esc([row.role, row.unit, row.kind === 'categorical' ? 'Categories' : 'Frequency'].filter(Boolean).join(' · ')) + '</p>';
      html += '<button type="button" class="ud-btn" data-ud-full>Full analysis</button></div>';
      if (row.kind === 'categorical') html += categoryChart(row);
      else html += numericChart(row);
      return html;
    }

    function numericChart(row) {
      if (!row.n) return '<p class="ud-empty">No valid numeric values.</p>';
      var hist = histogram(row.values, 12);
      var peak = Math.max.apply(null, hist.counts.concat([1]));
      var ticks = niceTicks(hist.min, hist.max);
      var w = 360;
      var h = 180;
      var left = 28;
      var right = 12;
      var top = 12;
      var bottom = 28;
      var plotW = w - left - right;
      var plotH = h - top - bottom;
      var span = hist.max === hist.min ? 1 : hist.max - hist.min;
      function xOf(value) { return left + ((value - hist.min) / span) * plotW; }
      var svg = '<svg class="ud-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Histogram of ' + esc(row.name) + '">';
      hist.edges.forEach(function (bin) {
        var x = xOf(bin.lo);
        var x2 = hist.max === hist.min ? xOf(hist.min) + 24 : xOf(bin.hi);
        var bh = (bin.count / peak) * plotH;
        var y = top + plotH - bh;
        var pct = hist.n ? (bin.count / hist.n) * 100 : 0;
        svg += '<rect x="' + x + '" y="' + y + '" width="' + Math.max(1, x2 - x - 1) + '" height="' + bh + '">';
        svg += '<title>' + fmtNumber(bin.lo) + ' to ' + fmtNumber(bin.hi) + ' · ' + fmtCount(bin.count) + ' · ' + fmtPercent(pct / 100) + '</title></rect>';
      });
      ticks.forEach(function (tick) {
        if (tick < hist.min - 1e-9 || tick > hist.max + 1e-9) return;
        var x = xOf(tick);
        svg += '<text x="' + x + '" y="' + (h - 8) + '" text-anchor="middle">' + esc(fmtNumber(tick, 'axis')) + '</text>';
      });
      svg += '</svg>';
      var html = svg;
      html += '<footer class="ud-five">';
      [['Min', row.min], ['Q1', row.q1], ['Median', row.median], ['Q3', row.q3], ['Max', row.max]].forEach(function (item) {
        html += '<div><small>' + item[0] + '</small><b>' + fmtNumber(item[1]) + '</b></div>';
      });
      html += '</footer>';
      html += '<details class="ud-details"' + (state.details ? ' open' : '') + '><summary>Shape and flags</summary>';
      html += '<p>IQR ' + fmtNumber(row.iqr) + ' · Skewness (Fisher G1) ' + fmtNumber(row.skewness, 'statistic') + ' · Excess kurtosis (Fisher G2) ' + fmtNumber(row.kurtosis, 'statistic') + '</p>';
      html += '<label><input type="checkbox" data-ud-flags' + (state.showFlags ? ' checked' : '') + '> Show 1.5 IQR flags</label>';
      if (state.showFlags) {
        html += '<p>' + (row.flags.length ? fmtCount(row.flags.length) + ' flagged values. Flags never delete records.' : 'No 1.5 IQR flags.') + '</p>';
      }
      html += '</details>';
      if (row.n === 1) html += '<p class="ud-note">One valid value. Dispersion and shape are undefined.</p>';
      if (row.n > 1 && !(row.sd > 0)) html += '<p class="ud-note">Constant values. Shape measures are undefined.</p>';
      return html;
    }

    function categoryChart(row) {
      if (!row.n) return '<p class="ud-empty">No valid categories.</p>';
      var html = '';
      if (row.eventLevel) {
        var event = row.levels.filter(function (item) { return item.level === String(row.eventLevel); })[0];
        var count = event ? event.count : 0;
        html += '<p class="ud-event">Event = ' + esc(row.eventLevel) + ' · ' + fmtCount(count) + ' of ' + fmtCount(row.n) + ' (' + fmtPercent(row.n ? count / row.n : NaN) + ')</p>';
      }
      html += '<div class="ud-bars">';
      row.levels.forEach(function (item) {
        html += '<div class="ud-bar"><span>' + esc(item.level) + '</span><b>' + fmtCount(item.count) + ' · ' + fmtPercent(item.share) + '</b>';
        html += '<i style="width:' + Math.max(2, item.share * 100) + '%"></i></div>';
      });
      html += '</div>';
      if (row.missing) html += '<p class="ud-note">Missing ' + fmtCount(row.missing) + ' shown separately from valid shares.</p>';
      if (row.tied) html += '<p class="ud-note">Tied most frequent levels: ' + esc(row.modes.map(function (item) { return item.level; }).join(', ')) + '.</p>';
      return html;
    }

    function fullHtml(row) {
      var src = new URL(FULL_FILES[state.fullView] || FULL_FILES.distribution, viewsBase());
      src.searchParams.set('embed', '1');
      src.searchParams.set('parent', 'descriptives');
      src.searchParams.set('theme', currentTheme());
      src.searchParams.set('cb', String(Date.now()));
      writePayload(row);
      var html = '<div class="ud-full">';
      html += '<div class="ud-full-bar"><button type="button" class="ud-btn" data-ud-back>Back</button>';
      html += '<strong>' + esc(row ? row.name : 'Full analysis') + '</strong>';
      [['distribution', 'Histogram'], ['location', 'Location'], ['outliers', 'Outliers'], ['tests', 'Normality'], ['transform', 'Transform']].forEach(function (item) {
        html += '<button type="button" class="ud-btn' + (state.fullView === item[0] ? ' on' : '') + '" data-ud-fullview="' + item[0] + '">' + item[1] + '</button>';
      });
      html += '</div>';
      if (options.module === 'regression') {
        html += '<p class="ud-note">Predictor distributions are descriptive. Regression does not require predictor normality.</p>';
      }
      html += '<iframe class="ud-full-frame" title="Full analysis" src="' + src.href + '"></iframe></div>';
      return html;
    }

    function writePayload(row) {
      if (!row || row.kind !== 'numeric') return;
      var values = row.values || [];
      var scope = currentScope();
      var headers = options.headers || [];
      var allRows = options.rows || [];
      var scopeRows = scope.rows || allRows;
      var columnIndex = 0;
      headers.forEach(function (name, index) { if (name === row.name) columnIndex = index; });
      var payload = {
        column: row.name,
        variableName: row.name,
        values: values,
        data: values,
        n: values.length,
        columnIndex: headers.length ? columnIndex : 0,
        sourceHeaders: headers.length ? headers : [row.name],
        sourceRows: scopeRows.length ? scopeRows : values.map(function (value) { return [value]; }),
        sourceRowsAll: allRows.length ? allRows : (scopeRows.length ? scopeRows : values.map(function (value) { return [value]; })),
        dataSource: options.dataSource || 'Descriptives selection',
        descriptivesEmbed: true,
        transform: 'none',
        trim: { min: 0, max: 100 }
      };
      try { sessionStorage.setItem('statistico.descriptivesExplorer', JSON.stringify(payload)); } catch (_e) {}
      try { sessionStorage.setItem('uniLivePayload', JSON.stringify(payload)); } catch (_e2) {}
    }

    function render() {
      var list = summaries();
      persistSelection(list);
      var scope = currentScope();
      var shown = filtered(list);
      var selected = selectedSummary(list);
      host.classList.add('ud-host');
      host.innerHTML = '<div class="ud-workspace' + (state.inspect ? ' inspect' : '') + (state.full ? ' is-full' : '') + '">';
      if (state.full && selected) {
        host.firstChild.innerHTML = fullHtml(selected);
      } else {
        host.firstChild.innerHTML = scopeStrip(scope, list)
          + '<div class="ud-panels"><aside class="ud-left"><div class="ud-left-head"><h3>' + esc(options.heading || 'Variables') + '</h3>'
          + '<input class="ud-search" type="search" placeholder="Search" value="' + esc(state.query) + '" data-ud-search></div>'
          + tableHtml(shown)
          + '</aside><aside class="ud-right">' + chartHtml(selected) + '</aside></div>';
      }
      bind();
      observe();
    }

    function bind() {
      host.querySelectorAll('[data-ud-scope]').forEach(function (button) {
        button.addEventListener('click', function () {
          state.scopeId = button.getAttribute('data-ud-scope');
          state.reasonsOpen = false;
          render();
        });
      });
      var reasons = host.querySelector('[data-ud-reasons]');
      if (reasons) reasons.addEventListener('click', function () {
        state.reasonsOpen = !state.reasonsOpen;
        render();
      });
      var swap = host.querySelector('[data-ud-swap]');
      if (swap) swap.addEventListener('click', function () {
        state.inspect = !state.inspect;
        render();
      });
      var search = host.querySelector('[data-ud-search]');
      if (search) search.addEventListener('input', function () {
        state.query = search.value;
        render();
        var again = host.querySelector('[data-ud-search]');
        if (again) {
          again.focus();
          again.setSelectionRange(again.value.length, again.value.length);
        }
      });
      host.querySelectorAll('[data-ud-sort]').forEach(function (th) {
        th.addEventListener('click', function () {
          var key = th.getAttribute('data-ud-sort');
          if (state.sortKey === key) state.sortDir *= -1;
          else {
            state.sortKey = key;
            state.sortDir = 1;
          }
          render();
        });
      });
      host.querySelectorAll('[data-ud-id]').forEach(function (tr) {
        function choose() {
          state.selectedId = tr.getAttribute('data-ud-id');
          if (host.clientWidth && host.clientWidth < 900) state.inspect = true;
          render();
        }
        tr.addEventListener('click', choose);
        tr.addEventListener('keydown', function (event) {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            choose();
          }
        });
      });
      var full = host.querySelector('[data-ud-full]');
      if (full) full.addEventListener('click', function () {
        state.full = true;
        render();
      });
      var back = host.querySelector('[data-ud-back]');
      if (back) back.addEventListener('click', function () {
        state.full = false;
        render();
      });
      host.querySelectorAll('[data-ud-fullview]').forEach(function (button) {
        button.addEventListener('click', function () {
          state.fullView = button.getAttribute('data-ud-fullview');
          render();
        });
      });
      var details = host.querySelector('.ud-details');
      if (details) details.addEventListener('toggle', function () { state.details = details.open; });
      var flags = host.querySelector('[data-ud-flags]');
      if (flags) flags.addEventListener('change', function () {
        state.showFlags = flags.checked;
        render();
      });
    }

    function observe() {
      if (typeof ResizeObserver !== 'function') return;
      if (state.observer) state.observer.disconnect();
      state.observer = new ResizeObserver(function () {
        host.classList.toggle('ud-narrow', host.clientWidth > 0 && host.clientWidth < 900);
      });
      state.observer.observe(host);
      host.classList.toggle('ud-narrow', host.clientWidth > 0 && host.clientWidth < 900);
    }

    function onDecimals() { render(); }
    function onTheme() { if (!state.full) render(); }
    window.addEventListener('statistico-decimals-changed', onDecimals);
    if (window.MutationObserver) {
      state.themeWatch = new MutationObserver(onTheme);
      state.themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }

    render();
    return {
      render: render,
      state: state,
      destroy: function () {
        window.removeEventListener('statistico-decimals-changed', onDecimals);
        if (state.observer) state.observer.disconnect();
        if (state.themeWatch) state.themeWatch.disconnect();
      }
    };
  }

  function regressionModel(input) {
    input = input || {};
    var headers = input.headers || [];
    var rows = input.rows || [];
    var y = input.y;
    var xn = input.xn || [];
    var xc = input.xc || [];
    var declared = [];
    if (y) declared.push({ name: y, kind: looksNumeric(rows.map(function (row) { return Array.isArray(row) ? row[headers.indexOf(y)] : row[y]; })) ? 'numeric' : 'categorical', role: 'Outcome' });
    xn.forEach(function (name) { declared.push({ name: name, kind: 'numeric', role: 'Predictor' }); });
    xc.forEach(function (name) { declared.push({ name: name, kind: 'categorical', role: 'Predictor' }); });
    var variables = classifyVariables(headers, rows, declared).filter(function (variable) {
      return declared.some(function (item) { return item.name === variable.name; });
    });
    declared.forEach(function (item, order) {
      var found = variables.filter(function (variable) { return variable.name === item.name; })[0];
      if (found) found.order = order;
    });
    variables.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    var mask = completeMask(rows, variables);
    var included = mask.filter(Boolean).length;
    var analysisRows = rows.filter(function (_row, i) { return mask[i]; });
    var scopes = [{
      id: 'analysis',
      label: 'Analysis sample',
      rows: analysisRows,
      included: included,
      eligible: rows.length,
      exclusions: exclusionReasons(rows, variables)
    }];
    if (included !== rows.length) {
      scopes.push({
        id: 'eligible',
        label: 'All eligible',
        rows: rows,
        included: rows.length,
        eligible: rows.length,
        exclusions: [],
        meaningful: true
      });
    }
    return {
      module: 'regression',
      heading: 'Model variables',
      variables: variables,
      scopes: scopes,
      defaultScope: 'analysis',
      parentN: input.parentN,
      headers: headers,
      rows: rows,
      dataSource: input.dataSource || input.address || ''
    };
  }

  function logisticModel(input) {
    input = input || {};
    var model = regressionModel(input);
    model.module = 'logistic';
    model.heading = 'Model variables';
    var eventLevel = input.eventLevel != null ? String(input.eventLevel) : null;
    model.variables.forEach(function (variable) {
      if (variable.name === input.y) {
        variable.kind = 'categorical';
        variable.role = 'Outcome';
        variable.eventLevel = eventLevel;
      }
    });
    return model;
  }

  return {
    isMissing: isMissing,
    percentileInc: percentileInc,
    describeNumeric: describeNumeric,
    describeCategorical: describeCategorical,
    histogram: histogram,
    classifyVariables: classifyVariables,
    completeMask: completeMask,
    exclusionReasons: exclusionReasons,
    regressionModel: regressionModel,
    logisticModel: logisticModel,
    mount: mount
  };
});
