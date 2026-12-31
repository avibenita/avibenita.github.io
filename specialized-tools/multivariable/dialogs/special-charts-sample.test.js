const sample = require("./mv-sample-data.js");
const engine = require("./special-charts-engine.js");

const RETAIL = sample.getTable("scatter", "bubble");

function radarFrom(payload) {
  return engine.evaluateRadar({
    headers: payload.headers,
    rows: payload.rows,
    dimensions: payload.spec.radarDimensions,
    profiles: payload.spec.radarProfiles,
    scale: payload.spec.radarScale,
    sharedLower: payload.spec.radarSharedLower,
    sharedUpper: payload.spec.radarSharedUpper,
    dimensionBounds: payload.spec.radarBounds || {}
  });
}

function violinFrom(payload) {
  return engine.evaluateViolin({
    headers: payload.headers,
    rows: payload.rows,
    valueIndex: payload.spec.violinValueIndex,
    groupIndex: payload.spec.violinGroupIndex
  });
}

describe("Special Charts sample handoff", () => {
  test("radar sample keeps team rows when the hub range is still the retail table", () => {
    const radar = sample.getRunPayload("radar");
    const resolved = sample.resolveHubRun(RETAIL.headers, RETAIL.rows, radar.spec);
    expect(resolved.headers).toEqual(radar.headers);
    expect(resolved.rows).toHaveLength(3);
    expect(resolved.rows[0][0]).toBe("Operations");
    expect(resolved.spec.submodule).toBe("radar");

    const result = radarFrom(resolved);
    expect(result.drawn.map((row) => row.name)).toEqual(["Operations", "Support"]);
    expect(result.drawn[0].raw).toEqual([4.3, 3.4, 3.2, 4.4, 3.8]);
    expect(result.drawn[1].raw).toEqual([3.6, 4.4, 4.2, 3.3, 3.0]);
    expect(result.excluded).toHaveLength(0);
  });

  test("retail rows evaluated as radar profiles draw nothing", () => {
    const radar = sample.getRunPayload("radar");
    const result = engine.evaluateRadar({
      headers: RETAIL.headers,
      rows: RETAIL.rows,
      dimensions: radar.spec.radarDimensions,
      profiles: radar.spec.radarProfiles,
      scale: "shared",
      sharedLower: 1,
      sharedUpper: 5
    });
    expect(result.drawn).toHaveLength(0);
    expect(result.excluded[0].name).toBe("Operations");
    expect(result.excluded[0].issues.join(" ")).toMatch(/missing or not numeric|outside the chosen bounds/);
  });

  test("violin sample keeps response times when the hub range is still the retail table", () => {
    const violin = sample.getRunPayload("violin");
    const resolved = sample.resolveHubRun(RETAIL.headers, RETAIL.rows, violin.spec);
    expect(resolved.headers).toEqual(["Response time (min)", "Team"]);
    expect(resolved.rows).toHaveLength(29);
    expect(resolved.spec.submodule).toBe("violin");

    const result = violinFrom(resolved);
    const byLabel = {};
    result.groups.forEach((group) => { byLabel[group.label] = group; });
    expect(result.invalid).toBe(1);
    expect(byLabel.Operations.n).toBe(12);
    expect(byLabel.Support.n).toBe(12);
    expect(byLabel.Pilot.n).toBe(4);
    expect(byLabel.Operations.median).toBeCloseTo(engine.quantileType7(
      [8.2, 8.8, 9.1, 9.4, 9.6, 10.1, 10.4, 10.8, 11.2, 11.6, 12.0, 12.5],
      0.5
    ), 12);
  });

  test("retail store names are not valid violin values", () => {
    const result = engine.evaluateViolin({
      headers: RETAIL.headers,
      rows: RETAIL.rows,
      valueIndex: 0,
      groupIndex: 1
    });
    expect(result.groups).toHaveLength(0);
    expect(result.invalid).toBe(12);
  });

  test("workbook radar rows stay when the headers fit and the run is not a sample", () => {
    const spec = Object.assign({}, sample.getRunPayload("radar").spec, { isSample: false });
    const headers = ["Team", "Clarity", "Autonomy", "Feedback", "Resources", "Workload balance"];
    const rows = [["Night", 2.2, 2.4, 2.6, 2.8, 3.0], ["Day", 4.1, 4.0, 3.9, 3.8, 3.7]];
    spec.radarProfiles = [
      { rowIndex: 0, rowNumber: 2, name: "Night" },
      { rowIndex: 1, rowNumber: 3, name: "Day" }
    ];
    const resolved = sample.resolveHubRun(headers, rows, spec);
    expect(resolved.rows).toEqual(rows);
    expect(resolved.spec.isSample).toBe(false);
    const result = radarFrom(resolved);
    expect(result.drawn.map((row) => row.name)).toEqual(["Night", "Day"]);
    expect(result.drawn[0].raw).toEqual([2.2, 2.4, 2.6, 2.8, 3.0]);
  });

  test("empty hub range falls back to the open submodule demo", () => {
    const radar = sample.resolveHubRun([], [], sample.getRunPayload("radar").spec);
    const violin = sample.resolveHubRun(null, null, sample.getRunPayload("violin").spec);
    const scatter = sample.resolveHubRun([], [], null);
    expect(radar.rows).toHaveLength(3);
    expect(radar.headers[1]).toBe("Clarity");
    expect(violin.rows).toHaveLength(29);
    expect(violin.headers[0]).toBe("Response time (min)");
    expect(scatter.rows).toHaveLength(12);
    expect(scatter.spec.chartMode).toBe("bubble");
  });

  test("scatter sample still resolves to the 12-store retail table", () => {
    const scatter = sample.getRunPayload("scatter", "bubble");
    const resolved = sample.resolveHubRun(["Other"], [["x"]], scatter.spec);
    expect(resolved.rows).toHaveLength(12);
    expect(resolved.headers[0]).toBe("Store");
  });

  test("quadrant sample uses the survey table", () => {
    const quadrant = sample.getRunPayload("scatter", "quadrant");
    const resolved = sample.resolveHubRun(RETAIL.headers, RETAIL.rows, quadrant.spec);
    expect(resolved.headers).toEqual(["Item", "Importance", "Satisfaction"]);
    expect(resolved.rows).toHaveLength(8);
  });

  test("results recover radar sample rows from a retail hub payload", () => {
    const radar = sample.getRunPayload("radar");
    const recovered = sample.recoverRunPayload({
      headers: RETAIL.headers,
      rows: RETAIL.rows,
      spec: radar.spec,
      isSample: true
    });
    expect(recovered.headers).toEqual(radar.headers);
    expect(recovered.rows).toHaveLength(3);
    expect(recovered.rows[0][0]).toBe("Operations");
    const result = radarFrom(recovered);
    expect(result.drawn.map((row) => row.name)).toEqual(["Operations", "Support"]);
  });

  test("results recover violin sample rows from a retail hub payload", () => {
    const violin = sample.getRunPayload("violin");
    const recovered = sample.recoverRunPayload({
      headers: RETAIL.headers,
      rows: RETAIL.rows,
      spec: violin.spec,
      isSample: true
    });
    expect(recovered.headers).toEqual(["Response time (min)", "Team"]);
    expect(recovered.rows).toHaveLength(29);
    const result = violinFrom(recovered);
    const byLabel = {};
    result.groups.forEach((group) => { byLabel[group.label] = group; });
    expect(byLabel.Operations.n).toBe(12);
    expect(byLabel.Support.n).toBe(12);
    expect(byLabel.Pilot.n).toBe(4);
  });
});
