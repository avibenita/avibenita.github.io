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
    expect(original.cvPredicted).toHaveLength(30);
    expect(original.cvPredicted.every(function (value) { return Number.isFinite(value); })).toBe(true);
    expect(Math.abs(TX.pooledRmse(y, original.cvPredicted) - original.cvRmse)).toBeLessThan(1e-12);
    const again = compareSimple(records, { evaluateCv: true });
    expect(again.candidates[0].cvRmse).toBe(original.cvRmse);
    expect(again.candidates[0].cvPredicted).toEqual(original.cvPredicted);
  });

  test('held-out predictions match independent fold refits', () => {
    const records = [];
    for (let i = 0; i < 30; i++) records.push({ x: i + 1, y: 2 + 0.4 * (i + 1) + ((i % 3) - 1) });
    const folds = TX.foldAssignment(30, 5, 42);
    const result = compareSimple(records, { evaluateCv: true });
    const original = result.candidates.find(function (row) { return row.id === 'original'; });
    const y = records.map(function (record) { return record.y; });
    for (let fold = 0; fold < 5; fold++) {
      const trainX = [];
      const trainY = [];
      const test = [];
      for (let i = 0; i < 30; i++) {
        if (folds[i] === fold) test.push(i);
        else {
          trainX.push([records[i].x]);
          trainY.push(y[i]);
        }
      }
      const fit = computeOLS(trainX, trainY, true, 0.05);
      test.forEach(function (i) {
        const yhat = fit.coefficients[0] + fit.coefficients[1] * records[i].x;
        expect(Math.abs(original.cvPredicted[i] - yhat)).toBeLessThan(1e-8);
      });
    }
    expect(result.observed).toEqual(y);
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

function compareOutcomeSimple(records, extra) {
  const headers = ['x', 'y'];
  return TX.compareOutcome(Object.assign({
    columns: [{ key: 'x', name: 'x', kind: 'numeric' }],
    headers: headers,
    rows: rowsFrom(headers, records),
    y: records.map(function (record) { return record.y; }),
    yName: 'y',
    includeIntercept: true,
    computeOLS: computeOLS,
    termValue: IX.termValue
  }, extra || {}));
}

describe('outcome acceptance A log fixture', () => {
  const records = [0, 1, 2, 3, 4].map(function (x) {
    return { x: x, y: Math.exp(1 + 0.5 * x) };
  });

  test('ln(Y) recovers the generating line and original-unit predictions', () => {
    const result = compareOutcomeSimple(records);
    expect(result.ok).toBe(true);
    const log = result.candidates.find(function (row) { return row.id === 'log'; });
    expect(log.available).toBe(true);
    expect(log.r2).toBeGreaterThan(1 - 1e-8);
    const fit = computeOLS(records.map(function (record) { return [record.x]; }), records.map(function (record) { return Math.log(record.y); }), true, 0.05);
    expect(Math.abs(fit.coefficients[0] - 1)).toBeLessThan(1e-8);
    expect(Math.abs(fit.coefficients[1] - 0.5)).toBeLessThan(1e-8);
    log.originalPredicted.forEach(function (predicted, i) {
      expect(Math.abs(predicted - records[i].y)).toBeLessThan(1e-8);
    });
    expect(log.formula).toMatch(/ln\(y\)/);
    const fittedY = records.map(function (record) { return Math.log(record.y); });
    const independent = computeOLS(records.map(function (record) { return [record.x]; }), fittedY, true, 0.05);
    expect(Math.abs(log.r2 - independent.R2)).toBeLessThan(1e-12);
    expect(Math.abs(log.adjR2 - independent.R2_adj)).toBeLessThan(1e-12);
    expect(log.r2Label).toMatch(/ln\(y\)/);
  });
});

describe('outcome acceptance B back-transform semantics', () => {
  test('log mean and median stay distinct and sqrt uses mu squared plus variance', () => {
    const mean = TX.meanBackTransform('log', 2, 0.25);
    const median = Math.exp(2);
    const sqrtMean = TX.meanBackTransform('sqrt', 2, 0.25);
    expect(mean.ok).toBe(true);
    expect(Math.abs(mean.value - Math.exp(2.125))).toBeLessThan(1e-12);
    expect(Math.abs(mean.value - 8.372897488127256)).toBeLessThan(1e-8);
    expect(Math.abs(median - 7.38905609893065)).toBeLessThan(1e-8);
    expect(Math.abs(mean.value - median)).toBeGreaterThan(0.9);
    expect(sqrtMean.ok).toBe(true);
    expect(sqrtMean.value).toBe(4.25);
    expect(TX.meanBackTransform('sqrt', -0.1, 0.25).ok).toBe(false);
  });
});

describe('outcome acceptance C domain counts', () => {
  test('log and sqrt keep the baseline N and report domain failures', () => {
    const allowed = compareOutcomeSimple([
      { x: 1, y: 0 },
      { x: 2, y: 1 },
      { x: 3, y: 4 },
      { x: 4, y: 9 }
    ]);
    expect(allowed.n).toBe(4);
    expect(allowed.candidates.find(function (row) { return row.id === 'log'; }).available).toBe(false);
    expect(allowed.candidates.find(function (row) { return row.id === 'sqrt'; }).available).toBe(true);
    const blocked = compareOutcomeSimple([
      { x: 1, y: 0 },
      { x: 2, y: 1 },
      { x: 3, y: 4 },
      { x: 4, y: -1 }
    ]);
    expect(blocked.n).toBe(4);
    expect(blocked.candidates.find(function (row) { return row.id === 'log'; }).available).toBe(false);
    expect(blocked.candidates.find(function (row) { return row.id === 'sqrt'; }).available).toBe(false);
    expect(blocked.candidates.find(function (row) { return row.id === 'original'; }).n).toBe(4);
  });
});

describe('outcome acceptance D original-unit CV', () => {
  test('pooled RMSE and MAE match independent fold refits within 1e-8', () => {
    const records = [];
    for (let i = 0; i < 30; i++) {
      const x = i + 1;
      records.push({ x: x, y: Math.exp(0.4 + 0.03 * x) + ((i % 3) - 1) * 0.05 });
    }
    const folds = TX.foldAssignment(30, 5, 42);
    const result = compareOutcomeSimple(records, { evaluateCv: true });
    const log = result.candidates.find(function (row) { return row.id === 'log'; });
    expect(Number.isFinite(log.cvRmse)).toBe(true);
    expect(Number.isFinite(log.cvMae)).toBe(true);

    let sse = 0;
    let sae = 0;
    for (let fold = 0; fold < 5; fold++) {
      const trainX = [];
      const trainY = [];
      const test = [];
      for (let i = 0; i < 30; i++) {
        if (folds[i] === fold) test.push(i);
        else {
          trainX.push([records[i].x]);
          trainY.push(Math.log(records[i].y));
        }
      }
      const fit = computeOLS(trainX, trainY, true, 0.05);
      test.forEach(function (i) {
        const mu = fit.coefficients[0] + fit.coefficients[1] * records[i].x;
        const yhat = Math.exp(mu + fit.MSE / 2);
        const err = records[i].y - yhat;
        sse += err * err;
        sae += Math.abs(err);
      });
    }
    expect(Math.abs(log.cvRmse - Math.sqrt(sse / 30))).toBeLessThan(1e-8);
    expect(Math.abs(log.cvMae - sae / 30)).toBeLessThan(1e-8);
    expect(log.cvPredicted).toHaveLength(30);
    const y = records.map(function (record) { return record.y; });
    expect(Math.abs(TX.pooledRmse(y, log.cvPredicted) - log.cvRmse)).toBeLessThan(1e-12);
    const again = compareOutcomeSimple(records, { evaluateCv: true });
    expect(again.candidates.find(function (row) { return row.id === 'log'; }).cvRmse).toBe(log.cvRmse);
  });

  test('CV stays unevaluated until requested', () => {
    const records = [];
    for (let i = 0; i < 30; i++) records.push({ x: i + 1, y: 2 + 0.2 * (i + 1) });
    const result = compareOutcomeSimple(records);
    expect(result.candidates[0].cvRmse).toBeUndefined();
  });
});

describe('outcome acceptance E no transformed-scale ranking', () => {
  test('candidate rows keep within-scale R² only as a labelled detail', () => {
    const records = [0, 1, 2, 3, 4].map(function (x) {
      return { x: x, y: Math.exp(1 + 0.5 * x) };
    });
    const result = compareOutcomeSimple(records);
    const original = result.candidates.find(function (row) { return row.id === 'original'; });
    const log = result.candidates.find(function (row) { return row.id === 'log'; });
    expect(original.r2Label).toMatch(/Fitted R² on y/);
    expect(log.r2Label).toMatch(/Fitted R² on ln\(y\)/);
    expect(log.r2).toBeGreaterThan(original.r2);
    expect(result.candidates.every(function (row) { return row.status !== 'Best model'; })).toBe(true);
  });
});

describe('clarity comparison wording', () => {
  test('recording CV values are percent error changes, and R² is percentage points', () => {
    const log = TX.errorChangeVsBaseline(15.2620, 13.9529);
    const quad = TX.errorChangeVsBaseline(15.2620, 16.5330);
    expect(log.ok).toBe(true);
    expect(log.kind).toBe('percent');
    expect(log.lower).toBe(true);
    expect(Math.abs(log.fraction * 100 - 8.577)).toBeLessThan(0.05);
    expect(quad.higher).toBe(true);
    expect(Math.abs(quad.fraction * 100 + 8.327)).toBeLessThan(0.05);
    const r2Points = (0.808 - 0.786) * 100;
    expect(Math.abs(r2Points - 2.2)).toBeLessThan(1e-12);
    expect(TX.errorChangeVsBaseline(0, 1.2).kind).toBe('absolute');
  });
});

describe('residual distribution helpers', () => {
  const fs = require('fs');
  const path = require('path');
  const vm = require('vm');
  const { spawnSync } = require('child_process');
  const display = require('../views/univariate/histogram-display.js');

  function loadShapiro() {
    const candidates = [
      process.env.JSTAT_PATH,
      path.join(__dirname, 'vendor', 'jstat.min.js'),
      'C:/Users/benit/AppData/Local/Temp/jstat-1.9.4.min.js',
      'C:/Users/benit/AppData/Local/Temp/jstat-1.9.5.min.js'
    ].filter(Boolean);
    const jstatPath = candidates.find(function (file) { return fs.existsSync(file); });
    if (!jstatPath) throw new Error('jStat is required for Shapiro–Wilk residual tests');
    const sandbox = { console: console, module: { exports: {} }, exports: {} };
    sandbox.globalThis = sandbox;
    sandbox.window = sandbox;
    sandbox.global = sandbox;
    vm.createContext(sandbox);
    sandbox.jStat = require(jstatPath);
    vm.runInContext(fs.readFileSync(path.join(__dirname, 'shapiro-wilk.js'), 'utf8'), sandbox);
    return sandbox.StatisticoShapiroWilk;
  }

  function scipyShapiro(values) {
    const script = [
      'import json, sys',
      'from scipy.stats import shapiro',
      'vals = json.loads(sys.stdin.read())',
      'w, p = shapiro(vals)',
      'print(json.dumps({"W": float(w), "p": float(p)}))'
    ].join('\n');
    const result = spawnSync('python', ['-c', script], {
      encoding: 'utf8',
      input: JSON.stringify(values)
    });
    if (result.status !== 0) {
      throw new Error(result.stderr || 'scipy.stats.shapiro failed');
    }
    return JSON.parse(result.stdout);
  }

  test('type-7 Tukey boxplot matches the residual fixture', () => {
    const box = TX.tukeyBoxplot([-10, 0, 1, 2, 3, 4, 5, 20]);
    expect(box.ok).toBe(true);
    expect(box.q1).toBeCloseTo(0.75, 12);
    expect(box.median).toBeCloseTo(2.5, 12);
    expect(box.q3).toBeCloseTo(4.25, 12);
    expect(box.iqr).toBeCloseTo(3.5, 12);
    expect(box.lowerFence).toBeCloseTo(-4.5, 12);
    expect(box.upperFence).toBeCloseTo(9.5, 12);
    expect(box.whiskerLow).toBe(0);
    expect(box.whiskerHigh).toBe(5);
    expect(box.outliers.map(function (row) { return row.value; })).toEqual([-10, 20]);
  });

  test('histogram totals equal N and keep the last right boundary', () => {
    const values = [-10, 0, 1, 2, 3, 4, 5, 20];
    const hist = TX.residualHistogram(values, { display: display });
    expect(hist.ok).toBe(true);
    expect(hist.total).toBe(values.length);
    expect(hist.n).toBe(values.length);
    expect(hist.bins[hist.bins.length - 1].hi).toBe(20);
    expect(hist.bins[hist.bins.length - 1].last).toBe(true);
  });

  test('same-response paired histograms share edges and keep every residual', () => {
    const left = [-2, -0.5, 0, 1.5, 2];
    const right = [-1, 0.25, 3];
    const shared = TX.sharedResidualHistograms(left, right, { display: display });
    expect(shared.ok).toBe(true);
    expect(shared.baseline.total).toBe(left.length);
    expect(shared.candidate.total).toBe(right.length);
    expect(shared.baseline.min).toBe(shared.candidate.min);
    expect(shared.baseline.max).toBe(shared.candidate.max);
    expect(shared.baseline.bins.map(function (bin) { return [bin.lo, bin.hi]; }))
      .toEqual(shared.candidate.bins.map(function (bin) { return [bin.lo, bin.hi]; }));
    expect(shared.countMax).toBeGreaterThanOrEqual(Math.max.apply(null, shared.baseline.bins.map(function (bin) { return bin.count; })));
  });

  test('normal-reference count scaling is N times bin width times density', () => {
    const values = [-1, 0, 0.2, 0.4, 1];
    const hist = TX.residualHistogram(values, { display: display, binCount: 5 });
    const curve = TX.normalReferenceCurve(values, hist.binWidth, hist.min, hist.max, 40);
    const mid = curve.data[20];
    const mean = values.reduce(function (sum, value) { return sum + value; }, 0) / values.length;
    const sd = Math.sqrt(values.reduce(function (sum, value) { return sum + Math.pow(value - mean, 2); }, 0) / (values.length - 1));
    const density = Math.exp(-0.5 * Math.pow((mid[0] - mean) / sd, 2)) / (sd * Math.sqrt(2 * Math.PI));
    expect(curve.scale).toBeCloseTo(values.length * hist.binWidth, 12);
    expect(mid[1]).toBeCloseTo(density * values.length * hist.binWidth, 10);
  });

  test('Shapiro wrapper reports unavailable states and formats small p-values', () => {
    const shapiro = loadShapiro();
    expect(TX.residualNormality([1, 2], shapiro).display).toBe('p unavailable — outside validated range');
    expect(TX.residualNormality([2, 5, 9], shapiro).available).toBe(true);
    expect(TX.residualNormality([4, 4, 4, 4], shapiro).display).toBe('Unavailable — residuals have no variation');
    expect(TX.residualNormality([0, 0, 0, 0, 0], shapiro).display).toBe('Unavailable — residuals have no variation');
    expect(TX.residualNormality([1, NaN, 3], shapiro).display).toBe('Unavailable — residuals are not finite');
    const tooLong = Array.from({ length: 5001 }, function (_, i) { return i; });
    expect(TX.residualNormality(tooLong, shapiro).display).toBe('p unavailable — outside validated range');
    const n5000 = Array.from({ length: 5000 }, function (_, i) { return Math.sin(i / 17) + i / 5000; });
    expect(TX.residualNormality(n5000, shapiro).available).toBe(true);
    expect(TX.formatResidualP(0.0004)).toBe('< .001');
    expect(TX.formatResidualP(0.2144)).toBe('0.214');
  });

  test('original and transformed-Y fitted residuals match scipy Shapiro–Wilk', () => {
    const shapiro = loadShapiro();
    const records = [];
    for (let i = 0; i < 40; i++) {
      const x = i + 1;
      records.push({ x: x, y: Math.exp(0.3 + 0.04 * x) + ((i % 5) - 2) * 0.08 });
    }
    const result = compareOutcomeSimple(records);
    const original = result.candidates.find(function (row) { return row.id === 'original'; });
    const log = result.candidates.find(function (row) { return row.id === 'log'; });
    expect(original.residuals).toHaveLength(40);
    expect(log.residuals).toHaveLength(40);
    const originalFit = original.residuals.map(function (value, i) {
      return records[i].y - original.fitted[i];
    });
    original.residuals.forEach(function (value, i) {
      expect(Math.abs(value - originalFit[i])).toBeLessThan(1e-10);
    });
    const logScale = log.residuals.every(function (value, i) {
      return Math.abs(value - (Math.log(records[i].y) - log.fitted[i])) < 1e-10;
    });
    expect(logScale).toBe(true);
    [original.residuals, log.residuals].forEach(function (residuals) {
      const local = TX.residualNormality(residuals, shapiro);
      const reference = scipyShapiro(residuals);
      expect(local.available).toBe(true);
      expect(Math.abs(local.statistic - reference.W)).toBeLessThan(1e-4);
      expect(Math.abs(local.pValue - reference.p)).toBeLessThan(1e-3);
    });
    expect(TX.sameResidualScale('outcome', 'log')).toBe(false);
    expect(TX.sameResidualScale('predictor', 'log')).toBe(true);
    expect(TX.residualScaleLabel('outcome', 'log', 'Sales', 'thousand USD')).toBe('Residual: ln(Sales)');
    expect(TX.residualScaleLabel('outcome', 'original', 'Sales', 'thousand USD')).toBe('Residual: Sales (thousand USD)');
  });

  test('Transformations markup no longer offers Held out or Fitted', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'views', 'regression', 'regression-coefficients.html'), 'utf8');
    expect(html).not.toMatch(/xfSourceHeldout|xfSourceFitted/);
    expect(html).toMatch(/id="xfChartResidual"[^>]*>Residuals</);
    expect(html).toMatch(/id="xfResidualPattern"/);
    expect(html).toMatch(/id="xfResidualDistribution"/);
    expect(html).toMatch(/Model fit/);
    expect(html).toMatch(/Different response scales: compare shape, not numerical spread/);
    expect(html).toMatch(/xfGuide'\)\.textContent[\s\S]*scaleNote/);
  });

  test('Transformations keeps the current model beside the Y and X radios', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'views', 'regression', 'regression-coefficients.html'), 'utf8');
    const controls = html.slice(html.indexOf('<div class="xf-controls">'), html.indexOf('<div class="xf-table-wrap">'));
    expect(controls.indexOf('id="xfModeY"')).toBeGreaterThan(-1);
    expect(controls.indexOf('id="xfModeX"')).toBeGreaterThan(controls.indexOf('id="xfModeY"'));
    expect(controls.indexOf('id="xfLiveModel"')).toBeGreaterThan(controls.indexOf('id="xfModeX"'));
    expect(controls).toContain('id="xfLiveModelFormula"');
    expect(controls).toContain('Cyan = transformed term');
    expect(controls).toContain('id="xfChips"');
    expect(controls).toContain('Reset all forms');
    expect(html).toContain('function xfRenderLiveModel()');
    expect(html).toContain('--equation-transformed');
    expect(html).toMatch(/xf-live-model/);
    expect(html).toMatch(/vs original /);
    expect(html).toContain('compareCombined');
  });
});

