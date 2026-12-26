/* global Office */

let independentRangeData = null;
let independentRangeAddress = "";
let independentDialog = null;
// Cache of the last filtered row set (null = no filter active). Settings
// changes (alpha, framework, primary test, ...) call sendIndependentBundle,
// which without this cache would silently revert the analysis to the full
// source range and contradict the still-visible filter banner. With the
// cache, every recompute path — filter apply, filter clear, settings
// change, re-emit on dialog ready — uses the same row set the user sees.
let independentFilteredRows = null;
let independentFilterActive = false;
let _indEmbedMessageHandler = null;

function applyIndependentDemo(message) {
  var demo = message && message.demo;
  if (!demo || !Array.isArray(demo.headers) || !Array.isArray(demo.rows) || demo.rows.length < 1) return false;
  var values = [demo.headers].concat(demo.rows);
  independentRangeData = values;
  independentRangeAddress = demo.address || "Demo data";
  if (window.StatisticoGlobalRange && typeof StatisticoGlobalRange.beginRun === "function") {
    StatisticoGlobalRange.beginRun(values, independentRangeAddress, "demo", null);
  }
  return true;
}

function onRangeDataLoaded(values, address) {
  if (!values || values.length < 2) return showPanel(false);
  independentRangeData = values;
  independentRangeAddress = address || "";
  const headers = values[0] || [];
  const rows = values.slice(1);
  const r = document.getElementById("indRange");
  const n = document.getElementById("indRows");
  const c = document.getElementById("indCols");
  if (r) r.textContent = independentRangeAddress || "Selection";
  if (n) n.textContent = rows.length;
  if (c) c.textContent = headers.length;
  showPanel(true);
  updateButtonState();
  if (independentDialog) sendIndependentBundle();
}

function showPanel(show) {
  const panel = document.getElementById("indPanel");
  const btn = document.getElementById("openIndependentBuilder");
  if (panel) panel.style.display = show ? "block" : "none";
  if (btn) btn.disabled = !show;
}

function getDialogsBaseUrl() {
  const href = window.location.href;
  if (href.includes("/taskpane/")) return `${href.split("/taskpane/")[0]}/dialogs/views/`;
  return `${window.location.origin}/dialogs/views/`;
}

function detachIndEmbedListener() {
  if (_indEmbedMessageHandler) {
    window.removeEventListener("message", _indEmbedMessageHandler);
    _indEmbedMessageHandler = null;
  }
}

function hideIndependentConfigEmbed() {
  detachIndEmbedListener();
  const host = document.getElementById("independentConfigHost");
  const frame = document.getElementById("independentConfigFrame");
  if (host) host.classList.remove("visible");
  if (frame) {
    try { frame.src = "about:blank"; } catch (_e) {}
  }
}

function sendDialogDataToEmbed() {
  const frame = document.getElementById("independentConfigFrame");
  if (!frame || !frame.contentWindow) return;
  const headers = (independentRangeData && independentRangeData.length) ? (independentRangeData[0] || []) : [];
  const rows = (independentRangeData && independentRangeData.length > 1) ? independentRangeData.slice(1) : [];
  // Always open the builder fresh.
  const savedModelSpec = null;
  try {
    frame.contentWindow.postMessage(
      {
        statisticoIndependentHost: true,
        body: JSON.stringify({
          type: "INDEPENDENT_DATA",
          payload: { headers, rows, address: independentRangeAddress, savedModelSpec }
        })
      },
      "*"
    );
  } catch (_e) {}
}

function attachIndEmbedListener() {
  detachIndEmbedListener();
  _indEmbedMessageHandler = function (ev) {
    const d = ev.data;
    if (!d || d.statisticoIndependentEmbed !== true) return;
    let message;
    try {
      message = JSON.parse(d.body || "{}");
    } catch (_e) {
      return;
    }
    if (message.action === "ready" || message.action === "requestData") {
      sendDialogDataToEmbed();
      return;
    }
    if (message.action === "independentModel") {
      applyIndependentDemo(message);
      sessionStorage.setItem("independentModelSpec", JSON.stringify(message.data || message.payload || {}));
      hideIndependentConfigEmbed();
      updateButtonState();
      setTimeout(openIndependentResultsDialog, 380);
      return;
    }
    if (message.action === "close") {
      hideIndependentConfigEmbed();
    }
  };
  window.addEventListener("message", _indEmbedMessageHandler);
}

/** Fallback: floating Office dialog (used only if task pane has no embed host). */
function openIndependentBuilderDialog() {
  Office.context.ui.displayDialogAsync(
    `${getDialogsBaseUrl()}independent/independent-input.html?v=${Date.now()}`,
    DIALOG_SIZES.REGRESSION_BUILDER,
    (asyncResult) => {
      if (asyncResult.status === Office.AsyncResultStatus.Failed) return;
      independentDialog = asyncResult.value;
      setTimeout(sendDialogData, 550);
      if (window.StatisticoDialogHost) {
        StatisticoDialogHost.onUserClosed(independentDialog, function () { independentDialog = null; });
      }
      independentDialog.addEventHandler(Office.EventType.DialogMessageReceived, (arg) => {
        try {
          const message = JSON.parse(arg.message || "{}");
          if (message.action === "ready" || message.action === "requestData") sendDialogData();
          else if (message.action === "independentModel") {
            applyIndependentDemo(message);
            sessionStorage.setItem("independentModelSpec", JSON.stringify(message.data || message.payload || {}));
            independentDialog.close();
            independentDialog = null;
            updateButtonState();
            setTimeout(openIndependentResultsDialog, 380);
          } else if (message.action === "close") {
            if (window.StatisticoDialogHost) {
              StatisticoDialogHost.closeFromMessage(independentDialog, function () { independentDialog = null; });
            } else {
              independentDialog.close();
              independentDialog = null;
            }
          }
        } catch (_e) {}
      });
    }
  );
}

function openIndependentBuilder() {
  const host = document.getElementById("independentConfigHost");
  const frame = document.getElementById("independentConfigFrame");
  if (!host || !frame) {
    openIndependentBuilderDialog();
    return;
  }
  host.classList.add("visible");
  attachIndEmbedListener();
  const url = `${getDialogsBaseUrl()}independent/independent-input.html?embed=1&v=${Date.now()}`;
  frame.src = url;
  try {
    frame.focus();
    host.scrollIntoView({ block: "nearest", behavior: "smooth" });
  } catch (_e) {}
}

function sendDialogData() {
  if (!independentDialog) return;
  const headers = (independentRangeData && independentRangeData.length) ? (independentRangeData[0] || []) : [];
  const rows = (independentRangeData && independentRangeData.length > 1) ? independentRangeData.slice(1) : [];
  // Always open the builder fresh.
  const savedModelSpec = null;
  independentDialog.messageChild(JSON.stringify({
    type: "INDEPENDENT_DATA",
    payload: { headers, rows, address: independentRangeAddress, savedModelSpec }
  }));
}

function parseNum(v) {
  if (v === null || v === undefined || v === "") return NaN;
  const s = String(v).trim().replace(",", ".");
  const n = Number(s);
  return isFinite(n) ? n : NaN;
}

function mean(a) {
  if (!a || !a.length) return NaN;
  return a.reduce((x, y) => x + y, 0) / a.length;
}
function variance(a) {
  if (!a || a.length < 2) return NaN;
  const m = mean(a);
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m);
  return s / (a.length - 1);
}
function sd(a) {
  const v = variance(a);
  return isFinite(v) ? Math.sqrt(Math.max(0, v)) : NaN;
}
function independentRowsForAnalysis() {
  const fullRows = independentRangeData ? independentRangeData.slice(1) : [];
  if (independentFilterActive && Array.isArray(independentFilteredRows)) return independentFilteredRows.slice();
  return fullRows;
}
function unavailableMeanTest(diff, reason, df) {
  return { t: NaN, df: isFinite(df) ? df : NaN, se: NaN, p: NaN, diff: diff, ciLow: NaN, ciHigh: NaN, available: false, reason: reason };
}
function mannWhitneySigma(n1, n2, tieTerm) {
  const N = n1 + n2;
  if (!(n1 > 0) || !(n2 > 0) || !(N > 1)) return NaN;
  const tieAdj = tieTerm / (N * (N - 1));
  const sigma2 = (n1 * n2 / 12) * ((N + 1) - tieAdj);
  return sigma2 > 0 ? Math.sqrt(sigma2) : NaN;
}
function erfSeries(x) {
  const ax = Math.abs(x);
  let term = ax;
  let sum = ax;
  for (let n = 1; n < 200; n++) {
    term *= -ax * ax / n;
    const next = sum + term / (2 * n + 1);
    if (next === sum) break;
    sum = next;
  }
  const value = (2 / Math.sqrt(Math.PI)) * sum;
  return x < 0 ? -value : value;
}
function erfcContinued(x) {
  const ax = Math.abs(x);
  let f = ax, c = ax, d = 0;
  for (let n = 1; n < 200; n++) {
    const a = n / 2;
    d = ax + a * d;
    if (d === 0) d = 1e-30;
    d = 1 / d;
    c = ax + a / c;
    if (c === 0) c = 1e-30;
    const del = c * d;
    f *= del;
    if (Math.abs(del - 1) < 1e-16) break;
  }
  const value = Math.exp(-ax * ax) / Math.sqrt(Math.PI) / f;
  return x >= 0 ? value : 2 - value;
}
function accurateNormalCdfUncached(z) {
  if (!isFinite(z)) return NaN;
  if (z === 0) return 0.5;
  const x = z / Math.SQRT2;
  if (Math.abs(x) < 1.5) return 0.5 * (1 + erfSeries(x));
  const upper = 0.5 * erfcContinued(Math.abs(x));
  return z > 0 ? 1 - upper : upper;
}
function accurateNormalCdf(z) {
  if (!isFinite(z)) return NaN;
  const min = -12;
  const step = 0.0005;
  if (z <= min) return 0;
  if (z >= -min) return 1;
  if (!accurateNormalCdf.table) {
    const n = Math.round((-min - min) / step) + 1;
    accurateNormalCdf.table = new Float64Array(n);
    for (let i = 0; i < n; i++) accurateNormalCdf.table[i] = accurateNormalCdfUncached(min + i * step);
  }
  const x = (z - min) / step;
  const i = Math.floor(x);
  const t = x - i;
  return accurateNormalCdf.table[i] * (1 - t) + accurateNormalCdf.table[i + 1] * t;
}
function normalUpperTail(z) {
  if (!isFinite(z)) return NaN;
  return 1 - accurateNormalCdfUncached(z);
}
function median(a) {
  const s = a.slice().sort((x, y) => x - y);
  if (!s.length) return NaN;
  const k = Math.floor(s.length / 2);
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
}
function quantile(a, q) {
  const s = a.slice().sort((x, y) => x - y);
  if (!s.length) return NaN;
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  if (lo === hi) return s[lo];
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}
function erf(x) {
  const sign = x < 0 ? -1 : 1;
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const ax = Math.abs(x);
  const t = 1 / (1 + p * ax);
  const y = 1 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-ax * ax));
  return sign * y;
}
function normalCdf(z) { return 0.5 * (1 + erf(z / Math.sqrt(2))); }

