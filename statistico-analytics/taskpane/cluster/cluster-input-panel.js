/* global Office */

let clusterRangeData = null;
let clusterRangeAddress = "";
let clusterDialog = null;
let clusterSetupDialog = null;

function clusterCfg() {
  if (typeof window.getClusterModuleConfig === "function") {
    return window.getClusterModuleConfig();
  }
  return {};
}

/** "kmeans" | "hierarchical" when running as a single-method module, else null. */
function clusterLockedMethod() {
  var m = window.CLUSTER_LOCKED_METHOD;
  return m === "kmeans" || m === "hierarchical" ? m : null;
}

function onRangeDataLoaded(values, address) {
  const configureBtn = document.getElementById("configureClusterBtn");
  const hint = document.getElementById("hintText");
  const ui = (clusterCfg().ui) || {};
  if (!values || values.length < 2) {
    clusterRangeData = null;
    clusterRangeAddress = "";
    if (configureBtn) configureBtn.disabled = true;
    if (hint) hint.textContent = ui.hintNeedRange || "Select a data range to continue";
    return;
  }
  clusterRangeData = values;
  clusterRangeAddress = address || "";
  if (configureBtn) configureBtn.disabled = false;
  if (hint) hint.textContent = ui.hintReadyPick || "Ready — click to open clustering configuration";
}

function getDialogsBaseUrl() {
  const href = window.location.href;
  if (href.includes("/taskpane/")) {
    return `${href.split("/taskpane/")[0]}/dialogs/views/`;
  }
  return `${window.location.origin}/dialogs/views/`;
}

function parseDialogMessage(arg) {
  if (!arg || arg.message == null) return null;
  const m = arg.message;
  if (typeof m === "object") return m;
  try {
    return JSON.parse(String(m));
  } catch (e) {
    return null;
  }
}

function readClusterSpec() {
  const cfg = clusterCfg();
  const lim = cfg.limits || {};
  const def = cfg.defaults || {};
  const kMin = lim.kMin != null ? Number(lim.kMin) : 2;
  const kMax = lim.kMax != null ? Number(lim.kMax) : 50;
  try {
    const raw = sessionStorage.getItem("clusterModelSpec") || sessionStorage.getItem("clusterSpec");
    if (raw) {
      const o = JSON.parse(raw);
      if (o && typeof o === "object") {
        let k = parseInt(o.k, 10);
        if (!isFinite(k)) k = def.numClusters != null ? Number(def.numClusters) : 3;
        k = Math.max(kMin, Math.min(kMax, k));
        let standardize = def.standardize !== false;
        if (o.standardize === false) standardize = false;
        if (o.standardize === true) standardize = true;
        const linkage = o.linkage || def.linkage || "average";
        const clusterMethod = clusterLockedMethod() || (o.clusterMethod === "hierarchical" ? "hierarchical" : "kmeans");
        const an0 = clusterCfg().analysis || {};
        const distance = o.distance === "manhattan" ? "manhattan" : (o.distance || an0.distance || "euclidean");
        const out = { k, standardize, linkage, clusterMethod, distance };
        out.scaling = normalizeScaling(o, standardize);
        out.standardize = out.scaling !== "raw";
        if (Array.isArray(o.selectedVariableIndices) && o.selectedVariableIndices.length > 0) {
          out.selectedVariableIndices = o.selectedVariableIndices
            .map((x) => Number(x))
            .filter((i) => Number.isInteger(i) && i >= 0);
        }
        if (Array.isArray(o.variablePoolIndices) && o.variablePoolIndices.length > 0) {
          out.variablePoolIndices = o.variablePoolIndices
            .map((x) => Number(x))
            .filter((i) => Number.isInteger(i) && i >= 0);
        }
        if (Array.isArray(o.excludeExcelRows)) {
          out.excludeExcelRows = o.excludeExcelRows.map((x) => Number(x)).filter((i) => i > 0);
        }
        return out;
      }
    }
  } catch (e) {}
  let k = def.numClusters != null ? Number(def.numClusters) : 3;
  k = Math.max(kMin, Math.min(kMax, k));
  const an1 = clusterCfg().analysis || {};
  const d0 = an1.distance === "manhattan" ? "manhattan" : "euclidean";
  const m0 = clusterLockedMethod() || (String(def.clusterMethod || "kmeans").toLowerCase() === "hierarchical" ? "hierarchical" : "kmeans");
  return {
    k,
    standardize: def.standardize !== false,
    linkage: def.linkage || "average",
    clusterMethod: m0,
    distance: d0
  };
}

function saveClusterSpec() {
  try {
    sessionStorage.setItem("clusterSpec", JSON.stringify(readClusterSpec()));
  } catch (e) {}
}

function persistClusterSpec(spec) {
  if (!spec || typeof spec !== "object") return;
  const cfg = clusterCfg();
  const lim = cfg.limits || {};
  const def = cfg.defaults || {};
  const kMin = lim.kMin != null ? Number(lim.kMin) : 2;
  const kMax = lim.kMax != null ? Number(lim.kMax) : 50;
  let k = parseInt(spec.k, 10);
  if (!isFinite(k)) k = def.numClusters != null ? Number(def.numClusters) : 3;
  k = Math.max(kMin, Math.min(kMax, k));
  let standardize = def.standardize !== false;
  if (spec.standardize === false) standardize = false;
  if (spec.standardize === true) standardize = true;
  const linkage = spec.linkage || def.linkage || "average";
  const clusterMethod = clusterLockedMethod() || (spec.clusterMethod === "hierarchical" ? "hierarchical" : "kmeans");
  const an2 = clusterCfg().analysis || {};
  const distance = spec.distance === "manhattan" ? "manhattan" : (spec.distance || an2.distance || "euclidean");
  const scaling = normalizeScaling(spec, standardize);
  const obj = { k, standardize: scaling !== "raw", linkage, clusterMethod, distance, scaling };
  if (spec.init === "kpp" || spec.init === "random") obj.init = spec.init;
  if (spec.seed != null && isFinite(Number(spec.seed))) obj.seed = Math.round(Number(spec.seed));
  if (Array.isArray(spec.variables) && spec.variables.length) obj.variables = spec.variables.slice();
  if (Array.isArray(spec.selectedVariableIndices) && spec.selectedVariableIndices.length > 0) {
    obj.selectedVariableIndices = spec.selectedVariableIndices
      .map((x) => Number(x))
      .filter((i) => Number.isInteger(i) && i >= 0);
  }
  if (Array.isArray(spec.variablePoolIndices) && spec.variablePoolIndices.length > 0) {
    obj.variablePoolIndices = spec.variablePoolIndices
      .map((x) => Number(x))
      .filter((i) => Number.isInteger(i) && i >= 0);
  }
  if (Array.isArray(spec.excludeExcelRows)) {
    obj.excludeExcelRows = spec.excludeExcelRows.map((x) => Number(x)).filter((i) => i > 0);
  }
  try {
    sessionStorage.setItem("clusterModelSpec", JSON.stringify(obj));
    sessionStorage.setItem("clusterSpec", JSON.stringify(obj));
  } catch (e) {}
}

function normalizeClusterSpec(spec, headers) {
  const out = Object.assign({}, spec || {});
  if (headers && Array.isArray(out.variables) && out.variables.length && !Array.isArray(out.selectedVariableIndices)) {
    const fromNames = out.variables.map((v) => headers.indexOf(v)).filter((i) => i >= 0);
    if (fromNames.length) out.selectedVariableIndices = fromNames;
  }
  out.scaling = normalizeScaling(out, out.standardize !== false);
  return out;
}

function normalizeScaling(spec, standardizeDefault) {
  const s = spec && spec.scaling;
  if (s === "zscore" || s === "minmax" || s === "robust" || s === "raw") return s;
  if (spec && spec.standardize === false) return "raw";
  if (spec && spec.standardize === true) return "zscore";
  return standardizeDefault === false ? "raw" : "zscore";
}

function rangeStartRow(address) {
  const s = String(address || "");
  const bang = s.lastIndexOf("!");
  const cell = bang >= 0 ? s.slice(bang + 1) : s;
  const m = cell.match(/\$?[A-Za-z]{1,3}\$?(\d+)/);
  return m ? parseInt(m[1], 10) || 1 : 1;
}

function pushClusterSetupPayload() {
  if (!clusterSetupDialog) return;
  const headers = (clusterRangeData && clusterRangeData.length) ? (clusterRangeData[0] || []) : [];
  const setupRows = (clusterRangeData && clusterRangeData.length > 1) ? clusterRangeData.slice(1) : [];
  try {
    clusterSetupDialog.messageChild(JSON.stringify({
      type: "CLUSTER_DATA",
      payload: {
        headers,
        rows: setupRows,
        address: clusterRangeAddress || "",
        // Always open the builder fresh — saved spec is only used by results dialogs.
        savedModelSpec: null,
        lockedMethod: clusterLockedMethod()
      }
    }));
  } catch (e) {
    console.error("clusterSetup messageChild:", e);
  }
}

function openClusterSetupDialog() {
  const dlg = clusterCfg().dialog || {};
  const setupFile = dlg.setupFilename || "cluster/cluster-input.html";
  const dialogUrl = `${getDialogsBaseUrl()}${setupFile}?v=${Date.now()}`;

  const dialogSize = typeof getInputBuilderDialogOptions === "function"
    ? getInputBuilderDialogOptions()
    : (typeof DIALOG_SIZES !== "undefined" ? DIALOG_SIZES.REGRESSION_BUILDER : { height: 74, width: 30, displayInIframe: false });

  Office.context.ui.displayDialogAsync(
    dialogUrl,
    dialogSize,
    (asyncResult) => {
      if (asyncResult.status === Office.AsyncResultStatus.Failed) {
        console.error("Failed to open cluster setup dialog:", asyncResult.error);
        return;
      }
      clusterSetupDialog = asyncResult.value;
      clusterSetupDialog.addEventHandler(Office.EventType.DialogMessageReceived, (arg) => {
        try {
          const message = parseDialogMessage(arg);
          if (!message || !message.action) return;
          if (message.action === "requestClusterSetup" || message.action === "ready" || message.action === "requestData") {
            pushClusterSetupPayload();
          } else if (message.action === "clusterModel" || message.action === "clusterSetupRun") {
            persistClusterSpec(message.payload || message.data || message.spec);
            const setupDlg = clusterSetupDialog;
            clusterSetupDialog = null;
            try {
              if (setupDlg) setupDlg.close();
            } catch (e) {}
            /* Excel/Office often rejects opening a second dialog until the first has finished closing (PCA uses the same delay). */
            setTimeout(() => {
              openClusterResultsDialogOnly();
            }, 480);
          } else if (message.action === "clusterSetupClose") {
            try {
              if (clusterSetupDialog) clusterSetupDialog.close();
            } catch (e) {}
            clusterSetupDialog = null;
          }
        } catch (e) {
          console.error("Cluster setup dialog message:", e);
        }
      });
      clusterSetupDialog.addEventHandler(Office.EventType.DialogEventReceived, () => {
        clusterSetupDialog = null;
        if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
      });
      setTimeout(() => pushClusterSetupPayload(), 800);
    }
  );
}

