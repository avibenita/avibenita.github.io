/* global Office */

let dependentRangeData = null;
let dependentRangeAddress = "";
let dependentDialog = null;

function applyDependentDemo(message) {
  var demo = message && message.demo;
  if (!demo || !Array.isArray(demo.headers) || !Array.isArray(demo.rows) || demo.rows.length < 1) return false;
  var values = [demo.headers].concat(demo.rows);
  dependentRangeData = values;
  dependentRangeAddress = demo.address || "Demo data";
  sessionStorage.setItem("dependentRangeData", JSON.stringify(values));
  sessionStorage.setItem("dependentRangeAddress", dependentRangeAddress);
  if (window.StatisticoGlobalRange && typeof StatisticoGlobalRange.beginRun === "function") {
    StatisticoGlobalRange.beginRun(values, dependentRangeAddress, "demo", null);
  }
  return true;
}

function onRangeDataLoaded(values, address) {
  if (!values || values.length < 2) return showPanel(false);
  dependentRangeData = values;
  dependentRangeAddress = address || "";
  
  // Persist to sessionStorage for reliability
  sessionStorage.setItem("dependentRangeData", JSON.stringify(values));
  sessionStorage.setItem("dependentRangeAddress", address || "");
  
  const headers = values[0] || [];
  const rows = values.slice(1);
  const r = document.getElementById("depRange");
  const n = document.getElementById("depRows");
  const c = document.getElementById("depCols");
  if (r) r.textContent = dependentRangeAddress || "Selection";
  if (n) n.textContent = rows.length;
  if (c) c.textContent = headers.length;
  showPanel(true);
  updateButtonState();
}

function showPanel(show) {
  const panel = document.getElementById("depPanel");
  const btn = document.getElementById("openDependentBuilder");
  if (panel) panel.style.display = show ? "block" : "none";
  if (btn) btn.disabled = !show;
}

function getDialogsBaseUrl() {
  const href = window.location.href;
  if (href.includes("/taskpane/")) return `${href.split("/taskpane/")[0]}/dialogs/views/`;
  return `${window.location.origin}/dialogs/views/`;
}

function openDependentBuilder() {
  console.log("=== openDependentBuilder CLICKED ===");
  console.log("dependentRangeData:", dependentRangeData);
  console.log("Opening configuration dialog...");
  Office.context.ui.displayDialogAsync(
    `${getDialogsBaseUrl()}dependent/dependent-input.html?v=${Date.now()}`,
    DIALOG_SIZES.REGRESSION_BUILDER,
    (asyncResult) => {
      if (asyncResult.status === Office.AsyncResultStatus.Failed) return;
      dependentDialog = asyncResult.value;
      setTimeout(sendDialogData, 550);
      if (window.StatisticoDialogHost) {
        StatisticoDialogHost.onUserClosed(dependentDialog, function () { dependentDialog = null; });
      }
      dependentDialog.addEventHandler(Office.EventType.DialogMessageReceived, (arg) => {
        try {
          const message = JSON.parse(arg.message || "{}");
          if (message.action === "ready" || message.action === "requestData") sendDialogData();
          else if (message.action === "dependentModel") {
            console.log("=== Received dependentModel from config dialog ===");
            console.log("message.data:", message.data);
            applyDependentDemo(message);
            sessionStorage.setItem("dependentModelSpec", JSON.stringify(message.data || message.payload || {}));
            console.log("Saved to sessionStorage, closing config dialog...");
            dependentDialog.close();
            dependentDialog = null;
            updateButtonState();
            console.log("Calling openDependentResultsDialog in 380ms...");
            setTimeout(openDependentResultsDialog, 380);
          } else if (message.action === "close") {
            if (window.StatisticoDialogHost) {
              StatisticoDialogHost.closeFromMessage(dependentDialog, function () { dependentDialog = null; });
            } else {
              dependentDialog.close();
              dependentDialog = null;
            }
          }
        } catch (_e) {}
      });
    }
  );
}

function sendDialogData() {
  if (!dependentDialog) return;
  const headers = (dependentRangeData && dependentRangeData.length) ? (dependentRangeData[0] || []) : [];
  const rows = (dependentRangeData && dependentRangeData.length > 1) ? dependentRangeData.slice(1) : [];
  // Always open the builder fresh.
  const savedModelSpec = null;
  dependentDialog.messageChild(JSON.stringify({
    type: "DEPENDENT_DATA",
    payload: { headers, rows, address: dependentRangeAddress, savedModelSpec }
  }));
}

function parseNum(v) {
  if (typeof StatisticoDependentDist !== "undefined" && StatisticoDependentDist.parseMissingValue) {
    return StatisticoDependentDist.parseMissingValue(v);
  }
  if (v === null || v === undefined) return NaN;
  const s = String(v).trim().replace(",", ".");
  if (!s) return NaN;
  const n = Number(s);
  return isFinite(n) ? n : NaN;
}

function mean(a) { return a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN; }
function variance(a) {
  if (a.length < 2) return NaN;
  const m = mean(a);
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m);
  return s / (a.length - 1);
}
function sd(a) {
  const v = variance(a);
  return isFinite(v) ? Math.sqrt(Math.max(0, v)) : NaN;
}
function median(a) {
  const s = a.slice().sort((x, y) => x - y);
  if (!s.length) return NaN;
  const k = Math.floor(s.length / 2);
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
}

function logGamma(z) {
  const g = 7;
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
  ];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  z -= 1;
  let x = c[0];
  for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

function betaContinuedFraction(a, b, x) {
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - qab * x / qap;
  if (Math.abs(d) < 1e-30) d = 1e-30;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 200; m++) {
    const m2 = 2 * m;
    let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = 1 + aa / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    h *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = 1 + aa / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 3e-14) break;
  }
  return h;
}

function regularizedBeta(a, b, x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const lnBt = logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x);
  const bt = Math.exp(lnBt);
  if (x < (a + 1) / (a + b + 2)) return bt * betaContinuedFraction(a, b, x) / a;
  return 1 - bt * betaContinuedFraction(b, a, 1 - x) / b;
}

function twoSidedStudentP(t, df) {
  if (!isFinite(t) || !(df > 0)) return NaN;
  return regularizedBeta(df / 2, 0.5, df / (df + t * t));
}

