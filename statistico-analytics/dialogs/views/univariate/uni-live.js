/* Live univariate controls: Excel row linking, split-by, density peaks, location explorer. */
(function (global) {
  'use strict';

  var M = function () { return global.UniLiveMath; };
  var SPLIT_KEY = 'statistico.uni.splitBy';
  var state = {
    meta: null,
    points: [],
    splitIndex: '',
    trimPct: 0,
    edgeMode: 'winsor',
    metricMode: 'parametric',
    onSplit: null,
    activePeak: null,
    selectTimer: null
  };

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/"/g, '&quot;');
  }

  function toast(message) {
    var el = document.getElementById('uniLiveToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'uniLiveToast';
      el.className = 'uni-live-toast';
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('is-on');
    clearTimeout(el._timer);
    el._timer = setTimeout(function () { el.classList.remove('is-on'); }, 2400);
  }

  function post(message) {
    try {
      if (global.Office && Office.context && Office.context.ui && typeof Office.context.ui.messageParent === 'function') {
        Office.context.ui.messageParent(JSON.stringify(message));
        return true;
      }
    } catch (_e) {}
    return false;
  }

  function parseAddress(address) {
    var text = String(address || '');
    var sheet = null;
    var cell = text;
    var bang = text.lastIndexOf('!');
    if (bang >= 0) {
      sheet = text.slice(0, bang).replace(/^'/, '').replace(/'$/, '').replace(/''/g, "'");
      cell = text.slice(bang + 1);
    }
    var match = cell.match(/\$?([A-Za-z]+)\$?(\d+)/);
    if (!match) return { sheet: sheet, startRow: 1, startCol: 0 };
    var letters = match[1].toUpperCase();
    var col = 0;
    for (var i = 0; i < letters.length; i++) col = col * 26 + (letters.charCodeAt(i) - 64);
    return { sheet: sheet, startRow: parseInt(match[2], 10), startCol: col - 1 };
  }

  function rowsEqual(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  function analysisValue(raw, meta) {
    var t = (meta && meta.transform) || 'none';
    if (t === 'ln') return raw > 0 ? Math.log(raw) : null;
    if (t === 'log10') return raw > 0 ? Math.log10(raw) : null;
    if (t === 'sqrt') return raw >= 0 ? Math.sqrt(raw) : null;
    if (t === 'square') return raw * raw;
    if (t === 'reciprocal') return raw !== 0 ? 1 / raw : null;
    return raw;
  }

  function bind(meta) {
    state.meta = meta || {};
    var all = state.meta.sourceRowsAll || state.meta.sourceRows || [];
    var rows = state.meta.sourceRows || all;
    var col = state.meta.columnIndex != null ? Number(state.meta.columnIndex) : 0;
    var addr = parseAddress(state.meta.dataSource);
    var cursor = 0;
    var trim = state.meta.trim || { min: 0, max: 100 };
    var numeric = [];
    rows.forEach(function (row) {
      var raw = parseFloat(row && row[col]);
      if (isFinite(raw)) numeric.push(raw);
    });
    var lo = -Infinity;
    var hi = Infinity;
    if (numeric.length && (trim.min > 0 || trim.max < 100)) {
      var sorted = numeric.slice().sort(function (a, b) { return a - b; });
      lo = sorted[Math.floor((sorted.length - 1) * trim.min / 100)];
      hi = sorted[Math.floor((sorted.length - 1) * trim.max / 100)];
    }
    state.points = [];
    rows.forEach(function (row) {
      var found = -1;
      for (var j = cursor; j < all.length; j++) {
        if (rowsEqual(row, all[j])) { found = j; break; }
      }
      if (found < 0) found = cursor < all.length ? cursor : state.points.length;
      cursor = found + 1;
      var raw = parseFloat(row && row[col]);
      if (!isFinite(raw) || raw < lo || raw > hi) return;
      var value = analysisValue(raw, state.meta);
      if (!isFinite(value)) return;
      state.points.push({
        value: value,
        raw: raw,
        row: row,
        excelRow: addr.startRow + 1 + found,
        group: ''
      });
    });
    if (!state.points.length && state.meta.values && state.meta.values.length) {
      state.meta.values.forEach(function (v, i) {
        var raw = parseFloat(v);
        if (!isFinite(raw)) return;
        var value = analysisValue(raw, state.meta);
        if (!isFinite(value)) return;
        state.points.push({ value: value, raw: raw, row: null, excelRow: addr.startRow + 1 + i, group: '' });
      });
    }
    state.splitIndex = '';
    try { sessionStorage.removeItem(SPLIT_KEY); } catch (_e) {}
    applyGroups();
  }

  function candidateColumns() {
    var meta = state.meta || {};
    var headers = meta.sourceHeaders || [];
    var rows = meta.sourceRows || meta.sourceRowsAll || [];
    var valueCol = meta.columnIndex != null ? Number(meta.columnIndex) : 0;
    var out = [];
    headers.forEach(function (header, index) {
      if (index === valueCol) return;
      var seen = {};
      var n = 0;
      rows.forEach(function (row) {
        var key = row && row[index] != null ? String(row[index]).trim() : '';
        if (!key || seen[key]) return;
        seen[key] = true;
        n++;
      });
      if (n >= 2 && n <= 12) out.push({ index: index, label: header || ('Column ' + (index + 1)), levels: n });
    });
    return out;
  }

  function fillSplitSelect() {
    var sel = document.getElementById('uniSplitBy');
    if (!sel) return;
    var options = candidateColumns();
    var current = String(state.splitIndex || '');
    var html = '<option value="">None</option>';
    options.forEach(function (opt) {
      html += '<option value="' + opt.index + '">' + esc(opt.label) + '</option>';
    });
    sel.innerHTML = html;
    var known = options.some(function (opt) { return String(opt.index) === current; });
    sel.value = known ? current : '';
    state.splitIndex = sel.value;
    applyGroups();
  }

  function applyGroups() {
    var index = state.splitIndex === '' || state.splitIndex == null ? null : Number(state.splitIndex);
    state.points.forEach(function (point) {
      if (index == null || !isFinite(index) || !point.row) {
        point.group = '';
        return;
      }
      var label = point.row[index];
      point.group = label == null || String(label).trim() === '' ? '' : String(label);
    });
  }

  function groups() {
    if (state.splitIndex === '' || state.splitIndex == null) return [];
    var map = {};
    var order = [];
    state.points.forEach(function (point) {
      var name = point.group || '(blank)';
      if (!map[name]) {
        map[name] = [];
        order.push(name);
      }
      map[name].push(point);
    });
    return order.map(function (name) {
      return { name: name, points: map[name], values: map[name].map(function (p) { return p.value; }) };
    }).filter(function (g) { return g.values.length >= 2; });
  }

  function groupedActive() {
    return groups().length >= 2;
  }

  function onSplitChange(value) {
    state.splitIndex = value == null ? '' : String(value);
    try { sessionStorage.setItem(SPLIT_KEY, state.splitIndex); } catch (_e) {}
    applyGroups();
    var pill = document.getElementById('uniGroupPill');
    if (pill) pill.innerHTML = groupedActive() ? groupTestHtml() : '';
    if (typeof state.onSplit === 'function') state.onSplit(state.splitIndex);
  }

  function fmtMeasure(value) {
    if (window.StatisticoUniDecimals) return StatisticoUniDecimals.number(value, 'measurement');
    return Number(value).toFixed(2);
  }

  function fmtP(p) {
    if (window.StatisticoUniDecimals) return StatisticoUniDecimals.pValue(p, 0.05);
    if (!isFinite(p)) return '—';
    if (p < 0.001) return '< 0.001';
    return p.toFixed(3);
  }

  function groupTestHtml() {
    var gs = groups();
    if (gs.length < 2) return '';
    var samples = gs.map(function (g) { return g.values; });
    var lev = M().levene(samples);
    var anova = M().oneWayAnova(samples);
    var kw = M().kruskalWallis(samples);
    var levOk = isFinite(lev.pValue) && lev.pValue >= 0.05;
    return '<span class="uni-live-pill ' + (levOk ? 'is-ok' : 'is-warn') + '">Levene p = ' + fmtP(lev.pValue) + '</span>'
      + '<span class="uni-live-pill ' + (anova.pValue < 0.05 ? 'is-warn' : 'is-ok') + '">ANOVA p = ' + fmtP(anova.pValue) + '</span>'
      + '<span class="uni-live-pill ' + (kw.pValue < 0.05 ? 'is-warn' : 'is-ok') + '">Kruskal–Wallis p = ' + fmtP(kw.pValue) + '</span>';
  }

  function selectExcelRows(points, announce) {
    var rows = [];
    var seen = {};
    (points || []).forEach(function (point) {
      if (!point || !point.excelRow || seen[point.excelRow]) return;
      seen[point.excelRow] = true;
      rows.push(point.excelRow);
    });
    if (!rows.length) return;
    var addr = parseAddress(state.meta && state.meta.dataSource);
    var column = addr.startCol + ((state.meta && state.meta.columnIndex) || 0);
    clearTimeout(state.selectTimer);
    state.selectTimer = setTimeout(function () {
      var sent = post({
        action: 'selectRows',
        rows: rows.slice(0, 200),
        column: column,
        sheet: addr.sheet
      });
      if (!sent && announce) toast('Row highlight is sent when this view runs inside Excel.');
      else if (sent && announce) toast(rows.length + ' worksheet rows selected.');
    }, 280);
  }

  function transformColumnName(column, mode, lambda) {
    var name = column || 'Value';
    if (mode === 'log') return name + ' (ln)';
    if (mode === 'sqrt') return name + ' (square root)';
    if (mode === 'boxcox') return name + ' (Box-Cox λ=' + Number(lambda).toFixed(2) + ')';
    return name;
  }

  function transformedCell(raw, mode, lambda, kind) {
    if (raw == null || !isFinite(raw)) return '';
    var z = mode ? M().applyFamily(raw, mode, lambda) : M().transformSeries([raw], lambda, kind)[0];
    return z == null || !isFinite(z) ? '' : z;
  }

  function transformedPlan(spec) {
    var meta = state.meta || {};
    var rows = meta.sourceRows || meta.sourceRowsAll || [];
    var col = meta.columnIndex != null ? Number(meta.columnIndex) : 0;
    var raws = [];
    rows.forEach(function (row) {
      var v = parseFloat(row && row[col]);
      raws.push(isFinite(v) ? v : null);
    });
    var finite = raws.filter(function (v) { return v != null; });
    if (!finite.length && state.points.length) {
      state.points.forEach(function (point) {
        if (isFinite(point.raw)) finite.push(point.raw);
      });
    }
    var mode = spec && spec.mode ? spec.mode : '';
    var lambda = typeof spec === 'number' ? spec : Number(spec && spec.lambda);
    if (!isFinite(lambda)) lambda = 1;
    var kind = mode || M().transformKind(finite);
    if (!mode || mode === 'original') {
      return { ok: false, reason: 'Choose Log, Square root, or Box–Cox before copying the column.' };
    }
    if (mode === 'log' || mode === 'sqrt' || mode === 'boxcox') {
      var block = M().familyBlock(finite, mode);
      if (block) return { ok: false, reason: block };
    }
    var addr = parseAddress(meta.dataSource);
    var cells = [];
    if (rows.length) {
      rows.forEach(function (row, i) {
        var raw = parseFloat(row && row[col]);
        cells.push({ row: addr.startRow + 1 + i, value: transformedCell(isFinite(raw) ? raw : null, mode, lambda, kind) });
      });
    } else {
      state.points.forEach(function (point) {
        cells.push({ row: point.excelRow, value: transformedCell(point.raw, mode, lambda, kind) });
      });
    }
    if (!cells.length) return { ok: false, reason: 'There are no values to copy.' };
    return {
      ok: true,
      mode: mode,
      lambda: lambda,
      cells: cells,
      header: transformColumnName(meta.column, mode, lambda),
      addr: addr,
      rows: rows,
      col: col,
      meta: meta
    };
  }

  function transformedColumnText(spec) {
    var plan = transformedPlan(spec);
    if (!plan.ok) return plan;
    var lines = [plan.header];
    plan.cells.forEach(function (cell) {
      lines.push(cell.value === '' || cell.value == null ? '' : String(cell.value));
    });
    return { ok: true, header: plan.header, text: lines.join('\r\n'), count: plan.cells.length };
  }

  function writeTransformed(spec) {
    var plan = transformedPlan(spec);
    if (!plan.ok) {
      toast(plan.reason.replace('before copying the column.', 'before exporting.').replace('There are no values to copy.', 'There are no values to export.'));
      return false;
    }
    var headers = plan.meta.sourceHeaders || [];
    var width = headers.length;
    if (!width && plan.rows[0]) width = plan.rows[0].length;
    var targetCol = plan.addr.startCol + (width > plan.col ? width : plan.col + 1);
    var firstRow = Math.min.apply(null, plan.cells.map(function (cell) { return cell.row; }));
    var sent = post({
      action: 'writeTransformedColumn',
      header: plan.header,
      column: targetCol,
      headerRow: firstRow > 1 ? firstRow - 1 : 0,
      sheet: plan.addr.sheet,
      cells: plan.cells
    });
    if (!sent) toast('Export writes the next worksheet column when this view runs inside Excel.');
    else toast('Writing ' + plan.header + ' into the next empty column.');
    return sent;
  }

  function distributionExtras(values, min, max, numBins, binWidth, coordMode) {
    var math = M();
    var grid = math.kde(values, 1, 72);
    var span = (max - min) || 1;
    var toCat = coordMode === 'value'
      ? function (x) { return x; }
      : function (x) { return ((x - min) / span) * (numBins - 1); };
    var scale = values.length * binWidth;
    var peaks = math.findPeaks(grid).filter(function (peak) { return peak.x >= min && peak.x <= max; });
    function onPeakClick() {
      var custom = this.custom || this.options.custom || {};
      state.activePeak = custom;
      selectInterval(custom.lo, custom.hi);
      setTimeout(function () {
        if (typeof global.createHistogram === 'function') global.createHistogram();
      }, 0);
    }
    function peakSeries(name, rows, marker, color) {
      if (!rows.length) return null;
      return {
        name: name,
        type: 'scatter',
        data: rows,
        marker: marker,
        color: color,
        cursor: 'pointer',
        zIndex: 6,
        point: { events: { click: onPeakClick } }
      };
    }
    var primary = [];
    var secondary = [];
    peaks.forEach(function (peak) {
      var isSecondary = !!(peak.secondary && peak.separated);
      var point = {
        x: toCat(peak.x),
        y: peak.y * scale,
        custom: { lo: peak.lo, hi: peak.hi, at: peak.x, secondary: isSecondary }
      };
      (isSecondary ? secondary : primary).push(point);
    });
    var series = [];
    var main = peakSeries('Mode', primary, { radius: 6, symbol: 'circle', lineWidth: 1, lineColor: '#fff7ed' }, 'rgba(255,165,120,1)');
    var extra = peakSeries('Secondary peak', secondary, { radius: 7, symbol: 'diamond', lineWidth: 1, lineColor: '#fff7ed' }, 'rgba(251, 191, 36, 1)');
    if (main) series.push(main);
    if (extra) series.push(extra);
    var bands = [];
    if (state.activePeak) {
      bands.push({
        from: toCat(state.activePeak.lo),
        to: toCat(state.activePeak.hi),
        color: 'rgba(255,165,120,0.14)'
      });
    }
    return { series: series, bands: bands, peaks: peaks };
  }

  function selectInterval(lo, hi) {
    var hits = state.points.filter(function (point) { return point.value >= lo && point.value <= hi; });
    selectExcelRows(hits, true);
  }

  function destroyChart(el) {
    if (!el || !global.Highcharts) return;
    Highcharts.charts.forEach(function (chart) {
      if (chart && chart.renderTo === el) {
        try { chart.destroy(); } catch (_e) {}
      }
    });
    el.innerHTML = '';
  }

  function svgEl(name, attrs) {
    var node = document.createElementNS('http://www.w3.org/2000/svg', name);
    Object.keys(attrs || {}).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    return node;
  }

  function renderGroupedDistribution(container) {
    var el = typeof container === 'string' ? document.getElementById(container) : container;
    if (!el) return;
    destroyChart(el);
    var gs = groups();
    var pill = document.getElementById('uniGroupPill');
    if (pill) pill.innerHTML = groupTestHtml();
    var width = Math.max(320, el.clientWidth || 640);
    var height = Math.max(280, el.clientHeight || 420);
    var svg = svgEl('svg', { viewBox: '0 0 ' + width + ' ' + height, class: 'uni-live-svg', role: 'img' });
    svg.appendChild(svgEl('text', { x: 16, y: 22, class: 'uni-live-svg-title' })).textContent = 'Ridgeline · ' + (state.meta && state.meta.column ? state.meta.column : 'Distribution');
    var all = [];
    gs.forEach(function (g) { all = all.concat(g.values); });
    var min = Math.min.apply(null, all);
    var max = Math.max.apply(null, all);
    var padL = 108;
    var padR = 16;
    var top = 36;
    var rowH = (height - top - 16) / gs.length;
    gs.forEach(function (g, idx) {
      var grid = M().kde(g.values, 1, 48);
      var maxY = Math.max.apply(null, grid.ys) || 1;
      var base = top + (idx + 1) * rowH - 8;
      var d = '';
      grid.xs.forEach(function (x, i) {
        var px = padL + ((x - min) / ((max - min) || 1)) * (width - padL - padR);
        var py = base - (grid.ys[i] / maxY) * (rowH - 18);
        d += (i ? 'L' : 'M') + px.toFixed(1) + ' ' + py.toFixed(1) + ' ';
      });
      var path = svgEl('path', { d: d + 'L' + (width - padR) + ' ' + base + ' L' + padL + ' ' + base + ' Z', class: 'uni-live-ridge' });
      path.style.opacity = String(0.55 + 0.45 * (1 - idx / gs.length));
      path.addEventListener('click', function () { selectExcelRows(g.points, true); });
      svg.appendChild(path);
      svg.appendChild(svgEl('path', { d: d, class: 'uni-live-ridge-line' }));
      var label = svgEl('text', { x: 12, y: base - 6, class: 'uni-live-svg-label' });
      label.textContent = g.name + '  n=' + g.values.length;
      svg.appendChild(label);
    });
    el.appendChild(svg);
  }

  function locationAdjusted(points) {
    var values = points.map(function (p) { return p.value; });
    var p = (state.trimPct || 0) / 100;
    var mask = M().trimMask(values, p);
    if (state.edgeMode === 'trim') {
      var kept = points.filter(function (_point, i) { return !mask[i]; });
      return { kept: kept, flagged: points.filter(function (_point, i) { return mask[i]; }), values: kept.map(function (pt) { return pt.value; }) };
    }
    var wins = M().winsorize(values, p);
    return {
      kept: points,
      flagged: points.filter(function (_point, i) { return mask[i]; }),
      values: wins
    };
  }

  function paintLocation(containerId) {
    var el = document.getElementById(containerId);
    if (!el) return [];
    destroyChart(el);
    var pill = document.getElementById('uniGroupPill');
    if (pill) pill.innerHTML = groupedActive() ? groupTestHtml() : '';
    var packs = groupedActive()
      ? groups()
      : [{ name: (state.meta && state.meta.column) || 'Series', points: state.points, values: state.points.map(function (p) { return p.value; }) }];
    var width = Math.max(320, el.clientWidth || 720);
    var height = Math.max(220, el.clientHeight || 320);
    var svg = svgEl('svg', { viewBox: '0 0 ' + width + ' ' + height, class: 'uni-live-svg', role: 'img' });
    var allVals = [];
    packs.forEach(function (pack) {
      locationAdjusted(pack.points).values.forEach(function (v) { allVals.push(v); });
      pack.points.forEach(function (point) { allVals.push(point.value); });
    });
    if (!allVals.length) return [];
    var min = Math.min.apply(null, allVals);
    var max = Math.max.apply(null, allVals);
    var span = (max - min) || 1;
    var padL = 28;
    var padR = 16;
    var gap = (width - padL - padR) / packs.length;
    var analysisValues = [];
    packs.forEach(function (pack, idx) {
      var adj = locationAdjusted(pack.points);
      analysisValues = analysisValues.concat(adj.values);
      var stats = M().sampleMoments(adj.values.length ? adj.values : pack.values);
      var left = padL + gap * idx + 12;
      var right = padL + gap * (idx + 1) - 12;
      var cx = (left + right) / 2;
      var xOf = function (v) { return left + ((v - min) / span) * (right - left); };
      var grid = M().kde(adj.values.length ? adj.values : pack.values, 1, 40);
      var maxD = Math.max.apply(null, grid.ys) || 1;
      var d = '';
      grid.xs.forEach(function (x, i) {
        var px = xOf(x);
        var py = 36 + (1 - grid.ys[i] / maxD) * (height * 0.42);
        d += (i ? 'L' : 'M') + px.toFixed(1) + ' ' + py.toFixed(1) + ' ';
      });
      if (packs.length === 1) svg.appendChild(svgEl('path', { d: d, class: 'uni-live-ridge-line' }));
      [stats.q1, stats.median, stats.q3].forEach(function (v, k) {
        svg.appendChild(svgEl('line', {
          x1: xOf(v), y1: height * 0.5, x2: xOf(v), y2: height * 0.62,
          class: k === 1 ? 'uni-live-median' : 'uni-live-box'
        }));
      });
      svg.appendChild(svgEl('line', {
        x1: xOf(stats.q1), y1: height * 0.56, x2: xOf(stats.q3), y2: height * 0.56,
        class: 'uni-live-box', 'stroke-width': 10
      }));
      svg.appendChild(svgEl('line', {
        x1: xOf(stats.mean), y1: 28, x2: xOf(stats.mean), y2: height - 28,
        class: 'uni-live-mean'
      }));
      svg.appendChild(svgEl('line', {
        x1: xOf(stats.median), y1: 28, x2: xOf(stats.median), y2: height - 28,
        class: 'uni-live-median'
      }));
      var flagged = {};
      adj.flagged.forEach(function (point) { flagged[point.excelRow] = true; });
      var step = pack.points.length > 900 ? Math.ceil(pack.points.length / 900) : 1;
      pack.points.forEach(function (point, i) {
        if (i % step) return;
        var dot = svgEl('circle', {
          cx: xOf(point.value) + ((i % 7) - 3) * 0.6,
          cy: height * 0.74 + ((i * 17) % 26),
          r: flagged[point.excelRow] ? 3.2 : 2.2,
          class: flagged[point.excelRow] ? 'uni-live-dot is-flagged' : 'uni-live-dot'
        });
        dot.addEventListener('click', function () { selectExcelRows([point], true); });
        svg.appendChild(dot);
      });
      var caption = svgEl('text', { x: cx, y: height - 8, 'text-anchor': 'middle', class: 'uni-live-svg-label' });
      var metric = state.metricMode === 'robust'
        ? ('Median ' + fmtMeasure(stats.median) + ' · IQR ' + fmtMeasure(stats.iqr) + ' · MAD ' + fmtMeasure(stats.mad))
        : ('Mean ' + fmtMeasure(stats.mean) + ' · SD ' + fmtMeasure(stats.sd));
      caption.textContent = (packs.length > 1 ? pack.name + ' · ' : '') + metric;
      svg.appendChild(caption);
    });
    el.appendChild(svg);
    if (state.trimPct > 0) {
      var flagged = [];
      packs.forEach(function (pack) { flagged = flagged.concat(locationAdjusted(pack.points).flagged); });
      selectExcelRows(flagged);
    }
    var read = document.getElementById('uniLocationReadout');
    if (read && packs.length === 1) {
      var full = M().sampleMoments(analysisValues);
      read.textContent = state.metricMode === 'robust'
        ? ('Median ' + fmtMeasure(full.median) + '   IQR ' + fmtMeasure(full.iqr) + '   MAD ' + fmtMeasure(full.mad))
        : ('Mean ' + fmtMeasure(full.mean) + '   SD ' + fmtMeasure(full.sd));
    }
    return analysisValues;
  }

  function setTrim(pct, mode) {
    state.trimPct = Math.max(0, Math.min(25, Number(pct) || 0));
    if (mode) state.edgeMode = mode;
    var label = document.getElementById('uniTrimValue');
    if (label) label.textContent = state.trimPct + '%';
  }

  function setMetric(mode) {
    state.metricMode = mode === 'robust' ? 'robust' : 'parametric';
  }

  function demoFrame(kind) {
    var values = [];
    var groups = [];
    if (kind === 'skew') {
      for (var i = 0; i < 280; i++) {
        var z = Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * Math.cos(2 * Math.PI * Math.random());
        values.push(Math.exp(3.4 + z * 0.55));
        groups.push(i % 2 ? 'A' : 'B');
      }
    } else {
      for (var d = 0; d < 160; d++) {
        var z1 = Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * Math.cos(2 * Math.PI * Math.random());
        values.push(140 + z1 * 14);
        groups.push('Domestic');
      }
      for (var m = 0; m < 120; m++) {
        var z2 = Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * Math.cos(2 * Math.PI * Math.random());
        values.push(250 + z2 * 16);
        groups.push('Imported');
      }
      values.push(42, 390);
      groups.push('Domestic', 'Imported');
    }
    return {
      values: values.map(function (v) { return Math.round(v * 10) / 10; }),
      column: kind === 'skew' ? 'Cycle time' : 'Horsepower',
      n: values.length,
      columnIndex: 0,
      sourceHeaders: [kind === 'skew' ? 'Cycle time' : 'Horsepower', 'Origin'],
      sourceRows: values.map(function (v, i) { return [Math.round(v * 10) / 10, groups[i]]; }),
      dataSource: 'Demo sample (local browser test)'
    };
  }

  global.UniLive = {
    bind: bind,
    fillSplitSelect: fillSplitSelect,
    onSplitChange: onSplitChange,
    onSplit: function (fn) { state.onSplit = fn; },
    groupedActive: groupedActive,
    groupTestHtml: groupTestHtml,
    distributionExtras: distributionExtras,
    renderGroupedDistribution: renderGroupedDistribution,
    paintLocation: paintLocation,
    setTrim: setTrim,
    setMetric: setMetric,
    writeTransformed: writeTransformed,
    transformedColumnText: transformedColumnText,
    transformColumnName: transformColumnName,
    selectExcelRows: selectExcelRows,
    demoFrame: demoFrame,
    state: state
  };

  document.addEventListener('change', function (event) {
    if (event.target && event.target.id === 'uniSplitBy') onSplitChange(event.target.value);
  });
})(typeof window !== 'undefined' ? window : globalThis);
