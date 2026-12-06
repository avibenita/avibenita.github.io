/* Factor analysis sandbox.
   Shared by the results view and the node tests. PCA, principal axis, and a
   maximum-likelihood-style shared-variance extraction, plus orthogonal and
   oblique rotations, Horn parallel analysis, reliability, and factor scores. */
var FactorSandbox = (function () {
  function cloneMatrix(A) {
    return A.map(function (row) { return row.slice(); });
  }

  function identity(n) {
    var I = [];
    for (var i = 0; i < n; i++) {
      var row = [];
      for (var j = 0; j < n; j++) row.push(i === j ? 1 : 0);
      I.push(row);
    }
    return I;
  }

  function transpose(A) {
    if (!A.length) return [];
    return A[0].map(function (_, i) { return A.map(function (row) { return row[i]; }); });
  }

  function matMul(A, B) {
    var n = A.length;
    var m = B[0].length;
    var p = B.length;
    var out = [];
    for (var i = 0; i < n; i++) {
      var row = [];
      for (var j = 0; j < m; j++) {
        var s = 0;
        for (var k = 0; k < p; k++) s += A[i][k] * B[k][j];
        row.push(s);
      }
      out.push(row);
    }
    return out;
  }

  function determinant(matrix) {
    var n = matrix.length;
    var A = cloneMatrix(matrix);
    var det = 1;
    for (var i = 0; i < n; i++) {
      var pivot = i;
      for (var r = i + 1; r < n; r++) {
        if (Math.abs(A[r][i]) > Math.abs(A[pivot][i])) pivot = r;
      }
      if (Math.abs(A[pivot][i]) < 1e-12) return 0;
      if (pivot !== i) {
        var tmp = A[pivot];
        A[pivot] = A[i];
        A[i] = tmp;
        det *= -1;
      }
      det *= A[i][i];
      var piv = A[i][i];
      for (var r2 = i + 1; r2 < n; r2++) {
        var f = A[r2][i] / piv;
        for (var c = 0; c < n; c++) A[r2][c] -= f * A[i][c];
      }
    }
    return det;
  }

  function invertMatrix(A) {
    var n = A.length;
    var M = A.map(function (row, i) {
      var out = row.slice();
      for (var j = 0; j < n; j++) out.push(i === j ? 1 : 0);
      return out;
    });
    for (var i = 0; i < n; i++) {
      var pivot = i;
      for (var r = i + 1; r < n; r++) {
        if (Math.abs(M[r][i]) > Math.abs(M[pivot][i])) pivot = r;
      }
      if (Math.abs(M[pivot][i]) < 1e-10) return null;
      if (pivot !== i) {
        var tmp = M[pivot];
        M[pivot] = M[i];
        M[i] = tmp;
      }
      var div = M[i][i];
      for (var c = 0; c < 2 * n; c++) M[i][c] /= div;
      for (var r2 = 0; r2 < n; r2++) {
        if (r2 === i) continue;
        var f = M[r2][i];
        for (var c2 = 0; c2 < 2 * n; c2++) M[r2][c2] -= f * M[i][c2];
      }
    }
    return M.map(function (row) { return row.slice(n); });
  }

  function jacobiEigen(A, maxIter, eps) {
    maxIter = maxIter || 80;
    eps = eps || 1e-10;
    var n = A.length;
    var D = cloneMatrix(A);
    var V = identity(n);
    for (var iter = 0; iter < maxIter; iter++) {
      var p = 0;
      var q = 1;
      var max = 0;
      for (var i = 0; i < n; i++) {
        for (var j = i + 1; j < n; j++) {
          var val = Math.abs(D[i][j]);
          if (val > max) { max = val; p = i; q = j; }
        }
      }
      if (max < eps) break;
      var app = D[p][p];
      var aqq = D[q][q];
      var apq = D[p][q];
      var phi = 0.5 * Math.atan2(2 * apq, aqq - app);
      var c = Math.cos(phi);
      var s = Math.sin(phi);
      for (var i2 = 0; i2 < n; i2++) {
        var dip = D[i2][p];
        var diq = D[i2][q];
        D[i2][p] = c * dip - s * diq;
        D[i2][q] = s * dip + c * diq;
      }
      for (var j2 = 0; j2 < n; j2++) {
        var dpj = D[p][j2];
        var dqj = D[q][j2];
        D[p][j2] = c * dpj - s * dqj;
        D[q][j2] = s * dpj + c * dqj;
      }
      D[p][q] = 0;
      D[q][p] = 0;
      for (var i3 = 0; i3 < n; i3++) {
        var vip = V[i3][p];
        var viq = V[i3][q];
        V[i3][p] = c * vip - s * viq;
        V[i3][q] = s * vip + c * viq;
      }
    }
    var eigenvalues = [];
    for (var e = 0; e < n; e++) eigenvalues.push(D[e][e]);
    var order = eigenvalues.map(function (v, i) { return { v: v, i: i }; });
    order.sort(function (a, b) { return b.v - a.v; });
    var vals = order.map(function (o) { return o.v; });
    var vecs = V.map(function (row) { return order.map(function (o) { return row[o.i]; }); });
    for (var f = 0; f < n; f++) {
      var maxI = 0;
      for (var r = 1; r < n; r++) {
        if (Math.abs(vecs[r][f]) > Math.abs(vecs[maxI][f])) maxI = r;
      }
      if (vecs[maxI][f] < 0) {
        for (var r2 = 0; r2 < n; r2++) vecs[r2][f] *= -1;
      }
    }
    return { eigenvalues: vals, eigenvectors: vecs };
  }

  function standardize(X) {
    var n = X.length;
    var p = X[0].length;
    var means = [];
    var sds = [];
    for (var j = 0; j < p; j++) {
      var m = 0;
      for (var i = 0; i < n; i++) m += X[i][j];
      m /= n;
      var ss = 0;
      for (var i2 = 0; i2 < n; i2++) {
        var d = X[i2][j] - m;
        ss += d * d;
      }
      means.push(m);
      sds.push(Math.sqrt(ss / Math.max(1, n - 1)));
    }
    var Z = X.map(function (row) {
      return row.map(function (v, j) {
        return sds[j] > 1e-12 ? (v - means[j]) / sds[j] : 0;
      });
    });
    return { Z: Z, means: means, sds: sds };
  }

  function correlationFromZ(Z) {
    var n = Z.length;
    var p = Z[0].length;
    var R = identity(p);
    var den = Math.max(1, n - 1);
    for (var a = 0; a < p; a++) {
      for (var b = a + 1; b < p; b++) {
        var s = 0;
        for (var i = 0; i < n; i++) s += Z[i][a] * Z[i][b];
        var r = Math.max(-0.999, Math.min(0.999, s / den));
        R[a][b] = r;
        R[b][a] = r;
      }
    }
    return R;
  }

  function correlationMatrix(X) {
    var std = standardize(X);
    return { R: correlationFromZ(std.Z), Z: std.Z, means: std.means, sds: std.sds };
  }

  function normalSf(z) {
    var az = Math.abs(z);
    var t = 1 / (1 + 0.2316419 * az);
    var d = 0.3989422804 * Math.exp(-0.5 * z * z);
    var p = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return z >= 0 ? p : 1 - p;
  }

  function chi2sf(x, df) {
    if (!(x >= 0) || !(df > 0)) return NaN;
    if (x === 0) return 1;
    var z = (Math.pow(x / df, 1 / 3) - (1 - 2 / (9 * df))) / Math.sqrt(2 / (9 * df));
    return Math.max(0, Math.min(1, normalSf(z)));
  }

  function bartlett(R, n) {
    var p = R.length;
    var det = determinant(R);
    var safe = det > 0 ? det : 1e-12;
    var chi2 = -(n - 1 - (2 * p + 5) / 6) * Math.log(safe);
    if (!isFinite(chi2) || chi2 < 0) chi2 = 0;
    var df = p * (p - 1) / 2;
    return { chi2: chi2, df: df, p: chi2sf(chi2, df) };
  }

  function kmoAndMsa(R) {
    var Q = invertMatrix(R);
    var p = R.length;
    if (!Q) return { kmo: NaN, msa: R.map(function () { return NaN; }) };
    var A = [];
    for (var i = 0; i < p; i++) {
      var row = [];
      for (var j = 0; j < p; j++) {
        if (i === j) row.push(1);
        else row.push(-Q[i][j] / Math.sqrt(Math.max(1e-12, Q[i][i] * Q[j][j])));
      }
      A.push(row);
    }
    var sumR2 = 0;
    var sumA2 = 0;
    var msa = [];
    for (var i2 = 0; i2 < p; i2++) {
      var r2 = 0;
      var a2 = 0;
      for (var j2 = 0; j2 < p; j2++) {
        if (i2 === j2) continue;
        r2 += R[i2][j2] * R[i2][j2];
        a2 += A[i2][j2] * A[i2][j2];
        sumR2 += R[i2][j2] * R[i2][j2];
        sumA2 += A[i2][j2] * A[i2][j2];
      }
      msa.push((r2 + a2) > 0 ? r2 / (r2 + a2) : NaN);
    }
    return { kmo: (sumR2 + sumA2) > 0 ? sumR2 / (sumR2 + sumA2) : NaN, msa: msa };
  }

  function loadingsFromEigen(eig, k) {
    var p = eig.eigenvectors.length;
    var kk = Math.min(k, p);
    var L = [];
    for (var r = 0; r < p; r++) {
      var row = [];
      for (var f = 0; f < kk; f++) {
        row.push(eig.eigenvectors[r][f] * Math.sqrt(Math.max(0, eig.eigenvalues[f])));
      }
      L.push(row);
    }
    return L;
  }

  function smc(R) {
    var Q = invertMatrix(R);
    return R.map(function (_, i) {
      if (!Q || !isFinite(Q[i][i]) || Q[i][i] <= 1e-8) return 0.4;
      return Math.min(0.95, Math.max(0.05, 1 - 1 / Q[i][i]));
    });
  }

  function pafEigen(R, k) {
    var h = smc(R);
    var eig = jacobiEigen(R);
    for (var iter = 0; iter < 25; iter++) {
      var Rp = R.map(function (row, i) {
        return row.map(function (v, j) { return i === j ? h[i] : v; });
      });
      eig = jacobiEigen(Rp);
      var next = [];
      var kk = Math.min(k, eig.eigenvalues.length);
      var maxDiff = 0;
      for (var r = 0; r < R.length; r++) {
        var s = 0;
        for (var f = 0; f < kk; f++) {
          var lam = Math.sqrt(Math.max(0, eig.eigenvalues[f]));
          var load = eig.eigenvectors[r][f] * lam;
          s += load * load;
        }
        s = Math.min(0.995, Math.max(0.02, s));
        maxDiff = Math.max(maxDiff, Math.abs(s - h[r]));
        next.push(s);
      }
      h = next;
      if (maxDiff < 1e-4) break;
    }
    return { eig: eig, initial: smc(R) };
  }

  function varimaxRotate(loadings, maxIter, tol) {
    maxIter = maxIter || 40;
    tol = tol || 1e-6;
    var p = loadings.length;
    var m = p && loadings[0] ? loadings[0].length : 0;
    var L = loadings.map(function (r) { return r.slice(); });
    if (m < 2) return { loadings: L, rot: identity(Math.max(1, m)) };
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
      return row.map(function (v) {
        return Math.sign(v || 0) * Math.pow(Math.abs(v || 0), power);
      });
    });
    var gram = matMul(Lt, L);
    var invG = invertMatrix(gram);
    if (!invG) return { loadings: L, phi: identity(m) };
    var P = matMul(matMul(invG, Lt), target);
    var pattern = matMul(L, P);
    var phiRaw = invertMatrix(matMul(transpose(P), P));
    if (!phiRaw) phiRaw = identity(m);
    return { loadings: pattern, phi: symmetrize(phiRaw) };
  }

  function symmetrize(S) {
    var C = S.map(function (row) { return row.slice(); });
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
    for (var i = 0; i < k; i++) d.push(Math.sqrt(Math.max(1e-12, S[i][i])));
    var C = [];
    for (var i2 = 0; i2 < k; i2++) {
      var row = [];
      for (var j = 0; j < k; j++) {
        var v = S[i2][j] / (d[i2] * d[j]);
        if (!isFinite(v)) v = i2 === j ? 1 : 0;
        row.push(Math.max(-0.999, Math.min(0.999, v)));
      }
      row[i2] = 1;
      C.push(row);
    }
    for (var a = 0; a < k; a++) {
      for (var b = a + 1; b < k; b++) {
        var m = (C[a][b] + C[b][a]) / 2;
        C[a][b] = m;
        C[b][a] = m;
      }
    }
    return C;
  }

  function rotate(loadings, method) {
    var key = String(method || "Varimax").toLowerCase();
    var m = loadings.length && loadings[0] ? loadings[0].length : 0;
    if (key === "none" || key === "unrotated" || m < 2) {
      return { loadings: loadings.map(function (r) { return r.slice(); }), phi: identity(Math.max(1, m)), oblique: false };
    }
    if (key === "promax") {
      var pro = promaxRotate(loadings, 4);
      return { loadings: pro.loadings, phi: pro.phi, oblique: true };
    }
    if (key === "oblimin") {
      var obl = promaxRotate(loadings, 2);
      return { loadings: obl.loadings, phi: obl.phi, oblique: true };
    }
    var vx = varimaxRotate(loadings);
    return { loadings: vx.loadings, phi: identity(m), oblique: false };
  }

  function communality(row, phi, oblique) {
    if (!row || !row.length) return 0;
    if (!oblique) {
      return row.reduce(function (a, b) { return a + b * b; }, 0);
    }
    var h = 0;
    for (var i = 0; i < row.length; i++) {
      for (var j = 0; j < row.length; j++) h += row[i] * ((phi[i] && phi[i][j]) || 0) * row[j];
    }
    return h;
  }

  function reproduce(L, phi, oblique) {
    var p = L.length;
    var k = L[0].length;
    var hat = [];
    var use = L;
    if (oblique) use = matMul(L, phi);
    for (var i = 0; i < p; i++) {
      var row = [];
      for (var j = 0; j < p; j++) {
        var s = 0;
        for (var f = 0; f < k; f++) s += use[i][f] * L[j][f];
        row.push(s);
      }
      hat.push(row);
    }
    return hat;
  }

  function fitIndices(R, hat, n, k) {
    var p = R.length;
    var f = 0;
    var f0 = 0;
    var pairs = 0;
    for (var i = 0; i < p; i++) {
      for (var j = i + 1; j < p; j++) {
        var e = R[i][j] - hat[i][j];
        f += e * e;
        f0 += R[i][j] * R[i][j];
        pairs++;
      }
    }
    var df = ((p - k) * (p - k) - (p + k)) / 2;
    var df0 = p * (p - 1) / 2;
    var chi2 = Math.max(0, (n - 1) * f);
    var chi20 = Math.max(0, (n - 1) * f0);
    var rmsea = NaN;
    var tli = NaN;
    if (df > 0 && n > 1) {
      rmsea = Math.sqrt(Math.max(0, (chi2 - df) / (df * (n - 1))));
      var a = df0 > 0 ? chi20 / df0 : NaN;
      var b = chi2 / df;
      if (isFinite(a) && a !== 1) tli = (a - b) / (a - 1);
      if (isFinite(tli)) tli = Math.max(-1, Math.min(1, tli));
    }
    return {
      rmsr: pairs ? Math.sqrt(f / pairs) : NaN,
      rmsea: rmsea,
      tli: tli,
      chi2: chi2,
      df: df
    };
  }

  function cronbachAlpha(R) {
    var k = R.length;
    if (k < 2) return NaN;
    var sum = 0;
    for (var i = 0; i < k; i++) {
      for (var j = 0; j < k; j++) sum += R[i][j];
    }
    if (!(sum > 0)) return NaN;
    return (k / (k - 1)) * (1 - k / sum);
  }

  function mcdonaldOmega(absLoadings) {
    if (!absLoadings || absLoadings.length < 2) return NaN;
    var sumL = 0;
    var sumU = 0;
    absLoadings.forEach(function (l) {
      sumL += l;
      sumU += Math.max(0, 1 - l * l);
    });
    var num = sumL * sumL;
    return num + sumU > 0 ? num / (num + sumU) : NaN;
  }

  function subsetR(R, indexes) {
    return indexes.map(function (i) {
      return indexes.map(function (j) { return R[i][j]; });
    });
  }

  function invSqrtSym(A) {
    var eig = jacobiEigen(A);
    var k = A.length;
    var V = eig.eigenvectors;
    var scales = eig.eigenvalues.map(function (v) { return 1 / Math.sqrt(Math.max(v, 1e-8)); });
    var Vt = transpose(V);
    var scaled = Vt.map(function (row, i) { return row.map(function (v) { return v * scales[i]; }); });
    return matMul(V, scaled);
  }

  function factorScores(Z, R, L, uniqueness, method) {
    if (!Z || !Z.length || !L.length) return null;
    var key = String(method || "Regression").toLowerCase();
    var UinvL = L.map(function (row, i) {
      var u = Math.max(0.05, uniqueness[i] || 0.05);
      return row.map(function (v) { return v / u; });
    });
    var W;
    if (key.indexOf("bartlett") >= 0) {
      var g = matMul(transpose(L), UinvL);
      var invG = invertMatrix(g);
      if (!invG) return null;
      W = matMul(UinvL, invG);
    } else if (key.indexOf("anderson") >= 0 || key.indexOf("rubin") >= 0) {
      /* Anderson–Rubin: Z U^{-1} L (L' U^{-1} R U^{-1} L)^{-1/2} */
      var M = matMul(transpose(UinvL), matMul(R, UinvL));
      W = matMul(UinvL, invSqrtSym(M));
    } else {
      var invR = invertMatrix(R);
      if (!invR) return null;
      W = matMul(invR, L);
    }
    return matMul(Z, W);
  }

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function gaussian(rng) {
    var u1 = Math.max(1e-12, rng());
    var u2 = rng();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }

  function parallel95(n, p, opts) {
    opts = opts || {};
    if (!(p >= 1) || !(n >= 3)) return [];
    var reps = opts.reps || (p > 18 ? 12 : 20);
    var nUse = Math.min(Math.max(12, n), opts.maxN || 140);
    var rng = mulberry32(opts.seed || ((n * 131 + p * 17) >>> 0));
    var cols = [];
    for (var k = 0; k < p; k++) cols.push([]);
    for (var r = 0; r < reps; r++) {
      var X = [];
      for (var i = 0; i < nUse; i++) {
        var row = [];
        for (var j = 0; j < p; j++) row.push(gaussian(rng));
        X.push(row);
      }
      var pack = correlationMatrix(X);
      var ev = jacobiEigen(pack.R, 36).eigenvalues;
      for (var c = 0; c < p; c++) cols[c].push(ev[c]);
    }
    return cols.map(function (arr) {
      arr.sort(function (a, b) { return a - b; });
      var idx = Math.min(arr.length - 1, Math.max(0, Math.ceil(0.95 * arr.length) - 1));
      return arr[idx];
    });
  }

  function isSharedVariance(method) {
    return /paf|principal axis|maximum likelihood|\bml\b/i.test(String(method || ""));
  }

  function analyze(input) {
    input = input || {};
    var labels = (input.labels || []).slice();
    var rows = input.rows || null;
    var R = input.R ? cloneMatrix(input.R) : null;
    var Z = null;
    if (rows && rows.length >= 3 && labels.length >= 2) {
      var pack = correlationMatrix(rows);
      R = pack.R;
      Z = pack.Z;
    }
    if (!R || R.length < 2 || R.length !== labels.length) return null;
    var n = input.nCases || (rows ? rows.length : 0);
    if (!(n > R.length)) n = Math.max(n, R.length + 5);
    var method = input.method || "PCA";
    var p = R.length;
    var pca = jacobiEigen(R);
    var shared = isSharedVariance(method);
    var extracted = shared ? pafEigen(R, Math.max(1, Math.min(p, Math.round(input.k || 1)))) : { eig: pca, initial: R.map(function () { return 1; }) };
    var eig = extracted.eig;
    var positive = eig.eigenvalues.filter(function (v) { return v > 1e-4; }).length;
    var k = Math.max(1, Math.min(Math.round(input.k || 1), Math.max(1, positive), p));
    var raw = loadingsFromEigen(eig, k);
    var rot = rotate(raw, input.rotation || "Varimax");
    var L = rot.loadings;
    var phi = rot.phi;
    var oblique = !!rot.oblique;
    var comm = labels.map(function (name, i) {
      var h2 = communality(L[i], phi, oblique);
      h2 = Math.max(0, h2);
      return {
        variable: name,
        initial: extracted.initial[i],
        extracted: h2,
        uniqueness: Math.max(0, 1 - h2)
      };
    });
    var hat = reproduce(L, phi, oblique);
    var fit = fitIndices(R, hat, n, k);
    var kmo = kmoAndMsa(R);
    var bart = bartlett(R, n);
    var total = pca.eigenvalues.reduce(function (a, b) { return a + Math.max(0, b); }, 0) || 1;
    var cumulative = 0;
    var eigenTable = pca.eigenvalues.map(function (val, i) {
      var vp = (Math.max(0, val) / total) * 100;
      cumulative += vp;
      return { component: i + 1, eigenvalue: val, variancePct: vp, cumulativePct: cumulative };
    });
    var assignments = [];
    for (var f = 0; f < k; f++) assignments.push([]);
    var crossCount = 0;
    L.forEach(function (row, i) {
      var best = 0;
      var bestAbs = -1;
      var above = 0;
      row.forEach(function (v, fi) {
        var abs = Math.abs(v);
        if (abs > 0.30) above++;
        if (abs > bestAbs) { bestAbs = abs; best = fi; }
      });
      if (above > 1) crossCount++;
      if (bestAbs >= 0.30) assignments[best].push(i);
    });
    var reliability = assignments.map(function (idxs, fi) {
      var sub = subsetR(R, idxs);
      var loads = idxs.map(function (i) { return Math.abs(L[i][fi]); });
      return {
        factor: fi,
        items: idxs.map(function (i) { return labels[i]; }),
        alpha: cronbachAlpha(sub),
        omega: mcdonaldOmega(loads)
      };
    });
    var phiCorr = asCorrelation(phi);
    var phiMax = 0;
    for (var a = 0; a < phiCorr.length; a++) {
      for (var b = 0; b < phiCorr.length; b++) {
        if (a !== b) phiMax = Math.max(phiMax, Math.abs(phiCorr[a][b] || 0));
      }
    }
    var uniqueness = comm.map(function (c) { return c.uniqueness; });
    var scores = Z ? factorScores(Z, R, L, uniqueness, input.scoreMethod || "Regression") : null;
    var meanComm = comm.reduce(function (a, c) { return a + c.extracted; }, 0) / comm.length;
    var heywoodVars = comm.filter(function (c) { return c.extracted >= 0.999; }).map(function (c) { return c.variable; });
    return {
      labels: labels,
      R: R,
      n: n,
      k: k,
      method: method,
      sharedVariance: shared,
      rotation: input.rotation || "Varimax",
      oblique: oblique,
      eigenvalues: pca.eigenvalues,
      eigenTable: eigenTable,
      varianceRetained: eigenTable[k - 1] ? eigenTable[k - 1].cumulativePct : 0,
      loadings: L,
      phi: phiCorr,
      phiModel: phi,
      phiMax: phiMax,
      communalities: comm,
      meanCommunality: meanComm,
      kmo: kmo.kmo,
      msa: kmo.msa,
      bartlettChi2: bart.chi2,
      bartlettDf: bart.df,
      bartlettP: bart.p,
      fit: fit,
      reliability: reliability,
      crossCount: crossCount,
      scores: scores,
      scoreMethod: input.scoreMethod || "Regression",
      diagnostics: {
        rmsr: fit.rmsr,
        fitIndex: isFinite(fit.tli) ? Math.max(0, fit.tli) : Math.max(0, 1 - (fit.rmsr || 0)),
        heywoodCases: heywoodVars.length,
        heywoodVariables: heywoodVars,
        meanCommunality: meanComm,
        communalities: comm,
        rmsea: fit.rmsea,
        tli: fit.tli
      }
    };
  }

  function columnCongruence(a, b) {
    var dot = 0;
    var na = 0;
    var nb = 0;
    var n = Math.min(a.length, b.length);
    for (var i = 0; i < n; i++) {
      dot += a[i] * b[i];
      na += a[i] * a[i];
      nb += b[i] * b[i];
    }
    var den = Math.sqrt(na * nb);
    return den ? dot / den : 0;
  }

  function alignLoadings(reference, candidate) {
    var rows = candidate && candidate.length ? candidate.length : 0;
    var k = reference && reference[0] ? reference[0].length : 0;
    var ck = candidate && candidate[0] ? candidate[0].length : 0;
    if (!rows || !k || k !== ck || (reference && reference.length !== rows)) {
      return { loadings: candidate || [], order: null, signs: null, meanCongruence: NaN };
    }
    var refCols = [];
    var candCols = [];
    for (var f = 0; f < k; f++) {
      refCols.push([]);
      candCols.push([]);
      for (var r = 0; r < rows; r++) {
        refCols[f].push(Number(reference[r][f]) || 0);
        candCols[f].push(Number(candidate[r][f]) || 0);
      }
    }
    var orders = [];
    if (k <= 6) {
      var used = [];
      var prefix = [];
      (function walk() {
        if (prefix.length === k) { orders.push(prefix.slice()); return; }
        for (var i = 0; i < k; i++) {
          if (used[i]) continue;
          used[i] = true;
          prefix.push(i);
          walk();
          prefix.pop();
          used[i] = false;
        }
      })();
    } else {
      var taken = {};
      var greedy = [];
      for (var refIndex = 0; refIndex < k; refIndex++) {
        var bestIndex = 0;
        var bestAbs = -1;
        for (var candIndex = 0; candIndex < k; candIndex++) {
          if (taken[candIndex]) continue;
          var abs = Math.abs(columnCongruence(refCols[refIndex], candCols[candIndex]));
          if (abs > bestAbs) { bestAbs = abs; bestIndex = candIndex; }
        }
        taken[bestIndex] = true;
        greedy.push(bestIndex);
      }
      orders.push(greedy);
    }
    var best = null;
    orders.forEach(function (order) {
      var score = 0;
      var signs = [];
      for (var col = 0; col < k; col++) {
        var congruence = columnCongruence(refCols[col], candCols[order[col]]);
        score += Math.abs(congruence);
        signs.push(congruence < 0 ? -1 : 1);
      }
      if (!best || score > best.score) best = { score: score, order: order.slice(), signs: signs };
    });
    var loadings = [];
    for (var rowIndex = 0; rowIndex < rows; rowIndex++) {
      var aligned = [];
      for (var factor = 0; factor < k; factor++) {
        aligned.push((Number(candidate[rowIndex][best.order[factor]]) || 0) * best.signs[factor]);
      }
      loadings.push(aligned);
    }
    return {
      loadings: loadings,
      order: best.order,
      signs: best.signs,
      meanCongruence: best.score / k
    };
  }

  return {
    analyze: analyze,
    alignLoadings: alignLoadings,
    reproduce: reproduce,
    parallel95: parallel95,
    chi2sf: chi2sf,
    cronbachAlpha: cronbachAlpha,
    mcdonaldOmega: mcdonaldOmega,
    jacobiEigen: jacobiEigen,
    correlationMatrix: correlationMatrix,
    bartlett: bartlett,
    determinant: determinant,
    isSharedVariance: isSharedVariance
  };
})();
if (typeof window !== "undefined") window.FactorSandbox = FactorSandbox;
