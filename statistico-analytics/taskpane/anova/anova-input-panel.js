/* global Office */

let anovaRangeData = null;
let anovaRangeAddress = '';
let anovaDialog = null;
let anovaScopeLocked = false;

function onRangeDataLoaded(values, address) {
  anovaRangeData = values;
  anovaRangeAddress = address || '';
}

function applyAnovaScope(message) {
  const demo = message && message.demo;
  if (!demo || !Array.isArray(demo.headers) || !Array.isArray(demo.rows) || demo.rows.length < 1) return false;
  const values = [demo.headers].concat(demo.rows);
  anovaScopeLocked = true;
  onRangeDataLoaded(values, demo.address || 'Demo data');
  if (typeof window !== 'undefined' && window.StatisticoGlobalRange && typeof window.StatisticoGlobalRange.beginRun === 'function') {
    window.StatisticoGlobalRange.beginRun(values, anovaRangeAddress, 'demo', null);
  }
  return true;
}

function syncAnovaRangeFromStore() {
  if (anovaScopeLocked) return;
  if (typeof window === 'undefined' || !window.StatisticoGlobalRange || typeof window.StatisticoGlobalRange.load !== 'function') return;
  const gr = window.StatisticoGlobalRange.load();
  if (gr && gr.values && gr.values.length >= 2) onRangeDataLoaded(gr.values, gr.address);
}

function getDialogsBaseUrl() {
  const href = window.location.href;
  if (href.includes('/taskpane/')) return `${href.split('/taskpane/')[0]}/dialogs/views/`;
  return `${window.location.origin}/dialogs/views/`;
}

function openAnovaBuilder() {
  Office.context.ui.displayDialogAsync(
    `${getDialogsBaseUrl()}anova/anova-input.html?v=${Date.now()}`,
    DIALOG_SIZES.REGRESSION_BUILDER,
    (asyncResult) => {
      if (asyncResult.status === Office.AsyncResultStatus.Failed) return;
      anovaDialog = asyncResult.value;
      setTimeout(sendAnovaConfigData, 550);
      if (window.StatisticoDialogHost) {
        StatisticoDialogHost.onUserClosed(anovaDialog, function () { anovaDialog = null; });
      }
      anovaDialog.addEventHandler(Office.EventType.DialogMessageReceived, (arg) => {
        try {
          const message = JSON.parse(arg.message || '{}');
          if (message.action === 'ready' || message.action === 'requestData') {
            sendAnovaConfigData();
          } else if (message.action === 'anovaModel') {
            applyAnovaScope(message);
            sessionStorage.setItem('anovaModelSpec', JSON.stringify(message.data || message.payload || {}));
            anovaDialog.close();
            anovaDialog = null;
            setTimeout(openAnovaResultsDialog, 380);
          } else if (message.action === 'close') {
            if (window.StatisticoDialogHost) {
              StatisticoDialogHost.closeFromMessage(anovaDialog, function () { anovaDialog = null; });
            } else {
              anovaDialog.close();
              anovaDialog = null;
            }
          }
        } catch (_e) {}
      });
    }
  );
}

function sendAnovaConfigData() {
  if (!anovaDialog) return;
  const headers = (anovaRangeData && anovaRangeData.length) ? (anovaRangeData[0] || []) : [];
  const rows = (anovaRangeData && anovaRangeData.length > 1) ? anovaRangeData.slice(1) : [];
  // Always open the builder fresh.
  const savedModelSpec = null;
  anovaDialog.messageChild(JSON.stringify({
    type: 'ANOVA_DATA',
    payload: { headers, rows, address: anovaRangeAddress, savedModelSpec }
  }));
}

/* ──────────────────────────────────────────────────────────────
   STATISTICS ENGINE
   ────────────────────────────────────────────────────────────── */

