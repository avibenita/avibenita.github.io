/** @jest-environment node */
const fs = require('fs');
const path = require('path');
const { computeOLS } = require('../../src/shared/js/core/regression-compute.js');
const Trace = require('./regression-case-trace.js');
const IX = require('./regression-interactive.js');
const Retail = require('../views/regression/retail-regression-preset.js');

function near(actual, expected, tol) {
  expect(Math.abs(actual - expected)).toBeLessThan(tol);
}

function fitRetail(rows) {
  const design = Trace.buildAnalyzedDesign({
    headers: Retail.headers,
    rows: rows,
    address: 'Retail-144.csv',
    yIndex: Retail.headers.indexOf('sales_kusd'),
    xnIndices: [],
    categoricalInfo: [],
    interactionInfo: [],
    designColumns: Retail.columns,
    preExcludedIndexes: []
  });
  const fit = computeOLS(design.xMatrix.map(function (row) { return row.slice(); }), design.yVector.slice(), true, 0.05);
  return { design: design, fit: fit };
}

function cooks(fit, xMatrix) {
  const k = fit.k;
  const mse = fit.MSE;
  const inv = fit.XtX_inv;
  return xMatrix.map(function (row, i) {
    const x = [1].concat(row);
    let h = 0;
    for (let a = 0; a < k; a++) {
      let acc = 0;
      for (let b = 0; b < k; b++) acc += inv[a][b] * x[b];
      h += x[a] * acc;
    }
    const residual = fit.residuals[i];
    const sr = residual / Math.sqrt(mse);
    const distance = (sr * sr) / k * (h / Math.pow(1 - h, 2));
    return { residual: residual, leverage: h, cooks: distance };
  });
}

