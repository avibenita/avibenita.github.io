const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const code = fs.readFileSync(path.join(__dirname, "factor-sandbox.js"), "utf8");
const context = { window: {}, console: console };
vm.runInNewContext(code, context);
const S = context.window.FactorSandbox;

function approx(a, b, tol) {
  assert.ok(Math.abs(a - b) <= tol, a + " !~ " + b + " (tol " + tol + ")");
}

const R2 = [[1, 0.8], [0.8, 1]];
approx(S.cronbachAlpha(R2), 0.8889, 0.01);
approx(S.chi2sf(3.84, 1), 0.05, 0.02);

function rng(seed) {
  return function () {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function gauss(rand) {
  const u1 = Math.max(1e-12, rand());
  const u2 = rand();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

const rand = rng(7);
const rows = [];
for (let i = 0; i < 80; i++) {
  const f1 = gauss(rand);
  const f2 = gauss(rand);
  const noise = () => gauss(rand) * 0.45;
  rows.push([
    f1 + noise(), f1 * 0.9 + noise(), f1 * 0.8 + noise(),
    f2 + noise(), f2 * 0.85 + noise(), f2 * 0.7 + noise()
  ]);
}
const labels = ["A1", "A2", "A3", "B1", "B2", "B3"];

const pca = S.analyze({
  labels, rows, k: 2, rotation: "Varimax", method: "PCA", scoreMethod: "Regression", nCases: rows.length
});
assert.ok(pca);
assert.strictEqual(pca.k, 2);
assert.ok(pca.eigenvalues[0] >= pca.eigenvalues[1]);
assert.ok(pca.varianceRetained > 50 && pca.varianceRetained < 100);
assert.ok(pca.kmo > 0.5);
assert.ok(pca.bartlettP < 0.05);
assert.strictEqual(pca.scores.length, 80);
assert.strictEqual(pca.scores[0].length, 2);
const mean0 = pca.scores.reduce((a, r) => a + r[0], 0) / 80;
assert.ok(Math.abs(mean0) < 0.25);

const ml = S.analyze({
  labels, rows, k: 2, rotation: "Promax", method: "ML", scoreMethod: "Bartlett", nCases: rows.length
});
assert.ok(ml.oblique);
assert.ok(ml.sharedVariance);
assert.ok(isFinite(ml.fit.rmsea));
assert.ok(isFinite(ml.fit.tli));
assert.ok(ml.phi.length === 2 && ml.phi[0][0] === 1);
assert.ok(ml.reliability.some((f) => isFinite(f.alpha) && f.alpha > 0.5));
assert.ok(ml.reliability.some((f) => isFinite(f.omega)));

const ar = S.analyze({
  labels, rows, k: 2, rotation: "None", method: "PCA", scoreMethod: "Anderson-Rubin", nCases: rows.length
});
assert.strictEqual(ar.scores.length, 80);

const para = S.parallel95(40, 4, { reps: 6, maxN: 40, seed: 3 });
assert.strictEqual(para.length, 4);
assert.ok(para[0] > para[3]);
assert.ok(para.every((v) => v > 0));

const one = S.analyze({ labels, rows, k: 1, rotation: "Varimax", method: "PAF", nCases: rows.length });
assert.ok(one.varianceRetained < pca.varianceRetained);

const ref = [
  [0.90, 0.10],
  [0.80, 0.20],
  [0.10, 0.90],
  [0.20, 0.85]
];
const swapped = [
  [-0.10, 0.90],
  [-0.20, 0.80],
  [-0.90, 0.10],
  [-0.85, 0.20]
];
const aligned = S.alignLoadings(ref, swapped);
assert.strictEqual(Array.from(aligned.order).join(","), "1,0");
assert.strictEqual(Array.from(aligned.signs).join(","), "1,-1");
aligned.loadings.forEach((row, i) => {
  row.forEach((value, j) => approx(value, ref[i][j], 1e-12));
});
approx(aligned.meanCongruence, 1, 1e-12);

const same = S.alignLoadings(ref, ref);
assert.strictEqual(Array.from(same.order).join(","), "0,1");
assert.strictEqual(Array.from(same.signs).join(","), "1,1");

const flipped = S.alignLoadings([[0.5], [0.4]], [[-0.5], [-0.4]]);
assert.strictEqual(Array.from(flipped.signs).join(","), "-1");
approx(flipped.loadings[0][0], 0.5, 1e-12);

const mismatch = S.alignLoadings([[0.2, 0.3]], [[0.4]]);
assert.strictEqual(mismatch.order, null);
assert.ok(!isFinite(mismatch.meanCongruence));

const pattern = [[0.8, 0.1], [0.2, 0.7], [0.6, 0.3]];
const phi = [[1, 0.4], [0.4, 1]];
const hat = S.reproduce(pattern, phi, true);
const ll = S.reproduce(pattern, phi, false);
assert.ok(Math.abs(hat[0][1] - ll[0][1]) > 0.01, "oblique reproduction uses phi");
let manual = 0;
for (let g = 0; g < 2; g++) {
  for (let h = 0; h < 2; h++) manual += pattern[0][g] * phi[g][h] * pattern[1][h];
}
approx(hat[0][1], manual, 1e-12);
approx(hat[1][0], manual, 1e-12);
let sumsq = 0;
let pairs = 0;
for (let i = 0; i < pca.R.length; i++) {
  for (let j = i + 1; j < pca.R.length; j++) {
    const e = pca.R[i][j] - S.reproduce(pca.loadings, pca.phi, pca.oblique)[i][j];
    sumsq += e * e;
    pairs++;
  }
}
approx(Math.sqrt(sumsq / pairs), pca.fit.rmsr, 1e-12);

console.log("factor-sandbox tests passed");
console.log("PCA variance", pca.varianceRetained.toFixed(1), "KMO", pca.kmo.toFixed(3), "Bartlett p", pca.bartlettP.toExponential(2));
console.log("ML RMSEA", ml.fit.rmsea.toFixed(3), "TLI", ml.fit.tli.toFixed(3), "phi", ml.phi[0][1].toFixed(3));
