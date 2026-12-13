/**
 * Opens Data Sampling from the hub and writes the previewed rows to a new worksheet.
 * The dialog does the draw. This host does not draw again.
 */
(function () {
  var dialog = null;
  var moduleId = 'data-sampling';

  function baseUrl() {
    if (typeof getDialogsBaseUrl === 'function') return getDialogsBaseUrl();
    var href = window.location.href;
    if (href.indexOf('/taskpane/') >= 0) return href.split('/taskpane/')[0] + '/dialogs/views/';
    return window.location.origin + '/dialogs/views/';
  }

  function sourcePayload() {
    var stored = window.__hubSamplingSource;
    if (stored && stored.headers && stored.headers.length && stored.rows && stored.rows.length) {
      return {
        headers: stored.headers,
        rows: stored.rows,
        address: stored.address || '',
        demo: !!stored.demo
      };
    }
    var gr = typeof getGlobalRangePayload === 'function' ? getGlobalRangePayload() : null;
    if (!gr || !gr.values || gr.values.length < 2) {
      return { headers: [], rows: [], address: gr && gr.address ? gr.address : '' };
    }
    return {
      headers: gr.values[0] || [],
      rows: gr.values.slice(1),
      address: gr.address || ''
    };
  }

  function reply(dlg, message) {
    try { dlg.messageChild(JSON.stringify(message)); } catch (e) {}
  }

  function writeSheet(payload) {
    payload = payload || {};
    var values = payload.values;
    if (!values || !values.length || !values[0] || !values[0].length) {
      return Promise.resolve({ ok: false, error: 'There is no sample to write.' });
    }
    if (typeof Excel === 'undefined') {
      return Promise.resolve({ ok: false, error: 'Excel is not available. Nothing was written.' });
    }
    var engine = window.StatisticoSampling;
    return Excel.run(function (ctx) {
      var sheets = ctx.workbook.worksheets;
      sheets.load('items/name');
      return ctx.sync().then(function () {
        var existing = sheets.items.map(function (sheet) { return sheet.name; });
        var problem = engine && engine.worksheetNameProblem
          ? engine.worksheetNameProblem(payload.sheetName, existing)
          : '';
        if (problem) return { ok: false, error: problem };
        var name = String(payload.sheetName).trim();
        var sheet = sheets.add(name);
        var range = sheet.getRangeByIndexes(0, 0, values.length, values[0].length);
        range.values = values;
        range.getRow(0).format.font.bold = true;
        range.format.autofitColumns();
        sheet.activate();
        return ctx.sync().then(function () {
          return { ok: true, sheetName: name, nRows: values.length - 1 };
        });
      });
    }).catch(function (err) {
      return { ok: false, error: (err && err.message) || String(err) };
    });
  }

  function openSamplingFromHub() {
    if (typeof setSelectedModuleCard === 'function') setSelectedModuleCard(moduleId, true);
    var size = (typeof DIALOG_SIZES !== 'undefined' && DIALOG_SIZES.RESULTS)
      ? DIALOG_SIZES.RESULTS
      : { height: 92, width: 70, displayInIframe: false };
    var url = baseUrl() + 'sampling/sampling.html?v=' + Date.now();
    if (!Office || !Office.context || !Office.context.ui || typeof Office.context.ui.displayDialogAsync !== 'function') {
      window.open(url + '&demo=1', '_blank');
      if (typeof setSelectedModuleCard === 'function') setSelectedModuleCard(moduleId, false);
      return true;
    }
    Office.context.ui.displayDialogAsync(url, size, function (result) {
      if (result.status === Office.AsyncResultStatus.Failed) {
        if (typeof setSelectedModuleCard === 'function') setSelectedModuleCard(moduleId, false);
        try {
          window.alert('Could not open Data Sampling.\n\n' + ((result.error && result.error.message) || 'Unknown error'));
        } catch (e) {}
        return;
      }
      dialog = result.value;
      if (window.HubResultsBridge && HubResultsBridge.registerDialog) HubResultsBridge.registerDialog(dialog);
      var sendSource = function () {
        var source = sourcePayload();
        reply(dialog, { type: 'SAMPLING_SOURCE', payload: source });
      };
      dialog.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
        var msg = {};
        try { msg = JSON.parse(arg.message || '{}'); } catch (e) { return; }
        if (msg.action === 'ready' || msg.action === 'requestData') {
          sendSource();
          return;
        }
        if (msg.action === 'createSampleSheet') {
          writeSheet(msg.payload || {}).then(function (res) {
            reply(dialog, {
              type: 'SAMPLING_WRITE_RESULT',
              ok: !!res.ok,
              sheetName: res.sheetName || '',
              nRows: res.nRows || 0,
              error: res.error || ''
            });
          });
          return;
        }
        if (msg.action === 'close' || msg.action === 'cancel') {
          try { dialog.close(); } catch (e2) {}
          dialog = null;
          if (typeof setSelectedModuleCard === 'function') setSelectedModuleCard(moduleId, false);
        }
      });
      dialog.addEventHandler(Office.EventType.DialogEventReceived, function () {
        dialog = null;
        if (typeof setSelectedModuleCard === 'function') setSelectedModuleCard(moduleId, false);
        if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
      });
    });
    return true;
  }

  window.StatisticoHubResults = window.StatisticoHubResults || {};
  window.StatisticoHubResults['data-sampling'] = openSamplingFromHub;
})();
