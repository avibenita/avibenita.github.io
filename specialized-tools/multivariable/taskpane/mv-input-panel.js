/* global Office, Excel, DIALOG_SIZES, MvSampleData */

function getDialogsBaseUrl() {
  const href = window.location.href;
  if (href.includes("/taskpane/")) return `${href.split("/taskpane/")[0]}/dialogs/views/`;
  return `${window.location.origin}/dialogs/views/`;
}

function parseDialogMessage(arg) {
  if (!arg || arg.message == null) return null;
  try {
    return typeof arg.message === "object" ? arg.message : JSON.parse(String(arg.message));
  } catch (e) {
    return null;
  }
}

function readMvModelSpec() {
  try {
    const raw = sessionStorage.getItem("mvModelSpec");
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return null;
}

function buildMvRunData(headers, rows, spec) {
  return {
    headers: headers || [],
    rows: rows || [],
    rawValues: [headers].concat(rows || []),
    spec: spec || {}
  };
}

function openMvResultsDialog(runData, attempt) {
  if (!runData || !globalThis.Office?.context?.ui) return;
  attempt = attempt || 0;
  const spec = (runData && runData.spec) || {};
  const sub = spec.submodule || (spec.family === "profiles" ? "radar" : spec.family === "distributions" ? "violin" : "scatter");
  const url = `${getDialogsBaseUrl()}multivariable/mv-results.html?v=${Date.now()}&sub=${encodeURIComponent(sub)}`;
  const size = globalThis.DIALOG_SIZES?.RESULTS || { height: 90, width: 70, displayInIframe: false };

  Office.context.ui.displayDialogAsync(url, size, (res) => {
    if (res.status !== Office.AsyncResultStatus.Succeeded) {
      const err = res.error || {};
      const errCode = Number(err.code);
      if ((errCode === 12007 || errCode === 12009) && attempt < 8) {
        setTimeout(function () { openMvResultsDialog(runData, attempt + 1); }, 400);
        return;
      }
      console.error("Failed to open Special Charts results:", err.message);
      try {
        alert("Could not open Special Charts results" + (err.code != null ? " (code " + err.code + ")" : "") + ".\n\n" + (err.message || "Unknown error"));
      } catch (_e) {}
      return;
    }
    const dlg = res.value;
    if (window.HubResultsBridge) HubResultsBridge.registerDialog(dlg);
    dlg.addEventHandler(Office.EventType.DialogMessageReceived, (arg) => {
      const msg = parseDialogMessage(arg);
      if (msg && msg.action === "ready") {
        dlg.messageChild(JSON.stringify({ type: "MV_RUN_DATA", payload: runData }));
      }
      if (msg && msg.action === "mvSetup") {
        try { sessionStorage.setItem("mvModelSpec", JSON.stringify(msg.data || msg.payload || runData.spec || {})); } catch (e) {}
        try { sessionStorage.setItem("mvResumeSpec", JSON.stringify(msg.data || msg.payload || runData.spec || {})); } catch (e) {}
        try { sessionStorage.setItem("mvEditing", "1"); } catch (e) {}
        try { dlg.close(); } catch (e2) {}
        setTimeout(function () {
          if (typeof window.openMultivariableDialogFromHub === "function") window.openMultivariableDialogFromHub();
        }, 400);
      }
      if (msg && msg.action === "mvLauncher") {
        try { sessionStorage.removeItem("mvResumeSpec"); sessionStorage.removeItem("mvEditing"); } catch (e) {}
        try { dlg.close(); } catch (e2) {}
        setTimeout(function () {
          if (typeof window.openMultivariableDialogFromHub === "function") window.openMultivariableDialogFromHub();
        }, 400);
      }
    });
    dlg.addEventHandler(Office.EventType.DialogEventReceived, () => {
      if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
    });
  });
}

function specFitsHeaders(headers, spec) {
  if (window.MvSampleData && typeof MvSampleData.specFitsHeaders === "function") {
    return MvSampleData.specFitsHeaders(headers, spec);
  }
  if (!spec || !headers || !headers.length) return false;
  if (spec.submodule === "radar" || spec.family === "profiles") {
    const dims = (spec.radarDimensions || []).map((dim) => dim.name || dim).filter(Boolean);
    return dims.length >= 3 && dims.every((name) => headers.indexOf(name) >= 0);
  }
  if (spec.submodule === "violin" || spec.family === "distributions") {
    return !!(spec.violinValue && headers.indexOf(spec.violinValue) >= 0);
  }
  const names = [spec.xColName, spec.yColName];
  if (spec.chartMode === "true3d") names.push(spec.zColName);
  else if (spec.chartMode !== "quadrant") names.push(spec.sizeColName);
  const required = names.filter(Boolean);
  if (required.length < 2) return false;
  return required.every((name) => headers.indexOf(name) >= 0);
}

function sampleTableForSpec(spec) {
  const sub = window.MvSampleData && typeof MvSampleData.submoduleOf === "function"
    ? MvSampleData.submoduleOf(spec)
    : (spec && (spec.submodule === "radar" || spec.family === "profiles") ? "radar"
      : spec && (spec.submodule === "violin" || spec.family === "distributions") ? "violin"
      : "scatter");
  return MvSampleData.getTable(sub, spec && spec.chartMode);
}

function runMultivariableFromHub(gr) {
  let headers;
  let rows;
  let spec = readMvModelSpec();

  if (gr && gr.values && gr.values.length >= 2) {
    headers = gr.values[0] || [];
    rows = gr.values.slice(1);
  }

  if (window.MvSampleData && typeof MvSampleData.resolveHubRun === "function") {
    const resolved = MvSampleData.resolveHubRun(headers, rows, spec);
    headers = resolved.headers;
    rows = resolved.rows;
    spec = resolved.spec;
  } else if (window.MvSampleData) {
    if (!headers || !headers.length || !rows || !rows.length) {
      const t = sampleTableForSpec(spec);
      headers = t.headers;
      rows = t.rows;
      if (!spec) spec = Object.assign({}, MvSampleData.demoFor(MvSampleData.submoduleOf ? MvSampleData.submoduleOf(spec) : "scatter", spec && spec.chartMode).spec);
    }

    // Load sample can leave the hub range on the worksheet data. If the saved
    // roles belong to the built-in sample, plot those rows instead.
    if (spec && (spec.isSample || !specFitsHeaders(headers, spec))) {
      const sample = sampleTableForSpec(spec);
      if (spec.isSample || specFitsHeaders(sample.headers, spec)) {
        headers = sample.headers;
        rows = sample.rows;
        spec = Object.assign({}, spec, { isSample: true });
      }
    }

    if (!spec || (spec.family !== "profiles" && spec.family !== "distributions" && spec.submodule !== "radar" && spec.submodule !== "violin" && !spec.xColName && spec.xColIndex == null)) {
      spec = Object.assign({}, MvSampleData.defaultSpec);
    }
  } else if (!headers || !rows) {
    return false;
  }

  const runData = buildMvRunData(headers, rows, spec);
  try {
    sessionStorage.setItem("mvHubRunData", JSON.stringify(runData));
  } catch (e) {}
  openMvResultsDialog(runData);
  return true;
}

/**
 * Write the bubble sample to a worksheet named "MV Sample", select it,
 * and store it as the hub Active Range.
 */
async function insertMvSampleSheet() {
  if (!window.MvSampleData || typeof Excel === "undefined") {
    return { ok: false, error: "Sample data unavailable" };
  }
  const table = MvSampleData.getTable();
  const sheetName = MvSampleData.SHEET_NAME || "MV Sample";
  const values = table.values;

  try {
    let address = sheetName + "!A1";
    await Excel.run(async (ctx) => {
      const sheets = ctx.workbook.worksheets;
      sheets.load("items/name");
      await ctx.sync();

      let sheet = null;
      for (let i = 0; i < sheets.items.length; i++) {
        if (sheets.items[i].name === sheetName) {
          sheet = sheets.items[i];
          break;
        }
      }
      if (!sheet) sheet = sheets.add(sheetName);

      sheet.activate();
      const used = sheet.getUsedRangeOrNullObject();
      used.load("address");
      await ctx.sync();
      if (!used.isNullObject) used.clear();

      const range = sheet.getRangeByIndexes(0, 0, values.length, values[0].length);
      range.values = values;
      range.format.autofitColumns();
      range.getRow(0).format.font.bold = true;
      sheet.getRangeByIndexes(0, 0, values.length, values[0].length).select();
      range.load("address");
      await ctx.sync();
      address = range.address;
    });

    if (window.StatisticoGlobalRange) {
      StatisticoGlobalRange.save(values, address, "used");
    }
    if (typeof window.hubRefreshGlobalRange === "function") {
      try { await window.hubRefreshGlobalRange(); } catch (e) {}
    }
    return { ok: true, address: address, values: values };
  } catch (e) {
    console.warn("insertMvSampleSheet", e);
    return { ok: false, error: (e && e.message) || String(e) };
  }
}

(function (hubKey, fn) {
  window.StatisticoHubResults = window.StatisticoHubResults || {};
  window.StatisticoHubResults[hubKey] = function () {
    const gr = window.StatisticoGlobalRange && window.StatisticoGlobalRange.load();
    return fn(gr);
  };
})("multivariable", runMultivariableFromHub);

window.StatisticoHubResults = window.StatisticoHubResults || {};
window.StatisticoHubResults.mv = runMultivariableFromHub;
window.StatisticoMvSample = {
  insertSheet: insertMvSampleSheet,
  runFromHub: runMultivariableFromHub
};