function parseNum(v) {
  if (v === null || v === undefined) return NaN;
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  const s = String(v).trim().replace(',', '.');
  if (s === '') return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

function mean(a) { return a.reduce((x, y) => x + y, 0) / Math.max(1, a.length); }
function variance(a) {
  if (a.length < 2) return 0;
  const m = mean(a);
  return a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1);
}
function sd(a) { return Math.sqrt(Math.max(0, variance(a))); }
function median(a) {
  const s = [...a].sort((x, y) => x - y);
  if (!s.length) return NaN;
  const k = Math.floor(s.length / 2);
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
}
function quantile(a, q) {
  const s = [...a].sort((x, y) => x - y);
  if (!s.length) return NaN;
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return lo === hi ? s[lo] : s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

/* Accurate tails. F uses the regularized incomplete beta; chi-square uses
   the regularized gamma. These replace the Wilson–Hilferty approximation. */
function erf(x) {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax);
  return sign * y;
}
function normalCdf(z) { return 0.5 * (1 + erf(z / Math.SQRT2)); }
function logGammaAnova(z) {
  const p = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGammaAnova(1 - z);
  const zz = z - 1;
  let x = p[0];
  for (let i = 1; i < 9; i++) x += p[i] / (zz + i);
  const t = zz + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (zz + 0.5) * Math.log(t) - t + Math.log(x);
}
function betacfAnova(a, b, x) {
  const qab = a + b, qap = a + 1, qam = a - 1;
  let c = 1;
  let d = 1 - qab * x / qap;
  if (Math.abs(d) < 1e-30) d = 1e-30;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 200; m++) {
    const m2 = 2 * m;
    let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30;
    c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d; h *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30;
    c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 3e-14) break;
  }
  return h;
}
function regularizedBetaAnova(a, b, x) {
  if (!(a > 0) || !(b > 0) || !Number.isFinite(x)) return NaN;
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(logGammaAnova(a + b) - logGammaAnova(a) - logGammaAnova(b) + a * Math.log(x) + b * Math.log(1 - x));
  if (!Number.isFinite(bt)) return x < (a + 1) / (a + b + 2) ? 0 : 1;
  if (x < (a + 1) / (a + b + 2)) return bt * betacfAnova(a, b, x) / a;
  return 1 - bt * betacfAnova(b, a, 1 - x) / b;
}
function gammaQAnova(a, x) {
  if (!(a > 0) || !Number.isFinite(x)) return NaN;
  if (x <= 0) return 1;
  const gln = logGammaAnova(a);
  if (x < a + 1) {
    let ap = a, sum = 1 / a, del = sum;
    for (let n = 0; n < 200; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-14) break;
    }
    const lower = sum * Math.exp(-x + a * Math.log(x) - gln);
    if (!Number.isFinite(lower)) return 0;
    return Math.max(0, Math.min(1, 1 - lower));
  }
  let b = x + 1 - a;
  let c = 1 / 1e-30;
  let d = 1 / b;
  let h = d;
  for (let n = 1; n <= 200; n++) {
    const an = -n * (n - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = b + an / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-14) break;
  }
  const upper = Math.exp(-x + a * Math.log(x) - gln) * h;
  if (!Number.isFinite(upper)) return 0;
  return Math.max(0, Math.min(1, upper));
}
function chiSquarePval(x, df) {
  if (!Number.isFinite(x) || !Number.isFinite(df) || df <= 0 || x < 0) return NaN;
  if (x === 0) return 1;
  return gammaQAnova(df / 2, x / 2);
}
function twoSidedStudentP(t, df) {
  if (!Number.isFinite(t) || !(df > 0)) return NaN;
  return regularizedBetaAnova(df / 2, 0.5, df / (df + t * t));
}
function studentTCrit(alpha, df) {
  if (!(alpha > 0 && alpha < 1) || !(df > 0)) return NaN;
  let lo = 0, hi = 1;
  while (twoSidedStudentP(hi, df) > alpha && hi < 1e6) hi *= 2;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (twoSidedStudentP(mid, df) > alpha) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
function reportedP(p) {
  return typeof p === 'number' && Number.isFinite(p) && p >= 0 && p <= 1;
}
function reportedSig(p, alpha) {
  return reportedP(p) && p < alpha;
}
function finiteP(p) {
  if (typeof p !== 'number' || !Number.isFinite(p)) return null;
  return Math.max(0, Math.min(1, p));
}
function fPval(F, df1, df2) {
  /* Upper tail of the central F distribution. Both degrees of freedom are used.
     Fractional df are allowed. Non-positive degrees of freedom have no F tail. */
  if (typeof F !== 'number' || !Number.isFinite(F) || F < 0) {
    if (F === Infinity && df1 > 0 && df2 > 0) return 0;
    return NaN;
  }
  if (typeof df1 !== 'number' || !Number.isFinite(df1) || df1 <= 0) return NaN;
  if (typeof df2 !== 'number' || !Number.isFinite(df2) || df2 <= 0) return NaN;
  if (F === 0) return 1;
  const x = df2 / (df2 + df1 * F);
  return regularizedBetaAnova(df2 / 2, df1 / 2, x);
}

/* ── One-way ANOVA ─────────────────────────────────────────── */
function oneWayAnova(grouped, levels) {
  const arrays = levels.map(lv => grouped[lv] || []);
  const k = arrays.length;
  const N = arrays.reduce((s, a) => s + a.length, 0);
  const grand = arrays.flat();
  const grandMean = mean(grand);
  let ssBetween = 0, ssWithin = 0;
  arrays.forEach(arr => {
    const m = mean(arr);
    ssBetween += arr.length * (m - grandMean) ** 2;
    arr.forEach(v => { ssWithin += (v - m) ** 2; });
  });
  const df1 = k - 1, df2 = N - k;
  if (k < 2 || !(df2 > 0)) {
    return { estimable: false, k, N,
      ssBetween: null, ssWithin: null, ssTotal: null,
      df1: null, df2: null, msBetween: null, msWithin: null,
      F: null, p: null, etaSq: null, omegaSq: null, cohenF: null };
  }
  const msBetween = ssBetween / df1;
  const msWithin  = ssWithin / df2;
  if (!(msWithin > 0) && !(ssBetween > 0)) {
    return { estimable: false, k, N,
      ssBetween, ssWithin, ssTotal: ssBetween + ssWithin,
      df1, df2, msBetween, msWithin, F: null, p: null, etaSq: null, omegaSq: null, cohenF: null,
      reason: 'All observations are identical, so the F test is unavailable.' };
  }
  const F = msWithin > 0 ? msBetween / msWithin : Infinity;
  const p = finiteP(fPval(F, df1, df2));
  const etaSq = (ssBetween + ssWithin) > 0 ? ssBetween / (ssBetween + ssWithin) : 0;
  const omegaSq = (ssBetween + ssWithin + msWithin) > 0
    ? Math.max(0, (ssBetween - df1 * msWithin) / (ssBetween + ssWithin + msWithin)) : 0;
  const cohenF = etaSq < 1 ? Math.sqrt(etaSq / (1 - etaSq)) : Infinity;
  return { estimable: true, k, N, ssBetween, ssWithin, ssTotal: ssBetween + ssWithin,
    df1, df2, msBetween, msWithin, F, p,
    etaSq, omegaSq, cohenF };
}

/* ── Two-way ANOVA, sequential Type I (A, then B, then A×B) ──
   Rank comes from the fitted design, so a missing cell reduces the
   interaction df. Corrected total SS is computed from the observations
   and does not depend on the SS type. Marginal means stay observed-count
   weighted and are labelled that way on the results page. */
function anovaDot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}
function anovaResidualFit(columns, y) {
  const n = y.length;
  const Q = [];
  const scale = Math.max(1, Math.sqrt(anovaDot(y, y)));
  const tol = 1e-10 * scale;
  for (let j = 0; j < columns.length; j++) {
    const v = columns[j].slice();
    for (let i = 0; i < Q.length; i++) {
      const c = anovaDot(Q[i], v);
      for (let t = 0; t < n; t++) v[t] -= c * Q[i][t];
    }
    const norm = Math.sqrt(Math.max(0, anovaDot(v, v)));
    if (!(norm > tol)) continue;
    Q.push(v.map(x => x / norm));
  }
  const resid = y.slice();
  for (let i = 0; i < Q.length; i++) {
    const c = anovaDot(Q[i], resid);
    for (let t = 0; t < n; t++) resid[t] -= c * Q[i][t];
  }
  return { rss: anovaDot(resid, resid), rank: Q.length };
}
function twoWayAnova(cells, factorALevels, factorBLevels) {
  const obs = [];
  factorALevels.forEach((a, ia) => {
    factorBLevels.forEach((b, ib) => {
      (cells[`${a}::${b}`] || []).forEach(v => {
        if (Number.isFinite(v)) obs.push({ y: v, ia, ib });
      });
    });
  });
  const N = obs.length;
  const kA = factorALevels.length, kB = factorBLevels.length;
  const unavailable = {
    estimable: false,
    N, grandMean: null,
    ssA: null, ssB: null, ssAB: null, ssError: null, ssTotal: null,
    dfA: null, dfB: null, dfAB: null, dfError: null,
    msA: null, msB: null, msAB: null, msError: null,
    FA: null, FB: null, FAB: null,
    pA: null, pB: null, pAB: null,
    etaSqA: null, etaSqB: null, etaSqAB: null,
    ssMethod: 'Type I sequential (A, B, A×B)'
  };
  if (kA < 2 || kB < 2 || N < 2) return unavailable;

  const y = obs.map(r => r.y);
  const grandMean = mean(y);
  const ssTotal = y.reduce((s, v) => s + (v - grandMean) ** 2, 0);
  const intercept = obs.map(() => 1);
  const colsA = [];
  for (let ia = 1; ia < kA; ia++) colsA.push(obs.map(r => r.ia === ia ? 1 : 0));
  const colsB = [];
  for (let ib = 1; ib < kB; ib++) colsB.push(obs.map(r => r.ib === ib ? 1 : 0));
  const colsAB = [];
  for (let ia = 1; ia < kA; ia++) {
    for (let ib = 1; ib < kB; ib++) {
      const col = obs.map(r => (r.ia === ia && r.ib === ib) ? 1 : 0);
      if (col.some(v => v)) colsAB.push(col);
    }
  }
  const fit0 = anovaResidualFit([intercept], y);
  const fitA = anovaResidualFit([intercept].concat(colsA), y);
  const fitAB = anovaResidualFit([intercept].concat(colsA, colsB), y);
  const fitFull = anovaResidualFit([intercept].concat(colsA, colsB, colsAB), y);
  const ssA = Math.max(0, fit0.rss - fitA.rss);
  const ssB = Math.max(0, fitA.rss - fitAB.rss);
  const ssAB = Math.max(0, fitAB.rss - fitFull.rss);
  const ssError = Math.max(0, fitFull.rss);
  const dfA = fitA.rank - fit0.rank;
  const dfB = fitAB.rank - fitA.rank;
  const dfAB = fitFull.rank - fitAB.rank;
  const dfError = N - fitFull.rank;
  if (!(dfError > 0) || (!(dfA > 0) && !(dfB > 0) && !(dfAB > 0))) {
    return Object.assign({}, unavailable, { N, grandMean, ssTotal, ssMethod: 'Type I sequential (A, B, A×B)' });
  }
  const msA = dfA > 0 ? ssA / dfA : null;
  const msB = dfB > 0 ? ssB / dfB : null;
  const msAB = dfAB > 0 ? ssAB / dfAB : null;
  const msError = ssError / dfError;
  const termF = (ms, df) => {
    if (!(df > 0) || ms == null) return { F: null, p: null };
    if (!(msError > 0) && !(ms > 0)) return { F: null, p: null };
    const F = msError > 0 ? ms / msError : Infinity;
    return { F, p: finiteP(fPval(F, df, dfError)) };
  };
  const aTerm = termF(msA, dfA);
  const bTerm = termF(msB, dfB);
  const abTerm = termF(msAB, dfAB);
  if (!(msError > 0) && !(ssA > 0) && !(ssB > 0) && !(ssAB > 0)) {
    return Object.assign({}, unavailable, {
      N, grandMean, ssTotal, ssError, dfError,
      reason: 'All observations are identical, so the factorial F tests are unavailable.'
    });
  }

  return {
    estimable: true,
    N, grandMean,
    ssA: dfA > 0 ? ssA : null,
    ssB: dfB > 0 ? ssB : null,
    ssAB: dfAB > 0 ? ssAB : null,
    ssError, ssTotal,
    dfA: dfA > 0 ? dfA : null,
    dfB: dfB > 0 ? dfB : null,
    dfAB: dfAB > 0 ? dfAB : null,
    dfError,
    msA, msB, msAB, msError,
    FA: aTerm.F, FB: bTerm.F, FAB: abTerm.F,
    pA: aTerm.p, pB: bTerm.p, pAB: abTerm.p,
    etaSqA: dfA > 0 && ssTotal > 0 ? ssA / ssTotal : null,
    etaSqB: dfB > 0 && ssTotal > 0 ? ssB / ssTotal : null,
    etaSqAB: dfAB > 0 && ssTotal > 0 ? ssAB / ssTotal : null,
    ssMethod: 'Type I sequential (A, B, A×B)',
    rank: fitFull.rank
  };
}

