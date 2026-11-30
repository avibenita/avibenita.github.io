/** @jest-environment node */
const { computeOLS } = require('../../src/shared/js/core/regression-compute.js');
const Trace = require('./regression-case-trace.js');
const IX = require('./regression-interactive.js');

function near(actual, expected) {
  expect(Math.abs(actual - expected)).toBeLessThan(1e-9);
}

function simpleDesign(rows) {
  return Trace.buildAnalyzedDesign({
    headers: ['id', 'x', 'y'],
    rows: rows,
    address: 'Sheet1!A1:C5',
    yIndex: 2,
    xnIndices: [1],
    categoricalInfo: [],
    interactionInfo: [],
    preExcludedIndexes: []
  });
}

describe('linked residual fixture', () => {
  test('ordinary fit of x = 0,1,2 and y = 1,3,6 matches the known SSE', () => {
    const fit = IX.fitSimple([0, 1, 2], [1, 3, 6]);
    near(fit.intercept, 5 / 6);
    near(fit.slope, 5 / 2);
    near(fit.residuals[0], 1 / 6);
    near(fit.residuals[1], -1 / 3);
    near(fit.residuals[2], 1 / 6);
    near(fit.sse, 1 / 6);
    const sides = IX.squareSides(fit.residuals, 48);
    const middle = sides.sides[1] * sides.sides[1];
    const outer = sides.sides[0] * sides.sides[0];
    near(middle / outer, 4);
    near(sides.sides[0], sides.sides[2]);
  });
});

describe('leverage is not influence by itself', () => {
  test('a perfect high-leverage point does not change the line and is not called influential', () => {
    const points = [[0, 1], [1, 3], [2, 5], [10, 21]];
    const full = computeOLS(points.map(function (row) { return [row[0]]; }), points.map(function (row) { return row[1]; }), true, 0.05);
    const omitted = computeOLS([[0], [1], [2]], [1, 3, 5], true, 0.05);
    near(omitted.coefficients[0], 1);
    near(omitted.coefficients[1], 2);
    near(full.coefficients[0], 1);
    near(full.coefficients[1], 2);
    const qr = IX.qrLeastSquares([[1, 0], [1, 1], [1, 2]], [1, 3, 5]);
    near(qr[0], omitted.coefficients[0]);
    near(qr[1], omitted.coefficients[1]);
    const status = IX.influenceStatus({
      cooks: null,
      standardized: null,
      leverage: 0.9,
      leverageCut: 0.5
    });
    expect(status.influential).toBe(false);
    expect(status.leverageOnly).toBe(true);
    expect(status.cooksKnown).toBe(false);
    expect(status.status).toBe('High leverage');
  });

  test('a discordant refit matches an independent QR solution', () => {
    const rows = [
      ['A', 0, 1],
      ['B', 1, 2.2],
      ['C', 2, 2.8],
      ['D', 3, 4.1],
      ['E', 10, 0]
    ];
    const design = simpleDesign(rows);
    const original = computeOLS(design.xMatrix, design.yVector, true, 0.05);
    const comparison = Trace.buildComparison({
      cases: design.cases,
      xMatrix: design.xMatrix,
      yVector: design.yVector,
      includeIntercept: true,
      columns: [{ key: 'x', name: 'x', kind: 'numeric' }],
      categoricalInfo: [],
      originalResults: original,
      scenario: { ok: true, xVector: [1], settingsLabel: 'x = 1', inputs: { x: 1 } },
      computeOLS: computeOLS
    }, design.cases[4].caseKey);
    expect(comparison.status).toBe('ready');
    const kept = rows.slice(0, 4);
    const qr = IX.qrLeastSquares(kept.map(function (row) { return [1, row[1]]; }), kept.map(function (row) { return row[2]; }));
    const slope = comparison.coefficients.find(function (row) { return row.key === 'x'; });
    const intercept = comparison.coefficients.find(function (row) { return row.key === 'Intercept'; });
    near(intercept.estimate.temporary, qr[0]);
    near(slope.estimate.temporary, qr[1]);
    expect(comparison.modelFit.some(function (row) { return row.key === 'rmse'; })).toBe(true);
  });
});

