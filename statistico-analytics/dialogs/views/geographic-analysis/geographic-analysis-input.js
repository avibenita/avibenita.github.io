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
  var customActive = false;
  var editorBackup = null;
  var nameTouched = false;
  var discovery = null;
  var pendingGuide = false;
  var showAllCandidates = false;
  var guideReturnFocus = null;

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
    return '../map-charts/mapdata/' + Engine.geometryFile(mapId);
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
  function isRetailDemo() {
    return !!(table && table.source === 'demo' && table.datasetId === 'retail-50');
  }
  function currentMode() {
    if (customActive) return 'calculated';
    return measureIndexes.length >= 2 ? 'calculated' : 'single';
  }
  function currentAssignment() {
    var statistic = el('statistic').value;
    if (statistic === 'custom') statistic = lastStatistic || 'sum';
    var assignment = {
      layerId: layerId,
      geography: headerName(geoIndex),
      geographyIndex: geoIndex,
      mode: currentMode(),
      statistic: statistic || lastStatistic || 'sum',
      measure: currentMode() === 'single' && measureIndexes.length === 1 ? headerName(measureIndexes[0]) : '',
      measureIndex: currentMode() === 'single' && measureIndexes.length === 1 ? measureIndexes[0] : -1,
      checkedIds: measureIndexes.map(function (index) { return Engine.columnId(index); }),
      group: el('group').value,
      groupIndex: el('group').value === '' ? -1 : Number(el('group').value),
      measureName: el('measure-name').value || 'Calculated measure',
      format: currentMode() === 'calculated' && el('preset').value === 'ratio' ? 'ratio' : (el('measure-format').value || 'number'),
      expression: el('expression').value,
      preset: customActive ? 'custom' : (el('preset').value || '')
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
    var selected = el('statistic').value || 'sum';
    if (selected === 'custom') selected = lastStatistic || 'sum';
    fillSelect(el('statistic'), Engine.STATISTICS.concat([{ id: 'custom', label: 'Custom formula' }]), selected);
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
    var id = Engine.columnId(removedIndex);
    var expression = el('expression').value || '';
    if (expression.indexOf(id) >= 0) {
      el('expression').value = '';
      customActive = false;
      if (measureIndexes.length >= 2) el('preset').value = 'difference';
      else el('preset').value = 'margin';
      valueError = 'The formula used ' + variableLabel(removedIndex) + '. Choose a calculation again.';
    }
  }
  function retailIndex(name) {
    return headers().indexOf(name);
  }
  function bindProfitMarginOperands() {
    if (!isRetailDemo()) return false;
    var sales = retailIndex('Sales_USD');
    var cost = retailIndex('Cost_USD');
    if (sales < 0 || cost < 0) return false;
    if (measureIndexes.indexOf(sales) < 0 || measureIndexes.indexOf(cost) < 0) return false;
    measureIndexes = [sales, cost].concat(measureIndexes.filter(function (index) {
      return index !== sales && index !== cost;
    }));
    return measureIndexes.length === 2;
  }
  function profitMarginBound() {
    if (!isRetailDemo() || measureIndexes.length !== 2) return false;
    return measureIndexes[0] === retailIndex('Sales_USD') && measureIndexes[1] === retailIndex('Cost_USD');
  }
  function defaultPresetName() {
    var preset = el('preset').value;
    if (preset === 'margin') return profitMarginBound() ? 'Profit margin' : 'Margin';
    if (preset === 'difference') return 'Difference';
    if (preset === 'ratio') return 'Ratio';
    if (preset === 'pctchange') return 'Percentage change';
    return el('measure-name').value || 'Calculated measure';
  }
  function defaultPresetFormat() {
    var preset = el('preset').value;
    if (preset === 'margin' || preset === 'pctchange') return 'percentage';
    return 'number';
  }
  function readableFormula() {
    if (!table || !el('expression').value) return '';
    return Engine.displayExpression(el('expression').value, headers());
  }
  function editorToken(index) {
    var name = headerName(index);
    if (!duplicateHeader(index) && /^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return name;
    return Engine.columnId(index);
  }
  function numericFieldIndexes() {
    var indexes = [];
    headers().forEach(function (_, index) {
      if (index === geoIndex) return;
      if (isNumericMeasure(index)) indexes.push(index);
    });
    return indexes;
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
    var already = measureIndexes.indexOf(index) >= 0;
    var beforeThird = (!already && measureIndexes.length === 2) ? snapshotEditorState() : null;
    if (!already) measureIndexes.push(index);
    if (measureIndexes.length === 1) {
      customActive = false;
      el('expression').value = '';
      el('preset').value = 'margin';
    } else if (measureIndexes.length === 2 && !customActive) {
      if (isRetailDemo() && retailIndex('Sales_USD') >= 0 && retailIndex('Cost_USD') >= 0 &&
          measureIndexes.indexOf(retailIndex('Sales_USD')) >= 0 && measureIndexes.indexOf(retailIndex('Cost_USD')) >= 0) {
        el('preset').value = 'margin';
        bindProfitMarginOperands();
      } else if (!el('preset').value || el('preset').value === 'custom') {
        el('preset').value = 'difference';
      }
      applyPreset();
    }
    applySuggestedStatistic();
    refreshReview();
    if (beforeThird) {
      openFormulaEditor(true);
      editorBackup = beforeThird;
    }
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
    if (measureIndexes.length < 2) customActive = measureIndexes.length === 1 && customActive && el('expression').value;
    if (measureIndexes.length === 1 && !customActive) {
      el('expression').value = '';
      el('preset').value = 'margin';
      statisticTouched = false;
      el('statistic').value = lastStatistic || suggestedStatistic();
      applySuggestedStatistic();
    } else if (measureIndexes.length === 2 && !customActive) {
      applyPreset();
    }
    refreshReview();
  }
  function swapValues() {
    if (customActive || measureIndexes.length !== 2) return;
    measureIndexes = [measureIndexes[1], measureIndexes[0]];
    var keepProfit = el('measure-name').value === 'Profit margin';
    nameTouched = false;
    applyPreset(true);
    if (keepProfit) el('measure-name').value = 'Margin';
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
      var role = '';
      if (index === geoIndex) role = 'Geography';
      else if (measureIndexes.indexOf(index) >= 0) {
        var slot = measureIndexes.indexOf(index);
        role = currentMode() === 'calculated' && measureIndexes.length >= 2 ? ('Value ' + String.fromCharCode(65 + slot)) : 'Value';
      } else if (el('group').value !== '' && Number(el('group').value) === index) role = 'Group';
      else if (discovery && discovery.candidates.some(function (item) { return item.column === index; })) role = 'Geography candidate';
      stats.textContent = type.label;
      body.appendChild(title);
      body.appendChild(stats);
      row.appendChild(body);
      var side = document.createElement('div');
      side.className = 'geo-card-actions';
      if (role) {
        var badge = document.createElement('span');
        badge.className = 'geo-role';
        badge.textContent = role;
        side.appendChild(badge);
      }
      if (type.id === 'numeric') {
        var menu = document.createElement('details');
        menu.className = 'geo-field-menu';
        var summary = document.createElement('summary');
        summary.textContent = '⋯';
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
        side.appendChild(menu);
      }
      row.appendChild(side);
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
    measureIndexes.forEach(function (index, slot) {
      var prefix = currentMode() === 'calculated' && measureIndexes.length >= 2 ? (String.fromCharCode(65 + slot) + ' · ') : '';
      valueHost.appendChild(chip(prefix + variableLabel(index), function () { removeValue(index); }, false));
    });
    var error = el('value-error');
    error.hidden = !valueError;
    error.textContent = valueError;
    if (el('value-help')) el('value-help').hidden = measureIndexes.length > 0;
    if (el('swap-fields')) el('swap-fields').hidden = customActive || measureIndexes.length !== 2;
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
    else select.value = '';
  }
  function applyPreset(keepOrder) {
    if (!table || measureIndexes.length < 2) return;
    if (el('preset').value === 'custom') {
      openFormulaEditor(false);
      return;
    }
    customActive = false;
    if (el('preset').value === 'margin' && !keepOrder) bindProfitMarginOperands();
    var first = Engine.columnId(measureIndexes[0]);
    var second = Engine.columnId(measureIndexes[1]);
    var expression = Engine.presetExpression(el('preset').value, first, second);
    if (expression) el('expression').value = expression;
    el('measure-format').value = defaultPresetFormat();
    if (!nameTouched) el('measure-name').value = defaultPresetName();
    if (measureIndexes.length > 2) {
      valueError = 'Write a custom formula that uses every assigned field.';
    }
  }
  function paintMeasureOptions() {
    var options = el('measure-options');
    var single = el('single-fields');
    var calc = el('calc-fields');
    var fx = el('custom-formula');
    if (fx) fx.textContent = customActive ? 'ƒx Edit formula' : 'ƒx Custom formula';
    if (el('preset') && el('preset').options[0]) {
      el('preset').options[0].textContent = isRetailDemo() ? 'Profit margin (%)' : 'Margin %';
    }
    if (!measureIndexes.length && !customActive) {
      options.hidden = true;
      return;
    }
    options.hidden = false;
    single.hidden = currentMode() !== 'single';
    calc.hidden = currentMode() !== 'calculated';
    if (currentMode() === 'calculated') {
      if (el('measure-name-label')) el('measure-name-label').textContent = el('measure-name').value || defaultPresetName();
      if (el('formula-label')) el('formula-label').textContent = readableFormula();
      if (el('operand-note')) {
        if (measureIndexes.length >= 2) {
          el('operand-note').textContent = 'A is ' + variableLabel(measureIndexes[0]) +
            (measureIndexes.length > 1 ? ('. B is ' + variableLabel(measureIndexes[1]) + (el('preset').value === 'pctchange' ? ' (baseline).' : '.')) : '.');
        } else el('operand-note').textContent = '';
      }
    }
  }
  function insertEditorText(text) {
    var box = el('editor-expression');
    var start = box.selectionStart || 0;
    var end = box.selectionEnd || 0;
    var value = box.value || '';
    box.value = value.slice(0, start) + text + value.slice(end);
    box.selectionStart = box.selectionEnd = start + text.length;
    box.focus();
    previewEditor();
  }
  function paintEditorFields() {
    var host = el('editor-fields');
    var select = el('editor-field');
    host.textContent = '';
    select.textContent = '';
    numericFieldIndexes().forEach(function (index) {
      var option = document.createElement('option');
      option.value = String(index);
      option.textContent = variableLabel(index);
      select.appendChild(option);
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'cfg-btn';
      button.textContent = variableLabel(index);
      button.addEventListener('click', function () {
        insertEditorText((el('editor-agg').value || 'SUM') + '(' + editorToken(index) + ')');
      });
      host.appendChild(button);
    });
    var assigned = {};
    measureIndexes.forEach(function (index) { assigned[index] = true; });
    measureIndexes.forEach(function (index) {
      if (!isNumericMeasure(index) && assigned[index]) {
        var unresolved = document.createElement('span');
        unresolved.className = 'geo-note';
        unresolved.textContent = variableLabel(index) + ' is assigned but not numeric.';
        host.appendChild(unresolved);
      }
    });
  }
  function paintEditorOps() {
    var host = el('editor-ops');
    if (host.childNodes.length) return;
    var insert = document.createElement('button');
    insert.type = 'button';
    insert.className = 'cfg-btn';
    insert.textContent = 'Insert';
    insert.addEventListener('click', function () {
      var index = Number(el('editor-field').value);
      if (index >= 0) insertEditorText((el('editor-agg').value || 'SUM') + '(' + editorToken(index) + ')');
    });
    host.appendChild(insert);
    ['+', '−', '×', '÷', '(', ')'].forEach(function (symbol) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'cfg-btn';
      button.textContent = symbol;
      button.addEventListener('click', function () {
        var mapped = symbol === '−' ? '-' : symbol === '×' ? '*' : symbol === '÷' ? '/' : symbol;
        insertEditorText(mapped);
      });
      host.appendChild(button);
    });
  }
  function previewEditor() {
    var preview = el('editor-preview');
    var text = el('editor-expression').value;
    var parsed = Engine.canonicalExpression(text, headers());
    if (!String(text || '').trim()) {
      preview.textContent = 'Enter a formula.';
      el('editor-apply').disabled = true;
      return parsed;
    }
    if (!parsed.ok) {
      preview.textContent = parsed.reason || 'Malformed expression';
      el('editor-apply').disabled = true;
      return parsed;
    }
    var missing = measureIndexes.filter(function (index) {
      return parsed.columns.indexOf(Engine.columnId(index)) < 0;
    }).map(variableLabel);
    if (measureIndexes.length > 1 && missing.length) {
      preview.textContent = 'Reference or remove ' + missing.join(', ') + '.';
      el('editor-apply').disabled = true;
      return parsed;
    }
    if (!el('editor-name').value.trim()) {
      preview.textContent = 'Name the measure.';
      el('editor-apply').disabled = true;
      return parsed;
    }
    var context = (layerId && Engine.PRESETS[layerId] ? Engine.PRESETS[layerId].label : 'the map');
    var group = el('group').value === '' ? 'all rows' : ('group ' + headerName(Number(el('group').value)));
    var sample = '';
    if (layerId && catalogs[layerId] && geoIndex >= 0) {
      var draft = currentAssignment();
      draft.mode = 'calculated';
      draft.expression = parsed.expression;
      draft.checkedIds = parsed.columns.slice();
      draft.measureName = el('editor-name').value.trim();
      draft.format = el('editor-format').value;
      var snapshot = Engine.buildSnapshot(table, draft, catalogs[layerId], corrections);
      if (snapshot.ok) {
        var view = Engine.viewModel(snapshot, { group: el('group').value === '' ? 'All' : headerName(Number(el('group').value)) });
        var area = (view.areas || []).filter(function (item) { return item.status === 'value' || item.status === 'zero' || item.status === 'unavailable'; })[0];
        if (area) {
          var shown = area.value;
          if (el('editor-format').value === 'percentage' && shown != null && window.StatisticoNumberFormat) {
            sample = area.name + ': ' + StatisticoNumberFormat.formatPercent({ value: shown, unit: 'fraction' });
          } else if (shown == null) sample = area.name + ': Unavailable' + (area.reason ? ' · ' + area.reason : '');
          else sample = area.name + ': ' + shown;
        }
      }
    }
    preview.textContent = parsed.label + ' · ' + context + ' · ' + group + (sample ? ' · ' + sample : '');
    el('editor-apply').disabled = false;
    return parsed;
  }
  function snapshotEditorState() {
    return {
      measureIndexes: measureIndexes.slice(),
      expression: el('expression').value,
      name: el('measure-name').value,
      format: el('measure-format').value,
      preset: el('preset').value,
      customActive: customActive,
      nameTouched: nameTouched,
      valueError: valueError
    };
  }
  function restoreEditorState(state) {
    if (!state) return;
    measureIndexes = state.measureIndexes.slice();
    el('expression').value = state.expression;
    el('measure-name').value = state.name;
    el('measure-format').value = state.format;
    el('preset').value = state.preset;
    customActive = state.customActive;
    nameTouched = state.nameTouched;
    valueError = state.valueError;
  }
  function openFormulaEditor(fromThirdField) {
    if (!table) return;
    editorBackup = snapshotEditorState();
    paintEditorFields();
    paintEditorOps();
    var current = el('expression').value;
    if (current) {
      var named = Engine.canonicalExpression(current, headers());
      el('editor-expression').value = named.ok ? named.named : current;
    } else if (measureIndexes.length >= 2) {
      var preset = Engine.presetExpression(el('preset').value === 'custom' ? 'difference' : (el('preset').value || 'difference'), Engine.columnId(measureIndexes[0]), Engine.columnId(measureIndexes[1]));
      var namedPreset = Engine.canonicalExpression(preset, headers());
      el('editor-expression').value = namedPreset.ok ? namedPreset.named : '';
    } else el('editor-expression').value = '';
    el('editor-name').value = el('measure-name').value || (measureIndexes.length === 1 ? ('Custom ' + variableLabel(measureIndexes[0])) : 'Custom measure');
    el('editor-format').value = el('measure-format').value || 'number';
    previewEditor();
    el('formula-editor').showModal();
    el('editor-expression').focus();
    if (fromThirdField) previewEditor();
  }
  function closeFormulaEditor(apply) {
    if (!apply) {
      restoreEditorState(editorBackup);
      editorBackup = null;
      if (el('formula-editor').open) el('formula-editor').close();
      refreshReview();
      return;
    }
    var parsed = previewEditor();
    if (!parsed || !parsed.ok || el('editor-apply').disabled) return;
    parsed.columns.forEach(function (id) {
      var index = Number(String(id).replace(/^c/, ''));
      if (index >= 0 && measureIndexes.indexOf(index) < 0) measureIndexes.push(index);
    });
    el('expression').value = parsed.expression;
    el('measure-name').value = el('editor-name').value.trim();
    el('measure-format').value = el('editor-format').value;
    el('preset').value = 'custom';
    customActive = true;
    nameTouched = true;
    valueError = '';
    editorBackup = null;
    el('formula-editor').close();
    refreshReview();
  }
  function fillEditorExample() {
    var fields = numericFieldIndexes();
    if (fields.length >= 2) {
      var a = editorToken(fields[0]);
      var b = editorToken(fields[1]);
      el('editor-expression').value = '(SUM(' + a + ') - SUM(' + b + ')) / SUM(' + a + ')';
      el('editor-name').value = a + ' margin';
      el('editor-format').value = 'percentage';
    } else if (fields.length === 1) {
      el('editor-expression').value = 'SUM(' + editorToken(fields[0]) + ')';
      el('editor-name').value = headerName(fields[0]);
      el('editor-format').value = 'number';
    }
    previewEditor();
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
    hint.hidden = false;
    if (el('retry-run')) el('retry-run').hidden = retryAction !== 'run';
    if (!table) {
      summary.textContent = 'Load a worksheet range first.';
      hint.textContent = 'Use selected range, or try the demo.';
      run.disabled = true;
      return;
    }
    if (geoIndex < 0 || !measureIndexes.length) {
      summary.textContent = geoIndex < 0
        ? ((discovery && !discovery.candidates.length) ? 'No geographic field found.' : 'Choose a Geography field and a numeric measure.')
        : 'Choose one numeric measure.';
      hint.textContent = geoIndex < 0 ? 'A location field is required.' : '';
      hint.hidden = geoIndex >= 0;
      run.disabled = true;
      return;
    }
    var measure = Engine.validateMeasure(table, currentAssignment());
    var statLabel = currentMode() === 'single'
      ? ((Engine.STATISTICS.filter(function (item) { return item.id === (el('statistic').value || 'sum'); })[0] || {}).label || 'Sum')
      : 'Calculated';
    var measureLabel = currentMode() === 'single' ? headerName(measureIndexes[0]) : (el('measure-name').value || 'measure');
    summary.textContent = currentMode() === 'single'
      ? (statLabel + ' of ' + measureLabel + ' by ' + headerName(geoIndex))
      : (measureLabel + ' by ' + headerName(geoIndex));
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
      hint.textContent = 'Review ' + unresolved + ' unmatched rows.';
      reviewFooter.hidden = true;
      run.disabled = false;
      return;
    }
    if (matched.counts.excluded) {
      hint.textContent = matched.counts.matched + ' included · ' + matched.counts.excluded + ' excluded';
    } else {
      hint.textContent = gateReason || ('Ready to map ' + matched.counts.matched + ' rows.');
    }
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
      var sameField = items.every(function (other) { return other.column === item.column; });
      var names = [];
      if (sameField && catalogs[item.layerId] && table) {
        Engine.distinctGeographyLabels(table, item.column).some(function (label) {
          var match = Engine.matchToken(catalogs[item.layerId], label.text);
          if (match.status === 'matched') {
            names.push(label.text + ' as ' + match.name);
            return true;
          }
          return false;
        });
      }
      button.textContent = names[0] || (field + ' as ' + mapName);
      button.addEventListener('click', function () {
        usePair(item.column, item.layerId);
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
    el('review-open').hidden = !!(unresolved && reviewOpen);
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
    if (assignment.format) el('measure-format').value = assignment.format === 'ratio' ? 'number' : assignment.format;
    customActive = assignment.preset === 'custom' || (assignment.mode === 'calculated' && assignment.preset === 'custom');
    if (assignment.preset && assignment.preset !== 'custom') el('preset').value = assignment.preset;
    else if (customActive) el('preset').value = 'custom';
    else if (assignment.mode === 'calculated' && measureIndexes.length >= 2 && !assignment.expression) applyPreset();
    nameTouched = !!assignment.measureName;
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
  function fieldTitle(column) {
    var letter = table && table.address ? Engine.columnLetter(table.address, column) : '';
    return variableLabel(column) + (letter ? ' (' + letter + ')' : '');
  }
  function usePair(column, mapId) {
    if (column < 0 || column >= headers().length) return;
    if (measureIndexes.indexOf(column) >= 0) {
      measureIndexes = measureIndexes.filter(function (item) { return item !== column; });
      invalidateFormulaIfNeeded(column);
    }
    geoIndex = column;
    layerId = mapId || '';
    geoOverride = true;
    layerOverride = !!mapId;
    corrections = {};
    reviewOpen = false;
    refreshReview();
  }
  function applyDetection() {
    discovery = Engine.discoverGeography(table, catalogs);
    if (geoOverride || geoIndex >= 0) return discovery.detected;
    var detected = discovery.detected;
    if (detected.ok) {
      geoIndex = detected.column;
      layerId = detected.layerId;
      return detected;
    }
    return detected;
  }
  function clearDiscoveryUi() {
    discovery = null;
    showAllCandidates = false;
    if (el('geo-count')) el('geo-count').textContent = table ? 'Scanning columns…' : 'Load a worksheet range first.';
    if (el('geo-candidates')) el('geo-candidates').textContent = '';
    if (el('geo-empty-actions')) el('geo-empty-actions').hidden = true;
    if (el('match-summary')) el('match-summary').textContent = table ? 'Scanning all columns…' : 'Load a worksheet range first.';
    if (el('geo-chip')) el('geo-chip').textContent = '';
    if (el('geo-alternatives')) el('geo-alternatives').textContent = '';
  }
  function paintDiscovery(matched) {
    var count = el('geo-count');
    var host = el('geo-candidates');
    var empty = el('geo-empty-actions');
    host.textContent = '';
    empty.hidden = true;
    if (!table) {
      count.textContent = 'Load a worksheet range first.';
      return;
    }
    if (!discovery) {
      count.textContent = 'Scanning columns…';
      return;
    }
    var candidates = discovery.candidates || [];
    if (!candidates.length) {
      count.textContent = 'No geographic field found';
      empty.hidden = false;
      el('match-summary').textContent = 'Add a column with a country, state, province, district, or region on each row.';
      return;
    }
    count.textContent = candidates.length === 1 ? '1 geographic field found' : (candidates.length + ' geographic fields found');
    var visible = showAllCandidates ? candidates : candidates.slice(0, 3);
    visible.forEach(function (item) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'cfg-btn' + (item.column === geoIndex ? ' active' : '');
      var tied = (item.layers || []).filter(function (layer) {
        return item.best && layer.matchedRows === item.best.matchedRows && layer.areaCount === item.best.areaCount && layer.uniqueRate >= 0.5;
      });
      var mapLabel = tied.length === 1 && item.best ? item.best.label : '';
      button.textContent = fieldTitle(item.column) + (mapLabel ? ' → ' + mapLabel : '');
      button.addEventListener('click', function () {
        usePair(item.column, item.best && item.best.layerId);
      });
      host.appendChild(button);
    });
    if (candidates.length > 3) {
      var more = document.createElement('button');
      more.type = 'button';
      more.className = 'cfg-btn';
      more.textContent = showAllCandidates ? 'Show fewer' : ('See all (' + candidates.length + ')');
      more.addEventListener('click', function () {
        showAllCandidates = !showAllCandidates;
        paintDiscovery(matched);
      });
      host.appendChild(more);
    }
    if (geoIndex >= 0 && layerId && matched) {
      var unresolved = unresolvedRows(matched);
      var noun = Engine.areaNoun(layerId, matched.areaCount);
      var excluded = matched.counts.excluded || 0;
      if (excluded && !unresolved) {
        el('match-summary').textContent = fieldTitle(geoIndex) + ' → ' + Engine.PRESETS[layerId].label +
          ' · ' + matched.counts.matched + ' included · ' + excluded + ' excluded · ' + matched.areaCount + ' ' + noun;
      } else {
        el('match-summary').textContent = fieldTitle(geoIndex) + ' → ' + Engine.PRESETS[layerId].label +
          ' · ' + matched.counts.matched + '/' + matched.total + ' matched · ' + matched.areaCount + ' ' + noun +
          (unresolved ? ' · ' + unresolved + ' unmatched' : '');
      }
    }
  }
  function meaningSentence() {
    var general = 'Each mapped area receives one value calculated from its matching records.';
    if (!layerId || geoIndex < 0) return general;
    var noun = Engine.areaNoun(layerId, 1);
    if (!measureIndexes.length) return general;
    var stat = currentMode() === 'single'
      ? ((Engine.STATISTICS.filter(function (item) { return item.id === (el('statistic').value || 'sum'); })[0] || {}).label || 'Sum')
      : (el('measure-name').value || 'calculated measure');
    var measure = currentMode() === 'single' ? headerName(measureIndexes[0]) : (el('measure-name').value || 'the calculated measure');
    var how = currentMode() === 'single' ? (String(stat).toLowerCase() + ' of ' + measure) : measure;
    if (currentMode() === 'single' && (el('statistic').value || 'sum') === 'mean') how = 'average ' + measure;
    return 'Each ' + noun + ' is shaded by the ' + how + '.';
  }
  function openMapGuide() {
    var dialog = el('map-guide');
    if (!dialog) return;
    guideReturnFocus = document.activeElement;
    paintMapGuide(el('map-guide-search') ? el('map-guide-search').value : '');
    if (!dialog.open) dialog.showModal();
    el('map-guide-close').focus();
  }
  function closeMapGuide() {
    var dialog = el('map-guide');
    if (dialog && dialog.open) dialog.close();
    if (guideReturnFocus && typeof guideReturnFocus.focus === 'function') guideReturnFocus.focus();
    guideReturnFocus = null;
  }
  function paintMapGuide(query) {
    var summary = el('map-guide-summary');
    var meaning = el('map-guide-meaning');
    var next = el('map-guide-next');
    var scroll = el('map-guide-scroll');
    next.textContent = '';
    scroll.textContent = '';
    meaning.textContent = meaningSentence();
    if (!discovery) {
      summary.textContent = 'Scanning columns…';
      return;
    }
    var q = String(query || '').toLowerCase();
    var candidates = discovery.candidates || [];
    if (!candidates.length) {
      summary.textContent = 'No geographic field found';
    } else if (geoIndex >= 0 && layerId) {
      summary.textContent = fieldTitle(geoIndex) + ' → ' + Engine.PRESETS[layerId].label;
    } else {
      summary.textContent = candidates.length + (candidates.length === 1 ? ' geographic field found' : ' geographic fields found');
    }
    if (geoIndex >= 0 && layerId) {
      var cont = document.createElement('button');
      cont.type = 'button';
      cont.className = 'cfg-btn create-map';
      cont.textContent = measureIndexes.length ? 'Continue' : 'Choose a numeric measure';
      cont.addEventListener('click', closeMapGuide);
      next.appendChild(cont);
    }
    function addGroup(title, maps) {
      var group = document.createElement('div');
      group.className = 'geo-guide-group';
      var heading = document.createElement('p');
      heading.className = 'geo-note';
      heading.textContent = title;
      group.appendChild(heading);
      maps.forEach(function (map) {
        if (q && map.label.toLowerCase().indexOf(q) < 0) return;
        var item = document.createElement('div');
        item.className = 'geo-guide-item';
        var name = document.createElement('b');
        name.textContent = map.label;
        item.appendChild(name);
        var copy = document.createElement('p');
        copy.className = 'geo-note';
        if (!map.verified) {
          copy.textContent = 'This map could not be verified and cannot be used.';
        } else if (map.works) {
          var field = map.fields[0];
          copy.textContent = 'One colored area is one ' + Engine.areaNoun(map.layerId, 1) +
            '. Use ' + fieldTitle(field.column) + '. ' +
            field.matchedRows + '/' + field.total + ' rows match ' + field.areaCount + ' ' + Engine.areaNoun(map.layerId, field.areaCount) +
            '. Accepted names include ' + (map.accepted.join(', ') || 'the verified map list') + '.';
          var use = document.createElement('button');
          use.type = 'button';
          use.className = 'cfg-btn';
          use.textContent = (geoIndex === field.column && layerId === map.layerId) ? 'Continue' : ('Use ' + field.geography);
          use.addEventListener('click', function () {
            usePair(field.column, map.layerId);
            closeMapGuide();
          });
          item.appendChild(copy);
          item.appendChild(use);
          group.appendChild(item);
          return;
        } else {
          copy.textContent = map.requirement + (map.accepted.length ? ' Accepted names include ' + map.accepted.join(', ') + '.' : '');
        }
        item.appendChild(copy);
        group.appendChild(item);
      });
      if (group.childNodes.length > 1) scroll.appendChild(group);
    }
    addGroup('Works with this range', (discovery.maps || []).filter(function (map) { return map.works; }));
    addGroup('Needs another field', (discovery.maps || []).filter(function (map) { return !map.works; }));
    (discovery.fields || []).forEach(function (field) {
      if (field.candidate || !field.groupable) return;
      if (field.reason && field.reason.indexOf('numbers') >= 0) return;
      if (q && field.geography.toLowerCase().indexOf(q) < 0) return;
      var item = document.createElement('div');
      item.className = 'geo-guide-item';
      var name = document.createElement('b');
      name.textContent = field.geography;
      var copy = document.createElement('p');
      copy.className = 'geo-note';
      copy.textContent = field.geography + ' can group records. ' + (field.reason || 'Its values do not match a verified map.') +
        (field.examples.length ? ' Examples from this range: ' + field.examples.join(', ') + '.' : '');
      item.appendChild(name);
      item.appendChild(copy);
      scroll.appendChild(item);
    });
  }
  function ambiguousQuestion(column, layers) {
    var labels = Engine.distinctGeographyLabels(table, column).filter(function (label) {
      return label.key && !label.error;
    });
    var i;
    for (i = 0; i < labels.length; i += 1) {
      var hits = [];
      (layers || []).forEach(function (layer) {
        var catalog = catalogs[layer.layerId];
        var match = catalog ? Engine.matchToken(catalog, labels[i].text) : { status: 'unknown' };
        if (match.status === 'matched') hits.push(match.name);
      });
      if (hits.length > 1) return labels[i].text + ' as ' + hits.join(' or ') + '?';
    }
    return 'This field matches more than one map. Choose one.';
  }
  function finishDiscovery(matched) {
    paintDiscovery(matched);
    if (pendingGuide) {
      pendingGuide = false;
      openMapGuide();
    }
  }
  function refreshReview() {
    var generation = ++reviewGeneration;
    clearDiscoveryUi();
    paintVariables();
    paintChips();
    fillGroup();
    paintMeasureOptions();
    paintAlternatives([]);
    if (!table) {
      el('match-summary').textContent = 'Load a worksheet range first.';
      paintDiscovery(null);
      paintFooter(null);
      return;
    }
    paintSourceChrome();
    if (el('source-name')) {
      el('source-name').textContent = table.source === 'demo' ? 'US retail' : (table.address || 'Worksheet');
    }
    el('range-summary').textContent = table.source === 'demo'
      ? ('Demo • ' + table.rows.length + ' rows')
      : (table.rows.length + ' rows' +
        (table.source === 'fixture' && String(table.address || '').indexOf('Retail data') >= 0 ? ' · synthetic fixture matching the retail recording counts' : ''));
    el('metaBadge').textContent = '';
    el('match-summary').textContent = 'Scanning all columns…';
    el('run').disabled = true;
    loadIndex().then(function () {
      if (generation !== reviewGeneration) return;
      if (indexFailed) {
        el('geo-count').textContent = 'The map index could not be loaded.';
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
      if (currentMode() === 'calculated' && measureIndexes.length >= 2 && !customActive && !el('expression').value) {
        applyPreset();
      }
      var detected = applyDetection();
      paintVariables();
      paintChips();
      fillGroup();
      if (geoIndex < 0) {
        layerId = '';
        if (detected && detected.ambiguous) {
          el('match-summary').textContent = detected.alternatives && detected.alternatives.length === 2 && detected.alternatives[0].column === detected.alternatives[1].column
            ? ambiguousQuestion(detected.alternatives[0].column, detected.alternatives)
            : 'More than one geography choice matches. Choose one.';
          paintAlternatives(detected.alternatives);
        } else {
          el('match-summary').textContent = 'No geographic field found';
        }
        el('map-samples').textContent = '';
        paintReview(null);
        paintFooter(null);
        finishDiscovery(null);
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
        el('match-summary').textContent = ambiguousQuestion(geoIndex, score.alternatives || score.layers || []);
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
        finishDiscovery(null);
        return;
      }
      if (!layerId) {
        el('match-summary').textContent = score.none
          ? 'No locations recognized in ' + headerName(geoIndex) + '.'
          : 'Choose a compatible map.';
        el('map-samples').textContent = '';
        paintReview(null);
        paintFooter(null);
        finishDiscovery(null);
        return;
      }
      var matched = Engine.matchRows(table, currentAssignment(), catalogs[layerId], corrections);
      geographyFingerprint = Engine.geographyFingerprint(table, currentAssignment());
      el('map-samples').textContent = '';
      el('map-samples').hidden = true;
      paintReview(matched);
      if (!unresolvedRows(matched)) setRunNote('');
      var gate = Engine.canRun(table, currentAssignment(), catalogs[layerId], corrections);
      paintFooter(matched, gate.ok ? '' : gate.reason);
      finishDiscovery(matched);
      if (pendingRun && gate.ok && runRevisionCurrent()) {
        pendingRun = false;
        finishRun();
      } else {
        pendingRun = false;
        runLocked = false;
        var measure = Engine.validateMeasure(table, currentAssignment());
        el('run').disabled = !(measure.ok && matched.counts.matched);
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
    pendingGuide = !restore;
    showAllCandidates = false;
    clearDiscoveryUi();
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
      el('preset').value = 'margin';
      el('measure-name').value = '';
      el('group').value = '';
      statisticTouched = false;
      lastStatistic = 'sum';
      el('statistic').value = 'sum';
      customActive = false;
      nameTouched = false;
      editorBackup = null;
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
    return fetch('Retail-50.csv?v=20270101geo4', { credentials: 'omit' }).then(function (response) {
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
      el('review-open').hidden = true;
    }
    el('review-open').addEventListener('click', openReview);
    el('review-footer').addEventListener('click', openReview);
    el('review-close').addEventListener('click', function () {
      reviewOpen = false;
      el('review-panel').hidden = true;
      el('review-open').hidden = false;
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
    if (el('open-map-guide')) el('open-map-guide').addEventListener('click', openMapGuide);
    if (el('map-guide-close')) el('map-guide-close').addEventListener('click', closeMapGuide);
    if (el('map-guide-search')) el('map-guide-search').addEventListener('input', function () {
      paintMapGuide(el('map-guide-search').value);
    });
    if (el('map-guide')) {
      el('map-guide').addEventListener('cancel', function (event) {
        event.preventDefault();
        closeMapGuide();
      });
      el('map-guide').addEventListener('close', function () {
        if (guideReturnFocus && typeof guideReturnFocus.focus === 'function') guideReturnFocus.focus();
        guideReturnFocus = null;
      });
    }
    if (el('geo-choose-range')) el('geo-choose-range').addEventListener('click', function () {
      if (browserHost()) {
        applyTable(Engine.retailRecordingTable());
        return;
      }
      unlockWorksheet();
      applyTable({ source: 'excel', address: '', headers: [], rows: [] });
      post({ action: 'useSelection' });
    });
    if (el('geo-review-field')) el('geo-review-field').addEventListener('click', function () {
      var first = el('variablesListBox') && el('variablesListBox').querySelector('.geo-var-row');
      if (first) first.focus();
    });
    if (el('geo-try-demo')) el('geo-try-demo').addEventListener('click', function () { loadDemo(); });
    el('statistic').addEventListener('change', function () {
      if (el('statistic').value === 'custom') {
        el('statistic').value = lastStatistic || 'sum';
        openFormulaEditor(false);
        return;
      }
      statisticTouched = true;
      lastStatistic = el('statistic').value;
      refreshReview();
    });
    el('group').addEventListener('change', refreshReview);
    el('preset').addEventListener('change', function () {
      nameTouched = false;
      if (el('preset').value === 'custom') {
        openFormulaEditor(false);
        return;
      }
      applyPreset();
      refreshReview();
    });
    el('measure-format').addEventListener('change', refreshReview);
    el('measure-name').addEventListener('input', function () {
      nameTouched = true;
      refreshReview();
    });
    if (el('rename-measure')) el('rename-measure').addEventListener('click', function () {
      el('rename-wrap').hidden = !el('rename-wrap').hidden;
      if (!el('rename-wrap').hidden) el('measure-name').focus();
    });
    if (el('swap-fields')) el('swap-fields').addEventListener('click', swapValues);
    if (el('custom-formula')) el('custom-formula').addEventListener('click', function () { openFormulaEditor(false); });
    if (el('editor-cancel')) el('editor-cancel').addEventListener('click', function () { closeFormulaEditor(false); });
    if (el('editor-apply')) el('editor-apply').addEventListener('click', function () { closeFormulaEditor(true); });
    if (el('editor-example')) el('editor-example').addEventListener('click', fillEditorExample);
    if (el('editor-expression')) el('editor-expression').addEventListener('input', previewEditor);
    if (el('editor-name')) el('editor-name').addEventListener('input', previewEditor);
    if (el('editor-format')) el('editor-format').addEventListener('change', previewEditor);
    if (el('editor-insert-constant')) el('editor-insert-constant').addEventListener('click', function () {
      var raw = String(el('editor-constant').value || '').trim();
      if (raw) insertEditorText(raw);
    });
    if (el('formula-editor')) {
      el('formula-editor').addEventListener('cancel', function (event) {
        event.preventDefault();
        closeFormulaEditor(false);
      });
    }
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
      var storedRun = null;
      try { storedRun = JSON.parse(localStorage.getItem('GEO_ANALYSIS_RUN') || 'null'); } catch (err) {}
      if (/(?:^|[?&])edit=1(?:&|$)/.test(window.location.search || '') && storedRun && storedRun.table && storedRun.assignment) {
        applyTable(storedRun.table, { assignment: storedRun.assignment, corrections: storedRun.corrections || {} });
        return;
      }
      if (/(?:^|[?&])fixture=retail(?:&|$)/.test(window.location.search || '')) applyTable(Engine.retailRecordingTable());
      else if (/(?:^|[?&])fixture=none(?:&|$)/.test(window.location.search || '')) applyTable({ source: 'fixture', address: 'Words!A1:B2', headers: ['Note', 'Sales'], rows: [['hello', 1], ['world', 2]] });
      else if (/(?:^|[?&])fixture=two(?:&|$)/.test(window.location.search || '')) applyTable({ source: 'fixture', address: 'Both!A1:C3', headers: ['Country', 'State', 'Sales'], rows: [['United States of America', 'California', 1], ['Canada', 'Ontario', 2]] });
      else if (/(?:^|[?&])fixture=ca(?:&|$)/.test(window.location.search || '')) applyTable({ source: 'fixture', address: 'Codes!A1:B3', headers: ['Code', 'Sales'], rows: [['CA', 1], ['CA', 2]] });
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