function parseNum(v) {
  if (v === null || v === undefined || v === "") return NaN;
  const n = Number(v);
  return isFinite(n) ? n : NaN;
}

function buildNumericVariableCandidates(headers, rows) {
  if (!headers || !rows || rows.length === 0) return [];
  const an = clusterCfg().analysis || {};
  const th = an.numericColumnThreshold != null ? Number(an.numericColumnThreshold) : 0.8;
  const out = [];
  headers.forEach((h, j) => {
    let num = 0;
    let nm = 0;
    rows.forEach((r) => {
      if (!Array.isArray(r)) return;
      const v = r[j];
      if (v === null || v === undefined || v === "") return;
      nm++;
      if (isFinite(parseNum(v))) num++;
    });
    if (nm > 0 && num / nm >= th) {
      out.push({ index: j, label: String(h || `V${j + 1}`) });
    }
  });
  return out;
}

function columnMeans(X) {
  const n = X.length;
  const p = X[0].length;
  const m = Array(p).fill(0);
  for (let i = 0; i < n; i++) for (let j = 0; j < p; j++) m[j] += X[i][j];
  for (let j = 0; j < p; j++) m[j] /= Math.max(1, n);
  return m;
}

function columnSds(X, means) {
  const n = X.length;
  const p = X[0].length;
  const s = Array(p).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < p; j++) {
      const d = X[i][j] - means[j];
      s[j] += d * d;
    }
  }
  for (let j = 0; j < p; j++) s[j] = Math.sqrt(s[j] / Math.max(1, n - 1));
  return s;
}

function standardise(X) {
  const means = columnMeans(X);
  const sds = columnSds(X, means);
  const Z = X.map((row) => row.map((v, j) => (sds[j] > 1e-12 ? (v - means[j]) / sds[j] : 0)));
  return { Z, means, sds };
}

function distMatrix(X, metric) {
  const n = X.length;
  const d = Array.from({ length: n }, () => Array(n).fill(0));
  const manhattan = metric === "manhattan";
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      let v = 0;
      if (manhattan) {
        for (let f = 0; f < X[0].length; f++) v += Math.abs(X[i][f] - X[j][f]);
      } else {
        let s = 0;
        for (let f = 0; f < X[0].length; f++) {
          const t = X[i][f] - X[j][f];
          s += t * t;
        }
        v = Math.sqrt(s);
      }
      d[i][j] = v;
      d[j][i] = v;
    }
  }
  return d;
}

// Full pairwise matrix is n*(n-1)/2 doubles. Above this the allocation itself
// is large enough to blank the results window, so hierarchical stops and the
// verdict points at K-means.
const MAX_HIERARCHICAL_CASES = 8000;

function hierarchicalLimitMessage(n) {
  return "This run has " + n.toLocaleString() + " cases. Hierarchical clustering builds a full distance matrix and stops at " +
    MAX_HIERARCHICAL_CASES.toLocaleString() + " cases so the results window stays responsive. K-means can take the larger table.";
}

/**
 * Agglomerative clustering (single, complete, average / UPGMA).
 *
 * The previous version recomputed every cluster-to-cluster distance from the
 * member rows at every step, which is cubic (worse when clusters are large).
 * At a few thousand cases that blocked the task pane long enough for the
 * results window to sit on an empty screen and then repaint. This is the
 * nearest-neighbour chain algorithm: one condensed distance matrix, then
 * Lance-Williams updates. It yields about every 30ms so the host can paint.
 */
async function hierarchicalCluster(X, linkageMode, kTarget, metric) {
  const n = X.length;
  const kEff = n < 2 ? (n === 1 ? 1 : 0) : Math.min(Math.max(2, kTarget), n);
  if (n > MAX_HIERARCHICAL_CASES) {
    return {
      tooLarge: true,
      message: hierarchicalLimitMessage(n),
      merges: [],
      labels: [],
      kUsed: kEff,
      cophenetic: null
    };
  }
  if (n < 2) {
    return { merges: [], labels: n ? [0] : [], kUsed: kEff, cophenetic: null };
  }

  const mode = linkageMode === "single" || linkageMode === "complete" ? linkageMode : "average";
  const manhattan = metric === "manhattan";
  const p = X[0].length;
  const nPairs = (n * (n - 1)) / 2;
  let D;
  try {
    D = new Float64Array(nPairs);
  } catch (e) {
    return {
      tooLarge: true,
      message: hierarchicalLimitMessage(n),
      merges: [],
      labels: [],
      kUsed: kEff,
      cophenetic: null
    };
  }

  function at(i, j) {
    if (i > j) {
      const t = i;
      i = j;
      j = t;
    }
    return (i * (2 * n - i - 1)) / 2 + (j - i - 1);
  }

  function pointDist(i, j) {
    const a = X[i];
    const b = X[j];
    if (manhattan) {
      let v = 0;
      for (let f = 0; f < p; f++) v += Math.abs(a[f] - b[f]);
      return v;
    }
    let s = 0;
    for (let f = 0; f < p; f++) {
      const t = a[f] - b[f];
      s += t * t;
    }
    return Math.sqrt(s);
  }

  let lastYield = Date.now();
  async function yieldUi() {
    await new Promise((resolve) => setTimeout(resolve, 0));
    lastYield = Date.now();
  }

  for (let i = 0; i < n; i++) {
    const base = (i * (2 * n - i - 1)) / 2 - i - 1;
    const Xi = X[i];
    for (let j = i + 1; j < n; j++) {
      const Xj = X[j];
      let v = 0;
      if (manhattan) {
        for (let f = 0; f < p; f++) v += Math.abs(Xi[f] - Xj[f]);
      } else {
        let s = 0;
        for (let f = 0; f < p; f++) {
          const t = Xi[f] - Xj[f];
          s += t * t;
        }
        v = Math.sqrt(s);
      }
      D[base + j] = v;
    }
    if ((i & 15) === 15 && Date.now() - lastYield > 30) await yieldUi();
  }

  const activeList = new Int32Array(n);
  const posInList = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    activeList[i] = i;
    posInList[i] = i;
  }
  let activeCount = n;
  const size = new Uint32Array(n);
  size.fill(1);
  const pointSlot = new Int32Array(n);
  const nodeId = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    pointSlot[i] = i;
    nodeId[i] = i;
  }

  function deactivate(slot) {
    const idx = posInList[slot];
    const last = activeList[activeCount - 1];
    activeList[idx] = last;
    posInList[last] = idx;
    posInList[slot] = -1;
    activeCount--;
  }

  const merges = [];
  let nextId = n;
  // Same ceiling as before: cophenetic walks every pair once, which is fine
  // up to a couple of thousand cases and not worth the extra pass above that.
  const doCoph = n >= 3 && n <= 2000;
  let cN = 0, cSx = 0, cSy = 0, cSxx = 0, cSyy = 0, cSxy = 0;

  function mergeSlots(keep, drop) {
    const height = D[at(keep, drop)];
    const sk = size[keep];
    const sd = size[drop];
    merges.push({
      step: merges.length + 1,
      n1: sk,
      n2: sd,
      nMerged: sk + sd,
      height,
      left: nodeId[keep],
      right: nodeId[drop]
    });
    if (doCoph) {
      const A = [];
      const B = [];
      for (let t = 0; t < n; t++) {
        if (pointSlot[t] === keep) A.push(t);
        else if (pointSlot[t] === drop) B.push(t);
      }
      for (let a = 0; a < A.length; a++) {
        const ia = A[a];
        for (let b = 0; b < B.length; b++) {
          const d0 = pointDist(ia, B[b]);
          cN++;
          cSx += d0;
          cSy += height;
          cSxx += d0 * d0;
          cSyy += height * height;
          cSxy += d0 * height;
        }
      }
    }
    for (let t = 0; t < activeCount; t++) {
      const k = activeList[t];
      if (k === keep || k === drop) continue;
      const dik = D[at(keep, k)];
      const djk = D[at(drop, k)];
      let nd;
      if (mode === "single") nd = dik < djk ? dik : djk;
      else if (mode === "complete") nd = dik > djk ? dik : djk;
      else nd = (sk * dik + sd * djk) / (sk + sd);
      D[at(keep, k)] = nd;
    }
    size[keep] = sk + sd;
    nodeId[keep] = nextId++;
    if (doCoph) {
      for (let t = 0; t < n; t++) if (pointSlot[t] === drop) pointSlot[t] = keep;
    }
    deactivate(drop);
  }

  function nearest(slot, prefer) {
    let bestJ = -1;
    let bestD = Infinity;
    for (let t = 0; t < activeCount; t++) {
      const j = activeList[t];
      if (j === slot) continue;
      const d = D[at(slot, j)];
      if (d < bestD) {
        bestD = d;
        bestJ = j;
      }
    }
    if (prefer >= 0 && prefer !== slot && posInList[prefer] >= 0) {
      const pd = D[at(slot, prefer)];
      if (pd <= bestD) return prefer;
    }
    return bestJ;
  }

  function closestPair() {
    let bi = -1;
    let bj = -1;
    let best = Infinity;
    for (let a = 0; a < activeCount; a++) {
      const i = activeList[a];
      for (let b = a + 1; b < activeCount; b++) {
        const j = activeList[b];
        const d = D[at(i, j)];
        if (d < best) {
          best = d;
          bi = i;
          bj = j;
        }
      }
    }
    return { i: bi, j: bj };
  }

  const chain = [];
  const inChain = new Uint8Array(n);
  function pushChain(s) {
    chain.push(s);
    inChain[s] = 1;
  }
  function popChain() {
    const s = chain.pop();
    inChain[s] = 0;
    return s;
  }
  function clearChain() {
    while (chain.length) popChain();
  }

  let guard = 0;
  while (activeCount > 1 && guard < n * n) {
    guard++;
    if (!chain.length) pushChain(activeList[0]);
    const a = chain[chain.length - 1];
    if (posInList[a] < 0) {
      popChain();
      continue;
    }
    const prefer = chain.length >= 2 ? chain[chain.length - 2] : -1;
    const b = nearest(a, prefer);
    if (b < 0) break;
    if (prefer >= 0 && b === prefer) {
      popChain();
      popChain();
      mergeSlots(prefer, a);
    } else if (inChain[b] || chain.length > activeCount) {
      clearChain();
      const pair = closestPair();
      if (pair.i < 0) break;
      mergeSlots(pair.i, pair.j);
    } else {
      pushChain(b);
    }
    if ((guard & 63) === 0 && Date.now() - lastYield > 30) await yieldUi();
  }

  // The chain merges reciprocal neighbours as it finds them, so disjoint
  // branches are not recorded in global height order. The results view treats
  // merges[i] as the step that leaves n-i-1 clusters, so replay the tree in
  // that order and cut it there for the labels.
  const ordered = orderMergesForCut(merges, n);
  const labelsAtK = labelsFromTree(ordered, n, kEff);

  let cophenetic = null;
  if (doCoph && cN > 1) {
    const covXY = cSxy - (cSx * cSy) / cN;
    const varX = cSxx - (cSx * cSx) / cN;
    const varY = cSyy - (cSy * cSy) / cN;
    if (varX > 1e-12 && varY > 1e-12) cophenetic = covXY / Math.sqrt(varX * varY);
  }

  return { merges: ordered, labels: labelsAtK, kUsed: kEff, cophenetic };
}

