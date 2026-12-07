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
    return {
      ids: member.excelRows.slice(),
      labels: member.labels.slice(),
      k: summary.k,
      scaling: a.scaling || summary.scaling || "",
      init: summary.init || "default",
      seed: summary.seed,
      variables: (a.includedSourceIndices || []).slice().sort(function (x, y) { return x - y; }).join(","),
      truncated: !!member.truncated
    };
  }

  function paintCards() {
    var host = document.getElementById("kmClusterCards");
    var b = bundle();
    if (!host || !kmeansActive() || !b || !b.kmeans || !b.kmeans.sizes) {
      if (host) host.innerHTML = "";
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
    host.innerHTML = '<div class="km-block-title">Distribution drill-down</div><div class="km-inline"><select id="kmDrillVar">' + options +
      '</select><span class="km-quiet">' + (total > shown ? ("First " + shown + " of " + total + " cases. ") : "") + "Percentiles use the inclusive linear rank.</span></div>" +
      '<table class="analysis-table"><thead><tr><th>Cluster</th><th>n</th><th>Min</th><th>Q1</th><th>Median</th><th>Q3</th><th>Max</th></tr></thead><tbody>' +
      table + "</tbody></table>";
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
    if (!kmeansActive()) {
      tools.style.display = "none";
      return;
    }
    tools.style.display = "";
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
    table.innerHTML = "<thead><tr><th>k</th><th>WCSS</th><th>Silhouette</th><th>Calinski–Harabasz</th><th>Davies–Bouldin</th><th>Sizes</th><th>Min size</th></tr></thead><tbody>" +
      rows.map(function (row) {
        var sizes = Array.isArray(row.sizes) ? row.sizes.join(" / ") : "—";
        var mark = Number(row.k) === preview ? ' class="km-focus-row"' : "";
        return "<tr" + mark + ' data-k="' + row.k + '"><td>' + row.k + "</td><td>" + num(row.wcss, 1) + "</td><td>" + num(row.silhouette, 3) +
          "</td><td>" + num(row.calinskiHarabasz, 2) + "</td><td>" + num(row.daviesBouldin, 3) + "</td><td>" + esc(sizes) +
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
    var bits = ["Preview k = " + preview + "."];
    if (sil) bits.push("Highest silhouette: k = " + sil.k + ".");
    if (ch) bits.push("Highest Calinski–Harabasz: k = " + ch.k + ".");
    if (db) bits.push("Lowest Davies–Bouldin: k = " + db.k + ".");
    if (unique.length > 1) bits.push("The criteria disagree.");
    bits.push("No index establishes a universally optimal k.");
    if (missingSil) bits.push("Silhouette is omitted for some k above 400 cases, and is always shown for the applied k.");
    if (missingCh) bits.push("Calinski–Harabasz is undefined when within-cluster SS is 0 or n is not greater than k.");
    if (missingDb) bits.push("Davies–Bouldin is undefined when two centers have distance 0.");
    var small = rows.filter(function (row) { return row.minSize === 0 || (row.minSize != null && row.minSize < 5); }).map(function (row) { return row.k; });
    if (small.length) bits.push("k " + small.join(", ") + " has an empty or very small cluster.");
    note.textContent = bits.join(" ");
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
    flows.forEach(function (f) {
      var h = f.n * scale;
      var y1 = usedL[f.from] || 28;
      var y2 = usedR[f.to] || 28;
      paths += '<path d="M92 ' + y1.toFixed(1) + " C240 " + y1.toFixed(1) + ", 360 " + y2.toFixed(1) + ", 508 " + y2.toFixed(1) +
        " L508 " + (y2 + h).toFixed(1) + " C360 " + (y2 + h).toFixed(1) + ", 240 " + (y1 + h).toFixed(1) + ", 92 " + (y1 + h).toFixed(1) +
        ' Z" fill="' + PALETTE[f.from % PALETTE.length] + '" opacity="0.45"><title>' + f.n + " cases</title></path>";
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

  function paintStability() {
    var host = document.getElementById("kmStability");
    if (!host || !kmeansActive()) {
      if (host) host.innerHTML = "";
      return;
    }
    var api = window.StatisticoClusterStability;
    var current = currentSnapshot();
    var ref = readReference();
    var cmp = api && current && ref ? api.compareSolutions(ref, current) : null;
    var ari = cmp && cmp.ari != null && isFinite(cmp.ari) ? cmp.ari.toFixed(3) : "—";
    var common = cmp ? String(cmp.nCommon) : "—";
    var move = "Set the current solution as the reference, then change k, scaling, the start, the variables, or a subsample.";
    if (!current) move = "Re-run K-means from the task pane to compare solutions. This result has no row-level membership.";
    else if (cmp && cmp.nCommon < 2) move = "Fewer than two rows are in both solutions, so adjusted Rand is undefined.";
    else if (cmp && cmp.ari == null) move = "Adjusted Rand is undefined for this pair. A single cluster on both sides has no agreement to score.";
    else if (cmp && !cmp.sameK) {
      move = "k differs, so there is no one-to-one reassignment rate. ";
      if (cmp.splits.length) {
        move += "Splits: " + cmp.splits.map(function (s) {
          return "C" + (s.from + 1) + " → " + s.to.map(function (p) { return "C" + (p.label + 1); }).join(", ");
        }).join("; ") + ". ";
      }
      if (cmp.merges.length) {
        move += "Merges: " + cmp.merges.map(function (m) {
          return m.from.map(function (id) { return "C" + (id + 1); }).join(" + ") + " → C" + (m.into + 1);
        }).join("; ") + ".";
      }
    } else if (cmp) {
      move = cmp.unchanged + " matched rows stayed. " + cmp.reassigned + " moved after label matching. Adjusted Rand ignores label order.";
      if (ref.scaling !== current.scaling || ref.variables !== current.variables) move += " Scaling or the variable set also changed, so this is not initialization stability alone.";
      else if (String(ref.init) !== String(current.init) || String(ref.seed || "") !== String(current.seed || "")) move += " The start changed and the rows did not, so this is initialization stability.";
    }
    var flow = cmp && ref && current ? flowSvg(cmp.flows, ref.k, current.k) : "";
    var matched = cmp && cmp.labelMatched ? " Flows use label-matched clusters." : (cmp && cmp.flows.length ? " Flows keep the original labels because k differs." : "");
    host.innerHTML = '<div class="km-block-title">Stability explorer</div><div class="km-kpis"><div><small>Adjusted Rand</small><strong>' + ari +
      '</strong></div><div><small>Common rows</small><strong>' + common + "</strong></div></div>" + flow +
      '<p class="km-quiet">' + esc(move + matched) + (current && current.truncated ? " Membership was capped, so the index uses the stored rows only." : "") + "</p>" +
      '<div class="km-inline"><button type="button" id="kmSetRef">Set current as reference</button><button type="button" id="kmClearRef">Clear reference</button>' +
      '<button type="button" id="kmSubsample">Refit without a seeded 20%</button><button type="button" id="kmRestoreRows">Restore excluded rows</button></div>' +
      '<p class="km-quiet">The reference stays until you replace or clear it. The subsample changes the current fit only. Initialization stability is a new start on the same rows.</p>';
    var setBtn = document.getElementById("kmSetRef");
    var clearBtn = document.getElementById("kmClearRef");
    var subBtn = document.getElementById("kmSubsample");
    var restoreBtn = document.getElementById("kmRestoreRows");
    if (setBtn) setBtn.addEventListener("click", function () {
      var snap = currentSnapshot();
      if (!snap) return;
      try { sessionStorage.setItem(REF_KEY, JSON.stringify(snap)); } catch (e) {}
      paintStability();
    });
    if (clearBtn) clearBtn.addEventListener("click", function () {
      try { sessionStorage.removeItem(REF_KEY); } catch (e) {}
      paintStability();
    });
    if (subBtn) subBtn.addEventListener("click", function () {
      var snap = currentSnapshot();
      if (!snap || !api) return;
      var drop = api.sampleIds(snap.ids, 0.8, 20261207).drop;
      if (typeof window.clusterSendWorkspace === "function") window.clusterSendWorkspace({ excludeExcelRows: drop });
    });
    if (restoreBtn) restoreBtn.addEventListener("click", function () {
      if (typeof window.clusterSendWorkspace === "function") window.clusterSendWorkspace({ excludeExcelRows: [] });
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

  function boot() {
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