function studentTCritical(df, twoSidedAlpha) {
  let lo = 0;
  let hi = 80;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (twoSidedStudentP(mid, df) > twoSidedAlpha) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function computePairedT(a, b, alt, confidence) {
  // Paired t on complete differences: mean(a - b) against a Student t reference.
  const diffs = [];
  const minLen = Math.min(a.length, b.length);
  for (let i = 0; i < minLen; i++) {
    const d = a[i] - b[i];
    if (isFinite(d)) diffs.push(d);
  }
  const n = diffs.length;
  if (n < 1) return { t: NaN, df: 0, p: NaN, diff: NaN, ciLow: NaN, ciHigh: NaN, available: false, reason: "Need at least one complete pair." };
  if (n < 2) return { t: NaN, df: 0, p: NaN, diff: diffs[0], ciLow: NaN, ciHigh: NaN, available: false, reason: "Need at least two complete pairs." };
  const m = mean(diffs);
  const s = sd(diffs);
  const se = isFinite(s) ? s / Math.sqrt(n) : NaN;
  const df = n - 1;
  const level = Number(confidence);
  const conf = isFinite(level) && level > 0 && level < 1 ? level : 0.95;
  const constant = diffs.every(function (d) { return d === diffs[0]; });
  if (constant || !(se > 0)) {
    const diff = constant ? (diffs[0] === 0 ? 0 : diffs[0]) : m;
    return {
      t: NaN,
      df: df,
      p: NaN,
      diff: diff,
      ciLow: NaN,
      ciHigh: NaN,
      available: false,
      reason: diff === 0
        ? "All paired differences are 0, so the t statistic is unavailable."
        : "The paired differences are constant and nonzero, so the t statistic is unavailable."
    };
  }
  const t = m / se;
  const pTwo = twoSidedStudentP(t, df);
  let p = pTwo;
  if (alt === "greater") p = t >= 0 ? pTwo / 2 : 1 - pTwo / 2;
  if (alt === "less") p = t <= 0 ? pTwo / 2 : 1 - pTwo / 2;
  const half = studentTCritical(df, 1 - conf) * se;
  return {
    t: t,
    df: df,
    p: Math.max(0, Math.min(1, p)),
    diff: m,
    ciLow: m - half,
    ciHigh: m + half,
    available: true,
    reason: ""
  };
}

function computeSignTest(a, b, alt) {
  if (typeof StatisticoDependentDist !== "undefined" && StatisticoDependentDist.signTest) {
    return StatisticoDependentDist.signTest(a, b, alt);
  }
  return { positive: 0, negative: 0, zero: 0, n: 0, p: NaN, note: "Sign-test calculator did not load." };
}

function computeWilcoxon(a, b, alt) {
  if (typeof StatisticoDependentDist !== "undefined" && StatisticoDependentDist.wilcoxonSignedRank) {
    return StatisticoDependentDist.wilcoxonSignedRank(a, b, alt);
  }
  return { w: NaN, p: NaN, z: NaN, n: 0, rankBiserial: NaN };
}

function hasProbability(p) {
  return typeof p === "number" && isFinite(p);
}

function holmAdjust(rawPs) {
  const values = rawPs || [];
  const adj = values.map(function () { return NaN; });
  // Unavailable tests stay unavailable and are left out of the family, as in R p.adjust.
  const indexed = values.map(function (p, i) { return { p: p, i: i }; }).filter(function (row) { return hasProbability(row.p); });
  indexed.sort(function (a, b) { return a.p - b.p; });
  const m = indexed.length;
  for (let idx = 0; idx < m; idx++) {
    let value = Math.min(1, indexed[idx].p * (m - idx));
    if (idx > 0) value = Math.max(value, adj[indexed[idx - 1].i]);
    adj[indexed[idx].i] = value;
  }
  return adj;
}

function computeRepeatedMeasuresANOVA(headers, rows, selectedColumns, primaryFramework, posthocMethod, posthocCorrection) {
  console.log("Computing Repeated Measures ANOVA for", selectedColumns.length, "timepoints");
  console.log("Primary Framework:", primaryFramework);
  console.log("Post-hoc Method:", posthocMethod, "Correction:", posthocCorrection);
  
  const k = selectedColumns.length;
  const colIndices = selectedColumns.map(colName => headers.indexOf(colName));

  // ── Step 1: Listwise deletion — keep only rows valid at ALL selected timepoints ──
  const completeCases = [];
  const totalRows = rows.length;
  for (let i = 0; i < totalRows; i++) {
    const rowValues = colIndices.map(idx => parseNum(rows[i][idx]));
    if (rowValues.every(v => isFinite(v))) {
      completeCases.push(rowValues);
    }
  }

  // ── Step 2: Build per-timepoint vectors from complete cases only ──
  // This ensures every timepoint reports the SAME n (complete-case n), not a larger column n.
  const groupData = selectedColumns.map((_, j) => completeCases.map(row => row[j]));
  
  const n = completeCases.length;
  const missingCount = totalRows - n;
  const missingPct = totalRows > 0 ? (missingCount / totalRows * 100) : 0;
  
  console.log(`Total rows: ${totalRows}, Complete cases: ${n}, Missing: ${missingCount} (${missingPct.toFixed(1)}%)`);
  
  if (n < 2 || k < 2) {
    const groupMeansSmall = groupData.map(g => g.length ? mean(g) : NaN);
    const groupSDsSmall = groupData.map(g => g.length ? sd(g) : NaN);
    const groupMediansSmall = groupData.map(g => g.length ? median(g) : NaN);
    return {
      totalN: n,
      totalRows: totalRows,
      missingCount: missingCount,
      missingPct: missingPct,
      grandMean: n ? mean(completeCases.flat()) : NaN,
      omnibus: {
        N: n,
        k: k,
        levels: selectedColumns,
        anovaF: NaN,
        anovaP: NaN,
        anovaUnavailableReason: "Need at least two complete subjects."
      },
      assumptions: {},
      effects: {},
      consistency: "Insufficient data"
    };
  }
  
  // Calculate means for each timepoint
  const groupMeans = groupData.map(g => g.length ? mean(g) : NaN);
  const groupSDs = groupData.map(g => g.length ? sd(g) : NaN);
  const groupMedians = groupData.map(g => g.length ? median(g) : NaN);
  
  // Grand mean
  const allValues = completeCases.flat();
  const grandMean = mean(allValues);
  
  // Subject means (row means)
  const subjectMeans = completeCases.map(row => mean(row));
  
  // Sum of Squares calculations
  // SS_total = sum of squared deviations from grand mean
  let ssTotal = 0;
  completeCases.forEach(row => {
    row.forEach(val => {
      ssTotal += Math.pow(val - grandMean, 2);
    });
  });
  
  // SS_between (treatments/timepoints)
  let ssBetween = 0;
  for (let j = 0; j < k; j++) {
    const groupMean = groupMeans[j];
    completeCases.forEach(row => {
      ssBetween += Math.pow(groupMean - grandMean, 2);
    });
  }
  
  // SS_subjects
  let ssSubjects = 0;
  subjectMeans.forEach(subjMean => {
    ssSubjects += k * Math.pow(subjMean - grandMean, 2);
  });
  
  // SS_error (residual)
  let ssError = 0;
  completeCases.forEach((row, i) => {
    const subjMean = subjectMeans[i];
    row.forEach((val, j) => {
      const groupMean = groupMeans[j];
      ssError += Math.pow(val - groupMean - subjMean + grandMean, 2);
    });
  });
  
  // Degrees of freedom
  const dfBetween = k - 1;
  const dfSubjects = n - 1;
  const dfError = (n - 1) * (k - 1);
  const dfTotal = n * k - 1;
  
  // Mean squares
  const msBetween = dfBetween > 0 ? ssBetween / dfBetween : 0;
  const msSubjects = dfSubjects > 0 ? ssSubjects / dfSubjects : 0;
  const msError = dfError > 0 ? ssError / dfError : NaN;
  const ssScale = Math.max(Math.abs(ssTotal), Math.abs(ssBetween), Math.abs(ssError), 1e-300);
  const residualDegenerate = !(ssError > 0) || !(msError > 0);
  let fStat = NaN;
  let pValue = NaN;
  let fReason = "";
  if (!residualDegenerate) {
    fStat = msBetween / msError;
    pValue = approximateFTest(fStat, dfBetween, dfError);
  } else if (msBetween > 1e-14 * ssScale) {
    fStat = Infinity;
    pValue = 0;
    fReason = "Residual variation is numerically zero, so F is unbounded.";
  } else {
    fReason = "Occasion means and residuals are both constant, so RM-ANOVA inference is unavailable.";
  }
  
  // Effect sizes for RM-ANOVA
  // Eta squared (total effect)
  const etaSquared = ssTotal > 0 ? ssBetween / ssTotal : 0;
  
  // Partial eta squared (effect excluding subject variability) - SPSS standard
  const partialEtaSquared = (ssBetween + ssError) > 0 ? ssBetween / (ssBetween + ssError) : 0;
  
  // Generalized eta squared (comparable across designs) - JASP standard
  const generalizedEtaSquared = (ssBetween + ssSubjects + ssError) > 0 
    ? ssBetween / (ssBetween + ssSubjects + ssError) 
    : 0;
  
  // Omega squared (less biased than eta squared)
  const omegaSquared = ssTotal > 0 ? (ssBetween - dfBetween * msError) / (ssTotal + msError) : 0;
  
  // Cohen's f from partial eta squared (FIXED: was computing incorrectly)
  const cohenF = partialEtaSquared < 1
    ? Math.sqrt(partialEtaSquared / (1 - partialEtaSquared))
    : (partialEtaSquared >= 1 && ssBetween > 0 ? Infinity : NaN);
  
  // Friedman test (nonparametric alternative)
  const friedman = computeFriedmanTest(completeCases, k, n, selectedColumns);
  
  // Kendall's W (effect size for Friedman) - Coefficient of concordance
  const kendallW = isFinite(friedman.kendallW) ? friedman.kendallW : NaN;
  
  // Correlation matrix (within-subject consistency)
  const correlationMatrix = computeCorrelationMatrix(completeCases, k);
  
  // Mauchly's Test of Sphericity
  const sphericity = computeMauchlySphericity(completeCases, k, n);
  
  // Apply sphericity corrections to F-test if violated
  let dfBetweenCorrected = dfBetween;
  let dfErrorCorrected = dfError;
  let dfBetweenHF = dfBetween;
  let dfErrorHF = dfError;
  let pValueGG = pValue;
  let pValueHF = pValue;
  if (k >= 3 && isFinite(sphericity.epsilonGG) && isFinite(fStat)) {
    dfBetweenCorrected = dfBetween * sphericity.epsilonGG;
    dfErrorCorrected = dfError * sphericity.epsilonGG;
    pValueGG = approximateFTest(fStat, dfBetweenCorrected, dfErrorCorrected);
  }
  if (k >= 3 && isFinite(sphericity.epsilonHF) && isFinite(fStat)) {
    dfBetweenHF = dfBetween * sphericity.epsilonHF;
    dfErrorHF = dfError * sphericity.epsilonHF;
    pValueHF = approximateFTest(fStat, dfBetweenHF, dfErrorHF);
  }
  
  // Post-hoc pairwise comparisons using PAIRED t-tests or Wilcoxon (based on framework)
  const posthoc = computeRMPostHocComparisons(completeCases, selectedColumns, n, k, primaryFramework, posthocMethod, posthocCorrection);
  
  // Compute Levene and Brown-Forsythe tests for homogeneity
  const levene = computeLeveneTest(groupData);
  const brownForsythe = computeBrownForsytheTest(groupData);
  
  return {
    totalN: n,
    totalRows: totalRows,
    missingCount: missingCount,
    missingPct: missingPct,
    grandMean: grandMean,
    correlationMatrix: correlationMatrix,
    omnibus: {
      N: n,
      k: k,
      levels: selectedColumns,
      groupDescriptives: selectedColumns.map((name, i) => ({
        name: name,
        n: groupData[i].length,
        mean: groupMeans[i],
        sd: groupSDs[i],
        median: groupMedians[i]
      })),
      // RM-ANOVA results (proper structure: Time, Subjects, Error)
      anovaF: fStat,
      anovaDf1: dfBetween,  // df for Time
      anovaDf2: dfError,     // df for Error (Time × Subject interaction)
      anovaDfSubjects: dfSubjects,  // df for Subjects
      anovaP: pValue,
      // Sphericity corrected values
      anovaPGG: pValueGG,
      anovaPHF: pValueHF,
      anovaDf1GG: dfBetweenCorrected,
      anovaDf2GG: dfErrorCorrected,
      anovaDf1HF: dfBetweenHF,
      anovaDf2HF: dfErrorHF,
      anovaUnavailableReason: fReason,
      // Sum of Squares (proper RM decomposition)
      anovaSSTime: ssBetween,      // SS for Time (treatment)
      anovaSSSubjects: ssSubjects,  // SS for Subjects (between-subject variation)
      anovaSSError: ssError,        // SS for Error (residual)
      anovaSSTotal: ssTotal,        // Total SS
      // Mean Squares
      anovaMSTime: msBetween,       // MS for Time
      anovaMSSubjects: msSubjects,  // MS for Subjects
      anovaMSError: msError,        // MS for Error
      // Legacy names for backward compatibility (will be deprecated)
      anovaSSBetween: ssBetween,
      anovaSSWithin: ssError,
      anovaMSBetween: msBetween,
      anovaMSWithin: msError,
      // Friedman results (use correct terminology: Chi-square, not H or Kruskal)
      friedmanChiSquare: friedman.chiSquare,
      friedmanDf: friedman.df,
      friedmanP: friedman.p,
      friedmanMeanRanks: friedman.meanRanks,
      friedmanW: friedman.kendallW,  // Kendall's W effect size
      kendallW: friedman.kendallW,
      // Legacy names (will be deprecated - these reference Kruskal which is WRONG for RM)
      kwH: friedman.H,  // DEPRECATED: This is actually Friedman χ², not Kruskal H
      kwDf: friedman.df,
      kwP: friedman.p,
      meanRanks: friedman.meanRanks,
      // Sphericity test
      sphericity: sphericity,
      // Effect sizes (RM-appropriate)
      etaSquared: etaSquared,                    // Total eta squared
      partialEtaSquared: partialEtaSquared,      // Partial eta squared (SPSS standard)
      generalizedEtaSquared: generalizedEtaSquared,  // Generalized eta squared (JASP standard)
      omegaSquared: omegaSquared,                // Omega squared (less biased)
      cohenF: cohenF,                            // Cohen's f (corrected formula)
      epsilonSquared: friedman.epsilonSquared,   // Friedman effect size
      etaSquaredH: friedman.etaSquaredH,         // Alternative Friedman effect size
      // REMOVED for RM: levene, brownForsythe, welchAnova (not valid for repeated measures)
    },
    assumptions: {
      sphericity: sphericity,
      completeCases: n,
      missingSubjects: missingCount,
      note: "Repeated measures assumptions: sphericity (tested via Mauchly), normality of differences (visual inspection recommended)"
    },
    effects: {
      etaSquared: etaSquared,
      partialEtaSquared: partialEtaSquared,
      generalizedEtaSquared: generalizedEtaSquared,
      omegaSquared: omegaSquared,
      cohenF: cohenF,
      kendallW: kendallW
    },
    posthoc: posthoc,
    consistency: pValue < 0.05 && friedman.p < 0.05 ? "Both tests significant" :
                 pValue >= 0.05 && friedman.p >= 0.05 ? "Both tests non-significant" :
                 "Tests disagree - check assumptions"
  };
}

function approximateFTest(f, df1, df2) {
  if (typeof StatisticoDependentDist !== 'undefined' && StatisticoDependentDist.fUpperTail) {
    return StatisticoDependentDist.fUpperTail(f, df1, df2);
  }
  if (!(df1 > 0) || !(df2 > 0) || !isFinite(f)) return f === Infinity && df1 > 0 && df2 > 0 ? 0 : NaN;
  if (!(f > 0)) return 1;
  return regularizedBeta(df2 / 2, df1 / 2, df2 / (df2 + df1 * f));
}

function computeFriedmanTest(completeCases, k, n, levelNames) {
  if (typeof StatisticoDependentDist !== "undefined" && StatisticoDependentDist.friedman) {
    return StatisticoDependentDist.friedman(completeCases, levelNames);
  }
  return {
    H: NaN,
    chiSquare: NaN,
    df: k - 1,
    p: NaN,
    meanRanks: {},
    W: NaN,
    kendallW: NaN,
    epsilonSquared: NaN,
    etaSquaredH: NaN,
    reason: "Friedman calculator did not load."
  };
}

function computeMauchlySphericity(completeCases, k, n) {
  if (typeof StatisticoDependentDist === 'undefined') {
    return {
      applicable: false,
      W: null,
      chiSq: null,
      df: null,
      p: null,
      sphericityMet: null,
      epsilonGG: null,
      epsilonHF: null,
      note: 'Sphericity calculator did not load.'
    };
  }
  return StatisticoDependentDist.mauchly(completeCases, k, n);
}

function covariance(arr1, arr2) {
  if (arr1.length !== arr2.length || arr1.length === 0) return 0;
  const mean1 = arr1.reduce((a, b) => a + b, 0) / arr1.length;
  const mean2 = arr2.reduce((a, b) => a + b, 0) / arr2.length;
  let cov = 0;
  for (let i = 0; i < arr1.length; i++) {
    cov += (arr1[i] - mean1) * (arr2[i] - mean2);
  }
  return cov / (arr1.length - 1);
}

function approximateChiSquareTest(chiSq, df) {
  if (typeof StatisticoDependentDist === 'undefined') return NaN;
  return StatisticoDependentDist.chiSquareUpperTail(chiSq, df);
}

function computeLeveneTest(groupData) {
  // Levene's test for homogeneity of variance
  const k = groupData.length;
  const groupMeans = groupData.map(g => mean(g));
  
  // Absolute deviations from group means
  const deviations = groupData.map((g, i) => g.map(val => Math.abs(val - groupMeans[i])));
  
  // Grand mean of deviations
  const allDeviations = deviations.flat();
  const grandMeanDev = mean(allDeviations);
  
  // Between-group sum of squares for deviations
  let ssBetween = 0;
  deviations.forEach(dev => {
    const devMean = mean(dev);
    ssBetween += dev.length * Math.pow(devMean - grandMeanDev, 2);
  });
  
  // Within-group sum of squares for deviations
  let ssWithin = 0;
  deviations.forEach(dev => {
    const devMean = mean(dev);
    dev.forEach(d => {
      ssWithin += Math.pow(d - devMean, 2);
    });
  });
  
  const dfBetween = k - 1;
  const totalN = allDeviations.length;
  const dfWithin = totalN - k;
  
  const msBetween = dfBetween > 0 ? ssBetween / dfBetween : 0;
  const msWithin = dfWithin > 0 ? ssWithin / dfWithin : 0;
  
  const f = msWithin > 0 ? msBetween / msWithin : 0;
  const p = approximateFTest(f, dfBetween, dfWithin);
  
  return { f, df1: dfBetween, df2: dfWithin, p };
}

function computeBrownForsytheTest(groupData) {
  // Brown-Forsythe test: robust version of Levene using medians
  const k = groupData.length;
  const groupMedians = groupData.map(g => median(g));
  
  // Absolute deviations from group medians
  const deviations = groupData.map((g, i) => g.map(val => Math.abs(val - groupMedians[i])));
  
  // Grand mean of deviations
  const allDeviations = deviations.flat();
  const grandMeanDev = mean(allDeviations);
  
  // Between-group sum of squares for deviations
  let ssBetween = 0;
  deviations.forEach(dev => {
    const devMean = mean(dev);
    ssBetween += dev.length * Math.pow(devMean - grandMeanDev, 2);
  });
  
  // Within-group sum of squares for deviations
  let ssWithin = 0;
  deviations.forEach(dev => {
    const devMean = mean(dev);
    dev.forEach(d => {
      ssWithin += Math.pow(d - devMean, 2);
    });
  });
  
  const dfBetween = k - 1;
  const totalN = allDeviations.length;
  const dfWithin = totalN - k;
  
  const msBetween = dfBetween > 0 ? ssBetween / dfBetween : 0;
  const msWithin = dfWithin > 0 ? ssWithin / dfWithin : 0;
  
  const f = msWithin > 0 ? msBetween / msWithin : 0;
  const p = approximateFTest(f, dfBetween, dfWithin);
  
  return { f, df1: dfBetween, df2: dfWithin, p };
}

function computeRMPostHocComparisons(completeCases, timepointNames, n, k, primaryFramework, posthocMethod, posthocCorrection) {
  // Post-hoc for Repeated Measures: PAIRED t-tests (parametric) or Wilcoxon (nonparametric)
  // NOT Tukey HSD (which assumes independence)
  
  console.log("computeRMPostHocComparisons called with method:", posthocMethod, "correction:", posthocCorrection);
  
  const isNonParametric = primaryFramework === "nonparametric";
  
  // Handle "none" method
  if (posthocMethod === "none") {
    return {
      enabled: false,
      rows: [],
      pairwise: [],
      method: "None",
      correction: "N/A",
      note: "Post-hoc comparisons disabled"
    };
  }
  
  // Determine actual test to use based on framework and method
  let useWilcoxon = false;
  let useConover = false;
  let useNemenyi = false;
  
  if (isNonParametric) {
    if (posthocMethod === "wilcoxon") {
      useWilcoxon = true;
    } else if (posthocMethod === "conover") {
      useConover = true;
    } else if (posthocMethod === "nemenyi") {
      useNemenyi = true;
    } else {
      useWilcoxon = true; // Default for nonparametric
    }
  }
  
  const comparisons = [];
  
  // Determine which comparisons to run based on method
  const pairsToCompare = [];
  
  if (posthocMethod === "paired-baseline") {
    // Compare all timepoints vs the first (baseline)
    for (let j = 1; j < k; j++) {
      pairsToCompare.push([0, j]);
    }
  } else {
    // All pairwise comparisons (default for "paired", "wilcoxon", "conover", "nemenyi")
    for (let i = 0; i < k - 1; i++) {
      for (let j = i + 1; j < k; j++) {
        pairsToCompare.push([i, j]);
      }
    }
  }
  
  for (const [i, j] of pairsToCompare) {
      // Extract paired data for timepoints i and j
      const time1 = completeCases.map(row => row[i]);
      const time2 = completeCases.map(row => row[j]);
      
      // Compute paired differences
      const diffs = time1.map((v, idx) => v - time2[idx]).filter(d => isFinite(d));
      
      if (diffs.length === 0) continue;
      
      let statistic, pRaw, estimate, ciLower, ciUpper, effectSize, medianDiffVal, dfVal;
      let available = true;
      let reason = "";
      
      if (useConover || useNemenyi) {
        continue;
      } else if (useWilcoxon) {
        const wilcoxonResult = computeWilcoxon(time1, time2, "two-sided");
        const medianDiff = median(diffs);
        estimate = medianDiff;
        statistic = wilcoxonResult.z;
        pRaw = wilcoxonResult.p;
        ciLower = NaN;
        ciUpper = NaN;
        effectSize = isFinite(wilcoxonResult.z) && wilcoxonResult.n > 0 ? Math.abs(wilcoxonResult.z) / Math.sqrt(wilcoxonResult.n) : NaN;
        medianDiffVal = medianDiff;
        dfVal = NaN;
      } else {
        const paired = computePairedT(time1, time2, "two-sided", 0.95);
        const meanDiff = paired.diff;
        const sdDiff = sd(diffs);
        statistic = paired.t;
        pRaw = paired.p;
        ciLower = paired.ciLow;
        ciUpper = paired.ciHigh;
        effectSize = isFinite(sdDiff) && sdDiff > 0 && isFinite(meanDiff)
          ? Math.abs(meanDiff / sdDiff)
          : (isFinite(meanDiff) && meanDiff !== 0 && sdDiff === 0 ? Infinity : NaN);
        estimate = meanDiff;
        medianDiffVal = median(diffs);
        dfVal = paired.df;
        available = paired.available !== false;
        reason = paired.reason || "";
      }
      
      // Format comparison label for RM (use "Time" terminology)
      const label1 = timepointNames[i].replace(/^(Group|Var|Column)/, 'Time');
      const label2 = timepointNames[j].replace(/^(Group|Var|Column)/, 'Time');
      
      comparisons.push({
        comparison: label1 + " vs " + label2,
        timepoint1: timepointNames[i],
        timepoint2: timepointNames[j],
        estimate: estimate,
        medianDiff: medianDiffVal,
        statistic: statistic,
        rawP: pRaw,
        adjP: pRaw, // Will be updated with correction
        ciLower: ciLower,
        ciUpper: ciUpper,
        effectSize: effectSize,
        df: dfVal,
        available: available,
        reason: reason
      });
  }

  if (useConover || useNemenyi) {
    const rankPosthoc = useConover
      ? (typeof StatisticoDependentDist !== "undefined" ? StatisticoDependentDist.conoverAllPairs(completeCases) : null)
      : (typeof StatisticoDependentDist !== "undefined" ? StatisticoDependentDist.nemenyiAllPairs(completeCases) : null);
    const rankPairs = rankPosthoc && rankPosthoc.pairs && rankPosthoc.pairs.length
      ? rankPosthoc.pairs
      : pairsToCompare.map(function (pair) {
          const diffs = completeCases.map(function (row) { return row[pair[0]] - row[pair[1]]; });
          return {
            i: pair[0],
            j: pair[1],
            statistic: NaN,
            rawP: NaN,
            df: NaN,
            estimate: mean(diffs),
            medianDiff: median(diffs),
            ciLower: NaN,
            ciUpper: NaN,
            effectSize: NaN
          };
        });
    rankPairs.forEach(function (pair) {
        if (posthocMethod === "paired-baseline" && pair.i !== 0) return;
        const label1 = timepointNames[pair.i].replace(/^(Group|Var|Column)/, "Time");
        const label2 = timepointNames[pair.j].replace(/^(Group|Var|Column)/, "Time");
        comparisons.push({
          comparison: label1 + " vs " + label2,
          timepoint1: timepointNames[pair.i],
          timepoint2: timepointNames[pair.j],
          estimate: pair.estimate,
          medianDiff: pair.medianDiff,
          statistic: pair.statistic,
          rawP: pair.rawP,
          adjP: pair.rawP,
          ciLower: NaN,
          ciUpper: NaN,
          effectSize: NaN,
          df: pair.df
        });
      });
  }
  
  // Apply p-value correction based on user selection
  if (posthocCorrection === "holm") {
    const adjusted = holmAdjust(comparisons.map(function (comp) { return comp.rawP; }));
    comparisons.forEach(function (comp, idx) { comp.adjP = adjusted[idx]; });
  } else if (posthocCorrection === "bonferroni") {
    // Bonferroni correction (simple)
    const numComparisons = comparisons.filter(comp => hasProbability(comp.rawP)).length;
    comparisons.forEach(comp => {
      comp.adjP = hasProbability(comp.rawP) ? Math.min(1, comp.rawP * numComparisons) : NaN;
    });
  } else if (posthocCorrection === "bh") {
    // Benjamini-Hochberg (FDR) correction
    comparisons.sort((a, b) => {
      const aOk = hasProbability(a.rawP);
      const bOk = hasProbability(b.rawP);
      if (aOk && bOk) return a.rawP - b.rawP;
      return aOk === bOk ? 0 : (aOk ? -1 : 1);
    });
    const numComparisons = comparisons.filter(comp => hasProbability(comp.rawP)).length;
    for (let idx = numComparisons; idx < comparisons.length; idx++) comparisons[idx].adjP = NaN;
    for (let idx = numComparisons - 1; idx >= 0; idx--) {
      const rank = idx + 1;
      comparisons[idx].adjP = Math.min(1, comparisons[idx].rawP * numComparisons / rank);
      // Propagate minimum adjusted p-value
      if (idx < numComparisons - 1) {
        comparisons[idx].adjP = Math.min(comparisons[idx].adjP, comparisons[idx + 1].adjP);
      }
    }
  } else {
    // No correction
    comparisons.forEach(comp => {
      comp.adjP = comp.rawP;
    });
  }
  
  // Format method and correction names for display
  let methodName;
  if (useWilcoxon) {
    methodName = "Wilcoxon Signed-Rank";
  } else if (useConover) {
    methodName = "Conover";
  } else if (useNemenyi) {
    methodName = "Nemenyi";
  } else {
    methodName = "Paired t-tests";
  }
  
  const correctionName = {
    "holm": "Holm",
    "bonferroni": "Bonferroni",
    "bh": "FDR (Benjamini-Hochberg)",
    "none": "None"
  }[posthocCorrection] || "Holm";
  
  const vsBaseline = (posthocMethod === "paired-baseline");
  
  return {
    enabled: true,
    rows: comparisons,
    pairwise: comparisons,
    method: methodName,
    correction: correctionName,
    note: useWilcoxon || useConover || useNemenyi
      ? `Post-hoc comparisons use ${methodName} test (nonparametric, rank-based) with ${correctionName} correction${vsBaseline ? " vs Baseline" : ""}` 
      : `Post-hoc comparisons use ${methodName} (appropriate for repeated measures) with ${correctionName} correction${vsBaseline ? " vs Baseline" : ""}`
  };
}

function computePostHocComparisons(groupData, groupNames, msError, n) {
  // Pairwise comparisons with multiple comparison correction
  const k = groupData.length;
  const comparisons = [];
  
  for (let i = 0; i < k - 1; i++) {
    for (let j = i + 1; j < k; j++) {
      const g1 = groupData[i];
      const g2 = groupData[j];
      
      const m1 = mean(g1);
      const m2 = mean(g2);
      const diff = m1 - m2;
      
      // Tukey HSD
      const sem = Math.sqrt(msError / n);
      const qStat = sem > 0 ? Math.abs(diff) / sem : 0;
      
      // Approximate p-value
      let p = approximateTukeyP(qStat, k, n);
      
      // Games-Howell (for unequal variances)
      const v1 = variance(g1);
      const v2 = variance(g2);
      const n1 = g1.length;
      const n2 = g2.length;
      const seGH = Math.sqrt(v1 / n1 + v2 / n2);
      const tGH = seGH > 0 ? Math.abs(diff) / seGH : 0;
      const pGH = approximateTTest(tGH, Math.min(n1, n2) - 1);
      
      comparisons.push({
        comparison: groupNames[i] + " vs " + groupNames[j],
        group1: groupNames[i],
        group2: groupNames[j],
        estimate: diff,
        diff: diff,
        se: sem,
        statistic: qStat,
        rawP: p,
        adjP: p, // Will be updated with Holm correction
        tukey: { q: qStat, p: p },
        gamesHowell: { t: tGH, p: pGH }
      });
    }
  }
  
  // Apply Holm correction
  comparisons.sort((a, b) => a.rawP - b.rawP);
  const numComparisons = comparisons.length;
  comparisons.forEach((comp, idx) => {
    comp.adjP = Math.min(1, comp.rawP * (numComparisons - idx));
    comp.tukey.pHolm = Math.min(1, comp.tukey.p * (numComparisons - idx));
    comp.gamesHowell.pHolm = Math.min(1, comp.gamesHowell.p * (numComparisons - idx));
  });
  
  return {
    enabled: true,
    rows: comparisons,
    pairwise: comparisons,
    method: "Tukey HSD / Games-Howell",
    correction: "Holm"
  };
}

function approximateTukeyP(q, k, n) {
  // Approximate Tukey HSD p-value
  if (q < 2) return 0.9;
  if (q < 3) return 0.5;
  if (q < 3.5) return 0.2;
  if (q < 4) return 0.1;
  if (q < 4.5) return 0.05;
  if (q < 5) return 0.02;
  if (q < 6) return 0.01;
  return 0.001;
}

function approximateTTest(t, df) {
  // Approximate t-test p-value (two-tailed)
  const absT = Math.abs(t);
  if (absT < 1) return 0.9;
  if (absT < 1.5) return 0.5;
  if (absT < 2) return 0.2;
  if (absT < 2.5) return 0.05;
  if (absT < 3) return 0.02;
  if (absT < 4) return 0.01;
  return 0.001;
}

function computeCorrelationMatrix(completeCases, k) {
  // Compute pairwise Pearson correlations between timepoints
  const correlations = [];
  
  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) {
      const time1 = completeCases.map(row => row[i]);
      const time2 = completeCases.map(row => row[j]);
      
      const n = time1.length;
      if (n < 2) continue;
      
      const mean1 = time1.reduce((a, b) => a + b, 0) / n;
      const mean2 = time2.reduce((a, b) => a + b, 0) / n;
      
      let numerator = 0;
      let sum1Sq = 0;
      let sum2Sq = 0;
      
      for (let idx = 0; idx < n; idx++) {
        const diff1 = time1[idx] - mean1;
        const diff2 = time2[idx] - mean2;
        numerator += diff1 * diff2;
        sum1Sq += diff1 * diff1;
        sum2Sq += diff2 * diff2;
      }
      
      const denominator = Math.sqrt(sum1Sq * sum2Sq);
      const r = denominator > 0 ? numerator / denominator : NaN;
      
      correlations.push({
        time1: i,
        time2: j,
        r: r,
        label: `Time ${i + 1} - Time ${j + 1}`
      });
    }
  }
  
  // Summary statistics
  const rValues = correlations.map(c => c.r).filter(r => isFinite(r));
  const avgR = rValues.length > 0 ? rValues.reduce((a, b) => a + b, 0) / rValues.length : NaN;
  const minR = rValues.length > 0 ? Math.min(...rValues) : NaN;
  const maxR = rValues.length > 0 ? Math.max(...rValues) : NaN;
  
  // Compound symmetry check (are correlations similar?)
  const range = maxR - minR;
  const compoundSymmetry = range < 0.2 ? "Good" : range < 0.4 ? "Moderate" : "Poor";
  
  return {
    correlations: correlations,
    avgR: avgR,
    minR: minR,
    maxR: maxR,
    range: range,
    compoundSymmetry: compoundSymmetry,
    interpretation: avgR > 0.7 ? "Strong within-subject consistency" :
                    avgR > 0.4 ? "Moderate within-subject consistency" :
                    "Weak within-subject consistency (high individual variability)"
  };
}


