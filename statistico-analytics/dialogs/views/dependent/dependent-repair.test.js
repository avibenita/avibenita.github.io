/** @jest-environment node */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const D = require("./dependent-distributions.js");
const M = require("./dependent-play-math.js");

const panelPath = path.join(__dirname, "../../../taskpane/dependent/dependent-input-panel.js");
const sandbox = {
  console: { log() {}, warn() {}, error() {} },
  Math, Number, Array, Object, JSON, isFinite, parseFloat, parseInt,
  StatisticoDependentDist: D
};
sandbox.window = sandbox;
sandbox.document = { getElementById() { return null; }, addEventListener() {} };
sandbox.Office = { context: { ui: {} } };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(panelPath, "utf8"), sandbox);

function close(actual, expected, tol) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tol || 5e-8 + 1e-7 * Math.abs(expected));
}

describe("paired/repeated repair contracts", () => {
  test("ties Friedman matches the tie-corrected reference", () => {
    const rows = [
      [1, 1, 2], [2, 1, 2], [2, 3, 3], [4, 2, 4],
      [4, 4, 3], [5, 3, 5], [3, 4, 4], [6, 4, 5]
    ];
    const f = D.friedman(rows, ["A", "B", "C"]);
    close(f.chiSquare, 2.48, 1e-12);
    expect(f.df).toBe(2);
    close(f.p, 0.289384217939051, 1e-10);
    close(f.kendallW, 0.155, 1e-12);
    const perm = D.friedman(rows.map((r) => [r[2], r[0], r[1]]), ["C", "A", "B"]);
    close(perm.chiSquare, f.chiSquare, 1e-12);
  });

  test("all-tied Friedman inference is unavailable", () => {
    const rows = Array.from({ length: 8 }, () => [2, 2, 2]);
    const f = D.friedman(rows);
    expect(f.available).toBe(false);
    expect(Number.isNaN(f.p)).toBe(true);
  });

  test("Wilcoxon uses tie-corrected asymptotic tails and preserves V = 0", () => {
    const sleepA = [0.7, -1.6, -0.2, -1.2, -0.1, 3.4, 3.7, 0.8, 0.0, 2.0];
    const sleepB = [1.9, 0.8, 1.1, 0.1, -0.1, 4.4, 5.5, 1.6, 4.6, 3.4];
    const w = sandbox.computeWilcoxon(sleepA, sleepB, "two-sided");
    expect(w.w).toBe(0);
    expect(w.n).toBe(9);
    const ties = sandbox.computeWilcoxon([1, 2, 2, 3, 3, 4, 5], [2, 2, 3, 3, 4, 4, 4], "two-sided");
    expect(ties.n).toBeGreaterThan(0);
    expect(Number.isFinite(ties.z)).toBe(true);
  });

  test("sign test keeps tiny two-sided tails", () => {
    const a = Array(100).fill(1);
    const b = Array(100).fill(0);
    const s = sandbox.computeSignTest(a, b, "two-sided");
    expect(s.p).toBeGreaterThan(1e-31);
    expect(s.p).toBeLessThan(1e-29);
    const longA = Array(900).fill(1).concat(Array(300).fill(0));
    const longB = Array(1200).fill(0.5);
    const long = sandbox.computeSignTest(longA, longB, "two-sided");
    expect(long.p).toBeGreaterThan(0);
    expect(long.p).toBeLessThan(1e-68);
  });

  test("Conover and Nemenyi are rank procedures, not paired t", () => {
    const rows = [
      [16, 30.4, 34.8],
      [13.6, 27.3, 37.1],
      [16.2, 32.4, 32.4],
      [14.2, 24.1, 30.3],
      [15.1, 25.0, 31.2],
      [14.8, 26.4, 33.0]
    ];
    const names = ["T1", "T2", "T3"];
    const conover = sandbox.computeRMPostHocComparisons(rows, names, rows.length, 3, "nonparametric", "conover", "none");
    const nemenyi = sandbox.computeRMPostHocComparisons(rows, names, rows.length, 3, "nonparametric", "nemenyi", "none");
    const paired = sandbox.computeRMPostHocComparisons(rows, names, rows.length, 3, "parametric", "paired", "none");
    expect(conover.rows[0].statistic).not.toBeCloseTo(paired.rows[0].statistic, 3);
    expect(nemenyi.rows[0].statistic).not.toBeCloseTo(conover.rows[0].statistic, 3);
    expect(Number.isNaN(conover.rows[0].effectSize)).toBe(true);
    expect(Number.isNaN(nemenyi.rows[0].effectSize)).toBe(true);
    expect(conover.rows[0].estimate).not.toBe(conover.rows[0].statistic);
    expect(Number.isNaN(conover.rows[0].ciLower)).toBe(true);
    expect(Number.isNaN(nemenyi.rows[0].ciUpper)).toBe(true);
    const kplusHtml = fs.readFileSync(path.join(__dirname, "dependent-results-kplus.html"), "utf8");
    expect(kplusHtml).toContain("fmtOrNA(r.effectSize)");
    expect(kplusHtml).not.toContain("isFinite(r.effectSize) ? r.effectSize : r.estimate");
    const playJs = fs.readFileSync(path.join(__dirname, "dependent-play.js"), "utf8");
    expect(playJs).toContain('setText("resPrimaryTest", snap.test)');
  });

  test("blank cells stay missing for complete-case parsing", () => {
    expect(Number.isNaN(D.parseMissingValue(""))).toBe(true);
    expect(Number.isNaN(D.parseMissingValue("  "))).toBe(true);
    expect(D.parseMissingValue("1.5")).toBe(1.5);
    expect(sandbox.parseNum("")).toBeNaN();
  });

  test("scaled Play ANOVA keeps a positive tiny F tail", () => {
    global.StatisticoDependentDist = D;
    const rows = [];
    for (let i = 0; i < 12; i++) rows.push([10 + i, 12 + i, 15 + 0.5 * i]);
    const fit = M.analyze(rows);
    const scaled = M.analyze(rows.map((r) => r.map((v) => v * 1e-8)));
    expect(fit.anova.p).toBeGreaterThan(0);
    close(scaled.anova.F, fit.anova.F, 1e-6);
    expect(scaled.anova.p).toBeGreaterThan(0);
  });

  test("Mauchly second-order p uses the original occasion dimension", () => {
    const W = 0.12;
    const n = 12;
    const k = 7;
    const p = k - 1;
    const nu = n - 1;
    const factor = 1 - (2 * p * p + p + 2) / (6 * p * nu);
    const chi = -nu * factor * Math.log(W);
    const df = p * (p + 1) / 2 - 1;
    const w2 = (p + 2) * (p - 1) * (p - 2) * (2 * p * p * p + 6 * p * p + 3 * k + 2) / (288 * Math.pow(nu * p * factor, 2));
    const expected = D.chiSquareUpperTail(chi, df) + w2 * (D.chiSquareUpperTail(chi, df + 4) - D.chiSquareUpperTail(chi, df));
    close(D.mauchlyFromW(W, n, k).p, expected, 1e-15);
  });

  test("left-tail Wilcoxon probabilities stay positive", () => {
    const a = Array(1200).fill(0);
    const b = Array(900).fill(1).concat(Array(300).fill(-1));
    const w = D.wilcoxonSignedRank(a, b, "less");
    expect(w.p).toBeGreaterThan(0);
    expect(w.p).toBeLessThan(1e-60);
  });

  test("Mauchly second-order term vanishes at k = 3 and stays scale-aware", () => {
    const rows = [
      [1, 2, 4], [2, 2, 5], [1, 3, 4], [0, 1, 3], [2, 3, 6], [3, 4, 5]
    ];
    const m = D.mauchly(rows);
    const first = D.chiSquareUpperTail(m.chiSq, m.df);
    close(m.p, first, 1e-12);
    const scaled = D.mauchly(rows.map((r) => r.map((v) => v * 1e-8)));
    close(scaled.W, m.W, 1e-8);
  });

  test("all-zero paired differences have no t inference for any alternative", () => {
    const inputs = [
      [[1, 2, 3], [1, 2, 3]],
      [[5, 5, 5, 5], [5, 5, 5, 5]],
      [[0, 0, 0], [0, 0, 0]]
    ];
    ["two-sided", "less", "greater"].forEach((alt) => {
      inputs.forEach(([a, b]) => {
        const res = sandbox.computePairedT(a, b, alt, 0.95);
        expect(res.available).toBe(false);
        expect(res.diff).toBe(0);
        expect(res.df).toBe(a.length - 1);
        [res.t, res.p, res.ciLow, res.ciHigh].forEach((v) => expect(Number.isNaN(v)).toBe(true));
        expect(res.reason).toMatch(/All paired differences are 0/);

        const bundle = sandbox.buildDependentBundle(["A", "B"], a.map((v, i) => [v, b[i]]), {
          compareMode: "two-vars", groupA: "A", groupB: "B", hypothesis: alt, confidence: 0.95
        });
        expect(bundle.explore.completePairs).toBe(a.length);
        expect(bundle.results.meanDiff).toBe(0);
        expect(bundle.results.pairedAvailable).toBe(false);
        expect(bundle.results.pairedReason).toBe(res.reason);
        expect(Number.isNaN(bundle.results.pairedT)).toBe(true);
        expect(Number.isNaN(bundle.results.pairedP)).toBe(true);
        expect(Number.isNaN(bundle.results.ciLow)).toBe(true);
        expect(Number.isNaN(bundle.results.ciHigh)).toBe(true);
        expect(bundle.report.apaPaired).toMatch(/unavailable/);
        expect(bundle.report.apaPaired).toContain("n = " + a.length);
      });
    });
  });

  test("nonconstant differences with a zero mean keep a valid t of 0", () => {
    const expectedP = { "two-sided": 1, less: 0.5, greater: 0.5 };
    Object.keys(expectedP).forEach((alt) => {
      const res = sandbox.computePairedT([-1, 0, 1], [0, 0, 0], alt, 0.95);
      expect(res.available).toBe(true);
      expect(res.t).toBe(0);
      expect(res.df).toBe(2);
      expect(res.p).toBe(expectedP[alt]);
      close(res.ciLow, -2.4841377117503298, 1e-9);
      close(res.ciHigh, 2.4841377117503298, 1e-9);
    });
  });

  test("identical occasions leave pairwise t inference unavailable without erasing other pairs", () => {
    const names = ["A", "B", "C"];
    const same = [[1, 1, 1], [2, 2, 2], [4, 4, 4], [7, 7, 7]];
    const flat = Array.from({ length: 6 }, () => [3, 3, 3]);
    const mixed = [[1, 1, 3], [2, 2, 5], [4, 4, 4], [7, 7, 11], [3, 3, 6]];
    ["none", "holm", "bonferroni", "bh"].forEach((correction) => {
      [same, flat].forEach((rows) => {
        const post = sandbox.computeRMPostHocComparisons(rows, names, rows.length, 3, "parametric", "paired", correction);
        expect(post.rows).toHaveLength(3);
        post.rows.forEach((row) => {
          expect(row.available).toBe(false);
          expect(row.estimate).toBe(0);
          expect(row.reason).toMatch(/All paired differences are 0/);
          [row.statistic, row.rawP, row.adjP, row.ciLower, row.ciUpper, row.effectSize].forEach((v) => expect(Number.isNaN(v)).toBe(true));
        });
      });
      const post = sandbox.computeRMPostHocComparisons(mixed, names, mixed.length, 3, "parametric", "paired", correction);
      const ab = post.rows.find((row) => row.comparison === "A vs B");
      const others = post.rows.filter((row) => row !== ab);
      expect(ab.available).toBe(false);
      expect(Number.isNaN(ab.adjP)).toBe(true);
      const raw = others[0].rawP;
      expect(others[1].rawP).toBe(raw);
      const expected = correction === "none" || correction === "bh" ? raw : Math.min(1, raw * 2);
      others.forEach((row) => close(row.adjP, expected, 1e-12));
    });
    const adj = sandbox.holmAdjust([0.01, NaN, 0.04]);
    close(adj[0], 0.02, 1e-12);
    expect(Number.isNaN(adj[1])).toBe(true);
    close(adj[2], 0.04, 1e-12);
  });

  test("descriptive change intervals are unavailable for constant changes", () => {
    const desc = require("./dependent-descriptives.js");
    const zero = desc.describeChange([0, 0, 0]);
    expect(zero.n).toBe(3);
    expect(zero.mean).toBe(0);
    expect(Number.isNaN(zero.ciLow)).toBe(true);
    expect(Number.isNaN(zero.ciHigh)).toBe(true);
    const valid = desc.describeChange([-1, 0, 1]);
    close(valid.ciLow, -2.4841377117503298, 1e-6);
    close(valid.ciHigh, 2.4841377117503298, 1e-6);
  });

  test("Spearman and Kendall use tie-aware coefficients", () => {
    const x = [1, 2, 2, 3, 4, 5, 5, 6, 7, 8, 9, 10];
    const y = [2, 1, 3, 3, 5, 4, 6, 8, 7, 9, 11, 10];
    const sp = D.spearmanCorrelation(x, y);
    const kd = D.kendallCorrelation(x, y);
    expect(sp.r).toBeGreaterThan(0.8);
    expect(kd.method).toBe("kendall-tau-b");
    expect(Number.isFinite(kd.r)).toBe(true);
  });
});
