/* Direct manipulation for the repeated-measures results page:
   hold out a subject, brush a cluster across views, drag target power,
   read a number in plain English, show live Python/R, and pin a report. */
(function () {
  var M = window.DependentPlayMath;
  if (!M) return;

  var booted = false;
  var bundle = null;
  var excluded = new Set();
  var brushed = new Set();
  var ggOn = false;
  var snap = null;
  var pins = [];
  var powerModel = null;
  var ignoreClickUntil = 0;
  var codeLang = "python";
  var drawer = null;
  var drag = null;

  function $(id) { return document.getElementById(id); }
  function omnibus() { return bundle && bundle.results && bundle.results.omnibus; }
  function alpha() {
    var raw = parseFloat((($("setAlpha") || {}).value));
    return isFinite(raw) && raw > 0 && raw < 1 ? raw : 0.05;
  }
  function framework() {
    var np = $("fwNonparametric");
    if (np && np.checked) return "nonparametric";
    var badge = $("currentTestBadge");
    if (badge && /friedman/i.test(badge.textContent || "")) return "nonparametric";
    return "parametric";
  }
  function columns() {
    var cols = bundle && bundle.setup && bundle.setup.selectedColumns;
    if (cols && cols.length) return cols.slice();
    var ob = omnibus();
    if (ob && Array.isArray(ob.groupDescriptives)) return ob.groupDescriptives.map(function (g) { return g.name; });
    return [];
  }
  function subjects() {
    if (typeof window.getCompleteCaseSubjectTrajectories !== "function") return [];
    return window.getCompleteCaseSubjectTrajectories();
  }
  function spec() {
    var base = typeof window.currentSettingsSpec === "function" ? window.currentSettingsSpec() : {};
    return {
      columns: columns(),
      framework: framework(),
      posthoc: base.posthocMethod || "paired",
      correction: base.posthocCorrection || "holm",
      alpha: alpha(),
      gg: ggOn,
      heldOut: Array.from(excluded)
    };
  }
  function fmt(v) {
    if (v === Infinity) return "∞";
    if (typeof window.fmt === "function") return window.fmt(v);
    return isFinite(v) ? Number(v).toFixed(4) : "—";
  }
  function fmtP(v) {
    if (typeof window.fmtP === "function") return window.fmtP(v);
    if (!isFinite(v)) return "—";
    if (v < 0.001) return "< 0.001";
    return Number(v).toFixed(4);
  }
  function fmtDf(v) {
    if (!isFinite(v)) return "—";
    if (Math.abs(v - Math.round(v)) < 1e-6) return String(Math.round(v));
    return v.toFixed(2);
  }
  function setText(id, val) {
    if (typeof window.setText === "function") window.setText(id, val);
    else {
      var el = $(id);
      if (el) el.textContent = val;
    }
  }
  function localFit(list) {
    var rows = (list || subjects()).filter(function (s) { return !excluded.has(s.id); }).map(function (s) { return s.values; });
    if (rows.length < 2) return null;
    return M.analyze(rows);
  }
  function withCorrection(fit) {
    if (!fit || !ggOn || !fit.sphere || !isFinite(fit.pGG)) return fit;
    return {
      anova: Object.assign({}, fit.anova, {
        p: fit.pGG,
        dfTime: fit.anova.dfTime * fit.sphere.epsilonGG,
        dfError: fit.anova.dfError * fit.sphere.epsilonGG
      }),
      sphere: fit.sphere,
      friedman: fit.friedman,
      pGG: fit.pGG
    };
  }
  function readingFit() {
    if (excluded.size) return withCorrection(localFit());
    var ob = omnibus();
    if (!ob || !isFinite(parseFloat(ob.anovaF))) return withCorrection(localFit());
    var sphere = ob.sphericity || {};
    var eps = parseFloat(sphere.epsilonGG);
    if (!isFinite(eps)) eps = 1;
    var df1 = parseFloat(ob.anovaDf1);
    var df2 = parseFloat(ob.anovaDf2);
    var p = parseFloat(ob.anovaP);
    if (ggOn) {
      var local = localFit();
      if (local && local.sphere && isFinite(local.pGG)) {
        df1 = local.anova.dfTime * local.sphere.epsilonGG;
        df2 = local.anova.dfError * local.sphere.epsilonGG;
        p = local.pGG;
      } else {
        df1 *= eps;
        df2 *= eps;
        if (isFinite(parseFloat(ob.anovaPGG))) p = parseFloat(ob.anovaPGG);
      }
    }
    return {
      anova: {
        n: parseFloat(ob.N || ob.n),
        k: columns().length,
        F: parseFloat(ob.anovaF),
        p: p,
        dfTime: df1,
        dfError: df2,
        partialEta: parseFloat(ob.partialEtaSquared),
        cohenF: parseFloat(ob.cohenF)
      },
      sphere: {
        W: parseFloat(sphere.W),
        p: parseFloat(sphere.p),
        epsilonGG: parseFloat(sphere.epsilonGG),
        epsilonHF: parseFloat(sphere.epsilonHF),
        met: sphere.sphericityMet !== false
      },
      friedman: {
        chi2: parseFloat(ob.friedmanChiSquare || ob.kwH),
        df: parseFloat(ob.friedmanDf || ob.kwDf),
        p: parseFloat(ob.friedmanP || ob.kwP),
        kendallW: parseFloat(ob.kendallW || ob.friedmanW)
      },
      pGG: parseFloat(ob.anovaPGG)
    };
  }

  function installDom() {
    if (installDom.done) return;
    installDom.done = true;
    var style = document.createElement("style");
    style.textContent = [
      ".play-stat{cursor:pointer; text-decoration:underline dotted rgba(120,200,255,.7); text-underline-offset:3px;}",
      ".play-bar{display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:0 0 10px; padding:8px 10px; border:1px solid rgba(120,200,255,.35); border-radius:8px; background:rgba(120,200,255,.08); font-size:13px; line-height:1.45; color:var(--text-secondary);}",
      ".play-bar strong{color:var(--text-primary);}",
      ".play-bar button,.play-dock button,.play-pin button{font:inherit; cursor:pointer;}",
      ".play-chip{border:1px solid rgba(248,113,113,.6); background:rgba(248,113,113,.15); color:#fecaca; border-radius:99px; padding:2px 8px; font-size:12px; font-weight:700;}",
      ".play-btn{border:1px solid rgba(255,255,255,.25); background:rgba(255,255,255,.06); color:var(--text-primary); border-radius:6px; padding:4px 8px; font-size:12px; font-weight:700;}",
      ".play-btn.primary{background:#0f766e; border-color:#14b8a6; color:#fff;}",
      ".play-link{margin:8px 0; padding:8px 10px; border-left:3px solid #67e8f9; background:rgba(103,232,249,.08); border-radius:4px; font-size:13px; color:var(--text-secondary);}",
      ".play-banner{margin:0 0 8px; padding:8px 10px; border-radius:6px; background:rgba(251,191,36,.12); color:#fde68a; font-size:13px; font-weight:650;}",
      ".play-gg{margin-top:10px;}",
      ".play-dock{position:fixed; top:72px; right:56px; bottom:28px; z-index:70; display:flex; align-items:stretch; pointer-events:none;}",
      ".play-dock *{pointer-events:auto;}",
      ".play-tabs{display:flex; flex-direction:column; gap:4px;}",
      ".play-tabs button{writing-mode:vertical-rl; transform:rotate(180deg); border:1px solid rgba(255,255,255,.2); border-right:0; background:#1e293b; color:#e2e8f0; border-radius:8px 0 0 8px; padding:12px 6px; font-size:12px; font-weight:800; letter-spacing:.04em;}",
      ".play-tabs button.on{background:#0f766e; color:#fff;}",
      ".play-panel{width:min(420px, 92vw); background:#0f172a; color:#e2e8f0; border:1px solid rgba(255,255,255,.16); border-right:0; border-radius:12px 0 0 12px; box-shadow:-12px 0 40px rgba(0,0,0,.35); display:flex; flex-direction:column; min-height:0;}",
      ".play-panel[hidden]{display:none;}",
      ".play-panel header{display:flex; justify-content:space-between; gap:8px; align-items:center; padding:10px 12px; border-bottom:1px solid rgba(255,255,255,.1); font-weight:800;}",
      ".play-panel .play-body{padding:12px; overflow:auto; font-size:13.5px; line-height:1.5;}",
      ".play-panel pre{white-space:pre-wrap; background:#020617; border-radius:8px; padding:10px; font-size:12px; color:#d1fae5;}",
      ".play-panel h3{margin:0 0 8px; font-size:15px; color:#99f6e4;}",
      ".play-pin{border:1px solid rgba(255,255,255,.12); border-radius:8px; padding:8px; margin-bottom:8px; background:rgba(255,255,255,.03);}",
      ".play-pin h4{margin:0 0 4px; font-size:13px;}",
      ":root[data-theme='light'] .play-panel,:root[data-theme='light'] .play-tabs button{background:#fff; color:#111827;}",
      ":root[data-theme='light'] .play-banner{color:#92400e;}",
      ":root[data-theme='light'] .play-chip{color:#991b1b;}",
      "body.play-provisional #keyFindingCard{box-shadow:inset 0 0 0 1px rgba(251,191,36,.7);}"
    ].join("");
    document.head.appendChild(style);

    if (!$("playWhatIf")) {
      var traj = $("tab-trajectories");
      if (traj) {
        var bar = document.createElement("div");
        bar.className = "play-bar";
        bar.id = "playWhatIf";
        var body = traj.querySelector(".stat-panel-body") || traj;
        var purpose = $("profilePurpose");
        var anchor = purpose && purpose.parentElement ? purpose.parentElement.nextSibling : null;
        if (purpose && purpose.parentElement && purpose.parentElement.parentElement === body) body.insertBefore(bar, purpose.parentElement.nextSibling);
        else body.insertBefore(bar, anchor || body.firstChild);
      }
    }
    ["tab-explore", "tab-posthoc", "tab-results"].forEach(function (id) {
      var host = $(id);
      if (!host) return;
      var note = document.createElement("div");
      note.className = "play-link";
      note.id = "playLink-" + id;
      note.hidden = true;
      host.insertBefore(note, host.firstChild);
    });
    var reco = $("asRecoText");
    if (reco && !$("playGgSlot")) {
      var slot = document.createElement("div");
      slot.id = "playGgSlot";
      slot.className = "play-gg";
      reco.insertAdjacentElement("afterend", slot);
    }
    document.body.addEventListener("click", onClick);
    document.addEventListener("change", function (e) {
      var t = e.target;
      if (!t) return;
      if (t.name === "posthocMethod" || t.name === "pCorrection" || t.id === "setAlpha" || t.name === "h1Orientation") {
        refreshCode();
        syncGgButton();
      }
    });
  }

  function onClick(e) {
    var open = e.target.closest("[data-play-open]");
    if (open) { toggleDrawer(open.getAttribute("data-play-open")); return; }
    if (e.target.id === "playPanelClose") { toggleDrawer(null); return; }
    var back = e.target.closest("[data-play-return]");
    if (back) { toggleExclude(Number(back.getAttribute("data-play-return"))); return; }
    if (e.target.id === "playHoldOut") { holdOutBrushed(); return; }
    if (e.target.id === "playClearBrush") { setBrush([]); return; }
    if (e.target.id === "playRestore") { restoreAll(); return; }
    if (e.target.id === "playGgBtn") { ggOn = !ggOn; applyState(); return; }
    if (e.target.id === "playPinBtn") { pinActive(); return; }
    if (e.target.id === "playCopyCode") { copyCode(); return; }
    var lang = e.target.closest("[data-play-lang]");
    if (lang) { codeLang = lang.getAttribute("data-play-lang"); refreshCode(); return; }
    var exp = e.target.closest("[data-play-export]");
    if (exp) { exportReport(exp.getAttribute("data-play-export")); return; }
    var drop = e.target.closest("[data-play-unpin]");
    if (drop) {
      pins = pins.filter(function (p) { return String(p.id) !== drop.getAttribute("data-play-unpin"); });
      renderPins();
      return;
    }
    var stat = e.target.closest("[data-play-stat]");
    if (stat) { openReading(stat.getAttribute("data-play-stat")); }
  }

  function bindCharts() {
    if (!window.Highcharts || window.Highcharts.__playBound) return;
    window.Highcharts.__playBound = true;
    window.Highcharts.addEvent(window.Highcharts.Chart, "load", function () {
      if (!this.renderTo || this.renderTo.id !== "profilePlot") return;
      bindProfile(this);
    });
  }

  function bindProfile(chart) {
    try {
      chart.update({ chart: { zooming: { type: "xy", mouseWheel: false }, zoomType: "xy", panning: { enabled: false } } }, false);
    } catch (err) { /* older Highcharts still accepts zoomType */ }
    window.Highcharts.addEvent(chart, "selection", onBrushSelect);
    chart.series.forEach(function (series) {
      var sid = series.options.custom && series.options.custom.subjectId;
      if (sid == null) return;
      window.Highcharts.addEvent(series, "click", function () {
        if (Date.now() < ignoreClickUntil) return;
        toggleExclude(sid);
      });
      if (series.graph && series.graph.css) series.graph.css({ cursor: "pointer" });
    });
    paintTrajectories();
  }

  function onBrushSelect(e) {
    if (!e.xAxis || !e.yAxis) return false;
    ignoreClickUntil = Date.now() + 350;
    var x0 = e.xAxis[0].min, x1 = e.xAxis[0].max;
    var y0 = e.yAxis[0].min, y1 = e.yAxis[0].max;
    var ySpan = Math.abs(y1 - y0);
    var axis = this.yAxis && this.yAxis[0];
    var yRange = axis ? Math.abs(axis.max - axis.min) : ySpan;
    if (e.preventDefault) e.preventDefault();
    if (Math.abs(x1 - x0) < 0.2 && ySpan < yRange * 0.03) return false;
    var ids = [];
    this.series.forEach(function (series) {
      var sid = series.options.custom && series.options.custom.subjectId;
      if (sid == null) return;
      var hit = (series.points || []).some(function (p) {
        return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
      });
      if (hit) ids.push(sid);
    });
    setBrush(ids);
    return false;
  }

  function installWraps() {
    wrap("populateBundle", function (_res, args) {
      bundle = args[0] || bundle;
      var sig = dataSignature();
      if (sig !== installWraps.sig) {
        installWraps.sig = sig;
        excluded.clear();
        brushed.clear();
        ggOn = false;
      }
      takeSnap();
      applyState();
    });
    wrap("updatePowerUI", function (_res, args) {
      capturePower(args[0], args[1], args[2]);
    });
    wrap("focusSubject", function (_res, args) { paintTrajectories(args[0]); });
    wrap("paintPairSubject", function (_res, args) { paintPairs(args[0]); });
    wrap("renderDescHistogram", function () { markHistogram(); });
    wrap("renderPairInspector", function () { updateLinkNotes(); paintPairs(); });
    wrap("switchTab", function () { setTimeout(drawPower, 40); });
  }

  function wrap(name, after) {
    var orig = window[name];
    if (typeof orig !== "function" || orig.__playWrapped) return;
    var wrapped = function () {
      var result = orig.apply(this, arguments);
      try { after(result, arguments); } catch (err) { console.error("[DependentPlay] " + name, err); }
      return result;
    };
    wrapped.__playWrapped = true;
    window[name] = wrapped;
  }

  function dataSignature() {
    var n = window.dependentRangeData ? window.dependentRangeData.length : 0;
    return columns().join("|") + "#" + n;
  }

  function takeSnap() {
    var detail = $("omnibusDetailBody");
    snap = {
      detail: detail ? detail.innerHTML : "",
      test: textOf("resPrimaryTest"),
      stat: textOf("resPrimaryStat"),
      p: textOf("resPrimaryP"),
      effect: textOf("resEffectSize"),
      decision: textOf("resDecision"),
      mauchlyW: textOf("asMauchlyW"),
      mauchlyP: textOf("asMauchlyP"),
      gg: textOf("asEpsilonGG"),
      hf: textOf("asEpsilonHF"),
      verdict: textOf("asMauchlyVerdict"),
      verdictColor: ($("asMauchlyVerdict") || {}).style ? $("asMauchlyVerdict").style.color : "",
      reco: ($("asRecoText") || {}).innerHTML || ""
    };
  }

  function textOf(id) {
    var el = $(id);
    return el ? el.textContent : "";
  }

  function restoreSnap() {
    if (!snap) return;
    var detail = $("omnibusDetailBody");
    if (detail) detail.innerHTML = snap.detail;
    setText("resPrimaryTest", snap.test);
    setText("resPrimaryStat", snap.stat);
    setText("resPrimaryP", snap.p);
    setText("resEffectSize", snap.effect);
    setText("resDecision", snap.decision);
    setText("asMauchlyW", snap.mauchlyW);
    setText("asMauchlyP", snap.mauchlyP);
    setText("asEpsilonGG", snap.gg);
    setText("asEpsilonHF", snap.hf);
    var verdict = $("asMauchlyVerdict");
    if (verdict) {
      verdict.textContent = snap.verdict;
      verdict.style.color = snap.verdictColor || "";
    }
    var reco = $("asRecoText");
    if (reco) reco.innerHTML = snap.reco;
    var note = $("playGgNote");
    if (note) note.remove();
  }

  function applyState() {
    var provisional = excluded.size > 0 || ggOn;
    document.body.classList.toggle("play-provisional", provisional);
    if (!provisional) restoreSnap();
    else if (excluded.size) renderWhatIf();
    else renderGreenhouse();
    renderWhatIfBar();
    syncGgButton();
    updateLinkNotes();
    stampStats();
    paintTrajectories();
    paintPairs();
    markHistogram();
    refreshCode();
    var resultsNote = $("playLink-tab-results");
    if (resultsNote) {
      if (!provisional) resultsNote.hidden = true;
      else {
        resultsNote.hidden = false;
        resultsNote.textContent = excluded.size
          ? "What-if: " + excluded.size + " subject" + (excluded.size === 1 ? "" : "s") + " held out. F, p, and Mauchly’s W below are recomputed on the remaining complete cases. Restore everyone on the Trajectories tab."
          : "Greenhouse–Geisser correction is applied to the degrees of freedom and the p-value. The F statistic is unchanged.";
      }
    }
  }

  function renderWhatIf() {
    var fit = localFit();
    if (!fit) {
      var retained = 0;
      if (typeof subjects === "function") {
        retained = subjects().filter(function (s) { return !excluded.has(s.id); }).length;
      }
      var reason = "What-if inference is unavailable: " + retained + " complete subject" + (retained === 1 ? " remains." : "s remain.");
      setText("resPrimaryTest", "What-if unavailable");
      setText("resPrimaryStat", "—");
      setText("resPrimaryP", "—");
      setText("resEffectSize", "—");
      setText("asMauchlyW", "—");
      setText("asMauchlyP", "—");
      setText("asEpsilonGG", "—");
      setText("asEpsilonHF", "—");
      var verdict = typeof $ === "function" ? $("asMauchlyVerdict") : null;
      if (verdict) {
        verdict.textContent = reason;
        verdict.style.color = "#fbbf24";
      }
      var reco = typeof $ === "function" ? $("asRecoText") : null;
      if (reco) reco.textContent = reason;
      var host = typeof $ === "function" ? $("omnibusDetailBody") : null;
      if (host) host.innerHTML = "<p class=\"play-link\">" + reason + "</p>";
      return;
    }
    var names = columns();
    var useGg = ggOn && fit.sphere;
    var df1 = useGg ? fit.anova.dfTime * fit.sphere.epsilonGG : fit.anova.dfTime;
    var df2 = useGg ? fit.anova.dfError * fit.sphere.epsilonGG : fit.anova.dfError;
    var p = useGg ? fit.pGG : fit.anova.p;
    var parametric = framework() !== "nonparametric";
    if (parametric) {
      setText("resPrimaryTest", useGg ? "RM-ANOVA, Greenhouse–Geisser" : "RM-ANOVA, what-if");
      setText("resPrimaryStat", "F(" + fmtDf(df1) + ", " + fmtDf(df2) + ") = " + fmt(fit.anova.F));
      setText("resPrimaryP", fmtP(p));
      setText("resEffectSize", "partial η² = " + fmt(fit.anova.partialEta));
      writeAnovaTable(fit, useGg, df1, df2, p);
    } else if (fit.friedman) {
      setText("resPrimaryTest", "Friedman, what-if");
      setText("resPrimaryStat", "χ²(" + fmtDf(fit.friedman.df) + ") = " + fmt(fit.friedman.chi2));
      setText("resPrimaryP", fmtP(fit.friedman.p));
      setText("resEffectSize", "W = " + fmt(fit.friedman.kendallW));
      writeRankTable(fit, names);
    }
    writeSphere(fit.sphere, useGg);
    var reco = $("asRecoText");
    if (reco) reco.innerHTML = M.apaParagraph(fit, spec());
  }

  function renderGreenhouse() {
    var ob = omnibus();
    var fit = localFit();
    var eps = fit && fit.sphere ? fit.sphere.epsilonGG : NaN;
    if (!isFinite(eps) && ob && ob.sphericity) eps = parseFloat(ob.sphericity.epsilonGG);
    if (!isFinite(eps)) return;
    var df1 = fit ? fit.anova.dfTime : parseFloat(ob && ob.anovaDf1);
    var df2 = fit ? fit.anova.dfError : parseFloat(ob && ob.anovaDf2);
    var F = isFinite(parseFloat(ob && ob.anovaF)) ? parseFloat(ob.anovaF) : (fit ? fit.anova.F : NaN);
    var p = fit && isFinite(fit.pGG) ? fit.pGG : parseFloat(ob && ob.anovaPGG);
    setText("resPrimaryTest", "RM-ANOVA, Greenhouse–Geisser");
    setText("resPrimaryStat", "F(" + fmtDf(df1 * eps) + ", " + fmtDf(df2 * eps) + ") = " + fmt(F));
    setText("resPrimaryP", fmtP(p));
    var row = document.querySelector("#anovaSummaryBody tr");
    if (row && row.children.length >= 6) {
      row.children[2].textContent = fmtDf(df1 * eps);
      row.children[5].innerHTML = "<strong>" + fmtP(p) + "</strong>";
      var rows = document.querySelectorAll("#anovaSummaryBody tr");
      if (rows[2] && rows[2].children[2]) rows[2].children[2].textContent = fmtDf(df2 * eps);
      if (rows[3] && rows[3].children[2]) rows[3].children[2].textContent = fmtDf(df1 * eps + df2 * eps + (parseFloat(ob && ob.anovaDfSubjects) || (fit ? fit.anova.dfSubjects : 0)));
    }
    var host = $("omnibusDetailBody");
    if (host && !$("playGgNote")) {
      var note = document.createElement("p");
      note.id = "playGgNote";
      note.className = "play-link";
      host.appendChild(note);
    }
    var noteEl = $("playGgNote");
    if (noteEl) noteEl.textContent = "Greenhouse–Geisser ε = " + fmt(eps) + ". Degrees of freedom and the p-value use ε. Sums of squares and F are the uncorrected analysis.";
  }

  function writeSphere(sphere, corrected) {
    if (!sphere) return;
    setText("asMauchlyW", fmt(sphere.W));
    setText("asMauchlyP", fmtP(sphere.p));
    setText("asEpsilonGG", fmt(sphere.epsilonGG));
    setText("asEpsilonHF", fmt(sphere.epsilonHF));
    var verdict = $("asMauchlyVerdict");
    if (!verdict || !isFinite(sphere.p)) return;
    var met = !(sphere.p < alpha());
    verdict.textContent = met ? "Sphericity assumption met" : (corrected ? "Sphericity violated — Greenhouse–Geisser is on the overview" : "Sphericity violated");
    verdict.style.color = met ? "#4ade80" : "#fbbf24";
  }

  function writeAnovaTable(fit, useGg, df1, df2, p) {
    var host = $("omnibusDetailBody");
    if (!host) return;
    var a = fit.anova;
    host.innerHTML = [
      '<div class="table-container"><table class="analysis-table" id="primaryTestTable">',
      '<thead id="primaryTestTableHead"><tr><th>Source</th><th>SS</th><th>df</th><th>MS</th><th>F</th><th>p-value</th></tr></thead>',
      '<tbody id="anovaSummaryBody">',
      "<tr><td><strong>Time (Treatment)</strong></td><td>", fmt(a.ssTime), "</td><td>", fmtDf(df1), "</td><td>", fmt(a.msTime), "</td><td>", fmt(a.F), "</td><td><strong>", fmtP(p), "</strong></td></tr>",
      "<tr><td>Subjects (Between)</td><td>", fmt(a.ssSubjects), "</td><td>", fmtDf(a.dfSubjects), "</td><td>", fmt(a.msSubjects), "</td><td>—</td><td>—</td></tr>",
      "<tr><td>Error (Time × Subject)</td><td>", fmt(a.ssError), "</td><td>", fmtDf(useGg ? df2 : a.dfError), "</td><td>", fmt(a.msError), "</td><td>—</td><td>—</td></tr>",
      "<tr><td>Total</td><td>", fmt(a.ssTotal), "</td><td>", fmtDf(a.dfTime + a.dfSubjects + a.dfError), "</td><td>—</td><td>—</td><td>—</td></tr>",
      "</tbody></table></div>",
      '<p class="play-link">What-if table on n = ', a.n, useGg ? ". Greenhouse–Geisser degrees of freedom." : ". Uncorrected degrees of freedom.", "</p>"
    ].join("");
  }

  function writeRankTable(fit, names) {
    var host = $("omnibusDetailBody");
    if (!host || !fit.friedman) return;
    var fr = fit.friedman;
    var rows = (fr.meanRanks || []).map(function (rank, i) {
      return "<tr><td>" + (names[i] || ("Time " + (i + 1))) + "</td><td>" + fmt(rank) + "</td></tr>";
    }).join("");
    host.innerHTML = [
      '<div class="omnibus-summary-grid">',
      "<div class=\"omnibus-summary-cell\"><span>χ²</span><strong>", fmt(fr.chi2), "</strong></div>",
      "<div class=\"omnibus-summary-cell\"><span>df</span><strong>", fmtDf(fr.df), "</strong></div>",
      "<div class=\"omnibus-summary-cell\"><span>p-value</span><strong>", fmtP(fr.p), "</strong></div>",
      "<div class=\"omnibus-summary-cell\"><span>Kendall W</span><strong>", fmt(fr.kendallW), "</strong></div>",
      "</div>",
      '<div class="table-container"><table class="analysis-table" id="primaryTestTable">',
      '<thead id="primaryTestTableHead"><tr><th>Timepoint</th><th>Mean Rank</th></tr></thead>',
      '<tbody id="anovaSummaryBody">', rows, "</tbody></table></div>"
    ].join("");
  }

  function renderWhatIfBar() {
    var bar = $("playWhatIf");
    if (!bar) return;
    var held = Array.from(excluded);
    var active = held.length > 0 || brushed.size > 0;
    bar.hidden = !active;
    bar.style.display = active ? "flex" : "none";
    if (!active) return;
    var chips = held.map(function (id) {
      return '<button type="button" class="play-chip" data-play-return="' + id + '">Subject ' + id + " ×</button>";
    }).join("");
    var fit = held.length ? localFit() : null;
    var live = "";
    if (fit) {
      var p = ggOn ? fit.pGG : fit.anova.p;
      live = " <strong>F = " + fmt(fit.anova.F) + "</strong> · <strong>p = " + fmtP(p) + "</strong> · <strong>W = " + fmt(fit.sphere && fit.sphere.W) + "</strong> (p = " + fmtP(fit.sphere && fit.sphere.p) + ")";
    }
    var link = brushed.size ? brushed.size + " subject" + (brushed.size === 1 ? "" : "s") + " linked across Pairwise and Descriptives." : "Drag a box on the plot to link a cluster.";
    bar.innerHTML = "<span><strong>What-if.</strong> Click a subject line to hold it out. " + link + live + "</span>" +
      chips +
      '<button type="button" class="play-btn" id="playHoldOut"' + (brushed.size ? "" : " disabled") + ">Hold out linked</button>" +
      '<button type="button" class="play-btn" id="playClearBrush"' + (brushed.size ? "" : " disabled") + ">Clear link</button>" +
      '<button type="button" class="play-btn" id="playRestore"' + (held.length ? "" : " disabled") + ">Restore everyone</button>";
  }

  function syncGgButton() {
    var slot = $("playGgSlot");
    if (!slot) return;
    if (framework() !== "parametric") { slot.innerHTML = ""; return; }
    var fit = localFit(subjects());
    var p = fit && fit.sphere ? fit.sphere.p : NaN;
    var ob = omnibus();
    if (!isFinite(p) && ob && ob.sphericity) p = parseFloat(ob.sphericity.p);
    var violated = isFinite(p) && p < alpha();
    if (!violated && !ggOn) { slot.innerHTML = ""; return; }
    slot.innerHTML = '<button type="button" class="play-btn primary" id="playGgBtn">' +
      (ggOn ? "Use the uncorrected p-value" : "Apply Greenhouse–Geisser correction") + "</button>";
  }

  function brushSentence() {
    if (!brushed.size) return "";
    var names = columns();
    var chosen = subjects().filter(function (s) { return brushed.has(s.id); });
    if (!chosen.length) return "";
    var means = names.map(function (name, j) {
      var s = 0;
      chosen.forEach(function (row) { s += row.values[j]; });
      return name + " " + (s / chosen.length).toFixed(2);
    });
    var ids = chosen.map(function (s) { return s.id; }).join(", ");
    return chosen.length + " linked subject" + (chosen.length === 1 ? "" : "s") + " (" + ids + "). Their means: " + means.join(", ") + ".";
  }

  function updateLinkNotes() {
    var sentence = brushSentence();
    ["tab-explore", "tab-posthoc"].forEach(function (id) {
      var el = $("playLink-" + id);
      if (!el) return;
      el.hidden = !sentence;
      el.textContent = sentence;
    });
    var pair = $("pairInspectorNote");
    if (pair && sentence && !pair.dataset.playBase) pair.dataset.playBase = pair.textContent || "";
    if (pair) {
      var base = pair.dataset.playBase || "";
      if (!sentence) pair.textContent = base;
      else pair.textContent = (base ? base + " " : "") + sentence;
    }
  }

  function stampStats() {
    var map = {
      resPrimaryStat: framework() === "nonparametric" ? "friedman" : "f",
      resPrimaryP: "p",
      resEffectSize: framework() === "nonparametric" ? "kendall" : "eta",
      efPartialEta: "eta",
      efCohenF: "cohenf",
      efKendallW: "kendall",
      efFriedmanChi: "friedman",
      asMauchlyW: "mauchly",
      asMauchlyP: "mauchly",
      asEpsilonGG: "epsilon",
      asEpsilonHF: "epsilon"
    };
    Object.keys(map).forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.setAttribute("data-play-stat", map[id]);
      el.classList.add("play-stat");
      if (!el.getAttribute("title")) el.setAttribute("title", "Read this number in plain English");
    });
    var row = document.querySelector("#anovaSummaryBody tr");
    if (row && row.children.length >= 6) {
      row.children[4].setAttribute("data-play-stat", "f");
      row.children[5].setAttribute("data-play-stat", "p");
      row.children[4].classList.add("play-stat");
      row.children[5].classList.add("play-stat");
    }
  }

  function paintTrajectories() {
    var chart = window._trajChart;
    if (!chart) return;
    var hover = arguments.length ? arguments[0] : null;
    chart.series.forEach(function (series) {
      var sid = series.options.custom && series.options.custom.subjectId;
      if (sid == null || !series.graph) return;
      var out = excluded.has(sid);
      var linked = brushed.has(sid);
      var on = hover != null && sid === hover;
      var color = out ? "rgba(248,113,113,.85)" : linked || on ? "#67e8f9" : "rgba(148,163,184,.38)";
      if (on && !linked && !out) color = "#f8fafc";
      series.graph.attr({
        stroke: color,
        "stroke-width": out || linked || on ? 2.4 : 1,
        "stroke-dasharray": out ? "5 3" : "none"
      });
    });
  }

  function paintPairs(hoverId) {
    [window._pairChangeChart, window._pairScatterChart].forEach(function (chart) {
      if (!chart || !chart.series[0]) return;
      chart.series[0].points.forEach(function (pt) {
        if (!pt.graphic || pt.subjectId == null) return;
        var out = excluded.has(pt.subjectId);
        var linked = brushed.has(pt.subjectId);
        var on = hoverId != null && pt.subjectId === hoverId;
        pt.graphic.attr({
          fill: out ? "#f87171" : linked || on ? "#67e8f9" : "rgba(120,200,255,0.8)",
          r: linked || on ? 6 : out ? 3.5 : 4
        });
      });
    });
  }

  function markHistogram() {
    if (!window.Highcharts) return;
    var chart = null;
    (window.Highcharts.charts || []).forEach(function (c) {
      if (c && c.renderTo && c.renderTo.id === "histogram-container-kplus") chart = c;
    });
    if (!chart) return;
    var existing = chart.series.filter(function (s) { return s.name === "Linked subjects"; });
    existing.forEach(function (s) { s.remove(false); });
    if (!brushed.size) { chart.redraw(); return; }
    var title = textOf("desc-histogram-title");
    var idx = columns().indexOf(title);
    if (idx < 0) return;
    var cats = chart.xAxis[0].categories || [];
    if (cats.length < 2) return;
    var origin = parseFloat(cats[0]);
    var step = parseFloat(cats[1]) - origin;
    if (!isFinite(step) || step === 0) return;
    var data = [];
    subjects().forEach(function (s) {
      if (!brushed.has(s.id)) return;
      var v = s.values[idx];
      if (!isFinite(v)) return;
      data.push({ x: (v - origin) / step, y: 0.6, subjectId: s.id });
    });
    if (!data.length) { chart.redraw(); return; }
    chart.addSeries({
      name: "Linked subjects",
      type: "scatter",
      data: data,
      color: "#67e8f9",
      marker: { radius: 5, symbol: "circle", lineWidth: 1, lineColor: "#0f172a" },
      tooltip: { pointFormat: "Subject {point.subjectId}" }
    }, true);
  }

  function toggleExclude(id) {
    id = Number(id);
    if (!isFinite(id)) return;
    if (excluded.has(id)) excluded.delete(id);
    else excluded.add(id);
    applyState();
  }

  function setBrush(ids) {
    brushed = new Set((ids || []).map(Number).filter(function (n) { return isFinite(n); }));
    applyState();
    if (brushed.size && typeof window.switchTab === "function") {
      var post = $("playLink-tab-posthoc");
      if (post) post.hidden = false;
    }
  }

  function holdOutBrushed() {
    brushed.forEach(function (id) { excluded.add(id); });
    applyState();
  }

  function restoreAll() {
    excluded.clear();
    ggOn = false;
    applyState();
  }

  function toggleDrawer(which) {
    var panel = $("playPanel");
    if (!panel) return;
    if (!which || (drawer === which && !panel.hidden)) {
      panel.hidden = true;
      drawer = null;
    } else {
      panel.hidden = false;
      drawer = which;
    }
    document.querySelectorAll("[data-play-open]").forEach(function (btn) {
      btn.classList.toggle("on", btn.getAttribute("data-play-open") === drawer);
    });
    if (drawer === "read") openReading("f");
    if (drawer === "code") refreshCode();
    if (drawer === "pins") renderPins();
  }

  function openReading(kind) {
    drawer = "read";
    var panel = $("playPanel");
    if (panel) panel.hidden = false;
    document.querySelectorAll("[data-play-open]").forEach(function (btn) {
      btn.classList.toggle("on", btn.getAttribute("data-play-open") === "read");
    });
    var fit = readingFit();
    var told = M.explain(kind, {
      fit: fit,
      names: columns(),
      alpha: alpha(),
      gg: ggOn && framework() === "parametric",
      p: fit && fit.anova ? fit.anova.p : NaN,
      df1: fit && fit.anova ? fit.anova.dfTime : NaN,
      df2: fit && fit.anova ? fit.anova.dfError : NaN
    });
    $("playPanelTitle").textContent = told.title;
    $("playPanelBody").innerHTML = "<h3>" + escapeHtml(told.title) + "</h3><p>" + escapeHtml(told.body) + "</p>" +
      "<p style=\"color:#94a3b8\">Click any underlined statistic — F, p, partial η², Mauchly’s W — to read that value for " +
      escapeHtml(M.joinNames(columns())) + ".</p>";
  }

  function refreshCode() {
    if (drawer !== "code") return;
    var preview = M.codePreview(spec());
    var text = codeLang === "r" ? preview.r : preview.python;
    $("playPanelTitle").textContent = "Live code";
    $("playPanelBody").innerHTML = [
      "<p>This snippet follows the current framework, post-hoc method (", escapeHtml(preview.methodNote),
      "), and p adjustment. It updates when those controls change. It is a reproducible recipe for the same design, not a dump of the spreadsheet.</p>",
      '<div style="display:flex; gap:6px; margin-bottom:8px;">',
      '<button type="button" class="play-btn', codeLang === "python" ? " primary" : "", '" data-play-lang="python">Python</button>',
      '<button type="button" class="play-btn', codeLang === "r" ? " primary" : "", '" data-play-lang="r">R</button>',
      '<button type="button" class="play-btn" id="playCopyCode">Copy</button>',
      "</div>",
      "<pre id=\"playCode\">", escapeHtml(text), "</pre>"
    ].join("");
  }

  function copyCode() {
    var pre = $("playCode");
    if (!pre || !navigator.clipboard) return;
    navigator.clipboard.writeText(pre.textContent || "");
  }

  function pinActive() {
    var panel = document.querySelector(".tab-panel.active");
    var tab = panel && panel.id ? panel.id.replace(/^tab-/, "") : "results";
    var titles = {
      explore: "Descriptives",
      trajectories: "Trajectories",
      assumptions: "Assumptions",
      results: "Test Results",
      posthoc: "Pairwise Comparisons",
      effects: "Effect Sizes",
      power: "Power & Sample Size"
    };
    pins.push({
      id: Date.now(),
      tab: tab,
      title: titles[tab] || tab,
      body: snapshotText(tab),
      apa: M.apaParagraph(readingFit(), spec())
    });
    drawer = "pins";
    var host = $("playPanel");
    if (host) host.hidden = false;
    renderPins();
  }

  function snapshotText(tab) {
    if (tab === "results") return [textOf("resPrimaryTest"), textOf("resPrimaryStat"), "p = " + textOf("resPrimaryP"), textOf("resEffectSize"), textOf("anovaSummaryBody")].filter(Boolean).join("\n");
    if (tab === "power") return ["Observed power " + textOf("powObserved"), "Effect " + textOf("powEffectSize"), "n = " + textOf("powSampleSize"), "Required n (85%) " + textOf("powRequired"), "Target " + textOf("customPowerReadout")].join("\n");
    if (tab === "posthoc") return [textOf("pairInspectorTitle"), textOf("pairInspectorStat"), textOf("posthocMethodNote")].filter(Boolean).join("\n");
    if (tab === "assumptions") return ["Mauchly W " + textOf("asMauchlyW"), "p " + textOf("asMauchlyP"), textOf("asMauchlyVerdict"), textOf("asRecoText")].join("\n");
    if (tab === "effects") return ["Partial η² " + textOf("efPartialEta"), "Cohen's f " + textOf("efCohenF"), "Kendall's W " + textOf("efKendallW")].join("\n");
    if (tab === "trajectories") return [textOf("profilePurpose"), textOf("playWhatIf")].join("\n");
    if (tab === "explore") return textOf("playLink-tab-explore") || textOf("desc-stats-body");
    var el = $("tab-" + tab);
    return el ? (el.innerText || "").replace(/\s+/g, " ").slice(0, 1200) : "";
  }

  function renderPins() {
    drawer = "pins";
    document.querySelectorAll("[data-play-open]").forEach(function (btn) {
      btn.classList.toggle("on", btn.getAttribute("data-play-open") === "pins");
    });
    $("playPanelTitle").textContent = "Pinned views";
    var cards = pins.map(function (p) {
      return '<article class="play-pin"><h4>' + escapeHtml(p.title) +
        '</h4><p>' + escapeHtml(p.body) + '</p><button type="button" class="play-btn" data-play-unpin="' + p.id + '">Remove</button></article>';
    }).join("");
    $("playPanelBody").innerHTML = [
      '<button type="button" class="play-btn primary" id="playPinBtn">Pin the current tab</button>',
      '<div style="display:flex; gap:6px; margin:8px 0;">',
      '<button type="button" class="play-btn" data-play-export="md">Markdown</button>',
      '<button type="button" class="play-btn" data-play-export="tex">LaTeX</button>',
      '<button type="button" class="play-btn" data-play-export="doc">Word</button>',
      "</div>",
      cards || "<p>Pin Test Results, a pairwise contrast, or the power curve. The export writes an APA-style paragraph plus the views you pinned.</p>"
    ].join("");
  }

  function buildMarkdown() {
    var s = spec();
    var lines = ["# Repeated-measures report", "", M.apaParagraph(readingFit(), s), ""];
    lines.push("## Method");
    lines.push("Framework: " + s.framework + ". Post-hoc: " + s.posthoc + " with " + s.correction + " adjustment. Alpha = " + s.alpha + ".");
    if (s.heldOut.length) lines.push("What-if exclusions: subject " + s.heldOut.join(", ") + ".");
    if (s.gg) lines.push("Greenhouse–Geisser correction applied to the overview degrees of freedom and p-value.");
    pins.forEach(function (p) {
      lines.push("", "## " + p.title, "", p.body);
    });
    lines.push("", "## Reproducible code", "", "```python", M.codePreview(s).python, "```", "", "```r", M.codePreview(s).r, "```", "");
    return lines.join("\n");
  }

  function exportReport(kind) {
    var md = buildMarkdown();
    if (kind === "md") return download("statistico-repeated-measures.md", "text/markdown", md);
    if (kind === "tex") {
      var tex = "\\section*{Repeated measures}\n\n" + latexEscape(md.replace(/^#+\s*/gm, ""));
      return download("statistico-repeated-measures.tex", "application/x-tex", tex);
    }
    var html = "<html><head><meta charset=\"utf-8\"><title>Repeated measures</title></head><body><pre style=\"font-family:Calibri,sans-serif; white-space:pre-wrap\">" +
      escapeHtml(md) + "</pre></body></html>";
    return download("statistico-repeated-measures.doc", "application/msword", html);
  }

  function download(name, mime, text) {
    var blob = new Blob([text], { type: mime });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function capturePower(results, currentN, alphaValue) {
    results = results || {};
    var ob = omnibus() || {};
    var explore = (bundle && bundle.explore) || {};
    var ctx = typeof window.getPowerContext === "function" ? window.getPowerContext(ob, explore) : { avgR: 0, epsilon: 1 };
    var f = parseFloat(results.effect_size_cohen_f);
    if (!isFinite(f)) f = parseFloat(ob.cohenF);
    powerModel = {
      n: parseFloat(currentN) || parseFloat(ob.n || ob.N),
      k: columns().length || (parseFloat(ob.anovaDf1) + 1),
      f: f,
      alpha: isFinite(alphaValue) ? alphaValue : alpha(),
      rho: isFinite(ctx.avgR) ? ctx.avgR : 0,
      epsilon: isFinite(ctx.epsilon) ? ctx.epsilon : 1,
      method: typeof window.getPowerMethod === "function" ? window.getPowerMethod() : "univariate",
      observed: parseFloat(results.observed_power)
    };
    drawPower();
  }

  function selectedTarget() {
    if (drag && isFinite(drag.power)) return drag.power;
    if (window.StatisticoPowerTemplate && window.StatisticoPowerTemplate.getSelectedTargetPower) {
      var sel = window.StatisticoPowerTemplate.getSelectedTargetPower();
      if (sel && isFinite(sel.power)) return sel.power;
    }
    return 0.85;
  }

  function drawPower() {
    if (document.querySelector(".pwstd-shell--analysis")) return;
    ensurePowerModel();
    var svg = $("pwstd-power-curve-svg");
    if (!svg || !powerModel || !(powerModel.f > 0) || !(powerModel.n >= 2)) return;
    var note = $("pwstd-curve-note");
    if (note) note.textContent = "Drag the gold line to set target power. The 80, 85, 90, and 95% buttons still snap to a preset.";
    var target = selectedTarget();
    var lo = Math.max(3, Math.ceil(powerModel.k));
    var req95 = typeof window.estimateRequiredN === "function"
      ? window.estimateRequiredN(powerModel.f, powerModel.k, 0.95, powerModel.alpha, powerModel.rho, powerModel.epsilon, powerModel.method, 1)
      : powerModel.n * 2;
    var maxN = Math.max(lo + 24, Math.ceil((req95 || powerModel.n) * 1.35), Math.ceil(powerModel.n * 1.5));
    var W = 640, H = 300, pad = { l: 52, r: 64, t: 24, b: 40 };
    var plotW = W - pad.l - pad.r;
    var plotH = H - pad.t - pad.b;
    var xOf = function (n) { return pad.l + ((n - lo) / (maxN - lo)) * plotW; };
    var yOf = function (p) { return pad.t + plotH - p * plotH; };
    var step = Math.max(1, Math.floor((maxN - lo) / 70));
    var d = "";
    if (typeof window.rmPowerAtFLocal === "function") {
      for (var n = lo; n <= maxN; n += step) {
        var pw = window.rmPowerAtFLocal(n, powerModel.k, powerModel.f, powerModel.alpha, powerModel.rho, powerModel.epsilon, powerModel.method, 1);
        d += (d ? "L" : "M") + xOf(n).toFixed(1) + " " + yOf(pw).toFixed(1) + " ";
      }
    }
    var tgtY = yOf(target);
    var parts = ['<rect width="640" height="300" fill="transparent"/>'];
    [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(function (p) {
      var y = yOf(p);
      parts.push('<line x1="' + pad.l + '" y1="' + y.toFixed(1) + '" x2="' + (pad.l + plotW) + '" y2="' + y.toFixed(1) + '" stroke="rgba(255,255,255,.08)"/>');
      parts.push('<text x="' + (pad.l - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" fill="rgba(255,255,255,.55)" font-size="12">' + Math.round(p * 100) + "%</text>");
    });
    parts.push('<path d="' + d.trim() + '" fill="none" stroke="#78c8ff" stroke-width="2.5"/>');
    if (powerModel.n >= lo && powerModel.n <= maxN) {
      parts.push('<line x1="' + xOf(powerModel.n).toFixed(1) + '" y1="' + pad.t + '" x2="' + xOf(powerModel.n).toFixed(1) + '" y2="' + (pad.t + plotH) + '" stroke="rgb(255,165,120)" stroke-width="2"/>');
    }
    parts.push('<g id="play-target" style="cursor:ns-resize">');
    parts.push('<line id="play-target-line" x1="' + pad.l + '" y1="' + tgtY.toFixed(1) + '" x2="' + (pad.l + plotW) + '" y2="' + tgtY.toFixed(1) + '" stroke="rgb(255,215,0)" stroke-dasharray="6 4" stroke-width="2"/>');
    parts.push('<rect id="play-target-hit" x="' + pad.l + '" y="' + (tgtY - 8).toFixed(1) + '" width="' + plotW + '" height="16" fill="transparent"/>');
    parts.push('<text id="play-target-label" x="' + (pad.l + plotW + 4) + '" y="' + (tgtY + 4).toFixed(1) + '" fill="rgb(255,215,0)" font-size="11" font-weight="700">Target ' + Math.round(target * 100) + "%</text>");
    parts.push("</g>");
    svg.innerHTML = parts.join("");
    svg._playGeom = { yOf: yOf, pad: pad, plotH: plotH, plotW: plotW };
    if (!svg.dataset.playDrag) {
      svg.dataset.playDrag = "1";
      svg.addEventListener("pointerdown", onPowerPointerDown);
    }
  }

  function onPowerPointerDown(ev) {
    var hit = ev.target && (ev.target.id === "play-target-hit" || ev.target.id === "play-target-line" || ev.target.id === "play-target-label");
    if (!hit) return;
    ev.preventDefault();
    var svg = $("pwstd-power-curve-svg");
    drag = { power: selectedTarget(), pointer: ev.pointerId };
    try { svg.setPointerCapture(ev.pointerId); } catch (err) { /* synthetic events have no capture */ }
    svg.addEventListener("pointermove", onPowerPointerMove);
    svg.addEventListener("pointerup", onPowerPointerUp);
  }

  function powerFromEvent(ev) {
    var svg = $("pwstd-power-curve-svg");
    var geom = svg && svg._playGeom;
    if (!svg || !geom) return null;
    var pt = svg.createSVGPoint();
    pt.x = ev.clientX;
    pt.y = ev.clientY;
    var ctm = svg.getScreenCTM();
    if (!ctm) return null;
    var local = pt.matrixTransform(ctm.inverse());
    var p = (geom.pad.t + geom.plotH - local.y) / geom.plotH;
    return Math.max(0.5, Math.min(0.99, p));
  }

  function onPowerPointerMove(ev) {
    if (!drag) return;
    var p = powerFromEvent(ev);
    if (!isFinite(p)) return;
    drag.power = p;
    var line = $("play-target-line");
    var hit = $("play-target-hit");
    var label = $("play-target-label");
    var geom = $("pwstd-power-curve-svg")._playGeom;
    var y = geom.pad.t + geom.plotH - p * geom.plotH;
    if (line) { line.setAttribute("y1", y); line.setAttribute("y2", y); }
    if (hit) hit.setAttribute("y", y - 8);
    if (label) { label.setAttribute("y", y + 4); label.textContent = "Target " + Math.round(p * 100) + "%"; }
  }

  function onPowerPointerUp(ev) {
    var svg = $("pwstd-power-curve-svg");
    svg.removeEventListener("pointermove", onPowerPointerMove);
    svg.removeEventListener("pointerup", onPowerPointerUp);
    var p = drag && isFinite(drag.power) ? drag.power : powerFromEvent(ev);
    drag = null;
    if (isFinite(p)) commitTarget(p);
  }

  function ensurePowerModel() {
    if (powerModel && powerModel.f > 0 && powerModel.k >= 2) return powerModel;
    var ob = omnibus();
    var f = ob ? parseFloat(ob.cohenF) : NaN;
    if (!(f > 0)) return powerModel;
    var explore = (bundle && bundle.explore) || {};
    var ctx = typeof window.getPowerContext === "function" ? window.getPowerContext(ob, explore) : { avgR: 0, epsilon: 1 };
    powerModel = {
      n: parseFloat(ob.n || ob.N),
      k: columns().length || (parseFloat(ob.anovaDf1) + 1),
      f: f,
      alpha: alpha(),
      rho: isFinite(ctx.avgR) ? ctx.avgR : 0,
      epsilon: isFinite(ctx.epsilon) ? ctx.epsilon : 1,
      method: typeof window.getPowerMethod === "function" ? window.getPowerMethod() : "univariate",
      observed: parseFloat(ob.observedPower)
    };
    return powerModel;
  }

  function commitTarget(power) {
    ensurePowerModel();
    power = Math.max(0.5, Math.min(0.99, power));
    var pct = Math.round(power * 100);
    document.querySelectorAll(".pwstd-chip--selectable").forEach(function (chip) {
      chip.classList.toggle("pwstd-chip--selected", chip.getAttribute("data-pct") === "Custom");
    });
    var input = $("customPowerInput");
    if (input) input.value = power.toFixed(2);
    var readout = $("customPowerReadout");
    if (readout) readout.textContent = pct + "%";
    var slider = $("customPowerSlider");
    if (slider) {
      slider.value = String(pct);
      slider.setAttribute("aria-valuenow", String(pct));
      slider.style.setProperty("--pw", (((pct - 50) / 49) * 100).toFixed(1) + "%");
    }
    var req = null;
    if (powerModel && typeof window.estimateRequiredN === "function") {
      req = window.estimateRequiredN(powerModel.f, powerModel.k, power, powerModel.alpha, powerModel.rho, powerModel.epsilon, powerModel.method, 1);
    }
    var customN = $("customRequiredN");
    if (customN && req) {
      customN.textContent = req;
      customN.style.color = "#7fdb9f";
    }
    if (window.StatisticoPowerTemplate && window.StatisticoPowerTemplate.onCustomComplete && req) {
      window.StatisticoPowerTemplate.onCustomComplete(req);
    }
    drawPower();
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function latexEscape(s) {
    return String(s).replace(/[\\{}_%&#$]/g, function (ch) { return "\\" + ch; });
  }

  function boot() {
    if (booted) return;
    booted = true;
    installDom();
    installWraps();
    bindCharts();
    stampStats();
    syncGgButton();
    renderWhatIfBar();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  window.DependentPlay = {
    holdOut: toggleExclude,
    brush: setBrush,
    holdOutLinked: holdOutBrushed,
    restore: restoreAll,
    applyGreenhouseGeisser: function () { ggOn = true; applyState(); },
    clearGreenhouseGeisser: function () { ggOn = false; applyState(); },
    setTargetPower: commitTarget,
    pin: pinActive,
    markdown: buildMarkdown,
    open: toggleDrawer
  };
})();
