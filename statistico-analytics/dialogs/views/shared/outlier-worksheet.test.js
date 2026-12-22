const Worksheet = require('./outlier-worksheet');

function detectIqr(data) {
  const sorted = [...data].sort((a, b) => a - b);
  const n = sorted.length;
  const q1 = sorted[Math.floor(n * 0.25)];
  const q3 = sorted[Math.floor(n * 0.75)];
  const iqr = q3 - q1;
  const lowerBound = q1 - 1.5 * iqr;
  const upperBound = q3 + 1.5 * iqr;
  return data.map((val, idx) => ({
    value: val,
    index: idx,
    isOutlier: val < lowerBound || val > upperBound,
    type: val < lowerBound ? 'lower' : (val > upperBound ? 'upper' : null)
  })).filter((item) => item.isOutlier);
}

function detectZ(data) {
  const mean = data.reduce((a, b) => a + b, 0) / data.length;
  const variance = data.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / data.length;
  const stdDev = Math.sqrt(variance);
  return data.map((val, idx) => {
    const zScore = (val - mean) / stdDev;
    return {
      value: val,
      index: idx,
      type: zScore < -3 ? 'lower' : (zScore > 3 ? 'upper' : null)
    };
  }).filter((item) => item.type);
}

function norm4Fixture() {
  const headers = ['ID', 'Site', 'Norm4', 'Batch'];
  const rows = [];
  const values = [];
  for (let i = 0; i < 5000; i++) {
    let value = 0;
    if (i < 16) value = -10 - i / 100;
    else if (i >= 4984) value = 10 + (i - 4984) / 100;
    const id = String(i + 1).padStart(4, '0');
    rows.push([id, i % 2 ? 'North' : 'South', value, 'formula-batch']);
    values.push(value);
  }
  return {
    column: 'Norm4',
    variableName: 'Norm4',
    columnIndex: 2,
    values,
    dataSource: 'Data!A1:D5001',
    sourceHeaders: headers,
    sourceRows: rows,
    sourceRowsAll: rows
  };
}