function buildDependentBundle(headers, rows, spec) {
  console.log("=== buildDependentBundle START ===");
  console.log("spec:", spec);
  const compareMode = spec.compareMode || (spec.mode === "k-plus" ? "k-plus" : "two-vars");
  console.log("compareMode:", compareMode);
  const mode = compareMode === "k-plus" ? "k-plus" : "two-column";
  const primaryFramework = spec.primaryFramework || "parametric";
  
  let selectedColumns = Array.isArray(spec.selectedColumns) && spec.selectedColumns.length
    ? spec.selectedColumns.filter(name => headers.indexOf(name) >= 0)
    : headers.slice();
  console.log("selectedColumns:", selectedColumns);
  
  // For k-plus mode, perform repeated measures ANOVA
  if (compareMode === "k-plus" && selectedColumns.length >= 3) {
    console.log("Computing k-plus (3+ timepoints) analysis");
    const posthocMethod = spec.posthocMethod || "paired";
    const posthocCorrection = spec.posthocCorrection || "holm";
    const rmResults = computeRepeatedMeasuresANOVA(headers, rows, selectedColumns, primaryFramework, posthocMethod, posthocCorrection);

    // ── Build selectedColumnStats from complete-case group descriptives only ──
    // groupDescriptives is already computed from complete cases inside computeRepeatedMeasuresANOVA
    const gdList = (rmResults.omnibus && Array.isArray(rmResults.omnibus.groupDescriptives))
      ? rmResults.omnibus.groupDescriptives : [];
    const selectedColumnStats = gdList.map(gd => ({
      name:    gd.name,
      label:   gd.name,
      n:       gd.n,
      missing: rows.length - gd.n,
      mean:    gd.mean,
      sd:      gd.sd,
      stdDev:  gd.sd,
      median:  gd.median,
      iqr:     NaN
    }));

    return {
      setup: {
        mode,
        compareMode,
        primaryFramework,
        hypothesis: spec.hypothesis || "two-sided",
        confidence: Number(spec.confidence || 0.95),
        selectedColumns: selectedColumns.slice(),
        headers: selectedColumns.slice(),
        primaryTest: spec.primaryTest || "rm-anova",
        posthocMethod: spec.posthocMethod || "paired",
        posthocCorrection: spec.posthocCorrection || "holm"
      },
      explore: {
        selectedColumnStats,
        totalRows:  rows.length,
        missingCount: rmResults.missingCount,
        missingPct:   rmResults.missingPct,
        correlationMatrix: rmResults.correlationMatrix,
        pearsonCorrelationMatrix: rmResults.correlationMatrix,
        kplusSummary: {
          variableCount: selectedColumns.length,
          totalN: rmResults.totalN,
          levelsCount: selectedColumns.length,
          meanOverall: rmResults.grandMean
        }
      },
      assumptions: rmResults.assumptions || {},
      results: {
        omnibus: rmResults.omnibus || {},
        posthoc: rmResults.posthoc || {}
      },
      effects: rmResults.effects || {},
      power: { note: "Power analysis placeholder", placeholderPower: 0.80 },
      report: {
        consistency: rmResults.consistency || "Results computed"
      }
    };
  }
  
  // Two-variable mode (paired) — use complete pairs only (listwise deletion)
  let t1 = [], t2 = [];
  let completePairs = 0;
  let totalRows = rows.length;

  if (compareMode === "two-vars") {
    const aIdx = headers.indexOf(spec.groupA || selectedColumns[0] || headers[0]);
    const bIdx = headers.indexOf(spec.groupB || selectedColumns[1] || selectedColumns[0] || headers[1] || headers[0]);
    rows.forEach(r => {
      const a = parseNum(r[aIdx]);
      const b = parseNum(r[bIdx]);
      // Only include rows where BOTH values are valid (paired analysis requires matched pairs)
      if (isFinite(a) && isFinite(b)) {
        t1.push(a);
        t2.push(b);
        completePairs++;
      }
    });
  }
  
  const missingPairs = totalRows - completePairs;
  const missingPct = totalRows > 0 ? (missingPairs / totalRows * 100) : 0;
  
  console.log(`Two-timepoint analysis: Total rows: ${totalRows}, Complete pairs: ${completePairs}, Missing: ${missingPairs} (${missingPct.toFixed(1)}%)`);
  
  const alt = spec.hypothesis || "two-sided";
  const paired = computePairedT(t1, t2, alt, spec.confidence || 0.95);
  const wilcoxon = computeWilcoxon(t1, t2, alt);
  const sign = computeSignTest(t1, t2, alt);
  
  const n1 = t1.length, n2 = t2.length;
  const v1 = variance(t1);
  const v2 = variance(t2);
  const sp = (isFinite(v1) && isFinite(v2) && n1 + n2 > 2)
    ? Math.sqrt((((Math.max(0, n1 - 1)) * v1) + ((Math.max(0, n2 - 1)) * v2)) / Math.max(1, n1 + n2 - 2))
    : NaN;
  const d = sp > 0 ? (mean(t1) - mean(t2)) / sp : NaN;
  const g = isFinite(d) ? d * (1 - (3 / Math.max(1, (4 * (n1 + n2) - 9)))) : NaN;
  const diffsPaired = t1.map(function (v, i) { return v - t2[i]; }).filter(function (dlt) { return isFinite(dlt); });
  const medianDiff = median(diffsPaired);
  
  return {
    setup: {
      mode,
      compareMode,
      primaryFramework,
      hypothesis: alt,
      confidence: Number(spec.confidence || 0.95),
      selectedColumns: selectedColumns.slice(),
      groupA: spec.groupA || "",
      groupB: spec.groupB || "",
      groupALabel: spec.groupALabel || "Time 1",
      groupBLabel: spec.groupBLabel || "Time 2",
      headers: selectedColumns.slice()
    },
    explore: {
      n1, n2,
      totalRows: totalRows,
      completePairs: completePairs,
      missingPairs: missingPairs,
      missingPct: missingPct,
      mean1: mean(t1), mean2: mean(t2),
      med1: median(t1), med2: median(t2),
      sd1: sd(t1), sd2: sd(t2),
      min1: t1.length ? Math.min.apply(null, t1) : NaN, max1: t1.length ? Math.max.apply(null, t1) : NaN,
      min2: t2.length ? Math.min.apply(null, t2) : NaN, max2: t2.length ? Math.max.apply(null, t2) : NaN,
      // selectedColumnStats for two-vars — derived from complete pairs only
      selectedColumnStats: [
        { name: spec.groupALabel || selectedColumns[0] || "Time 1", label: spec.groupALabel || selectedColumns[0] || "Time 1",
          n: t1.length, missing: totalRows - t1.length, mean: mean(t1), sd: sd(t1), stdDev: sd(t1), median: median(t1), iqr: NaN },
        { name: spec.groupBLabel || selectedColumns[1] || "Time 2", label: spec.groupBLabel || selectedColumns[1] || "Time 2",
          n: t2.length, missing: totalRows - t2.length, mean: mean(t2), sd: sd(t2), stdDev: sd(t2), median: median(t2), iqr: NaN }
      ]
    },
    assumptions: {
      normalityA: n1 >= 8 ? "Check normality of differences" : "Sample too small",
      normalityB: n2 >= 8 ? "Check normality of differences" : "Sample too small",
      recommendation: "Paired t-test for parametric; Wilcoxon for non-parametric"
    },
    results: {
      primary: "Paired t-test",
      pairedT: paired.t,
      pairedDf: paired.df,
      pairedP: paired.p,
      meanDiff: paired.diff,
      medianDiff: medianDiff,
      ciLow: paired.ciLow,
      ciHigh: paired.ciHigh,
      pairedAvailable: paired.available !== false,
      pairedReason: paired.reason || "",
      wilcoxonW: wilcoxon.w,
      wilcoxonP: wilcoxon.p,
      wilcoxonN: wilcoxon.n,
      wilcoxonZ: wilcoxon.z,
      wilcoxonMethod: "asymptotic-normal",
      wilcoxonContinuity: false,
      signPositive: sign.positive,
      signNegative: sign.negative,
      signZero: sign.zero,
      signP: sign.p,
      signNote: sign.note
    },
    effects: {
      hedgesG: g,
      rankBiserial: wilcoxon.rankBiserial
    },
    report: {
      apaPaired: isFinite(paired.t) && isFinite(paired.p)
        ? `Paired t-test (${alt}) for mean(${(spec.groupALabel || spec.groupA || "A")} − ${(spec.groupBLabel || spec.groupB || "B")}), t(${paired.df})=${paired.t.toFixed(2)}, p=${paired.p < 0.001 ? "< 0.001" : paired.p.toFixed(4)}. The confidence interval is two-sided.`
        : `Paired t-test (${alt}) is unavailable. ${paired.reason || ""}${isFinite(paired.diff) ? ` Descriptive mean difference = ${paired.diff.toFixed(2)} (n = ${completePairs}).` : ""}`.trim(),
      apaWilcoxon: isFinite(wilcoxon.w) && isFinite(wilcoxon.p)
        ? `Wilcoxon signed-rank test (${alt}), W=${wilcoxon.w.toFixed(2)}, p=${wilcoxon.p < 0.001 ? "< 0.001" : wilcoxon.p.toFixed(4)}. Asymptotic normal tail, zeros excluded, tie-corrected variance, no continuity correction.`
        : `Wilcoxon signed-rank test (${alt}) is unavailable.`
    }
  };
}

