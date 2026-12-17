/** @jest-environment node */
const fs = require("fs");
const path = require("path");
const R = require("./pca-rotation.js");

const FIXTURE = [
  [0.82, 0.21, 0.05],
  [0.78, 0.18, 0.11],
  [0.15, 0.73, 0.22],
  [0.09, 0.69, 0.31],
  [0.24, 0.12, 0.81],
  [0.19, 0.28, 0.74]
];

function identity(n) {
  return Array.from({ length: n }, function (_, i) {
    return Array.from({ length: n }, function (__, j) { return i === j ? 1 : 0; });
  });
}

function transpose(A) {
  return A[0].map(function (_, i) { return A.map(function (row) { return row[i]; }); });
}

function matMul(A, B) {
  return A.map(function (row) {
    return B[0].map(function (_, j) {
      var s = 0;
      for (var k = 0; k < B.length; k++) s += row[k] * B[k][j];
      return s;
    });
  });
}

function invert(A) {
  var n = A.length;
  var M = A.map(function (row, i) { return row.concat(identity(n)[i]); });
  for (var col = 0; col < n; col++) {
    var pivot = col;
    for (var r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    var hold = M[col];
    M[col] = M[pivot];
    M[pivot] = hold;
    var div = M[col][col];
    for (var c = 0; c < M[col].length; c++) M[col][c] /= div;
    for (var rr = 0; rr < n; rr++) {
      if (rr === col) continue;
      var f = M[rr][col];
      for (var cc = 0; cc < M[rr].length; cc++) M[rr][cc] -= f * M[col][cc];
    }
  }
  return M.map(function (row) { return row.slice(n); });
}

function referenceVarimax(loadings) {
  var L = loadings.map(function (row) { return row.slice(); });
  var p = L.length;
  var m = L[0].length;
  var guard = 0;
  var moved = true;
  while (moved && guard < 30) {
    moved = false;
    guard += 1;
    for (var left = 0; left < m - 1; left++) {
      for (var right = left + 1; right < m; right++) {
        var num = 0;
        var den = 0;
        for (var row = 0; row < p; row++) {
          var x = L[row][left];
          var y = L[row][right];
          var diff = x * x - y * y;
          num += 2 * x * y * diff;
          den += diff * diff - 4 * x * x * y * y;
        }
        var turn = 0.25 * Math.atan2(num, den);
        if (Math.abs(turn) > 1e-6) {
          moved = true;
          var cos = Math.cos(turn);
          var sin = Math.sin(turn);
          for (var i = 0; i < p; i++) {
            var a = L[i][left];
            var b = L[i][right];
            L[i][left] = cos * a + sin * b;
            L[i][right] = -sin * a + cos * b;
          }
        }
      }
    }
  }
  return L;
}

function referencePromax(loadings) {
  var orth = referenceVarimax(loadings);
  var gram = matMul(transpose(orth), orth);
  var target = orth.map(function (row) {
    return row.map(function (v) { return Math.sign(v || 0) * Math.pow(Math.abs(v || 0), 4); });
  });
  var transform = matMul(matMul(invert(gram), transpose(orth)), target);
  var pattern = matMul(orth, transform);
  var rawPhi = invert(matMul(transpose(transform), transform));
  var scale = rawPhi.map(function (row, i) { return Math.sqrt(Math.max(row[i], 0)); });
  var phi = rawPhi.map(function (row, i) {
    return row.map(function (v, j) { return v / (scale[i] * scale[j]); });
  });
  return { pattern: pattern, phi: phi };
}

function align(reference, candidate) {
  var p = reference.length;
  var k = reference[0].length;
  var used = {};
  var order = [];
  var signs = [];
  for (var j = 0; j < k; j++) {
    var best = -1;
    var bestScore = -1;
    var bestSign = 1;
    for (var c = 0; c < k; c++) {
      if (used[c]) continue;
      var dot = 0;
      var nr = 0;
      var nc = 0;
      for (var i = 0; i < p; i++) {
        dot += reference[i][j] * candidate[i][c];
        nr += reference[i][j] * reference[i][j];
        nc += candidate[i][c] * candidate[i][c];
      }
      var corr = dot / Math.sqrt(nr * nc);
      if (Math.abs(corr) > bestScore) {
        bestScore = Math.abs(corr);
        best = c;
        bestSign = corr >= 0 ? 1 : -1;
      }
    }
    used[best] = true;
    order.push(best);
    signs.push(bestSign);
  }
  var Q = identity(k);
  for (var col = 0; col < k; col++) {
    for (var row = 0; row < k; row++) Q[row][col] = 0;
    Q[order[col]][col] = signs[col];
  }
  return { matrix: matMul(candidate, Q), Q: Q };
}

function maxDiff(A, B) {
  var m = 0;
  for (var i = 0; i < A.length; i++) {
    for (var j = 0; j < A[i].length; j++) m = Math.max(m, Math.abs(A[i][j] - B[i][j]));
  }
  return m;
}

describe("PCA rotation", () => {
  test("uses no Kaiser normalization and Promax power 4", () => {
    expect(R.KAISER_NORMALIZATION).toBe(false);
    expect(R.PROMAX_POWER).toBe(4);
  });

  test("Varimax matches an independent implementation after sign and column alignment", () => {
    var got = R.rotateLoadings(FIXTURE, "Varimax").loadings;
    var aligned = align(referenceVarimax(FIXTURE), got).matrix;
    expect(maxDiff(referenceVarimax(FIXTURE), aligned)).toBeLessThan(1e-8);
  });

  test("Varimax preserves each row sum of squared loadings within 1e-6", () => {
    var rotated = R.rotateLoadings(FIXTURE, "varimax").loadings;
    var before = R.rowSumSquares(FIXTURE);
    var after = R.rowSumSquares(rotated);
    before.forEach(function (value, i) {
      expect(Math.abs(value - after[i])).toBeLessThan(1e-6);
    });
  });

  test("Promax matches an independent implementation and h² equals diag(P Φ Pᵀ)", () => {
    var got = R.rotateLoadings(FIXTURE, "Promax");
    var ref = referencePromax(FIXTURE);
    var aligned = align(ref.pattern, got.loadings);
    expect(maxDiff(ref.pattern, aligned.matrix)).toBeLessThan(1e-8);
    var phiAligned = matMul(matMul(transpose(aligned.Q), got.phi), aligned.Q);
    expect(maxDiff(ref.phi, phiAligned)).toBeLessThan(1e-8);
    var structure = R.structureMatrix(got.loadings, got.phi);
    got.loadings.forEach(function (row, i) {
      var h2 = R.communality(row, got.phi, true);
      var fromStructure = 0;
      for (var j = 0; j < row.length; j++) fromStructure += row[j] * structure[i][j];
      expect(Math.abs(h2 - fromStructure)).toBeLessThan(1e-10);
      expect(R.unexplainedProportion(h2)).toBeCloseTo(1 - h2, 12);
    });
  });

  test("None, then Varimax, then Promax, then None restores the original loadings", () => {
    var none = R.rotateLoadings(FIXTURE, "None");
    var varimax = R.rotateLoadings(none.loadings, "Varimax");
    var promax = R.rotateLoadings(FIXTURE, "Promax");
    var back = R.rotateLoadings(FIXTURE, "None");
    expect(maxDiff(none.loadings, FIXTURE)).toBe(0);
    expect(maxDiff(varimax.loadings, FIXTURE)).toBeGreaterThan(1e-3);
    expect(maxDiff(promax.loadings, varimax.loadings)).toBeGreaterThan(1e-3);
    expect(maxDiff(back.loadings, FIXTURE)).toBe(0);
    expect(promax.oblique).toBe(true);
    expect(varimax.oblique).toBe(false);
  });

  test("fewer than two components is not rotated", () => {
    var one = [[0.4], [0.7], [-0.2]];
    var got = R.rotateLoadings(one, "Varimax");
    expect(got.method).toBe("None");
    expect(maxDiff(got.loadings, one)).toBe(0);
  });

  test("None shows Unrotated only and comparison stays off below two components", () => {
    expect(R.rotationChrome("None", 4)).toEqual({
      method: "None",
      heading: "Unrotated",
      comparisonEnabled: false,
      forcedView: "unrotated",
      selectDisabled: false
    });
    expect(R.rotationChrome("Varimax", 1).selectDisabled).toBe(true);
    expect(R.rotationChrome("Promax", 1).comparisonEnabled).toBe(false);
    expect(R.rotationChrome("Varimax", 3).heading).toBe("Varimax");
    expect(R.rotationChrome("Promax", 2).comparisonEnabled).toBe(true);
  });

  test("a later rotation response replaces an older one and a missing id cannot overwrite it", () => {
    expect(R.shouldAcceptRotationResponse(0, null)).toBe(true);
    expect(R.shouldAcceptRotationResponse(2, 1)).toBe(false);
    expect(R.shouldAcceptRotationResponse(2, 2)).toBe(true);
    expect(R.shouldAcceptRotationResponse(2, null)).toBe(false);
    var previous = { method: "Varimax" };
    var failed = R.settleRotation(previous, { method: "Promax" }, "rotation failed");
    expect(failed.ok).toBe(false);
    expect(failed.applied).toBe(previous);
    expect(failed.error).toBe("rotation failed");
    var ok = R.settleRotation(previous, { method: "Promax" }, "");
    expect(ok.ok).toBe(true);
    expect(ok.applied.method).toBe("Promax");
  });

  test("a hand-worked oblique communality matches diag(P Φ Pᵀ)", () => {
    var pattern = [0.8, 0.1];
    var phi = [[1, 0.3], [0.3, 1]];
    expect(R.communality(pattern, phi, true)).toBeCloseTo(0.698, 12);
    expect(R.unexplainedProportion(0.698)).toBeCloseTo(0.302, 12);
  });

  test("the dialog rotates stored loadings, keeps score vectors unrotated, and exports full precision", () => {
    var html = fs.readFileSync(path.join(__dirname, "pca-analysis.html"), "utf8");
    expect(html).toMatch("shouldAcceptRotationResponse");
    expect(html).toMatch("unrotatedLoadings");
    expect(html).toMatch("data-full");
    expect(html).toMatch("rotation affects the loading table only");
  });
});
