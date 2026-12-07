/** @jest-environment node */
const stability = require("./cluster-stability.js");

describe("K-means solution agreement", () => {
  test("identical labels have adjusted Rand 1", () => {
    const labels = [0, 0, 0, 1, 1, 1];
    expect(stability.adjustedRand(labels, labels)).toBeCloseTo(1, 10);
  });

  test("a label permutation still has adjusted Rand 1", () => {
    const a = [0, 0, 0, 1, 1, 1, 2, 2];
    const b = [2, 2, 2, 0, 0, 0, 1, 1];
    expect(stability.adjustedRand(a, b)).toBeCloseTo(1, 10);
    const cmp = stability.compareSolutions(
      { ids: [1, 2, 3, 4, 5, 6, 7, 8], labels: a },
      { ids: [1, 2, 3, 4, 5, 6, 7, 8], labels: b }
    );
    expect(cmp.ari).toBeCloseTo(1, 10);
    expect(cmp.reassigned).toBe(0);
    expect(cmp.unchanged).toBe(8);
    expect(cmp.labelMatched).toBe(true);
  });

  test("a known partial overlap matches the Hubert–Arabie value", () => {
    const a = [0, 0, 0, 1, 1, 1];
    const b = [0, 0, 1, 1, 2, 2];
    expect(stability.adjustedRand(a, b)).toBeCloseTo(0.8 / 3.3, 10);
  });

  test("adjusted Rand is undefined when both partitions are a single cluster", () => {
    expect(stability.adjustedRand([0, 0, 0, 0], [1, 1, 1, 1])).toBeNull();
  });

  test("empty, singleton, and unequal inputs do not invent an index", () => {
    expect(stability.adjustedRand([], [])).toBeNull();
    expect(stability.adjustedRand([0], [0])).toBeNull();
    expect(stability.adjustedRand([0, 1], [0])).toBeNull();
    expect(stability.compareSolutions({ ids: [], labels: [] }, { ids: [], labels: [] }).ari).toBeNull();
  });

  test("different k reports splits and does not force a reassignment rate", () => {
    const cmp = stability.compareSolutions(
      { ids: [1, 2, 3, 4, 5, 6], labels: [0, 0, 0, 1, 1, 1] },
      { ids: [1, 2, 3, 4, 5, 6], labels: [0, 0, 1, 1, 2, 2] }
    );
    expect(cmp.sameK).toBe(false);
    expect(cmp.reassigned).toBeNull();
    expect(cmp.unchanged).toBeNull();
    expect(cmp.splits.length).toBeGreaterThan(0);
    expect(cmp.labelMatched).toBe(false);
  });

  test("only shared row ids are compared", () => {
    const cmp = stability.compareSolutions(
      { ids: [1, 2, 3, 4], labels: [0, 0, 1, 1] },
      { ids: [2, 3, 4, 9], labels: [0, 1, 1, 0] }
    );
    expect(cmp.nCommon).toBe(3);
  });

  test("each transition lists the common ids it counts", () => {
    const ref = { ids: [1, 2, 3, 4, 5, 6], labels: [0, 0, 0, 1, 1, 1], k: 2 };
    const cur = { ids: [1, 2, 3, 4, 5, 6], labels: [0, 0, 1, 1, 2, 2], k: 3 };
    const cmp = stability.compareSolutions(ref, cur);
    const n = cmp.flows.reduce((sum, flow) => sum + flow.n, 0);
    expect(n).toBe(6);
    cmp.flows.forEach((flow) => expect(flow.ids.length).toBe(flow.n));
    expect(cmp.flows.reduce((sum, flow) => sum + flow.ids.length, 0)).toBe(cmp.nCommon);
  });

  test("a seeded subsample is stable and keeps the requested share", () => {
    const ids = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
    const once = stability.sampleIds(ids, 0.8, 20261207);
    const twice = stability.sampleIds(ids, 0.8, 20261207);
    expect(once.keep).toEqual(twice.keep);
    expect(once.keep.length).toBe(8);
    expect(once.drop.length).toBe(2);
    expect(once.keep.concat(once.drop).sort((a, b) => a - b)).toEqual(ids);
  });
});
