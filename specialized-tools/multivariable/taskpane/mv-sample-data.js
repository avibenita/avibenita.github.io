/**
 * Special Charts sample tables, one demo per submodule.
 * Bubble and 3D Scatter share the retail rows. Floor Area is size in one
 * preset and Z in the other. Demos stay inside the open submodule.
 */
(function (global) {
  "use strict";

  var RETAIL_HEADERS = ["Store", "Advertising", "Monthly Sales", "Floor Area", "Region"];
  var RETAIL_ROWS = [
    ["Oak", 9.4, 215, 706, "North"],
    ["Lake", 15.6, 306, 890, "West"],
    ["Pine", 7.2, 168, 540, "North"],
    ["Harbor", 18.1, 342, 980, "East"],
    ["Ridge", 11.8, 248, 760, "South"],
    ["Market", 13.4, 271, 820, "West"],
    ["Station", 6.5, 149, 490, "East"],
    ["Plaza", 16.9, 328, 940, "South"],
    ["Grove", 8.8, 196, 610, "North"],
    ["Quay", 12.2, 255, 780, "East"],
    ["Hill", 10.1, 226, 700, "West"],
    ["Yard", 14.7, 294, 860, "South"]
  ];

  var SURVEY_HEADERS = ["Item", "Importance", "Satisfaction"];
  var SURVEY_ROWS = [
    ["Clarity", 4.4, 4.1],
    ["Feedback", 4.3, 3.2],
    ["Autonomy", 3.8, 4.0],
    ["Resources", 4.1, 2.9],
    ["Workload", 3.6, 3.4],
    ["Recognition", 3.2, 3.8],
    ["Training", 3.9, 3.1],
    ["Tools", 4.0, 3.6]
  ];

  var RADAR_HEADERS = ["Team", "Clarity", "Autonomy", "Feedback", "Resources", "Workload balance"];
  var RADAR_ROWS = [
    ["Operations", 4.3, 3.4, 3.2, 4.4, 3.8],
    ["Support", 3.6, 4.4, 4.2, 3.3, 3.0],
    ["Target", 4.2, 4.2, 4.2, 4.2, 4.2]
  ];

  var VIOLIN_HEADERS = ["Response time (min)", "Team"];
  var VIOLIN_ROWS = [
    [8.2, "Operations"], [8.8, "Operations"], [9.1, "Operations"], [9.4, "Operations"],
    [9.6, "Operations"], [10.1, "Operations"], [10.4, "Operations"], [10.8, "Operations"],
    [11.2, "Operations"], [11.6, "Operations"], [12.0, "Operations"], [12.5, "Operations"],
    [13.4, "Support"], [13.9, "Support"], [14.2, "Support"], [14.6, "Support"],
    [15.0, "Support"], [15.4, "Support"], [15.8, "Support"], [16.3, "Support"],
    [16.8, "Support"], [17.2, "Support"], [17.9, "Support"], [18.4, "Support"],
    [2, "Pilot"], [2, "Pilot"], [3, "Pilot"], [10, "Pilot"],
    ["", "Operations"]
  ];

  function cloneRows(rows) {
    return rows.map(function (row) { return row.slice(); });
  }

  function tableOf(headers, rows) {
    return {
      headers: headers.slice(),
      rows: cloneRows(rows),
      values: [headers.slice()].concat(cloneRows(rows))
    };
  }

  var BUBBLE_SPEC = {
    submodule: "scatter",
    family: "relationships",
    chartMode: "bubble",
    xColName: "Advertising",
    yColName: "Monthly Sales",
    sizeColName: "Floor Area",
    zColName: null,
    colorColName: "Region",
    labelColName: "Store",
    groupColName: null,
    xColIndex: 1,
    yColIndex: 2,
    sizeColIndex: 3,
    zColIndex: null,
    colorColIndex: 4,
    labelColIndex: 0,
    groupColIndex: null,
    includedIndices: [0, 1, 2, 3, 4],
    isSample: true
  };

  var QUADRANT_SPEC = {
    submodule: "scatter",
    family: "relationships",
    chartMode: "quadrant",
    xColName: "Importance",
    yColName: "Satisfaction",
    sizeColName: null,
    zColName: null,
    colorColName: null,
    labelColName: "Item",
    groupColName: null,
    xColIndex: 1,
    yColIndex: 2,
    sizeColIndex: null,
    zColIndex: null,
    colorColIndex: null,
    labelColIndex: 0,
    groupColIndex: null,
    includedIndices: [0, 1, 2],
    isSample: true
  };

  var THREED_SPEC = {
    submodule: "scatter",
    family: "relationships",
    chartMode: "true3d",
    xColName: "Advertising",
    yColName: "Monthly Sales",
    sizeColName: null,
    zColName: "Floor Area",
    colorColName: "Region",
    labelColName: "Store",
    groupColName: null,
    xColIndex: 1,
    yColIndex: 2,
    sizeColIndex: null,
    zColIndex: 3,
    colorColIndex: 4,
    labelColIndex: 0,
    groupColIndex: null,
    includedIndices: [0, 1, 2, 3, 4],
    isSample: true
  };

  var RADAR_SPEC = {
    submodule: "radar",
    family: "profiles",
    chartMode: "bubble",
    radarLabel: "Team",
    radarDimensions: [
      { name: "Clarity", index: 1 },
      { name: "Autonomy", index: 2 },
      { name: "Feedback", index: 3 },
      { name: "Resources", index: 4 },
      { name: "Workload balance", index: 5 }
    ],
    radarProfiles: [
      { rowIndex: 0, rowNumber: 2, name: "Operations" },
      { rowIndex: 1, rowNumber: 3, name: "Support" }
    ],
    radarScale: "shared",
    radarSharedLower: 1,
    radarSharedUpper: 5,
    radarBounds: {},
    isSample: true
  };

  var VIOLIN_SPEC = {
    submodule: "violin",
    family: "distributions",
    chartMode: "bubble",
    violinValue: "Response time (min)",
    violinValueIndex: 0,
    violinGroup: "Team",
    violinGroupIndex: 1,
    violinGroups: [],
    isSample: true
  };

  var DEMOS = {
    scatter: {
      bubble: { name: "Retail performance", address: "Demo data · Retail performance", headers: RETAIL_HEADERS, rows: RETAIL_ROWS, spec: BUBBLE_SPEC },
      quadrant: { name: "Survey priorities", address: "Demo data · Survey priorities", headers: SURVEY_HEADERS, rows: SURVEY_ROWS, spec: QUADRANT_SPEC },
      true3d: { name: "Store performance in 3D", address: "Demo data · Store performance in 3D", headers: RETAIL_HEADERS, rows: RETAIL_ROWS, spec: THREED_SPEC }
    },
    radar: { name: "Team profiles", address: "Demo data · Team profiles", headers: RADAR_HEADERS, rows: RADAR_ROWS, spec: RADAR_SPEC },
    violin: { name: "Response times by team", address: "Demo data · Response times by team", headers: VIOLIN_HEADERS, rows: VIOLIN_ROWS, spec: VIOLIN_SPEC }
  };

  function demoFor(submodule, chartMode) {
    if (submodule === "radar") return DEMOS.radar;
    if (submodule === "violin") return DEMOS.violin;
    var mode = chartMode === "quadrant" || chartMode === "true3d" ? chartMode : "bubble";
    return DEMOS.scatter[mode];
  }

  function getTable(submodule, chartMode) {
    var demo = demoFor(submodule || "scatter", chartMode || "bubble");
    return tableOf(demo.headers, demo.rows);
  }

  function getConfigPayload(address, submodule, chartMode) {
    var demo = demoFor(submodule || "scatter", chartMode || "bubble");
    var t = tableOf(demo.headers, demo.rows);
    return {
      headers: t.headers,
      rows: t.rows,
      address: address || demo.address,
      savedModelSpec: Object.assign({}, demo.spec),
      isSample: true,
      submodule: demo.spec.submodule
    };
  }

  function getRunPayload(submodule, chartMode) {
    var demo = demoFor(submodule || "scatter", chartMode || "bubble");
    var t = tableOf(demo.headers, demo.rows);
    return {
      headers: t.headers,
      rows: t.rows,
      rawValues: t.values,
      spec: Object.assign({}, demo.spec),
      isSample: true,
      address: demo.address
    };
  }

  function submoduleOf(spec) {
    if (!spec) return "scatter";
    if (spec.submodule === "radar" || spec.submodule === "violin" || spec.submodule === "scatter") {
      return spec.submodule;
    }
    if (spec.family === "profiles") return "radar";
    if (spec.family === "distributions") return "violin";
    return "scatter";
  }

  function specFitsHeaders(headers, spec) {
    if (!spec || !headers || !headers.length) return false;
    if (spec.submodule === "radar" || spec.family === "profiles") {
      var dims = (spec.radarDimensions || []).map(function (dim) {
        return dim.name || dim;
      }).filter(Boolean);
      return dims.length >= 3 && dims.every(function (name) {
        return headers.indexOf(name) >= 0;
      });
    }
    if (spec.submodule === "violin" || spec.family === "distributions") {
      return !!(spec.violinValue && headers.indexOf(spec.violinValue) >= 0);
    }
    var names = [spec.xColName, spec.yColName];
    if (spec.chartMode === "true3d") names.push(spec.zColName);
    else if (spec.chartMode !== "quadrant") names.push(spec.sizeColName);
    var required = names.filter(Boolean);
    if (required.length < 2) return false;
    return required.every(function (name) {
      return headers.indexOf(name) >= 0;
    });
  }

  function resolveHubRun(headers, rows, spec) {
    var nextSpec = spec || null;
    var nextHeaders = headers;
    var nextRows = rows;
    var sub = submoduleOf(nextSpec);
    var mode = nextSpec && nextSpec.chartMode;

    if (!nextHeaders || !nextHeaders.length || !nextRows || !nextRows.length) {
      var fallback = getTable(sub, mode);
      nextHeaders = fallback.headers;
      nextRows = fallback.rows;
      if (!nextSpec) nextSpec = Object.assign({}, demoFor(sub, mode).spec);
    }

    if (nextSpec && (nextSpec.isSample || !specFitsHeaders(nextHeaders, nextSpec))) {
      var sample = getTable(submoduleOf(nextSpec), nextSpec.chartMode);
      if (nextSpec.isSample || specFitsHeaders(sample.headers, nextSpec)) {
        nextHeaders = sample.headers;
        nextRows = sample.rows;
        nextSpec = Object.assign({}, nextSpec, { isSample: true });
      }
    }

    if (!nextSpec || (nextSpec.family !== "profiles" && nextSpec.family !== "distributions" && nextSpec.submodule !== "radar" && nextSpec.submodule !== "violin" && !nextSpec.xColName && nextSpec.xColIndex == null)) {
      nextSpec = Object.assign({}, BUBBLE_SPEC);
    }

    return {
      headers: nextHeaders,
      rows: nextRows,
      spec: nextSpec
    };
  }

  function recoverRunPayload(payload) {
    payload = payload || {};
    var headers = payload.headers || [];
    var rows = payload.rows || (payload.rawValues ? payload.rawValues.slice(1) : []);
    var resolved = resolveHubRun(headers, rows, payload.spec || null);
    return {
      headers: resolved.headers,
      rows: resolved.rows,
      rawValues: [resolved.headers].concat(resolved.rows),
      spec: resolved.spec,
      isSample: !!(payload.isSample || (resolved.spec && resolved.spec.isSample)),
      sample: payload.sample || null,
      address: payload.address
    };
  }

  var api = {
    SHEET_NAME: "MV Sample",
    headers: RETAIL_HEADERS,
    rows: RETAIL_ROWS,
    defaultSpec: BUBBLE_SPEC,
    demos: DEMOS,
    demoFor: demoFor,
    getTable: getTable,
    getConfigPayload: getConfigPayload,
    getRunPayload: getRunPayload,
    submoduleOf: submoduleOf,
    specFitsHeaders: specFitsHeaders,
    resolveHubRun: resolveHubRun,
    recoverRunPayload: recoverRunPayload
  };

  global.MvSampleData = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : this);
