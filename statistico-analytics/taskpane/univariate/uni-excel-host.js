/* Excel selection and transformed-column writes requested by univariate dialogs. */
(function (global) {
  'use strict';

  function columnLetter(index) {
    var n = index + 1;
    var letters = '';
    while (n > 0) {
      var rem = (n - 1) % 26;
      letters = String.fromCharCode(65 + rem) + letters;
      n = Math.floor((n - 1) / 26);
    }
    return letters;
  }

  function sheetOf(ctx, name) {
    if (name) return ctx.workbook.worksheets.getItem(name);
    return ctx.workbook.worksheets.getActiveWorksheet();
  }

  function selectRows(message) {
    var rows = (message.rows || []).map(Number).filter(function (row) { return isFinite(row) && row >= 1; });
    if (!rows.length || typeof Excel === 'undefined' || !Excel.run) return;
    rows.sort(function (a, b) { return a - b; });
    var column = isFinite(message.column) ? Number(message.column) : 0;
    Excel.run(function (ctx) {
      var sheet = sheetOf(ctx, message.sheet);
      var limited = rows.slice(0, 180);
      var address = limited.map(function (row) { return columnLetter(column) + row; }).join(',');
      sheet.getRanges(address).select();
      return ctx.sync();
    }).catch(function () {});
  }

  function writeColumn(message) {
    var cells = (message.cells || []).filter(function (cell) {
      return cell && isFinite(Number(cell.row)) && Number(cell.row) >= 1;
    });
    if (!cells.length || typeof Excel === 'undefined' || !Excel.run) return;
    var column = isFinite(message.column) ? Number(message.column) : 0;
    var rows = cells.map(function (cell) { return Number(cell.row); });
    var firstExcelRow = Math.min.apply(null, rows);
    var lastExcelRow = Math.max.apply(null, rows);
    var headerExcelRow = isFinite(message.headerRow) && Number(message.headerRow) >= 1
      ? Number(message.headerRow)
      : (firstExcelRow > 1 ? firstExcelRow - 1 : 1);
    var byRow = {};
    cells.forEach(function (cell) {
      var value = cell.value;
      if (value == null || value === '') byRow[Number(cell.row)] = '';
      else if (typeof value === 'number' && isFinite(value)) byRow[Number(cell.row)] = value;
      else if (isFinite(Number(value)) && String(value).trim() !== '') byRow[Number(cell.row)] = Number(value);
      else byRow[Number(cell.row)] = '';
    });

    function columnBlock() {
      var start = Math.min(headerExcelRow, firstExcelRow);
      var end = Math.max(headerExcelRow, lastExcelRow);
      var values = [];
      for (var r = start; r <= end; r++) {
        if (Object.prototype.hasOwnProperty.call(byRow, r)) values.push([byRow[r]]);
        else if (r === headerExcelRow) values.push([message.header || 'Transformed']);
        else values.push(['']);
      }
      return { start: start, values: values };
    }

    function nextColumn(sheetName) {
      return Excel.run(function (ctx) {
        var sheet = sheetOf(ctx, sheetName);
        var used = sheet.getUsedRange(true);
        used.load('columnIndex,columnCount');
        return ctx.sync().then(function () {
          return Math.max(column, (used.columnIndex || 0) + (used.columnCount || 0));
        });
      }).catch(function () { return column; });
    }

    function commit(sheetName, target) {
      var block = columnBlock();
      return Excel.run(function (ctx) {
        var sheet = sheetOf(ctx, sheetName);
        sheet.getRangeByIndexes(block.start - 1, target, block.values.length, 1).values = block.values;
        return ctx.sync();
      });
    }

    function writeOn(sheetName) {
      return nextColumn(sheetName).then(function (target) {
        return commit(sheetName, target);
      });
    }

    writeOn(message.sheet || null).catch(function () {
      if (!message.sheet) throw new Error('no sheet');
      return writeOn(null);
    }).catch(function (error) {
      console.error('Transformed column was not written.', error);
    });
  }

  function reply(dialog, payload) {
    if (!dialog || typeof dialog.messageChild !== 'function') return;
    try { dialog.messageChild(JSON.stringify(payload)); } catch (_e) {}
  }

  function createOutlierWorksheet(message, dialog) {
    var writer = global.StatisticoOutlierWorksheet;
    if (!writer || typeof writer.writeFromHost !== 'function') {
      reply(dialog, {
        action: 'outlierWorksheetResult',
        requestId: message.requestId,
        ok: false,
        error: 'The outlier worksheet writer is unavailable.'
      });
      return;
    }
    writer.writeFromHost(message).then(function (name) {
      reply(dialog, {
        action: 'outlierWorksheetResult',
        requestId: message.requestId,
        ok: true,
        name: name
      });
    }).catch(function (error) {
      reply(dialog, {
        action: 'outlierWorksheetResult',
        requestId: message.requestId,
        ok: false,
        error: (error && error.message) || 'The outlier worksheet could not be created.'
      });
    });
  }

  function activateWorksheet(message, dialog) {
    var name = message && message.name;
    if (!name || typeof Excel === 'undefined' || !Excel.run) {
      reply(dialog, {
        action: 'outlierSheetActivated',
        requestId: message && message.requestId,
        ok: false,
        error: 'The outlier sheet could not be opened.'
      });
      return;
    }
    Excel.run(function (context) {
      context.workbook.worksheets.getItem(name).activate();
      return context.sync();
    }).then(function () {
      reply(dialog, {
        action: 'outlierSheetActivated',
        requestId: message.requestId,
        ok: true,
        name: name
      });
    }).catch(function (error) {
      reply(dialog, {
        action: 'outlierSheetActivated',
        requestId: message.requestId,
        ok: false,
        error: (error && error.message) || 'The outlier sheet could not be opened.'
      });
    });
  }

  function handle(message, dialog) {
    if (!message) return false;
    if (message.action === 'selectRows') {
      selectRows(message);
      return true;
    }
    if (message.action === 'writeTransformedColumn') {
      writeColumn(message);
      return true;
    }
    if (message.action === 'createOutlierWorksheet') {
      createOutlierWorksheet(message, dialog);
      return true;
    }
    if (message.action === 'activateWorksheet') {
      activateWorksheet(message, dialog);
      return true;
    }
    return false;
  }

  global.UniExcelHost = { handle: handle };
})(typeof window !== 'undefined' ? window : globalThis);