function numericTimepointNames(values) {
  const headers = (values && values[0]) || [];
  const rows = (values && values.length > 1) ? values.slice(1) : [];
  return headers.filter(function (name, idx) {
    let numeric = 0;
    let other = 0;
    rows.forEach(function (row) {
      const value = row ? row[idx] : null;
      if (value === null || value === undefined || value === "") return;
      const n = typeof value === "number" ? value : parseFloat(value);
      if (isFinite(n)) numeric++;
      else other++;
    });
    return numeric >= 5 && numeric > other;
  });
}

function repeatedMeasuresSpec(spec, values) {
  const numeric = numericTimepointNames(values);
  const next = Object.assign({}, spec || {});
  if (numeric.length < 3) return next;
  next.compareMode = "k-plus";
  next.mode = "k-plus";
  next.selectedColumns = numeric.slice();
  next.groupA = numeric[0] || "";
  next.groupB = numeric[1] || "";
  next.posthocMethod = next.posthocMethod || "paired";
  next.posthocCorrection = next.posthocCorrection || "holm";
  next.primaryTest = next.primaryFramework === "nonparametric" ? "friedman" : "rm-anova";
  return next;
}

function openDependentResultsDialog() {
  if (dependentRangeData && dependentRangeData.length > 1) {
    const promoted = repeatedMeasuresSpec(JSON.parse(sessionStorage.getItem("dependentModelSpec") || "{}"), dependentRangeData);
    sessionStorage.setItem("dependentModelSpec", JSON.stringify(promoted));
  }
  const modelSpec = JSON.parse(sessionStorage.getItem("dependentModelSpec") || "{}");
  console.log("=== openDependentResultsDialog ===");
  console.log("modelSpec from sessionStorage:", modelSpec);
  const isKPlus = (modelSpec.compareMode || modelSpec.mode) === "k-plus";
  console.log("isKPlus:", isKPlus);
  const resultsPage = isKPlus ? "dependent-results-kplus.html" : "dependent-results.html";
  console.log("Opening results page:", resultsPage);
  Office.context.ui.displayDialogAsync(
    `${getDialogsBaseUrl()}dependent/${resultsPage}?v=${Date.now()}`,
    DIALOG_SIZES.RESULTS,
    (asyncResult) => {
      if (asyncResult.status === Office.AsyncResultStatus.Failed) return;
      dependentDialog = asyncResult.value;
      if (window.HubResultsBridge) HubResultsBridge.registerDialog(dependentDialog);
      if (window.StatisticoDialogHost) {
        StatisticoDialogHost.onUserClosed(dependentDialog, function () { dependentDialog = null; });
      }
      dependentDialog.addEventHandler(Office.EventType.DialogMessageReceived, (arg) => {
        try {
          const message = JSON.parse(arg.message || "{}");
          console.log("[Results dialog message]", message.action);
          if (message.action === "ready") sendDependentBundle();
          else if (message.action === "HOST_EVENT") {
            if (message.cmd === "dependentSettingsChanged" && message.data) {
              const current = JSON.parse(sessionStorage.getItem("dependentModelSpec") || "{}");
              const next = Object.assign({}, current, message.data);
              sessionStorage.setItem("dependentModelSpec", JSON.stringify(next));
            }
            sendDependentBundle();
          }
          else if (message.action === "close") {
            if (window.StatisticoDialogHost) {
              StatisticoDialogHost.closeFromMessage(dependentDialog, function () { dependentDialog = null; });
            } else {
              dependentDialog.close();
              dependentDialog = null;
            }
          }
        } catch (_e) { console.error("Results dialog message error:", _e); }
      });
      setTimeout(sendDependentBundle, 1100);
    }
  );
}

