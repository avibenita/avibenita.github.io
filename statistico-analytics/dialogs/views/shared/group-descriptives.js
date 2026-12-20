/**
 * Shared group Descriptives workspace.
 * Raw included-row summaries, grouping scopes, and the Points / Histogram / Table view.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GroupDescriptives = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function isNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function toNum(v) {
    if (v === null || v === undefined || v === '') return NaN;
    var n = typeof v === 'number' ? v : parseFloat(v);
    return isFinite(n) ? n : NaN;
  }

  function levelKey(v) {
    return String(v === null || v === undefined ? '' : v).trim();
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

  function lnGamma(z) {
    var g = 7;
    var p = [0.99999999999980993, 676.5203681218851, -1259.1392167224028,
      771.32342877765313, -176.61502916214059, 12.507343278686905,
      -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - lnGamma(1 - z);
    z -= 1;
    var x = p[0];
    for (var i = 1; i < g + 2; i++) x += p[i] / (z + i);
    var t = z + g + 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }

  function betaInc(a, b, x) {
    if (x < 0 || x > 1) return NaN;
    if (x === 0) return 0;
    if (x === 1) return 1;
    var front = Math.exp(Math.log(x) * a + Math.log(1 - x) * b - (lnGamma(a) + lnGamma(b) - lnGamma(a + b))) / a;
    if (x > (a + 1) / (a + b + 2)) return 1 - betaInc(b, a, 1 - x);
    var STOP = 1e-12, TINY = 1e-30;
    var qab = a + b, qap = a + 1, qam = a - 1;
    var c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < TINY) d = TINY;
    d = 1 / d;
    var h = d;
    for (var i = 1; i <= 200; i++) {
      var m2 = 2 * i;
      var aa = i * (b - i) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY;
      c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY;
      d = 1 / d; h *= d * c;
      aa = -(a + i) * (qab + i) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY;
      c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY;
      d = 1 / d;
      var del = d * c;
      h *= del;
      if (Math.abs(del - 1) < STOP) break;
    }
    return front * h;
  }

  function studentTCdf(t, df) {
    if (!(df > 0) || !isFinite(t)) return NaN;
    var x = df / (df + t * t);
    var ib = betaInc(df / 2, 0.5, x);
    if (!isFinite(ib)) return NaN;
    return t >= 0 ? 1 - 0.5 * ib : 0.5 * ib;
  }

  function tCritTwoSided(df, level) {
    level = level == null ? 0.95 : level;
    if (!(df > 0)) return NaN;
    if (typeof jStat !== 'undefined' && jStat.studentt && typeof jStat.studentt.inv === 'function') {
      var jt = jStat.studentt.inv(1 - (1 - level) / 2, df);
      if (isFinite(jt)) return jt;
    }
    var target = 1 - (1 - level) / 2;
    var lo = 0, hi = 1;
    while (studentTCdf(hi, df) < target && hi < 1e6) hi *= 2;
    for (var i = 0; i < 80; i++) {
      var mid = (lo + hi) / 2;
      if (studentTCdf(mid, df) < target) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function emptyStats() {
    return {
      n: 0, mean: NaN, sd: NaN, se: NaN, ciLow: NaN, ciHigh: NaN,
      median: NaN, q1: NaN, q3: NaN, iqr: NaN, min: NaN, max: NaN,
      range: NaN, variance: NaN, skewness: NaN, kurtosis: NaN,
      whiskerLow: NaN, whiskerHigh: NaN
    };
  }

  function describe(values, tCritFn) {
    var nums = [];
    (values || []).forEach(function (v) {
      var n = toNum(v);
      if (isFinite(n)) nums.push(n);
    });
    var out = emptyStats();
    out.n = nums.length;
    if (!out.n) return out;
    var sum = 0;
    for (var i = 0; i < nums.length; i++) sum += nums[i];
    out.mean = sum / out.n;
    var sorted = nums.slice().sort(function (a, b) { return a - b; });
    out.min = sorted[0];
    out.max = sorted[sorted.length - 1];
    out.range = out.max - out.min;
    out.median = percentileInc(sorted, 0.5);
    out.q1 = percentileInc(sorted, 0.25);
    out.q3 = percentileInc(sorted, 0.75);
    out.iqr = out.q3 - out.q1;
    if (out.n < 2) return out;
    var ss = 0;
    for (var j = 0; j < nums.length; j++) {
      var d = nums[j] - out.mean;
      ss += d * d;
    }
    out.variance = ss / (out.n - 1);
    out.sd = Math.sqrt(out.variance);
    out.se = out.sd / Math.sqrt(out.n);
    var tCrit = typeof tCritFn === 'function' ? tCritFn(out.n - 1) : tCritTwoSided(out.n - 1, 0.95);
    if (isFinite(tCrit) && isFinite(out.se)) {
      out.ciLow = out.mean - tCrit * out.se;
      out.ciHigh = out.mean + tCrit * out.se;
    }
    var fenceLow = out.q1 - 1.5 * out.iqr;
    var fenceHigh = out.q3 + 1.5 * out.iqr;
    out.whiskerLow = out.min;
    out.whiskerHigh = out.max;
    for (var w = 0; w < sorted.length; w++) {
      if (sorted[w] >= fenceLow) { out.whiskerLow = sorted[w]; break; }
    }
    for (var h = sorted.length - 1; h >= 0; h--) {
      if (sorted[h] <= fenceHigh) { out.whiskerHigh = sorted[h]; break; }
    }
    if (!(out.sd > 0)) return out;
    if (out.n >= 3) {
      var m3 = 0;
      for (var s = 0; s < nums.length; s++) m3 += Math.pow((nums[s] - out.mean) / out.sd, 3);
      out.skewness = (out.n / ((out.n - 1) * (out.n - 2))) * m3;
    }
    if (out.n >= 4) {
      var m4 = 0;
      for (var k = 0; k < nums.length; k++) m4 += Math.pow((nums[k] - out.mean) / out.sd, 4);
      out.kurtosis = ((out.n * (out.n + 1)) / ((out.n - 1) * (out.n - 2) * (out.n - 3))) * m4
        - (3 * Math.pow(out.n - 1, 2)) / ((out.n - 2) * (out.n - 3));
    }
    return out;
  }

  function histogram(values, binCount) {
    var nums = [];
    (values || []).forEach(function (v) {
      var n = toNum(v);
      if (isFinite(n)) nums.push(n);
    });
    nums.sort(function (a, b) { return a - b; });
    if (!nums.length) return null;
    var min = nums[0];
    var max = nums[nums.length - 1];
    var bins = Math.max(1, Math.round(binCount || 12));
    if (min === max) bins = 1;
    var width = bins === 1 ? 1 : (max - min) / bins;
    var counts = new Array(bins).fill(0);
    nums.forEach(function (v) {
      var idx = bins === 1 ? 0 : Math.floor((v - min) / width);
      if (idx < 0) idx = 0;
      if (idx >= bins || v === max) idx = bins - 1;
      counts[idx] += 1;
    });
    var edges = [];
    for (var i = 0; i < bins; i++) {
      edges.push({
        low: min + i * width,
        high: i === bins - 1 ? max : min + (i + 1) * width,
        count: counts[i]
      });
    }
    return { min: min, max: max, bins: bins, width: width, counts: counts, edges: edges, n: nums.length };
  }

  function binIndex(value, hist) {
    if (!hist || !hist.bins) return -1;
    if (hist.bins === 1) return 0;
    if (value >= hist.max) return hist.bins - 1;
    var idx = Math.floor((value - hist.min) / hist.width);
    if (idx < 0) idx = 0;
    if (idx >= hist.bins) idx = hist.bins - 1;
    return idx;
  }

  function countOnSharedEdges(values, template) {
    var counts = new Array(template && template.bins ? template.bins : 0).fill(0);
    var n = 0;
    (values || []).forEach(function (v) {
      var num = toNum(v);
      if (!isFinite(num) || !template) return;
      counts[binIndex(num, template)] += 1;
      n += 1;
    });
    return { counts: counts, n: n };
  }

  function groupedHistograms(allValues, groups, binCount) {
    var template = histogram(allValues, binCount);
    if (!template) return null;
    var panels = (groups || []).map(function (group) {
      var values = (group && group.cases ? group.cases : group) || [];
      var nums = values.map(function (item) { return item && item.y != null ? item.y : item; });
      var counted = countOnSharedEdges(nums, template);
      var stats = describe(nums);
      return {
        key: group && group.key,
        label: group && group.label,
        n: counted.n,
        counts: counted.counts,
        mean: stats.mean,
        empty: counted.n === 0
      };
    });
    return {
      min: template.min,
      max: template.max,
      bins: template.bins,
      width: template.width,
      edges: template.edges,
      panels: panels
    };
  }

  function equalGroupSizes(groups) {
    var ns = (groups || []).map(function (g) { return (g.cases || g || []).length; });
    if (ns.length <= 1) return true;
    return ns.every(function (n) { return n === ns[0]; });
  }

  function detectIdColumn(headers, used) {
    var list = headers || [];
    var blocked = {};
    (used || []).forEach(function (name) { if (name) blocked[String(name)] = true; });
    var preferred = ['coupon_id', 'case_id', 'visit_id', 'subject_id', 'id', 'ID'];
    for (var p = 0; p < preferred.length; p++) {
      var idx = list.indexOf(preferred[p]);
      if (idx >= 0 && !blocked[list[idx]]) return idx;
    }
    for (var i = 0; i < list.length; i++) {
      var name = String(list[i] || '');
      if (blocked[name]) continue;
      if (/(^id$|_id$)/i.test(name)) return i;
    }
    return -1;
  }

  function collectCases(opts) {
    opts = opts || {};
    var headers = opts.headers || [];
    var rows = opts.rows || [];
    var sourceIndex = opts.sourceIndex || null;
    var spec = opts.spec || {};
    var dv = spec.dv;
    var fA = spec.factor1 || spec.factor;
    var fB = spec.factor2 || null;
    var dvIdx = headers.indexOf(dv);
    var aIdx = fA ? headers.indexOf(fA) : -1;
    var bIdx = fB ? headers.indexOf(fB) : -1;
    var idIdx = detectIdColumn(headers, [dv, fA, fB]);
    var cases = [];
    var missingResponse = 0;
    var otherExclusions = 0;
    if (dvIdx < 0 || !rows.length) {
      return {
        cases: cases,
        missingResponse: null,
        otherExclusions: null,
        rawAvailable: false,
        idColumn: idIdx >= 0 ? headers[idIdx] : null
      };
    }
    rows.forEach(function (row, i) {
      if (!Array.isArray(row)) {
        otherExclusions += 1;
        return;
      }
      var y = toNum(row[dvIdx]);
      var a = aIdx >= 0 ? levelKey(row[aIdx]) : '';
      var b = bIdx >= 0 ? levelKey(row[bIdx]) : '';
      if (!isFinite(y)) {
        missingResponse += 1;
        return;
      }
      if ((aIdx >= 0 && !a) || (bIdx >= 0 && !b)) {
        otherExclusions += 1;
        return;
      }
      var src = sourceIndex && sourceIndex[i] != null ? sourceIndex[i] : i;
      var id = idIdx >= 0 && row[idIdx] !== '' && row[idIdx] != null
        ? String(row[idIdx])
        : String(src + 1);
      cases.push({
        id: id,
        sourceIndex: src,
        a: a,
        b: b,
        y: y
      });
    });
    return {
      cases: cases,
      missingResponse: missingResponse,
      otherExclusions: otherExclusions,
      rawAvailable: true,
      idColumn: idIdx >= 0 ? headers[idIdx] : null
    };
  }

  function uniqueInOrder(values, preferred) {
    var seen = {};
    var out = [];
    (preferred || []).forEach(function (v) {
      var key = levelKey(v);
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push(key);
    });
    (values || []).forEach(function (v) {
      var key = levelKey(v);
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push(key);
    });
    return out;
  }

  function scopesFor(bundle, cases) {
    var spec = (bundle && bundle.spec) || {};
    var twoWay = bundle && bundle.type === 'two-way' && (spec.factor2);
    var fA = spec.factor1 || spec.factor || 'Group';
    var fB = spec.factor2 || null;
    var scopes = [{ id: 'overall', label: 'Overall', kind: 'overall' }];
    scopes.push({ id: 'a', label: fA, kind: 'factor', factor: 'a', name: fA });
    if (twoWay && fB) {
      scopes.push({ id: 'b', label: fB, kind: 'factor', factor: 'b', name: fB });
      scopes.push({ id: 'ab', label: 'Combinations', kind: 'combinations', nameA: fA, nameB: fB });
    }
    return scopes;
  }

  function defaultScopeId(bundle) {
    if (bundle && bundle.type === 'two-way' && bundle.spec && bundle.spec.factor2) return 'ab';
    return 'a';
  }

  function groupCases(cases, scope, bundle, orderA, orderB) {
    cases = cases || [];
    var spec = (bundle && bundle.spec) || {};
    if (!scope || scope.kind === 'overall') {
      return [{
        key: 'overall',
        label: 'All observations',
        a: '',
        b: '',
        cases: cases.slice()
      }];
    }
    var levelsA = uniqueInOrder(cases.map(function (c) { return c.a; }), orderA || (bundle && (bundle.aLevels || bundle.levels)));
    var levelsB = uniqueInOrder(cases.map(function (c) { return c.b; }), orderB || (bundle && bundle.bLevels));
    var groups = [];
    if (scope.kind === 'factor' && scope.factor === 'a') {
      levelsA.forEach(function (lv) {
        groups.push({
          key: 'a:' + lv,
          label: lv,
          a: lv,
          b: '',
          cases: cases.filter(function (c) { return c.a === lv; })
        });
      });
      return groups;
    }
    if (scope.kind === 'factor' && scope.factor === 'b') {
      levelsB.forEach(function (lv) {
        groups.push({
          key: 'b:' + lv,
          label: lv,
          a: '',
          b: lv,
          cases: cases.filter(function (c) { return c.b === lv; })
        });
      });
      return groups;
    }
    levelsA.forEach(function (a) {
      levelsB.forEach(function (b) {
        groups.push({
          key: 'ab:' + a + ' · ' + b,
          label: a + ' · ' + b,
          a: a,
          b: b,
          cases: cases.filter(function (c) { return c.a === a && c.b === b; })
        });
      });
    });
    return groups;
  }

  function collisionOffsets(points, radius) {
    radius = radius || 6.2;
    var used = [];
    return (points || []).map(function (pt) {
      var x = pt.x;
      var j = 0;
      var dy = 0;
      while (used.some(function (u) {
        var dx = u.x - x;
        var dyy = u.dy - dy;
        return dx * dx + dyy * dyy < radius * radius;
      })) {
        j += 1;
        dy = Math.ceil(j / 2) * (radius + 0.4) * (j % 2 ? 1 : -1);
      }
      used.push({ x: x, dy: dy });
      return dy;
    });
  }

  function fmt(v, digits) {
    if (!isFinite(v)) return '—';
    digits = digits == null ? 3 : digits;
    return Number(v).toFixed(digits);
  }

  function fmtCount(v) {
    return isFinite(v) ? String(v) : '—';
  }

  var STAT_ROWS = [
    ['n', 'n', true],
    ['mean', 'Mean'],
    ['sd', 'SD'],
    ['se', 'SE'],
    ['ciLow', '95% CI low'],
    ['ciHigh', '95% CI high'],
    ['median', 'Median'],
    ['q1', 'Q1'],
    ['q3', 'Q3'],
    ['iqr', 'IQR'],
    ['min', 'Minimum'],
    ['max', 'Maximum'],
    ['range', 'Range'],
    ['variance', 'Variance'],
    ['skewness', 'Skewness'],
    ['kurtosis', 'Excess kurtosis']
  ];
  var CORE_STAT_ROWS = [
    ['n', 'n'],
    ['mean', 'Mean'],
    ['sd', 'SD'],
    ['median', 'Median'],
    ['iqr', 'IQR'],
    ['ci', 'Raw mean 95% CI']
  ];
  var MORE_STAT_ROWS = [
    ['se', 'SE'],
    ['q1', 'Q1'],
    ['q3', 'Q3'],
    ['min', 'Minimum'],
    ['max', 'Maximum'],
    ['range', 'Range'],
    ['variance', 'Variance'],
    ['skewness', 'Skewness'],
    ['kurtosis', 'Excess kurtosis']
  ];

  function createWorkspace(host) {
    var state = {
      scopeId: null,
      mode: 'points',
      box: false,
      bins: 12,
      histScale: null,
      histModel: null,
      histFitRaf: 0,
      groupIndex: -1,
      caseId: null,
      focus: 0,
      signature: ''
    };

    function bundle() { return host.getBundle && host.getBundle(); }
    function esc(s) { return host.escapeHtml ? host.escapeHtml(s) : String(s == null ? '' : s); }
    function unitLabel() {
      var b = bundle();
      var dv = b && b.spec ? b.spec.dv : '';
      if (host.responseLabel) return host.responseLabel(dv);
      return dv || 'Response';
    }
    function unitSuffix() {
      var b = bundle();
      var dv = b && b.spec ? b.spec.dv : '';
      var unit = host.verifiedUnit ? host.verifiedUnit(dv) : '';
      return unit ? (' ' + unit) : '';
    }

    function rootId() { return host.rootId || 'gdDescWorkspace'; }
    function tabId() { return host.tabId || 'tab-visuals'; }
    function plotId() { return host.plotId || (rootId() + 'Plot'); }
    function infoId() { return host.infoId || (rootId() + 'Info'); }

    function included() {
      if (typeof host.getPack === 'function') return host.getPack() || { cases: [], rawAvailable: false };
      var b = bundle() || {};
      return collectCases({
        headers: host.getHeaders ? host.getHeaders() : [],
        rows: host.getRows ? host.getRows() : [],
        sourceIndex: host.getSourceIndex ? host.getSourceIndex() : null,
        spec: b.spec || {}
      });
    }

    function scopesOf(b, cases) {
      return host.scopesFor ? host.scopesFor(b, cases) : scopesFor(b, cases);
    }
    function defaultScope(b) {
      return host.defaultScopeId ? host.defaultScopeId(b) : defaultScopeId(b);
    }
    function groupsOf(cases, scope, b) {
      return host.groupCases ? host.groupCases(cases, scope, b) : groupCases(cases, scope, b);
    }

    function currentScope(scopes) {
      var id = state.scopeId || defaultScope(bundle());
      for (var i = 0; i < scopes.length; i++) if (scopes[i].id === id) return scopes[i];
      state.scopeId = defaultScope(bundle());
      for (var j = 0; j < scopes.length; j++) if (scopes[j].id === state.scopeId) return scopes[j];
      return scopes[0];
    }

    function resetSelection() {
      state.groupIndex = -1;
      state.caseId = null;
      state.focus = 0;
    }

    function signatureOf(pack) {
      var ids = (pack.cases || []).map(function (c) { return c.id + ':' + c.y; }).join('|');
      return ids + '#' + ((pack.cases && pack.cases.length) || 0);
    }

    function selectedCases(groups) {
      if (state.caseId) {
        var one = [];
        groups.forEach(function (g) {
          (g.cases || []).forEach(function (c) { if (c.id === state.caseId) one.push(c); });
        });
        if (one.length) return one;
      }
      if (state.groupIndex >= 0 && groups[state.groupIndex]) return groups[state.groupIndex].cases;
      return null;
    }

    function axisRange(cases) {
      var vals = cases.map(function (c) { return c.y; });
      if (!vals.length) return { min: 0, max: 1 };
      var min = Math.min.apply(null, vals);
      var max = Math.max.apply(null, vals);
      if (min === max) {
        min -= 1;
        max += 1;
      }
      var pad = (max - min) * 0.06;
      return { min: min - pad, max: max + pad };
    }

    function xScale(v, axis, left, width) {
      return left + ((v - axis.min) / (axis.max - axis.min)) * width;
    }

    function niceTicks(axis) {
      var span = axis.max - axis.min;
      var step = Math.pow(10, Math.floor(Math.log(span) / Math.LN10));
      if (span / step < 4) step /= 2;
      if (span / step > 8) step *= 2;
      var start = Math.ceil(axis.min / step) * step;
      var ticks = [];
      for (var t = start; t <= axis.max + step * 0.01; t += step) ticks.push(t);
      return ticks;
    }

    function colorFor(group, index) {
      var label = String(group.b || group.label || '');
      if (/high/i.test(label)) return '#ffb882';
      if (/low/i.test(label)) return '#65dfd0';
      var palette = ['#65dfd0', '#ffb882', '#82ceff', '#c4b5fd', '#f9a8d4', '#86efac'];
      return palette[index % palette.length];
    }

    function caseCaption(c) {
      var bits = ['Case ' + c.id];
      if (c.a) bits.push(c.a);
      if (c.b) bits.push(c.b);
      bits.push(fmt(c.y, 3) + unitSuffix());
      return bits.join(' · ');
    }

    function selectedGroupLabel(groups, groupLabel) {
      if (state.groupIndex >= 0 && groups && groups[state.groupIndex]) return groups[state.groupIndex].label;
      return groupLabel;
    }

    function profileValue(stats, key) {
      if (!stats) return '—';
      if (key === 'n') return fmtCount(stats.n);
      if (key === 'ci') {
        if (!isFinite(stats.ciLow) || !isFinite(stats.ciHigh)) return 'Unavailable';
        return fmt(stats.ciLow, 3) + ' – ' + fmt(stats.ciHigh, 3);
      }
      if (stats.n === 0 && key !== 'n') return '—';
      return fmt(stats[key], 3);
    }

    function renderStatTable(rows, allStats, groupStats, selected, selLabel) {
      var html = '<table class="gd-desc-stats-table"><thead><tr><th>Statistic</th><th class="is-ref">All</th>' +
        (selected ? '<th class="is-selected" title="' + esc(selLabel) + '">✓ ' + headerHtml(selLabel, true) + '</th>' : '') +
        '</tr></thead><tbody>';
      rows.forEach(function (row) {
        html += '<tr><td>' + row[1] + '</td><td class="is-ref">' + profileValue(allStats, row[0]) + '</td>';
        if (selected) html += '<td class="is-selected">' + profileValue(groupStats, row[0]) + '</td>';
        html += '</tr>';
      });
      html += '</tbody></table>';
      return html;
    }

    function renderStats(allStats, groupStats, groupLabel, pack, groups) {
      var selected = !!(groupStats && (state.groupIndex >= 0 || state.caseId));
      var selLabel = selectedGroupLabel(groups, groupLabel);
      var html = '<section class="gd-desc-stats-head"><b>Response profile</b>' +
        (selected ? '<button type="button" class="gd-desc-btn" data-desc-all="1">Clear selection</button>' : '') +
        '</section>';
      html += renderStatTable(CORE_STAT_ROWS, allStats, groupStats, selected, selLabel);
      html += '<details class="gd-desc-more"><summary>More statistics</summary>' +
        renderStatTable(MORE_STAT_ROWS, allStats, groupStats, selected, selLabel) + '</details>';
      if (pack.rawAvailable) {
        html += '<div class="gd-desc-missing">Missing response ' + fmtCount(pack.missingResponse) +
          ' · Other exclusions ' + fmtCount(pack.otherExclusions) + '</div>';
      } else {
        html += '<div class="gd-desc-note">Individual observations need the raw included rows.</div>';
      }
      if (host.meanNote) html += '<div class="gd-desc-note">' + esc(host.meanNote) + '</div>';
      html += '<details class="gd-desc-help"><summary>Methods</summary>' +
        '<p>Means are raw descriptive means of the included rows. Quantiles use inclusive linear interpolation, the same rule as shared Descriptives (Excel PERCENTILE.INC / R type 7). Intervals are two-sided 95% t intervals for the mean, using the observed SD / √n and n − 1 degrees of freedom. These intervals are separate from Tukey comparison intervals. Dispersion and inference need n ≥ 2. Skewness needs n ≥ 3. Excess kurtosis needs n ≥ 4. Constant data omit shape measures. Empty cells stay at n = 0. Overall summaries use the included observations, not an unweighted average of cell means.</p></details>';
      return html;
    }

    function groupStatsOf(g) {
      if (g && g.cases && g.cases.length) return describe(g.cases.map(function (c) { return c.y; }));
      if (g && g.summary) return g.summary;
      return describe([]);
    }

    function drawMarks(svg, stats, axis, left, width, markY) {
      if (!(stats.n >= 1 && isFinite(stats.mean))) return svg;
      if (state.box && stats.n >= 2 && isFinite(stats.q1)) {
        svg += '<path class="gd-desc-whisker" d="M' + xScale(stats.whiskerLow, axis, left, width) + ' ' + markY +
          'H' + xScale(stats.whiskerHigh, axis, left, width) + '"/>';
        svg += '<rect class="gd-desc-iqr" x="' + xScale(stats.q1, axis, left, width) + '" y="' + (markY - 5) +
          '" width="' + Math.max(1, xScale(stats.q3, axis, left, width) - xScale(stats.q1, axis, left, width)) +
          '" height="10"/>';
        svg += '<path class="gd-desc-whisker" d="M' + xScale(stats.median, axis, left, width) + ' ' + (markY - 5) +
          'v10"/>';
      } else if (stats.n >= 2 && isFinite(stats.ciLow)) {
        svg += '<path class="gd-desc-ci" d="M' + xScale(stats.ciLow, axis, left, width) + ' ' + markY +
          'H' + xScale(stats.ciHigh, axis, left, width) + '"/>';
        var mx = xScale(stats.mean, axis, left, width);
        svg += '<path class="gd-desc-mean" d="M' + mx + ' ' + (markY - 5) + 'l5 5 -5 5 -5 -5Z"/>';
      } else {
        var mx1 = xScale(stats.mean, axis, left, width);
        svg += '<path class="gd-desc-mean" d="M' + mx1 + ' ' + (markY - 5) + 'l5 5 -5 5 -5 -5Z"/>';
      }
      return svg;
    }

    function renderPointLanes(groups, axis) {
      var ticks = niceTicks(axis);
      var flat = [];
      var html = '<div class="gd-desc-lanes cols-' + groups.length + '">';
      groups.forEach(function (g, gi) {
        var stats = groupStatsOf(g);
        var selected = state.groupIndex === gi;
        var color = colorFor(g, gi);
        html += '<div class="gd-desc-lane' + (selected ? ' is-on' : '') + '" data-desc-group="' + gi + '" tabindex="0">';
        html += '<div class="gd-desc-lanehead">' + (selected ? '✓ ' : '') + esc(g.label) + ' · n=' + stats.n + '</div>';
        var svg = '<svg class="gd-desc-svg" viewBox="0 0 360 220" role="img" aria-label="' + esc(g.label) + '">';
        ticks.forEach(function (t) {
          var x = xScale(t, axis, 24, 312);
          svg += '<path class="gd-desc-grid" d="M' + x + ' 12V188"/>';
          svg += '<text class="gd-desc-tick" x="' + x + '" y="206" text-anchor="middle">' + fmt(t, spanDigits(axis)) + '</text>';
        });
        var ordered = (g.cases || []).slice().sort(function (a, b) { return a.y - b.y || String(a.id).localeCompare(String(b.id)); });
        var pts = ordered.map(function (c) { return { x: xScale(c.y, axis, 24, 312), c: c }; });
        var dys = collisionOffsets(pts, 6.2);
        ordered.forEach(function (c, pi) {
          var on = state.caseId === c.id;
          flat.push(c);
          svg += '<circle class="gd-desc-pt' + (on ? ' is-on' : '') + '" cx="' + pts[pi].x + '" cy="' + (96 + dys[pi]) +
            '" r="3.4" fill="' + color + '" data-desc-case="' + esc(c.id) + '" data-desc-group="' + gi +
            '" tabindex="-1"><title>' + esc(caseCaption(c)) + '</title></circle>';
        });
        svg = drawMarks(svg, stats, axis, 24, 312, 168);
        svg += '</svg>';
        html += svg + '</div>';
      });
      html += '</div>';
      return { html: html, cases: flat };
    }

    function renderPoints(groups, allCases, axis, scope) {
      if (groups.length >= 2 && groups.length <= 3 && (!scope || scope.kind !== 'overall')) {
        return renderPointLanes(groups, axis);
      }
      var left = 148;
      var width = 560;
      var top = 10;
      var rowH = groups.length <= 6 ? 52 : 44;
      var plotH = Math.max(220, groups.length * rowH + 28);
      var height = plotH + 36;
      var ticks = niceTicks(axis);
      var svg = '<svg class="gd-desc-svg" viewBox="0 0 740 ' + height + '" role="img" aria-label="Group response strips">';
      ticks.forEach(function (t) {
        var x = xScale(t, axis, left, width);
        svg += '<path class="gd-desc-grid" d="M' + x + ' ' + top + 'V' + (top + plotH - 18) + '"/>';
        svg += '<text class="gd-desc-tick" x="' + x + '" y="' + (top + plotH) + '" text-anchor="middle">' + fmt(t, spanDigits(axis)) + '</text>';
      });
      var flat = [];
      groups.forEach(function (g, gi) {
        var y = top + rowH * (gi + 0.5);
        var stats = groupStatsOf(g);
        var selected = state.groupIndex === gi;
        var color = colorFor(g, gi);
        svg += '<rect class="gd-desc-row' + (selected ? ' is-on' : '') + '" x="4" y="' + (top + gi * rowH + 2) +
          '" width="732" height="' + (rowH - 4) + '" rx="6"/>';
        svg += '<g class="gd-desc-rowlab" data-desc-group="' + gi + '" tabindex="-1">';
        svg += '<text x="10" y="' + (y - 4) + '" fill="' + color + '">' + (selected ? '✓ ' : '') + esc(g.label) + '</text>';
        svg += '<text class="gd-desc-n" x="10" y="' + (y + 12) + '">n=' + stats.n + '</text></g>';
        var ordered = (g.cases || []).slice().sort(function (a, b) { return a.y - b.y || String(a.id).localeCompare(String(b.id)); });
        var pts = ordered.map(function (c) { return { x: xScale(c.y, axis, left, width), c: c }; });
        var dys = collisionOffsets(pts, 6.2);
        ordered.forEach(function (c, pi) {
          var x = pts[pi].x;
          var cy = y - 6 + dys[pi];
          var on = state.caseId === c.id;
          flat.push(c);
          svg += '<circle class="gd-desc-pt' + (on ? ' is-on' : '') + '" cx="' + x + '" cy="' + cy +
            '" r="3.2" fill="' + color + '" data-desc-case="' + esc(c.id) + '" data-desc-group="' + gi +
            '" tabindex="-1"><title>' + esc(caseCaption(c)) + '</title></circle>';
        });
        svg = drawMarks(svg, stats, axis, left, width, y + 14);
      });
      svg += '<text class="gd-desc-axis" x="428" y="' + (height - 6) + '" text-anchor="middle">' +
        esc(unitLabel()) + (state.box ? ' · Median and IQR' : ' · Mean and 95% CI') + '</text></svg>';
      return { html: svg, cases: flat };
    }

    function spanDigits(axis) {
      var span = axis.max - axis.min;
      return span >= 100 ? 0 : span >= 10 ? 1 : 2;
    }

    function measureDigits() {
      if (host.decimalPlaces) {
        var d = host.decimalPlaces();
        if (isFinite(d) && d >= 0) return d;
      }
      return 2;
    }

    function histUsesPercent(groups) {
      if (state.histScale === 'pct') return true;
      if (state.histScale === 'count') return false;
      return !equalGroupSizes(groups);
    }

    function histColumns(scope) {
      if (scope && scope.kind === 'combinations') return 2;
      return 1;
    }

    function histPeak(grouped, pct) {
      var peak = 1;
      grouped.panels.forEach(function (panel) {
        panel.counts.forEach(function (count) {
          var value = pct && panel.n ? (100 * count / panel.n) : count;
          if (value > peak) peak = value;
        });
      });
      return peak;
    }

    function renderHistogram(groups, scope, allValues) {
      var grouped = groupedHistograms(allValues, groups, state.bins);
      if (!grouped) return '<div class="gd-desc-empty">No included response values.</div>';
      var pct = histUsesPercent(groups);
      var peak = histPeak(grouped, pct);
      var axis = { min: grouped.min, max: grouped.max };
      state.histModel = {
        grouped: grouped,
        pct: pct,
        peak: peak,
        ticks: niceTicks(axis).filter(function (t) { return t >= grouped.min && t <= grouped.max; }),
        digits: spanDigits(axis),
        unit: unitLabel()
      };
      var cols = histColumns(scope);
      var html = '<div class="gd-desc-histgrid cols-' + cols + '" role="list">';
      grouped.panels.forEach(function (panel, gi) {
        var selected = state.groupIndex === gi;
        html += '<div class="gd-desc-histpanel' + (selected ? ' is-on' : '') + (panel.empty ? ' is-empty' : '') +
          '" data-desc-group="' + gi + '" tabindex="0" role="listitem" aria-label="' +
          esc(panel.label + ', n = ' + panel.n) + '" title="' + esc(panel.label) + '">';
        html += '<div class="gd-desc-histhead">' + (selected ? '✓ ' : '') + esc(panel.label) + ' · n = ' + panel.n + '</div>';
        if (panel.empty) {
          html += '<div class="gd-desc-empty">n = 0</div></div>';
          return;
        }
        var meanNote = isFinite(panel.mean) ? ', mean ' + fmt(panel.mean, 3) : '';
        html += '<svg class="gd-desc-histsvg" role="img" aria-label="' +
          esc(panel.label + ' histogram' + meanNote) + '"></svg></div>';
      });
      html += '</div>';
      html += '<div class="gd-desc-histaxis" aria-hidden="true"></div>';
      html += '<div class="gd-desc-axisnote">' + esc(unitLabel()) + '</div>';
      return '<div class="gd-desc-histwrap">' + html + '</div>';
    }

    function histValueX(value, grouped, left, width) {
      if (!(grouped.max > grouped.min)) return left + width / 2;
      var t = (value - grouped.min) / (grouped.max - grouped.min);
      if (t < 0) t = 0;
      if (t > 1) t = 1;
      return left + t * width;
    }

    function drawHistPanel(svg, panel, model) {
      var box = svg.getBoundingClientRect();
      var W = Math.max(160, Math.round(box.width) || svg.clientWidth || 160);
      var H = Math.max(64, Math.round(box.height) || svg.clientHeight || 64);
      var left = 36;
      var right = 8;
      var top = 8;
      var bottom = 6;
      var width = Math.max(40, W - left - right);
      var plotH = Math.max(28, H - top - bottom);
      var grouped = model.grouped;
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.setAttribute('width', String(W));
      svg.setAttribute('height', String(H));
      var html = '';
      grouped.edges.forEach(function (bin, i) {
        var count = panel.counts[i];
        var value = model.pct ? (100 * count / panel.n) : count;
        var h = model.peak ? (value / model.peak) * (plotH - 4) : 0;
        var x = left + i * (width / grouped.bins);
        var w = Math.max(1, width / grouped.bins - 1);
        var pctText = panel.n ? fmt(100 * count / panel.n, 1) + '%' : '—';
        var title = fmt(bin.low, 2) + '–' + fmt(bin.high, 2) + unitSuffix() +
          ' · count ' + count + ' · n = ' + panel.n + ' · ' + pctText;
        html += '<rect class="gd-desc-bar" x="' + x + '" y="' + (top + plotH - h) + '" width="' + w +
          '" height="' + h + '" tabindex="0" data-desc-bin="' + esc(title) + '"><title>' + esc(title) + '</title></rect>';
      });
      html += '<text class="gd-desc-tick" x="4" y="16">' + (model.pct ? fmt(model.peak, 0) + '%' : String(Math.round(model.peak))) + '</text>';
      html += '<text class="gd-desc-tick" x="4" y="' + (top + plotH) + '">0</text>';
      if (isFinite(panel.mean)) {
        var mx = histValueX(panel.mean, grouped, left, width);
        var meanText = 'Mean ' + fmt(panel.mean, 3);
        var labelW = meanText.length * 7.2;
        var placeRight = mx + 6 + labelW <= left + width;
        var lx = placeRight ? mx + 6 : mx - 6;
        var anchor = placeRight ? 'start' : 'end';
        html += '<line class="gd-desc-histmean" x1="' + mx + '" y1="' + top + '" x2="' + mx +
          '" y2="' + (top + plotH) + '"><title>' + esc(meanText + unitSuffix()) + '</title></line>';
        html += '<text class="gd-desc-histmeanlab" x="' + lx + '" y="16" text-anchor="' + anchor + '">' +
          esc(meanText) + '</text>';
      }
      svg.innerHTML = html;
    }

    function layoutHistograms() {
      var model = state.histModel;
      var wrap = document.querySelector('.gd-desc-histwrap');
      if (!model || !wrap) return;
      wrap.querySelectorAll('.gd-desc-histpanel').forEach(function (panelEl, gi) {
        var svg = panelEl.querySelector('.gd-desc-histsvg');
        var panel = model.grouped.panels[gi];
        if (svg && panel && !panel.empty) drawHistPanel(svg, panel, model);
      });
      var axisEl = wrap.querySelector('.gd-desc-histaxis');
      var grid = wrap.querySelector('.gd-desc-histgrid');
      if (!axisEl || !grid) return;
      var W = Math.max(160, Math.round(grid.getBoundingClientRect().width) || 160);
      var H = 22;
      var left = 36;
      var right = 8;
      var width = Math.max(40, W - left - right);
      var axis = '<svg class="gd-desc-histaxis-svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '">';
      model.ticks.forEach(function (t) {
        var x = left + ((t - model.grouped.min) / Math.max(model.grouped.max - model.grouped.min, 1e-9)) * width;
        axis += '<text class="gd-desc-tick" x="' + x + '" y="16" text-anchor="middle">' +
          fmt(t, model.digits) + '</text>';
      });
      axisEl.innerHTML = axis + '</svg>';
    }

    function scheduleHistFit() {
      if (state.mode !== 'histogram') return;
      if (state.histFitRaf) cancelAnimationFrame(state.histFitRaf);
      state.histFitRaf = requestAnimationFrame(function () {
        state.histFitRaf = 0;
        layoutHistograms();
        bindHistPreview();
      });
    }

    function tableStatRows() {
      var short = typeof window !== 'undefined' && window.innerHeight && window.innerHeight < 700;
      if (!short) return STAT_ROWS.slice();
      return STAT_ROWS.filter(function (row) { return row[0] !== 'ciLow' && row[0] !== 'ciHigh'; })
        .reduce(function (rows, row) {
          rows.push(row);
          if (row[0] === 'se') rows.push(['ci', '95% CI']);
          return rows;
        }, []);
    }

    function formatStat(stats, key) {
      if (key === 'n') return String(stats.n);
      if (key === 'ci') {
        if (!isFinite(stats.ciLow) || !isFinite(stats.ciHigh)) return '—';
        return fmt(stats.ciLow, measureDigits()) + ' – ' + fmt(stats.ciHigh, measureDigits());
      }
      if (stats.n === 0 && key !== 'n') return '—';
      return fmt(stats[key], measureDigits());
    }

    function headerHtml(label, twoLine) {
      if (!twoLine) return esc(label);
      var parts = String(label).split(' · ');
      if (parts.length < 2) return esc(label);
      return esc(parts[0]) + '<br>' + esc(parts.slice(1).join(' · '));
    }

    function renderTable(groups, scope, allStats, pack) {
      var cols = [];
      if (!scope || scope.kind === 'overall') {
        cols.push({ label: 'Overall', stats: allStats, index: -1 });
      } else {
        cols.push({ label: 'Overall', stats: allStats, index: -1 });
        groups.forEach(function (g, i) {
          cols.push({
            label: g.label,
            stats: groupStatsOf(g),
            index: i,
            twoLine: scope.kind === 'combinations'
          });
        });
      }
      var html = '<div class="gd-desc-table-wrap"><table class="gd-desc-matrix"><thead><tr>' +
        '<th scope="col">Statistic</th>';
      cols.forEach(function (col) {
        html += '<th scope="col" class="' + (state.groupIndex === col.index && col.index >= 0 ? 'is-on' : '') +
          '"' + (col.index >= 0 ? ' data-desc-group="' + col.index + '" tabindex="0" title="' + esc(col.label) + '"' : '') + '>' +
          (state.groupIndex === col.index && col.index >= 0 ? '✓ ' : '') + headerHtml(col.label, true) + '</th>';
      });
      html += '</tr></thead><tbody>';
      tableStatRows().forEach(function (row) {
        var brk = row[0] === 'ciHigh' || row[0] === 'ci' || row[0] === 'iqr' || row[0] === 'range';
        html += '<tr' + (brk ? ' class="is-break"' : '') + '><th scope="row">' + row[1] + '</th>';
        cols.forEach(function (col) {
          html += '<td class="' + (state.groupIndex === col.index && col.index >= 0 ? 'is-on' : '') + '">' +
            formatStat(col.stats, row[0]) + '</td>';
        });
        html += '</tr>';
      });
      html += '</tbody></table></div>';
      if (pack.rawAvailable) {
        html += '<div class="gd-desc-missing">Missing response ' + fmtCount(pack.missingResponse) +
          ' · Other exclusions ' + fmtCount(pack.otherExclusions) + '</div>';
      }
      html += '<details class="gd-desc-help"><summary>Methods</summary>' +
        '<p>Means are raw descriptive means of the included rows. Quantiles use inclusive linear interpolation, the same rule as shared Descriptives (Excel PERCENTILE.INC / R type 7). Intervals are two-sided 95% t intervals for the mean, using the observed SD / √n and n − 1 degrees of freedom. These intervals are separate from Tukey comparison intervals. Dispersion and inference need n ≥ 2. Skewness needs n ≥ 3. Excess kurtosis needs n ≥ 4. Constant data omit shape measures. Empty cells stay at n = 0. Overall summaries use the included observations, not an unweighted average of cell means.</p></details>';
      return '<div class="gd-desc-matrixwrap">' + html + '</div>';
    }

    function render() {
      var root = document.getElementById(rootId());
      if (!root) return;
      var b = bundle();
      var pack = included();
      var sig = signatureOf(pack);
      if (state.signature && state.signature !== sig) resetSelection();
      state.signature = sig;
      if (!b) {
        root.innerHTML = '<div class="gd-desc-empty">Descriptives appear when the analysis is ready.</div>';
        return;
      }
      var summaryOnly = !pack.rawAvailable && Array.isArray(pack.summaryGroups) && pack.summaryGroups.length;
      if (!pack.rawAvailable && !summaryOnly) {
        root.innerHTML = '<div class="gd-desc-empty">Descriptives use the included rows. Waiting for those rows.</div>';
        return;
      }
      var scopes = scopesOf(b, pack.cases);
      if (!state.scopeId) state.scopeId = defaultScope(b);
      var scope = currentScope(scopes);
      var groups = summaryOnly
        ? (scope && scope.kind === 'overall'
          ? [{ key: 'overall', label: 'All observations', cases: [], summary: pack.summaryAll }]
          : pack.summaryGroups)
        : groupsOf(pack.cases, scope, b);
      if (state.groupIndex >= groups.length) resetSelection();
      if (state.caseId && !pack.cases.some(function (c) { return c.id === state.caseId; })) resetSelection();
      var allStats = pack.rawAvailable
        ? describe(pack.cases.map(function (c) { return c.y; }))
        : (pack.summaryAll || describe([]));
      var picked = selectedCases(groups);
      var groupStats = (state.caseId && picked && picked.length)
        ? describe(picked.map(function (c) { return c.y; }))
        : (state.groupIndex >= 0 && groups[state.groupIndex] ? groupStatsOf(groups[state.groupIndex]) : null);
      var groupLabel = state.caseId
        ? caseCaption(pack.cases.filter(function (c) { return c.id === state.caseId; })[0] || { id: state.caseId, y: NaN })
        : (state.groupIndex >= 0 && groups[state.groupIndex] ? groups[state.groupIndex].label : 'All included observations');
      var axisCases = pack.cases.length ? pack.cases : groups.reduce(function (acc, g) {
        var s = groupStatsOf(g);
        if (isFinite(s.min)) acc.push({ y: s.min });
        if (isFinite(s.max)) acc.push({ y: s.max });
        if (isFinite(s.mean)) acc.push({ y: s.mean });
        return acc;
      }, []);
      var axis = axisRange(axisCases.length ? axisCases : [{ y: 0 }, { y: 1 }]);
      var allValues = pack.cases.map(function (c) { return c.y; });

      var context = host.contextText ? host.contextText(b, pack, scope) : '';
      var scopeHtml = '<nav class="gd-desc-scope" aria-label="Group by"><span>Group by</span>' +
        scopes.map(function (sc) {
          return '<button type="button" class="gd-desc-btn' + (sc.id === scope.id ? ' on' : '') +
            '" data-desc-scope="' + sc.id + '">' + esc(host.factorLabel ? host.factorLabel(sc.label) : sc.label) + '</button>';
        }).join('') +
        (context ? '<span class="gd-desc-context">' + esc(context) + '</span>' : '') +
        '</nav>';

      var modes = '<div class="gd-desc-modes">' +
        ['points', 'histogram', 'table'].map(function (mode) {
          var label = mode === 'points' ? 'Points' : mode === 'histogram' ? 'Histogram' : 'Table';
          return '<button type="button" class="gd-desc-btn' + (state.mode === mode ? ' on' : '') +
            '" data-desc-mode="' + mode + '">' + label + '</button>';
        }).join('');
      if (state.mode === 'points') {
        modes += '<label class="gd-desc-boxlab"><input type="checkbox" data-desc-box="1"' +
          (state.box ? ' checked' : '') + '> Box plot</label>';
      } else if (state.mode === 'histogram') {
        var pctOn = histUsesPercent(groups);
        modes += '<button type="button" class="gd-desc-btn' + (!pctOn ? ' on' : '') + '" data-desc-scale="count">Count</button>';
        modes += '<button type="button" class="gd-desc-btn' + (pctOn ? ' on' : '') + '" data-desc-scale="pct">%</button>';
        modes += '<label class="gd-desc-bins">Bins <input type="range" min="6" max="30" value="' +
          state.bins + '" data-desc-bins="1"><span>' + state.bins + '</span></label>';
      }
      modes += '</div>';

      var plotHtml;
      var pointCases = [];
      if (!pack.cases.length && !summaryOnly) {
        plotHtml = '<div class="gd-desc-empty">No included observations.</div>';
      } else if (state.mode === 'table') {
        plotHtml = renderTable(groups, scope, allStats, pack);
      } else if (state.mode === 'histogram') {
        plotHtml = pack.rawAvailable
          ? renderHistogram(groups, scope, allValues)
          : '<div class="gd-desc-empty">Histograms need the raw included rows.</div>';
      } else {
        var drawn = renderPoints(groups, pack.cases, axis, scope);
        plotHtml = drawn.html;
        pointCases = drawn.cases;
      }

      var info = state.caseId
        ? caseCaption(pack.cases.filter(function (c) { return c.id === state.caseId; })[0] || { id: state.caseId, y: NaN })
        : (state.groupIndex >= 0 && groups[state.groupIndex]
          ? groups[state.groupIndex].label + ' · n=' + groups[state.groupIndex].cases.length
          : 'Select a group or point to inspect it.');

      var tableMode = state.mode === 'table';
      var histMode = state.mode === 'histogram';
      root.innerHTML = scopeHtml +
        '<div class="gd-desc-main' + (tableMode ? ' is-matrix' : '') + (histMode ? ' is-hist' : '') + '"><article class="gd-desc-plot">' + modes +
        '<div class="gd-desc-plotbody' + (groups.length > 8 ? ' is-many' : '') + (histMode ? ' is-hist' : '') + '" id="' + plotId() + '" tabindex="0" role="application" aria-label="Descriptives plot">' +
        plotHtml + '</div>' +
        (tableMode || histMode ? '' : '<footer class="gd-desc-info" id="' + infoId() + '">' + esc(info) + '</footer>') +
        '</article>' +
        (tableMode ? '' : '<aside class="gd-desc-stats" id="' + rootId() + 'Stats">' + renderStats(allStats, groupStats, groupLabel, pack, groups) + '</aside>') +
        '</div>';
      root.setAttribute('data-desc-current-scope', scope.id);
      root.setAttribute('data-desc-mode', state.mode);
      root.setAttribute('data-desc-n', String(pack.cases.length));
      bind(root, groups, pointCases);
      if (typeof state.watchHistPlot === 'function') state.watchHistPlot();
      if (histMode) scheduleHistFit();
    }

    function bind(root, groups, pointCases) {
      root.querySelectorAll('[data-desc-scope]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.scopeId = btn.getAttribute('data-desc-scope');
          state.histScale = null;
          resetSelection();
          render();
        });
      });
      root.querySelectorAll('[data-desc-mode]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.mode = btn.getAttribute('data-desc-mode');
          render();
        });
      });
      var box = root.querySelector('[data-desc-box]');
      if (box) box.addEventListener('change', function () {
        state.box = !!box.checked;
        render();
      });
      var bins = root.querySelector('[data-desc-bins]');
      if (bins) bins.addEventListener('input', function () {
        state.bins = Math.max(6, Math.min(30, parseInt(bins.value, 10) || 12));
        render();
      });
      root.querySelectorAll('[data-desc-scale]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.histScale = btn.getAttribute('data-desc-scale') === 'pct' ? 'pct' : 'count';
          render();
        });
      });
      var allBtn = root.querySelector('[data-desc-all]');
      if (allBtn) allBtn.addEventListener('click', function () {
        resetSelection();
        render();
      });
      root.querySelectorAll('[data-desc-group]').forEach(function (el) {
        el.addEventListener('click', function (ev) {
          if (ev.target && ev.target.getAttribute && ev.target.getAttribute('data-desc-case')) return;
          state.groupIndex = parseInt(el.getAttribute('data-desc-group'), 10);
          state.caseId = null;
          render();
        });
        el.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            state.groupIndex = parseInt(el.getAttribute('data-desc-group'), 10);
            state.caseId = null;
            render();
          }
        });
      });
      bindHistPreview();
      root.querySelectorAll('[data-desc-case]').forEach(function (el) {
        el.addEventListener('mouseenter', function () {
          var id = el.getAttribute('data-desc-case');
          var found = null;
          groups.forEach(function (g) {
            g.cases.forEach(function (c) { if (c.id === id) found = c; });
          });
          var info = document.getElementById(infoId());
          if (info && found) info.textContent = caseCaption(found);
        });
        el.addEventListener('mouseleave', function () {
          var info = document.getElementById(infoId());
          if (!info) return;
          info.textContent = state.caseId
            ? caseCaption(pointCases.filter(function (c) { return c.id === state.caseId; })[0] || { id: state.caseId, y: NaN })
            : (state.groupIndex >= 0 && groups[state.groupIndex]
              ? groups[state.groupIndex].label + ' · n=' + groups[state.groupIndex].cases.length
              : 'Select a group or point to inspect it.');
        });
        el.addEventListener('click', function (ev) {
          ev.stopPropagation();
          state.caseId = el.getAttribute('data-desc-case');
          state.groupIndex = parseInt(el.getAttribute('data-desc-group'), 10);
          render();
        });
      });
      var plot = document.getElementById(plotId());
      if (plot) {
        plot.addEventListener('keydown', function (ev) {
          if (state.mode !== 'points' || !pointCases.length) return;
          if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') {
            ev.preventDefault();
            state.focus = Math.min(pointCases.length - 1, state.focus + 1);
            previewFocus(pointCases);
          } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') {
            ev.preventDefault();
            state.focus = Math.max(0, state.focus - 1);
            previewFocus(pointCases);
          } else if (ev.key === 'Enter') {
            ev.preventDefault();
            var c = pointCases[state.focus];
            if (!c) return;
            state.caseId = c.id;
            groups.forEach(function (g, i) {
              if (g.cases.some(function (x) { return x.id === c.id; })) state.groupIndex = i;
            });
            render();
          } else if (ev.key === 'Escape') {
            ev.preventDefault();
            resetSelection();
            render();
          }
        });
      }
    }

    function bindHistPreview() {
      document.querySelectorAll('[data-desc-bin]').forEach(function (el) {
        if (el.getAttribute('data-desc-bin-bound') === '1') return;
        el.setAttribute('data-desc-bin-bound', '1');
        function showBin() {
          var title = el.getAttribute('data-desc-bin') || '';
          el.setAttribute('aria-label', title);
        }
        el.addEventListener('mouseenter', showBin);
        el.addEventListener('focus', showBin);
      });
    }

    function previewFocus(pointCases) {
      var c = pointCases[state.focus];
      var info = document.getElementById(infoId());
      if (info && c) info.textContent = caseCaption(c);
      var nodes = document.querySelectorAll('[data-desc-case]');
      nodes.forEach(function (n) { n.classList.remove('is-focus'); });
      if (c) {
        var el = document.querySelector('[data-desc-case="' + c.id.replace(/"/g, '') + '"]');
        if (el) el.classList.add('is-focus');
      }
    }

    function clearIfStale() {
      resetSelection();
      state.signature = '';
      render();
    }

    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      var tab = document.getElementById(tabId());
      if (!tab || tab.style.display === 'none') return;
      if (state.groupIndex < 0 && !state.caseId) return;
      resetSelection();
      render();
    });
    window.addEventListener('resize', scheduleHistFit);
    if (typeof ResizeObserver === 'function') {
      var histObserver = new ResizeObserver(function () { scheduleHistFit(); });
      state.watchHistPlot = function () {
        var plot = document.getElementById(plotId());
        if (plot) histObserver.observe(plot);
      };
      state.watchHistPlot();
    }

    return {
      render: render,
      clearIfStale: clearIfStale,
      state: state
    };
  }

  return {
    percentileInc: percentileInc,
    describe: describe,
    histogram: histogram,
    groupedHistograms: groupedHistograms,
    countOnSharedEdges: countOnSharedEdges,
    equalGroupSizes: equalGroupSizes,
    tCritTwoSided: tCritTwoSided,
    collectCases: collectCases,
    detectIdColumn: detectIdColumn,
    scopesFor: scopesFor,
    defaultScopeId: defaultScopeId,
    groupCases: groupCases,
    collisionOffsets: collisionOffsets,
    createWorkspace: createWorkspace
  };
});
