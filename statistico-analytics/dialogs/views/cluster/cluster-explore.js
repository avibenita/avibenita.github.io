/* K-means exploration layer: shared cluster focus, profile discrimination,
   observation inspection, k preview, and the stability explorer.
   Mathematics stay in the task-pane engine. */
(function () {
  var PALETTE = ["#2dd4bf", "#60a5fa", "#fbbf24", "#fb7185", "#a78bfa", "#4ade80", "#f97316", "#38bdf8", "#e879f9", "#94a3b8"];
  var REF_KEY = "statisticoKmReference";

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function bundle() { return window.lastClusterBundle || null; }

  function kmeansActive() {
    return typeof _activeClusterMethod === "undefined" || _activeClusterMethod === "kmeans";
  }

  function nameOf(i) {
    return typeof personaName === "function" ? personaName(i) : ("Cluster " + (i + 1));
  }

  function focus() {
    return typeof window.__kmFocusCluster === "number" ? window.__kmFocusCluster : null;
  }

  function toWork(value, j, scale) {
    if (!scale || scale.mode === "raw") return value;
    if (scale.mode === "minmax") {
      var span = scale.max[j] - scale.min[j];
      return span > 1e-12 ? (value - scale.min[j]) / span : 0;
    }
    if (scale.mode === "robust") return scale.iqr[j] > 1e-12 ? (value - scale.median[j]) / scale.iqr[j] : 0;
    return scale.sd[j] > 1e-12 ? (value - scale.mean[j]) / scale.sd[j] : 0;
  }

  function euclid(a, b) {
    var s = 0;
    for (var j = 0; j < a.length; j++) {
      var d = a[j] - b[j];
      s += d * d;
    }
    return Math.sqrt(s);
  }

  function quantile(values, p) {
    var s = values.slice().sort(function (a, b) { return a - b; });
    if (!s.length) return null;
    var pos = (s.length - 1) * p;
    var lo = Math.floor(pos);
    var hi = Math.ceil(pos);
    if (lo === hi) return s[lo];
    return s[lo] * (hi - pos) + s[hi] * (pos - lo);
  }

  function readReference() {
    try {
      var raw = sessionStorage.getItem(REF_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function currentSnapshot() {
    var b = bundle();
    var a = b && b.analyst;
    var member = a && a.membership;
    if (!b || !member || !member.excelRows || !member.labels) return null;
    var summary = b.summary || {};
    var quality = b.kmeans && b.kmeans.quality;
    return {
      ids: member.excelRows.slice(),
      labels: member.labels.slice(),
      k: summary.k,
      scaling: a.scaling || summary.scaling || "",
      init: summary.init || "default",
      seed: summary.seed,
      variables: (a.includedSourceIndices || []).slice().sort(function (x, y) { return x - y; }).join(","),
      names: ((a.variables || []).filter(function (v) { return v.included; }).map(function (v) { return v.name; })),
      silhouette: quality && quality.silhouette,
      explained: quality && quality.explainedVariance,
      truncated: !!member.truncated
    };
  }

  function paintCards() {
    var host = document.getElementById("kmClusterCards");
    var b = bundle();
    if (!host || !kmeansActive() || !b || !b.kmeans || !b.kmeans.sizes) {
      if (host) host.innerHTML = "";
      var emptyComp = document.getElementById("kmComposition");
      if (emptyComp) { emptyComp.hidden = true; emptyComp.innerHTML = ""; }
      var emptyKpis = document.getElementById("kmOverviewKpis");
      if (emptyKpis) emptyKpis.innerHTML = "";
      return;
    }
    var km = b.kmeans;
    var n = km.sizes.reduce(function (s, v) { return s + v; }, 0) || 1;
    var sil = (km.quality && km.quality.silhouettePerCluster) || [];
    var series = km.profile && km.profile.series || [];
    var cats = km.profile && km.profile.categories || [];
    var selected = focus();
    host.innerHTML = km.sizes.map(function (count, i) {
      var best = null;
      var bestAbs = -1;
      var row = series[i] && series[i].data || [];
      row.forEach(function (v, j) {
        var z = Number(v);
        if (!isFinite(z)) return;
        if (Math.abs(z) > bestAbs) {
          bestAbs = Math.abs(z);
          best = cats[j] + (z >= 0 ? " high" : " low");
        }
      });
      var silText = sil[i] == null || !isFinite(Number(sil[i])) ? "—" : Number(sil[i]).toFixed(2);
      return '<button type="button" class="km-card' + (selected === i ? " selected" : "") + '" data-cluster="' + i + '">' +
        '<span class="km-card-name" style="color:' + PALETTE[i % PALETTE.length] + '">' + esc(nameOf(i)) + "</span>" +
        '<strong>' + count + "</strong>" +
        "<small>" + (100 * count / n).toFixed(1) + "% · silhouette " + silText + "</small>" +
        "<small>" + (best ? esc(best) : "No distinctive variable") + "</small></button>";
    }).join("");
    host.querySelectorAll("[data-cluster]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        window.kmSelectCluster(Number(btn.getAttribute("data-cluster")));
      });
    });
    var comp = document.getElementById("kmComposition");
    if (comp) {
      comp.hidden = false;
      comp.innerHTML = km.sizes.map(function (count, i) {
        return '<button type="button" data-cluster="' + i + '" class="' + (selected === i ? "selected" : "") + '" style="--w:' + count + ';background:' + PALETTE[i % PALETTE.length] + '" title="' + count + ' observations">C' + (i + 1) + ' · ' + (100 * count / n).toFixed(1) + '%</button>';
      }).join("");
      comp.querySelectorAll("[data-cluster]").forEach(function (btn) {
        btn.addEventListener("click", function () { window.kmSelectCluster(Number(btn.getAttribute("data-cluster"))); });
      });
    }
    var kpis = document.getElementById("kmOverviewKpis");
    var sep = document.getElementById("kmSepNote");
    var q = km.quality || {};
    var silN = Number(q.silhouette);
    var explained = Number(q.explainedVariance);
    var conv = q.converged === true ? "Yes" : (q.converged === false ? "No" : "—");
    if (q.iterations != null) conv += " · " + q.iterations;
    if (kpis) {
      kpis.innerHTML = '<div class="dx-kpi"><small>Cases</small><strong>' + n + '</strong></div>' +
        '<div class="dx-kpi"><small>Silhouette</small><strong>' + (isFinite(silN) ? silN.toFixed(3) : "—") + '</strong></div>' +
        '<div class="dx-kpi" title="Between SS / total SS in the fitted feature space"><small>Explained SS</small><strong>' + (isFinite(explained) ? Math.round(explained * 100) + "%" : "—") + "</strong></div>" +
        '<div class="dx-kpi"><small>Converged</small><strong>' + conv + "</strong></div>";
    }
    if (sep) sep.textContent = isFinite(silN) && silN < 0.25 ? "Average silhouette is below this view's 0.25 threshold." : "";
  }

  function paintProfiles() {
    var b = bundle();
    var heat = document.getElementById("kmCentroidHeat");
    var disc = document.getElementById("kmDisc");
    var pair = document.getElementById("kmPair");
    var drill = document.getElementById("kmDrill");
    if (!kmeansActive() || !b || !b.kmeans) {
      [heat, disc, pair, drill].forEach(function (el) { if (el) el.innerHTML = ""; });
      return;
    }
    var prof = b.kmeans.profile || {};
    var cats = prof.categories || [];
    var zSeries = prof.series || [];
    var selected = focus();
    if (heat) {
      var html = '<div class="km-block-title">Centroid heatmap · standardised</div><div class="km-scroll"><table class="wf-heat"><thead><tr><th>Cluster</th>';
      cats.forEach(function (c) { html += "<th>" + esc(c) + "</th>"; });
      html += "</tr></thead><tbody>";
      zSeries.forEach(function (s, i) {
        html += '<tr class="' + (selected === i ? "km-focus-row" : "") + '" data-cluster="' + i + '"><th style="color:' + PALETTE[i % PALETTE.length] + '">' + esc(nameOf(i)) + "</th>";
        (s.data || []).forEach(function (v) {
          var z = Number(v);
          var alpha = isFinite(z) ? Math.min(0.72, Math.abs(z) / 2.4) : 0;
          var bg = !isFinite(z) ? "transparent" : (z >= 0 ? "rgba(96,165,250," + alpha.toFixed(2) + ")" : "rgba(251,113,133," + alpha.toFixed(2) + ")");
          html += '<td style="background:' + bg + ';">' + (isFinite(z) ? z.toFixed(2) : "—") + "</td>";
        });
        html += "</tr>";
      });
      heat.innerHTML = html + "</tbody></table></div>";
      heat.querySelectorAll("[data-cluster]").forEach(function (row) {
        row.addEventListener("click", function () { window.kmSelectCluster(Number(row.getAttribute("data-cluster"))); });
      });
    }
    if (disc) {
      var vars = ((b.analyst && b.analyst.variables) || []).filter(function (v) { return v.included; });
      var rows = vars.map(function (v) {
        var eta = Number(v.eta2);
        return { name: v.name, eta: isFinite(eta) ? eta : null, constant: !(Number(v.variance) > 1e-12) };
      }).sort(function (a, b2) { return (b2.eta || 0) - (a.eta || 0); });
      var body = rows.map(function (v) {
        var pct = v.eta == null ? 0 : Math.max(0, Math.min(100, v.eta * 100));
        var label = v.constant ? "constant" : (v.eta == null ? "—" : pct.toFixed(0) + "%");
        return '<div class="km-metric"><span>' + esc(v.name) + '</span><div class="km-bar"><i style="width:' + pct.toFixed(1) + '%"></i></div><b>' + label + "</b></div>";
      }).join("");
      disc.innerHTML = '<div class="km-block-title">Variable discrimination</div><p class="km-quiet">Between-cluster SS / total SS. Descriptive only.</p>' + body;
    }
    if (pair && zSeries.length >= 2) {
      var left = window.__kmPairA == null ? 0 : window.__kmPairA;
      var right = window.__kmPairB == null ? 1 : window.__kmPairB;
      var options = zSeries.map(function (_, i) { return '<option value="' + i + '">' + esc(nameOf(i)) + "</option>"; }).join("");
      var diff = "";
      if (zSeries[left] && zSeries[right]) {
        diff = cats.map(function (c, j) {
          var d = Number(zSeries[left].data[j]) - Number(zSeries[right].data[j]);
          return { name: c, d: d };
        }).filter(function (row) { return isFinite(row.d); }).sort(function (a, b2) { return Math.abs(b2.d) - Math.abs(a.d); }).slice(0, 6).map(function (row) {
          return "<div class=\"km-metric\"><span>" + esc(row.name) + "</span><b>" + (row.d >= 0 ? "+" : "") + row.d.toFixed(2) + " z</b></div>";
        }).join("");
      }
      pair.innerHTML = '<div class="km-block-title">Pairwise comparison · standardised means</div><div class="km-inline"><select id="kmPairA">' + options + '</select><select id="kmPairB">' + options + "</select></div>" + diff;
      var aSel = document.getElementById("kmPairA");
      var bSel = document.getElementById("kmPairB");
      if (aSel) aSel.value = String(left);
      if (bSel) bSel.value = String(Math.min(right, zSeries.length - 1));
      function keep(evt) {
        window.__kmPairA = Number(aSel.value);
        window.__kmPairB = Number(bSel.value);
        if (evt) paintProfiles();
      }
      if (aSel) aSel.addEventListener("change", keep);
      if (bSel) bSel.addEventListener("change", keep);
    } else if (pair) pair.innerHTML = "";
    if (drill) paintDrill(drill, b, cats);
  }

  function paintDrill(host, b, cats) {
    var sc = b.scatter || {};
    var labels = b.kmeans.scatterLabels || [];
    if (!sc.points || !sc.points.length || !cats.length) {
      host.innerHTML = "";
      return;
    }
    var j = window.__kmDrillVar || 0;
    if (j >= cats.length) j = 0;
    var options = cats.map(function (c, i) { return '<option value="' + i + '">' + esc(c) + "</option>"; }).join("");
    var groups = [];
    for (var i = 0; i < Math.min(labels.length, sc.points.length); i++) {
      var c = labels[i];
      var v = Number(sc.points[i][j]);
      if (!isFinite(v) || c < 0) continue;
      if (!groups[c]) groups[c] = [];
      groups[c].push(v);
    }
    var shown = sc.displayedCases != null ? sc.displayedCases : sc.points.length;
    var total = sc.totalCases != null ? sc.totalCases : shown;
    var table = groups.map(function (vals, i) {
      if (!vals || !vals.length) return "";
      return "<tr><td>" + esc(nameOf(i)) + "</td><td>" + vals.length + "</td><td>" + quantile(vals, 0).toFixed(2) +
        "</td><td>" + quantile(vals, 0.25).toFixed(2) + "</td><td>" + quantile(vals, 0.5).toFixed(2) +
        "</td><td>" + quantile(vals, 0.75).toFixed(2) + "</td><td>" + quantile(vals, 1).toFixed(2) + "</td></tr>";
    }).join("");
    var compact = document.documentElement.getAttribute("data-density") === "compact";
    host.innerHTML = '<details class="km-fold"' + (compact ? "" : " open") + '><summary>Distribution drill-down</summary><div class="km-inline"><select id="kmDrillVar">' + options +
      '</select><span class="km-quiet">' + (total > shown ? ("First " + shown + " of " + total + " cases. ") : "") + "Percentiles use the inclusive linear rank.</span></div>" +
      '<table class="analysis-table"><thead><tr><th>Cluster</th><th>n</th><th>Min</th><th>Q1</th><th>Median</th><th>Q3</th><th>Max</th></tr></thead><tbody>' +
      table + "</tbody></table></details>";
    var sel = document.getElementById("kmDrillVar");
    if (sel) {
      sel.value = String(j);
      sel.addEventListener("change", function () {
        window.__kmDrillVar = Number(sel.value);
        paintDrill(host, b, cats);
      });
    }
  }

  function paintInspect() {
    var host = document.getElementById("kmCaseInspect");
    var b = bundle();
    if (!host) return;
    if (!kmeansActive() || !b || window.__kmInspectIndex == null) {
      host.innerHTML = "Select a point, or search a worksheet row, to see original values and distances to every center.";
      return;
    }
    var i = window.__kmInspectIndex;
    var sc = b.scatter || {};
    var point = sc.points && sc.points[i];
    var labels = b.kmeans && b.kmeans.scatterLabels;
    var a = b.analyst || {};
    var centers = a.centroidsWork || [];
    if (!point || !labels || labels[i] == null || !centers.length) {
      host.innerHTML = "That point is outside the plotted cases.";
      return;
    }
    var work = point.map(function (v, j) { return toWork(Number(v), j, a.scale); });
    var scored = centers.map(function (c, idx) { return { i: idx, d: euclid(work, c) }; }).sort(function (p, q) { return p.d - q.d; });
    var excel = sc.excelRows ? sc.excelRows[i] : null;
    var sil = null;
    (a.caseAudit || []).forEach(function (row) {
      if (excel != null && row.excelRow === excel) sil = row.silhouette;
    });
    var names = sc.varNames || [];
    var values = point.map(function (v, j) { return esc(names[j] || ("V" + (j + 1))) + " " + (isFinite(Number(v)) ? Number(v).toFixed(2) : "—"); }).join(" · ");
    var alt = scored[1];
    var margin = alt ? (alt.d - scored[0].d) : null;
    host.innerHTML = "<strong>Row " + (excel == null ? "—" : excel) + "</strong> · " + esc(nameOf(labels[i])) +
      (sil == null || !isFinite(Number(sil)) ? "" : (" · silhouette " + Number(sil).toFixed(3))) +
      "<br>" + values +
      "<br>Fitted distances: " + scored.map(function (row) { return esc(nameOf(row.i)) + " " + row.d.toFixed(3); }).join(" · ") +
      (margin == null ? "" : ("<br>Second nearest " + esc(nameOf(alt.i)) + " · margin " + margin.toFixed(3))) +
      '<br><span class="km-quiet">Distances are in the fitted feature space. They are not membership probabilities. Overlap on the map is a 2-D view.</span>';
  }

  function shownK() {
    var preview = Number(window.__kmPreviewK);
    if (isFinite(preview) && preview >= 2) return preview;
    var summary = bundle() && bundle().summary;
    var k = summary && Number(summary.k);
    return isFinite(k) ? k : 3;
  }

  window.renderKmCandidates = function () {
    var tools = document.getElementById("kmSelectTools");
    var table = document.getElementById("kmCandidates");
    var note = document.getElementById("kmCandidateNote");
    if (!tools || !table) return;
    var apply = document.getElementById("kmApplyK");
    if (!kmeansActive()) {
      tools.style.display = "none";
      if (apply) apply.hidden = true;
      return;
    }
    tools.style.display = "";
    if (apply) apply.hidden = false;
    var rows = (bundle() && bundle().analyst && bundle().analyst.selection) || [];
    var preview = shownK();
    function num(v, digits) {
      return v == null || !isFinite(Number(v)) ? "—" : Number(v).toFixed(digits);
    }
    function best(field, lower) {
      var pick = null;
      rows.forEach(function (row) {
        if (row[field] == null || !isFinite(Number(row[field]))) return;
        if (!pick) pick = row;
        else if (lower ? Number(row[field]) < Number(pick[field]) : Number(row[field]) > Number(pick[field])) pick = row;
      });
      return pick;
    }
    var summary = bundle() && bundle().summary;
    var applied = summary && Number(summary.k);
    if (!isFinite(applied)) applied = preview;
    table.innerHTML = '<thead><tr><th>k</th><th>WCSS</th><th>Silhouette</th><th title="Calinski–Harabasz">CH</th><th title="Davies–Bouldin">DB</th><th title="Smallest cluster. The full size list is on the row.">Min n</th></tr></thead><tbody>' +
      rows.map(function (row) {
        var sizes = Array.isArray(row.sizes) ? row.sizes.join(" / ") : "";
        var classes = [];
        if (Number(row.k) === preview) classes.push("km-focus-row");
        if (row.fit === "applied" || Number(row.k) === applied) classes.push("km-applied");
        var tag = row.fit === "applied" ? " applied" : (Number(row.k) === preview && Number(row.k) !== applied ? " preview" : "");
        return '<tr class="' + classes.join(" ") + '" data-k="' + row.k + '" title="' + esc(sizes ? ("Sizes " + sizes) : "") + '"><td>' + row.k + tag + "</td><td>" + num(row.wcss, 1) + "</td><td>" + num(row.silhouette, 3) +
          "</td><td>" + num(row.calinskiHarabasz, 2) + "</td><td>" + num(row.daviesBouldin, 3) +
          "</td><td>" + (row.minSize == null ? "—" : row.minSize) + "</td></tr>";
      }).join("") + "</tbody>";
    table.querySelectorAll("[data-k]").forEach(function (row) {
      row.addEventListener("click", function () {
        if (typeof window.clusterPreviewK === "function") window.clusterPreviewK(Number(row.getAttribute("data-k")));
      });
    });
    if (!note) return;
    var sil = best("silhouette", false);
    var ch = best("calinskiHarabasz", false);
    var db = best("daviesBouldin", true);
    var picks = [sil, ch, db].filter(Boolean).map(function (row) { return row.k; });
    var unique = picks.filter(function (k, i) { return picks.indexOf(k) === i; });
    var missingSil = rows.some(function (row) { return row.silhouette == null; });
    var missingCh = rows.some(function (row) { return row.calinskiHarabasz == null; });
    var missingDb = rows.some(function (row) { return row.daviesBouldin == null; });
    var bits = ["Active k = " + applied + ". Preview k = " + preview + "."];
    if (sil) bits.push("Highest silhouette: k = " + sil.k + ".");
    if (ch) bits.push("Highest Calinski–Harabasz: k = " + ch.k + ".");
    if (db) bits.push("Lowest Davies–Bouldin: k = " + db.k + ".");
    if (unique.length > 1) bits.push("The criteria disagree.");
    bits.push("No index establishes a universally optimal k.");
    bits.push("The applied k row is that solution. Other rows are a separate k-means++ curve.");
    if (missingSil) bits.push("Silhouette is omitted for some k above 400 cases, and is always shown for the applied k.");
    if (missingCh) bits.push("Calinski–Harabasz is undefined when within-cluster SS is 0 or n is not greater than k.");
    if (missingDb) bits.push("Davies–Bouldin is undefined when two centers have distance 0.");
    var small = rows.filter(function (row) { return row.minSize === 0 || (row.minSize != null && row.minSize < 5); }).map(function (row) { return row.k; });
    if (small.length) bits.push("k " + small.join(", ") + " has an empty or very small cluster.");
    note.textContent = bits.join(" ");
    var status = document.getElementById("wfKStatus");
    if (status) status.textContent = "Active k " + applied + " · Preview k " + preview + (unique.length > 1 ? " · criteria disagree" : "") + ".";
    if (apply) {
      var same = Number(preview) === Number(applied);
      apply.disabled = !rows.length || same;
      apply.textContent = same ? "Applied" : "Apply selected k";
    }
  };

  function flowSvg(flows, kRef, kCur) {
    if (!flows.length) return "";
    var refCounts = [];
    var curCounts = [];
    flows.forEach(function (f) {
      refCounts[f.from] = (refCounts[f.from] || 0) + f.n;
      curCounts[f.to] = (curCounts[f.to] || 0) + f.n;
    });
    var n = flows.reduce(function (s, f) { return s + f.n; }, 0) || 1;
    var height = 220;
    var scale = (height - 36) / n;
    function starts(counts) {
      var y = 28;
      return counts.map(function (v) {
        var p = y;
        y += (v || 0) * scale + 8;
        return p;
      });
    }
    var left = starts(refCounts);
    var right = starts(curCounts);
    var usedL = left.slice();
    var usedR = right.slice();
    var paths = "";
    flows.forEach(function (f, flowIndex) {
      var h = f.n * scale;
      var y1 = usedL[f.from] || 28;
      var y2 = usedR[f.to] || 28;
      paths += '<path data-flow="' + flowIndex + '" d="M92 ' + y1.toFixed(1) + " C240 " + y1.toFixed(1) + ", 360 " + y2.toFixed(1) + ", 508 " + y2.toFixed(1) +
        " L508 " + (y2 + h).toFixed(1) + " C360 " + (y2 + h).toFixed(1) + ", 240 " + (y1 + h).toFixed(1) + ", 92 " + (y1 + h).toFixed(1) +
        ' Z" fill="' + PALETTE[f.from % PALETTE.length] + '" opacity="0.45" style="cursor:pointer"><title>' + f.n + " cases, " +
        (100 * f.n / n).toFixed(1) + '% of common observations</title></path>';
      usedL[f.from] = y1 + h;
      usedR[f.to] = y2 + h;
    });
    var bars = "";
    refCounts.forEach(function (v, i) {
      if (!v) return;
      bars += '<rect x="72" y="' + left[i].toFixed(1) + '" width="20" height="' + (v * scale).toFixed(1) + '" fill="' + PALETTE[i % PALETTE.length] + '"/>';
      bars += '<text x="66" y="' + (left[i] + v * scale / 2).toFixed(1) + '" text-anchor="end" fill="currentColor" font-size="11">C' + (i + 1) + "</text>";
    });
    curCounts.forEach(function (v, i) {
      if (!v) return;
      bars += '<rect x="508" y="' + right[i].toFixed(1) + '" width="20" height="' + (v * scale).toFixed(1) + '" fill="' + PALETTE[i % PALETTE.length] + '"/>';
      bars += '<text x="534" y="' + (right[i] + v * scale / 2).toFixed(1) + '" fill="currentColor" font-size="11">C' + (i + 1) + "</text>";
    });
    return '<svg viewBox="0 0 620 ' + height + '" class="km-flow" role="img" aria-label="Cluster transitions">' +
      '<text x="82" y="16" fill="currentColor" font-size="11">Reference k=' + kRef + '</text><text x="508" y="16" fill="currentColor" font-size="11">Current k=' + kCur + "</text>" +
      paths + bars + "</svg>";
  }

  function scaleName(mode) {
    return { zscore: "Z-score", minmax: "Min–max", robust: "Robust", raw: "Raw" }[mode] || (mode || "—");
  }

  function fmtSil(v) {
    if (v == null || v === "") return "—";
    var n = Number(v);
    return isFinite(n) ? n.toFixed(3) : "—";
  }

  function dxState() {
    window.__kmDx = window.__kmDx || { kind: "subsample", pct: 20, seed: 20261207, k: 4, scale: "raw", variable: "", rows: "" };
    return window.__kmDx;
  }

  function readDxForm() {
    var st = dxState();
    var kind = document.getElementById("kmDxKind");
    var pct = document.getElementById("kmDxPct");
    var seed = document.getElementById("kmDxSeed");
    var k = document.getElementById("kmDxK");
    var scale = document.getElementById("kmDxScale");
    var variable = document.getElementById("kmDxVar");
    var rows = document.getElementById("kmDxRows");
    if (kind) st.kind = kind.value;
    if (pct) st.pct = Number(pct.value) || 20;
    if (seed) st.seed = Number(seed.value) || 20261207;
    if (k) st.k = Number(k.value) || st.k;
    if (scale) st.scale = scale.value;
    if (variable) st.variable = variable.value;
    if (rows) st.rows = rows.value;
    return st;
  }

  function solutionCard(title, snap, other) {
    if (!snap) return '<div class="viz-card"><div class="viz-title">' + title + '</div><p class="km-quiet">Not set.</p></div>';
    var bits = ["K = " + snap.k, scaleName(snap.scaling), "start " + (snap.init || "default")];
    if (snap.init && snap.init !== "default" && snap.seed != null) bits.push("seed " + snap.seed);
    var diff = "";
    if (other) {
      var changed = [];
      if (String(snap.k) !== String(other.k)) changed.push("k");
      if (snap.scaling !== other.scaling) changed.push("scaling");
      if (String(snap.init) !== String(other.init) || String(snap.seed || "") !== String(other.seed || "")) changed.push("start");
      if (snap.variables !== other.variables) changed.push("variables");
      diff = changed.length ? " Differs in " + changed.join(", ") + "." : " Same settings as the other card.";
    }
    return '<div class="viz-card"><div class="viz-title">' + title + "</div><strong>" + esc(bits.join(" · ")) + "</strong>" +
      '<p class="km-quiet">Silhouette ' + fmtSil(snap.silhouette) + " · explained " +
      (snap.explained == null || !isFinite(Number(snap.explained)) ? "—" : Math.round(Number(snap.explained) * 100) + "%") +
      ". " + esc((snap.names || []).join(", ") || "Variables stored as indices.") + esc(diff) + "</p></div>";
  }

  function transitionTable(flows) {
    var rows = [];
    var cols = [];
    flows.forEach(function (f) {
      if (rows.indexOf(f.from) < 0) rows.push(f.from);
      if (cols.indexOf(f.to) < 0) cols.push(f.to);
    });
    rows.sort(function (a, b) { return a - b; });
    cols.sort(function (a, b) { return a - b; });
    var html = '<table class="dx-table"><thead><tr><th>Reference</th>' + cols.map(function (c) {
      return "<th>C" + (c + 1) + "</th>";
    }).join("") + "</tr></thead><tbody>";
    rows.forEach(function (r) {
      html += "<tr><th>C" + (r + 1) + "</th>";
      cols.forEach(function (c) {
        var hit = flows.filter(function (f) { return f.from === r && f.to === c; })[0];
        html += "<td>" + (hit ? hit.n : 0) + "</td>";
      });
      html += "</tr>";
    });
    return html + "</tbody></table>";
  }

  function paintStability() {
    var host = document.getElementById("kmStability");
    if (!host || !kmeansActive()) {
      if (host) host.innerHTML = "";
      return;
    }
    var st = readDxForm();
    var api = window.StatisticoClusterStability;
    var current = currentSnapshot();
    var ref = readReference();
    var cmp = api && current && ref ? api.compareSolutions(ref, current) : null;
    var ari = cmp && cmp.ari != null && isFinite(cmp.ari) ? cmp.ari.toFixed(3) : "—";
    var absent = 0;
    if (ref && current) {
      var curIds = {};
      current.ids.forEach(function (id) { curIds[id] = true; });
      ref.ids.forEach(function (id) { if (!curIds[id]) absent++; });
    }
    var move = "Set the current solution as the reference, then run one experiment. The reference stays until you replace it.";
    if (!current) move = "Re-run K-means from the task pane. This result has no row-level membership.";
    else if (cmp && cmp.nCommon < 2) move = "Fewer than two rows are in both solutions, so adjusted Rand is undefined.";
    else if (cmp && cmp.ari == null) move = "Adjusted Rand is undefined for this pair. A single cluster on both sides has no pairs to score.";
    else if (cmp && !cmp.sameK) {
      move = "k differs, so there is no one-to-one reassignment rate. Flows keep the original labels.";
      if (cmp.splits.length) {
        move += " Splits: " + cmp.splits.map(function (s) {
          return "C" + (s.from + 1) + " → " + s.to.map(function (p) { return "C" + (p.label + 1); }).join(", ");
        }).join("; ") + ".";
      }
      if (cmp.merges.length) {
        move += " Merges: " + cmp.merges.map(function (m) {
          return m.from.map(function (id) { return "C" + (id + 1); }).join(" + ") + " → C" + (m.into + 1);
        }).join("; ") + ".";
      }
    } else if (cmp) {
      move = cmp.unchanged + " matched rows stayed. " + cmp.reassigned + " moved after label matching. Adjusted Rand ignores label order.";
      if (ref.scaling !== current.scaling || ref.variables !== current.variables) move += " Scaling or the variables changed, so this is not initialization stability.";
      else if (String(ref.init) !== String(current.init) || String(ref.seed || "") !== String(current.seed || "")) move += " The start changed on the same rows, so this is initialization stability.";
      else if (absent) move += " This is sampling sensitivity, not a bootstrap.";
    }
    if (absent) move += " " + absent + " reference rows are absent from the alternative. Those are excluded, not reassigned.";
    if (current && current.truncated) move += " Membership was capped, so the index uses the stored rows only.";
    move += " One experiment does not establish general robustness.";
    var vars = (bundle() && bundle().analyst && bundle().analyst.variables) || [];
    var included = vars.filter(function (v) { return v.included; });
    var param = "";
    if (st.kind === "subsample") {
      param = '<label class="wf-k-inline">Exclude % <input id="kmDxPct" type="number" min="5" max="40" value="' + st.pct + '"></label>' +
        '<label class="wf-k-inline">Seed <input id="kmDxSeed" type="number" min="1" step="1" value="' + st.seed + '"></label>';
    } else if (st.kind === "seed") {
      param = '<label class="wf-k-inline">Seed <input id="kmDxSeed" type="number" min="1" step="1" value="' + st.seed + '"></label>';
    } else if (st.kind === "k") {
      param = '<label class="wf-k-inline">K <input id="kmDxK" type="number" min="2" max="10" value="' + st.k + '"></label>';
    } else if (st.kind === "scale") {
      param = '<label class="wf-k-inline">Scaling <select id="kmDxScale">' +
        ["raw", "robust", "minmax", "zscore"].map(function (mode) {
          return '<option value="' + mode + '"' + (st.scale === mode ? " selected" : "") + ">" + scaleName(mode) + "</option>";
        }).join("") + "</select></label>";
    } else if (st.kind === "variable") {
      param = '<label class="wf-k-inline">Drop <select id="kmDxVar">' + included.map(function (v) {
        return '<option value="' + v.sourceIndex + '"' + (String(st.variable) === String(v.sourceIndex) ? " selected" : "") + ">" + esc(v.name) + "</option>";
      }).join("") + "</select></label>";
    } else {
      param = '<label class="wf-k-inline">Rows <input id="kmDxRows" type="text" value="' + esc(st.rows) + '" placeholder="4, 18, 22"></label>';
    }
    var flow = cmp && ref && current ? flowSvg(cmp.flows, ref.k, current.k) : "";
    var matrix = cmp && cmp.flows.length ? transitionTable(cmp.flows) : '<p class="km-quiet">No transition matrix until both solutions share rows.</p>';
    host.innerHTML = '<div class="dx-cards">' + solutionCard("Reference solution", ref, current) + solutionCard("Alternative solution", current, ref) + "</div>" +
      '<div class="viz-card"><div class="viz-title">Experiment</div><div class="km-inline"><label class="wf-k-inline">Kind <select id="kmDxKind">' +
      '<option value="subsample"' + (st.kind === "subsample" ? " selected" : "") + ">Random subsampling</option>" +
      '<option value="seed"' + (st.kind === "seed" ? " selected" : "") + ">Change seed</option>" +
      '<option value="k"' + (st.kind === "k" ? " selected" : "") + ">Change K</option>" +
      '<option value="scale"' + (st.kind === "scale" ? " selected" : "") + ">Change scaling</option>" +
      '<option value="variable"' + (st.kind === "variable" ? " selected" : "") + ">Exclude variable</option>" +
      '<option value="rows"' + (st.kind === "rows" ? " selected" : "") + ">Exclude observations</option>" +
      "</select></label>" + param +
      '<button type="button" id="kmDxRun" class="cut-apply-btn">Run experiment</button></div>' +
      '<p class="km-quiet" id="kmDxHint">A seeded subsample checks sampling sensitivity. A new seed on the same rows checks initialization. Neither is a bootstrap.</p></div>' +
      '<div class="dx-wide"><div class="viz-card"><div class="viz-title">Cluster migration</div>' + (flow || '<p class="km-quiet">Set a reference to draw the flows.</p>') +
      '<p class="km-quiet" id="kmDxFlow">Select a flow to see its count and highlight those rows.</p></div>' +
      '<div class="viz-card"><div class="viz-title">Agreement</div><div class="dx-kpis" style="grid-template-columns:1fr 1fr;">' +
      '<div class="dx-kpi"><small>Adjusted Rand</small><strong>' + ari + "</strong></div>" +
      '<div class="dx-kpi"><small>Common rows</small><strong>' + (cmp ? cmp.nCommon : "—") + "</strong></div>" +
      '<div class="dx-kpi"><small>Retained</small><strong>' + (cmp && cmp.unchanged != null ? cmp.unchanged : "—") + "</strong></div>" +
      '<div class="dx-kpi"><small>Reassigned</small><strong>' + (cmp && cmp.reassigned != null ? cmp.reassigned : "—") + "</strong></div></div>" +
      '<p class="km-quiet">Reference silhouette ' + fmtSil(ref && ref.silhouette) + " · alternative " + fmtSil(current && current.silhouette) + ".</p>" +
      '<p class="km-quiet">' + esc(move) + "</p>" +
      '<div class="viz-title">Transition matrix</div>' + matrix + "</div></div>" +
      '<div class="km-inline"><button type="button" id="kmSetRef">Set reference</button><button type="button" id="kmRestoreRef">Restore reference</button><button type="button" id="kmClearRef">Clear comparison</button></div>';
    var kindSel = document.getElementById("kmDxKind");
    if (kindSel) kindSel.addEventListener("change", function () { readDxForm(); paintStability(); });
    ["kmDxPct", "kmDxSeed", "kmDxK", "kmDxScale", "kmDxVar", "kmDxRows"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("change", readDxForm);
    });
    host.querySelectorAll("[data-flow]").forEach(function (path) {
      path.addEventListener("click", function () {
        var flowRow = cmp.flows[Number(path.getAttribute("data-flow"))];
        var note = document.getElementById("kmDxFlow");
        if (!flowRow) return;
        var pct = cmp.nCommon ? (100 * flowRow.n / cmp.nCommon).toFixed(1) : "0.0";
        if (note) note.textContent = "C" + (flowRow.from + 1) + " → C" + (flowRow.to + 1) + ": " + flowRow.n + " cases (" + pct + "% of common observations).";
        if (flowRow.ids && typeof window.clusterFocusExcelRows === "function") window.clusterFocusExcelRows(flowRow.ids, "flow");
      });
    });
    var run = document.getElementById("kmDxRun");
    if (run) run.addEventListener("click", function () {
      var form = readDxForm();
      var snap = currentSnapshot();
      var hint = document.getElementById("kmDxHint");
      if (!snap || typeof window.clusterSendWorkspace !== "function") return;
      if (form.kind === "subsample") {
        if (!api) return;
        var drop = api.sampleIds(snap.ids, 1 - Math.min(40, Math.max(5, form.pct)) / 100, form.seed).drop;
        window.clusterSendWorkspace({ excludeExcelRows: drop });
        if (hint) hint.textContent = "Running a seeded " + form.pct + "% exclusion. This is sampling sensitivity, not a bootstrap. Excluded rows are not reassigned.";
      } else if (form.kind === "seed") {
        var init = snap.init === "default" ? "kpp" : snap.init;
        window.clusterSendWorkspace({ init: init, seed: form.seed });
        if (hint) hint.textContent = "Running a reproducible " + init + " start with seed " + form.seed + " on the same rows. This is initialization stability.";
      } else if (form.kind === "k") {
        window.clusterSendWorkspace({ k: Math.max(2, Math.min(10, Math.round(form.k))) });
      } else if (form.kind === "scale") {
        window.clusterSendWorkspace({ scaling: form.scale });
      } else if (form.kind === "variable") {
        var keep = included.map(function (v) { return v.sourceIndex; }).filter(function (id) { return String(id) !== String(form.variable); });
        if (keep.length < 1) {
          if (hint) hint.textContent = "At least one variable has to stay in the fit.";
          return;
        }
        var pool = (bundle().analyst.poolSourceIndices || []).slice();
        window.clusterSendWorkspace({ selectedVariableIndices: keep, variablePoolIndices: pool });
      } else {
        var rows = String(form.rows || "").split(/[^0-9]+/).map(Number).filter(function (n) { return n > 0; });
        window.clusterSendWorkspace({ excludeExcelRows: rows });
        if (hint) hint.textContent = rows.length + " listed rows will be excluded from the fit. They are not reassigned.";
      }
    });
    var setBtn = document.getElementById("kmSetRef");
    if (setBtn) setBtn.addEventListener("click", function () {
      var snap = currentSnapshot();
      if (!snap) return;
      try { sessionStorage.setItem(REF_KEY, JSON.stringify(snap)); } catch (e) {}
      paintStability();
    });
    var restoreBtn = document.getElementById("kmRestoreRef");
    if (restoreBtn) restoreBtn.addEventListener("click", function () {
      var saved = readReference();
      if (!saved || typeof window.clusterSendWorkspace !== "function") return;
      var indices = String(saved.variables || "").split(",").map(Number).filter(function (n) { return isFinite(n); });
      var msg = { k: saved.k, scaling: saved.scaling || "zscore", init: saved.init || "default", excludeExcelRows: [] };
      if (indices.length) msg.selectedVariableIndices = indices;
      if (saved.init && saved.init !== "default" && saved.seed != null) msg.seed = saved.seed;
      window.clusterSendWorkspace(msg);
    });
    var clearBtn = document.getElementById("kmClearRef");
    if (clearBtn) clearBtn.addEventListener("click", function () {
      try { sessionStorage.removeItem(REF_KEY); } catch (e) {}
      paintStability();
    });
  }

  function bindSearch() {
    var input = document.getElementById("kmMapSearch");
    if (!input || input.dataset.bound) return;
    input.dataset.bound = "1";
    input.addEventListener("input", function () {
      var q = Number(String(input.value).trim());
      var sc = bundle() && bundle().scatter;
      if (!sc || !isFinite(q)) return;
      var rows = sc.excelRows || [];
      var idx = rows.indexOf(q);
      if (idx < 0 && q >= 1 && q <= rows.length) idx = q - 1;
      if (idx >= 0) window.kmInspectPoint(idx);
    });
  }

  window.kmSelectCluster = function (g) {
    window.__kmFocusCluster = g;
    if (typeof renderProfileFor === "function") renderProfileFor("km");
    if (typeof renderClusterMap === "function") renderClusterMap("km");
    window.renderKmeansExplore();
  };

  window.kmInspectPoint = function (index) {
    window.__kmInspectIndex = index;
    var b = bundle();
    var labels = b && b.kmeans && b.kmeans.scatterLabels;
    var c = labels ? labels[index] : null;
    var changed = c != null && window.__kmFocusCluster !== c;
    if (c != null) window.__kmFocusCluster = c;
    window.renderKmeansExplore();
    if (!changed) return;
    setTimeout(function () {
      if (typeof renderProfileFor === "function") renderProfileFor("km");
      if (typeof renderClusterMap === "function") renderClusterMap("km");
    }, 0);
  };

  window.renderKmeansExplore = function () {
    if (!kmeansActive()) return;
    paintCards();
    paintProfiles();
    paintInspect();
    paintStability();
    window.renderKmCandidates();
    bindSearch();
    var personas = document.getElementById("kmPersonaHost");
    if (personas && typeof window.renderClusterPersonasInto === "function") window.renderClusterPersonasInto(personas);
  };

  function bindDiagnosticsTabs() {
    var root = document.getElementById("tab-km-diagnostics");
    if (!root || root.dataset.dxBound) return;
    root.dataset.dxBound = "1";
    root.querySelectorAll(".dx-tab").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var which = btn.getAttribute("data-dx");
        root.querySelectorAll(".dx-tab").forEach(function (other) {
          other.classList.toggle("active", other === btn);
        });
        var quality = document.getElementById("dx-quality");
        var stability = document.getElementById("dx-stability");
        if (quality) quality.hidden = which !== "quality";
        if (stability) stability.hidden = which !== "stability";
        if (which === "quality" && typeof fitClusterCharts === "function") setTimeout(fitClusterCharts, 60);
      });
    });
  }

  function boot() {
    bindDiagnosticsTabs();
    var prev = window.clusterFocusFromExcel;
    if (!window.clusterFocusFromExcel || !window.clusterFocusFromExcel._kmExplore) {
      var wrapped = function (excelRow) {
        if (typeof prev === "function") prev(excelRow);
        var sc = bundle() && bundle().scatter;
        if (!sc || !sc.excelRows) return;
        var idx = sc.excelRows.indexOf(Number(excelRow));
        if (idx >= 0) window.kmInspectPoint(idx);
      };
      wrapped._kmExplore = true;
      window.clusterFocusFromExcel = wrapped;
    }
    if (typeof window.populateClusterBundle === "function" && !window.populateClusterBundle._kmExplore) {
      var original = window.populateClusterBundle;
      var wrappedPopulate = function (data) {
        window.__kmPreviewK = null;
        original(data);
        window.renderKmeansExplore();
      };
      wrappedPopulate._kmExplore = true;
      wrappedPopulate._workflow = original._workflow;
      window.populateClusterBundle = wrappedPopulate;
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