describe('retail regression preset', () => {
  const csvPath = path.join(__dirname, '../views/regression/retail-144.csv');
  const csvRows = fs.readFileSync(csvPath, 'utf8').trim().split(/\r?\n/).slice(1).map(function (line) {
    const cells = line.split(',');
    return [cells[0], Number(cells[1]), Number(cells[2]), Number(cells[3]), Number(cells[4]), cells[5]];
  });

  test('loads Retail-144.csv in source order and keeps store ids as labels', () => {
    expect(Retail.rows).toHaveLength(144);
    expect(Retail.rows.map(function (row) { return row[0]; })).toEqual(csvRows.map(function (row) { return row[0]; }));
    expect(Retail.rows[30]).toEqual(csvRows[30]);
    const design = Trace.buildAnalyzedDesign({
      headers: Retail.headers,
      rows: Retail.rows,
      address: 'Retail-144.csv',
      yIndex: 1,
      designColumns: Retail.columns
    });
    expect(design.cases[30].displayLabel).toBe('S031');
    expect(design.cases.map(function (item) { return item.caseKey; })).toEqual(
      Retail.rows.map(function (_row, index) { return 'src:Retail-144.csv:' + index; })
    );
  });

  test('rebuilds scaled squares and the interaction from the raw inputs', () => {
    const inputs = { ad_spend_kusd: 74, avg_price_usd: 13.4, floor_area_m2: 150, region: 'Central' };
    const row = Trace.designRowFromInputs(inputs, Retail.columns);
    expect(row.map(function (value) { return Number(value.toFixed(6)); })).toEqual([0.8, 0.8, 0, 0, 0, 0.64, 0.64, 0.64]);
    expect(IX.predict(Retail.columns, true, [1, 2, 3, 4, 5, 6, 7, 8, 9], inputs)).toBeCloseTo(
      1 + 2 * 0.8 + 3 * 0.8 + 7 * 0.64 + 8 * 0.64 + 9 * 0.64,
      8
    );
    expect(IX.varyingInputs(Retail.columns).sort()).toEqual(
      ['ad_spend_kusd', 'avg_price_usd', 'floor_area_m2', 'region'].sort()
    );
  });

  test('a plane, a twist, and curvature follow the active terms', () => {
    const axes = ['ad_spend_kusd', 'avg_price_usd'];
    const main = Retail.columns.filter(function (col) { return ['A', 'P', 'F', 'region_North', 'region_South'].indexOf(col.key) >= 0; });
    const twist = main.concat(Retail.columns.filter(function (col) { return col.key === 'AP'; }));
    const curved = main.concat(Retail.columns.filter(function (col) { return col.key === 'A2' || col.key === 'P2'; }));
    expect(IX.surfaceIsPlane(main, axes[0], axes[1])).toBe(true);
    expect(IX.surfaceIsPlane(twist, axes[0], axes[1])).toBe(false);
    expect(IX.surfaceIsPlane(curved, axes[0], axes[1])).toBe(false);
    expect(IX.surfaceIsPlane(Retail.columns, axes[0], axes[1])).toBe(false);
    expect(IX.dependentBlock(Retail.columns, new Set(), 'A')).toEqual(['A²', 'A×P']);
    expect(IX.dependentBlock(Retail.columns, new Set(['A2', 'AP']), 'A')).toEqual([]);
  });

  test('matches the full-sample and leave-S031 reference checks', () => {
    const full = fitRetail(Retail.rows);
    near(full.fit.n, 144, 1e-9);
    near(full.fit.df, 135, 1e-9);
    near(full.fit.R2, 0.873418, 5e-7);
    const influence = cooks(full.fit, full.design.xMatrix);
    const s031 = influence[30];
    const s072 = influence[71];
    const s104 = influence[103];
    expect(full.design.cases[30].displayLabel).toBe('S031');
    expect(full.design.cases[71].displayLabel).toBe('S072');
    expect(full.design.cases[103].displayLabel).toBe('S104');
    near(s031.cooks, 1.951504, 5e-6);
    near(s031.leverage, 0.245932, 5e-6);
    near(s072.cooks, 0.420494, 5e-6);
    near(s072.leverage, 0.275548, 5e-6);
    near(s104.residual, 39.266, 0.001);
    near(s104.cooks, 0.069461, 5e-6);

    const kept = Retail.rows.filter(function (_row, index) { return index !== 30; });
    const reduced = fitRetail(kept);
    near(reduced.fit.n, 143, 1e-9);
    near(reduced.fit.R2, 0.915938, 5e-6);
    const scenario = Retail.modelSpec.scenario;
    const center = { ad_spend_kusd: 50, avg_price_usd: 11, floor_area_m2: 150, region: 'Central' };
    const fullDiamond = IX.predict(Retail.columns, true, full.fit.coefficients, scenario);
    const reducedDiamond = IX.predict(Retail.columns, true, reduced.fit.coefficients, scenario);
    const fullCenter = IX.predict(Retail.columns, true, full.fit.coefficients, center);
    const reducedCenter = IX.predict(Retail.columns, true, reduced.fit.coefficients, center);
    near(fullDiamond, 186.03577, 0.001);
    near(reducedDiamond, 194.81903, 0.001);
    near(fullCenter, 207.99778, 0.001);
    near(reducedCenter, 205.55058, 0.001);
    near(reducedCenter - fullCenter, -2.447, 0.001);

    const comparison = Trace.buildComparison({
      cases: full.design.cases,
      xMatrix: full.design.xMatrix,
      yVector: full.design.yVector,
      includeIntercept: true,
      columns: Retail.columns,
      originalResults: full.fit,
      scenario: {
        ok: true,
        inputs: scenario,
        xVector: Trace.designRowFromInputs(scenario, Retail.columns),
        settingsLabel: 'scenario'
      },
      computeOLS: computeOLS
    }, full.design.cases[30].caseKey);
    expect(comparison.status).toBe('ready');
    near(comparison.prediction.estimate.original, 186.03577, 0.001);
    near(comparison.prediction.estimate.temporary, 194.81903, 0.001);
    const mean = Trace.meanResponse(full.fit, Trace.designRowFromInputs(scenario, Retail.columns), true);
    expect(mean.ok).toBe(true);
    expect(mean.ci[0]).toBeLessThan(mean.estimate);
    expect(mean.ci[1]).toBeGreaterThan(mean.estimate);
    expect(mean.pi[0]).toBeLessThan(mean.ci[0]);
    expect(mean.pi[1]).toBeGreaterThan(mean.ci[1]);
  });
});