function chiSquareUpperTailApprox(x, df) {
  if (!isFinite(x) || !isFinite(df) || df <= 0) return NaN;
  const z = (Math.pow(x / df, 1 / 3) - (1 - 2 / (9 * df))) / Math.sqrt(2 / (9 * df));
  return Math.max(0, Math.min(1, 1 - normalCdf(z)));
}

function gammaLowerSeries(a, x) {
  let ap = a;
  let sum = 1 / a;
  let del = sum;
  for (let n = 1; n <= 200; n++) {
    ap += 1;
    del *= x / ap;
    sum += del;
    if (Math.abs(del) < Math.abs(sum) * 1e-12) break;
  }
  return sum * Math.exp(-x + a * Math.log(x) - lnGamma(a));
}

function gammaUpperFraction(a, x) {
  let b = x + 1 - a;
  let c = 1 / 1e-30;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= 200; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = b + an / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-12) break;
  }
  return Math.exp(-x + a * Math.log(x) - lnGamma(a)) * h;
}

function chiSquareUpperTail(x, df) {
  if (!isFinite(x) || !isFinite(df) || df <= 0) return NaN;
  if (x <= 0) return 1;
  const a = df / 2;
  const xx = x / 2;
  const q = xx < a + 1 ? 1 - gammaLowerSeries(a, xx) : gammaUpperFraction(a, xx);
  return isFinite(q) ? Math.max(0, Math.min(1, q)) : chiSquareUpperTailApprox(x, df);
}

function pearsonCorrelation(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length < 3) return NaN;
  const ma = mean(a), mb = mean(b);
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) {
    const xa = a[i] - ma;
    const xb = b[i] - mb;
    num += xa * xb;
    da += xa * xa;
    db += xb * xb;
  }
  const den = Math.sqrt(da * db);
  return den > 0 ? (num / den) : NaN;
}

function detectTwoVarsDesign(rows, aIdx, bIdx, n1, n2) {
  if (aIdx < 0 || bIdx < 0) {
    return {
      status: "invalid",
      badge: "Invalid design",
      message: "Selected columns are missing. Reopen configuration and pick valid variables."
    };
  }
  if (aIdx === bIdx) {
    return {
      status: "invalid",
      badge: "Invalid design",
      message: "The same variable was selected twice. Choose two different variables."
    };
  }

  const a = [];
  const b = [];
  let pairedCount = 0;
  rows.forEach((r) => {
    const va = parseNum(r[aIdx]);
    const vb = parseNum(r[bIdx]);
    if (isFinite(va) && isFinite(vb)) {
      pairedCount++;
      a.push(va);
      b.push(vb);
    }
  });

  const minN = Math.max(1, Math.min(n1, n2));
  const overlap = pairedCount / minN;
  const corr = pearsonCorrelation(a, b);
  const alignedRows = pairedCount >= 10 && overlap >= 0.85;

  if (alignedRows) {
    return {
      status: "alignment-question",
      badge: "Design question",
      pairedCount,
      overlap,
      corr,
      message: "These columns share aligned rows. Row alignment alone does not establish pairing. Confirm whether the observations are independent."
    };
  }

  return {
    status: "independent",
    badge: "Independent",
    pairedCount,
    overlap,
    corr,
    message: "Design is compatible with independent-group comparison."
  };
}

function meanTailP(t, df, alt) {
  var contract = globalThis.StatisticoIndependentContract;
  if (contract && typeof contract.studentTTailP === "function") {
    var direct = contract.studentTTailP(t, df, alt);
    if (isFinite(direct)) return Math.max(0, Math.min(1, direct));
  }
  if (contract && typeof contract.studentTTwoSidedP === "function") {
    var twoDirect = contract.studentTTwoSidedP(t, df);
    if (isFinite(twoDirect)) {
      var tail = alt === "greater" ? (t >= 0 ? twoDirect / 2 : 1 - twoDirect / 2)
        : alt === "less" ? (t <= 0 ? twoDirect / 2 : 1 - twoDirect / 2)
        : twoDirect;
      return Math.max(0, Math.min(1, tail));
    }
  }
  var two = 2 * normalUpperTail(Math.abs(t));
  if (alt === "greater") return Math.max(0, Math.min(1, t >= 0 ? two / 2 : 1 - two / 2));
  if (alt === "less") return Math.max(0, Math.min(1, t <= 0 ? two / 2 : 1 - two / 2));
  return Math.max(0, Math.min(1, two));
}
function studentCritical(df, alpha) {
  var contract = globalThis.StatisticoIndependentContract;
  if (contract && typeof contract.studentTCritical === "function") return contract.studentTCritical(df, alpha);
  return NaN;
}
function computeWelch(x, y, alt, alpha) {
  var contract = globalThis.StatisticoIndependentContract;
  if (contract && typeof contract.computeWelch === "function") return contract.computeWelch(x, y, alt, alpha);
  const n1 = x.length, n2 = y.length;
  const diff = (n1 && n2) ? mean(x) - mean(y) : NaN;
  if (n1 < 2 || n2 < 2) return unavailableMeanTest(diff, "Each group needs at least two observations.");
  const v1 = variance(x), v2 = variance(y);
  const se = Math.sqrt((v1 / n1) + (v2 / n2));
  if (!(se > 0) || !isFinite(se)) return unavailableMeanTest(diff, "The standard error is zero or unavailable.");
  const num = Math.pow((v1 / n1) + (v2 / n2), 2);
  const den = (Math.pow(v1 / n1, 2) / (n1 - 1)) + (Math.pow(v2 / n2, 2) / (n2 - 1));
  if (!(den > 0)) return unavailableMeanTest(diff, "Welch degrees of freedom are unavailable.");
  const df = num / den;
  const t = diff / se;
  const a = alpha > 0 && alpha < 1 ? alpha : 0.05;
  const p = meanTailP(t, df, alt);
  const crit = studentCritical(df, a);
  return { t, df, se, p: Math.max(0, Math.min(1, p)), diff, ciLow: diff - crit * se, ciHigh: diff + crit * se, available: true };
}

function computeStudent(x, y, alt, alpha) {
  var contract = globalThis.StatisticoIndependentContract;
  if (contract && typeof contract.computeStudent === "function") return contract.computeStudent(x, y, alt, alpha);
  const n1 = x.length, n2 = y.length;
  const diff = (n1 && n2) ? mean(x) - mean(y) : NaN;
  const df = n1 + n2 - 2;
  if (n1 < 2 || n2 < 2) return unavailableMeanTest(diff, "Each group needs at least two observations.", df > 0 ? df : NaN);
  if (!(df > 0)) return unavailableMeanTest(diff, "Student degrees of freedom are unavailable.");
  const v1 = variance(x), v2 = variance(y);
  const sp2 = ((((n1 - 1) * v1) + ((n2 - 1) * v2)) / df);
  const se = Math.sqrt(sp2 * ((1 / n1) + (1 / n2)));
  if (!(se > 0) || !isFinite(se)) return unavailableMeanTest(diff, "The pooled standard error is zero or unavailable.", df);
  const t = diff / se;
  const a = alpha > 0 && alpha < 1 ? alpha : 0.05;
  const p = meanTailP(t, df, alt);
  const crit = studentCritical(df, a);
  return { t, df, se, p: Math.max(0, Math.min(1, p)), diff, ciLow: diff - crit * se, ciHigh: diff + crit * se, available: true };
}

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
}