/** Replay a merge tree so each step is the lowest join whose children exist. */
function orderMergesForCut(merges, n) {
  const mCount = merges.length;
  if (mCount < 2) return merges;
  const pending = new Uint16Array(mCount);
  const deps = Array.from({ length: mCount }, () => []);
  for (let i = 0; i < mCount; i++) {
    const m = merges[i];
    if (m.left >= n) {
      const li = m.left - n;
      if (li < 0 || li >= mCount) return merges;
      pending[i]++;
      deps[li].push(i);
    }
    if (m.right >= n) {
      const ri = m.right - n;
      if (ri < 0 || ri >= mCount) return merges;
      pending[i]++;
      deps[ri].push(i);
    }
  }
  const ready = [];
  for (let i = 0; i < mCount; i++) if (pending[i] === 0) ready.push(i);
  const order = [];
  while (ready.length) {
    let best = 0;
    let bestH = merges[ready[0]].height;
    for (let t = 1; t < ready.length; t++) {
      const h = merges[ready[t]].height;
      if (h < bestH || (h === bestH && ready[t] < ready[best])) {
        best = t;
        bestH = h;
      }
    }
    const i = ready[best];
    ready.splice(best, 1);
    order.push(i);
    const dlist = deps[i];
    for (let t = 0; t < dlist.length; t++) {
      const d = dlist[t];
      pending[d]--;
      if (pending[d] === 0) ready.push(d);
    }
  }
  if (order.length !== mCount) return merges;
  const idMap = new Int32Array(n + mCount);
  for (let i = 0; i < n; i++) idMap[i] = i;
  const out = new Array(mCount);
  for (let newIndex = 0; newIndex < mCount; newIndex++) {
    const oldIndex = order[newIndex];
    const m = merges[oldIndex];
    out[newIndex] = {
      step: newIndex + 1,
      n1: m.n1,
      n2: m.n2,
      nMerged: m.nMerged,
      height: m.height,
      left: idMap[m.left],
      right: idMap[m.right]
    };
    idMap[n + oldIndex] = n + newIndex;
  }
  return out;
}

/** Clusters at k by undoing the highest joins from the root. */
function labelsFromTree(merges, n, k) {
  if (!n) return [];
  if (k >= n || !merges.length) return Array.from({ length: n }, (_, i) => i);
  if (k <= 1) return Array(n).fill(0);
  const root = n + merges.length - 1;
  const group = [root];
  const expand = Math.min(k - 1, merges.length);
  for (let s = 0; s < expand; s++) {
    let best = -1;
    let bestH = -Infinity;
    for (let i = 0; i < group.length; i++) {
      const id = group[i];
      if (id < n) continue;
      const h = merges[id - n].height;
      if (h > bestH) {
        bestH = h;
        best = i;
      }
    }
    if (best < 0) break;
    const m = merges[group[best] - n];
    group.splice(best, 1, m.left, m.right);
  }
  const labels = new Array(n);
  for (let g = 0; g < group.length; g++) {
    const stack = [group[g]];
    while (stack.length) {
      const id = stack.pop();
      if (id < n) labels[id] = g;
      else {
        const m = merges[id - n];
        if (!m) continue;
        stack.push(m.left);
        stack.push(m.right);
      }
    }
  }
  for (let i = 0; i < n; i++) if (labels[i] == null) labels[i] = 0;
  return labels;
}

function kmeans(Z, k, maxIter, metric, randomFn, initMode) {
  const n = Z && Z.length;
  if (!n || !Z[0] || !Z[0].length) {
    return {
      labels: [],
      wcss: null,
      iterations: 0,
      kUsed: 0,
      sizes: [],
      distanceMetric: metric === "manhattan" ? "manhattan" : "euclidean",
      centroids: [],
      history: { reassigned: [], wcss: [], centroidSnapshots: [] }
    };
  }
  const p = Z[0].length;
  const manhattan = metric === "manhattan";
  const random = typeof randomFn === "function" ? randomFn : Math.random;
  const kNum = Number(k);
  const kEff = Math.min(Math.max(2, isFinite(kNum) ? kNum : 2), n);
  function drawIndex() {
    const raw = Number(random());
    if (!isFinite(raw)) return 0;
    const idx = Math.floor(raw * n);
    if (idx <= 0) return 0;
    return idx >= n ? n - 1 : idx;
  }
  // "kpp" forces k-means++. "random" forces distinct random seeds.
  // Omitted: a supplied rng still uses k-means++ (the k = 2…10 curve).
  // The reported solution keeps the historical unseeded random start when no rng and no init are passed.
  const plus = initMode === "kpp" || (initMode !== "random" && typeof randomFn === "function");
  const centroids = [];
  if (plus) {
    centroids.push(Z[drawIndex()].slice());
    while (centroids.length < kEff) {
      const weights = Z.map((row) => {
        let best = Infinity;
        for (let c = 0; c < centroids.length; c++) best = Math.min(best, squaredEuclidean(row, centroids[c]));
        return best;
      });
      let sum = 0;
      for (let i = 0; i < weights.length; i++) sum += weights[i];
      let ticket = random() * (sum || 1);
      let pick = 0;
      for (let i = 0; i < weights.length; i++) {
        ticket -= weights[i];
        if (ticket <= 0) { pick = i; break; }
      }
      centroids.push((Z[pick] || Z[0]).slice());
    }
  } else {
    const used = new Set();
    let spins = 0;
    while (centroids.length < kEff && spins < n * 8) {
      spins++;
      const idx = drawIndex();
      if (used.has(idx)) continue;
      used.add(idx);
      centroids.push(Z[idx].slice());
    }
    for (let i = 0; i < n && centroids.length < kEff; i++) {
      if (used.has(i)) continue;
      used.add(i);
      centroids.push(Z[i].slice());
    }
  }
  let labels = Array(n).fill(0);
  let it = 0;
  let changed = true;
  const currentWcss = () => {
    let w = 0;
    for (let i = 0; i < n; i++) {
      const c = labels[i];
      if (manhattan) {
        for (let f = 0; f < p; f++) w += Math.abs(Z[i][f] - centroids[c][f]);
      } else {
        for (let f = 0; f < p; f++) {
          const t = Z[i][f] - centroids[c][f];
          w += t * t;
        }
      }
    }
    return w;
  };
  // Per-iteration trace for the convergence chart and the map's center trails.
  // centroidSnapshots[0] holds the random initial seeds; one snapshot follows
  // each update step. Size stays tiny: iterations x k x p numbers.
  const history = {
    reassigned: [],
    wcss: [],
    centroidSnapshots: [centroids.map((row) => row.slice())]
  };
  for (; it < maxIter && changed; it++) {
    changed = false;
    let moved = 0;
    for (let i = 0; i < n; i++) {
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < kEff; c++) {
        let d = 0;
        if (manhattan) {
          for (let f = 0; f < p; f++) d += Math.abs(Z[i][f] - centroids[c][f]);
        } else {
          let s = 0;
          for (let f = 0; f < p; f++) {
            const t = Z[i][f] - centroids[c][f];
            s += t * t;
          }
          d = s;
        }
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      if (labels[i] !== best) {
        labels[i] = best;
        changed = true;
        moved++;
      }
    }
    const sums = Array.from({ length: kEff }, () => Array(p).fill(0));
    const counts = Array(kEff).fill(0);
    for (let i = 0; i < n; i++) {
      const c = labels[i];
      counts[c]++;
      for (let f = 0; f < p; f++) sums[c][f] += Z[i][f];
    }
    for (let c = 0; c < kEff; c++) {
      if (counts[c] === 0) continue;
      for (let f = 0; f < p; f++) centroids[c][f] = sums[c][f] / counts[c];
    }
    history.reassigned.push(moved);
    history.wcss.push(currentWcss());
    history.centroidSnapshots.push(centroids.map((row) => row.slice()));
  }
  const wcss = currentWcss();
  const sizes = Array(kEff).fill(0);
  labels.forEach((c) => { sizes[c]++; });
  return {
    labels,
    wcss,
    iterations: it,
    kUsed: kEff,
    sizes,
    distanceMetric: manhattan ? "manhattan" : "euclidean",
    centroids: centroids.map((row) => row.slice()),
    history
  };
}

function squaredEuclidean(a, b) {
  let s = 0;
  for (let j = 0; j < a.length; j++) {
    const t = a[j] - b[j];
    s += t * t;
  }
  return s;
}

/**
 * TSS / WCSS / BSS decomposition (squared Euclidean on the analysis matrix)
 * plus cluster mean vectors — works for any labelling (K-means or tree cut).
 */
