/** @jest-environment node */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { computeOLS } = require('./regression-compute.js');
const Trace = require('../../../../dialogs/shared/regression-case-trace.js');
const Retail = require('../../../../dialogs/views/regression/retail-regression-preset.js');

const CARS = [
  [4, 2], [4, 10], [7, 4], [7, 22], [8, 16], [9, 10], [10, 18], [10, 26], [10, 34], [11, 17],
  [11, 28], [12, 14], [12, 20], [12, 24], [12, 28], [13, 26], [13, 34], [13, 34], [13, 46], [14, 26],
  [14, 36], [14, 60], [14, 80], [15, 20], [15, 26], [15, 54], [16, 32], [16, 40], [17, 32], [17, 40],
  [17, 50], [18, 42], [18, 56], [18, 76], [18, 84], [19, 36], [19, 46], [19, 68], [20, 32], [20, 48],
  [20, 52], [20, 56], [20, 64], [22, 66], [23, 54], [24, 70], [24, 92], [24, 93], [24, 120], [25, 85]
];

function near(actual, expected, tol) {
  expect(Math.abs(actual - expected)).toBeLessThan(tol);
}

function fitCars(shift) {
  const X = CARS.map(function (row) { return [row[0] + (shift || 0)]; });
  const Y = CARS.map(function (row) { return row[1]; });
  return computeOLS(X, Y, true, 0.05);
}

describe('regression validation against R', () => {
  test('cars intercept fit matches the published coefficients and fit', () => {
    const fit = fitCars(0);
    expect(fit.n).toBe(50);
    expect(fit.df).toBe(48);
    near(fit.coefficients[0], -17.579094890511, 1e-10);
    near(fit.coefficients[1], 3.932408759124, 1e-10);
    near(fit.R2, 0.651079380758, 1e-12);
    near(fit.std_errors[1], 0.4155127767, 1e-9);
    expect(fit.F_pvalue).toBeGreaterThan(0);
    near(fit.F_pvalue, 1.4898364963e-12, 1e-20);
  });

  test('cars scenario intervals use the mean-response leverage', () => {
    const fit = fitCars(0);
    const mean = Trace.meanResponse(fit, [15], true);
    near(mean.estimate, 41.407036496350, 1e-9);
    near(mean.ci[0], 37.021152153537, 1e-8);
    near(mean.ci[1], 45.792920839164, 1e-8);
    near(mean.pi[0], 10.174820505211, 1e-8);
    near(mean.pi[1], 72.639252487490, 1e-8);
  });

  test('cars without an intercept matches the uncentered R summary', () => {
    const X = CARS.map(function (row) { return [row[0]]; });
    const Y = CARS.map(function (row) { return row[1]; });
    const fit = computeOLS(X, Y, false, 0.05);
    near(fit.coefficients[0], 2.909132143937, 1e-10);
    near(fit.R2, 0.896289305805, 1e-12);
    near(fit.R2_adj, 0.894172761026, 1e-12);
    near(fit.F_stat, 423.468151721807, 1e-8);
    expect(fit.modelDF).toBe(1);
    expect(fit.df).toBe(49);
    expect(fit.totalDF).toBe(50);
  });

  test('shifting cars speed by 1e9 leaves the fitted model unchanged', () => {
    const base = fitCars(0);
    const shifted = fitCars(1e9);
    near(shifted.coefficients[1], base.coefficients[1], 1e-10);
    near(shifted.R2, base.R2, 1e-8);
    near(shifted.RMSE, base.RMSE, 1e-6);
    let maxFit = 0;
    for (let i = 0; i < base.Y_fit.length; i++) {
      maxFit = Math.max(maxFit, Math.abs(shifted.Y_fit[i] - base.Y_fit[i]));
    }
    expect(maxFit).toBeLessThan(1e-6);
  });

  test('retail tails stay positive and the published scenario mean matches', () => {
    const design = Trace.buildAnalyzedDesign({
      headers: Retail.headers,
      rows: Retail.rows,
      address: 'Retail-144.csv',
      yIndex: Retail.headers.indexOf('sales_kusd'),
      xnIndices: [],
      categoricalInfo: [],
      interactionInfo: [],
      designColumns: Retail.columns,
      preExcludedIndexes: []
    });
    const fit = computeOLS(design.xMatrix.map(function (row) { return row.slice(); }), design.yVector.slice(), true, 0.05);
    near(fit.R2, 0.873417650869, 1e-12);
    expect(fit.F_pvalue).toBeGreaterThan(0);
    expect(Math.abs(fit.F_pvalue - 9.645530595565e-57) / 9.645530595565e-57).toBeLessThan(1e-6);
    expect(fit.p_values[0]).toBeGreaterThan(0);
    expect(Math.abs(fit.p_values[0] - 8.812455170324e-129) / 8.812455170324e-129).toBeLessThan(1e-6);
    const row = Trace.designRowFromInputs({
      ad_spend_kusd: 74,
      avg_price_usd: 13.4,
      floor_area_m2: 150,
      region: 'Central'
    }, Retail.columns);
    const mean = Trace.meanResponse(fit, row, true);
    near(mean.estimate, 186.035770897442, 1e-8);
    expect(mean.ci[0]).toBeLessThan(mean.estimate);
    expect(mean.ci[1]).toBeGreaterThan(mean.estimate);
  });

  test('constant response and zero residual df stay defined without infinite R-squared', () => {
    const constant = computeOLS([[1], [2], [3], [4]], [5, 5, 5, 5], true, 0.05);
    expect(Number.isFinite(constant.R2)).toBe(false);
    expect(constant.inferenceOk).toBe(false);
    expect(constant.coefficients[0]).toBeCloseTo(5, 12);

    const saturated = computeOLS([[1], [2]], [1, 3], true, 0.05);
    expect(saturated.df).toBe(0);
    expect(saturated.inferenceOk).toBe(false);
    expect(Number.isFinite(saturated.coefficients[1])).toBe(true);
    expect(Number.isFinite(saturated.std_errors[1])).toBe(false);
  });

  test('saved-summary and export mappings keep a legitimate zero', () => {
    const html = fs.readFileSync(path.join(__dirname, '../../../../dialogs/views/regression/regression-coefficients.html'), 'utf8');
    expect(html).toContain('rSquared: finiteOrNull(results.R2, results.rSquared)');
    expect(html).toContain('fPValue: Number.isFinite(stats.fPValue) ? stats.fPValue : stats.pValue');
    expect(html).not.toContain('rmse * 0.3');
    expect(html).toContain('Residual / RMSE');
  });
});

