(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RegressionPickerState = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var MAX_FACTOR_LEVELS = 20;
  var MIN_VALUES = 5;

  function columnId(index) {
    return 'c' + index;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function isBlank(value) {
    return value === null || value === undefined || value === '';
  }

  function isNumericCell(value) {
    if (typeof StatisticoColumnType !== 'undefined' && StatisticoColumnType.isNumericCell) {
      return StatisticoColumnType.isNumericCell(value);
    }
    if (typeof value === 'number') return Number.isFinite(value);
    if (typeof value !== 'string') return false;
    var trimmed = value.trim();
    if (!trimmed) return false;
    return Number.isFinite(Number(trimmed));
  }

  function uniqueLevels(rows, index) {
    var seen = Object.create(null);
    var list = [];
    for (var i = 0; i < rows.length; i++) {
      var value = rows[i] ? rows[i][index] : null;
      if (isBlank(value)) continue;
      var key = String(value);
      if (!seen[key]) {
        seen[key] = 1;
        list.push(key);
      } else {
        seen[key] += 1;
      }
    }
    list.sort();
    return list.map(function (value) {
      return { value: value, freq: seen[value] };
    });
  }

  function buildColumns(headers, rows, rangeForIndex) {
    var nameCounts = Object.create(null);
    (headers || []).forEach(function (name) {
      var key = String(name);
      nameCounts[key] = (nameCounts[key] || 0) + 1;
    });
    return (headers || []).map(function (name, index) {
      var numeric = 0;
      var stringCnt = 0;
      var missing = 0;
      for (var r = 0; r < (rows || []).length; r++) {
        var value = rows[r] ? rows[r][index] : null;
        if (isBlank(value)) { missing += 1; continue; }
        if (isNumericCell(value)) numeric += 1;
        else stringCnt += 1;
      }
      var levels = uniqueLevels(rows || [], index);
      var defaultType = numeric > stringCnt ? 'numeric' : (stringCnt > 0 ? 'categorical' : 'unknown');
      var duplicate = nameCounts[String(name)] > 1;
      return {
        id: columnId(index),
        index: index,
        name: String(name),
        displayName: duplicate ? String(name) + ' [' + (index + 1) + ']' : String(name),
        duplicate: duplicate,
        defaultType: defaultType,
        typeOverride: null,
        numeric: numeric,
        string: stringCnt,
        missing: missing,
        levels: levels,
        uniqueCount: levels.length,
        rangeAddress: typeof rangeForIndex === 'function' ? rangeForIndex(index) : ''
      };
    });
  }

  function effectiveType(column) {
    if (!column) return 'unknown';
    return column.typeOverride || column.defaultType;
  }

  function missingOnly(column) {
    return ((column.numeric || 0) + (column.string || 0)) === 0;
  }

  function highCardinality(column) {
    return (column.uniqueCount || 0) > MAX_FACTOR_LEVELS;
  }

  function canBeOutcome(column) {
    if (!column || missingOnly(column)) return false;
    if (effectiveType(column) !== 'numeric') return false;
    return (column.numeric || 0) >= MIN_VALUES;
  }

  function canBePredictor(column) {
    if (!column || missingOnly(column)) return { ok: false, reason: 'missing-only' };
    var type = effectiveType(column);
    if (type === 'numeric') {
      if ((column.numeric || 0) < MIN_VALUES) return { ok: false, reason: 'too-few-numeric' };
      return { ok: true, role: 'xn' };
    }
    if (type === 'categorical' || type === 'unknown') {
      if (((column.numeric || 0) + (column.string || 0)) < MIN_VALUES) return { ok: false, reason: 'too-few-values' };
      if (highCardinality(column)) return { ok: false, reason: 'high-cardinality' };
      return { ok: true, role: 'xc' };
    }
    return { ok: false, reason: 'ineligible' };
  }

  function createModel() {
    return {
      y: null,
      xn: [],
      xc: [],
      interactions: [],
      intercept: 1,
      undo: null
    };
  }

  function snapshot(model) {
    return {
      y: model.y,
      xn: model.xn.slice(),
      xc: model.xc.slice(),
      interactions: clone(model.interactions || []),
      intercept: model.intercept
    };
  }

  function restore(model, snap) {
    model.y = snap.y;
    model.xn = snap.xn.slice();
    model.xc = snap.xc.slice();
    model.interactions = clone(snap.interactions || []);
    model.intercept = snap.intercept;
  }

  function assignedRole(model, id) {
    if (model.y === id) return 'y';
    if (model.xn.indexOf(id) >= 0) return 'xn';
    if (model.xc.indexOf(id) >= 0) return 'xc';
    return null;
  }

  function columnById(columns, id) {
    for (var i = 0; i < columns.length; i++) if (columns[i].id === id) return columns[i];
    return null;
  }

  function findByName(columns, name) {
    var matches = columns.filter(function (col) { return col.name === name; });
    return matches.length === 1 ? matches[0] : (matches[0] || null);
  }

  function dropInteractions(model, id) {
    model.interactions = (model.interactions || []).filter(function (ix) {
      return ix.var1 !== id && ix.var2 !== id && ix.v1 !== id && ix.v2 !== id;
    });
  }

  function affectedInteractions(model, id) {
    return (model.interactions || []).filter(function (ix) {
      var a = ix.var1 || ix.v1;
      var b = ix.var2 || ix.v2;
      return a === id || b === id;
    });
  }

  function removePredictor(model, id) {
    model.xn = model.xn.filter(function (item) { return item !== id; });
    model.xc = model.xc.filter(function (item) { return item !== id; });
    dropInteractions(model, id);
  }

  function outcomeConflict(model, columns, nextId) {
    var role = assignedRole(model, nextId);
    if (role !== 'xn' && role !== 'xc') return null;
    var column = columnById(columns, nextId);
    var terms = affectedInteractions(model, nextId).map(function (ix) {
      var a = columnById(columns, ix.var1 || ix.v1);
      var b = columnById(columns, ix.var2 || ix.v2);
      return ((a && a.displayName) || ix.var1) + ' × ' + ((b && b.displayName) || ix.var2);
    });
    return {
      id: nextId,
      name: column ? column.displayName : nextId,
      message: (column ? column.displayName : nextId) + ' is already a predictor. Move it to Outcome?',
      interactions: terms
    };
  }

  function setOutcome(model, columns, nextId, options) {
    options = options || {};
    if (!nextId) {
      model.y = null;
      return { ok: true };
    }
    var column = columnById(columns, nextId);
    if (!canBeOutcome(column)) return { ok: false, reason: 'ineligible-outcome' };
    var conflict = outcomeConflict(model, columns, nextId);
    if (conflict && !options.confirmMove) return { ok: false, conflict: conflict };
    var previous = model.y;
    if (conflict && options.confirmMove) removePredictor(model, nextId);
    if (previous && previous !== nextId) dropInteractions(model, previous);
    model.y = nextId;
    return { ok: true, previous: previous };
  }

  function setPredictor(model, columns, id, on) {
    var column = columnById(columns, id);
    if (!column) return { ok: false, reason: 'missing-column' };
    if (model.y === id) return { ok: false, reason: 'is-outcome' };
    if (!on) {
      removePredictor(model, id);
      return { ok: true };
    }
    var eligibility = canBePredictor(column);
    if (!eligibility.ok) return eligibility;
    removePredictor(model, id);
    if (eligibility.role === 'xn') model.xn.push(id);
    else model.xc.push(id);
    return { ok: true, role: eligibility.role };
  }

  function setTypeOverride(model, columns, id, override) {
    var column = columnById(columns, id);
    if (!column) return { ok: false, reason: 'missing-column' };
    column.typeOverride = override || null;
    var role = assignedRole(model, id);
    if (role === 'y' && !canBeOutcome(column)) {
      model.y = null;
      dropInteractions(model, id);
    } else if (role === 'xn' || role === 'xc') {
      var eligibility = canBePredictor(column);
      removePredictor(model, id);
      if (eligibility.ok) {
        if (eligibility.role === 'xn') model.xn.push(id);
        else model.xc.push(id);
      }
    }
    return { ok: true };
  }

  function visiblePredictors(columns, model, filter, query) {
    var q = String(query || '').trim().toLowerCase();
    return columns.filter(function (column) {
      if (model.y && column.id === model.y) return false;
      if (filter === 'numeric' && effectiveType(column) !== 'numeric') return false;
      if (filter === 'categorical' && effectiveType(column) === 'numeric') return false;
      if (q && column.displayName.toLowerCase().indexOf(q) < 0 && column.name.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }

  function bulkEligible(columns, model, visible) {
    return visible.filter(function (column) {
      return canBePredictor(column).ok;
    });
  }

  function applyBulk(model, columns, ids, on) {
    ids.forEach(function (id) { setPredictor(model, columns, id, on); });
  }

  function selectedCount(model) {
    return (model.xn.length || 0) + (model.xc.length || 0);
  }

  function specification(model, columns) {
    var y = columnById(columns, model.y);
    if (!y) return '';
    var parts = [];
    model.xn.forEach(function (id) {
      var col = columnById(columns, id);
      if (col) parts.push(col.displayName);
    });
    model.xc.forEach(function (id) {
      var col = columnById(columns, id);
      if (col) parts.push(col.displayName + ' (factor)');
    });
    (model.interactions || []).forEach(function (ix) {
      var a = columnById(columns, ix.var1 || ix.v1);
      var b = columnById(columns, ix.var2 || ix.v2);
      parts.push(((a && a.displayName) || '') + ' × ' + ((b && b.displayName) || ''));
    });
    var rhs = parts.length ? parts.join(' + ') : '…';
    if (!model.intercept) rhs = '0 + ' + rhs;
    return y.displayName + ' ~ ' + rhs;
  }

  function payloadFromModel(model, columns) {
    function nameOf(id) {
      var col = columnById(columns, id);
      return col ? col.name : id;
    }
    var spec = {
      y: model.y ? nameOf(model.y) : null,
      xn: model.xn.map(nameOf),
      xc: model.xc.map(nameOf),
      interactions: (model.interactions || []).map(function (ix) {
        return { var1: nameOf(ix.var1 || ix.v1), var2: nameOf(ix.var2 || ix.v2) };
      }),
      intercept: model.intercept ? 1 : 0,
      ranges: {},
      columnIds: {
        y: model.y,
        xn: model.xn.slice(),
        xc: model.xc.slice(),
        interactions: (model.interactions || []).map(function (ix) {
          return { var1: ix.var1 || ix.v1, var2: ix.var2 || ix.v2 };
        })
      }
    };
    columns.forEach(function (col) {
      if (col.id === model.y || model.xn.indexOf(col.id) >= 0 || model.xc.indexOf(col.id) >= 0) {
        spec.ranges[col.name] = col.rangeAddress || '';
      }
    });
    return spec;
  }

  function restoreFromSpec(model, columns, spec) {
    var next = createModel();
    next.intercept = spec && (spec.intercept === 0 || spec.intercept === false) ? 0 : 1;
    function resolve(token, preferId) {
      if (preferId && columnById(columns, preferId)) return preferId;
      if (!token) return null;
      if (columnById(columns, token)) return token;
      var found = findByName(columns, token);
      return found ? found.id : null;
    }
    var ids = (spec && spec.columnIds) || {};
    next.y = resolve(spec && spec.y, ids.y);
    ((spec && spec.xn) || []).forEach(function (name, i) {
      var id = resolve(name, ids.xn && ids.xn[i]);
      if (id && next.xn.indexOf(id) < 0 && next.y !== id) next.xn.push(id);
    });
    ((spec && spec.xc) || []).forEach(function (name, i) {
      var id = resolve(name, ids.xc && ids.xc[i]);
      if (id && next.xc.indexOf(id) < 0 && next.y !== id) {
        var col = columnById(columns, id);
        if (col && effectiveType(col) === 'numeric') col.typeOverride = 'categorical';
        next.xc.push(id);
      }
    });
    function resolveAssigned(token) {
      if (columnById(columns, token)) return token;
      var assigned = [next.y].concat(next.xn, next.xc);
      for (var i = 0; i < assigned.length; i++) {
        var col = columnById(columns, assigned[i]);
        if (col && (col.name === token || col.displayName === token)) return col.id;
      }
      return resolve(token);
    }
    var interactionIds = ids.interactions || [];
    ((spec && spec.interactions) || []).forEach(function (ix, index) {
      var saved = interactionIds[index] || {};
      var a = resolveAssigned(saved.var1 || ix.var1 || ix.v1);
      var b = resolveAssigned(saved.var2 || ix.var2 || ix.v2);
      if (a && b) next.interactions.push({ var1: a, var2: b });
    });
    restore(model, snapshot(next));
    return model;
  }

  function analyzedRows(rows, columns, model) {
    var needed = [];
    if (model.y) needed.push(columnById(columns, model.y));
    model.xn.concat(model.xc).forEach(function (id) { needed.push(columnById(columns, id)); });
    var kept = [];
    for (var r = 0; r < rows.length; r++) {
      var ok = true;
      for (var i = 0; i < needed.length; i++) {
        var col = needed[i];
        var value = rows[r] ? rows[r][col.index] : null;
        if (isBlank(value)) { ok = false; break; }
        if (effectiveType(col) === 'numeric' && !isNumericCell(value)) { ok = false; break; }
      }
      if (ok) kept.push(rows[r]);
    }
    return kept;
  }

  function designMatrix(rows, columns, model) {
    var kept = analyzedRows(rows, columns, model);
    var names = [];
    model.xn.forEach(function (id) {
      var col = columnById(columns, id);
      names.push(col.displayName);
    });
    var factorInfo = model.xc.map(function (id) {
      var col = columnById(columns, id);
      var levels = uniqueLevels(kept, col.index).map(function (item) { return item.value; });
      return { column: col, levels: levels, dummyNames: levels.slice(1).map(function (level) { return col.displayName + '_' + level; }) };
    }).filter(function (info) { return info.levels.length >= 2; });
    factorInfo.forEach(function (info) { names = names.concat(info.dummyNames); });
    var X = [];
    var Y = [];
    kept.forEach(function (row) {
      var yCol = columnById(columns, model.y);
      var y = Number(row[yCol.index]);
      var x = [];
      model.xn.forEach(function (id) {
        x.push(Number(row[columnById(columns, id).index]));
      });
      factorInfo.forEach(function (info) {
        var raw = String(row[info.column.index]);
        for (var i = 1; i < info.levels.length; i++) x.push(raw === info.levels[i] ? 1 : 0);
      });
      X.push(x);
      Y.push(y);
    });
    return { X: X, Y: Y, names: names, n: Y.length, factorInfo: factorInfo };
  }

  function matrixRank(matrix) {
    if (!matrix.length || !matrix[0] || !matrix[0].length) return 0;
    var a = matrix.map(function (row) { return row.slice(); });
    var rows = a.length;
    var cols = a[0].length;
    var rank = 0;
    var lead = 0;
    for (var r = 0; r < rows && lead < cols; r++) {
      var i = r;
      while (i < rows && Math.abs(a[i][lead]) < 1e-10) i += 1;
      if (i === rows) { lead += 1; r -= 1; continue; }
      var tmp = a[i]; a[i] = a[r]; a[r] = tmp;
      var lv = a[r][lead];
      for (var c = 0; c < cols; c++) a[r][c] /= lv;
      for (var rr = 0; rr < rows; rr++) {
        if (rr === r) continue;
        var f = a[rr][lead];
        for (var cc = 0; cc < cols; cc++) a[rr][cc] -= f * a[r][cc];
      }
      rank += 1;
      lead += 1;
    }
    return rank;
  }

  function validateForRun(model, columns, rows) {
    if (!model.y || selectedCount(model) === 0) {
      return { valid: false, reason: 'Assign an Outcome and at least one predictor.' };
    }
    var design = designMatrix(rows || [], columns, model);
    var k = design.names.length + (model.intercept ? 1 : 0);
    var df = design.n - k;
    if (design.n === 0) return { valid: false, reason: 'No complete rows remain for this model.', n: 0, k: k, df: df };
    if (df <= 0) return { valid: false, reason: 'Residual degrees of freedom are ' + df + '. Reduce predictors or restore the intercept.', n: design.n, k: k, df: df };
    var matrix = design.X.map(function (row) { return model.intercept ? [1].concat(row) : row.slice(); });
    var rank = matrixRank(matrix);
    if (rank < k) return { valid: false, reason: 'The design matrix is rank deficient (' + rank + ' of ' + k + ').', n: design.n, k: k, df: df, rank: rank };
    return { valid: true, n: design.n, k: k, df: df, rank: rank, terms: design.names };
  }

  return {
    MAX_FACTOR_LEVELS: MAX_FACTOR_LEVELS,
    columnId: columnId,
    buildColumns: buildColumns,
    effectiveType: effectiveType,
    missingOnly: missingOnly,
    highCardinality: highCardinality,
    canBeOutcome: canBeOutcome,
    canBePredictor: canBePredictor,
    createModel: createModel,
    snapshot: snapshot,
    restore: restore,
    assignedRole: assignedRole,
    columnById: columnById,
    outcomeConflict: outcomeConflict,
    setOutcome: setOutcome,
    setPredictor: setPredictor,
    setTypeOverride: setTypeOverride,
    visiblePredictors: visiblePredictors,
    bulkEligible: bulkEligible,
    applyBulk: applyBulk,
    selectedCount: selectedCount,
    specification: specification,
    payloadFromModel: payloadFromModel,
    restoreFromSpec: restoreFromSpec,
    analyzedRows: analyzedRows,
    designMatrix: designMatrix,
    validateForRun: validateForRun,
    affectedInteractions: affectedInteractions
  };
});
