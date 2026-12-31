const fs = require("fs");
const path = require("path");
const sample = require("./mv-sample-data.js");
const engine = require("./special-charts-engine.js");

function readFirst(candidates) {
  const found = candidates.find((file) => fs.existsSync(file));
  if (!found) throw new Error("Missing file: " + candidates.join(" or "));
  return fs.readFileSync(found, "utf8");
}

const inputHtml = fs.readFileSync(path.join(__dirname, "mv-input.html"), "utf8");
const dsGuide = readFirst([
  path.join(__dirname, "../ds-guide.js"),
  path.join(__dirname, "../../../statistico-analytics/dialogs/views/ds-guide.js")
]);
const moduleGuide = readFirst([
  path.join(__dirname, "../shared/module-guide.js"),
  path.join(__dirname, "../../../statistico-analytics/dialogs/views/shared/module-guide.js")
]);

describe("Special Charts radar setup", () => {
  test("radar setup stays a short profile-table form", () => {
    expect(inputHtml).toMatch(/id="radarLabel"/);
    expect(inputHtml).toMatch(/id="radarScale"/);
    expect(inputHtml).toMatch(/One row is one profile/);
    expect(inputHtml).toMatch(/function autoRadarMap/);
    expect(inputHtml).not.toMatch(/id="radarDimOrder"/);
    expect(inputHtml).not.toMatch(/Profiles to show/);
    expect(inputHtml).not.toMatch(/Bounds are not inferred from the rows/);
  });

  test("radar and violin format guides describe their own tables", () => {
    expect(dsGuide).toMatch(/'multivariable-radar'/);
    expect(dsGuide).toMatch(/one row per profile/);
    expect(dsGuide).toMatch(/'multivariable-violin'/);
    expect(dsGuide).toMatch(/Put the numeric measurement in Values/);
    expect(inputHtml).toMatch(/multivariable-radar/);
    expect(inputHtml).toMatch(/multivariable-violin/);
    expect(moduleGuide).toMatch(/one row per profile, a name column, and 3 to 8 numeric dimension columns/);
  });

  test("team profile demo still draws the saved Operations and Support rows", () => {
    const radar = sample.getRunPayload("radar");
    const result = engine.evaluateRadar({
      headers: radar.headers,
      rows: radar.rows,
      dimensions: radar.spec.radarDimensions,
      profiles: radar.spec.radarProfiles,
      scale: radar.spec.radarScale,
      sharedLower: radar.spec.radarSharedLower,
      sharedUpper: radar.spec.radarSharedUpper,
      dimensionBounds: radar.spec.radarBounds || {}
    });
    expect(result.drawn.map((row) => row.name)).toEqual(["Operations", "Support"]);
    expect(result.drawn[0].raw).toEqual([4.3, 3.4, 3.2, 4.4, 3.8]);
    expect(radar.spec.radarSharedLower).toBe(1);
    expect(radar.spec.radarSharedUpper).toBe(5);
  });

  test("a retail observation table is the wrong radar shape", () => {
    const retail = sample.getTable("scatter", "bubble");
    expect(retail.rows.length).toBeGreaterThan(4);
    expect(dsGuide).toMatch(/Do not use a long observation table/);
  });
});