/* ── Repeated Measures (one-factor) ─────────────────────────── */
function repeatedMeasuresAnova(subjectArrays, levelNames) {
  /* subjectArrays: array of subjects, each an array of condition values (ordered as levelNames) */
  const k = levelNames.length;
  const n = subjectArrays.length;
  const N = n * k;
  const grandMean = mean(subjectArrays.flat());

  let ssBetweenConditions = 0;
  const condMeans = levelNames.map((_, j) => mean(subjectArrays.map(s => s[j])));
  condMeans.forEach(m => { ssBetweenConditions += n * (m - grandMean) ** 2; });

  const subjectMeans = subjectArrays.map(s => mean(s));
  let ssBetweenSubjects = k * subjectMeans.reduce((s, m) => s + (m - grandMean) ** 2, 0);

  const ssTotal = subjectArrays.flat().reduce((s, v) => s + (v - grandMean) ** 2, 0);
  const ssError = ssTotal - ssBetweenConditions - ssBetweenSubjects;

  const dfConditions = k - 1;
  const dfSubjects   = n - 1;
  const dfError      = dfConditions * dfSubjects;
  if (k < 2 || n < 2 || !(dfError > 0)) {
    return { estimable: false, k, n, N, grandMean: null,
      ssBetweenConditions: null, ssBetweenSubjects: null, ssError: null, ssTotal: null,
      dfConditions: null, dfSubjects: null, dfError: null,
      msConditions: null, msError: null, F: null, p: null,
      condMeans: [], subjectMeans: [], etaSqP: null };
  }

  const msConditions = ssBetweenConditions / dfConditions;
  const msError      = ssError / dfError;
  if (!(msError > 0) && !(ssBetweenConditions > 0)) {
    return { estimable: false, k, n, N, grandMean,
      ssBetweenConditions, ssBetweenSubjects, ssError, ssTotal,
      dfConditions, dfSubjects, dfError,
      msConditions, msError, F: null, p: null,
      condMeans, subjectMeans, etaSqP: null,
      reason: 'All repeated observations are identical, so the F test is unavailable.' };
  }
  const F = msError > 0 ? msConditions / msError : Infinity;
  const p = finiteP(fPval(F, dfConditions, dfError));

  /* Mauchly's W approximation */
  const etaSqP = (ssTotal > 0) ? ssBetweenConditions / (ssBetweenConditions + ssError) : 0;

  return { estimable: true, k, n, N, grandMean,
    ssBetweenConditions, ssBetweenSubjects, ssError, ssTotal,
    dfConditions, dfSubjects, dfError,
    msConditions, msError, F, p,
    condMeans, subjectMeans, etaSqP };
}

/* ── Kruskal-Wallis ──────────────────────────────────────────── */
function kruskalWallis(grouped, levels) {
  const pooled = [];
  levels.forEach((lv, gi) => (grouped[lv] || []).forEach(v => pooled.push({ v, gi })));
  pooled.sort((a, b) => a.v - b.v);
  let i = 0;
  while (i < pooled.length) {
    let j = i + 1;
    while (j < pooled.length && pooled[j].v === pooled[i].v) j++;
    const r = (i + 1 + j) / 2;
    for (let k = i; k < j; k++) pooled[k].rank = r;
    i = j;
  }
  const N = pooled.length;
  const rankSums = Array(levels.length).fill(0);
  const ns = levels.map(lv => (grouped[lv] || []).length);
  pooled.forEach(p => { rankSums[p.gi] += p.rank; });
  const present = ns.filter(n => n > 0).length;
  const df = present - 1;
  if (!(N > 1) || present < 2 || !(df > 0)) {
    return { H: null, df, p: null, epsilonSq: null, rankSums,
      meanRanks: levels.map((lv, g) => ({ level: lv, meanRank: ns[g] ? rankSums[g] / ns[g] : null })),
      reason: 'Kruskal–Wallis needs at least two non-empty groups.' };
  }
  let Hraw = 0;
  for (let g = 0; g < levels.length; g++) {
    if (ns[g] > 0) Hraw += (rankSums[g] ** 2) / ns[g];
  }
  Hraw = (12 / (N * (N + 1))) * Hraw - 3 * (N + 1);
  let tieCube = 0;
  let iTie = 0;
  while (iTie < pooled.length) {
    let j = iTie + 1;
    while (j < pooled.length && pooled[j].v === pooled[iTie].v) j++;
    const t = j - iTie;
    if (t > 1) tieCube += (t * t * t) - t;
    iTie = j;
  }
  const tieDenom = (N * N * N) - N;
  const tieFactor = tieDenom > 0 ? tieCube / tieDenom : 0;
  if (!(tieFactor < 1)) {
    return { H: null, df, p: null, epsilonSq: null, Hraw, tieFactor, rankSums,
      meanRanks: levels.map((lv, g) => ({ level: lv, meanRank: ns[g] ? rankSums[g] / ns[g] : null })),
      reason: 'All observations are tied, so Kruskal–Wallis is unavailable.' };
  }
  const H = tieFactor > 0 ? Hraw / (1 - tieFactor) : Hraw;
  const p = chiSquarePval(H, df);
  /* Nonnegative epsilon-squared uses the tie-corrected H. */
  const epsilonSq = N > present
    ? Math.max(0, (H - present + 1) / (N - present)) : 0;
  return { H, Hraw, df, p: Math.max(0, Math.min(1, p)), epsilonSq, tieFactor,
    rankSums, meanRanks: levels.map((lv, g) => ({ level: lv, meanRank: ns[g] ? rankSums[g] / ns[g] : null })) };
}

/* ── Levene / Brown-Forsythe ─────────────────────────────────── */
function leveneTest(grouped, levels, useMedian) {
  const devGroups = {};
  levels.forEach(lv => {
    const arr = (grouped[lv] || []).filter(isFinite);
    const center = useMedian ? median(arr) : mean(arr);
    devGroups[lv] = arr.map(v => Math.abs(v - center));
  });
  return oneWayAnova(devGroups, levels);
}

