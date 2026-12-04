/* global Office, Excel, document, StatisticoGlobalRange */
/**
 * Hub-only: compact data-source bar; persists via StatisticoGlobalRange.
 * Default is detected worksheet data (Excel used range, never labeled as such).
 */
(function () {
  var rangeMode = "used";
  var lastPromptBindingId = null;

  var KIND_LABELS = {
    used: "Using data from the worksheet",
    prompt: "Using a selected range",
    selection: "Using the current selection",
    named: "Using a named range"
  };
  var SOURCE_LABELS = {
    used: "Automatically detected",
    prompt: "Selected range",
    selection: "Current selection",
    named: "Named range"
  };

  function hubSyncRangeModeUI(mode) {
    mode = mode || "used";
    ["hubPickPrompt", "hubPickSelection", "hubPickUsed", "hubPickNamed"].forEach(function (id) {
      var btn = document.getElementById(id);
      if (!btn) return;
      var active =
        (id === "hubPickPrompt" && mode === "prompt") ||
        (id === "hubPickSelection" && mode === "selection") ||
        (id === "hubPickUsed" && mode === "used") ||
        (id === "hubPickNamed" && mode === "named");
      btn.classList.toggle("is-active", active);
    });
    var namedPanel = document.getElementById("hubNamedRangePanel");
    if (namedPanel) namedPanel.style.display = mode === "named" ? "block" : "none";
    updateSourceLabel();
  }

  function updateSourceLabel() {
    var sourceEl = document.getElementById("hubRangeSourceLabel");
    var kindEl = document.getElementById("hubRangeKindLabel");
    if (kindEl) kindEl.textContent = KIND_LABELS[rangeMode] || KIND_LABELS.used;
    if (sourceEl) sourceEl.textContent = SOURCE_LABELS[rangeMode] || SOURCE_LABELS.used;
  }

  function setRangeMode(mode) {
    rangeMode = mode;
    hubSyncRangeModeUI(mode);
    if (mode === "used") autoDetectRange();
    else if (mode === "selection") useSelection();
    else if (mode === "prompt") pickRangeOnSheet();
  }

  function pickRangeMode(mode) {
    if (mode === "named") {
      rangeMode = "named";
      hubSyncRangeModeUI("named");
      loadNamedRanges();
      var pop = document.getElementById("hubRangePopover");
      if (pop) pop.classList.add("open");
      return;
    }
    closeRangePicker();
    setRangeMode(mode);
  }

  function releasePromptBinding(bindingId) {
    if (!bindingId || !Office.context.document.bindings) return;
    try {
      Office.context.document.bindings.releaseByIdAsync(bindingId, function () {});
    } catch (e) {}
  }

  /**
   * Opens Excel’s built-in Select Data prompt so the user can drag/type a range.
   * Reads address + values via the Excel binding API, then releases the binding.
   */
  function pickRangeOnSheet() {
    if (!Office.context.document || !Office.context.document.bindings) {
      showRangeState("Range picker unavailable in this host", true);
      return;
    }
    closeRangePicker();
    showRangeState("Select a range in Excel…", false);

    if (lastPromptBindingId) {
      releasePromptBinding(lastPromptBindingId);
      lastPromptBindingId = null;
    }

    var bindingId = "statisticoRange_" + Date.now();
    Office.context.document.bindings.addFromPromptAsync(
      Office.BindingType.Matrix,
      {
        id: bindingId,
        promptText: "Select the data range for Statistico (header row + data)."
      },
      function (result) {
        if (result.status !== Office.AsyncResultStatus.Succeeded) {
          var msg =
            (result.error && result.error.message) ||
            "Range selection cancelled";
          console.error("addFromPromptAsync:", msg);
          /* User cancel should not wipe a previously valid range. */
          var gr = window.StatisticoGlobalRange && StatisticoGlobalRange.load();
          if (gr && gr.values && gr.values.length >= 2) {
            rangeMode = gr.mode || rangeMode;
            hubSyncRangeModeUI(rangeMode);
            applyRangeData(gr.values, gr.address);
          } else {
            showRangeState(msg, true);
          }
          return;
        }

        var id = (result.value && result.value.id) || bindingId;
        lastPromptBindingId = id;

        Excel.run(function (ctx) {
          var binding = ctx.workbook.bindings.getItem(id);
          var rng = binding.getRange();
          rng.load(["values", "address"]);
          return ctx.sync().then(function () {
            rangeMode = "prompt";
            hubSyncRangeModeUI("prompt");
            applyRangeData(rng.values, rng.address);
          });
        })
          .catch(function (e) {
            console.warn("prompt binding read failed, trying getDataAsync:", e);
            return readPromptBindingViaCommonApi(id);
          })
          .then(function () {
            releasePromptBinding(id);
            if (lastPromptBindingId === id) lastPromptBindingId = null;
          });
      }
    );
  }

  function readPromptBindingViaCommonApi(id) {
    return new Promise(function (resolve) {
      Office.context.document.bindings.getByIdAsync(id, function (getRes) {
        if (getRes.status !== Office.AsyncResultStatus.Succeeded) {
          showRangeState("Could not read prompted range", true);
          resolve();
          return;
        }
        getRes.value.getDataAsync(
          { coercionType: Office.CoercionType.Matrix },
          function (dataRes) {
            if (dataRes.status !== Office.AsyncResultStatus.Succeeded) {
              showRangeState("Could not read prompted range", true);
              resolve();
              return;
            }
            Excel.run(function (ctx2) {
              var sel = ctx2.workbook.getSelectedRange();
              sel.load("address");
              return ctx2.sync().then(function () {
                rangeMode = "prompt";
                hubSyncRangeModeUI("prompt");
                applyRangeData(dataRes.value, sel.address);
              });
            })
              .catch(function () {
                rangeMode = "prompt";
                hubSyncRangeModeUI("prompt");
                applyRangeData(dataRes.value, "");
              })
              .then(resolve);
          }
        );
      });
    });
  }

  /** Parse Sheet1!A1:B2 / 'My Sheet'!A1:B2 into worksheet + local A1. */
  function resolveAddressParts(address) {
    var raw = (address || "").trim();
    var bang = raw.lastIndexOf("!");
    if (bang <= 0) {
      return { sheetName: null, local: raw };
    }
    var sheetPart = raw.substring(0, bang);
    var local = raw.substring(bang + 1);
    var sheetName = sheetPart;
    if (sheetName.charAt(0) === "'" && sheetName.charAt(sheetName.length - 1) === "'") {
      sheetName = sheetName.slice(1, -1).replace(/''/g, "'");
    }
    return { sheetName: sheetName, local: local };
  }

  /** Re-load a previously prompted range by its stored A1 address. */
  async function loadFromStoredAddress() {
    var gr = window.StatisticoGlobalRange && StatisticoGlobalRange.load();
    var address = gr && gr.address;
    if (!address) {
      showRangeState("No stored sheet range — pick again", true);
      return false;
    }
    showRangeState("Loading…", false);
    try {
      await Excel.run(async function (ctx) {
        var parts = resolveAddressParts(address);
        var rng;
        if (parts.sheetName) {
          rng = ctx.workbook.worksheets.getItem(parts.sheetName).getRange(parts.local);
        } else {
          rng = ctx.workbook.worksheets.getActiveWorksheet().getRange(parts.local);
        }
        rng.load(["values", "address"]);
        await ctx.sync();
        applyRangeData(rng.values, rng.address);
      });
      return true;
    } catch (e) {
      console.warn("loadFromStoredAddress:", e);
      /* Fallback: current selection (prompt usually leaves it selected). */
      await useSelection();
      rangeMode = "prompt";
      hubSyncRangeModeUI("prompt");
      return true;
    }
  }

  async function loadNamedRanges() {
    try {
      await Excel.run(async function (ctx) {
        var names = ctx.workbook.names.load("items");
        await ctx.sync();
        var sel = document.getElementById("hubNamedRangeSelect");
        if (!sel) return;
        sel.innerHTML = '<option value="">— Select a named range —</option>';
        names.items.forEach(function (n) {
          var o = document.createElement("option");
          o.value = o.textContent = n.name;
          sel.appendChild(o);
        });
      });
    } catch (e) {
      console.warn("Hub named ranges:", e);
    }
  }

  async function loadFromNamedRange() {
    var name = document.getElementById("hubNamedRangeSelect").value;
    if (!name) return;
    showRangeState("Loading…", false);
    try {
      await Excel.run(async function (ctx) {
        var rng = ctx.workbook.names.getItem(name).getRange();
        rng.load(["values", "address"]);
        await ctx.sync();
        rangeMode = "named";
        applyRangeData(rng.values, rng.address);
        closeRangePicker();
      });
    } catch (e) {
      showRangeState("Could not load: " + e.message, true);
    }
  }

  async function autoDetectRange() {
    showRangeState("Loading…", false);
    try {
      await Excel.run(async function (ctx) {
        var rng = ctx.workbook.worksheets.getActiveWorksheet().getUsedRange();
        rng.load(["values", "address"]);
        await ctx.sync();
        applyRangeData(rng.values, rng.address);
      });
    } catch (e) {
      showRangeState("Could not read worksheet range", true);
    }
  }

  async function useSelection() {
    showRangeState("Loading…", false);
    try {
      await Excel.run(async function (ctx) {
        var rng = ctx.workbook.getSelectedRange();
        rng.load(["values", "address"]);
        await ctx.sync();
        if (!rng.values || rng.values.length < 2) {
          return showRangeState("Selection too small — needs header + data", true);
        }
        applyRangeData(rng.values, rng.address);
      });
    } catch (e) {
      showRangeState("Could not read selection", true);
    }
  }

  async function watchSelection() {
    try {
      await Excel.run(async function (ctx) {
        ctx.workbook.onSelectionChanged.add(async function () {
          if (rangeMode === "selection") await useSelection();
        });
        await ctx.sync();
      });
    } catch (e) {}
  }

  /**
   * Re-read the range from the LIVE worksheet according to the current mode.
   * Called right before a module launches so edits made while the hub was open
   * are picked up — otherwise modules would run on the snapshot captured when
   * the task pane first loaded.
   */
  async function refreshGlobalRange() {
    try {
      if (rangeMode === "named") {
        var sel = document.getElementById("hubNamedRangeSelect");
        var name = sel && sel.value;
        if (name) {
          await Excel.run(async function (ctx) {
            var rng = ctx.workbook.names.getItem(name).getRange();
            rng.load(["values", "address"]);
            await ctx.sync();
            applyRangeData(rng.values, rng.address);
          });
          return true;
        }
        // Named mode but no resolvable name (e.g. restored session): keep the
        // stored snapshot rather than silently switching to the used range.
        return false;
      }
      if (rangeMode === "prompt") {
        return await loadFromStoredAddress();
      }
      if (rangeMode === "selection") {
        await useSelection();
        return true;
      }
      await autoDetectRange();
      return true;
    } catch (e) {
      console.warn("hubRefreshGlobalRange:", e);
      return false;
    }
  }

  function colLettersToIndex(letters) {
    var n = 0;
    var s = String(letters || "").toUpperCase();
    for (var i = 0; i < s.length; i++) {
      var code = s.charCodeAt(i);
      if (code < 65 || code > 90) return 0;
      n = n * 26 + (code - 64);
    }
    return n;
  }

  function splitExcelAddress(address) {
    var raw = String(address || "").replace(/\$/g, "").trim();
    if (!raw) return { sheet: "", a1: "" };
    var bang = raw.lastIndexOf("!");
    if (bang < 0) return { sheet: "", a1: raw };
    return {
      sheet: raw.slice(0, bang).replace(/^'+|'+$/g, ""),
      a1: raw.slice(bang + 1)
    };
  }

  function dimensionsFromA1(a1) {
    var m = String(a1 || "").toUpperCase().match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/);
    if (!m) return null;
    var c1 = colLettersToIndex(m[1]);
    var r1 = parseInt(m[2], 10);
    var c2 = m[3] ? colLettersToIndex(m[3]) : c1;
    var r2 = m[4] ? parseInt(m[4], 10) : r1;
    return { rows: Math.abs(r2 - r1) + 1, cols: Math.abs(c2 - c1) + 1 };
  }

  function dimensionsFromValues(values) {
    if (!values || !values.length) return null;
    return { rows: values.length, cols: (values[0] && values[0].length) || 0 };
  }

  function formatRangeHeadline(address) {
    var parts = splitExcelAddress(address);
    if (parts.sheet && parts.a1) return parts.sheet + " · " + parts.a1;
    return parts.a1 || address || "";
  }

  function formatCount(n) {
    return Number(n).toLocaleString("en-US");
  }

  function unitLabel(n, singular, plural) {
    return formatCount(n) + " " + (n === 1 ? singular : plural);
  }

  function syncCompactSummary() {
    var bar = document.getElementById("hubWdataBar");
    var summary = document.getElementById("hubDataSummaryText");
    var summaryBtn = document.getElementById("hubDataSummaryBtn");
    var role = document.getElementById("hubDataRoleLabel");
    var warn = document.getElementById("hubDataWarn");
    if (!bar || !summary) return;
    var addr = (document.getElementById("hubRangeBadgeText") || {}).textContent || "";
    var issue = (document.getElementById("hubDataIssueText") || {}).textContent || "";
    var ready = bar.classList.contains("is-ready");
    var digits = String(issue).replace(/,/g, "").match(/^(\d+)/);
    var count = digits ? Number(digits[1]) : 0;
    var label;
    if (ready) label = addr || "Worksheet data";
    else if (bar.classList.contains("is-error") || /select a range/i.test(addr)) label = "Select data";
    else label = "Detecting…";
    summary.textContent = label;
    if (role) role.hidden = !ready;
    if (warn) {
      warn.hidden = !(ready && count > 0);
      warn.title = count > 0 ? issue : "";
    }
    if (summaryBtn) {
      summaryBtn.setAttribute("aria-label", (ready ? "Working range, " : "") + (issue ? label + ", " + issue : label));
    }
  }

  function formatRangeSize(dim) {
    if (!dim || !dim.rows || !dim.cols) return "";
    return unitLabel(dim.rows, "row", "rows") + " × " + unitLabel(dim.cols, "variable", "variables");
  }

  function isBlankCell(v) {
    return v == null || (typeof v === "string" && v.trim() === "");
  }

  /* Problems that should pull the user into Data Preparation before analysis.
     The shortcut counts records that contain a missing value, not blank cells.
     A completely empty row is an empty row, not a record with missing values. */
  function countDataProblems(values) {
    var recordsWithMissing = 0;
    var emptyRows = 0;
    var blankHeaders = 0;
    if (!values || values.length < 2) {
      return { missing: 0, recordsWithMissing: 0, emptyRows: 0, blankHeaders: 0, label: "" };
    }
    var header = values[0] || [];
    var width = 0;
    for (var r = 0; r < values.length; r++) {
      var len = values[r] ? values[r].length : 0;
      if (len > width) width = len;
    }
    for (var c = 0; c < width; c++) {
      if (isBlankCell(header[c])) blankHeaders++;
    }
    for (var i = 1; i < values.length; i++) {
      var row = values[i] || [];
      var blanks = 0;
      var filled = 0;
      for (var j = 0; j < width; j++) {
        if (isBlankCell(row[j])) blanks++;
        else filled++;
      }
      if (!filled) emptyRows++;
      else if (blanks > 0) recordsWithMissing++;
    }
    var label = "";
    if (recordsWithMissing > 0) {
      label = unitLabel(recordsWithMissing, "record with missing values", "records with missing values");
    }
    else if (emptyRows > 0) label = unitLabel(emptyRows, "empty row", "empty rows") + " detected";
    else if (blankHeaders > 0) {
      label = unitLabel(blankHeaders, "column has no header", "columns have no header");
    }
    return {
      missing: recordsWithMissing,
      recordsWithMissing: recordsWithMissing,
      emptyRows: emptyRows,
      blankHeaders: blankHeaders,
      label: label
    };
  }

  function describeWorksheetData(values, address) {
    var addr = (address || "").trim();
    var parts = splitExcelAddress(addr);
    var dim = dimensionsFromValues(values) || dimensionsFromA1(parts.a1);
    var problems = countDataProblems(values);
    return {
      headline: formatRangeHeadline(addr),
      size: formatRangeSize(dim),
      issueLabel: problems.label,
      problems: problems
    };
  }

  function syncDataPrepShortcut(issueLabel) {
    var bar = document.getElementById("hubWdataBar");
    var issueText = document.getElementById("hubDataIssueText");
    var reviewBtn = document.getElementById("hubDataReviewBtn");
    var label = issueLabel || "";
    if (bar) bar.classList.toggle("has-data-issues", !!label);
    if (issueText) issueText.textContent = label;
    if (reviewBtn) {
      reviewBtn.setAttribute("aria-label", label ? label + " · Review data" : "Review data");
    }
    syncCompactSummary();
  }

  function setRangeSize(text) {
    var sizeEl = document.getElementById("hubRangeSizeLabel");
    if (sizeEl) sizeEl.textContent = text || "";
  }

  function columnIndexFor(headers, data) {
    var name = data && (data.column || data.variableName || data.colName);
    var i;
    if (name) {
      for (i = 0; i < headers.length; i++) {
        if (String(headers[i]).trim() === String(name).trim()) return i;
      }
      return -1;
    }
    var idx = data && data.columnIndex != null ? Number(data.columnIndex) : -1;
    if (idx >= 0 && idx < headers.length) return idx;
    return -1;
  }

  function seriesFromColumn(rows, idx, trim, transform) {
    var data = [];
    var i;
    for (i = 0; i < rows.length; i++) {
      var cell = rows[i] ? rows[i][idx] : null;
      if (cell === "" || cell == null) continue;
      var num = typeof cell === "number" ? cell : parseFloat(cell);
      if (num === num) data.push(num);
    }
    var minPct = trim && trim.min != null ? Number(trim.min) : 0;
    var maxPct = trim && trim.max != null ? Number(trim.max) : 100;
    if ((minPct > 0 || maxPct < 100) && data.length) {
      var sorted = data.slice().sort(function (a, b) { return a - b; });
      var lower = sorted[Math.floor((sorted.length - 1) * minPct / 100)];
      var upper = sorted[Math.floor((sorted.length - 1) * maxPct / 100)];
      data = data.filter(function (v) { return v >= lower && v <= upper; });
    }
    var t = transform || "none";
    if (t === "ln") return data.map(function (v) { return Math.log(v); }).filter(function (v) { return v === v && isFinite(v); });
    if (t === "log10") return data.map(function (v) { return Math.log10(v); }).filter(function (v) { return v === v && isFinite(v); });
    if (t === "sqrt") return data.map(function (v) { return Math.sqrt(v); }).filter(function (v) { return v === v && isFinite(v); });
    if (t === "square") return data.map(function (v) { return v * v; });
    if (t === "reciprocal") return data.map(function (v) { return v === 0 ? NaN : 1 / v; }).filter(function (v) { return v === v && isFinite(v); });
    if (t === "z" && data.length) {
      var mean = data.reduce(function (a, b) { return a + b; }, 0) / data.length;
      var sd = Math.sqrt(data.reduce(function (acc, v) { return acc + (v - mean) * (v - mean); }, 0) / data.length);
      if (!(sd > 0)) return data.slice();
      return data.map(function (v) { return (v - mean) / sd; });
    }
    if (t === "minmax" && data.length) {
      var lo = Math.min.apply(null, data);
      var hi = Math.max.apply(null, data);
      if (!(hi > lo)) return data.slice();
      return data.map(function (v) { return (v - lo) / (hi - lo); });
    }
    return data;
  }

  function fillDescriptive(descriptive, nums) {
    if (!descriptive || !nums.length) return;
    var sorted = nums.slice().sort(function (a, b) { return a - b; });
    var n = nums.length;
    var mean = nums.reduce(function (a, b) { return a + b; }, 0) / n;
    var variance = n > 1 ? nums.reduce(function (acc, v) { return acc + (v - mean) * (v - mean); }, 0) / (n - 1) : 0;
    var sd = Math.sqrt(variance);
    descriptive.mean = mean;
    descriptive.stdDev = sd;
    descriptive.variance = variance;
    descriptive.min = sorted[0];
    descriptive.max = sorted[n - 1];
    descriptive.range = sorted[n - 1] - sorted[0];
    descriptive.n = n;
    if (n % 2) descriptive.median = sorted[(n - 1) / 2];
    else descriptive.median = (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  }

  /**
   * Replace a stored univariate run with the rows just read from the sheet.
   * A sampled run is left as the user configured it.
   */
  function patchStoredAnalysis(data, values, address) {
    if (!data || !values || values.length < 2) return false;
    if (data.sample && data.sample.mode === "sample") return false;
    var headers = values[0] || [];
    var idx = columnIndexFor(headers, data);
    if (idx < 0) return false;
    var rows = values.slice(1).map(function (row) { return (row || []).slice(); });
    var nums = seriesFromColumn(rows, idx, data.trim, data.transform);
    if (!nums.length) return false;
    data.sourceHeaders = headers.slice();
    data.sourceRows = rows;
    data.sourceRowsAll = rows.map(function (row) { return row.slice(); });
    data.columnIndex = idx;
    data.rowFilterActive = false;
    if (address) data.dataSource = address;
    var existing = data.values;
    var oneDimensional = !existing || !existing.length || !Array.isArray(existing[0]);
    if (oneDimensional) {
      data.values = nums.slice();
      data.rawData = nums.slice();
      data.data = nums.slice();
      data.n = nums.length;
    }
    fillDescriptive(data.descriptive, nums);
    return true;
  }

  function patchStoredJson(storage, key, values, address) {
    if (!storage) return;
    var raw;
    try { raw = storage.getItem(key); } catch (e) { return; }
    if (!raw) return;
    try {
      var parsed = JSON.parse(raw);
      var body = parsed && parsed.data ? parsed.data : parsed;
      if (!patchStoredAnalysis(body, values, address)) return;
      storage.setItem(key, JSON.stringify(parsed));
    } catch (e) {}
  }

  function syncAnalysisSnapshots(values, address) {
    var live = window.__hubUnivariateLive;
    if (live && live.data && patchStoredAnalysis(live.data, values, address)) {
      try { sessionStorage.setItem("univariateHubRunData", JSON.stringify(live)); } catch (e) {}
    }
    patchStoredJson(window.sessionStorage, "univariateHubRunData", values, address);
    patchStoredJson(window.sessionStorage, "univariateResults", values, address);
    patchStoredJson(window.localStorage, "univariateRunResultPayload", values, address);
    patchStoredJson(window.localStorage, "univariateResults", values, address);
  }

  function viewsAreOpen() {
    var host = window.StatisticoDialogHost;
    if (host && typeof host.hasOpenDialog === "function" && host.hasOpenDialog()) return true;
    if (window.HubResultsBridge && typeof window.HubResultsBridge.hasActive === "function" && window.HubResultsBridge.hasActive()) return true;
    return false;
  }

  var refreshTimer = null;
  function scheduleInputRefresh() {
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = setTimeout(function () {
      refreshTimer = null;
      if (viewsAreOpen()) return;
      refreshGlobalRange();
    }, 400);
  }

  function watchWorksheetChanges() {
    if (typeof Excel === "undefined" || !Excel.run) return Promise.resolve();
    return Excel.run(function (ctx) {
      ctx.workbook.worksheets.onChanged.add(function () {
        if (viewsAreOpen()) return;
        scheduleInputRefresh();
      });
      return ctx.sync();
    }).catch(function (e) {
      console.warn("worksheet change watch:", e);
    });
  }

  function applyRangeData(values, address) {
    if (!values || values.length < 2) {
      setRangeSize("");
      return showRangeState("Need a header row and at least 1 data row", true);
    }
    var summary = describeWorksheetData(values, address);
    showRangeState(summary.headline || "Range loaded", false);
    setRangeSize(summary.size);
    syncDataPrepShortcut(summary.issueLabel);
    updateSourceLabel();
    if (window.StatisticoGlobalRange) {
      StatisticoGlobalRange.save(values, address || "", rangeMode);
    }
    if (!viewsAreOpen()) syncAnalysisSnapshots(values, address);
  }

  var EMPTY_SHEET_MESSAGE = "This worksheet is empty. Add a header row and at least one data row, or load the demo data.";

  function worksheetHasTable(values) {
    if (!values || values.length < 2) return false;
    var r, c, row, cell;
    for (r = 0; r < values.length; r++) {
      row = values[r] || [];
      for (c = 0; c < row.length; c++) {
        cell = row[c];
        if (cell != null && String(cell).trim() !== "") return true;
      }
    }
    return false;
  }

  function emptySheetResult() {
    return { error: EMPTY_SHEET_MESSAGE, emptySheet: true };
  }

  function usedRangeIsMissing(err) {
    var code = err && (err.code || "");
    var msg = (err && err.message) || "";
    return code === "ItemNotFound" || /ItemNotFound|doesn't exist|does not exist|requested resource/i.test(msg);
  }

  /**
   * Read a worksheet range for a module dialog (does not change the hub data-source bar).
   * mode: "prompt" (Excel Select Data) or "selection" (current Excel selection).
   */
  var rangeCaptureSerial = 0;

  function captureRangeForDialog(mode, promptText, name) {
    var serial = ++rangeCaptureSerial;
    function current() { return serial === rangeCaptureSerial; }

    if (mode === "used") {
      return Excel.run(function (ctx) {
        var rng = ctx.workbook.worksheets.getActiveWorksheet().getUsedRange();
        rng.load(["values", "address"]);
        return ctx.sync().then(function () {
          if (!worksheetHasTable(rng.values)) return emptySheetResult();
          if (!current()) return { values: rng.values, address: rng.address, mode: "used" };
          rangeMode = "used";
          hubSyncRangeModeUI("used");
          applyRangeData(rng.values, rng.address);
          return { values: rng.values, address: rng.address, mode: "used" };
        });
      }).catch(function (e) {
        if (usedRangeIsMissing(e)) return emptySheetResult();
        return { error: (e && e.message) || "Could not read the worksheet range." };
      });
    }

    if (mode === "named") {
      if (!name) return Promise.resolve({ error: "Choose a named range." });
      return Excel.run(function (ctx) {
        var listed = ctx.workbook.names.load("items/name");
        return ctx.sync().then(function () {
          var match = null;
          (listed.items || []).some(function (item) {
            if (item.name === name) { match = item; return true; }
            return false;
          });
          if (!match) throw new Error("Could not find the named range \"" + name + "\".");
          var rng = match.getRange();
          rng.load(["values", "address"]);
          return ctx.sync().then(function () {
            if (!rng.values || rng.values.length < 2) {
              return { error: "That named range needs a header row plus at least one data row." };
            }
            if (!current()) return { values: rng.values, address: rng.address, mode: "named" };
            rangeMode = "named";
            hubSyncRangeModeUI("named");
            applyRangeData(rng.values, rng.address);
            return { values: rng.values, address: rng.address, mode: "named" };
          });
        });
      }).catch(function (e) {
        return { error: (e && e.message) || "Could not read that named range." };
      });
    }

    if (mode === "selection") {
      return Excel.run(function (ctx) {
        var rng = ctx.workbook.getSelectedRange();
        rng.load(["values", "address"]);
        return ctx.sync().then(function () {
          if (!rng.values || rng.values.length < 2) {
            return { error: "Selection too small — needs a header row plus data." };
          }
          if (!current()) return { values: rng.values, address: rng.address, mode: "selection" };
          rangeMode = "selection";
          hubSyncRangeModeUI("selection");
          applyRangeData(rng.values, rng.address);
          return { values: rng.values, address: rng.address, mode: "selection" };
        });
      }).catch(function (e) {
        return { error: (e && e.message) || "Could not read the current selection." };
      });
    }

    return new Promise(function (resolve) {
      if (!Office.context.document || !Office.context.document.bindings) {
        resolve({ error: "Range picker unavailable in this host." });
        return;
      }
      if (lastPromptBindingId) {
        releasePromptBinding(lastPromptBindingId);
        lastPromptBindingId = null;
      }
      var bindingId = "statisticoDlgRange_" + Date.now();
      Office.context.document.bindings.addFromPromptAsync(
        Office.BindingType.Matrix,
        {
          id: bindingId,
          promptText: promptText || "Select the table to chart (header row + data)."
        },
        function (result) {
          if (result.status !== Office.AsyncResultStatus.Succeeded) {
            resolve({
              error: (result.error && result.error.message) || "Range selection cancelled."
            });
            return;
          }
          var id = (result.value && result.value.id) || bindingId;
          lastPromptBindingId = id;
          Excel.run(function (ctx) {
            var binding = ctx.workbook.bindings.getItem(id);
            var rng = binding.getRange();
            rng.load(["values", "address"]);
            return ctx.sync().then(function () {
              if (!current()) {
                resolve({ values: rng.values, address: rng.address, mode: "prompt" });
                return;
              }
              rangeMode = "prompt";
              hubSyncRangeModeUI("prompt");
              applyRangeData(rng.values, rng.address);
              resolve({ values: rng.values, address: rng.address, mode: "prompt" });
            });
          })
            .catch(function () {
              resolve({ error: "Could not read the prompted range." });
            })
            .then(function () {
              releasePromptBinding(id);
              if (lastPromptBindingId === id) lastPromptBindingId = null;
            });
        }
      );
    });
  }

  function showRangeState(text, isError) {
    var addrEl = document.getElementById("hubRangeBadgeText");
    var okIcon = document.getElementById("hubRangeOkIcon");
    var bar = document.getElementById("hubWdataBar");
    var pending = /loading|detecting|select a range/i.test(text || "");
    if (addrEl) {
      addrEl.textContent = text;
      addrEl.title = text;
    }
    if (okIcon) {
      okIcon.style.display = isError || pending ? "none" : "";
    }
    if (bar) {
      bar.classList.toggle("is-error", !!isError);
      bar.classList.toggle("is-ready", !isError && !pending);
      if (isError || pending) closeRangePicker();
    }
    if (isError || pending) {
      setRangeSize("");
      syncDataPrepShortcut("");
    } else updateSourceLabel();
    syncCompactSummary();
    if (isError && window.StatisticoGlobalRange) {
      StatisticoGlobalRange.clear();
    }
  }

  function toggleDataCard(event) {
    if (event) event.stopPropagation();
    var bar = document.getElementById("hubWdataBar");
    if (!bar || !bar.classList.contains("is-ready")) {
      toggleRangePicker(event);
      return;
    }
    closeRangeInfo();
    var open = !bar.classList.contains("is-open");
    bar.classList.toggle("is-open", open);
    var details = document.getElementById("hubDataDetails");
    if (details) details.hidden = !open;
    var summaryBtn = document.getElementById("hubDataSummaryBtn");
    if (summaryBtn) summaryBtn.setAttribute("aria-expanded", open ? "true" : "false");
    if (!open) closeRangePicker();
  }

  function toggleRangePicker(event) {
    if (event) event.stopPropagation();
    closeRangeInfo();
    var pop = document.getElementById("hubRangePopover");
    if (!pop) return;
    var opening = !pop.classList.contains("open");
    pop.classList.toggle("open");
    if (opening) hubSyncRangeModeUI(rangeMode);
    else {
      var namedPanel = document.getElementById("hubNamedRangePanel");
      if (namedPanel && rangeMode !== "named") namedPanel.style.display = "none";
    }
  }

  function closeRangePicker() {
    var pop = document.getElementById("hubRangePopover");
    if (pop) pop.classList.remove("open");
  }

  function toggleRangeInfo(event) {
    if (event) event.stopPropagation();
    var box = document.getElementById("hubRangeInfo");
    if (box) box.classList.toggle("open");
  }

  function closeRangeInfo() {
    var box = document.getElementById("hubRangeInfo");
    if (box) box.classList.remove("open");
  }

  if (typeof Office !== "undefined" && Office.onReady) Office.onReady(async function (info) {
    if (info.host !== Office.HostType.Excel) return;
    await loadNamedRanges();
    await watchSelection();
    await watchWorksheetChanges();
    var gr = window.StatisticoGlobalRange && StatisticoGlobalRange.load();
    if (gr && gr.values && gr.values.length >= 2) {
      rangeMode = gr.mode === "manual" ? "used" : (gr.mode || "used");
      hubSyncRangeModeUI(rangeMode);
      if (rangeMode === "used") {
        // Re-read the live sheet instead of trusting the stored snapshot,
        // which may predate edits made since it was captured.
        await autoDetectRange();
      } else if (rangeMode === "prompt") {
        await loadFromStoredAddress();
      } else {
        applyRangeData(gr.values, gr.address);
      }
    } else {
      await autoDetectRange();
    }
  });

  window.hubSetRangeMode = setRangeMode;
  window.hubPickRangeMode = pickRangeMode;
  window.hubRefreshGlobalRange = refreshGlobalRange;
  window.hubRefreshInputAfterViewsClosed = scheduleInputRefresh;
  window.hubLoadFromNamedRange = loadFromNamedRange;
  window.hubToggleDataCard = toggleDataCard;
  window.hubToggleRangePicker = toggleRangePicker;
  window.hubToggleRangeInfo = toggleRangeInfo;
  function listNamedRangesForDialog() {
    return Excel.run(function (ctx) {
      var names = ctx.workbook.names.load("items");
      return ctx.sync().then(function () {
        return (names.items || []).map(function (item) { return item.name; }).filter(Boolean);
      });
    }).catch(function () { return []; });
  }

  window.hubCaptureRange = captureRangeForDialog;
  window.hubListNamedRanges = listNamedRangesForDialog;
  window.StatisticoHubRange = {
    describeWorksheetData: describeWorksheetData,
    countDataProblems: countDataProblems,
    formatRangeSize: formatRangeSize,
    applyRangeData: applyRangeData,
    patchStoredAnalysis: patchStoredAnalysis
  };
  if (typeof module === "object" && module.exports) {
    module.exports = window.StatisticoHubRange;
  }

  document.addEventListener("click", function (ev) {
    var pop = document.getElementById("hubRangePopover");
    var customizeBtn = document.getElementById("hubRangeCustomizeBtn");
    var infoBox = document.getElementById("hubRangeInfo");
    var infoBtn = document.getElementById("hubRangeInfoBtn");
    var summaryBtn = document.getElementById("hubDataSummaryBtn");
    var details = document.getElementById("hubDataDetails");
    var bar = document.getElementById("hubWdataBar");
    if (pop && customizeBtn && !pop.contains(ev.target) && !customizeBtn.contains(ev.target) && !(summaryBtn && summaryBtn.contains(ev.target))) {
      closeRangePicker();
    }
    if (bar && bar.classList.contains("is-open") && details && !details.contains(ev.target) && !(summaryBtn && summaryBtn.contains(ev.target)) && !(pop && pop.contains(ev.target))) {
      bar.classList.remove("is-open");
    }
    if (infoBox && infoBtn && !infoBox.contains(ev.target) && !infoBtn.contains(ev.target)) {
      closeRangeInfo();
    }
  });
})();
