/* global Office, DIALOG_SIZES, HubResultsBridge, StatisticoDialogHost, StatisticoGlobalRange, StatisticoContingency */

function getContingencyRangeValues() {
  if (window.StatisticoGlobalRange) {
    var gr = StatisticoGlobalRange.load();
    if (gr && gr.values && gr.values.length >= 2) {
      return { values: gr.values, address: gr.address || '' };
    }
  }
  if (window.dataInputPanelInstance && window.dataInputPanelInstance.values && window.dataInputPanelInstance.values.length >= 2) {
    return { values: window.dataInputPanelInstance.values, address: window.dataInputPanelInstance.address || '' };
  }
  return null;
}

function getContingencyDialogsBaseUrl() {
  if (typeof getDialogsBaseUrl === 'function') return getDialogsBaseUrl();
  var href = window.location.href;
  if (href.indexOf('/taskpane/') >= 0) return href.split('/taskpane/')[0] + '/dialogs/views/';
  return window.location.origin + '/dialogs/views/';
}

function unwrapContingencySpec(msg) {
  if (!msg) return {};
  var data = msg.payload || msg.data || msg;
  if (data && data.spec) return data.spec;
  return data || {};
}

function ensureContingencyEngine(cb) {
  if (window.StatisticoContingency) { cb(); return; }
  var s = document.createElement('script');
  s.src = getContingencyDialogsBaseUrl() + 'contingency/contingency-engine.js?v=' + Date.now();
  s.onload = function () { cb(); };
  s.onerror = function () { alert('Could not load the contingency engine.'); };
  document.head.appendChild(s);
}

function buildContingencyBundle(headers, rows, spec) {
  if (!window.StatisticoContingency) return { error: 'Contingency engine is not loaded.', analyzable: false };
  return StatisticoContingency.analyze(headers, rows, spec || {});
}

var contingencyDialog = null;
var contingencyResultsDialog = null;

function openContingencyBuilder() {
  var url = getContingencyDialogsBaseUrl() + 'contingency/contingency-input.html?v=' + Date.now();
  Office.context.ui.displayDialogAsync(url, DIALOG_SIZES.REGRESSION_BUILDER, function (result) {
    if (result.status === Office.AsyncResultStatus.Failed) {
      console.error('Failed to open contingency builder:', result.error && result.error.message);
      return;
    }
    contingencyDialog = result.value;
    contingencyDialog.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
      var msg = JSON.parse(arg.message || '{}');
      if (msg.action === 'requestData' || msg.action === 'ready') {
        sendContingencyDialogData();
      } else if (msg.action === 'contingencyModel') {
        var body = msg.payload || msg.data || {};
        var table = body.demoTable && Array.isArray(body.headers) && Array.isArray(body.rows) ? body : null;
        handleContingencyModel(body.spec ? body.spec : unwrapContingencySpec(msg), table);
        try { contingencyDialog.close(); } catch (_e) {}
        contingencyDialog = null;
      } else if (msg.action === 'close' || msg.action === 'cancel') {
        try { contingencyDialog.close(); } catch (_e2) {}
        contingencyDialog = null;
      }
    });
    contingencyDialog.addEventHandler(Office.EventType.DialogEventReceived, function (arg) {
      if (arg.error === 12006) contingencyDialog = null;
      if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
    });
  });
}

function sendContingencyDialogData() {
  if (!contingencyDialog) return;
  var range = getContingencyRangeValues();
  if (!range) return;
  contingencyDialog.messageChild(JSON.stringify({
    type: 'CONTINGENCY_DATA',
    payload: {
      headers: range.values[0],
      rows: range.values.slice(1),
      address: range.address,
      savedSpec: null
    }
  }));
}

  function handleContingencyModel(spec, table) {
  window.__hubContingencySpec = spec || {};
  try { sessionStorage.setItem('contingencyModelSpec', JSON.stringify(window.__hubContingencySpec)); } catch (_specErr) {}
  var headers;
  var rows;
  if (table && Array.isArray(table.headers) && Array.isArray(table.rows) && table.rows.length) {
    headers = table.headers;
    rows = table.rows;
    window.__hubContingencyTable = { headers: headers, rows: rows, address: table.address || '' };
    if (window.StatisticoGlobalRange && typeof StatisticoGlobalRange.beginRun === 'function') {
      StatisticoGlobalRange.beginRun([headers].concat(rows), table.address || 'Demo data', 'demo', null);
    }
  } else {
    window.__hubContingencyTable = null;
    if (window.StatisticoGlobalRange && typeof StatisticoGlobalRange.endRun === 'function') StatisticoGlobalRange.endRun();
    var range = getContingencyRangeValues();
    if (!range) return;
    headers = range.values[0];
    rows = range.values.slice(1);
  }
  try { sessionStorage.setItem('contingencySource', JSON.stringify({ headers: headers, rows: rows })); } catch (_e) {}
  ensureContingencyEngine(function () {
    var bundle = buildContingencyBundle(headers, rows, spec);
    openContingencyResultsDialog(bundle);
  });
}

var contingencyLiveBundle = null;

function rememberContingencyBundle(bundle) {
  contingencyLiveBundle = slimContingencyBundle(bundle);
  try { sessionStorage.setItem('contingencyBundle', JSON.stringify(contingencyLiveBundle)); } catch (_e) {}
  return contingencyLiveBundle;
}

