/**
 * Compact homepage calculations for the fixed Retail-144 sample.
 * Fits stay on the shared OLS solver and the shared retail design.
 * Cook's distance is ranked on the original 144-store fit only.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.StatisticoRetailHero = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function inputsFromRow(row) {
    return {
      ad_spend_kusd: Number(row[2]),
      floor_area_m2: Number(row[3]),
      avg_price_usd: Number(row[4]),
      region: row[5]
    };
  }

  function designMatrix(rows, columns, termValue) {
    return rows.map(function (row) {
      var inputs = inputsFromRow(row);
      return columns.map(function (col) { return termValue(col, inputs); });
    });
  }

  function fitRows(rows, columns, termValue, computeOLS) {
    var xMatrix = designMatrix(rows, columns, termValue);
    var yVector = rows.map(function (row) { return Number(row[1]); });
    return {
      xMatrix: xMatrix,
      yVector: yVector,
      fit: computeOLS(xMatrix.map(function (row) { return row.slice(); }), yVector.slice(), true, 0.05)
    };
  }

  function cooksDistances(fit, xMatrix) {
    var k = fit.k;
    var mse = fit.MSE;
    var inv = fit.XtX_inv;
    return xMatrix.map(function (row, i) {
      var x = [1].concat(row);
      var h = 0;
      for (var a = 0; a < k; a++) {
        var acc = 0;
        for (var b = 0; b < k; b++) acc += inv[a][b] * x[b];
        h += x[a] * acc;
      }
      var residual = fit.residuals[i];
      var sr = residual / Math.sqrt(mse);
      var distance = (sr * sr) / k * (h / Math.pow(1 - h, 2));
      return { residual: residual, leverage: h, cooks: distance };
    });
  }

  function topInfluence(rows, distances, count) {
    return distances.map(function (item, index) {
      return { index: index, id: rows[index][0], cooks: item.cooks, leverage: item.leverage };
    }).sort(function (a, b) {
      return b.cooks - a.cooks;
    }).slice(0, count || 3);
  }

  function observedRange(rows, column) {
    var values = rows.map(function (row) { return Number(row[column]); }).filter(Number.isFinite);
    return { min: Math.min.apply(null, values), max: Math.max.apply(null, values) };
  }

  function scenarioInputs(spend, price) {
    return {
      ad_spend_kusd: Number(spend),
      avg_price_usd: Number(price),
      floor_area_m2: 150,
      region: 'Central'
    };
  }

  function dollars(kusd) {
    return Math.round(Number(kusd) * 1000);
  }

  function fitIsValid(fit) {
    return !!(fit
      && fit.inferenceOk
      && fit.df > 0
      && Number.isFinite(fit.R2)
      && Number.isFinite(fit.R2_adj)
      && Array.isArray(fit.coefficients)
      && Array.isArray(fit.std_errors)
      && Array.isArray(fit.p_values));
  }

  function formatStat(value, digits) {
    if (!Number.isFinite(value)) return '—';
    return Number(value).toFixed(digits == null ? 4 : digits);
  }

  function formatP(value) {
    if (!Number.isFinite(value)) return '—';
    return value < 0.001 ? '< .001' : Number(value).toFixed(3);
  }

  function formatPercent(value) {
    if (!Number.isFinite(value)) return '—';
    return (Number(value) * 100).toFixed(1) + '%';
  }

  function formatCoef(value) {
    if (!Number.isFinite(value)) return '—';
    return Number(value).toFixed(2);
  }

  function formatPoints(delta) {
    if (!Number.isFinite(delta)) return '—';
    var points = Number(delta) * 100;
    var sign = points > 0 ? '+' : points < 0 ? '−' : '';
    return sign + Math.abs(points).toFixed(1) + ' pp';
  }

  function nonlinearTerms(fit) {
    return [6, 7, 8].map(function (index) {
      return {
        index: index,
        b: fit.coefficients[index],
        se: fit.std_errors[index],
        p: fit.p_values[index]
      };
    });
  }

  function residualDiagnostics(fitBundle, normalInv) {
    var fit = fitBundle && fitBundle.fit;
    var rows = fitBundle && fitBundle.rows;
    var xMatrix = fitBundle && fitBundle.xMatrix;
    if (!fitIsValid(fit) || !rows || !xMatrix) {
      return { ok: false, reason: (fit && fit.inferenceReason) || 'Residual diagnostics are undefined for this fit.', points: [], beyond: 0 };
    }
    if (!(fit.MSE > 0)) {
      return { ok: false, reason: 'Residual variance is zero, so standardized residuals are undefined.', points: [], beyond: 0 };
    }
    var influence = cooksDistances(fit, xMatrix);
    var points = [];
    var undefinedHat = false;
    for (var i = 0; i < rows.length; i++) {
      var h = influence[i].leverage;
      var residual = fit.residuals[i];
      var fitted = fit.Y_fit[i];
      var standardized = NaN;
      if (!(h < 1 - 1e-10) || !Number.isFinite(h) || h < 0) {
        undefinedHat = true;
      } else {
        standardized = residual / Math.sqrt(fit.MSE * (1 - h));
      }
      points.push({
        id: rows[i][0],
        fitted: fitted,
        residual: residual,
        leverage: h,
        r: standardized
      });
    }
    if (undefinedHat) {
      return { ok: false, reason: 'A leverage value is too close to 1, so internally standardized residuals are undefined.', points: points, beyond: 0 };
    }
    var ranked = points.slice().sort(function (a, b) { return a.r - b.r; });
    var n = ranked.length;
    ranked.forEach(function (point, index) {
      var probability = (index + 0.5) / n;
      point.qqP = probability;
      point.qqX = typeof normalInv === 'function' ? normalInv(probability) : NaN;
    });
    var beyond = points.filter(function (point) { return Math.abs(point.r) > 2; }).length;
    return { ok: true, reason: '', points: points, ranked: ranked, beyond: beyond, n: n };
  }

  function buildModel(Retail, IX, computeOLS) {
    var full = fitRows(Retail.rows, Retail.columns, IX.termValue, computeOLS);
    full.rows = Retail.rows;
    var influence = cooksDistances(full.fit, full.xMatrix);
    var ranked = topInfluence(Retail.rows, influence, 3);
    var omitFits = {};
    ranked.forEach(function (item) {
      var kept = Retail.rows.filter(function (_row, index) { return index !== item.index; });
      omitFits[item.id] = fitRows(kept, Retail.columns, IX.termValue, computeOLS);
      omitFits[item.id].rows = kept;
    });
    return {
      full: full,
      influence: influence,
      ranked: ranked,
      omitFits: omitFits,
      spend: observedRange(Retail.rows, 2),
      price: observedRange(Retail.rows, 4)
    };
  }

  function predictScenario(model, IX, Retail, spend, price, omitId) {
    var inputs = scenarioInputs(spend, price);
    var fit = omitId && model.omitFits[omitId] ? model.omitFits[omitId].fit : model.full.fit;
    return IX.predict(Retail.columns, true, fit.coefficients, inputs);
  }

  return {
    inputsFromRow: inputsFromRow,
    designMatrix: designMatrix,
    fitRows: fitRows,
    cooksDistances: cooksDistances,
    topInfluence: topInfluence,
    observedRange: observedRange,
    scenarioInputs: scenarioInputs,
    dollars: dollars,
    fitIsValid: fitIsValid,
    formatStat: formatStat,
    formatP: formatP,
    formatPercent: formatPercent,
    formatCoef: formatCoef,
    formatPoints: formatPoints,
    nonlinearTerms: nonlinearTerms,
    residualDiagnostics: residualDiagnostics,
    buildModel: buildModel,
    predictScenario: predictScenario
  };
});
