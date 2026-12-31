const engine = require("./special-charts-engine.js");

describe("Special Charts engine", () => {
  test("type-7 quartiles match the violin fixture", () => {
    const a = [2, 3, 3, 4, 4, 5, 5, 6, 6, 7];
    expect(engine.quantileType7(a, 0.5)).toBeCloseTo(4.5, 12);
    expect(engine.quantileType7(a, 0.25)).toBeCloseTo(3.25, 12);
    expect(engine.quantileType7(a, 0.75)).toBeCloseTo(5.75, 12);
    expect(engine.quantileType7([2, 2, 3, 10], 0.5)).toBeCloseTo(2.5, 12);
  });

  test("Gaussian KDE matches the independent kernel sum", () => {
    expect(engine.kdeAt(1, [0, 1, 2], 1)).toBeCloseTo(0.2942945765, 9);
  });

  test("radar normalization uses the stated bounds", () => {
    const result = engine.evaluateRadar({
      headers: ["Name", "A", "B", "C"],
      rows: [["One", 1, 3, 5]],
      dimensions: [
        { name: "A", index: 1 },
        { name: "B", index: 2 },
        { name: "C", index: 3 }
      ],
      profiles: [{ rowIndex: 0, rowNumber: 2, name: "One" }],
      scale: "normalized",
      dimensionBounds: {
        A: { lower: 1, upper: 5 },
        B: { lower: 1, upper: 5 },
        C: { lower: 1, upper: 5 }
      }
    });
    expect(result.ok).toBe(true);
    expect(result.drawn[0].raw).toEqual([1, 3, 5]);
    expect(result.drawn[0].scores).toEqual([0, 50, 100]);
  });

  test("radar keeps raw values on a shared scale and rejects a bad row", () => {
    const shared = engine.evaluateRadar({
      headers: ["Name", "A", "B", "C"],
      rows: [["One", 1, 3, 5], ["Two", 1, "", 5]],
      dimensions: [
        { name: "C", index: 3 },
        { name: "A", index: 1 },
        { name: "B", index: 2 }
      ],
      profiles: [
        { rowIndex: 0, rowNumber: 2, name: "One" },
        { rowIndex: 1, rowNumber: 3, name: "Two" }
      ],
      scale: "shared",
      sharedLower: 1,
      sharedUpper: 5
    });
    expect(shared.drawn).toHaveLength(1);
    expect(shared.drawn[0].scores).toEqual([5, 1, 3]);
    expect(shared.excluded[0].rowNumber).toBe(3);

    const zero = engine.evaluateRadar({
      headers: ["A", "B", "C"],
      rows: [[1, 2, 3]],
      dimensions: [
        { name: "A", index: 0 },
        { name: "B", index: 1 },
        { name: "C", index: 2 }
      ],
      profiles: [{ rowIndex: 0, rowNumber: 2, name: "Row 2" }],
      scale: "shared",
      sharedLower: 2,
      sharedUpper: 2
    });
    expect(zero.ok).toBe(false);
  });

  test("radar plots two selected profiles from a larger table", () => {
    const rows = [];
    for (let i = 0; i < 26; i++) rows.push(["P" + (i + 1), 1, 3, 5]);
    const result = engine.evaluateRadar({
      headers: ["Name", "A", "B", "C"],
      rows: rows,
      dimensions: [
        { name: "A", index: 1 },
        { name: "B", index: 2 },
        { name: "C", index: 3 }
      ],
      profiles: [
        { rowIndex: 0, rowNumber: 2, name: "P1" },
        { rowIndex: 1, rowNumber: 3, name: "P2" }
      ],
      scale: "normalized",
      dimensionBounds: {
        A: { lower: 1, upper: 5 },
        B: { lower: 1, upper: 5 },
        C: { lower: 1, upper: 5 }
      }
    });
    expect(result.drawn).toHaveLength(2);
    expect(result.drawn[0].raw).toEqual([1, 3, 5]);
    expect(result.drawn[0].scores).toEqual([0, 50, 100]);
  });

  test("duplicate radar labels stay separate rows", () => {
    const result = engine.evaluateRadar({
      headers: ["Name", "A", "B", "C"],
      rows: [["Ops", 2, 3, 4], ["Ops", 3, 3, 3]],
      dimensions: [
        { name: "A", index: 1 },
        { name: "B", index: 2 },
        { name: "C", index: 3 }
      ],
      profiles: [
        { rowIndex: 0, rowNumber: 2, name: "Ops" },
        { rowIndex: 1, rowNumber: 3, name: "Ops" }
      ],
      scale: "shared",
      sharedLower: 1,
      sharedUpper: 5
    });
    expect(result.drawn.map((row) => row.name)).toEqual(["Ops · row 2", "Ops · row 3"]);
  });

  test("violin fixture groups, exclusions, and display rules", () => {
    const headers = ["Team", "Score"];
    const rows = [
      ["A", 2], ["A", 3], ["A", 3], ["A", 4], ["A", 4], ["A", 5], ["A", 5], ["A", 6], ["A", 6], ["A", 7],
      ["B", 2], ["B", 2], ["B", 3], ["B", 10],
      ["C", 2], ["C", 2], ["C", 2], ["C", 2], ["C", 2], ["C", 2], ["C", 2], ["C", 2], ["C", 2], ["C", 2],
      ["", "x"]
    ];
    const result = engine.evaluateViolin({
      headers: headers,
      rows: rows,
      valueIndex: 1,
      groupIndex: 0
    });
    expect(result.invalid).toBe(1);
    const byLabel = {};
    result.groups.forEach((group) => { byLabel[group.label] = group; });
    expect(byLabel.A.n).toBe(10);
    expect(byLabel.A.median).toBeCloseTo(4.5, 12);
    expect(byLabel.A.q1).toBeCloseTo(3.25, 12);
    expect(byLabel.A.q3).toBeCloseTo(5.75, 12);
    expect(byLabel.A.display).toBe("density");
    expect(byLabel.B.n).toBe(4);
    expect(byLabel.B.median).toBeCloseTo(2.5, 12);
    expect(byLabel.B.display).toBe("points");
    expect(byLabel.C.n).toBe(10);
    expect(byLabel.C.display).toBe("points");
    expect(byLabel.C.marks).toEqual([{ value: 2, n: 10 }]);
  });

  test("identical groups keep the same density when one is omitted from the painted set", () => {
    const values = [2, 3, 3, 4, 4, 5, 5, 6, 6, 7];
    const both = engine.evaluateViolin({
      headers: ["G", "V"],
      rows: values.map((v) => ["A", v]).concat(values.map((v) => ["B", v])),
      valueIndex: 1,
      groupIndex: 0
    });
    const hidden = engine.evaluateViolin({
      headers: ["G", "V"],
      rows: values.map((v) => ["A", v]).concat(values.map((v) => ["B", v])),
      valueIndex: 1,
      groupIndex: 0,
      selectedKeys: ["v:A", "v:B"]
    });
    expect(both.curves["v:A"]).toEqual(both.curves["v:B"]);
    expect(hidden.densityMax).toBe(both.densityMax);
    expect(hidden.bandwidth.h).toBe(both.bandwidth.h);
  });

  test("missing group labels stay distinct from the literal text", () => {
    const result = engine.evaluateViolin({
      headers: ["G", "V"],
      rows: [[null, 1], ["Group not specified", 2], ["", 3]],
      valueIndex: 1,
      groupIndex: 0
    });
    const labels = result.available.map((g) => g.label).sort();
    expect(labels).toEqual(["Group not specified", "Group not specified"]);
    expect(result.available.map((g) => g.key).sort()).toEqual(["__missing__", "v:Group not specified"]);
  });

  test("point cap does not change n or the median", () => {
    const values = [];
    for (let i = 0; i < 30; i++) values.push(i);
    const capped = engine.capPoints(values, 10);
    expect(capped.capped).toBe(true);
    expect(capped.shown).toBe(10);
    expect(capped.total).toBe(30);
    expect(engine.quantileType7(values, 0.5)).toBeCloseTo(14.5, 12);
  });
});