function computePermutationT(x, y, alt, iterations) {
  if (!x.length || !y.length) return { diff: NaN, p: NaN, iterations: 0 };
  const n1 = x.length;
  const pooled = x.concat(y);
  const obs = mean(x) - mean(y);
  const absObs = Math.abs(obs);
  const B = Math.max(200, Math.min(4000, Number(iterations) || 1200));
  let extreme = 0;
  for (let b = 0; b < B; b++) {
    const sample = pooled.slice();
    shuffleInPlace(sample);
    const xa = sample.slice(0, n1);
    const xb = sample.slice(n1);
    const d = mean(xa) - mean(xb);
    if (alt === "greater") {
      if (d >= obs) extreme++;
    } else if (alt === "less") {
      if (d <= obs) extreme++;
    } else if (Math.abs(d) >= absObs) {
      extreme++;
    }
  }
  const p = (extreme + 1) / (B + 1);
  return { diff: obs, p: Math.max(0, Math.min(1, p)), iterations: B };
}

function computeMannWhitney(x, y, alt) {
  const all = [];
  x.forEach(v => all.push({ v, g: 1 }));
  y.forEach(v => all.push({ v, g: 2 }));
  all.sort((a, b) => a.v - b.v);
  let i = 0;
  let tieTerm = 0;
  while (i < all.length) {
    let j = i + 1;
    while (j < all.length && all[j].v === all[i].v) j++;
    const tie = j - i;
    tieTerm += tie * tie * tie - tie;
    const r = (i + 1 + j) / 2;
    for (let k = i; k < j; k++) all[k].rank = r;
    i = j;
  }
  const r1 = all.filter(d => d.g === 1).reduce((s, d) => s + d.rank, 0);
  const n1 = x.length, n2 = y.length;
  const u1 = r1 - (n1 * (n1 + 1)) / 2;
  const mu = n1 * n2 / 2;
  const sigma = mannWhitneySigma(n1, n2, tieTerm);
  if (!(sigma > 0)) return { u: u1, z: NaN, p: NaN, available: false, reason: "All observations are tied, so the rank variance is zero." };
  const z = (u1 - mu) / sigma;
  let p = 2 * normalUpperTail(Math.abs(z));
  if (alt === "greater") p = normalUpperTail(z);
  if (alt === "less") p = accurateNormalCdfUncached(z);
  return { u: u1, z, p: Math.max(0, Math.min(1, p)), available: true };
}

function cliffsDelta(x, y) {
  let gt = 0, lt = 0;
  for (let i = 0; i < x.length; i++) {
    for (let j = 0; j < y.length; j++) {
      if (x[i] > y[j]) gt++;
      else if (x[i] < y[j]) lt++;
    }
  }
  return (gt - lt) / Math.max(1, x.length * y.length);
}

function adjustPValues(raw, method) {
  const m = raw.length;
  if (!m) return [];
  if (method === "none") return raw.slice();
  if (method === "bonferroni") return raw.map(p => Math.min(1, p * m));
  if (method === "holm") {
    const idx = raw.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
    const out = Array(m).fill(1);
    let running = 0;
    for (let k = 0; k < m; k++) {
      const adj = Math.min(1, (m - k) * idx[k].p);
      running = Math.max(running, adj);
      out[idx[k].i] = running;
    }
    return out;
  }
  if (method === "bh") {
    const idx = raw.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
    const out = Array(m).fill(1);
    let running = 1;
    for (let k = m - 1; k >= 0; k--) {
      const adj = Math.min(1, (m / (k + 1)) * idx[k].p);
      running = Math.min(running, adj);
      out[idx[k].i] = running;
    }
    return out;
  }
  return raw.slice();
}

function logGammaTukey(z) {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let x = z, y = z, tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j++) ser += c[j] / ++y;
  return Math.log(2.5066282746310005 * ser / x) - tmp;
}

function logGammaLanczos(z) {
  const p = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGammaLanczos(1 - z);
  const zz = z - 1;
  let x = p[0];
  for (let i = 1; i < 9; i++) x += p[i] / (zz + i);
  const t = zz + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (zz + 0.5) * Math.log(t) - t + Math.log(x);
}

function rangeCdfTukey(w, k) {
  if (!(w > 0) || k < 2) return 0;
  if (!rangeCdfTukey.cache) rangeCdfTukey.cache = new Map();
  const cacheKey = k + "|" + w;
  if (rangeCdfTukey.cache.has(cacheKey)) return rangeCdfTukey.cache.get(cacheKey);
  if (w / 2 >= 8) {
    rangeCdfTukey.cache.set(cacheKey, 1);
    return 1;
  }
  const xleg = [0.9815606342467193, 0.9041172563704749, 0.7699026741943047, 0.5873179542866175, 0.3678314989981802, 0.1252334085114689];
  const aleg = [0.04717533638651183, 0.1069393259953184, 0.1600783285433462, 0.2031674267230659, 0.2334925365383548, 0.2491470458134028];
  let pr = 2 * accurateNormalCdfUncached(w / 2) - 1;
  pr = pr >= Math.exp(-50 / k) ? Math.pow(pr, k) : 0;
  const intervals = w > 3 ? 2 : 3;
  let blb = w / 2;
  const binc = (8 - blb) / intervals;
  let bub = blb + binc;
  let einsum = 0;
  for (let wi = 1; wi <= intervals; wi++) {
    let elsum = 0;
    const a = 0.5 * (bub + blb);
    const b = 0.5 * (bub - blb);
    for (let jj = 1; jj <= 12; jj++) {
      const j = jj <= 6 ? jj : 13 - jj;
      const xx = jj <= 6 ? -xleg[j - 1] : xleg[j - 1];
      const ac = a + b * xx;
      if (ac * ac > 60) break;
      const inner = accurateNormalCdfUncached(ac) - accurateNormalCdfUncached(ac - w);
      if (inner >= Math.exp(-30 / (k - 1))) {
        elsum += aleg[j - 1] * Math.exp(-0.5 * ac * ac) * Math.pow(inner, k - 1);
      }
    }
    elsum *= (2 * b * k) / Math.sqrt(2 * Math.PI);
    einsum += elsum;
    blb = bub;
    bub += binc;
  }
  pr += einsum;
  const value = pr <= Math.exp(-30) ? 0 : Math.min(1, pr);
  rangeCdfTukey.cache.set(cacheKey, value);
  return value;
}

function tukeyCdf(q, k, df) {
  if (!(q > 0) || !(k >= 2) || !(df > 0)) return q <= 0 ? 0 : NaN;
  if (!tukeyCdf.cache) tukeyCdf.cache = new Map();
  const cacheKey = q + "|" + k + "|" + df;
  if (tukeyCdf.cache.has(cacheKey)) return tukeyCdf.cache.get(cacheKey);
  if (df > 25000) {
    const wide = rangeCdfTukey(q, k);
    tukeyCdf.cache.set(cacheKey, wide);
    return wide;
  }
  const xleg = [0.9894009349916499, 0.9445750230732326, 0.8656312023878318, 0.7554044083550030, 0.6178762444026437, 0.4580167776572274, 0.2816035507792589, 0.09501250983763744];
  const aleg = [0.02715245941175409, 0.06225352393864789, 0.09515851168249278, 0.1246289712555339, 0.1495959888165767, 0.1691565193950025, 0.1826034150449236, 0.1894506104550685];
  const f2 = df * 0.5;
  let f2lf = (f2 * Math.log(df) - df * Math.LN2) - logGammaLanczos(f2);
  const f21 = f2 - 1;
  const ff4 = df * 0.25;
  let ulen = 1;
  if (df > 100) ulen = 0.5;
  if (df > 800) ulen = 0.25;
  if (df > 5000) ulen = 0.125;
  f2lf += Math.log(ulen);
  let ans = 0;
  let otsum = 0;
  for (let i = 1; i <= 50; i++) {
    otsum = 0;
    const twa1 = (2 * i - 1) * ulen;
    for (let jj = 1; jj <= 16; jj++) {
      let t1, qsqz, node, coef;
      if (jj > 8) {
        node = xleg[jj - 9];
        coef = aleg[jj - 9];
        t1 = (f2lf + f21 * Math.log(twa1 + node * ulen)) - ((node * ulen + twa1) * ff4);
        qsqz = q * Math.sqrt((node * ulen + twa1) * 0.5);
      } else {
        node = xleg[jj - 1];
        coef = aleg[jj - 1];
        t1 = (f2lf + f21 * Math.log(twa1 - node * ulen)) + ((node * ulen - twa1) * ff4);
        qsqz = q * Math.sqrt((twa1 - node * ulen) * 0.5);
      }
      if (t1 >= -30) otsum += rangeCdfTukey(qsqz, k) * coef * Math.exp(t1);
    }
    if (i * ulen >= 1 && otsum <= 1e-14) break;
    ans += otsum;
  }
  const value = Math.min(1, ans);
  tukeyCdf.cache.set(cacheKey, value);
  return value;
}

