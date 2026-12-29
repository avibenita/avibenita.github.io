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
  var referenceLayerTouched = false;
  var selectedIndex = -1;
  var draggedIndex = -1;
  var zonesBound = false;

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
    if (numeric && !text) return { id: 'numeric', label: 'Numeric', icon: 'num', letter: 'N' };
    if (text && !numeric) return { id: 'text', label: 'Text', icon: 'cat', letter: 'C' };
    if (numeric && text) return { id: 'mixed', label: 'Mixed', icon: 'unk', letter: '?' };
    return { id: 'empty', label: 'Empty', icon: 'unk', letter: '?' };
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
  function fillMaps() {
    fillSelect(el('statistic'), Engine.STATISTICS, 'sum');
  }
  function variableLabel(index) {
    var name = headerName(index);
    if (duplicateHeader(index)) name += ' · ' + Engine.columnId(index);
    return name;
  }
  function isAssigned(index) {
    return index === geoIndex || measureIndexes.indexOf(index) >= 0;
  }
  function paintChip(zone, index, onRemove) {
    var chip = document.createElement('span');
    chip.className = 'reg-chip';
    chip.textContent = variableLabel(index);
    var remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'reg-chip-x';
    remove.setAttribute('aria-label', 'Remove ' + variableLabel(index));
    remove.textContent = '×';
    remove.addEventListener('click', function (event) {
      event.stopPropagation();
      onRemove();
    });
    chip.appendChild(remove);
    zone.appendChild(chip);
  }
  function paintZones() {
    var geography = el('zoneGeography');
    var measure = el('zoneMeasure');
    if (!geography || !measure) return;
    geography.textContent = '';
    measure.textContent = '';
    if (geoIndex >= 0) {
      paintChip(geography, geoIndex, function () {
        geoIndex = -1;
        layerId = '';
        layerConfirmed = false;
        needsLayerConfirm = false;
        corrections = {};
        refreshReview();
      });
    } else {
      geography.innerHTML = '<div class="reg-zone-placeholder">Drag one location field here</div>';
    }
    if (measureIndexes.length) {
      measureIndexes.forEach(function (index) {
        paintChip(measure, index, function () { toggleMeasure(index, false); });
      });
    } else {
      measure.innerHTML = '<div class="reg-zone-placeholder">Drag one or more numeric fields here</div>';
    }
  }
  function assignToZone(index, zone) {
    if (index < 0 || !table) return;
    if (zone === 'geography') {
      chooseGeography(index);
      selectedIndex = -1;
      return;
    }
    if (zone === 'measure') {
      if (!isNumericMeasure(index)) {
        el('run-note').textContent = 'Measure needs a numeric field.';
        return;
      }
      if (index === geoIndex) {
        geoIndex = -1;
        layerId = '';
        layerConfirmed = false;
      }
      toggleMeasure(index, true);
      selectedIndex = -1;
    }
  }
  function bindZones() {
    if (zonesBound) return;
    zonesBound = true;
    document.querySelectorAll('.drop-zone').forEach(function (zone) {
      zone.addEventListener('dragover', function (event) {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
      });
      zone.addEventListener('dragenter', function (event) {
        event.preventDefault();
        zone.classList.add('drag-over');
      });
      zone.addEventListener('dragleave', function (event) {
        if (!zone.contains(event.relatedTarget)) zone.classList.remove('drag-over');
      });
      zone.addEventListener('drop', function (event) {
        event.preventDefault();
        zone.classList.remove('drag-over');
        var raw = event.dataTransfer.getData('text/plain');
        var index = raw === '' ? draggedIndex : Number(raw);
        assignToZone(index, zone.getAttribute('data-zone'));
      });
      zone.addEventListener('click', function () {
        if (selectedIndex >= 0) assignToZone(selectedIndex, zone.getAttribute('data-zone'));
      });
    });
    var list = el('variablesListBox');
    if (list) {
      list.addEventListener('dragover', function (event) { event.preventDefault(); });
      list.addEventListener('drop', function (event) {
        event.preventDefault();
        var raw = event.dataTransfer.getData('text/plain');
        var index = raw === '' ? draggedIndex : Number(raw);
        if (index === geoIndex) {
          geoIndex = -1;
          layerId = '';
          refreshReview();
        } else if (measureIndexes.indexOf(index) >= 0) {
          toggleMeasure(index, false);
        }
      });
    }
  }
  function paintVariables() {
    var box = el('variablesListBox');
    box.textContent = '';
    if (!table || !headers().length) {
      box.innerHTML = '<div style="color:var(--cfg-text3);font-style:italic;font-size:11px;text-align:center;padding:20px 10px;">No variables found.</div>';
      paintZones();
      return;
    }
    headers().forEach(function (header, index) {
      var type = columnType(index);
      var letter = Engine.columnLetter(table.address, index);
      var id = Engine.columnId(index);
      var assigned = isAssigned(index);
      var row = document.createElement('div');
      row.className = 'reg-var-row' + (assigned ? ' used' : '') + (selectedIndex === index ? ' selected' : '');
      row.setAttribute('role', 'listitem');
      row.dataset.columnId = id;
      row.dataset.index = String(index);
      row.draggable = !assigned;
      row.tabIndex = 0;
      var name = variableLabel(index);
      var icon = document.createElement('div');
      icon.className = 'reg-var-icon ' + type.icon;
      icon.textContent = type.letter;
      var body = document.createElement('div');
      body.className = 'reg-var-body';
      var title = document.createElement('div');
      title.className = 'reg-var-name';
      title.textContent = name;
      var stats = document.createElement('div');
      stats.className = 'reg-var-stats';
      stats.textContent = letter + ' · ' + type.label + ' · ' + id;
      body.appendChild(title);
      body.appendChild(stats);
      row.appendChild(icon);
      row.appendChild(body);
      row.addEventListener('click', function () {
        if (assigned) return;
        selectedIndex = selectedIndex === index ? -1 : index;
        paintVariables();
      });
      row.addEventListener('dragstart', function (event) {
        if (assigned) {
          event.preventDefault();
          return;
        }
        draggedIndex = index;
        selectedIndex = index;
        row.classList.add('dragging');
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(index));
      });
      row.addEventListener('dragend', function () {
        draggedIndex = -1;
        row.classList.remove('dragging');
      });
      row.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        selectedIndex = index;
        paintVariables();
      });
      box.appendChild(row);
    });
    paintZones();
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
    } else if (el('expression').value) {
      var parsed = Engine.parseExpression(el('expression').value, headers());
      if (parsed.ok) {
        var allowed = measureIndexes.map(function (item) { return Engine.columnId(item); });
        if (parsed.columns.some(function (id) { return allowed.indexOf(id) < 0; })) {
          el('expression').value = '';
          el('preset').value = '';
        }
      }
    }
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
      el('formula-live').textContent = 'Choose a numeric measure.';
      return;
    }
    options.hidden = false;
    single.hidden = currentMode() !== 'single';
    calc.hidden = currentMode() !== 'calculated';
    if (currentMode() === 'calculated') paintBuilderTokens();
    paintFormula();
  }
  function paintFormula() {
    if (!table || !measureIndexes.length) {
      el('formula-live').textContent = 'Choose a numeric measure.';
      return;
    }
    var measure = Engine.validateMeasure(table, currentAssignment());
    if (!measure.ok) {
      el('formula-live').textContent = measure.reason;
      return;
    }
    el('formula-live').textContent = measure.mode === 'single'
      ? ((Engine.STATISTICS.filter(function (item) { return item.id === measure.statistic; })[0] || {}).label || 'Sum') + '(' + headerName(measureIndexes[0]) + ')'
      : measure.formula + (measure.format === 'percentage' ? ' · %' : '');
  }
  function paintLayerChoice(score) {
    var host = el('layer-choice');
    host.textContent = '';
    if (!score || !(score.layers && score.layers.length)) {
      host.hidden = true;
      return;
    }
    host.hidden = false;
    var note = document.createElement('p');
    note.className = 'geo-note';
    var sample = '';
    (score.layers || []).forEach(function (layer) {
      if (!sample && layer.samples && layer.samples[0]) sample = layer.samples[0].split(' → ')[0];
    });
    if (score.ambiguous) {
      note.textContent = sample
        ? sample + ' can mean ' + score.layers.map(function (layer) {
          return (layer.samples && layer.samples[0] ? layer.samples[0].split(' → ')[1] : layer.label);
        }).join(' or ') + '. Choose the map.'
        : 'More than one map matches these values. Choose the map.';
    } else if (score.codeOnly) {
      note.textContent = 'These values are codes. Confirm the map.';
    } else if (score.mixedLevels) {
      note.textContent = 'These values mix map levels. Confirm the map.';
    } else {
      note.textContent = 'Detected map. You can choose another map.';
    }
    host.appendChild(note);
    var select = document.createElement('select');
    select.id = 'layer-pick';
    select.setAttribute('aria-label', 'Choose map');
    var blank = document.createElement('option');
    blank.value = '';
    blank.textContent = 'Choose map';
    select.appendChild(blank);
    score.layers.forEach(function (layer) {
      var option = document.createElement('option');
      option.value = layer.layerId;
      option.textContent = layer.label + (layer.samples && layer.samples[0] ? ' · ' + layer.samples[0] : '');
      select.appendChild(option);
    });
    if (layerId) select.value = layerId;
    select.addEventListener('change', function () {
      layerId = select.value;
      layerConfirmed = !!layerId;
      corrections = {};
      reviewOpen = false;
      refreshReview();
    });
    host.appendChild(select);
    if (needsLayerConfirm && !layerConfirmed) {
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
  }
  function paintReview(matched) {
    var run = el('run');
    var body = el('review-body');
    body.textContent = '';
    var items = matched ? Engine.reviewItems(matched) : [];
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
    var unresolved = matched ? Engine.reviewItems(matched).length : 0;
    el('review-open').hidden = !(matched && unresolved);
    el('review-panel').hidden = !(matched && unresolved && reviewOpen);
    var gate = catalogs[layerId]
      ? Engine.canRun(table, currentAssignment(), catalogs[layerId], corrections)
      : { ok: false, reason: 'The map layer is not loaded.' };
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
    if (assignment.mode === 'calculated' && assignment.expression) {
      var parsed = Engine.parseExpression(assignment.expression, headers());
      if (parsed.ok) {
        parsed.columns.forEach(function (id) {
          var index = Number(String(id).replace(/^c/, ''));
          if (index >= 0 && index !== geoIndex && measureIndexes.indexOf(index) < 0) measureIndexes.push(index);
        });
      }
    }
    measureIndexes.sort(function (a, b) { return a - b; });
    if (assignment.layerId) layerId = assignment.layerId;
    if (assignment.statistic) el('statistic').value = assignment.statistic;
    if (assignment.expression) el('expression').value = assignment.expression;
    if (assignment.measureName) el('measure-name').value = assignment.measureName;
    if (assignment.format) el('measure-format').value = assignment.format;
    fillGroup();
    if (assignment.groupIndex != null && Number(assignment.groupIndex) >= 0) el('group').value = String(assignment.groupIndex);
    else if (assignment.group) {
      var groupIndex = headers().indexOf(assignment.group);
      if (groupIndex >= 0) el('group').value = String(groupIndex);
    }
  }
  function mapsReady() {
    return catalogs.us && catalogs.world && !failedLayers.us && !failedLayers.world;
  }
  function selectedReferenceLayer() {
    var select = el('reference-map');
    var chosen = select && select.value;
    if (chosen && catalogs[chosen]) return chosen;
    if (layerId && catalogs[layerId]) return layerId;
    return '';
  }
  function paintReferenceMap() {
    var select = el('reference-map');
    if (!select) return;
    select.disabled = !mapsReady();
    if (layerId && !referenceLayerTouched) select.value = layerId;
  }
  function refreshReview() {
    var generation = ++reviewGeneration;
    paintVariables();
    paintZones();
    fillGroup();
    paintMeasureOptions();
    if (!table) {
      el('match-summary').textContent = 'Load a worksheet range first.';
      el('run').disabled = true;
      return;
    }
    el('range-summary').textContent = (table.address || 'Range') + ' · ' + table.rows.length + ' records';
    el('metaBadge').textContent = table.rows.length + ' rows';
    el('match-summary').textContent = 'Checking locations…';
    el('run').disabled = true;
    el('review-open').hidden = true;
    el('review-panel').hidden = true;
    Promise.all([loadGeometry('us'), loadGeometry('world')]).then(function () {
      if (generation !== reviewGeneration) return;
      if (failedLayers.us || failedLayers.world || !mapsReady()) {
        paintReferenceMap();
        el('retry-layer').hidden = false;
        el('run').disabled = true;
        if (failedLayers.us) el('match-summary').textContent = Engine.geometryFailure(Engine.PRESETS.us).message;
        else if (failedLayers.world) el('match-summary').textContent = Engine.geometryFailure(Engine.PRESETS.world).message;
        else el('match-summary').textContent = 'The map layer is not loaded.';
        return;
      }
      if (pendingRestore) {
        restoreAssignment(pendingRestore.assignment);
        if (pendingRestore.corrections) corrections = pendingRestore.corrections;
        pendingRestore = null;
        paintVariables();
        paintZones();
        fillGroup();
        paintMeasureOptions();
      }
      if (pendingRestore && pendingRestore.reread) pendingRestore = null;
      paintReferenceMap();
      if (geoIndex < 0) {
        layerId = '';
        paintLayerChoice(null);
        paintReferenceMap();
        el('match-summary').textContent = 'Choose one Geography field.';
        el('run').disabled = true;
        el('run-note').textContent = 'Choose one Geography field and one numeric measure.';
        return;
      }
      var score = Engine.scoreSelectedGeography(table, geoIndex, catalogs);
      needsLayerConfirm = !!score.needsConfirm;
      if (score.ambiguous || score.needsConfirm) {
        if (!layerId || !(score.layers || []).some(function (layer) { return layer.layerId === layerId; })) {
          layerId = score.layerId || '';
          layerConfirmed = false;
        }
        paintLayerChoice(score);
        if (!layerId) {
          paintReferenceMap();
          el('match-summary').textContent = el('layer-choice').querySelector('.geo-note').textContent;
          el('run').disabled = true;
          el('run-note').textContent = 'Choose the map before running.';
          return;
        }
      } else {
        layerId = score.layerId || '';
        layerConfirmed = !!layerId;
        paintLayerChoice(score.layerId ? score : null);
      }
      if (!layerId) {
        paintReferenceMap();
        el('match-summary').textContent = 'No locations recognized in ' + headerName(geoIndex) + '.';
        el('run').disabled = true;
        el('run-note').textContent = 'Choose a different Geography field.';
        return;
      }
      paintReferenceMap();
      var matched = Engine.matchRows(table, currentAssignment(), catalogs[layerId], corrections);
      geographyFingerprint = Engine.geographyFingerprint(table, currentAssignment());
      var unresolved = Engine.reviewItems(matched).length;
      var examples = [];
      matched.records.forEach(function (record) {
        if (record.match.status !== 'matched') return;
        var sample = record.raw + ' → ' + record.match.name;
        if (examples.indexOf(sample) < 0 && examples.length < 3) examples.push(sample);
      });
      var summary = Engine.PRESETS[layerId].label +
        (examples.length ? ' · ' + examples.join(', ') : '') +
        ' · ' + matched.counts.matched + '/' + matched.total + ' matched · ' + matched.areaCount + ' areas';
      if (!matched.counts.matched && unresolved === matched.total) {
        summary = 'No locations recognized in ' + headerName(geoIndex) + '.';
      }
      if (needsLayerConfirm && !layerConfirmed) summary += ' Confirm this map.';
      el('match-summary').textContent = summary;
      paintReview(matched);
      if (pendingRun && catalogs[layerId] && Engine.canRun(table, currentAssignment(), catalogs[layerId], corrections).ok) {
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
      referenceLayerTouched = false;
      if (el('reference-map')) el('reference-map').value = '';
      reviewOpen = false;
      el('expression').value = '';
      el('preset').value = '';
      el('measure-name').value = '';
      el('group').value = '';
    }
    showMain();
    refreshReview();
  }
  function finishRun() {
    var catalog = catalogs[layerId];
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
  function runAnalysis() {
    if (!browserHost()) {
      pendingRun = true;
      el('run').disabled = true;
      el('run-note').textContent = 'Checking the worksheet again…';
      post({ action: 'reReadGeoRange', fingerprint: geographyFingerprint, assignment: currentAssignment() });
      return;
    }
    finishRun();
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
          el('run-note').textContent = 'The geography values changed. Review them again.';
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
      el('run-note').textContent = message.message || 'The map reference sheet is in Excel.';
      return;
    }
    if (message.type === 'GEO_REFERENCE_ERROR') {
      el('run-note').textContent = message.message || 'The map reference sheet could not be added.';
      return;
    }
    if (message.type === 'GEO_ANALYSIS_ERROR' || message.type === 'INPUT_RANGE_ERROR') {
      showMain();
      el('match-summary').textContent = message.message || 'The worksheet range could not be read.';
    }
  }
  function boot() {
    fillMaps();
    bindZones();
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
      failedLayers = {};
      refreshReview();
    });
    el('review-open').addEventListener('click', function () {
      reviewOpen = !reviewOpen;
      el('review-panel').hidden = !reviewOpen;
    });
    el('statistic').addEventListener('change', refreshReview);
    el('group').addEventListener('change', refreshReview);
    el('preset').addEventListener('change', function () {
      applyPreset();
      refreshReview();
    });
    el('measure-format').addEventListener('change', refreshReview);
    el('expression').addEventListener('input', refreshReview);
    el('measure-name').addEventListener('input', paintFormula);
    el('run').addEventListener('click', runAnalysis);
    el('reference-map').addEventListener('change', function () {
      referenceLayerTouched = true;
    });
    el('reference-sheet').addEventListener('click', function () {
      if (!mapsReady()) {
        el('run-note').textContent = 'Map boundaries are still loading.';
        return;
      }
      var mapId = selectedReferenceLayer();
      if (!mapId) {
        el('run-note').textContent = 'Choose US states or World countries, then add the reference sheet.';
        return;
      }
      if (browserHost()) {
        el('run-note').textContent = 'The map reference sheet is available in Excel.';
        return;
      }
      post({
        action: 'writeGeoReference',
        layerId: mapId,
        validate: !!el('reference-validation').checked,
        column: geoIndex,
        address: table && table.address,
        rows: Engine.referenceRows(catalogs[mapId])
      });
      el('run-note').textContent = 'Adding a separate map reference sheet.';
    });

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
