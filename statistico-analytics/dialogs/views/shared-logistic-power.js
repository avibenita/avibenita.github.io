/**
 * Logistic power planning.
 * Analytic power uses the same Hsieh normal approximation as
 * cloud-functions/logistic_power/main.py (_hsieh_power / _hsieh_required_n).
 * Sample adequacy is the local events-per-parameter count.
 * Simulation stays on the Python service and runs only when requested.
 */
(function (global) {
  "use strict";

  var DEFAULT_URL = "https://logistic-power-359524197306.us-central1.run.app";
  var _tab = "power";
  var _ctx = null;
  var _sig = "";
  var _dirty = { power: false, adequacy: false, simulation: false };
  var _target = 0.8;
  var _zoom = false;
  var _snap = null;
  var _calcToken = 0;
  var _simToken = 0;
  var _simAbort = null;
  var _simHasRun = false;
  var _chart = null;
  var _timer = 0;

  function url() { return global.LOGISTIC_POWER_URL || DEFAULT_URL; }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function num(id, fallback) {
    var el = document.getElementById(id);
    var v = el ? parseFloat(el.value) : NaN;
    return isFinite(v) ? v : fallback;
  }
  function text(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value == null ? "" : String(value);
  }
  function html(id, value) {
    var el = document.getElementById(id);
    if (el) el.innerHTML = value;
  }
  function show(id, on) {
    var el = document.getElementById(id);
    if (el) el.hidden = !on;
  }

  function erf(x) {
    var sign = x < 0 ? -1 : 1;
    var ax = Math.abs(x);
    var a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
    var t = 1 / (1 + p * ax);
    var y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-ax * ax);
    return sign * y;
  }
  function normCdf(z) { return 0.5 * (1 + erf(z / Math.SQRT2)); }
  function normPpf(p) {
    if (p <= 0) return -Infinity;
    if (p >= 1) return Infinity;
    var a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    var b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    var c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    var d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    var plow = 0.02425, phigh = 1 - plow;
    var q, r;
    if (p < plow) {
      q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
        ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    if (p > phigh) {
      q = Math.sqrt(-2 * Math.log(1 - p));
      return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
        ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    q = p - 0.5;
    r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }

  function hsiehPower(n, p, r, oddsRatio, alpha) {
    if (!(oddsRatio > 0) || !(n > 0)) return 0;
    var logOr = Math.log(oddsRatio);
    if (logOr === 0) return alpha;
    var zAlpha = normPpf(1 - alpha / 2);
    var ncp = Math.sqrt(Math.max(0, n * p * (1 - p) * logOr * logOr * r * (1 - r)));
    if (!(ncp > 0)) return 0;
    return Math.min(1, Math.max(0, normCdf(ncp - zAlpha)));
  }
  function hsiehRequiredN(p, r, oddsRatio, alpha, targetPower) {
    if (!(oddsRatio > 0) || !(p > 0 && p < 1) || !(r > 0 && r < 1)) return 0;
    var logOr = Math.log(oddsRatio);
    if (logOr === 0) return 0;
    var zAlpha = normPpf(1 - alpha / 2);
    var zBeta = normPpf(targetPower);
    var denom = p * (1 - p) * logOr * logOr * r * (1 - r);
    if (!(denom > 0)) return 0;
    return Math.max(2, Math.ceil(((zAlpha + zBeta) * (zAlpha + zBeta)) / denom));
  }
  function epvPlan(nTotal, nEvents, nParams, target) {
    var eventsInvalid = !isFinite(nEvents) || nEvents < 0 || (isFinite(nTotal) && nTotal >= 0 && nEvents > nTotal);
    var nInvalid = !isFinite(nTotal) || nTotal < 1 || Math.round(nTotal) !== nTotal;
    if (!(nParams > 0) || !isFinite(nParams)) {
      return { undefinedParams: true, eventsInvalid: eventsInvalid, nInvalid: nInvalid };
    }
    var epv = nEvents / nParams;
    var eventsNeeded = Math.ceil(target * nParams);
    var rate = nTotal > 0 ? nEvents / nTotal : NaN;
    var estimatedN = null;
    var omitProjection = !(nEvents > 0 && nEvents < nTotal);
    if (!omitProjection && rate > 0) estimatedN = Math.ceil(eventsNeeded / rate);
    return {
      epv: epv,
      eventsNeeded: eventsNeeded,
      estimatedN: estimatedN,
      rate: rate,
      meets: epv + 1e-9 >= target,
      omitProjection: omitProjection,
      eventsInvalid: eventsInvalid,
      nInvalid: nInvalid,
      allEvents: nTotal > 0 && nEvents === nTotal,
      noEvents: nEvents === 0
    };
  }

  function signature(ctx) {
    var params = (ctx && ctx.parameters) || [];
    return JSON.stringify({
      n: ctx && ctx.n_total,
      e: ctx && ctx.n_events,
      p: params.map(function (item) { return [item.name, item.or, item.kind, item.exposurePrevalence]; })
    });
  }
  function selectedParameter() {
    var sel = document.getElementById("logPowPredictor");
    var params = (_ctx && _ctx.parameters) || [];
    if (!sel) return params[0] || null;
    for (var i = 0; i < params.length; i++) {
      if (params[i].name === sel.value) return params[i];
    }
    return null;
  }
  function firstBinary(ctx) {
    var params = (ctx && ctx.parameters) || [];
    for (var i = 0; i < params.length; i++) if (params[i].kind === "binary") return params[i];
    return null;
  }

  function setTab(tab) {
    _tab = tab;
    document.querySelectorAll("[data-logpow-tab]").forEach(function (btn) {
      var on = btn.getAttribute("data-logpow-tab") === tab;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
      btn.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll("[data-logpow-panel]").forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-logpow-panel") !== tab;
    });
    if (tab === "power") drawCurve();
  }

  function renderStatus() {
    var host = document.getElementById("logPowStatusText");
    if (!host) return;
    if (!_ctx || !_ctx.hasModel) {
      host.textContent = "No fitted model. Enter planning assumptions.";
      return;
    }
    var bits = [
      "Using current model",
      "N = " + _ctx.n_total,
      "Events = " + _ctx.n_events,
      "Parameters = " + _ctx.n_predictors
    ];
    if (_ctx.eventLabel) bits.push(_ctx.eventLabel);
    host.textContent = bits.join(" · ");
  }

  function fillPredictorSelect(ctx) {
    var sel = document.getElementById("logPowPredictor");
    if (!sel) return;
    var current = sel.value;
    var params = (ctx && ctx.parameters) || [];
    sel.innerHTML = params.map(function (item) {
      return "<option value=\"" + esc(item.name) + "\">" + esc(item.label) + "</option>";
    }).join("");
    if (!params.length) {
      sel.innerHTML = "<option value=\"\">No coefficients</option>";
      return;
    }
    var keep = params.some(function (item) { return item.name === current; });
    var binary = firstBinary(ctx);
    sel.value = keep ? current : (binary ? binary.name : params[0].name);
  }

  function applyParameterToFields(item) {
    var orEl = document.getElementById("logPowOr");
    var expEl = document.getElementById("logPowExp");
    if (item && item.kind === "binary") {
      if (orEl && isFinite(item.or) && item.or > 0) orEl.value = String(Math.round(item.or * 1000) / 1000);
      if (expEl && isFinite(item.exposurePrevalence)) expEl.value = String(Math.round(item.exposurePrevalence * 1000) / 1000);
    }
    refreshUnit();
  }

  function refreshUnit() {
    var item = selectedParameter();
    var unit = document.getElementById("logPowUnit");
    var badge = document.getElementById("logPowOrBadge");
    var expRow = document.getElementById("logPowExpRow");
    if (unit) unit.textContent = item && item.unit ? item.unit : "—";
    if (expRow) expRow.hidden = !(item && item.kind === "binary");
    if (badge) {
      var orEl = document.getElementById("logPowOr");
      var fromModel = item && orEl && isFinite(item.or) && Math.abs(parseFloat(orEl.value) - item.or) < 1e-3;
      badge.hidden = !fromModel;
    }
  }

  function importContext(ctx, force) {
    _ctx = ctx || _ctx;
    if (!_ctx) return;
    var nextSig = signature(_ctx);
    var changed = nextSig !== _sig;
    _sig = nextSig;
    renderStatus();
    if (!force && changed && (_dirty.power || _dirty.adequacy || _dirty.simulation)) {
      _snap = null;
      text("logPowSentence", "The fitted model changed. These planning assumptions were not overwritten.");
      text("logPowCardPower", "—");
      text("logPowRequiredBig", "—");
      text("logPowCardOr", "—");
      if (_chart) { try { _chart.destroy(); } catch (_e) {} _chart = null; }
      _simHasRun = false;
      text("logPowSimSentence", "The fitted model changed. Run the simulation again for these settings.");
      return;
    }
    if (!force && !changed && document.getElementById("logPowN")) {
      if (_tab === "power") drawCurve();
      return;
    }
    var setVal = function (id, v) {
      var el = document.getElementById(id);
      if (el && v != null && isFinite(Number(v))) el.value = String(v);
    };
    setVal("logPowN", _ctx.n_total);
    setVal("logPowAlpha", _ctx.alpha || 0.05);
    setVal("logPowPrev", isFinite(_ctx.prevalence) ? Math.round(_ctx.prevalence * 1000) / 1000 : "");
    setVal("logPowEpvN", _ctx.n_total);
    setVal("logPowEpvEvents", _ctx.n_events);
    setVal("logPowEpvParams", _ctx.n_predictors);
    setVal("logPowSimN", _ctx.n_total);
    setVal("logPowSimP", Math.max(1, _ctx.n_predictors || 1));
    setVal("logPowSimPrev", isFinite(_ctx.prevalence) ? Math.round(_ctx.prevalence * 1000) / 1000 : "");
    setVal("logPowSimAlpha", _ctx.alpha || 0.05);
    var ors = (_ctx.parameters || []).map(function (item) { return isFinite(item.or) ? item.or : ""; }).filter(function (v) { return v !== ""; });
    var orField = document.getElementById("logPowSimORs");
    if (orField && ors.length) orField.value = ors.join(", ");
    fillPredictorSelect(_ctx);
    applyParameterToFields(selectedParameter());
    fillSimCoef();
    _dirty = { power: false, adequacy: false, simulation: false };
    schedulePower();
    renderAdequacy();
  }

  function fillSimCoef() {
    var sel = document.getElementById("logPowSimCoef");
    if (!sel) return;
    var count = Math.max(1, Math.round(num("logPowSimP", 1)));
    var params = (_ctx && _ctx.parameters) || [];
    var htmlOpts = "";
    for (var i = 1; i <= count; i++) {
      var label = params[i - 1] ? params[i - 1].label : ("Coefficient " + i);
      htmlOpts += "<option value=\"" + i + "\">" + esc(label) + "</option>";
    }
    var current = sel.value;
    sel.innerHTML = htmlOpts;
    if (current && Number(current) <= count) sel.value = current;
  }

  function powerInputs() {
    var item = selectedParameter();
    return {
      item: item,
      or: num("logPowOr", NaN),
      n: num("logPowN", NaN),
      alpha: num("logPowAlpha", NaN),
      p: num("logPowPrev", NaN),
      r: num("logPowExp", NaN),
      target: _target
    };
  }

  function powerError(inp) {
    if (!inp.item) return "Choose a predictor.";
    if (inp.item.kind !== "binary") {
      return "unsupported";
    }
    if (!isFinite(inp.or) || inp.or <= 0) return "Enter an odds ratio greater than 0.";
    if (!isFinite(inp.n) || inp.n < 2 || Math.round(inp.n) !== inp.n) return "Sample size N must be an integer of at least 2.";
    if (!isFinite(inp.alpha) || !(inp.alpha > 0 && inp.alpha < 1)) return "Significance α must be between 0 and 1.";
    if (inp.alpha < 0.001 || inp.alpha > 0.25) return "This method supports α from 0.001 to 0.25.";
    if (!isFinite(inp.p) || !(inp.p > 0 && inp.p < 1)) return "Overall event probability must be between 0 and 1.";
    if (inp.p < 0.01 || inp.p > 0.99) return "Overall event probability must be from 0.01 to 0.99 for this method.";
    if (!isFinite(inp.r) || !(inp.r > 0 && inp.r < 1)) return "Exposure prevalence must be between 0 and 1.";
    if (inp.r < 0.01 || inp.r > 0.99) return "Exposure prevalence must be from 0.01 to 0.99 for this method.";
    return "";
  }

  function schedulePower() {
    var token = ++_calcToken;
    text("logPowSentence", "Calculating…");
    window.clearTimeout(_timer);
    _timer = window.setTimeout(function () {
      if (token !== _calcToken) return;
      renderPower();
    }, 250);
  }

  function renderPower() {
    refreshUnit();
    var inp = powerInputs();
    var err = powerError(inp);
    var limit = document.getElementById("logPowLimit");
    if (limit) {
      if (err === "unsupported" && inp.item) {
        var why = inp.item.kind === "interaction"
          ? "An interaction is not a single binary exposure."
          : "A numeric predictor is not a binary exposure.";
        limit.hidden = false;
        limit.innerHTML = esc(why) + " This method is the Hsieh approximation for one binary exposure. <button type=\"button\" class=\"logpow-link\" id=\"logPowGoSim\">Open Simulation</button>";
      } else limit.hidden = true;
    }
    show("logPowPowerError", !!err && err !== "unsupported");
    text("logPowPowerError", err === "unsupported" ? "" : err);
    if (err) {
      _snap = null;
      text("logPowSentence", err === "unsupported" ? "Analytic power is not available for this predictor." : err);
      text("logPowCardPower", "—");
      text("logPowRequiredBig", "—");
      text("logPowCardOr", "—");
      text("logPowCardN", "—");
      drawCurve();
      return;
    }
    var n = Math.round(inp.n);
    var nullEffect = Math.abs(Math.log(inp.or)) < 1e-12;
    var power = hsiehPower(n, inp.p, inp.r, inp.or, inp.alpha);
    var required = nullEffect ? 0 : hsiehRequiredN(inp.p, inp.r, inp.or, inp.alpha, inp.target);
    var pctLabel = Math.round(inp.target * 100) + "%";
    var curve = [];
    if (!nullEffect) {
      var hiN = Math.max(n, required || n, 40);
      var loN = Math.max(2, Math.round(Math.min(n, required || n) * (_zoom && required ? 0.7 : 0.35)));
      var top = Math.round(hiN * (_zoom && required ? 1.35 : 1.8));
      var steps = 28;
      for (var i = 0; i <= steps; i++) {
        var x = Math.round(loN + (top - loN) * i / steps);
        if (curve.length && curve[curve.length - 1].n === x) continue;
        curve.push({ n: x, power: hsiehPower(x, inp.p, inp.r, inp.or, inp.alpha) });
      }
    }
    _snap = {
      n: n,
      power: power,
      required: required > 0 ? required : null,
      nullEffect: nullEffect,
      target: inp.target,
      or: inp.or,
      unit: inp.item.unit || "",
      label: inp.item.label,
      curve: curve,
      p: inp.p,
      r: inp.r,
      alpha: inp.alpha
    };
    text("logPowCardPowerLabel", "Power at N = " + n);
    text("logPowCardPower", (power * 100).toFixed(1) + "%");
    text("logPowCardNLabel", "Required N at " + pctLabel + " power");
    text("logPowCardN", _snap.required != null ? String(_snap.required) : "Target not reached within supported range");
    text("logPowRequiredBig", _snap.required != null ? String(_snap.required) : "—");
    text("logPowCardOrLabel", "Assumed odds ratio");
    text("logPowCardOr", (Math.round(inp.or * 1000) / 1000) + (inp.item.unit ? " · " + inp.item.unit : ""));
    var sentence;
    if (nullEffect) {
      sentence = "Odds ratio of 1 is the null effect. Power under these assumptions stays at α (" + (inp.alpha * 100).toFixed(1) + "%), so no sample size reaches " + pctLabel + " power.";
    } else if (_snap.required == null) {
      sentence = "Power under these assumptions is " + (power * 100).toFixed(1) + "% at N = " + n + ". The " + pctLabel + " target was not reached within the supported range.";
    } else {
      sentence = "Power under these assumptions is " + (power * 100).toFixed(1) + "% at N = " + n + " for an odds ratio of " +
        (Math.round(inp.or * 1000) / 1000) + (inp.item.unit ? " (" + inp.item.unit + ")" : "") +
        " on " + inp.item.label + ". About " + _snap.required + " cases are needed for " + pctLabel + " power.";
    }
    text("logPowSentence", sentence);
    var zoom = document.getElementById("logPowZoom");
    if (zoom) zoom.hidden = !(_snap.required && _snap.required > n * 3);
    drawCurve();
    var names = ((_ctx && _ctx.parameters) || []).filter(function (item) { return item.kind === "binary"; }).map(function (item) { return item.label; });
    html("logPowPowerTech", "<ul class=\"logpow-detail-list\">" +
      "<li><span>Hypothesis</span><span>Two-sided Wald test of one binary exposure. Other covariates are not in this approximation.</span></li>" +
      "<li><span>Formula</span><span>Hsieh normal approximation: N = (z₁₋α/₂ + z₁₋β)² / [P(1−P) · (ln OR)² · B(1−B)], with P the overall event probability and B the exposure prevalence.</span></li>" +
      "<li><span>Detectable odds ratio</span><span>This method does not solve for a detectable odds ratio. The third card is the odds ratio you assumed.</span></li>" +
      "<li><span>Eligible predictors</span><span>" + esc(names.join(", ") || "None in the current model.") + "</span></li>" +
      "<li><span>Reference</span><span>Hsieh, Bloch &amp; Larsen (1998), Statistics in Medicine.</span></li>" +
      "</ul>");
  }

  function drawCurve() {
    var host = document.getElementById("logPowChart");
    if (!host || _tab !== "power") return;
    if (_chart) { try { _chart.destroy(); } catch (_e) {} _chart = null; }
    if (typeof Highcharts === "undefined") {
      host.innerHTML = "<p class=\"logpow-note\">Chart library is still loading.</p>";
      return;
    }
    if (!_snap || !_snap.curve.length) {
      host.innerHTML = "<p class=\"logpow-note\">The power curve appears when the analytic assumptions are valid.</p>";
      text("logPowCaption", "");
      return;
    }
    var snap = _snap;
    var data = snap.curve.map(function (pt) { return [pt.n, Math.round(pt.power * 1000) / 10]; });
    var plotLines = [{
      value: snap.target * 100,
      color: "#fbbf24",
      dashStyle: "ShortDash",
      width: 1.5,
      zIndex: 4,
      label: { text: Math.round(snap.target * 100) + "% target", style: { color: "#fbbf24", fontSize: "12px" } }
    }];
    var xLines = [{ value: snap.n, color: "#7dd3fc", width: 1.5, zIndex: 4, label: { text: "N = " + snap.n, style: { color: "#7dd3fc", fontSize: "12px" } } }];
    if (snap.required) xLines.push({ value: snap.required, color: "#fb7185", dashStyle: "ShortDash", width: 1.5, zIndex: 4, label: { text: "Required " + snap.required, style: { color: "#fb7185", fontSize: "12px" } } });
    _chart = Highcharts.chart(host, {
      chart: { backgroundColor: "transparent", animation: false, height: 300 },
      title: { text: null },
      credits: { enabled: false },
      xAxis: { title: { text: "Sample size (N)", style: { color: "var(--text-secondary)", fontSize: "13px" } }, labels: { style: { color: "var(--text-secondary)", fontSize: "13px" } }, plotLines: xLines, gridLineColor: "rgba(255,255,255,0.06)" },
      yAxis: { title: { text: "Power (%)", style: { color: "var(--text-secondary)", fontSize: "13px" } }, labels: { style: { color: "var(--text-secondary)", fontSize: "13px" } }, min: 0, max: 100, plotLines: plotLines, gridLineColor: "rgba(255,255,255,0.06)" },
      legend: { enabled: false },
      tooltip: { pointFormat: "N = {point.x}<br>Power = {point.y:.1f}%" },
      plotOptions: { series: { animation: false, cursor: "pointer", point: { events: { click: function () {
        var nEl = document.getElementById("logPowN");
        if (!nEl) return;
        nEl.value = String(Math.round(this.x));
        _dirty.power = true;
        schedulePower();
      } } } } },
      series: [{ type: "line", name: "Power", data: data, color: "#7dd3fc", marker: { enabled: data.length < 16, radius: 3 } }]
    });
    text("logPowCaption", snap.label + " · assumed OR " + (Math.round(snap.or * 1000) / 1000) + (snap.unit ? " (" + snap.unit + ")" : "") + ". Click a point to set the planning sample size.");
  }

  function renderAdequacy() {
    var nTotal = num("logPowEpvN", NaN);
    var events = num("logPowEpvEvents", NaN);
    var params = num("logPowEpvParams", NaN);
    var target = num("logPowEpvTarget", 15);
    var err = "";
    if (!isFinite(nTotal) || nTotal < 1 || Math.round(nTotal) !== nTotal) err = "Total N must be a positive integer.";
    else if (!isFinite(events) || events < 0 || Math.round(events) !== events) err = "Events must be a whole number of at least 0.";
    else if (events > nTotal) err = "Events cannot exceed total N.";
    else if (!isFinite(params) || params < 0 || Math.round(params) !== params) err = "Predictor parameters must be a whole number.";
    else if (!isFinite(target) || target < 5 || target > 50) err = "Target events per parameter must be from 5 to 50.";
    show("logPowEpvError", !!err);
    text("logPowEpvError", err);
    if (err) {
      text("logPowEpvMain", "—");
      text("logPowEpvStatus", "");
      text("logPowEpvEventsNeed", "—");
      text("logPowEpvEstN", "—");
      html("logPowEpvBar", "");
      return;
    }
    var plan = epvPlan(nTotal, events, params, target);
    if (plan.undefinedParams) {
      text("logPowEpvMain", "Events per parameter is undefined.");
      text("logPowEpvStatus", "The model has no estimated parameters besides the intercept.");
      text("logPowEpvEventsNeed", "—");
      text("logPowEpvEstN", "—");
      html("logPowEpvBar", "");
    } else {
      var epvText = String(Math.round(plan.epv * 100) / 100);
      text("logPowEpvMain", epvText + " events per parameter · Target: " + target);
      if (plan.noEvents) text("logPowEpvStatus", "There are no events, so one outcome class is missing. This is not a reassuring sample.");
      else if (plan.allEvents) text("logPowEpvStatus", "Every case is an event, so the other outcome class is missing. This is not a reassuring sample.");
      else text("logPowEpvStatus", plan.meets ? "Meets selected event-count target" : "Below selected event-count target");
      text("logPowEpvEventsNeed", String(plan.eventsNeeded));
      text("logPowEpvEstN", plan.estimatedN != null ? String(plan.estimatedN) : "—");
      var note = document.getElementById("logPowEpvEstNote");
      if (note) {
        if (plan.omitProjection) note.textContent = "Estimated N is omitted when an outcome class is missing.";
        else note.textContent = "At the displayed event rate of " + (plan.rate * 100).toFixed(1) + "%. This is not a universal minimum study size.";
      }
      var hi = Math.max(plan.epv, target, 1) * 1.15;
      var mark = Math.max(0, Math.min(100, plan.epv / hi * 100));
      var tgt = Math.max(0, Math.min(100, target / hi * 100));
      html("logPowEpvBar",
        "<div class=\"logpow-bar-labels\"><span>0</span><span>Target " + esc(String(target)) + "</span><span>" + esc(String(Math.ceil(hi))) + "</span></div>" +
        "<div class=\"logpow-bar-track\" role=\"img\" aria-label=\"" + esc(epvText) + " events per parameter, target " + esc(String(target)) + "\">" +
        "<div class=\"logpow-bar-fill\" style=\"width:" + mark.toFixed(1) + "%\"></div>" +
        "<div class=\"logpow-bar-target\" style=\"left:" + tgt.toFixed(1) + "%\"></div></div>");
    }
    var names = ((_ctx && _ctx.parameters) || []).map(function (item) { return item.label; });
    var counted = names.length === params ? names.join(", ") : ("Planning count is " + params + ". Fitted terms: " + (names.join(", ") || "none") + ".");
    html("logPowEpvTech", "<ul class=\"logpow-detail-list\">" +
      "<li><span>Numerator</span><span>Events" + (_ctx && _ctx.eventLabel ? " (" + esc(_ctx.eventLabel) + ")" : "") + " among the analyzed cases.</span></li>" +
      "<li><span>Denominator</span><span>Estimated parameters excluding the intercept, including dummy and interaction columns. " + esc(counted) + "</span></li>" +
      "<li><span>Events needed</span><span>Ceiling of target × parameters.</span></li>" +
      "<li><span>Estimated N</span><span>Ceiling of events needed ÷ (events / N), using the displayed event rate.</span></li>" +
      "<li><span>Limit</span><span>This is a rule-of-thumb check. It does not calculate statistical power, and an event-count rule alone does not establish that a prediction model is adequately sized.</span></li>" +
      "</ul>");
  }

  function simPayload() {
    var orRaw = (document.getElementById("logPowSimORs") || {}).value || "";
    var ors = orRaw.split(/[,;\s]+/).map(function (x) { return parseFloat(x); }).filter(function (v) { return isFinite(v); });
    return {
      mode: "multivariable_simulation",
      n: Math.round(num("logPowSimN", 200)),
      n_predictors: Math.round(num("logPowSimP", 3)),
      outcome_prevalence: num("logPowSimPrev", 0.25),
      effect_odds_ratios: ors,
      predictor_correlation: num("logPowSimRho", 0),
      coefficient_index: Math.round(num("logPowSimCoef", 1)),
      n_simulations: Math.round(num("logPowSimCount", 500)),
      alpha: num("logPowSimAlpha", 0.05),
      seed: Math.round(num("logPowSimSeed", 42))
    };
  }
  function simError(payload) {
    if (!(payload.n >= 20) || Math.round(payload.n) !== payload.n) return "Sample size N must be an integer of at least 20.";
    if (!(payload.n_predictors >= 1 && payload.n_predictors <= 20)) return "Predictors must be from 1 to 20.";
    if (!(payload.outcome_prevalence > 0 && payload.outcome_prevalence < 1)) return "Overall event probability must be between 0 and 1.";
    if (payload.outcome_prevalence < 0.02 || payload.outcome_prevalence > 0.98) return "Overall event probability must be from 0.02 to 0.98 for the simulation.";
    if (!(payload.alpha > 0 && payload.alpha < 1)) return "Significance α must be between 0 and 1.";
    if (payload.alpha < 0.001 || payload.alpha > 0.25) return "This method supports α from 0.001 to 0.25.";
    if (payload.predictor_correlation < -0.95 || payload.predictor_correlation > 0.95) return "Predictor correlation must be from −0.95 to 0.95.";
    if (payload.effect_odds_ratios.some(function (v) { return !(v > 0); })) return "Every assumed odds ratio must be greater than 0.";
    if (!(payload.n_simulations >= 50 && payload.n_simulations <= 5000)) return "Replications must be from 50 to 5000.";
    return "";
  }

  function markSimStale() {
    fillSimCoef();
    if (!_simHasRun) return;
    text("logPowSimSentence", "Settings changed — run again.");
    text("logPowSimPower", "—");
    text("logPowSimDetail", "");
  }

  async function runSimulation() {
    var payload = simPayload();
    var err = simError(payload);
    show("logPowSimError", !!err);
    text("logPowSimError", err);
    if (err) return;
    if (_simAbort) _simAbort.abort();
    var token = ++_simToken;
    _simAbort = typeof AbortController !== "undefined" ? new AbortController() : null;
    text("logPowSimSentence", "Running simulation…");
    text("logPowSimPower", "…");
    var runBtn = document.getElementById("logPowSimRun");
    var cancelBtn = document.getElementById("logPowSimCancel");
    if (runBtn) runBtn.disabled = true;
    if (cancelBtn) cancelBtn.hidden = false;
    try {
      var response = await fetch(url(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: _simAbort ? _simAbort.signal : undefined
      });
      var data = await response.json().catch(function () { return {}; });
      if (token !== _simToken) return;
      if (!response.ok || !data.ok) throw new Error((data && data.error) || ("HTTP " + response.status));
      var r = data.results || {};
      _simHasRun = true;
      var coefLabel = (document.getElementById("logPowSimCoef") || {}).selectedOptions;
      coefLabel = coefLabel && coefLabel[0] ? coefLabel[0].textContent : ("#" + payload.coefficient_index);
      var power = r.simulated_power;
      var valid = r.n_simulations_valid || 0;
      var requested = r.n_simulations_requested || payload.n_simulations;
      var failed = Math.max(0, requested - valid);
      var se = valid > 0 && isFinite(power) ? Math.sqrt(power * (1 - power) / valid) : NaN;
      text("logPowSimPower", isFinite(power) ? (power * 100).toFixed(1) + "%" : "—");
      text("logPowSimSentence", "Simulated power for a two-sided Wald test of " + coefLabel + " at N = " + r.n + ", α = " + payload.alpha + ".");
      var detail = "Attempted " + requested + " replications. Usable fits: " + valid + ". ";
      detail += failed ? (failed + " replications were excluded because the outcome did not vary or the fit did not converge. ") : "Every replication produced a usable fit. ";
      detail += "Power uses the usable fits as the denominator. ";
      if (isFinite(se)) detail += "Monte Carlo SE " + (se * 100).toFixed(1) + " percentage points (approximate 95% interval " +
        Math.max(0, (power - 1.96 * se) * 100).toFixed(1) + "% to " + Math.min(100, (power + 1.96 * se) * 100).toFixed(1) + "%).";
      text("logPowSimDetail", detail);
      html("logPowSimTech", simTech(payload, coefLabel));
    } catch (err2) {
      if (token !== _simToken) return;
      if (err2 && err2.name === "AbortError") {
        text("logPowSimSentence", "Simulation cancelled.");
        text("logPowSimPower", "—");
      } else {
        text("logPowSimSentence", "Simulation failed. " + ((err2 && err2.message) || "Try again."));
        text("logPowSimPower", "—");
        text("logPowSimDetail", "The inputs are unchanged. Run simulation to retry.");
      }
    } finally {
      if (token === _simToken) {
        if (runBtn) runBtn.disabled = false;
        if (cancelBtn) cancelBtn.hidden = true;
      }
    }
  }

  function simTech(payload, coefLabel) {
    return "<ul class=\"logpow-detail-list\">" +
      "<li><span>Hypothesis</span><span>Two-sided Wald test that the log-odds coefficient for " + esc(coefLabel) + " is zero.</span></li>" +
      "<li><span>Assumed model</span><span>" + payload.n_predictors + " predictors, overall event probability " + payload.outcome_prevalence +
      ", pairwise correlation " + payload.predictor_correlation + ", odds ratios " + esc((payload.effect_odds_ratios || []).join(", ") || "—") + ".</span></li>" +
      "<li><span>Settings</span><span>N = " + payload.n + ", α = " + payload.alpha + ", seed = " + payload.seed + ", replications = " + payload.n_simulations + ".</span></li>" +
      "<li><span>Failed fits</span><span>Replications with no outcome variation or a non-converged fit are excluded. They stay in the attempted count and out of the power denominator.</span></li>" +
      "<li><span>Curve</span><span>One simulated N is one result, not a power curve.</span></li>" +
      "</ul>";
  }

  function bind() {
    var root = document.getElementById("logPowShell");
    if (!root || root.dataset.bound === "1") return;
    root.dataset.bound = "1";
    root.addEventListener("click", function (event) {
      var tabBtn = event.target.closest && event.target.closest("[data-logpow-tab]");
      if (tabBtn) { setTab(tabBtn.getAttribute("data-logpow-tab")); return; }
      var preset = event.target.closest && event.target.closest("[data-logpow-preset]");
      if (preset) {
        setTarget(Number(preset.getAttribute("data-logpow-preset")), "preset");
        _dirty.power = true;
        return;
      }
      if (event.target.id === "logPowEdit") {
        var box = document.getElementById("logPowAssume");
        if (box) box.open = true;
        var first = document.getElementById("logPowPredictor");
        if (first) first.focus();
      }
      if (event.target.id === "logPowUseModel") {
        if (typeof global._logisticPowerPrefillFn === "function") importContext(global._logisticPowerPrefillFn(), true);
      }
      if (event.target.id === "logPowZoom") {
        _zoom = !_zoom;
        event.target.textContent = _zoom ? "Show full range" : "Zoom near required N";
        renderPower();
      }
      if (event.target.id === "logPowGoSim") { setTab("simulation"); return; }
      if (event.target.id === "logPowSimRun") runSimulation();
      if (event.target.id === "logPowSimCancel" && _simAbort) _simAbort.abort();
    });
    root.addEventListener("keydown", function (event) {
      var tabBtn = event.target.closest && event.target.closest("[data-logpow-tab]");
      if (!tabBtn || (event.key !== "ArrowRight" && event.key !== "ArrowLeft")) return;
      var tabs = Array.prototype.slice.call(root.querySelectorAll("[data-logpow-tab]"));
      var idx = tabs.indexOf(tabBtn);
      var next = event.key === "ArrowRight" ? (idx + 1) % tabs.length : (idx - 1 + tabs.length) % tabs.length;
      tabs[next].focus();
      setTab(tabs[next].getAttribute("data-logpow-tab"));
      event.preventDefault();
    });
    root.addEventListener("input", function (event) {
      var id = event.target.id || "";
      if (id.indexOf("logPowSim") === 0) { _dirty.simulation = true; markSimStale(); return; }
      if (id.indexOf("logPowEpv") === 0) { _dirty.adequacy = true; renderAdequacy(); return; }
      if (id === "logPowTargetNum" || id === "logPowTargetSlider") {
        setTarget(num(id, 80), id === "logPowTargetSlider" ? "slider" : "num");
        _dirty.power = true;
        return;
      }
      if (id === "logPowPredictor") {
        _dirty.power = true;
        applyParameterToFields(selectedParameter());
        var box = document.getElementById("logPowAssume");
        if (box && selectedParameter() && selectedParameter().kind !== "binary") box.open = true;
        schedulePower();
        return;
      }
      if (id.indexOf("logPow") === 0) { _dirty.power = true; schedulePower(); }
    });
  }

  function setTarget(pct, source) {
    var v = Math.round(Number(pct));
    if (!isFinite(v)) v = 80;
    v = Math.max(50, Math.min(99, v));
    _target = v / 100;
    var slider = document.getElementById("logPowTargetSlider");
    var field = document.getElementById("logPowTargetNum");
    if (slider && source !== "slider") slider.value = String(v);
    if (field && source !== "num") field.value = String(v);
    document.querySelectorAll("[data-logpow-preset]").forEach(function (btn) {
      btn.classList.toggle("is-active", Number(btn.getAttribute("data-logpow-preset")) === v);
      btn.setAttribute("aria-pressed", Number(btn.getAttribute("data-logpow-preset")) === v ? "true" : "false");
    });
    schedulePower();
  }

  function mount(containerId, prefill) {
    var host = document.getElementById(containerId);
    if (!host) return;
    host.innerHTML = [
      '<div class="logpow-shell" id="logPowShell">',
      '  <div class="logpow-status">',
      '    <p id="logPowStatusText">No fitted model. Enter planning assumptions.</p>',
      '    <button type="button" class="logpow-textbtn" id="logPowEdit">Edit assumptions</button>',
      '    <button type="button" class="logpow-textbtn" id="logPowUseModel">Use current model</button>',
      '  </div>',
      '  <div class="logpow-tabs" role="tablist" aria-label="Power methods">',
      '    <button type="button" class="logpow-tab is-active" role="tab" data-logpow-tab="power" aria-selected="true">Power &amp; Sample Size</button>',
      '    <button type="button" class="logpow-tab" role="tab" data-logpow-tab="adequacy" aria-selected="false" tabindex="-1">Sample Adequacy</button>',
      '    <button type="button" class="logpow-tab" role="tab" data-logpow-tab="simulation" aria-selected="false" tabindex="-1">Simulation</button>',
      '  </div>',
      '  <section data-logpow-panel="power" role="tabpanel">',
      '    <details class="logpow-assume" id="logPowAssume" open>',
      '      <summary>Assumptions</summary>',
      '      <div class="logpow-fields">',
      '        <label>Predictor<select id="logPowPredictor"></select></label>',
      '        <label>Assumed odds ratio<span class="logpow-badge" id="logPowOrBadge" hidden>From fitted model</span><input id="logPowOr" type="number" min="0.01" step="0.01" value="1.5"></label>',
      '        <label>Effect unit<span id="logPowUnit" class="logpow-unit">—</span></label>',
      '        <label>Sample size N<input id="logPowN" type="number" min="2" step="1" value="100"></label>',
      '        <label>Significance α<input id="logPowAlpha" type="number" min="0.001" max="0.25" step="0.005" value="0.05"></label>',
      '        <label>Overall event probability<input id="logPowPrev" type="number" min="0.01" max="0.99" step="0.01" value="0.30"></label>',
      '        <label id="logPowExpRow">Exposure prevalence<input id="logPowExp" type="number" min="0.01" max="0.99" step="0.01" value="0.50"></label>',
      '      </div>',
      '      <p class="logpow-limit" id="logPowLimit" hidden></p>',
      '      <p class="logpow-error" id="logPowPowerError" hidden></p>',
      '    </details>',
      '    <p class="logpow-sentence" id="logPowSentence" aria-live="polite">Calculating…</p>',
      '    <div class="logpow-kpis">',
      '      <article class="logpow-kpi"><span id="logPowCardPowerLabel">Power at N</span><strong id="logPowCardPower">—</strong></article>',
      '      <article class="logpow-kpi"><span id="logPowCardNLabel">Required N at 80% power</span><strong id="logPowCardN">—</strong></article>',
      '      <article class="logpow-kpi"><span id="logPowCardOrLabel">Assumed odds ratio</span><strong id="logPowCardOr">—</strong></article>',
      '    </div>',
      '    <div class="logpow-split">',
      '      <div class="logpow-plan">',
      '        <h3>Sample Size Planning</h3>',
      '        <div class="logpow-presets">',
      '          <button type="button" data-logpow-preset="80" class="is-active" aria-pressed="true">80%</button>',
      '          <button type="button" data-logpow-preset="85" aria-pressed="false">85%</button>',
      '          <button type="button" data-logpow-preset="90" aria-pressed="false">90%</button>',
      '          <button type="button" data-logpow-preset="95" aria-pressed="false">95%</button>',
      '        </div>',
      '        <label class="logpow-slider-label">Target power',
      '          <input id="logPowTargetSlider" type="range" min="50" max="99" step="1" value="80" aria-valuemin="50" aria-valuemax="99">',
      '          <input id="logPowTargetNum" type="number" min="50" max="99" step="1" value="80">',
      '          <span>%</span>',
      '        </label>',
      '        <p class="logpow-req-label">Required N</p>',
      '        <p class="logpow-req" id="logPowRequiredBig">—</p>',
      '      </div>',
      '      <div class="logpow-curve">',
      '        <div class="logpow-curve-head"><h3>Power Curve</h3><button type="button" class="logpow-textbtn" id="logPowZoom" hidden>Zoom near required N</button></div>',
      '        <div id="logPowChart"></div>',
      '        <p class="logpow-note" id="logPowCaption"></p>',
      '      </div>',
      '    </div>',
      '    <details class="logpow-tech"><summary>Technical details</summary><div id="logPowPowerTech"></div></details>',
      '  </section>',
      '  <section data-logpow-panel="adequacy" role="tabpanel" hidden>',
      '    <div class="logpow-fields">',
      '      <label>Total N<input id="logPowEpvN" type="number" min="1" step="1" value="100"></label>',
      '      <label>Events (Y = 1)<input id="logPowEpvEvents" type="number" min="0" step="1" value="30"></label>',
      '      <label>Predictor parameters<input id="logPowEpvParams" type="number" min="0" step="1" value="3"></label>',
      '      <label>Target events per parameter<input id="logPowEpvTarget" type="number" min="5" max="50" step="1" value="15"></label>',
      '    </div>',
      '    <p class="logpow-error" id="logPowEpvError" hidden></p>',
      '    <p class="logpow-sentence" id="logPowEpvMain">—</p>',
      '    <p class="logpow-status-line" id="logPowEpvStatus"></p>',
      '    <p class="logpow-note">Rule-of-thumb check; does not calculate statistical power.</p>',
      '    <div class="logpow-kpis">',
      '      <article class="logpow-kpi"><span>Events needed for target</span><strong id="logPowEpvEventsNeed">—</strong></article>',
      '      <article class="logpow-kpi"><span>Estimated N at assumed event rate</span><strong id="logPowEpvEstN">—</strong><small id="logPowEpvEstNote"></small></article>',
      '    </div>',
      '    <div id="logPowEpvBar"></div>',
      '    <details class="logpow-tech"><summary>Technical details</summary><div id="logPowEpvTech"></div></details>',
      '  </section>',
      '  <section data-logpow-panel="simulation" role="tabpanel" hidden>',
      '    <div class="logpow-fields">',
      '      <label>Sample size N<input id="logPowSimN" type="number" min="20" step="1" value="200"></label>',
      '      <label>Predictors<input id="logPowSimP" type="number" min="1" max="20" step="1" value="3"></label>',
      '      <label>Overall event probability<input id="logPowSimPrev" type="number" min="0.02" max="0.98" step="0.01" value="0.25"></label>',
      '      <label>Assumed odds ratios<input id="logPowSimORs" type="text" value="1.5, 1.2, 2.0"></label>',
      '      <label>Predictor correlation ρ<input id="logPowSimRho" type="number" min="-0.95" max="0.95" step="0.05" value="0"></label>',
      '      <label>Tested coefficient<select id="logPowSimCoef"><option value="1">Coefficient 1</option></select></label>',
      '      <label>Significance α<input id="logPowSimAlpha" type="number" min="0.001" max="0.25" step="0.005" value="0.05"></label>',
      '      <label>Seed<input id="logPowSimSeed" type="number" step="1" value="42"></label>',
      '      <label>Replications<input id="logPowSimCount" type="number" min="50" max="5000" step="50" value="500"></label>',
      '    </div>',
      '    <p class="logpow-error" id="logPowSimError" hidden></p>',
      '    <div class="logpow-actions">',
      '      <button type="button" class="logpow-run" id="logPowSimRun">Run simulation</button>',
      '      <button type="button" class="logpow-textbtn" id="logPowSimCancel" hidden>Cancel</button>',
      '    </div>',
      '    <p class="logpow-sentence" id="logPowSimSentence">Run the simulation for the hypothesis and settings above.</p>',
      '    <p class="logpow-req" id="logPowSimPower">—</p>',
      '    <p class="logpow-note" id="logPowSimDetail"></p>',
      '    <details class="logpow-tech" id="logPowSimTechWrap"><summary>Technical details</summary><div id="logPowSimTech"></div></details>',
      '  </section>',
      '</div>'
    ].join("");
    bind();
    html("logPowSimTech", simTech(simPayload(), "Coefficient 1"));
    if (prefill) importContext(prefill, true);
    else { renderStatus(); schedulePower(); renderAdequacy(); }
  }

  global.StatisticoLogisticPower = {
    mount: mount,
    applyPrefill: function (ctx) { importContext(ctx, false); },
    prefillFromModel: function () {
      if (typeof global._logisticPowerPrefillFn === "function") importContext(global._logisticPowerPrefillFn(), true);
    },
    setUrl: function (u) { global.LOGISTIC_POWER_URL = u; },
    _test: { hsiehPower: hsiehPower, hsiehRequiredN: hsiehRequiredN, epvPlan: epvPlan, normCdf: normCdf, normPpf: normPpf }
  };
})(typeof window !== "undefined" ? window : globalThis);
