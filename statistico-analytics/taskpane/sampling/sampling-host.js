/**
 * Opens Data Sampling from the hub and writes the reviewed worksheets.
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

  var writing = false;

  function sameWritten(expected, actual) {
    if (expected == null || expected === '') return actual == null || actual === '';
    var left = typeof expected === 'string' && expected.charAt(0) === "'" ? expected.slice(1) : expected;
    if (left === actual) return true;
    return String(left) === String(actual);
  }

  function columnTextFormat(rowCount) {
    var format = [];
    var i;
    for (i = 0; i < rowCount; i++) format.push(['@']);
    return format;
  }

  function writeWorkbook(payload) {
    payload = payload || {};
    var requested = payload.sheets || [];
    if (!requested.length) return Promise.resolve({ ok: false, error: 'There is no sample to write.' });
    if (writing) return Promise.resolve({ ok: false, error: 'A worksheet export is already running. Nothing else was written.' });
    if (typeof Excel === 'undefined') return Promise.resolve({ ok: false, error: 'Excel is not available. Nothing was written.' });
    var engine = window.StatisticoSampling;
    if (!engine || typeof engine.proposeWorkbookNames !== 'function' || typeof engine.sourceFingerprint !== 'function') {
      return Promise.resolve({ ok: false, error: 'The sampling writer is not available. Nothing was written.' });
    }
    if (!payload.demo) {
      var live = sourcePayload();
      var round = { headers: live.headers || [], rows: live.rows || [] };
      try { round = JSON.parse(JSON.stringify(round)); } catch (e) {}
      if (round.rows.length !== payload.rowCount) {
        return Promise.resolve({ ok: false, error: 'The source now has ' + round.rows.length.toLocaleString() + ' rows. This review used ' + Number(payload.rowCount).toLocaleString() + '. Review the sample again. Nothing was written.' });
      }
      if ((live.address || '') !== (payload.address || '')) {
        return Promise.resolve({ ok: false, error: 'The source range changed after this review. Review the sample again. Nothing was written.' });
      }
      if (engine.sourceFingerprint(round.headers, round.rows) !== payload.fingerprint) {
        return Promise.resolve({ ok: false, error: 'The source values changed after this review. Review the sample again. Nothing was written.' });
      }
    }
    writing = true;
    return Excel.run(function (ctx) {
      var worksheets = ctx.workbook.worksheets;
      worksheets.load('items/name');
      return ctx.sync().then(function () {
        var existing = worksheets.items.map(function (sheet) { return sheet.name; });
        var proposed = engine.proposeWorkbookNames(requested.map(function (sheet) { return sheet.role; }), existing);
        if (!proposed.ok) return { ok: false, error: proposed.message || 'The worksheet names could not be reserved. Nothing was written.' };
        var created = [];
        var runColor = engine.tabColorForSuffix ? engine.tabColorForSuffix(proposed.suffix) : '';
        function fail(message) {
          return { ok: false, error: message + ' ' + engine.exportRecovery(created.map(function (item) { return item.name; })) };
        }
        function writeAt(index) {
          if (index >= requested.length) {
            var sample = null;
            created.forEach(function (item) {
              if (!sample && (item.role === 'training' || item.role === 'sample')) sample = item;
            });
            if (sample) sample.sheet.activate();
            return ctx.sync().then(function () {
              return {
                ok: true,
                signature: payload.signature || '',
                activated: sample ? sample.name : created[0].name,
                sheets: created.map(function (item) { return { name: item.name, role: item.role, rows: item.rows }; })
              };
            });
          }
          var spec = requested[index];
          var values = spec.values;
          var name = proposed.names[index];
          if (!values || !values.length || !values[0] || !values[0].length) return fail('A worksheet was empty.');
          if (values.length > 1048576 || values[0].length > 16384) return fail('A worksheet would exceed Excel’s size limit.');
          var sheet = worksheets.add(name);
          if (runColor) sheet.tabColor = runColor;
          var range = sheet.getRangeByIndexes(0, 0, values.length, values[0].length);
          return ctx.sync().then(function () {
            created.push({
              name: name,
              role: spec.role,
              rows: (spec.role === 'report' || spec.role === 'splitReport') ? null : values.length - 1,
              sheet: sheet
            });
            range.values = values;
            if (spec.boldHeader) range.getRow(0).format.font.bold = true;
            (spec.boldRows || []).forEach(function (rowIndex) {
              if (rowIndex >= 0 && rowIndex < values.length) range.getRow(rowIndex).format.font.bold = true;
            });
            range.format.autofitColumns();
            return ctx.sync().then(function () {
              (spec.textColumns || []).forEach(function (col) {
                if (col >= 0 && col < values[0].length) {
                  sheet.getRangeByIndexes(0, col, values.length, 1).numberFormat = columnTextFormat(values.length);
                }
              });
              return ctx.sync().catch(function () { return null; });
            });
          }).then(function () {
            var check = sheet.getRangeByIndexes(0, 0, values.length, Math.max(values[0].length, (spec.idColumn || 0) + 1));
            check.load('values');
            return ctx.sync().then(function () {
              if (!check.values || check.values.length !== values.length) return fail('Worksheet "' + name + '" did not keep ' + values.length + ' rows.');
              var idColumn = spec.idColumn;
              if (Number.isInteger(idColumn) && idColumn >= 0) {
                var r;
                for (r = 0; r < values.length; r++) {
                  var actual = check.values[r] ? check.values[r][idColumn] : null;
                  if (!sameWritten(values[r][idColumn], actual)) {
                    return fail('Worksheet "' + name + '" did not keep the identifier in row ' + (r + 1) + '.');
                  }
                }
              }
              return writeAt(index + 1);
            });
          }).catch(function (err) {
            return fail((err && err.message) || String(err));
          });
        }
        return writeAt(0);
      });
    }).then(function (res) {
      writing = false;
      return res || { ok: false, error: 'The worksheets were not created. Nothing was written. The source was not changed.' };
    }).catch(function (err) {
      writing = false;
      return { ok: false, error: ((err && err.message) || String(err)) + ' ' + engine.exportRecovery([]) };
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
        if (msg.action === 'listSheetNames') {
          if (typeof Excel === 'undefined') {
            reply(dialog, { type: 'SAMPLING_SHEET_NAMES', names: [] });
            return;
          }
          Excel.run(function (ctx) {
            var sheets = ctx.workbook.worksheets;
            sheets.load('items/name');
            return ctx.sync().then(function () {
              return sheets.items.map(function (sheet) { return sheet.name; });
            });
          }).then(function (names) {
            reply(dialog, { type: 'SAMPLING_SHEET_NAMES', names: names || [] });
          }).catch(function () {
            reply(dialog, { type: 'SAMPLING_SHEET_NAMES', names: [] });
          });
          return;
        }
        if (msg.action === 'createSampleWorkbook') {
          writeWorkbook(msg.payload || {}).then(function (res) {
            reply(dialog, {
              type: 'SAMPLING_WRITE_RESULT',
              ok: !!res.ok,
              signature: res.signature || '',
              activated: res.activated || '',
              sheets: res.sheets || [],
              error: res.error || ''
            });
          });
          return;
        }
        if (msg.action === 'createSampleSheet') {
          reply(dialog, {
            type: 'SAMPLING_WRITE_RESULT',
            ok: false,
            error: 'Reopen Data Sampling to write the reviewed worksheets. Nothing was written.'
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
