/** @jest-environment node */
const { computeOLS } = require('../../src/shared/js/core/regression-compute.js');
const IX = require('./regression-interactive.js');
const TX = require('./regression-transformations.js');

function rowsFrom(headers, records) {
  return records.map(function (record) {
    return headers.map(function (header) { return record[header]; });
  });
}

function independentOls(X, y, intercept) {
  const n = y.length;
  const p = (X[0] ? X[0].length : 0) + (intercept ? 1 : 0);
  const A = [];
  for (let i = 0; i < p; i++) A.push(new Array(p).fill(0));
  const b = new Array(p).fill(0);
  for (let r = 0; r < n; r++) {
    const row = intercept ? [1].concat(X[r]) : X[r].slice();
    for (let i = 0; i < p; i++) {
      b[i] += row[i] * y[r];
      for (let j = 0; j < p; j++) A[i][j] += row[i] * row[j];
    }
  }
  const M = A.map(function (row, i) { return row.concat([b[i]]); });
  for (let k = 0; k < p; k++) {
    let pivot = k;
    for (let i = k + 1; i < p; i++) if (Math.abs(M[i][k]) > Math.abs(M[pivot][k])) pivot = i;
    const swap = M[k]; M[k] = M[pivot]; M[pivot] = swap;
    const div = M[k][k];
    for (let j = k; j <= p; j++) M[k][j] /= div;
    for (let i = 0; i < p; i++) {
      if (i === k) continue;
      const f = M[i][k];
      for (let j = k; j <= p; j++) M[i][j] -= f * M[k][j];
    }
  }
  return M.map(function (row) { return row[p]; });
}

function compareSimple(records, extra) {
  const headers = ['x', 'y'];
  return TX.compare(Object.assign({
    columns: [{ key: 'x', name: 'x', kind: 'numeric' }],
    headers: headers,
    rows: rowsFrom(headers, records),
    y: records.map(function (record) { return record.y; }),
    source: 'x',
    yName: 'y',
    includeIntercept: true,
    computeOLS: computeOLS,
    termValue: IX.termValue
  }, extra || {}));
}

describe('acceptance A log candidate', () => {
  const records = [1, 2, 4, 8, 16].map(function (x, i) {
    return { x: x, y: [3, 5, 7, 9, 11][i] };
  });

  test('log candidate matches the exact generating line', () => {
    const result = compareSimple(records);
    expect(result.ok).toBe(true);
    const log = result.candidates.find(function (row) { return row.id === 'log'; });
    const original = result.candidates.find(function (row) { return row.id === 'original'; });
    expect(log.available).toBe(true);
    expect(log.r2).toBeGreaterThan(1 - 1e-8);
    expect(original.r2).toBeLessThan(0.999);
    const design = records.map(function (record) { return [Math.log(record.x)]; });
    const beta = independentOls(design, records.map(function (record) { return record.y; }), true);
    expect(Math.abs(beta[0] - 3)).toBeLessThan(1e-8);
    expect(Math.abs(beta[1] - 2 / Math.log(2))).toBeLessThan(1e-8);
    log.fitted.forEach(function (fitted, i) {
      expect(Math.abs(fitted - records[i].y)).toBeLessThan(1e-8);
    });
  });
});

describe('acceptance B quadratic candidate', () => {
  const records = [-2, -1, 0, 1, 2].map(function (x) {
    return { x: x, y: 1 + 2 * x + 3 * x * x };
  });

  test('quadratic keeps x and recovers coefficients within 1e-8', () => {
    const result = compareSimple(records);
    const quad = result.candidates.find(function (row) { return row.id === 'quadratic'; });
    expect(quad.available).toBe(true);
    expect(quad.formula).toMatch(/x/);
    expect(quad.formula).toMatch(/x²|x\^2|\(x\)²/);
    expect(quad.columns.map(function (col) { return col.name; })).toEqual(['x', 'x²']);
    const fit = computeOLS(quad.matrix, records.map(function (record) { return record.y; }), true, 0.05);
    expect(Math.abs(fit.coefficients[0] - 1)).toBeLessThan(1e-8);
    expect(Math.abs(fit.coefficients[1] - 2)).toBeLessThan(1e-8);
    expect(Math.abs(fit.coefficients[2] - 3)).toBeLessThan(1e-8);
    expect(fit.k).toBe(3);
    expect(quad.adjR2).toBeGreaterThan(1 - 1e-8);
  });
});

describe('acceptance C domain counts', () => {
  test('does not drop rows and reports offending counts', () => {
    const records = [
      { x: 1, y: 2 },
      { x: 2, y: 3 },
      { x: 0, y: 4 },
      { x: -1, y: 5 },
      { x: 4, y: 6 }
    ];
    const result = compareSimple(records);
    expect(result.n).toBe(5);
    const log = result.candidates.find(function (row) { return row.id === 'log'; });
    const sqrt = result.candidates.find(function (row) { return row.id === 'sqrt'; });
    const recip = result.candidates.find(function (row) { return row.id === 'reciprocal'; });
    expect(log.available).toBe(false);
    expect(log.status).toMatch(/2/);
    expect(sqrt.available).toBe(false);
    expect(sqrt.status).toMatch(/1/);
    expect(recip.available).toBe(false);
    expect(recip.status).toMatch(/1/);
    expect(result.candidates.find(function (row) { return row.id === 'original'; }).n).toBe(5);
  });
});

