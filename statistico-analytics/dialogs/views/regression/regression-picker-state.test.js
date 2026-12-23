/** @jest-environment node */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadState() {
  const src = fs.readFileSync(path.join(__dirname, 'regression-picker-state.js'), 'utf8');
  const sandbox = { module: { exports: {} }, exports: {}, console, Math, Number, Array, Object, String, JSON };
  sandbox.exports = sandbox.module.exports;
  vm.runInNewContext(src, sandbox);
  return sandbox.module.exports;
}

function bubble() {
  const csv = fs.readFileSync(path.join(__dirname, '../../../../unused/DataTesting/Multivariable_Bubble_Sample.csv'), 'utf8');
  const lines = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const headers = lines[0].split(',');
  const rows = lines.slice(1).map((line) => line.split(',').map((cell) => {
    const n = Number(cell);
    return Number.isFinite(n) && cell.trim() !== '' ? n : cell;
  }));
  return { headers, rows };
}

describe('regression picker revision 3 state', () => {
  const Picker = loadState();

  function setup() {
    const { headers, rows } = bubble();
    const columns = Picker.buildColumns(headers, rows);
    const model = Picker.createModel();
    const id = (name) => columns.find((col) => col.name === name).id;
    return { headers, rows, columns, model, id };
  }

  test('first model has no outcome and mixed predictors stay unavailable until Y is set', () => {
    const { model, columns, id } = setup();
    expect(model.y).toBeNull();
    expect(Picker.canBeOutcome(columns.find((col) => col.name === 'GDP'))).toBe(true);
    expect(Picker.visiblePredictors(columns, model, 'all', '').map((col) => col.name)).toEqual(
      expect.arrayContaining(['LifeExp', 'Region'])
    );
    Picker.setOutcome(model, columns, id('GDP'));
    expect(Picker.visiblePredictors(columns, model, 'all', '').map((col) => col.name)).not.toContain('GDP');
  });

  test('LifeExp then Region routes by type metadata and builds GDP ~ LifeExp + Region (factor)', () => {
    const { model, columns, id } = setup();
    Picker.setOutcome(model, columns, id('GDP'));
    expect(Picker.setPredictor(model, columns, id('LifeExp'), true).role).toBe('xn');
    expect(Picker.setPredictor(model, columns, id('Region'), true).role).toBe('xc');
    expect(Picker.specification(model, columns)).toBe('GDP ~ LifeExp + Region (factor)');
    const payload = Picker.payloadFromModel(model, columns);
    expect(payload.y).toBe('GDP');
    expect(payload.xn).toEqual(['LifeExp']);
    expect(payload.xc).toEqual(['Region']);
    expect(payload.columnIds.y).toBe(id('GDP'));
  });

  test('changing Y to a current predictor requires confirmation and keeps unrelated predictors', () => {
    const { model, columns, id } = setup();
    Picker.setOutcome(model, columns, id('GDP'));
    Picker.setPredictor(model, columns, id('LifeExp'), true);
    Picker.setPredictor(model, columns, id('Region'), true);
    const blocked = Picker.setOutcome(model, columns, id('LifeExp'));
    expect(blocked.ok).toBe(false);
    expect(blocked.conflict.message).toBe('LifeExp is already a predictor. Move it to Outcome?');
    expect(model.y).toBe(id('GDP'));
    expect(model.xn).toEqual([id('LifeExp')]);
    Picker.setOutcome(model, columns, id('LifeExp'), { confirmMove: true });
    expect(model.y).toBe(id('LifeExp'));
    expect(model.xn).toEqual([]);
    expect(model.xc).toEqual([id('Region')]);
    expect(Picker.visiblePredictors(columns, model, 'all', '').map((col) => col.name)).toContain('GDP');
    model.intercept = 0;
    expect(Picker.specification(model, columns)).toBe('LifeExp ~ 0 + Region (factor)');
  });

  test('filtered bulk selection ignores hidden checks and numeric-coded factors use the type override', () => {
    const { model, columns, rows, headers, id } = setup();
    Picker.setOutcome(model, columns, id('GDP'));
    Picker.setPredictor(model, columns, id('Region'), true);
    const numericVisible = Picker.visiblePredictors(columns, model, 'numeric', '');
    Picker.applyBulk(model, columns, Picker.bulkEligible(columns, model, numericVisible).map((col) => col.id), true);
    expect(model.xc).toEqual([id('Region')]);
    expect(model.xn).toEqual(expect.arrayContaining([id('LifeExp'), id('Population'), id('CO2')]));
    const codedRows = rows.map((row, i) => row.concat([i % 2]));
    const codedCols = Picker.buildColumns(headers.concat(['GroupCode']), codedRows);
    const coded = Picker.createModel();
    Picker.setOutcome(coded, codedCols, codedCols.find((col) => col.name === 'GDP').id);
    const group = codedCols.find((col) => col.name === 'GroupCode');
    expect(group.defaultType).toBe('numeric');
    Picker.setPredictor(coded, codedCols, group.id, true);
    expect(coded.xn).toContain(group.id);
    Picker.setTypeOverride(coded, codedCols, group.id, 'categorical');
    expect(coded.xc).toContain(group.id);
    expect(coded.xn).not.toContain(group.id);
  });

  test('duplicate headers keep stable column IDs and saved reload restores a factor override and interaction', () => {
    const headers = ['Score', 'Score', 'Group'];
    const rows = [
      [1, 10, 'A'], [2, 11, 'B'], [3, 12, 'A'], [4, 13, 'B'], [5, 14, 'A'], [6, 15, 'B']
    ];
    const columns = Picker.buildColumns(headers, rows);
    expect(columns[0].id).toBe('c0');
    expect(columns[1].id).toBe('c1');
    expect(columns[0].displayName).toBe('Score [1]');
    const model = Picker.createModel();
    Picker.restoreFromSpec(model, columns, {
      y: 'Score',
      xn: [],
      xc: ['Score', 'Group'],
      intercept: 1,
      interactions: [{ var1: 'Score', var2: 'Group' }],
      columnIds: { y: 'c0', xn: [], xc: ['c1', 'c2'], interactions: [{ var1: 'c1', var2: 'c2' }] }
    });
    expect(model.y).toBe('c0');
    expect(model.xc).toEqual(['c1', 'c2']);
    expect(columns[1].typeOverride).toBe('categorical');
    expect(model.interactions).toEqual([{ var1: 'c1', var2: 'c2' }]);
  });

  test('rank and residual degrees of freedom block an overfitted model', () => {
    const { model, columns, rows, id } = setup();
    Picker.setOutcome(model, columns, id('GDP'));
    ['LifeExp', 'Population', 'CO2'].forEach((name) => Picker.setPredictor(model, columns, id(name), true));
    Picker.setPredictor(model, columns, id('Region'), true);
    const ok = Picker.validateForRun(model, columns, rows);
    expect(ok.valid).toBe(true);
    const tinyRows = [
      [1, 1, 2, 3, 4, 5], [2, 2, 3, 4, 5, 6], [3, 3, 4, 5, 6, 7],
      [4, 4, 5, 6, 7, 8], [5, 5, 6, 7, 8, 9], [6, 6, 7, 8, 9, 10]
    ];
    const tinyCols = Picker.buildColumns(['Y', 'X1', 'X2', 'X3', 'X4', 'X5'], tinyRows);
    const tiny = Picker.createModel();
    Picker.setOutcome(tiny, tinyCols, 'c0');
    Picker.setPredictor(tiny, tinyCols, 'c1', true);
    Picker.setPredictor(tiny, tinyCols, 'c2', true);
    Picker.setPredictor(tiny, tinyCols, 'c3', true);
    Picker.setPredictor(tiny, tinyCols, 'c4', true);
    Picker.setPredictor(tiny, tinyCols, 'c5', true);
    tiny.intercept = 1;
    const bad = Picker.validateForRun(tiny, tinyCols, tinyRows);
    expect(bad.valid).toBe(false);
    expect(bad.df).toBeLessThanOrEqual(0);
  });
});
