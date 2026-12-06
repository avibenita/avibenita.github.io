/* Live factor-analysis workflow: draggable scree cutoff, rotation switch,
   item pruning, biplot selection, and Excel score export. */
(function () {
  if (!window.FactorSandbox || typeof renderScree !== "function") return;

  var session = null;
  var pendingRaw = null;
  var chartDragBound = false;
  var syncTimer = 0;
  var kFrame = 0;
  var kQueued = null;

  var origScree = renderScree;
  var origLoadings = renderLoadingsTable;
  var origScatter = renderScoreScatter;
  var origHead = renderSimpleTableHead;
  var origBundle = window.populateFactorBundle;
  var origView = window.populateFactorViewData;
  var origSlider = window.onLoadingSliderChange;

  function num(v) {
    var n = typeof parseMaybeNumber === "function" ? parseMaybeNumber(v) : Number(v);
    return typeof n === "number" ? n : NaN;
  }

  function fmt(v) {
    if (typeof formatNumber === "function") return formatNumber(v);
    return isFinite(v) ? Number(v).toFixed(3) : "—";
  }

  function fmtP(p) {
    if (!isFinite(p)) return "—";
    if (p < 0.001) return "< 0.001";
    return Number(p).toFixed(3);
  }

  function fmtTick(v) {
    var n = Number(v);
    if (!isFinite(n)) return "";
    if (Math.abs(n - Math.round(n)) < 1e-8) return String(Math.round(n));
    return fmt(n);
  }

  function fmtCount(v) {
    var n = Number(v);
    if (!isFinite(n)) return v == null || v === "" ? "—" : String(v);
    return String(Math.round(n));
  }

  function factorName(i) {
    var custom = session && session.names[i];
    if (custom && String(custom).trim()) return String(custom).trim();
    return "Factor " + (i + 1);
  }

  function factorNames() {
    var k = session && session.solution ? session.solution.k : 0;
    var names = [];
    for (var i = 0; i < k; i++) names.push(factorName(i));
    return names;
  }

  function activeLabels() {
    if (!session) return [];
    return session.labels.filter(function (lb) { return !session.dropped[lb]; });
  }

  function status(text) {
    var el = document.getElementById("faLiveStatus");
    if (el) el.textContent = text || "";
  }

  function ensureChrome() {
    if (!document.getElementById("faLiveStyle")) {
      var style = document.createElement("style");
      style.id = "faLiveStyle";
      style.textContent = [
        ".fa-live-strip{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px;}",
        ".fa-live-strip div{flex:1;min-width:120px;background:rgba(12,22,36,.72);border:1px solid rgba(255,165,120,.35);border-radius:8px;padding:8px 10px;}",
        ".fa-live-strip span{display:block;color:rgba(255,255,255,.62);font-size:.72rem;letter-spacing:.03em;text-transform:uppercase;}",
        ".fa-live-strip b{display:block;color:#fff;font-size:1.05rem;margin-top:2px;}",
        ".fa-method-switch button{background:rgba(15,23,42,.9);color:#d7e7f7;border:1px solid rgba(120,200,255,.28);border-radius:999px;padding:6px 10px;font-size:.78rem;cursor:pointer;}",
        ".fa-method-switch button.active{background:rgba(255,165,120,.2);border-color:rgb(255,165,120);color:#fff;font-weight:700;}",
        ".fa-method-switch{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;}",
        ".fa-phi{margin-top:10px;border:1px solid rgba(120,200,255,.25);border-radius:8px;background:rgba(12,22,36,.45);padding:8px 10px;}",
        ".fa-phi summary{cursor:pointer;color:rgb(120,200,255);font-weight:700;}",
        ".fa-phi .hot{background:rgba(255,165,120,.28);font-weight:700;}",
        ".fa-keep{display:inline-flex;align-items:center;gap:6px;}",
        ".fa-keep input{accent-color:rgb(255,165,120);}",
        ".fa-badge{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:999px;font-size:.68rem;font-weight:700;vertical-align:middle;}",
        ".fa-badge.cross{background:rgba(251,191,36,.18);color:#fbbf24;}",
        ".fa-badge.low{background:rgba(251,113,133,.16);color:#fb7185;}",
        ".fa-dropped{opacity:.45;}",
        ".fa-eigen-keep td{background:rgba(120,200,255,.1);font-weight:650;}",
        ".fa-factor-name{cursor:text;border-bottom:1px dashed rgba(255,165,120,.7);}",
        ".fa-scale-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;margin-top:8px;}",
        ".fa-scale-card{background:rgba(12,22,36,.55);border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:8px 10px;}",
        ".fa-scale-card b{color:#fff;cursor:text;}",
        ".fa-export-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;}",
        ".fa-export-btn,.fa-refit-btn{background:rgb(255,165,120);color:#1a120c;border:none;border-radius:8px;padding:7px 12px;font-weight:700;cursor:pointer;}",
        ".fa-refit-btn{background:transparent;color:rgb(255,165,120);border:1px solid rgb(255,165,120);}",
        ".fa-inline-select{background:rgba(15,23,42,.95);color:#d7e7f7;border:1px solid rgba(120,200,255,.35);border-radius:8px;padding:6px 8px;}",
        "#faLiveStatus{color:rgba(255,255,255,.7);font-size:.78rem;}",
        ".fa-solution-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin:0 0 10px;padding:8px 12px;background:#121820;border:1px solid rgba(255,255,255,.1);border-radius:10px;position:sticky;top:0;z-index:6;}",
        ".fa-solution-bar .fa-sol{min-width:0;}",
        ".fa-solution-bar .fa-sol span{display:block;color:rgba(255,255,255,.55);font-size:.68rem;letter-spacing:.04em;text-transform:uppercase;}",
        ".fa-solution-bar .fa-sol b{display:block;color:#fff;font-size:.86rem;font-weight:700;white-space:nowrap;}",
        ".fa-sol-status{font-size:.75rem;font-weight:700;padding:3px 8px;border-radius:999px;}",
        ".fa-sol-status.base{color:#4ade80;background:rgba(74,222,128,.12);}",
        ".fa-sol-status.explore{color:#fbbf24;background:rgba(251,191,36,.14);}",
        ".fa-sol-reset{margin-left:auto;background:transparent;color:#67e8f9;border:1px solid rgba(103,232,249,.45);border-radius:8px;padding:6px 10px;font-weight:700;cursor:pointer;}",
        ".fa-sol-reset:disabled{opacity:.4;cursor:default;}",
        ".fa-threshold-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 12px 0;}",
        ".fa-threshold-bar button{background:rgba(255,255,255,.04);color:var(--text-secondary,#c5d0dc);border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:6px 10px;cursor:pointer;text-align:left;}",
        ".fa-threshold-bar button.active{border-color:rgba(103,232,249,.55);color:#67e8f9;}",
        ".fa-threshold-bar button b{display:block;font-size:1.05rem;}",
        ".fa-threshold-bar button.clear b{color:#4ade80;}",
        ".fa-threshold-bar button.cross b{color:#fbbf24;}",
        ".fa-threshold-bar button.none b{color:#94a3b8;}",
        ".fa-threshold-defining{flex:1 1 180px;color:rgba(255,255,255,.62);font-size:.75rem;}",
        ".fa-mode-switch{display:inline-flex;gap:4px;margin-right:8px;}",
        ".fa-mode-switch button{background:transparent;color:rgba(255,255,255,.7);border:1px solid rgba(255,255,255,.16);border-radius:999px;padding:4px 10px;cursor:pointer;font-size:.75rem;font-weight:700;}",
        ".fa-mode-switch button.active{background:rgba(56,168,218,.18);border-color:#38a8da;color:#fff;}",
        ".fa-structure-map{padding:4px 10px 8px;overflow:visible;}",
        ".fa-vmap{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:flex-start;}",
        ".fa-vmap svg{flex:1 1 180px;width:180px;max-width:260px;height:auto;display:block;}",
        ".fa-loads-panel>summary{cursor:pointer;list-style:none;}",
        ".fa-loads-panel>summary::-webkit-details-marker{display:none;}",
        ".fa-loads-panel>summary::before{content:'▸  ';}",
        ".fa-loads-panel[open]>summary::before{content:'▾  ';}",
        ".fa-loads-panel>summary.viz-title{margin-bottom:0;}",
        ".fa-loads-panel[open]>summary.viz-title{margin-bottom:8px;}",
        ".fa-structure-map .node{cursor:pointer;}",
        ".fa-map-note{margin:0 12px 4px;color:rgba(255,255,255,.5);font-size:.72rem;}",
        ".fa-compare{margin-top:12px;}",
        ".fa-compare-note{margin:0 0 8px;color:rgba(255,255,255,.62);font-size:.75rem;line-height:1.4;}",
        ".fa-compare-row{display:flex;flex-wrap:wrap;gap:8px;}",
        ".fa-compare-card{flex:1 1 240px;background:rgba(12,22,36,.72);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:8px 10px;}",
        ".fa-compare-card.active{border-color:rgb(255,165,120);}",
        ".fa-compare-card header{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;}",
        ".fa-compare-card header b{color:#fff;font-size:.9rem;}",
        ".fa-compare-card button{background:transparent;color:#67e8f9;border:1px solid rgba(103,232,249,.45);border-radius:8px;padding:3px 8px;font-weight:700;cursor:pointer;}",
        ".fa-compare-card button:disabled{color:#4ade80;border-color:rgba(74,222,128,.4);cursor:default;}",
        ".fa-compare-metrics{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;font-size:.74rem;color:rgba(255,255,255,.68);}",
        ".fa-compare-metrics b{color:#fff;font-weight:700;text-align:right;}",
        ".fa-rot-compare{margin-top:10px;border:1px solid rgba(120,200,255,.25);border-radius:8px;background:rgba(12,22,36,.45);padding:8px 10px;}",
        ".fa-rot-compare summary{cursor:pointer;color:rgb(120,200,255);font-weight:700;}",
        ".fa-rot-compare .fa-compare-note{color:inherit;opacity:.8;}",
        ".fa-rot-compare .fa-compare-card{flex:1 1 180px;}"
      ].join("");
      document.head.appendChild(style);
    }

    var cardBody = document.querySelector(".card-body");
    if (cardBody && !document.getElementById("faSolutionBar")) {
      var bar = document.createElement("div");
      bar.id = "faSolutionBar";
      bar.className = "fa-solution-bar";
      bar.innerHTML = "<div class='fa-sol'><span>Extraction</span><b id='faSolMethod'>—</b></div>"
        + "<div class='fa-sol'><span>Rotation</span><b id='faSolRotation'>—</b></div>"
        + "<div class='fa-sol'><span>Factors</span><b id='faSolK'>—</b></div>"
        + "<div class='fa-sol'><span>Variables</span><b id='faSolVars'>—</b></div>"
        + "<div class='fa-sol'><span>Observations</span><b id='faSolObs'>—</b></div>"
        + "<span class='fa-sol-status base' id='faSolStatus'>Baseline</span>"
        + "<button type='button' class='fa-sol-reset' id='faResetSolution' disabled>Reset</button>";
      cardBody.insertBefore(bar, cardBody.firstChild);
      document.getElementById("faResetSolution").addEventListener("click", resetSolution);
    }

    var loadingsPanel = document.getElementById("loadingsBody");
    var loadingsCard = loadingsPanel && loadingsPanel.closest ? loadingsPanel.closest(".stat-panel") : null;
    if (loadingsCard && !document.getElementById("faThresholdBar")) {
      var heading = loadingsCard.querySelector(".stat-panel-heading");
      if (heading && !document.getElementById("faModeSwitch")) {
        var modes = document.createElement("div");
        modes.className = "fa-mode-switch";
        modes.id = "faModeSwitch";
        modes.innerHTML = "<button type='button' data-mode='matrix' class='active'>Matrix</button><button type='button' data-mode='map'>Structure map</button>";
        heading.insertBefore(modes, heading.firstChild);
        modes.addEventListener("click", function (ev) {
          var btn = ev.target.closest ? ev.target.closest("button") : null;
          if (!btn || !session) return;
          session.viewMode = btn.getAttribute("data-mode") || "matrix";
          paintDisplayMode();
          paintStructureMap();
        });
      }
      var counts = document.createElement("div");
      counts.id = "faThresholdBar";
      counts.className = "fa-threshold-bar";
      loadingsCard.insertBefore(counts, loadingsCard.querySelector(".stat-panel-body"));
      counts.addEventListener("click", function (ev) {
        var btn = ev.target.closest ? ev.target.closest("button") : null;
        if (!btn || !session) return;
        var next = btn.getAttribute("data-filter");
        session.listFilter = session.listFilter === next ? "all" : next;
        renderLoadingsTable();
        paintThreshold();
        paintStructureMap();
      });
      var map = document.createElement("div");
      map.id = "faStructureMap";
      map.className = "fa-structure-map";
      map.hidden = true;
      var note = document.createElement("p");
      note.id = "faMapNote";
      note.className = "fa-map-note";
      note.hidden = true;
      note.textContent = "Line thickness is absolute loading. Solid lines are positive loadings; dashed lines are negative. Click a factor or a variable to isolate its profile.";
      var body = loadingsCard.querySelector(".stat-panel-body");
      loadingsCard.insertBefore(note, body);
      loadingsCard.insertBefore(map, body);
      map.addEventListener("click", onStructureMapClick);
    }

    var loadings = document.getElementById("loadingsBody");
    var panel = loadings && loadings.closest ? loadings.closest(".stat-panel") : null;
    if (panel && !document.getElementById("faPhiDrawer")) {
      var phi = document.createElement("details");
      phi.className = "fa-phi";
      phi.id = "faPhiDrawer";
      phi.innerHTML = "<summary>Factor correlation matrix Φ</summary><div id='faPhiBody'></div>";
      panel.appendChild(phi);
    }

    if (!document.getElementById("faScaleCards")) {
      var grid = document.getElementById("factorGroupGrid");
      if (grid && grid.parentNode) {
        var host = document.createElement("div");
        host.id = "faScaleCards";
        grid.parentNode.insertBefore(host, grid.nextSibling);
      }
    }

    var factorGrid = document.getElementById("factorGroupGrid");
    var factorCard = factorGrid && factorGrid.closest ? factorGrid.closest(".viz-card") : null;
    if (factorCard && factorCard.parentNode && !document.getElementById("faRotCompare")) {
      var rotationCompare = document.createElement("details");
      rotationCompare.id = "faRotCompare";
      rotationCompare.className = "fa-rot-compare";
      rotationCompare.innerHTML = "<summary>Compare rotations</summary><div id='faRotCompareBody'></div>";
      factorCard.parentNode.insertBefore(rotationCompare, factorCard.nextSibling);
      rotationCompare.addEventListener("click", function (ev) {
        var btn = ev.target.closest ? ev.target.closest("button[data-rotation]") : null;
        if (!btn || btn.disabled) return;
        setRotation(btn.getAttribute("data-rotation"));
      });
    }

    var extraction = document.getElementById("tab-extraction");
    if (extraction && !document.getElementById("faCompare")) {
      var compare = document.createElement("section");
      compare.id = "faCompare";
      compare.className = "fa-compare";
      var screeRow = extraction.querySelector(".extraction-main-row");
      if (screeRow && screeRow.parentNode) screeRow.parentNode.insertBefore(compare, screeRow.nextSibling);
      else extraction.appendChild(compare);
      compare.addEventListener("click", function (ev) {
        var btn = ev.target.closest ? ev.target.closest("button[data-k]") : null;
        if (!btn || btn.disabled) return;
        setK(Number(btn.getAttribute("data-k")));
      });
    }

    var methodEl = document.getElementById("extractMethod");
    if (methodEl && !document.getElementById("faMethodSwitch")) {
      var field = methodEl.closest ? methodEl.closest(".stat-field") : methodEl.parentNode;
      var methods = document.createElement("div");
      methods.className = "fa-method-switch";
      methods.id = "faMethodSwitch";
      [["PCA", "PCA"], ["PAF", "Principal axis"], ["ML", "Maximum likelihood"]].forEach(function (pair) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.setAttribute("data-method", pair[0]);
        btn.textContent = pair[1];
        btn.addEventListener("click", function () { setMethod(pair[0]); });
        methods.appendChild(btn);
      });
      if (field && field.parentNode) field.parentNode.insertBefore(methods, field.nextSibling);
    }

    if (!document.getElementById("faRmsea") && document.getElementById("rmsrValue")) {
      var body = document.getElementById("rmsrValue").closest(".stat-panel-body");
      if (body) {
        body.insertAdjacentHTML("beforeend",
          "<div class='stat-field'><span class='stat-label'>RMSEA</span><span class='stat-value' id='faRmsea'>—</span></div>"
          + "<div class='stat-field'><span class='stat-label'>TLI</span><span class='stat-value' id='faTli'>—</span></div>");
      }
    }

    var scatterControls = document.querySelector(".score-scatter-controls");
    if (scatterControls && !document.getElementById("faScoreMethod")) {
      var sel = document.createElement("select");
      sel.id = "faScoreMethod";
      sel.className = "fa-inline-select";
      ["Regression", "Bartlett", "Anderson-Rubin"].forEach(function (name) {
        var opt = document.createElement("option");
        opt.value = name;
        opt.textContent = name;
        sel.appendChild(opt);
      });
      sel.addEventListener("change", function () { setScoreMethod(sel.value); });
      scatterControls.appendChild(sel);
      var dim = document.createElement("button");
      dim.type = "button";
      dim.id = "faPlot3dBtn";
      dim.className = "fa-refit-btn";
      dim.textContent = "3D";
      dim.addEventListener("click", function () {
        if (!session) return;
        session.plot3d = !session.plot3d;
        dim.classList.toggle("active", !!session.plot3d);
        if (typeof renderScoreScatter === "function") renderScoreScatter();
      });
      scatterControls.appendChild(dim);
    }
    var scatterCard = document.getElementById("scoreScatterChart");
    if (scatterCard && !document.getElementById("faRefitBtn")) {
      var bar = document.createElement("div");
      bar.className = "fa-export-bar";
      bar.style.marginTop = "8px";
      bar.innerHTML = "<button type='button' class='fa-refit-btn' id='faRefitBtn'>Refit without selected outliers</button>"
        + "<button type='button' class='fa-export-btn' id='faExportBtn'>Export factor scores to Excel</button>"
        + "<span id='faLiveStatus'></span>";
      scatterCard.parentNode.insertBefore(bar, scatterCard.nextSibling);
      document.getElementById("faRefitBtn").addEventListener("click", refitWithoutSelected);
      document.getElementById("faExportBtn").addEventListener("click", exportScores);
    }

    var slider = document.getElementById("loadingSlider");
    if (slider) {
      slider.min = "0";
      slider.max = "60";
      slider.step = "5";
      if (num(slider.value) > 60) slider.value = "40";
    }
    var ellipse = document.getElementById("scoreShowEllipse");
    if (ellipse && !ellipse.dataset.faSet) {
      ellipse.checked = true;
      ellipse.dataset.faSet = "1";
    }
    var note = document.querySelector("#tab-extraction .section-note");
    if (note && !note.dataset.faSet) {
      note.textContent = "Drag the dashed orange cutoff, or click a bar, to keep that many factors. The horizontal line is Kaiser’s criterion (λ = 1). The orange curve is Horn’s parallel analysis (95th percentile of random eigenvalues).";
      note.dataset.faSet = "1";
    }
    var rotSel = document.getElementById("rotationApplySelect");
    if (rotSel && !rotSel.dataset.faLive) {
      var clone = rotSel.cloneNode(true);
      clone.dataset.faLive = "1";
      rotSel.parentNode.replaceChild(clone, rotSel);
      clone.addEventListener("change", function () { setRotation(clone.value); });
    }
  }

  function bundleLabels(bundle) {
    return (bundle && bundle.suitability && bundle.suitability.variableLabels) || [];
  }

  function ingestBundle(bundle) {
    var labels = bundleLabels(bundle);
    var R = bundle && bundle.suitability && bundle.suitability.correlationMatrix;
    if (!labels.length || !R || R.length !== labels.length) return false;
    if (session && session.labels.join("\0") === labels.join("\0") && session.solution) {
      paint({ heatmap: false });
      return true;
    }
    session = {
      labels: labels.slice(),
      baseR: R.map(function (row) { return row.slice(); }),
      nCases: num(bundle.suitability.caseCount) || (R.length + 5),
      method: (bundle.extraction && bundle.extraction.method) || "PCA",
      rotation: (bundle.rotation && bundle.rotation.rotationMethod) || "Varimax",
      k: Math.max(1, num(bundle.extraction && bundle.extraction.retainedFactors) || 1),
      scoreMethod: (bundle.scores && bundle.scores.method) || "Regression",
      threshold: 0.4,
      names: {},
      dropped: {},
      droppedCases: {},
      selected: {},
      refitActive: false,
      plot3d: false,
      viewMode: "map",
      listFilter: "all",
      focus: null,
      matrixRows: null,
      excelRows: [],
      hostScores: bundle.scores || null,
      parallel: null,
      parallelKey: "",
      baseMsa: null
    };
    session.baseline = {
      method: session.method,
      rotation: session.rotation,
      k: session.k,
      scoreMethod: session.scoreMethod
    };
    if (bundle.modelSpec && Array.isArray(bundle.modelSpec.factorNames)) {
      bundle.modelSpec.factorNames.forEach(function (name, i) { if (name) session.names[i] = name; });
    }
    if (window.populateFactorSuitability) window.populateFactorSuitability(bundle.suitability);
    if (bundle.rawData) attachRaw(bundle.rawData, false);
    else if (pendingRaw) attachRaw(pendingRaw, false);
    recompute();
    paint({ heatmap: false, scores: session.matrixRows ? "live" : "host" });
    return true;
  }

  function attachRaw(data, andPaint) {
    if (!session || !data) return;
    var rows = data.rows || [];
    session.matrixRows = [];
    session.excelRows = [];
    rows.forEach(function (row, i) {
      var vals = session.labels.map(function (lb) { return num(row[lb]); });
      if (vals.some(function (v) { return !isFinite(v); })) return;
      session.matrixRows.push(vals);
      var excel = num(row.excelRow);
      if (!isFinite(excel)) excel = num(row["#"]);
      if (!isFinite(excel)) excel = i + 1;
      session.excelRows.push(excel);
    });
    session.parallelKey = "";
    if (andPaint !== false) {
      recompute();
      paint({ heatmap: true, scores: "live" });
    }
  }

  function filteredCases() {
    if (!session || !session.matrixRows) return null;
    var keepIdx = [];
    session.labels.forEach(function (lb, i) { if (!session.dropped[lb]) keepIdx.push(i); });
    var rows = [];
    var excel = [];
    session.matrixRows.forEach(function (row, i) {
      var id = String(session.excelRows[i]);
      if (session.droppedCases[id]) return;
      rows.push(keepIdx.map(function (j) { return row[j]; }));
      excel.push(session.excelRows[i]);
    });
    return {
      labels: keepIdx.map(function (j) { return session.labels[j]; }),
      rows: rows,
      excel: excel
    };
  }

  function subsetR() {
    var keep = [];
    session.labels.forEach(function (lb, i) { if (!session.dropped[lb]) keep.push(i); });
    return {
      labels: keep.map(function (i) { return session.labels[i]; }),
      R: keep.map(function (i) { return keep.map(function (j) { return session.baseR[i][j]; }); })
    };
  }

  function analysisInput(k, rotation) {
    if (!session) return null;
    var cases = filteredCases();
    if (cases && cases.rows.length >= 3 && cases.labels.length >= 2) {
      return {
        input: {
          labels: cases.labels,
          rows: cases.rows,
          nCases: cases.rows.length,
          k: k,
          rotation: rotation || session.rotation,
          method: session.method,
          scoreMethod: session.scoreMethod
        },
        excel: cases.excel
      };
    }
    var sub = subsetR();
    if (sub.labels.length < 2) return null;
    return {
      input: {
        labels: sub.labels,
        R: sub.R,
        nCases: session.nCases,
        k: k,
        rotation: rotation || session.rotation,
        method: session.method,
        scoreMethod: session.scoreMethod
      },
      excel: null
    };
  }

  function recompute() {
    if (!session) return;
    var built = analysisInput(session.k);
    if (!built) return;
    var input = built.input;
    var excel = built.excel;
    var sol = FactorSandbox.analyze(input);
    if (!sol) return;
    sol.excelRows = excel;
    var pKey = sol.n + "x" + sol.labels.length;
    if (session.parallelKey !== pKey) {
      session.parallel = FactorSandbox.parallel95(sol.n, sol.labels.length);
      session.parallelKey = pKey;
    }
    sol.parallel = session.parallel || [];
    session.k = sol.k;
    session.solution = sol;
    if (!session.baseMsa) session.baseMsa = sol.msa.slice();
  }

  function scheduleSync() {
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(function () {
      syncTimer = 0;
      if (!session || typeof sendToHost !== "function") return;
      sendToHost("factorSandboxSync", {
        rotationMethod: session.rotation === "None" ? "None" : session.rotation,
        extractionMethod: session.method,
        factors: session.k,
        variables: activeLabels(),
        factorNames: factorNames()
      });
    }, 180);
  }

  function setK(k) {
    if (!session || !session.solution) return;
    var p = session.solution.eigenvalues.length;
    k = Math.max(1, Math.min(p, Math.round(k)));
    if (k === session.k) return;
    session.k = k;
    recompute();
    paint({ heatmap: false, scores: session.matrixRows ? "live" : "host" });
    scheduleSync();
  }

  function queueK(k) {
    kQueued = k;
    if (kFrame) return;
    kFrame = requestAnimationFrame(function () {
      kFrame = 0;
      var next = kQueued;
      kQueued = null;
      if (next != null) setK(next);
    });
  }

  function setRotation(method) {
    if (!session) return;
    session.rotation = method || "Varimax";
    recompute();
    paint({ heatmap: false, scores: session.matrixRows ? "live" : "host" });
    scheduleSync();
  }

  function setMethod(method) {
    if (!session) return;
    session.method = method;
    recompute();
    paint({ heatmap: false, scores: session.matrixRows ? "live" : "host" });
    scheduleSync();
  }

  function setScoreMethod(method) {
    if (!session) return;
    session.scoreMethod = method;
    recompute();
    paint({ heatmap: false, scores: session.matrixRows ? "live" : "host" });
  }

  function toggleVar(name, on) {
    if (!session) return;
    if (!on) {
      var left = activeLabels().filter(function (lb) { return lb !== name; });
      if (left.length < 2) {
        status("Keep at least two variables in the model.");
        paint({ heatmap: false, scores: session.matrixRows ? "live" : "host" });
        return;
      }
      session.dropped[name] = true;
    } else {
      delete session.dropped[name];
    }
    session.parallelKey = "";
    if (session.k > activeLabels().length) session.k = activeLabels().length;
    recompute();
    paint({ heatmap: true, scores: session.matrixRows ? "live" : "host" });
    scheduleSync();
  }

  function h2For(name) {
    var sol = session && session.solution;
    if (!sol) return NaN;
    for (var i = 0; i < sol.communalities.length; i++) {
      if (sol.communalities[i].variable === name) return sol.communalities[i].extracted;
    }
    return NaN;
  }

  function paint(opts) {
    if (!session || !session.solution) return;
    ensureChrome();
    opts = opts || {};
    var sol = session.solution;
    var names = factorNames();
    var cols = ["Variable"].concat(names);
    var rows = session.labels.map(function (lb) {
      var row = { Variable: lb, _dropped: !!session.dropped[lb], _h2: h2For(lb) };
      if (row._dropped) {
        names.forEach(function (name) { row[name] = null; });
      } else {
        var si = sol.labels.indexOf(lb);
        names.forEach(function (name, fi) {
          row[name] = si >= 0 && sol.loadings[si] ? sol.loadings[si][fi] : null;
        });
      }
      return row;
    });
    _loadingsData = { rows: rows, cols: cols };
    if (typeof _faCorrMatrix !== "undefined") {
      _faCorrMatrix = sol.R;
      _faCorrLabels = sol.labels.slice();
    }
    factorPayloadForAI = Object.assign({}, factorPayloadForAI || {}, {
      extraction: {
        method: session.method,
        retainedFactors: sol.k,
        cumulativeVariance: sol.varianceRetained,
        eigenTable: sol.eigenTable
      },
      rotation: {
        rotationMethod: session.rotation,
        phiMax: sol.phiMax,
        phiMatrix: sol.phi,
        loadingCutoff: sessionThreshold(),
        columns: cols,
        rows: rows
      },
      diagnostics: sol.diagnostics
    });
    window._faLiveRefresh = true;
    try {
      window.populateFactorExtraction({
        method: session.method,
        retainedFactors: sol.k,
        kaiser: sol.eigenvalues.some(function (v) { return v > 1; }),
        retentionRule: "Interactive scree cutoff",
        cumulativeVariance: sol.varianceRetained,
        eigenTable: sol.eigenTable
      });
      renderSimpleTableHead("loadingsHead", cols);
      renderLoadingsTable();
      if (typeof setText === "function") {
        setText("cumVariance", fmt(sol.varianceRetained) + "%");
        setText("retainedFactors", String(sol.k));
        setText("kmoValue", fmt(sol.kmo));
        setText("bartlettChi2", fmt(sol.bartlettChi2));
        setText("bartlettP", fmtP(sol.bartlettP));
        setText("phiMax", fmt(sol.phiMax));
        setText("crossLoadingCount", String(sol.crossCount));
        setText("loadingCutoff", sessionThreshold().toFixed(2));
        setText("extractMethod", session.method === "ML" ? "Maximum likelihood" : (session.method === "PAF" ? "Principal axis" : "PCA"));
      }
      if (typeof setMetricClass === "function") setMetricClass("kmoValue", sol.kmo, "kmo");
      decorateSimpleStructure(rows.length, sol.crossCount);
      renderFactorGroups();
      renderInterpretation();
      renderResidualHeatmap();
      window.populateFactorDiagnostics(sol.diagnostics);
      paintScores(opts.scores);
      if (opts.heatmap && typeof renderHeatmap === "function") renderHeatmap(sol.R, sol.labels);
    } finally {
      window._faLiveRefresh = false;
    }
    decorateEigen();
    paintStrip();
    paintSolutionBar();
    paintThreshold();
    paintDisplayMode();
    paintStructureMap();
    paintCompare();
    paintRotationCompare();
    paintPhi();
    paintReliability();
    paintMsa();
    paintSwitches();
    paintFit();
    paintRefitButton();
  }

  function sessionThreshold() {
    return session && isFinite(session.threshold) ? session.threshold : (typeof _loadingThreshold === "number" ? _loadingThreshold : 0.4);
  }

  var FACTOR_COLORS = ["#38a8da", "#a78bfa", "#39b99a", "#f0a202", "#f07167", "#7dd3c0", "#c4b5fd", "#fb923c"];

  function factorColor(index) {
    return FACTOR_COLORS[index % FACTOR_COLORS.length];
  }

  function methodLabel(method) {
    if (method === "ML") return "Maximum likelihood";
    if (method === "PAF") return "Principal axis";
    return "PCA";
  }

  function isExploratory() {
    if (!session || !session.baseline) return false;
    var base = session.baseline;
    var droppedVar = Object.keys(session.dropped).some(function (key) { return session.dropped[key]; });
    var droppedCase = Object.keys(session.droppedCases).some(function (key) { return session.droppedCases[key]; });
    return droppedVar || droppedCase || session.k !== base.k || session.rotation !== base.rotation || session.method !== base.method || session.scoreMethod !== base.scoreMethod;
  }

  function observationCounts() {
    var original = session.excelRows.length || session.nCases;
    var held = Object.keys(session.droppedCases).filter(function (key) { return session.droppedCases[key]; }).length;
    var active = session.excelRows.length ? Math.max(0, session.excelRows.length - held) : session.nCases;
    return { active: active, original: original };
  }

  function resetSolution() {
    if (!session || !session.baseline) return;
    var base = session.baseline;
    session.method = base.method;
    session.rotation = base.rotation;
    session.k = base.k;
    session.scoreMethod = base.scoreMethod;
    session.dropped = {};
    session.droppedCases = {};
    session.names = {};
    session.threshold = 0.4;
    session.focus = null;
    session.listFilter = "all";
    session.parallelKey = "";
    var slider = document.getElementById("loadingSlider");
    if (slider) slider.value = "40";
    var shown = document.getElementById("loadingSliderVal");
    if (shown) shown.textContent = "0.40";
    if (typeof _loadingThreshold !== "undefined") _loadingThreshold = 0.4;
    recompute();
    paint({ heatmap: true, scores: session.matrixRows ? "live" : "host" });
    scheduleSync();
  }

  function rowAssignment(row) {
    var names = factorNames();
    var threshold = sessionThreshold();
    var loads = names.map(function (name) { return num(row[name]); });
    var salient = [];
    var primary = -1;
    var primaryAbs = -1;
    loads.forEach(function (value, index) {
      if (!isFinite(value)) return;
      var abs = Math.abs(value);
      if (abs > primaryAbs) { primaryAbs = abs; primary = index; }
      if (abs >= threshold) salient.push(index);
    });
    var kind = row._dropped ? "dropped" : (salient.length === 0 ? "none" : (salient.length === 1 ? "clear" : "cross"));
    return { loads: loads, salient: salient, primary: primary, kind: kind };
  }

  function passesFilter(kind) {
    var filter = (session && session.listFilter) || "all";
    if (kind === "dropped") return true;
    return filter === "all" || filter === kind;
  }

  function paintSolutionBar() {
    if (!session || !session.solution) return;
    var obs = observationCounts();
    var exploratory = isExploratory();
    var map = {
      faSolMethod: methodLabel(session.method),
      faSolRotation: session.rotation === "None" ? "Unrotated" : session.rotation,
      faSolK: String(session.solution.k),
      faSolVars: activeLabels().length + " / " + session.labels.length,
      faSolObs: obs.active + " / " + obs.original
    };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = map[id];
    });
    var statusEl = document.getElementById("faSolStatus");
    if (statusEl) {
      statusEl.textContent = exploratory ? "Exploratory" : "Baseline";
      statusEl.className = "fa-sol-status " + (exploratory ? "explore" : "base");
    }
    var reset = document.getElementById("faResetSolution");
    if (reset) reset.disabled = !exploratory;
  }

  function paintThreshold() {
    var host = document.getElementById("faThresholdBar");
    if (!host || !session || !_loadingsData.rows) return;
    var names = factorNames();
    var counts = { clear: 0, cross: 0, none: 0, defining: names.map(function () { return 0; }) };
    _loadingsData.rows.forEach(function (row) {
      if (row._dropped) return;
      var info = rowAssignment(row);
      if (info.kind === "clear" || info.kind === "cross" || info.kind === "none") counts[info.kind]++;
      if (info.primary >= 0 && isFinite(info.loads[info.primary]) && Math.abs(info.loads[info.primary]) >= sessionThreshold()) {
        counts.defining[info.primary]++;
      }
    });
    var filter = session.listFilter || "all";
    function chip(kind, label, value) {
      return "<button type='button' data-filter='" + kind + "' class='" + kind + (filter === kind ? " active" : "") + "'><span>" + label + "</span><b>" + value + "</b></button>";
    }
    var defining = names.map(function (name, index) {
      return name + " " + counts.defining[index];
    }).join(" · ");
    host.innerHTML = chip("clear", "Clearly assigned", counts.clear)
      + chip("cross", "Cross-loading", counts.cross)
      + chip("none", "Unassigned", counts.none)
      + "<div class='fa-threshold-defining'>Defining " + escapeHtml(defining) + "</div>";
  }

  function paintDisplayMode() {
    var mode = (session && session.viewMode) || "matrix";
    document.querySelectorAll("#faModeSwitch button").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-mode") === mode);
    });
    var table = document.getElementById("loadingsBody");
    var wrap = table && table.closest ? table.closest(".table-container") : null;
    var map = document.getElementById("faStructureMap");
    var note = document.getElementById("faMapNote");
    if (wrap) wrap.hidden = mode === "map";
    if (map) map.hidden = mode !== "map";
    if (note) note.hidden = mode !== "map";
  }

  function onStructureMapClick(ev) {
    var node = ev.target.closest ? ev.target.closest("[data-focus]") : null;
    if (!session) return;
    if (!node) { session.focus = null; }
    else {
      var kind = node.getAttribute("data-focus");
      var key = node.getAttribute("data-key");
      if (session.focus && session.focus.kind === kind && String(session.focus.key) === String(key)) session.focus = null;
      else session.focus = { kind: kind, key: key };
    }
    paintStructureMap();
  }

  function paintStructureMap() {
    var host = document.getElementById("faStructureMap");
    if (!host || !session || !session.solution) return;
    var names = factorNames();
    var rows = (_loadingsData.rows || []).filter(function (row) {
      return !row._dropped && passesFilter(rowAssignment(row).kind);
    });
    var groups = names.map(function (name, index) { return { name: name, index: index, rows: [] }; });
    var loose = [];
    rows.forEach(function (row) {
      var info = rowAssignment(row);
      if (info.primary >= 0 && info.kind !== "none") groups[info.primary].rows.push({ row: row, info: info });
      else loose.push({ row: row, info: info });
    });
    var layout = [];
    groups.forEach(function (group) {
      if (group.rows.length) layout.push(group);
    });
    if (loose.length) layout.push({ name: "Unassigned", index: -1, rows: loose });
    var focus = session.focus;
    function dimmed(kind, key) {
      if (!focus) return false;
      if (focus.kind === "factor") return !(kind === "factor" && String(key) === String(focus.key));
      return !(kind === "var" && String(key) === String(focus.key));
    }
    function clipLabel(text, max) {
      text = String(text || "");
      if (text.length <= max) return text;
      return text.slice(0, max - 1) + "…";
    }
    var COL_W = 210;
    var ROW = 26;
    var TOP = 40;
    var columns = layout.map(function (group) {
      var color = group.index < 0 ? "#94a3b8" : factorColor(group.index);
      var count = group.rows.length;
      var height = TOP + Math.max(1, count) * ROW;
      var headerOpacity = group.index < 0 || !dimmed("factor", group.index) ? 1 : 0.28;
      var svg = "<svg class='fa-vcol' viewBox='0 0 " + COL_W + " " + height + "' role='img' aria-label='" + escapeAttr(group.name) + "'>";
      svg += "<g class='node' opacity='" + headerOpacity + "'" + (group.index >= 0 ? " data-focus='factor' data-key='" + group.index + "'" : "") + ">"
        + "<rect x='2' y='2' width='" + (COL_W - 4) + "' height='26' rx='13' fill='" + color + "26' stroke='" + color + "' stroke-width='1.25'></rect>"
        + "<text x='" + (COL_W / 2) + "' y='19' text-anchor='middle' fill='#fff' font-size='12' font-weight='700'>"
        + "<title>" + escapeHtml(group.name) + "</title>" + escapeHtml(clipLabel(group.name, 16)) + " · " + count + "</text></g>";
      if (count) {
        var lastY = TOP + (count - 1) * ROW;
        svg += "<line x1='16' y1='28' x2='16' y2='" + lastY + "' stroke='" + color + "' stroke-width='1.4' opacity='0.45'></line>";
      }
      group.rows.forEach(function (item, index) {
        var itemY = TOP + index * ROW;
        var variable = String(item.row.Variable);
        var opacity = dimmed("var", variable) ? 0.28 : 1;
        var primaryLoad = item.info.primary >= 0 ? item.info.loads[item.info.primary] : NaN;
        var width = 1.1 + (isFinite(primaryLoad) ? Math.min(2.2, Math.abs(primaryLoad) * 2.2) : 0);
        var negative = isFinite(primaryLoad) && primaryLoad < 0;
        svg += "<line x1='16' y1='" + itemY + "' x2='30' y2='" + itemY + "' stroke='" + color + "' stroke-width='" + width.toFixed(1) + "' opacity='" + opacity + "'"
          + (negative ? " stroke-dasharray='4 3'" : "") + "></line>";
        var extras = (item.info.salient || []).filter(function (factorIndex) { return factorIndex !== item.info.primary; });
        extras.forEach(function (factorIndex, extraIndex) {
          var value = item.info.loads[factorIndex];
          svg += "<line x1='8' y1='" + (itemY - 4 + extraIndex * 5) + "' x2='16' y2='" + itemY + "' stroke='" + factorColor(factorIndex) + "' stroke-width='1.2' opacity='" + (0.7 * opacity).toFixed(2) + "'"
            + (value < 0 ? " stroke-dasharray='3 2'" : "")
            + "><title>Also " + escapeHtml(names[factorIndex] || "") + ": " + fmt(value) + "</title></line>";
        });
        svg += "<g class='node' data-focus='var' data-key='" + escapeAttr(variable) + "' opacity='" + opacity + "'>"
          + "<title>" + escapeHtml(variable) + (isFinite(primaryLoad) ? " " + fmt(primaryLoad) : "") + "</title>"
          + "<rect x='30' y='" + (itemY - 10) + "' width='" + (COL_W - 34) + "' height='20' rx='8' fill='" + color + "22' stroke='" + color + "' stroke-width='1'></rect>"
          + "<text x='38' y='" + (itemY + 4) + "' fill='#eef6ff' font-size='11'>" + escapeHtml(clipLabel(variable, 22)) + "</text>"
          + "<text x='" + (COL_W - 8) + "' y='" + (itemY + 4) + "' text-anchor='end' fill='#fff' font-size='11' font-weight='700'>" + (isFinite(primaryLoad) ? fmt(primaryLoad) : "—") + "</text></g>";
      });
      svg += "</svg>";
      return svg;
    }).join("");
    host.innerHTML = "<div class='fa-vmap'>" + columns + "</div>";
  }

  function decorateSimpleStructure(nVars, nCross) {
    var ssEl = document.getElementById("simpleStructure");
    if (!ssEl) return;
    ssEl.classList.remove("metric-good", "metric-warning", "metric-bad");
    if (!(nVars > 0)) return;
    var ratio = nCross / nVars;
    var rating = "Poor";
    var cls = "metric-bad";
    if (nCross === 0) { rating = "Excellent"; cls = "metric-good"; }
    else if (ratio <= 0.10) { rating = "Good"; cls = "metric-good"; }
    else if (ratio <= 0.25) { rating = "Fair"; cls = "metric-warning"; }
    ssEl.textContent = rating;
    ssEl.classList.add(cls);
  }

  function paintScores(mode) {
    if (mode === "live" && session.solution.scores && session.solution.excelRows) {
      var names = factorNames();
      var payload = {
        method: session.scoreMethod,
        dimensions: session.solution.k,
        exportReady: true,
        scaling: "Standardized (mean ≈ 0, SD ≈ 1)",
        columns: ["Case"].concat(names),
        rows: session.solution.scores.map(function (score, i) {
          var row = { Case: session.solution.excelRows[i] };
          names.forEach(function (name, fi) { row[name] = score[fi]; });
          return row;
        })
      };
      window.populateFactorScores(payload);
      return;
    }
    if (session.hostScores && mode !== "live") window.populateFactorScores(session.hostScores);
  }

  function paintStrip() {
    var sol = session.solution;
    var map = { faLiveKmo: fmt(sol.kmo), faLiveBart: fmtP(sol.bartlettP), faLiveVar: fmt(sol.varianceRetained) + "%", faLiveK: String(sol.k) };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = map[id];
    });
  }

  function compareCacheKey() {
    var held = Object.keys(session.droppedCases).filter(function (id) { return session.droppedCases[id]; }).sort();
    return [session.method, session.rotation, session.scoreMethod, activeLabels().join("|"), session.nCases, held.join(",")].join("~");
  }

  function comparisonSolutions() {
    var key = compareCacheKey();
    if (session.compareCache && session.compareCache.key === key) return session.compareCache.list;
    var list = [];
    [2, 3, 4].forEach(function (k) {
      var built = analysisInput(k);
      if (!built || built.input.labels.length < k) return;
      var sol = FactorSandbox.analyze(built.input);
      if (!sol || sol.k !== k) return;
      list.push(sol);
    });
    session.compareCache = { key: key, list: list };
    return list;
  }

  function summarizeSolution(sol) {
    var threshold = sessionThreshold();
    var defining = [];
    var cross = 0;
    var none = 0;
    for (var f = 0; f < sol.k; f++) defining.push(0);
    sol.loadings.forEach(function (row) {
      var salient = 0;
      var primary = 0;
      var primaryAbs = -1;
      row.forEach(function (value, index) {
        var abs = Math.abs(value);
        if (abs > primaryAbs) { primaryAbs = abs; primary = index; }
        if (abs >= threshold) salient++;
      });
      if (salient === 0) none++;
      else if (salient > 1) cross++;
      if (primaryAbs >= threshold) defining[primary]++;
    });
    var alphas = (sol.reliability || []).map(function (item) { return item.alpha; }).filter(function (value) { return isFinite(value); });
    var structure = (cross === 0 && none === 0) ? "Clean" : ((cross + none) <= 2 ? "Usable" : "Mixed");
    return {
      variance: sol.varianceRetained,
      cross: cross,
      none: none,
      defining: defining.join(" · "),
      communality: sol.meanCommunality,
      rmsr: sol.diagnostics ? sol.diagnostics.rmsr : NaN,
      alphaMin: alphas.length ? Math.min.apply(null, alphas) : NaN,
      alphaMax: alphas.length ? Math.max.apply(null, alphas) : NaN,
      structure: structure
    };
  }

  function reliabilityText(summary) {
    if (!isFinite(summary.alphaMin)) return "—";
    if (Math.abs(summary.alphaMin - summary.alphaMax) < 0.005) return "α " + fmt(summary.alphaMin);
    return "α " + fmt(summary.alphaMin) + "–" + fmt(summary.alphaMax);
  }

  function retentionGuide(sol) {
    var kaiser = 0;
    (sol.eigenvalues || []).forEach(function (value) { if (value > 1) kaiser++; });
    var parallel = (session.solution && session.solution.parallel) || session.parallel || [];
    var horn = null;
    if (parallel.length) {
      horn = 0;
      for (var i = 0; i < sol.eigenvalues.length; i++) {
        if (sol.eigenvalues[i] > (parallel[i] || 0)) horn++;
        else break;
      }
    }
    var text = "Guides only. Kaiser (eigenvalue > 1) suggests " + kaiser + (kaiser === 1 ? " factor" : " factors") + ".";
    if (horn != null) text += " Horn parallel analysis suggests " + horn + (horn === 1 ? " factor" : " factors") + ".";
    text += " Neither guide decides the solution. Use a card to activate one.";
    return text;
  }

  function paintCompare() {
    var host = document.getElementById("faCompare");
    if (!host || !session || !session.solution) return;
    var list = comparisonSolutions();
    if (!list.length) { host.innerHTML = ""; return; }
    var cards = list.map(function (sol) {
      var summary = summarizeSolution(sol);
      var active = sol.k === session.k;
      return "<article class='fa-compare-card" + (active ? " active" : "") + "'>"
        + "<header><b>" + sol.k + " factors</b><button type='button' data-k='" + sol.k + "'" + (active ? " disabled" : "") + ">" + (active ? "Active" : "Use") + "</button></header>"
        + "<div class='fa-compare-metrics'>"
        + "<span>Variance</span><b>" + fmt(summary.variance) + "%</b>"
        + "<span>Cross-loadings</span><b>" + summary.cross + "</b>"
        + "<span>Unassigned</span><b>" + summary.none + "</b>"
        + "<span>Mean communality</span><b>" + fmt(summary.communality) + "</b>"
        + "<span>Defining per factor</span><b>" + escapeHtml(summary.defining || "—") + "</b>"
        + "<span>RMSR</span><b>" + fmt(summary.rmsr) + "</b>"
        + "<span>Reliability</span><b>" + escapeHtml(reliabilityText(summary)) + "</b>"
        + "<span>Structure</span><b>" + summary.structure + "</b>"
        + "</div></article>";
    }).join("");
    host.innerHTML = "<p class='fa-compare-note'>" + escapeHtml(retentionGuide(session.solution)) + " Counts use the current loading cutoff (" + sessionThreshold().toFixed(2) + ") and do not refit when the cutoff moves.</p>"
      + "<div class='fa-compare-row'>" + cards + "</div>";
  }

  var ROTATION_COMPARE = [["None", "Unrotated"], ["Varimax", "Varimax"], ["Promax", "Promax"], ["Oblimin", "Oblimin"]];

  function rotationCacheKey() {
    var held = Object.keys(session.droppedCases).filter(function (id) { return session.droppedCases[id]; }).sort();
    return [session.method, session.k, session.scoreMethod, activeLabels().join("|"), session.nCases, held.join(",")].join("~");
  }

  function rotationSolutions() {
    var key = rotationCacheKey();
    if (session.rotationCache && session.rotationCache.key === key) return session.rotationCache.list;
    var list = [];
    ROTATION_COMPARE.forEach(function (pair) {
      var built = analysisInput(session.k, pair[0]);
      if (!built) return;
      var sol = FactorSandbox.analyze(built.input);
      if (!sol || sol.k !== session.k) return;
      list.push(sol);
    });
    session.rotationCache = { key: key, list: list };
    return list;
  }

  function loadingsForLabels(sol, labels) {
    return labels.map(function (label) {
      var index = sol.labels.indexOf(label);
      var source = index >= 0 ? sol.loadings[index] : [];
      var row = [];
      for (var factor = 0; factor < sol.k; factor++) row.push(Number(source[factor]) || 0);
      return row;
    });
  }

  function loadingShift(referenceRow, otherRow) {
    var max = 0;
    var width = Math.max(referenceRow.length, otherRow.length);
    for (var factor = 0; factor < width; factor++) {
      max = Math.max(max, Math.abs((referenceRow[factor] || 0) - (otherRow[factor] || 0)));
    }
    return max;
  }

  function primaryFactor(row) {
    var best = -1;
    var index = -1;
    row.forEach(function (value, factor) {
      if (Math.abs(value) > best) { best = Math.abs(value); index = factor; }
    });
    return index;
  }

  function salientKey(row) {
    var threshold = sessionThreshold();
    var hits = [];
    row.forEach(function (value, factor) {
      if (Math.abs(value) >= threshold) hits.push(factor);
    });
    return hits.join(",");
  }

  function structurallySensitive(referenceRow, otherRow) {
    if (primaryFactor(referenceRow) !== primaryFactor(otherRow)) return true;
    return salientKey(referenceRow) !== salientKey(otherRow);
  }

  function peakProfile(loadings) {
    if (!loadings.length || !loadings[0].length) return "—";
    var peaks = [];
    for (var factor = 0; factor < loadings[0].length; factor++) {
      var best = 0;
      loadings.forEach(function (row) {
        if (Math.abs(row[factor]) > Math.abs(best)) best = row[factor];
      });
      peaks.push(fmt(best));
    }
    return peaks.join(" · ");
  }

  function paintRotationCompare() {
    var host = document.getElementById("faRotCompare");
    var body = document.getElementById("faRotCompareBody");
    if (!host || !body || !session || !session.solution || typeof FactorSandbox.alignLoadings !== "function") return;
    var labels = session.solution.labels.slice();
    var reference = loadingsForLabels(session.solution, labels);
    var list = rotationSolutions();
    var prepared = list.map(function (sol) {
      var matrix = loadingsForLabels(sol, labels);
      var aligned = FactorSandbox.alignLoadings(reference, matrix);
      var loadings = aligned.order ? aligned.loadings : matrix;
      var shifts = labels.map(function (label, index) {
        var referenceRow = reference[index] || [];
        var otherRow = loadings[index] || [];
        return {
          name: label,
          shift: loadingShift(referenceRow, otherRow),
          sensitive: structurallySensitive(referenceRow, otherRow)
        };
      });
      return {
        sol: sol,
        loadings: loadings,
        match: aligned.meanCongruence,
        sensitive: shifts.filter(function (item) { return item.sensitive; }).length,
        shifts: shifts
      };
    });
    var worst = {};
    prepared.forEach(function (item) {
      if (item.sol.rotation === session.rotation) return;
      item.shifts.forEach(function (shift) {
        if (!worst[shift.name] || shift.shift > worst[shift.name].shift) {
          worst[shift.name] = { name: shift.name, shift: shift.shift, rotation: item.sol.rotation, sensitive: shift.sensitive };
        }
      });
    });
    var sensitive = Object.keys(worst).map(function (name) { return worst[name]; })
      .filter(function (item) { return item.sensitive; })
      .sort(function (a, b) { return b.shift - a.shift; });
    var summary = host.querySelector("summary");
    if (summary) summary.textContent = "Compare rotations" + (sensitive.length ? " · " + sensitive.length + " sensitive" : "");
    if (!prepared.length) { body.innerHTML = ""; return; }
    var cards = prepared.map(function (item) {
      var active = item.sol.rotation === session.rotation;
      var summarySol = summarizeSolution({ loadings: item.loadings, k: item.sol.k, reliability: item.sol.reliability, varianceRetained: item.sol.varianceRetained, meanCommunality: item.sol.meanCommunality, diagnostics: item.sol.diagnostics });
      var label = ROTATION_COMPARE.filter(function (pair) { return pair[0] === item.sol.rotation; })[0];
      return "<article class='fa-compare-card" + (active ? " active" : "") + "'>"
        + "<header><b>" + escapeHtml(label ? label[1] : item.sol.rotation) + "</b><button type='button' data-rotation='" + escapeAttr(item.sol.rotation) + "'" + (active ? " disabled" : "") + ">" + (active ? "Active" : "Use") + "</button></header>"
        + "<div class='fa-compare-metrics'>"
        + "<span>Cross-loadings</span><b>" + summarySol.cross + "</b>"
        + "<span>Unassigned</span><b>" + summarySol.none + "</b>"
        + "<span>Structure</span><b>" + summarySol.structure + "</b>"
        + "<span>Defining per factor</span><b>" + escapeHtml(summarySol.defining || "—") + "</b>"
        + "<span>Peak loadings</span><b>" + escapeHtml(peakProfile(item.loadings)) + "</b>"
        + "<span>Factor correlation</span><b>" + (item.sol.oblique ? fmt(item.sol.phiMax) : "orthogonal") + "</b>"
        + "<span>Factor match</span><b>" + (isFinite(item.match) ? fmt(item.match) : "—") + "</b>"
        + "<span>Sensitive</span><b>" + (active ? "—" : item.sensitive) + "</b>"
        + "</div></article>";
    }).join("");
    var moves = sensitive.slice(0, 4).map(function (item) {
      var label = ROTATION_COMPARE.filter(function (pair) { return pair[0] === item.rotation; })[0];
      return escapeHtml(item.name) + " " + fmt(item.shift) + " on " + escapeHtml(label ? label[1] : item.rotation);
    }).join(" · ");
    body.innerHTML = "<p class='fa-compare-note'>Factors are matched to the active rotation and signs are aligned before loadings are compared. A variable is sensitive when its primary factor changes, or when the factors it clears the cutoff on change.</p>"
      + "<div class='fa-compare-row'>" + cards + "</div>"
      + "<p class='fa-compare-note'>" + (moves ? "Largest assignment changes: " + moves : "No variable changes its factor assignment against the active rotation.") + "</p>";
  }

  function paintPhi() {
    var body = document.getElementById("faPhiBody");
    if (!body || !session.solution) return;
    var sol = session.solution;
    if (!sol.oblique) {
      body.innerHTML = "<p>This rotation keeps factors uncorrelated, so Φ is the identity. Promax or Oblimin estimates the correlations.</p>";
      return;
    }
    var names = factorNames();
    var html = "<table class='heatmap'><thead><tr><th></th>";
    names.forEach(function (name) { html += "<th>" + escapeHtml(name) + "</th>"; });
    html += "</tr></thead><tbody>";
    sol.phi.forEach(function (row, i) {
      html += "<tr><th>" + escapeHtml(names[i] || ("F" + (i + 1))) + "</th>";
      row.forEach(function (v, j) {
        var hot = i !== j && Math.abs(v) > 0.30;
        html += "<td class='" + (hot ? "hot" : "") + "'>" + fmt(v) + "</td>";
      });
      html += "</tr>";
    });
    html += "</tbody></table><p>" + (sol.phiMax > 0.30
      ? "At least one factor correlation exceeds 0.30, so the oblique rotation is carrying real overlap."
      : "Factor correlations stay at or below 0.30, so an orthogonal rotation would tell a similar story.") + "</p>";
    body.innerHTML = html;
  }

  function paintReliability() {
    var host = document.getElementById("faScaleCards");
    if (!host || !session.solution) return;
    var html = "<div class='viz-title' style='margin-top:12px;'>Scale reliability</div><div class='fa-scale-grid'>";
    session.solution.reliability.forEach(function (rel) {
      html += "<div class='fa-scale-card'><b class='fa-scale-name' data-factor='" + rel.factor + "'>" + escapeHtml(factorName(rel.factor)) + "</b>"
        + "<div>Cronbach's α <strong>" + (isFinite(rel.alpha) ? fmt(rel.alpha) : "—") + "</strong></div>"
        + "<div>McDonald's ω <strong>" + (isFinite(rel.omega) ? fmt(rel.omega) : "—") + "</strong></div>"
        + "<div>" + rel.items.length + " defining item" + (rel.items.length === 1 ? "" : "s") + "</div></div>";
    });
    html += "</div>";
    host.innerHTML = html;
    host.querySelectorAll(".fa-scale-name").forEach(function (el) {
      el.addEventListener("click", function () { startRename(num(el.getAttribute("data-factor")), el); });
    });
  }

  function paintMsa() {
    var wrap = document.getElementById("msaTableWrap");
    var sol = session.solution;
    if (!wrap || !sol || typeof msaBarClass !== "function") return;
    var msaByName = {};
    sol.labels.forEach(function (lb, i) { msaByName[lb] = sol.msa[i]; });
    var html = "<div class='msa-summary-list'>";
    session.labels.forEach(function (lb, i) {
      var dropped = !!session.dropped[lb];
      var v = dropped ? (session.baseMsa ? session.baseMsa[i] : NaN) : msaByName[lb];
      var pct = isFinite(v) ? Math.max(0, Math.min(100, v * 100)) : 0;
      var cls = msaBarClass(v);
      var verdict = typeof msaVerdict === "function" ? msaVerdict(v) : "";
      html += "<div class='msa-bar-row" + (dropped ? " fa-dropped" : "") + "'>"
        + "<label class='fa-keep msa-bar-label'><input type='checkbox' data-var='" + escapeAttr(lb) + "'" + (dropped ? "" : " checked") + "> "
        + "<span>" + escapeHtml(lb) + "</span></label>"
        + "<span class='msa-bar-track'><span class='msa-bar-fill " + cls + "' style='width:" + pct.toFixed(1) + "%;'></span></span>"
        + "<div class='msa-bar-value'>" + (isFinite(v) ? fmt(v) : "—") + "</div>"
        + "<div class='msa-bar-verdict'>" + (dropped ? "Excluded" : verdict) + "</div></div>";
    });
    html += "</div>";
    wrap.innerHTML = html;
    wrap.querySelectorAll("input[data-var]").forEach(function (input) {
      input.addEventListener("change", function () { toggleVar(input.getAttribute("data-var"), input.checked); });
    });
  }

  function paintSwitches() {
    document.querySelectorAll("#faMethodSwitch button").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-method") === session.method);
    });
    var sel = document.getElementById("rotationApplySelect");
    if (sel && sel.value !== session.rotation) sel.value = session.rotation;
    var scoreSel = document.getElementById("faScoreMethod");
    if (scoreSel && scoreSel.value !== session.scoreMethod) scoreSel.value = session.scoreMethod;
    var badge = document.getElementById("rotationMethodBadge");
    if (badge) badge.textContent = (session.rotation === "None" ? "Unrotated" : session.rotation) + " rotation";
  }

  function paintFit() {
    var sol = session.solution;
    var rmsea = document.getElementById("faRmsea");
    var tli = document.getElementById("faTli");
    if (!rmsea || !tli) return;
    if (!sol.sharedVariance) {
      rmsea.textContent = "n/a · PCA";
      tli.textContent = "n/a · PCA";
      return;
    }
    rmsea.textContent = isFinite(sol.fit.rmsea) ? fmt(sol.fit.rmsea) : "—";
    tli.textContent = isFinite(sol.fit.tli) ? fmt(sol.fit.tli) : "—";
  }

  function paintRefitButton() {
    var btn = document.getElementById("faRefitBtn");
    if (!btn || !session) return;
    var n = Object.keys(session.selected).length;
    if (session.refitActive) btn.textContent = "Restore excluded outliers";
    else btn.textContent = n ? ("Refit without " + n + " selected outlier" + (n === 1 ? "" : "s")) : "Refit without selected outliers";
  }

  function decorateEigen() {
    var body = document.getElementById("eigenTableBody");
    if (!body || !session) return;
    Array.prototype.forEach.call(body.rows, function (tr, i) {
      tr.classList.toggle("fa-eigen-keep", i < session.k);
      tr.style.cursor = "pointer";
      tr.onclick = function () { setK(i + 1); };
    });
  }

  function drawScree() {
    var target = document.getElementById("screeChart");
    if (!target || typeof Highcharts === "undefined" || !session || !session.solution) return origScree([]);
    var sol = session.solution;
    var vals = sol.eigenvalues.map(function (v) { return isFinite(v) ? v : 0; });
    var cats = vals.map(function (_, i) { return factorName(i); });
    var parallel = (sol.parallel || []).slice(0, vals.length);
    while (parallel.length < vals.length) parallel.push(null);
    var columns = vals.map(function (y, i) {
      return { y: y, color: i < session.k ? "rgba(120,200,255,.92)" : "rgba(255,255,255,.28)" };
    });
    var existing = (Highcharts.charts || []).filter(function (c) { return c && c.renderTo && c.renderTo.id === "screeChart" && c._faLive; })[0];
    if (existing) {
      existing.series[0].setData(columns, false);
      existing.series[1].setData(parallel, false);
      existing.xAxis[0].update({ categories: cats, plotLines: [cutoffLine()] }, false);
      existing.redraw();
      return;
    }
    var chart = Highcharts.chart("screeChart", {
      chart: { backgroundColor: "transparent", animation: false, spacing: [12, 10, 12, 10] },
      title: { text: null },
      credits: { enabled: false },
      legend: { itemStyle: { color: "rgba(255,255,255,.78)" } },
      xAxis: {
        categories: cats,
        plotLines: [cutoffLine()],
        title: { text: "Component", style: { color: "rgba(255,255,255,.85)" } },
        labels: { style: { color: "rgba(255,255,255,.78)" } },
        lineColor: "rgba(255,255,255,.22)",
        tickColor: "rgba(255,255,255,.22)"
      },
      yAxis: {
        title: { text: "Eigenvalue", style: { color: "rgba(255,255,255,.85)" } },
        labels: { style: { color: "rgba(255,255,255,.78)" }, formatter: function () { return fmtTick(this.value); } },
        gridLineColor: "rgba(255,255,255,.12)",
        plotLines: [{
          value: 1, color: "rgba(255,165,120,.75)", width: 1.5, dashStyle: "ShortDash", zIndex: 3,
          label: { text: "Kaiser λ = 1", align: "right", style: { color: "rgba(255,165,120,.9)", fontSize: "10px" } }
        }]
      },
      tooltip: {
        shared: true,
        formatter: function () {
          var html = "<b>" + this.x + "</b><br/>";
          (this.points || []).forEach(function (p) {
            if (!isFinite(p.y)) return;
            html += p.series.name + ": <b>" + fmt(p.y) + "</b><br/>";
          });
          return html;
        }
      },
      plotOptions: {
        column: {
          pointPadding: 0.08, borderWidth: 0, cursor: "pointer",
          point: { events: { click: function () { setK(this.x + 1); } } }
        },
        line: { marker: { enabled: false } }
      },
      series: [
        { type: "column", name: "Eigenvalue", data: columns },
        { type: "line", name: "Horn 95%", data: parallel, color: "rgb(255,165,120)", dashStyle: "ShortDash", lineWidth: 2 }
      ]
    });
    chart._faLive = true;
    bindCutoffDrag(chart);
  }

  function cutoffLine() {
    return {
      value: session.k - 0.5,
      color: "rgb(255,165,120)",
      width: 2,
      dashStyle: "Dash",
      zIndex: 5,
      label: {
        text: "Keep " + session.k,
        rotation: 0,
        y: 14,
        style: { color: "rgb(255,165,120)", fontWeight: "700", fontSize: "11px" }
      }
    };
  }

  function bindCutoffDrag(chart) {
    var el = chart.container;
    if (!el || el._faBound) return;
    el._faBound = true;
    chartDragBound = true;
    var dragging = false;
    function localX(ev) {
      var rect = el.getBoundingClientRect();
      return ev.clientX - rect.left;
    }
    el.addEventListener("pointerdown", function (ev) {
      if (!session || !chart.xAxis || !chart.xAxis[0]) return;
      var px = chart.xAxis[0].toPixels(session.k - 0.5, false);
      if (Math.abs(localX(ev) - px) > 18) return;
      dragging = true;
      if (el.setPointerCapture) el.setPointerCapture(ev.pointerId);
      ev.preventDefault();
    });
    el.addEventListener("pointermove", function (ev) {
      if (!chart.xAxis || !chart.xAxis[0] || !session) return;
      var px = chart.xAxis[0].toPixels(session.k - 0.5, false);
      el.style.cursor = Math.abs(localX(ev) - px) <= 18 || dragging ? "ew-resize" : "";
      if (!dragging) return;
      var v = chart.xAxis[0].toValue(localX(ev), false);
      var k = Math.floor(v + 0.5);
      var p = session.solution ? session.solution.eigenvalues.length : 1;
      if (k < 1) k = 1;
      if (k > p) k = p;
      queueK(k);
    });
    function stop() { dragging = false; }
    el.addEventListener("pointerup", stop);
    el.addEventListener("pointercancel", stop);
  }

  function drawScatter() {
    var host = document.getElementById("scoreScatterChart");
    if (!host || typeof Highcharts === "undefined") return;
    if (!session || !session.solution || !session.solution.scores) return origScatter();
    var names = factorNames();
    if (session.plot3d && names.length >= 3 && Highcharts.seriesTypes && Highcharts.seriesTypes.scatter3d) {
      drawScatter3d(names);
      return;
    }
    var selX = document.getElementById("scoreScatterX");
    var selY = document.getElementById("scoreScatterY");
    var ix = Math.max(0, names.indexOf(selX && selX.value));
    var iy = Math.max(0, names.indexOf(selY && selY.value));
    if (iy === ix) iy = Math.min(names.length - 1, ix + 1);
    var nameX = names[ix] || names[0];
    var nameY = names[iy] || names[Math.min(1, names.length - 1)];
    var normal = [];
    var outliers = [];
    var picked = [];
    var rows = (_faScoreData && _faScoreData.rows) || [];
    var caseCol = (_faScoreData.cols || [])[0];
    rows.forEach(function (row) {
      var x = num(row[nameX]);
      var y = num(row[nameY]);
      if (!isFinite(x) || !isFinite(y)) return;
      var id = caseCol ? String(row[caseCol]) : "";
      var pt = { x: x, y: y, name: id, caseId: id };
      if (session.selected[id]) picked.push(pt);
    });
    var showEllipse = document.getElementById("scoreShowEllipse");
    var ellipse = showEllipse && showEllipse.checked && typeof buildConfidenceEllipse === "function"
      ? buildConfidenceEllipse(nameX, nameY) : [];
    var outside = {};
    if (ellipse.length) {
      rows.forEach(function (row) {
        var id = caseCol ? String(row[caseCol]) : "";
        var x = num(row[nameX]);
        var y = num(row[nameY]);
        if (!isFinite(x) || !isFinite(y)) return;
        if (mahalOut(rows, nameX, nameY, x, y)) outside[id] = true;
      });
    }
    rows.forEach(function (row) {
      var x = num(row[nameX]);
      var y = num(row[nameY]);
      if (!isFinite(x) || !isFinite(y)) return;
      var id = caseCol ? String(row[caseCol]) : "";
      if (session.selected[id]) return;
      var pt = { x: x, y: y, name: id, caseId: id };
      if (outside[id]) outliers.push(pt);
      else normal.push(pt);
    });
    var series = [
      { name: "Cases", type: "scatter", data: normal, color: "rgba(120,200,255,.8)", marker: { radius: 4, lineWidth: 1, lineColor: "rgba(120,200,255,1)" } },
      { name: "Outside 95% ellipse", type: "scatter", data: outliers, color: "rgb(255,165,120)", marker: { radius: 6, lineWidth: 1, lineColor: "#fff" } },
      { name: "Selected", type: "scatter", data: picked, color: "#fff", marker: { radius: 6, lineWidth: 2, lineColor: "rgb(255,165,120)", fillColor: "rgba(255,165,120,.35)" } }
    ];
    if (ellipse.length) {
      series.push({
        name: "95% Hotelling T²", type: "line", data: ellipse.map(function (p) { return { x: p[0], y: p[1] }; }),
        color: "rgba(255,165,120,.9)", dashStyle: "Dash", lineWidth: 1.5, enableMouseTracking: false, marker: { enabled: false }
      });
    }
    var vectors = loadingVectors(ix, iy, rows, nameX, nameY);
    if (vectors.line.length) {
      series.push({
        name: "Variable loadings", type: "line", data: vectors.line,
        color: "rgba(255,165,120,.85)", lineWidth: 1.4, enableMouseTracking: false, marker: { enabled: false }
      });
      series.push({
        name: "Loading tips", type: "scatter", data: vectors.tips,
        color: "rgb(255,165,120)", marker: { symbol: "triangle", radius: 5 },
        dataLabels: { enabled: vectors.tips.length <= 14, format: "{point.name}", style: { color: "#fff", textOutline: "none", fontSize: "10px" } }
      });
    }
    Highcharts.chart("scoreScatterChart", {
      chart: {
        type: "scatter", backgroundColor: "transparent", animation: false, zoomType: "xy",
        events: {
          selection: function (e) {
            if (!e.xAxis || !e.yAxis) return false;
            selectRect(nameX, nameY, e.xAxis[0].min, e.xAxis[0].max, e.yAxis[0].min, e.yAxis[0].max);
            return false;
          }
        }
      },
      title: { text: null }, credits: { enabled: false },
      legend: { itemStyle: { color: "rgba(255,255,255,.78)" } },
      xAxis: axisOpts(nameX),
      yAxis: axisOpts(nameY),
      tooltip: {
        headerFormat: "",
        pointFormatter: function () {
          if (!this.caseId) return "<b>" + (this.name || "") + "</b>";
          return "<b>Row " + fmtCount(this.caseId) + "</b><br>" + nameX + ": " + fmt(this.x) + "<br>" + nameY + ": " + fmt(this.y);
        }
      },
      plotOptions: {
        scatter: {
          point: {
            events: {
              click: function () {
                if (!this.caseId) return;
                if (session.selected[this.caseId]) delete session.selected[this.caseId];
                else session.selected[this.caseId] = true;
                if (typeof highlightScoreRow === "function") highlightScoreRow(this.caseId);
                highlightExcel(Object.keys(session.selected));
                paintRefitButton();
                drawScatter();
              }
            }
          }
        }
      },
      series: series
    });
  }

  function drawScatter3d(names) {
    var rows = (_faScoreData && _faScoreData.rows) || [];
    var caseCol = (_faScoreData.cols || [])[0];
    var data = [];
    rows.forEach(function (row) {
      var x = num(row[names[0]]);
      var y = num(row[names[1]]);
      var z = num(row[names[2]]);
      if (!isFinite(x) || !isFinite(y) || !isFinite(z)) return;
      data.push({ x: x, y: y, z: z, name: caseCol ? String(row[caseCol]) : "", caseId: caseCol ? String(row[caseCol]) : "" });
    });
    Highcharts.chart("scoreScatterChart", {
      chart: {
        type: "scatter3d", backgroundColor: "transparent",
        options3d: { enabled: true, alpha: 12, beta: 18, depth: 280, viewDistance: 6 }
      },
      title: { text: null }, credits: { enabled: false },
      xAxis: axisOpts(names[0]), yAxis: axisOpts(names[1]), zAxis: axisOpts(names[2]),
      legend: { enabled: false },
      tooltip: {
        formatter: function () {
          var p = this.point || this;
          return "<b>Row " + fmtCount(p.caseId) + "</b><br>"
            + names[0] + ": " + fmt(p.x) + "<br>"
            + names[1] + ": " + fmt(p.y) + "<br>"
            + names[2] + ": " + fmt(p.z);
        }
      },
      series: [{ name: "Cases", color: "rgba(120,200,255,.8)", data: data }]
    });
  }

  function axisOpts(title) {
    return {
      title: { text: title, style: { color: "rgba(255,255,255,.85)" } },
      labels: { style: { color: "rgba(255,255,255,.78)" }, formatter: function () { return fmtTick(this.value); } },
      gridLineColor: "rgba(255,255,255,.12)",
      lineColor: "rgba(255,255,255,.22)"
    };
  }

  function mahalOut(rows, nameX, nameY, x, y) {
    var xs = [];
    var ys = [];
    rows.forEach(function (r) {
      var a = num(r[nameX]);
      var b = num(r[nameY]);
      if (isFinite(a) && isFinite(b)) { xs.push(a); ys.push(b); }
    });
    if (xs.length < 3) return false;
    var mx = xs.reduce(function (a, b) { return a + b; }, 0) / xs.length;
    var my = ys.reduce(function (a, b) { return a + b; }, 0) / ys.length;
    var sxx = 0, syy = 0, sxy = 0;
    for (var i = 0; i < xs.length; i++) {
      sxx += (xs[i] - mx) * (xs[i] - mx);
      syy += (ys[i] - my) * (ys[i] - my);
      sxy += (xs[i] - mx) * (ys[i] - my);
    }
    var d = xs.length - 1;
    sxx /= d; syy /= d; sxy /= d;
    var det = sxx * syy - sxy * sxy;
    if (det <= 1e-12) return false;
    var dx = x - mx, dy = y - my;
    var d2 = (dy * dy * sxx - 2 * sxy * dx * dy + dx * dx * syy) / det;
    return d2 > 5.991;
  }

  function loadingVectors(ix, iy, rows, nameX, nameY) {
    var sol = session.solution;
    var maxScore = 1;
    rows.forEach(function (row) {
      maxScore = Math.max(maxScore, Math.abs(num(row[nameX])) || 0, Math.abs(num(row[nameY])) || 0);
    });
    var maxLoad = 0.2;
    sol.loadings.forEach(function (row) {
      maxLoad = Math.max(maxLoad, Math.abs(row[ix] || 0), Math.abs(row[iy] || 0));
    });
    var scale = (0.72 * maxScore) / maxLoad;
    var line = [];
    var tips = [];
    var cutoff = sessionThreshold();
    sol.labels.forEach(function (lb, i) {
      var lx = sol.loadings[i][ix] || 0;
      var ly = sol.loadings[i][iy] || 0;
      if (Math.max(Math.abs(lx), Math.abs(ly)) < Math.min(cutoff, 0.3) && sol.labels.length > 12) return;
      line.push({ x: 0, y: 0 }, { x: lx * scale, y: ly * scale }, { x: null, y: null });
      tips.push({ x: lx * scale, y: ly * scale, name: lb });
    });
    return { line: line, tips: tips };
  }

  function selectRect(nameX, nameY, x0, x1, y0, y1) {
    session.selected = {};
    var rows = (_faScoreData && _faScoreData.rows) || [];
    var caseCol = (_faScoreData.cols || [])[0];
    var loX = Math.min(x0, x1), hiX = Math.max(x0, x1), loY = Math.min(y0, y1), hiY = Math.max(y0, y1);
    rows.forEach(function (row) {
      var x = num(row[nameX]);
      var y = num(row[nameY]);
      var id = caseCol ? String(row[caseCol]) : "";
      if (!id || !isFinite(x) || !isFinite(y)) return;
      if (x >= loX && x <= hiX && y >= loY && y <= hiY) session.selected[id] = true;
    });
    highlightExcel(Object.keys(session.selected));
    paintRefitButton();
    status(Object.keys(session.selected).length + " cases selected on the sheet.");
    drawScatter();
  }

  function highlightExcel(ids) {
    if (typeof sendToHost !== "function") return;
    var rows = ids.map(function (id) { return num(id); }).filter(function (n) { return isFinite(n); });
    if (!rows.length) return;
    sendToHost("factorHighlightRows", { rows: rows });
  }

  function refitWithoutSelected() {
    if (!session) return;
    if (!session.matrixRows) {
      status("Case-level refit needs the worksheet rows. Reopen the result after the data loads.");
      return;
    }
    if (session.refitActive) {
      session.droppedCases = {};
      session.refitActive = false;
      session.selected = {};
    } else {
      var ids = Object.keys(session.selected);
      if (!ids.length) {
        status("Select outlier points first — click a point or drag a box around them.");
        return;
      }
      ids.forEach(function (id) { session.droppedCases[id] = true; });
      session.refitActive = true;
      session.selected = {};
    }
    session.parallelKey = "";
    recompute();
    paint({ heatmap: true, scores: "live" });
    scheduleSync();
    status(session.refitActive ? "Refit after removing the selected rows." : "Outliers restored.");
  }

  function exportScores() {
    var sol = session && session.solution;
    if (!sol || !sol.scores || !sol.excelRows) {
      status("Factor scores are not ready to write yet.");
      return;
    }
    if (typeof sendToHost !== "function") return;
    sendToHost("factorExportScores", {
      headers: factorNames(),
      values: sol.scores,
      excelRows: sol.excelRows
    });
    status("Writing " + factorNames().join(", ") + " into the active sheet.");
  }

  function startRename(index, el) {
    if (!session || index < 0) return;
    var input = document.createElement("input");
    input.value = factorName(index);
    input.className = "fa-inline-select";
    input.style.width = "9em";
    el.textContent = "";
    el.appendChild(input);
    input.focus();
    input.select();
    var closed = false;
    function finish(save) {
      if (closed) return;
      closed = true;
      input.removeEventListener("blur", onBlur);
      if (save) {
        var value = input.value.trim();
        if (value) session.names[index] = value;
      }
      paint({ heatmap: false, scores: session.matrixRows ? "live" : "host" });
      if (save) scheduleSync();
    }
    function onBlur() { finish(true); }
    input.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") { ev.preventDefault(); finish(true); }
      if (ev.key === "Escape") { ev.preventDefault(); finish(false); }
    });
    input.addEventListener("blur", onBlur);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[ch];
    });
  }
  function escapeAttr(value) { return escapeHtml(value).replace(/"/g, "&quot;"); }

  renderScree = function (eigenvalues) {
    if (!session || !session.solution) return origScree(eigenvalues);
    drawScree();
  };
  window.renderScree = renderScree;

  renderLoadingsTable = function () {
    if (!session || !session.solution) return origLoadings();
    var rows = _loadingsData.rows || [];
    var cols = _loadingsData.cols || [];
    var body = document.getElementById("loadingsBody");
    if (!body) return;
    body.innerHTML = "";
    var threshold = sessionThreshold();
    rows.forEach(function (row) {
      if (session && !passesFilter(rowAssignment(row).kind)) return;
      var tr = document.createElement("tr");
      if (row._dropped) tr.classList.add("fa-dropped");
      var loads = cols.slice(1).map(function (col) { return num(row[col]); });
      var primary = 0;
      var primaryAbs = -1;
      var salient = 0;
      loads.forEach(function (v, i) {
        if (!isFinite(v)) return;
        var abs = Math.abs(v);
        if (abs > primaryAbs) { primaryAbs = abs; primary = i; }
        if (abs > 0.30) salient++;
      });
      cols.forEach(function (col, ci) {
        var td = document.createElement("td");
        if (ci === 0) {
          var label = document.createElement("label");
          label.className = "fa-keep";
          var box = document.createElement("input");
          box.type = "checkbox";
          box.checked = !row._dropped;
          box.addEventListener("change", function () { toggleVar(String(row.Variable), box.checked); });
          var span = document.createElement("span");
          span.textContent = row.Variable;
          label.appendChild(box);
          label.appendChild(span);
          td.appendChild(label);
          if (!row._dropped && salient > 1) td.appendChild(badge("Cross-load", "cross"));
          if (!row._dropped && isFinite(row._h2) && row._h2 < 0.30) td.appendChild(badge("Low h²", "low"));
        } else if (row._dropped || !isFinite(loads[ci - 1])) {
          td.textContent = "—";
        } else {
          var parsed = loads[ci - 1];
          td.textContent = fmt(parsed);
          var abs = Math.abs(parsed);
          var isPrimary = (ci - 1) === primary && abs >= threshold;
          if (abs >= threshold) {
            td.style.color = parsed >= 0 ? "rgba(120,200,255,1)" : "rgb(255,165,120)";
            td.style.fontWeight = isPrimary ? "800" : "600";
            td.style.opacity = "1";
          } else {
            td.style.color = "rgba(255,255,255,.45)";
            td.style.fontWeight = "400";
            td.style.opacity = "0.38";
          }
        }
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
  };
  window.renderLoadingsTable = renderLoadingsTable;

  function badge(text, kind) {
    var span = document.createElement("span");
    span.className = "fa-badge " + kind;
    span.textContent = text;
    return span;
  }

  renderScoreScatter = function () {
    if (!session || !session.solution || !session.solution.scores) return origScatter();
    drawScatter();
  };
  window.renderScoreScatter = renderScoreScatter;

  renderSimpleTableHead = function (headId, columns) {
    origHead(headId, columns);
    if (!session || (headId !== "loadingsHead" && headId !== "scoresHead")) return;
    var head = document.getElementById(headId);
    if (!head) return;
    var cells = head.querySelectorAll("th");
    for (var i = 1; i < cells.length; i++) {
      (function (index, cell) {
        cell.classList.add("fa-factor-name");
        cell.title = "Click to rename";
        cell.addEventListener("click", function (ev) {
          if (ev.target && ev.target.tagName === "INPUT") return;
          startRename(index, cell);
        });
      })(i - 1, cells[i]);
    }
  };
  window.renderSimpleTableHead = renderSimpleTableHead;

  window.onLoadingSliderChange = function (val) {
    if (session) session.threshold = num(val) / 100;
    if (origSlider) origSlider(val);
    paintThreshold();
    paintStructureMap();
    paintCompare();
  };

  window.populateFactorBundle = function (data) {
    var bundle = typeof data === "string" ? JSON.parse(data) : (data || {});
    window.lastFactorBundle = bundle;
    if (!ingestBundle(bundle) && origBundle) origBundle(bundle);
  };

  window.populateFactorViewData = function (data) {
    if (origView) origView(data);
    var d = typeof data === "string" ? JSON.parse(data) : (data || {});
    if (!session) pendingRaw = d;
    else attachRaw(d, true);
  };

  function r2(v) {
    if (typeof v !== "number" || !isFinite(v)) return null;
    var n = Math.round(v * 100) / 100;
    return Object.is(n, -0) ? 0 : n;
  }

  function guidePayload() {
    if (!session || !session.solution) return null;
    var sol = session.solution;
    var names = factorNames();
    var dropped = Object.keys(session.dropped).filter(function (key) { return session.dropped[key]; });
    var det = null;
    if (window.FactorSandbox && sol.R) {
      try { det = FactorSandbox.determinant(sol.R); } catch (err) { det = null; }
    }
    return {
      display: "Figures on screen use 2 decimal places. Case numbers are integers. A p-value below 0.001 is shown as < 0.001.",
      suitability: {
        kmo: r2(sol.kmo),
        bartlettChi2: r2(sol.bartlettChi2),
        bartlettP: isFinite(sol.bartlettP) && sol.bartlettP < 0.001 ? "< 0.001" : r2(sol.bartlettP),
        determinantR: det != null && Math.abs(det) < 0.0005 && det !== 0 ? Number(det).toExponential(2) : r2(det),
        variablesKept: sol.labels.slice(),
        variablesExcluded: dropped,
        cases: sol.n,
        itemMsa: (sol.labels || []).map(function (label, i) {
          return { variable: label, msa: r2(sol.msa && sol.msa[i]), excluded: !!session.dropped[label] };
        })
      },
      extraction: {
        method: session.method,
        factorsKept: sol.k,
        factorNames: names,
        varianceRetainedPct: r2(sol.varianceRetained),
        eigenvalues: (sol.eigenvalues || []).map(r2),
        parallelAnalysis95: (sol.parallel || []).map(r2),
        kaiserLine: 1,
        rmsea: session.method === "PCA" || !sol.fit ? null : r2(sol.fit.rmsea),
        tli: session.method === "PCA" || !sol.fit ? null : r2(sol.fit.tli)
      },
      rotation: {
        method: session.rotation,
        oblique: !!sol.oblique,
        loadingCutoff: r2(sessionThreshold()),
        maxFactorCorrelation: r2(sol.phiMax),
        factorCorrelation: (sol.phi || []).map(function (row) { return row.map(r2); }),
        crossLoadingItems: sol.crossCount,
        reliability: (sol.reliability || []).map(function (rel) {
          return {
            factor: names[rel.factor] || ("Factor " + (rel.factor + 1)),
            items: rel.items,
            cronbachAlpha: r2(rel.alpha),
            mcdonaldOmega: r2(rel.omega)
          };
        })
      },
      diagnostics: {
        rmsr: sol.fit ? r2(sol.fit.rmsr) : null,
        meanCommunality: r2(sol.meanCommunality),
        heywoodCases: sol.diagnostics ? sol.diagnostics.heywoodCases : 0,
        rmsea: session.method === "PCA" || !sol.fit ? "n/a · PCA" : r2(sol.fit.rmsea),
        tli: session.method === "PCA" || !sol.fit ? "n/a · PCA" : r2(sol.fit.tli)
      },
      scores: {
        method: session.scoreMethod,
        cases: sol.scores ? sol.scores.length : 0,
        selectedOutliers: Object.keys(session.selected).length,
        refitWithoutOutliers: !!session.refitActive,
        plot: session.plot3d ? "3D" : "2D"
      }
    };
  }

  window.buildAIPayload = guidePayload;
  window.FactorLive = {
    setK: setK,
    setRotation: setRotation,
    toggleVar: toggleVar,
    guidePayload: guidePayload,
    session: function () { return session; }
  };

  function boot() { ensureChrome(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