describe('combined transformation draft', () => {
  function jointRecords() {
    const records = [];
    for (let i = 0; i < 40; i++) {
      const x1 = 2 + (i % 9);
      const x2 = 3 + ((i * 3) % 11);
      const x3 = 10 + (i % 7);
      const region = i % 2;
      const y = Math.exp(1.1 + 0.18 * Math.sqrt(x1) + 0.22 * Math.log(x2) + 0.03 * x3 + 0.12 * region + ((i % 5) - 2) * 0.01);
      records.push({ x1: x1, x2: x2, x3: x3, Region: region, y: y });
    }
    return records;
  }

  function jointColumns() {
    return [
      { key: 'x1', name: 'x1', kind: 'numeric' },
      { key: 'x2', name: 'x2', kind: 'numeric' },
      { key: 'x3', name: 'x3', kind: 'numeric' },
      { key: 'Region', name: 'North', kind: 'dummy', factor: 'Region', level: '1' }
    ];
  }

  function jointSpec() {
    return { response: 'log', predictors: { x1: 'sqrt', x2: 'log' } };
  }

  test('draft helpers keep other variable forms when one entry changes', () => {
    let spec = TX.emptySpec();
    spec = TX.withFocusForm(spec, { kind: 'outcome' }, 'log');
    spec = TX.withFocusForm(spec, { kind: 'predictor', source: 'x1' }, 'sqrt');
    spec = TX.withFocusForm(spec, { kind: 'predictor', source: 'x2' }, 'log');
    expect(spec.response).toBe('log');
    expect(spec.predictors.x1).toBe('sqrt');
    expect(spec.predictors.x2).toBe('log');
    spec = TX.withFocusForm(spec, { kind: 'predictor', source: 'x2' }, 'original');
    expect(spec.response).toBe('log');
    expect(spec.predictors.x1).toBe('sqrt');
    expect(spec.predictors.x2).toBeUndefined();
    expect(TX.focusedForm(spec, { kind: 'predictor', source: 'x1' })).toBe('sqrt');
  });

  test('joint fit matches an independent original-unit reference', () => {
    const records = jointRecords();
    const headers = ['x1', 'x2', 'x3', 'Region', 'y'];
    const fitted = TX.fitCombined({
      columns: jointColumns(),
      headers: headers,
      rows: rowsFrom(headers, records),
      y: records.map(function (record) { return record.y; }),
      yName: 'y',
      includeIntercept: true,
      computeOLS: computeOLS,
      termValue: IX.termValue,
      spec: jointSpec(),
      evaluateCv: true
    });
    expect(fitted.ok).toBe(true);
    const X = records.map(function (record) {
      return [Math.sqrt(record.x1), Math.log(record.x2), record.x3, record.Region];
    });
    const yLog = records.map(function (record) { return Math.log(record.y); });
    const beta = independentOls(X, yLog, true);
    const residuals = yLog.map(function (value, i) {
      let yhat = beta[0];
      X[i].forEach(function (entry, j) { yhat += entry * beta[j + 1]; });
      return value - yhat;
    });
    fitted.fitted.forEach(function (value, i) {
      expect(Math.abs(value - (yLog[i] - residuals[i]))).toBeLessThan(1e-8);
    });
    const sigma2 = residuals.reduce(function (sum, value) { return sum + value * value; }, 0) / (records.length - 5);
    fitted.originalPredicted.forEach(function (pred, i) {
      let mu = beta[0];
      X[i].forEach(function (entry, j) { mu += entry * beta[j + 1]; });
      expect(Math.abs(pred - Math.exp(mu + sigma2 / 2))).toBeLessThan(1e-6);
    });
    expect(fitted.formula).toMatch(/ln\(y\)/);
    expect(fitted.formula).toMatch(/√x1/);
    expect(fitted.formula).toMatch(/ln\(x2\)/);
    expect(fitted.formulaTree.y.transformed).toBe(true);
    const coloured = [];
    fitted.formulaTree.terms.forEach(function (term) {
      term.parts.forEach(function (part) { if (part.transformed) coloured.push(part.text); });
    });
    expect(coloured).toEqual(expect.arrayContaining(['√x1', 'ln(x2)']));
    expect(coloured).not.toEqual(expect.arrayContaining(['x3', 'North']));
    expect(Number.isFinite(fitted.cvRmse)).toBe(true);
    expect(fitted.folds).toHaveLength(40);
  });

  test('conditional rows keep the other draft forms and a distinct starting model', () => {
    const records = jointRecords();
    const headers = ['x1', 'x2', 'x3', 'Region', 'y'];
    const draft = { response: 'log', predictors: { x1: 'sqrt' } };
    const result = TX.compareCombined({
      columns: jointColumns(),
      headers: headers,
      rows: rowsFrom(headers, records),
      y: records.map(function (record) { return record.y; }),
      yName: 'y',
      includeIntercept: true,
      computeOLS: computeOLS,
      termValue: IX.termValue,
      evaluateCv: false,
      draft: draft,
      startingSpec: TX.emptySpec(),
      focus: { kind: 'predictor', source: 'x2' }
    });
    expect(result.ok).toBe(true);
    expect(result.referenceId).toBe(TX.specKey(draft));
    expect(result.startingId).toBe(TX.specKey(TX.emptySpec()));
    expect(result.referenceId).not.toBe(result.startingId);
    const original = result.candidates.find(function (row) { return row.id === 'original'; });
    const logged = result.candidates.find(function (row) { return row.id === 'log'; });
    expect(original.spec.response).toBe('log');
    expect(original.spec.predictors.x1).toBe('sqrt');
    expect(original.spec.predictors.x2).toBeUndefined();
    expect(logged.spec.predictors.x2).toBe('log');
    expect(logged.spec.predictors.x1).toBe('sqrt');
    expect(original.formula).toMatch(/ln\(y\)/);
    expect(original.formula).toMatch(/√x1/);
    expect(result.starting.formula).not.toMatch(/ln\(y\)/);
  });

  test('domain failure names the variable and count and does not drop rows', () => {
    const records = jointRecords();
    records[0].x2 = 0;
    const headers = ['x1', 'x2', 'x3', 'Region', 'y'];
    const fitted = TX.fitCombined({
      columns: jointColumns(),
      headers: headers,
      rows: rowsFrom(headers, records),
      y: records.map(function (record) { return record.y; }),
      yName: 'Sales',
      includeIntercept: true,
      computeOLS: computeOLS,
      termValue: IX.termValue,
      spec: { response: 'log', predictors: { x2: 'log' } }
    });
    expect(fitted.ok).toBe(false);
    expect(fitted.variable).toBe('x2');
    expect(fitted.count).toBe(1);
    expect(fitted.reason).toMatch(/x2/);
    expect(fitted.n).toBe(40);
  });

  test('formula tree colours quadratic squares and keeps overlapping HTML-like names as text', () => {
    const columns = [
      { key: 'Ad Spend', name: 'Ad Spend', kind: 'numeric' },
      { key: 'Ad', name: 'Ad', kind: 'numeric' },
      { key: '<Spend>', name: '<Spend>', kind: 'numeric' }
    ];
    const built = TX.buildCombinedColumns(columns, { response: 'original', predictors: { 'Ad Spend': 'quadratic', Ad: 'log', '<Spend>': 'sqrt' } });
    expect(built.ok).toBe(true);
    const tree = TX.formulaTree('Sales <Y>', built.columns, true, { response: 'log', predictors: { 'Ad Spend': 'quadratic', Ad: 'log', '<Spend>': 'sqrt' } });
    expect(tree.y.text).toBe('ln(Sales <Y>)');
    expect(tree.y.transformed).toBe(true);
    const texts = tree.terms.map(function (term) { return term.parts.map(function (part) { return part.text + (part.transformed ? '*' : ''); }).join(''); });
    expect(texts).toEqual(expect.arrayContaining(['Ad Spend', 'Ad Spend²*', 'ln(Ad)*', '√<Spend>*']));
    expect(tree.text).toContain('Sales <Y>');
    expect(tree.text).toContain('<Spend>');
  });
});