function tukeyInitialQuantile(p, k, df) {
  const p0 = 0.322232421088, q0 = 0.993484626060e-01;
  const p1 = -1.0, q1 = 0.588581570495;
  const p2 = -0.342242088547, q2 = 0.531103462366;
  const p3 = -0.204231210125, q3 = 0.103537752850;
  const p4 = -0.453642210148e-04, q4 = 0.38560700634e-02;
  const c1 = 0.8832, c2 = 0.2368, c3 = 1.214, c4 = 1.208, c5 = 1.4142, vmax = 120.0;
  const ps = 0.5 - 0.5 * p;
  const yi = Math.sqrt(Math.log(1.0 / (ps * ps)));
  let t = yi + ((((yi * p4 + p3) * yi + p2) * yi + p1) * yi + p0) / ((((yi * q4 + q3) * yi + q2) * yi + q1) * yi + q0);
  if (df < vmax) t += (t * t * t + t) / df / 4.0;
  let q = c1 - c2 * t;
  if (df < vmax) q += -c3 / df + c4 * t / df;
  return t * (q * Math.log(k - 1.0) + c5);
}

function tukeyQuantile(p, k, df) {
  k = Math.max(2, Math.round(k));
  df = Math.max(1, df);
  if (!tukeyQuantile.cache) tukeyQuantile.cache = new Map();
  const cacheKey = p + "|" + k + "|" + df;
  if (tukeyQuantile.cache.has(cacheKey)) return tukeyQuantile.cache.get(cacheKey);
  const eps = 0.0001;
  let x0 = tukeyInitialQuantile(p, k, df);
  let valx0 = tukeyCdf(x0, k, df) - p;
  let x1 = valx0 > 0 ? Math.max(0, x0 - 1) : x0 + 1;
  let valx1 = tukeyCdf(x1, k, df) - p;
  let ans = x1;
  for (let iter = 1; iter < 50; iter++) {
    ans = x1 - ((valx1 * (x1 - x0)) / (valx1 - valx0));
    valx0 = valx1;
    x0 = x1;
    if (ans < 0) {
      ans = 0;
      valx1 = -p;
    } else {
      valx1 = tukeyCdf(ans, k, df) - p;
    }
    x1 = ans;
    if (Math.abs(x1 - x0) < eps) break;
  }
  tukeyQuantile.cache.set(cacheKey, ans);
  return ans;
}

function pooledRankTable(grouped, levels) {
  const pooled = [];
  levels.forEach((lv, gi) => (grouped[lv] || []).forEach(v => pooled.push({ v, gi })));
  pooled.sort((a, b) => a.v - b.v);
  let tieCube = 0;
  let i = 0;
  while (i < pooled.length) {
    let j = i + 1;
    while (j < pooled.length && pooled[j].v === pooled[i].v) j++;
    const t = j - i;
    if (t > 1) tieCube += (t * t * t) - t;
    const r = (i + 1 + j) / 2;
    for (let k = i; k < j; k++) pooled[k].rank = r;
    i = j;
  }
  const N = pooled.length;
  const rankSums = Array(levels.length).fill(0);
  pooled.forEach(p => { rankSums[p.gi] += p.rank; });
  const meanRanks = {};
  levels.forEach((lv, g) => {
    meanRanks[lv] = rankSums[g] / Math.max(1, (grouped[lv] || []).length);
  });
  let hRaw = 0;
  levels.forEach((lv, g) => {
    const ng = (grouped[lv] || []).length;
    hRaw += (rankSums[g] * rankSums[g]) / Math.max(1, ng);
  });
  hRaw = (12 / (N * (N + 1))) * hRaw - 3 * (N + 1);
  const tieDenom = (N * N * N) - N;
  const tieFactor = tieDenom > 0 ? tieCube / tieDenom : 0;
  const correction = tieFactor > 0 && tieFactor < 1 ? 1 - tieFactor : 1;
  const h = correction > 0 && correction < 1 ? hRaw / correction : hRaw;
  return { N, meanRanks, hRaw, h, tieFactor, tieCube, tieCorrection: tieFactor > 0 };
}

function resolvePosthocMethod(requested, framework, primaryTest) {
  if (framework === "nonparametric") {
    return requested === "mann-whitney" ? "mann-whitney" : "dunn";
  }
  if (requested === "games-howell" || requested === "gameshowell" || requested === "games") return "games-howell";
  if (requested === "tukey") return "tukey";
  return primaryTest === "welch" ? "games-howell" : "tukey";
}

function computePosthocRows(grouped, levels, framework, correction, spec) {
  spec = spec || {};
  const method = resolvePosthocMethod(spec.method, framework, spec.primaryTest);
  const k = levels.length;
  const rows = [];
  if (method === "mann-whitney") {
    for (let i = 0; i < k - 1; i++) {
      for (let j = i + 1; j < k; j++) {
        const a = grouped[levels[i]] || [];
        const b = grouped[levels[j]] || [];
        const mw = computeMannWhitney(a, b, "two-sided");
        rows.push({
          comparison: `${levels[i]} vs ${levels[j]}`,
          statistic: `U=${mw.u.toFixed(2)}`,
          rawP: mw.p,
          estimate: (2 * (mw.u / Math.max(1, a.length * b.length)) - 1),
          estimateKind: "rank-biserial",
          intervalKind: "unavailable"
        });
      }
    }
  } else if (method === "dunn") {
    const ranks = pooledRankTable(grouped, levels);
    const N = ranks.N;
    const tieTerm = ranks.tieCube / (12 * Math.max(1, N - 1));
    const base = (N * (N + 1) / 12) - tieTerm;
    for (let i = 0; i < k - 1; i++) {
      for (let j = i + 1; j < k; j++) {
        const ni = (grouped[levels[i]] || []).length;
        const nj = (grouped[levels[j]] || []).length;
        const diff = ranks.meanRanks[levels[i]] - ranks.meanRanks[levels[j]];
        const se = Math.sqrt(Math.max(0, base) * (1 / Math.max(1, ni) + 1 / Math.max(1, nj)));
        const z = se > 0 ? diff / se : 0;
        const p = se > 0 ? 2 * normalUpperTail(Math.abs(z)) : NaN;
        rows.push({
          comparison: `${levels[i]} vs ${levels[j]}`,
          statistic: `z=${z.toFixed(2)}`,
          rawP: p,
          estimate: diff,
          estimateKind: "mean-rank-difference",
          intervalKind: "unavailable"
        });
      }
    }
  } else if (method === "games-howell") {
    for (let i = 0; i < k - 1; i++) {
      for (let j = i + 1; j < k; j++) {
        const a = grouped[levels[i]] || [];
        const b = grouped[levels[j]] || [];
        const na = a.length, nb = b.length;
        const va = variance(a), vb = variance(b);
        const diff = mean(a) - mean(b);
        const se = Math.sqrt(0.5 * (va / Math.max(1, na) + vb / Math.max(1, nb)));
        const q = se > 0 ? Math.abs(diff) / se : 0;
        const df = Math.pow(va / na + vb / nb, 2) / (Math.pow(va / na, 2) / Math.max(1, na - 1) + Math.pow(vb / nb, 2) / Math.max(1, nb - 1));
        const p = se > 0 ? Math.max(0, 1 - tukeyCdf(q, k, df)) : NaN;
        const crit = tukeyQuantile(1 - (spec.alpha || 0.05), k, df);
        const sp = Math.sqrt((((Math.max(0, na - 1)) * va) + ((Math.max(0, nb - 1)) * vb)) / Math.max(1, na + nb - 2));
        rows.push({
          comparison: `${levels[i]} vs ${levels[j]}`,
          statistic: `q=${q.toFixed(2)}`,
          rawP: NaN,
          adjP: p,
          estimate: diff,
          estimateKind: "mean-difference",
          intervalKind: "simultaneous",
          ciLower: diff - crit * se,
          ciUpper: diff + crit * se,
          cohenD: sp > 0 ? diff / sp : NaN
        });
      }
    }
  } else {
    const ms = spec.msWithin;
    const df = spec.dfError;
    for (let i = 0; i < k - 1; i++) {
      for (let j = i + 1; j < k; j++) {
        const a = grouped[levels[i]] || [];
        const b = grouped[levels[j]] || [];
        const na = a.length, nb = b.length;
        const diff = mean(a) - mean(b);
        const se = ms > 0 ? Math.sqrt(ms * 0.5 * (1 / Math.max(1, na) + 1 / Math.max(1, nb))) : 0;
        const q = se > 0 ? Math.abs(diff) / se : 0;
        const p = se > 0 ? Math.max(0, 1 - tukeyCdf(q, k, df)) : NaN;
        const crit = tukeyQuantile(1 - (spec.alpha || 0.05), k, df);
        const sp = Math.sqrt(ms);
        rows.push({
          comparison: `${levels[i]} vs ${levels[j]}`,
          statistic: `q=${q.toFixed(2)}`,
          rawP: NaN,
          adjP: p,
          estimate: diff,
          estimateKind: "mean-difference",
          intervalKind: "simultaneous",
          ciLower: isFinite(crit) ? diff - crit * se : NaN,
          ciUpper: isFinite(crit) ? diff + crit * se : NaN,
          cohenD: sp > 0 ? diff / sp : NaN
        });
      }
    }
  }
  const builtin = method === "tukey" || method === "games-howell";
  const familySize = rows.length;
  const adj = builtin ? null : adjustPValues(rows.map(r => r.rawP), correction || "holm");
  const estimateLabel = method === "dunn"
    ? "Mean rank difference"
    : (method === "mann-whitney" ? "Rank-biserial r" : "Mean difference");
  return {
    method,
    correction: builtin ? "builtin" : (correction || "holm"),
    familySize,
    estimateLabel,
    intervalKind: builtin ? "simultaneous" : "unavailable",
    intervalNote: builtin
      ? "Simultaneous interval from the studentized-range critical value."
      : "Interval unavailable for this effect estimator.",
    treatment: method === "mann-whitney"
      ? "Mann–Whitney U uses average ranks for ties and an asymptotic normal p-value with no continuity correction."
      : (method === "dunn" ? "Dunn reports a mean-rank difference. Rank-biserial r is a separate effect estimator." : ""),
    rows: rows.map((r, i) => ({
      comparison: r.comparison,
      statistic: r.statistic,
      rawP: r.rawP,
      adjP: builtin ? r.adjP : adj[i],
      estimate: r.estimate,
      estimateKind: r.estimateKind,
      intervalKind: r.intervalKind || (builtin ? "simultaneous" : "unavailable"),
      ciLower: r.ciLower,
      ciUpper: r.ciUpper,
      cohenD: r.cohenD
    }))
  };
}

