/* global Office, DIALOG_SIZES, HubResultsBridge, StatisticoDialogHost, StatisticoGlobalRange */

function getSurveyTextDialogsBaseUrl() {
  if (typeof getDialogsBaseUrl === 'function') return getDialogsBaseUrl();
  var href = window.location.href;
  if (href.indexOf('/taskpane/') >= 0) return href.split('/taskpane/')[0] + '/dialogs/views/';
  return window.location.origin + '/dialogs/views/';
}

var surveyTextResultsDialog = null;
var surveyTextLive = null;

function readSurveyTextLaunch() {
  var spec = null;
  var source = null;
  try { spec = JSON.parse(sessionStorage.getItem('surveyTextSpec') || 'null'); } catch (_e) {}
  try { source = JSON.parse(sessionStorage.getItem('surveyTextSource') || 'null'); } catch (_e2) {}
  if (window.__hubSurveyText && window.__hubSurveyText.spec) spec = window.__hubSurveyText.spec;
  if (window.__hubSurveyText && window.__hubSurveyText.demo && window.__hubSurveyText.rows) {
    source = {
      headers: window.__hubSurveyText.headers,
      rows: window.__hubSurveyText.rows,
      address: window.__hubSurveyText.address || 'Synthetic demo',
      demo: true,
      demoId: window.__hubSurveyText.demoId || ''
    };
  }
  return { spec: spec || {}, source: source };
}

function openSurveyTextResultsDialog(payload) {
  surveyTextLive = payload;
  try {
    sessionStorage.setItem('surveyTextSpec', JSON.stringify(payload.spec || {}));
    sessionStorage.removeItem('surveyTextSource');
    var packed = JSON.stringify({
      headers: payload.headers,
      rows: payload.rows,
      address: payload.address || '',
      demo: !!payload.demo,
      demoId: payload.demoId || ''
    });
    if (packed.length <= 4500000) sessionStorage.setItem('surveyTextSource', packed);
  } catch (_e) {}
  var url = getSurveyTextDialogsBaseUrl() + 'survey-text/survey-text-results.html?v=' + Date.now();
  Office.context.ui.displayDialogAsync(url, DIALOG_SIZES.RESULTS, function (result) {
    if (result.status === Office.AsyncResultStatus.Failed) {
      console.error('Failed to open Survey Text Explorer:', result.error && result.error.message);
      return;
    }
    surveyTextResultsDialog = result.value;
    if (window.HubResultsBridge) HubResultsBridge.registerDialog(surveyTextResultsDialog);
    var sendSource = function () {
      if (!surveyTextResultsDialog || !surveyTextLive) return;
      try {
        surveyTextResultsDialog.messageChild(JSON.stringify({ type: 'SURVEY_TEXT_SOURCE', payload: surveyTextLive }));
      } catch (_e) {}
    };
    surveyTextResultsDialog.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
      var msg = {};
      try { msg = JSON.parse(arg.message || '{}'); } catch (_e) {}
      if (msg.action === 'ready' || msg.action === 'requestData') sendSource();
      else if (msg.action === 'traceRow') traceSurveyTextRow(msg.data || msg.payload || {});
      else if (msg.action === 'close' || msg.action === 'closeDialog') {
        try { surveyTextResultsDialog.close(); } catch (_e2) {}
        surveyTextResultsDialog = null;
        if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
      }
    });
    surveyTextResultsDialog.addEventHandler(Office.EventType.DialogEventReceived, function (arg) {
      if (arg.error === 12006) surveyTextResultsDialog = null;
      if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
    });
    setTimeout(sendSource, 400);
  });
}

function traceSurveyTextRow(data) {
  var row = Number(data.excelRow);
  if (!isFinite(row) || row < 1 || typeof Excel === 'undefined' || !Excel.run) return;
  Excel.run(function (ctx) {
    var sheet = ctx.workbook.worksheets.getActiveWorksheet();
    var range = sheet.getRangeByIndexes(row - 1, 0, 1, 1);
    range.select();
    return ctx.sync();
  }).catch(function () {});
}

(function (hubKey, fn) {
  window.StatisticoHubResults = window.StatisticoHubResults || {};
  window.StatisticoHubResults[hubKey] = function () {
    return fn();
  };
})('survey-text', function () {
  var launch = readSurveyTextLaunch();
  var headers = null;
  var rows = null;
  var address = '';
  if (launch.source && launch.source.rows && launch.source.rows.length) {
    headers = launch.source.headers;
    rows = launch.source.rows;
    address = launch.source.address || '';
  } else if (window.StatisticoGlobalRange) {
    var gr = StatisticoGlobalRange.load();
    if (gr && gr.values && gr.values.length >= 2) {
      headers = gr.values[0];
      rows = gr.values.slice(1);
      address = gr.address || '';
    }
  }
  if (!headers || !rows) return false;
  openSurveyTextResultsDialog({
    headers: headers,
    rows: rows,
    spec: launch.spec,
    address: address,
    demo: !!(launch.source && launch.source.demo),
    demoId: (launch.source && launch.source.demoId) || ''
  });
  return true;
});
