/**
 * Linked residual diagnostics, influence wording, and response-surface
 * predictions for the linear regression workspace.
 *
 * Point predictions use the same column rules as the scenario design row:
 * numeric values, fixed-scale terms, powers, reference-coded factors, and interaction products.
 * A missing numeric is not treated as zero unless the caller asks for that
 * legacy scenario fallback.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.StatisticoRegressionInteractive = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SQUARE_CROWD_N = 24;

  function finite(value) {
    return typeof value === 'number' && isFinite(value);
  }

  function sse(residuals) {
    var total = 0;
    var list = residuals || [];
    for (var i = 0; i < list.length; i++) {
      if (!finite(list[i])) return null;
      total += list[i] * list[i];
    }
    return total;
  }

  function fitSimple(x, y) {
    var n = x && y && x.length;
    if (!n || y.length !== n) return null;
    var sx = 0;
    var sy = 0;
    var i;
    for (i = 0; i < n; i++) {
      if (!finite(x[i]) || !finite(y[i])) return null;
      sx += x[i];
      sy += y[i];
    }
    var mx = sx / n;
    var my = sy / n;
    var sxx = 0;
    var sxy = 0;
    for (i = 0; i < n; i++) {
      var dx = x[i] - mx;
      sxx += dx * dx;
      sxy += dx * (y[i] - my);
    }
    if (!(sxx > 0)) return null;
    var slope = sxy / sxx;
    var intercept = my - slope * mx;
    var fitted = [];
    var residuals = [];
    for (i = 0; i < n; i++) {
      var yhat = intercept + slope * x[i];
      fitted.push(yhat);
      residuals.push(y[i] - yhat);
    }
    return { intercept: intercept, slope: slope, fitted: fitted, residuals: residuals, sse: sse(residuals), n: n };
  }

  function squareSides(residuals, maxPx) {
    var cap = finite(maxPx) && maxPx > 0 ? maxPx : 48;
    var list = residuals || [];
    var maxAbs = 0;
    var i;
    for (i = 0; i < list.length; i++) {
      if (!finite(list[i])) return null;
      maxAbs = Math.max(maxAbs, Math.abs(list[i]));
    }
    if (!(maxAbs > 0)) {
      return { sides: list.map(function () { return 0; }), maxAbs: 0, crowded: list.length > SQUARE_CROWD_N };
    }
    return {
      sides: list.map(function (value) { return cap * (Math.abs(value) / maxAbs); }),
      maxAbs: maxAbs,
      crowded: list.length > SQUARE_CROWD_N,
      scope: list.length > SQUARE_CROWD_N ? 'selected' : 'all'
    };
  }

  function scaledValue(spec, inputs) {
    var raw = Number(inputs[spec.source]);
    if (!finite(raw)) return NaN;
    var center = Number(spec.center);
    var scale = Number(spec.scale);
    if (!finite(center) || !finite(scale) || scale === 0) return NaN;
    return (raw - center) / scale;
  }

  function termValue(col, inputs, missingNumeric) {
    if (!col) return NaN;
    inputs = inputs || {};
    if (col.kind === 'numeric') {
      var num = Number(inputs[col.name]);
      if (finite(num)) return num;
      return missingNumeric === 'zero' ? 0 : NaN;
    }
    if (col.kind === 'dummy') return String(inputs[col.factor]) === String(col.level) ? 1 : 0;
    if (col.kind === 'scaled') {
      var scaled = scaledValue(col, inputs);
      if (finite(scaled)) return scaled;
      return missingNumeric === 'zero' ? 0 : NaN;
    }
    if (col.kind === 'power') {
      var base = scaledValue(col, inputs);
      if (!finite(base)) return missingNumeric === 'zero' ? 0 : NaN;
      var power = Number(col.power);
      if (power === 2) return base * base;
      if (!finite(power)) return NaN;
      return Math.pow(base, power);
    }
    if (col.kind === 'transform') {
      var rawTransform = Number(inputs[col.source]);
      if (!finite(rawTransform)) return NaN;
      var transformed = rawTransform;
      if (col.fn === 'log') transformed = rawTransform > 0 ? Math.log(rawTransform) : NaN;
      else if (col.fn === 'sqrt') transformed = rawTransform >= 0 ? Math.sqrt(rawTransform) : NaN;
      else if (col.fn === 'reciprocal') transformed = rawTransform !== 0 ? 1 / rawTransform : NaN;
      else if (col.fn === 'square') transformed = rawTransform * rawTransform;
      if (!finite(transformed) || Math.abs(transformed) > 1e12) return NaN;
      var transformCenter = Number(col.center);
      var transformScale = Number(col.scale);
      if (!finite(transformCenter)) transformCenter = 0;
      if (!finite(transformScale) || transformScale === 0) transformScale = 1;
      var basisValue = (transformed - transformCenter) / transformScale;
      if (Number(col.power) === 2) return basisValue * basisValue;
      return basisValue;
    }
    if (col.kind === 'interaction') {
      var prod = 1;
      var factors = col.factors || [];
      for (var i = 0; i < factors.length; i++) {
        var part = termValue(factors[i], inputs, missingNumeric);
        if (!finite(part)) return NaN;
        prod *= part;
      }
      return prod;
    }
    return NaN;
  }

  function predict(columns, includeIntercept, coefficients, inputs, opts) {
    if (!Array.isArray(coefficients)) return null;
    var missingNumeric = opts && opts.missingNumeric;
    var row = [];
    if (includeIntercept) row.push(1);
    var cols = columns || [];
    for (var i = 0; i < cols.length; i++) row.push(termValue(cols[i], inputs || {}, missingNumeric));
    if (row.length !== coefficients.length) return null;
    var yhat = 0;
    for (var j = 0; j < row.length; j++) {
      if (!finite(row[j]) || !finite(coefficients[j])) return null;
      yhat += row[j] * coefficients[j];
    }
    return finite(yhat) ? yhat : null;
  }

  function varyingInputs(columns) {
    var names = [];
    var seen = {};
    function add(name) {
      if (!name || seen[name]) return;
      seen[name] = true;
      names.push(name);
    }
    function addFactor(factor) {
      if (!factor) return;
      if (factor.kind === 'numeric') add(factor.name);
      else if (factor.kind === 'dummy') add(factor.factor);
      else if (factor.kind === 'scaled' || factor.kind === 'power' || factor.kind === 'transform') add(factor.source);
    }
    (columns || []).forEach(function (col) {
      if (col.kind === 'numeric') add(col.name);
      else if (col.kind === 'dummy') add(col.factor);
      else if (col.kind === 'scaled' || col.kind === 'power' || col.kind === 'transform') add(col.source);
      (col.factors || []).forEach(addFactor);
    });
    return names;
  }

  function overlayEligible(varying, axes) {
    var allowed = {};
    (axes || []).forEach(function (name) { if (name) allowed[name] = true; });
    var extra = (varying || []).filter(function (name) { return !allowed[name]; });
    return { ok: extra.length === 0 && (axes || []).length >= 2, extra: extra };
  }

  function holdingFixed(inputs, axes) {
    var skip = {};
    (axes || []).forEach(function (name) { skip[name] = true; });
    var parts = [];
    Object.keys(inputs || {}).forEach(function (name) {
      if (skip[name]) return;
      var value = inputs[name];
      if (value == null || value === '') return;
      parts.push({ name: name, value: value });
    });
    return parts;
  }

  function gridValues(min, max, count) {
    var steps = count || 31;
    if (!finite(min) || !finite(max) || !(steps >= 2)) return [];
    if (min === max) return [];
    var out = [];
    var last = steps - 1;
    for (var i = 0; i < steps; i++) out.push(min + (max - min) * (i / last));
    return out;
  }

  function rangeExtension(displayedMin, displayedMax, observedMin, observedMax) {
    if (![displayedMin, displayedMax, observedMin, observedMax].every(finite)) return false;
    var eps = Math.max(Math.abs(observedMax - observedMin) * 1e-9, 1e-12);
    return displayedMin < observedMin - eps || displayedMax > observedMax + eps;
  }

  function influenceStatus(info) {
    info = info || {};
    var cooks = info.cooks;
    var standardized = info.standardized;
    var leverage = info.leverage;
    var cooksKnown = finite(cooks);
    var stdKnown = finite(standardized);
    var levKnown = finite(leverage) && finite(info.leverageCut);
    var cooksSevere = cooksKnown && cooks > 1;
    var cooksHigh = cooksKnown && cooks > 0.5;
    var leverageHigh = levKnown && leverage > info.leverageCut;
    var residualOutlier = stdKnown && Math.abs(standardized) > 2;
    var labels = [];
    if (cooksSevere) labels.push("Cook's D > 1");
    else if (cooksHigh) labels.push("Cook's D > 0.5");
    if (leverageHigh) labels.push('High leverage');
    if (residualOutlier) labels.push('Residual outlier');
    var action = '—';
    if (cooksHigh) action = 'Consider exclusion';
    else if (leverageHigh) action = 'Not influence by itself';
    else if (residualOutlier) action = 'Review data';
    return {
      labels: labels,
      status: labels.length ? labels.join(', ') : '—',
      influential: cooksHigh,
      leverageOnly: leverageHigh && !cooksHigh,
      action: action,
      cooksKnown: cooksKnown,
      standardizedKnown: stdKnown
    };
  }

  function qrLeastSquares(X, y) {
    if (!X || !X.length || !X[0] || y.length !== X.length) return null;
    var n = X.length;
    var p = X[0].length;
    var Q = [];
    var V = [];
    var r;
    for (r = 0; r < n; r++) {
      Q.push(new Array(p).fill(0));
      V.push(X[r].slice());
    }
    var R = [];
    for (r = 0; r < p; r++) R.push(new Array(p).fill(0));
    var j;
    var i;
    for (j = 0; j < p; j++) {
      var v = [];
      for (r = 0; r < n; r++) v.push(V[r][j]);
      for (i = 0; i < j; i++) {
        var dot = 0;
        for (r = 0; r < n; r++) dot += Q[r][i] * V[r][j];
        R[i][j] = dot;
        for (r = 0; r < n; r++) v[r] -= dot * Q[r][i];
      }
      var norm = 0;
      for (r = 0; r < n; r++) norm += v[r] * v[r];
      norm = Math.sqrt(norm);
      R[j][j] = norm;
      if (!(norm > 0)) return null;
      for (r = 0; r < n; r++) Q[r][j] = v[r] / norm;
    }
    var qty = new Array(p).fill(0);
    for (j = 0; j < p; j++) {
      var sum = 0;
      for (r = 0; r < n; r++) sum += Q[r][j] * y[r];
      qty[j] = sum;
    }
    var beta = new Array(p).fill(0);
    for (j = p - 1; j >= 0; j--) {
      var acc = qty[j];
      for (var k = j + 1; k < p; k++) acc -= R[j][k] * beta[k];
      beta[j] = acc / R[j][j];
    }
    return beta;
  }

  function fieldLabel(name) {
    var raw = String(name || '');
    var unit = '';
    var body = raw;
    var units = [
      [/_kusd$/i, 'thousand USD'],
      [/_usd$/i, 'USD'],
      [/_m2$/i, 'm²'],
      [/_sqm$/i, 'm²'],
      [/_pct$/i, '%'],
      [/_percent$/i, '%'],
      [/_kg$/i, 'kg']
    ];
    var i;
    for (i = 0; i < units.length; i++) {
      if (units[i][0].test(body)) {
        unit = units[i][1];
        body = body.replace(units[i][0], '');
        break;
      }
    }
    body = body.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
    if (!body) body = raw;
    body = body.replace(/\b[a-z]/g, function (ch) { return ch.toUpperCase(); });
    return unit ? (body + ' (' + unit + ')') : body;
  }

  function mentionsAxis(spec, xName, yName) {
    if (!spec) return false;
    var names = [spec.name, spec.source, spec.factor];
    var i;
    for (i = 0; i < names.length; i++) {
      if (names[i] && (names[i] === xName || names[i] === yName)) return true;
    }
    return false;
  }

  function surfaceIsPlane(columns, xName, yName) {
    var cols = columns || [];
    var i;
    for (i = 0; i < cols.length; i++) {
      var col = cols[i];
      if ((col.kind === 'power' || col.kind === 'transform') && mentionsAxis(col, xName, yName)) return false;
      if (col.kind === 'interaction') {
        var hits = 0;
        (col.factors || []).forEach(function (factor) {
          if (mentionsAxis(factor, xName, yName)) hits += 1;
        });
        if (hits >= 2) return false;
      }
      var label = String(col.name || '');
      if (/(?:\^|\*\*|²|_sq\b|squared)/i.test(label) && (label.indexOf(xName) !== -1 || label.indexOf(yName) !== -1)) {
        return false;
      }
    }
    return true;
  }

  function dependentBlock(columns, excluded, key) {
    if (!key) return [];
    var dropped = excluded || new Set();
    var names = [];
    (columns || []).forEach(function (col) {
      if (!col || !col.parents || dropped.has(col.key)) return;
      if (col.parents.indexOf(key) < 0) return;
      names.push(col.name || col.key);
    });
    return names;
  }

  function convexHull(points) {
    var pts = [];
    (points || []).forEach(function (point) {
      if (point && finite(point.x) && finite(point.y)) pts.push({ x: point.x, y: point.y });
    });
    pts.sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    var uniq = [];
    pts.forEach(function (point) {
      var last = uniq[uniq.length - 1];
      if (!last || last.x !== point.x || last.y !== point.y) uniq.push(point);
    });
    if (uniq.length < 3) return uniq;
    function cross(o, a, b) {
      return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    }
    var lower = [];
    var upper = [];
    uniq.forEach(function (point) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) lower.pop();
      lower.push(point);
    });
    for (var n = uniq.length - 1; n >= 0; n--) {
      var point = uniq[n];
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) upper.pop();
      upper.push(point);
    }
    lower.pop();
    upper.pop();
    return lower.concat(upper);
  }

  function pointInHull(hull, x, y) {
    if (!finite(x) || !finite(y) || !hull || hull.length < 3) return false;
    var inside = false;
    var j = hull.length - 1;
    var i;
    for (i = 0; i < hull.length; i++) {
      var yi = hull[i].y;
      var yj = hull[j].y;
      var xi = hull[i].x;
      var xj = hull[j].x;
      var crosses = (yi > y) !== (yj > y);
      if (crosses && x < ((xj - xi) * (y - yi) / ((yj - yi) || 1e-15)) + xi) inside = !inside;
      j = i;
    }
    if (inside) return true;
    for (i = 0; i < hull.length; i++) {
      var a = hull[i];
      var b = hull[(i + 1) % hull.length];
      var dx = b.x - a.x;
      var dy = b.y - a.y;
      var len2 = dx * dx + dy * dy;
      var t = len2 ? ((x - a.x) * dx + (y - a.y) * dy) / len2 : 0;
      if (t < 0) t = 0;
      if (t > 1) t = 1;
      var px = a.x + t * dx;
      var py = a.y + t * dy;
      var span = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y), 1);
      var tol = Math.max(span * 1e-6, 1e-8);
      if ((x - px) * (x - px) + (y - py) * (y - py) <= tol * tol) return true;
    }
    return false;
  }

  return {
    SQUARE_CROWD_N: SQUARE_CROWD_N,
    sse: sse,
    fitSimple: fitSimple,
    squareSides: squareSides,
    termValue: termValue,
    predict: predict,
    dependentBlock: dependentBlock,
    varyingInputs: varyingInputs,
    overlayEligible: overlayEligible,
    holdingFixed: holdingFixed,
    gridValues: gridValues,
    rangeExtension: rangeExtension,
    influenceStatus: influenceStatus,
    qrLeastSquares: qrLeastSquares,
    fieldLabel: fieldLabel,
    surfaceIsPlane: surfaceIsPlane,
    convexHull: convexHull,
    pointInHull: pointInHull
  };
});
