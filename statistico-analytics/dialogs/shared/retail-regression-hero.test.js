/** @jest-environment node */
const fs = require('fs');
const path = require('path');
const { computeOLS } = require('../../src/shared/js/core/regression-compute.js');
const IX = require('./regression-interactive.js');
const Retail = require('../views/regression/retail-regression-preset.js');
const Hero = require('../views/regression/retail-regression-hero.js');

function near(actual, expected, tol) {
  expect(Math.abs(actual - expected)).toBeLessThan(tol);
}

describe('retail regression homepage hero', () => {
  const model = Hero.buildModel(Retail, IX, computeOLS);

  test('ranks the original Cook distances and keeps the three review stores', () => {
    expect(model.ranked.map(function (item) { return item.id; })).toEqual(['S031', 'S072', 'S104']);
    near(model.ranked[0].cooks, 1.951504, 5e-6);
    near(model.ranked[1].cooks, 0.420494, 5e-6);
    near(model.ranked[2].cooks, 0.069461, 5e-6);
  });

  test('compares the diamond and center forecasts, then restores the full fit', () => {
    const fullDiamond = Hero.predictScenario(model, IX, Retail, 74, 13.4, null);
    const omitDiamond = Hero.predictScenario(model, IX, Retail, 74, 13.4, 'S031');
    const fullCenter = Hero.predictScenario(model, IX, Retail, 50, 11, null);
    const omitCenter = Hero.predictScenario(model, IX, Retail, 50, 11, 'S031');
    near(fullDiamond, 186.03577, 0.001);
    near(omitDiamond, 194.81903, 0.001);
    near(fullCenter, 207.99778, 0.001);
    near(omitCenter, 205.55058, 0.001);
    expect(Hero.dollars(fullDiamond)).toBe(186036);
    expect(Hero.dollars(omitDiamond)).toBe(194819);
    expect(Hero.dollars(omitCenter) - Hero.dollars(fullCenter)).toBe(-2447);
    near(Hero.predictScenario(model, IX, Retail, 74, 13.4, null), fullDiamond, 1e-12);
  });

  test('matches Retail-144.csv before using the sample results', () => {
    const csv = fs.readFileSync(path.join(__dirname, '../views/regression/retail-144.csv'), 'utf8').trim().split(/\r?\n/);
    expect(csv[0]).toBe(Retail.headers.join(','));
    expect(csv.length - 1).toBe(Retail.rows.length);
    csv.slice(1).forEach((line, index) => {
      const cells = line.split(',');
      expect(cells[0]).toBe(Retail.rows[index][0]);
      expect(Number(cells[1])).toBe(Retail.rows[index][1]);
      expect(Number(cells[2])).toBe(Retail.rows[index][2]);
      expect(Number(cells[3])).toBe(Retail.rows[index][3]);
      expect(Number(cells[4])).toBe(Retail.rows[index][4]);
      expect(cells[5]).toBe(Retail.rows[index][5]);
    });
    expect(Retail.columns.map(function (col) { return col.key; })).toEqual(['A', 'P', 'F', 'region_North', 'region_South', 'A2', 'P2', 'AP']);
  });

  test('reports classical cards and nonlinear terms, then restores the full fit', () => {
    const full = model.full.fit;
    const omitted = model.omitFits.S031.fit;
    expect(Hero.fitIsValid(full)).toBe(true);
    expect(full.n).toBe(144);
    expect(full.df).toBe(135);
    expect(full.k).toBe(9);
    near(full.R2, 0.87341765, 5e-8);
    near(full.R2_adj, 0.86591647, 5e-8);
    const terms = Hero.nonlinearTerms(full);
    near(terms[0].b, -38.32166274, 5e-8);
    near(terms[1].b, -26.95002292, 5e-8);
    near(terms[2].b, 21.38721042, 5e-8);
    expect(Hero.formatP(terms[0].p)).toBe('< .001');
    expect(Hero.formatPercent(full.R2)).toBe('87.3%');
    expect(Hero.formatPercent(full.R2_adj)).toBe('86.6%');
    expect(Hero.formatCoef(terms[0].b)).toBe('-38.32');
    expect(Hero.formatCoef(terms[0].se)).toBe('2.71');
    expect(omitted.n).toBe(143);
    expect(omitted.df).toBe(134);
    near(omitted.R2, 0.91593752, 5e-8);
    near(Hero.nonlinearTerms(omitted)[0].b, -33.71128898, 5e-8);
    expect(Hero.fitIsValid(model.full.fit)).toBe(true);
    expect(model.full.fit.n).toBe(144);
    near(model.full.fit.R2, full.R2, 1e-12);
  });

  test('changing the omitted store replaces the comparison fit', () => {
    expect(model.omitFits.S072.fit.n).toBe(143);
    expect(model.omitFits.S104.fit.n).toBe(143);
    near(model.omitFits.S072.fit.R2, 0.88252196, 5e-8);
    near(model.omitFits.S104.fit.R2, 0.88161895, 5e-8);
    expect(model.ranked.map(function (item) { return item.id; })).toEqual(['S031', 'S072', 'S104']);
  });

  test('suppresses an invalid fit when n is too small for the model', () => {
    expect(() => Hero.fitRows(Retail.rows.slice(0, 8), Retail.columns, IX.termValue, computeOLS)).toThrow();
    const saturated = Hero.fitRows(Retail.rows.slice(0, 9), Retail.columns, IX.termValue, computeOLS);
    expect(saturated.fit.df).toBe(0);
    expect(Hero.fitIsValid(saturated.fit)).toBe(false);
    const emptyY = Retail.rows.map(function (row) { return row.slice(); });
    emptyY.forEach(function (row) { row[1] = 200; });
    const constant = Hero.fitRows(emptyY, Retail.columns, IX.termValue, computeOLS);
    expect(Hero.fitIsValid(constant.fit)).toBe(false);
  });

  test('computes internally standardized residuals and screening counts', () => {
    const full = Hero.residualDiagnostics(model.full);
    expect(full.ok).toBe(true);
    expect(full.n).toBe(144);
    expect(full.beyond).toBe(5);
    const s031 = full.points.find(function (point) { return point.id === 'S031'; });
    near(s031.fitted, 150.21271, 5e-5);
    near(s031.residual, -64.52271, 5e-5);
    near(s031.r, -7.33845, 5e-5);
    expect(full.ranked[0].qqP).toBeCloseTo(0.5 / 144, 12);
    expect(full.ranked[full.ranked.length - 1].qqP).toBeCloseTo(143.5 / 144, 12);

    const withoutS031 = Hero.residualDiagnostics(model.omitFits.S031);
    expect(withoutS031.n).toBe(143);
    expect(withoutS031.beyond).toBe(8);
    expect(withoutS031.points.some(function (point) { return point.id === 'S031'; })).toBe(false);
    near(model.omitFits.S031.fit.R2, 0.91593752, 5e-8);

    expect(Hero.residualDiagnostics(model.omitFits.S072).beyond).toBe(5);
    expect(Hero.residualDiagnostics(model.omitFits.S104).beyond).toBe(4);

    const switched = Hero.residualDiagnostics(model.omitFits.S072);
    expect(switched.points.some(function (point) { return point.id === 'S031'; })).toBe(true);
    expect(model.omitFits.S072.fit.n).toBe(143);
    expect(Hero.formatPoints(model.omitFits.S031.fit.R2 - model.full.fit.R2)).toBe('+4.3 pp');
  });

  test('explains undefined residual diagnostics', () => {
    expect(Hero.residualDiagnostics(null).ok).toBe(false);
    const emptyY = Retail.rows.map(function (row) { return row.slice(); });
    emptyY.forEach(function (row) { row[1] = 200; });
    const constant = Hero.fitRows(emptyY, Retail.columns, IX.termValue, computeOLS);
    constant.rows = emptyY;
    expect(Hero.residualDiagnostics(constant).ok).toBe(false);
  });

  test('slider domains stay inside the observed sample', () => {
    expect(model.spend.min).toBeLessThanOrEqual(74);
    expect(model.spend.max).toBeGreaterThanOrEqual(74);
    expect(model.price.min).toBeLessThanOrEqual(13.4);
    expect(model.price.max).toBeGreaterThanOrEqual(13.4);
    expect(model.price.min).toBeLessThanOrEqual(11);
    expect(model.spend.min).toBeLessThanOrEqual(50);
  });
});