/* ── Welch ANOVA ─────────────────────────────────────────────── */
function welchAnova(grouped, levels) {
  const prepared = levels.map(lv => {
    const arr = (grouped[lv] || []).filter(isFinite);
    return { level: lv, arr, n: arr.length };
  });
  const usable = prepared.filter(r => r.n >= 2);
  if (usable.length < 2) {
    return { F: null, df1: null, df2: null, p: null,
      reason: 'Welch ANOVA needs at least two groups with two or more observations.' };
  }
  const all = usable.flatMap(r => r.arr);
  const scale = Math.max(...all.map(v => Math.abs(v)), 0);
  const rows = usable.map(r => {
    const scaled = scale > 0 ? r.arr.map(v => v / scale) : r.arr.slice();
    return { n: r.n, mean: mean(scaled), v: variance(scaled) };
  });
  const zeroVar = rows.filter(r => !(r.v > 0));
  if (zeroVar.length === rows.length) {
    const same = rows.every(r => r.mean === rows[0].mean);
    if (same) {
      return { F: null, df1: rows.length - 1, df2: null, p: null,
        reason: 'Every group is constant and the means are equal, so Welch ANOVA is unavailable.' };
    }
    return { F: Infinity, df1: rows.length - 1, df2: null, p: 0,
      reason: 'Within-group variance is zero and the means differ.' };
  }
  if (zeroVar.length) {
    return { F: null, df1: rows.length - 1, df2: null, p: null,
      reason: 'A group has zero variance, so Welch weights are undefined.' };
  }
  const k = rows.length;
  const w = rows.map(r => r.n / r.v);
  const wSum = w.reduce((s, x) => s + x, 0);
  const yW = rows.reduce((s, r, i) => s + w[i] * r.mean, 0) / wSum;
  const numerator = rows.reduce((s, r, i) => s + w[i] * (r.mean - yW) ** 2, 0) / (k - 1);
  const uSum = rows.reduce((s, r, i) => s + (1 / (r.n - 1)) * (1 - w[i] / wSum) ** 2, 0);
  const c = 1 + (2 * (k - 2) / (k * k - 1)) * uSum;
  const F = c > 0 ? numerator / c : NaN;
  const df2 = uSum > 0 ? (k * k - 1) / (3 * uSum) : NaN;
  return { F, df1: k - 1, df2, p: finiteP(fPval(F, k - 1, df2)) };
}

/* Studentized-range CDF and quantile, matching stats::ptukey/qtukey.
   Fractional denominator df are kept. The Tukey SE conversion is unchanged. */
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
  const eps = 1e-12;
  let x0 = tukeyInitialQuantile(p, k, df);
  let valx0 = tukeyCdf(x0, k, df) - p;
  let x1 = valx0 > 0 ? Math.max(0, x0 - 1) : x0 + 1;
  let valx1 = tukeyCdf(x1, k, df) - p;
  let ans = x1;
  for (let iter = 1; iter < 80; iter++) {
    const denom = valx1 - valx0;
    ans = Math.abs(denom) > 0 ? x1 - ((valx1 * (x1 - x0)) / denom) : (x0 + x1) / 2;
    valx0 = valx1;
    x0 = x1;
    if (ans < 0) {
      ans = 0;
      valx1 = -p;
    } else {
      valx1 = tukeyCdf(ans, k, df) - p;
    }
    x1 = ans;
    if (Math.abs(x1 - x0) < eps || Math.abs(valx1) < 1e-14) break;
  }
  tukeyQuantile.cache.set(cacheKey, ans);
  return ans;
}


function qTukey(p, k, df) {
  if (!(p > 0 && p < 1) || !(k >= 2) || !(df > 0)) return NaN;
  return tukeyQuantile(p, k, df);
}
function pTukey(q, k, df) {
  if (!Number.isFinite(q) || q < 0 || !(k >= 2) || !(df > 0)) return NaN;
  if (q === 0) return 1;
  return Math.max(0, Math.min(1, 1 - tukeyCdf(q, k, df)));
}

/* ── Post-hoc: Tukey HSD / Tukey-Kramer ─────────────────────── */
function tukeyHSD(grouped, levels, msError, dfError, alpha) {
  alpha = alpha > 0 && alpha < 1 ? alpha : 0.05;
  const k = levels.length;
  const qCrit = (k >= 2 && dfError > 0) ? qTukey(1 - alpha, k, dfError) : NaN;
  const rows = [];
  for (let i = 0; i < levels.length - 1; i++) {
    for (let j = i + 1; j < levels.length; j++) {
      const a = grouped[levels[i]] || [];
      const b = grouped[levels[j]] || [];
      const na = a.length, nb = b.length;
      const comparison = `${levels[i]} vs ${levels[j]}`;
      if (na < 1 || nb < 1 || !(dfError > 0) || k < 2) {
        rows.push({
          comparison, diff: NaN, se: NaN, q: NaN, p: NaN, method: 'Tukey HSD',
          ciLow: NaN, ciHigh: NaN, ciKind: 'Tukey',
          unavailable: 'This contrast is not estimable.'
        });
        continue;
      }
      const diff = mean(a) - mean(b);
      /* SE(Δ) from the pooled residual variance. The studentized-range
         statistic uses SE(Δ)/√2 once; the interval half-width is
         q_crit × SE(Δ)/√2. */
      const se = msError > 0 ? Math.sqrt(msError * (1 / na + 1 / nb)) : 0;
      if (!(se > 0)) {
        rows.push({
          comparison, diff: NaN, se: NaN, q: NaN, p: NaN, method: 'Tukey HSD',
          ciLow: NaN, ciHigh: NaN, ciKind: 'Tukey',
          unavailable: diff === 0
            ? 'All observations are identical, so the contrast is unavailable.'
            : 'Residual variance is zero, so the Tukey contrast is unavailable.'
        });
        continue;
      }
      const qDenom = se / Math.SQRT2;
      const q = qDenom > 0 ? Math.abs(diff) / qDenom : 0;
      const p = pTukey(q, k, dfError);
      const half = isFinite(qCrit) ? qCrit * qDenom : NaN;
      rows.push({
        comparison, diff, se, q, p, method: 'Tukey HSD',
        ciLow: diff - half, ciHigh: diff + half, ciKind: 'Tukey',
        n1: na, n2: nb, df: dfError, k
      });
    }
  }
  return rows;
}

/* ── Post-hoc: Games-Howell ─────────────────────────────────── */
function gamesHowell(grouped, levels, alpha) {
  alpha = alpha > 0 && alpha < 1 ? alpha : 0.05;
  const k = levels.length;
  const rows = [];
  for (let i = 0; i < levels.length - 1; i++) {
    for (let j = i + 1; j < levels.length; j++) {
      const a = (grouped[levels[i]] || []).filter(isFinite);
      const b = (grouped[levels[j]] || []).filter(isFinite);
      const na = a.length, nb = b.length;
      const comparison = `${levels[i]} vs ${levels[j]}`;
      const diff = (na && nb) ? mean(a) - mean(b) : NaN;
      if (na < 2 || nb < 2 || k < 2) {
        rows.push({ comparison, diff, se: NaN, q: NaN, df: NaN, p: NaN, method: 'Games-Howell',
          unavailable: 'Games–Howell needs at least two observations in each group.' });
        continue;
      }
      const va = variance(a), vb = variance(b);
      const se = Math.sqrt(va / na + vb / nb);
      const dfNum = (va / na + vb / nb) ** 2;
      const dfDen = ((va / na) ** 2) / (na - 1) + ((vb / nb) ** 2) / (nb - 1);
      const df = dfDen > 0 ? dfNum / dfDen : NaN;
      if (!(se > 0) || !(df > 0)) {
        if (diff !== 0 && !(se > 0)) {
          rows.push({ comparison, diff, se, q: Infinity, df: NaN, p: NaN, method: 'Games-Howell',
            n1: na, n2: nb, k,
            unavailable: 'Games–Howell is unavailable when a group variance is zero.' });
        } else {
          rows.push({ comparison, diff, se, q: NaN, df, p: NaN, method: 'Games-Howell',
            unavailable: 'Games–Howell is unavailable when a group variance is zero.' });
        }
        continue;
      }
      const q = Math.SQRT2 * Math.abs(diff) / se;
      const p = pTukey(q, k, df);
      const qCrit = qTukey(1 - alpha, k, df);
      const half = isFinite(qCrit) ? qCrit * se / Math.SQRT2 : NaN;
      rows.push({ comparison, diff, se, q, df, p, method: 'Games-Howell',
        ciLow: diff - half, ciHigh: diff + half, ciKind: 'Games-Howell', n1: na, n2: nb, k });
    }
  }
  return rows;
}