function varianceDecomposition(workX, labels, k) {
  const n = workX.length;
  if (!n || k < 1) return null;
  const p = workX[0].length;
  const mean = columnMeans(workX);
  let tss = 0;
  for (let i = 0; i < n; i++) tss += squaredEuclidean(workX[i], mean);
  const sums = Array.from({ length: k }, () => Array(p).fill(0));
  const counts = Array(k).fill(0);
  for (let i = 0; i < n; i++) {
    const c = labels[i];
    if (c < 0 || c >= k) continue;
    counts[c]++;
    for (let j = 0; j < p; j++) sums[c][j] += workX[i][j];
  }
  const centers = sums.map((row, c) => row.map((v) => (counts[c] ? v / counts[c] : 0)));
  let wcss = 0;
  for (let i = 0; i < n; i++) {
    const c = labels[i];
    if (c < 0 || c >= k) continue;
    wcss += squaredEuclidean(workX[i], centers[c]);
  }
  const bss = Math.max(0, tss - wcss);
  return {
    totalSS: tss,
    withinSS: wcss,
    betweenSS: bss,
    explainedVariance: tss > 1e-12 ? bss / tss : null,
    centers,
    counts
  };
}

/** Average silhouette (O(n²)); skipped above maxN cases to keep the task pane responsive. */
function computeSilhouette(workX, labels, k, metric, maxN) {
  const n = workX.length;
  if (n < 3 || k < 2 || n > (maxN || 1500)) return null;
  const dist = distMatrix(workX, metric);
  const counts = Array(k).fill(0);
  labels.forEach((c) => { if (c >= 0 && c < k) counts[c]++; });
  const sumPer = Array(k).fill(0);
  const cntPer = Array(k).fill(0);
  const values = Array(n).fill(null);
  let total = 0;
  let m = 0;
  for (let i = 0; i < n; i++) {
    const ci = labels[i];
    if (ci < 0 || ci >= k) continue;
    if (counts[ci] <= 1) {
      cntPer[ci]++;
      m++;
      continue;
    }
    const sumsB = Array(k).fill(0);
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const cj = labels[j];
      if (cj < 0 || cj >= k) continue;
      sumsB[cj] += dist[i][j];
    }
    const a = sumsB[ci] / (counts[ci] - 1);
    let b = Infinity;
    for (let c = 0; c < k; c++) {
      if (c === ci || !counts[c]) continue;
      b = Math.min(b, sumsB[c] / counts[c]);
    }
    if (!isFinite(b)) continue;
    const s = Math.max(a, b) > 1e-12 ? (b - a) / Math.max(a, b) : 0;
    sumPer[ci] += s;
    cntPer[ci]++;
    total += s;
    m++;
    values[i] = s;
  }
  if (!m) return null;
  return {
    average: total / m,
    perCluster: sumPer.map((s, c) => (cntPer[c] ? s / cntPer[c] : null)),
    values
  };
}

/** Pairwise distances between cluster centers, using the analysis metric. */
function centroidDistanceMatrix(centers, metric) {
  if (!centers || !centers.length) return [];
  const k = centers.length;
  const manhattan = metric === "manhattan";
  const D = Array.from({ length: k }, () => Array(k).fill(0));
  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) {
      let v = 0;
      if (manhattan) {
        for (let f = 0; f < centers[i].length; f++) v += Math.abs(centers[i][f] - centers[j][f]);
      } else {
        v = Math.sqrt(squaredEuclidean(centers[i], centers[j]));
      }
      D[i][j] = v;
      D[j][i] = v;
    }
  }
  return D;
}

/**
 * Top-2 principal components of the analysis matrix (power iteration with deflation).
 * Used by the cluster map for the auto PCA projection.
 */
function pcaTop2(X) {
  const n = X.length;
  if (!n) return null;
  const p = X[0].length;
  if (p < 2) return null;
  const means = columnMeans(X);
  const Xc = X.map((r) => r.map((v, j) => v - means[j]));
  const C = Array.from({ length: p }, () => Array(p).fill(0));
  for (let i = 0; i < n; i++) {
    for (let a = 0; a < p; a++) {
      const xa = Xc[i][a];
      for (let b = a; b < p; b++) C[a][b] += xa * Xc[i][b];
    }
  }
  for (let a = 0; a < p; a++) {
    for (let b = a; b < p; b++) {
      const v = C[a][b] / Math.max(1, n - 1);
      C[a][b] = v;
      C[b][a] = v;
    }
  }
  const totalVar = C.reduce((s, row, i) => s + row[i], 0);
  function powerIter(M) {
    let v = Array.from({ length: p }, () => Math.random() - 0.5);
    let lambda = 0;
    for (let it = 0; it < 200; it++) {
      const w = Array(p).fill(0);
      for (let a = 0; a < p; a++) {
        let s = 0;
        for (let b = 0; b < p; b++) s += M[a][b] * v[b];
        w[a] = s;
      }
      const norm = Math.sqrt(w.reduce((s, x) => s + x * x, 0)) || 1;
      const nv = w.map((x) => x / norm);
      const diff = nv.reduce((s, x, i) => s + Math.abs(x - v[i]), 0);
      v = nv;
      lambda = norm;
      if (diff < 1e-10) break;
    }
    return { vec: v, val: lambda };
  }
  const e1 = powerIter(C);
  const C2 = C.map((row, a) => row.map((val, b) => val - e1.val * e1.vec[a] * e1.vec[b]));
  const e2 = powerIter(C2);
  let e3 = null;
  if (p >= 3) {
    const C3 = C2.map((row, a) => row.map((val, b) => val - e2.val * e2.vec[a] * e2.vec[b]));
    e3 = powerIter(C3);
  }
  const scores = Xc.map((r) => {
    let s1 = 0;
    let s2 = 0;
    let s3 = 0;
    for (let j = 0; j < p; j++) {
      s1 += r[j] * e1.vec[j];
      s2 += r[j] * e2.vec[j];
      if (e3) s3 += r[j] * e3.vec[j];
    }
    return e3 ? [s1, s2, s3] : [s1, s2];
  });
  const explained = totalVar > 1e-12
    ? [e1.val / totalVar, e2.val / totalVar].concat(e3 ? [e3.val / totalVar] : [])
    : null;
  return {
    scores,
    explained,
    // Basis for projecting other points (e.g. centroid trails) into PC space.
    means,
    v1: e1.vec,
    v2: e2.vec,
    v3: e3 ? e3.vec : null
  };
}

/** Mean of the raw (unstandardised) variables per cluster — for the raw-means profile toggle. */
function computeRawProfileSeries(X, labels, kUsed, p) {
  if (!X.length || !p || kUsed < 1) return [];
  const n = X.length;
  const sums = Array.from({ length: kUsed }, () => Array(p).fill(0));
  const counts = Array(kUsed).fill(0);
  for (let i = 0; i < n; i++) {
    const c = labels[i];
    if (c < 0 || c >= kUsed) continue;
    counts[c]++;
    for (let j = 0; j < p; j++) sums[c][j] += X[i][j];
  }
  const series = [];
  for (let c = 0; c < kUsed; c++) {
    const cnt = counts[c];
    const data = [];
    for (let j = 0; j < p; j++) data.push(cnt > 0 ? sums[c][j] / cnt : null);
    series.push({ name: `Cluster ${c + 1}`, data });
  }
  return series;
}

/** Mean z-score profile per K-means cluster (column-wise z on full X; comparable across variables). */
function computeKmeansProfileSeries(X, labels, kUsed, p) {
  if (!X.length || !p || kUsed < 1) return [];
  const { Z } = standardise(X);
  const n = X.length;
  const sums = Array.from({ length: kUsed }, () => Array(p).fill(0));
  const counts = Array(kUsed).fill(0);
  for (let i = 0; i < n; i++) {
    const c = labels[i];
    if (c < 0 || c >= kUsed) continue;
    counts[c]++;
    for (let j = 0; j < p; j++) sums[c][j] += Z[i][j];
  }
  const series = [];
  for (let c = 0; c < kUsed; c++) {
    const cnt = counts[c];
    const data = [];
    for (let j = 0; j < p; j++) {
      data.push(cnt > 0 ? sums[c][j] / cnt : null);
    }
    series.push({ name: `Cluster ${c + 1}`, data });
  }
  return series;
}

function extractNumericMatrix(headers, rows, spec) {
  if (!Array.isArray(headers) || !Array.isArray(rows)) {
    return { names: [], X: [], missingRows: 0, excludedRows: 0, p: 0, indices: [], excelRows: [] };
  }
  const an = clusterCfg().analysis || {};
  const th = an.numericColumnThreshold != null ? Number(an.numericColumnThreshold) : 0.8;
  const numericFlags = headers.map((_, j) => {
    let num = 0;
    let nm = 0;
    rows.forEach((r) => {
      if (!Array.isArray(r)) return;
      const v = r[j];
      if (v === null || v === undefined || v === "") return;
      nm++;
      if (isFinite(parseNum(v))) num++;
    });
    return nm > 0 && num / nm >= th;
  });
  let indices = numericFlags.map((ok, j) => (ok ? j : -1)).filter((j) => j >= 0);
  const sel = spec && spec.selectedVariableIndices;
  if (Array.isArray(sel) && sel.length > 0) {
    const want = new Set(
      sel.map((x) => Number(x)).filter((i) => Number.isInteger(i) && i >= 0 && i < headers.length)
    );
    indices = indices.filter((j) => want.has(j));
  }
  const names = indices.map((j) => String(headers[j] || `V${j + 1}`));
  const X = [];
  const excelRows = [];
  let missingRows = 0;
  let excludedRows = 0;
  const exclude = new Set(
    (spec && Array.isArray(spec.excludeExcelRows) ? spec.excludeExcelRows : [])
      .map((x) => Number(x))
      .filter((i) => i > 0)
  );
  const origin = rangeStartRow(spec && spec.rangeAddress);
  rows.forEach((r, idx) => {
    const excelRow = origin + 1 + idx;
    if (!Array.isArray(r)) {
      missingRows++;
      return;
    }
    if (exclude.has(excelRow)) {
      excludedRows++;
      return;
    }
    const vals = indices.map((j) => parseNum(r[j]));
    if (vals.some((v) => !isFinite(v))) {
      missingRows++;
      return;
    }
    X.push(vals);
    excelRows.push(excelRow);
  });
  return { names, X, missingRows, excludedRows, p: names.length, indices, excelRows };
}

