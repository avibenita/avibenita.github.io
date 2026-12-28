/** @jest-environment node */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const panelPath = path.join(__dirname, "../../../taskpane/dependent/dependent-input-panel.js");
const dist = require("./dependent-distributions.js");
const source = fs.readFileSync(panelPath, "utf8");
const sandbox = { console, Math, Number, Array, Object, JSON, isFinite, parseFloat, parseInt, StatisticoDependentDist: dist };
sandbox.window = sandbox;
sandbox.document = { getElementById() { return null; }, addEventListener() {} };
sandbox.Office = { context: { ui: {} } };
vm.createContext(sandbox);
vm.runInContext(source, sandbox);

function pairedFromDiffs(diffs, alt) {
  const a = diffs.map((d) => d);
  const b = diffs.map(() => 0);
  return sandbox.computePairedT(a, b, alt, 0.95);
}

describe("paired difference tails", () => {
  const diffs = [0, 1, 2];

  test("fixture t and tails match the published Student values", () => {
    const two = pairedFromDiffs(diffs, "two-sided");
    const less = pairedFromDiffs(diffs, "less");
    const greater = pairedFromDiffs(diffs, "greater");
    expect(two.df).toBe(2);
    expect(two.t).toBeCloseTo(Math.sqrt(3), 10);
    expect(two.p).toBeCloseTo(0.225403, 5);
    expect(less.p).toBeCloseTo(0.887298, 5);
    expect(greater.p).toBeCloseTo(0.112702, 5);
    expect(two.ciLow).toBeLessThan(two.diff);
    expect(two.ciHigh).toBeGreaterThan(two.diff);
    expect(less.ciLow).toBeCloseTo(two.ciLow, 10);
    expect(greater.ciHigh).toBeCloseTo(two.ciHigh, 10);
  });

  test("reversing the difference swaps the one-sided tails", () => {
    const forward = pairedFromDiffs(diffs, "greater");
    const reversed = pairedFromDiffs(diffs.map((d) => -d), "less");
    expect(reversed.t).toBeCloseTo(-forward.t, 10);
    expect(reversed.p).toBeCloseTo(forward.p, 10);
  });

  test("zero mean differences stay t = 0, while constant nonzero differences are unavailable", () => {
    const zero = pairedFromDiffs([0, 0, 0], "two-sided");
    expect(zero.t).toBe(0);
    expect(zero.p).toBe(1);
    const flat = pairedFromDiffs([1, 1, 1], "two-sided");
    expect(Number.isNaN(flat.t)).toBe(true);
    expect(Number.isNaN(flat.p)).toBe(true);
    expect(flat.diff).toBe(1);
    const one = sandbox.computePairedT([1], [0], "two-sided", 0.95);
    expect(one.df).toBe(0);
    expect(Number.isNaN(one.p)).toBe(true);
    expect(one.diff).toBe(1);
  });

  test("sign test excludes the zero and matches the binomial tails", () => {
    const a = [0, 1, 2];
    const b = [0, 0, 0];
    const two = sandbox.computeSignTest(a, b, "two-sided");
    const less = sandbox.computeSignTest(a, b, "less");
    const greater = sandbox.computeSignTest(a, b, "greater");
    expect(two.zero).toBe(1);
    expect(two.positive).toBe(2);
    expect(two.negative).toBe(0);
    expect(two.p).toBeCloseTo(0.5, 10);
    expect(less.p).toBeCloseTo(1, 10);
    expect(greater.p).toBeCloseTo(0.25, 10);
  });

  test("sign test with no nonzero differences is unavailable", () => {
    const sign = sandbox.computeSignTest([1, 2], [1, 2], "two-sided");
    expect(Number.isNaN(sign.p)).toBe(true);
  });

  test("incomplete pairs are omitted and a one-sided Wilcoxon tail is not half of the two-sided p", () => {
    const paired = sandbox.computePairedT([0, 1, NaN, 2], [0, 0, 4, 0], "two-sided", 0.95);
    expect(paired.df).toBe(2);
    const two = sandbox.computeWilcoxon([1, 2, 2, 3, 3, 4], [3, 4, 5, 6, 6, 7], "two-sided");
    const greater = sandbox.computeWilcoxon([1, 2, 2, 3, 3, 4], [3, 4, 5, 6, 6, 7], "greater");
    expect(greater.p).toBeGreaterThan(0.5);
    expect(greater.p).not.toBeCloseTo(two.p / 2, 8);
    expect(greater.n).toBe(6);
  });

  test("Holm uses unrounded probabilities", () => {
    const adj = sandbox.holmAdjust([0.000002, 0.00001, 0.04]);
    expect(adj[0]).toBeCloseTo(0.000006, 12);
    expect(adj[1]).toBeCloseTo(0.00002, 12);
    expect(adj[2]).toBeCloseTo(0.04, 12);
  });

  test("repeated-measures pairwise p is the Student tail, not a 0.001 floor", () => {
    const cases = [];
    for (let i = 0; i < 36; i++) cases.push([10 + (i % 7), 14 + (i % 5) * 0.4, 17 + (i % 6) * 0.3]);
    const posthoc = sandbox.computeRMPostHocComparisons(cases, ["baseline", "week_4", "week_8"], 36, 3, "parametric", "paired", "holm");
    const row = posthoc.rows[0];
    expect(row.rawP).toBeLessThan(0.001);
    expect(row.rawP).not.toBeCloseTo(0.001, 6);
    const holm = sandbox.holmAdjust(posthoc.rows.map((r) => r.rawP));
    expect(row.adjP).toBeCloseTo(holm[0], 12);
  });
});
