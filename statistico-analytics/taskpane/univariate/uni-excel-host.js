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
    var cells = message.cells || [];
    if (!cells.length || typeof Excel === 'undefined' || !Excel.run) return;
    var column = isFinite(message.column) ? Number(message.column) : 0;
    Excel.run(function (ctx) {
      var sheet = sheetOf(ctx, message.sheet);
      var headerRow = Math.min.apply(null, cells.map(function (cell) { return cell.row; })) - 1;
      sheet.getRangeByIndexes(Math.max(0, headerRow), column, 1, 1).values = [[message.header || 'Transformed']];
      var ordered = cells.slice().sort(function (a, b) { return a.row - b.row; });
      var runStart = 0;
      function flush(end) {
        var run = ordered.slice(runStart, end);
        if (!run.length) return;
        var contiguous = run.every(function (cell, idx) { return cell.row === run[0].row + idx; });
        if (!contiguous) {
          run.forEach(function (cell) {
            sheet.getRangeByIndexes(cell.row - 1, column, 1, 1).values = [[cell.value]];
          });
          return;
        }
        sheet.getRangeByIndexes(run[0].row - 1, column, run.length, 1).values = run.map(function (cell) {
          return [cell.value === '' || cell.value == null ? '' : cell.value];
        });
      }
      for (var i = 1; i <= ordered.length; i++) {
        if (i === ordered.length || ordered[i].row !== ordered[i - 1].row + 1) {
          flush(i);
          runStart = i;
        }
      }
      sheet.getRangeByIndexes(Math.max(0, headerRow), column, 1, 1).select();
      return ctx.sync();
    }).catch(function () {});
  }

  function handle(message) {
    if (!message) return false;
    if (message.action === 'selectRows') {
      selectRows(message);
      return true;
    }
    if (message.action === 'writeTransformedColumn') {
      writeColumn(message);
      return true;
    }
    return false;
  }

  global.UniExcelHost = { handle: handle };
})(typeof window !== 'undefined' ? window : globalThis);