function scaleMatrix(X, mode) {
  const n = X.length;
  const p = X[0].length;
  const mean = columnMeans(X);
  const sd = columnSds(X, mean);
  const min = Array(p).fill(Infinity);
  const max = Array(p).fill(-Infinity);
  const cols = Array.from({ length: p }, () => Array(n));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < p; j++) {
      const v = X[i][j];
      cols[j][i] = v;
      if (v < min[j]) min[j] = v;
      if (v > max[j]) max[j] = v;
    }
  }
  function quantile(arr, q) {
    const s = arr.slice().sort((a, b) => a - b);
    if (!s.length) return 0;
    const pos = (s.length - 1) * q;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    if (lo === hi) return s[lo];
    return s[lo] * (hi - pos) + s[hi] * (pos - lo);
  }
  const q1 = cols.map((c) => quantile(c, 0.25));
  const median = cols.map((c) => quantile(c, 0.5));
  const q3 = cols.map((c) => quantile(c, 0.75));
  const iqr = q1.map((a, j) => q3[j] - a);
  const Z = X.map((row) => row.map((v, j) => {
    if (mode === "raw") return v;
    if (mode === "minmax") {
      const span = max[j] - min[j];
      return span > 1e-12 ? (v - min[j]) / span : 0;
    }
    if (mode === "robust") return iqr[j] > 1e-12 ? (v - median[j]) / iqr[j] : 0;
    return sd[j] > 1e-12 ? (v - mean[j]) / sd[j] : 0;
  }));
  return { Z, mean, sd, min, max, median, q1, q3, iqr };
}

function pointDistance(a, b, metric) {
  if (metric === "manhattan") {
    let v = 0;
    for (let j = 0; j < a.length; j++) v += Math.abs(a[j] - b[j]);
    return v;
  }
  return Math.sqrt(squaredEuclidean(a, b));
}

function calinskiHarabasz(dec, n, k) {
  if (!dec || k < 2 || n <= k) return null;
  const w = dec.withinSS;
  const b = dec.betweenSS;
  if (!(w > 1e-12) || b == null) return null;
  return (b / (k - 1)) / (w / (n - k));
}

function daviesBouldin(workX, labels, dec, metric) {
  if (!dec || !dec.centers || !dec.centers.length) return null;
  const k = dec.centers.length;
  const counts = dec.counts || [];
  const scatter = Array(k).fill(0);
  for (let i = 0; i < workX.length; i++) {
    const c = labels[i];
    if (c < 0 || c >= k || !counts[c]) continue;
    scatter[c] += pointDistance(workX[i], dec.centers[c], metric);
  }
  for (let c = 0; c < k; c++) scatter[c] = counts[c] ? scatter[c] / counts[c] : 0;
  let sum = 0;
  let used = 0;
  for (let i = 0; i < k; i++) {
    if (!counts[i]) continue;
    let worst = 0;
    for (let j = 0; j < k; j++) {
      if (i === j || !counts[j]) continue;
      const dij = pointDistance(dec.centers[i], dec.centers[j], metric);
      if (dij < 1e-12) return null;
      worst = Math.max(worst, (scatter[i] + scatter[j]) / dij);
    }
    sum += worst;
    used++;
  }
  return used ? sum / used : null;
}

function featureSeparation(X, labels, k) {
  const n = X.length;
  if (!n || !X[0] || k < 2) return [];
  const p = X[0].length;
  const grand = columnMeans(X);
  const counts = Array(k).fill(0);
  const sums = Array.from({ length: k }, () => Array(p).fill(0));
  for (let i = 0; i < n; i++) {
    const c = labels[i];
    if (c < 0 || c >= k) continue;
    counts[c]++;
    for (let j = 0; j < p; j++) sums[c][j] += X[i][j];
  }
  const means = sums.map((row, c) => row.map((v, j) => (counts[c] ? v / counts[c] : grand[j])));
  const out = [];
  for (let j = 0; j < p; j++) {
    let ssb = 0;
    let ssw = 0;
    for (let c = 0; c < k; c++) {
      if (!counts[c]) continue;
      const d = means[c][j] - grand[j];
      ssb += counts[c] * d * d;
    }
    for (let i = 0; i < n; i++) {
      const c = labels[i];
      if (c < 0 || c >= k || !counts[c]) continue;
      const d = X[i][j] - means[c][j];
      ssw += d * d;
    }
    const sst = ssb + ssw;
    const dfb = k - 1;
    const dfw = Math.max(1, n - k);
    const msw = ssw / dfw;
    const F = msw > 1e-12 ? (ssb / dfb) / msw : (ssb > 1e-12 ? 1e6 : null);
    out.push({ f: F, eta2: sst > 1e-12 ? ssb / sst : 0 });
  }
  return out;
}

function varianceRatio(X) {
  if (!X.length || !X[0]) return { variances: [], ratio: 1 };
  const means = columnMeans(X);
  const sds = columnSds(X, means);
  const variances = sds.map((s) => s * s);
  const pos = variances.filter((v) => v > 1e-12);
  if (pos.length < 2) return { variances, ratio: 1 };
  let hi = pos[0];
  let lo = pos[0];
  for (let i = 1; i < pos.length; i++) {
    if (pos[i] > hi) hi = pos[i];
    if (pos[i] < lo) lo = pos[i];
  }
  return { variances, ratio: hi / lo };
}

function invertMatrix(M) {
  const n = M.length;
  if (!n || n > 16) return null;
  const A = M.map((row, i) => row.map((v) => v).concat(Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))));
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(A[r][col]) > Math.abs(A[pivot][col])) pivot = r;
    if (Math.abs(A[pivot][col]) < 1e-10) return null;
    if (pivot !== col) {
      const tmp = A[pivot];
      A[pivot] = A[col];
      A[col] = tmp;
    }
    const div = A[col][col];
    for (let j = 0; j < 2 * n; j++) A[col][j] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = A[r][col];
      for (let j = 0; j < 2 * n; j++) A[r][j] -= f * A[col][j];
    }
  }
  return A.map((row) => row.slice(n));
}

function covarianceMatrix(X) {
  const n = X.length;
  const p = X[0].length;
  const mean = columnMeans(X);
  const C = Array.from({ length: p }, () => Array(p).fill(0));
  for (let i = 0; i < n; i++) {
    for (let a = 0; a < p; a++) {
      const da = X[i][a] - mean[a];
      for (let b = a; b < p; b++) C[a][b] += da * (X[i][b] - mean[b]);
    }
  }
  for (let a = 0; a < p; a++) {
    for (let b = a; b < p; b++) {
      const v = C[a][b] / Math.max(1, n - 1);
      C[a][b] = v;
      C[b][a] = v;
    }
  }
  return C;
}

function distancesToOwnCenter(workX, labels, centers, metric) {
  return workX.map((row, i) => {
    const c = labels[i];
    if (c < 0 || !centers[c]) return null;
    return pointDistance(row, centers[c], metric);
  });
}

let lastAssignmentExport = null;

function seededRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function selectionCurve(workX, metric, method, merges, initMode) {
  const n = workX.length;
  const kMax = Math.min(10, n - 1);
  if (n < 3 || kMax < 2) return [];
  const curve = [];
  for (let k = 2; k <= kMax; k++) {
    let labels = null;
    let dec = null;
    if (method === "hierarchical" && merges && merges.length) {
      labels = labelsFromTree(merges, n, k);
      dec = varianceDecomposition(workX, labels, k);
    } else if (n <= 8000) {
      const fit = kmeans(workX, k, 30, metric, seededRandom(1000 + k * 17), initMode || undefined);
      labels = fit.labels;
      dec = varianceDecomposition(workX, labels, fit.kUsed);
    }
    const usedK = labels ? labels.reduce((m, c) => Math.max(m, c + 1), 0) : k;
    let sizes = null;
    let minSize = null;
    if (labels) {
      sizes = Array(usedK).fill(0);
      labels.forEach((c) => { if (c >= 0 && c < usedK) sizes[c]++; });
      minSize = sizes.length ? Math.min.apply(null, sizes) : null;
    }
    let sil = null;
    if (n <= 400 && labels) {
      const s = computeSilhouette(workX, labels, usedK, metric, 400);
      sil = s ? s.average : null;
    }
    curve.push({
      k,
      wcss: dec ? dec.withinSS : null,
      silhouette: sil,
      calinskiHarabasz: calinskiHarabasz(dec, n, k),
      daviesBouldin: labels && dec ? daviesBouldin(workX, labels, dec, metric) : null,
      sizes,
      minSize,
      fit: "curve"
    });
    if ((k % 2) === 0) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return curve;
}

async function buildClusterBundleBody(headers, rows, spec) {
  spec = Object.assign({}, spec || {});
  spec.rangeAddress = spec.rangeAddress || clusterRangeAddress || "";
  const kReq = spec && isFinite(spec.k) ? Number(spec.k) : 3;
  const scaling = normalizeScaling(spec, spec.standardize !== false);
  const standardize = scaling !== "raw";
  const init = spec && (spec.init === "kpp" || spec.init === "random") ? spec.init : null;
  const seedNum = Number(spec && spec.seed);
  const seed = init ? (isFinite(seedNum) ? Math.round(seedNum) : 20261207) : null;
  const linkage = (spec && spec.linkage) || "average";
  const cm = spec && spec.clusterMethod;
  const lockedMethod = clusterLockedMethod();
  const clusterMethod = lockedMethod || (cm === "hierarchical" ? "hierarchical" : "kmeans");
  const an = clusterCfg().analysis || {};
  const distRaw = (spec && spec.distance) || an.distance || "euclidean";
  const metric = distRaw === "manhattan" ? "manhattan" : "euclidean";
  const poolSpec = Object.assign({}, spec, {
    selectedVariableIndices: (Array.isArray(spec.variablePoolIndices) && spec.variablePoolIndices.length)
      ? spec.variablePoolIndices
      : spec.selectedVariableIndices
  });
  const pool = extractNumericMatrix(headers, rows, poolSpec);
  let include = Array.isArray(spec.selectedVariableIndices) && spec.selectedVariableIndices.length
    ? spec.selectedVariableIndices.map((x) => Number(x))
    : pool.indices.slice();
  include = include.filter((idx) => pool.indices.indexOf(idx) >= 0);
  if (!include.length) include = pool.indices.slice();
  const includePos = include.map((idx) => pool.indices.indexOf(idx)).filter((pos) => pos >= 0);
  const names = includePos.map((j) => pool.names[j]);
  const X = pool.X.map((row) => includePos.map((j) => row[j]));
  const missingRows = pool.missingRows;
  const excludedRows = pool.excludedRows || 0;
  const excelRows = pool.excelRows;
  const p = names.length;
  const n = X.length;

  if (!n || p < 1) {
    return {
      summary: {
        variableCount: p,
        caseCount: n,
        missingRows,
        k: kReq,
        standardize,
        linkage,
        clusterMethod,
        lockedMethod,
        distanceMeasure: metric,
        variableLabels: names,
        scaling,
        excludedOutliers: excludedRows,
        verdict: "Insufficient numeric data",
        correlationMatrix: []
      },
      kmeans: null,
      hierarchical: null,
      rawData: { columns: [], rows: [], totalCases: 0, displayedCases: 0 }
    };
  }

  const lim = clusterCfg().limits || {};
  const maxKmIter = lim.maxKmeansIterations != null ? Number(lim.maxKmeansIterations) : 100;
  const maxAssign = lim.maxAssignmentRowsDisplay != null ? Number(lim.maxAssignmentRowsDisplay) : 500;
  const maxRaw = lim.maxRawDataRows != null ? Number(lim.maxRawDataRows) : 500;
  const maxMergeRows = lim.maxHierarchicalMergeRowsDisplay != null ? Number(lim.maxHierarchicalMergeRowsDisplay) : 40;

  const scaled = scaleMatrix(X, scaling);
  const workX = scaled.Z;
  // Locked single-method modules only compute their own method.
  const runKm = !lockedMethod || lockedMethod === "kmeans";
  const runHi = !lockedMethod || lockedMethod === "hierarchical";
  const km = runKm ? kmeans(workX, kReq, maxKmIter, metric, seed == null ? null : seededRandom(seed), init) : null;
  const hiRaw = runHi ? await hierarchicalCluster(workX, linkage, kReq, metric) : null;
  const hiNote = hiRaw && hiRaw.tooLarge ? hiRaw.message : null;
  const hi = hiRaw && !hiRaw.tooLarge ? hiRaw : null;

  const maxShow = Math.min(maxAssign, n);
  const kmRows = [];
  if (km) {
    for (let i = 0; i < maxShow; i++) {
      kmRows.push({ Case: i + 1, Cluster: km.labels[i] + 1 });
    }
  }
  const hiRows = [];
  if (hi) {
    for (let i = 0; i < maxShow; i++) {
      hiRows.push({ Case: i + 1, Cluster: hi.labels[i] + 1 });
    }
  }

  let hiK = 0;
  if (hi && hi.labels.length) {
    let maxLabel = -1;
    for (let i = 0; i < hi.labels.length; i++) {
      const c = hi.labels[i];
      if (c > maxLabel) maxLabel = c;
    }
    hiK = maxLabel + 1;
    if (!isFinite(hiK) || hiK < 0) hiK = 0;
    if (hiK > hi.labels.length) hiK = hi.labels.length;
  }
  const hiSizes = Array(hiK).fill(0);
  if (hi) hi.labels.forEach((c) => { if (c >= 0 && c < hiK) hiSizes[c]++; });

  const mergeShow = hi ? hi.merges.slice(-Math.min(maxMergeRows, hi.merges.length)) : [];

  const hiProfileSeries = hi ? computeKmeansProfileSeries(X, hi.labels, hiK, p) : [];

  const maxSilhouetteN = lim.maxSilhouetteCases != null ? Number(lim.maxSilhouetteCases) : 1500;
  const kmDecomp = km ? varianceDecomposition(workX, km.labels, km.kUsed) : null;
  const hiDecomp = hi ? varianceDecomposition(workX, hi.labels, hiK) : null;
  let kmSil = null;
  let hiSil = null;
  try {
    kmSil = km ? computeSilhouette(workX, km.labels, km.kUsed, metric, maxSilhouetteN) : null;
    hiSil = hi ? computeSilhouette(workX, hi.labels, hiK, metric, maxSilhouetteN) : null;
  } catch (e) {
    console.error("Cluster silhouette:", e);
  }
  const kmQuality = km ? {
    converged: km.iterations < maxKmIter,
    iterations: km.iterations,
    withinSS: kmDecomp ? kmDecomp.withinSS : km.wcss,
    betweenSS: kmDecomp ? kmDecomp.betweenSS : null,
    totalSS: kmDecomp ? kmDecomp.totalSS : null,
    explainedVariance: kmDecomp ? kmDecomp.explainedVariance : null,
    silhouette: kmSil ? kmSil.average : null,
    silhouettePerCluster: kmSil ? kmSil.perCluster : null
  } : null;
  const hiQuality = hi ? {
    withinSS: hiDecomp ? hiDecomp.withinSS : null,
    betweenSS: hiDecomp ? hiDecomp.betweenSS : null,
    totalSS: hiDecomp ? hiDecomp.totalSS : null,
    explainedVariance: hiDecomp ? hiDecomp.explainedVariance : null,
    silhouette: hiSil ? hiSil.average : null,
    silhouettePerCluster: hiSil ? hiSil.perCluster : null
  } : null;
  const kmCentroidDist = km ? centroidDistanceMatrix(km.centroids || (kmDecomp ? kmDecomp.centers : []), metric) : [];
  const hiCentroidDist = hi && hiDecomp ? centroidDistanceMatrix(hiDecomp.centers, metric) : [];
  const kmRawProfile = km ? computeRawProfileSeries(X, km.labels, km.kUsed, p) : [];
  const hiRawProfile = hi ? computeRawProfileSeries(X, hi.labels, hiK, p) : [];

  const maxScatter = lim.maxScatterPoints != null ? Number(lim.maxScatterPoints) : 2000;
  const scatterN = Math.min(n, maxScatter);
  let pca = null;
  try {
    pca = p >= 2 ? pcaTop2(workX) : null;
  } catch (e) {
    console.error("Cluster map projection:", e);
  }
  const scatter = {
    varNames: names.slice(),
    points: X.slice(0, scatterN),
    excelRows: excelRows.slice(0, scatterN),
    pcaScores: pca ? pca.scores.slice(0, scatterN) : null,
    pcaExplained: pca ? pca.explained : null,
    totalCases: n,
    displayedCases: scatterN
  };

  let R = [];
  if (p >= 2 && n >= 2) {
    const { Z: Zc } = standardise(X);
    const means = columnMeans(Zc);
    const sds = columnSds(Zc, means);
    R = Array.from({ length: p }, () => Array(p).fill(0));
    for (let i = 0; i < p; i++) {
      for (let j = i; j < p; j++) {
        let cov = 0;
        for (let r = 0; r < n; r++) {
          cov += (Zc[r][i] - means[i]) * (Zc[r][j] - means[j]);
        }
        cov /= Math.max(1, n - 1);
        const denom = sds[i] * sds[j];
        const corr = denom > 0 ? cov / denom : i === j ? 1 : 0;
        R[i][j] = corr;
        R[j][i] = corr;
      }
    }
  } else if (p === 1) {
    R = [[1]];
  }

  const rawDataRows = X.slice(0, Math.min(maxRaw, n)).map((xRow, idx) => {
    const row = { "#": idx + 1 };
    names.forEach((name, j) => { row[name] = xRow[j]; });
    return row;
  });
  const rawDataCols = ["#"].concat(names);

  const profileSeries = km ? computeKmeansProfileSeries(X, km.labels, km.kUsed, p) : [];

  const activeLabels = (clusterMethod === "hierarchical" && hi) ? hi.labels : (km ? km.labels : null);
  let activeK = 0;
  if (activeLabels && activeLabels.length) {
    let maxLabel = -1;
    for (let i = 0; i < activeLabels.length; i++) {
      const c = activeLabels[i];
      if (isFinite(c) && c > maxLabel) maxLabel = c;
    }
    activeK = maxLabel + 1;
    if (!isFinite(activeK) || activeK < 1) activeK = 0;
    else if (activeK > activeLabels.length) activeK = activeLabels.length;
  }
  const activeDecomp = activeLabels ? varianceDecomposition(workX, activeLabels, activeK) : null;
  const activeSil = clusterMethod === "hierarchical" ? hiSil : kmSil;
  let selection = [];
  try {
    selection = await selectionCurve(workX, metric, clusterMethod === "hierarchical" && hi ? "hierarchical" : "kmeans", hi ? hi.merges : null, init);
  } catch (e) {
    console.error("Cluster selection curve:", e);
    selection = [];
  }
  if (activeDecomp && activeK >= 2) {
    const slot = selection.find((row) => row.k === activeK);
    const appliedSizes = Array(activeK).fill(0);
    activeLabels.forEach((c) => { if (c >= 0 && c < activeK) appliedSizes[c]++; });
    // The k = 2…10 curve uses a seeded k-means++ start and 30 iterations.
    // Stamp the reported solution onto its own k, including sizes, so that row
    // is the applied fit rather than a mix of two runs.
    const stamped = {
      k: activeK,
      wcss: activeDecomp.withinSS,
      silhouette: activeSil ? activeSil.average : (slot ? slot.silhouette : null),
      calinskiHarabasz: calinskiHarabasz(activeDecomp, n, activeK),
      daviesBouldin: daviesBouldin(workX, activeLabels, activeDecomp, metric),
      sizes: appliedSizes,
      minSize: appliedSizes.length ? appliedSizes.reduce((m, v) => (v < m ? v : m), appliedSizes[0]) : null,
      fit: "applied"
    };
    if (slot) Object.assign(slot, stamped);
    else selection.push(stamped);
    selection.sort((a, b) => a.k - b.k);
  }
  const separations = featureSeparation(pool.X, activeLabels || [], activeK);
  const varInfo = varianceRatio(X);
  const ownDistances = activeLabels && activeDecomp ? distancesToOwnCenter(workX, activeLabels, activeDecomp.centers, metric) : [];
  lastAssignmentExport = activeLabels ? {
    excelRows: excelRows.slice(),
    labels: activeLabels.slice(),
    distances: ownDistances,
    silhouettes: activeSil && activeSil.values ? activeSil.values.slice() : null
  } : null;
  const caseAudit = (activeSil && activeSil.values && n <= 1500)
    ? excelRows.map((excelRow, i) => ({
      excelRow,
      cluster: activeLabels[i] + 1,
      distance: ownDistances[i],
      silhouette: activeSil.values[i]
    }))
    : null;
  let covInv = null;
  if (p >= 2 && p <= 16 && n > p) {
    try { covInv = invertMatrix(covarianceMatrix(workX)); } catch (e) { covInv = null; }
  }
  const memberCap = 20000;
  const analyst = {
    scaling,
    init: init || "default",
    seed,
    varianceRatio: varInfo.ratio,
    excludedOutliers: excludedRows,
    poolSourceIndices: pool.indices.slice(),
    includedSourceIndices: include.slice(),
    variables: pool.names.map((name, j) => ({
      name,
      sourceIndex: pool.indices[j],
      included: include.indexOf(pool.indices[j]) >= 0,
      variance: j < pool.X[0].length ? null : null,
      f: separations[j] ? separations[j].f : null,
      eta2: separations[j] ? separations[j].eta2 : null
    })),
    selection,
    caseAudit,
    membership: activeLabels ? {
      excelRows: excelRows.slice(0, memberCap),
      labels: activeLabels.slice(0, memberCap),
      truncated: n > memberCap
    } : null,
    columnStats: names.map((name, j) => ({
      name,
      sourceIndex: include[j],
      min: scaled.min[j],
      max: scaled.max[j],
      mean: scaled.mean[j],
      sd: scaled.sd[j],
      median: scaled.median[j],
      q1: scaled.q1[j],
      q3: scaled.q3[j],
      iqr: scaled.iqr[j]
    })),
    scale: {
      mode: scaling,
      mean: scaled.mean,
      sd: scaled.sd,
      min: scaled.min,
      max: scaled.max,
      median: scaled.median,
      iqr: scaled.iqr
    },
    centroidsWork: activeDecomp ? activeDecomp.centers : [],
    covarianceInv: covInv,
    pca: pca ? {
      explained: pca.explained,
      v1: pca.v1,
      v2: pca.v2,
      v3: pca.v3,
      means: pca.means
    } : null
  };
  analyst.variables.forEach((variable) => {
    const pos = include.indexOf(variable.sourceIndex);
    variable.variance = pos >= 0 ? varInfo.variances[pos] : null;
  });

  // Center trails for the cluster map: project every per-iteration centroid
  // snapshot through the same PCA basis as the case scores, transposed to one
  // path per cluster: trails[c] = [[x,y] at init, [x,y] after iter 1, ...].
  let kmCentroidTrails = null;
  if (km && km.history && pca && pca.v1 && pca.v2) {
    const snaps = km.history.centroidSnapshots || [];
    if (snaps.length > 1) {
      kmCentroidTrails = Array.from({ length: km.kUsed }, (_, c) => snaps.map((snap) => {
        const cen = snap[c];
        if (!cen) return [null, null];
        let s1 = 0;
        let s2 = 0;
        for (let j = 0; j < p; j++) {
          const v = cen[j] - pca.means[j];
          s1 += v * pca.v1[j];
          s2 += v * pca.v2[j];
        }
        return [s1, s2];
      }));
    }
  }

  return {
    summary: {
      engineBuild: "20261207a",
      init: init || "default",
      seed,
      variableCount: p,
      caseCount: n,
      missingRows,
      excludedOutliers: excludedRows,
      k: km ? km.kUsed : (hi ? hi.kUsed : kReq),
      standardize,
      scaling,
      linkage,
      clusterMethod,
      lockedMethod,
      distanceMeasure: metric,
      variableLabels: names,
      verdict: hiNote || (n >= kReq ? "Clustering run complete" : "Very small sample — interpret with caution"),
      correlationMatrix: R
    },
    scatter,
    kmeans: km ? {
      iterations: km.iterations,
      wcss: km.wcss,
      sizes: km.sizes,
      centroids: km.centroids || [],
      quality: kmQuality,
      centroidDistances: kmCentroidDist,
      convergence: km.history ? { reassigned: km.history.reassigned, wcss: km.history.wcss } : null,
      centroidTrails: kmCentroidTrails,
      scatterLabels: km.labels.slice(0, scatterN),
      columns: ["Case", "Cluster"],
      rows: kmRows,
      totalCases: n,
      displayedCases: maxShow,
      profile: {
        categories: names.slice(),
        yLabel: "Mean z-score (pooled SD)",
        series: profileSeries,
        rawSeries: kmRawProfile,
        rawYLabel: "Mean (raw units)"
      }
    } : null,
    hierarchical: hi ? {
      linkage,
      sizes: hiSizes,
      mergeSteps: mergeShow,
      totalMerges: hi.merges.length,
      dendrogramMerges: hi.merges,
      cophenetic: hi.cophenetic != null ? hi.cophenetic : null,
      quality: hiQuality,
      centroidDistances: hiCentroidDist,
      scatterLabels: hi.labels.slice(0, scatterN),
      columns: ["Case", "Cluster"],
      rows: hiRows,
      totalCases: n,
      displayedCases: maxShow,
      profile: {
        categories: names.slice(),
        yLabel: "Mean z-score (pooled SD)",
        series: hiProfileSeries,
        rawSeries: hiRawProfile,
        rawYLabel: "Mean (raw units)"
      }
    } : null,
    rawData: {
      columns: rawDataCols,
      rows: rawDataRows,
      totalCases: n,
      displayedCases: rawDataRows.length
    },
    analyst
  };
}

function clusterFailureBundle(err) {
  const locked = clusterLockedMethod();
  const detail = err && err.message ? String(err.message).slice(0, 180) : "unknown error";
  return {
    summary: {
      engineBuild: "20261207a",
      variableCount: null,
      caseCount: null,
      missingRows: null,
      k: null,
      standardize: true,
      scaling: "zscore",
      linkage: "average",
      clusterMethod: locked || "kmeans",
      lockedMethod: locked,
      distanceMeasure: "euclidean",
      variableLabels: [],
      verdict: "The analysis failed: " + detail,
      correlationMatrix: []
    },
    kmeans: null,
    hierarchical: null,
    rawData: { columns: [], rows: [], totalCases: 0, displayedCases: 0 }
  };
}

async function buildClusterBundle(headers, rows, spec) {
  try {
    return await buildClusterBundleBody(headers, rows, spec);
  } catch (err) {
    console.error("Cluster analysis failed:", err);
    return clusterFailureBundle(err);
  }
}

function applyClusterWorkspaceMessage(message) {
  const newK = Number(message && message.k);
  try {
    const key = sessionStorage.getItem("clusterModelSpec") != null ? "clusterModelSpec" : "clusterSpec";
    const spec = JSON.parse(sessionStorage.getItem(key) || "{}");
    if (isFinite(newK) && newK >= 2) spec.k = Math.round(newK);
    if (message && (message.scaling === "zscore" || message.scaling === "minmax" || message.scaling === "robust" || message.scaling === "raw")) {
      spec.scaling = message.scaling;
      spec.standardize = message.scaling !== "raw";
    }
    if (message && Array.isArray(message.selectedVariableIndices) && message.selectedVariableIndices.length) {
      spec.selectedVariableIndices = message.selectedVariableIndices.map((x) => Number(x)).filter((i) => Number.isInteger(i) && i >= 0);
    }
    if (message && Array.isArray(message.variablePoolIndices) && message.variablePoolIndices.length) {
      spec.variablePoolIndices = message.variablePoolIndices.map((x) => Number(x)).filter((i) => Number.isInteger(i) && i >= 0);
    }
    if (message && Array.isArray(message.excludeExcelRows)) {
      spec.excludeExcelRows = message.excludeExcelRows.map((x) => Number(x)).filter((i) => i > 0);
    }
    if (message && (message.init === "kpp" || message.init === "random")) spec.init = message.init;
    if (message && message.init === "default") {
      delete spec.init;
      delete spec.seed;
    }
    if (message && message.seed != null && message.init !== "default") {
      const nextSeed = Number(message.seed);
      if (isFinite(nextSeed)) spec.seed = Math.round(nextSeed);
    }
    persistClusterSpec(spec);
  } catch (e) {
    console.error("cluster workspace update:", e);
    if (!(isFinite(newK) && newK >= 2) && !(message && message.scaling) && !(message && message.selectedVariableIndices)) return;
  }
  sendClusterBundle();
}

let clusterSelectionBound = false;
let clusterIgnoreSelectionUntil = 0;

function bindClusterSheetSelection() {
  if (clusterSelectionBound || typeof Excel === "undefined" || !Excel.run) return;
  clusterSelectionBound = true;
  Excel.run(function (ctx) {
    const sheet = ctx.workbook.worksheets.getActiveWorksheet();
    sheet.onSelectionChanged.add(function (event) {
      if (!clusterDialog) return;
      if (Date.now() < clusterIgnoreSelectionUntil) return;
      const match = String(event.address || "").match(/(\d+)/);
      if (!match) return;
      const excelRow = parseInt(match[1], 10);
      if (!excelRow) return;
      try {
        clusterDialog.messageChild(JSON.stringify({ type: "CLUSTER_ROW_FOCUS", payload: { excelRow } }));
      } catch (e) { /* dialog closed */ }
    });
    return ctx.sync();
  }).catch(function () { clusterSelectionBound = false; });
}

function highlightClusterRows(rows) {
  const list = (rows || []).map((r) => Number(r)).filter((r) => r > 0).slice(0, 400);
  if (!list.length || typeof Excel === "undefined" || !Excel.run) return;
  clusterIgnoreSelectionUntil = Date.now() + 800;
  Excel.run(function (ctx) {
    const sheet = ctx.workbook.worksheets.getActiveWorksheet();
    const used = sheet.getUsedRange();
    used.load("columnCount");
    return ctx.sync().then(function () {
      const width = Math.max(1, used.columnCount || 1);
      if (list.length === 1) {
        sheet.getRangeByIndexes(list[0] - 1, 0, 1, width).select();
        return ctx.sync();
      }
      const areas = list.map((row) => {
        const range = sheet.getRangeByIndexes(row - 1, 0, 1, width);
        range.load("address");
        return range;
      });
      return ctx.sync().then(function () {
        const address = areas.map((range) => range.address).filter(Boolean).join(",");
        if (!address) return null;
        sheet.getRanges(address).select();
        return ctx.sync();
      });
    });
  }).catch(function (err) { console.error("cluster highlight:", err); });
}

function writeClusterAssignments(names) {
  const exp = lastAssignmentExport;
  if (!exp || !exp.excelRows || !exp.excelRows.length || typeof Excel === "undefined" || !Excel.run) return;
  const persona = Array.isArray(names) ? names : [];
  Excel.run(function (ctx) {
    const sheet = ctx.workbook.worksheets.getActiveWorksheet();
    const used = sheet.getUsedRange();
    used.load(["rowCount", "columnCount"]);
    return ctx.sync().then(function () {
      const headerAt = rangeStartRow(clusterRangeAddress) - 1;
      const width = Math.max(used.columnCount || 1, 1);
      const header = sheet.getRangeByIndexes(headerAt, 0, 1, width);
      header.load("values");
      return ctx.sync().then(function () {
        const titles = ["Cluster_ID", "Cluster_Name", "Distance_to_Centroid", "Silhouette_Score"];
        const existing = (header.values && header.values[0]) || [];
        const cols = titles.map((title) => {
          const found = existing.findIndex((cell) => String(cell) === title);
          return found >= 0 ? found : -1;
        });
        let next = existing.length;
        for (let t = 0; t < titles.length; t++) {
          if (cols[t] < 0) cols[t] = next++;
        }
        const headerWrite = sheet.getRangeByIndexes(headerAt, 0, 1, next);
        const headerValues = existing.slice();
        while (headerValues.length < next) headerValues.push("");
        titles.forEach((title, t) => { headerValues[cols[t]] = title; });
        headerWrite.values = [headerValues];
        const minRow = Math.min.apply(null, exp.excelRows);
        const maxRow = Math.max.apply(null, exp.excelRows);
        const height = maxRow - minRow + 1;
        const blank = () => Array.from({ length: height }, () => [""]);
        const idCol = blank();
        const nameCol = blank();
        const distCol = blank();
        const silCol = blank();
        exp.excelRows.forEach((row, i) => {
          const at = row - minRow;
          const cluster = exp.labels[i] + 1;
          idCol[at] = [cluster];
          nameCol[at] = [persona[exp.labels[i]] || ("Cluster " + cluster)];
          const dist = exp.distances[i];
          distCol[at] = [dist == null || !isFinite(dist) ? "" : Math.round(dist * 10000) / 10000];
          const sil = exp.silhouettes ? exp.silhouettes[i] : null;
          silCol[at] = [sil == null || !isFinite(sil) ? "" : Math.round(sil * 10000) / 10000];
        });
        const columns = [idCol, nameCol, distCol, silCol];
        columns.forEach((values, t) => {
          sheet.getRangeByIndexes(minRow - 1, cols[t], height, 1).values = values;
        });
        return ctx.sync();
      });
    });
  }).catch(function (err) { console.error("cluster write:", err); });
}

function clusterResultsDialogOptions(dlg) {
  const hPct = dlg.heightPercent != null ? Number(dlg.heightPercent) : (typeof DIALOG_SIZES !== "undefined" ? DIALOG_SIZES.RESULTS.height : 90);
  let wPct = dlg.widthPercent != null ? Number(dlg.widthPercent) : (typeof DIALOG_SIZES !== "undefined" ? DIALOG_SIZES.RESULTS.width : 70);
  let screenW = 0;
  let screenH = 0;
  try {
    screenW = window.screen.availWidth || window.screen.width || 0;
    screenH = window.screen.availHeight || window.screen.height || 0;
  } catch (e) {}
  /* Lenovo and other laptop screens. An ultrawide (about 21:9 or wider) keeps the configured width. */
  const ultrawide = screenH > 0 && screenW / screenH >= 2;
  if (screenW > 0 && !ultrawide) wPct = 100;
  return { height: hPct, width: wPct, displayInIframe: false };
}

function openClusterResultsDialogOnly() {
  if (!clusterRangeData || clusterRangeData.length < 2) return;
  const dlg = clusterCfg().dialog || {};
  const resultsFile = dlg.resultsFilename || "cluster/cluster-analysis.html";
  const lockParam = clusterLockedMethod();
  const dialogUrl = `${getDialogsBaseUrl()}${resultsFile}?v=${Date.now()}${lockParam ? `&lockedMethod=${lockParam}` : ""}`;

  Office.context.ui.displayDialogAsync(
    dialogUrl,
    clusterResultsDialogOptions(dlg),
    (asyncResult) => {
      if (asyncResult.status === Office.AsyncResultStatus.Failed) {
        console.error("Failed to open cluster dialog:", asyncResult.error);
        return;
      }
      clusterDialog = asyncResult.value;
      if (window.HubResultsBridge) HubResultsBridge.registerDialog(clusterDialog);
      clusterDialog.addEventHandler(Office.EventType.DialogMessageReceived, (arg) => {
        try {
          const message = parseDialogMessage(arg);
          if (!message) return;
          if (message.action === "ready") sendClusterBundle();
          else if (message.action === "clusterApplyK" || message.action === "clusterApplyWorkspace") {
            applyClusterWorkspaceMessage(message);
          }
          else if (message.action === "clusterHighlightRows") {
            highlightClusterRows(message.rows || message.excelRows || []);
          }
          else if (message.action === "clusterWriteAssignments") {
            writeClusterAssignments(message.names || []);
          }
          else if (message.action === "close") {
            if (window.StatisticoDialogHost) {
              StatisticoDialogHost.closeFromMessage(clusterDialog, function () { clusterDialog = null; });
            } else {
              clusterDialog.close();
              clusterDialog = null;
            }
          }
        } catch (e) {
          console.error("Cluster dialog message:", e);
        }
      });
      clusterDialog.addEventHandler(Office.EventType.DialogEventReceived, () => {
        clusterDialog = null;
        if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
      });
      setTimeout(() => sendClusterBundle(), 1100);
      bindClusterSheetSelection();
    }
  );
}

function openClusterResultsDialog() {
  if (!clusterRangeData || clusterRangeData.length < 2) return;
  saveClusterSpec();
  openClusterResultsDialogOnly();
}

let clusterRunId = 0;
let clusterRunning = false;

function sendClusterBundle() {
  if (!clusterDialog || !clusterRangeData) return;
  const runId = ++clusterRunId;
  // A cut-line re-run can arrive while the first tree is still building.
  // Finish the in-flight pass, then start one fresh run with the latest spec
  // instead of allocating two distance matrices at once.
  if (clusterRunning) return;
  clusterRunning = true;
  const headers = clusterRangeData[0] || [];
  const rows = clusterRangeData.slice(1);
  let spec = {};
  try {
    const raw = sessionStorage.getItem("clusterModelSpec") || sessionStorage.getItem("clusterSpec");
    if (raw) spec = JSON.parse(raw);
  } catch (e) {
    spec = {};
  }
  spec = normalizeClusterSpec(spec, headers);
  const method = clusterLockedMethod() || spec.clusterMethod;
  const countLabel = rows.length.toLocaleString();
  const status = method === "hierarchical"
    ? "Building the merge tree for " + countLabel + " cases…"
    : "Clustering " + countLabel + " cases…";
  try {
    clusterDialog.messageChild(JSON.stringify({ type: "CLUSTER_STATUS", payload: { message: status } }));
  } catch (e) { /* dialog may not be listening yet */ }

  setTimeout(function() {
    if (!clusterDialog || !clusterRangeData) {
      clusterRunning = false;
      return;
    }
    if (runId !== clusterRunId) {
      clusterRunning = false;
      sendClusterBundle();
      return;
    }
    buildClusterBundle(headers, rows, spec).then(function(bundle) {
      clusterRunning = false;
      if (runId !== clusterRunId) {
        if (clusterDialog && clusterRangeData) sendClusterBundle();
        return;
      }
      if (!clusterDialog) return;
      const rawData = bundle.rawData;
      const main = Object.assign({}, bundle);
      delete main.rawData;
      function postBundle(payload) {
        clusterDialog.messageChild(JSON.stringify({ type: "CLUSTER_BUNDLE", payload: payload }));
      }
      try {
        postBundle(main);
      } catch (e) {
        console.error("Cluster bundle message:", e);
        try {
          const slim = Object.assign({}, main);
          if (slim.analyst) {
            slim.analyst = Object.assign({}, slim.analyst, { caseAudit: null, membership: null, covarianceInv: null });
          }
          if (slim.scatter && Array.isArray(slim.scatter.points)) {
            slim.scatter = Object.assign({}, slim.scatter, { points: slim.scatter.points.slice(0, 400) });
          }
          if (slim.summary) slim.summary = Object.assign({}, slim.summary, { correlationMatrix: [] });
          if (slim.kmeans) slim.kmeans = Object.assign({}, slim.kmeans, { centroidTrails: null });
          postBundle(slim);
        } catch (e2) {
          console.error("Cluster bundle slim message:", e2);
          try {
            clusterDialog.messageChild(JSON.stringify({
              type: "CLUSTER_STATUS",
              payload: { message: "The results were too large to display. Narrow the range and run it again." }
            }));
          } catch (e3) { /* dialog closed */ }
        }
        return;
      }
      if (rawData) {
        setTimeout(function() {
          if (runId !== clusterRunId || !clusterDialog) return;
          try {
            clusterDialog.messageChild(JSON.stringify({ type: "CLUSTER_RAW_DATA", payload: rawData }));
          } catch (e2) { console.error(e2); }
        }, 300);
      }
    }).catch(function(err) {
      clusterRunning = false;
      console.error("Cluster analysis failed:", err);
      if (runId !== clusterRunId && clusterDialog && clusterRangeData) {
        sendClusterBundle();
        return;
      }
      try {
        if (clusterDialog) {
          const detail = err && err.message ? String(err.message).slice(0, 180) : "";
          clusterDialog.messageChild(JSON.stringify({
            type: "CLUSTER_STATUS",
            payload: {
              message: detail
                ? "The analysis failed. Close the dialog and run it again. " + detail
                : "The analysis failed. Close the dialog and run it again."
            }
          }));
        }
      } catch (e3) { /* ignore */ }
    });
  }, 40);
}

window.onRangeDataLoaded = onRangeDataLoaded;
window.openClusterSetupDialog = openClusterSetupDialog;
window.openClusterResultsDialog = openClusterResultsDialog;
window.readClusterSpec = readClusterSpec;
window.saveClusterSpec = saveClusterSpec;

(function () {
  window.StatisticoHubResults = window.StatisticoHubResults || {};
  function makeRunner(lockedMethod) {
    return function () {
      var gr = window.StatisticoGlobalRange && window.StatisticoGlobalRange.load();
      if (!gr || !gr.values || gr.values.length < 2) return false;
      /* On the hub page this script is shared, so the lock is set per run. */
      if (lockedMethod !== undefined) window.CLUSTER_LOCKED_METHOD = lockedMethod;
      onRangeDataLoaded(gr.values, gr.address);
      openClusterResultsDialog();
      return true;
    };
  }
  window.StatisticoHubResults.cluster = makeRunner(undefined);
  window.StatisticoHubResults.kmeans = makeRunner("kmeans");
  window.StatisticoHubResults.hierarchical = makeRunner("hierarchical");
})();
