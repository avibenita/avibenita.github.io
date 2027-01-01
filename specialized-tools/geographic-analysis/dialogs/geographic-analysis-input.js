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
  var layerOverride = false;
  var geoOverride = false;
  var reviewGeneration = 0;
  var geometryGeneration = {};
  var pendingRestore = null;
  var reviewOpen = false;
  var pendingRun = false;
  var geographyFingerprint = '';
  var indexReady = false;
  var indexFailed = false;
  var statisticTouched = false;
  var lastStatistic = 'sum';
  var valueError = '';
  var dragIndex = -1;
  var demoLocked = false;
  var sourceRevision = 0;
  var loadGeneration = 0;
  var runLocked = false;
  var explicitRange = false;
  var retryAction = '';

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
  function devLog(action) {
    try {
      if (typeof console === 'undefined' || !console.info) return;
      console.info('[geo]', {
        source: table && table.source || '',
        revision: sourceRevision,
        action: action,
        rows: table && table.rows ? table.rows.length : 0
      });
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
      statistic: el('statistic').value || lastStatistic || 'sum',
      measure: measureIndexes.length === 1 ? headerName(measureIndexes[0]) : '',
      measureIndex: measureIndexes.length === 1 ? measureIndexes[0] : -1,
      checkedIds: measureIndexes.map(function (index) { return Engine.columnId(index); }),
      group: el('group').value,
      groupIndex: el('group').value === '' ? -1 : Number(el('group').value),
      measureName: el('measure-name').value || 'Calculated measure',
      format: el('measure-format').value || 'number',
      expression: el('expression').value
    };
    if (assignment.groupIndex >= 0) assignment.group = headerName(assignment.groupIndex);
    else assignment.group = '';
    return assignment;
  }
  function suggestedStatistic() {
    if (measureIndexes.length !== 1) return el('statistic').value || lastStatistic || 'sum';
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
    lastStatistic = el('statistic').value;
  }
  function variableLabel(index) {
    var name = headerName(index);
    if (duplicateHeader(index)) name += ' · ' + Engine.columnId(index);
    return name;
  }
  function invalidateFormulaIfNeeded(removedIndex) {
    if (measureIndexes.length < 2) return;
    var id = Engine.columnId(removedIndex);
    var expression = el('expression').value || '';
    if (expression.indexOf(id) >= 0) {
      el('expression').value = '';
      el('preset').value = '';
    }
  }
  function assignGeography(index, fromUser) {
    if (index < 0 || index >= headers().length) return;
    if (geoIndex === index && layerId) return;
    if (measureIndexes.indexOf(index) >= 0) {
      measureIndexes = measureIndexes.filter(function (item) { return item !== index; });
      invalidateFormulaIfNeeded(index);
    }
    geoIndex = index;
    if (fromUser) geoOverride = true;
    layerId = '';
    layerOverride = false;
    corrections = {};
    valueError = '';
    reviewOpen = false;
    refreshReview();
    if (!browserHost() && fromUser && !demoLocked) post({ action: 'reReadGeoRange', assignment: currentAssignment() });
  }
  function assignValue(index) {
    if (index < 0 || index >= headers().length) return;
    if (index === geoIndex) {
      valueError = 'A field cannot be Geography and Values at the same time.';
      refreshReview();
      return;
    }
    if (!isNumericMeasure(index)) {
      valueError = headerName(index) + ' is not numeric.';
      refreshReview();
      return;
    }
    valueError = '';
    if (measureIndexes.indexOf(index) < 0) measureIndexes.push(index);
    measureIndexes.sort(function (a, b) { return a - b; });
    if (currentMode() !== 'calculated') {
      el('expression').value = '';
      el('preset').value = '';
    }
    applySuggestedStatistic();
    refreshReview();
  }
  function removeGeography() {
    geoIndex = -1;
    layerId = '';
    layerOverride = false;
    geoOverride = true;
    reviewOpen = false;
    refreshReview();
  }
  function removeValue(index) {
    measureIndexes = measureIndexes.filter(function (item) { return item !== index; });
    invalidateFormulaIfNeeded(index);
    if (measureIndexes.length === 1) {
      el('expression').value = '';
      el('preset').value = '';
      statisticTouched = false;
      el('statistic').value = lastStatistic || suggestedStatistic();
      applySuggestedStatistic();
    }
    refreshReview();
  }
  function defaultAssign(index) {
    if (columnType(index).id === 'numeric') assignValue(index);
    else assignGeography(index, true);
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
      row.setAttribute('tabindex', '0');
      row.setAttribute('draggable', 'true');
      row.setAttribute('data-column-id', Engine.columnId(index));
      row.setAttribute('aria-label', variableLabel(index) + ', ' + ((table.source === 'demo' || !table.address) ? type.label : (Engine.columnLetter(table.address, index) + ', ' + type.label)));
      var body = document.createElement('div');
      var title = document.createElement('div');
      title.className = 'geo-var-name';
      if (index === geoIndex) {
        var icon = document.createElement('i');
        icon.className = 'fa-solid fa-map-location-dot geo-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.setAttribute('data-geo-icon', 'field');
        title.appendChild(icon);
      }
      var name = document.createElement('span');
      name.textContent = variableLabel(index);
      title.appendChild(name);
      var stats = document.createElement('div');
      stats.className = 'geo-var-stats';
      stats.textContent = (table.source === 'demo' || !table.address)
        ? type.label
        : (Engine.columnLetter(table.address, index) + ' · ' + type.label);
      body.appendChild(title);
      body.appendChild(stats);
      row.appendChild(body);
      if (type.id === 'numeric') {
        var menu = document.createElement('details');
        menu.className = 'geo-field-menu';
        var summary = document.createElement('summary');
        summary.textContent = 'Field';
        summary.setAttribute('aria-label', 'Field menu for ' + variableLabel(index));
        menu.appendChild(summary);
        var useGeo = document.createElement('button');
        useGeo.type = 'button';
        useGeo.className = 'cfg-btn geo-use-geo';
        useGeo.textContent = 'Use as geography';
        useGeo.addEventListener('click', function (event) {
          event.stopPropagation();
          menu.open = false;
          assignGeography(index, true);
        });
        menu.appendChild(useGeo);
        menu.addEventListener('click', function (event) { event.stopPropagation(); });
        row.appendChild(menu);
      } else {
        var spacer = document.createElement('span');
        spacer.textContent = type.label;
        row.appendChild(spacer);
      }
      row.addEventListener('click', function () { defaultAssign(index); });
      row.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          defaultAssign(index);
        }
        if (event.key === 'g' || event.key === 'G') {
          event.preventDefault();
          assignGeography(index, true);
        }
      });
      row.addEventListener('dragstart', function (event) {
        dragIndex = index;
        event.dataTransfer.setData('text/plain', String(index));
        event.dataTransfer.effectAllowed = 'copy';
      });
      box.appendChild(row);
    });
  }
  function chip(label, onRemove, withIcon) {
    var node = document.createElement('span');
    node.className = 'geo-chip';
    if (withIcon) {
      var icon = document.createElement('i');
      icon.className = 'fa-solid fa-map-location-dot geo-icon';
      icon.setAttribute('aria-hidden', 'true');
      node.appendChild(icon);
    }
    var text = document.createElement('span');
    text.textContent = label;
    node.appendChild(text);
    var remove = document.createElement('button');
    remove.type = 'button';
    remove.setAttribute('aria-label', 'Remove ' + label);
    remove.textContent = '×';
    remove.addEventListener('click', onRemove);
    node.appendChild(remove);
    return node;
  }
  function paintChips() {
    var geoHost = el('geo-chip');
    geoHost.textContent = '';
    if (geoIndex >= 0) {
      geoHost.appendChild(chip(variableLabel(geoIndex), removeGeography, true));
    }
    var valueHost = el('value-chips');
    valueHost.textContent = '';
    measureIndexes.forEach(function (index) {
      valueHost.appendChild(chip(variableLabel(index), function () { removeValue(index); }, false));
    });
    var error = el('value-error');
    error.hidden = !valueError;
    error.textContent = valueError;
    el('value-hint').hidden = measureIndexes.length > 0;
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
    if (el('retry-run')) el('retry-run').hidden = retryAction !== 'run';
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
    if (!layerId || !matched) {
      hint.textContent = 'Choose a compatible map.';
      run.disabled = true;
      return;
    }
    var unresolved = unresolvedRows(matched);
    if (!matched.counts.matched) {
      hint.textContent = 'No rows match this map.';
      run.disabled = true;
      return;
    }
    if (unresolved) {
      hint.textContent = unresolved + ' unmatched rows.';
      reviewFooter.hidden = true;
      run.disabled = false;
      return;
    }
    hint.textContent = gateReason || ('Ready to map ' + matched.counts.matched + ' rows.');
    run.disabled = false;
  }
  function paintAlternatives(items) {
    var host = el('geo-alternatives');
    host.textContent = '';
    if (!items || !items.length) return;
    items.forEach(function (item) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'cfg-btn';
      var field = item.geography || headerName(item.column);
      var mapName = item.label || (Engine.PRESETS[item.layerId] && Engine.PRESETS[item.layerId].label) || item.layerId;
      button.textContent = field + ' as ' + mapName;
      button.addEventListener('click', function () {
        geoIndex = item.column;
        layerId = item.layerId;
        geoOverride = true;
        layerOverride = true;
        measureIndexes = measureIndexes.filter(function (index) { return index !== geoIndex; });
        refreshReview();
      });
      host.appendChild(button);
    });
  }
  function paintReview(matched) {
    var body = el('review-body');
    body.textContent = '';
    var items = matched ? Engine.reviewItems(matched).filter(function (item) { return item.status !== 'excluded'; }) : [];
    var unresolved = unresolvedRows(matched);
    el('review-banner').hidden = !unresolved;
    el('review-count').textContent = 'Review ' + unresolved + ' unmatched rows';
    el('review-panel').hidden = !(unresolved && reviewOpen);
    el('create-matched').hidden = !unresolved;
    el('create-matched').textContent = 'Create map with ' + ((matched && matched.counts.matched) || 0) + ' rows';
    el('exclude-remaining').hidden = !unresolved;
    el('exclude-remaining').textContent = 'Exclude remaining rows and keep ' + ((matched && matched.counts.matched) || 0);
    items.forEach(function (item) {
      var row = document.createElement('div');
      row.className = 'geo-review-item';
      row.setAttribute('role', 'listitem');
      var addresses = item.addresses || [];
      var cellText = addresses.slice(0, 2).join(', ');
      if (addresses.length > 2) cellText += ' · +' + (addresses.length - 2);
      var value = document.createElement('div');
      value.className = 'geo-review-value';
      value.textContent = item.raw || '(blank)';
      var meta = document.createElement('div');
      meta.className = 'geo-review-meta';
      meta.textContent = (item.reason || item.status) + ' · ' + item.frequency + (item.frequency === 1 ? ' row' : ' rows');
      var cells = document.createElement('div');
      cells.className = 'geo-review-cells';
      cells.textContent = cellText;
      var actions = document.createElement('div');
      actions.className = 'geo-review-actions';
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
      actions.appendChild(select);
      if (item.addresses && item.addresses[0]) {
        var go = document.createElement('button');
        go.type = 'button';
        go.className = 'cfg-btn';
        go.textContent = 'Go to cell';
        go.addEventListener('click', function () {
          post({ action: 'goToGeoCell', address: item.addresses[0] });
        });
        actions.appendChild(go);
      }
      row.appendChild(value);
      row.appendChild(meta);
      if (cellText) row.appendChild(cells);
      row.appendChild(actions);
      body.appendChild(row);
    });
  }
  function loadIndex() {
    if (indexReady) return Promise.resolve(catalogs);
    el('progress').hidden = false;
    return fetch('geo-map-index.json?v=20270101geo1', { credentials: 'omit' }).then(function (response) {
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
    if (assignment.layerId) {
      layerId = assignment.layerId;
      layerOverride = true;
    }
    geoOverride = geoIndex >= 0;
    if (assignment.statistic) {
      el('statistic').value = assignment.statistic;
      lastStatistic = assignment.statistic;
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
        var examples = '';
        if (catalogs[id] && catalogs[id].features && catalogs[id].features[0]) {
          examples = ' · needs names or codes such as ' + catalogs[id].features.slice(0, 2).map(function (feature) {
            return feature.name;
          }).join(', ');
        }
        button.textContent = Engine.PRESETS[id].label + ' · ' + status + examples;
        button.disabled = !score || !score.matchedRows;
        button.addEventListener('click', function () {
          layerId = id;
          layerOverride = true;
          reviewOpen = false;
          el('map-dialog').close();
          refreshReview();
        });
        host.appendChild(button);
      });
    });
  }
  function applyDetection() {
    if (geoOverride || geoIndex >= 0) return null;
    var detected = Engine.detectGeography(table, catalogs);
    if (detected.ok) {
      geoIndex = detected.column;
      layerId = detected.layerId;
      return detected;
    }
    return detected;
  }
  function refreshReview() {
    var generation = ++reviewGeneration;
    paintVariables();
    paintChips();
    fillGroup();
    paintMeasureOptions();
    paintAlternatives([]);
    if (!table) {
      el('match-summary').textContent = 'Load a worksheet range first.';
      paintFooter(null);
      return;
    }
    paintSourceChrome();
    el('range-summary').textContent = table.source === 'demo'
      ? ('Demo • US retail • ' + table.rows.length + ' rows')
      : ((table.address || 'Worksheet') + ' · ' + table.rows.length + ' records' +
        (table.source === 'fixture' ? ' · synthetic fixture matching the retail recording counts' : ''));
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
        paintChips();
        fillGroup();
        paintMeasureOptions();
      }
      var detected = applyDetection();
      paintVariables();
      paintChips();
      fillGroup();
      if (geoIndex < 0) {
        layerId = '';
        if (detected && detected.ambiguous) {
          el('match-summary').textContent = 'More than one geography choice matches. Choose one.';
          paintAlternatives(detected.alternatives);
        } else {
          el('match-summary').textContent = 'No location field was recognized. Drop or click a location field.';
        }
        el('map-samples').textContent = '';
        paintReview(null);
        paintFooter(null);
        return;
      }
      var score = Engine.scoreSelectedGeography(table, geoIndex, catalogs);
      if (!layerOverride) {
        if (score.ambiguous) {
          layerId = '';
        } else if (score.layerId) {
          layerId = score.layerId;
        }
      }
      if (score.ambiguous && !layerId) {
        el('match-summary').textContent = 'This field matches more than one map. Choose one.';
        paintAlternatives((score.alternatives || score.layers || []).map(function (layer) {
          return {
            column: geoIndex,
            geography: headerName(geoIndex),
            layerId: layer.layerId,
            label: layer.label
          };
        }));
        el('map-samples').textContent = '';
        paintReview(null);
        paintFooter(null);
        return;
      }
      if (!layerId) {
        el('match-summary').textContent = score.none
          ? 'No locations recognized in ' + headerName(geoIndex) + '.'
          : 'Choose a compatible map.';
        el('map-samples').textContent = '';
        paintReview(null);
        paintFooter(null);
        return;
      }
      var matched = Engine.matchRows(table, currentAssignment(), catalogs[layerId], corrections);
      geographyFingerprint = Engine.geographyFingerprint(table, currentAssignment());
      var unresolved = unresolvedRows(matched);
      el('match-summary').textContent = Engine.PRESETS[layerId].label + ' · ' +
        matched.counts.matched + ' of ' + matched.total + ' rows matched · ' + matched.areaCount + ' areas';
      el('map-samples').textContent = '';
      el('map-samples').hidden = true;
      paintReview(matched);
      var gate = Engine.canRun(table, currentAssignment(), catalogs[layerId], corrections);
      paintFooter(matched, gate.ok ? '' : gate.reason);
      if (pendingRun && gate.ok && runRevisionCurrent()) {
        pendingRun = false;
        finishRun();
      } else {
        pendingRun = false;
        runLocked = false;
        el('run').disabled = !gate.ok;
      }
    });
  }
  function paintSourceChrome() {
    var demo = !!(table && table.source === 'demo');
    if (el('return-worksheet')) el('return-worksheet').hidden = !demo || browserHost();
    if (el('reset-demo')) el('reset-demo').hidden = !demo;
    if (el('try-demo')) el('try-demo').hidden = demo;
    if (el('use-range')) el('use-range').hidden = demo && !browserHost();
    if (el('use-used')) el('use-used').hidden = demo && !browserHost();
  }
  function applyDemoDefaults() {
    pendingRestore = { assignment: Engine.demoAssignment(), corrections: {} };
  }
  function applyTable(next, restore) {
    table = next;
    demoLocked = !!(next && next.source === 'demo');
    sourceRevision = (next && next.revision) || (sourceRevision + 1);
    if (table) table.revision = sourceRevision;
    pendingRestore = restore || null;
    if (!restore && demoLocked && next && next.datasetId === 'retail-50') applyDemoDefaults();
    if (!restore) {
      corrections = {};
      geoIndex = -1;
      measureIndexes = [];
      layerId = '';
      layerOverride = false;
      geoOverride = false;
      reviewOpen = false;
      valueError = '';
      el('expression').value = '';
      el('preset').value = '';
      el('measure-name').value = '';
      el('group').value = '';
      statisticTouched = false;
      lastStatistic = 'sum';
      el('statistic').value = 'sum';
    }
    showMain();
    paintSourceChrome();
    if (!browserHost()) post({ action: 'geoDemoLock', locked: demoLocked });
    devLog('applyTable');
    refreshReview();
  }
  function loadDemo(restore) {
    var generation = ++loadGeneration;
    demoLocked = true;
    pendingRun = false;
    runLocked = false;
    retryAction = '';
    if (!browserHost()) post({ action: 'geoDemoLock', locked: true });
    return fetch('Retail-50.csv?v=20270101geo3', { credentials: 'omit' }).then(function (response) {
      if (!response.ok) throw new Error('status ' + response.status);
      return response.text();
    }).then(function (text) {
      if (generation !== loadGeneration) return;
      Engine.setDemoCsv(text);
      var next = Engine.tableFromCsv(text, { source: 'demo', datasetId: 'retail-50', address: '' });
      next.revision = sourceRevision + 1;
      applyTable(next, restore || null);
    }).catch(function () {
      if (generation !== loadGeneration) return;
      demoLocked = true;
      retryAction = 'demo';
      showMain();
      paintSourceChrome();
      el('match-summary').textContent = 'The demo data could not be loaded.';
      if (el('retry-run')) {
        el('retry-run').hidden = false;
        el('retry-run').textContent = 'Retry';
      }
      el('run').disabled = true;
    });
  }
  function unlockWorksheet() {
    demoLocked = false;
    explicitRange = true;
    loadGeneration += 1;
    pendingRun = false;
    runLocked = false;
    if (!browserHost()) post({ action: 'geoDemoLock', locked: false });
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
  function runRevisionCurrent() {
    return table && table.revision === sourceRevision;
  }
  function finishRun() {
    if (!runRevisionCurrent()) {
      runLocked = false;
      return;
    }
    var catalog = catalogs[layerId];
    var assignment = currentAssignment();
    var payload = Engine.selectedPayload(table, assignment, catalog, corrections);
    if (!payload.ok) {
      runLocked = false;
      retryAction = 'run';
      setRunNote(payload.reason);
      if (el('retry-run')) el('retry-run').hidden = false;
      el('run').disabled = false;
      return;
    }
    payload.assignment = assignment;
    payload.table = {
      address: table.source === 'demo' ? '' : table.address,
      headers: table.headers.slice(),
      rows: table.rows.map(function (row) { return row.slice(); }),
      texts: table.texts ? table.texts.map(function (row) { return row.slice(); }) : null,
      source: table.source || 'excel',
      datasetId: table.datasetId || '',
      revision: sourceRevision
    };
    payload.corrections = corrections;
    payload.revision = sourceRevision;
    payload.generation = sourceRevision;
    runLocked = false;
    retryAction = '';
    el('run').disabled = false;
    devLog('finishRun');
    if (browserHost()) {
      try { localStorage.setItem('GEO_ANALYSIS_RUN', JSON.stringify(payload)); } catch (err) {}
      window.open('geographic-analysis.html?run=1&v=' + Date.now(), '_blank');
      return;
    }
    post({ action: 'geoAnalysisModel', payload: payload });
  }
  function createMap(explicitPartial) {
    if (runLocked) return;
    if (!layerId) return;
    var matched = catalogs[layerId] ? Engine.matchRows(table, currentAssignment(), catalogs[layerId], corrections) : null;
    var unresolved = unresolvedRows(matched);
    if (unresolved && !explicitPartial) {
      reviewOpen = true;
      paintReview(matched);
      setRunNote('Review ' + unresolved + ' unmatched rows.');
      return;
    }
    if (explicitPartial) excludeUnresolved();
    runLocked = true;
    el('run').disabled = true;
    var runRevision = sourceRevision;
    loadGeometry(layerId).then(function (catalog) {
      if (runRevision !== sourceRevision) {
        runLocked = false;
        return;
      }
      if (!catalog) {
        runLocked = false;
        retryAction = 'run';
        setRunNote('The map could not be loaded.');
        if (el('retry-run')) el('retry-run').hidden = false;
        el('run').disabled = false;
        return;
      }
      var rematch = Engine.matchRows(table, currentAssignment(), catalog, corrections);
      if (unresolvedRows(rematch)) {
        runLocked = false;
        setRunNote('The loaded map does not match the reviewed rows.');
        refreshReview();
        return;
      }
      if (!browserHost() && !demoLocked) {
        pendingRun = true;
        el('run').disabled = true;
        setRunNote('Checking the worksheet again…');
        post({ action: 'reReadGeoRange', fingerprint: geographyFingerprint, assignment: currentAssignment() });
        return;
      }
      finishRun();
    });
  }
  function bindDrop(box, role) {
    box.addEventListener('dragover', function (event) {
      event.preventDefault();
      box.classList.add('drag-over');
    });
    box.addEventListener('dragleave', function () { box.classList.remove('drag-over'); });
    box.addEventListener('drop', function (event) {
      event.preventDefault();
      box.classList.remove('drag-over');
      var index = Number(event.dataTransfer.getData('text/plain'));
      if (!(index >= 0)) index = dragIndex;
      if (role === 'geography') assignGeography(index, true);
      else assignValue(index);
    });
  }
  function onParentMessage(arg) {
    var message;
    try { message = JSON.parse(arg.message || '{}'); } catch (err) { return; }
    if (message.type === 'INPUT_RANGE_READY' || message.type === 'NAMED_RANGES') {
      if (demoLocked) return;
      if (message.type === 'INPUT_RANGE_READY') post({ action: 'requestData' });
      return;
    }
    if (message.type === 'GEO_ANALYSIS_DATA') {
      var payload = message.payload || {};
      var decision = Engine.acceptWorksheetUpdate(table, payload, {
        demoLocked: demoLocked,
        explicitRange: explicitRange || payload.source === 'demo',
        revision: sourceRevision
      });
      if (!decision.accept) {
        devLog('reject-' + decision.reason);
        return;
      }
      if (payload.reread && table) {
        if (demoLocked) return;
        var next = {
          source: payload.source || table.source,
          address: payload.address || table.address,
          headers: payload.headers || table.headers,
          rows: payload.rows || table.rows,
          texts: payload.texts || null,
          revision: sourceRevision
        };
        var nextFingerprint = Engine.geographyFingerprint(next, currentAssignment());
        table = next;
        if (nextFingerprint !== geographyFingerprint) {
          corrections = {};
          pendingRun = false;
          runLocked = false;
          layerOverride = false;
          geoOverride = false;
          geoIndex = -1;
          layerId = '';
          setRunNote('The geography values changed. Checking locations again.');
        }
        refreshReview();
        return;
      }
      if (payload.source === 'demo' && payload.headers && payload.rows) {
        applyTable({
          source: 'demo',
          datasetId: payload.datasetId || 'retail-50',
          address: '',
          headers: payload.headers,
          rows: payload.rows,
          revision: payload.revision
        }, payload.assignment ? { assignment: payload.assignment, corrections: payload.corrections || {} } : null);
        return;
      }
      if (!payload.headers || !payload.headers.length || payload.source === 'empty') {
        if (demoLocked) return;
        table = null;
        demoLocked = false;
        showMain();
        el('range-summary').textContent = 'No worksheet range is loaded. Use selected range, or try the demo.';
        el('run').disabled = true;
        return;
      }
      explicitRange = false;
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
      if (demoLocked) return;
      runLocked = false;
      pendingRun = false;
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
      unlockWorksheet();
      applyTable({ source: 'excel', address: '', headers: [], rows: [] });
      post({ action: 'useSelection' });
    });
    el('use-used').addEventListener('click', function () {
      if (browserHost()) {
        el('match-summary').textContent = 'Use used range is available in Excel.';
        return;
      }
      unlockWorksheet();
      applyTable({ source: 'excel', address: '', headers: [], rows: [] });
      post({ action: 'useUsed' });
    });
    el('try-demo').addEventListener('click', function () { loadDemo(); });
    if (el('reset-demo')) el('reset-demo').addEventListener('click', function () { loadDemo(); });
    if (el('return-worksheet')) el('return-worksheet').addEventListener('click', function () {
      if (browserHost()) return;
      unlockWorksheet();
      applyTable({ source: 'excel', address: '', headers: [], rows: [] });
      post({ action: 'requestData' });
    });
    if (el('retry-run')) el('retry-run').addEventListener('click', function () {
      if (retryAction === 'demo') loadDemo();
      else createMap(false);
    });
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
    el('exclude-remaining').addEventListener('click', function () {
      excludeUnresolved();
      refreshReview();
    });
    el('create-matched').addEventListener('click', function () { createMap(true); });
    el('change-map').addEventListener('click', function () {
      paintBrowse('');
      el('map-search').value = '';
      el('map-dialog').showModal();
    });
    el('map-search').addEventListener('input', function () { paintBrowse(el('map-search').value); });
    el('map-dialog-close').addEventListener('click', function () { el('map-dialog').close(); });
    el('statistic').addEventListener('change', function () {
      statisticTouched = true;
      lastStatistic = el('statistic').value;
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
    bindDrop(el('geo-box'), 'geography');
    bindDrop(el('values-box'), 'values');
    if (browserHost()) {
      if (/(?:^|[?&])fixture=retail(?:&|$)/.test(window.location.search || '')) applyTable(Engine.retailRecordingTable());
      else loadDemo();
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