/* ── Post-hoc: Bonferroni ────────────────────────────────────── */
function bonferroniPosthoc(grouped, levels, msError, dfError, alpha) {
  alpha = alpha > 0 && alpha < 1 ? alpha : 0.05;
  const raw = [];
  for (let i = 0; i < levels.length - 1; i++) {
    for (let j = i + 1; j < levels.length; j++) {
      const a = (grouped[levels[i]] || []).filter(isFinite);
      const b = (grouped[levels[j]] || []).filter(isFinite);
      const na = a.length, nb = b.length;
      const comparison = `${levels[i]} vs ${levels[j]}`;
      if (na < 1 || nb < 1 || !(dfError > 0)) {
        raw.push({ comparison, diff: NaN, se: NaN, t: NaN, p: NaN, unavailable: 'This contrast is not estimable.' });
        continue;
      }
      const diff = mean(a) - mean(b);
      const se = msError > 0 ? Math.sqrt(msError * (1 / na + 1 / nb)) : 0;
      if (!(se > 0)) {
        if (diff === 0) {
          raw.push({ comparison, diff, se, t: NaN, p: NaN, ciLow: 0, ciHigh: 0, ciKind: 'Bonferroni',
            unavailable: 'All observations are identical, so the contrast is unavailable.' });
        } else {
          raw.push({ comparison, diff, se, t: diff > 0 ? Infinity : -Infinity, p: 0, n1: na, n2: nb, df: dfError });
        }
        continue;
      }
      const t = diff / se;
      const p = twoSidedStudentP(t, dfError);
      raw.push({ comparison, diff, se, t, p, n1: na, n2: nb, df: dfError });
    }
  }
  const estimable = raw.filter(r => !r.unavailable && Number.isFinite(r.p));
  const m = estimable.length;
  const tCrit = m > 0 ? studentTCrit(alpha / m, dfError) : NaN;
  return raw.map(r => {
    if (r.unavailable) return { ...r, method: 'Bonferroni' };
    const pAdj = m > 0 ? Math.min(1, r.p * m) : NaN;
    const half = isFinite(tCrit) ? tCrit * r.se : NaN;
    return { ...r, p: pAdj, method: 'Bonferroni', ciLow: r.diff - half, ciHigh: r.diff + half, ciKind: 'Bonferroni' };
  });
}

/* ── Descriptives per group ──────────────────────────────────── */
function groupDescriptivesFixed(grouped, levels) {
  return levels.map(lv => {
    const arr = (grouped[lv] || []).filter(isFinite);
    const n = arr.length;
    const m = n ? mean(arr) : NaN;
    const s = n > 1 ? sd(arr) : NaN;
    const se = n > 1 ? s / Math.sqrt(n) : NaN;
    const tCrit = n > 1 ? studentTCrit(0.05, n - 1) : NaN;
    const hw = isFinite(se) && isFinite(tCrit) ? tCrit * se : NaN;
    return { level: lv, n, mean: m, sd: s, se, ciLow: m - hw, ciHigh: m + hw,
      min: n ? Math.min(...arr) : NaN, max: n ? Math.max(...arr) : NaN,
      median: n ? median(arr) : NaN,
      q1: n ? quantile(arr, .25) : NaN, q3: n ? quantile(arr, .75) : NaN,
      ciMethod: 'Student t 95%' };
  });
}

/* ── Master bundle builder ───────────────────────────────────── */
function factorLevelAllowed(spec, factorName, level) {
  const map = spec && spec.factorCategories;
  if (!map || !factorName || !Array.isArray(map[factorName]) || !map[factorName].length) return true;
  return map[factorName].indexOf(String(level ?? '').trim()) >= 0;
}

/* Keep a meaningful level order. Alphabetical sort turns
   Placebo, Low, Medium, High into High, Low, Medium, Placebo.
   Use a dose/severity scale when every level belongs to it,
   numeric labels when every level is numeric, otherwise the
   order the levels first appear in the data. */
function orderFactorLevels(levels) {
  const list = (levels || []).map(lv => String(lv));
  const ordinalRank = {
    none: 10, 'no treatment': 10, control: 10, ctrl: 10, placebo: 10, baseline: 10, sham: 10, vehicle: 10,
    'very low': 20, minimal: 20, lowest: 20,
    low: 30, 'low dose': 30, small: 30, mild: 30,
    medium: 40, 'medium dose': 40, moderate: 40, mid: 40, intermediate: 40,
    high: 50, 'high dose': 50, large: 50, severe: 50,
    'very high': 60, highest: 60, extreme: 60
  };
  function ordinal(label) {
    const s = String(label == null ? '' : label).trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
    return Object.prototype.hasOwnProperty.call(ordinalRank, s) ? ordinalRank[s] : null;
  }
  const ranks = list.map(ordinal);
  if (list.length && ranks.every(r => r != null)) {
    const seen = {};
    const unique = ranks.every(r => (seen[r] ? false : (seen[r] = true)));
    if (unique) return list.slice().sort((a, b) => ordinal(a) - ordinal(b));
  }
  const numeric = list.map(label => {
    const m = String(label).trim().match(/^([-+]?\d+(?:\.\d+)?)(?:\s*[a-z%]*)?$/i);
    return m ? parseFloat(m[1]) : null;
  });
  if (list.length && numeric.every(n => n != null && isFinite(n))) {
    return list.slice().sort((a, b) => parseFloat(a) - parseFloat(b));
  }
  return list;
}

function anovaHeaderLabel(header, index) {
  if (header == null || String(header).trim() === '') return 'Col ' + (index + 1);
  return String(header).trim();
}

function anovaColumnIndex(headers, name) {
  if (!Array.isArray(headers) || name == null || name === '') return -1;
  const wanted = String(name).trim();
  if (!wanted) return -1;
  for (let i = 0; i < headers.length; i++) {
    if (anovaHeaderLabel(headers[i], i) === wanted) return i;
    if (String(headers[i] == null ? '' : headers[i]).trim() === wanted) return i;
  }
  return -1;
}

function anovaResolveColumn(headers, name, fallbackIndex) {
  const named = anovaColumnIndex(headers, name);
  if (named >= 0) return named;
  if (name == null || name === '') {
    if (fallbackIndex >= 0 && fallbackIndex < headers.length) return fallbackIndex;
  }
  return -1;
}

function anovaSpecType(spec) {
  const raw = spec && spec.type;
  if (raw === 'repeated' || raw === 'two-way' || raw === 'one-way') return raw;
  if (raw === 'between' && spec.factor2) return 'two-way';
  if (raw === 'between') return 'one-way';
  return raw || 'one-way';
}

