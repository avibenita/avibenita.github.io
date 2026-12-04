/* global Office, DIALOG_SIZES, HubResultsBridge, StatisticoDialogHost, StatisticoGlobalRange, getDialogsBaseUrl */
var taylorResultsDialog = null;

function buildTaylorMatrixData(runData, gr) {
  var data = runData || {};
  var demo = data.demo || null;
  var dataValues = (data.data && data.data.values) || [];
  if ((!dataValues || dataValues.length < 2) && demo && demo.headers && demo.rows) {
    dataValues = [demo.headers].concat(demo.rows);
  }
  if ((!dataValues || dataValues.length < 2) && gr && gr.values) dataValues = gr.values;
  if (!dataValues || dataValues.length < 2) return null;
  var headers = dataValues[0] || [];
  var rows = dataValues.slice(1);
  var dataObjects = rows.map(function (row) {
    var obj = {};
    headers.forEach(function (header, idx) { obj[header] = row[idx]; });
    return obj;
  });
  var selectedVars = (data.variables && data.variables.length) ? data.variables : headers;
  var reference = data.reference || selectedVars[0] || "";
  return {
    data: dataObjects,
    headers: selectedVars,
    selectedVariables: selectedVars,
    reference: reference,
    method: data.method || "pearson",
    address: (data.data && data.data.address) || (demo && demo.address) || (gr && gr.address) || "",
    sourceHeaders: headers,
    sourceRowsAll: rows,
    sourceRows: rows,
    sampleInfo: data.sample || null
  };
}

function sendTaylorResults() {
  if (!taylorResultsDialog || !window.__taylorMatrixData) return;
  taylorResultsDialog.messageChild(JSON.stringify({
    type: "TAYLOR_DATA",
    payload: window.__taylorMatrixData
  }));
}

function openTaylorResultsDialog() {
  var dialogUrl = getDialogsBaseUrl() + "taylor/taylor-diagram.html?v=" + Date.now();
  var size = (typeof DIALOG_SIZES !== "undefined" && DIALOG_SIZES.RESULTS_CORRELATION) || { height: 90, width: 90, displayInIframe: true };
  Office.context.ui.displayDialogAsync(dialogUrl, size, function (asyncResult) {
    if (asyncResult.status === Office.AsyncResultStatus.Failed) {
      console.error("Failed to open Taylor Diagram:", asyncResult.error);
      return false;
    }
    taylorResultsDialog = asyncResult.value;
    if (window.HubResultsBridge) HubResultsBridge.registerDialog(taylorResultsDialog);
    taylorResultsDialog.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
      try {
        var message = JSON.parse(arg.message);
        if (message.action === "ready" || message.action === "requestData") {
          sendTaylorResults();
        } else if (message.action === "close" || message.action === "closeDialog") {
          if (window.StatisticoDialogHost) {
            StatisticoDialogHost.closeFromMessage(taylorResultsDialog, function () { taylorResultsDialog = null; });
          } else {
            taylorResultsDialog.close();
            taylorResultsDialog = null;
          }
        }
      } catch (e) {
        console.error("Error handling Taylor Diagram message:", e);
      }
    });
    taylorResultsDialog.addEventHandler(Office.EventType.DialogEventReceived, function () {
      taylorResultsDialog = null;
      if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
    });
    setTimeout(sendTaylorResults, 1100);
  });
  return true;
}

function openTaylorResultsFromHub(runData, gr) {
  var matrix = buildTaylorMatrixData(runData, gr);
  if (!matrix) return false;
  window.__taylorMatrixData = matrix;
  try { sessionStorage.setItem("taylorData", JSON.stringify(matrix)); } catch (e) {}
  openTaylorResultsDialog();
  return true;
}

window.openTaylorResultsFromHub = openTaylorResultsFromHub;

(function (hubKey, fn) {
  window.StatisticoHubResults = window.StatisticoHubResults || {};
  window.StatisticoHubResults[hubKey] = function () {
    var runData = null;
    try { runData = JSON.parse(sessionStorage.getItem("taylorRun") || "null"); } catch (e) {}
    var gr = window.StatisticoGlobalRange && StatisticoGlobalRange.load ? StatisticoGlobalRange.load() : null;
    if (!runData) return false;
    return fn(runData, gr) !== false;
  };
})("taylor", openTaylorResultsFromHub);
