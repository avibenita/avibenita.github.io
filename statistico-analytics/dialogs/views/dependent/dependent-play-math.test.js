const test = require("node:test");
const assert = require("node:assert/strict");
const M = require("./dependent-play-math.js");

test("F and chi-square tails match common critical values", function () {
  assert.ok(Math.abs(M.fUpperTail(5.143253, 2, 6) - 0.05) < 0.0015);
  assert.ok(Math.abs(M.chiSquareUpper(5.991, 2) - 0.05) < 0.002);
  assert.equal(M.fUpperTail(0, 2, 6), 1);
  assert.equal(M.fUpperTail(Infinity, 2, 6), 0);
});

test("Helmert contrasts are orthonormal", function () {
  var C = M.helmert(4);
  for (var a = 0; a < 3; a++) {
    for (var b = 0; b < 3; b++) {
      var dot = 0;
      for (var i = 0; i < 4; i++) dot += C[i][a] * C[i][b];
      assert.ok(Math.abs(dot - (a === b ? 1 : 0)) < 1e-10);
    }
  }
});

test("repeated-measures ANOVA partitions the sums of squares", function () {
  var rows = [
    [1, 2, 3],
    [2, 3, 4],
    [1, 1, 2],
    [3, 4, 5]
  ];
  var a = M.rmAnova(rows);
  assert.equal(a.n, 4);
  assert.equal(a.k, 3);
  assert.equal(a.dfTime, 2);
  assert.equal(a.dfSubjects, 3);
  assert.equal(a.dfError, 6);
  assert.ok(Math.abs(a.ssTime + a.ssSubjects + a.ssError - a.ssTotal) < 1e-8);
  assert.ok(Math.abs(a.F - a.msTime / a.msError) < 1e-8);
  assert.ok(Math.abs(a.partialEta - a.ssTime / (a.ssTime + a.ssError)) < 1e-8);
  assert.ok(Math.abs(a.p - M.fUpperTail(a.F, a.dfTime, a.dfError)) < 1e-10);
  assert.ok(a.F > 1);
});

test("holding out an extreme subject changes F", function () {
  var rows = [];
  for (var i = 0; i < 12; i++) rows.push([10 + i, 11 + i, 10.5 + i]);
  rows.push([10, 80, 11]);
  var full = M.rmAnova(rows);
  var held = M.rmAnova(rows.slice(0, 12));
  assert.equal(held.n, full.n - 1);
  assert.ok(held.F > full.F);
  assert.ok(held.p < full.p);
  assert.ok(full.occasionMeans[1] - held.occasionMeans[1] > 1);
});

test("compound symmetry gives Mauchly W of 1 and epsilon of 1", function () {
  var S = [
    [4, 1.5, 1.5],
    [1.5, 4, 1.5],
    [1.5, 1.5, 4]
  ];
  var s = M.sphericityFromCovariance(S, 30);
  assert.ok(Math.abs(s.W - 1) < 1e-8);
  assert.ok(Math.abs(s.epsilonGG - 1) < 1e-8);
  assert.ok(Math.abs(s.epsilonHF - 1) < 1e-8);
  assert.equal(s.met, true);
});

test("a singular contrast covariance drives epsilon to the lower bound", function () {
  var S = [
    [1, 1, 1],
    [1, 1, 1],
    [1, 1, 1]
  ];
  var s = M.sphericityFromCovariance(S, 20);
  assert.ok(s.epsilonGG <= 0.5 + 1e-8);
});

test("perfect rank agreement gives Kendall W of 1", function () {
  var rows = [
    [1, 2, 3],
    [1, 2, 3],
    [2, 3, 4]
  ];
  var f = M.friedman(rows);
  assert.ok(Math.abs(f.chi2 - 6) < 1e-8);
  assert.ok(Math.abs(f.kendallW - 1) < 1e-8);
  assert.equal(f.df, 2);
});

test("code preview follows the post-hoc method and adjustment", function () {
  var paired = M.codePreview({
    columns: ["Item_1", "Item_2", "Item_3"],
    framework: "parametric",
    posthoc: "paired",
    correction: "bonferroni",
    alpha: 0.05
  });
  assert.match(paired.python, /Item_1/);
  assert.match(paired.python, /padjust="bonf"/);
  assert.match(paired.python, /AnovaRM/);
  assert.match(paired.r, /adjust = "bonferroni"/);
  assert.match(paired.r, /aov_ez/);

  var ranks = M.codePreview({
    columns: ["Item_1", "Item_2", "Item_3"],
    framework: "nonparametric",
    posthoc: "wilcoxon",
    correction: "holm"
  });
  assert.match(ranks.python, /friedman/);
  assert.match(ranks.python, /parametric=False/);
  assert.match(ranks.r, /pairwise.wilcox.test/);
});

test("plain-English readings use the actual occasion names", function () {
  var rows = [
    [1, 2, 4],
    [1, 3, 4],
    [2, 2, 5],
    [0, 1, 3],
    [2, 3, 6]
  ];
  var fit = M.analyze(rows);
  var text = M.explain("eta", { fit: fit, names: ["Item_1", "Item_2", "Item_3"], alpha: 0.05 }).body;
  assert.match(text, /Item_1, Item_2, and Item_3/);
  assert.match(text, /Partial η²/);
  var mauchly = M.explain("mauchly", { fit: fit, names: ["Item_1", "Item_2", "Item_3"], alpha: 0.05 }).body;
  assert.match(mauchly, /Mauchly's W/);
  var apa = M.apaParagraph(fit, { columns: ["Item_1", "Item_2", "Item_3"], alpha: 0.05, gg: true });
  assert.match(apa, /Greenhouse–Geisser/);
  assert.match(apa, /Item_1, Item_2, and Item_3/);
});