describe('Create outlier worksheet planning', () => {
  test('Norm4 1.5 × IQR flags 32 of 5,000 and exports one header plus 32 full source rows', () => {
    const payload = norm4Fixture();
    const flags = detectIqr(payload.values);
    expect(flags).toHaveLength(32);
    const plan = Worksheet.planExport({ payload, flags, method: 'iqr' });
    expect(plan.uniqueCount).toBe(32);
    expect(plan.records).toHaveLength(32);
    expect(plan.headers.slice(0, 4)).toEqual(['ID', 'Site', 'Norm4', 'Batch']);
    expect(plan.headers.slice(4)).toEqual(['Source sheet', 'Excel row', 'Flagged variable', 'Method', 'Tail']);
    expect(plan.records[0].values).toEqual(['0001', 'South', -10, 'formula-batch']);
    expect(plan.records[0].excelRow).toBe(2);
    expect(plan.records[0].meta[0]).toBe('Data');
    expect(plan.records[31].values[0]).toBe('5000');
    expect(plan.records[31].excelRow).toBe(5001);
  });

  test('By Value and By Index flags export the same source rows', () => {
    const payload = norm4Fixture();
    const flags = detectIqr(payload.values);
    const byIndex = flags.slice().sort((a, b) => a.index - b.index);
    const byValue = flags.slice().sort((a, b) => a.value - b.value || a.index - b.index);
    const left = Worksheet.planExport({ payload, flags: byIndex, method: 'iqr' });
    const right = Worksheet.planExport({ payload, flags: byValue, method: 'iqr' });
    expect(left.records.map((row) => row.sourceIndex)).toEqual(right.records.map((row) => row.sourceIndex));
    expect(left.records.map((row) => row.excelRow)).toEqual(right.records.map((row) => row.excelRow));
  });

  test('missing source rows keep physical Excel identity and duplicate values stay distinct', () => {
    const payload = {
      column: 'Norm4',
      columnIndex: 1,
      values: [1, 1, 40, 1],
      dataSource: 'Sheet1!B2:C7',
      sourceHeaders: ['ID', 'Norm4'],
      sourceRows: [
        ['A', 1],
        ['B', ''],
        ['C', 1],
        ['D', 40],
        ['E', 1]
      ]
    };
    const flags = [{ index: 2, value: 40, type: 'upper' }, { index: 0, value: 1, type: 'lower' }, { index: 1, value: 1, type: 'lower' }];
    const plan = Worksheet.planExport({ payload, flags, method: 'iqr' });
    expect(plan.records.map((row) => row.values[0])).toEqual(['A', 'C', 'D']);
    expect(plan.records.map((row) => row.excelRow)).toEqual([3, 5, 6]);
    expect(plan.uniqueCount).toBe(3);
  });

  test('each detector can supply flags without recomputing from rounded values', () => {
    const payload = {
      column: 'X',
      columnIndex: 0,
      values: [0, 0, 0, 0, 12.34567],
      dataSource: 'Data!A1:A6',
      sourceHeaders: ['X'],
      sourceRows: [[0], [0], [0], [0], [12.34567]]
    };
    const zFlags = [{ index: 4, value: 12.34567, type: 'upper' }];
    const plan = Worksheet.planExport({ payload, flags: zFlags, method: 'zscore' });
    expect(plan.records[0].values[0]).toBe(12.34567);
    expect(plan.method).toBe('Z-score |z| > 3');
    expect(Worksheet.methodLabel('grubbs')).toBe('Grubbs α = 0.05');
    expect(Worksheet.methodLabel('mad')).toBe('MAD modified Z > 3.5');
  });

  test('zero flags stay empty and duplicate sheet names get a suffix', () => {
    const payload = norm4Fixture();
    expect(Worksheet.uniqueRowCount(payload, [])).toBe(0);
    expect(Worksheet.uniqueSheetName('Outliers_Norm4', { outliers_norm4: true })).toBe('Outliers_Norm4_2');
    expect(Worksheet.sheetBaseName('Norm4')).toBe('Outliers_Norm4');
  });

  test('stale reordered source rows fail snapshot comparison', () => {
    const payload = norm4Fixture();
    const reversed = payload.sourceRows.slice().reverse();
    expect(Worksheet.sameSnapshot(payload.sourceHeaders, payload.sourceRows, payload.sourceHeaders, payload.sourceRows)).toBe(true);
    expect(Worksheet.sameSnapshot(payload.sourceHeaders, payload.sourceRows, payload.sourceHeaders, reversed)).toBe(false);
  });

  test('literal formula-like text stays inert and observation index is not the Excel row', () => {
    expect(Worksheet.inertValue('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(Worksheet.parseAddress('Data!A1:D5001').startRow).toBe(1);
    const payload = norm4Fixture();
    const plan = Worksheet.planExport({
      payload,
      flags: [{ index: 0, value: payload.values[0], type: 'lower' }],
      method: 'iqr'
    });
    expect(plan.records[0].excelRow).not.toBe(0);
    expect(plan.records[0].excelRow).toBe(2);
  });

  test('unavailable Excel source disables the action with a reason', () => {
    const status = Worksheet.sourceStatus({ dataSource: '', values: [1, 2, 3] }, false);
    expect(status.enabled).toBe(false);
    expect(status.reason).toMatch(/unavailable/i);
  });

  test('dialog writes go to the Excel host instead of dialog Excel.run', async () => {
    const payload = norm4Fixture();
    const flags = detectIqr(payload.values);
    const sent = [];
    global.window = global;
    let handler = null;
    global.Office = {
      EventType: { DialogParentMessageReceived: 'dialogParentMessageReceived' },
      context: {
        ui: {
          messageParent(text) {
            const message = JSON.parse(text);
            sent.push(message);
            if (handler) {
              handler({
                message: JSON.stringify({
                  action: 'outlierWorksheetResult',
                  requestId: message.requestId,
                  ok: true,
                  name: 'Outliers_Norm4'
                })
              });
            }
          },
          addHandlerAsync(_event, cb) { handler = cb; }
        }
      }
    };
    global.Excel = {
      run() { throw new Error('Dialog Excel.run must not write the worksheet.'); }
    };
    const name = await Worksheet.createWorksheet({ payload, flags, method: 'iqr' });
    expect(sent).toHaveLength(1);
    expect(sent[0].action).toBe('createOutlierWorksheet');
    expect(sent[0].payload.flags).toHaveLength(32);
    expect(name).toBe('Outliers_Norm4');
    delete global.Office;
    delete global.Excel;
  });

  test('nested frames relay the worksheet request to the dialog page', () => {
    const relayed = [];
    const dialog = {
      Office: {
        context: {
          ui: {
            messageParent() { throw new Error('A nested frame must not call messageParent.'); }
          }
        }
      },
      postMessage(data) { relayed.push(data); }
    };
    dialog.parent = dialog;
    const child = {
      parent: dialog,
      Office: {},
      Excel: { run() { throw new Error('Dialog Excel.run must not write the worksheet.'); } }
    };
    expect(Worksheet.sendToHost(child, { action: 'createOutlierWorksheet', requestId: 'ow-1' })).toBe('relay');
    expect(relayed).toHaveLength(1);
    expect(relayed[0].action).toBe('outlierWorksheetHostRelay');
    expect(relayed[0].message.action).toBe('createOutlierWorksheet');
    const forwarded = [];
    Worksheet.installHostRelay({
      Office: {
        context: { ui: { messageParent(text) { forwarded.push(JSON.parse(text)); } } }
      },
      addEventListener(_type, fn) {
        fn({ data: relayed[0] });
      }
    });
    expect(forwarded[0].action).toBe('createOutlierWorksheet');
  });

  test('outlier records popup lists every flagged source row', () => {
    const payload = norm4Fixture();
    const flags = detectIqr(payload.values);
    const plan = Worksheet.planExport({ payload, flags, method: 'iqr' });
    const matrix = Worksheet.recordsMatrix(plan);
    expect(matrix).toHaveLength(33);
    expect(matrix[0].slice(0, 4)).toEqual(['ID', 'Site', 'Norm4', 'Batch']);
    expect(matrix[1].slice(0, 4)).toEqual(['0001', 'South', '-10', 'formula-batch']);
    document.body.innerHTML = '<div id="outlierSheetSlotDetails"></div>';
    const action = Worksheet.bindAction({
      document,
      detailsVisible: () => true,
      getState: () => ({ payload, flags, method: 'iqr', results: { method: 'iqr' } })
    });
    const button = document.getElementById('outlierSheetBtn');
    expect(button.textContent).toBe('Show outlier records (32)');
    expect(button.disabled).toBe(false);
    button.click();
    const overlay = document.getElementById('outlierRecordsOverlay');
    expect(overlay.classList.contains('is-open')).toBe(true);
    expect(overlay.querySelector('#outlierRecordsTitle').textContent).toBe('Outlier records (32)');
    expect(overlay.querySelectorAll('tbody tr')).toHaveLength(32);
    expect(overlay.querySelector('tbody tr td.is-flagged').textContent).toBe('-10');
    expect(overlay.querySelector('.outlier-records-decimal-select').value).toBe('2');
    expect(overlay.querySelector('.outlier-records-copy').textContent).toBe('Copy');
    expect(overlay.querySelector('thead th.is-numeric')).toBeTruthy();
    expect(Worksheet.formatRecordValue(-2.7896727879111, 2)).toBe('-2.79');
    expect(Worksheet.formatRecordValue(32, 2)).toBe('32');
    expect(Worksheet.displayMatrix(plan, 2)[1][2]).toBe('-10');
    const select = overlay.querySelector('.outlier-records-decimal-select');
    select.value = '4';
    select.dispatchEvent(new Event('change'));
    expect(Worksheet.formatRecordValue(-2.7896727879111, 4)).toBe('-2.7897');
    expect(Worksheet.recordsTsv(plan, 2).split('\n')[0]).toContain('Norm4');
    overlay.querySelector('.outlier-records-close').click();
    expect(overlay.classList.contains('is-open')).toBe(false);
    action.refresh();
  });

  test('Detected Outliers table is visible before any flags are found', () => {
    const fs = require('fs');
    const path = require('path');
    const html = fs.readFileSync(path.join(__dirname, '../univariate/outliers-standalone.html'), 'utf8');
    expect(html).toMatch(/id="outliersTableContainer" class="visible"/);
    expect(html).toMatch(/Hide Details/);
    expect(html).toMatch(/No observations were flagged/);
  });

  test('writer creates a unique sheet, verifies 32 records, and deletes only that sheet on failure', async () => {
    const payload = norm4Fixture();
    const flags = detectIqr(payload.values);
    const plan = Worksheet.planExport({ payload, flags, method: 'iqr' });
    const sheets = [];
    function makeSheet(name) {
      const sheet = {
        name,
        values: [],
        deleted: false,
        getRangeByIndexes(row, col, rowCount, colCount) {
          return {
            set values(matrix) {
              for (let r = 0; r < rowCount; r++) {
                sheet.values[row + r] = (matrix[r] || []).slice(0, colCount);
              }
            },
            set numberFormat(_fmt) {},
            format: { fill: { color: '' } }
          };
        },
        freezePanes: { freezeRows() {} },
        autoFilter: { apply() {} },
        activate() {},
        getUsedRange() {
          return { rowCount: sheet.values.length, load() {} };
        },
        delete() { sheet.deleted = true; }
      };
      return sheet;
    }
    const ExcelApi = {
      run(callback) {
        const context = {
          workbook: {
            worksheets: {
              items: sheets,
              load() {},
              add(name) {
                const sheet = makeSheet(name);
                sheets.push(sheet);
                return sheet;
              },
              getItem(name) { return sheets.find((sheet) => sheet.name === name); },
              getItemOrNullObject(name) {
                const sheet = sheets.find((item) => item.name === name);
                return sheet || { isNullObject: true, load() {}, delete() {} };
              }
            }
          },
          sync() { return Promise.resolve(); }
        };
        return Promise.resolve().then(() => callback(context));
      }
    };
    const name = await Worksheet.writePlan(ExcelApi, plan, null);
    expect(name).toBe('Outliers_Norm4');
    expect(sheets[0].values).toHaveLength(33);
    expect(sheets[0].values[1][0]).toBe('0001');
    expect(sheets[0].values[1][3]).toBe('formula-batch');

    sheets[0].name = 'Outliers_Norm4';
    const again = await Worksheet.writePlan(ExcelApi, plan, null);
    expect(again).toBe('Outliers_Norm4_2');

    const failing = {
      run(callback) {
        const context = {
          workbook: {
            worksheets: {
              items: [],
              load() {},
              add(sheetName) {
                const sheet = makeSheet(sheetName);
                sheet.getUsedRange = () => ({ rowCount: 1, load() {} });
                this.items.push(sheet);
                failing.created = sheet;
                return sheet;
              },
              getItemOrNullObject() {
                const sheet = failing.created;
                if (!sheet) return { isNullObject: true, load() {}, delete() {} };
                sheet.isNullObject = false;
                sheet.load = function () {};
                return sheet;
              }
            }
          },
          sync() { return Promise.resolve(); }
        };
        return Promise.resolve().then(() => callback(context));
      }
    };
    await expect(Worksheet.writePlan(failing, plan, null)).rejects.toThrow(/row count/);
    expect(failing.created.deleted).toBe(true);
  });
});
