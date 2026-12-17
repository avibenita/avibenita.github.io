/**
 * PCA rotation used by the results dialog and the task pane.
 *
 * Varimax is the raw (no Kaiser normalization) pairwise algorithm already
 * used for this module: 30 iterations, tolerance 1e-6.
 * Promax starts from that Varimax solution and raises loadings to power 4.
 * Phi is the component correlation matrix (unit diagonal).
 * Orthogonal communalities are row sums of squared loadings.
 * Oblique communalities are diag(P Φ Pᵀ). Unexplained proportion is 1 − h².
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.PcaRotation = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var PROMAX_POWER = 4;
  var VARIMAX_MAX_ITER = 30;
  var VARIMAX_TOL = 1e-6;

  function identity(n) {
    var k = Math.max(0, n || 0);
    var I = [];
    for (var i = 0; i < k; i++) {
      I[i] = [];
      for (var j = 0; j < k; j++) I[i][j] = i === j ? 1 : 0;
    }
    return I;
  }

  function cloneMatrix(A) {
    return (A || []).map(function (row) { return row.slice(); });
  }

  function transpose(A) {
    if (!A || !A.length || !A[0]) return [];
    return A[0].map(function (_, i) { return A.map(function (r) { return r[i]; }); });
  }

  function matMul(A, B) {
    var out = [];
    for (var i = 0; i < A.length; i++) {
      out[i] = [];
      for (var j = 0; j < B[0].length; j++) {
        var s = 0;
        for (var k = 0; k < B.length; k++) s += A[i][k] * B[k][j];
        out[i][j] = s;
      }
    }
    return out;
  }

  function invertMatrix(A) {
    var n = A.length;
    if (!n) return [];
    var M = A.map(function (row, i) { return row.concat(identity(n)[i]); });
    for (var i = 0; i < n; i++) {
      var pivot = i;
      for (var r = i + 1; r < n; r++) {
        if (Math.abs(M[r][i]) > Math.abs(M[pivot][i])) pivot = r;
      }
      if (Math.abs(M[pivot][i]) < 1e-12) return identity(n);
      if (pivot !== i) {
        var tmp = M[pivot];
        M[pivot] = M[i];
        M[i] = tmp;
      }
      var div = M[i][i];
      for (var c = 0; c < 2 * n; c++) M[i][c] /= div;
      for (var rr = 0; rr < n; rr++) {
        if (rr === i) continue;
        var f = M[rr][i];
        for (var cc = 0; cc < 2 * n; cc++) M[rr][cc] -= f * M[i][cc];
      }
    }
    return M.map(function (row) { return row.slice(n); });
  }

  function symmetrize(S) {
    var C = cloneMatrix(S);
    for (var a = 0; a < C.length; a++) {
      for (var b = a + 1; b < C.length; b++) {
        var m = ((C[a][b] || 0) + (C[b][a] || 0)) / 2;
        C[a][b] = m;
        C[b][a] = m;
      }
    }
    return C;
  }

  function asCorrelation(S) {
    var k = S.length;
    var d = [];
    for (var i = 0; i < k; i++) d.push(Math.sqrt(Math.max(0, S[i][i])));
    var C = [];
    for (var r = 0; r < k; r++) {
      C[r] = [];
      for (var c = 0; c < k; c++) {
        C[r][c] = (d[r] > 0 && d[c] > 0) ? S[r][c] / (d[r] * d[c]) : (r === c ? 1 : 0);
      }
    }
    return C;
  }

  function varimaxRotate(loadings, maxIter, tol) {
    maxIter = maxIter || VARIMAX_MAX_ITER;
    tol = tol == null ? VARIMAX_TOL : tol;
    var p = loadings.length;
    var m = p && loadings[0] ? loadings[0].length : 0;
    var L = cloneMatrix(loadings);
    if (m < 2) return { loadings: L };
    var improved = true;
    var iter = 0;
    while (improved && iter < maxIter) {
      improved = false;
      iter++;
      for (var a = 0; a < m - 1; a++) {
        for (var b = a + 1; b < m; b++) {
          var u = 0;
          var v = 0;
          for (var i = 0; i < p; i++) {
            var x = L[i][a];
            var y = L[i][b];
            u += 2 * x * y * (x * x - y * y);
            v += (x * x - y * y) * (x * x - y * y) - 4 * x * x * y * y;
          }
          var angle = 0.25 * Math.atan2(u, v);
          if (Math.abs(angle) > tol) {
            improved = true;
            var c = Math.cos(angle);
            var s = Math.sin(angle);
            for (var i2 = 0; i2 < p; i2++) {
              var xa = L[i2][a];
              var xb = L[i2][b];
              L[i2][a] = c * xa + s * xb;
              L[i2][b] = -s * xa + c * xb;
            }
          }
        }
      }
    }
    return { loadings: L };
  }

  function promaxRotate(loadings, power) {
    var orth = varimaxRotate(loadings);
    var L = orth.loadings;
    var m = L.length && L[0] ? L[0].length : 0;
    if (m < 2) return { loadings: L, phi: identity(Math.max(1, m)) };
    var Lt = transpose(L);
    var target = L.map(function (row) {
      return row.map(function (val) {
        return Math.sign(val || 0) * Math.pow(Math.abs(val || 0), power);
      });
    });
    var P = matMul(matMul(invertMatrix(matMul(Lt, L)), Lt), target);
    var pattern = matMul(L, P);
    var phi = asCorrelation(symmetrize(invertMatrix(matMul(transpose(P), P))));
    return { loadings: pattern, phi: phi };
  }

  function canonicalMethod(method) {
    var key = String(method || "None").trim().toLowerCase();
    if (key === "varimax") return "Varimax";
    if (key === "promax") return "Promax";
    if (key === "none" || key === "unrotated" || key === "") return "None";
    return null;
  }

  function rotateLoadings(loadings, method) {
    var name = canonicalMethod(method);
    if (!name) throw new Error("Unknown rotation method");
    var source = cloneMatrix(loadings || []);
    var m = source.length && source[0] ? source[0].length : 0;
    if (name === "None" || m < 2) {
      return { loadings: source, phi: identity(Math.max(1, m)), oblique: false, method: "None" };
    }
    if (name === "Varimax") {
      return { loadings: varimaxRotate(source).loadings, phi: identity(m), oblique: false, method: "Varimax" };
    }
    var pro = promaxRotate(source, PROMAX_POWER);
    return { loadings: pro.loadings, phi: pro.phi, oblique: true, method: "Promax" };
  }

  function communality(patternRow, phi, oblique) {
    var row = patternRow || [];
    if (!oblique) {
      var ss = 0;
      for (var i = 0; i < row.length; i++) ss += row[i] * row[i];
      return ss;
    }
    var h = 0;
    for (var r = 0; r < row.length; r++) {
      for (var c = 0; c < row.length; c++) {
        h += row[r] * ((phi && phi[r] && phi[r][c]) || 0) * row[c];
      }
    }
    return h;
  }

  function unexplainedProportion(h2) {
    return 1 - h2;
  }

  function structureMatrix(pattern, phi) {
    return matMul(pattern, phi);
  }

  function rowSumSquares(matrix) {
    return (matrix || []).map(function (row) {
      return row.reduce(function (sum, v) { return sum + v * v; }, 0);
    });
  }

  function rotationChrome(method, retained) {
    var name = canonicalMethod(method);
    var k = Number(retained);
    var known = !!name;
    var enough = isFinite(k) && k >= 2;
    var rotatable = known && name !== "None" && enough;
    return {
      method: rotatable ? name : "None",
      heading: rotatable ? name : "Unrotated",
      comparisonEnabled: rotatable,
      forcedView: rotatable ? null : "unrotated",
      selectDisabled: !enough
    };
  }

  function shouldAcceptRotationResponse(activeEpoch, responseEpoch) {
    if (responseEpoch == null || responseEpoch === "") return Number(activeEpoch) === 0;
    return Number(responseEpoch) === Number(activeEpoch);
  }

  function settleRotation(previous, next, error) {
    if (error) return { applied: previous || null, error: String(error), ok: false };
    return { applied: next, error: "", ok: true };
  }

  return {
    PROMAX_POWER: PROMAX_POWER,
    KAISER_NORMALIZATION: false,
    VARIMAX_MAX_ITER: VARIMAX_MAX_ITER,
    identity: identity,
    cloneMatrix: cloneMatrix,
    transpose: transpose,
    matMul: matMul,
    invertMatrix: invertMatrix,
    rotateLoadings: rotateLoadings,
    communality: communality,
    unexplainedProportion: unexplainedProportion,
    structureMatrix: structureMatrix,
    rowSumSquares: rowSumSquares,
    rotationChrome: rotationChrome,
    shouldAcceptRotationResponse: shouldAcceptRotationResponse,
    settleRotation: settleRotation,
    canonicalMethod: canonicalMethod
  };
});