function openContingencyResultsDialog(bundle) {
  rememberContingencyBundle(bundle);
  var url = getContingencyDialogsBaseUrl() + 'contingency/contingency-results.html?v=' + Date.now();
  Office.context.ui.displayDialogAsync(url, DIALOG_SIZES.RESULTS, function (result) {
    if (result.status === Office.AsyncResultStatus.Failed) {
      console.error('Failed to open contingency results:', result.error && result.error.message);
      return;
    }
    contingencyResultsDialog = result.value;
    if (window.HubResultsBridge) HubResultsBridge.registerDialog(contingencyResultsDialog);
    contingencyResultsDialog.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
      var msg = JSON.parse(arg.message || '{}');
      if (msg.action === 'ready' || msg.action === 'requestData') {
        sendContingencyBundle();
      } else if (msg.action === 'close' || msg.action === 'closeDialog') {
        try { contingencyResultsDialog.close(); } catch (_e) {}
        contingencyResultsDialog = null;
        if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
      }
    });
    contingencyResultsDialog.addEventHandler(Office.EventType.DialogEventReceived, function (arg) {
      if (arg.error === 12006) contingencyResultsDialog = null;
      if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
    });
  });
}

function slimContingencyBundle(bundle) {
  if (!bundle || typeof bundle !== 'object') return bundle;
  var slim = Object.assign({}, bundle);
  delete slim.source;
  var viewN = Math.max(
    Array.isArray(slim.allViewRows) ? slim.allViewRows.length : 0,
    Array.isArray(slim.usedViewRows) ? slim.usedViewRows.length : 0
  );
  if (viewN > 8000) {
    delete slim.allViewRows;
    delete slim.usedViewRows;
  }
  return slim;
}

function contingencyViewPayload(bundle) {
  if (!bundle || typeof bundle !== 'object') return null;
  var viewN = Math.max(
    Array.isArray(bundle.allViewRows) ? bundle.allViewRows.length : 0,
    Array.isArray(bundle.usedViewRows) ? bundle.usedViewRows.length : 0
  );
  if (viewN > 8000) return null;
  var headers = bundle.viewHeaders || [bundle.rowVar, bundle.colVar].filter(Boolean);
  var freqName = bundle.frequencyColumn || bundle.weightVar;
  if (freqName && headers.indexOf(freqName) < 0) headers = headers.concat([freqName]);
  return {
    headers: headers,
    allRows: Array.isArray(bundle.allViewRows) ? bundle.allViewRows : [],
    usedRows: Array.isArray(bundle.usedViewRows) ? bundle.usedViewRows : []
  };
}

function sendContingencyBundle() {
  if (!contingencyResultsDialog) return;
  var payload = contingencyLiveBundle;
  if (!payload) {
    try { payload = JSON.parse(sessionStorage.getItem('contingencyBundle') || 'null'); } catch (_e) { payload = null; }
  }
  if (payload) {
  var viewData = contingencyViewPayload(payload);
  try {
    contingencyResultsDialog.messageChild(JSON.stringify({
      type: 'CONTINGENCY_BUNDLE',
      payload: slimContingencyBundle(payload)
    }));
  } catch (_e2) {}
  if (viewData) {
    setTimeout(function () {
      if (!contingencyResultsDialog) return;
      try {
        contingencyResultsDialog.messageChild(JSON.stringify({
          type: 'CONTINGENCY_VIEW_DATA',
          payload: viewData
        }));
      } catch (_e3) {}
    }, 300);
  }
  }
  var source = payload && payload.source;
  if (!source) {
    try { source = JSON.parse(sessionStorage.getItem('contingencySource') || 'null'); } catch (_e4) { source = null; }
  }
  if (!source && window.__hubContingencyLive && window.__hubContingencyLive.headers) {
    source = window.__hubContingencyLive;
  }
  if (!source || !source.rows || !source.rows.length) {
    var range = getContingencyRangeValues();
    if (range && range.values && range.values.length > 1) {
      source = { headers: range.values[0], rows: range.values.slice(1) };
    }
  }
  if (source && source.headers && source.rows) {
    setTimeout(function () {
      if (!contingencyResultsDialog) return;
      try {
        contingencyResultsDialog.messageChild(JSON.stringify({
          type: 'CONTINGENCY_SOURCE',
          payload: {
            headers: source.headers,
            rows: source.rows,
            spec: (window.__hubContingencyLive && window.__hubContingencyLive.spec) || window.__hubContingencySpec || null
          }
        }));
      } catch (_e5) {}
    }, 80);
  }
}

(function (hubKey, fn) {
  window.StatisticoHubResults = window.StatisticoHubResults || {};
  window.StatisticoHubResults[hubKey] = function () {
    var gr = window.StatisticoGlobalRange && window.StatisticoGlobalRange.load();
    var table = window.__hubContingencyTable;
    var hasTable = table && Array.isArray(table.headers) && Array.isArray(table.rows) && table.rows.length;
    if (!hasTable && (!gr || !gr.values || gr.values.length < 2)) return false;
    if (!gr || !gr.values) gr = { values: [table.headers].concat(table.rows), address: table.address || '' };
    return fn(gr);
  };
})('contingency', function (gr) {
  var spec = window.__hubContingencySpec || {};
  if (!spec.rowVar) {
    try { spec = JSON.parse(sessionStorage.getItem('contingencyModelSpec') || '{}'); } catch (_e) { spec = {}; }
  }
  var table = window.__hubContingencyTable;
  var headers;
  var rows;
  if (table && Array.isArray(table.headers) && Array.isArray(table.rows) && table.rows.length) {
    headers = table.headers;
    rows = table.rows;
  } else {
    headers = gr.values[0];
    rows = gr.values.slice(1);
  }
  window.__hubContingencyLive = { headers: headers, rows: rows, spec: spec };
  try { sessionStorage.setItem('contingencySource', JSON.stringify({ headers: headers, rows: rows })); } catch (_src) {}
  ensureContingencyEngine(function () {
    var bundle = buildContingencyBundle(headers, rows, spec);
    openContingencyResultsDialog(bundle);
  });
  return true;
});