function buildAnovaBundle(headers, rows, spec) {
  spec = spec || {};
  headers = Array.isArray(headers) ? headers : [];
  rows = Array.isArray(rows) ? rows : [];
  const type = anovaSpecType(spec);  // 'one-way' | 'two-way' | 'repeated'
  const posthocMethod = spec.posthocMethod || 'tukey';
  const alpha = Number(spec.alpha || 0.05);

  /* ── ONE-WAY ─────────────────────────────────────────────── */
  if (type === 'one-way') {
    const dvIdx  = anovaResolveColumn(headers, spec.dv, 0);
    const grpIdx = anovaResolveColumn(headers, spec.factor1, 1);

    const grouped = {};
    rows.forEach(r => {
      const v  = parseNum(r[dvIdx]);
      const lv = String(r[grpIdx] ?? '').trim();
      if (!isFinite(v) || !lv) return;
      if (!factorLevelAllowed(spec, spec.factor1, lv)) return;
      if (!grouped[lv]) grouped[lv] = [];
      grouped[lv].push(v);
    });
    const levels = orderFactorLevels(Object.keys(grouped));

    const anova   = oneWayAnova(grouped, levels);
    const kw      = kruskalWallis(grouped, levels);
    const levene  = leveneTest(grouped, levels, false);
    const bf      = leveneTest(grouped, levels, true);
    const welch   = welchAnova(grouped, levels);
    const desc    = groupDescriptivesFixed(grouped, levels);

    let posthoc = [];
    if (levels.length >= 2 && anova.df2 > 0) {
      if (posthocMethod === 'tukey')      posthoc = tukeyHSD(grouped, levels, anova.msWithin, anova.df2, alpha);
      else if (posthocMethod === 'games') posthoc = gamesHowell(grouped, levels, alpha);
      else                                posthoc = bonferroniPosthoc(grouped, levels, anova.msWithin, anova.df2, alpha);
    }

    const missingColumns = [];
    if (dvIdx < 0) missingColumns.push(spec.dv || 'outcome');
    if (grpIdx < 0) missingColumns.push(spec.factor1 || 'group');
    return { type, spec: { dv: dvIdx >= 0 ? anovaHeaderLabel(headers[dvIdx], dvIdx) : (spec.dv || undefined), factor1: grpIdx >= 0 ? anovaHeaderLabel(headers[grpIdx], grpIdx) : (spec.factor1 || undefined), alpha, posthocMethod },
      missingColumns: missingColumns.length ? missingColumns : undefined,
      oneWay: anova, kruskalWallis: kw, levene, brownForsythe: bf, welchAnova: welch,
      descriptives: desc, posthoc, levels,
      report: buildReport_1way(anova, kw, desc, levels, alpha) };
  }

  /* ── TWO-WAY ─────────────────────────────────────────────── */
  if (type === 'two-way') {
    const dvIdx = anovaResolveColumn(headers, spec.dv, 0);
    const aIdx  = anovaResolveColumn(headers, spec.factor1, 1);
    const bIdx  = anovaResolveColumn(headers, spec.factor2, 2);

    const cells = {};
    const aSet = new Set(), bSet = new Set();
    rows.forEach(r => {
      const v  = parseNum(r[dvIdx]);
      const a  = String(r[aIdx] ?? '').trim();
      const b  = String(r[bIdx] ?? '').trim();
      if (!isFinite(v) || !a || !b) return;
      if (!factorLevelAllowed(spec, spec.factor1, a)) return;
      if (!factorLevelAllowed(spec, spec.factor2, b)) return;
      aSet.add(a); bSet.add(b);
      const key = `${a}::${b}`;
      if (!cells[key]) cells[key] = [];
      cells[key].push(v);
    });
    const aLevels = orderFactorLevels([...aSet]), bLevels = orderFactorLevels([...bSet]);
    const anova = twoWayAnova(cells, aLevels, bLevels);

    /* Marginal descriptives — using groupDescriptivesFixed for full stats */
    const margGroupsA = {};
    aLevels.forEach(a => { margGroupsA[a] = bLevels.flatMap(b => cells[`${a}::${b}`] || []).filter(isFinite); });
    const descA = groupDescriptivesFixed(margGroupsA, aLevels);

    const margGroupsB = {};
    bLevels.forEach(b => { margGroupsB[b] = aLevels.flatMap(a => cells[`${a}::${b}`] || []).filter(isFinite); });
    const descB = groupDescriptivesFixed(margGroupsB, bLevels);
    const cellDesc = aLevels.flatMap(a => bLevels.map(b => {
      const vals = (cells[`${a}::${b}`] || []).filter(isFinite);
      return { a, b, n: vals.length, mean: vals.length ? mean(vals) : NaN, sd: vals.length > 1 ? sd(vals) : NaN };
    }));

    const fAname = aIdx >= 0 ? anovaHeaderLabel(headers[aIdx], aIdx) : (spec.factor1 || undefined);
    const fBname = bIdx >= 0 ? anovaHeaderLabel(headers[bIdx], bIdx) : (spec.factor2 || undefined);
    const missingColumns = [];
    if (dvIdx < 0) missingColumns.push(spec.dv || 'outcome');
    if (aIdx < 0) missingColumns.push(spec.factor1 || 'Factor A');
    if (bIdx < 0) missingColumns.push(spec.factor2 || 'Factor B');
    const interactionSig = reportedSig(anova.pAB, alpha);

    /* Helper: run post-hoc on a grouped object */
    function runPosthoc(grouped, levels) {
      if (posthocMethod === 'games')           return gamesHowell(grouped, levels, alpha);
      if (posthocMethod === 'bonferroni')      return bonferroniPosthoc(grouped, levels, anova.msError, anova.dfError, alpha);
      return tukeyHSD(grouped, levels, anova.msError, anova.dfError, alpha);
    }

    /* ── Main-effect post-hoc (used when interaction NOT significant) */
    const posthocRows = [];

    if (anova.estimable !== false && aLevels.length >= 2) {
      const margGroupsA = {};
      aLevels.forEach(a => { margGroupsA[a] = bLevels.flatMap(b => cells[`${a}::${b}`] || []).filter(isFinite); });
      runPosthoc(margGroupsA, aLevels).forEach(r => {
        posthocRows.push({ ...r,
          factor: fAname,
          comparison: fAname + ' ' + r.comparison.replace(' vs ', ' vs ' + fAname + ' ')
        });
      });
    }

    if (anova.estimable !== false && bLevels.length >= 2) {
      const margGroupsB = {};
      bLevels.forEach(b => { margGroupsB[b] = aLevels.flatMap(a => cells[`${a}::${b}`] || []).filter(isFinite); });
      runPosthoc(margGroupsB, bLevels).forEach(r => {
        posthocRows.push({ ...r,
          factor: fBname,
          comparison: fBname + ' ' + r.comparison.replace(' vs ', ' vs ' + fBname + ' ')
        });
      });
    }

    /* ── Simple effects: within-level contrasts using the two-way error term.
       Two levels give one contrast in each stratum. Covariance is the pooled
       two-way MSE; df is the residual df; the adjustment family is the pairs
       inside that stratum. */
    const simpleEffects = [];
    if (anova.estimable !== false && bLevels.length >= 2) {
      aLevels.forEach(aLv => {
        const grouped = {};
        bLevels.forEach(b => { grouped[b] = (cells[`${aLv}::${b}`] || []).filter(isFinite); });
        const filled = bLevels.filter(b => (grouped[b] || []).length > 0);
        if (filled.length < 2) return;
        const rows2 = runPosthoc(grouped, filled).map(r => ({
          ...r,
          comparison: fBname + ' ' + r.comparison.replace(' vs ', ' vs ' + fBname + ' ')
        }));
        if (rows2.length) simpleEffects.push({ stratum: fAname + ' = ' + aLv, withinFactor: fBname, rows: rows2 });
      });
    }
    if (anova.estimable !== false && aLevels.length >= 2) {
      bLevels.forEach(bLv => {
        const grouped = {};
        aLevels.forEach(a => { grouped[a] = (cells[`${a}::${bLv}`] || []).filter(isFinite); });
        const filled = aLevels.filter(a => (grouped[a] || []).length > 0);
        if (filled.length < 2) return;
        const rows2 = runPosthoc(grouped, filled).map(r => ({
          ...r,
          comparison: fAname + ' ' + r.comparison.replace(' vs ', ' vs ' + fAname + ' ')
        }));
        if (rows2.length) simpleEffects.push({ stratum: fBname + ' = ' + bLv, withinFactor: fAname, rows: rows2 });
      });
    }

    return { type, spec: { dv: dvIdx >= 0 ? anovaHeaderLabel(headers[dvIdx], dvIdx) : (spec.dv || undefined), factor1: fAname, factor2: fBname, alpha, posthocMethod },
      missingColumns: missingColumns.length ? missingColumns : undefined,
      twoWay: anova, aLevels, bLevels, cells, descA, descB, cellDesc,
      interactionSig,
      posthoc: posthocRows,
      simpleEffects,
      report: buildReport_2way(anova, fAname, fBname, alpha) };
  }

  /* ── REPEATED MEASURES ────────────────────────────────────── */
  if (type === 'repeated') {
    const condCols = (spec.conditions || []).map(c => headers.indexOf(c)).filter(i => i >= 0);
    if (condCols.length < 2) return { type, error: 'Need at least 2 condition columns.' };
    const levelNames = condCols.map(i => headers[i]);
    const subjectArrays = rows.map(r => condCols.map(ci => parseNum(r[ci]))).filter(arr => arr.every(isFinite));

    const anova = repeatedMeasuresAnova(subjectArrays, levelNames);
    const descriptives = levelNames.map((lv, j) => {
      const vals = subjectArrays.map(s => s[j]);
      const n = vals.length;
      const m = n ? mean(vals) : NaN;
      const s2 = n > 1 ? sd(vals) : NaN;
      const se = n > 1 ? s2 / Math.sqrt(n) : NaN;
      const tCrit = n > 1 ? studentTCrit(0.05, n - 1) : NaN;
      const hw = isFinite(se) && isFinite(tCrit) ? tCrit * se : NaN;
      return { level: lv, n, mean: m, sd: s2, se,
        ciLow: m - hw, ciHigh: m + hw, ciMethod: 'Student t 95%' };
    });

    /* Pairwise follow-ups are paired t tests with n−1 df and Bonferroni
       over the declared pair family. Zero-variance nonzero mean differences
       are limiting t = ±∞, p = 0. All-zero differences are unavailable. */
    const posthoc = [];
    const pairCount = levelNames.length * (levelNames.length - 1) / 2;
    for (let i = 0; i < levelNames.length - 1; i++) {
      for (let j = i + 1; j < levelNames.length; j++) {
        const diffs = subjectArrays.map(s => s[i] - s[j]);
        const n = diffs.length;
        const comparison = `${levelNames[i]} vs ${levelNames[j]}`;
        if (n < 2) {
          posthoc.push({ comparison, diff: n ? mean(diffs) : NaN, sd: NaN, se: NaN, t: NaN, p: NaN, pAdj: NaN,
            df: n > 0 ? n - 1 : NaN, method: 'Bonferroni',
            unavailable: 'A paired comparison needs at least two complete subjects.' });
          continue;
        }
        const dMean = mean(diffs), dSd = sd(diffs);
        const se = dSd / Math.sqrt(n);
        const df = n - 1;
        if (!(se > 0) && dMean === 0) {
          posthoc.push({ comparison, diff: dMean, sd: dSd, se, t: NaN, p: NaN, pAdj: NaN, df,
            method: 'Bonferroni', unavailable: 'All paired differences are zero, so the t test is unavailable.' });
          continue;
        }
        const t = se > 0 ? dMean / se : (dMean > 0 ? Infinity : -Infinity);
        const p_raw = Number.isFinite(t) ? twoSidedStudentP(t, df) : 0;
        const tCrit = studentTCrit(alpha / pairCount, df);
        const half = Number.isFinite(tCrit) && se > 0 ? tCrit * se : NaN;
        posthoc.push({ comparison, diff: dMean, sd: dSd, se, t, p: p_raw,
          pAdj: Math.min(1, p_raw * pairCount), df, method: 'Bonferroni',
          ciLow: dMean - half, ciHigh: dMean + half, ciKind: 'Bonferroni' });
      }
    }

    return { type, spec: { conditions: levelNames, alpha, posthocMethod: 'bonferroni' },
      repeated: anova, descriptives, posthoc,
      report: buildReport_rm(anova, levelNames, alpha) };
  }

  return { type, error: 'Unknown analysis type.' };
}

