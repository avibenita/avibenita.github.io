/**
 * Radar and Violin drawing for Special Charts.
 * Uses StatisticoSpecialCharts for the numeric work.
 */
(function (root) {
  "use strict";

  var PALETTE = ["#0072B2", "#D55E00", "#009E73", "#CC79A7"];
  var DASH = ["", "6 4", "2 3", "8 3 2 3"];

  function esc(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function fmt(value) {
    if (value == null || !isFinite(value)) return "—";
    if (root.StatisticoNumberFormat && typeof root.StatisticoNumberFormat.formatNumber === "function") {
      return root.StatisticoNumberFormat.formatNumber({ value: Number(value), role: "measurement" });
    }
    return Number(value).toFixed(2);
  }

  function themeColors() {
    var light = document.documentElement.getAttribute("data-theme") === "light";
    return {
      text: light ? "#0D2137" : "#f8fafc",
      muted: light ? "#4b6278" : "rgba(255,255,255,.62)",
      grid: light ? "rgba(23,56,75,.16)" : "rgba(255,255,255,.14)",
      axis: light ? "#1e3a5f" : "rgba(255,255,255,.45)"
    };
  }

  function svgEl(name, attrs) {
    var node = document.createElementNS("http://www.w3.org/2000/svg", name);
    Object.keys(attrs || {}).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function tableHtml(columns, rows) {
    var html = "<table class=\"sc-table\"><thead><tr>";
    columns.forEach(function (col) { html += "<th>" + esc(col) + "</th>"; });
    html += "</tr></thead><tbody>";
    rows.forEach(function (row) {
      html += "<tr>";
      row.forEach(function (cell) { html += "<td>" + esc(cell) + "</td>"; });
      html += "</tr>";
    });
    return html + "</tbody></table>";
  }

  function drawRadar(host, model, hidden, options) {
    options = options || {};
    var colors = themeColors();
    var width = Math.max(320, host.clientWidth || 640);
    var height = Math.max(280, host.clientHeight || 380);
    var svg = svgEl("svg", { viewBox: "0 0 " + width + " " + height, width: "100%", height: "100%", role: "img" });
    var dims = model.bounds;
    var cx = width / 2;
    var cy = height * 0.52;
    var radius = Math.max(70, Math.min(width, height) * 0.36);
    var angle = function (i) { return i * 2 * Math.PI / dims.length - Math.PI / 2; };
    var point = function (i, t) {
      return [cx + Math.cos(angle(i)) * radius * t, cy + Math.sin(angle(i)) * radius * t];
    };
    var showGrid = options.radarGrid !== false;
    if (showGrid) {
      [0.25, 0.5, 0.75, 1].forEach(function (t) {
        var pts = dims.map(function (_, i) { return point(i, t).join(","); }).join(" ");
        svg.appendChild(svgEl("polygon", { points: pts, fill: "none", stroke: colors.grid }));
      });
    }
    dims.forEach(function (dim, i) {
      var end = point(i, 1);
      if (showGrid) svg.appendChild(svgEl("line", { x1: cx, y1: cy, x2: end[0], y2: end[1], stroke: colors.grid }));
      var label = point(i, 1.18);
      var text = svgEl("text", {
        x: label[0], y: label[1], fill: colors.text, "font-size": "12",
        "text-anchor": Math.abs(label[0] - cx) < 8 ? "middle" : (label[0] > cx ? "start" : "end")
      });
      text.textContent = dim.name;
      svg.appendChild(text);
    });
    model.drawn.forEach(function (profile, index) {
      if (hidden[profile.name]) return;
      var color = PALETTE[index % PALETTE.length];
      var pts = profile.scores.map(function (score, i) {
        var bound = dims[i];
        var t = model.scale === "normalized" ? score / 100 : (score - bound.lower) / (bound.upper - bound.lower);
        return point(i, t);
      });
      svg.appendChild(svgEl("polygon", {
        points: pts.map(function (p) { return p.join(","); }).join(" "),
        fill: color, "fill-opacity": String(options.radarFill == null ? 0.08 : options.radarFill),
        stroke: color, "stroke-width": String(options.radarStroke == null ? 2 : options.radarStroke),
        "stroke-dasharray": DASH[index % DASH.length]
      }));
      pts.forEach(function (p, i) {
        var raw = profile.raw[i];
        if (options.radarMarkers !== false) {
          var mark = svgEl("circle", { cx: p[0], cy: p[1], r: "3.4", fill: color });
          var title = svgEl("title");
          title.textContent = profile.name + " · " + dims[i].name + ": " + fmt(raw) +
            (model.scale === "normalized" ? " · score " + fmt(profile.scores[i]) : "");
          mark.appendChild(title);
          svg.appendChild(mark);
        }
        if (options.radarValues) {
          var valueLab = svgEl("text", {
            x: p[0], y: p[1] - 8, fill: colors.text, "font-size": "10", "text-anchor": "middle"
          });
          valueLab.textContent = fmt(raw);
          svg.appendChild(valueLab);
        }
      });
    });
    svg.setAttribute("aria-label", "Radar chart of " + model.drawn.length + " profiles");
    host.appendChild(svg);
  }

  function drawViolin(host, model, hidden, showPoints, options) {
    options = options || {};
    var colors = themeColors();
    var groups = model.groups.filter(function (g) { return !hidden[g.label]; });
    var width = Math.max(320, host.clientWidth || 640);
    var height = Math.max(280, host.clientHeight || 380);
    var svg = svgEl("svg", { viewBox: "0 0 " + width + " " + height, width: "100%", height: "100%", role: "img" });
    var fillOpacity = options.violinFill == null ? 0.22 : options.violinFill;
    var widthScale = options.violinWidth == null ? 1 : options.violinWidth;
    var showMedian = options.violinMedian !== false;
    var left = 52, right = width - 16, top = 16, bottom = height - 56;
    var values = [];
    model.groups.forEach(function (g) { values = values.concat(g.values); });
    var lo = values.length ? Math.min.apply(null, values) : 0;
    var hi = values.length ? Math.max.apply(null, values) : 1;
    if (lo === hi) { lo -= 1; hi += 1; }
    var y = function (v) { return bottom - (v - lo) / (hi - lo) * (bottom - top); };
    var ticks = 5;
    for (var t = 0; t < ticks; t++) {
      var v = lo + (hi - lo) * t / (ticks - 1);
      var yy = y(v);
      svg.appendChild(svgEl("line", { x1: left, y1: yy, x2: right, y2: yy, stroke: colors.grid }));
      var lab = svgEl("text", { x: left - 8, y: yy + 4, fill: colors.muted, "font-size": "11", "text-anchor": "end" });
      lab.textContent = fmt(v);
      svg.appendChild(lab);
    }
    svg.appendChild(svgEl("line", { x1: left, y1: top, x2: left, y2: bottom, stroke: colors.axis }));
    var slot = groups.length ? (right - left) / groups.length : right - left;
    groups.forEach(function (group, i) {
      var cx = left + (i + 0.5) * slot;
      var color = PALETTE[i % PALETTE.length];
      var curve = model.curves[group.key];
      if (group.display === "density" && curve && model.densityMax > 0) {
        var maxW = Math.min(56, slot * 0.34) * widthScale;
        var rightPts = curve.map(function (pt) { return [cx + maxW * pt.density / model.densityMax, y(pt.x)]; });
        var leftPts = curve.slice().reverse().map(function (pt) { return [cx - maxW * pt.density / model.densityMax, y(pt.x)]; });
        var shape = svgEl("polygon", {
          points: rightPts.concat(leftPts).map(function (p) { return p.join(","); }).join(" "),
          fill: color, "fill-opacity": String(fillOpacity), stroke: color, "stroke-width": "1.4"
        });
        var title = svgEl("title");
        title.textContent = group.label + " · n=" + group.n + " · median " + fmt(group.median) + " · Q1–Q3 " + fmt(group.q1) + "–" + fmt(group.q3);
        shape.appendChild(title);
        svg.appendChild(shape);
        svg.appendChild(svgEl("line", { x1: cx, y1: y(group.q1), x2: cx, y2: y(group.q3), stroke: color, "stroke-width": "5", "stroke-linecap": "round" }));
        if (showMedian) svg.appendChild(svgEl("line", { x1: cx - 7, y1: y(group.median), x2: cx + 7, y2: y(group.median), stroke: colors.text, "stroke-width": "2" }));
      }
      if (group.display !== "density" || showPoints) {
        var marks = group.display === "density"
          ? root.StatisticoSpecialCharts.capPoints(group.values, root.StatisticoSpecialCharts.POINT_CAP)
          : { values: null, marks: group.marks, capped: false };
        if (group.display === "density") {
          marks.values.forEach(function (value, k) {
            var jitter = ((k % 7) - 3) * 2.2;
            svg.appendChild(svgEl("circle", { cx: cx + jitter, cy: y(value), r: "2.4", fill: color, "fill-opacity": "0.75" }));
          });
        } else {
          group.marks.forEach(function (mark) {
            for (var k = 0; k < mark.n; k++) {
              var dot = svgEl("circle", {
                cx: cx + (k - (mark.n - 1) / 2) * 8,
                cy: y(mark.value), r: "3.4", fill: color
              });
              var tip = svgEl("title");
              tip.textContent = group.label + " · " + fmt(mark.value) + (mark.n > 1 ? " · " + mark.n : "");
              dot.appendChild(tip);
              svg.appendChild(dot);
            }
          });
        }
      }
      if (group.n === 1) {
        var one = svgEl("text", { x: cx, y: y(group.values[0]) - 8, fill: colors.text, "font-size": "11", "text-anchor": "middle" });
        one.textContent = fmt(group.values[0]);
        svg.appendChild(one);
      }
      var name = svgEl("text", { x: cx, y: bottom + 18, fill: colors.text, "font-size": "12", "text-anchor": "middle" });
      name.textContent = group.label;
      svg.appendChild(name);
      var nlab = svgEl("text", { x: cx, y: bottom + 34, fill: colors.muted, "font-size": "11", "text-anchor": "middle" });
      nlab.textContent = "n = " + group.n;
      svg.appendChild(nlab);
    });
    svg.setAttribute("aria-label", "Violin chart of " + groups.length + " groups");
    host.appendChild(svg);
    return groups;
  }

  function render(options) {
    var engine = root.StatisticoSpecialCharts;
    var host = options.host;
    var note = options.note;
    var legend = options.legend;
    var values = options.values;
    var spec = options.spec || {};
    var hidden = options.hidden || {};
    clear(host);
    if (legend) clear(legend);
    if (!engine) {
      host.textContent = "Special Charts engine did not load.";
      return;
    }
    if (spec.family === "profiles") {
      var radar = engine.evaluateRadar({
        headers: options.headers,
        rows: options.rows,
        dimensions: spec.radarDimensions || [],
        profiles: spec.radarProfiles || [],
        scale: spec.radarScale,
        sharedLower: spec.radarSharedLower,
        sharedUpper: spec.radarSharedUpper,
        dimensionBounds: spec.radarBounds || {}
      });
      if (!radar.drawn.length) {
        host.innerHTML = "<p class=\"sc-empty\">" + esc((radar.errors[0] || "No valid profile to draw.") + " Back to Special Charts to continue.") + "</p>";
      } else {
        drawRadar(host, radar, hidden, options);
      }
      if (note) {
        var bits = [radar.scale === "normalized" ? "Scores are 0–100 from the chosen bounds, not percentages." : "Shared scale " + fmt(spec.radarSharedLower) + "–" + fmt(spec.radarSharedUpper) + "."];
        if (radar.excluded.length) bits.push("Excluded: " + radar.excluded.map(function (row) { return row.name + " (" + row.issues.join("; ") + ")"; }).join(" · "));
        note.textContent = bits.join(" ");
      }
      if (legend) {
        radar.drawn.forEach(function (profile, index) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "sc-legend" + (hidden[profile.name] ? " off" : "");
          btn.textContent = profile.name;
          btn.style.borderColor = PALETTE[index % PALETTE.length];
          btn.addEventListener("click", function () {
            hidden[profile.name] = !hidden[profile.name];
            render(options);
          });
          legend.appendChild(btn);
        });
      }
      if (values) {
        var cols = ["Profile"].concat(radar.bounds.map(function (b) { return b.name; }));
        if (radar.scale === "normalized") cols = cols.concat(radar.bounds.map(function (b) { return b.name + " score"; }));
        var rows = radar.drawn.map(function (profile) {
          var row = [profile.name].concat(profile.raw.map(fmt));
          if (radar.scale === "normalized") row = row.concat(profile.scores.map(fmt));
          return row;
        });
        values.innerHTML = tableHtml(cols, rows);
      }
      return radar;
    }

    var violin = engine.evaluateViolin({
      headers: options.headers,
      rows: options.rows,
      valueIndex: spec.violinValueIndex,
      groupIndex: spec.violinGroupIndex,
      selectedKeys: spec.violinGroups || null
    });
    if (violin.needsSelection && !(spec.violinGroups && spec.violinGroups.length)) {
      host.innerHTML = "<p class=\"sc-empty\">More than eight groups have values. Back to Special Charts and choose up to eight.</p>";
    } else if (!violin.groups.length) {
      host.innerHTML = "<p class=\"sc-empty\">No valid values to draw. Back to Special Charts to continue.</p>";
    } else {
      drawViolin(host, violin, hidden, !!options.showPoints, options);
    }
    if (note) {
      var text = "Width shows estimated density, not sample size.";
      if (violin.invalid) text += " " + violin.invalid + " row" + (violin.invalid === 1 ? "" : "s") + " left out.";
      if (violin.bandwidth && violin.bandwidth.reason && violin.groups.some(function (group) { return group.n >= 10 && group.distinct >= 3; })) {
        text += " " + violin.bandwidth.reason;
      } else if (violin.groups.some(function (group) { return group.display !== "density"; })) {
        text += " Groups with fewer than 10 values or fewer than 3 distinct values show the observations.";
      }
      if (options.showPoints) {
        violin.groups.forEach(function (group) {
          if (group.display === "density" && group.n > engine.POINT_CAP) {
            text += " Showing " + engine.POINT_CAP + " of " + group.n + " points.";
          }
        });
      }
      note.textContent = text;
    }
    if (legend) {
      violin.groups.forEach(function (group, index) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sc-legend" + (hidden[group.label] ? " off" : "");
        btn.textContent = group.label;
        btn.style.borderColor = PALETTE[index % PALETTE.length];
        btn.addEventListener("click", function () {
          hidden[group.label] = !hidden[group.label];
          render(options);
        });
        legend.appendChild(btn);
      });
    }
    if (values) {
      values.innerHTML = tableHtml(
        ["Group", "n", "Median", "Q1–Q3"],
        violin.groups.map(function (group) {
          return [group.label, String(group.n), fmt(group.median), fmt(group.q1) + "–" + fmt(group.q3)];
        })
      );
    }
    return violin;
  }

  root.StatisticoSpecialChartsView = { render: render };
})(typeof window !== "undefined" ? window : this);