describe('regression power at large noncentrality', () => {
  test('N = 150, 100 predictors, f2 = 0.5 matches the noncentral F reference', () => {
    const jStatPath = 'C:/Users/benit/AppData/Local/Temp/jstat-1.9.4.min.js';
    const jStat = require(jStatPath);
    const source = fs.readFileSync(path.join(__dirname, '../../../../dialogs/views/shared-power-analysis.js'), 'utf8')
      .replace(
        'anovaContext: anovaOneWayContext,',
        'anovaContext: anovaOneWayContext, _powerAtNcp: powerAtNcp, _estimateRequiredN: estimateRequiredN, _estimateDetectableF2: estimateDetectableF2,'
      );
    const ctx = { window: {}, console, Math, Number, parseInt, parseFloat, isFinite, String, Object, Array, jStat };
    ctx.window = ctx;
    vm.createContext(ctx);
    vm.runInContext(source, ctx);
    const api = ctx.StatisticoPowerAnalysis;
    const power = api._powerAtNcp(100, 49, 75, 0.05);
    near(power, 0.725526110412, 1e-8);
    expect(api._estimateRequiredN(0.5, 100, 102, function (n) { return n - 101; }, 0.8, 0.05)).toBe(159);
    near(api._estimateDetectableF2(150, 100, 102, function (n) { return n - 101; }, 0.8, 0.05), 0.566811376310, 1e-8);
  });
});