function sendDependentBundle() {
  console.log("=== sendDependentBundle called ===");
  
  // Restore from sessionStorage if not in memory
  if (!dependentRangeData) {
    const stored = sessionStorage.getItem("dependentRangeData");
    if (stored) {
      dependentRangeData = JSON.parse(stored);
      dependentRangeAddress = sessionStorage.getItem("dependentRangeAddress") || "";
      console.log("Restored dependentRangeData from sessionStorage");
    }
  }
  
  if (!dependentDialog || !dependentRangeData) {
    console.log("sendDependentBundle: early exit", { dependentDialog: !!dependentDialog, dependentRangeData: !!dependentRangeData });
    return;
  }
  const headers = dependentRangeData[0] || [];
  const rows = dependentRangeData.slice(1);
  const modelSpec = repeatedMeasuresSpec(JSON.parse(sessionStorage.getItem("dependentModelSpec") || "{}"), dependentRangeData);
  sessionStorage.setItem("dependentModelSpec", JSON.stringify(modelSpec));
  console.log("sendDependentBundle: calling buildDependentBundle with modelSpec:", modelSpec);
  const bundle = buildDependentBundle(headers, rows, modelSpec);
  console.log("sendDependentBundle: bundle built, sending to dialog");
  dependentDialog.messageChild(JSON.stringify({ 
    type: "DEPENDENT_BUNDLE", 
    payload: bundle,
    rawData: dependentRangeData
  }));
}

