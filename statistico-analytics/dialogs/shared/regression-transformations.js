/**
 * Compare one numerical predictor under a fixed set of transformations.
 * The outcome stays on its original scale. Rows are never dropped to make a
 * candidate eligible.
 *
 * Outcome candidates keep the active predictors and compare Original Y,
 * ln(Y), and sqrt(Y). Held-out errors are scored on the original outcome
 * scale after the documented mean back-transformation.
 *
 * Combined drafts keep one form per original variable. Joint fits apply every
 * retained form to the immutable raw analysis values once.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.StatisticoRegressionTransformations = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CANDIDATES = [
    { id: 'original', label: 'Original x' },
    { id: 'log', label: 'Log ln(x)' },
    { id: 'sqrt', label: 'Square root √x' },
    { id: 'reciprocal', label: 'Reciprocal 1/x' },
    { id: 'quadratic', label: 'Quadratic x + x²' }
  ];

  var OUTCOME_CANDIDATES = [
    { id: 'original', label: 'Original Y' },
    { id: 'log', label: 'Log ln(Y)' },
    { id: 'sqrt', label: 'Square root √Y' }
  ];

  function finite(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  function pooledRmse(observed, predicted) {
    if (!observed || !predicted || observed.length !== predicted.length || !observed.length) return null;
    var sse = 0;
    for (var i = 0; i < observed.length; i++) {
      if (!finite(observed[i]) || !finite(predicted[i])) return null;
      var err = observed[i] - predicted[i];
      sse += err * err;
    }
    return Math.sqrt(sse / observed.length);
  }

  function errorChangeVsBaseline(baseline, candidate) {
    if (!finite(baseline) || !finite(candidate)) return { ok: false };
    if (!(baseline > 0)) {
      return { ok: true, kind: 'absolute', delta: candidate - baseline };
    }
    return {
      ok: true,
      kind: 'percent',
      fraction: (baseline - candidate) / baseline,
      lower: candidate < baseline,
      higher: candidate > baseline
    };
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function sourceOf(factor) {
    if (!factor) return null;
    if (factor.kind === 'numeric') return factor.name;
    if (factor.kind === 'scaled' || factor.kind === 'power' || factor.kind === 'transform') return factor.source;
    return null;
  }

  function columnDependsOn(col, source) {
    if (!col || !source) return false;
    if (sourceOf(col) === source) return true;
    return (col.factors || []).some(function (factor) { return sourceOf(factor) === source; });
  }

  function isSquareOf(col, source) {
    if (!col || sourceOf(col) !== source) return false;
    if (col.kind === 'power' && Number(col.power) === 2) return true;
    return col.kind === 'transform' && Number(col.power) === 2;
  }

  function applyFunction(fn, value) {
    if (!finite(value)) return NaN;
    if (fn === 'log') return value > 0 ? Math.log(value) : NaN;
    if (fn === 'sqrt') return value >= 0 ? Math.sqrt(value) : NaN;
    if (fn === 'reciprocal') return value !== 0 ? 1 / value : NaN;
    if (fn === 'square') return value * value;
    return value;
  }

  function domainFailure(fn, values) {
    var bad = 0;
    for (var i = 0; i < values.length; i++) {
      var value = values[i];
      if (!finite(value)) { bad += 1; continue; }
      if (fn === 'log' && !(value > 0)) bad += 1;
      else if (fn === 'sqrt' && !(value >= 0)) bad += 1;
      else if (fn === 'reciprocal' && value === 0) bad += 1;
    }
    return bad;
  }

  function domainReason(fn, count) {
    if (fn === 'log') return 'Unavailable — ln(x) needs every analysis value above 0 (' + count + ' outside the domain).';
    if (fn === 'sqrt') return 'Unavailable — √x needs every analysis value at least 0 (' + count + ' outside the domain).';
    if (fn === 'reciprocal') return 'Unavailable — 1/x needs every analysis value different from 0 (' + count + ' equal to 0).';
    return 'Unavailable — the transformed values are outside the function domain.';
  }

  function basisFactor(columns, source) {
    for (var i = 0; i < columns.length; i++) {
      var col = columns[i];
      if (sourceOf(col) === source && col.kind !== 'interaction') return col;
    }
    return null;
  }

  function transformFactor(factor, source, fn, center) {
    if (sourceOf(factor) !== source) return clone(factor);
    var power = factor.kind === 'power' ? Number(factor.power) || 1 : (Number(factor.power) === 2 ? 2 : 1);
    return {
      kind: 'transform',
      name: factor.name || source,
      source: source,
      fn: fn,
      power: power,
      center: center || 0,
      scale: 1
    };
  }

  function rewriteColumn(col, source, fn, center) {
    if (!columnDependsOn(col, source)) return clone(col);
    if (col.kind === 'interaction') {
      var next = clone(col);
      next.factors = (col.factors || []).map(function (factor) {
        return transformFactor(factor, source, fn, center);
      });
      next.name = next.factors.map(function (factor) {
        return factor.kind === 'dummy' ? factor.level : factorLabel(factor);
      }).join(' × ');
      next.key = next.name;
      return next;
    }
    var rewritten = transformFactor(col, source, fn, center);
    rewritten.key = col.key;
    rewritten.name = factorLabel(rewritten);
    rewritten.groupLabel = col.groupLabel;
    rewritten.parents = col.parents || [];
    return rewritten;
  }

  function factorLabel(factor) {
    var base = factor.fn === 'log' ? 'ln(' + factor.source + ')'
      : factor.fn === 'sqrt' ? '√' + factor.source
      : factor.fn === 'reciprocal' ? '1/' + factor.source
      : factor.source;
    if (Number(factor.power) === 2) return '(' + base + ')²';
    return base;
  }

  function squareColumn(basis, source) {
    if (basis && (basis.kind === 'scaled' || basis.kind === 'power')) {
      return {
        key: source + '²',
        name: (basis.name || source) + '²',
        kind: 'power',
        source: source,
        center: basis.center,
        scale: basis.scale,
        power: 2,
        parents: [basis.key || basis.name]
      };
    }
    if (basis && basis.kind === 'transform') {
      return {
        key: source + '²',
        name: '(' + factorLabel(basis) + ')²',
        kind: 'transform',
        source: source,
        fn: basis.fn,
        power: 2,
        center: basis.center || 0,
        scale: basis.scale || 1,
        parents: [basis.key || basis.name]
      };
    }
    return {
      key: source + '²',
      name: source + '²',
      kind: 'transform',
      source: source,
      fn: 'square',
      power: 1,
      center: 0,
      scale: 1,
      parents: [source]
    };
  }

  function squareFactor(basis, source) {
    var col = squareColumn(basis, source);
    return {
      kind: col.kind,
      name: col.name,
      source: col.source,
      center: col.center,
      scale: col.scale,
      power: col.power,
      fn: col.fn
    };
  }

  function expandQuadratic(columns, source) {
    if (columns.some(function (col) { return isSquareOf(col, source); })) {
      return { ok: false, reason: 'Unavailable — the active model already includes a quadratic term for this predictor.' };
    }
    var basis = basisFactor(columns, source);
    if (!basis) {
      return { ok: false, reason: 'Unavailable — a quadratic term needs the predictor’s main effect in the active model.' };
    }
    var squared = squareColumn(basis, source);
    var next = [];
    var insertedSquare = false;
    columns.forEach(function (col) {
      next.push(clone(col));
      if (!insertedSquare && sourceOf(col) === source && col.kind !== 'interaction') {
        next.push(squared);
        insertedSquare = true;
      }
      if (col.kind !== 'interaction' || !columnDependsOn(col, source)) return;
      var factors = (col.factors || []).map(function (factor) {
        return sourceOf(factor) === source ? squareFactor(basis, source) : clone(factor);
      });
      var name = factors.map(function (factor) {
        return factor.kind === 'dummy' ? factor.level : (factor.name || factor.source);
      }).join(' × ');
      next.push({
        key: name,
        name: name,
        kind: 'interaction',
        ixKey: col.ixKey ? col.ixKey + '²' : name,
        factors: factors,
        parents: [squared.key].concat(factors.filter(function (factor) { return sourceOf(factor) !== source; }).map(function (factor) { return factor.name || factor.factor; }))
      });
    });
    if (!insertedSquare) next.push(squared);
    return { ok: true, columns: next };
  }

  function formulaFor(yName, columns, includeIntercept) {
    var terms = [];
    if (includeIntercept) terms.push('1');
    (columns || []).forEach(function (col) { terms.push(col.name || col.key); });
    return (yName || 'y') + ' ~ ' + terms.join(' + ');
  }

  function rowInputs(headers, row) {
    var inputs = {};
    (headers || []).forEach(function (header, index) { inputs[header] = row[index]; });
    return inputs;
  }

  function columnValue(col, inputs, termValue) {
    return termValue(col, inputs, 'nan');
  }

  function designMatrix(columns, headers, rows, termValue) {
    var matrix = [];
    for (var i = 0; i < rows.length; i++) {
      var inputs = rowInputs(headers, rows[i]);
      var designRow = [];
      for (var c = 0; c < columns.length; c++) {
        var value = columnValue(columns[c], inputs, termValue);
        if (!finite(value)) return null;
        if (Math.abs(value) > 1e12) return null;
        designRow.push(value);
      }
      matrix.push(designRow);
    }
    return matrix;
  }

  function centerTransformed(columns, matrix, includeIntercept) {
    if (!includeIntercept || !matrix || !matrix.length) return { columns: columns, matrix: matrix, centers: {} };
    var centers = {};
    var nextCols = columns.map(clone);
    var nextMatrix = matrix.map(function (row) { return row.slice(); });
    for (var c = 0; c < nextCols.length; c++) {
      if (nextCols[c].kind !== 'transform' || Number(nextCols[c].power) === 2 || nextCols[c].fn === 'square') continue;
      var sum = 0;
      for (var r = 0; r < nextMatrix.length; r++) sum += nextMatrix[r][c];
      var center = sum / nextMatrix.length;
      centers[nextCols[c].key] = center;
      nextCols[c].center = center;
      for (var i = 0; i < nextMatrix.length; i++) nextMatrix[i][c] -= center;
    }
    return { columns: nextCols, matrix: nextMatrix, centers: centers };
  }

  function scoreFit(fit, includeIntercept) {
    if (!fit || !finite(fit.R2) || !finite(fit.RMSE)) {
      return { ok: false, reason: 'Unavailable — the candidate fit did not return finite scores.' };
    }
    if (!(fit.df > 0)) {
      return { ok: false, reason: 'Unavailable — residual degrees of freedom are not positive.' };
    }
    var adjusted = finite(fit.R2_adj) ? fit.R2_adj : null;
    if (!includeIntercept) adjusted = null;
    return {
      ok: true,
      n: fit.n,
      r2: fit.R2,
      adjR2: adjusted,
      rmse: fit.RMSE,
      df: fit.df,
      fitted: fit.Y_fit ? fit.Y_fit.slice() : [],
      residuals: fit.residuals ? fit.residuals.slice() : []
    };
  }

  function mulberry32(seed) {
    var state = seed >>> 0;
    return function () {
      state |= 0;
      state = state + 0x6D2B79F5 | 0;
      var t = Math.imul(state ^ state >>> 15, 1 | state);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function foldAssignment(n, folds, seed) {
    var order = [];
    for (var i = 0; i < n; i++) order.push(i);
    var rand = mulberry32(seed);
    for (var j = n - 1; j > 0; j--) {
      var k = Math.floor(rand() * (j + 1));
      var swap = order[j];
      order[j] = order[k];
      order[k] = swap;
    }
    var assignment = new Array(n);
    for (var p = 0; p < n; p++) assignment[order[p]] = p % folds;
    return assignment;
  }

  function fitColumns(columns, headers, rows, y, includeIntercept, computeOLS, termValue, center) {
    var matrix = designMatrix(columns, headers, rows, termValue);
    if (!matrix) return { ok: false, reason: 'Unavailable — a transformed value is not finite on the analysis rows.' };
    var prepared = center ? centerTransformed(columns, matrix, includeIntercept) : { columns: columns, matrix: matrix };
    var constant = prepared.matrix.length && prepared.columns.some(function (_col, index) {
      var first = prepared.matrix[0][index];
      return prepared.matrix.every(function (row) { return row[index] === first; });
    });
    if (constant && prepared.columns.length) {
      return { ok: false, reason: 'Unavailable — a candidate column is constant on the analysis rows.' };
    }
    try {
      var fit = computeOLS(prepared.matrix, y, includeIntercept, 0.05);
      if (!fit || !Array.isArray(fit.coefficients) || fit.coefficients.some(function (coef) { return !finite(coef); })) {
        return { ok: false, reason: 'Unavailable — the candidate fit is numerically unstable.' };
      }
      var scored = scoreFit(fit, includeIntercept);
      if (!scored.ok) return scored;
      scored.rmse = Math.sqrt(fit.residuals.reduce(function (sum, residual) { return sum + residual * residual; }, 0) / fit.n);
      scored.columns = prepared.columns;
      scored.matrix = prepared.matrix;
      scored.fit = fit;
      return scored;
    } catch (err) {
      return { ok: false, reason: 'Unavailable — ' + (err && err.message ? err.message : 'the candidate could not be fitted.') };
    }
  }

  function crossValidatedRmse(candidate, headers, rows, y, includeIntercept, computeOLS, termValue, folds) {
    var n = y.length;
    if (n < 30) return { ok: false, reason: 'Unavailable — cross-validation needs at least 30 analysis rows.' };
    var assignment = folds || foldAssignment(n, 5, 42);
    var sse = 0;
    var counted = 0;
    var predicted = new Array(n);
    for (var fold = 0; fold < 5; fold++) {
      var trainRows = [];
      var trainY = [];
      var testIndex = [];
      for (var i = 0; i < n; i++) {
        if (assignment[i] === fold) testIndex.push(i);
        else {
          trainRows.push(rows[i]);
          trainY.push(y[i]);
        }
      }
      var trained = fitColumns(candidate.columns, headers, trainRows, trainY, includeIntercept, computeOLS, termValue, true);
      if (!trained.ok || !(trained.df > 0)) {
        return { ok: false, reason: 'Unavailable — a training fold could not support this candidate.' };
      }
      for (var t = 0; t < testIndex.length; t++) {
        var inputs = rowInputs(headers, rows[testIndex[t]]);
        var yhat = 0;
        if (includeIntercept) yhat += trained.fit.coefficients[0];
        for (var c = 0; c < trained.columns.length; c++) {
          var value = termValue(trained.columns[c], inputs, 'nan');
          if (!finite(value)) return { ok: false, reason: 'Unavailable — a held-out row is outside the transformation domain.' };
          yhat += value * trained.fit.coefficients[c + (includeIntercept ? 1 : 0)];
        }
        predicted[testIndex[t]] = yhat;
        var err = y[testIndex[t]] - yhat;
        sse += err * err;
        counted += 1;
      }
    }
    if (counted !== n) return { ok: false, reason: 'Unavailable — cross-validation did not predict every analysis row once.' };
    return { ok: true, rmse: Math.sqrt(sse / n), folds: assignment, predicted: predicted };
  }

  function eligiblePredictors(columns) {
    var names = [];
    var seen = {};
    function add(name) {
      if (!name || seen[name]) return;
      seen[name] = true;
      names.push(name);
    }
    (columns || []).forEach(function (col) {
      if (col.kind === 'numeric') add(col.name);
      else if (col.kind === 'scaled' || col.kind === 'power' || col.kind === 'transform') add(col.source);
      (col.factors || []).forEach(function (factor) { add(sourceOf(factor)); });
    });
    return names;
  }

  function sourceValues(headers, rows, source) {
    var index = (headers || []).indexOf(source);
    if (index < 0) return null;
    return rows.map(function (row) { return Number(row[index]); });
  }

  function compare(spec) {
    spec = spec || {};
    var columns = (spec.columns || []).map(clone);
    var headers = spec.headers || [];
    var rows = spec.rows || [];
    var y = spec.y || [];
    var source = spec.source;
    var includeIntercept = spec.includeIntercept !== false;
    var computeOLS = spec.computeOLS;
    var termValue = spec.termValue;
    if (!source || !columns.length || !rows.length || rows.length !== y.length || typeof computeOLS !== 'function' || typeof termValue !== 'function') {
      return { ok: false, reason: 'The active model is not ready for a transformation comparison.' };
    }
    var values = sourceValues(headers, rows, source);
    if (!values) return { ok: false, reason: 'The selected predictor is not in the analysis rows.' };

    var yMean = y.reduce(function (sum, value) { return sum + value; }, 0) / y.length;
    var sst = y.reduce(function (sum, value) { return sum + Math.pow(value - yMean, 2); }, 0);
    if (!(sst > 0)) {
      return { ok: false, reason: 'Unavailable — outcome has no variation', n: y.length };
    }
    var baselineFit = fitColumns(columns, headers, rows, y, includeIntercept, computeOLS, termValue, false);
    if (!baselineFit.ok) return { ok: false, reason: baselineFit.reason };

    var folds = spec.evaluateCv ? foldAssignment(y.length, 5, 42) : null;
    var candidates = CANDIDATES.map(function (item) {
      if (item.id === 'original') {
        var original = {
          id: item.id,
          label: item.label,
          status: 'Baseline',
          available: true,
          n: baselineFit.n,
          r2: baselineFit.r2,
          adjR2: includeIntercept ? baselineFit.adjR2 : null,
          rmse: baselineFit.rmse,
          formula: formulaFor(spec.yName, columns, includeIntercept),
          columns: columns,
          fitted: baselineFit.fitted,
          residuals: baselineFit.residuals,
          r2Label: includeIntercept ? 'Centered R²' : 'Uncentered R²'
        };
        if (spec.evaluateCv) {
          var baseCv = spec.dependentRows
            ? { ok: false, reason: 'Unavailable — random-fold cross-validation is unsupported for dependent rows.' }
            : crossValidatedRmse(original, headers, rows, y, includeIntercept, computeOLS, termValue, folds);
          original.cvRmse = baseCv.ok ? baseCv.rmse : null;
          original.cvPredicted = baseCv.ok ? baseCv.predicted : null;
          original.cvReason = baseCv.ok ? '' : baseCv.reason;
        }
        return original;
      }

      var built;
      if (item.id === 'quadratic') built = expandQuadratic(columns, source);
      else {
        var failed = domainFailure(item.id, values);
        if (failed) return { id: item.id, label: item.label, available: false, status: domainReason(item.id, failed), n: y.length };
        built = {
          ok: true,
          columns: columns.map(function (col) { return rewriteColumn(col, source, item.id, 0); })
        };
      }
      if (!built.ok) return { id: item.id, label: item.label, available: false, status: built.reason, n: y.length };

      var fitted = fitColumns(built.columns, headers, rows, y, includeIntercept, computeOLS, termValue, true);
      if (!fitted.ok) return { id: item.id, label: item.label, available: false, status: fitted.reason, n: y.length };
      var row = {
        id: item.id,
        label: item.label,
        status: 'Available',
        available: true,
        n: fitted.n,
        r2: fitted.r2,
        adjR2: includeIntercept ? fitted.adjR2 : null,
        rmse: fitted.rmse,
        formula: formulaFor(spec.yName, fitted.columns, includeIntercept),
        columns: fitted.columns,
        matrix: fitted.matrix,
        fitted: fitted.fitted,
        residuals: fitted.residuals,
        r2Label: includeIntercept ? 'Centered R²' : 'Uncentered R²'
      };
      if (spec.evaluateCv) {
        var cv = spec.dependentRows
          ? { ok: false, reason: 'Unavailable — random-fold cross-validation is unsupported for dependent rows.' }
          : crossValidatedRmse({ columns: built.columns }, headers, rows, y, includeIntercept, computeOLS, termValue, folds);
        row.cvRmse = cv.ok ? cv.rmse : null;
        row.cvPredicted = cv.ok ? cv.predicted : null;
        row.cvReason = cv.ok ? '' : cv.reason;
        if (!cv.ok) row.status = cv.reason;
      }
      return row;
    });

    return {
      ok: true,
      n: y.length,
      source: source,
      includeIntercept: includeIntercept,
      r2Label: includeIntercept ? 'Centered R²' : 'Uncentered R²',
      folds: folds,
      observed: y.slice(),
      candidates: candidates
    };
  }

  function outcomeLabel(fn, yName) {
    var name = yName || 'Y';
    if (fn === 'log') return 'ln(' + name + ')';
    if (fn === 'sqrt') return '√' + name;
    return name;
  }

  function transformOutcome(fn, value) {
    if (!finite(value)) return NaN;
    if (fn === 'log') return value > 0 ? Math.log(value) : NaN;
    if (fn === 'sqrt') return value >= 0 ? Math.sqrt(value) : NaN;
    return value;
  }

  function outcomeDomainFailure(fn, values) {
    var bad = 0;
    for (var i = 0; i < values.length; i++) {
      var value = values[i];
      if (!finite(value)) { bad += 1; continue; }
      if (fn === 'log' && !(value > 0)) bad += 1;
      else if (fn === 'sqrt' && !(value >= 0)) bad += 1;
    }
    return bad;
  }

  function outcomeDomainReason(fn, count) {
    if (fn === 'log') return 'Unavailable — ln(Y) needs every analysis outcome above 0 (' + count + ' outside the domain).';
    if (fn === 'sqrt') return 'Unavailable — √Y needs every analysis outcome at least 0 (' + count + ' outside the domain).';
    return 'Unavailable — the transformed outcome is outside the function domain.';
  }

  function sigma2FromFit(fit) {
    if (fit && finite(fit.MSE)) return fit.MSE;
    if (fit && finite(fit.SSR) && fit.df > 0) return fit.SSR / fit.df;
    return NaN;
  }

  function meanBackTransform(fn, mu, sigma2) {
    if (!finite(mu)) return { ok: false, reason: 'The fitted mean is not finite.' };
    if (!fn || fn === 'original') {
      return { ok: true, value: mu, method: 'identity', label: 'Ordinary regression fitted mean' };
    }
    if (!finite(sigma2) || sigma2 < 0) {
      return { ok: false, reason: 'The residual variance correction is unavailable.' };
    }
    if (fn === 'log') {
      return {
        ok: true,
        value: Math.exp(mu + sigma2 / 2),
        method: 'lognormal-mean',
        label: 'Mean back-transformation exp(μ + σ²/2) under a homoscedastic Gaussian log-error model'
      };
    }
    if (fn === 'sqrt') {
      if (mu < 0) {
        return { ok: false, reason: 'A predicted square-root value is negative, so the original-scale mean is unavailable.' };
      }
      return {
        ok: true,
        value: mu * mu + sigma2,
        method: 'sqrt-mean-approx',
        label: 'Approximate mean μ² + σ² under the working square-root error model'
      };
    }
    return { ok: false, reason: 'Prediction back-transformation not yet supported' };
  }

  function intervalBackTransform(fn, lower, upper) {
    if (!finite(lower) || !finite(upper)) {
      return { ok: false, reason: 'The fitted-scale interval is unavailable.' };
    }
    if (!fn || fn === 'original') return { ok: true, lower: lower, upper: upper, method: 'identity' };
    if (fn === 'log') {
      return { ok: true, lower: Math.exp(lower), upper: Math.exp(upper), method: 'log-endpoint' };
    }
    if (fn === 'sqrt') {
      if (lower < 0 || upper < 0) {
        return { ok: false, reason: 'The square-root interval crosses zero, so the original-scale interval is withheld.' };
      }
      var a = lower * lower;
      var b = upper * upper;
      return { ok: true, lower: Math.min(a, b), upper: Math.max(a, b), method: 'sqrt-endpoint' };
    }
    return { ok: false, reason: 'Prediction back-transformation not yet supported' };
  }

  function predictDesign(fit, columns, headers, row, includeIntercept, termValue) {
    var inputs = rowInputs(headers, row);
    var yhat = 0;
    if (includeIntercept) yhat += fit.coefficients[0];
    for (var c = 0; c < columns.length; c++) {
      var value = termValue(columns[c], inputs, 'nan');
      if (!finite(value)) return { ok: false, reason: 'Unavailable — a held-out row is outside the transformation domain.' };
      yhat += value * fit.coefficients[c + (includeIntercept ? 1 : 0)];
    }
    return { ok: true, value: yhat };
  }

  function originalScalePredictions(fn, fitted, sigma2) {
    var values = [];
    for (var i = 0; i < fitted.length; i++) {
      var mapped = meanBackTransform(fn, fitted[i], sigma2);
      if (!mapped.ok) return mapped;
      values.push(mapped.value);
    }
    return { ok: true, values: values };
  }

  function crossValidatedOutcome(fn, columns, headers, rows, yOriginal, includeIntercept, computeOLS, termValue, folds) {
    var n = yOriginal.length;
    if (n < 30) return { ok: false, reason: 'Unavailable — cross-validation needs at least 30 analysis rows.' };
    var assignment = folds || foldAssignment(n, 5, 42);
    var sse = 0;
    var sae = 0;
    var counted = 0;
    var predictedOut = new Array(n);
    for (var fold = 0; fold < 5; fold++) {
      var trainRows = [];
      var trainY = [];
      var testIndex = [];
      for (var i = 0; i < n; i++) {
        if (assignment[i] === fold) testIndex.push(i);
        else {
          var trainValue = transformOutcome(fn, yOriginal[i]);
          if (!finite(trainValue)) {
            return { ok: false, reason: 'Unavailable — a training fold left the outcome domain.' };
          }
          trainRows.push(rows[i]);
          trainY.push(trainValue);
        }
      }
      var trained = fitColumns(columns, headers, trainRows, trainY, includeIntercept, computeOLS, termValue, false);
      if (!trained.ok || !(trained.df > 0)) {
        return { ok: false, reason: 'Unavailable — a training fold could not support this candidate.' };
      }
      var sigma2 = sigma2FromFit(trained.fit);
      for (var t = 0; t < testIndex.length; t++) {
        var predicted = predictDesign(trained.fit, trained.columns, headers, rows[testIndex[t]], includeIntercept, termValue);
        if (!predicted.ok) return predicted;
        var mapped = meanBackTransform(fn, predicted.value, fn === 'original' ? 0 : sigma2);
        if (!mapped.ok) return { ok: false, reason: mapped.reason };
        predictedOut[testIndex[t]] = mapped.value;
        var err = yOriginal[testIndex[t]] - mapped.value;
        sse += err * err;
        sae += Math.abs(err);
        counted += 1;
      }
    }
    if (counted !== n) return { ok: false, reason: 'Unavailable — cross-validation did not predict every analysis row once.' };
    return { ok: true, rmse: Math.sqrt(sse / n), mae: sae / n, folds: assignment, predicted: predictedOut };
  }

  function compareOutcome(spec) {
    spec = spec || {};
    var columns = (spec.columns || []).map(clone);
    var headers = spec.headers || [];
    var rows = spec.rows || [];
    var y = spec.y || [];
    var includeIntercept = spec.includeIntercept !== false;
    var computeOLS = spec.computeOLS;
    var termValue = spec.termValue;
    if (!columns.length || !rows.length || rows.length !== y.length || typeof computeOLS !== 'function' || typeof termValue !== 'function') {
      return { ok: false, reason: 'The active model is not ready for an outcome transformation comparison.' };
    }
    var yMean = y.reduce(function (sum, value) { return sum + value; }, 0) / y.length;
    var sst = y.reduce(function (sum, value) { return sum + Math.pow(value - yMean, 2); }, 0);
    if (!(sst > 0)) {
      return { ok: false, reason: 'Unavailable — outcome has no variation', n: y.length };
    }

    var folds = spec.evaluateCv ? foldAssignment(y.length, 5, 42) : null;
    var candidates = OUTCOME_CANDIDATES.map(function (item) {
      var failed = item.id === 'original' ? 0 : outcomeDomainFailure(item.id, y);
      if (failed) {
        return { id: item.id, label: item.label, available: false, status: outcomeDomainReason(item.id, failed), n: y.length };
      }
      var fittedY = y.map(function (value) { return transformOutcome(item.id, value); });
      if (fittedY.some(function (value) { return !finite(value); })) {
        return { id: item.id, label: item.label, available: false, status: outcomeDomainReason(item.id, y.length), n: y.length };
      }
      var fitted = fitColumns(columns, headers, rows, fittedY, includeIntercept, computeOLS, termValue, false);
      if (!fitted.ok) return { id: item.id, label: item.label, available: false, status: fitted.reason, n: y.length };
      var sigma2 = item.id === 'original' ? 0 : sigma2FromFit(fitted.fit);
      var originalPred = originalScalePredictions(item.id, fitted.fitted, sigma2);
      var row = {
        id: item.id,
        label: item.label,
        status: item.id === 'original' ? 'Baseline' : 'Available',
        available: true,
        n: fitted.n,
        r2: fitted.r2,
        adjR2: includeIntercept ? fitted.adjR2 : null,
        rmse: fitted.rmse,
        sigma2: sigma2,
        formula: formulaFor(outcomeLabel(item.id, spec.yName), columns, includeIntercept),
        columns: columns,
        matrix: fitted.matrix,
        fitted: fitted.fitted,
        residuals: fitted.residuals,
        originalPredicted: originalPred.ok ? originalPred.values : [],
        originalObserved: y.slice(),
        r2Label: 'Fitted R² on ' + outcomeLabel(item.id, spec.yName),
        backTransform: meanBackTransform(item.id, fitted.fitted[0], sigma2),
        applyReady: originalPred.ok
      };
      if (!originalPred.ok) {
        row.applyReady = false;
        row.status = originalPred.reason;
      }
      if (spec.evaluateCv) {
        var cv = spec.dependentRows
          ? { ok: false, reason: 'Unavailable — random-fold cross-validation is unsupported for dependent rows.' }
          : (!row.applyReady
            ? { ok: false, reason: row.status }
            : crossValidatedOutcome(item.id, columns, headers, rows, y, includeIntercept, computeOLS, termValue, folds));
        row.cvRmse = cv.ok ? cv.rmse : null;
        row.cvMae = cv.ok ? cv.mae : null;
        row.cvPredicted = cv.ok ? cv.predicted : null;
        row.cvReason = cv.ok ? '' : cv.reason;
        if (!cv.ok) row.status = cv.reason;
      }
      return row;
    });

    return {
      ok: true,
      mode: 'outcome',
      n: y.length,
      includeIntercept: includeIntercept,
      folds: folds,
      observed: y.slice(),
      candidates: candidates
    };
  }

  function type7Quantile(sorted, p) {
    if (!sorted || !sorted.length) return NaN;
    var pos = (sorted.length - 1) * p;
    var lo = Math.floor(pos);
    var hi = Math.ceil(pos);
    if (lo === hi) return sorted[lo];
    return sorted[lo] * (hi - pos) + sorted[hi] * (pos - lo);
  }

  function finiteResidualPack(values) {
    if (!Array.isArray(values) || !values.length) {
      return { ok: false, reason: 'missing', values: [], indices: [] };
    }
    var out = [];
    var indices = [];
    for (var i = 0; i < values.length; i++) {
      var v = Number(values[i]);
      if (!Number.isFinite(v)) return { ok: false, reason: 'nonfinite', values: [], indices: [] };
      out.push(v);
      indices.push(i);
    }
    return { ok: true, values: out, indices: indices };
  }

  function tukeyBoxplot(values) {
    var pack = finiteResidualPack(values);
    if (!pack.ok) return { ok: false, reason: pack.reason, n: values && values.length ? values.length : 0 };
    var pairs = pack.values.map(function (value, i) {
      return { value: value, index: pack.indices[i] };
    });
    pairs.sort(function (a, b) { return a.value - b.value || a.index - b.index; });
    var sorted = pairs.map(function (row) { return row.value; });
    var q1 = type7Quantile(sorted, 0.25);
    var median = type7Quantile(sorted, 0.5);
    var q3 = type7Quantile(sorted, 0.75);
    var iqr = q3 - q1;
    var lowerFence = q1 - 1.5 * iqr;
    var upperFence = q3 + 1.5 * iqr;
    var inliers = [];
    var outliers = [];
    for (var i = 0; i < pairs.length; i++) {
      if (pairs[i].value < lowerFence || pairs[i].value > upperFence) outliers.push(pairs[i]);
      else inliers.push(pairs[i]);
    }
    return {
      ok: true,
      n: sorted.length,
      q1: q1,
      median: median,
      q3: q3,
      iqr: iqr,
      lowerFence: lowerFence,
      upperFence: upperFence,
      whiskerLow: inliers.length ? inliers[0].value : sorted[0],
      whiskerHigh: inliers.length ? inliers[inliers.length - 1].value : sorted[sorted.length - 1],
      min: sorted[0],
      max: sorted[sorted.length - 1],
      outliers: outliers,
      convention: 'type-7 linear quantiles; Tukey 1.5 IQR fences; observed whiskers'
    };
  }

  function sampleMeanSd(values) {
    var n = values.length;
    if (!n) return { mean: NaN, sd: NaN, n: 0 };
    var sum = 0;
    for (var i = 0; i < n; i++) sum += values[i];
    var mean = sum / n;
    var m2 = 0;
    for (var j = 0; j < n; j++) m2 += (values[j] - mean) * (values[j] - mean);
    return { mean: mean, sd: n > 1 ? Math.sqrt(m2 / (n - 1)) : 0, n: n };
  }

  function normalDensity(x, mean, sd) {
    if (!(sd > 0) || !finite(x) || !finite(mean)) return 0;
    var z = (x - mean) / sd;
    return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
  }

  function histogramDisplayApi(spec) {
    if (spec && spec.display) return spec.display;
    if (typeof StatisticoHistogramDisplay !== 'undefined') return StatisticoHistogramDisplay;
    return null;
  }

  function fallbackBinsOnRange(values, min, max, numBins) {
    var data = values.slice();
    var bins = [];
    var count = Math.max(1, numBins | 0);
    if (!data.length) return { min: null, max: null, binWidth: 0, bins: bins, n: 0 };
    if (min === max) {
      bins.push({ index: 0, lo: min, hi: max, last: true, count: data.length, center: min, width: 0 });
      return { min: min, max: max, binWidth: 0, bins: bins, n: data.length };
    }
    var binWidth = (max - min) / count;
    for (var i = 0; i < count; i++) {
      var lo = min + i * binWidth;
      var hi = i === count - 1 ? max : min + (i + 1) * binWidth;
      var last = i === count - 1;
      var hits = 0;
      for (var j = 0; j < data.length; j++) {
        var v = data[j];
        if (v < min) v = min;
        if (v > max) v = max;
        if (v >= lo && (last ? v <= hi : v < hi)) hits += 1;
      }
      bins.push({ index: i, lo: lo, hi: hi, last: last, count: hits, center: (lo + hi) / 2, width: hi - lo });
    }
    return { min: min, max: max, binWidth: binWidth, bins: bins, n: data.length };
  }

  function residualHistogram(values, spec) {
    spec = spec || {};
    var pack = finiteResidualPack(values);
    if (!pack.ok) return { ok: false, reason: pack.reason, n: 0, total: 0, bins: [] };
    var data = pack.values;
    var display = histogramDisplayApi(spec);
    var min = finite(spec.min) ? spec.min : Math.min.apply(null, data);
    var max = finite(spec.max) ? spec.max : Math.max.apply(null, data);
    var binCount = spec.binCount;
    if (!binCount) {
      if (display && typeof display.automaticBinCount === 'function') {
        binCount = display.automaticBinCount(spec.method || 'sturges', data);
      } else if (data.every(function (v) { return v === data[0]; })) {
        binCount = 1;
      } else {
        binCount = Math.max(5, Math.ceil(Math.log(data.length) / Math.LN2 + 1));
      }
    }
    var model = display && typeof display.buildBinsOnRange === 'function'
      ? display.buildBinsOnRange(data, min, max, binCount)
      : fallbackBinsOnRange(data, min, max, binCount);
    var total = (model.bins || []).reduce(function (sum, bin) { return sum + bin.count; }, 0);
    return {
      ok: total === data.length,
      n: data.length,
      total: total,
      min: model.min,
      max: model.max,
      binWidth: model.binWidth,
      bins: model.bins,
      binCount: (model.bins || []).length
    };
  }

  function sharedResidualHistograms(baselineValues, candidateValues, spec) {
    spec = spec || {};
    var basePack = finiteResidualPack(baselineValues);
    var candPack = candidateValues ? finiteResidualPack(candidateValues) : { ok: true, values: [] };
    if (!basePack.ok) return { ok: false, reason: basePack.reason };
    if (candidateValues && !candPack.ok) return { ok: false, reason: candPack.reason };
    var union = basePack.values.concat(candPack.values);
    var display = histogramDisplayApi(spec);
    var min = Math.min.apply(null, union);
    var max = Math.max.apply(null, union);
    var binCount = spec.binCount;
    if (!binCount) {
      binCount = display && typeof display.automaticBinCount === 'function'
        ? display.automaticBinCount(spec.method || 'sturges', union)
        : (union.every(function (v) { return v === union[0]; }) ? 1 : Math.max(5, Math.ceil(Math.log(union.length) / Math.LN2 + 1)));
    }
    var shared = { display: display, min: min, max: max, binCount: binCount, method: spec.method || 'sturges' };
    var baseline = residualHistogram(basePack.values, shared);
    var candidate = candPack.values.length ? residualHistogram(candPack.values, shared) : null;
    var countMax = 0;
    (baseline.bins || []).forEach(function (bin) { if (bin.count > countMax) countMax = bin.count; });
    if (candidate) (candidate.bins || []).forEach(function (bin) { if (bin.count > countMax) countMax = bin.count; });
    return {
      ok: baseline.ok && (!candidate || candidate.ok),
      sharedScale: true,
      min: min,
      max: max,
      binCount: binCount,
      countMax: countMax,
      baseline: baseline,
      candidate: candidate
    };
  }

  function normalReferenceCurve(values, binWidth, xMin, xMax, steps) {
    var pack = finiteResidualPack(values);
    if (!pack.ok) return { data: [], peak: 0, mean: NaN, sd: NaN, scale: 0 };
    var stats = sampleMeanSd(pack.values);
    var width = binWidth > 0 ? binWidth : 1;
    var count = Math.max(24, steps || 80);
    var lo = finite(xMin) ? xMin : stats.mean - 4 * (stats.sd || 1);
    var hi = finite(xMax) ? xMax : stats.mean + 4 * (stats.sd || 1);
    var data = [];
    var peak = 0;
    var scale = stats.n * width;
    if (!(stats.sd > 0) || !(hi > lo)) {
      return { data: data, peak: 0, mean: stats.mean, sd: stats.sd, scale: scale };
    }
    for (var i = 0; i <= count; i++) {
      var x = lo + (hi - lo) * i / count;
      var y = normalDensity(x, stats.mean, stats.sd) * scale;
      if (y > peak) peak = y;
      data.push([x, y]);
    }
    return { data: data, peak: peak, mean: stats.mean, sd: stats.sd, scale: scale };
  }

  function residualNormality(values, shapiro) {
    var api = shapiro;
    if (!api && typeof StatisticoShapiroWilk !== 'undefined') api = StatisticoShapiroWilk;
    var pack = finiteResidualPack(values);
    if (!pack.ok) {
      return {
        available: false,
        statistic: NaN,
        pValue: NaN,
        n: values && values.length ? values.length : 0,
        display: pack.reason === 'nonfinite' ? 'Unavailable — residuals are not finite' : 'Unavailable — residuals are missing',
        reason: pack.reason,
        method: 'Shapiro–Wilk (Royston AS R94)',
        approximate: true
      };
    }
    if (!api || typeof api.test !== 'function') {
      return {
        available: false,
        statistic: NaN,
        pValue: NaN,
        n: pack.values.length,
        display: 'Unavailable — Shapiro–Wilk is not loaded',
        reason: 'missing-test',
        method: 'Shapiro–Wilk (Royston AS R94)',
        approximate: true
      };
    }
    var result = api.test(pack.values);
    if (!result.available) {
      var display = 'Unavailable — Shapiro–Wilk could not be computed';
      if (result.reason === 'constant') display = 'Unavailable — residuals have no variation';
      else if (result.reason === 'n') display = 'p unavailable — outside validated range';
      else if (result.reason === 'nonfinite') display = 'Unavailable — residuals are not finite';
      return {
        available: false,
        statistic: result.statistic,
        pValue: result.pValue,
        n: result.n,
        display: display,
        reason: result.reason,
        method: 'Shapiro–Wilk (Royston AS R94)',
        approximate: true
      };
    }
    return {
      available: true,
      statistic: result.statistic,
      pValue: result.pValue,
      n: result.n,
      display: null,
      reason: null,
      method: 'Shapiro–Wilk (Royston AS R94)',
      approximate: true
    };
  }

  function formatResidualP(p) {
    if (!finite(p)) return '—';
    if (p < 0.001) return '< .001';
    return p.toFixed(3);
  }

  function residualScaleLabel(mode, candidateId, yName, units) {
    var scale = mode === 'outcome' ? outcomeLabel(candidateId, yName || 'Y') : (yName || 'Y');
    if (mode === 'outcome' && candidateId && candidateId !== 'original') return 'Residual: ' + scale;
    return units ? ('Residual: ' + scale + ' (' + units + ')') : ('Residual: ' + scale);
  }

  function sameResidualScale(mode, candidateId) {
    return mode !== 'outcome' || !candidateId || candidateId === 'original';
  }

  function residualDistribution(values, spec) {
    spec = spec || {};
    var histogram = residualHistogram(values, spec);
    var boxplot = tukeyBoxplot(values);
    var normality = residualNormality(values, spec.shapiro);
    var curve = histogram.ok
      ? normalReferenceCurve(values, histogram.binWidth, histogram.min, histogram.max)
      : { data: [], peak: 0 };
    return {
      histogram: histogram,
      boxplot: boxplot,
      normality: normality,
      normalReference: curve,
      n: histogram.n || (values && values.length) || 0
    };
  }

  function emptySpec() {
    return { response: 'original', predictors: {} };
  }

  function cloneSpec(spec) {
    var next = emptySpec();
    spec = spec || {};
    if (spec.response && spec.response !== 'original') next.response = spec.response;
    var predictors = spec.predictors || {};
    Object.keys(predictors).forEach(function (source) {
      var form = predictors[source];
      if (source && form && form !== 'original') next.predictors[source] = form;
    });
    return next;
  }

  function specKey(spec) {
    spec = cloneSpec(spec);
    return spec.response + '|' + Object.keys(spec.predictors).sort().map(function (source) {
      return source + '=' + spec.predictors[source];
    }).join('&');
  }

  function specsEqual(left, right) {
    return specKey(left) === specKey(right);
  }

  function focusedForm(spec, focus) {
    spec = cloneSpec(spec);
    if (!focus || focus.kind === 'outcome') return spec.response;
    return spec.predictors[focus.source] || 'original';
  }

  function withFocusForm(spec, focus, form) {
    var next = cloneSpec(spec);
    form = form || 'original';
    if (!focus || focus.kind === 'outcome') {
      next.response = form === 'original' ? 'original' : form;
      return cloneSpec(next);
    }
    if (!focus.source) return next;
    if (form === 'original') delete next.predictors[focus.source];
    else next.predictors[focus.source] = form;
    return cloneSpec(next);
  }

  function predictorSourcesInOrder(columns, spec) {
    var names = eligiblePredictors(columns);
    Object.keys((spec && spec.predictors) || {}).forEach(function (source) {
      if (names.indexOf(source) < 0) names.push(source);
    });
    return names;
  }

  function namedDomainReason(kind, fn, source, count) {
    var name = source || (kind === 'outcome' ? 'Y' : 'x');
    if (kind === 'outcome') {
      if (fn === 'log') return 'Unavailable — ln(' + name + ') needs every analysis outcome above 0 (' + count + ' outside the domain).';
      if (fn === 'sqrt') return 'Unavailable — √' + name + ' needs every analysis outcome at least 0 (' + count + ' outside the domain).';
      return 'Unavailable — the transformed outcome ' + name + ' is outside the function domain.';
    }
    if (fn === 'log') return 'Unavailable — ln(' + name + ') needs every analysis value above 0 (' + count + ' outside the domain).';
    if (fn === 'sqrt') return 'Unavailable — √' + name + ' needs every analysis value at least 0 (' + count + ' outside the domain).';
    if (fn === 'reciprocal') return 'Unavailable — 1/' + name + ' needs every analysis value different from 0 (' + count + ' equal to 0).';
    return 'Unavailable — the transformed values of ' + name + ' are outside the function domain.';
  }

  function specNeedsCenter(spec) {
    spec = cloneSpec(spec);
    return Object.keys(spec.predictors).length > 0;
  }

  function buildCombinedColumns(baseColumns, spec) {
    spec = cloneSpec(spec);
    var columns = (baseColumns || []).map(clone);
    var sources = predictorSourcesInOrder(columns, spec);
    var i;
    for (i = 0; i < sources.length; i++) {
      var source = sources[i];
      var form = spec.predictors[source];
      if (!form || form === 'quadratic') continue;
      if (!basisFactor(columns, source) && !columns.some(function (col) { return columnDependsOn(col, source); })) {
        return { ok: false, reason: 'Unavailable — ' + source + ' is not in the active model.' };
      }
      columns = columns.map(function (col) { return rewriteColumn(col, source, form, 0); });
    }
    for (i = 0; i < sources.length; i++) {
      if (spec.predictors[sources[i]] !== 'quadratic') continue;
      var expanded = expandQuadratic(columns, sources[i]);
      if (!expanded.ok) return expanded;
      columns = expanded.columns;
    }
    return { ok: true, columns: columns };
  }

  function functionTitle(fn, source, power) {
    var name = source || 'variable';
    if (Number(power) === 2 && (!fn || fn === 'square' || fn === 'original')) return 'Squared term of ' + name;
    if (fn === 'log') return 'Log of ' + name;
    if (fn === 'sqrt') return 'Square root of ' + name;
    if (fn === 'reciprocal') return 'Reciprocal of ' + name;
    if (fn === 'square') return 'Squared term of ' + name;
    if (Number(power) === 2) return 'Squared ' + (fn === 'log' ? 'log' : fn === 'sqrt' ? 'square root' : fn === 'reciprocal' ? 'reciprocal' : 'term') + ' of ' + name;
    return name;
  }

  function structuredFactorText(factor) {
    factor = factor || {};
    if (factor.kind === 'dummy') return factor.level || factor.name || '';
    var source = sourceOf(factor) || factor.name || '';
    var fn = factor.fn || '';
    var power = Number(factor.power) === 2 ? 2 : 1;
    if (fn === 'square' || (factor.kind === 'transform' && fn === 'square')) return source + '²';
    var base = source;
    if (fn === 'log') base = 'ln(' + source + ')';
    else if (fn === 'sqrt') base = '√' + source;
    else if (fn === 'reciprocal') base = '1/' + source;
    else if (factor.kind === 'power' && power === 2) return source + '²';
    else if (factor.kind === 'numeric' || factor.kind === 'scaled' || !fn) return factor.name || source;
    if (power === 2) return '(' + base + ')²';
    return base;
  }

  function factorPart(factor) {
    factor = factor || {};
    if (factor.kind === 'dummy') {
      return {
        kind: 'term',
        text: factor.level || factor.name || '',
        transformed: false,
        source: factor.factor || factor.name || '',
        fn: 'original',
        title: ''
      };
    }
    var source = sourceOf(factor) || factor.name || '';
    var power = Number(factor.power) === 2 ? 2 : 1;
    var fn = factor.fn || ((factor.kind === 'power' && power === 2) ? 'square' : 'original');
    var transformed = (fn && fn !== 'original') || power === 2 || factor.kind === 'power';
    if (factor.kind === 'numeric' || factor.kind === 'scaled') transformed = false;
    return {
      kind: 'term',
      text: structuredFactorText(factor),
      transformed: !!transformed,
      source: source,
      fn: transformed ? fn : 'original',
      title: transformed ? functionTitle(fn, source, power) : ''
    };
  }

  function columnParts(col) {
    if (!col) return [];
    if (col.kind === 'interaction') {
      var parts = [];
      (col.factors || []).forEach(function (factor, index) {
        if (index) parts.push({ kind: 'op', text: ' × ' });
        parts.push(factorPart(factor));
      });
      return parts;
    }
    return [factorPart(col)];
  }

  function formulaTree(yName, columns, includeIntercept, spec) {
    spec = cloneSpec(spec);
    var yPart = {
      kind: 'term',
      text: outcomeLabel(spec.response, yName || 'Y'),
      transformed: spec.response !== 'original',
      source: yName || 'Y',
      fn: spec.response,
      title: spec.response !== 'original' ? functionTitle(spec.response, yName || 'Y', 1) : ''
    };
    var terms = (columns || []).map(function (col) {
      return { key: col.key || col.name, parts: columnParts(col) };
    });
    var tree = {
      y: yPart,
      intercept: !!includeIntercept,
      terms: terms,
      spec: spec
    };
    tree.text = formulaText(tree);
    return tree;
  }

  function formulaText(tree) {
    if (!tree) return '';
    var bits = [];
    if (tree.intercept) bits.push('1');
    (tree.terms || []).forEach(function (term) {
      bits.push((term.parts || []).map(function (part) { return part.text; }).join(''));
    });
    return ((tree.y && tree.y.text) || 'y') + ' ~ ' + bits.join(' + ');
  }

  function combinedDomainFailure(spec, columns, headers, rows, yOriginal, yName) {
    spec = cloneSpec(spec);
    if (spec.response !== 'original') {
      var yFailed = outcomeDomainFailure(spec.response, yOriginal);
      if (yFailed) {
        return { ok: false, variable: yName || 'Y', count: yFailed, reason: namedDomainReason('outcome', spec.response, yName || 'Y', yFailed) };
      }
    }
    var sources = Object.keys(spec.predictors);
    for (var i = 0; i < sources.length; i++) {
      var source = sources[i];
      var form = spec.predictors[source];
      var values = sourceValues(headers, rows, source);
      if (!values) {
        return { ok: false, variable: source, count: rows.length, reason: 'Unavailable — ' + source + ' is not in the analysis rows.' };
      }
      if (form === 'quadratic') {
        var missing = values.filter(function (value) { return !finite(value); }).length;
        if (missing) {
          return { ok: false, variable: source, count: missing, reason: 'Unavailable — quadratic ' + source + ' needs every analysis value finite (' + missing + ' missing).' };
        }
        continue;
      }
      var failed = domainFailure(form, values);
      if (failed) {
        return { ok: false, variable: source, count: failed, reason: namedDomainReason('predictor', form, source, failed) };
      }
    }
    return { ok: true };
  }

  function originalPredictionsFromFit(response, fitted, sigma2) {
    if (!response || response === 'original') return { ok: true, values: (fitted || []).slice() };
    return originalScalePredictions(response, fitted, sigma2);
  }

  function crossValidatedCombined(spec, columns, headers, rows, yOriginal, includeIntercept, computeOLS, termValue, folds) {
    spec = cloneSpec(spec);
    var n = yOriginal.length;
    if (n < 30) return { ok: false, reason: 'Unavailable — cross-validation needs at least 30 analysis rows.' };
    var assignment = folds || foldAssignment(n, 5, 42);
    var sse = 0;
    var sae = 0;
    var counted = 0;
    var predictedOut = new Array(n);
    var center = specNeedsCenter(spec);
    for (var fold = 0; fold < 5; fold++) {
      var trainRows = [];
      var trainY = [];
      var testIndex = [];
      for (var i = 0; i < n; i++) {
        if (assignment[i] === fold) testIndex.push(i);
        else {
          var trainValue = transformOutcome(spec.response, yOriginal[i]);
          if (!finite(trainValue)) {
            return { ok: false, reason: 'Unavailable — a training fold left the outcome domain.' };
          }
          trainRows.push(rows[i]);
          trainY.push(trainValue);
        }
      }
      var trained = fitColumns(columns, headers, trainRows, trainY, includeIntercept, computeOLS, termValue, center);
      if (!trained.ok || !(trained.df > 0)) {
        return { ok: false, reason: 'Unavailable — a training fold could not support this candidate.' };
      }
      var sigma2 = spec.response === 'original' ? 0 : sigma2FromFit(trained.fit);
      for (var t = 0; t < testIndex.length; t++) {
        var predicted = predictDesign(trained.fit, trained.columns, headers, rows[testIndex[t]], includeIntercept, termValue);
        if (!predicted.ok) return predicted;
        var mapped = meanBackTransform(spec.response, predicted.value, spec.response === 'original' ? 0 : sigma2);
        if (!mapped.ok) return { ok: false, reason: mapped.reason };
        predictedOut[testIndex[t]] = mapped.value;
        var err = yOriginal[testIndex[t]] - mapped.value;
        sse += err * err;
        sae += Math.abs(err);
        counted += 1;
      }
    }
    if (counted !== n) return { ok: false, reason: 'Unavailable — cross-validation did not predict every analysis row once.' };
    return { ok: true, rmse: Math.sqrt(sse / n), mae: sae / n, folds: assignment, predicted: predictedOut };
  }

  function fitCombined(options) {
    options = options || {};
    var spec = cloneSpec(options.spec);
    var baseColumns = (options.columns || []).map(clone);
    var headers = options.headers || [];
    var rows = options.rows || [];
    var yOriginal = options.y || [];
    var includeIntercept = options.includeIntercept !== false;
    var computeOLS = options.computeOLS;
    var termValue = options.termValue;
    var yName = options.yName || 'Y';
    if (!baseColumns.length || !rows.length || rows.length !== yOriginal.length || typeof computeOLS !== 'function' || typeof termValue !== 'function') {
      return { ok: false, reason: 'The active model is not ready for a combined transformation fit.' };
    }
    var yMean = yOriginal.reduce(function (sum, value) { return sum + value; }, 0) / yOriginal.length;
    var sst = yOriginal.reduce(function (sum, value) { return sum + Math.pow(value - yMean, 2); }, 0);
    if (!(sst > 0)) {
      return { ok: false, reason: 'Unavailable — outcome has no variation', n: yOriginal.length };
    }
    var domain = combinedDomainFailure(spec, baseColumns, headers, rows, yOriginal, yName);
    if (!domain.ok) return { ok: false, available: false, reason: domain.reason, variable: domain.variable, count: domain.count, n: yOriginal.length, spec: spec };
    var built = buildCombinedColumns(baseColumns, spec);
    if (!built.ok) return { ok: false, available: false, reason: built.reason, n: yOriginal.length, spec: spec };
    var fittedY = yOriginal.map(function (value) { return transformOutcome(spec.response, value); });
    if (fittedY.some(function (value) { return !finite(value); })) {
      return { ok: false, available: false, reason: namedDomainReason('outcome', spec.response, yName, yOriginal.length), n: yOriginal.length, spec: spec };
    }
    var fitted = fitColumns(built.columns, headers, rows, fittedY, includeIntercept, computeOLS, termValue, specNeedsCenter(spec));
    if (!fitted.ok) return { ok: false, available: false, reason: fitted.reason, n: yOriginal.length, spec: spec };
    var sigma2 = spec.response === 'original' ? 0 : sigma2FromFit(fitted.fit);
    var originalPred = originalPredictionsFromFit(spec.response, fitted.fitted, sigma2);
    var tree = formulaTree(yName, fitted.columns, includeIntercept, spec);
    var row = {
      ok: true,
      available: true,
      spec: spec,
      specKey: specKey(spec),
      response: spec.response,
      n: fitted.n,
      r2: fitted.r2,
      adjR2: includeIntercept ? fitted.adjR2 : null,
      rmse: fitted.rmse,
      sigma2: sigma2,
      formula: tree.text,
      formulaTree: tree,
      columns: fitted.columns,
      matrix: fitted.matrix,
      fitted: fitted.fitted,
      residuals: fitted.residuals,
      originalPredicted: originalPred.ok ? originalPred.values : [],
      originalObserved: yOriginal.slice(),
      r2Label: spec.response === 'original'
        ? (includeIntercept ? 'Centered R²' : 'Uncentered R²')
        : ('Fitted R² on ' + outcomeLabel(spec.response, yName)),
      backTransform: meanBackTransform(spec.response, fitted.fitted[0], sigma2),
      applyReady: originalPred.ok,
      coefficients: fitted.fit && fitted.fit.coefficients ? fitted.fit.coefficients.slice() : []
    };
    if (!originalPred.ok) {
      row.applyReady = false;
      row.status = originalPred.reason;
    }
    if (options.evaluateCv) {
      var cv = options.dependentRows
        ? { ok: false, reason: 'Unavailable — random-fold cross-validation is unsupported for dependent rows.' }
        : (!row.applyReady
          ? { ok: false, reason: row.status }
          : crossValidatedCombined(spec, built.columns, headers, rows, yOriginal, includeIntercept, computeOLS, termValue, options.folds));
      row.cvRmse = cv.ok ? cv.rmse : null;
      row.cvMae = cv.ok ? cv.mae : null;
      row.cvPredicted = cv.ok ? cv.predicted : null;
      row.cvReason = cv.ok ? '' : cv.reason;
      row.folds = cv.ok ? cv.folds : (options.folds || null);
      if (!cv.ok) row.status = cv.reason;
    }
    return row;
  }

  function compareCombined(options) {
    options = options || {};
    var draft = cloneSpec(options.draft || options.spec);
    var focus = options.focus || { kind: 'outcome' };
    var startingSpec = cloneSpec(options.startingSpec);
    var forms = focus.kind === 'predictor' ? CANDIDATES : OUTCOME_CANDIDATES;
    var shared = {
      columns: options.columns,
      headers: options.headers,
      rows: options.rows,
      y: options.y,
      yName: options.yName,
      includeIntercept: options.includeIntercept,
      computeOLS: options.computeOLS,
      termValue: options.termValue,
      evaluateCv: options.evaluateCv,
      dependentRows: options.dependentRows,
      folds: options.folds
    };
    if (!shared.folds && options.evaluateCv && options.y && options.y.length) {
      shared.folds = foldAssignment(options.y.length, 5, 42);
    }
    var referenceSpec = withFocusForm(draft, focus, 'original');
    var reference = fitCombined(Object.assign({}, shared, { spec: referenceSpec }));
    if (!reference.ok && focusedForm(draft, focus) === 'original') {
      return { ok: false, reason: reference.reason || 'The combined reference model could not be fitted.' };
    }
    var starting = fitCombined(Object.assign({}, shared, { spec: startingSpec }));
    var candidates = forms.map(function (item) {
      var rowSpec = withFocusForm(draft, focus, item.id);
      var fitted = fitCombined(Object.assign({}, shared, { spec: rowSpec }));
      if (!fitted.ok) {
        return {
          id: item.id,
          label: item.label,
          available: false,
          status: fitted.reason,
          n: (options.y || []).length,
          spec: rowSpec,
          specKey: specKey(rowSpec),
          referenceId: specKey(referenceSpec),
          variable: fitted.variable || null,
          count: fitted.count || 0
        };
      }
      fitted.id = item.id;
      fitted.label = item.label;
      fitted.status = item.id === 'original' ? 'Reference' : (fitted.status || 'Available');
      fitted.referenceId = specKey(referenceSpec);
      fitted.referenceSpec = referenceSpec;
      return fitted;
    });
    return {
      ok: true,
      mode: focus.kind === 'predictor' ? 'predictor' : 'outcome',
      source: focus.source || options.yName,
      n: (options.y || []).length,
      includeIntercept: options.includeIntercept !== false,
      folds: shared.folds || null,
      observed: (options.y || []).slice(),
      draft: draft,
      draftKey: specKey(draft),
      referenceId: specKey(referenceSpec),
      referenceSpec: referenceSpec,
      reference: reference.ok ? reference : null,
      startingId: specKey(startingSpec),
      starting: starting.ok ? starting : null,
      candidates: candidates
    };
  }

  return {
    CANDIDATES: CANDIDATES,
    OUTCOME_CANDIDATES: OUTCOME_CANDIDATES,
    compare: compare,
    compareOutcome: compareOutcome,
    eligiblePredictors: eligiblePredictors,
    foldAssignment: foldAssignment,
    applyFunction: applyFunction,
    formulaFor: formulaFor,
    domainFailure: domainFailure,
    domainReason: domainReason,
    transformOutcome: transformOutcome,
    outcomeDomainFailure: outcomeDomainFailure,
    outcomeDomainReason: outcomeDomainReason,
    outcomeLabel: outcomeLabel,
    meanBackTransform: meanBackTransform,
    intervalBackTransform: intervalBackTransform,
    sigma2FromFit: sigma2FromFit,
    pooledRmse: pooledRmse,
    errorChangeVsBaseline: errorChangeVsBaseline,
    type7Quantile: type7Quantile,
    tukeyBoxplot: tukeyBoxplot,
    residualHistogram: residualHistogram,
    sharedResidualHistograms: sharedResidualHistograms,
    normalReferenceCurve: normalReferenceCurve,
    residualNormality: residualNormality,
    formatResidualP: formatResidualP,
    residualScaleLabel: residualScaleLabel,
    sameResidualScale: sameResidualScale,
    residualDistribution: residualDistribution,
    emptySpec: emptySpec,
    cloneSpec: cloneSpec,
    specKey: specKey,
    specsEqual: specsEqual,
    withFocusForm: withFocusForm,
    focusedForm: focusedForm,
    buildCombinedColumns: buildCombinedColumns,
    formulaTree: formulaTree,
    formulaText: formulaText,
    fitCombined: fitCombined,
    compareCombined: compareCombined
  };
});
