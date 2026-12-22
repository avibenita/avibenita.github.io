/**
 * Shared outlier records action.
 * Shows the current detector flags as unique source rows.
 * Observation index is not an Excel row number.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.StatisticoOutlierWorksheet = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var META_FIELDS = ['Source sheet', 'Excel row', 'Flagged variable', 'Method', 'Tail'];
  var HIGHLIGHT = '#FFE0AC';
  var BATCH = 200;
  var TOOLTIP = 'Shows every column of the source dataset for each flagged row.';

  function numericOf(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    if (value === null || value === undefined || value === true || value === false) return null;
    var text = String(value).trim();
    if (!text) return null;
    var normalized = text.replace(/\s/g, '');
    if (normalized.indexOf(',') >= 0 && normalized.indexOf('.') < 0) normalized = normalized.replace(',', '.');
    if (!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(normalized)) return null;
    var n = Number(normalized);
    return Number.isFinite(n) ? n : null;
  }

  function cellText(value) {
    if (value === null || value === undefined) return '';
    return String(value);
  }

  function rowKey(row) {
    try { return JSON.stringify(row || []); } catch (_e) { return String(row); }
  }

  function parseAddress(dataSource) {
    var text = String(dataSource || '').trim();
    if (!text || text === 'Descriptives selection' || /^sample\b/i.test(text)) {
      return { ok: false, ambiguous: true, reason: 'The Excel source range is unavailable.' };
    }
    var sheet = '';
    var range = text;
    var bang = text.lastIndexOf('!');
    if (bang >= 0) {
      sheet = text.slice(0, bang).replace(/^'+|'+$/g, '');
      range = text.slice(bang + 1);
    }
    var match = range.replace(/\$/g, '').match(/^([A-Za-z]+)(\d+):([A-Za-z]+)(\d+)$/);
    if (!match) {
      return { ok: false, ambiguous: true, sheet: sheet, reason: 'The Excel source range is unavailable.' };
    }
    return {
      ok: true,
      ambiguous: false,
      sheet: sheet,
      range: match[1] + match[2] + ':' + match[3] + match[4],
      startRow: Number(match[2]),
      endRow: Number(match[4]),
      startCol: match[1],
      endCol: match[3]
    };
  }

  function firstDataRow(parsed, headerCount) {
    if (!parsed || !parsed.ok) return null;
    return parsed.startRow + (headerCount ? 1 : 0);
  }

  function sheetBaseName(variable) {
    var stem = String(variable || 'Variable').replace(/[\\/?*[\]:]/g, ' ').replace(/\s+/g, ' ').trim() || 'Variable';
    var name = 'Outliers_' + stem;
    return name.slice(0, 31);
  }

  function uniqueSheetName(base, taken) {
    var used = taken || {};
    var name = String(base || 'Outliers').slice(0, 31);
    var n = 2;
    while (used[name.toLowerCase()]) {
      var tail = '_' + n;
      name = String(base || 'Outliers').slice(0, Math.max(1, 31 - tail.length)) + tail;
      n += 1;
    }
    return name;
  }

  function uniqueMetaName(base, headers) {
    var used = {};
    (headers || []).forEach(function (header) { used[String(header).toLowerCase()] = true; });
    if (!used[base.toLowerCase()]) return base;
    var n = 2;
    var name = base + ' ' + n;
    while (used[name.toLowerCase()]) {
      n += 1;
      name = base + ' ' + n;
    }
    return name;
  }

  function methodLabel(method, results) {
    if (method === 'iqr') return '1.5 × IQR';
    if (method === 'zscore') return 'Z-score |z| > 3';
    if (method === 'grubbs') return 'Grubbs α = 0.05';
    if (method === 'mad') return 'MAD modified Z > 3.5';
    return (results && results.method) || String(method || 'Outlier rule');
  }

  function tailLabel(type) {
    if (type === 'lower' || type === 'low') return 'Lower';
    if (type === 'upper' || type === 'high') return 'Upper';
    return type ? String(type) : '';
  }

  function sourceRowsOf(payload) {
    if (payload && Array.isArray(payload.sourceRowsAll) && payload.sourceRowsAll.length) return payload.sourceRowsAll;
    if (payload && Array.isArray(payload.sourceRows) && payload.sourceRows.length) return payload.sourceRows;
    return null;
  }

  function headersOf(payload, width) {
    var headers = payload && Array.isArray(payload.sourceHeaders) ? payload.sourceHeaders.slice() : [];
    var i;
    if (!headers.length) {
      for (i = 0; i < width; i++) headers.push(i === (payload && payload.columnIndex) ? (payload.column || payload.variableName || 'Value') : ('Column ' + (i + 1)));
    }
    while (headers.length < width) headers.push('Column ' + (headers.length + 1));
    return headers;
  }

  function alignIndexes(allRows, rows) {
    var indexes = [];
    var cursor = 0;
    var source = Array.isArray(allRows) && allRows.length ? allRows : rows;
    for (var i = 0; i < rows.length; i++) {
      var target = rowKey(rows[i]);
      var found = -1;
      var j;
      for (j = cursor; j < source.length; j++) {
        if (rowKey(source[j]) === target) { found = j; break; }
      }
      if (found < 0) {
        for (j = 0; j < source.length; j++) {
          if (rowKey(source[j]) === target) { found = j; break; }
        }
      }
      if (found < 0) found = i;
      indexes.push(found);
      cursor = found + 1;
    }
    return indexes;
  }

  function analysisCases(payload) {
    payload = payload || {};
    var columnIndex = payload.columnIndex != null ? Number(payload.columnIndex) : 0;
    var allRows = Array.isArray(payload.sourceRowsAll) ? payload.sourceRowsAll : null;
    var rows = Array.isArray(payload.sourceRows) ? payload.sourceRows : allRows;
    var values = Array.isArray(payload.values) ? payload.values
      : (Array.isArray(payload.rawData) ? payload.rawData : (Array.isArray(payload.data) ? payload.data : []));
    var cases = [];
    if (rows && rows.length && Array.isArray(rows[0])) {
      var indexes = alignIndexes(allRows || rows, rows);
      rows.forEach(function (row, i) {
        var value = numericOf(row[columnIndex]);
        if (value === null) return;
        cases.push({ analysisIndex: cases.length, sourceIndex: indexes[i], value: value, row: (allRows || rows)[indexes[i]] || row });
      });
      if (values.length && values.length !== cases.length) {
        var filtered = [];
        var cursor = 0;
        values.forEach(function (raw) {
          var want = numericOf(raw);
          if (want === null) return;
          var found = -1;
          for (var k = cursor; k < cases.length; k++) {
            if (cases[k].value === want) { found = k; break; }
          }
          if (found < 0) return;
          filtered.push({
            analysisIndex: filtered.length,
            sourceIndex: cases[found].sourceIndex,
            value: cases[found].value,
            row: cases[found].row
          });
          cursor = found + 1;
        });
        if (filtered.length === values.filter(function (v) { return numericOf(v) !== null; }).length) cases = filtered;
      }
      return cases;
    }
    values.forEach(function (raw, index) {
      var value = numericOf(raw);
      if (value === null) return;
      cases.push({ analysisIndex: cases.length, sourceIndex: index, value: value, row: [raw] });
    });
    return cases;
  }

  function mapFlags(payload, flags) {
    var cases = analysisCases(payload);
    var mapped = [];
    var uncertain = false;
    (flags || []).forEach(function (flag) {
      var analysisIndex = flag && flag.index != null ? Number(flag.index) : NaN;
      var hit = cases[analysisIndex];
      if (!hit) {
        uncertain = true;
        return;
      }
      mapped.push({
        analysisIndex: analysisIndex,
        sourceIndex: hit.sourceIndex,
        value: hit.value,
        tail: tailLabel(flag.type || flag.tail),
        row: hit.row
      });
    });
    return { cases: cases, flags: mapped, uncertain: uncertain };
  }

  function uniqueMappedFlags(mapped) {
    var seen = {};
    var unique = [];
    (mapped || []).slice().sort(function (a, b) { return a.sourceIndex - b.sourceIndex; }).forEach(function (flag) {
      if (seen[flag.sourceIndex]) return;
      seen[flag.sourceIndex] = true;
      unique.push(flag);
    });
    return unique;
  }

  function uniqueRowCount(payload, flags) {
    return uniqueMappedFlags(mapFlags(payload, flags).flags).length;
  }

  function sourceStatus(payload, excelReady) {
    payload = payload || {};
    var parsed = parseAddress(payload.dataSource);
    var rows = sourceRowsOf(payload);
    if (!excelReady) {
      return { enabled: false, reason: 'Excel source is unavailable.', ambiguous: true, parsed: parsed };
    }
    if (!parsed.ok && !(rows && rows.length && payload.sourceHeaders && payload.sourceHeaders.length > 1)) {
      return { enabled: true, reason: '', ambiguous: true, parsed: parsed, requestSource: true };
    }
    if (!rows || !rows.length) {
      return { enabled: true, reason: '', ambiguous: true, parsed: parsed, requestSource: true };
    }
    return { enabled: true, reason: '', ambiguous: !parsed.ok, parsed: parsed, requestSource: !parsed.ok };
  }

  function snapshotMatrix(headers, rows) {
    return [headers.map(cellText)].concat((rows || []).map(function (row) {
      return (row || []).map(cellText);
    }));
  }

  function sameSnapshot(expectedHeaders, expectedRows, liveHeaders, liveRows) {
    var left = snapshotMatrix(expectedHeaders, expectedRows);
    var right = snapshotMatrix(liveHeaders, liveRows);
    if (left.length !== right.length) return false;
    for (var i = 0; i < left.length; i++) {
      if (left[i].length !== right[i].length) return false;
      for (var j = 0; j < left[i].length; j++) {
        if (left[i][j] !== right[i][j]) return false;
      }
    }
    return true;
  }

  function inertValue(value) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'boolean') return value;
    var text = String(value);
    if (/^[=+\-@]/.test(text)) return "'" + text;
    return value;
  }

  function planExport(options) {
    options = options || {};
    var payload = options.payload || {};
    var flags = options.flags || [];
    var mapped = mapFlags(payload, flags);
    var unique = uniqueMappedFlags(mapped.flags);
    var rows = sourceRowsOf(payload) || [];
    var width = rows.reduce(function (max, row) { return Math.max(max, (row || []).length); }, (payload.sourceHeaders || []).length || 1);
    var headers = headersOf(payload, width);
    var parsed = parseAddress(options.dataSource || payload.dataSource);
    var dataStart = firstDataRow(parsed, true);
    var metaHeaders = META_FIELDS.map(function (name) { return uniqueMetaName(name, headers); });
    var columnIndex = payload.columnIndex != null ? Number(payload.columnIndex) : 0;
    var records = unique.map(function (flag) {
      var source = rows[flag.sourceIndex] || flag.row || [];
      var copy = [];
      for (var c = 0; c < width; c++) copy.push(source[c] === undefined ? '' : source[c]);
      var excelRow = dataStart != null ? dataStart + flag.sourceIndex : null;
      return {
        sourceIndex: flag.sourceIndex,
        excelRow: excelRow,
        tail: flag.tail,
        values: copy,
        meta: [
          parsed.sheet || payload.sheetName || '',
          excelRow,
          payload.column || payload.variableName || '',
          methodLabel(options.method, options.results),
          flag.tail
        ]
      };
    });
    return {
      ok: !mapped.uncertain,
      uncertain: mapped.uncertain,
      uniqueCount: unique.length,
      flagCount: (flags || []).length,
      headers: headers.concat(metaHeaders),
      sourceHeaders: headers,
      metaHeaders: metaHeaders,
      records: records,
      columnIndex: columnIndex,
      parsed: parsed,
      method: methodLabel(options.method, options.results),
      variable: payload.column || payload.variableName || 'Variable',
      sheetBase: sheetBaseName(payload.column || payload.variableName || 'Variable')
    };
  }

  function findExcel(win) {
    var current = win;
    var guard = 0;
    while (current && guard < 6) {
      try {
        if (current.Excel && typeof current.Excel.run === 'function') return current.Excel;
      } catch (_e) {}
      try {
        if (!current.parent || current.parent === current) break;
        current = current.parent;
      } catch (_e2) { break; }
      guard += 1;
    }
    return null;
  }

  function findOffice(win) {
    var current = win;
    var guard = 0;
    while (current && guard < 6) {
      try {
        if (current.Office && current.Office.context && current.Office.context.ui && current.Office.context.ui.messageParent) {
          return current.Office;
        }
      } catch (_e) {}
      try {
        if (!current.parent || current.parent === current) break;
        current = current.parent;
      } catch (_e2) { break; }
      guard += 1;
    }
    return null;
  }

  function findDialogWindow(win) {
    var current = win;
    var guard = 0;
    while (current && guard < 6) {
      try {
        if (current.Office && current.Office.context && current.Office.context.ui && current.Office.context.ui.messageParent) {
          return current;
        }
      } catch (_e) {}
      try {
        if (!current.parent || current.parent === current) break;
        current = current.parent;
      } catch (_e2) { break; }
      guard += 1;
    }
    return null;
  }

  function excelReady(win) {
    return !!(findExcel(win) || findOffice(win));
  }

  function padRow(row, width) {
    var copy = (row || []).slice();
    while (copy.length < width) copy.push('');
    return copy.slice(0, width);
  }

  function writePlan(ExcelApi, plan, live) {
    var createdName = null;
    return ExcelApi.run(function (context) {
      var sheets = context.workbook.worksheets;
      sheets.load('items/name');
      return context.sync().then(function () {
        var taken = {};
        sheets.items.forEach(function (sheet) { taken[String(sheet.name).toLowerCase()] = true; });
        createdName = uniqueSheetName(plan.sheetBase, taken);
        var sheet = sheets.add(createdName);
        var width = plan.headers.length;
        var matrix = [plan.headers.map(inertValue)].concat(plan.records.map(function (record) {
          return record.values.map(inertValue).concat(record.meta.map(inertValue));
        }));
        var start = 0;
        function writeBatch() {
          if (start >= matrix.length) return context.sync();
          var chunk = matrix.slice(start, start + BATCH).map(function (row) { return padRow(row, width); });
          sheet.getRangeByIndexes(start, 0, chunk.length, width).values = chunk;
          start += chunk.length;
          return context.sync().then(writeBatch);
        }
        return writeBatch().then(function () {
          if (live && live.numberFormat && live.numberFormat.length) {
            plan.records.forEach(function (record, r) {
              var formats = live.numberFormat[record.sourceIndex + (live.headerRows || 1)] || live.numberFormat[record.sourceIndex];
              if (!formats) return;
              var sourceWidth = plan.sourceHeaders.length;
              sheet.getRangeByIndexes(r + 1, 0, 1, sourceWidth).numberFormat = [padRow(formats, sourceWidth)];
            });
          }
          plan.records.forEach(function (record, r) {
            record.values.forEach(function (value, c) {
              if (typeof value === 'string' && /^[=+\-@']/.test(value)) {
                sheet.getRangeByIndexes(r + 1, c, 1, 1).numberFormat = [['@']];
              }
            });
            var flagCell = sheet.getRangeByIndexes(r + 1, plan.columnIndex, 1, 1);
            flagCell.format.fill.color = HIGHLIGHT;
          });
          sheet.freezePanes.freezeRows(1);
          var tableRange = sheet.getRangeByIndexes(0, 0, matrix.length, width);
          try { sheet.autoFilter.apply(tableRange); } catch (_filter) {
            try { tableRange.autoFilter = true; } catch (_filter2) {}
          }
          sheet.activate();
          var used = sheet.getUsedRange();
          used.load('rowCount');
          return context.sync().then(function () {
            if (used.rowCount !== plan.records.length + 1) {
              throw new Error('The outlier worksheet row count did not match the flagged rows.');
            }
            return createdName;
          });
        });
      });
    }).catch(function (error) {
      if (!createdName) throw error;
      return ExcelApi.run(function (context) {
        var sheet = context.workbook.worksheets.getItemOrNullObject(createdName);
        sheet.load('name');
        return context.sync().then(function () {
          if (!sheet.isNullObject) sheet.delete();
          return context.sync();
        });
      }).catch(function () {}).then(function () { throw error; });
    });
  }

  function readLiveSource(ExcelApi, parsed) {
    return ExcelApi.run(function (context) {
      var sheet = parsed.sheet
        ? context.workbook.worksheets.getItem(parsed.sheet)
        : context.workbook.worksheets.getActiveWorksheet();
      var range = sheet.getRange(parsed.range);
      range.load(['values', 'numberFormat', 'rowCount', 'columnCount']);
      sheet.load('name');
      return context.sync().then(function () {
        var values = range.values || [];
        return {
          sheet: sheet.name,
          headers: values[0] || [],
          rows: values.slice(1),
          numberFormat: range.numberFormat || [],
          headerRows: 1
        };
      });
    });
  }

  function installHostRelay(target) {
    var win = target || (typeof window !== 'undefined' ? window : null);
    if (!win || win.__statisticoOutlierHostRelay) return;
    if (typeof win.addEventListener !== 'function') return;
    win.__statisticoOutlierHostRelay = true;
    win.addEventListener('message', function (event) {
      var data = event && event.data;
      if (!data || data.action !== 'outlierWorksheetHostRelay' || !data.message) return;
      try {
        if (win.Office && win.Office.context && win.Office.context.ui && typeof win.Office.context.ui.messageParent === 'function') {
          win.Office.context.ui.messageParent(JSON.stringify(data.message));
          return;
        }
      } catch (_e) {}
      try {
        if (win.parent && win.parent !== win && typeof win.parent.postMessage === 'function') {
          win.parent.postMessage(data, '*');
        }
      } catch (_e2) {}
    });
  }

  function sendToHost(win, message) {
    var current = win;
    var guard = 0;
    while (current && guard < 6) {
      try {
        if (current.Office && current.Office.context && current.Office.context.ui && typeof current.Office.context.ui.messageParent === 'function') {
          if (current === win) {
            current.Office.context.ui.messageParent(JSON.stringify(message));
            return 'direct';
          }
          break;
        }
      } catch (_e) {}
      try {
        if (!current.parent || current.parent === current) break;
        current = current.parent;
      } catch (_e2) { break; }
      guard += 1;
    }
    if (win && win.parent && win.parent !== win && typeof win.parent.postMessage === 'function') {
      win.parent.postMessage({ action: 'outlierWorksheetHostRelay', message: message }, '*');
      return 'relay';
    }
    throw new Error('Excel source is unavailable.');
  }

  function hostRequest(office, payload) {
    return new Promise(function (resolve, reject) {
      var here = typeof window !== 'undefined' ? window : null;
      installHostRelay(here);
      var dialogWin = findDialogWindow(here);
      var hostOffice = (dialogWin && dialogWin.Office) || office;
      var requestId = 'ow-' + Date.now() + '-' + Math.random().toString(16).slice(2);
      var timer = setTimeout(function () {
        cleanup();
        reject(new Error('The Excel host did not finish the outlier worksheet.'));
      }, 90000);
      function onMessage(arg) {
        try {
          var message = typeof arg === 'string' ? JSON.parse(arg) : (arg && arg.message ? JSON.parse(arg.message) : arg);
          if (!message || (message.action !== 'outlierWorksheetResult' && message.action !== 'outlierSheetActivated') || message.requestId !== requestId) return;
          cleanup();
          if (message.ok) resolve(message.name || true);
          else reject(new Error(message.error || 'The outlier worksheet could not be created.'));
        } catch (_e) {}
      }
      function cleanup() {
        clearTimeout(timer);
        window.removeEventListener('message', onWindow);
        if (dialogWin && dialogWin !== window) {
          try { dialogWin.removeEventListener('message', onWindow); } catch (_e2) {}
        }
      }
      function onWindow(event) {
        if (event && event.data) onMessage(event.data);
      }
      try {
        hostOffice.context.ui.addHandlerAsync(hostOffice.EventType.DialogParentMessageReceived, onMessage);
      } catch (_e) {}
      window.addEventListener('message', onWindow);
      if (dialogWin && dialogWin !== window) {
        try { dialogWin.addEventListener('message', onWindow); } catch (_e3) {}
      }
      try {
        sendToHost(here, {
          action: payload && payload.activateName ? 'activateWorksheet' : 'createOutlierWorksheet',
          requestId: requestId,
          name: payload && payload.activateName,
          payload: payload
        });
      } catch (error) {
        cleanup();
        reject(error);
      }
    });
  }

  function createWorksheet(options) {
    options = options || {};
    var plan = options.plan || planExport(options);
    if (plan.uncertain) {
      return Promise.reject(new Error('Flagged rows could not be matched to the source dataset. Refresh the analysis.'));
    }
    if (!plan.records.length) {
      return Promise.reject(new Error('No flagged rows to export.'));
    }
    var payload = options.payload || {};
    if (options.requestedRange) payload = Object.assign({}, payload, { dataSource: options.requestedRange });
    var parsed = parseAddress(payload.dataSource);
    plan.parsed = parsed.ok ? parsed : plan.parsed;
    var office = options.Office || findOffice(typeof window !== 'undefined' ? window : null);
    if (!options.Excel && office) {
      return hostRequest(office, {
        payload: payload,
        flags: options.flags,
        method: options.method,
        results: options.results,
        requestedRange: options.requestedRange || ''
      });
    }
    var ExcelApi = options.Excel || findExcel(typeof window !== 'undefined' ? window : null);

    function afterLive(live) {
      if (live) {
        var expectedHeaders = payload.sourceHeaders || live.headers;
        var expectedRows = sourceRowsOf(payload);
        if (expectedRows && expectedRows.length) {
          if (!sameSnapshot(expectedHeaders, expectedRows, live.headers, live.rows)) {
            return Promise.reject(new Error('The Excel source changed. Refresh the analysis before creating the worksheet.'));
          }
        } else {
          var livePayload = Object.assign({}, payload, {
            sourceHeaders: live.headers,
            sourceRows: live.rows,
            sourceRowsAll: live.rows,
            dataSource: payload.dataSource
          });
          var livePlan = planExport({
            payload: livePayload,
            flags: options.flags,
            method: options.method,
            results: options.results
          });
          if (livePlan.uniqueCount !== plan.uniqueCount) {
            return Promise.reject(new Error('The source range does not align with the analysis sample. Refresh and try again.'));
          }
          plan = livePlan;
        }
        plan.parsed.sheet = live.sheet || plan.parsed.sheet;
        plan.records.forEach(function (record, i) {
          record.meta[0] = plan.parsed.sheet || record.meta[0];
          if (plan.parsed.ok) record.excelRow = firstDataRow(plan.parsed, true) + record.sourceIndex;
          record.meta[1] = record.excelRow;
          if (live.rows[record.sourceIndex]) record.values = live.rows[record.sourceIndex].slice();
        });
      }
      return writePlan(ExcelApi, plan, live);
    }

    if (ExcelApi && parsed && parsed.ok) {
      return readLiveSource(ExcelApi, parsed).then(afterLive);
    }
    if (ExcelApi && options.allowSnapshotWrite) {
      return writePlan(ExcelApi, plan, null);
    }
    return Promise.reject(new Error('Excel source is unavailable.'));
  }

  function writeFromHost(message) {
    var body = message && message.payload ? message.payload : message;
    var payload = body.payload || {};
    if (body.requestedRange) payload = Object.assign({}, payload, { dataSource: body.requestedRange });
    var plan = planExport({
      payload: payload,
      flags: body.flags,
      method: body.method,
      results: body.results
    });
    return createWorksheet({
      plan: plan,
      payload: payload,
      flags: body.flags,
      method: body.method,
      results: body.results,
      Excel: typeof Excel !== 'undefined' ? Excel : null,
      allowSnapshotWrite: true
    });
  }

  function activateSheet(name) {
    if (!name) return Promise.resolve();
    var office = findOffice(typeof window !== 'undefined' ? window : null);
    if (office) return hostRequest(office, { activateName: name });
    var ExcelApi = findExcel(typeof window !== 'undefined' ? window : null);
    if (!ExcelApi) return Promise.resolve();
    return ExcelApi.run(function (context) {
      context.workbook.worksheets.getItem(name).activate();
      return context.sync();
    });
  }

  function recordsMatrix(plan) {
    plan = plan || {};
    var headers = Array.isArray(plan.headers) ? plan.headers.slice() : [];
    var rows = (plan.records || []).map(function (record) {
      return (record.values || []).map(cellText).concat((record.meta || []).map(cellText));
    });
    return [headers].concat(rows);
  }

  function formatRecordValue(value, decimals) {
    var text = cellText(value);
    var number = numericOf(value);
    if (number === null) return text;
    if (Number.isInteger(number) && String(value).indexOf('.') < 0 && String(value).indexOf('e') < 0 && String(value).indexOf('E') < 0) {
      return text;
    }
    var places = Number(decimals);
    if (!Number.isFinite(places) || places < 0) places = 2;
    if (places > 6) places = 6;
    var fixed = Number.prototype.__statisticoToFixedOriginal || Number.prototype.toFixed;
    return fixed.call(number, places);
  }

  function displayMatrix(plan, decimals) {
    return recordsMatrix(plan).map(function (row, rowIndex) {
      if (rowIndex === 0) return row;
      return row.map(function (value) { return formatRecordValue(value, decimals); });
    });
  }

  function recordsTsv(plan, decimals) {
    return displayMatrix(plan, decimals).map(function (row) {
      return row.map(function (value) {
        var text = String(value == null ? '' : value);
        return /[\t\n"]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
      }).join('\t');
    }).join('\n');
  }

  function copyWithExec(text) {
    if (typeof document === 'undefined') return false;
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.focus();
    area.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (_e) { ok = false; }
    document.body.removeChild(area);
    return !!ok;
  }

  function copyRecords(text) {
    if (copyWithExec(text)) return Promise.resolve();
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return Promise.reject(new Error('Copy failed.'));
  }

  function closeRecordsPopup(doc) {
    var overlay = doc.getElementById('outlierRecordsOverlay');
    if (!overlay) return;
    overlay.hidden = true;
    overlay.classList.remove('is-open');
  }

  function showRecordsPopup(doc, plan) {
    var overlay = doc.getElementById('outlierRecordsOverlay');
    if (!overlay) {
      overlay = doc.createElement('div');
      overlay.id = 'outlierRecordsOverlay';
      overlay.className = 'outlier-records-overlay';
      overlay.innerHTML = '<div class="outlier-records-dialog" role="dialog" aria-modal="true" aria-labelledby="outlierRecordsTitle"><div class="outlier-records-header"><div class="outlier-records-title" id="outlierRecordsTitle"></div><div class="outlier-records-actions"><label class="outlier-records-decimals">Decimals <select class="outlier-records-decimal-select" aria-label="Decimals"><option value="0">0</option><option value="1">1</option><option value="2" selected>2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option><option value="6">6</option></select></label><button type="button" class="outlier-records-copy">Copy</button><button type="button" class="outlier-records-close">Close</button></div></div><div class="outlier-records-body"><table class="outlier-records-table"><thead></thead><tbody></tbody></table></div></div>';
      doc.body.appendChild(overlay);
      overlay.addEventListener('click', function (event) {
        if (event.target === overlay) closeRecordsPopup(doc);
      });
      overlay.querySelector('.outlier-records-close').addEventListener('click', function () {
        closeRecordsPopup(doc);
      });
      overlay.querySelector('.outlier-records-decimal-select').addEventListener('change', function () {
        renderRecordsPopup(doc, overlay._recordsPlan, Number(this.value));
      });
      overlay.querySelector('.outlier-records-copy').addEventListener('click', function () {
        var button = this;
        var decimals = Number(overlay.querySelector('.outlier-records-decimal-select').value);
        copyRecords(recordsTsv(overlay._recordsPlan, decimals)).then(function () {
          button.textContent = 'Copied';
          setTimeout(function () { button.textContent = 'Copy'; }, 1400);
        }).catch(function () {
          button.textContent = 'Copy failed';
          setTimeout(function () { button.textContent = 'Copy'; }, 1400);
        });
      });
      doc.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && overlay.classList.contains('is-open')) closeRecordsPopup(doc);
      });
    }
    overlay._recordsPlan = plan;
    var select = overlay.querySelector('.outlier-records-decimal-select');
    select.value = '2';
    renderRecordsPopup(doc, plan, 2);
    overlay.hidden = false;
    overlay.classList.add('is-open');
    var closeBtn = overlay.querySelector('.outlier-records-close');
    if (closeBtn && closeBtn.focus) closeBtn.focus();
  }

  function renderRecordsPopup(doc, plan, decimals) {
    var overlay = doc.getElementById('outlierRecordsOverlay');
    if (!overlay) return;
    var matrix = displayMatrix(plan, decimals);
    var title = overlay.querySelector('#outlierRecordsTitle');
    var thead = overlay.querySelector('thead');
    var tbody = overlay.querySelector('tbody');
    var flagIndex = plan && plan.columnIndex != null ? Number(plan.columnIndex) : -1;
    title.textContent = 'Outlier records (' + ((plan && plan.records && plan.records.length) || 0) + ')';
    thead.innerHTML = '';
    tbody.innerHTML = '';
    var headRow = doc.createElement('tr');
    (matrix[0] || []).forEach(function (header, index) {
      var th = doc.createElement('th');
      th.textContent = header;
      var numericColumn = matrix.slice(1).some(function (row) {
        return numericOf(row[index]) !== null;
      });
      if (numericColumn) th.classList.add('is-numeric');
      if (index === flagIndex) th.classList.add('is-flagged');
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    matrix.slice(1).forEach(function (row) {
      var tr = doc.createElement('tr');
      row.forEach(function (value, index) {
        var td = doc.createElement('td');
        td.textContent = value;
        if (numericOf(value) !== null) td.classList.add('is-numeric');
        if (index === flagIndex) td.classList.add('is-flagged');
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  }

  function bindAction(options) {
    options = options || {};
    var doc = options.document || document;
    var button = doc.getElementById(options.buttonId || 'outlierSheetBtn');
    if (!button) {
      button = doc.createElement('button');
      button.type = 'button';
      button.id = options.buttonId || 'outlierSheetBtn';
      button.className = 'outlier-sheet-btn';
    }
    button.title = TOOLTIP;
    var status = doc.getElementById(options.statusId || 'outlierSheetStatus');
    if (!status) {
      status = doc.createElement('span');
      status.id = options.statusId || 'outlierSheetStatus';
      status.className = 'outlier-sheet-status';
    }
    var openBtn = doc.getElementById(options.openId || 'outlierSheetOpen');
    if (!openBtn) {
      openBtn = doc.createElement('button');
      openBtn.type = 'button';
      openBtn.id = options.openId || 'outlierSheetOpen';
      openBtn.className = 'outlier-sheet-open';
      openBtn.textContent = 'Open sheet';
      openBtn.hidden = true;
    }
    var rangeBox = doc.getElementById(options.rangeId || 'outlierSheetRange');
    if (!rangeBox) {
      rangeBox = doc.createElement('div');
      rangeBox.id = options.rangeId || 'outlierSheetRange';
      rangeBox.className = 'outlier-sheet-range';
      rangeBox.hidden = true;
      rangeBox.innerHTML = '<input type="text" id="outlierSheetRangeInput" placeholder="Sheet1!A1:D5001" aria-label="Source table or range"><button type="button" class="outlier-sheet-open" id="outlierSheetRangeGo">Use range</button>';
    }
    function slots() {
      return {
        details: doc.getElementById(options.detailsSlotId || 'outlierSheetSlotDetails'),
        summary: doc.getElementById(options.summarySlotId || 'outlierSheetSlotSummary')
      };
    }

    function place() {
      var where = slots();
      var detailsVisible = typeof options.detailsVisible === 'function' ? options.detailsVisible() : false;
      var target = detailsVisible ? where.details : where.summary;
      if (!target) target = where.details || where.summary;
      if (!target) return;
      target.appendChild(button);
      target.appendChild(status);
    }

    function current() {
      return typeof options.getState === 'function' ? options.getState() : {};
    }

    function refresh() {
      var state = current();
      var payload = state.payload || {};
      var flags = state.flags || [];
      var count = uniqueRowCount(payload, flags);
      button.textContent = 'Show outlier records (' + count + ')';
      button.title = TOOLTIP;
      var disableReason = '';
      if (!count) disableReason = 'No flagged rows to show.';
      button.disabled = !!disableReason;
      button.title = disableReason ? (TOOLTIP + ' ' + disableReason) : TOOLTIP;
      if (status.textContent === 'No flagged rows to show.' || status.textContent === disableReason) {
        status.textContent = '';
      }
      status.hidden = !status.textContent;
      openBtn.hidden = true;
      rangeBox.hidden = true;
      place();
    }

    function setStatus(text) {
      status.textContent = text || '';
      status.hidden = !status.textContent;
    }

    button.addEventListener('click', function () {
      if (button.disabled) return;
      var state = current();
      var plan = planExport({
        payload: state.payload || {},
        flags: state.flags || [],
        method: state.method,
        results: state.results
      });
      if (plan.uncertain) {
        setStatus('Flagged rows could not be matched to the source dataset. Refresh the analysis.');
        return;
      }
      if (!plan.records.length) {
        setStatus('No flagged rows to show.');
        return;
      }
      setStatus('');
      showRecordsPopup(doc, plan);
    });

    refresh();
    return { refresh: refresh, place: place };
  }

  return {
    TOOLTIP: TOOLTIP,
    META_FIELDS: META_FIELDS,
    numericOf: numericOf,
    parseAddress: parseAddress,
    sheetBaseName: sheetBaseName,
    uniqueSheetName: uniqueSheetName,
    methodLabel: methodLabel,
    analysisCases: analysisCases,
    mapFlags: mapFlags,
    uniqueMappedFlags: uniqueMappedFlags,
    uniqueRowCount: uniqueRowCount,
    sourceStatus: sourceStatus,
    sameSnapshot: sameSnapshot,
    inertValue: inertValue,
    planExport: planExport,
    recordsMatrix: recordsMatrix,
    formatRecordValue: formatRecordValue,
    displayMatrix: displayMatrix,
    recordsTsv: recordsTsv,
    showRecordsPopup: showRecordsPopup,
    closeRecordsPopup: closeRecordsPopup,
    findExcel: findExcel,
    excelReady: excelReady,
    createWorksheet: createWorksheet,
    writeFromHost: writeFromHost,
    writePlan: writePlan,
    activateSheet: activateSheet,
    bindAction: bindAction,
    installHostRelay: installHostRelay,
    sendToHost: sendToHost
  };
});

if (typeof window !== 'undefined') {
  try { window.StatisticoOutlierWorksheet.installHostRelay(window); } catch (_relay) {}
}
