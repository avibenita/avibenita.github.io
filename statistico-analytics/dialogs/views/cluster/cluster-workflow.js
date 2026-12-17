/* Analyst workflow for Cluster Analysis: k explorer, feature contribution,
   persona names, PCA map, silhouette audit, and what-if assignment. */
(function () {
  var PALETTE = ["#2dd4bf", "#60a5fa", "#fbbf24", "#fb7185", "#a78bfa", "#4ade80", "#f97316", "#38bdf8", "#e879f9", "#94a3b8"];
  var profileView = "snake";
  var auditRows = [];
  var excludedRows = [];
  var scenario = [];
  var kDragTimer = null;

  function bundle() { return window.lastClusterBundle || null; }

  function active() {
    var b = bundle();
    if (!b) return null;
    var method = (b.summary && b.summary.clusterMethod) === "hierarchical" ? "hierarchical" : "kmeans";
    if (typeof _lockedMethod !== "undefined" && _lockedMethod) method = _lockedMethod;
    var block = method === "hierarchical" ? b.hierarchical : b.kmeans;
    if (!block) {
      block = b.kmeans || b.hierarchical;
      method = b.kmeans ? "kmeans" : "hierarchical";
    }
    return block ? { method: method, block: block, bundle: b } : null;
  }

  var workspaceTimer = null;
  var workspacePending = null;

  function kmeansNav() {
    return typeof _activeClusterMethod === "undefined" || _activeClusterMethod === "kmeans";
  }

  function shownK() {
    if (!kmeansNav()) return currentK();
    var preview = Number(window.__kmPreviewK);
    if (isFinite(preview) && preview >= 2) return preview;
    return currentK();
  }

  function sendWorkspace(extra) {
    workspacePending = Object.assign(workspacePending || {}, extra || {});
    clearTimeout(workspaceTimer);
    workspaceTimer = setTimeout(flushWorkspace, 90);
    return true;
  }

  function flushWorkspace() {
    var extra = workspacePending || {};
    workspacePending = null;
    var b = bundle() || {};
    var a = b.analyst || {};
    var s = b.summary || {};
    var msg = {
      action: "clusterApplyWorkspace",
      k: extra.k != null ? extra.k : s.k,
      scaling: extra.scaling ? extra.scaling : a.scaling,
      selectedVariableIndices: extra.selectedVariableIndices ? extra.selectedVariableIndices : (a.includedSourceIndices || []),
      variablePoolIndices: extra.variablePoolIndices ? extra.variablePoolIndices : (a.poolSourceIndices || []),
      excludeExcelRows: Array.isArray(extra.excludeExcelRows) ? extra.excludeExcelRows : excludedRows.slice()
    };
    if (extra.init) msg.init = extra.init;
    if (extra.seed != null) msg.seed = extra.seed;
    var status = document.getElementById("wfKStatus");
    try {
      if (typeof Office !== "undefined" && Office.context && Office.context.ui && typeof Office.context.ui.messageParent === "function") {
        Office.context.ui.messageParent(JSON.stringify(msg));
        if (status && extra.k) status.textContent = "Re-partitioning at k = " + extra.k + "…";
        return true;
      }
    } catch (e) {}
    if (status) status.textContent = "This preview has no Excel host, so k, scaling, and variable changes stay on the current solution.";
    return false;
  }

  function chartInto(id, options) {
    var el = document.getElementById(id);
    if (!el || typeof Highcharts === "undefined") return null;
    (Highcharts.charts || []).forEach(function (c) {
      if (c && c.renderTo === el) {
        try { c.destroy(); } catch (e) {}
      }
    });
    return Highcharts.chart(id, options);
  }

  function axisStyle() {
    return { style: { color: "rgba(255,255,255,.78)", fontSize: "10px" } };
  }

  function renderFeatureStrip() {
    var body = document.querySelector(".card-body");
    var b = bundle();
    if (!body || !b || !b.analyst) return;
    var strip = document.getElementById("wfFeatureStrip");
    if (!strip) {
      strip = document.createElement("div");
      strip.id = "wfFeatureStrip";
      strip.className = "wf-strip";
      body.insertBefore(strip, body.firstChild);
    }
    var a = b.analyst;
    var modes = [
      ["zscore", "Z-Score Standardized"],
      ["minmax", "Min-Max [0–1]"],
      ["robust", "Robust [Median/IQR]"],
      ["raw", "Raw Unscaled"]
    ];
    var ratio = Number(a.varianceRatio);
    var warn = isFinite(ratio) && ratio > 10;
    var keepVarsOpen = !!(strip.querySelector(".wf-var-fold") && strip.querySelector(".wf-var-fold").open);
    var html = '<div class="wf-scale" role="group" aria-label="Scaling">';
    modes.forEach(function (pair) {
      html += '<button type="button" class="wf-scale-btn' + (a.scaling === pair[0] ? " active" : "") + '" data-scale="' + pair[0] + '">' + pair[1] + "</button>";
    });
    html += '<label class="wf-scale-select">Scaling <select id="wfScaleSelect" aria-label="Scaling">';
    modes.forEach(function (pair) {
      html += '<option value="' + pair[0] + '"' + (a.scaling === pair[0] ? " selected" : "") + ">" + pair[1] + "</option>";
    });
    html += "</select></label>";
    if (kmeansNav()) {
      var kNow = currentK();
      var maxK = Math.max(kNow, Math.min(10, Math.max(2, (b.summary && b.summary.caseCount || 11) - 1)));
      var initNow = (b.summary && b.summary.init) || "default";
      var seedNow = b.summary && b.summary.seed != null ? b.summary.seed : 20261207;
      html += '<label class="wf-k-inline">k <input id="wfStripK" type="number" min="2" max="' + maxK + '" value="' + kNow + '"></label>';
      html += '<label class="wf-k-inline">Start <select id="wfInit">' +
        '<option value="default"' + (initNow === "default" ? " selected" : "") + ">Default</option>" +
        '<option value="kpp"' + (initNow === "kpp" ? " selected" : "") + ">K-means++</option>" +
        '<option value="random"' + (initNow === "random" ? " selected" : "") + ">Random</option></select></label>";
      html += '<details class="wf-advanced"><summary>Advanced</summary><label class="wf-k-inline">Seed <input id="wfSeed" type="number" min="1" step="1" value="' + seedNow + '"></label></details>';
      html += '<button type="button" id="wfResetModel">Reset</button>';
    }
    if (warn) {
      html += '<span class="wf-warn" title="Largest raw variance divided by the smallest.">Scale gap ' + ratio.toFixed(1) + "×" +
        (a.scaling === "raw" ? " — raw mode lets large-scale variables dominate" : " — raw variances differ; scaling is on") + "</span>";
    }
    var includedN = (a.variables || []).filter(function (v) { return v.included; }).length;
    html += '</div><details class="wf-var-fold"' + (keepVarsOpen ? " open" : "") + '><summary>Variables · ' + includedN + '</summary><div class="wf-features">';
    (a.variables || []).forEach(function (v) {
      var fNum = Number(v.f);
      var f = v.f == null || !isFinite(fNum) ? "—" : (fNum >= 1000 ? ">1000" : fNum.toFixed(2));
      var eta = v.eta2 == null || !isFinite(Number(v.eta2)) ? "—" : Number(v.eta2).toFixed(2);
      html += '<label class="wf-feature' + (v.included ? "" : " off") + '">' +
        '<input type="checkbox" data-source="' + v.sourceIndex + '"' + (v.included ? " checked" : "") + ">" +
        "<span>" + v.name + "</span> <b>F " + f + "</b> <b>η² " + eta + "</b></label>";
    });
    html += "</div></details>";
    strip.innerHTML = html;
    var varFold = strip.querySelector(".wf-var-fold");
    if (varFold && document.documentElement.getAttribute("data-density") !== "compact") varFold.open = true;
    strip.querySelectorAll("[data-scale]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        sendWorkspace({ scaling: btn.getAttribute("data-scale") });
      });
    });
    var scaleSelect = document.getElementById("wfScaleSelect");
    if (scaleSelect) scaleSelect.addEventListener("change", function () {
      sendWorkspace({ scaling: scaleSelect.value });
    });
    var kInput = document.getElementById("wfStripK");
    if (kInput) kInput.addEventListener("change", function () {
      var next = Math.max(2, Math.min(Number(kInput.max) || 10, Math.round(Number(kInput.value))));
      if (!isFinite(next)) return;
      sendWorkspace({ k: next });
    });
    var initSel = document.getElementById("wfInit");
    var seedInput = document.getElementById("wfSeed");
    if (initSel) initSel.addEventListener("change", function () {
      var mode = initSel.value;
      if (mode === "default") sendWorkspace({ init: "default" });
      else sendWorkspace({ init: mode, seed: seedInput ? Number(seedInput.value) || 20261207 : 20261207 });
    });
    if (seedInput) seedInput.addEventListener("change", function () {
      if (!initSel || initSel.value === "default") return;
      sendWorkspace({ init: initSel.value, seed: Number(seedInput.value) || 20261207 });
    });
    var resetBtn = document.getElementById("wfResetModel");
    if (resetBtn) resetBtn.addEventListener("click", function () {
      excludedRows = [];
      sendWorkspace({ k: 3, scaling: "zscore", init: "default", excludeExcelRows: [] });
    });
    strip.querySelectorAll("input[data-source]").forEach(function (box) {
      box.addEventListener("change", function () {
        var picked = [];
        strip.querySelectorAll("input[data-source]").forEach(function (el) {
          if (el.checked) picked.push(Number(el.getAttribute("data-source")));
        });
        if (!picked.length) {
          box.checked = true;
          return;
        }
        sendWorkspace({
          selectedVariableIndices: picked,
          variablePoolIndices: (a.poolSourceIndices || []).slice()
        });
      });
    });
    if (!kmeansNav()) {
      var bar = document.getElementById("hiInputBar");
      if (!bar) {
        bar = document.createElement("div");
        bar.id = "hiInputBar";
        bar.className = "hi-input-bar";
        body.insertBefore(bar, strip);
      }
      var summary = b.summary || {};
      var scaleName = { zscore: "Z-scores", minmax: "Min-max", robust: "Robust", raw: "Raw" }[a.scaling] || "Z-scores";
      var linkName = summary.linkage ? (summary.linkage.charAt(0).toUpperCase() + summary.linkage.slice(1) + " linkage") : "Linkage";
      var distName = summary.distanceMeasure === "manhattan" ? "Manhattan" : "Euclidean";
      var included = (a.variables || []).filter(function (v) { return v.included; }).length;
      var excluded = summary.missingRows != null ? summary.missingRows : 0;
      bar.innerHTML = "<span>" + linkName + " · " + distName + " · " + scaleName + " · " + included + " variables · " + excluded + " excluded</span>";
      var edit = document.createElement("button");
      edit.type = "button";
      edit.className = "profile-mode-btn";
      edit.textContent = "Edit inputs";
      edit.addEventListener("click", function () {
        strip.hidden = !strip.hidden;
        strip.dataset.userOpen = strip.hidden ? "0" : "1";
      });
      bar.appendChild(edit);
      strip.classList.add("hi-editor");
      strip.hidden = strip.dataset.userOpen !== "1";
    } else {
      var oldBar = document.getElementById("hiInputBar");
      if (oldBar) oldBar.remove();
      strip.hidden = false;
    }
  }

  function selectionSeries(field) {
    var rows = (bundle() && bundle().analyst && bundle().analyst.selection) || [];
    return rows.filter(function (r) { return r[field] != null && isFinite(Number(r[field])); })
      .map(function (r) { return [r.k, Number(r[field])]; });
  }

  function currentK() {
    var s = bundle() && bundle().summary;
    var k = s && Number(s.k);
    return isFinite(k) ? k : 3;
  }

  function kPlotLines() {
    var applied = currentK();
    var shown = shownK();
    var lines = [];
    if (kmeansNav() && shown !== applied) {
      lines.push({
        id: "kapplied", color: "rgba(255,255,255,.45)", dashStyle: "Dash", width: 1, value: applied, zIndex: 4,
        label: { text: "Applied " + applied, style: { color: "rgba(255,255,255,.6)", fontSize: "10px" } }
      });
    }
    lines.push({
      id: "kline", color: "#f97316", width: 2, value: shown, zIndex: 5,
      label: { text: "k = " + shown, style: { color: "#fdba74", fontWeight: "700" } }
    });
    return lines;
  }

  function baseChart(title, yTitle, series) {
    return {
      chart: { backgroundColor: "transparent", animation: false, zooming: { type: null } },
      title: { text: title, style: { color: "rgba(255,255,255,.88)", fontSize: "13px" } },
      credits: { enabled: false },
      legend: { enabled: series.length > 1, itemStyle: { color: "rgba(255,255,255,.8)" } },
      xAxis: {
        min: 2, max: 10, tickInterval: 1, allowDecimals: false,
        title: { text: "k", style: { color: "rgba(255,255,255,.7)" } },
        labels: axisStyle(),
        plotLines: kPlotLines()
      },
      yAxis: { title: { text: yTitle, style: { color: "rgba(255,255,255,.75)" } }, gridLineColor: "rgba(255,255,255,.08)", labels: axisStyle() },
      tooltip: { shared: false, valueDecimals: 3 },
      plotOptions: {
        series: {
          cursor: "pointer",
          point: { events: { click: function () { queueK(Math.round(this.x)); } } }
        }
      },
      series: series
    };
  }

  function bindKDrag(chart) {
    if (!chart || !chart.container || chart.container.dataset.kDrag) return;
    chart.container.dataset.kDrag = "1";
    var dragging = false;
    function at(evt) {
      try {
        var norm = chart.pointer.normalize(evt);
        var val = chart.xAxis[0].toValue(norm.chartX);
        if (!isFinite(val)) return;
        queueK(Math.max(2, Math.min(10, Math.round(val))), true);
      } catch (e) {}
    }
    chart.container.addEventListener("pointerdown", function (e) { dragging = true; at(e); });
    chart.container.addEventListener("pointermove", function (e) { if (dragging) at(e); });
    function stop() { dragging = false; }
    chart.container.addEventListener("pointerup", stop);
    chart.container.addEventListener("pointerleave", stop);
  }

  function paintKLines() {
    var lines = kPlotLines();
    ["wfElbowChart", "wfSilChart", "wfIndexChart"].forEach(function (id) {
      var el = document.getElementById(id);
      var chart = (Highcharts.charts || []).filter(function (c) { return c && c.renderTo === el; })[0];
      if (!chart) return;
      chart.xAxis[0].removePlotLine("kline");
      chart.xAxis[0].removePlotLine("kapplied");
      lines.forEach(function (line) { chart.xAxis[0].addPlotLine(line); });
    });
  }

  function queueK(k, fromDrag) {
    k = Math.max(2, Math.min(10, Math.round(Number(k))));
    if (!isFinite(k)) return;
    var handle = document.getElementById("wfKHandle");
    var label = document.getElementById("wfKValue");
    if (!kmeansNav()) {
      if (typeof hiSetPreviewK === "function") hiSetPreviewK(k);
      if (handle) handle.value = String(k);
      if (label) label.textContent = String(k);
      return;
    }
    if (kmeansNav()) {
      window.__kmPreviewK = k;
      if (handle) handle.value = String(k);
      if (label) label.textContent = String(k);
      paintKLines();
      if (typeof window.renderKmCandidates === "function") window.renderKmCandidates();
      var previewStatus = document.getElementById("wfKStatus");
      if (previewStatus) previewStatus.textContent = "Preview k = " + k + ". Applied k = " + currentK() + ". Apply selected k refits this solution.";
      return;
    }
    if (handle) handle.value = String(k);
    if (label) label.textContent = String(k);
    paintKLines();
    if (k === currentK()) return;
    clearTimeout(kDragTimer);
    kDragTimer = setTimeout(function () { sendWorkspace({ k: k }); }, fromDrag ? 280 : 40);
  }

  function renderSelection() {
    var elbow = chartInto("wfElbowChart", baseChart("Elbow (WCSS)", "WCSS", [{
      name: "WCSS", type: "line", color: "#fb923c", data: selectionSeries("wcss"), marker: { enabled: true, radius: 4 }
    }]));
    var sil = chartInto("wfSilChart", baseChart("Average silhouette", "Silhouette", [{
      name: "Silhouette", type: "line", color: "#60a5fa", data: selectionSeries("silhouette"), marker: { enabled: true, radius: 4 }
    }]));
    var idx = chartInto("wfIndexChart", baseChart("CH and Davies–Bouldin", "Index", [
      { name: "Calinski–Harabasz", type: "line", color: "#2dd4bf", data: selectionSeries("calinskiHarabasz"), marker: { enabled: true, radius: 3 } },
      { name: "Davies–Bouldin", type: "line", color: "#f472b6", data: selectionSeries("daviesBouldin"), marker: { enabled: true, radius: 3 } }
    ]));
    [elbow, sil, idx].forEach(bindKDrag);
    var handle = document.getElementById("wfKHandle");
    if (handle && !handle.dataset.bound) {
      handle.dataset.bound = "1";
      handle.addEventListener("input", function () { queueK(Number(handle.value), true); });
    }
    var displayK = kmeansNav() ? shownK() : currentK();
    if (handle) handle.value = String(displayK);
    var label = document.getElementById("wfKValue");
    if (label) label.textContent = String(displayK);
    var rows = (bundle().analyst && bundle().analyst.selection) || [];
    var silCount = rows.filter(function (r) { return r.silhouette != null; }).length;
    var status = document.getElementById("wfKStatus");
    if (status && kmeansNav()) {
      status.textContent = "Preview k = " + displayK + ". Applied k = " + currentK() + ". Apply selected k refits this solution.";
    } else if (status && silCount && silCount < rows.length) {
      status.textContent = "Silhouette is drawn for every k up to 400 cases, and always for the selected k. Drag the orange line or the slider to re-partition.";
    }
    var apply = document.getElementById("kmApplyK");
    if (apply && !apply.dataset.bound) {
      apply.dataset.bound = "1";
      apply.addEventListener("click", function () {
        var k = shownK();
        if (k === currentK()) return;
        apply.disabled = true;
        apply.textContent = "Applying…";
        sendWorkspace({ k: k });
      });
    }
    var metric = document.getElementById("kmMetricView");
    if (metric && !metric.dataset.bound) {
      metric.dataset.bound = "1";
      metric.addEventListener("change", function () {
        var grid = document.getElementById("wfKGrid");
        if (!grid) return;
        var index = metric.value === "index";
        grid.classList.toggle("km-metrics-elbow", !index);
        grid.classList.toggle("km-metrics-index", index);
        if (typeof fitClusterCharts === "function") setTimeout(fitClusterCharts, 40);
      });
    }
    if (typeof window.renderKmCandidates === "function") window.renderKmCandidates();
    var act = active();
    var card = document.getElementById("wfDendroCard");
    if (!card) return;
    var merges = act && act.block && act.block.dendrogramMerges;
    card.style.display = merges && merges.length ? "" : "none";
    if (merges && merges.length && typeof renderDendrogram === "function") {
      var nCases = act.block.totalCases || (bundle().summary && bundle().summary.caseCount) || 0;
      renderDendrogram("wfDendrogramChart", merges, nCases, currentK());
    }
  }

  function renderPersonas() {
    window.renderClusterPersonasInto(document.getElementById("wfPersonaList"));
    window.renderClusterPersonasInto(document.getElementById("kmPersonaHost"));
    window.renderClusterPersonasInto(document.getElementById("hiPersonaHost"));
  }

  window.renderClusterPersonasInto = function (host) {
    var act = active();
    if (!host || !act || !act.block.sizes) return;
    host.innerHTML = "";
    act.block.sizes.forEach(function (_, i) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = personaName(i);
      btn.title = "Rename this cluster";
      btn.addEventListener("click", function () { editPersona(i, btn); });
      host.appendChild(btn);
    });
  };

  function editPersona(i, btn) {
    var input = document.createElement("input");
    input.value = personaName(i);
    input.className = "map-select";
    input.setAttribute("aria-label", "Persona name");
    btn.replaceWith(input);
    input.focus();
    input.select();
    function commit() {
      var name = input.value.trim();
      window.__clusterPersonas[i] = name && name !== ("Cluster " + (i + 1)) ? name : "";
      repaintPersonas();
    }
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") commit();
      if (e.key === "Escape") renderPersonas();
    });
    input.addEventListener("blur", commit);
  }

  function repaintPersonas() {
    var b = bundle();
    if (b && typeof renderClusterSummary === "function") renderClusterSummary(b);
    if (typeof renderProfileFor === "function") {
      renderProfileFor("km");
      renderProfileFor("hi");
    }
    if (typeof renderClusterMap === "function") {
      if (b && b.kmeans) renderClusterMap("km");
      if (b && b.hierarchical) renderClusterMap("hi");
    }
    renderClusterWorkflow();
  }

  function renderProfiles() {
    renderPersonas();
    var snakeBtn = document.getElementById("wfSnakeBtn");
    var heatBtn = document.getElementById("wfHeatBtn");
    if (snakeBtn) snakeBtn.classList.toggle("active", profileView === "snake");
    if (heatBtn) heatBtn.classList.toggle("active", profileView === "heat");
    var snakeWrap = document.getElementById("wfSnakeWrap");
    var heatWrap = document.getElementById("wfHeatWrap");
    if (snakeWrap) snakeWrap.style.display = profileView === "snake" ? "" : "none";
    if (heatWrap) heatWrap.style.display = profileView === "heat" ? "" : "none";
    var act = active();
    if (!act || !act.block.profile) return;
    var prof = act.block.profile;
    var cats = prof.categories || [];
    var zSeries = (prof.series || []).map(function (s, i) {
      return { name: personaName(i), data: s.data, color: PALETTE[i % PALETTE.length], marker: { enabled: true, radius: 3 } };
    });
    if (profileView === "snake") {
      chartInto("wfSnakeChart", {
        chart: { type: "line", backgroundColor: "transparent", animation: false },
        title: { text: "Deviation from the global mean (SD units)", style: { color: "rgba(255,255,255,.82)", fontSize: "13px" } },
        credits: { enabled: false },
        xAxis: { categories: cats, labels: axisStyle() },
        yAxis: {
          title: { text: "Mean z-score", style: { color: "rgba(255,255,255,.75)" } },
          gridLineColor: "rgba(255,255,255,.08)",
          plotLines: [{ value: 0, color: "rgba(255,255,255,.35)", width: 1 }]
        },
        legend: { itemStyle: { color: "rgba(255,255,255,.82)" } },
        series: zSeries
      });
    } else if (heatWrap) {
      var raw = prof.rawSeries || [];
      var sizes = act.block.sizes || [];
      var total = sizes.reduce(function (a, b2) { return a + b2; }, 0);
      var global = cats.map(function (_, j) {
        var num = 0;
        raw.forEach(function (s, i) {
          var v = Number(s.data && s.data[j]);
          if (isFinite(v)) num += v * (sizes[i] || 0);
        });
        return total ? num / total : null;
      });
      var html = '<table class="wf-heat"><thead><tr><th>Cluster</th>';
      cats.forEach(function (c) { html += "<th>" + c + "</th>"; });
      html += "</tr></thead><tbody>";
      raw.forEach(function (s, i) {
        html += "<tr><th>" + personaName(i) + "</th>";
        (s.data || []).forEach(function (v, j) {
          var n = Number(v);
          var z = zSeries[i] && zSeries[i].data ? Number(zSeries[i].data[j]) : 0;
          var alpha = isFinite(z) ? Math.min(0.75, Math.abs(z) / 2.5) : 0;
          var bg = z >= 0 ? "rgba(96,165,250," + alpha.toFixed(2) + ")" : "rgba(251,113,133," + alpha.toFixed(2) + ")";
          var lift = (isFinite(n) && global[j]) ? (n / global[j] - 1) : null;
          var badge = lift == null || !isFinite(lift) ? "" : '<span class="wf-lift ' + (lift >= 0 ? "up" : "down") + '">' +
            (lift >= 0 ? "+" : "") + Math.round(lift * 100) + "%</span>";
          html += '<td style="background:' + bg + ';">' + (isFinite(n) ? n.toFixed(2) : "—") + badge + "</td>";
        });
        html += "</tr>";
      });
      heatWrap.innerHTML = html + "</tbody></table>";
    }
  }

  function hull(points) {
    var pts = points.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    if (pts.length < 3) return pts;
    function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lower = [];
    pts.forEach(function (p) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
      lower.push(p);
    });
    var upper = [];
    for (var i = pts.length - 1; i >= 0; i--) {
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pts[i]) <= 0) upper.pop();
      upper.push(pts[i]);
    }
    upper.pop();
    lower.pop();
    return lower.concat(upper);
  }

  function ellipse(points) {
    if (points.length < 3) return [];
    var n = points.length;
    var mx = 0, my = 0;
    points.forEach(function (p) { mx += p[0]; my += p[1]; });
    mx /= n; my /= n;
    var xx = 0, yy = 0, xy = 0;
    points.forEach(function (p) {
      var dx = p[0] - mx, dy = p[1] - my;
      xx += dx * dx; yy += dy * dy; xy += dx * dy;
    });
    xx /= Math.max(1, n - 1); yy /= Math.max(1, n - 1); xy /= Math.max(1, n - 1);
    var tr = xx + yy;
    var det = xx * yy - xy * xy;
    var disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
    var l1 = tr / 2 + disc;
    var l2 = tr / 2 - disc;
    var v1x = xy, v1y = l1 - xx;
    if (Math.abs(v1x) + Math.abs(v1y) < 1e-9) { v1x = 1; v1y = 0; }
    var n1 = Math.sqrt(v1x * v1x + v1y * v1y) || 1;
    v1x /= n1; v1y /= n1;
    var v2x = -v1y, v2y = v1x;
    var r1 = Math.sqrt(Math.max(l1, 0) * 5.991);
    var r2 = Math.sqrt(Math.max(l2, 0) * 5.991);
    var out = [];
    for (var t = 0; t <= 32; t++) {
      var ang = (t / 32) * Math.PI * 2;
      out.push([
        mx + r1 * Math.cos(ang) * v1x + r2 * Math.sin(ang) * v2x,
        my + r1 * Math.cos(ang) * v1y + r2 * Math.sin(ang) * v2y
      ]);
    }
    return out;
  }

  function renderMap() {
    var b = bundle();
    var act = active();
    var el = document.getElementById("wfMapChart");
    if (!b || !act || !el) return;
    var sc = b.scatter || {};
    var labels = act.block.scatterLabels || [];
    var modeEl = document.querySelector('input[name="wfMapMode"]:checked');
    var mode = modeEl ? modeEl.value : "pca";
    var use3d = mode === "pca3" && sc.pcaScores && sc.pcaScores[0] && sc.pcaScores[0].length > 2;
    var usePca = mode !== "vars" && sc.pcaScores && sc.pcaScores.length;
    var names = sc.varNames || [];
    var xSel = document.getElementById("wfMapX");
    var ySel = document.getElementById("wfMapY");
    if (xSel && !xSel.options.length) {
      names.forEach(function (name, i) {
        xSel.add(new Option(name, String(i)));
        ySel.add(new Option(name, String(i), i === 1, i === Math.min(1, names.length - 1)));
      });
      if (xSel.options.length) xSel.value = "0";
    }
    if (xSel) xSel.disabled = usePca;
    if (ySel) ySel.disabled = usePca;
    var xi = xSel ? parseInt(xSel.value, 10) || 0 : 0;
    var yi = ySel ? parseInt(ySel.value, 10) || 0 : 1;
    var k = 0;
    labels.forEach(function (c) { if (c + 1 > k) k = c + 1; });
    var groups = Array.from({ length: k }, function () { return []; });
    var m = Math.min(labels.length, usePca ? sc.pcaScores.length : (sc.points || []).length);
    for (var i = 0; i < m; i++) {
      var c = labels[i];
      if (c < 0 || c >= k) continue;
      var src = usePca ? sc.pcaScores[i] : sc.points[i];
      var x = usePca ? src[0] : Number(src[xi]);
      var y = usePca ? src[1] : Number(src[yi]);
      var z = usePca && src.length > 2 ? src[2] : 0;
      if (!isFinite(x) || !isFinite(y)) continue;
      groups[c].push({ x: x, y: y, z: z, custom: { excelRow: sc.excelRows ? sc.excelRows[i] : null, cluster: c + 1 } });
    }
    var series = [];
    groups.forEach(function (pts, c) {
      series.push({
        name: personaName(c),
        type: "scatter",
        color: PALETTE[c % PALETTE.length],
        data: pts,
        marker: { radius: 3.5 },
        zIndex: 2
      });
      if (!pts.length) return;
      var sx = 0, sy = 0, sz = 0;
      pts.forEach(function (p) { sx += p.x; sy += p.y; sz += p.z || 0; });
      series.push({
        name: personaName(c) + " centroid",
        type: "scatter",
        color: PALETTE[c % PALETTE.length],
        data: [{ x: sx / pts.length, y: sy / pts.length, z: sz / pts.length, custom: { cluster: c + 1, centroid: true } }],
        marker: { radius: 9, symbol: "diamond", lineWidth: 2, lineColor: "#fff" },
        showInLegend: false,
        zIndex: 4
      });
    });
    var showHull = document.getElementById("wfHulls");
    if (!use3d && showHull && showHull.checked) {
      groups.forEach(function (pts, c) {
        var xy = pts.map(function (p) { return [p.x, p.y]; });
        var h = hull(xy);
        if (h.length >= 3) {
          h.push(h[0]);
          series.push({ name: personaName(c) + " hull", type: "line", data: h, color: PALETTE[c % PALETTE.length], lineWidth: 1.2, marker: { enabled: false }, enableMouseTracking: false, showInLegend: false, zIndex: 1 });
        }
        var e = ellipse(xy);
        if (e.length) {
          series.push({ name: personaName(c) + " ellipse", type: "line", data: e, color: PALETTE[c % PALETTE.length], dashStyle: "ShortDash", lineWidth: 1, marker: { enabled: false }, enableMouseTracking: false, showInLegend: false });
        }
      });
    }
    var showVec = document.getElementById("wfVectors");
    var pca = b.analyst && b.analyst.pca;
    if (usePca && !use3d && showVec && showVec.checked && pca && pca.v1 && pca.v2) {
      var radius = 0;
      groups.forEach(function (pts) { pts.forEach(function (p) { radius = Math.max(radius, Math.sqrt(p.x * p.x + p.y * p.y)); }); });
      var longest = 0;
      for (var j = 0; j < pca.v1.length; j++) longest = Math.max(longest, Math.sqrt(pca.v1[j] * pca.v1[j] + pca.v2[j] * pca.v2[j]));
      var gain = longest > 1e-9 ? (radius * 0.72) / longest : 1;
      var vec = [];
      for (var j2 = 0; j2 < pca.v1.length; j2++) {
        vec.push({
          name: (b.summary.variableLabels || [])[j2] || ("V" + (j2 + 1)),
          data: [[0, 0], [pca.v1[j2] * gain, pca.v2[j2] * gain]]
        });
      }
      var first = true;
      vec.forEach(function (v) {
        series.push({
          name: "Loadings",
          type: "line",
          data: v.data,
          color: "#fdba74",
          lineWidth: 1.4,
          marker: { enabled: true, radius: 2, symbol: "triangle" },
          showInLegend: first,
          linkedTo: first ? undefined : ":previous",
          zIndex: 3,
          dataLabels: { enabled: true, formatter: function () { return this.point.index === 1 ? v.name : null; }, style: { color: "#fdba74", fontSize: "10px", textOutline: "none" } }
        });
        first = false;
      });
    }
    var ex = sc.pcaExplained || [];
    function pct(v) { return isFinite(v) ? Math.round(v * 1000) / 10 + "%" : ""; }
    chartInto("wfMapChart", {
      chart: {
        type: "scatter",
        backgroundColor: "transparent",
        animation: false,
        zooming: { type: use3d ? undefined : "xy" },
        options3d: use3d ? { enabled: true, alpha: 16, beta: 24, depth: 280, viewDistance: 25 } : undefined
      },
      title: { text: null },
      credits: { enabled: false },
      xAxis: { title: { text: usePca ? ("PC1 " + pct(ex[0])) : (names[xi] || "X"), style: { color: "rgba(255,255,255,.8)" } }, labels: axisStyle(), gridLineWidth: 1, gridLineColor: "rgba(255,255,255,.06)" },
      yAxis: { title: { text: usePca ? ("PC2 " + pct(ex[1])) : (names[yi] || "Y"), style: { color: "rgba(255,255,255,.8)" } }, labels: axisStyle(), gridLineColor: "rgba(255,255,255,.06)" },
      zAxis: use3d ? { title: { text: "PC3 " + pct(ex[2]) }, labels: axisStyle() } : undefined,
      legend: { itemStyle: { color: "rgba(255,255,255,.82)" } },
      plotOptions: {
        scatter: {
          point: {
            events: {
              click: function () {
                if (this.custom && this.custom.excelRow) window.clusterFocusExcelRows([this.custom.excelRow], "map");
              }
            }
          }
        }
      },
      series: series
    });
    var note = document.getElementById("wfMapNote");
    if (note) {
      note.textContent = use3d
        ? "Each point is a case on the first three principal components. Diamonds are centroids."
        : "Hulls outline each cluster. Dashed curves are 95% confidence ellipses. Orange vectors are feature loadings. Click a point to link that worksheet row.";
    }
  }

  function renderSilhouette() {
    paintSilhouette(document.getElementById("wfSilhouettePlot"));
    paintSilhouette(document.getElementById("kmSilhouettePlot"));
    paintSilhouette(document.getElementById("hiCaseSil"));
  }

  function paintDiagnosticSilhouette(host) {
    var act = active();
    var audit = (bundle() && bundle().analyst && bundle().analyst.caseAudit) || null;
    var detail = document.getElementById("kmSilDetail");
    var clusterSel = document.getElementById("kmSilCluster");
    var negOnly = document.getElementById("kmSilNeg");
    var allBtn = document.getElementById("kmSilAll");
    if (!host || !act || !audit || !audit.length) {
      if (host) {
        var per = (act && act.block && act.block.quality && act.block.quality.silhouettePerCluster) || [];
        host.innerHTML = per.length
          ? "<div class='km-quiet'>Case bars are available up to 1,500 cases. Cluster averages are on the left.</div>"
          : "<div class='km-quiet'>No silhouette values for this solution.</div>";
      }
      return;
    }
    var groups = {};
    audit.forEach(function (row) {
      var key = Number(row.cluster);
      if (!groups[key]) groups[key] = [];
      groups[key].push(row);
    });
    var keys = Object.keys(groups).map(Number).sort(function (a, b) { return a - b; });
    if (clusterSel) {
      var chosen = clusterSel.value;
      var opts = '<option value="">All clusters</option>' + keys.map(function (key) {
        return '<option value="' + key + '">' + personaName(key - 1) + "</option>";
      }).join("");
      if (clusterSel.dataset.options !== opts) {
        clusterSel.innerHTML = opts;
        clusterSel.dataset.options = opts;
        if (chosen) clusterSel.value = chosen;
      }
      if (!clusterSel.dataset.bound) {
        clusterSel.dataset.bound = "1";
        clusterSel.addEventListener("change", function () { paintDiagnosticSilhouette(host); });
      }
    }
    if (negOnly && !negOnly.dataset.bound) {
      negOnly.dataset.bound = "1";
      negOnly.addEventListener("change", function () { paintDiagnosticSilhouette(host); });
    }
    if (allBtn && !allBtn.dataset.bound) {
      allBtn.dataset.bound = "1";
      allBtn.addEventListener("click", function () {
        host.dataset.showAll = host.dataset.showAll === "1" ? "0" : "1";
        paintDiagnosticSilhouette(host);
      });
    }
    var filterCluster = clusterSel && clusterSel.value ? Number(clusterSel.value) : 0;
    var onlyNeg = !!(negOnly && negOnly.checked);
    var rows = [];
    keys.forEach(function (key) {
      if (filterCluster && key !== filterCluster) return;
      groups[key].sort(function (a, b2) { return Number(b2.silhouette) - Number(a.silhouette); });
      groups[key].forEach(function (row) { rows.push(row); });
    });
    var negatives = rows.filter(function (row) { return Number(row.silhouette) < 0; });
    var shown = rows.filter(function (row) { return !onlyNeg || Number(row.silhouette) < 0; });
    var omitted = 0;
    if (shown.length > 160 && host.dataset.showAll !== "1") {
      var kept = [];
      var byCluster = {};
      shown.forEach(function (row) {
        if (Number(row.silhouette) < 0) kept.push(row);
        else {
          var key = row.cluster;
          byCluster[key] = byCluster[key] || [];
          byCluster[key].push(row);
        }
      });
      Object.keys(byCluster).forEach(function (key) {
        kept = kept.concat(byCluster[key].slice(0, 24));
      });
      omitted = shown.length - kept.length;
      shown = kept;
    }
    if (allBtn) allBtn.textContent = host.dataset.showAll === "1" ? "Show compact" : "Show every case";
    var width = Math.max(320, host.clientWidth || 480);
    var rowH = shown.length > 80 ? Math.max(1.4, Math.min(6, 300 / Math.max(1, shown.length))) : 6;
    var height = Math.max(80, 28 + shown.length * rowH);
    var left = 28;
    var right = width - 8;
    var span = right - left;
    function xOf(v) { return left + ((Number(v) + 1) / 2) * span; }
    var avg = act.block && act.block.quality ? Number(act.block.quality.silhouette) : NaN;
    var svg = ['<svg width="100%" viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="Observation silhouette">'];
    [-1, -0.5, 0, 0.5, 1].forEach(function (tick) {
      var x = xOf(tick);
      svg.push('<line x1="' + x.toFixed(1) + '" y1="16" x2="' + x.toFixed(1) + '" y2="' + (height - 6) + '" stroke="rgba(255,255,255,.18)"/>');
      svg.push('<text x="' + x.toFixed(1) + '" y="12" text-anchor="middle" fill="currentColor" font-size="10">' + tick + "</text>");
    });
    if (isFinite(avg)) {
      var ax = xOf(avg);
      svg.push('<line x1="' + ax.toFixed(1) + '" y1="16" x2="' + ax.toFixed(1) + '" y2="' + (height - 6) + '" stroke="#f0bb70" stroke-dasharray="4 3"/>');
    }
    shown.forEach(function (row, i) {
      var s = Number(row.silhouette);
      if (!isFinite(s)) s = 0;
      var y = 18 + i * rowH;
      var x1 = xOf(Math.min(0, s));
      var x2 = xOf(Math.max(0, s));
      var color = s < 0 ? "#fb7185" : PALETTE[(Number(row.cluster) - 1) % PALETTE.length];
      svg.push('<rect x="' + x1.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(1, x2 - x1).toFixed(1) + '" height="' + Math.max(1, rowH - 0.6).toFixed(1) + '" fill="' + color + '" data-excel-row="' + row.excelRow + '" data-sil="' + s.toFixed(3) + '" data-cluster="' + row.cluster + '" style="cursor:pointer;"><title>Row ' + row.excelRow + " · " + s.toFixed(3) + "</title></rect>");
    });
    svg.push("</svg>");
    var eligible = rows.length;
    var pct = eligible ? (100 * negatives.length / eligible).toFixed(1) : "0.0";
    var note = negatives.length + " negative case" + (negatives.length === 1 ? "" : "s") + " (" + pct + "% of " + eligible + ").";
    if (onlyNeg) note += " Showing negative cases only.";
    if (omitted > 0) note += " " + omitted + " positive cases are collapsed. All negative cases stay in the plot.";
    host.innerHTML = svg.join("") + '<p class="km-quiet">' + note + "</p>";
    host.querySelectorAll("[data-excel-row]").forEach(function (node) {
      node.addEventListener("click", function () {
        var row = Number(node.getAttribute("data-excel-row"));
        var s = node.getAttribute("data-sil");
        var cluster = node.getAttribute("data-cluster");
        if (detail) detail.textContent = "Row " + row + " · Cluster " + cluster + " · silhouette " + s;
        window.clusterFocusExcelRows([row], "case");
      });
    });
  }

  function paintSilhouette(host) {
    if (host && host.id === "kmSilhouettePlot") {
      paintDiagnosticSilhouette(host);
      return;
    }
    var act = active();
    if (!host || !act) return;
    var audit = (bundle().analyst && bundle().analyst.caseAudit) || null;
    if (!audit || !audit.length) {
      var per = (act.block.quality && act.block.quality.silhouettePerCluster) || [];
      host.innerHTML = per.length
        ? "<div class='section-note'>Case-level bars are available up to 1,500 cases. Cluster averages: " +
          per.map(function (v, i) { return personaName(i) + " " + (v == null ? "—" : Number(v).toFixed(3)); }).join(" · ") + "</div>"
        : "<div class='section-note'>No silhouette values for this solution.</div>";
      return;
    }
    var groups = {};
    audit.forEach(function (row) {
      var key = row.cluster;
      if (!groups[key]) groups[key] = [];
      groups[key].push(row);
    });
    var keys = Object.keys(groups).map(Number).sort(function (a, b) { return a - b; });
    var width = Math.max(640, host.clientWidth || 720);
    var rowH = 7;
    var totalBars = audit.length;
    var height = 28 + totalBars * rowH + keys.length * 16;
    var svg = ['<svg width="100%" viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="Silhouette plot">'];
    var y = 16;
    var maxAbs = 1;
    keys.forEach(function (key) {
      svg.push('<text x="8" y="' + y + '" fill="#fdba74" font-size="11" font-weight="700" data-sil-cluster="' + key + '" style="cursor:pointer;">' + personaName(key - 1) + "</text>");
      y += 14;
      groups[key].sort(function (a, b2) { return Number(b2.silhouette) - Number(a.silhouette); });
      groups[key].forEach(function (row) {
        var s = Number(row.silhouette);
        if (!isFinite(s)) s = 0;
        var mag = Math.min(1, Math.abs(s));
        var w = mag * (width - 150);
        var x = s >= 0 ? 120 : 120 - w;
        var color = s < 0 ? "#fb7185" : PALETTE[(key - 1) % PALETTE.length];
        svg.push('<rect x="' + x.toFixed(1) + '" y="' + y + '" width="' + Math.max(1, w).toFixed(1) + '" height="' + (rowH - 1) + '" fill="' + color + '" data-excel-row="' + row.excelRow + '" data-sil-cluster="' + key + '" data-negative="' + (s < 0 ? "1" : "0") + '" style="cursor:pointer;"><title>' + personaName(key - 1) + " · row " + row.excelRow + " · " + s.toFixed(3) + "</title></rect>");
        y += rowH;
      });
      y += 6;
    });
    svg.push('<line x1="120" y1="8" x2="120" y2="' + (height - 8) + '" stroke="rgba(255,255,255,.35)" />');
    svg.push("</svg>");
    host.innerHTML = svg.join("");
    host.querySelectorAll("[data-excel-row]").forEach(function (node) {
      node.addEventListener("click", function () {
        var row = Number(node.getAttribute("data-excel-row"));
        var negative = node.getAttribute("data-negative") === "1";
        if (negative) {
          var rows = [];
          host.querySelectorAll('[data-negative="1"]').forEach(function (bar) { rows.push(Number(bar.getAttribute("data-excel-row"))); });
          window.clusterFocusExcelRows(rows, "borderline");
        } else {
          window.clusterFocusExcelRows([row], "case");
        }
      });
    });
    host.querySelectorAll("text[data-sil-cluster]").forEach(function (node) {
      node.addEventListener("click", function () {
        var key = node.getAttribute("data-sil-cluster");
        var rows = (groups[key] || []).map(function (r) { return r.excelRow; });
        window.clusterFocusExcelRows(rows, "cluster");
      });
    });
    if (!isFinite(maxAbs)) maxAbs = 1;
  }

  function showAudit(rows) {
    auditRows = (rows || []).filter(function (r) { return r > 0; });
    var bar = document.getElementById("wfAuditBar");
    var btn = document.getElementById("wfHighlightBtn");
    if (!bar || !btn) return;
    bar.hidden = !auditRows.length;
    btn.textContent = "Highlight in Excel (" + auditRows.length + " row" + (auditRows.length === 1 ? "" : "s") + ")";
  }

  window.clusterFocusExcelRows = function (rows) {
    var list = (rows || []).filter(function (r, i, arr) { return r > 0 && arr.indexOf(r) === i; });
    showAudit(list);
    try {
      if (typeof Office !== "undefined" && Office.context && Office.context.ui && Office.context.ui.messageParent) {
        Office.context.ui.messageParent(JSON.stringify({ action: "clusterHighlightRows", rows: list }));
      }
    } catch (e) {}
  };

  window.clusterFocusFromExcel = function (excelRow) {
    var row = Number(excelRow);
    if (!row) return;
    document.querySelectorAll("[data-excel-row]").forEach(function (node) {
      node.setAttribute("stroke", Number(node.getAttribute("data-excel-row")) === row ? "#fff" : "none");
      node.setAttribute("stroke-width", "1");
    });
    showAudit([row]);
  };

  function toWork(value, j, scale) {
    if (!scale || scale.mode === "raw") return value;
    if (scale.mode === "minmax") {
      var span = scale.max[j] - scale.min[j];
      return span > 1e-12 ? (value - scale.min[j]) / span : 0;
    }
    if (scale.mode === "robust") return scale.iqr[j] > 1e-12 ? (value - scale.median[j]) / scale.iqr[j] : 0;
    return scale.sd[j] > 1e-12 ? (value - scale.mean[j]) / scale.sd[j] : 0;
  }

  function fromWork(z, j, scale) {
    if (!scale || scale.mode === "raw") return z;
    if (scale.mode === "minmax") return z * (scale.max[j] - scale.min[j]) + scale.min[j];
    if (scale.mode === "robust") return z * scale.iqr[j] + scale.median[j];
    return z * scale.sd[j] + scale.mean[j];
  }

  function distance(a, b, inv) {
    var s = 0;
    for (var j = 0; j < a.length; j++) {
      var d = a[j] - b[j];
      s += d * d;
    }
    var euclid = Math.sqrt(s);
    var maha = null;
    if (inv && inv.length === a.length) {
      var diff = a.map(function (v, i) { return v - b[i]; });
      var t = inv.map(function (row) { return row.reduce(function (acc, v, i) { return acc + v * diff[i]; }, 0); });
      var q = diff.reduce(function (acc, v, i) { return acc + v * t[i]; }, 0);
      maha = q > 0 ? Math.sqrt(q) : 0;
    }
    return { euclid: euclid, maha: maha };
  }

  function displayNumber(v) {
    if (!isFinite(v)) return "";
    var abs = Math.abs(v);
    var digits = abs >= 100 ? 1 : (abs >= 10 ? 2 : 3);
    return Number(v).toFixed(digits);
  }

  function renderScenario() {
    var host = document.getElementById("wfScenarioInputs");
    var a = bundle() && bundle().analyst;
    if (!host || !a || !a.columnStats) return;
    if (scenario.length !== a.columnStats.length) {
      scenario = a.columnStats.map(function (col) { return col.mean; });
    }
    if (!host.dataset.built || host.childElementCount !== a.columnStats.length) {
      host.innerHTML = "";
      a.columnStats.forEach(function (col, j) {
        var row = document.createElement("label");
        row.className = "wf-slider";
        var lo = col.min, hi = col.max;
        if (!(hi > lo)) { lo = col.mean - 1; hi = col.mean + 1; }
        row.innerHTML = "<span>" + col.name + "</span>" +
          '<input type="range" min="' + lo + '" max="' + hi + '" step="' + ((hi - lo) / 200) + '" value="' + scenario[j] + '" data-j="' + j + '">' +
          '<input type="number" step="any" data-num="' + j + '" value="' + displayNumber(scenario[j]) + '">';
        host.appendChild(row);
      });
      host.dataset.built = "1";
      host.querySelectorAll("input").forEach(function (input) {
        input.addEventListener("input", function () {
          var j = Number(input.getAttribute("data-j") || input.getAttribute("data-num"));
          if (input.type === "number" && String(input.value).trim() === "") {
            scenario[j] = NaN;
            scoreScenario();
            return;
          }
          scenario[j] = Number(input.value);
          var range = host.querySelector('input[type="range"][data-j="' + j + '"]');
          var num = host.querySelector('input[type="number"][data-num="' + j + '"]');
          if (range && input !== range && isFinite(scenario[j])) range.value = String(scenario[j]);
          if (num && input !== num && isFinite(scenario[j]) && document.activeElement !== num) num.value = displayNumber(scenario[j]);
          scoreScenario();
        });
        if (input.type === "number") {
          input.addEventListener("focus", function () {
            var j = Number(input.getAttribute("data-num"));
            if (isFinite(scenario[j])) input.value = String(scenario[j]);
          });
          input.addEventListener("blur", function () {
            var j = Number(input.getAttribute("data-num"));
            if (isFinite(scenario[j])) input.value = displayNumber(scenario[j]);
          });
        }
      });
    }
    scoreScenario();
  }

  function scoreScenario() {
    var out = document.getElementById("wfScenarioOut");
    var table = document.getElementById("wfScenarioTable");
    var a = bundle() && bundle().analyst;
    if (!out || !a || !a.centroidsWork || !a.centroidsWork.length) return;
    if (scenario.some(function (v) { return !isFinite(v); })) {
      out.textContent = "Enter a numeric value for every variable.";
      if (table) table.innerHTML = "";
      return;
    }
    var work = scenario.map(function (v, j) { return toWork(v, j, a.scale); });
    var scored = a.centroidsWork.map(function (center, i) {
      var d = distance(work, center, a.covarianceInv);
      return { i: i, euclid: d.euclid, maha: d.maha };
    }).sort(function (p, q) { return p.euclid - q.euclid; });
    var best = scored[0];
    var alt = scored[1];
    var margin = alt ? (alt.euclid - best.euclid) : null;
    var warnings = [];
    scenario.forEach(function (v, j) {
      var col = a.columnStats[j];
      if (!col || !isFinite(v)) return;
      if (v < col.min || v > col.max) warnings.push(col.name + " is outside the observed range");
    });
    var maxD = scored.reduce(function (m, row) { return Math.max(m, row.euclid); }, 0) || 1;
    var approx = kmeansNav() ? "" : " · new-case approximation, not a new tree cut";
    out.innerHTML = '<div class="km-assigned" style="color:' + PALETTE[best.i % PALETTE.length] + '">' + personaName(best.i) +
      "<small>Nearest centroid" + approx + "</small></div>" +
      (alt ? ('<p class="km-quiet">Second nearest: ' + personaName(alt.i) + " · distance margin " + margin.toFixed(3) + " (how much closer the nearest centroid is). Euclidean distance in the fitted space, not a probability.</p>") : "") +
      (warnings.length ? ('<p class="km-quiet">' + warnings.join(". ") + ".</p>") : "");
    var bars = scored.map(function (row) {
      var pct = Math.max(4, Math.min(100, 100 * row.euclid / maxD));
      return '<div class="km-metric"><span style="color:' + PALETTE[row.i % PALETTE.length] + '">' + personaName(row.i) +
        '</span><div class="km-bar"><i style="width:' + pct.toFixed(1) + "%;background:" + PALETTE[row.i % PALETTE.length] + '"></i></div><b>' +
        row.euclid.toFixed(3) + "</b></div>";
    }).join("");
    var html = '<details><summary>Mahalanobis, supplemental</summary><table class="analysis-table"><thead><tr><th>Cluster</th><th>Euclidean</th><th>Mahalanobis</th></tr></thead><tbody>';
    scored.forEach(function (row) {
      html += "<tr><td>" + personaName(row.i) + "</td><td>" + row.euclid.toFixed(3) + "</td><td>" +
        (row.maha == null ? "—" : row.maha.toFixed(3)) + "</td></tr>";
    });
    if (table) table.innerHTML = bars + html + "</tbody></table></details>";
  }

  window.resetWorkflowScenario = function () {
    var a = bundle() && bundle().analyst;
    scenario = a && a.columnStats ? a.columnStats.map(function (col) { return col.mean; }) : [];
    var host = document.getElementById("wfScenarioInputs");
    if (host) host.dataset.built = "";
    renderScenario();
  };

  window.resetWorkflowToAssignedCentroid = function () {
    var a = bundle() && bundle().analyst;
    if (!a || !a.centroidsWork || !a.centroidsWork.length || !a.columnStats) return;
    if (scenario.length !== a.columnStats.length) scenario = a.columnStats.map(function (col) { return col.mean; });
    var work = scenario.map(function (v, j) { return toWork(v, j, a.scale); });
    var best = 0;
    var bestD = Infinity;
    a.centroidsWork.forEach(function (center, i) {
      var d = distance(work, center, null).euclid;
      if (d < bestD) { bestD = d; best = i; }
    });
    scenario = a.centroidsWork[best].map(function (z, j) { return fromWork(z, j, a.scale); });
    var host = document.getElementById("wfScenarioInputs");
    if (host) host.dataset.built = "";
    renderScenario();
  };

  window.setWorkflowProfileView = function (mode) {
    profileView = mode === "heat" ? "heat" : "snake";
    renderProfiles();
  };

  function wireAuditButtons() {
    var highlight = document.getElementById("wfHighlightBtn");
    var exclude = document.getElementById("wfExcludeBtn");
    var reset = document.getElementById("wfResetAudit");
    if (highlight && !highlight.dataset.bound) {
      highlight.dataset.bound = "1";
      highlight.addEventListener("click", function () { window.clusterFocusExcelRows(auditRows); });
    }
    if (exclude && !exclude.dataset.bound) {
      exclude.dataset.bound = "1";
      exclude.addEventListener("click", function () {
        auditRows.forEach(function (row) { if (excludedRows.indexOf(row) < 0) excludedRows.push(row); });
        sendWorkspace({ excludeExcelRows: excludedRows.slice() });
      });
    }
    if (reset && !reset.dataset.bound) {
      reset.dataset.bound = "1";
      reset.addEventListener("click", function () {
        excludedRows = [];
        auditRows = [];
        showAudit([]);
        sendWorkspace({ excludeExcelRows: [] });
      });
    }
  }

  function mountWriteButton() {
    var body = document.getElementById("sbOutputToolsBody");
    if (!body || document.getElementById("sbWriteClustersBtn")) return false;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = "sbWriteClustersBtn";
    btn.className = "sb-bottom-btn";
    btn.innerHTML = '<i class="fa-solid fa-file-excel"></i><span class="sb-item-label">Write Cluster Assignments &amp; Distances to Excel</span>';
    btn.addEventListener("click", function () {
      var names = (active() && active().block.sizes ? active().block.sizes : []).map(function (_, i) { return personaName(i); });
      try {
        if (typeof Office !== "undefined" && Office.context && Office.context.ui && Office.context.ui.messageParent) {
          Office.context.ui.messageParent(JSON.stringify({ action: "clusterWriteAssignments", names: names }));
        }
      } catch (e) {}
    });
    body.appendChild(btn);
    return true;
  }

  window.clusterPreviewK = queueK;
  window.clusterSendWorkspace = sendWorkspace;
  window.clusterConvexHull = hull;

  window.renderClusterWorkflow = function () {
    renderFeatureStrip();
    var key = typeof _currentNavKey === "string" ? _currentNavKey : "";
    if (key === "wf-selection" || key === "km-select") renderSelection();
    if (key === "wf-profiles" || key === "km-profiles" || key === "hi-profiles") renderProfiles();
    if (key === "wf-map") { renderMap(); renderSilhouette(); }
    if (key === "hi-separation") renderSilhouette();
    if (key === "km-map") renderSilhouette();
    if (key === "km-diagnostics") renderSilhouette();
    if (key === "wf-assign" || key === "km-assign" || key === "hi-assign") renderScenario();
    wireAuditButtons();
  };

  function boot() {
    if (typeof window.populateClusterBundle === "function" && !window.populateClusterBundle._workflow) {
      var original = window.populateClusterBundle;
      var wrapped = function (data) {
        original(data);
        var host = document.getElementById("wfScenarioInputs");
        if (host) host.dataset.built = "";
        scenario = [];
        renderFeatureStrip();
        if (typeof _currentNavKey === "string" && (_currentNavKey.indexOf("wf-") === 0 || _currentNavKey.indexOf("hi-") === 0)) window.renderClusterWorkflow();
      };
      wrapped._workflow = true;
      window.populateClusterBundle = wrapped;
    }
    renderFeatureStrip();
    if (mountWriteButton()) return;
    var obs = new MutationObserver(function () {
      if (mountWriteButton()) obs.disconnect();
    });
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
