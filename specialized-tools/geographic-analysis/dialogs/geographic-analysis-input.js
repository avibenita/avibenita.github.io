(function () {
  'use strict';

  var Engine = window.StatisticoGeographicAnalysis;
  var table = null;
  var catalogs = {};
  var topologies = {};
  var corrections = {};
  var mode = 'single';
  var reviewGeneration = 0;
  var geometryGeneration = {};
  var pendingRestore = null;

  function el(id) { return document.getElementById(id); }
  function post(message) {
    try {
      if (window.Office && Office.context && Office.context.ui && Office.context.ui.messageParent) {
        Office.context.ui.messageParent(JSON.stringify(message));
      }
    } catch (err) {}
  }
  function browserHost() {
    if (/(?:^|[?&])(?:demo|browser)=1(?:&|$)/.test(window.location.search || '')) return true;
    try {
      return !(window.Office && Office.context && Office.context.host && Office.context.ui && Office.context.ui.messageParent);
    } catch (err) {
      return true;
    }
  }
  function geometryUrl(mapId) {
    var file = mapId === 'world' ? 'world.topo.json' : 'us-all.topo.json';
    return '../../map-charts/dialogs/mapdata/' + file;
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
  function showMain() {
    el('loadingSpinner').style.display = 'none';
    el('mainContent').hidden = false;
    el('mainContent').style.display = 'flex';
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
        button.className = 'cfg-btn';
        button.textContent = (stat.id === 'n' ? 'N' : stat.label.toUpperCase()) + '(' + name + ')';
        button.addEventListener('click', function () {
          var id = Engine.headerId(table.headers, name);
          el('expression').value += (stat.id === 'n' ? 'N' : stat.id.toUpperCase()) + '(' + id + ')';
          refreshReview();
        });
        host.appendChild(button);
      });
    });
    ['+', '−', '×', '÷', '(', ')'].forEach(function (symbol) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'cfg-btn';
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
    if (!table) {
      el('formula-live').textContent = 'Choose a numeric measure.';
      return;
    }
    var measure = Engine.validateMeasure(table, currentAssignment());
    if (!measure.ok) {
      el('formula-live').textContent = measure.reason;
      return;
    }
    el('formula-live').textContent = measure.mode === 'single'
      ? ((Engine.STATISTICS.filter(function (item) { return item.id === measure.statistic; })[0] || {}).label || 'Sum') + '(' + currentAssignment().measure + ')'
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
  function restoreAssignment(assignment) {
    if (!assignment) return;
    if (assignment.geography) el('geography').value = assignment.geography;
    if (assignment.layerId) el('map').value = assignment.layerId;
    mode = assignment.mode === 'calculated' ? 'calculated' : 'single';
    el('mode-single').classList.toggle('active', mode === 'single');
    el('mode-calc').classList.toggle('active', mode === 'calculated');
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
  function refreshReview() {
    var generation = ++reviewGeneration;
    fillColumns();
    if (mode === 'calculated' && !el('expression').value) applyPreset();
    paintFormula();
    if (!table) {
      paintReview(null);
      return;
    }
    el('range-summary').textContent = (table.address || 'Range') + ' · ' + table.rows.length + ' records';
    el('metaBadge').textContent = table.rows.length + ' rows';
    Promise.all([loadGeometry('us'), loadGeometry('world')]).then(function () {
      if (generation !== reviewGeneration) return;
      if (pendingRestore) {
        restoreAssignment(pendingRestore.assignment);
        if (pendingRestore.corrections) corrections = pendingRestore.corrections;
        pendingRestore = null;
      }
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
  function applyTable(next, restore) {
    table = next;
    pendingRestore = restore || null;
    if (!restore) {
      corrections = {};
      el('geography').value = '';
      el('map').value = '';
      el('measure').value = '';
      el('expression').value = '';
    }
    showMain();
    refreshReview();
  }
  function runAnalysis() {
    var catalog = catalogs[el('map').value];
    var assignment = currentAssignment();
    var payload = Engine.selectedPayload(table, assignment, catalog, corrections);
    if (!payload.ok) {
      el('run-note').textContent = payload.reason;
      return;
    }
    payload.assignment = assignment;
    payload.table = {
      address: table.address,
      headers: table.headers.slice(),
      rows: table.rows.map(function (row) { return row.slice(); }),
      source: table.source || 'excel'
    };
    payload.corrections = corrections;
    if (browserHost()) {
      try { localStorage.setItem('GEO_ANALYSIS_RUN', JSON.stringify(payload)); } catch (err) {}
      window.open('geographic-analysis.html?run=1&v=' + Date.now(), '_blank');
      return;
    }
    post({ action: 'geoAnalysisModel', payload: payload });
  }
  function onParentMessage(arg) {
    var message;
    try { message = JSON.parse(arg.message || '{}'); } catch (err) { return; }
    if (message.type === 'INPUT_RANGE_READY' || message.type === 'NAMED_RANGES') {
      if (message.type === 'INPUT_RANGE_READY') post({ action: 'requestData' });
      return;
    }
    if (message.type === 'GEO_ANALYSIS_DATA') {
      var payload = message.payload || {};
      if (payload.source === 'demo' && payload.headers && payload.rows) {
        applyTable({
          source: 'demo',
          address: payload.address || Engine.demoTable().address,
          headers: payload.headers,
          rows: payload.rows
        }, payload.assignment ? { assignment: payload.assignment, corrections: payload.corrections || {} } : null);
        return;
      }
      if (!payload.headers || !payload.headers.length || payload.source === 'empty') {
        table = null;
        showMain();
        el('range-summary').textContent = 'No worksheet range is loaded. Use selected range, or try the demo.';
        el('run').disabled = true;
        return;
      }
      applyTable({
        source: 'excel',
        address: payload.address || '',
        headers: payload.headers,
        rows: payload.rows || []
      }, payload.assignment ? { assignment: payload.assignment, corrections: payload.corrections || {} } : null);
      return;
    }
    if (message.type === 'GEO_ANALYSIS_ERROR' || message.type === 'INPUT_RANGE_ERROR') {
      showMain();
      el('match-summary').textContent = message.message || 'The worksheet range could not be read.';
    }
  }
  function setMode(next) {
    mode = next;
    el('mode-single').classList.toggle('active', next === 'single');
    el('mode-calc').classList.toggle('active', next === 'calculated');
    el('single-fields').hidden = next !== 'single';
    el('calc-fields').hidden = next !== 'calculated';
    if (next === 'calculated') applyPreset();
    refreshReview();
  }
  function boot() {
    fillMaps();
    el('btnCancel').addEventListener('click', function () { post({ action: 'close' }); });
    el('use-range').addEventListener('click', function () {
      if (browserHost()) {
        el('match-summary').textContent = 'Use selected range is available in Excel.';
        return;
      }
      post({ action: 'useSelection', assignment: currentAssignment() });
    });
    el('use-used').addEventListener('click', function () {
      if (browserHost()) {
        el('match-summary').textContent = 'Use used range is available in Excel.';
        return;
      }
      post({ action: 'useUsed', assignment: currentAssignment() });
    });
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
    el('mode-single').addEventListener('click', function () { setMode('single'); });
    el('mode-calc').addEventListener('click', function () { setMode('calculated'); });
    ['map', 'geography', 'measure', 'statistic', 'group', 'calc-a', 'calc-b', 'preset', 'measure-format'].forEach(function (id) {
      el(id).addEventListener('change', function () {
        if (id === 'map' || id === 'geography') corrections = {};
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
    el('run').addEventListener('click', runAnalysis);

    if (browserHost()) {
      applyTable(Engine.demoTable());
      return;
    }
    Office.context.ui.addHandlerAsync(Office.EventType.DialogParentMessageReceived, onParentMessage);
    post({ action: 'ready' });
    setTimeout(function () {
      if (!table) post({ action: 'requestData' });
    }, 500);
  }
  if (typeof Office !== 'undefined' && Office.onReady) {
    Office.onReady(function () { boot(); });
  } else boot();
})();