function buildReport_1way(anova, kw, desc, levels, alpha) {
  function apaP(p) {
    if (!reportedP(p)) return 'p = —';
    if (p < .001) return 'p < .001';
    return 'p = ' + p.toFixed(3).replace('0.', '.');
  }
  if (!anova || anova.estimable === false || typeof anova.F !== 'number' || !(Number.isFinite(anova.F) || anova.F === Infinity)) {
    return {
      apa: (anova && anova.reason) || 'A one-way ANOVA was not computed. At least two groups are required, and the residual degrees of freedom must be positive.',
      nonParam: '',
      consistency: ''
    };
  }
  const sig = reportedSig(anova.p, alpha), kwSig = kw && reportedSig(kw.p, alpha);
  const effLbl = anova.etaSq >= .14 ? 'large' : anova.etaSq >= .06 ? 'medium' : 'small';
  const fText = anova.F === Infinity ? '∞' : anova.F.toFixed(2);
  const kwText = kw && Number.isFinite(kw.H) && Number.isFinite(kw.p)
    ? `A Kruskal-Wallis test ${kwSig ? 'confirmed' : 'did not confirm'} a significant group difference, H(${kw.df}) = ${kw.H.toFixed(2)}, ${apaP(kw.p)}.`
    : ((kw && kw.reason) || 'A Kruskal-Wallis test was not computed.');
  return {
    apa: `A one-way ANOVA revealed ${sig ? 'a statistically significant' : 'no statistically significant'} effect of group on the outcome, ` +
      `F(${anova.df1}, ${anova.df2}) = ${fText}, ${apaP(anova.p)}, η² = ${anova.etaSq.toFixed(3).replace('0.','.')} (${effLbl} effect).`,
    nonParam: kwText,
    consistency: kw && Number.isFinite(kw.p)
      ? (sig === kwSig ? 'Parametric and non-parametric conclusions agree.' : 'Parametric and non-parametric tests disagree — inspect distributions and outliers.')
      : ''
  };
}
function buildReport_2way(anova, fA, fB, alpha) {
  function apaP(p) {
    if (!reportedP(p)) return 'p = —';
    if (p < .001) return 'p < .001';
    if (p < .01)  return 'p = ' + p.toFixed(3).replace('0.', '.');
    return 'p = ' + p.toFixed(3).replace('0.', '.');
  }
  function apaEta(v) { return (typeof v === 'number' && Number.isFinite(v)) ? ('η² = ' + v.toFixed(3).replace('0.', '.')) : 'η² = —'; }
  function effLbl(v) { return v >= .14 ? 'large' : v >= .06 ? 'medium' : 'small'; }

  if (!anova || anova.estimable === false || typeof anova.FA !== 'number' || !(Number.isFinite(anova.FA) || anova.FA === Infinity)) {
    return {
      apa: (anova && anova.reason) || 'A two-way ANOVA was not computed. Each factor needs at least two groups, and the residual degrees of freedom must be positive.',
      interaction: '',
      followup: ''
    };
  }

  const sigA = reportedSig(anova.pA, alpha), sigB = reportedSig(anova.pB, alpha), sigAB = reportedSig(anova.pAB, alpha);
  const fmtF = (F) => F === Infinity ? '∞' : (typeof F === 'number' && Number.isFinite(F) ? F.toFixed(2) : '—');
  const termSentence = (name, F, df, p, eta) => {
    if (!(df > 0) || typeof F !== 'number' || !(Number.isFinite(F) || F === Infinity)) {
      return `the ${name} term is not separately estimable`;
    }
    return `${reportedSig(p, alpha) ? 'a significant' : 'no significant'} main effect of ${name}, ` +
      `F(${df}, ${anova.dfError}) = ${fmtF(F)}, ${apaP(p)}, ${apaEta(eta)} (${effLbl(eta)} effect)`;
  };

  /* ── Sentence 1: omnibus results ── */
  const s1 = `A two-way ANOVA revealed ${termSentence(fA, anova.FA, anova.dfA, anova.pA, anova.etaSqA)}, ` +
    `and ${termSentence(fB, anova.FB, anova.dfB, anova.pB, anova.etaSqB)}.`;

  /* ── Sentence 2: interaction ── */
  const s2 = !(anova.dfAB > 0) || typeof anova.FAB !== 'number' || !(Number.isFinite(anova.FAB) || anova.FAB === Infinity)
    ? `The ${fA} × ${fB} interaction is not separately estimable.`
    : sigAB
    ? `Importantly, a significant ${fA} × ${fB} interaction was observed, ` +
      `F(${anova.dfAB}, ${anova.dfError}) = ${fmtF(anova.FAB)}, ${apaP(anova.pAB)}, ${apaEta(anova.etaSqAB)}, ` +
      `indicating that the effect of ${fB} differed across levels of ${fA}.`
    : `The ${fA} × ${fB} interaction was not significant, ` +
      `F(${anova.dfAB}, ${anova.dfError}) = ${fmtF(anova.FAB)}, ${apaP(anova.pAB)}, ${apaEta(anova.etaSqAB)}, ` +
      `suggesting that the effect of ${fB} did not differ across levels of ${fA}.`;

  /* ── Sentence 3: follow-up guidance ── */
  const s3 = sigAB
    ? `Follow-up simple effects analyses are recommended to examine the effect of ${fB} within each level of ${fA} (see Comparisons tab).`
    : (sigA || sigB)
      ? `Post-hoc comparisons for ${[sigA ? fA : null, sigB ? fB : null].filter(Boolean).join(' and ')} are available in the Comparisons tab.`
      : `No further comparisons are warranted.`;

  return { apa: s1, interaction: s2, followup: s3 };
}
function buildReport_rm(anova, levels, alpha) {
  function apaP(p) {
    if (!reportedP(p)) return 'p = —';
    if (p < .001) return 'p < .001';
    return 'p = ' + p.toFixed(3).replace('0.', '.');
  }
  if (!anova || anova.estimable === false || typeof anova.F !== 'number' || !(Number.isFinite(anova.F) || anova.F === Infinity)) {
    return {
      apa: (anova && anova.reason) || 'A repeated-measures ANOVA was not computed. At least two conditions and two subjects are required.'
    };
  }
  const sig = reportedSig(anova.p, alpha);
  const effLbl = anova.etaSqP >= .14 ? 'large' : anova.etaSqP >= .06 ? 'medium' : 'small';
  const fText = anova.F === Infinity ? '∞' : anova.F.toFixed(2);
  return {
    apa: `A one-way repeated measures ANOVA, assuming sphericity, ${sig ? 'revealed a significant' : 'did not reveal a significant'} effect of condition, ` +
      `F(${anova.dfConditions}, ${anova.dfError}) = ${fText}, ${apaP(anova.p)}, η²p = ${anova.etaSqP.toFixed(3).replace('0.','.')} (${effLbl} effect).` +
      (sig ? ` Post-hoc pairwise comparisons (paired t with Bonferroni adjustment) are available in the Comparisons tab.` : '')
  };
}