describe('response surface prediction', () => {
  test('additive and interaction surfaces agree at the same point', () => {
    const columns = [
      { kind: 'numeric', name: 'A' },
      { kind: 'numeric', name: 'B' }
    ];
    near(IX.predict(columns, true, [10, 2, -3], { A: 2, B: 4 }), 2);
    const curved = columns.concat([{
      kind: 'interaction',
      factors: [{ kind: 'numeric', name: 'A' }, { kind: 'numeric', name: 'B' }]
    }]);
    near(IX.predict(curved, true, [10, 2, -3, 0.5], { A: 2, B: 4 }), 6);
  });

  test('held-fixed inputs change the surface and block the observed overlay', () => {
    const columns = [
      { kind: 'numeric', name: 'A' },
      { kind: 'numeric', name: 'B' },
      { kind: 'numeric', name: 'C' },
      { kind: 'dummy', factor: 'Group', level: 'yes' }
    ];
    const beta = [10, 2, -3, 1, 4];
    const base = { A: 2, B: 4, C: 0, Group: 'no' };
    const shifted = { A: 2, B: 4, C: 5, Group: 'yes' };
    near(IX.predict(columns, true, beta, shifted) - IX.predict(columns, true, beta, base), 9);
    const varying = IX.varyingInputs(columns);
    expect(IX.overlayEligible(varying, ['A', 'B']).ok).toBe(false);
    expect(IX.overlayEligible(['A', 'B'], ['A', 'B']).ok).toBe(true);
    expect(IX.holdingFixed(shifted, ['A']).map(function (item) { return item.name; })).toEqual(['B', 'C', 'Group']);
  });

  test('a constant axis and an extended range are reported, not filled in', () => {
    expect(IX.gridValues(3, 3, 31)).toEqual([]);
    expect(IX.rangeExtension(0, 12, 1, 10)).toBe(true);
    expect(IX.rangeExtension(1, 10, 1, 10)).toBe(false);
  });

  test('field names become readable labels and a flat model is recognized', () => {
    expect(IX.fieldLabel('ad_spend_kusd')).toBe('Ad Spend (thousand USD)');
    expect(IX.fieldLabel('floor_area_m2')).toBe('Floor Area (m²)');
    expect(IX.fieldLabel('region')).toBe('Region');
    const main = [{ kind: 'numeric', name: 'A' }, { kind: 'numeric', name: 'B' }];
    expect(IX.surfaceIsPlane(main, 'A', 'B')).toBe(true);
    const curved = main.concat([{ kind: 'interaction', factors: [{ kind: 'numeric', name: 'A' }, { kind: 'numeric', name: 'B' }] }]);
    expect(IX.surfaceIsPlane(curved, 'A', 'B')).toBe(false);
    const hull = IX.convexHull([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 0.2, y: 0.2 }]);
    expect(hull).toHaveLength(4);
    expect(IX.pointInHull(hull, 0.5, 0.5)).toBe(true);
    expect(IX.pointInHull(hull, 2, 2)).toBe(false);
  });
});

describe('synthetic diagnostic examples', () => {
  const demo = (() => {
    global.window = global;
    require('../views/shared/demo-data.js');
    return global.StatisticoDemo;
  })();

  function correlation(x, y) {
    const n = x.length;
    let sx = 0;
    let sy = 0;
    for (let i = 0; i < n; i++) { sx += x[i]; sy += y[i]; }
    const mx = sx / n;
    const my = sy / n;
    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    for (let i = 0; i < n; i++) {
      const dx = x[i] - mx;
      const dy = y[i] - my;
      sxx += dx * dx;
      syy += dy * dy;
      sxy += dx * dy;
    }
    return sxy / Math.sqrt(sxx * syy);
  }

  test('the three examples are labeled, fixed, and show the residual patterns', () => {
    const linear = demo.buildDiagnostic('linear');
    const curve = demo.buildDiagnostic('curve');
    const spread = demo.buildDiagnostic('spread');
    [linear, curve, spread].forEach((pack) => {
      expect(pack.address.indexOf('Demo data · Synthetic')).toBe(0);
      expect(pack.savedModelSpec).toEqual({ y: 'y', xn: ['x'], xc: [], intercept: 1 });
      expect(pack.rows).toHaveLength(24);
    });
    expect(demo.buildDiagnostic('curve').rows).toEqual(curve.rows);
    const fitOf = (pack) => IX.fitSimple(pack.rows.map((row) => row[1]), pack.rows.map((row) => row[2]));
    expect(fitOf(linear).sse).toBeLessThan(fitOf(curve).sse / 10);
    const spreadFit = fitOf(spread);
    expect(correlation(spread.rows.map((row) => row[1]), spreadFit.residuals.map(Math.abs))).toBeGreaterThan(0.4);
  });
});
