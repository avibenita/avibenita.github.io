(function () {
  'use strict';

  var Engine = window.StatisticoGeographicAnalysis;
  var table = null;
  var catalogs = {};
  var topologies = {};
  var failedLayers = {};
  var corrections = {};
  var geoIndex = -1;
  var measureIndexes = [];
  var layerId = '';
  var reviewGeneration = 0;
  var geometryGeneration = {};
  var pendingRestore = null;
  var reviewOpen = false;
  var layerConfirmed = false;
  var needsLayerConfirm = false;
  var pendingRun = false;
  var geographyFingerprint = '';
  var indexReady = false;
  var indexFailed = false;
  var statisticTouched = false;

  function el(id) { return document.getElementById(id); }
  function setRunNote(text) {
    var note = el('run-note');
    note.textContent = text || '';
    note.hidden = !text;
  }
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
    return '../../map-charts/dialogs/mapdata/' + Engine.geometryFile(mapId);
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
  function headers() { return (table && table.headers) || []; }
  function headerName(index) {
    return index >= 0 && headers()[index] != null ? String(headers()[index]) : '';
  }
  function duplicateHeader(index) {
    var name = headerName(index);
    var count = 0;
    headers().forEach(function (header) { if (String(header) === name) count += 1; });
    return count > 1;
  }
  function columnType(index) {
    var rows = (table && table.rows) || [];
    var numeric = 0;
    var text = 0;
    rows.forEach(function (row) {
      var value = row && row[index];
      if (value == null || value === '') return;
      if (window.StatisticoColumnType && StatisticoColumnType.isNumericCell(value)) numeric += 1;
      else if (Engine.parseNumeric(value).ok) numeric += 1;
      else text += 1;
    });
    if (numeric && !text) return { id: 'numeric', label: 'Numeric' };
    if (text && !numeric) return { id: 'text', label: 'Text' };
    if (numeric && text) return { id: 'mixed', label: 'Mixed' };
    return { id: 'empty', label: 'Empty' };
  }
  function isNumericMeasure(index) {
    if (!table || index < 0) return false;
    var rows = table.rows || [];
    for (var i = 0; i < rows.length; i += 1) {
      if (Engine.parseNumeric(rows[i] && rows[i][index]).ok) return true;
    }
    return false;
  }
  function currentMode() {
    return measureIndexes.length >= 2 ? 'calculated' : 'single';
  }
  function currentAssignment() {
    var assignment = {
      layerId: layerId,
      geography: headerName(geoIndex),
      geographyIndex: geoIndex,
      mode: currentMode(),
      statistic: el('statistic').value || 'sum',
      measure: measureIndexes.length === 1 ? headerName(measureIndexes[0]) : '',
      measureIndex: measureIndexes.length === 1 ? measureIndexes[0] : -1,
      checkedIds: measureIndexes.map(function (index) { return Engine.columnId(index); }),
      group: el('group').value,
      groupIndex: el('group').value === '' ? -1 : Number(el('group').value),
      measureName: el('measure-name').value || 'Calculated measure',
      format: el('measure-format').value || 'number',
      expression: el('expression').value,
      needsLayerConfirm: needsLayerConfirm,
      layerConfirmed: layerConfirmed
    };
    if (assignment.groupIndex >= 0) assignment.group = headerName(assignment.groupIndex);
    else assignment.group = '';
    return assignment;
  }
  function suggestedStatistic() {
    if (measureIndexes.length !== 1) return el('statistic').value || 'sum';
    var name = headerName(measureIndexes[0]);
    if (/\bdistance\b/i.test(name)) return 'mean';
    return 'sum';
  }
  function fillMaps() {
    fillSelect(el('statistic'), Engine.STATISTICS, el('statistic').value || 'sum');
  }
  function applySuggestedStatistic() {
    if (statisticTouched || currentMode() !== 'single') return;
    el('statistic').value = suggestedStatistic();
  }
  function variableLabel(index) {
    var name = headerName(index);
    if (duplicateHeader(index)) name += ' · ' + Engine.columnId(index);
    return name;
  }
  function paintVariables() {
    var box = el('variablesListBox');
    box.textContent = '';
    if (!table || !headers().length) {
      box.innerHTML = '<div class="geo-note" style="padding:16px;">No variables found.</div>';
      return;
    }
    headers().forEach(function (header, index) {
      var type = columnType(index);
      var row = document.createElement('div');
      row.className = 'geo-var-row';
      row.setAttribute('role', 'listitem');
      var body = document.createElement('div');
      var title = document.createElement('div');
      title.className = 'geo-var-name';
      title.textContent = variableLabel(index);
      var stats = document.createElement('div');
      stats.className = 'geo-var-stats';
      stats.textContent = Engine.columnLetter(table.address, index) + ' · ' + type.label;
      body.appendChild(title);
      body.appendChild(stats);
      var geoLabel = document.createElement('label');
      var radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'geography';
      radio.checked = geoIndex === index;
      radio.setAttribute('aria-label', variableLabel(index) + ' geography');
      radio.addEventListener('change', function () { chooseGeography(index); });
      geoLabel.appendChild(radio);
      var measureLabel = document.createElement('label');
      var check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = measureIndexes.indexOf(index) >= 0;
      check.disabled = !isNumericMeasure(index) || index === geoIndex;
      check.setAttribute('aria-label', variableLabel(index) + ' measure');
      check.addEventListener('change', function () { toggleMeasure(index, check.checked); });
      measureLabel.appendChild(check);
      row.appendChild(body);
      row.appendChild(geoLabel);
      row.appendChild(measureLabel);
      box.appendChild(row);
    });
  }
  function chooseGeography(index) {
    if (geoIndex === index) return;
    geoIndex = index;
    measureIndexes = measureIndexes.filter(function (item) { return item !== index; });
    layerId = '';
    layerConfirmed = false;
    needsLayerConfirm = false;
    corrections = {};
    reviewOpen = false;
    el('expression').value = '';
    el('preset').value = '';
    refreshReview();
    if (!browserHost()) post({ action: 'reReadGeoRange', assignment: currentAssignment() });
  }
  function toggleMeasure(index, checked) {
    if (index === geoIndex || !isNumericMeasure(index)) return;
    if (checked && measureIndexes.indexOf(index) < 0) measureIndexes.push(index);
    if (!checked) measureIndexes = measureIndexes.filter(function (item) { return item !== index; });
    measureIndexes.sort(function (a, b) { return a - b; });
    if (currentMode() !== 'calculated') {
      el('expression').value = '';
      el('preset').value = '';
    }
    applySuggestedStatistic();
    refreshReview();
  }
  function fillGroup() {
    var select = el('group');
    var previous = select.value;
    select.textContent = '';
    var all = document.createElement('option');
    all.value = '';
    all.textContent = 'All';
    select.appendChild(all);
    headers().forEach(function (header, index) {
      if (index === geoIndex || measureIndexes.indexOf(index) >= 0) return;
      var option = document.createElement('option');
      option.value = String(index);
      option.textContent = String(header) + (duplicateHeader(index) ? ' · ' + Engine.columnId(index) : '');
      select.appendChild(option);
    });
    if (previous && select.querySelector('option[value="' + previous + '"]')) select.value = previous;
  }
  function paintBuilderTokens() {
    var host = el('builder-tokens');
    host.textContent = '';
    measureIndexes.forEach(function (index) {
      Engine.STATISTICS.forEach(function (stat) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'cfg-btn';
        button.textContent = (stat.id === 'n' ? 'N' : stat.label.toUpperCase()) + '(' + headerName(index) + ')';
        button.addEventListener('click', function () {
          el('expression').value += (stat.id === 'n' ? 'N' : stat.id.toUpperCase()) + '(' + Engine.columnId(index) + ')';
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
    if (!table || currentMode() !== 'calculated' || measureIndexes.length < 2) return;
    var first = Engine.columnId(measureIndexes[0]);
    var second = Engine.columnId(measureIndexes[1]);
    var expression = Engine.presetExpression(el('preset').value, first, second);
    if (expression) el('expression').value = expression;
    if (el('preset').value === 'margin') {
      el('measure-format').value = 'percentage';
      el('measure-name').value = 'Margin';
    } else if (el('preset').value === 'difference') {
      el('measure-format').value = 'number';
      el('measure-name').value = 'Difference';
    } else if (el('preset').value === 'ratio') {
      el('measure-format').value = 'number';
      el('measure-name').value = 'Ratio';
    }
  }
  function paintMeasureOptions() {
    var options = el('measure-options');
    var single = el('single-fields');
    var calc = el('calc-fields');
    if (!measureIndexes.length) {
      options.hidden = true;
      return;
    }
    options.hidden = false;
    single.hidden = currentMode() !== 'single';
    calc.hidden = currentMode() !== 'calculated';
    if (currentMode() === 'calculated') paintBuilderTokens();
  }
  function unresolvedRows(matched) {
    if (!matched || !matched.counts) return 0;
    return (matched.counts.blank || 0) + (matched.counts.unknown || 0) + (matched.counts.ambiguous || 0);
  }
  function paintFooter(matched, gateReason) {
    var summary = el('create-summary');
    var hint = el('create-hint');
    var run = el('run');
    var reviewFooter = el('review-footer');
    reviewFooter.hidden = true;
    if (!table) {
      summary.textContent = 'Load a worksheet range first.';
      hint.textContent = 'Use selected range, or try the demo.';
      run.disabled = true;
      return;
    }
    if (geoIndex < 0 || !measureIndexes.length) {
      summary.textContent = 'Choose a Geography field and a numeric measure.';
      hint.textContent = geoIndex < 0 ? 'Choose one Geography field.' : 'Choose one numeric measure.';
      run.disabled = true;
      return;
    }
    var measure = Engine.validateMeasure(table, currentAssignment());
    var statLabel = currentMode() === 'single'
      ? ((Engine.STATISTICS.filter(function (item) { return item.id === (el('statistic').value || 'sum'); })[0] || {}).label || 'Sum')
      : 'Calculated';
    var measureLabel = currentMode() === 'single' ? headerName(measureIndexes[0]) : (el('measure-name').value || 'measure');
    summary.textContent = statLabel + ' of ' + measureLabel + ' by ' + headerName(geoIndex);
    if (!measure.ok) {
      hint.textContent = measure.reason;
      run.disabled = true;
      return;
    }
    if (indexFailed) {
      hint.textContent = 'The map index could not be loaded. Retry map.';
      run.disabled = true;
      return;
    }
    if (needsLayerConfirm && !layerConfirmed) {
      hint.textContent = 'Confirm the map before creating it.';
      run.disabled = true;
      return;
    }
    if (!layerId || !matched) {
      hint.textContent = 'Choose another field or Browse maps.';
      run.disabled = true;
      return;
    }
    var unresolved = unresolvedRows(matched);
    if (!matched.counts.matched) {
      hint.textContent = 'Choose another field or Browse maps.';
      run.disabled = true;
      return;
    }
    if (unresolved) {
      hint.textContent = unresolved + ' rows need review';
      reviewFooter.hidden = false;
      run.disabled = false;
      return;
    }
    hint.textContent = gateReason || ('Ready to map ' + matched.counts.matched + ' rows.');
    run.disabled = false;
  }
  function paintLayerChoice(score) {
    var host = el('layer-choice');
    host.textContent = '';
    if (!score || !(score.layers && score.layers.length) || !(needsLayerConfirm && !layerConfirmed)) {
      host.hidden = true;
      return;
    }
    host.hidden = false;
    var note = document.createElement('p');
    note.className = 'geo-note';
    note.textContent = score.ambiguous ? 'More than one map matches these values. Choose the map.' : 'Confirm the map.';
    host.appendChild(note);
    var select = document.createElement('select');
    select.id = 'layer-pick';
    select.setAttribute('aria-label', 'Choose map');
    var blank = document.createElement('option');
    blank.value = '';
    blank.textContent = 'Choose map';
    select.appendChild(blank);
    score.layers.forEach(function (layer) {
      if (!layer.matchedRows) return;
      var option = document.createElement('option');
      option.value = layer.layerId;
      option.textContent = layer.label;
      select.appendChild(option);
    });
    if (layerId) select.value = layerId;
    select.addEventListener('change', function () {
      layerId = select.value;
      layerConfirmed = false;
      corrections = {};
      reviewOpen = false;
      refreshReview();
    });
    host.appendChild(select);
    var confirm = document.createElement('button');
    confirm.type = 'button';
    confirm.className = 'cfg-btn';
    confirm.textContent = 'Confirm map';
    confirm.addEventListener('click', function () {
      if (!layerId) return;
      layerConfirmed = true;
      refreshReview();
    });
    host.appendChild(confirm);
  }
  function paintReview(matched) {
    var body = el('review-body');
    body.textContent = '';
    var items = matched ? Engine.reviewItems(matched).filter(function (item) { return item.status !== 'excluded'; }) : [];
    var unresolved = unresolvedRows(matched);
    el('review-banner').hidden = !unresolved;
    el('review-count').textContent = unresolved + ' rows need review';
    el('review-panel').hidden = !(unresolved && reviewOpen);
    el('create-matched').hidden = !unresolved;
    el('create-matched').textContent = 'Create map with ' + ((matched && matched.counts.matched) || 0) + ' matched rows';
    items.forEach(function (item) {
      var tr = document.createElement('tr');
      [item.raw || '(blank)', item.reason || item.status, String(item.frequency), item.sourceRows.join(', ')].forEach(function (text) {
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
      exclude.textContent = 'Exclude ' + item.frequency;
      select.appendChild(exclude);
      var catalog = catalogs[layerId];
      (catalog && catalog.features || []).forEach(function (feature) {
        var option = document.createElement('option');
        option.value = feature.id;
        option.textContent = feature.name;
        select.appendChild(option);
      });
      var scope = Engine.correctionScope(table.address, layerId);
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
      if (item.addresses && item.addresses[0]) {
        var go = document.createElement('button');
        go.type = 'button';
        go.className = 'cfg-btn';
        go.textContent = 'Go to cell';
        go.addEventListener('click', function () {
          post({ action: 'goToGeoCell', address: item.addresses[0] });
        });
        action.appendChild(go);
      }
      tr.appendChild(action);
      body.appendChild(tr);
    });
  }
  function loadIndex() {
    if (indexReady) return Promise.resolve(catalogs);
    el('progress').hidden = false;
    return fetch('geo-map-index.json?v=20261231geo12', { credentials: 'omit' }).then(function (response) {
      if (!response.ok) throw new Error('status ' + response.status);
      return response.json();
    }).then(function (index) {
      Engine.presetIds().forEach(function (id) {
        var catalog = Engine.catalogFromIndex(index, id);
        if (catalog.ok) catalogs[id] = catalog;
      });
      indexReady = Engine.presetIds().every(function (id) { return catalogs[id] && catalogs[id].ok; });
      indexFailed = !indexReady;
      el('progress').hidden = true;
      el('retry-layer').hidden = indexReady;
      return catalogs;
    }).catch(function () {
      indexFailed = true;
      el('progress').hidden = true;
      el('retry-layer').hidden = false;
      return catalogs;
    });
  }
  function loadGeometry(mapId) {
    var preset = Engine.PRESETS[mapId];
    if (!preset) return Promise.resolve(null);
    if (topologies[mapId] && catalogs[mapId] && catalogs[mapId].fromGeometry) return Promise.resolve(catalogs[mapId]);
    geometryGeneration[mapId] = (geometryGeneration[mapId] || 0) + 1;
    var generation = geometryGeneration[mapId];
    el('progress').hidden = false;
    el('progress').textContent = 'Loading map boundaries…';
    return fetch(geometryUrl(mapId), { credentials: 'omit' }).then(function (response) {
      if (!response.ok) throw new Error('status ' + response.status);
      return response.json();
    }).then(function (topology) {
      if (!Engine.replyIsCurrent(generation, geometryGeneration[mapId])) return null;
      var catalog = Engine.catalogFromTopology(topology, mapId);
      if (!catalog.ok) throw new Error(catalog.message || 'map');
      catalog.fromGeometry = true;
      catalogs[mapId] = catalog;
      topologies[mapId] = topology;
      delete failedLayers[mapId];
      el('progress').hidden = true;
      return catalog;
    }).catch(function () {
      if (!Engine.replyIsCurrent(generation, geometryGeneration[mapId])) return null;
      failedLayers[mapId] = true;
      el('progress').hidden = true;
      el('retry-layer').hidden = false;
      el('match-summary').textContent = Engine.geometryFailure(preset).message;
      el('run').disabled = true;
      return null;
    });
  }
  function restoreAssignment(assignment) {
    if (!assignment) return;
    if (assignment.geographyIndex != null && assignment.geographyIndex !== '') geoIndex = Number(assignment.geographyIndex);
    else if (assignment.geography) geoIndex = headers().indexOf(assignment.geography);
    measureIndexes = [];
    if (assignment.checkedIds && assignment.checkedIds.length) {
      assignment.checkedIds.forEach(function (id) {
        var index = Number(String(id).replace(/^c/, ''));
        if (index >= 0 && index !== geoIndex) measureIndexes.push(index);
      });
    } else if (assignment.measureIndex != null && Number(assignment.measureIndex) >= 0) {
      measureIndexes = [Number(assignment.measureIndex)];
    } else if (assignment.measure) {
      var found = headers().indexOf(assignment.measure);
      if (found >= 0 && found !== geoIndex) measureIndexes = [found];
    }
    measureIndexes.sort(function (a, b) { return a - b; });
    if (assignment.layerId) layerId = assignment.layerId;
    if (assignment.statistic) {
      el('statistic').value = assignment.statistic;
      statisticTouched = true;
    }
    if (assignment.expression) el('expression').value = assignment.expression;
    if (assignment.measureName) el('measure-name').value = assignment.measureName;
    if (assignment.format) el('measure-format').value = assignment.format;
    fillGroup();
    if (assignment.groupIndex != null && Number(assignment.groupIndex) >= 0) el('group').value = String(assignment.groupIndex);
  }
  function coverageFor(column) {
    return Engine.presetIds().map(function (id) {
      var catalog = catalogs[id];
      var matchedRows = 0;
      var areas = {};
      if (catalog && catalog.ok && table) {
        (table.rows || []).forEach(function (_, index) {
          var ident = Engine.geographyValue(table, index, column);
          var match = ident.error ? { status: 'unknown' } : Engine.matchToken(catalog, ident.text);
          if (match.status === 'matched') {
            matchedRows += 1;
            areas[match.id] = true;
          }
        });
      }
      return {
        layerId: id,
        label: Engine.PRESETS[id].label,
        level: Engine.PRESETS[id].level,
        matchedRows: matchedRows,
        areaCount: Object.keys(areas).length,
        total: table ? table.rows.length : 0
      };
    });
  }
  function paintBrowse(query) {
    var host = el('map-choices');
    host.textContent = '';
    var q = String(query || '').toLowerCase();
    var scores = geoIndex >= 0 ? coverageFor(geoIndex) : [];
    var groups = [
      { level: 'country', title: 'Countries' },
      { level: 'admin1', title: 'States, provinces, districts, and regions' }
    ];
    groups.forEach(function (group) {
      var rows = Engine.presetIds().filter(function (id) {
        var preset = Engine.PRESETS[id];
        return preset.level === group.level && (!q || preset.label.toLowerCase().indexOf(q) >= 0);
      });
      if (!rows.length) return;
      var heading = document.createElement('p');
      heading.className = 'geo-note';
      heading.textContent = group.title;
      host.appendChild(heading);
      rows.forEach(function (id) {
        var score = scores.filter(function (item) { return item.layerId === id; })[0];
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'cfg-btn geo-map-choice';
        var status = 'Choose a Geography field first';
        if (score) {
          if (!score.matchedRows) status = 'Incompatible with this column';
          else if (score.matchedRows === score.total) status = 'Compatible · ' + score.matchedRows + '/' + score.total;
          else status = 'Partial · ' + score.matchedRows + '/' + score.total;
        }
        button.textContent = Engine.PRESETS[id].label + ' · ' + status;
        button.disabled = !score || !score.matchedRows;
        button.addEventListener('click', function () {
          layerId = id;
          layerConfirmed = true;
          corrections = {};
          reviewOpen = false;
          el('map-dialog').close();
          refreshReview();
        });
        host.appendChild(button);
      });
    });
  }
  function refreshReview() {
    var generation = ++reviewGeneration;
    paintVariables();
    fillGroup();
    paintMeasureOptions();
    if (!table) {
      el('match-summary').textContent = 'Load a worksheet range first.';
      paintFooter(null);
      return;
    }
    el('range-summary').textContent = (table.address || 'Range') + ' · ' + table.rows.length + ' records' +
      (table.source === 'fixture' ? ' · synthetic fixture matching the retail recording counts' : '');
    el('metaBadge').textContent = table.rows.length + ' rows';
    el('match-summary').textContent = 'Checking locations…';
    el('run').disabled = true;
    loadIndex().then(function () {
      if (generation !== reviewGeneration) return;
      if (indexFailed) {
        el('match-summary').textContent = 'The map index could not be loaded.';
        paintFooter(null);
        return;
      }
      if (pendingRestore) {
        restoreAssignment(pendingRestore.assignment);
        if (pendingRestore.corrections) corrections = pendingRestore.corrections;
        pendingRestore = null;
        paintVariables();
        fillGroup();
        paintMeasureOptions();
      }
      if (geoIndex < 0) {
        layerId = '';
        el('map-label').textContent = 'Map';
        el('match-summary').textContent = 'Choose one Geography field. Browse maps to see supported layers.';
        el('map-samples').textContent = '';
        paintLayerChoice(null);
        paintReview(null);
        paintFooter(null);
        return;
      }
      var score = Engine.scoreSelectedGeography(table, geoIndex, catalogs);
      needsLayerConfirm = !!score.needsConfirm;
      if (score.ambiguous || score.needsConfirm) {
        if (!layerId || !(score.layers || []).some(function (layer) { return layer.layerId === layerId; })) {
          layerId = score.layerId || '';
          layerConfirmed = false;
        }
      } else if (!layerId) {
        layerId = score.layerId || '';
        layerConfirmed = !!layerId;
      }
      paintLayerChoice(score);
      if (!layerId) {
        el('map-label').textContent = 'No matching map';
        el('match-summary').textContent = score.none
          ? 'No locations recognized in ' + headerName(geoIndex) + '.'
          : 'Choose the map.';
        el('map-samples').textContent = '';
        paintReview(null);
        paintFooter(null);
        return;
      }
      var matched = Engine.matchRows(table, currentAssignment(), catalogs[layerId], corrections);
      geographyFingerprint = Engine.geographyFingerprint(table, currentAssignment());
      var unresolved = unresolvedRows(matched);
      el('map-label').textContent = Engine.PRESETS[layerId].label;
      el('match-summary').textContent = matched.counts.matched + ' of ' + matched.total + ' rows matched · ' + matched.areaCount + ' areas';
      var samples = (score.best && score.best.samples) || [];
      var accepted = ((catalogs[layerId] && catalogs[layerId].features) || []).slice(0, 8).map(function (feature) {
        var codes = [feature.postal, feature.hc, feature.iso2, feature.iso3166].filter(Boolean);
        return feature.name + (codes.length ? ' (' + codes.join(', ') + ')' : '');
      });
      el('map-samples').textContent = (samples.length ? 'Matched samples: ' + samples.join(', ') + '. ' : '') +
        (accepted.length ? 'Accepted names and codes: ' + accepted.join('; ') + '.' : 'Accepted names and codes come from the selected map.');
      paintReview(matched);
      var gate = Engine.canRun(table, currentAssignment(), catalogs[layerId], corrections);
      paintFooter(matched, gate.ok ? '' : gate.reason);
      if (pendingRun && gate.ok) {
        pendingRun = false;
        finishRun();
      } else {
        pendingRun = false;
      }
    });
  }
  function applyTable(next, restore) {
    table = next;
    pendingRestore = restore || null;
    if (!restore) {
      corrections = {};
      geoIndex = -1;
      measureIndexes = [];
      layerId = '';
      reviewOpen = false;
      el('expression').value = '';
      el('preset').value = '';
      el('measure-name').value = '';
      el('group').value = '';
      statisticTouched = false;
      el('statistic').value = 'sum';
    }
    showMain();
    refreshReview();
  }
  function excludeUnresolved() {
    if (!table || !layerId || !catalogs[layerId]) return;
    var matched = Engine.matchRows(table, currentAssignment(), catalogs[layerId], corrections);
    var scope = Engine.correctionScope(table.address, layerId);
    if (!corrections[scope]) corrections[scope] = {};
    Engine.reviewItems(matched).forEach(function (item) {
      corrections[scope][item.key] = { action: 'exclude' };
    });
  }
  function finishRun() {
    var catalog = catalogs[layerId];
    var assignment = currentAssignment();
    var payload = Engine.selectedPayload(table, assignment, catalog, corrections);
    if (!payload.ok) {
      setRunNote(payload.reason);
      return;
    }
    payload.assignment = assignment;
    payload.table = {
      address: table.address,
      headers: table.headers.slice(),
      rows: table.rows.map(function (row) { return row.slice(); }),
      texts: table.texts ? table.texts.map(function (row) { return row.slice(); }) : null,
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
  function createMap(explicitPartial) {
    if (!layerId) return;
    var matched = catalogs[layerId] ? Engine.matchRows(table, currentAssignment(), catalogs[layerId], corrections) : null;
    var unresolved = unresolvedRows(matched);
    if (unresolved && !explicitPartial) {
      reviewOpen = true;
      paintReview(matched);
      setRunNote(unresolved + ' rows need review');
      return;
    }
    if (explicitPartial) excludeUnresolved();
    loadGeometry(layerId).then(function (catalog) {
      if (!catalog) return;
      var rematch = Engine.matchRows(table, currentAssignment(), catalog, corrections);
      if (unresolvedRows(rematch)) {
        setRunNote('The loaded map does not match the reviewed rows.');
        refreshReview();
        return;
      }
      if (!browserHost()) {
        pendingRun = true;
        el('run').disabled = true;
        setRunNote('Checking the worksheet again…');
        post({ action: 'reReadGeoRange', fingerprint: geographyFingerprint, assignment: currentAssignment() });
        return;
      }
      finishRun();
    });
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
      if (payload.reread && table) {
        var next = {
          source: payload.source || table.source,
          address: payload.address || table.address,
          headers: payload.headers || table.headers,
          rows: payload.rows || table.rows,
          texts: payload.texts || null
        };
        var nextFingerprint = Engine.geographyFingerprint(next, currentAssignment());
        table = next;
        if (nextFingerprint !== geographyFingerprint) {
          corrections = {};
          layerConfirmed = false;
          pendingRun = false;
          setRunNote('The geography values changed. Review them again.');
        }
        refreshReview();
        return;
      }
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
        rows: payload.rows || [],
        texts: payload.texts || null
      }, payload.assignment ? { assignment: payload.assignment, corrections: payload.corrections || {} } : null);
      return;
    }
    if (message.type === 'GEO_REFERENCE_WRITTEN') {
      setRunNote(message.message || 'The map reference sheet is in Excel.');
      return;
    }
    if (message.type === 'GEO_REFERENCE_ERROR') {
      setRunNote(message.message || 'The map reference sheet could not be added.');
    }
    if (message.type === 'GEO_ANALYSIS_ERROR' || message.type === 'INPUT_RANGE_ERROR') {
      showMain();
      el('match-summary').textContent = message.message || 'The worksheet range could not be read.';
    }
  }
  function boot() {
    document.title = 'Geographic Analysis';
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
    el('try-demo').addEventListener('click', function () { applyTable(Engine.demoTable()); });
    el('retry-layer').addEventListener('click', function () {
      catalogs = {};
      topologies = {};
      failedLayers = {};
      indexReady = false;
      indexFailed = false;
      refreshReview();
    });
    function openReview() {
      reviewOpen = true;
      el('review-panel').hidden = false;
    }
    el('review-open').addEventListener('click', openReview);
    el('review-footer').addEventListener('click', openReview);
    el('review-close').addEventListener('click', function () {
      reviewOpen = false;
      el('review-panel').hidden = true;
    });
    el('create-matched').addEventListener('click', function () { createMap(true); });
    el('browse-maps').addEventListener('click', function () {
      paintBrowse('');
      el('map-search').value = '';
      el('map-dialog').showModal();
    });
    el('map-search').addEventListener('input', function () { paintBrowse(el('map-search').value); });
    el('map-dialog-close').addEventListener('click', function () { el('map-dialog').close(); });
    el('statistic').addEventListener('change', function () {
      statisticTouched = true;
      refreshReview();
    });
    el('group').addEventListener('change', refreshReview);
    el('preset').addEventListener('change', function () {
      applyPreset();
      refreshReview();
    });
    el('measure-format').addEventListener('change', refreshReview);
    el('expression').addEventListener('input', refreshReview);
    el('measure-name').addEventListener('input', refreshReview);
    el('run').addEventListener('click', function () { createMap(false); });
    el('reference-sheet').addEventListener('click', function () {
      if (!layerId || !catalogs[layerId]) {
        setRunNote('Choose a map before adding a reference sheet.');
        return;
      }
      if (browserHost()) {
        setRunNote('The map reference sheet is available in Excel.');
        return;
      }
      post({
        action: 'writeGeoReference',
        layerId: layerId,
        validate: !!el('reference-validation').checked,
        column: geoIndex,
        address: table && table.address,
        rows: Engine.referenceRows(catalogs[layerId])
      });
      setRunNote('Adding a separate map reference sheet.');
    });
    if (browserHost()) {
      if (/(?:^|[?&])fixture=retail(?:&|$)/.test(window.location.search || '')) applyTable(Engine.retailRecordingTable());
      else applyTable(Engine.demoTable());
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