/* ── Open results dialog ────────────────────────────────────── */
function openAnovaResultsDialog() {
  Office.context.ui.displayDialogAsync(
    `${getDialogsBaseUrl()}anova/anova-results.html?v=${Date.now()}`,
    DIALOG_SIZES.RESULTS_ANOVA,
    (asyncResult) => {
      if (asyncResult.status === Office.AsyncResultStatus.Failed) return;
      anovaDialog = asyncResult.value;
      if (window.HubResultsBridge) HubResultsBridge.registerDialog(anovaDialog);
      if (window.StatisticoDialogHost) {
        StatisticoDialogHost.onUserClosed(anovaDialog, function () { anovaDialog = null; });
      }
      anovaDialog.addEventHandler(Office.EventType.DialogMessageReceived, (arg) => {
        try {
          const message = JSON.parse(arg.message || '{}');
          if (message.action === 'ready') sendAnovaBundle();
          else if (message.action === 'HOST_EVENT') {
            if (message.data) {
              const current = JSON.parse(sessionStorage.getItem('anovaModelSpec') || '{}');
              sessionStorage.setItem('anovaModelSpec', JSON.stringify({ ...current, ...message.data }));
            }
            sendAnovaBundle();
          } else if (message.action === 'close') {
            if (window.StatisticoDialogHost) {
              StatisticoDialogHost.closeFromMessage(anovaDialog, function () { anovaDialog = null; });
            } else {
              anovaDialog.close();
              anovaDialog = null;
            }
          }
        } catch (_e) { console.error(_e); }
      });
      setTimeout(sendAnovaBundle, 1100);
    }
  );
}

function sendAnovaBundle() {
  syncAnovaRangeFromStore();
  if (!anovaDialog || !anovaRangeData) return;
  const headers = anovaRangeData[0] || [];
  const rows = anovaRangeData.slice(1);
  const modelSpec = JSON.parse(sessionStorage.getItem('anovaModelSpec') || '{}');
  const bundle = buildAnovaBundle(headers, rows, modelSpec);

  /* Send raw data separately to stay under 4MB limit */
  const rawPayload = { type: 'ANOVA_BUNDLE', payload: bundle };
  anovaDialog.messageChild(JSON.stringify(rawPayload));

  setTimeout(() => {
    if (!anovaDialog) return;
    anovaDialog.messageChild(JSON.stringify({
      type: 'ANOVA_RAW_DATA',
      payload: { headers, rows: anovaRangeData.slice(1, 501), totalCases: rows.length }
    }));
  }, 350);
}

window.openAnovaBuilder = openAnovaBuilder;
window.openAnovaResultsDialog = openAnovaResultsDialog;

(function (hubKey, fn) {
  window.StatisticoHubResults = window.StatisticoHubResults || {};
  window.StatisticoHubResults[hubKey] = function () {
    var stashed = window.__statisticoAnovaRun;
    var gr = (stashed && stashed.values && stashed.values.length >= 2)
      ? stashed
      : (window.StatisticoGlobalRange && window.StatisticoGlobalRange.load());
    if (!gr || !gr.values || gr.values.length < 2) return false;
    return fn(gr);
  };
})('anova', function (gr) {
  var address = String((gr && gr.address) || '');
  var demoRun = !!(gr && (gr.mode === 'demo' || address.indexOf('Demo') === 0 || address.indexOf('Built-in sample') === 0));
  anovaScopeLocked = demoRun;
  onRangeDataLoaded(gr.values, gr.address);
  openAnovaResultsDialog();
  return true;
});
