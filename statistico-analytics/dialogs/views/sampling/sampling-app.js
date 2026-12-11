(function () {
  'use strict';

  var Engine = window.StatisticoSampling;
  var TITLES = {
    input: 'Input',
    random: 'Simple random',
    strat: 'Stratified random',
    sys: 'Systematic',
    review: 'Review & export'
  };
  var HINTS = {
    random: 'Select distinct rows uniformly at random.',
    strat: 'Allocate rows in proportion to each group, then draw at random inside the group.',
    sys: 'Use a random start and a fixed interval in source order.'
  };
  var CONFIG_KEY = 'statistico.sampling.config.v1';

  function qs(id) { return document.getElementById(id); }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"]/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch];
    });
  }
  function blankDraft() {
    return { sizeMode: 'count', count: '200', percent: '20', seed: '42', stratum: '', generated: null };
  }

  var state = {
    sourceHeaders: [],
    sourceRows: [],
    included: [],
    headers: [],
    rows: [],
    address: '',
    demo: false,
    acceptSheet: true,
    method: 'random',
    view: 'input',
    drafts: { random: blankDraft(), strat: blankDraft(), sys: blankDraft() },
    diagnostic: '',
    group: '',
    sheetName: 'Sample_Data',
    savedText: '',
    writtenSignature: '',
    office: false,
    pendingWrite: false
  };

  function draft() { return state.drafts[state.method]; }
  function sourceKey() {
    return [state.address, state.rows.length, state.headers.join('\t')].join('|');
  }
  function numberOrNull(raw) {
    if (raw == null || String(raw).trim() === '') return null;
    var n = Number(raw);
    return isFinite(n) ? n : null;
  }
  function readSize() {
    var mode = draft().sizeMode === 'percent' ? 'percent' : 'count';
    var count = numberOrNull(draft().count);
    var percent = numberOrNull(draft().percent);
    var seed = numberOrNull(draft().seed);
    return Engine.resolveSampleSize({
      sizeMode: mode,
      count: count,
      percent: percent,
      seed: seed,
      rowCount: state.rows.length
    });
  }
  function currentRequest(size) {
    return {
      method: state.method,
      sizeMode: draft().sizeMode,
      n: size.n,
      seed: numberOrNull(draft().seed),
      rowCount: state.rows.length,
      stratumName: state.method === 'strat' ? draft().stratum : '',
      strata: state.method === 'strat' ? columnValues(draft().stratum) : null,
      sourceKey: sourceKey()
    };
  }
  function columnValues(name) {
    var index = state.headers.indexOf(name);
    if (index < 0) return [];
    return state.rows.map(function (row) { return row ? row[index] : null; });
  }
  function columnIndex(name) {
    return state.headers.indexOf(name);
  }
  function projectColumns() {
    var table = Engine.keepColumns(state.sourceHeaders, state.sourceRows, state.included);
    state.headers = table.headers;
    state.rows = table.rows;
  }
  function sameColumns(indexes) {
    if (indexes.length !== state.included.length) return false;
    for (var i = 0; i < indexes.length; i += 1) {
      if (indexes[i] !== state.included[i]) return false;
    }
    return true;
  }
  function setIncluded(indexes, stale) {
    var wanted = {};
    (indexes || []).forEach(function (index) { wanted[index] = true; });
    var next = [];
    state.sourceHeaders.forEach(function (_, index) {
      if (wanted[index]) next.push(index);
    });
    if (sameColumns(next)) {
      render();
      return;
    }
    state.included = next;
    projectColumns();
    ['random', 'strat', 'sys'].forEach(function (key) {
      if (state.drafts[key].stratum && state.headers.indexOf(state.drafts[key].stratum) < 0) state.drafts[key].stratum = '';
    });
    if (state.diagnostic && state.headers.indexOf(state.diagnostic) < 0) state.diagnostic = '';
    if (state.group && state.headers.indexOf(state.group) < 0) state.group = '';
    if (stale) markStale('Columns changed. Generate a new sample before exporting.');
    else render();
  }
  function columnKind(index) {
    var profile = Engine.columnProfile(state.sourceRows, index);
    if (profile.present && profile.numeric === profile.present) return 'num';
    return profile.present ? 'cat' : 'unk';
  }
  function renderInput() {
    var numeric = 0;
    var other = 0;
    var available = [];
    state.sourceHeaders.forEach(function (name, index) {
      var kind = columnKind(index);
      if (kind === 'num') numeric += 1;
      else other += 1;
      if (state.included.indexOf(index) >= 0) return;
      var profile = Engine.columnProfile(state.sourceRows, index);
      available.push(
        '<button type="button" class="samp-var" data-add="' + index + '">'
        + '<span class="samp-var-mark ' + kind + '">' + (kind === 'num' ? 'N' : 'C') + '</span>'
        + '<span class="samp-var-copy"><strong>' + esc(name) + '</strong><small>'
        + profile.present + ' values' + (profile.present ? ' · ' + profile.distinct + ' distinct' : '')
        + '</small></span></button>'
      );
    });
    qs('varsSummary').textContent = state.sourceHeaders.length ? (numeric + ' numeric · ' + other + ' other') : '';
    qs('includedCount').textContent = state.sourceHeaders.length ? (state.included.length + ' of ' + state.sourceHeaders.length) : '';
    qs('availableList').innerHTML = available.length
      ? available.join('')
      : '<p class="samp-note">All columns are in the sample.</p>';
    qs('includedList').innerHTML = state.included.length
      ? state.included.map(function (index) {
        var kind = columnKind(index);
        var name = state.sourceHeaders[index];
        return '<div class="samp-chip"><span class="samp-var-mark ' + kind + '">' + (kind === 'num' ? 'N' : 'C') + '</span><strong>'
          + esc(name) + '</strong><button type="button" class="samp-chip-x" data-remove="' + index + '" aria-label="Remove ' + esc(name) + '">×</button></div>';
      }).join('')
      : '<p class="samp-note">Keep at least one column.</p>';
    qs('btnContinue').disabled = !state.included.length;
  }
  function exportCheck() {
    var size = readSize();
    if (!size.ok) return size;
    if (state.method === 'strat' && !draft().stratum) {
      return { ok: false, message: 'Choose a stratification variable.' };
    }
    return Engine.canExport(draft().generated, currentRequest(size));
  }
  function send(action, payload) {
    var message = JSON.stringify({ action: action, payload: payload || {} });
    try {
      if (state.office && Office.context && Office.context.ui && Office.context.ui.messageParent) {
        Office.context.ui.messageParent(message);
      }
    } catch (e) {}
  }
  function formatStat(value) {
    if (value == null || !isFinite(value)) return '—';
    return value.toFixed(2);
  }
  function setStatus(text, warn) {
    var el = qs('status');
    el.textContent = text;
    el.className = 'samp-status' + (warn ? ' warn' : '');
  }
  function fillSelect(select, names, selected) {
    var options = names.slice();
    select.innerHTML = options.map(function (name) {
      return '<option value="' + esc(name) + '">' + esc(name) + '</option>';
    }).join('');
    if (selected && options.indexOf(selected) >= 0) select.value = selected;
    else if (options.length) select.selectedIndex = 0;
    return select.value || '';
  }
  function numericColumns() {
    var found = [];
    state.headers.forEach(function (name, index) {
      var profile = Engine.columnProfile(state.rows, index);
      if (profile.present && profile.numeric === profile.present) found.push(name);
    });
    return found;
  }
  function preferredStratum() {
    var best = '';
    var bestDistinct = Infinity;
    state.headers.forEach(function (name, index) {
      var profile = Engine.columnProfile(state.rows, index);
      if (profile.distinct < 2 || profile.distinct >= bestDistinct) return;
      bestDistinct = profile.distinct;
      best = name;
    });
    return best || (state.headers[0] || '');
  }
  function groupColumns() {
    var found = [];
    state.headers.forEach(function (name, index) {
      var profile = Engine.columnProfile(state.rows, index);
      if (profile.distinct >= 1 && profile.distinct <= Math.max(12, Math.round(state.rows.length * 0.5))) found.push(name);
    });
    return found.length ? found : state.headers.slice();
  }
  function ensureColumns() {
    var numbers = numericColumns().slice().sort(function (a, b) {
      var ap = Engine.columnProfile(state.rows, state.headers.indexOf(a));
      var bp = Engine.columnProfile(state.rows, state.headers.indexOf(b));
      var aKey = ap.distinct >= state.rows.length ? 1 : 0;
      var bKey = bp.distinct >= state.rows.length ? 1 : 0;
      return aKey - bKey;
    });
    var groups = groupColumns();
    state.diagnostic = fillSelect(qs('diagnosticInput'), numbers, state.diagnostic);
    if (state.method === 'strat') {
      if (!draft().stratum) draft().stratum = preferredStratum();
      draft().stratum = fillSelect(qs('stratumInput'), state.headers, draft().stratum);
      state.group = draft().stratum;
      qs('groupInput').innerHTML = '<option>' + esc(draft().stratum || '—') + '</option>';
      qs('groupInput').disabled = true;
    } else {
      state.group = fillSelect(qs('groupInput'), groups, state.group);
      qs('groupInput').disabled = false;
    }
    qs('diagnosticField').hidden = !numbers.length;
    qs('groupField').hidden = !state.headers.length;
  }
  function syncHeader() {
    if (!window.StatisticoHeader) return;
    try {
      StatisticoHeader.updateTitle(TITLES[state.view] || 'Data Sampling');
      StatisticoHeader.updateVariable(state.demo ? 'Demo data' : (state.address || 'Active Range'), state.rows.length);
      if (typeof StatisticoHeader.setDemoRun === 'function') StatisticoHeader.setDemoRun(state.demo);
      if (typeof StatisticoHeader.showDemoFlag === 'function') StatisticoHeader.showDemoFlag();
    } catch (e) {}
  }
  function paintNav() {
    document.querySelectorAll('#sidebarNav [data-view]').forEach(function (button) {
      var on = button.getAttribute('data-view') === state.view;
      button.classList.toggle('active', on);
      if (on) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    var ready = exportCheck().ok;
    qs('nav-review').disabled = !ready;
    qs('reviewNext').disabled = !ready;
  }
  function renderChart(keys, indices) {
    if (!keys.length) {
      qs('chart').innerHTML = '<p class="samp-note">No column is available for group composition.</p>';
      return;
    }
    var shares = Engine.groupShares(keys, indices);
    qs('chart').innerHTML = shares.map(function (row) {
      var sampleText = indices && indices.length ? row.samplePct.toFixed(1) + '%' : '—';
      return '<div class="samp-group"><strong>' + esc(row.key) + '</strong>'
        + '<div class="samp-barrow"><div class="samp-track"><div class="samp-bar source" style="width:' + Math.min(100, row.sourcePct) + '%"></div></div><span>' + row.sourcePct.toFixed(1) + '%</span></div>'
        + '<div class="samp-barrow"><div class="samp-track"><div class="samp-bar sample" style="width:' + (indices && indices.length ? Math.min(100, row.samplePct) : 0) + '%"></div></div><span>' + sampleText + '</span></div></div>';
    }).join('');
  }
  function renderPreview(indices) {
    var headers = state.headers;
    qs('previewHead').innerHTML = '<tr>' + headers.map(function (name) { return '<th>' + esc(name) + '</th>'; }).join('') + '</tr>';
    var shown = (indices || []).slice(0, 8);
    qs('previewBody').innerHTML = shown.map(function (index) {
      var row = state.rows[index] || [];
      return '<tr>' + headers.map(function (_, column) {
        var cell = row[column];
        var text = cell == null ? '' : (typeof cell === 'number' && isFinite(cell) ? String(cell) : String(cell));
        return '<td>' + esc(text) + '</td>';
      }).join('') + '</tr>';
    }).join('');
  }
  function renderAllocation(generated) {
    var wrap = qs('allocationWrap');
    if (!generated || !generated.allocation) {
      wrap.hidden = true;
      qs('allocationBody').innerHTML = '';
      return;
    }
    wrap.hidden = false;
    qs('allocationBody').innerHTML = generated.allocation.map(function (row) {
      return '<tr><td>' + esc(row.key) + '</td><td>' + row.source + '</td><td>' + row.allocated + '</td><td>' + row.selected + '</td></tr>';
    }).join('');
  }
  function render() {
    var size = readSize();
    var check = exportCheck();
    var generated = check.ok ? draft().generated : null;
    var indices = generated ? generated.indices : null;
    ensureColumns();
    qs('countField').hidden = draft().sizeMode === 'percent';
    qs('percentField').hidden = draft().sizeMode !== 'percent';
    qs('countInput').value = draft().count;
    qs('percentInput').value = draft().percent;
    qs('seedInput').value = draft().seed;
    qs('countInput').max = state.rows.length || 1;
    document.querySelectorAll('input[name="sizeMode"]').forEach(function (input) {
      input.checked = input.value === draft().sizeMode;
    });
    qs('stratumField').hidden = state.method !== 'strat';
    qs('systematicNote').hidden = state.method !== 'sys';
    qs('methodHint').textContent = HINTS[state.method] || '';
    qs('sizeNote').textContent = size.ok ? (size.note || (size.n + ' rows · ' + size.fractionText + ' of the source.')) : (state.rows.length ? size.message : '');
    qs('sourceLine').textContent = state.sourceRows.length
      ? (state.sourceRows.length.toLocaleString() + ' rows · ' + state.headers.length + ' of ' + state.sourceHeaders.length + ' columns · ' + (state.address || 'Active Range'))
      : 'No source loaded. Load demo data, or open this module from a worksheet range.';
    qs('sourceCount').textContent = state.rows.length ? state.rows.length.toLocaleString() : '—';
    qs('sampleCount').textContent = indices ? indices.length.toLocaleString() : '—';
    qs('fraction').textContent = indices && size.ok ? size.fractionText : '—';
    var diag = columnIndex(state.diagnostic);
    var sourceStats = diag >= 0 ? Engine.meanSd(Engine.numericValues(state.rows, null, diag)) : { mean: null, sd: null };
    var sampleStats = diag >= 0 && indices ? Engine.meanSd(Engine.numericValues(state.rows, indices, diag)) : { mean: null, sd: null };
    qs('compareCol').textContent = state.diagnostic || 'Value';
    qs('sourceMean').textContent = formatStat(sourceStats.mean);
    qs('sourceSD').textContent = formatStat(sourceStats.sd);
    qs('sampleMean').textContent = formatStat(sampleStats.mean);
    qs('sampleSD').textContent = formatStat(sampleStats.sd);
    var groupName = state.method === 'strat' ? draft().stratum : state.group;
    renderChart(columnValues(groupName), indices);
    renderAllocation(generated && state.method === 'strat' ? generated : null);
    renderPreview(indices);
    var onInput = state.view === 'input';
    var onReview = state.view === 'review';
    renderInput();
    qs('inputPanel').hidden = !onInput;
    qs('methodGrid').hidden = onInput;
    qs('inputActions').hidden = !onInput;
    qs('configure').hidden = onReview;
    qs('reviewPanel').hidden = !onReview;
    qs('methodActions').hidden = onInput || onReview;
    qs('reviewActions').hidden = !onReview;
    qs('inspectTitle').textContent = state.view === 'review' ? 'Selected sample' : 'Inspect sample';
    qs('footerStatus').textContent = state.view === 'review'
      ? 'Export uses this generated sample. It does not draw again.'
      : 'Generate updates the preview only.';
    qs('btnResample').disabled = !check.ok;
    qs('btnExport').disabled = !check.ok || state.pendingWrite;
    qs('btnRange').hidden = !(state.demo && state.office);
    var methodLabel = TITLES[state.method];
    if (check.ok) {
      qs('reviewState').textContent = indices.length + ' selected rows · seed ' + draft().seed + ' · ' + methodLabel + '. Source order is preserved.';
      qs('reviewCount').textContent = String(indices.length);
      qs('reviewSeed').textContent = String(draft().seed);
      qs('reviewMethod').textContent = methodLabel;
    } else {
      qs('reviewState').textContent = 'Generate a current sample first.';
      qs('reviewCount').textContent = '—';
      qs('reviewSeed').textContent = '—';
      qs('reviewMethod').textContent = '—';
    }
    if (state.office) {
      qs('btnExport').textContent = 'Create sample worksheet';
      qs('btnSave').textContent = 'Save configuration';
      qs('exportNote').textContent = 'Create sample worksheet writes these rows to a new sheet. Save configuration does not write data. The original worksheet stays unchanged.';
    } else {
      qs('btnExport').textContent = 'Export demo sample (CSV)';
      qs('btnSave').textContent = 'Save configuration (JSON)';
      qs('exportNote').textContent = 'This browser preview is not connected to Excel. CSV is the selected rows. JSON is the configuration only.';
    }
    paintNav();
    syncHeader();
  }
  function markStale(message) {
    setStatus(message || 'Settings changed. Generate a new sample before exporting.', true);
    render();
  }
  function showView(view) {
    if (view === 'input') {
      state.view = 'input';
      render();
      if (!state.sourceHeaders.length) setStatus('Load demo data, or open this module from a worksheet range.');
      else if (state.included.length === state.sourceHeaders.length) setStatus('All columns start in the sample. Remove a column to leave it out. Nothing is written.');
      else setStatus(state.included.length + ' of ' + state.sourceHeaders.length + ' columns are in the sample. Nothing is written.');
      return;
    }
    if (view === 'review') {
      var check = exportCheck();
      if (!check.ok) {
        setStatus(check.message, true);
        render();
        return;
      }
      state.view = 'review';
      render();
      return;
    }
    if (!state.headers.length) {
      state.view = 'input';
      setStatus('Keep at least one column.', true);
      render();
      return;
    }
    var fromInput = state.view === 'input';
    var previous = state.method;
    var previousDraft = state.drafts[previous];
    var hadSample = !!(previousDraft && previousDraft.generated);
    state.method = view;
    state.view = view;
    var nextReady = exportCheck().ok;
    render();
    if (previous !== view && hadSample && !nextReady) {
      setStatus('The preview now follows ' + TITLES[view] + '. The ' + TITLES[previous] + ' sample stays on that method. Generate a new sample before exporting.', true);
    } else if ((previous !== view || fromInput) && nextReady) {
      setStatus(TITLES[view] + ' sample is current · seed ' + draft().seed + '. No data written.');
    } else if (previous !== view || fromInput) {
      setStatus(HINTS[view] + ' Generate sample updates the preview only.');
    }
  }
  function generate() {
    var size = readSize();
    if (!size.ok) {
      markStale(size.message);
      return;
    }
    if (!state.rows.length) {
      markStale('Load demo data or open this module with a worksheet range.');
      return;
    }
    if (!state.headers.length) {
      state.view = 'input';
      markStale('Keep at least one column.');
      return;
    }
    if (state.method === 'strat' && !draft().stratum) {
      markStale('Choose a stratification variable.');
      return;
    }
    var request = currentRequest(size);
    var result = Engine.sample(request);
    if (!result.ok) {
      markStale(result.message);
      return;
    }
    draft().generated = result;
    var warning = result.warnings && result.warnings.length ? ' Warning: at least one group received no sampled rows.' : '';
    var interval = result.interval != null ? ' Interval ' + result.interval.toFixed(3) + '.' : '';
    setStatus('Sample generated: ' + result.n.toLocaleString() + ' distinct rows · ' + TITLES[state.method] + ' · seed ' + result.seed + '.' + interval + ' No data written.' + warning, !!warning);
    render();
  }
  function resample() {
    if (!exportCheck().ok) return;
    var next = (Number(draft().seed) + 1) >>> 0;
    draft().seed = String(next);
    generate();
    setStatus('Resample used seed ' + next + '. ' + qs('status').textContent);
  }
  function configObject() {
    var size = readSize();
    return {
      version: 1,
      module: 'data-sampling',
      method: state.method,
      sizeMode: draft().sizeMode,
      count: draft().count,
      percent: draft().percent,
      resolvedRows: size.ok ? size.n : null,
      seed: draft().seed,
      stratumVariable: draft().stratum,
      diagnosticVariable: state.diagnostic,
      groupVariable: state.group,
      sheetName: state.sheetName,
      includedColumns: state.included.map(function (index) { return state.sourceHeaders[index]; }),
      source: {
        address: state.address,
        rows: state.sourceRows.length,
        headers: state.sourceHeaders.slice()
      }
    };
  }
  function download(name, type, content) {
    var url = URL.createObjectURL(new Blob([content], { type: type }));
    var link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function saveConfig() {
    var payload = configObject();
    var stored = JSON.stringify(payload);
    var pretty = JSON.stringify(payload, null, 2);
    try { localStorage.setItem(CONFIG_KEY, stored); } catch (e) {}
    state.savedText = stored;
    if (!state.office) download('sampling-config.json', 'application/json', pretty);
    setStatus('Configuration saved. No worksheet was written.');
    render();
  }
  function loadConfig() {
    var text = '';
    try { text = localStorage.getItem(CONFIG_KEY) || ''; } catch (e) {}
    if (!text) {
      setStatus('No saved configuration is stored in this dialog.', true);
      return;
    }
    var parsed;
    try { parsed = JSON.parse(text); } catch (e2) {
      setStatus('The saved configuration could not be read.', true);
      return;
    }
    if (!parsed || parsed.module !== 'data-sampling' || !state.drafts[parsed.method]) {
      setStatus('This configuration is not a Data Sampling setup.', true);
      return;
    }
    if (Array.isArray(parsed.includedColumns) && parsed.includedColumns.length) {
      var indexes = [];
      parsed.includedColumns.forEach(function (name) {
        var index = state.sourceHeaders.indexOf(name);
        if (index >= 0 && indexes.indexOf(index) < 0) indexes.push(index);
      });
      if (!indexes.length) {
        setStatus('The saved columns are not in the current source. Nothing was generated.', true);
        return;
      }
      setIncluded(indexes, false);
    }
    if (parsed.stratumVariable && state.headers.indexOf(parsed.stratumVariable) < 0 && parsed.method === 'strat') {
      setStatus('The saved stratification column "' + parsed.stratumVariable + '" is not in the current source. Nothing was generated.', true);
      return;
    }
    var target = state.drafts[parsed.method];
    target.sizeMode = parsed.sizeMode === 'percent' ? 'percent' : 'count';
    if (parsed.count != null) target.count = String(parsed.count);
    if (parsed.percent != null) target.percent = String(parsed.percent);
    if (parsed.seed != null) target.seed = String(parsed.seed);
    if (parsed.stratumVariable) target.stratum = parsed.stratumVariable;
    target.generated = null;
    state.method = parsed.method;
    state.view = parsed.method;
    if (parsed.diagnosticVariable && state.headers.indexOf(parsed.diagnosticVariable) >= 0) state.diagnostic = parsed.diagnosticVariable;
    if (parsed.groupVariable && state.headers.indexOf(parsed.groupVariable) >= 0) state.group = parsed.groupVariable;
    if (parsed.sheetName) state.sheetName = parsed.sheetName;
    qs('sheetName').value = state.sheetName;
    setStatus('Configuration loaded. Generate a sample before exporting. Nothing was written.');
    render();
    state.savedText = JSON.stringify(configObject());
  }
  function selectedMatrix() {
    var check = exportCheck();
    if (!check.ok) return null;
    return Engine.sheetValues(state.headers, state.rows, check.indices);
  }
  function exportSample() {
    var matrix = selectedMatrix();
    if (!matrix) {
      setStatus(exportCheck().message, true);
      return;
    }
    if (!state.office) {
      download('sampling-demo.csv', 'text/csv', Engine.toCsv(matrix));
      setStatus('Downloaded sampling-demo.csv with ' + (matrix.length - 1) + ' rows. This is not an Excel worksheet.');
      return;
    }
    var name = qs('sheetName').value;
    state.sheetName = name;
    state.pendingWrite = true;
    render();
    setStatus('Creating worksheet "' + String(name).trim() + '"…');
    send('createSampleSheet', { sheetName: name, values: matrix });
  }
  function applySource(headers, rows, address, demo) {
    state.sourceHeaders = (headers || []).slice();
    state.sourceRows = rows || [];
    state.included = state.sourceHeaders.map(function (_, index) { return index; });
    projectColumns();
    state.address = address || '';
    state.demo = !!demo;
    state.drafts = { random: blankDraft(), strat: blankDraft(), sys: blankDraft() };
    if (state.rows.length && state.rows.length < 200) state.drafts.random.count = String(state.rows.length);
    ['strat', 'sys'].forEach(function (key) { state.drafts[key].count = state.drafts.random.count; });
    state.diagnostic = '';
    state.group = '';
    state.method = 'random';
    state.view = 'input';
    setStatus(demo
      ? 'Demo data loaded. Generate sample updates the preview only. The worksheet is not changed.'
      : 'Active Range loaded. Generate sample updates the preview only. The worksheet is not changed.');
    render();
    state.savedText = JSON.stringify(configObject());
    state.writtenSignature = '';
  }
  function loadDemo() {
    if (draft().generated && !window.confirm('Load demo data replaces the source in this dialog. The worksheet is not changed.')) return;
    state.acceptSheet = false;
    var table = Engine.demoTable();
    applySource(table.headers, table.rows, table.address, true);
  }
  function unsaved() {
    try { return JSON.stringify(configObject()) !== state.savedText; } catch (e) { return false; }
  }
  function closeModule() {
    var check = exportCheck();
    var notes = [];
    if (check.ok && state.writtenSignature !== draft().generated.signature) notes.push('The current sample has not been confirmed as written');
    if (unsaved()) notes.push('the configuration may be unsaved');
    if (notes.length && !window.confirm(notes.join(', and ') + '. Close anyway?')) return;
    send('close');
    if (!state.office) window.close();
  }
  function onParentMessage(raw) {
    var msg;
    try { msg = JSON.parse(raw || '{}'); } catch (e) { return; }
    if (msg.type === 'SAMPLING_SOURCE') {
      var payload = msg.payload || {};
      if (state.demo && !state.acceptSheet && !payload.force) return;
      applySource(payload.headers || [], payload.rows || [], payload.address || '', false);
      return;
    }
    if (msg.type === 'SAMPLING_WRITE_RESULT') {
      state.pendingWrite = false;
      if (msg.ok) {
        if (draft().generated) state.writtenSignature = draft().generated.signature;
        setStatus('Created worksheet "' + msg.sheetName + '" with ' + msg.nRows + ' rows. The original worksheet was not changed.');
      } else {
        setStatus(msg.error || 'The worksheet was not created.', true);
      }
      render();
    }
  }
  function bind() {
    document.querySelectorAll('#sidebarNav [data-view]').forEach(function (button) {
      button.addEventListener('click', function () { showView(button.getAttribute('data-view')); });
    });
    qs('reviewNext').addEventListener('click', function () { showView('review'); });
    qs('backMethod').addEventListener('click', function () { showView(state.method); });
    qs('countInput').addEventListener('input', function () { draft().count = qs('countInput').value; markStale(); });
    qs('percentInput').addEventListener('input', function () { draft().percent = qs('percentInput').value; markStale(); });
    qs('seedInput').addEventListener('input', function () { draft().seed = qs('seedInput').value; markStale(); });
    qs('stratumInput').addEventListener('change', function () { draft().stratum = qs('stratumInput').value; markStale(); });
    document.querySelectorAll('input[name="sizeMode"]').forEach(function (input) {
      input.addEventListener('change', function () {
        if (!input.checked) return;
        draft().sizeMode = input.value;
        markStale();
      });
    });
    qs('diagnosticInput').addEventListener('change', function () {
      state.diagnostic = qs('diagnosticInput').value;
      render();
    });
    qs('groupInput').addEventListener('change', function () {
      if (state.method === 'strat') return;
      state.group = qs('groupInput').value;
      render();
    });
    qs('sheetName').addEventListener('input', function () { state.sheetName = qs('sheetName').value; });
    qs('btnGenerate').addEventListener('click', generate);
    qs('btnResample').addEventListener('click', resample);
    qs('btnSave').addEventListener('click', saveConfig);
    qs('btnExport').addEventListener('click', exportSample);
    qs('availableList').addEventListener('click', function (event) {
      var button = event.target.closest('[data-add]');
      if (!button) return;
      setIncluded(state.included.concat([Number(button.getAttribute('data-add'))]), true);
    });
    qs('includedList').addEventListener('click', function (event) {
      var button = event.target.closest('[data-remove]');
      if (!button) return;
      var index = Number(button.getAttribute('data-remove'));
      setIncluded(state.included.filter(function (item) { return item !== index; }), true);
    });
    qs('btnIncludeAll').addEventListener('click', function () {
      setIncluded(state.sourceHeaders.map(function (_, index) { return index; }), true);
    });
    qs('btnContinue').addEventListener('click', function () { showView(state.method || 'random'); });
    qs('btnDemo').addEventListener('click', loadDemo);
    qs('btnRange').addEventListener('click', function () {
      state.acceptSheet = true;
      state.demo = false;
      send('requestData');
      setStatus('Waiting for the Active Range…');
    });
    qs('btnClose').addEventListener('click', closeModule);
    var saveBtn = qs('btnSave');
    var loadBtn = document.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = 'cfg-btn';
    loadBtn.id = 'btnLoad';
    loadBtn.textContent = 'Load saved configuration';
    loadBtn.addEventListener('click', loadConfig);
    saveBtn.insertAdjacentElement('beforebegin', loadBtn);
  }
  function registerGuide() {
    if (!window.StatisticoHeader || typeof StatisticoHeader._ensureModuleGuideScript !== 'function') return;
    StatisticoHeader._ensureModuleGuideScript(function () {
      var guide = window.StatisticoModuleGuide;
      if (!guide || typeof guide.register !== 'function') return;
      guide.register('sampling', {
        title: 'Data Sampling',
        lead: 'Data Sampling draws a reproducible subset of the current rows. The same order, options, and seed select the same rows. The original worksheet is not changed.',
        sections: [
          {
            id: 'does',
            title: 'What it does',
            paragraphs: [
              'Input lists every column from the current range, and all of them start in the sample. Remove a column to leave it out of the preview and the new worksheet.',
              'Simple random selects distinct rows with equal probability. Stratified random splits the rows by a column you choose, allocates the sample in proportion to those groups, and draws at random inside each group. Systematic sampling steps through the current row order from a random start.',
              'Generate sample updates the preview only. Create sample worksheet writes that same preview to a new worksheet.'
            ]
          },
          {
            id: 'cautions',
            title: 'Assumptions and cautions',
            items: [
              'A blank stratification cell is its own group. A rare group can receive zero rows. The module does not force one row into every group.',
              'Systematic sampling follows the current order. A repeating pattern in that order can make the sample unrepresentative.',
              'A similar mean or a similar group mix does not prove the sample represents a larger population.',
              'With replacement, cluster sampling, and a training/testing split are not in this version.'
            ]
          }
        ]
      });
    });
  }
  function boot() {
    if (window.StatisticoHeader) {
      StatisticoHeader.init('sampling', '', 0, 'sampling');
    }
    if (window.StatisticoBrandLogo && StatisticoBrandLogo.mountAll) {
      StatisticoBrandLogo.mountAll(qs('sidebarNav'));
    }
    registerGuide();
    bind();
    render();
    if (/(?:^|[?&])demo=1(?:&|$)/.test(location.search)) loadDemo();
    if (typeof Office !== 'undefined' && Office.onReady) {
      Office.onReady(function () {
        state.office = true;
        try {
          Office.context.ui.addHandlerAsync(Office.EventType.DialogParentMessageReceived, function (arg) {
            onParentMessage(arg.message);
          });
        } catch (e) {}
        render();
        send('ready');
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