function resetDependentModel() {
  sessionStorage.removeItem("dependentModelSpec");
  updateButtonState();
}

function updateButtonState() {
  const has = !!sessionStorage.getItem("dependentModelSpec");
  const openBtn = document.getElementById("openDependentBuilder");
  const resetBtn = document.getElementById("resetDependentModelBtn");
  if (openBtn) {
    openBtn.innerHTML = has
      ? '<i class="fa-solid fa-sliders"></i> Open Configuration'
      : '<i class="fa-solid fa-up-right-from-square"></i> Open Configuration';
    openBtn.onclick = openDependentBuilder;
    openBtn.disabled = !dependentRangeData || dependentRangeData.length < 2;
  }
  if (resetBtn) resetBtn.style.display = has ? "inline-block" : "none";
}

window.openDependentBuilder = openDependentBuilder;
window.openDependentResultsDialog = openDependentResultsDialog;

(function (hubKey, fn) {
  window.StatisticoHubResults = window.StatisticoHubResults || {};
  window.StatisticoHubResults[hubKey] = function () {
    var gr = window.StatisticoGlobalRange && window.StatisticoGlobalRange.load();
    if (!gr || !gr.values || gr.values.length < 2) return false;
    return fn(gr);
  };
})('dependent', function (gr) {
  dependentRangeData = gr.values;
  dependentRangeAddress = gr.address || '';
  openDependentResultsDialog();
  return true;
});
window.resetDependentModel = resetDependentModel;
