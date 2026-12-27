(function () {
  'use strict';

  var Engine = window.StatisticoGeographicAnalysis;
  var table = null;
  var catalogs = {};
  var topologies = {};
  var corrections = {};
  var rangeMode = 'used';
  var mode = 'single';
  var resultsDialog = null;
  var runGeneration = 0;
  var reviewGeneration = 0;
  var geometryGeneration = {};
  var lastPayload = null;

  function el(id) { return document.getElementById(id); }
  function browserHost() {
    return /(?:^|[?&])(?:demo|browser)=1(?:&|$)/.test(window.location.search || '');
  }
  function geometryUrl(mapId) {
    var file = mapId === 'world' ? 'world.topo.json' : 'us-all.topo.json';
    return '../../dialogs/views/map-charts/mapdata/' + file;
  }
  function fillSelect(select, values, selected, blankLabel) {
    select.textContent = '';
    if (blankLabel) {
      var blank = document.createElement('option');
      blank.value = '';
      blank.textContent = blankLabel;
      select.appendChild(blank);
    }
    values.forEach(function (value) {
      var option = document.createElement('option');
      option.value = value.id != null ? value.id : value;
      option.textContent = value.label != null ? value.label : value;
      select.appendChild(option);
    });
    if (selected != null) select.value = selected;
  }
  function showRangeBadge(text, isError) {
    var badge = el('rangeBadge');
    badge.className = 'range-badge' + (isError ? ' error' : '');
    badge.style.display = 'block';
    el('rangeBadgeText').textContent = text;
  }
  function currentAssignment() {
    var headers = (table && table.headers) || [];
    var assignment = {
      layerId: el('map').value,
      geography: el('geography').value,
      mode: mode,
      statistic: el('statistic').value || 'sum',
      measure: el('measure').value,
      group: el('group').value,
      measureName: el('measure-name').value || 'Calculated measure',
      format: el('measure-format').value || 'number',
      expression: el('expression').value
    };
    if (mode === 'calculated' && !assignment.expression) {
      assignment.expression = Engine.presetExpression(
        el('preset').value,
        Engine.headerId(headers, el('calc-a').value),
        Engine.headerId(headers, el('calc-b').value)
      );
    }
    return assignment;
  }
  function clearCorrections() {
    corrections = {};
  }
  function fillMaps() {
    fillSelect(el('map'), [
      { id: 'us', label: 'US states' },
      { id: 'world', label: 'World countries' }
    ], '', 'Choose layer');
    fillSelect(el('statistic'), Engine.STATISTICS, 'sum');
  }
  function fillColumns() {
    var headers = (table && table.headers) || [];
    fillSelect(el('geography'), headers, el('geography').value || '', 'Choose field');
    var measures = table ? Engine.numericColumns(table, el('geography').value) : [];
    fillSelect(el('measure'), measures, el('measure').value || '', 'Choose numeric field');
    fillSelect(el('calc-a'), measures, el('calc-a').value || '', 'Choose numeric field');
    fillSelect(el('calc-b'), measures, el('calc-b').value || '', 'Choose numeric field');
    var names = mode === 'calculated'
      ? [el('calc-a').value, el('calc-b').value].filter(Boolean)
      : [el('measure').value].filter(Boolean);
    var groups = table ? Engine.groupColumns(table, el('geography').value, names) : [];
    fillSelect(el('group'), groups, el('group').value || '', 'All');
    paintBuilderTokens(measures);
  }
  function paintBuilderTokens(measures) {
    var host = el('builder-tokens');
    host.textContent = '';
    (measures || []).forEach(function (name) {
      Engine.STATISTICS.forEach(function (stat) {
        var button = document.createElement('button');
        button.type = 'button';
        button.textContent = stat.label.toUpperCase() + '(' + name + ')';
        button.addEventListener('click', function () {
          var id = Engine.headerId(table.headers, name);
          var token = (stat.id === 'n' ? 'N' : stat.id.toUpperCase()) + '(' + id + ')';
          el('expression').value += token;
          refreshReview();
        });
        host.appendChild(button);
      });
    });
    ['+', '−', '×', '÷', '(', ')'].forEach(function (symbol) {
      var button = document.createElement('button');
      button.type = 'button';
      button.textContent = symbol;
      button.addEventListener('click', function () {
        var mapped = symbol === '−' ? '-' : symbol === '×' ? '*' : symbol === '÷' ? '/' : symbol;
        el('expression').value += mapped;
        refreshReview();
      });
      host.appendChild(button);
    });
  }
  function applyPreset() {
    if (!table || mode !== 'calculated') return;
    var expression = Engine.presetExpression(
      el('preset').value,
      Engine.headerId(table.headers, el('calc-a').value),
      Engine.headerId(table.headers, el('calc-b').value)
    );
    if (expression) el('expression').value = expression;
    if (el('preset').value === 'margin') {
      el('measure-format').value = 'percentage';
      if (!el('measure-name').value || el('measure-name').value === 'Difference' || el('measure-name').value === 'Ratio') {
        el('measure-name').value = 'Margin';
      }
    } else if (el('preset').value === 'difference') {
      el('measure-format').value = 'number';
      el('measure-name').value = 'Difference';
    } else {
      el('measure-format').value = 'number';
      el('measure-name').value = 'Ratio';
    }
  }
  function paintFormula() {
    var assignment = currentAssignment();
    if (!table) {
      el('formula-live').textContent = 'Choose a numeric measure.';
      return;
    }
    var measure = Engine.validateMeasure(table, assignment);
    if (!measure.ok) {
      el('formula-live').textContent = measure.reason;
      return;
    }
    el('formula-live').textContent = measure.mode === 'single'
      ? ((Engine.STATISTICS.filter(function (item) { return item.id === measure.statistic; })[0] || {}).label || 'Sum') + '(' + assignment.measure + ')'
      : measure.formula + (measure.format === 'percentage' ? ' · %' : '');
  }
  function paintReview(matched) {
    var run = el('run');
    if (!table) {
      el('match-summary').textContent = 'Load a worksheet range first.';
      run.disabled = true;
      el('run-note').textContent = 'Choose one Geography field and one numeric measure.';
      return;
    }
    if (!catalogs.us || !catalogs.world) {
      el('match-summary').textContent = 'The map layer is not loaded.';
      run.disabled = true;
      return;
    }
    if (!el('geography').value) {
      el('match-summary').textContent = 'Choose one Geography field.';
      run.disabled = true;
      return;
    }
    if (!el('map').value) {
      el('match-summary').textContent = 'Choose a map layer.';
      run.disabled = true;
      return;
    }
    if (!matched) {
      el('match-summary').textContent = 'The map layer is not loaded.';
      run.disabled = true;
      return;
    }
    var pct = Engine.formatMatchPercent(matched.counts.matched, matched.total);
    el('match-summary').textContent = (Engine.PRESETS[el('map').value] || {}).label + ' · ' +
      matched.counts.matched + ' of ' + matched.total + ' matched (' + pct + ')';
    var items = Engine.reviewItems(matched);
    var body = el('review-body');
    body.textContent = '';
    items.forEach(function (item) {
      var tr = document.createElement('tr');
      [item.raw || '(blank)', String(item.frequency), item.sourceRows.join(', ')].forEach(function (text) {
        var td = document.createElement('td');
        td.textContent = text;
        tr.appendChild(td);
      });
      var action = document.createElement('td');
      var select = document.createElement('select');
      select.setAttribute('aria-label', 'Map or exclude ' + (item.raw || 'blank'));
      var keep = document.createElement('option');
      keep.value = '';
      keep.textContent = 'Review';
      select.appendChild(keep);
      var exclude = document.createElement('option');
      exclude.value = 'exclude';
      exclude.textContent = 'Exclude';
      select.appendChild(exclude);
      var catalog = catalogs[el('map').value];
      (catalog && catalog.features || []).forEach(function (feature) {
        var option = document.createElement('option');
        option.value = feature.id;
        option.textContent = feature.name;
        select.appendChild(option);
      });
      var scope = Engine.correctionScope(table.address, el('map').value);
      var current = corrections[scope] && corrections[scope][item.key];
      if (current && current.action === 'exclude') select.value = 'exclude';
      if (current && current.action === 'map') select.value = current.areaKey;
      select.addEventListener('change', function () {
        if (!corrections[scope]) corrections[scope] = {};
        if (!select.value) delete corrections[scope][item.key];
        else if (select.value === 'exclude') corrections[scope][item.key] = { action: 'exclude' };
        else corrections[scope][item.key] = { action: 'map', areaKey: select.value };
        refreshReview();
      });
      action.appendChild(select);
      tr.appendChild(action);
      body.appendChild(tr);
    });
    var gate = Engine.canRun(table, currentAssignment(), catalogs[el('map').value], corrections);
    run.disabled = !gate.ok;
    el('run-note').textContent = gate.ok ? 'Ready to run.' : gate.reason;
    paintFormula();
  }
  function loadGeometry(mapId) {
    var preset = Engine.PRESETS[mapId];
    if (!preset) return Promise.resolve(null);
    if (catalogs[mapId] && topologies[mapId]) return Promise.resolve(catalogs[mapId]);
    geometryGeneration[mapId] = (geometryGeneration[mapId] || 0) + 1;
    var generation = geometryGeneration[mapId];
    el('progress').hidden = false;
    el('retry-layer').hidden = true;
    el('run').disabled = true;
    return fetch(geometryUrl(mapId), { credentials: 'omit' }).then(function (response) {
      if (!response.ok) throw new Error('status ' + response.status);
      return response.json();
    }).then(function (topology) {
      if (!Engine.replyIsCurrent(generation, geometryGeneration[mapId])) return null;
      var catalog = Engine.catalogFromTopology(topology, mapId);
      if (!catalog.ok) throw new Error(catalog.message || 'map');
      catalogs[mapId] = catalog;
      topologies[mapId] = topology;
      el('progress').hidden = true;
      return catalog;
    }).catch(function () {
      if (!Engine.replyIsCurrent(generation, geometryGeneration[mapId])) return null;
      el('progress').hidden = true;
      el('retry-layer').hidden = false;
      el('match-summary').textContent = Engine.geometryFailure(preset).message;
      el('run').disabled = true;
      return null;
    });
  }
  function refreshReview() {
    var generation = ++reviewGeneration;
    fillColumns();
    if (mode === 'calculated' && !el('expression').value) applyPreset();
    paintFormula();
    if (!table) {
      paintReview(null);
      return;
    }
    showRangeBadge((table.address || 'Range') + ' · ' + table.rows.length + ' records', false);
    Promise.all([loadGeometry('us'), loadGeometry('world')]).then(function () {
      if (generation !== reviewGeneration) return;
      var suggestion = Engine.suggestRoles(table, catalogs);
      if (!el('geography').value && suggestion.ok) {
        el('geography').value = suggestion.geography;
        fillColumns();
      }
      if (!el('map').value && suggestion.ok) el('map').value = suggestion.layerId;
      if (suggestion.ambiguous && !el('map').value) {
        el('suggest-note').textContent = 'Map layer is tied. Choose the layer before running.';
      } else if (suggestion.ok) {
        el('suggest-note').textContent = 'Suggested ' + Engine.PRESETS[suggestion.layerId].label +
          ' · ' + suggestion.matchedRows + ' matched.';
      } else {
        el('suggest-note').textContent = suggestion.reason || '';
      }
      var catalog = catalogs[el('map').value];
      if (!catalog || !el('geography').value) {
        paintReview(catalog ? { counts: { matched: 0, unknown: 0, blank: 0, ambiguous: 0 }, total: table.rows.length, records: [] } : null);
        if (!el('geography').value) el('match-summary').textContent = 'Choose one Geography field.';
        return;
      }
      paintReview(Engine.matchRows(table, currentAssignment(), catalog, corrections));
    });
  }
  function applyTable(next) {
    table = next;
    lastPayload = null;
    clearCorrections();
    el('geography').value = '';
    el('map').value = '';
    el('measure').value = '';
    el('expression').value = '';
    refreshReview();
  }
  function restoreAssignment(assignment) {
    if (!assignment) return;
    if (assignment.geography) el('geography').value = assignment.geography;
    if (assignment.layerId) el('map').value = assignment.layerId;
    mode = assignment.mode === 'calculated' ? 'calculated' : 'single';
    el('lblSingle').classList.toggle('active', mode === 'single');
    el('lblCalc').classList.toggle('active', mode === 'calculated');
    el('single-fields').hidden = mode !== 'single';
    el('calc-fields').hidden = mode !== 'calculated';
    fillColumns();
    if (assignment.measure) el('measure').value = assignment.measure;
    if (assignment.statistic) el('statistic').value = assignment.statistic;
    if (assignment.expression) el('expression').value = assignment.expression;
    if (assignment.measureName) el('measure-name').value = assignment.measureName;
    if (assignment.format) el('measure-format').value = assignment.format;
    if (assignment.group) el('group').value = assignment.group;
  }
  function resultsUrl() {
    var href = window.location.href;
    var base = href.split('/taskpane/')[0] + '/dialogs/views/geographic-analysis/geographic-analysis.html';
    return base + '?v=' + Date.now();
  }
  function sendRun() {
    if (!resultsDialog || !lastPayload) return;
    try {
      resultsDialog.messageChild(JSON.stringify({ type: 'GEO_ANALYSIS_RUN', payload: lastPayload }));
    } catch (err) {}
  }
  function openResults() {
    var catalog = catalogs[el('map').value];
    var payload = Engine.selectedPayload(table, currentAssignment(), catalog, corrections);
    if (!payload.ok) {
      el('run-note').textContent = payload.reason;
      return;
    }
    lastPayload = payload;
    lastPayload.generation = ++runGeneration;
    lastPayload.assignment = currentAssignment();
    lastPayload.table = {
      address: table.address,
      headers: table.headers.slice(),
      rows: table.rows.map(function (row) { return row.slice(); }),
      source: table.source || 'excel'
    };
    lastPayload.corrections = corrections;
    if (browserHost() || !(window.Office && Office.context && Office.context.ui && Office.context.ui.displayDialogAsync)) {
      try { localStorage.setItem('GEO_ANALYSIS_RUN', JSON.stringify(lastPayload)); } catch (err) {}
      window.open(resultsUrl() + '&run=1', '_blank');
      return;
    }
    Office.context.ui.displayDialogAsync(resultsUrl(), DIALOG_SIZES.RESULTS, function (res) {
      if (res.status !== Office.AsyncResultStatus.Succeeded) {
        el('run-note').textContent = 'Could not open results.';
        return;
      }
      resultsDialog = res.value;
      setTimeout(sendRun, 400);
      setTimeout(sendRun, 1200);
      resultsDialog.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
        var msg;
        try { msg = JSON.parse(arg.message || '{}'); } catch (err) { return; }
        if (msg.action === 'ready' || msg.action === 'requestData') sendRun();
        if (msg.action === 'editInput') {
          try { resultsDialog.close(); } catch (err) {}
          resultsDialog = null;
        }
        if (msg.action === 'close') {
          try { resultsDialog.close(); } catch (err) {}
          resultsDialog = null;
        }
      });
      resultsDialog.addEventHandler(Office.EventType.DialogEventReceived, function () {
        resultsDialog = null;
      });
    });
  }
  function applyRangeData(values, address) {
    if (!values || values.length < 2) {
      showRangeBadge('Need at least 2 rows (header + 1 data row)', true);
      return;
    }
    applyTable({
      source: 'excel',
      address: address || '',
      headers: values[0] || [],
      rows: values.slice(1)
    });
    if (window.StatisticoGlobalRange) StatisticoGlobalRange.save(values, address, rangeMode);
  }
  async function loadNamedRanges() {
    try {
      await Excel.run(async function (ctx) {
        var names = ctx.workbook.names.load('items');
        await ctx.sync();
        var sel = el('namedRangeSelect');
        sel.innerHTML = '<option value="">— Select a named range —</option>';
        names.items.forEach(function (n) {
          var option = document.createElement('option');
          option.value = option.textContent = n.name;
          sel.appendChild(option);
        });
      });
    } catch (err) {}
  }
  async function loadFromNamedRange() {
    var name = el('namedRangeSelect').value;
    if (!name) return;
    showRangeBadge('Loading…', false);
    try {
      await Excel.run(async function (ctx) {
        var rng = ctx.workbook.names.getItem(name).getRange();
        rng.load(['values', 'address']);
        await ctx.sync();
        applyRangeData(rng.values, rng.address);
      });
    } catch (err) {
      showRangeBadge('Could not load: ' + err.message, true);
    }
  }
  async function autoDetectRange() {
    showRangeBadge('Loading…', false);
    try {
      await Excel.run(async function (ctx) {
        var rng = ctx.workbook.worksheets.getActiveWorksheet().getUsedRange();
        rng.load(['values', 'address']);
        await ctx.sync();
        applyRangeData(rng.values, rng.address);
      });
    } catch (err) {
      showRangeBadge('Could not read worksheet range', true);
    }
  }
  async function useSelection() {
    showRangeBadge('Loading…', false);
    try {
      await Excel.run(async function (ctx) {
        var rng = ctx.workbook.getSelectedRange();
        rng.load(['values', 'address']);
        await ctx.sync();
        applyRangeData(rng.values, rng.address);
      });
    } catch (err) {
      showRangeBadge('Could not read selection', true);
    }
  }
  function setRangeMode(next) {
    rangeMode = next;
    el('lblNamed').classList.toggle('active', next === 'named');
    el('lblUsed').classList.toggle('active', next === 'used');
    el('lblSelection').classList.toggle('active', next === 'selection');
    el('namedRangePanel').hidden = next !== 'named';
    if (next === 'used') autoDetectRange();
    else if (next === 'selection') useSelection();
  }
  function setMode(next) {
    mode = next;
    el('lblSingle').classList.toggle('active', next === 'single');
    el('lblCalc').classList.toggle('active', next === 'calculated');
    el('single-fields').hidden = next !== 'single';
    el('calc-fields').hidden = next !== 'calculated';
    if (next === 'calculated') applyPreset();
    refreshReview();
  }
  function boot() {
    fillMaps();
    el('back-btn').addEventListener('click', function () { window.location.href = '../hub.html'; });
    el('lblNamed').addEventListener('click', function () { setRangeMode('named'); });
    el('lblUsed').addEventListener('click', function () { setRangeMode('used'); });
    el('lblSelection').addEventListener('click', function () { setRangeMode('selection'); });
    el('namedRangeSelect').addEventListener('change', loadFromNamedRange);
    el('try-demo').addEventListener('click', function () {
      applyTable(Engine.demoTable());
    });
    el('retry-layer').addEventListener('click', function () {
      catalogs = {};
      topologies = {};
      refreshReview();
    });
    el('review-open').addEventListener('click', function () {
      el('review-panel').hidden = !el('review-panel').hidden;
    });
    el('lblSingle').addEventListener('click', function () { setMode('single'); });
    el('lblCalc').addEventListener('click', function () { setMode('calculated'); });
    ['map', 'geography', 'measure', 'statistic', 'group', 'calc-a', 'calc-b', 'preset', 'measure-format'].forEach(function (id) {
      el(id).addEventListener('change', function () {
        if (id === 'map' || id === 'geography') clearCorrections();
        if (id === 'geography') {
          el('measure').value = '';
          el('calc-a').value = '';
          el('calc-b').value = '';
        }
        if (id === 'preset' || id === 'calc-a' || id === 'calc-b') applyPreset();
        refreshReview();
      });
    });
    el('expression').addEventListener('input', refreshReview);
    el('measure-name').addEventListener('input', paintFormula);
    el('run').addEventListener('click', openResults);
    if (browserHost()) {
      applyTable(Engine.demoTable());
      return;
    }
    if (typeof Office !== 'undefined' && Office.onReady) {
      Office.onReady(function (info) {
        if (info.host === Office.HostType.Excel) {
          loadNamedRanges();
          var stored = window.StatisticoGlobalRange && StatisticoGlobalRange.load();
          if (stored && stored.values && stored.values.length >= 2) applyRangeData(stored.values, stored.address);
          else autoDetectRange();
        }
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