describe('acceptance D interaction regeneration', () => {
  test('log rewrite keeps factor coding and a transformed interaction', () => {
    const headers = ['x', 'region', 'y'];
    const records = [
      { x: 1, region: 'A', y: 3 },
      { x: 2, region: 'B', y: 5 },
      { x: 4, region: 'A', y: 6 },
      { x: 8, region: 'B', y: 8 },
      { x: 3, region: 'A', y: 4 },
      { x: 5, region: 'B', y: 7 }
    ];
    const columns = [
      { key: 'x', name: 'x', kind: 'numeric' },
      { key: 'region_B', name: 'region_B', kind: 'dummy', factor: 'region', level: 'B' },
      {
        key: 'x × region_B',
        name: 'x × region_B',
        kind: 'interaction',
        ixKey: 'x × region',
        factors: [{ kind: 'numeric', name: 'x' }, { kind: 'dummy', factor: 'region', level: 'B' }]
      }
    ];
    const result = TX.compare({
      columns: columns,
      headers: headers,
      rows: rowsFrom(headers, records),
      y: records.map(function (record) { return record.y; }),
      source: 'x',
      yName: 'y',
      includeIntercept: true,
      computeOLS: computeOLS,
      termValue: IX.termValue
    });
    const log = result.candidates.find(function (row) { return row.id === 'log'; });
    expect(log.available).toBe(true);
    expect(log.columns.some(function (col) { return col.kind === 'dummy' && col.level === 'B'; })).toBe(true);
    const interaction = log.columns.find(function (col) { return col.kind === 'interaction'; });
    expect(interaction).toBeTruthy();
    expect(interaction.factors[0].kind).toBe('transform');
    expect(interaction.factors[0].fn).toBe('log');
    const inputs = { x: 4, region: 'B' };
    const expected = (Math.log(4) - interaction.factors[0].center) * 1;
    expect(Math.abs(IX.termValue(interaction, inputs, 'nan') - expected)).toBeLessThan(1e-12);
  });
});

describe('acceptance F folds and pooled CV', () => {
  test('seed 42 folds repeat and pooled RMSE matches held-out errors', () => {
    const records = [];
    for (let i = 0; i < 30; i++) records.push({ x: i + 1, y: 2 + 0.4 * (i + 1) + ((i % 3) - 1) });
    const first = TX.foldAssignment(30, 5, 42);
    const second = TX.foldAssignment(30, 5, 42);
    expect(first).toEqual(second);
    const result = compareSimple(records, { evaluateCv: true });
    const original = result.candidates.find(function (row) { return row.id === 'original'; });
    expect(Number.isFinite(original.cvRmse)).toBe(true);

    const headers = ['x', 'y'];
    const rows = rowsFrom(headers, records);
    const y = records.map(function (record) { return record.y; });
    let sse = 0;
    for (let fold = 0; fold < 5; fold++) {
      const trainX = [];
      const trainY = [];
      const test = [];
      for (let i = 0; i < 30; i++) {
        if (first[i] === fold) test.push(i);
        else {
          trainX.push([records[i].x]);
          trainY.push(y[i]);
        }
      }
      const fit = computeOLS(trainX, trainY, true, 0.05);
      test.forEach(function (i) {
        const yhat = fit.coefficients[0] + fit.coefficients[1] * records[i].x;
        sse += Math.pow(y[i] - yhat, 2);
      });
    }
    expect(Math.abs(original.cvRmse - Math.sqrt(sse / 30))).toBeLessThan(1e-8);
    const again = compareSimple(records, { evaluateCv: true });
    expect(again.candidates[0].cvRmse).toBe(original.cvRmse);
  });

  test('N below 30 leaves CV unavailable', () => {
    const records = [1, 2, 3, 4, 5].map(function (x) { return { x: x, y: x + 1 }; });
    const result = compareSimple(records, { evaluateCv: true });
    expect(result.candidates[0].cvRmse).toBeNull();
    expect(result.candidates[0].cvReason).toMatch(/30/);
  });
});

describe('acceptance G labelled unavailable states', () => {
  test('constant outcome is unavailable and does not become zero', () => {
    const records = [1, 2, 3, 4, 5].map(function (x) { return { x: x, y: 4 }; });
    const result = compareSimple(records);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/outcome has no variation/);
  });

  test('no-intercept comparison labels uncentered R² and hides adjusted R²', () => {
    const records = [1, 2, 3, 4, 5].map(function (x) { return { x: x, y: 2 * x }; });
    const result = compareSimple(records, { includeIntercept: false });
    expect(result.ok).toBe(true);
    expect(result.r2Label).toBe('Uncentered R²');
    expect(result.candidates[0].adjR2).toBeNull();
  });
});