function lnGamma(z) {
  const p = [0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - lnGamma(1 - z);
  z -= 1;
  let x = p[0];
  for (let i = 1; i < 9; i++) x += p[i] / (z + i);
  const t = z + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

function regularizedIncompleteBeta(a, b, x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (x > (a + 1) / (a + b + 2)) return 1 - regularizedIncompleteBeta(b, a, 1 - x);
  const lbeta = lnGamma(a) + lnGamma(b) - lnGamma(a + b);
  const front = Math.exp(Math.log(x) * a + Math.log(1 - x) * b - lbeta) / a;
  const STOP = 1e-12;
  const TINY = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - qab * x / qap;
  if (Math.abs(d) < TINY) d = TINY;
  d = 1 / d;
  let h = d;
  for (let i = 1; i <= 200; i++) {
    const m2 = 2 * i;
    let aa = i * (b - i) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY;
    c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d;
    h *= d * c;
    aa = -(a + i) * (qab + i) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY;
    c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < STOP) break;
  }
  return Math.max(0, Math.min(1, front * h));
}

function fUpperTail(f, df1, df2) {
  if (!isFinite(f) || !isFinite(df1) || !isFinite(df2) || df1 <= 0 || df2 <= 0) return NaN;
  if (f <= 0) return 1;
  const x = df2 / (df2 + df1 * f);
  const upper = regularizedIncompleteBeta(df2 / 2, df1 / 2, x);
  if (!isFinite(upper)) return NaN;
  return Math.max(0, Math.min(1, upper));
}

function computeOneWayAnovaFromArrays(arrays) {
  const clean = (arrays || []).filter(a => Array.isArray(a) && a.length > 0);
  const k = clean.length;
  if (k < 2) return null;
  const N = clean.reduce((s, a) => s + a.length, 0);
  const grand = clean.reduce((acc, arr) => acc.concat(arr), []);
  const grandMean = mean(grand);
  let ssBetween = 0;
  let ssWithin = 0;
  clean.forEach(arr => {
    const m = mean(arr);
    ssBetween += arr.length * Math.pow(m - grandMean, 2);
    arr.forEach(v => { ssWithin += Math.pow(v - m, 2); });
  });
  const ssTotal = ssBetween + ssWithin;
  const df1 = k - 1;
  const df2 = N - k;
  if (!(df1 > 0) || !(df2 > 0)) {
    return { k, N, ssBetween, ssWithin, ssTotal, df1, df2, msBetween: NaN, msWithin: NaN, f: NaN, p: NaN, available: false, reason: "Residual degrees of freedom are unavailable." };
  }
  const msBetween = ssBetween / df1;
  const msWithin = ssWithin / df2;
  if (!(msWithin > 0)) {
    return { k, N, ssBetween, ssWithin, ssTotal, df1, df2, msBetween, msWithin, f: NaN, p: NaN, available: false, reason: "Within-group variance is zero." };
  }
  const f = msBetween / msWithin;
  const p = fUpperTail(f, df1, df2);
  return { k, N, ssBetween, ssWithin, ssTotal, df1, df2, msBetween, msWithin, f, p, available: true };
}

function computeLeveneLike(grouped, levels, useMedianCenter) {
  const devArrays = (levels || []).map((lv) => {
    const arr = (grouped[lv] || []).filter(v => isFinite(v));
    if (!arr.length) return [];
    const c = useMedianCenter ? median(arr) : mean(arr);
    return arr.map(v => Math.abs(v - c));
  }).filter(a => a.length > 0);
  const out = computeOneWayAnovaFromArrays(devArrays);
  if (!out) return null;
  return {
    f: out.f,
    df1: out.df1,
    df2: out.df2,
    p: out.p
  };
}

function computeWelchAnova(grouped, levels) {
  const rows = (levels || []).map((lv) => {
    const arr = (grouped[lv] || []).filter(v => isFinite(v));
    if (arr.length < 2) return null;
    const v = variance(arr);
    if (!(v > 0)) return { unavailable: true };
    return {
      n: arr.length,
      mean: mean(arr),
      variance: v
    };
  });
  if (rows.some(r => !r || r.unavailable)) {
    return { f: NaN, df1: Math.max(0, (levels || []).length - 1), df2: NaN, p: NaN, available: false, reason: "A group variance is zero or unavailable." };
  }
  const usable = rows.filter(Boolean);
  const k = usable.length;
  if (k < 2) return null;
  const w = usable.map(r => r.n / r.variance);
  const wSum = w.reduce((s, x) => s + x, 0);
  if (!(wSum > 0)) return { f: NaN, df1: k - 1, df2: NaN, p: NaN, available: false, reason: "Welch weights are unavailable." };
  const yBarW = usable.reduce((s, r, i) => s + w[i] * r.mean, 0) / wSum;
  const df1 = k - 1;
  let a = 0;
  for (let i = 0; i < k; i++) a += w[i] * Math.pow(usable[i].mean - yBarW, 2);
  a = a / df1;
  let uSum = 0;
  for (let i = 0; i < k; i++) {
    const ni = usable[i].n;
    const wi = w[i];
    uSum += (1 / (ni - 1)) * Math.pow(1 - wi / wSum, 2);
  }
  if (!(uSum > 0) || !(k * k - 1)) return { f: NaN, df1, df2: NaN, p: NaN, available: false, reason: "Welch denominator degrees of freedom are unavailable." };
  const c = 1 + (2 * Math.max(0, k - 2) / (k * k - 1)) * uSum;
  const f = c > 0 ? a / c : NaN;
  const df2 = (k * k - 1) / (3 * uSum);
  const p = fUpperTail(f, df1, df2);
  return { f, df1, df2, p, available: true };
}

function buildIndependentBundle(headers, rows, spec) {
  console.log("=== buildIndependentBundle START ===");
  console.log("spec:", spec);
  const compareMode = spec.compareMode || (spec.mode === "k-plus" ? "k-plus" : "two-vars");
  console.log("compareMode:", compareMode);
  const mode = compareMode === "k-plus" ? "k-plus" : "two-column";
  const primaryFramework = spec.primaryFramework || "parametric";
  const primaryTest = spec.primaryTest || "welch";
  const posthocMethod = resolvePosthocMethod(spec.posthocMethod, primaryFramework, primaryTest);
  const posthocCorrection = spec.posthocCorrection || "holm";
  let selectedColumns = Array.isArray(spec.selectedColumns) && spec.selectedColumns.length
    ? spec.selectedColumns.filter(name => headers.indexOf(name) >= 0)
    : headers.slice();
  console.log("selectedColumns (before k-plus check):", selectedColumns);
  if (compareMode === "k-plus" && (!Array.isArray(spec.selectedColumns) || !spec.selectedColumns.length)) {
    // Do not silently expand to all columns in k-plus mode.
    const seeded = [spec.valueColumn, spec.groupColumn]
      .filter(Boolean)
      .filter((v, i, a) => a.indexOf(v) === i)
      .filter((name) => headers.indexOf(name) >= 0);
    selectedColumns = seeded.length >= 3 ? seeded : headers.slice(0, Math.min(3, headers.length));
    console.log("selectedColumns (k-plus fallback applied):", selectedColumns);
  }
  console.log("selectedColumns (final):", selectedColumns);
  console.log("headers:", headers);
  const selectedColumnStats = selectedColumns.map((name) => {
    const idx = headers.indexOf(name);
    const values = [];
    rows.forEach((r) => {
      const v = parseNum(r[idx]);
      if (isFinite(v)) values.push(v);
    });
    return {
      name,
      n: values.length,
      mean: values.length ? mean(values) : NaN,
      sd: values.length ? sd(values) : NaN
    };
  });
  let g1 = [], g2 = [];
  let grouped = {};
  let kplusSummary = null;
  let designValidation = {
    status: "independent",
    badge: "Independent",
    message: "Design is compatible with independent-group comparison."
  };
  if (compareMode === "two-vars") {
    const aIdx = headers.indexOf(spec.groupA || selectedColumns[0] || headers[0]);
    const bIdx = headers.indexOf(spec.groupB || selectedColumns[1] || selectedColumns[0] || headers[1] || headers[0]);
    rows.forEach(r => {
      const a = parseNum(r[aIdx]);
      const b = parseNum(r[bIdx]);
      if (isFinite(a)) g1.push(a);
      if (isFinite(b)) g2.push(b);
    });
    designValidation = detectTwoVarsDesign(rows, aIdx, bIdx, g1.length, g2.length);
  } else {
    // In k-plus mode, each selected variable is treated as one independent group.
    selectedColumns.forEach((colName) => {
      const colIdx = headers.indexOf(colName);
      if (colIdx < 0) return;
      const vals = [];
      rows.forEach((r) => {
        const v = parseNum(r[colIdx]);
        if (isFinite(v)) vals.push(v);
      });
      if (vals.length) grouped[colName] = vals;
    });
    const levels = Object.keys(grouped).filter(k => grouped[k].length > 0);
    const allVals = [];
    levels.forEach((lv) => (grouped[lv] || []).forEach((v) => allVals.push(v)));
    kplusSummary = {
      variableCount: levels.length,
      levelsCount: levels.length,
      totalN: allVals.length,
      meanOverall: allVals.length ? mean(allVals) : NaN
    };
    if (levels.length >= 2) {
      g1 = grouped[levels[0]].slice();
      g2 = grouped[levels[1]].slice();
    }
  }
  const alt = spec.hypothesis || "two-sided";
  const alpha = 1 - Number(spec.confidence || 0.95);
  const welchFallback = { t: NaN, df: NaN, p: NaN, se: NaN, diff: (g1.length && g2.length) ? (mean(g1) - mean(g2)) : NaN, ciLow: NaN, ciHigh: NaN };
  let welch = welchFallback, student = { t: NaN, df: NaN, p: NaN }, mw = { u: NaN, p: NaN };
  try { welch = computeWelch(g1, g2, alt, alpha) || welchFallback; } catch (err) { console.error(err); }
  try { student = computeStudent(g1, g2, alt, alpha) || student; } catch (err) { console.error(err); }
  const permutation = computePermutationT(g1, g2, alt, spec.permutationIterations || 1200);
  try { mw = computeMannWhitney(g1, g2, alt) || mw; } catch (err) { console.error(err); }
  const n1 = g1.length, n2 = g2.length;
  const dfPooled = n1 + n2 - 2;
  const sp = (n1 >= 2 && n2 >= 2 && dfPooled > 0)
    ? Math.sqrt((((n1 - 1) * variance(g1)) + ((n2 - 1) * variance(g2))) / dfPooled)
    : NaN;
  const d = sp > 0 ? (mean(g1) - mean(g2)) / sp : NaN;
  const g = isFinite(d) ? d * (1 - (3 / Math.max(1, (4 * (n1 + n2) - 9)))) : NaN;
  const delta = (n1 && n2) ? cliffsDelta(g1, g2) : NaN;
  const rrb = (n1 && n2 && isFinite(mw.u)) ? 2 * (mw.u / (n1 * n2)) - 1 : NaN;
  const ps = (delta + 1) / 2;
  let omnibus = null;
  let posthoc = { enabled: false, method: posthocMethod, correction: posthocCorrection, rows: [] };
  if (compareMode === "k-plus") {
    const levels = Object.keys(grouped).filter(k => grouped[k].length > 0);
    const arrays = levels.map(k => grouped[k]);
    const groupDescriptives = levels.map((lv) => {
      const arr = grouped[lv] || [];
      return {
        name: lv,
        n: arr.length,
        mean: arr.length ? mean(arr) : NaN,
        sd: arr.length > 1 ? sd(arr) : NaN
      };
    });
    console.log("[buildIndependentBundle k-plus] levels:", levels);
    console.log("[buildIndependentBundle k-plus] groupDescriptives:", groupDescriptives);
    const anova = computeOneWayAnovaFromArrays(arrays);
    const N = anova ? anova.N : 0;
    const df1 = anova ? anova.df1 : Math.max(1, levels.length - 1);
    const df2 = anova ? anova.df2 : Math.max(1, N - levels.length);
    const f = anova ? anova.f : NaN;
    const pAnova = anova ? anova.p : NaN;

    const ranks = pooledRankTable(grouped, levels);
    const H = ranks.h;
    const meanRanks = ranks.meanRanks;
    const pKw = chiSquareUpperTail(H, df1);
    const etaSquared = (anova && (anova.ssBetween + anova.ssWithin) > 0) ? (anova.ssBetween / (anova.ssBetween + anova.ssWithin)) : NaN;
    const omegaSquared = (anova && (anova.ssTotal + anova.msWithin) > 0)
      ? Math.max(0, (anova.ssBetween - (anova.df1 * anova.msWithin)) / (anova.ssTotal + anova.msWithin))
      : NaN;
    const cohenF = (isFinite(etaSquared) && etaSquared >= 0 && etaSquared < 1) ? Math.sqrt(etaSquared / Math.max(1e-12, (1 - etaSquared))) : NaN;
    const epsilonSquared = N > 1 ? Math.max(0, H / (N - 1)) : NaN;
    const etaSquaredH = (N > levels.length)
      ? Math.max(0, (H - levels.length + 1) / (N - levels.length))
      : NaN;
    const levene = computeLeveneLike(grouped, levels, false);
    const brownForsythe = computeLeveneLike(grouped, levels, true);
    const welchAnova = computeWelchAnova(grouped, levels);
    omnibus = {
      levels,
      N,
      anovaF: f,
      anovaDf1: df1,
      anovaDf2: df2,
      anovaP: pAnova,
      anovaSSBetween: anova ? anova.ssBetween : NaN,
      anovaSSWithin: anova ? anova.ssWithin : NaN,
      anovaSSTotal: anova ? anova.ssTotal : NaN,
      anovaMSBetween: anova ? anova.msBetween : NaN,
      anovaMSWithin: anova ? anova.msWithin : NaN,
      etaSquared,
      omegaSquared,
      cohenF,
      kwH: H,
      kwHUncorrected: ranks.hRaw,
      kwDf: df1,
      kwP: pKw,
      tieCorrection: ranks.tieCorrection,
      epsilonSquared,
      etaSquaredH,
      meanRanks,
      groupDescriptives,
      levene,
      brownForsythe,
      welchAnova
    };
    try {
      const posthocComputed = computePosthocRows(grouped, levels, primaryFramework, posthocCorrection, {
        method: posthocMethod,
        primaryTest,
        msWithin: anova ? anova.msWithin : NaN,
        dfError: anova ? anova.df2 : NaN,
        alpha
      });
      const groupValues = {};
      levels.forEach((lv) => { groupValues[lv] = (grouped[lv] || []).slice(); });
      posthoc = {
        enabled: true,
        method: posthocComputed.method,
        correction: posthocComputed.correction,
        familySize: posthocComputed.familySize,
        estimateLabel: posthocComputed.estimateLabel,
        intervalNote: posthocComputed.intervalNote,
        treatment: posthocComputed.treatment,
        groupValues,
        rows: posthocComputed.rows
      };
    } catch (err) { console.error("posthoc", err); }
  }
  const recommendation = designValidation.status === "alignment-question" || designValidation.status === "paired-warning"
    ? "Row alignment alone does not establish pairing. Confirm the design before interpreting the independent-group results."
    : (designValidation.status === "invalid"
      ? "Invalid design selection. Reconfigure variables before interpreting results."
      : "Welch t-test primary; Mann-Whitney as robustness check.");

  return {
    setup: {
      mode,
      compareMode,
      primaryFramework,
      hypothesis: alt,
      settingsToken: spec.settingsToken,
      confidence: Number(spec.confidence || 0.95),
      posthocMethod,
      posthocCorrection,
      primaryTest,
      selectedColumns: selectedColumns.slice(),
      groupA: spec.groupA || "",
      groupB: spec.groupB || "",
      valueColumn: spec.valueColumn || "",
      groupColumn: spec.groupColumn || "",
      groupALabel: spec.groupALabel || "Group A",
      groupBLabel: spec.groupBLabel || "Group B",
      headers: selectedColumns.slice(),
      groupLevels: Object.keys(grouped || {}),
      designValidation,
      emptyAnalysis: !rows.length,
      alpha
    },
    explore: {
      n1, n2, mean1: mean(g1), mean2: mean(g2), med1: median(g1), med2: median(g2),
      sd1: sd(g1), sd2: sd(g2), iqr1: quantile(g1, 0.75) - quantile(g1, 0.25), iqr2: quantile(g2, 0.75) - quantile(g2, 0.25),
      min1: g1.length ? Math.min.apply(null, g1) : NaN, max1: g1.length ? Math.max.apply(null, g1) : NaN,
      min2: g2.length ? Math.min.apply(null, g2) : NaN, max2: g2.length ? Math.max.apply(null, g2) : NaN,
      selectedColumnStats,
      kplusSummary
    },
    assumptions: {
      normalityA: n1 >= 8 ? "Check QQ / Shapiro in Python service" : "Sample too small",
      normalityB: n2 >= 8 ? "Check QQ / Shapiro in Python service" : "Sample too small",
      equalVariance: Math.abs((sd(g1) || 0) - (sd(g2) || 0)) < 0.25 * Math.max(sd(g1) || 1, sd(g2) || 1) ? "Likely similar" : "Likely different",
      recommendation
    },
    results: {
      primary: "Welch t-test",
      welchT: welch.t, welchDf: welch.df, welchP: welch.p,
      studentT: student.t, studentDf: student.df, studentP: student.p,
      permutationP: permutation.p, permutationIterations: permutation.iterations,
      meanDiff: welch.diff,
      ciLow: (primaryTest === "student" ? student.ciLow : welch.ciLow),
      ciHigh: (primaryTest === "student" ? student.ciHigh : welch.ciHigh),
      welchCiLow: welch.ciLow, welchCiHigh: welch.ciHigh,
      studentCiLow: student.ciLow, studentCiHigh: student.ciHigh,
      welchAvailable: welch.available !== false && isFinite(welch.p),
      studentAvailable: student.available !== false && isFinite(student.p),
      welchReason: welch.reason || "",
      studentReason: student.reason || "",
      u: mw.u, mwZ: mw.z, mwP: mw.p,
      omnibus,
      posthoc
    },
    effects: {
      hedgesG: g, cliffsDelta: delta, rankBiserial: rrb, probabilitySuperiority: ps,
      etaSquared: (function () { try { return globalThis.StatisticoIndependentContract ? globalThis.StatisticoIndependentContract.etaSquared(g1, g2) : NaN; } catch (err) { return NaN; } })(),
      eta2: (function () { try { return globalThis.StatisticoIndependentContract ? globalThis.StatisticoIndependentContract.etaSquared(g1, g2) : NaN; } catch (err) { return NaN; } })()
    },
    power: {
      note: "Python-backed power endpoint can be attached to this panel.",
      suggestedEndpoint: "POST /power/two-sample",
      placeholderPower: Math.min(0.99, Math.max(0.05, 0.5 + Math.abs(g) * 0.3))
    },
    report: {
      apaWelch: formatApaMeanTest("Welch's t-test", welch, alt, alpha),
      apaStudent: formatApaMeanTest("Student's t-test", student, alt, alpha),
      apaMW: formatApaRankTest(mw, alt, alpha),
      apaPermutation: formatApaPermutation(permutation, alt, alpha),
      consistency: "Welch compares means. Mann–Whitney compares ranks."
    }
  };
}

function formatReportP(p) {
  if (!isFinite(p)) return "unavailable";
  if (p < 0.001) return "< 0.001";
  return Number(p).toFixed(4);
}

function formatApaMeanTest(label, stat, alt, alpha) {
  if (!stat || !isFinite(stat.p) || !isFinite(stat.t) || !isFinite(stat.df)) {
    return label + " is unavailable" + (stat && stat.reason ? " (" + stat.reason + ")" : "") + ".";
  }
  const decision = stat.p < alpha ? "a significant" : "no significant";
  const tail = alt === "less" ? "lower-tail" : alt === "greater" ? "upper-tail" : "two-sided";
  return label + " (" + tail + ", alpha=" + Number(alpha).toFixed(3) + ") showed " + decision
    + " difference, t(" + Number(stat.df).toFixed(2) + ")=" + Number(stat.t).toFixed(2)
    + ", p=" + formatReportP(stat.p) + ".";
}

function formatApaRankTest(mw, alt, alpha) {
  if (!mw || !isFinite(mw.p) || !isFinite(mw.u)) {
    return "Mann-Whitney U is unavailable" + (mw && mw.reason ? " (" + mw.reason + ")" : "") + ".";
  }
  const decision = mw.p < alpha ? "a significant" : "no significant";
  const tail = alt === "less" ? "lower-tail" : alt === "greater" ? "upper-tail" : "two-sided";
  return "Mann-Whitney U (" + tail + ", alpha=" + Number(alpha).toFixed(3)
    + ", asymptotic normal with tie correction and no continuity correction) indicated "
    + decision + " shift, U=" + Number(mw.u).toFixed(2) + ", p=" + formatReportP(mw.p) + ".";
}

function formatApaPermutation(perm, alt, alpha) {
  if (!perm || !isFinite(perm.p)) return "The permutation mean-difference test is unavailable.";
  const decision = perm.p < alpha ? "a significant" : "no significant";
  const tail = alt === "less" ? "lower-tail" : alt === "greater" ? "upper-tail" : "two-sided";
  return "A permutation mean-difference test (" + tail + ", alpha=" + Number(alpha).toFixed(3)
    + ", B=" + perm.iterations + ") showed " + decision + " difference, p=" + formatReportP(perm.p) + ".";
}

function miniIndependentResults(bundle) {
  var s = bundle.setup || {};
  var e = bundle.explore || {};
  var ob = (bundle.results && bundle.results.omnibus) || {};
  var stats = Array.isArray(e.selectedColumnStats) ? e.selectedColumnStats : [];
  var groups = stats.map(function (cs) {
    return { name: cs.name, n: cs.n, mean: cs.mean, sd: cs.sd };
  });
  if (!groups.length && Array.isArray(ob.groupDescriptives)) {
    groups = ob.groupDescriptives.map(function (cs) {
      return { name: cs.name, n: cs.n, mean: cs.mean, sd: cs.sd };
    });
  }
  var wa = ob.welchAnova || {};
  var ph = bundle.results && bundle.results.posthoc;
  var base = {
    cols: groups.map(function (g) { return g.name; }),
    g: groups,
    N: ob.N,
    F: ob.anovaF, df1: ob.anovaDf1, df2: ob.anovaDf2, p: ob.anovaP,
    ssb: ob.anovaSSBetween, ssw: ob.anovaSSWithin, sst: ob.anovaSSTotal,
    msb: ob.anovaMSBetween, msw: ob.anovaMSWithin,
    eta: ob.etaSquared,
    H: ob.kwH, dfH: ob.kwDf, Hp: ob.kwP,
    wF: wa.f, wDf1: wa.df1, wDf2: wa.df2, wP: wa.p,
    fw: s.primaryFramework || "parametric",
    test: s.primaryTest || "anova",
    conf: s.confidence || 0.95,
    hyp: s.hypothesis || "two-sided"
  };
  function roundList(arr) {
    return (arr || []).map(function (n) {
      var x = Number(n);
      return isFinite(x) ? Math.round(x * 10000) / 10000 : null;
    }).filter(function (n) { return n !== null; });
  }
  function pack(withValues, withRows) {
    var mini = base;
    if (withValues && ph && ph.groupValues) {
      var v = {};
      Object.keys(ph.groupValues).forEach(function (name) { v[name] = roundList(ph.groupValues[name]); });
      mini = Object.assign({}, mini, { v: v });
    }
    if (withRows && ph && ph.rows && ph.rows.length) {
      mini = Object.assign({}, mini, {
        method: ph.method,
        correction: ph.correction,
        ph: ph.rows.map(function (r) {
          return {
            comparison: r.comparison, statistic: r.statistic, rawP: r.rawP, adjP: r.adjP,
            estimate: r.estimate, ciLower: r.ciLower, ciUpper: r.ciUpper,
            n1: r.n1, n2: r.n2, mean1: r.mean1, mean2: r.mean2
          };
        })
      });
    }
    return mini;
  }
  var full = pack(true, true);
  if (encodeURIComponent(JSON.stringify(full)).length <= 5500) return full;
  var valuesOnly = pack(true, false);
  if (encodeURIComponent(JSON.stringify(valuesOnly)).length <= 5500) return valuesOnly;
  return base;
}

function injectedResultsQuery() {
  try {
    ensureIndependentContract();
    if (!independentRangeData || independentRangeData.length < 2) return "";
    var headers = independentRangeData[0] || [];
    var fullRows = independentRangeData.slice(1);
    var rows = independentRowsForAnalysis();
    var modelSpec = JSON.parse(sessionStorage.getItem("independentModelSpec") || "{}");
    var bundle = buildIndependentBundle(headers, rows, modelSpec);
    var enc = encodeURIComponent(JSON.stringify(miniIndependentResults(bundle)));
    if (!enc || enc.length > 6000) return "";
    return "&d=" + enc;
  } catch (err) {
    console.error("injectedResultsQuery", err);
    return "";
  }
}

function openIndependentResultsDialog() {
  const modelSpec = JSON.parse(sessionStorage.getItem("independentModelSpec") || "{}");
  console.log("=== openIndependentResultsDialog ===");
  console.log("modelSpec from sessionStorage:", modelSpec);
  const isKPlus = (modelSpec.compareMode || modelSpec.mode) === "k-plus";
  console.log("isKPlus:", isKPlus);
  const resultsPage = isKPlus ? "independent-results-kplus.html" : "independent-results.html";
  const injected = isKPlus ? injectedResultsQuery() : "";
  console.log("Opening results page:", resultsPage, "injected", injected.length);
  Office.context.ui.displayDialogAsync(
    `${getDialogsBaseUrl()}independent/${resultsPage}?v=${Date.now()}${injected}`,
    DIALOG_SIZES.RESULTS,
    (asyncResult) => {
      if (asyncResult.status === Office.AsyncResultStatus.Failed) return;
      independentDialog = asyncResult.value;
      if (window.HubResultsBridge) HubResultsBridge.registerDialog(independentDialog);
      if (window.StatisticoDialogHost) {
        StatisticoDialogHost.onUserClosed(independentDialog, function () {
          independentDialog = null;
          independentFilteredRows = null;
          independentFilterActive = false;
        });
      }
      independentDialog.addEventHandler(Office.EventType.DialogMessageReceived, (arg) => {
        try {
          const message = JSON.parse(arg.message || "{}");
          console.log("[Results dialog message]", message.action);
          if (message.action === "ready") sendIndependentBundle();
          else if (message.action === "HOST_EVENT") {
            if (message.cmd === "independentSettingsChanged" && message.data) {
              const current = JSON.parse(sessionStorage.getItem("independentModelSpec") || "{}");
              const next = Object.assign({}, current, message.data);
              sessionStorage.setItem("independentModelSpec", JSON.stringify(next));
              sendIndependentBundle();
            } else if (message.cmd === "independentRecomputeFromFilter" && message.data) {
              // New "filter as macro" path: dialog has the user's filter
              // criteria applied (UniRowFilter produces filteredRows). The
              // host re-runs the SAME compute fn used at first open and
              // returns a fresh bundle. The dialog renders it via the same
              // populateBundle() path. No per-module recompute logic, no
              // sessionStorage filter state, no banner state-machine.
              recomputeIndependentFromFilteredRows(message.data.filteredRows);
            } else {
              sendIndependentBundle();
            }
          }
          else if (message.action === "close") {
            if (window.StatisticoDialogHost) {
              StatisticoDialogHost.closeFromMessage(independentDialog, function () {
                independentDialog = null;
                independentFilteredRows = null;
                independentFilterActive = false;
              });
            } else {
              independentDialog.close();
              independentDialog = null;
              independentFilteredRows = null;
              independentFilterActive = false;
            }
          }
        } catch (_e) { console.error("Results dialog message error:", _e); }
      });
      sendIndependentBundle();
      setTimeout(sendIndependentBundle, 400);
      setTimeout(sendIndependentBundle, 1200);
      setTimeout(sendIndependentBundle, 2500);
    }
  );
}

function ensureIndependentContract() {
  if (globalThis.StatisticoIndependentContract) return true;
  var src = "independent-contract.js";
  var scripts = document.getElementsByTagName("script");
  for (var i = 0; i < scripts.length; i++) {
    var s = scripts[i].src || "";
    if (s.indexOf("independent-input-panel.js") >= 0) {
      src = s.replace(/independent-input-panel\.js(?:\?.*)?$/, "independent-contract.js");
      break;
    }
  }
  try {
    var xhr = new XMLHttpRequest();
    xhr.open("GET", src, false);
    xhr.send(null);
    if ((xhr.status >= 200 && xhr.status < 300) || xhr.status === 0) (0, eval)(xhr.responseText);
  } catch (err) {
    console.error("ensureIndependentContract", err);
  }
  return !!globalThis.StatisticoIndependentContract;
}

function sendIndependentBundle() {
  console.log("=== sendIndependentBundle called ===");
  if (!independentDialog || !independentRangeData) {
    console.log("sendIndependentBundle: early exit", { independentDialog: !!independentDialog, independentRangeData: !!independentRangeData });
    return;
  }
  try {
  ensureIndependentContract();
  const headers = independentRangeData[0] || [];
  const fullRows = independentRangeData.slice(1);
  // Honour the cached filter (if any). Settings changes always flow through
  // here — without the cache check they would revert to fullRows and silently
  // unfilter the analysis.
  const rows = independentRowsForAnalysis();
  const isFiltered = independentFilterActive;
  const modelSpec = JSON.parse(sessionStorage.getItem("independentModelSpec") || "{}");
  const bundle = buildIndependentBundle(headers, rows, modelSpec);
  console.log("sendIndependentBundle: rows=" + rows.length + "/" + fullRows.length + (isFiltered ? " (filtered)" : ""));
  const selected = (bundle.setup && bundle.setup.selectedColumns) || [];
  const keep = selected.map(function (name) { return headers.indexOf(name); }).filter(function (i) { return i >= 0; });
  const cols = keep.length ? keep : headers.map(function (_, i) { return i; });
  const slimHeaders = cols.map(function (i) { return headers[i]; });
  const slimRows = rows.map(function (r) { return cols.map(function (i) { return r[i]; }); });
  const savedAt = Date.now();
  const grid = [slimHeaders].concat(slimRows);
  let payload = bundle;
  let compact = JSON.stringify({ type: "INDEPENDENT_BUNDLE", savedAt: savedAt, payload: payload });
  if (compact.length > 24000 && payload.results && payload.results.posthoc && payload.results.posthoc.groupValues) {
    payload = JSON.parse(JSON.stringify(payload));
    payload.results.posthoc.groupValues = null;
    compact = JSON.stringify({ type: "INDEPENDENT_BUNDLE", savedAt: savedAt, payload: payload });
  }
  const withRows = JSON.stringify({
    type: "INDEPENDENT_BUNDLE",
    savedAt: savedAt,
    payload: payload,
    rawData: grid,
    analysisRows: grid
  });
  const message = withRows.length <= 24000 ? withRows : compact;
  try { localStorage.setItem("statistico.independent.bundle", message); } catch (_storeErr) {}
  try {
    if (window.OfficeRuntime && OfficeRuntime.storage && typeof OfficeRuntime.storage.setItem === "function") {
      OfficeRuntime.storage.setItem("statistico.independent.bundle", compact);
    }
  } catch (_rtErr) {}
  try { independentDialog.messageChild(message); } catch (_sendErr) {}
  if (withRows.length > 24000) {
    const rawText = JSON.stringify(grid);
    const size = 12000;
    const parts = Math.ceil(rawText.length / size);
    if (parts > 0 && parts <= 40) {
      for (let i = 0; i < parts; i++) {
        try {
          independentDialog.messageChild(JSON.stringify({
            type: "INDEPENDENT_ROWS",
            savedAt: savedAt,
            part: i,
            parts: parts,
            text: rawText.slice(i * size, (i + 1) * size)
          }));
        } catch (_partErr) { break; }
      }
    }
  }
  } catch (err) {
    console.error("sendIndependentBundle failed", err);
  }
}

// Filter-as-macro recompute: dialog handed us the filtered row set produced
// by UniRowFilter. Cache it (so subsequent settings changes preserve the
// filter) and dispatch through the standard bundle path.
function recomputeIndependentFromFilteredRows(filteredRows) {
  if (!independentDialog || !independentRangeData) return;
  const fullRows = independentRangeData.slice(1);
  if (!Array.isArray(filteredRows)) {
    independentFilterActive = false;
    independentFilteredRows = null;
  } else if (filteredRows.length === 0) {
    independentFilterActive = true;
    independentFilteredRows = [];
  } else if (filteredRows.length >= fullRows.length) {
    independentFilterActive = false;
    independentFilteredRows = null;
  } else {
    independentFilterActive = true;
    independentFilteredRows = filteredRows;
  }
  sendIndependentBundle();
}

function resetIndependentModel() {
  sessionStorage.removeItem("independentModelSpec");
  independentFilteredRows = null;
  independentFilterActive = false;
  hideIndependentConfigEmbed();
  updateButtonState();
}

function updateButtonState() {
  const has = !!sessionStorage.getItem("independentModelSpec");
  const openBtn = document.getElementById("openIndependentBuilder");
  const resetBtn = document.getElementById("resetIndependentModelBtn");
  if (openBtn) {
    openBtn.innerHTML = has
      ? '<i class="fa-solid fa-sliders"></i> Open Configuration'
      : '<i class="fa-solid fa-up-right-from-square"></i> Open Configuration';
    openBtn.onclick = openIndependentBuilder;
    openBtn.disabled = !independentRangeData || independentRangeData.length < 2;
  }
  if (resetBtn) resetBtn.style.display = has ? "inline-block" : "none";
}

window.openIndependentBuilder = openIndependentBuilder;
window.openIndependentBuilderDialog = openIndependentBuilderDialog;
window.hideIndependentConfigEmbed = hideIndependentConfigEmbed;
window.openIndependentResultsDialog = openIndependentResultsDialog;
window.resetIndependentModel = resetIndependentModel;

(function (hubKey, fn) {
  window.StatisticoHubResults = window.StatisticoHubResults || {};
  window.StatisticoHubResults[hubKey] = function () {
    var gr = window.StatisticoGlobalRange && window.StatisticoGlobalRange.load();
    if (!gr || !gr.values || gr.values.length < 2) return false;
    return fn(gr);
  };
})('independent', function (gr) {
  onRangeDataLoaded(gr.values, gr.address);
  openIndependentResultsDialog();
  return true;
});
