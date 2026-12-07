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
  var origInterp = typeof renderInterpretation === "function" ? renderInterpretation : function () {};
  var origResidual = typeof renderResidualHeatmap === "function" ? renderResidualHeatmap : function () {};
  var origCommBars = typeof renderCommunalityBars === "function" ? renderCommunalityBars : function () {};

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
        ".fa-mode-switch{display:inline-flex;gap:4px;margin-left:auto;}",
        ".fa-mode-switch button{background:transparent;color:var(--text-primary,#eef6ff);border:1px solid var(--border,rgba(255,255,255,.16));border-radius:999px;padding:4px 10px;cursor:pointer;font-size:.75rem;font-weight:700;}",
        ".fa-mode-switch button.active{background:#1a6f8a;border-color:#38a8da;color:#fff;}",
        ".fa-structure-map{padding:4px 10px 8px;overflow:visible;}",
        ".fa-factor-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:8px;align-items:start;}",
        ".fa-fcard{min-width:0;background:var(--surface-1,#242C37);color:var(--text-primary,#eef6ff);border:1px solid var(--border,rgba(255,255,255,.14));border-top:3px solid var(--fc,#38a8da);border-radius:10px;padding:8px 10px;}",
        ".fa-fcard.is-dim{opacity:.42;}",
        ".fa-fcard header{display:flex;flex-direction:column;gap:1px;cursor:pointer;margin-bottom:6px;}",
        ".fa-fmeta{font-size:.68rem;letter-spacing:.03em;text-transform:uppercase;opacity:.72;}",
        ".fa-fcard header b,.fa-focus>b{font-size:.95rem;}",
        ".fa-frow{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(52px,1fr) auto;gap:6px;align-items:center;padding:2px 0;cursor:pointer;font-size:.78rem;}",
        ".fa-focus .fa-frow{cursor:default;}",
        ".fa-frow.is-dim{opacity:.35;}",
        ".fa-frow.below{opacity:.72;}",
        ".fa-fname{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
        ".fa-also{display:block;font-style:normal;font-size:.66rem;opacity:.75;}",
        ".fa-bar{display:flex;height:7px;border-radius:99px;background:rgba(127,140,160,.32);overflow:hidden;}",
        ".fa-bar>span{display:block;height:100%;border-radius:99px;background:var(--fc,#38a8da);}",
        ".fa-bar>span.neg{background:repeating-linear-gradient(90deg,var(--fc,#38a8da) 0 3px,transparent 3px 6px);}",
        ".fa-fval{font-variant-numeric:tabular-nums;font-weight:700;min-width:3.2em;text-align:right;}",
        ".fa-fval.neg{color:#c2410c;}",
        "html:not([data-theme='light']) .fa-fval.neg{color:#f0a202;}",
        ".fa-fempty{font-size:.78rem;line-height:1.35;padding:4px 0 2px;}",
        ".fa-fempty b{display:block;color:#c2410c;}",
        "html:not([data-theme='light']) .fa-fempty b{color:#f0a202;}",
        ".fa-retain-warn{margin-top:8px;padding:8px 10px;border-radius:10px;border:1px solid rgba(240,162,2,.5);background:rgba(240,162,2,.12);color:var(--text-primary,#eef6ff);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;}",
        ".fa-retain-warn span{display:block;font-size:.78rem;}",
        ".fa-retain-warn button{background:transparent;color:var(--text-primary,#eef6ff);border:1px solid var(--border,rgba(255,255,255,.3));border-radius:8px;padding:6px 10px;font-weight:700;cursor:pointer;}",
        ".fa-focus{margin-top:8px;padding:8px 10px;border-radius:10px;border:1px solid var(--border,rgba(255,255,255,.14));background:var(--surface-1,#242C37);color:var(--text-primary,#eef6ff);}",
        ".fa-focus-stats{display:flex;flex-wrap:wrap;gap:8px 16px;margin:4px 0 6px;font-size:.75rem;}",
        ".fa-rot-toolbar{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;padding:8px 12px 0;}",
        ".fa-tool-field{display:flex;align-items:center;gap:8px;font-size:.75rem;color:var(--text-muted,#9fb0c3);}",
        ".fa-cutoff-control{display:flex;align-items:center;gap:8px;}",
        "#faCutSlot{display:inline-flex;align-items:center;gap:8px;}",
        "#tab-rotation .fa-inline-select{background:var(--surface-1,#242C37);color:var(--text-primary,#eef6ff);border:1px solid var(--border,rgba(120,200,255,.35));}",
        ".fa-hidden-overview{display:none !important;}",
        ".fa-viz-titlebar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;}",
        ".fa-viz-titlebar #rotationSpinner,.fa-viz-titlebar #rotationMethodBadge{display:none;}",
        ".fa-secondary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:10px 0;}",
        ".fa-secondary button{text-align:left;background:var(--surface-1,#242C37);color:var(--text-primary,#eef6ff);border:1px solid var(--border,rgba(255,255,255,.14));border-radius:10px;padding:8px 10px;cursor:pointer;}",
        ".fa-secondary button.active{border-color:#38a8da;}",
        ".fa-secondary button b{display:block;font-size:.84rem;}",
        ".fa-secondary button span{display:block;margin-top:2px;font-size:.72rem;opacity:.75;}",
        ".fa-secondary-body{margin:0 0 10px;}",
        ".fa-secondary-body [data-tool-panel]>summary{display:none;}",
        ".fa-secondary-body .fa-phi,.fa-secondary-body .fa-rot-compare,.fa-secondary-body .fa-loads-panel{margin:0;border:1px solid var(--border,rgba(255,255,255,.14));border-radius:10px;background:var(--surface-1,#242C37);color:var(--text-primary,#eef6ff);padding:10px;}",
        ".fa-secondary-body .fa-compare-note{color:var(--text-primary,#eef6ff);opacity:.8;}",
        "@media (max-width:720px){.fa-secondary{grid-template-columns:1fr;}}",
        ".fa-map-note{margin:0 12px 4px;color:var(--text-muted,#9fb0c3);font-size:.72rem;}",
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
        ".fa-rot-compare .fa-compare-card{flex:1 1 180px;}",
        ".fa-interp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:8px;}",
        ".fa-interp-card{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:0;background:var(--surface-1,#242C37);color:var(--text-primary,#eef6ff);border:1px solid var(--border,rgba(255,255,255,.14));border-top:3px solid var(--fc,#38a8da);border-radius:10px;padding:8px 10px;cursor:pointer;text-align:left;}",
        ".fa-interp-card .fa-frow{width:100%;}",
        ".fa-interp-card .fa-fmeta,.fa-focus>.fa-fmeta,.fa-focus-name{display:block;margin:0 0 10px;}",
        ".fa-focus-name{font-size:.95rem;font-weight:700;text-transform:none;letter-spacing:0;opacity:1;}",
        ".fa-interp-card.is-dim{opacity:.45;}",
        ".fa-interp-detail{margin-top:8px;}",
        ".fa-interp-detail input{background:var(--surface-1,#242C37);color:var(--text-primary,#eef6ff);border:1px solid var(--border,rgba(255,255,255,.2));border-radius:8px;padding:4px 8px;}",
        ".fa-diag-stats{display:flex;flex-wrap:wrap;gap:12px 18px;margin:0 0 8px;font-size:.78rem;}",
        ".fa-diag-stats b{display:block;font-size:1rem;}",
        ".fa-diag-switch{display:none;gap:6px;margin-bottom:8px;}",
        ".fa-diag-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;align-items:start;}",
        ".fa-diag-grid .viz-card{min-width:0;margin-top:0;}",
        "@media (max-width:900px){.fa-diag-switch{display:flex;}.fa-diag-grid{grid-template-columns:1fr;}}",
        ".fa-comm-table{margin-top:10px;}",
        ".fa-comm-table>summary{cursor:pointer;font-weight:700;}",
        ".fa-res-cell{margin-top:8px;font-size:.78rem;}",
        ".heatmap td.fa-res{cursor:pointer;}",
        ".scores-viz-row{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);}",
        ".scores-viz-row .viz-card:first-child{order:2;}",
        ".scores-viz-row .viz-card:nth-child(2){order:1;}",
        "@media (max-width:900px){.scores-viz-row{grid-template-columns:1fr;}}",
        ".scores-export-table thead th{position:sticky;top:0;z-index:3;background:var(--surface-1,#242C37);}",
        ".scores-export-table thead th:first-child{z-index:4;}",
        ".fa-score-note{margin:6px 0 0;font-size:.75rem;color:var(--text-muted,#9fb0c3);}"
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
        modes.innerHTML = "<button type='button' data-mode='map' class='active'>Structure map</button><button type='button' data-mode='matrix'>Matrix</button>";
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
      note.textContent = "Bar length is the absolute loading. A broken bar is a negative loading. Click a factor or a variable for its profile.";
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
      bar.innerHTML = "<button type='button' class='fa-refit-btn' id='faRefitBtn'>Refit without selected cases</button>"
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
    arrangeStructureLayout();
    arrangeFourViews();
  }

  function arrangeStructureLayout() {
    var tab = document.getElementById("tab-rotation");
    if (!tab || document.getElementById("faRotToolbar")) return;
    var loadingsPanel = document.getElementById("loadingsBody");
    var loadingsCard = loadingsPanel && loadingsPanel.closest ? loadingsPanel.closest(".stat-panel") : null;
    if (!loadingsCard) return;
    var overview = tab.querySelector(".suit-metric-cards");
    var heading = loadingsCard.querySelector(".stat-panel-heading");
    if (heading) {
      heading.classList.add("fa-viz-titlebar");
      var title = heading.querySelector("span");
      if (title && !title.id) title.id = "faVizTitle";
      var modes = document.getElementById("faModeSwitch");
      if (modes) heading.appendChild(modes);
    }
    var toolbar = document.createElement("div");
    toolbar.id = "faRotToolbar";
    toolbar.className = "fa-rot-toolbar";
    toolbar.innerHTML = "<label class='fa-tool-field'><span>Rotation</span><span id='faRotSlot'></span></label>"
      + "<label class='fa-tool-field' title='This cutoff highlights the matrix and classifies clearly assigned, cross-loading, and unassigned variables. Communality warnings at 0.20 and 0.30 are separate.'><span>Loading cutoff</span><span id='faCutSlot'></span></label>"
      + "<span id='faLoadingKind' class='fa-tool-field'></span>";
    if (heading) loadingsCard.insertBefore(toolbar, heading);
    else loadingsCard.insertBefore(toolbar, loadingsCard.firstChild);
    var rotSel = document.getElementById("rotationApplySelect");
    if (rotSel) {
      rotSel.removeAttribute("style");
      rotSel.classList.add("fa-inline-select");
      document.getElementById("faRotSlot").appendChild(rotSel);
    }
    if (overview) overview.classList.add("fa-hidden-overview");
    var slider = document.getElementById("loadingSlider");
    if (slider && slider.parentElement) {
      var wrap = slider.parentElement;
      wrap.classList.add("fa-cutoff-control");
      var labelSpan = wrap.querySelector("span");
      var slot = document.getElementById("faCutSlot");
      if (labelSpan) {
        var info = labelSpan.querySelector(".hl-info-btn");
        if (info && slot) slot.appendChild(info);
        labelSpan.remove();
      }
      if (slot) slot.appendChild(wrap);
    }
    var tools = document.createElement("div");
    tools.id = "faSecondary";
    tools.className = "fa-secondary";
    tools.innerHTML = "<button type='button' data-tool='phi'><b>Factor correlations</b><span id='faPhiMetric'>—</span></button>"
      + "<button type='button' data-tool='rot'><b>Compare rotations</b><span id='faRotMetric'>—</span></button>"
      + "<button type='button' data-tool='loads'><b>Loading details</b><span>Full variable profiles</span></button>";
    var workspace = document.createElement("div");
    workspace.id = "faSecondaryBody";
    workspace.className = "fa-secondary-body";
    workspace.hidden = true;
    var phi = document.getElementById("faPhiDrawer");
    var loads = tab.querySelector(".fa-loads-panel");
    var rot = document.getElementById("faRotCompare");
    if (phi) { phi.dataset.toolPanel = "phi"; workspace.appendChild(phi); }
    if (rot) { rot.dataset.toolPanel = "rot"; workspace.appendChild(rot); }
    if (loads) { loads.dataset.toolPanel = "loads"; workspace.appendChild(loads); }
    loadingsCard.parentNode.insertBefore(tools, loadingsCard.nextSibling);
    tools.parentNode.insertBefore(workspace, tools.nextSibling);
    tools.addEventListener("click", function (ev) {
      var btn = ev.target.closest ? ev.target.closest("button[data-tool]") : null;
      if (!btn || !session) return;
      var name = btn.getAttribute("data-tool");
      session.secondaryTool = session.secondaryTool === name ? null : name;
      paintSecondary();
    });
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
      secondaryTool: null,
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
    paintSecondary();
    paintReliability();
    paintMsa();
    paintSwitches();
    paintFit();
    paintRefitButton();
    paintFourViews();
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
    if (filter === "all" || filter === "defined") return true;
    return filter === kind;
  }

  function assignmentCounts() {
    var names = factorNames();
    var counts = { clear: 0, cross: 0, none: 0, defining: names.map(function () { return 0; }) };
    (_loadingsData.rows || []).forEach(function (row) {
      if (row._dropped) return;
      var info = rowAssignment(row);
      if (counts[info.kind] != null) counts[info.kind]++;
      if (info.primary >= 0 && isFinite(info.loads[info.primary]) && Math.abs(info.loads[info.primary]) >= sessionThreshold()) {
        counts.defining[info.primary]++;
      }
    });
    counts.defined = counts.defining.filter(function (n) { return n > 0; }).length;
    return counts;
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
    var counts = assignmentCounts();
    var filter = session.listFilter || "all";
    var total = factorNames().length;
    function chip(kind, label, value) {
      return "<button type='button' data-filter='" + kind + "' class='" + kind + (filter === kind ? " active" : "") + "'><span>" + label + "</span><b>" + value + "</b></button>";
    }
    host.innerHTML = chip("clear", "Clearly assigned", counts.clear)
      + chip("cross", "Cross-loading", counts.cross)
      + chip("none", "Unassigned", counts.none)
      + chip("defined", "Factors with defining items", counts.defined + " / " + total);
  }

  function setVizTitle(text) {
    var el = document.getElementById("faVizTitle");
    if (!el) return;
    var icon = el.querySelector("i");
    el.textContent = "";
    if (icon) el.appendChild(icon);
    el.appendChild(document.createTextNode(" " + text));
  }

  function paintDisplayMode() {
    var mode = (session && session.viewMode) || "map";
    document.querySelectorAll("#faModeSwitch button").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-mode") === mode);
    });
    setVizTitle(mode === "map" ? "Factor Structure Map" : "Rotated Loadings Matrix");
    var kind = document.getElementById("faLoadingKind");
    if (kind && session && session.solution) {
      kind.textContent = session.solution.oblique ? "Pattern coefficients" : "Orthogonal loadings";
    }
    var table = document.getElementById("loadingsBody");
    var wrap = table && table.closest ? table.closest(".table-container") : null;
    var map = document.getElementById("faStructureMap");
    var note = document.getElementById("faMapNote");
    if (wrap) wrap.hidden = mode === "map";
    if (map) map.hidden = mode !== "map";
    if (note) note.hidden = mode !== "map";
  }

  function paintSecondary() {
    var workspace = document.getElementById("faSecondaryBody");
    var tool = session && session.secondaryTool;
    if (workspace) workspace.hidden = !tool;
    document.querySelectorAll("#faSecondary button").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-tool") === tool);
    });
    ["phi", "rot", "loads"].forEach(function (name) {
      var panel = document.querySelector("[data-tool-panel='" + name + "']");
      if (!panel) return;
      var show = tool === name;
      panel.hidden = !show;
      if (panel.tagName === "DETAILS") panel.open = !!show;
    });
  }

  function onStructureMapClick(ev) {
    if (!session) return;
    var fewer = ev.target.closest && ev.target.closest("[data-fewer]");
    if (fewer) {
      setK(session.k - 1);
      return;
    }
    var node = ev.target.closest ? ev.target.closest("[data-focus]") : null;
    if (!node) {
      if (ev.target.closest && ev.target.closest(".fa-focus")) return;
      session.focus = null;
    } else {
      var kind = node.getAttribute("data-focus");
      var key = node.getAttribute("data-key");
      if (session.focus && session.focus.kind === kind && String(session.focus.key) === String(key)) session.focus = null;
      else session.focus = { kind: kind, key: kind === "factor" ? Number(key) : key };
    }
    paintStructureMap();
  }

  function loadingBar(label, value, color, also, extraClass, focusAttr, scale) {
    var negative = isFinite(value) && value < 0;
    var basis = scale > 1 ? scale : 1;
    var width = isFinite(value) ? Math.max(0, Math.min(100, Math.abs(value) / basis * 100)) : 0;
    if (width > 0 && width < 2) width = 2;
    return "<div class='fa-frow" + (extraClass ? " " + extraClass : "") + "'" + (focusAttr || "") + " style='--fc:" + color + "'>"
      + "<span class='fa-fname' title='" + escapeAttr(label) + "'>" + escapeHtml(label)
      + (also ? "<em class='fa-also'>also " + escapeHtml(also) + "</em>" : "") + "</span>"
      + "<span class='fa-bar'><span class='" + (negative ? "neg" : "") + "' style='width:" + width.toFixed(0) + "%'></span></span>"
      + "<b class='fa-fval" + (negative ? " neg" : "") + "'>" + (isFinite(value) ? fmt(value) : "—") + "</b></div>";
  }

  function paintStructureMap() {
    var host = document.getElementById("faStructureMap");
    if (!host || !session || !session.solution) return;
    var names = factorNames();
    var filter = session.listFilter || "all";
    var counts = assignmentCounts();
    var groups = names.map(function (name, index) { return { name: name, index: index, rows: [] }; });
    var loose = [];
    (_loadingsData.rows || []).forEach(function (row) {
      if (row._dropped) return;
      var info = rowAssignment(row);
      var item = { row: row, info: info };
      if (info.primary >= 0 && info.kind !== "none") {
        if (filter === "all" || filter === "defined" || filter === info.kind) groups[info.primary].rows.push(item);
      } else if (filter === "all" || filter === "none") {
        loose.push(item);
      }
    });
    groups.forEach(function (group) {
      group.rows.sort(function (a, b) {
        return Math.abs(b.info.loads[group.index]) - Math.abs(a.info.loads[group.index]);
      });
    });
    var scale = 1;
    (_loadingsData.rows || []).forEach(function (row) {
      if (row._dropped) return;
      rowAssignment(row).loads.forEach(function (value) {
        if (isFinite(value)) scale = Math.max(scale, Math.abs(value));
      });
    });
    var focus = session.focus;
    function factorDim(index) {
      if (!focus) return false;
      if (focus.kind === "factor") return String(focus.key) !== String(index);
      if (focus.kind === "var") {
        return !groups[index].rows.some(function (item) { return String(item.row.Variable) === String(focus.key); });
      }
      return false;
    }
    var cards = groups.filter(function (group) {
      return !(filter === "defined" && counts.defining[group.index] === 0);
    }).map(function (group) {
      var color = factorColor(group.index);
      var defined = counts.defining[group.index];
      var body;
      if (!defined) {
        body = "<div class='fa-fempty'><b>No defining variables</b><span>Nothing on this factor clears the cutoff.</span></div>";
      } else if (!group.rows.length) {
        body = "<div class='fa-fempty'><span>No variables in this filter.</span></div>";
      } else {
        body = group.rows.map(function (item) {
          var value = item.info.loads[group.index];
          var also = (item.info.salient || []).filter(function (factorIndex) { return factorIndex !== group.index; }).map(factorName).join(", ");
          var dim = focus && focus.kind === "var" && String(focus.key) !== String(item.row.Variable);
          return loadingBar(String(item.row.Variable), value, color, also, dim ? "is-dim" : "", " data-focus='var' data-key='" + escapeAttr(item.row.Variable) + "'", scale);
        }).join("");
      }
      return "<article class='fa-fcard" + (factorDim(group.index) ? " is-dim" : "") + "' style='--fc:" + color + "' data-focus='factor' data-key='" + group.index + "'>"
        + "<header><span class='fa-fmeta'>Factor " + (group.index + 1) + " · " + defined + " defining</span><b>" + escapeHtml(group.name) + "</b></header>"
        + body + "</article>";
    }).join("");
    if (loose.length) {
      cards += "<article class='fa-fcard' style='--fc:#94a3b8'><header><span class='fa-fmeta'>Below the cutoff</span><b>Unassigned</b></header>"
        + loose.map(function (item) {
          var best = -1;
          var bestAbs = -1;
          item.info.loads.forEach(function (value, index) {
            if (isFinite(value) && Math.abs(value) > bestAbs) { bestAbs = Math.abs(value); best = index; }
          });
          var dim = focus && focus.kind === "var" && String(focus.key) !== String(item.row.Variable);
          return loadingBar(String(item.row.Variable), best >= 0 ? item.info.loads[best] : NaN, "#94a3b8", best >= 0 ? names[best] : "", dim ? "is-dim" : "", " data-focus='var' data-key='" + escapeAttr(item.row.Variable) + "'", scale);
        }).join("")
        + "</article>";
    }
    var undefinedCount = counts.defining.length - counts.defined;
    var warn = "";
    if (undefinedCount > 0) {
      warn = "<div class='fa-retain-warn'><div><b>Potential over-extraction</b><span>"
        + counts.defined + (counts.defined === 1 ? " factor has" : " factors have") + " defining items and "
        + undefinedCount + (undefinedCount === 1 ? " has none." : " have none.") + "</span></div>"
        + (session.k > 1 ? "<button type='button' data-fewer='1'>Compare with " + (session.k - 1) + "-factor solution</button>" : "")
        + "</div>";
    }
    host.innerHTML = "<div class='fa-factor-cards'>" + cards + "</div>" + warn + focusPanel(names, scale);
  }

  function focusPanel(names, scale) {
    var focus = session && session.focus;
    if (!focus) return "";
    if (focus.kind === "factor") {
      var index = Number(focus.key);
      if (!isFinite(index) || index < 0 || index >= names.length) return "";
      var items = [];
      var sum = 0;
      (_loadingsData.rows || []).forEach(function (row) {
        if (row._dropped) return;
        var info = rowAssignment(row);
        if (info.primary === index && info.kind !== "none") {
          items.push({ name: String(row.Variable), value: info.loads[index] });
          sum += Math.abs(info.loads[index]);
        }
      });
      items.sort(function (a, b) { return Math.abs(b.value) - Math.abs(a.value); });
      var mean = items.length ? sum / items.length : NaN;
      var color = factorColor(index);
      return "<div class='fa-focus'><span class='fa-fmeta'>Selected factor</span><b>" + escapeHtml(names[index]) + "</b>"
        + "<div class='fa-focus-stats'><span>Defining variables <b>" + items.length + "</b></span><span>Mean absolute defining loading <b>" + (isFinite(mean) ? fmt(mean) : "—") + "</b></span></div>"
        + items.map(function (item) { return loadingBar(item.name, item.value, color, "", "", "", scale); }).join("")
        + "</div>";
    }
    if (focus.kind === "var") {
      var found = null;
      (_loadingsData.rows || []).some(function (row) {
        if (String(row.Variable) === String(focus.key)) { found = row; return true; }
      });
      if (!found) return "";
      var info = rowAssignment(found);
      var threshold = sessionThreshold();
      return "<div class='fa-focus'><span class='fa-fmeta'>Loading profile</span><b>" + escapeHtml(String(found.Variable)) + "</b>"
        + names.map(function (name, index) {
          var value = info.loads[index];
          var below = !isFinite(value) || Math.abs(value) < threshold;
          return loadingBar(name, value, factorColor(index), "", below ? "below" : "", "", scale);
        }).join("")
        + "</div>";
    }
    return "";
  }

  function decorateSimpleStructure() {
    var ssEl = document.getElementById("simpleStructure");
    if (!ssEl) return;
    ssEl.classList.remove("metric-good", "metric-warning", "metric-bad");
    var counts = assignmentCounts();
    var active = counts.clear + counts.cross + counts.none;
    if (!(active > 0)) return;
    var crossEl = document.getElementById("crossLoadingCount");
    if (crossEl) crossEl.textContent = String(counts.cross);
    var undefinedFactors = counts.defined < counts.defining.length;
    var ratio = counts.cross / active;
    var rating = "Poor";
    var cls = "metric-bad";
    if (counts.cross === 0 && !undefinedFactors) { rating = "Excellent"; cls = "metric-good"; }
    else if (counts.cross === 0) { rating = "Clean loadings"; cls = "metric-good"; }
    else if (ratio <= 0.10) { rating = "Good"; cls = "metric-good"; }
    else if (ratio <= 0.25) { rating = "Fair"; cls = "metric-warning"; }
    ssEl.textContent = rating;
    ssEl.classList.add(cls);
  }

  function scoreScaleLabel(scores) {
    if (!scores || !scores.length || !scores[0]) return session.scoreMethod + " scores";
    var low = [];
    scores[0].forEach(function (_, factor) {
      var vals = scores.map(function (row) { return row[factor]; }).filter(function (v) { return isFinite(v); });
      if (vals.length < 2) return;
      var mean = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
      var sd = Math.sqrt(vals.reduce(function (a, v) { return a + (v - mean) * (v - mean); }, 0) / (vals.length - 1));
      if (sd < 0.05) low.push(factorName(factor) + " SD " + fmt(sd));
    });
    var text = session.scoreMethod + " scores, on their estimated scale. SD is not forced to 1.";
    if (low.length) text += " Near-zero dispersion: " + low.join(", ") + ".";
    return text;
  }

  function arrangeFourViews() {
    var disclaimer = document.getElementById("interpAiDisclaimer");
    if (disclaimer && !disclaimer.dataset.faSet) {
      var span = disclaimer.querySelector("span");
      if (span) span.innerHTML = "<b>Names are hypotheses.</b> Check a name against its defining items before using it. An undefined factor is not given a construct name.";
      disclaimer.dataset.faSet = "1";
    }
    var cards = document.getElementById("interpFactorCards");
    if (cards && !document.getElementById("faInterpDetail")) {
      var detail = document.createElement("div");
      detail.id = "faInterpDetail";
      detail.className = "fa-interp-detail";
      cards.parentNode.insertBefore(detail, cards.nextSibling);
      cards.addEventListener("click", onInterpClick);
      detail.addEventListener("click", onInterpClick);
    }
    var bars = document.getElementById("communalityBars");
    var heat = document.getElementById("residualHeatmap");
    if (bars && heat && !document.getElementById("faDiagWork")) {
      var barsCard = bars.closest(".viz-card");
      var heatCard = heat.closest(".viz-card");
      var work = document.createElement("div");
      work.id = "faDiagWork";
      work.innerHTML = "<div class='fa-diag-stats' id='faDiagStats'></div>"
        + "<div class='fa-diag-switch' id='faDiagSwitch'>"
        + "<button type='button' data-diag='both'>Both</button>"
        + "<button type='button' data-diag='comm'>Communalities</button>"
        + "<button type='button' data-diag='res'>Residuals</button></div>"
        + "<div class='fa-diag-grid' id='faDiagGrid'></div>";
      if (barsCard && barsCard.parentNode) barsCard.parentNode.insertBefore(work, barsCard);
      var grid = work.querySelector("#faDiagGrid");
      if (barsCard) grid.appendChild(barsCard);
      if (heatCard) grid.appendChild(heatCard);
      var tableBody = document.getElementById("communalityBody");
      var tablePanel = tableBody && tableBody.closest ? tableBody.closest(".stat-panel") : null;
      if (tablePanel && tablePanel.parentNode) {
        var details = document.createElement("details");
        details.className = "fa-comm-table";
        details.innerHTML = "<summary>Communalities table</summary>";
        tablePanel.parentNode.insertBefore(details, tablePanel);
        details.appendChild(tablePanel);
      }
      var heatNote = heatCard && heatCard.querySelector(".section-note");
      if (heatNote) heatNote.textContent = "Residuals are observed correlation minus the reproduced correlation. A large residual describes that pair. It is not by itself a reason to extract another factor.";
      work.querySelector("#faDiagSwitch").addEventListener("click", function (ev) {
        var btn = ev.target.closest ? ev.target.closest("button") : null;
        if (!btn || !session) return;
        session.diagMode = btn.getAttribute("data-diag");
        applyDiagMode();
      });
      if (heat) heat.addEventListener("click", onResidualClick);
      var sortBtn = document.createElement("button");
      sortBtn.type = "button";
      sortBtn.id = "faCommSort";
      sortBtn.className = "fa-inline-select";
      sortBtn.textContent = "Sort: lowest first";
      if (barsCard) barsCard.insertBefore(sortBtn, bars);
      sortBtn.addEventListener("click", function () {
        if (!session) return;
        session.commOrder = session.commOrder === "input" ? "asc" : "input";
        sortBtn.textContent = session.commOrder === "input" ? "Sort: original order" : "Sort: lowest first";
        if (session.solution) renderCommunalityBars(session.solution.communalities);
      });
    }
    var ellipseLabel = document.querySelector(".score-ellipse-toggle span");
    if (ellipseLabel && !ellipseLabel.dataset.faSet) {
      ellipseLabel.textContent = "95% Hotelling ellipse";
      ellipseLabel.dataset.faSet = "1";
    }
    var scatter = document.getElementById("scoreScatterChart");
    if (scatter && !document.getElementById("faScoreNote")) {
      var note = document.createElement("p");
      note.id = "faScoreNote";
      note.className = "fa-score-note";
      note.textContent = "Points outside the ellipse are candidates for investigation, not proven outliers. The ellipse is a 95% Hotelling boundary for the score cloud, not a confidence interval for the mean. Score correlations are not factor correlations Φ.";
      scatter.parentNode.insertBefore(note, scatter.nextSibling);
    }
    var summaryBody = document.getElementById("scoreSummaryBody");
    var summaryPanel = summaryBody && summaryBody.closest ? summaryBody.closest(".stat-panel") : null;
    if (summaryPanel && !summaryPanel.dataset.faFold) {
      var fold = document.createElement("details");
      fold.className = "fa-comm-table";
      fold.innerHTML = "<summary>Per-factor descriptives</summary>";
      summaryPanel.parentNode.insertBefore(fold, summaryPanel);
      fold.appendChild(summaryPanel);
      summaryPanel.dataset.faFold = "1";
    }
    var expWrap = document.querySelector(".scores-export-wrap");
    var expPanel = expWrap && expWrap.closest ? expWrap.closest(".stat-panel") : null;
    if (expPanel && !document.getElementById("faScoreExport")) {
      var exp = document.createElement("details");
      exp.id = "faScoreExport";
      exp.className = "fa-comm-table";
      exp.innerHTML = "<summary>Case scores</summary>";
      expPanel.parentNode.insertBefore(exp, expPanel);
      exp.appendChild(expPanel);
    }
    var scoreRow = document.querySelector(".scores-viz-row");
    if (scoreRow && !document.getElementById("faScoreSwitch")) {
      var sw = document.createElement("div");
      sw.id = "faScoreSwitch";
      sw.className = "fa-diag-switch";
      sw.innerHTML = "<button type='button' data-score='map'>Map</button><button type='button' data-score='dist'>Distribution</button><button type='button' data-score='cases'>Cases</button>";
      scoreRow.parentNode.insertBefore(sw, scoreRow);
      sw.addEventListener("click", function (ev) {
        var btn = ev.target.closest ? ev.target.closest("button") : null;
        if (!btn || !session) return;
        session.scoreView = btn.getAttribute("data-score");
        applyScoreMode();
      });
    }
    if (!window.__faFourResize && window.addEventListener) {
      window.__faFourResize = true;
      window.addEventListener("resize", function () {
        if (!session) return;
        applyDiagMode();
        applyScoreMode();
      });
    }
  }

  function onInterpClick(ev) {
    if (!session) return;
    var save = ev.target.closest && ev.target.closest("#faInterpSave");
    if (save) {
      var input = document.getElementById("faInterpName");
      var index = Number(save.getAttribute("data-factor"));
      if (input && isFinite(index)) session.names[index] = input.value.trim();
      paintInterpretation();
      scheduleSync();
      return;
    }
    var card = ev.target.closest && ev.target.closest("[data-interp]");
    if (!card) return;
    var key = card.getAttribute("data-interp");
    session.interpFocus = session.interpFocus === key ? null : key;
    paintInterpretation();
  }

  function definingItems(index) {
    var items = [];
    (_loadingsData.rows || []).forEach(function (row) {
      if (row._dropped) return;
      var info = rowAssignment(row);
      if (info.primary === index && info.kind !== "none") {
        items.push({ name: String(row.Variable), value: info.loads[index], info: info });
      }
    });
    items.sort(function (a, b) { return Math.abs(b.value) - Math.abs(a.value); });
    return items;
  }

  function factorHeading(index, defined, withCount) {
    var fallback = "Factor " + (index + 1);
    var custom = session.names[index] && String(session.names[index]).trim();
    if (defined && custom && custom !== fallback) return "<b class='fa-focus-name'>" + escapeHtml(custom) + "</b>";
    return "<span class='fa-fmeta'>" + fallback + (withCount ? " · " + defined + " defining" : "") + "</span>";
  }

  function paintInterpretation() {
    var host = document.getElementById("interpFactorCards");
    if (!host || !session || !session.solution) return;
    var names = factorNames();
    var counts = assignmentCounts();
    var focus = session.interpFocus;
    host.innerHTML = "<div class='fa-interp-grid'>" + names.map(function (_, index) {
      var items = definingItems(index);
      var defined = counts.defining[index];
      var rows = items.slice(0, 4).map(function (item) {
        return "<div class='fa-frow' style='--fc:" + factorColor(index) + "'><span class='fa-fname'>" + escapeHtml(item.name) + "</span><b class='fa-fval'>" + fmt(item.value) + "</b></div>";
      }).join("");
      var empty = defined ? "" : "<div class='fa-fempty'><b>No defining items</b><span>Not given a construct name.</span></div>";
      return "<button type='button' class='fa-interp-card" + (focus != null && focus !== String(index) ? " is-dim" : "") + "' style='--fc:" + factorColor(index) + "' data-interp='" + index + "'>"
        + factorHeading(index, defined, true)
        + empty + rows + "</button>";
    }).join("") + "</div>";
    var detail = document.getElementById("faInterpDetail");
    if (!detail) return;
    if (focus == null) {
      detail.innerHTML = "<p class='fa-score-note'>Select a factor to see its signed loadings and edit its label. Retained variance is " + fmt(session.solution.varianceRetained) + "% of the unrotated correlation trace.</p>";
      return;
    }
    var index = Number(focus);
    var items = definingItems(index);
    var defined = counts.defining[index];
    var rel = (session.solution.reliability || [])[index] || {};
    var alpha = rel.alpha;
    var omega = session.solution.sharedVariance ? rel.omega : NaN;
    var scale = 1;
    (_loadingsData.rows || []).forEach(function (row) {
      if (row._dropped) return;
      var value = rowAssignment(row).loads[index];
      if (isFinite(value)) scale = Math.max(scale, Math.abs(value));
    });
    var allRows = (_loadingsData.rows || []).filter(function (row) { return !row._dropped; }).map(function (row) {
      var info = rowAssignment(row);
      var also = (info.salient || []).filter(function (fi) { return fi !== index; }).map(factorName).join(", ");
      return loadingBar(String(row.Variable), info.loads[index], factorColor(index), also, "", "", scale);
    }).join("");
    var reliability = "<span>Cronbach's α <b>" + (isFinite(alpha) ? fmt(alpha) : "—") + "</b></span>";
    if (session.solution.sharedVariance) {
      reliability += "<span>ω <b>" + (isFinite(omega) ? fmt(omega) : "—") + "</b></span>";
    } else {
      reliability += "<span>ω <b>not used for PCA</b></span>";
    }
    detail.innerHTML = "<div class='fa-focus'>" + factorHeading(index, defined, false)
      + (defined ? "<label class='fa-tool-field'>Label <input id='faInterpName' value='" + escapeAttr(names[index]) + "'> <button type='button' id='faInterpSave' data-factor='" + index + "'>Apply name</button></label>" : "<p>No defining items at the loading cutoff. This factor stays in the solution and is not given a construct name.</p>")
      + "<p class='fa-score-note'>Unrotated variance retained for the solution is " + fmt(session.solution.varianceRetained) + "%. That figure is the PCA eigenvalue share through k factors. It is not variance explained by this rotated factor. α uses items whose primary |loading| is at least 0.30."
      + (session.solution.sharedVariance ? " ω uses absolute pattern loadings and ignores Φ." : "")
      + "</p><div class='fa-focus-stats'><span>Defining items <b>" + items.length + "</b></span>"
      + reliability
      + "</div>" + allRows + "</div>";
  }

  function residualMatrix() {
    var sol = session.solution;
    if (!sol || typeof FactorSandbox.reproduce !== "function") return null;
    return {
      labels: sol.labels,
      R: sol.R,
      hat: FactorSandbox.reproduce(sol.loadings, sol.phi, sol.oblique),
      oblique: sol.oblique
    };
  }

  function paintResiduals() {
    var host = document.getElementById("residualHeatmap");
    if (!host || !session || !session.solution) return;
    var pack = residualMatrix();
    if (!pack) return;
    var threshold = 0.10;
    var pairs = 0;
    var over = 0;
    var html = "<table class='heatmap'><thead><tr><th></th>";
    pack.labels.forEach(function (label) { html += "<th>" + escapeHtml(label) + "</th>"; });
    html += "</tr></thead><tbody>";
    pack.labels.forEach(function (label, i) {
      html += "<tr><th>" + escapeHtml(label) + "</th>";
      pack.labels.forEach(function (_, j) {
        if (i === j) { html += "<td>—</td>"; return; }
        var residual = pack.R[i][j] - pack.hat[i][j];
        if (i < j) {
          pairs++;
          if (Math.abs(residual) > threshold) over++;
        }
        var alpha = Math.min(0.85, Math.abs(residual) * 3);
        var bg = residual >= 0 ? "rgba(120,200,255," + alpha.toFixed(2) + ")" : "rgba(255,165,120," + alpha.toFixed(2) + ")";
        html += "<td class='fa-res' data-i='" + i + "' data-j='" + j + "' style='background:" + bg + (Math.abs(residual) > threshold ? ";font-weight:700;" : "") + "'>" + fmt(residual) + "</td>";
      });
      html += "</tr>";
    });
    html += "</tbody></table><p class='fa-score-note'>" + over + " / " + pairs + " unique pairs have |residual| above 0.10. "
      + (pack.oblique ? "Reproduced correlations are ΛΦΛ′." : "Reproduced correlations are LL′.")
      + " RMSR " + fmt(session.solution.fit.rmsr) + " uses this same matrix.</p><div id='faResidualCell' class='fa-res-cell'></div>";
    host.innerHTML = html;
    var stats = document.getElementById("faDiagStats");
    if (stats) {
      stats.innerHTML = "<span>RMSR<b>" + fmt(session.solution.fit.rmsr) + "</b></span>"
        + "<span>Mean communality<b>" + fmt(session.solution.meanCommunality) + "</b></span>"
        + "<span>Residual pairs<b>" + over + " / " + pairs + "</b></span>";
    }
  }

  function onResidualClick(ev) {
    var cell = ev.target.closest ? ev.target.closest("td[data-i]") : null;
    var box = document.getElementById("faResidualCell");
    if (!cell || !box || !session) return;
    var pack = residualMatrix();
    if (!pack) return;
    var i = Number(cell.getAttribute("data-i"));
    var j = Number(cell.getAttribute("data-j"));
    box.textContent = pack.labels[i] + " · " + pack.labels[j]
      + "  observed " + fmt(pack.R[i][j])
      + "  reproduced " + fmt(pack.hat[i][j])
      + "  residual " + fmt(pack.R[i][j] - pack.hat[i][j]);
  }

  function paintCommunalities(rows) {
    var host = document.getElementById("communalityBars");
    if (!host) return;
    var items = (rows || []).map(function (row, index) {
      return { variable: row.variable || "—", value: num(row.extracted), index: index };
    }).filter(function (item) { return isFinite(item.value); });
    if ((session && session.commOrder) !== "input") items.sort(function (a, b) { return a.value - b.value; });
    if (!items.length) {
      host.innerHTML = "<div class='hint-empty'>Awaiting communalities...</div>";
      return;
    }
    var pca = session && session.solution && !session.solution.sharedVariance;
    host.innerHTML = items.map(function (item) {
      var over = item.value >= 0.999;
      var width = Math.max(0, Math.min(100, item.value * 100));
      var rest = Math.max(0, Math.min(100 - width, (1 - item.value) * 100));
      var warn = item.value < 0.20 ? "#fb7185" : (item.value < 0.30 ? "#f0a202" : "#38a8da");
      return "<div class='fa-frow'><span class='fa-fname' title='" + escapeAttr(item.variable) + "'>" + escapeHtml(item.variable) + "</span>"
        + "<span class='fa-bar' title='" + (pca ? "Extracted share and unexplained remainder" : "Communality and uniqueness") + "'>"
        + "<span style='width:" + width.toFixed(1) + "%;background:" + warn + "'></span>"
        + "<span style='width:" + rest.toFixed(1) + "%;background:rgba(127,140,160,.45)'></span></span>"
        + "<b class='fa-fval'>" + fmt(item.value) + (over ? " !" : "") + "</b></div>";
    }).join("") + (pca ? "<p class='fa-score-note'>For PCA, 1 − h² is unexplained variance, not a latent uniqueness. Values at or above 1 are flagged and are not clipped.</p>" : "");
  }

  function applyDiagMode() {
    var grid = document.getElementById("faDiagGrid");
    if (!grid || !session) return;
    var narrow = window.matchMedia && window.matchMedia("(max-width: 900px)").matches;
    var mode = session.diagMode || (narrow ? "comm" : "both");
    var cards = grid.querySelectorAll(".viz-card");
    if (cards[0]) cards[0].hidden = mode === "res";
    if (cards[1]) cards[1].hidden = mode === "comm";
    document.querySelectorAll("#faDiagSwitch button").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-diag") === mode);
    });
  }

  function applyScoreMode() {
    var row = document.querySelector(".scores-viz-row");
    if (!row || !session) return;
    var narrow = window.matchMedia && window.matchMedia("(max-width: 900px)").matches;
    var mode = session.scoreView || (narrow ? "map" : "both");
    var cards = row.querySelectorAll(".viz-card");
    if (cards[0]) cards[0].hidden = mode === "map" || mode === "cases";
    if (cards[1]) cards[1].hidden = mode === "dist" || mode === "cases";
    var exp = document.getElementById("faScoreExport");
    if (exp) {
      exp.hidden = !!(narrow && mode !== "cases");
      if (mode === "cases") exp.open = true;
    }
    document.querySelectorAll("#faScoreSwitch button").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-score") === mode);
    });
  }

  function paintDiagLabels() {
    if (!session || !session.solution) return;
    var fit = document.getElementById("fitIndexValue");
    if (fit && !document.getElementById("faFitDef")) {
      var def = document.createElement("span");
      def.id = "faFitDef";
      def.className = "fa-score-note";
      fit.parentNode.appendChild(def);
    }
    var defEl = document.getElementById("faFitDef");
    if (defEl) {
      var tli = session.solution.fit && session.solution.fit.tli;
      defEl.textContent = session.solution.sharedVariance && isFinite(tli)
        ? "Tucker–Lewis index from the common-factor fit."
        : "Descriptive 1 − RMSR. RMSEA and TLI are not reported for this extraction.";
    }
    var hey = document.getElementById("heywoodCount");
    if (hey && !session.solution.sharedVariance) {
      var n = session.solution.diagnostics ? session.solution.diagnostics.heywoodCases : 0;
      hey.textContent = n ? n + " communality at or above 1" : "No communality at or above 1";
      var hwRow = document.getElementById("heywoodVariablesRow");
      if (hwRow && n) hwRow.textContent = "Affected: " + (session.solution.diagnostics.heywoodVariables || []).join(", ") + ". For PCA this is a communality at or above 1, not a latent-model Heywood case.";
    }
    var body = document.getElementById("communalityBody");
    var head = body && body.closest ? body.closest("table") : null;
    var last = head && head.querySelector("thead th:last-child");
    var pca = !session.solution.sharedVariance;
    if (last && pca) last.textContent = "Unexplained (1 − h²)";
    if (!body) return;
    var rows = body.querySelectorAll("tr");
    (session.solution.communalities || []).forEach(function (item, i) {
      var tr = rows[i];
      if (!tr || !isFinite(item.extracted)) return;
      var cells = tr.querySelectorAll("td");
      var cell = cells[cells.length - 1];
      if (!cell) return;
      var remainder = 1 - item.extracted;
      cell.textContent = fmt(remainder) + (item.extracted >= 0.999 ? " (h² ≥ 1)" : "");
    });
  }

  function paintAiCards() {
    if (typeof renderAiFactorCards !== "function" || typeof factorPayloadForAI === "undefined" || !factorPayloadForAI || !factorPayloadForAI.rotation || !session) return;
    var sig = [session.method, session.rotation, session.k, (session.solution.labels || []).join("|")].join("~");
    if (session.aiCardSig === sig) return;
    session.aiCardSig = sig;
    if (typeof _faNamingState !== "undefined" && _faNamingState) _faNamingState.done = false;
    renderAiFactorCards(factorPayloadForAI.rotation);
  }

  function paintFourViews() {
    arrangeFourViews();
    paintAiCards();
    paintInterpretation();
    paintResiduals();
    if (session && session.solution) paintCommunalities(session.solution.communalities);
    applyDiagMode();
    applyScoreMode();
    paintDiagLabels();
    var scaling = document.getElementById("scoreScaling");
    if (scaling && session && session.solution) {
      scaling.textContent = session.solution.scores
        ? scoreScaleLabel(session.solution.scores)
        : (session.scoreMethod + " scores stay on the estimated scale. SD is not forced to 1.");
    }
  }


  function paintScores(mode) {
    if (mode === "live" && session.solution.scores && session.solution.excelRows) {
      var names = factorNames();
      var payload = {
        method: session.scoreMethod,
        dimensions: session.solution.k,
        exportReady: true,
        scaling: scoreScaleLabel(session.solution.scores),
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
    var metric = document.getElementById("faRotMetric");
    if (metric) metric.textContent = sensitive.length ? sensitive.length + " sensitive variables" : "No assignment changes";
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
    var metric = document.getElementById("faPhiMetric");
    if (metric) metric.textContent = sol.oblique ? "Maximum |φ| " + fmt(sol.phiMax) : "Orthogonal";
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
    var shared = !!session.solution.sharedVariance;
    var html = "<div class='viz-title' style='margin-top:12px;'>Scale reliability</div><p class='fa-score-note'>"
      + (shared
        ? "ω uses absolute pattern loadings and ignores Φ. "
        : "McDonald's ω is not shown for PCA. ")
      + "Cronbach's α uses items whose primary |loading| is at least 0.30.</p><div class='fa-scale-grid'>";
    session.solution.reliability.forEach(function (rel) {
      html += "<div class='fa-scale-card'><b class='fa-scale-name' data-factor='" + rel.factor + "'>" + escapeHtml(factorName(rel.factor)) + "</b>"
        + "<div>Cronbach's α <strong>" + (isFinite(rel.alpha) ? fmt(rel.alpha) : "—") + "</strong></div>"
        + (shared ? "<div>McDonald's ω <strong>" + (isFinite(rel.omega) ? fmt(rel.omega) : "—") + "</strong></div>" : "")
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
    else btn.textContent = n ? ("Refit without " + n + " selected case" + (n === 1 ? "" : "s")) : "Refit without selected cases";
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
      { name: "Outside 95% Hotelling ellipse", type: "scatter", data: outliers, color: "rgb(255,165,120)", marker: { radius: 6, lineWidth: 1, lineColor: "#fff" } },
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
        if (abs >= threshold) salient++;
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


  renderInterpretation = function () {
    if (!session || !session.solution) return origInterp();
    try { origInterp(); } catch (err) {}
    paintInterpretation();
  };
  window.renderInterpretation = renderInterpretation;
  renderResidualHeatmap = function () {
    if (!session || !session.solution) return origResidual();
    paintResiduals();
  };
  window.renderResidualHeatmap = renderResidualHeatmap;
  renderCommunalityBars = function (rows) {
    if (!session || !session.solution) return origCommBars(rows);
    paintCommunalities(rows);
  };
  window.renderCommunalityBars = renderCommunalityBars;

  function boot() { ensureChrome(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
