(function () {
  'use strict';

  var Engine = window.StatisticoSampling;
  var TITLES = {
    random: 'Simple random',
    strat: 'Stratified random',
    sys: 'Systematic',
    cluster: 'Cluster sampling',
    split: 'Train/test split',
    review: 'Review & export'
  };
  var HINTS = {
    random: 'Select distinct rows uniformly at random.',
    strat: 'Allocate rows in proportion to each group, then draw at random inside the group.',
    sys: 'Use a random start and a fixed interval in source order.',
    cluster: 'Select whole clusters. Every eligible row in a selected cluster is included.',
    split: 'Every eligible row goes to training or test.'
  };
  var JOINT = '__joint__';
  var FIT_DRAWS = 5000;

  function qs(id) { return document.getElementById(id); }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"]/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch];
    });
  }
  function blankDraft() {
    return {
      sizeMode: 'count', count: '200', percent: '20', seed: '42', stratum: '', strataList: null, generated: null,
      replacement: false, draws: '',
      splitMode: 'percent', splitPercent: '80', splitCount: '', splitStrategy: 'random', classField: '', entityField: '',
      clusterField: '', clusterK: ''
    };
  }

  var state = {
    headers: [],
    rows: [],
    address: '',
    demo: false,
    acceptSheet: true,
    method: 'random',
    view: 'random',
    drafts: { random: blankDraft(), strat: blankDraft(), sys: blankDraft(), cluster: blankDraft(), split: blankDraft() },
    clusterSort: 'id',
    clusterSortDir: 1,
    clusterView: 'overall',
    drawView: 'order',
    diagnostic: '',
    group: '',
    groupPicked: false,
    inspectTab: 'num',
    meanMode: 'overall',
    roles: {},
    exportReport: true,
    exportRemainder: false,
    existingSheets: [],
    drawnFingerprint: '',
    notice: '',
    noticeWarn: false,
    writeTimer: 0,
    writeToken: 0,
    writtenSignature: '',
    office: false,
    pendingWrite: false,
    sourceVersion: 0,
    fitSerial: { num: 0, cat: 0 },
    fitCache: { num: null, cat: null },
    fitJob: { num: '', cat: '' },
    fitBlock: { num: null, cat: null },
    gapStat: 'mean',
    gapSerial: { num: 0, cat: 0 },
    gapCache: { num: null, cat: null },
    gapJob: { num: '', cat: '' },
    dist: null,
    patternPrev: null,
    patternPin: '',
    patternZoom: '',
    patternQuery: '',
    patternIdsOpen: false,
    patternCards: null,
    patternList: []
  };

  function draft() { return state.drafts[state.method]; }
  function adoptSize(field, value) {
    ['random', 'strat', 'sys'].forEach(function (key) {
      state.drafts[key][field] = value;
    });
  }
  function sourceKey() {
    return [state.address, state.rows.length, state.headers.join('\t')].join('|');
  }
  function numberOrNull(raw) {
    if (raw == null || String(raw).trim() === '') return null;
    var n = Number(raw);
    return isFinite(n) ? n : null;
  }
  function readSize() {
    var seed = numberOrNull(draft().seed);
    if (state.method === 'split') {
      return Engine.resolveTrainingSize({
        rowCount: state.rows.length,
        sizeMode: draft().splitMode === 'count' ? 'count' : 'percent',
        percent: numberOrNull(draft().splitPercent),
        count: numberOrNull(draft().splitCount),
        seed: seed
      });
    }
    if (state.method === 'cluster') {
      var profile = clusterProfile();
      var k = numberOrNull(draft().clusterK);
      if (profile.M && k != null && k > profile.M) {
        k = profile.M;
        draft().clusterK = String(k);
      }
      if (k == null && profile.M) k = Engine.defaultClusterCount(profile.M);
      return Engine.resolveClusterCount({ clusterCount: profile.M, count: k, seed: seed });
    }
    if (state.method === 'random' && draft().replacement) {
      var draws = numberOrNull(draft().draws);
      if (draws == null) draws = state.rows.length;
      return Engine.resolveDrawCount({ rowCount: state.rows.length, count: draws, seed: seed });
    }
    var mode = draft().sizeMode === 'percent' ? 'percent' : 'count';
    var count = numberOrNull(draft().count);
    var percent = numberOrNull(draft().percent);
    return Engine.resolveSampleSize({
      sizeMode: mode,
      count: count,
      percent: percent,
      seed: seed,
      rowCount: state.rows.length
    });
  }
  function clusterProfile() {
    var name = draft().clusterField;
    var index = state.headers.indexOf(name);
    if (!name || index < 0) return { M: 0, min: 0, max: 0, blanks: 0 };
    var values = columnValues(name);
    var ids = Object.create(null);
    var order = [];
    var blanks = 0;
    values.forEach(function (value) {
      var key = Engine.typedKey(value);
      if (key.missing) { blanks += 1; return; }
      if (!ids[key.id]) { ids[key.id] = 0; order.push(key.id); }
      ids[key.id] += 1;
    });
    var sizes = order.map(function (id) { return ids[id]; });
    return {
      M: order.length,
      min: sizes.length ? Math.min.apply(Math, sizes) : 0,
      max: sizes.length ? Math.max.apply(Math, sizes) : 0,
      blanks: blanks
    };
  }
  function activeStrata() {
    var list = draft().strataList;
    if (!Array.isArray(list)) return [];
    return list.filter(function (name) { return state.headers.indexOf(name) >= 0; });
  }
  function strataKeys(names) {
    return state.rows.map(function (row) {
      return names.map(function (name) {
        var index = state.headers.indexOf(name);
        return Engine.stratumKey(row ? row[index] : null);
      }).join('\u001f');
    });
  }
  function currentRequest(size) {
    var names = state.method === 'strat' ? activeStrata() : [];
    var request = {
      method: state.method,
      sizeMode: state.method === 'split' ? (draft().splitMode === 'count' ? 'count' : 'percent') : draft().sizeMode,
      n: size.n,
      seed: numberOrNull(draft().seed),
      rowCount: state.rows.length,
      stratumName: names.join('\u001f'),
      strata: names.length ? strataKeys(names) : null,
      sourceKey: sourceKey()
    };
    if (state.method === 'random') request.replacement = !!draft().replacement;
    if (state.method === 'split') {
      request.percent = numberOrNull(draft().splitPercent);
      request.strategy = draft().splitStrategy || 'random';
      request.className = draft().classField || '';
      request.groupName = draft().entityField || '';
      request.classValues = columnValues(draft().classField);
      request.groupValues = columnValues(draft().entityField);
    }
    if (state.method === 'cluster') {
      request.clusterName = draft().clusterField || '';
      request.clusterValues = columnValues(draft().clusterField);
    }
    return request;
  }
  function columnValues(name) {
    var index = state.headers.indexOf(name);
    if (index < 0) return [];
    return state.rows.map(function (row) { return row ? row[index] : null; });
  }
  function columnIndex(name) {
    return state.headers.indexOf(name);
  }
  function exportCheck() {
    var size = readSize();
    if (!size.ok) return size;
    if (state.method === 'strat' && !activeStrata().length) {
      return { ok: false, message: 'Choose a stratification variable.' };
    }
    return Engine.canExport(draft().generated, currentRequest(size));
  }
  function send(action, payload) {
    var message;
    try {
      message = JSON.stringify({ action: action, payload: payload || {} });
    } catch (e) {
      return { ok: false, error: 'The worksheets could not be prepared. Nothing was written.' };
    }
    if (!state.office || !window.Office || !Office.context || !Office.context.ui || !Office.context.ui.messageParent) {
      return { ok: false, error: 'Excel is not connected to this dialog. Nothing was written.' };
    }
    try {
      Office.context.ui.messageParent(message);
      return { ok: true };
    } catch (e2) {
      var detail = e2 && e2.message ? e2.message : '';
      if (message.length > 50000 || /size|length|large/i.test(detail)) {
        return { ok: false, error: 'Excel could not receive the worksheets because the request is too large. Nothing was written.' };
      }
      return { ok: false, error: 'Excel did not receive the request. ' + (detail || 'Nothing was written.') };
    }
  }
  function formatStat(value) {
    if (value == null || !isFinite(value)) return '—';
    return value.toFixed(2);
  }
  function signedFixed(value, digits) {
    if (value == null || !isFinite(value)) return '';
    var text = value.toFixed(digits);
    return value > 0 ? '+' + text : text;
  }
  function pointsText(value) {
    var text = Math.abs(value).toFixed(1);
    return text.slice(-2) === '.0' ? String(Math.round(Math.abs(value))) : text;
  }
  function wholeOrTenth(value) {
    var text = value.toFixed(1);
    return text.slice(-2) === '.0' ? String(Math.round(value)) : text;
  }
  function ordinal(value) {
    var nearest = Math.round(value);
    var whole = Math.abs(value - nearest) < 0.05;
    var base = Math.abs(nearest);
    var teen = base % 100;
    var suffix = 'th';
    if (whole && (teen < 11 || teen > 13)) {
      var digit = base % 10;
      if (digit === 1) suffix = 'st';
      else if (digit === 2) suffix = 'nd';
      else if (digit === 3) suffix = 'rd';
    }
    return (whole ? String(nearest) : value.toFixed(1)) + suffix;
  }
  function similarityEls(kind) {
    var prefix = kind === 'num' ? 'num' : 'cat';
    return {
      box: qs(prefix + 'Similarity'),
      label: qs(prefix + 'SimilarityLabel'),
      score: qs(prefix + 'SimilarityScore'),
      metric: qs(prefix + 'SimilarityMetric'),
      scope: qs(prefix + 'SimilarityScope'),
      details: qs(prefix + 'Fit'),
      explain: qs(prefix + 'FitExplain'),
      rank: qs(prefix + 'FitRank')
    };
  }
  function fieldHeading(name) {
    return 'Sample similarity · <bdi>' + esc(name) + '</bdi>';
  }
  function hideKind(kind) {
    var el = similarityEls(kind);
    el.box.hidden = true;
    el.scope.hidden = true;
    el.details.open = false;
    el.details.hidden = true;
    el.explain.innerHTML = '';
    el.rank.textContent = '';
    state.fitBlock[kind] = null;
    cancelFit(kind);
  }
  function markPending() {
    ['num', 'cat'].forEach(function (kind) {
      var el = similarityEls(kind);
      if (el.box.hidden) return;
      el.score.textContent = '…';
      el.metric.textContent = '';
      if (!state.fitJob[kind]) el.rank.textContent = '';
    });
  }
  function drawPending() {
    var size = readSize();
    if (!size.ok) return false;
    if (state.method === 'strat' && !activeStrata().length) return false;
    return true;
  }
  function cancelFit(kind) {
    state.fitSerial[kind] += 1;
    state.fitJob[kind] = '';
  }
  function showKind(kind, label, score, metricHtml, explainHtml, block) {
    var el = similarityEls(kind);
    el.box.hidden = false;
    el.scope.hidden = false;
    el.scope.textContent = 'Applies only to this field and the loaded source.';
    el.details.hidden = false;
    el.label.innerHTML = fieldHeading(label);
    el.score.textContent = score;
    el.metric.innerHTML = metricHtml;
    el.explain.innerHTML = explainHtml;
    state.fitBlock[kind] = block;
    if (block !== null) {
      cancelFit(kind);
      el.rank.textContent = block || '';
      return;
    }
    if (el.details.open) paintFit(kind);
  }
  function referenceRankReason() {
    if (state.method === 'cluster') return 'The reference rank is hidden. Cluster sampling is not a simple random draw of rows.';
    if (state.method === 'random' && draft().replacement) return 'The reference rank is hidden. Draws with replacement are not compared with without-replacement reference draws.';
    return '';
  }
  function suppressReferenceRank(kind) {
    var reason = referenceRankReason();
    if (!reason) return;
    var el = similarityEls(kind);
    el.details.hidden = true;
    el.details.open = false;
    el.rank.textContent = '';
    el.scope.hidden = false;
    el.scope.textContent = reason;
  }
  function paintBalance(indices) {
    if (state.method === 'split') {
      hideKind('num');
      hideKind('cat');
      return;
    }
    if (!indices) {
      if (!drawPending()) {
        hideKind('num');
        hideKind('cat');
        return;
      }
      markPending();
      return;
    }
    paintNumericSimilarity(indices);
    paintCategorySimilarity(indices);
    suppressReferenceRank('num');
    suppressReferenceRank('cat');
  }
  function paintNumericSimilarity(indices) {
    var col = columnIndex(state.diagnostic);
    if (col < 0) {
      hideKind('num');
      return;
    }
    var sourceStats = Engine.numericSummary(state.rows, null, col);
    var sampleStats = Engine.numericSummary(state.rows, indices, col);
    var sim = Engine.cumulativeSimilarity(Engine.numericValues(state.rows, null, col), Engine.numericValues(state.rows, indices, col));
    var gap = Engine.meanGap(sourceStats, sampleStats);
    var explain = numericExplain(sim, sourceStats, sampleStats, gap);
    if (!sim.ok) {
      showKind('num', state.diagnostic, 'Unavailable', '', explain, false);
      return;
    }
    var metric = 'Cumulative similarity · Maximum gap ' + pointsText(sim.gapPp) + ' percentage points';
    showKind('num', state.diagnostic, Engine.formatSimilarity(sim.similarity, sim.exact), metric, explain, numericBlock(sourceStats, sim));
  }
  function thresholdText(value) {
    if (typeof value === 'number' && isFinite(value) && Math.abs(value - Math.round(value)) < 1e-9) return String(Math.round(value));
    return String(value);
  }
  function shareSpan(unit, cls) {
    return '<span class="' + cls + '">' + (unit * 100).toFixed(1) + '%</span>';
  }
  function numericExplain(sim, sourceStats, sampleStats, gap) {
    if (!sim.ok) return 'Cumulative similarity is unavailable for this field.';
    var parts = [];
    parts.push('At or below ' + thresholdText(sim.threshold) + ', the source share is ' + shareSpan(sim.sourceShare, 'samp-src') + ' and the sample share is ' + shareSpan(sim.sampleShare, 'samp-smp') + '.');
    if (gap.ok && formatStat(sourceStats.mean) === formatStat(sampleStats.mean)) parts.push('Both means equal ' + formatStat(sourceStats.mean) + '.');
    else if (gap.ok) {
      var meanLine = 'Mean gap ' + signedFixed(gap.gap, 2);
      if (gap.standardized != null) meanLine += ' · ' + signedFixed(gap.standardized, 2) + ' source SD';
      parts.push(meanLine + '.');
    }
    parts.push(sourceStats.valid.toLocaleString() + ' source values are valid and ' + sourceStats.missing.toLocaleString() + ' are missing. ' + sampleStats.valid.toLocaleString() + ' sample values are valid and ' + sampleStats.missing.toLocaleString() + ' are missing.');
    parts.push('Cumulative similarity measures agreement between the cumulative proportions. It is not the percent of rows matched, and it is not a probability that the sample represents the source.');
    return parts.join(' ');
  }
  function numericBlock(stats) {
    var size = readSize();
    if (size.ok && size.n === state.rows.length) return 'This sample includes every row, so there is no other draw to rank.';
    if (stats && stats.valid > 0 && (stats.valid < 2 || stats.sd === 0)) {
      return 'Every draw with a valid value has the same cumulative proportions, so a percentile would add no information.';
    }
    return null;
  }
  function paintCategorySimilarity(indices) {
    var keys = inspectKeys();
    if (!state.group || !keys.length) {
      hideKind('cat');
      return;
    }
    var shares = Engine.groupShares(keys, indices);
    var balance = shares.length ? Engine.categoryBalance(shares.map(function (row) { return row.source; }), shares.map(function (row) { return row.sample; }), shares.map(function (row) { return row.key; })) : { ok: false };
    if (!balance.ok) {
      showKind('cat', groupLabel(), 'Unavailable', '', 'Distribution overlap is unavailable for this field.', false);
      return;
    }
    var design = categoryDesign(keys, balance);
    var represented = 0;
    balance.shares.forEach(function (row) { if (row.sample > 0) represented += 1; });
    var overlapName = state.group === JOINT ? 'Stratum share overlap' : 'Distribution overlap';
    if (state.method === 'cluster' && state.group && state.group !== JOINT) overlapName = state.group + ' share overlap';
    var metric = (design.strata || state.group === JOINT)
      ? overlapName + ' · ' + represented + ' of ' + balance.levels + ' strata represented'
      : (balance.distance === 0
        ? overlapName + ' · All proportions match'
        : overlapName + ' · <bdi>' + esc(Engine.stratumLabel(balance.largest.key)) + '</bdi> ' + Engine.formatSigned(balance.largest.pp, 1) + ' percentage points');
    if (state.method === 'cluster') metric = overlapName + clusterCoverageText();
    showKind('cat', groupLabel(), Engine.formatSimilarity(balance.overlap, balance.distance === 0), metric, categoryExplain(balance), design.block);
  }
  function clusterCoverageText() {
    var generated = draft().generated;
    if (state.method !== 'cluster' || !generated || !generated.clusters) return '';
    var field = draft().clusterField || '';
    if (!field || state.group === field) return '';
    return ' · ' + field + ' coverage ' + generated.k + '/' + generated.clusterCount;
  }
  function categoryExplain(balance) {
    if (balance.distance === 0) return 'All proportions match.';
    var name = Engine.stratumLabel(balance.largest.key);
    return '<bdi>' + esc(name) + '</bdi> accounts for <span class="samp-src">' + balance.largest.sourcePct.toFixed(1) + '%</span> of the source and <span class="samp-smp">' + balance.largest.samplePct.toFixed(1) + '%</span> of the sample. The gap uses unrounded counts.';
  }
  function categoryDesign(keys, balance) {
    var size = readSize();
    if (size.ok && size.n === state.rows.length) {
      return { strata: false, block: 'This sample includes every row, so there is no other draw to rank.' };
    }
    var levels = Object.create(null);
    keys.forEach(function (key) { levels[Engine.stratumKey(key)] = true; });
    if (Object.keys(levels).length <= 1) {
      return { strata: false, block: 'All draws have the same proportions under this design.' };
    }
    if (state.method === 'strat' && activeStrata().length && Engine.countsFixedByStrata(keys.map(function (key) { return Engine.stratumKey(key); }), strataKeys(activeStrata()))) {
      if (balance.distance === 0) {
        return { strata: true, block: 'Balanced by design. Every draw has the same ' + balance.levels + ' proportions, so a percentile would add no information.' };
      }
      return { strata: true, block: 'Allocation fixed by design. The overlap is ' + Engine.formatSimilarity(balance.overlap) + '. Every draw has the same proportions, so a percentile would add no information.' };
    }
    return { strata: false, block: null };
  }
  function jointLabel() {
    var names = activeStrata();
    return names.length >= 2 ? names.join(' × ') : '';
  }
  function groupLabel() {
    return state.group === JOINT ? (jointLabel() || 'Strata') : state.group;
  }
  function inspectKeys() {
    if (state.group === JOINT) {
      var names = activeStrata();
      return names.length ? strataKeys(names) : [];
    }
    return columnValues(state.group);
  }
  function categoryOptions() {
    var options = categoricalNames().map(function (name) { return { value: name, label: name }; });
    var label = state.method === 'strat' ? jointLabel() : '';
    if (label) options.unshift({ value: JOINT, label: label });
    return options;
  }
  function unitFromIndices(kind, indices) {
    if (!indices || !indices.length) return null;
    if (kind === 'num') {
      var col = columnIndex(state.diagnostic);
      if (col < 0) return null;
      var sim = Engine.cumulativeSimilarity(Engine.numericValues(state.rows, null, col), Engine.numericValues(state.rows, indices, col));
      return sim.ok ? sim.similarity / 100 : null;
    }
    var keys = inspectKeys();
    if (!keys.length) return null;
    var shares = Engine.groupShares(keys, indices);
    if (!shares.length) return null;
    var balance = Engine.categoryBalance(shares.map(function (row) { return row.source; }), shares.map(function (row) { return row.sample; }), shares.map(function (row) { return row.key; }));
    return balance.ok ? balance.overlap / 100 : null;
  }
  function observedUnit(kind) {
    var check = exportCheck();
    if (!check.ok) return null;
    return unitFromIndices(kind, check.indices);
  }
  function fitCacheKey(kind) {
    var size = readSize();
    var strata = state.method === 'strat' ? activeStrata().join('\u001f') : '';
    var field = kind === 'num' ? state.diagnostic : state.group;
    return [state.sourceVersion, sourceKey(), state.method, size.ok ? size.n : '', strata, field, kind, 'similarity-v1'].join('|');
  }
  function paintFit(kind) {
    var el = similarityEls(kind);
    if (!el.details.open) return;
    var block = state.fitBlock[kind];
    if (block !== null) {
      cancelFit(kind);
      el.rank.textContent = block || '';
      return;
    }
    var key = fitCacheKey(kind);
    var cached = state.fitCache[kind];
    if (cached && cached.key === key && cached.scores) {
      var observed = observedUnit(kind);
      if (observed == null) return;
      writeRank(kind, observed, cached);
      return;
    }
    if (state.fitJob[kind] === key) return;
    runFit(kind);
  }
  function writeRank(kind, observed, cache) {
    var el = similarityEls(kind);
    var notes = [];
    if (cache.failed) notes.push(cache.failed.toLocaleString() + ' of ' + FIT_DRAWS.toLocaleString() + ' draws could not be formed and were left out.');
    if (cache.excluded) notes.push(cache.excluded.toLocaleString() + ' of ' + FIT_DRAWS.toLocaleString() + ' draws had no valid value and were left out. The comparison uses the ' + cache.scores.length.toLocaleString() + ' draws with a valid field.');
    var lead = notes.length ? notes.join(' ') + ' ' : '';
    if (!cache.scores.length) {
      el.rank.textContent = lead + 'Unavailable. None of the ' + FIT_DRAWS.toLocaleString() + ' draws had a valid value for this field.';
      return;
    }
    var report = Engine.compareSimilarities(observed, cache.scores);
    if (!report.ok) {
      el.rank.textContent = lead + 'Unavailable.';
      return;
    }
    if (!report.variation) {
      el.rank.textContent = lead + 'No variation observed across ' + cache.scores.length.toLocaleString() + ' draws. A percentile is omitted.';
      return;
    }
    el.rank.textContent = lead + 'Approximately the ' + ordinal(report.percentile) + ' percentile. Of ' + cache.scores.length.toLocaleString() + ' draws, ' + wholeOrTenth(report.lowerPct) + '% were less similar, ' + wholeOrTenth(report.tiePct) + '% tied and ' + wholeOrTenth(report.morePct) + '% more similar. The percentile assigns half weight to ties.';
  }
  function runFit(kind) {
    var key = fitCacheKey(kind);
    var id = ++state.fitSerial[kind];
    state.fitJob[kind] = key;
    var base = currentRequest(readSize());
    var scores = [];
    var excluded = 0;
    var failed = 0;
    var next = 0;
    var el = similarityEls(kind);
    function finish() {
      if (id !== state.fitSerial[kind]) return;
      state.fitJob[kind] = '';
      state.fitCache[kind] = { key: key, scores: scores, excluded: excluded, failed: failed };
      var observed = observedUnit(kind);
      if (observed == null) {
        el.rank.textContent = '';
        return;
      }
      writeRank(kind, observed, state.fitCache[kind]);
    }
    function step() {
      if (id !== state.fitSerial[kind]) return;
      var end = Math.min(FIT_DRAWS, next + 200);
      var i;
      for (i = next; i < end; i++) {
        var drawn = Engine.sample({
          method: base.method,
          sizeMode: base.sizeMode,
          n: base.n,
          seed: Engine.referenceSeed(i),
          rowCount: base.rowCount,
          stratumName: base.stratumName,
          strata: base.strata,
          sourceKey: base.sourceKey
        });
        if (!drawn.ok) failed += 1;
        else {
          var unit = unitFromIndices(kind, drawn.indices);
          if (unit == null) excluded += 1;
          else scores.push(unit);
        }
      }
      next = end;
      if (next < FIT_DRAWS) {
        el.rank.textContent = 'Comparing draw ' + next.toLocaleString() + ' of ' + FIT_DRAWS.toLocaleString() + '…';
        setTimeout(step, 0);
        return;
      }
      finish();
    }
    el.rank.textContent = 'Comparing draw 0 of ' + FIT_DRAWS.toLocaleString() + '…';
    setTimeout(step, 0);
  }
  function onFitToggle(kind) {
    if (!similarityEls(kind).details.open) {
      cancelFit(kind);
      return;
    }
    paintFit(kind);
  }
  function gapEls(kind) {
    var prefix = kind === 'num' ? 'num' : 'cat';
    return { details: qs(prefix + 'Gap'), text: qs(prefix + 'GapText') };
  }
  function cancelGap(kind) {
    state.gapSerial[kind] += 1;
    state.gapJob[kind] = '';
  }
  function rowNumbers(column) {
    return state.rows.map(function (row) {
      return Engine.numericCell(row ? row[column] : null);
    });
  }
  function gapPayload(kind) {
    if (kind === 'num') return rowNumbers(columnIndex(state.diagnostic));
    return inspectKeys();
  }
  function gapStatistic(kind) {
    return kind === 'num' ? (state.gapStat === 'cdf' ? 'cdf' : 'mean') : 'tv';
  }
  function observedGap(kind) {
    var generated = draft().generated;
    if (!generated || !generated.indices) return null;
    return Engine.selectionGap(gapStatistic(kind), gapPayload(kind), generated.indices);
  }
  function gapKey(kind) {
    var size = readSize();
    var strata = state.method === 'strat' ? activeStrata().join('\u001f') : '';
    var field = kind === 'num' ? state.diagnostic : state.group;
    var cluster = state.method === 'cluster' ? [draft().clusterField, size.ok ? size.n : ''].join('\u001f') : '';
    var replaced = state.method === 'random' && draft().replacement ? 'with' : 'without';
    return [state.sourceVersion, sourceKey(), state.method, size.ok ? size.n : '', replaced, strata, cluster, field, gapStatistic(kind), 'gap-v1'].join('|');
  }
  function gapBlock(kind) {
    if (!state.rows.length) return 'Load a source before checking the gap.';
    if (state.method === 'split') return 'A train/test split is not a draw from this sampling design, so this check is hidden.';
    var generated = draft().generated;
    var size = readSize();
    if (!generated || !size.ok) return 'The sample is not ready, so this check is hidden.';
    if (state.method === 'cluster' && generated.k === generated.clusterCount) {
      return 'Every eligible cluster is included, so the gap does not vary. This check is hidden.';
    }
    if (state.method !== 'cluster' && !(state.method === 'random' && draft().replacement) && size.n === state.rows.length) {
      return 'Every eligible row is included, so the gap does not vary. This check is hidden.';
    }
    if (kind === 'num') {
      var values = gapPayload('num').filter(function (value) { return typeof value === 'number' && isFinite(value); });
      if (!values.length) return 'This field has no valid score, so the gap is unavailable.';
      var first = values[0];
      if (values.every(function (value) { return Math.abs(value - first) <= 1e-9; })) {
        return 'Every valid value is equal, so the gap does not vary. This check is hidden.';
      }
      return '';
    }
    var keys = gapPayload('cat');
    if (!state.group || !keys.length) return 'Choose a categorical field.';
    var levels = Object.create(null);
    keys.forEach(function (key) { levels[Engine.stratumKey(key)] = true; });
    if (Object.keys(levels).length <= 1) return 'This field has one level, so the gap does not vary. This check is hidden.';
    if (state.method === 'strat' && activeStrata().length && Engine.countsFixedByStrata(keys.map(function (key) { return Engine.stratumKey(key); }), strataKeys(activeStrata()))) {
      return 'These counts are fixed by the stratification, so the gap does not vary. This check is hidden.';
    }
    return '';
  }
  function gapName(kind) {
    if (kind === 'cat') return 'Total variation';
    return state.gapStat === 'cdf' ? 'Maximum absolute empirical CDF gap' : 'Absolute mean difference';
  }
  function gapFigure(value) {
    if (typeof value !== 'number' || !isFinite(value) || Math.abs(value) < 1e-9) return '0';
    var abs = Math.abs(value);
    return abs >= 0.01 ? value.toFixed(2) : value.toPrecision(3);
  }
  function designSentence() {
    var size = readSize();
    var count = size.ok ? size.n.toLocaleString() : '';
    if (state.method === 'random' && draft().replacement) return 'The reference is ' + count + ' with-replacement draws, and repeats stay in the draw';
    if (state.method === 'random') return 'The reference is simple random samples of ' + count + ' distinct rows, including rows with a missing score';
    if (state.method === 'strat') return 'The reference keeps the stratified quotas, then draws inside each group';
    if (state.method === 'sys') return 'The reference keeps source order and uses a random start';
    if (state.method === 'cluster') return 'The reference draws ' + count + ' clusters and keeps every eligible row of each chosen cluster';
    return 'The reference follows the current sampling design';
  }
  function tailSentence(kind) {
    if (kind === 'cat') return 'The tail counts a total variation at least this large. Total variation is 1 minus the overlap, as a fraction.';
    if (state.gapStat === 'cdf') return 'The tail counts a gap at least this large. It is the largest absolute difference between the empirical distributions, on unrounded values, with every tied value moved together.';
    return 'The tail counts a gap at least this large. Each mean leaves missing scores out.';
  }
  function writeGap(kind, observed, cache) {
    var el = gapEls(kind);
    var name = gapName(kind);
    if (observed == null) {
      el.text.textContent = name + ' is unavailable for this draw.';
      return;
    }
    if (!cache.gaps.length) {
      var none = 'No reference draw had a usable value, so the check is hidden.';
      if (cache.discarded) none += ' ' + cache.discarded.toLocaleString() + ' draws had no valid score and were left out.';
      if (cache.failed) none += ' ' + cache.failed.toLocaleString() + ' draws could not be formed.';
      el.text.textContent = none;
      return;
    }
    var report = cache.exact ? Engine.exactTail(observed, cache.gaps) : Engine.referenceTail(observed, cache.gaps);
    if (!report.ok) {
      el.text.textContent = 'The check is hidden. There are no usable reference draws.';
      return;
    }
    if (!report.variable) {
      el.text.textContent = name + ' is ' + gapFigure(observed) + '. Every reference draw has the same gap, so a tail probability is omitted.';
      return;
    }
    var lines = [name + ' ' + gapFigure(observed) + '.', designSentence() + '.'];
    if (cache.discarded) lines.push(cache.discarded.toLocaleString() + ' draws had no valid score and were left out.');
    if (cache.failed) lines.push(cache.failed.toLocaleString() + ' draws could not be formed and were left out.');
    if (cache.exact) {
      lines.push('Exact. ' + report.tail.toLocaleString() + ' of ' + report.valid.toLocaleString() + ' equally likely draws have a gap at least this large. p = ' + report.probability.toFixed(4) + '.');
    } else {
      lines.push(Engine.GAP_DRAWS.toLocaleString() + ' reference draws use a stream separate from the live seed. ' + report.valid.toLocaleString() + ' had a usable value.');
      lines.push('p = (1 + ' + report.tail.toLocaleString() + ') / (1 + ' + report.valid.toLocaleString() + ') = ' + report.probability.toFixed(4) + '. The comparison is made before rounding.');
    }
    lines.push(tailSentence(kind));
    lines.push('Exploratory: the field and the seed are chosen in this view.');
    lines.push('This is not proof that the sample matches the source.');
    el.text.textContent = lines.join(' ');
  }
  function runGap(kind, key) {
    var id = ++state.gapSerial[kind];
    state.gapJob[kind] = key;
    var statistic = gapStatistic(kind);
    var payload = gapPayload(kind).slice();
    var template = currentRequest(readSize());
    var gaps = [];
    var discarded = 0;
    var failed = 0;
    var next = 0;
    var draws = Engine.GAP_DRAWS;
    var el = gapEls(kind);
    function finish() {
      if (id !== state.gapSerial[kind]) return;
      state.gapJob[kind] = '';
      state.gapCache[kind] = { key: key, gaps: gaps, discarded: discarded, failed: failed, exact: false };
      if (!el.details.open) return;
      writeGap(kind, observedGap(kind), state.gapCache[kind]);
    }
    function step() {
      if (id !== state.gapSerial[kind]) return;
      var end = Math.min(draws, next + 80);
      var i;
      for (i = next; i < end; i++) {
        var request = Object.assign({}, template);
        request.seed = Engine.referenceSeed(i);
        var drawn = Engine.sample(request);
        if (!drawn.ok) failed += 1;
        else {
          var gap = Engine.selectionGap(statistic, payload, drawn.indices);
          if (gap == null) discarded += 1;
          else gaps.push(gap);
        }
      }
      next = end;
      if (next < draws) {
        if (el.details.open) el.text.textContent = 'Comparing reference draw ' + next.toLocaleString() + ' of ' + draws.toLocaleString() + '…';
        setTimeout(step, 0);
        return;
      }
      finish();
    }
    if (el.details.open) el.text.textContent = 'Comparing reference draw 0 of ' + draws.toLocaleString() + '…';
    setTimeout(step, 0);
  }
  function paintGap(kind) {
    var el = gapEls(kind);
    if (!el.details || !el.details.open) return;
    var block = gapBlock(kind);
    if (block) {
      cancelGap(kind);
      el.text.textContent = block;
      return;
    }
    var observed = observedGap(kind);
    if (observed == null) {
      cancelGap(kind);
      el.text.textContent = gapName(kind) + ' is unavailable for this draw.';
      return;
    }
    var key = gapKey(kind);
    var cached = state.gapCache[kind];
    if (cached && cached.key === key && cached.gaps) {
      writeGap(kind, observed, cached);
      return;
    }
    if (state.gapJob[kind] === key) return;
    var exact = Engine.exactDesignGaps({
      design: state.method === 'random' && !draft().replacement ? 'srs' : state.method,
      statistic: gapStatistic(kind),
      payload: gapPayload(kind),
      n: readSize().n,
      strata: state.method === 'strat' ? strataKeys(activeStrata()) : null,
      clusterValues: state.method === 'cluster' ? columnValues(draft().clusterField) : null
    });
    if (exact && exact.message && !exact.exact) {
      cancelGap(kind);
      el.text.textContent = exact.message;
      return;
    }
    if (exact && exact.exact) {
      cancelGap(kind);
      state.gapCache[kind] = { key: key, gaps: exact.gaps, discarded: exact.discarded || 0, failed: 0, exact: true };
      writeGap(kind, observed, state.gapCache[kind]);
      return;
    }
    runGap(kind, key);
  }
  function syncGap(kind) {
    var el = gapEls(kind);
    if (!el.details) return;
    var show = state.rows.length > 0 && state.method !== 'split' ? !!draft().generated : state.rows.length > 0 && state.method === 'split';
    el.details.hidden = !show;
    if (!show || !el.details.open) return;
    paintGap(kind);
  }
  function distCaption(bin) {
    var dist = state.dist;
    if (!dist || bin == null || dist.frame.labels[bin] == null) return '';
    var label = dist.frame.labels[bin];
    var prefix = dist.frame.kind === 'rating' ? ('Rating ' + label) : (dist.frame.kind === 'constant' ? ('Value ' + label) : label);
    var parts = dist.columns.map(function (column) {
      if (!column.hist || !column.hist.valid) return column.name + ' unavailable';
      var count = column.hist.counts[bin] || 0;
      var pct = column.hist.percents[bin] || 0;
      return column.name + ' ' + count.toLocaleString() + ' of ' + column.hist.valid.toLocaleString() + ' (' + pct.toFixed(1) + '%)';
    });
    return prefix + ' · ' + parts.join(' · ');
  }
  function sparkMarkup(frame, hist, scale) {
    if (!hist || !hist.valid) return 'Unavailable';
    var bins = frame.bins;
    var slot = bins <= 6 ? 30 : 14;
    var bar = bins <= 6 ? 22 : 10;
    var width = bins * slot;
    var labeled = frame.kind === 'rating' || frame.kind === 'constant';
    var parts = ['<svg class="samp-spark" dir="ltr" viewBox="0 0 ' + width + ' 64" role="group">'];
    var i;
    for (i = 0; i < bins; i++) {
      var pct = hist.percents[i] || 0;
      var h = scale > 0 ? (50 * pct) / scale : 0;
      if (h < 0) h = 0;
      if (h > 50) h = 50;
      var x = i * slot + (slot - bar) / 2;
      var caption = distCaption(i);
      parts.push('<g class="samp-bin" data-bin="' + i + '" tabindex="0" role="img" aria-label="' + esc(caption) + '">');
      parts.push('<title>' + esc(caption) + '</title>');
      parts.push('<rect class="samp-hit" x="' + (i * slot) + '" y="0" width="' + slot + '" height="50" fill="transparent"></rect>');
      parts.push('<rect class="samp-bar" x="' + x.toFixed(2) + '" y="' + (50 - h).toFixed(2) + '" width="' + bar + '" height="' + h.toFixed(2) + '" rx="1.5"></rect>');
      if (labeled) parts.push('<text x="' + (i * slot + slot / 2) + '" y="62" text-anchor="middle" font-size="12" fill="currentColor">' + esc(frame.labels[i]) + '</text>');
      parts.push('</g>');
    }
    parts.push('</svg>');
    return parts.join('');
  }
  function showDistBin(bin) {
    var row = qs('distRow');
    if (!row) return;
    row.querySelectorAll('.samp-bin').forEach(function (el) {
      el.classList.toggle('is-hot', el.getAttribute('data-bin') === String(bin));
    });
    row.querySelectorAll('.samp-spark').forEach(function (svg) { svg.classList.add('is-active'); });
    var note = qs('distReadout');
    var text = distCaption(Number(bin));
    if (!note) return;
    note.hidden = !text;
    note.textContent = text;
  }
  function clearDistBin() {
    var row = qs('distRow');
    if (row) {
      row.querySelectorAll('.samp-bin').forEach(function (el) { el.classList.remove('is-hot'); });
      row.querySelectorAll('.samp-spark').forEach(function (svg) { svg.classList.remove('is-active'); });
    }
    var note = qs('distReadout');
    if (note) {
      note.hidden = true;
      note.textContent = '';
    }
  }
  function paintDistribution(indices) {
    clearDistBin();
    var col = columnIndex(state.diagnostic);
    var sourceCell = qs('sourceDist');
    var sampleCell = qs('sampleDist');
    var testCell = qs('testDist');
    if (col < 0 || !state.rows.length) {
      state.dist = null;
      if (sourceCell) sourceCell.textContent = '—';
      if (sampleCell) sampleCell.textContent = '—';
      if (testCell) testCell.textContent = '—';
      return;
    }
    var aligned = rowNumbers(col);
    var frame = Engine.distributionFrame(aligned);
    if (!frame.ok) {
      state.dist = null;
      sourceCell.textContent = 'Unavailable';
      sampleCell.textContent = indices ? 'Unavailable' : '—';
      if (testCell) testCell.textContent = 'Unavailable';
      return;
    }
    var split = state.method === 'split' && draft().generated && draft().generated.testIndices;
    var columns = [{ name: 'Source', values: aligned }];
    if (indices) columns.push({ name: split ? 'Training' : 'Sample', values: indices.map(function (index) { return aligned[index]; }) });
    else columns.push({ name: 'Sample', values: null });
    if (split) columns.push({ name: 'Test', values: draft().generated.testIndices.map(function (index) { return aligned[index]; }) });
    columns.forEach(function (column) {
      column.hist = column.values ? Engine.histogramCounts(column.values, frame) : null;
    });
    var scale = Engine.sharedPercentScale(columns.map(function (column) { return column.hist; }));
    state.dist = { frame: frame, columns: columns };
    sourceCell.innerHTML = sparkMarkup(frame, columns[0].hist, scale);
    sampleCell.innerHTML = columns[1].values ? sparkMarkup(frame, columns[1].hist, scale) : '—';
    if (testCell) testCell.innerHTML = split ? sparkMarkup(frame, columns[2].hist, scale) : '—';
  }
  var drawSerial = 0;
  var drawDebounce = 0;
  var ringSettleTimer = 0;
  var resampleBusy = false;
  var patternResample = false;
  var resampleSpin = null;
  var ringStartedAt = 0;

  function setStatus(text, warn) {
    state.notice = text || '';
    state.noticeWarn = !!warn && !!state.notice;
    paintNotice();
  }
  function paintNotice() {
    var text = state.notice || '';
    var warn = !!state.noticeWarn;
    var el = qs('status');
    if (el) {
      el.textContent = text;
      el.className = 'samp-status' + (warn ? ' warn' : '');
    }
    var review = qs('reviewStatus');
    if (review) {
      review.textContent = state.view === 'review' ? text : '';
      review.className = 'samp-status' + (warn ? ' warn' : '');
    }
    var foot = qs('footerStatus');
    if (!foot) return;
    if (state.view === 'review' && text) foot.textContent = text;
    else if (state.view === 'review') foot.textContent = 'Creating worksheets writes this draw. It does not draw again.';
    else foot.textContent = 'Preview only. The worksheet is not changed.';
  }
  function joinedNames(names) {
    if (!names || !names.length) return '';
    if (names.length === 1) return names[0];
    if (names.length === 2) return names[0] + ' and ' + names[1];
    return names.slice(0, -1).join(', ') + ', and ' + names[names.length - 1];
  }
  function clearWriteTimer() {
    if (state.writeTimer) {
      clearTimeout(state.writeTimer);
      state.writeTimer = 0;
    }
  }
  function reducedMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }
  function paintDraw(mode, text, announce) {
    var el = qs('drawStatus');
    var icon = qs('drawIcon');
    var label = qs('drawStatusText');
    if (!el || !icon || !label) return;
    el.className = 'samp-draw-status' + (mode ? ' is-' + mode : '');
    if (mode === 'busy' || mode === 'committed') icon.innerHTML = '<span class="samp-draw-ring"></span>';
    else if (mode === 'ready') icon.textContent = '✓';
    else icon.textContent = '';
    label.textContent = text || '';
    el.setAttribute('aria-live', announce ? 'polite' : 'off');
  }
  function cancelPendingDraw() {
    resampleBusy = false;
    if (drawDebounce) {
      clearTimeout(drawDebounce);
      drawDebounce = 0;
    }
    if (ringSettleTimer) {
      clearTimeout(ringSettleTimer);
      ringSettleTimer = 0;
    }
    drawSerial += 1;
  }
  function readyText() {
    return state.method === 'split' ? 'Split ready' : 'Sample ready';
  }
  function quietReady() {
    cancelPendingDraw();
    paintDraw('ready', readyText(), false);
  }
  function rejectDraw(message) {
    cancelPendingDraw();
    if (state.rows.length) draft().generated = null;
    paintDraw(message ? 'warn' : '', message || '', !!message);
    render();
  }
  function fillSelect(select, options, selected, placeholder) {
    var list = options.map(function (item) {
      return typeof item === 'string' ? { value: item, label: item } : item;
    });
    if (placeholder) list.unshift({ value: '', label: placeholder });
    select.innerHTML = list.map(function (item) {
      return '<option value="' + esc(item.value) + '">' + esc(item.label) + '</option>';
    }).join('');
    var values = list.map(function (item) { return item.value; });
    if (selected && values.indexOf(selected) >= 0) select.value = selected;
    else if (placeholder) select.value = '';
    else if (list.length) select.selectedIndex = 0;
    return select.value || '';
  }
  function fieldNames() {
    return state.headers.filter(function (name) { return !!name; });
  }
  function numericColumns() {
    var found = [];
    state.headers.forEach(function (name, index) {
      var profile = Engine.columnProfile(state.rows, index);
      if (profile.present && profile.numeric === profile.present) found.push(name);
    });
    return found;
  }
  function isIdentifierName(name) {
    return /(?:^|\b)(id|identifier|key)(?:\b|$)|row\s*id/i.test(String(name || ''));
  }
  function roleOf(name) {
    if (state.roles && state.roles[name]) return state.roles[name];
    if (isIdentifierName(name)) return 'id';
    var index = state.headers.indexOf(name);
    var profile = index >= 0 ? Engine.columnProfile(state.rows, index) : { present: 0, numeric: 0 };
    if (profile.present && profile.numeric === profile.present) return 'numeric';
    return 'categorical';
  }
  function categoricalNames() {
    return state.headers.filter(function (name) { return roleOf(name) === 'categorical'; });
  }
  function numericNames() {
    return state.headers.filter(function (name) { return roleOf(name) === 'numeric'; });
  }
  function defaultStrataList() {
    var cats = categoricalNames();
    if (state.demo && cats.indexOf('Group') >= 0 && cats.indexOf('Site') >= 0) return ['Group', 'Site'];
    var best = '';
    var bestDistinct = Infinity;
    cats.forEach(function (name) {
      var profile = Engine.columnProfile(state.rows, state.headers.indexOf(name));
      if (profile.distinct < 2 || profile.distinct >= bestDistinct) return;
      bestDistinct = profile.distinct;
      best = name;
    });
    return best ? [best] : [];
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
    if (!Array.isArray(draft().strataList)) draft().strataList = defaultStrataList();
    draft().strataList = activeStrata().filter(function (name) { return roleOf(name) === 'categorical'; });
    var numbers = numericNames().slice().sort(function (a, b) {
      var ap = Engine.columnProfile(state.rows, state.headers.indexOf(a));
      var bp = Engine.columnProfile(state.rows, state.headers.indexOf(b));
      var aKey = ap.distinct >= state.rows.length ? 1 : 0;
      var bKey = bp.distinct >= state.rows.length ? 1 : 0;
      return aKey - bKey;
    });
    var cats = categoricalNames();
    state.diagnostic = fillSelect(qs('diagnosticInput'), numbers, state.diagnostic);
    qs('diagnosticField').hidden = !numbers.length;
    qs('numReason').hidden = !!numbers.length;
    if (!numbers.length) qs('numReason').textContent = 'No numerical field is available. Identifiers are excluded.';
    qs('groupField').hidden = !cats.length;
    qs('catReason').hidden = !!cats.length;
    if (!cats.length) qs('catReason').textContent = 'No categorical field is available. Numeric fields stay out of this tab unless recoded, and identifiers are excluded.';
    else {
      var selectedGroup = (!state.groupPicked && state.method === 'strat' && jointLabel()) ? JOINT : state.group;
      state.group = fillSelect(qs('groupInput'), categoryOptions(), selectedGroup);
    }
    qs('groupInput').disabled = false;
    qs('tabNum').disabled = !numbers.length;
    qs('tabCat').disabled = !cats.length;
    if (qs('classInput')) draft().classField = fillSelect(qs('classInput'), cats, draft().classField, 'Choose a class');
    if (qs('entityInput')) draft().entityField = fillSelect(qs('entityInput'), fieldNames(), draft().entityField, 'Choose an entity ID');
    if (qs('clusterInput')) draft().clusterField = fillSelect(qs('clusterInput'), fieldNames(), draft().clusterField, 'Choose a cluster ID');
    renderStratumChips();
  }
  function renderStratumChips() {
    var box = qs('stratumChips');
    if (!box) return;
    var query = String(qs('stratumSearch').value || '').trim().toLowerCase();
    var selected = activeStrata();
    box.innerHTML = categoricalNames().filter(function (name) {
      return !query || name.toLowerCase().indexOf(query) >= 0;
    }).map(function (name) {
      var profile = Engine.columnProfile(state.rows, state.headers.indexOf(name));
      var on = selected.indexOf(name) >= 0;
      return '<button type="button" class="samp-chip' + (on ? ' on' : '') + '" data-stratum="' + esc(name) + '">' + esc(name) + ' · ' + profile.distinct + '</button>';
    }).join('');
  }
  function headlineCount() {
    var generated = draft().generated;
    var size = readSize();
    if (state.method === 'split' && generated && generated.trainIndices) return 'train=' + generated.n.toLocaleString();
    if (state.method === 'cluster') return generated && generated.indices ? 'n=' + generated.indices.length.toLocaleString() : '';
    if (state.method === 'random' && draft().replacement && generated && generated.draws) return 'd=' + generated.draws.length.toLocaleString();
    return size.ok ? 'n=' + size.n.toLocaleString() : '';
  }
  function paintHeadline(size, indices, generated) {
    var split = state.method === 'split' && generated && generated.testIndices;
    var replaced = state.method === 'random' && draft().replacement && generated && generated.draws;
    var clustered = state.method === 'cluster' && generated && generated.clusters;
    qs('metricThird').classList.toggle('is-test', !!split);
    qs('splitBar').hidden = !split;
    qs('splitBarLabel').hidden = !split;
    qs('sourceCount').textContent = state.rows.length ? state.rows.length.toLocaleString() : '—';
    if (!state.rows.length) {
      qs('metricSample').hidden = false;
      qs('metricThird').hidden = false;
      qs('sampleCount').textContent = '—';
      qs('fraction').textContent = '—';
      return;
    }
    if (split) {
      qs('metricSample').hidden = false;
      qs('metricThird').hidden = false;
      qs('metricSampleLabel').textContent = 'Training';
      qs('metricThirdLabel').textContent = 'Test';
      qs('sampleCount').textContent = generated.n.toLocaleString();
      qs('fraction').textContent = generated.test.toLocaleString();
      var trainPct = (100 * generated.n) / state.rows.length;
      qs('splitTrain').style.width = trainPct + '%';
      qs('splitTest').style.width = (100 - trainPct) + '%';
      qs('splitBarLabel').textContent = 'Training ' + trainPct.toFixed(1) + '% · Test ' + (100 - trainPct).toFixed(1) + '%';
      return;
    }
    if (replaced) {
      qs('metricSample').hidden = false;
      qs('metricThird').hidden = false;
      qs('metricSampleLabel').textContent = 'Draws (d)';
      qs('metricThirdLabel').textContent = 'Unique rows';
      qs('sampleCount').textContent = generated.n.toLocaleString();
      qs('fraction').textContent = generated.unique.toLocaleString();
      return;
    }
    if (state.method === 'cluster' && !clustered) {
      qs('metricSample').hidden = true;
      qs('metricThird').hidden = true;
      qs('sampleCount').textContent = '—';
      qs('fraction').textContent = '—';
      return;
    }
    if (clustered) {
      qs('metricSample').hidden = false;
      qs('metricThird').hidden = false;
      qs('metricSampleLabel').textContent = 'Rows (n)';
      qs('metricThirdLabel').textContent = 'Clusters (k/M)';
      qs('sampleCount').textContent = generated.indices.length.toLocaleString();
      qs('fraction').textContent = generated.k + '/' + generated.clusterCount;
      return;
    }
    qs('metricSample').hidden = false;
    qs('metricThird').hidden = false;
    qs('metricSampleLabel').textContent = 'Sample (n)';
    qs('metricThirdLabel').textContent = 'Fraction';
    qs('sampleCount').textContent = indices ? indices.length.toLocaleString() : '—';
    qs('fraction').textContent = indices && size.ok ? size.fractionText : '—';
  }
  function syncDesignControls(size) {
    var split = state.method === 'split';
    var cluster = state.method === 'cluster';
    var replaced = state.method === 'random' && !!draft().replacement;
    var legacySize = !split && !cluster && !replaced;
    qs('configureTitle').textContent = split ? 'Design split' : 'Design sample';
    qs('replacementField').hidden = state.method !== 'random';
    document.querySelectorAll('input[name="replacementMode"]').forEach(function (input) {
      input.checked = (input.value === 'with') === replaced;
    });
    qs('drawsField').hidden = !replaced;
    if (replaced && document.activeElement !== qs('drawsInput')) qs('drawsInput').value = draft().draws || String(state.rows.length || '');
    var sizeRow = document.querySelector('.samp-choice-row[aria-label="Sample size unit"]');
    if (sizeRow) sizeRow.hidden = !legacySize;
    if (!legacySize) {
      qs('countField').hidden = true;
      qs('percentField').hidden = true;
    }
    qs('splitControls').hidden = !split;
    qs('clusterControls').hidden = !cluster;
    if (split) {
      document.querySelectorAll('input[name="splitMode"]').forEach(function (input) {
        input.checked = input.value === (draft().splitMode === 'count' ? 'count' : 'percent');
      });
      qs('splitPercentField').hidden = draft().splitMode === 'count';
      qs('splitCountField').hidden = draft().splitMode !== 'count';
      if (document.activeElement !== qs('splitPercent')) qs('splitPercent').value = draft().splitPercent;
      if (document.activeElement !== qs('splitCount')) qs('splitCount').value = draft().splitCount || (size.ok ? String(size.n) : '');
      qs('splitStrategy').value = draft().splitStrategy || 'random';
      qs('classField').hidden = draft().splitStrategy !== 'strat';
      qs('entityField').hidden = draft().splitStrategy !== 'group';
      var explain = {
        random: 'Each row goes to training or test. A random split does not prevent every kind of leakage. For time-ordered forecasting, use a chronological split. Fit preprocessing on the training rows only, and do not choose a seed from the test results.',
        strat: 'Every class stays in both sets. This is not combined with keeping groups together. For time-ordered forecasting, use a chronological split.',
        group: 'Grouping keeps each entity in one set. It does not balance classes. The cut is the closest prefix of one shuffled order. For time-ordered forecasting, use a chronological split.'
      };
      var text = explain[draft().splitStrategy] || explain.random;
      if (size.note) text += ' ' + size.note;
      if (draft().generated && draft().generated.warnings && draft().generated.warnings.length) text += ' ' + draft().generated.warnings.join(' ');
      qs('splitExplain').textContent = text;
      if (size.ok) qs('sizeNote').textContent = 'Training ' + size.n.toLocaleString() + ' · test ' + (state.rows.length - size.n).toLocaleString() + '.';
    }
    if (cluster) {
      var profile = clusterProfile();
      if (document.activeElement !== qs('clusterK')) qs('clusterK').value = size.ok ? String(size.n) : (draft().clusterK || '');
      var meta = profile.M ? (profile.M.toLocaleString() + ' clusters · size ' + profile.min.toLocaleString() + ' to ' + profile.max.toLocaleString() + '.') : 'Choose a cluster ID.';
      if (profile.blanks) meta += ' ' + profile.blanks.toLocaleString() + ' IDs are blank.';
      if (size.ok && profile.M && size.n === profile.M) meta += ' All eligible clusters are included.';
      qs('clusterMeta').textContent = meta;
      if (size.ok) qs('sizeNote').textContent = '';
    }
    if (qs('resampleLabel')) qs('resampleLabel').textContent = split ? 'Resplit' : 'Resample';
    if (qs('backMethod')) qs('backMethod').textContent = split ? 'Back to split' : 'Back to sample';
  }
  function paintComparisonColumns(sampleStats) {
    var split = state.method === 'split' && draft().generated && draft().generated.testIndices;
    ['testColHead', 'gapColHead', 'testDist', 'gapDist', 'testValid', 'gapValid', 'testMissing', 'gapMissing', 'testMean', 'gapMean', 'testSD', 'gapSD', 'testMedian', 'gapMedian'].forEach(function (id) {
      if (qs(id)) qs(id).hidden = !split;
    });
    if (qs('sampleColHead')) qs('sampleColHead').textContent = split ? 'Training' : 'Sample (n)';
    if (!split) return;
    var testStats = Engine.numericSummary(state.rows, draft().generated.testIndices, columnIndex(state.diagnostic));
    function cell(stats, key) {
      if (!stats) return '—';
      if (key === 'valid' || key === 'missing') return String(stats[key]);
      return formatStat(stats[key]);
    }
    function gap(key) {
      if (!sampleStats || !testStats || sampleStats[key] == null || testStats[key] == null) return '—';
      if (!isFinite(sampleStats[key]) || !isFinite(testStats[key])) return '—';
      if (key === 'valid' || key === 'missing') return String(sampleStats[key] - testStats[key]);
      return signedFixed(sampleStats[key] - testStats[key], 2);
    }
    qs('testValid').textContent = cell(testStats, 'valid');
    qs('testMissing').textContent = cell(testStats, 'missing');
    qs('testMean').textContent = cell(testStats, 'mean');
    qs('testSD').textContent = cell(testStats, 'sd');
    qs('testMedian').textContent = cell(testStats, 'median');
    qs('gapValid').textContent = gap('valid');
    qs('gapMissing').textContent = gap('missing');
    qs('gapMean').textContent = gap('mean');
    qs('gapSD').textContent = gap('sd');
    qs('gapMedian').textContent = gap('median');
  }
  function paintClusterPanel() {
    var generated = draft().generated;
    var on = state.method === 'cluster' && generated && generated.clusters;
    qs('clusterPanel').hidden = !on;
    if (!on) return;
    var byCluster = state.clusterView === 'cluster';
    qs('clusterOverall').setAttribute('aria-selected', byCluster ? 'false' : 'true');
    qs('clusterBy').setAttribute('aria-selected', byCluster ? 'true' : 'false');
    qs('clusterTableWrap').hidden = !byCluster;
    qs('numOverall').hidden = byCluster;
    if (!byCluster) return;
    var rows = generated.clusters.slice();
    var dir = state.clusterSortDir || 1;
    rows.sort(function (a, b) {
      if (state.clusterSort === 'source') return (a.source - b.source) * dir || (a.label < b.label ? -1 : 1);
      return (a.label < b.label ? -1 : a.label > b.label ? 1 : 0) * dir;
    });
    var col = columnIndex(state.diagnostic);
    qs('clusterBody').innerHTML = rows.map(function (row) {
      var values = col < 0 ? [] : row.indices.map(function (index) {
        return Engine.numericCell(state.rows[index] ? state.rows[index][col] : null);
      }).filter(function (value) { return value != null; });
      var sourceMean = values.length ? formatStat(Engine.meanSd(values).mean) : '—';
      return '<tr><td><bdi>' + esc(row.label) + '</bdi></td><td>' + row.source.toLocaleString() + '</td><td>' + (row.selected ? 'Yes' : 'No') + '</td><td class="samp-col-source">' + sourceMean + '</td><td class="samp-col-sample">' + (row.selected ? sourceMean : '—') + '</td></tr>';
    }).join('');
  }
  function headerNnText() {
    var sourceN = state.rows.length;
    if (!sourceN) return '';
    var detail = headlineCount();
    return detail ? '(N=' + sourceN.toLocaleString() + ', ' + detail + ')' : '(N=' + sourceN.toLocaleString() + ')';
  }
  function headerNnHtml() {
    var sourceN = state.rows.length;
    if (!sourceN) return '';
    var source = '<span class="samp-n-source">N=' + sourceN.toLocaleString() + '</span>';
    var detail = headlineCount();
    if (!detail) return '(' + source + ')';
    return '(' + source + ', <span class="samp-n-sample">' + detail + '</span>)';
  }
  function syncHeader() {
    if (!window.StatisticoHeader) return;
    try {
      if (!StatisticoHeader._samplingNn) {
        StatisticoHeader._samplingNn = true;
        StatisticoHeader.formatHeaderN = headerNnText;
      }
      var size = readSize();
      var sourceN = state.rows.length;
      var sampleN = size.ok ? size.n : 0;
      StatisticoHeader.updateTitle(TITLES[state.view] || 'Data Sampling');
      StatisticoHeader.updateVariable(state.demo ? 'Demo data' : (state.address || 'Active Range'), sampleN || sourceN);
      var nEl = document.getElementById('headerSampleSize');
      if (nEl) nEl.innerHTML = headerNnHtml();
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
    if (qs('btnReview')) qs('btnReview').disabled = !ready;
  }
  function signedPp(value) {
    if (value == null || !isFinite(value)) return '—';
    var text = value.toFixed(1);
    return (value > 0 ? '+' : '') + text;
  }
  function renderChart(keys, indices) {
    if (!keys.length) {
      qs('chart').innerHTML = '<p class="samp-note">No categorical field is available.</p>';
      return;
    }
    if (state.method === 'split' && draft().generated && draft().generated.testIndices) {
      var generatedSplit = draft().generated;
      var trainShares = Engine.groupShares(keys, generatedSplit.trainIndices);
      var testMap = {};
      Engine.groupShares(keys, generatedSplit.testIndices).forEach(function (row) { testMap[row.key] = row; });
      var shownSplit = trainShares.slice(0, 12);
      var sourceTotal = state.rows.length;
      function shareText(count, total) {
        var pct = total ? (100 * count) / total : 0;
        return count.toLocaleString() + ' · ' + pct.toFixed(1) + '%';
      }
      qs('chart').innerHTML = '<table class="samp-table"><thead><tr><th>Group</th><th class="samp-col-source">Source</th><th class="samp-col-sample">Training</th><th class="samp-col-test">Test</th><th class="samp-col-gap">Δ (pp)</th></tr></thead><tbody>'
        + shownSplit.map(function (row) {
          var test = testMap[row.key] || { sample: 0 };
          var gap = Engine.splitGapPp(row.sample, generatedSplit.n, test.sample, generatedSplit.test);
          return '<tr><td><bdi>' + esc(Engine.stratumLabel(row.key)) + '</bdi></td>'
            + '<td class="samp-col-source">' + shareText(row.source, sourceTotal) + '</td>'
            + '<td class="samp-col-sample">' + shareText(row.sample, generatedSplit.n) + '</td>'
            + '<td class="samp-col-test">' + shareText(test.sample, generatedSplit.test) + '</td>'
            + '<td class="samp-col-gap">' + signedPp(gap) + '</td></tr>';
        }).join('')
        + '</tbody></table><p class="samp-note">Δ is the training share minus the test share, calculated before rounding.</p>'
        + (trainShares.length > shownSplit.length ? '<p class="samp-note">Showing 12 of ' + trainShares.length + ' levels.</p>' : '');
      return;
    }
    var shares = Engine.groupShares(keys, indices);
    var drawn = !!(indices && indices.length);
    var shown = shares.slice(0, 12);
    qs('chart').innerHTML = shown.map(function (row) {
      var sourceTip = 'Source (N): ' + row.source + ' · ' + row.sourcePct.toFixed(1) + '%';
      var sampleTip = 'Sample (n): ' + row.sample + ' · ' + row.samplePct.toFixed(1) + '%';
      var gap = drawn && row.pp != null ? '<span class="samp-gap">' + signedPp(row.pp) + ' pp</span>' : '';
      var sampleRow = drawn
        ? '<div class="samp-barrow" title="' + esc(sampleTip) + '"><div class="samp-track"><div class="samp-bar sample" style="width:' + Math.min(100, row.samplePct) + '%"></div></div><span>' + row.sample.toLocaleString() + ' · ' + row.samplePct.toFixed(1) + '%</span>' + gap + '</div>'
        : '';
      return '<div class="samp-group"><strong><bdi>' + esc(Engine.stratumLabel(row.key)) + '</bdi></strong>'
        + '<div class="samp-barrow" title="' + esc(sourceTip) + '"><div class="samp-track"><div class="samp-bar source" style="width:' + Math.min(100, row.sourcePct) + '%"></div></div><span>' + row.source.toLocaleString() + ' · ' + row.sourcePct.toFixed(1) + '%</span></div>'
        + sampleRow + '</div>';
    }).join('') + (shares.length > shown.length ? '<p class="samp-note">Showing 12 of ' + shares.length + ' levels.</p>' : '');
  }
  function spanLabel(start, end) {
    if (end <= start) return 'Empty range';
    if (end === start + 1) return Engine.sourceRowLabel(start, state.address, state.demo);
    if (state.demo) return 'Demo rows ' + (start + 1).toLocaleString() + '–' + end.toLocaleString();
    var first = Engine.sourceRowLabel(start, state.address, false);
    var last = Engine.sourceRowLabel(end - 1, state.address, false);
    if (/^\d+$/.test(first) && /^\d+$/.test(last)) return 'Rows ' + Number(first).toLocaleString() + '–' + Number(last).toLocaleString();
    return first + '–' + last;
  }
  function memberLabel(indices) {
    if (!indices.length) return 'Empty range';
    var last = indices[indices.length - 1];
    if (last - indices[0] + 1 === indices.length) return spanLabel(indices[0], last + 1);
    return Engine.sourceRowLabel(indices[0], state.address, state.demo) + ' … ' + Engine.sourceRowLabel(last, state.address, state.demo);
  }
  function patternOptions() {
    var options = [{ value: 'order', label: 'Source order' }];
    if (state.method === 'strat' && activeStrata().length) options.push({ value: 'design', label: 'Sampling strata' });
    if (state.method === 'cluster' && draft().clusterField) options.push({ value: 'design', label: 'Clusters' });
    categoricalNames().forEach(function (name) {
      options.push({ value: 'field:' + name, label: 'Group by ' + name });
    });
    return options;
  }
  function patternChoice() {
    var options = patternOptions();
    var wanted = draft().patternGroup || '';
    var i;
    for (i = 0; i < options.length; i++) if (options[i].value === wanted) return wanted;
    if (state.method === 'strat' && activeStrata().length) return 'design';
    if (state.method === 'cluster' && draft().clusterField) return 'design';
    return 'order';
  }
  function patternSignature() {
    var size = readSize();
    return [
      state.sourceVersion,
      sourceKey(),
      state.method,
      size.ok ? size.n : '',
      state.method === 'random' && draft().replacement ? 'replace' : '',
      state.method === 'strat' ? activeStrata().join('\u001f') : '',
      state.method === 'cluster' ? (draft().clusterField || '') : '',
      state.method === 'split' ? (draft().splitStrategy || '') : '',
      patternChoice()
    ].join('|');
  }
  function orderBuckets() {
    return Engine.sourceRanges(state.rows.length, 10).map(function (range) {
      var indices = [];
      var i;
      for (i = range.start; i < range.end; i++) indices.push(i);
      return { label: spanLabel(range.start, range.end), indices: indices, planned: null };
    });
  }
  function fieldBuckets(name) {
    var order = [];
    var groups = Object.create(null);
    columnValues(name).forEach(function (value, index) {
      var key = Engine.stratumKey(value);
      if (!groups[key]) {
        groups[key] = [];
        order.push(key);
      }
      groups[key].push(index);
    });
    return order.map(function (key) {
      return { label: Engine.stratumLabel(key), indices: groups[key], planned: null };
    });
  }
  function stratBuckets() {
    var names = activeStrata();
    var keys = names.length ? strataKeys(names) : [];
    var order = [];
    var groups = Object.create(null);
    keys.forEach(function (key, index) {
      if (!groups[key]) {
        groups[key] = [];
        order.push(key);
      }
      groups[key].push(index);
    });
    var planned = Object.create(null);
    var size = readSize();
    if (size.ok && keys.length) {
      var plan = Engine.planAllocation(keys, size.n);
      if (plan.ok) plan.rows.forEach(function (row) { planned[row.key] = row.planned; });
    }
    return order.map(function (key) {
      return { label: Engine.stratumLabel(key), indices: groups[key], planned: Object.prototype.hasOwnProperty.call(planned, key) ? planned[key] : null };
    });
  }
  function clusterBuckets() {
    var generated = draft().generated;
    if (generated && generated.clusters && generated.clusters.length) {
      var listed = generated.clusters.map(function (row) {
        return { label: row.label, indices: row.indices.slice(), planned: null };
      });
      return listed;
    }
    var order = [];
    var groups = Object.create(null);
    var blank = [];
    columnValues(draft().clusterField).forEach(function (value, index) {
      var key = Engine.typedKey(value);
      if (key.missing) {
        blank.push(index);
        return;
      }
      if (!groups[key.id]) {
        groups[key.id] = { label: key.label, indices: [] };
        order.push(key.id);
      }
      groups[key.id].indices.push(index);
    });
    var buckets = order.map(function (id) {
      return { label: groups[id].label, indices: groups[id].indices, planned: null };
    });
    if (blank.length) buckets.push({ label: 'Blank ID', indices: blank, planned: null });
    return buckets;
  }
  function patternModel() {
    var choice = patternChoice();
    var buckets = [];
    var note = '';
    if (choice === 'design' && state.method === 'strat') {
      buckets = stratBuckets();
      note = 'These groups are the sampling strata, including groups with no selected rows.';
    } else if (choice === 'design' && state.method === 'cluster') {
      buckets = clusterBuckets();
      note = 'These groups are the clusters in the design. A selected cluster includes every one of its rows.';
      if (buckets.some(function (bucket) { return bucket.label === 'Blank ID'; })) note += ' Blank IDs are not a cluster.';
    } else if (choice.indexOf('field:') === 0) {
      var field = choice.slice(6);
      buckets = fieldBuckets(field);
      note = 'Grouped by ' + field + ' for display only. The sampling design is unchanged.';
    } else {
      buckets = orderBuckets();
      note = 'Consecutive ranges in source order. These ranges are not sampling strata.';
    }
    if (state.method === 'sys' && choice !== 'order') note += ' Systematic spacing is easier to see in source order.';
    if (!buckets.length) {
      buckets = orderBuckets();
      note = 'Consecutive ranges in source order. These ranges are not sampling strata.';
    }
    buckets.forEach(function (bucket, index) { bucket.id = 'b' + index; });
    return { choice: choice, note: note, buckets: buckets };
  }
  function patternStatus(generated) {
    var counts = Object.create(null);
    var test = Object.create(null);
    if (!generated || !generated.indices) return { counts: counts, test: test, ready: false, draws: 0, unique: 0, testCount: 0 };
    if (state.method === 'split') {
      generated.indices.forEach(function (index) { counts[index] = 1; });
      (generated.testIndices || []).forEach(function (index) { test[index] = 1; });
      return { counts: counts, test: test, ready: true, draws: generated.indices.length, unique: generated.indices.length, testCount: (generated.testIndices || []).length };
    }
    if (state.method === 'random' && draft().replacement && generated.draws) {
      generated.draws.forEach(function (index) { counts[index] = (counts[index] || 0) + 1; });
      return { counts: counts, test: test, ready: true, draws: generated.draws.length, unique: Object.keys(counts).length, testCount: 0 };
    }
    generated.indices.forEach(function (index) { counts[index] = 1; });
    return { counts: counts, test: test, ready: true, draws: generated.indices.length, unique: generated.indices.length, testCount: 0 };
  }
  function patternSnapshot() {
    if (!exportCheck().ok) return null;
    var status = patternStatus(draft().generated);
    if (!status.ready) return null;
    return { signature: patternSignature(), counts: status.counts };
  }
  function markKind(index, status) {
    if (state.method === 'split') {
      if (status.counts[index]) return 'train';
      if (status.test[index]) return 'test';
      return 'off';
    }
    var count = status.counts[index] || 0;
    if (count > 1) return 'repeat';
    if (count === 1) return 'on';
    return 'off';
  }
  function rowTip(index, status) {
    var label = Engine.sourceRowLabel(index, state.address, state.demo);
    var kind = markKind(index, status);
    var count = status.counts[index] || 0;
    if (kind === 'train') return label + ' · Training';
    if (kind === 'test') return label + ' · Test';
    if (count > 1) return label + ' · ' + count.toLocaleString() + ' draws';
    if (count === 1) return label + ' · Selected';
    return label + ' · Unselected';
  }
  function tally(indices, status) {
    var selected = 0;
    var draws = 0;
    var train = 0;
    var testing = 0;
    indices.forEach(function (index) {
      var count = status.counts[index] || 0;
      draws += count;
      if (state.method === 'split') {
        if (count) train += 1;
        else if (status.test[index]) testing += 1;
      } else if (count) selected += 1;
    });
    return { selected: selected, draws: draws, train: train, testing: testing, eligible: indices.length };
  }
  function patternSvg(indices, status, previous) {
    var cols = 10;
    var rows = Math.max(1, Math.ceil(indices.length / cols));
    var parts = ['<svg class="samp-pattern-svg" dir="ltr" viewBox="0 0 ' + (cols * 10) + ' ' + (rows * 10) + '" role="img">'];
    indices.forEach(function (index, offset) {
      var kind = markKind(index, status);
      var count = status.counts[index] || 0;
      var size = kind === 'off' ? 5 : 8;
      var x = (offset % cols) * 10 + 5;
      var y = Math.floor(offset / cols) * 10 + 5;
      var changed = previous && (previous.counts[index] || 0) !== count ? ' is-new' : '';
      var tip = rowTip(index, status);
      parts.push('<rect class="samp-mark is-' + kind + changed + '" data-index="' + index + '" data-count="' + count + '" data-tip="' + esc(tip) + '" x="' + (x - size / 2) + '" y="' + (y - size / 2) + '" width="' + size + '" height="' + size + '" rx="1.4"><title>' + esc(tip) + '</title></rect>');
      if (count > 1) parts.push('<circle class="samp-dot" cx="' + x + '" cy="' + y + '" r="1.5"></circle>');
    });
    parts.push('</svg>');
    return parts.join('');
  }
  function patternChangeText() {
    var prev = state.patternPrev;
    var now = patternSnapshot();
    if (!prev || !now || prev.signature !== now.signature) return '';
    var keys = Object.create(null);
    Object.keys(prev.counts).forEach(function (key) { keys[key] = true; });
    Object.keys(now.counts).forEach(function (key) { keys[key] = true; });
    if (state.method === 'random' && draft().replacement) {
      var rose = 0;
      var fell = 0;
      Object.keys(keys).forEach(function (key) {
        var before = prev.counts[key] || 0;
        var after = now.counts[key] || 0;
        if (after > before) rose += 1;
        else if (after < before) fell += 1;
      });
      if (!rose && !fell) return 'Draw counts are unchanged.';
      return 'Draw count rose on ' + rose.toLocaleString() + ' rows and fell on ' + fell.toLocaleString() + ' rows.';
    }
    var retained = 0;
    var added = 0;
    var dropped = 0;
    Object.keys(keys).forEach(function (key) {
      var before = (prev.counts[key] || 0) > 0;
      var after = (now.counts[key] || 0) > 0;
      if (before && after) retained += 1;
      else if (after) added += 1;
      else if (before) dropped += 1;
    });
    if (state.method === 'split') {
      return retained.toLocaleString() + ' training rows retained · ' + added.toLocaleString() + ' added to training · ' + dropped.toLocaleString() + ' moved to test.';
    }
    return retained.toLocaleString() + ' retained · ' + added.toLocaleString() + ' newly selected · ' + dropped.toLocaleString() + ' dropped.';
  }
  function patternMembership(status) {
    var rows = [];
    var i;
    for (i = 0; i < state.rows.length; i++) {
      var count = status.counts[i] || 0;
      var label = Engine.sourceRowLabel(i, state.address, state.demo);
      if (state.method === 'split') {
        if (count) rows.push(label + ' · Training');
        else if (status.test[i]) rows.push(label + ' · Test');
        continue;
      }
      if (!count) continue;
      rows.push(count > 1 ? (label + ' × ' + count.toLocaleString()) : label);
    }
    return rows;
  }
  function patternListView() {
    var query = String(state.patternQuery || '').trim().toLowerCase();
    var rows = state.patternList || [];
    var shown = [];
    rows.forEach(function (text) {
      if (!query || text.toLowerCase().indexOf(query) >= 0) shown.push(text);
    });
    var count = query
      ? (shown.length.toLocaleString() + (shown.length === 1 ? ' match' : ' matches'))
      : (rows.length.toLocaleString() + (rows.length === 1 ? ' row ID' : ' row IDs'));
    return { count: count, body: shown.length ? shown.join('\n') : (query ? 'No matching row IDs.' : 'No selected rows.') };
  }
  function paintPatternList() {
    var view = patternListView();
    var count = qs('patternIdCount');
    var list = qs('patternIdList');
    if (count) count.textContent = view.count;
    if (list) list.textContent = view.body;
  }
  function writePatternRead(summary, ids) {
    var box = qs('patternRead');
    if (!box) return;
    var text = box.querySelector('p');
    var list = box.querySelector('div');
    if (text) text.textContent = summary || '';
    if (list) list.textContent = ids || '';
  }
  function bucketCopy(bucket, stats) {
    var rate = stats.eligible ? (100 * (state.method === 'split' ? stats.train : stats.selected) / stats.eligible) : 0;
    var summary = bucket.label + ' · ';
    if (state.method === 'split') summary += stats.train.toLocaleString() + ' training · ' + stats.testing.toLocaleString() + ' test · ' + stats.eligible.toLocaleString() + ' rows';
    else if (state.method === 'random' && draft().replacement) summary += stats.selected.toLocaleString() + ' of ' + stats.eligible.toLocaleString() + ' rows · ' + stats.draws.toLocaleString() + ' draws';
    else summary += stats.selected.toLocaleString() + ' of ' + stats.eligible.toLocaleString() + ' · ' + rate.toFixed(1) + '%';
    if (bucket.planned != null) summary += ' · planned ' + bucket.planned.toLocaleString();
    return summary;
  }
  function bucketIds(indices, status) {
    var lines = [];
    indices.forEach(function (index) {
      var count = status.counts[index] || 0;
      var label = Engine.sourceRowLabel(index, state.address, state.demo);
      if (state.method === 'split') {
        if (count) lines.push(label + ' · Training');
        else if (status.test[index]) lines.push(label + ' · Test');
        return;
      }
      if (!count) return;
      lines.push(count > 1 ? (label + ' × ' + count.toLocaleString()) : label);
    });
    return lines.join('\n');
  }
  function patternLegend() {
    if (state.method === 'split') return '<span class="samp-swatch is-train"></span> Training <span class="samp-swatch is-test"></span> Test';
    var html = '<span class="samp-swatch is-off"></span> Unselected <span class="samp-swatch is-on"></span> Selected';
    if (state.method === 'random' && draft().replacement) html += ' <span class="samp-swatch is-repeat"></span> Repeated draw';
    return html;
  }
  function patternTotals(status) {
    if (!status.ready) return 'No committed draw. Selected marks stay off until the draw finishes.';
    if (state.method === 'split') return status.unique.toLocaleString() + ' training · ' + status.testCount.toLocaleString() + ' test';
    if (state.method === 'random' && draft().replacement) return status.draws.toLocaleString() + ' draws · ' + status.unique.toLocaleString() + ' unique rows';
    return status.unique.toLocaleString() + ' selected of ' + state.rows.length.toLocaleString();
  }
  function patternHtml(generated) {
    if (!state.rows.length) return '';
    var model = patternModel();
    var status = patternStatus(generated);
    var previous = state.patternPrev && status.ready && state.patternPrev.signature === patternSignature() ? state.patternPrev : null;
    var zoomId = '';
    var zoomFrom = 0;
    var zoomTo = 0;
    if (state.patternZoom) {
      var zoomParts = state.patternZoom.split('\u001f');
      model.buckets.forEach(function (bucket) {
        if (bucket.id === zoomParts[0]) zoomId = bucket.id;
      });
      zoomFrom = Number(zoomParts[1]);
      zoomTo = Number(zoomParts[2]);
      if (!zoomId || !(zoomTo > zoomFrom)) state.patternZoom = '';
    }
    var cards = Object.create(null);
    var map = model.buckets.filter(function (bucket) { return !state.patternZoom || bucket.id === zoomId; }).map(function (bucket) {
      var indices = bucket.indices;
      var zoomed = state.patternZoom && bucket.id === zoomId;
      if (zoomed) indices = bucket.indices.slice(zoomFrom, zoomTo);
      var stats = tally(indices, status);
      var visibleLabel = zoomed ? memberLabel(indices) : bucket.label;
      var summary = bucketCopy({ label: visibleLabel, planned: zoomed ? null : bucket.planned }, stats);
      cards[bucket.id] = { summary: summary, ids: bucketIds(indices, status) };
      var countLabel = state.method === 'split'
        ? (stats.train.toLocaleString() + ' · ' + stats.testing.toLocaleString())
        : stats.selected.toLocaleString();
      var body = '';
      if (zoomed || bucket.indices.length <= 100) body = patternSvg(indices, status, previous);
      else {
        var chunks = [];
        var offset = 0;
        while (offset < bucket.indices.length) {
          var slice = bucket.indices.slice(offset, offset + 100);
          var piece = tally(slice, status);
          var rate = piece.eligible ? (100 * (state.method === 'split' ? piece.train : piece.selected) / piece.eligible) : 0;
          var copy = memberLabel(slice) + ' · ';
          if (state.method === 'split') copy += piece.train.toLocaleString() + ' training · ' + piece.testing.toLocaleString() + ' test · Aggregated';
          else if (state.method === 'random' && draft().replacement) copy += piece.selected.toLocaleString() + ' of ' + piece.eligible.toLocaleString() + ' · ' + piece.draws.toLocaleString() + ' draws · Aggregated';
          else copy += piece.selected.toLocaleString() + ' of ' + piece.eligible.toLocaleString() + ' · Aggregated';
          chunks.push('<button type="button" class="samp-agg-cell" data-bucket="' + bucket.id + '" data-zoom="' + esc(bucket.id + '\u001f' + offset + '\u001f' + (offset + slice.length)) + '"><span class="samp-agg-fill" style="width:' + rate.toFixed(1) + '%"></span><span class="samp-agg-copy">' + esc(copy) + '</span></button>');
          offset += slice.length;
        }
        body = '<div class="samp-agg">' + chunks.join('') + '</div>';
      }
      return '<div class="samp-bucket" data-bucket="' + bucket.id + '"><button type="button" class="samp-bucket-hit" data-bucket="' + bucket.id + '" aria-pressed="' + (state.patternPin === bucket.id ? 'true' : 'false') + '" aria-label="' + esc(summary) + '"><span class="samp-bucket-label"><bdi>' + esc(visibleLabel) + '</bdi></span><span class="samp-bucket-count">' + countLabel + '</span>' + (zoomed || bucket.indices.length <= 100 ? body : '') + '</button>' + (zoomed || bucket.indices.length <= 100 ? '' : body) + '</div>';
    }).join('');
    state.patternCards = cards;
    if (state.patternPin && !cards[state.patternPin]) state.patternPin = '';
    state.patternList = patternMembership(status);
    var pinned = state.patternPin ? cards[state.patternPin] : null;
    var listed = patternListView();
    var options = patternOptions().map(function (option) {
      return '<option value="' + esc(option.value) + '"' + (option.value === model.choice ? ' selected' : '') + '>' + esc(option.label) + '</option>';
    }).join('');
    var change = patternChangeText();
    return '<section class="samp-pattern" id="patternMap" data-selected="' + status.unique + '" data-draws="' + status.draws + '">'
      + '<div class="samp-pattern-bar"><label class="samp-pattern-group">Show <select id="patternGroup">' + options + '</select></label><p class="samp-pattern-legend">' + patternLegend() + '</p></div>'
      + '<p class="samp-note">' + esc(model.note) + '</p>'
      + '<p class="samp-pattern-total">' + esc(patternTotals(status)) + '</p>'
      + (change ? '<p id="patternChange" class="samp-note" aria-live="polite">' + esc(change) + '</p>' : '<p id="patternChange" class="samp-note" aria-live="polite"></p>')
      + (state.patternZoom ? '<button type="button" class="samp-pattern-back" data-pattern-back>All groups</button>' : '')
      + '<div class="samp-pattern-map">' + map + '</div>'
      + '<div id="patternRead" class="samp-pattern-read" aria-live="polite"><p>' + esc(pinned ? pinned.summary : 'Hover a range for a summary. Click to pin it and read its row IDs.') + '</p><div>' + esc(pinned ? pinned.ids : '') + '</div></div>'
      + '<details id="patternIds"' + (state.patternIdsOpen ? ' open' : '') + '><summary>Row IDs</summary><label class="samp-pattern-find">Find <input id="patternFind" type="search" value="' + esc(state.patternQuery) + '"></label><p id="patternIdCount">' + esc(listed.count) + '</p><div id="patternIdList" class="samp-pattern-idlist">' + esc(listed.body) + '</div></details>'
      + '</section>';
  }
  function onPatternClick(event) {
    var back = event.target.closest ? event.target.closest('[data-pattern-back]') : null;
    if (back) {
      state.patternZoom = '';
      render();
      return;
    }
    var zoom = event.target.closest ? event.target.closest('[data-zoom]') : null;
    if (zoom) {
      state.patternZoom = zoom.getAttribute('data-zoom') || '';
      render();
      var backButton = qs('designBoard') && qs('designBoard').querySelector('[data-pattern-back]');
      if (backButton) backButton.focus();
      return;
    }
    var hit = event.target.closest ? event.target.closest('.samp-bucket-hit') : null;
    if (!hit) return;
    var id = hit.getAttribute('data-bucket') || '';
    state.patternPin = state.patternPin === id ? '' : id;
    render();
    var next = qs('designBoard') && qs('designBoard').querySelector('.samp-bucket-hit[data-bucket="' + id + '"]');
    if (next) next.focus();
  }
  function onPatternChange(event) {
    if (!event.target || event.target.id !== 'patternGroup') return;
    draft().patternGroup = event.target.value;
    state.patternPin = '';
    state.patternZoom = '';
    render();
  }
  function onPatternInput(event) {
    if (!event.target || event.target.id !== 'patternFind') return;
    state.patternQuery = event.target.value;
    paintPatternList();
  }
  function onPatternPoint(event) {
    if (state.patternPin) return;
    var mark = event.target.closest ? event.target.closest('.samp-mark') : null;
    if (mark) {
      writePatternRead(mark.getAttribute('data-tip') || '', '');
      return;
    }
    var hit = event.target.closest ? event.target.closest('.samp-bucket-hit') : null;
    if (!hit || !state.patternCards) return;
    var card = state.patternCards[hit.getAttribute('data-bucket')];
    if (card) writePatternRead(card.summary, '');
  }
  function onPatternToggle(event) {
    if (event.target && event.target.id === 'patternIds') state.patternIdsOpen = !!event.target.open;
  }
  function onPatternKey(event) {
    if (event.key !== 'Escape') return;
    var tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (!state.patternPin && !state.patternZoom) return;
    if (state.patternPin) state.patternPin = '';
    else state.patternZoom = '';
    render();
  }
  function countWord(count, label) {
    var word = String(label || 'cluster');
    var lower = word.toLowerCase();
    if (count === 1) return lower;
    if (/[^aeiou]y$/i.test(word)) return lower.slice(0, -1) + 'ies';
    if (/s$/i.test(lower)) return lower;
    return lower + 's';
  }
  function clusterBoard(generated, sourceRows) {
    var field = draft().clusterField || 'Cluster';
    var selected = generated.clusters.filter(function (row) { return row.selected; });
    var noun = countWord(generated.clusterCount, field);
    var members = selected.map(function (row) {
      return '<li><bdi>' + esc(row.label) + '</bdi> · ' + row.source.toLocaleString() + (row.source === 1 ? ' row' : ' rows') + '</li>';
    }).join('');
    var list = selected.length > 4
      ? '<details class="samp-members"><summary>' + selected.length.toLocaleString() + ' selected ' + esc(countWord(selected.length, field)) + '</summary><ul>' + members + '</ul></details>'
      : '<ul class="samp-members">' + members + '</ul>';
    var census = generated.k === generated.clusterCount;
    return '<p class="samp-highlight">' + generated.k.toLocaleString() + ' of ' + generated.clusterCount.toLocaleString() + ' ' + esc(noun) + ' selected · ' + generated.indices.length.toLocaleString() + ' of ' + sourceRows.toLocaleString() + ' rows</p>'
      + '<p class="samp-note">Inclusion probability k/M = ' + (100 * generated.inclusion).toFixed(1) + '%. Row share n/N = ' + (100 * generated.rowFraction).toFixed(1) + '%.</p>'
      + list
      + (census ? '<p class="samp-note">All eligible rows included.</p>' : '')
      + '<p class="samp-note">Stratified sampling draws inside groups. Cluster sampling keeps each selected group whole.</p>'
      + (generated.warnings && generated.warnings.length ? '<p class="samp-note">' + esc(generated.warnings[0]) + '</p>' : '');
  }
  function paintLegend(indices) {
    var legend = qs('legend');
    if (!legend) return;
    legend.hidden = state.method === 'split';
    var sample = qs('legendSample');
    if (sample) sample.hidden = state.method === 'cluster' && !(indices && indices.length);
  }
  function renderDesign(size, indices, generated) {
    var board = qs('designBoard');
    if (!board) return;
    if (!state.rows.length || !size.ok) {
      board.innerHTML = '';
      return;
    }
    var N = state.rows.length;
    var n = size.n;
    if (state.method === 'split') {
      if (!generated) { board.innerHTML = patternHtml(null); return; }
      var splitHtml = '';
      if (generated.classes) {
        splitHtml += '<table class="samp-table"><thead><tr><th>Class</th><th>Source</th><th>Training</th><th>Test</th></tr></thead><tbody>' + generated.classes.map(function (row) {
          var trainPct = row.source ? (100 * row.train / row.source).toFixed(1) : '0.0';
          var testPct = row.source ? (100 * row.test / row.source).toFixed(1) : '0.0';
          return '<tr><td><bdi>' + esc(row.label) + '</bdi></td><td>' + row.source.toLocaleString() + '</td><td>' + row.train.toLocaleString() + ' · ' + trainPct + '%</td><td>' + row.test.toLocaleString() + ' · ' + testPct + '%</td></tr>';
        }).join('') + '</tbody></table>';
      }
      if (generated.groups) {
        splitHtml += '<p class="samp-note">' + generated.groups.length.toLocaleString() + ' groups. Training groups and test groups do not share an entity.</p>';
      }
      board.innerHTML = splitHtml + patternHtml(generated);
      return;
    }
    if (state.method === 'cluster') {
      if (!generated) { board.innerHTML = patternHtml(null); return; }
      board.innerHTML = clusterBoard(generated, N) + patternHtml(generated);
      return;
    }
    if (state.method === 'random' && draft().replacement) {
      var html = '<p class="samp-help">Each draw picks one eligible row. A row can appear more than once. d/N is not coverage.</p>';
      if (generated && generated.draws) {
        html += '<p class="samp-note">Unique coverage ' + (100 * generated.coverage).toFixed(1) + '% (' + generated.unique.toLocaleString() + ' of N). Undrawn rows ' + generated.undrawn.toLocaleString() + '. Expected unique rows ' + formatStat(generated.expectedUnique) + '.</p>';
      }
      board.innerHTML = html + patternHtml(generated);
      return;
    }
    if (state.method === 'random') {
      board.innerHTML = '<p class="samp-help">Each row has an equal chance of ' + ((100 * n) / N).toFixed(1) + '% (n/N).</p>'
        + (indices ? '<p class="samp-note">' + indices.length.toLocaleString() + ' distinct rows, without replacement, in source order.</p>' : '')
        + patternHtml(generated);
      return;
    }
    if (state.method === 'sys') {
      var interval = N / n;
      var html = '<p class="samp-help">Interval N/n = ' + interval.toFixed(3) + '.</p>';
      if (generated && generated.start != null && indices) {
        var first = indices.slice(0, 8).map(function (index) { return index + 1; }).join(', ');
        html += '<p class="samp-note">Random start at source position ' + (Math.floor(generated.start) + 1) + '. First selected positions: ' + first + '.</p>';
      }
      board.innerHTML = html + patternHtml(generated);
      return;
    }
    var names = activeStrata();
    if (!names.length) {
      board.innerHTML = '<p class="samp-note">Choose at least one categorical field.</p>' + patternHtml(generated);
      return;
    }
    var plan = Engine.planAllocation(strataKeys(names), n);
    if (!plan.ok) {
      board.innerHTML = '<p class="samp-note">' + esc(plan.message) + '</p>' + patternHtml(generated);
      return;
    }
    var drawn = {};
    if (indices && generated && generated.allocation) {
      generated.allocation.forEach(function (row) { drawn[row.key] = row.selected; });
    }
    var uncovered = plan.rows.filter(function (row) { return row.source > 0 && row.planned === 0; }).length;
    var high = names.filter(function (name) {
      return Engine.columnProfile(state.rows, state.headers.indexOf(name)).distinct > 12;
    });
    var note = plan.observed + ' observed strata · smallest group ' + plan.smallest.toLocaleString();
    if (n < plan.observed) note += '. n is smaller than the number of cells, so full coverage is impossible.';
    if (uncovered) note += ' ' + uncovered + ' cell' + (uncovered === 1 ? ' has' : 's have') + ' rows but a planned sample of 0.';
    if (high.length) note += ' High-cardinality: ' + high.join(', ') + ' (' + high.map(function (name) {
      return Engine.columnProfile(state.rows, state.headers.indexOf(name)).distinct + ' distinct';
    }).join(', ') + ').';
    var totals = { source: 0, planned: 0, got: 0 };
    var body = plan.rows.map(function (row) {
      totals.source += row.source;
      totals.planned += row.planned;
      var got = indices ? (drawn[row.key] || 0) : null;
      if (got != null) totals.got += got;
      return '<tr><td>' + esc(row.label) + '</td><td class="samp-col-source">' + row.source.toLocaleString() + '</td><td class="samp-col-source">' + row.sourcePct.toFixed(1) + '%</td><td class="samp-col-planned">' + row.planned.toLocaleString() + '</td><td class="samp-col-sample">' + (got == null ? '—' : got.toLocaleString()) + '</td></tr>';
    }).join('');
    body += '<tr><td>Total</td><td class="samp-col-source">' + totals.source.toLocaleString() + '</td><td class="samp-col-source">100%</td><td class="samp-col-planned">' + totals.planned.toLocaleString() + '</td><td class="samp-col-sample">' + (indices ? totals.got.toLocaleString() : '—') + '</td></tr>';
    var windowRows = plan.rows.length > 8 ? plan.rows.length : 0;
    board.innerHTML = '<p class="samp-help">' + esc(names.join(' × ')) + '</p><p class="samp-note">' + esc(note) + '</p>'
      + patternHtml(generated)
      + (windowRows ? '<p class="samp-note">All ' + plan.rows.length + ' cells are listed. Totals cover every cell.</p>' : '')
      + '<div class="samp-preview"><table class="samp-table"><thead><tr><th>Group</th><th class="samp-col-source">Source</th><th class="samp-col-source">Source %</th><th class="samp-col-planned">Planned n</th><th class="samp-col-sample">Drawn n</th></tr></thead><tbody>'
      + body + '</tbody></table></div>';
  }
  function renderPreview(indices) {
    var headers = state.headers;
    qs('previewHead').innerHTML = '<tr>' + headers.map(function (name) { return '<th>' + esc(name) + '</th>'; }).join('') + '</tr>';
    var total = (indices || []).length;
    var summary = qs('previewSummary');
    if (summary) {
      summary.textContent = total > 8
        ? ('Preview of the first 8 of ' + total.toLocaleString() + ' rows')
        : ('Preview of all ' + total.toLocaleString() + ' rows');
    }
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
  function parsedCells(indices) {
    var col = columnIndex(state.diagnostic);
    var list = indices || state.rows.map(function (_, index) { return index; });
    return list.map(function (index) {
      var cell = state.rows[index] ? state.rows[index][col] : null;
      return Engine.numericCell(cell);
    });
  }
  function shownMean(value, reason) {
    if (value == null || !isFinite(value)) return { text: '—', reason: reason || 'Mean unavailable' };
    return { text: formatStat(value), reason: '' };
  }
  function taggedCell(tag, text, reason, cls) {
    var klass = cls ? ' class="' + cls + '"' : '';
    var label = reason ? ' title="' + esc(reason) + '" aria-label="' + esc(reason) + '"' : '';
    return '<' + tag + klass + label + '>' + esc(text) + '</' + tag + '>';
  }
  function largestGapText(compared) {
    if (!compared.largest) {
      return 'No stratum has a comparable mean gap. ' + compared.comparable + ' of ' + compared.strata + ' strata are comparable.';
    }
    var parts = compared.ties.map(function (row) {
      return '<bdi>' + esc(Engine.stratumLabel(row.key)) + '</bdi> ' + esc(Engine.formatSigned(row.gap, 2));
    });
    var line = 'Largest gap · ' + parts.join(' · tied with ');
    if (compared.comparable < compared.strata) line += ' · ' + compared.comparable + ' of ' + compared.strata + ' strata are comparable';
    return line;
  }
  function paintStratumMeans(indices, generated) {
    var available = state.method === 'strat' && activeStrata().length && columnIndex(state.diagnostic) >= 0;
    qs('meanModeSwitch').hidden = !available;
    var byStratum = available && state.meanMode === 'stratum';
    qs('meanOverall').setAttribute('aria-selected', byStratum ? 'false' : 'true');
    qs('meanStratum').setAttribute('aria-selected', byStratum ? 'true' : 'false');
    qs('numOverall').hidden = byStratum;
    var panel = qs('stratumMeans');
    if (!byStratum || !indices) {
      panel.hidden = true;
      if (!indices) {
        qs('stratumMeansBody').innerHTML = '';
        qs('stratumMeansFoot').innerHTML = '';
        qs('stratumOverallGap').textContent = '';
        qs('stratumLargestGap').textContent = '';
      }
      return;
    }
    var names = activeStrata();
    var keys = strataKeys(names);
    var order = generated && generated.allocation ? generated.allocation.map(function (row) { return row.key; }) : [];
    var sampleKeys = indices.map(function (index) { return keys[index]; });
    var compared = Engine.stratumMeanComparison(keys, parsedCells(null), sampleKeys, parsedCells(indices), order);
    panel.hidden = false;
    qs('stratumMeansTitle').innerHTML = '<bdi>' + esc(state.diagnostic || 'Field') + '</bdi> by <bdi>' + esc(names.join(' × ')) + '</bdi>';
    if (!compared.ok) {
      qs('stratumOverallGap').textContent = 'Overall gap —';
      qs('stratumLargestGap').textContent = compared.message || 'Stratum means are unavailable.';
      qs('stratumMeansStatus').textContent = '';
      qs('stratumMeansBody').innerHTML = '';
      qs('stratumMeansFoot').innerHTML = '';
      qs('stratumMissingBody').textContent = '';
      return;
    }
    var overall = compared.overall;
    qs('stratumOverallGap').textContent = overall.gap == null ? 'Overall gap —' : ('Overall gap ' + Engine.formatSigned(overall.gap, 2));
    if (overall.gap == null && overall.reason) qs('stratumOverallGap').setAttribute('title', overall.reason);
    else qs('stratumOverallGap').removeAttribute('title');
    qs('stratumLargestGap').innerHTML = largestGapText(compared);
    qs('stratumMeansStatus').textContent = overall.sourceMissing || overall.sampleMissing
      ? (overall.sourceMissing.toLocaleString() + ' source values are missing and ' + overall.sampleMissing.toLocaleString() + ' sample values are missing.')
      : 'All rows valid.';
    var tieKeys = Object.create(null);
    compared.ties.forEach(function (row) { tieKeys[row.key] = true; });
    qs('stratumMeansBody').innerHTML = compared.rows.map(function (row) {
      var source = shownMean(row.sourceMean, row.reason);
      var sample = shownMean(row.sampleMean, row.reason);
      var gapText = row.gap == null ? '—' : Engine.formatSigned(row.gap, 2);
      var gapReason = row.gap == null ? row.reason : '';
      return '<tr' + (tieKeys[row.key] ? ' class="is-largest"' : '') + '>'
        + '<td><bdi>' + esc(Engine.stratumLabel(row.key)) + '</bdi></td>'
        + '<td>' + row.sourceValid.toLocaleString() + ' / ' + row.sampleValid.toLocaleString() + '</td>'
        + taggedCell('td', source.text, source.reason, 'samp-col-source')
        + taggedCell('td', sample.text, sample.reason, 'samp-col-sample')
        + taggedCell('td', gapText, gapReason, '')
        + '</tr>';
    }).join('');
    var overallSource = shownMean(overall.sourceMean, overall.reason);
    var overallSample = shownMean(overall.sampleMean, overall.reason);
    var overallGap = overall.gap == null ? '—' : Engine.formatSigned(overall.gap, 2);
    qs('stratumMeansFoot').innerHTML = '<tr><th>Overall</th><th>'
      + overall.sourceValid.toLocaleString() + ' / ' + overall.sampleValid.toLocaleString() + '</th>'
      + taggedCell('th', overallSource.text, overallSource.reason, 'samp-col-source')
      + taggedCell('th', overallSample.text, overallSample.reason, 'samp-col-sample')
      + taggedCell('th', overallGap, overall.gap == null ? overall.reason : '', '')
      + '</tr>';
    var notes = compared.rows.filter(function (row) { return row.sourceMissing || row.sampleMissing; });
    qs('stratumMissingBody').innerHTML = notes.length
      ? notes.map(function (row) {
        return '<p><bdi>' + esc(Engine.stratumLabel(row.key)) + '</bdi>: '
          + row.sourceMissing.toLocaleString() + ' source missing, '
          + row.sampleMissing.toLocaleString() + ' sample missing.</p>';
      }).join('')
      : '<p>All rows valid.</p>';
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
    if (qs('seedCaption')) qs('seedCaption').textContent = 'Seed ' + (draft().seed === '' ? '—' : draft().seed);
    qs('countInput').max = state.rows.length || 1;
    document.querySelectorAll('input[name="sizeMode"]').forEach(function (input) {
      input.checked = input.value === draft().sizeMode;
    });
    qs('stratumField').hidden = state.method !== 'strat';
    qs('systematicNote').hidden = state.method !== 'sys';
    qs('methodHint').textContent = HINTS[state.method] || '';
    qs('sizeNote').textContent = size.ok
      ? (size.note || ('n=' + size.n.toLocaleString() + ' · ' + size.fractionText + ' of N=' + state.rows.length.toLocaleString() + '.'))
      : (state.rows.length ? size.message : '');
    var columnCount = state.headers.length;
    var columnLabel = columnCount + (columnCount === 1 ? ' variable' : ' variables');
    var sizeLabel = state.rows.length ? ('N=' + state.rows.length.toLocaleString() + (size.ok ? ' · n=' + size.n.toLocaleString() : '')) : '';
    if (state.method === 'split' && size.ok) sizeLabel = state.rows.length ? ('N=' + state.rows.length.toLocaleString() + ' · train=' + (generated && generated.test != null ? generated.n : size.n).toLocaleString()) : '';
    if (state.method === 'cluster') sizeLabel = state.rows.length ? ('N=' + state.rows.length.toLocaleString() + (generated ? ' · n=' + generated.indices.length.toLocaleString() : '')) : '';
    qs('sourceLine').textContent = state.rows.length
      ? (sizeLabel + ' · ' + columnLabel + ' · ' + (state.address || 'Active Range'))
      : 'No source loaded. Open this module from a worksheet range.';
    paintHeadline(size, indices, generated);
    syncDesignControls(size);
    var diag = columnIndex(state.diagnostic);
    var sourceStats = diag >= 0 ? Engine.numericSummary(state.rows, null, diag) : null;
    var sampleStats = diag >= 0 && indices ? Engine.numericSummary(state.rows, indices, diag) : null;
    function summaryCell(summary, key, sampleSide) {
      if (sampleSide && !indices) return '—';
      if (!summary) return '—';
      if (key === 'valid' || key === 'missing') return String(summary[key]);
      return formatStat(summary[key]);
    }
    qs('compareCol').textContent = state.diagnostic || 'Statistic';
    qs('sourceValid').textContent = summaryCell(sourceStats, 'valid', false);
    qs('sampleValid').textContent = summaryCell(sampleStats, 'valid', true);
    qs('sourceMissing').textContent = summaryCell(sourceStats, 'missing', false);
    qs('sampleMissing').textContent = summaryCell(sampleStats, 'missing', true);
    qs('sourceMean').textContent = summaryCell(sourceStats, 'mean', false);
    qs('sampleMean').textContent = summaryCell(sampleStats, 'mean', true);
    qs('sourceSD').textContent = summaryCell(sourceStats, 'sd', false);
    qs('sampleSD').textContent = summaryCell(sampleStats, 'sd', true);
    qs('sourceMedian').textContent = summaryCell(sourceStats, 'median', false);
    qs('sampleMedian').textContent = summaryCell(sampleStats, 'median', true);
    paintDistribution(indices);
    paintComparisonColumns(sampleStats);
    paintBalance(indices, generated);
    syncGap('num');
    syncGap('cat');
    paintStratumMeans(indices, generated);
    paintClusterPanel();
    qs('compareStratumMeans').hidden = !(state.method === 'strat' && activeStrata().length && numericNames().length && indices);
    renderChart(inspectKeys(), indices);
    paintLegend(indices);
    renderDesign(size, indices, generated);
    renderPreview(indices);
    var numerical = state.inspectTab !== 'cat';
    qs('tabNum').setAttribute('aria-selected', numerical ? 'true' : 'false');
    qs('tabCat').setAttribute('aria-selected', numerical ? 'false' : 'true');
    qs('numPane').hidden = !numerical;
    qs('catPane').hidden = numerical;
    qs('configure').hidden = state.view === 'review';
    qs('reviewPanel').hidden = state.view !== 'review';
    qs('inspectPanel').hidden = state.view === 'review';
    if (qs('retainedFields')) qs('retainedFields').textContent = state.headers.length ? ('Retained fields: ' + state.headers.join(', ')) : '';
    qs('methodActions').hidden = state.view === 'review';
    qs('reviewActions').hidden = state.view !== 'review';
    qs('inspectTitle').textContent = state.method === 'split' ? 'Inspect split' : 'Inspect sample';
    var clusterCensus = state.method === 'cluster' && generated && generated.k === generated.clusterCount;
    qs('btnResample').disabled = !check.ok || clusterCensus;
    qs('btnResample').title = clusterCensus ? 'All eligible rows are already included.' : '';
    var exportReady = check.ok && !state.pendingWrite;
    var methodLabel = TITLES[state.method];
    if (check.ok) {
      var sourceLabel = state.address || (state.demo ? 'Demo' : 'Active Range');
      var countText = 'n=' + indices.length.toLocaleString();
      if (state.method === 'split' && generated) countText = 'train=' + generated.n.toLocaleString() + ' · test=' + generated.test.toLocaleString();
      if (state.method === 'random' && draft().replacement && generated) countText = 'd=' + generated.n.toLocaleString() + ' · unique=' + generated.unique.toLocaleString();
      if (state.method === 'cluster' && generated) countText = 'k=' + generated.k + '/' + generated.clusterCount + ' · n=' + generated.indices.length.toLocaleString();
      qs('reviewState').textContent = methodLabel + ' · ' + sourceLabel + ' · N=' + state.rows.length.toLocaleString() + ' · ' + countText + ' · Seed ' + draft().seed;
    } else {
      qs('reviewState').textContent = state.method === 'split' ? 'The split is not ready.' : 'The sample is not ready.';
    }
    paintExportChoices(indices, check, exportReady);
    paintNav();
    syncHeader();
    paintNotice();
  }
  function finishDraw(id, request, method, version) {
    if (id !== drawSerial || version !== state.sourceVersion) return;
    var result = Engine.sample(request);
    if (id !== drawSerial || version !== state.sourceVersion) return;
    resampleBusy = false;
    if (!result.ok) {
      if (state.drafts[method]) state.drafts[method].generated = null;
      paintDraw('warn', result.message, true);
      render();
      return;
    }
    if (!state.drafts[method]) return;
    state.drafts[method].generated = result;
    state.drawnFingerprint = Engine.sourceFingerprint(state.headers, state.rows);
    if (state.method !== method) return;
    setStatus('');
    render();
    var wait = reducedMotion() ? 0 : Math.max(0, 700 - (Date.now() - ringStartedAt));
    if (wait === 0) {
      paintDraw('ready', readyText(), true);
      return;
    }
    paintDraw('committed', readyText(), false);
    ringSettleTimer = setTimeout(function () {
      ringSettleTimer = 0;
      if (id !== drawSerial) return;
      paintDraw('ready', readyText(), true);
    }, wait);
  }
  function scheduleDraw(delay) {
    if (!patternResample) state.patternPrev = null;
    if (!state.rows.length) {
      rejectDraw('Open this module from a worksheet range.');
      return;
    }
    var size = readSize();
    if (!size.ok) {
      rejectDraw(size.message);
      return;
    }
    if (state.method === 'strat' && !activeStrata().length) {
      rejectDraw('Choose a stratification variable.');
      return;
    }
    if (exportCheck().ok) {
      quietReady();
      return;
    }
    cancelPendingDraw();
    var id = drawSerial;
    draft().generated = null;
    paintDraw('busy', state.method === 'split' ? 'Drawing split…' : 'Drawing sample…', false);
    ringStartedAt = Date.now();
    render();
    var request = currentRequest(readSize());
    var method = state.method;
    var version = state.sourceVersion;
    drawDebounce = setTimeout(function () {
      drawDebounce = 0;
      if (id !== drawSerial || version !== state.sourceVersion) return;
      requestAnimationFrame(function () {
        setTimeout(function () { finishDraw(id, request, method, version); }, 0);
      });
    }, delay);
  }
  function showView(view) {
    if (view === 'review') {
      if (!exportCheck().ok) return;
      state.view = 'review';
      render();
      requestSheetNames();
      return;
    }
    var previous = state.method;
    if (view !== previous) {
      state.patternPin = '';
      state.patternZoom = '';
    }
    state.method = view;
    state.view = view;
    render();
    if (previous === view) return;
    if (exportCheck().ok) quietReady();
    else scheduleDraw(0);
  }
  function spinResampleIcon() {
    var mark = qs('btnResample') && qs('btnResample').querySelector('.samp-resample-mark');
    if (!mark || reducedMotion() || typeof mark.animate !== 'function') return;
    if (resampleSpin) {
      resampleSpin.onfinish = null;
      resampleSpin.cancel();
      resampleSpin = null;
    }
    resampleSpin = mark.animate(
      [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
      { duration: 700, easing: 'cubic-bezier(.25,.65,.3,1)' }
    );
    resampleSpin.onfinish = function () {
      resampleSpin = null;
      if (resampleBusy) spinResampleIcon();
    };
  }
  function resample() {
    if (!exportCheck().ok) return;
    patternResample = true;
    state.patternPrev = patternSnapshot();
    draft().seed = String((Number(draft().seed) + 1) >>> 0);
    scheduleDraw(0);
    patternResample = false;
    if (!drawDebounce) state.patternPrev = null;
    if (!drawDebounce) return;
    resampleBusy = true;
    spinResampleIcon();
  }
  function download(name, type, content) {
    var url = URL.createObjectURL(new Blob([content], { type: type }));
    var link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function textColumns() {
    var columns = [];
    state.headers.forEach(function (name, index) {
      if (isIdentifierName(name)) columns.push(index);
    });
    return columns;
  }
  function exportRoles(indices) {
    var generated = draft().generated;
    if (state.method === 'split') {
      var splitRoles = ['training', 'test'];
      if (state.exportReport) splitRoles.push('splitReport');
      return splitRoles;
    }
    if (state.method === 'random' && draft().replacement) {
      var drawRoles = ['sample'];
      if (state.exportReport) drawRoles.push('report');
      return drawRoles;
    }
    var roles = ['sample'];
    if (state.exportReport) roles.push('report');
    var census = !!(indices && indices.length === state.rows.length);
    if (state.method === 'cluster' && generated && generated.k === generated.clusterCount) census = true;
    if (state.exportRemainder && indices && !census) roles.push('remainder');
    return roles;
  }
  function worksheetActionLabel(count) {
    if (!state.office) return 'Download ' + count + ' CSV file' + (count === 1 ? '' : 's');
    return 'Create ' + count + ' worksheet' + (count === 1 ? '' : 's');
  }
  function paintExportChoices(indices, check, exportReady) {
    var roles = exportRoles(indices);
    var proposed = Engine.proposeWorkbookNames(roles, state.existingSheets || []);
    var names = proposed.ok ? proposed.names : [];
    function nameFor(role, fallback) {
      var index = roles.indexOf(role);
      return index >= 0 && names[index] ? names[index] : fallback;
    }
    var generated = draft().generated;
    var split = state.method === 'split';
    var replaced = state.method === 'random' && draft().replacement;
    var census = !!(indices && state.rows.length && indices.length === state.rows.length && !replaced);
    if (state.method === 'cluster' && generated && generated.k === generated.clusterCount) census = true;
    if (qs('exportTestOption')) qs('exportTestOption').hidden = !split;
    if (qs('exportRemainderOption')) qs('exportRemainderOption').hidden = split || replaced;
    if (qs('exportReport')) qs('exportReport').checked = !!state.exportReport;
    if (qs('exportRemainder')) {
      qs('exportRemainder').disabled = census || !check.ok;
      qs('exportRemainder').checked = !!state.exportRemainder && !census;
    }
    var countLabel = indices ? indices.length.toLocaleString() : '0';
    if (split && generated) {
      qs('exportSampleTitle').textContent = nameFor('training', 'Training') + ' · Required';
      qs('exportSampleDetail').textContent = generated.n.toLocaleString() + ' training rows with the original columns';
      qs('exportTestTitle').textContent = nameFor('test', 'Test') + ' · Required';
      qs('exportTestDetail').textContent = generated.test.toLocaleString() + ' test rows with the original columns';
      qs('exportReportTitle').textContent = state.exportReport ? nameFor('splitReport', 'Split report') : 'Split report';
      qs('exportReportDetail').textContent = 'Strategy, seed, class or group counts, and row mapping';
    } else if (replaced && generated) {
      qs('exportSampleTitle').textContent = nameFor('sample', 'Created Sample') + ' · Required';
      qs('exportSampleDetail').textContent = generated.n.toLocaleString() + ' draws in draw order, repeats kept';
      qs('exportReportTitle').textContent = state.exportReport ? nameFor('report', 'Sampling report') : 'Sampling report';
      qs('exportReportDetail').textContent = 'Method, seed, and draw frequencies';
    } else {
      qs('exportSampleTitle').textContent = nameFor('sample', 'Created Sample') + ' · Required';
      qs('exportSampleDetail').textContent = countLabel + ' selected rows with the original columns';
      qs('exportReportTitle').textContent = state.exportReport ? nameFor('report', 'Sampling report') : 'Sampling report';
      qs('exportReportDetail').textContent = 'Method, seed, balance, and source row numbers';
    }
    if (census) {
      qs('exportRemainderTitle').textContent = 'Remaining rows';
      qs('exportRemainderDetail').textContent = state.method === 'cluster'
        ? 'Unavailable. This sample includes every eligible cluster.'
        : 'Unavailable. This sample includes every eligible row.';
    } else if (!split && !replaced) {
      qs('exportRemainderTitle').textContent = state.exportRemainder ? nameFor('remainder', 'Remaining rows') : 'Remaining rows';
      var outside = indices ? Math.max(0, state.rows.length - indices.length) : 0;
      qs('exportRemainderDetail').textContent = state.method === 'cluster'
        ? outside.toLocaleString() + ' rows in clusters that were not selected'
        : outside.toLocaleString() + ' eligible rows outside this sample';
    }
    var action = proposed.ok ? worksheetActionLabel(names.length) : 'Create worksheets';
    qs('btnExport').textContent = action;
    qs('btnExport').disabled = !exportReady || !proposed.ok;
    if (qs('btnExportHere')) {
      qs('btnExportHere').textContent = action;
      qs('btnExportHere').disabled = !exportReady || !proposed.ok;
    }
    var place = state.office
      ? 'New worksheets in this workbook.'
      : 'This preview downloads CSV files. It is not connected to Excel.';
    var suffix = proposed.ok && proposed.suffix ? ' A shared suffix was added because a worksheet name was already in use.' : '';
    qs('exportNote').textContent = place + ' The source stays unchanged.' + suffix;
  }
  function balanceSnapshot(indices) {
    var scope = 'This field and the loaded source only. This is not the percent of rows matched and not a probability that the sample is representative.';
    if (state.inspectTab !== 'cat') {
      var col = columnIndex(state.diagnostic);
      if (col < 0 || !state.diagnostic) return null;
      var sourceStats = Engine.numericSummary(state.rows, null, col);
      var sampleStats = Engine.numericSummary(state.rows, indices, col);
      var sim = Engine.cumulativeSimilarity(Engine.numericValues(state.rows, null, col), Engine.numericValues(state.rows, indices, col));
      return {
        field: state.diagnostic,
        scope: scope,
        metric: 'Cumulative similarity',
        definition: '100 × (1 − D), where D is the largest absolute gap between the source and sample cumulative shares.',
        result: sim.ok ? Engine.formatSimilarity(sim.similarity) : 'Unavailable',
        sourceValid: sourceStats ? sourceStats.valid : '',
        sourceMissing: sourceStats ? sourceStats.missing : '',
        sampleValid: sampleStats ? sampleStats.valid : '',
        sampleMissing: sampleStats ? sampleStats.missing : '',
        support: sim.ok ? ('Maximum cumulative gap ' + Engine.formatSigned(sim.gapPp, 1) + ' percentage points.') : ''
      };
    }
    if (!state.group) return null;
    var shares = Engine.groupShares(inspectKeys(), indices);
    if (!shares.length) return null;
    var balance = Engine.categoryBalance(
      shares.map(function (row) { return row.source; }),
      shares.map(function (row) { return row.sample; }),
      shares.map(function (row) { return row.key; })
    );
    var missing = shares.filter(function (row) { return row.key === Engine.MISSING; })[0];
    return {
      field: groupLabel(),
      scope: scope,
      metric: state.method === 'cluster' && state.group && state.group !== JOINT
        ? state.group + ' share overlap'
        : (state.group === JOINT ? 'Stratum share overlap' : 'Distribution overlap'),
      definition: '100 × the sum of the smaller source and sample share at each level, including missing levels.',
      result: balance.ok ? Engine.formatSimilarity(balance.overlap) : 'Unavailable',
      sourceValid: state.rows.length - (missing ? missing.source : 0),
      sourceMissing: missing ? missing.source : 0,
      sampleValid: indices.length - (missing ? missing.sample : 0),
      sampleMissing: missing ? missing.sample : 0,
      support: balance.ok && balance.largest ? ('Largest absolute share gap ' + Engine.formatSigned(balance.largest.pp, 1) + ' percentage points at ' + balance.largest.key + '.') : ''
    };
  }
  function meansSnapshot(indices) {
    if (state.meanMode !== 'stratum' || state.method !== 'strat' || state.inspectTab === 'cat') return null;
    var names = activeStrata();
    var col = columnIndex(state.diagnostic);
    var generated = draft().generated;
    if (!names.length || col < 0 || !generated || !generated.allocation) return null;
    var allKeys = strataKeys(names);
    var comparison = Engine.stratumMeanComparison(
      allKeys,
      parsedCells(null),
      indices.map(function (index) { return allKeys[index]; }),
      parsedCells(indices),
      generated.allocation.map(function (row) { return row.key; })
    );
    if (!comparison.ok) return null;
    return {
      field: state.diagnostic,
      strata: names.join(' × '),
      rows: comparison.rows.map(function (row) {
        return {
          label: Engine.stratumLabel(row.key),
          sourceValid: row.sourceValid,
          sampleValid: row.sampleValid,
          sourceMean: formatStat(row.sourceMean),
          sampleMean: formatStat(row.sampleMean),
          gap: row.gap == null ? '—' : signedFixed(row.gap, 2)
        };
      })
    };
  }
  function fitSnapshot() {
    if (state.method === 'split' || state.method === 'cluster' || (state.method === 'random' && draft().replacement)) return null;
    var kind = state.inspectTab === 'cat' ? 'cat' : 'num';
    var cached = state.fitCache[kind];
    if (!cached || cached.key !== fitCacheKey(kind) || !cached.scores) return null;
    var observed = observedUnit(kind);
    if (observed == null) return null;
    var report = Engine.compareSimilarities(observed, cached.scores);
    if (!report.ok) return null;
    var left = [];
    if (cached.failed) left.push(cached.failed.toLocaleString() + ' draws could not be formed');
    if (cached.excluded) left.push(cached.excluded.toLocaleString() + ' draws had no valid value');
    return {
      draws: FIT_DRAWS,
      used: cached.scores.length,
      leftOut: left.join('. '),
      result: report.variation
        ? ('Midrank percentile ' + report.percentile.toFixed(1) + '. Less similar ' + report.lowerPct.toFixed(1) + '%, tied ' + report.tiePct.toFixed(1) + '%, more similar ' + report.morePct.toFixed(1) + '%.')
        : 'No variation across the draws used. A percentile is omitted.'
    };
  }
  function workbookSpec(indices) {
    var size = readSize();
    var generated = draft().generated;
    var now = Date.now();
    var spec = {
      headers: state.headers,
      rows: state.rows,
      indices: indices,
      textColumns: textColumns(),
      existing: state.existingSheets || [],
      includeReport: !!state.exportReport,
      includeRemainder: !!state.exportRemainder,
      demo: !!state.demo,
      address: state.address,
      location: state.address || (state.demo ? 'Demo' : 'Active Range'),
      method: state.method,
      methodLabel: TITLES[state.method],
      requested: draft().sizeMode === 'percent'
        ? (draft().percent + '% of N=' + state.rows.length.toLocaleString())
        : ((size.ok ? size.n : indices.length).toLocaleString() + ' rows'),
      fraction: size.ok ? size.fractionText : '',
      seed: draft().seed,
      interval: generated && generated.interval != null ? String(Math.round(generated.interval * 1e6) / 1e6) : '',
      start: generated && generated.start != null ? String(Math.round(generated.start * 1e6) / 1e6) : '',
      stratumLabel: activeStrata().join(' × '),
      allocation: generated && generated.allocation ? generated.allocation : null,
      balance: balanceSnapshot(indices),
      means: meansSnapshot(indices),
      fit: fitSnapshot(),
      runId: Engine.makeRunId(Number(draft().seed) || 0, now),
      time: new Date(now).toISOString(),
      algorithm: generated && generated.algorithm,
      warnings: generated && generated.warnings,
      clusters: generated && generated.clusters,
      clusterLabel: state.method === 'cluster' ? draft().clusterField : '',
      clusterCount: generated && generated.clusterCount,
      clustersSelected: generated && generated.k,
      inclusion: generated && generated.inclusion != null ? ((100 * generated.inclusion).toFixed(1) + '%') : ''
    };
    if (state.method === 'split' && generated) {
      spec.design = 'split';
      spec.trainIndices = generated.trainIndices;
      spec.testIndices = generated.testIndices;
      spec.requested = draft().splitMode === 'percent'
        ? (draft().splitPercent + '% training')
        : (generated.n.toLocaleString() + ' training rows');
      spec.split = {
        strategy: generated.strategy,
        requested: spec.requested,
        train: generated.n,
        test: generated.test,
        classes: generated.classes,
        groups: generated.groups,
        groupOverlap: generated.groups ? 'None. No entity is in both sets.' : ''
      };
    }
    if (state.method === 'random' && draft().replacement && generated) {
      spec.design = 'replacement';
      spec.draws = generated.draws;
      spec.frequencies = generated.frequencies;
      spec.unique = generated.unique;
      spec.repeated = generated.repeated;
      spec.undrawn = generated.undrawn;
      spec.coverage = (100 * generated.coverage).toFixed(1) + '%';
      spec.expectedUnique = generated.expectedUnique == null ? '' : generated.expectedUnique.toFixed(2);
      spec.requested = generated.n.toLocaleString() + ' draws';
      spec.includeRemainder = false;
    }
    return spec;
  }
  function requestSheetNames() {
    if (!state.office) {
      state.existingSheets = [];
      return;
    }
    send('listSheetNames');
  }
  function exportSample() {
    if (state.pendingWrite) return;
    var check = exportCheck();
    if (!check.ok) {
      setStatus(check.message, true);
      return;
    }
    if (Engine.sourceFingerprint(state.headers, state.rows) !== state.drawnFingerprint) {
      setStatus('The source changed after this review. Return to the sample and review it again. Nothing was written.', true);
      return;
    }
    var book = Engine.exportWorkbook(workbookSpec(check.indices));
    if (!book.ok) {
      setStatus(book.message || 'The sample is not ready to export.', true);
      return;
    }
    var creating = 'Creating ' + book.sheets.length + ' worksheet' + (book.sheets.length === 1 ? '' : 's') + ': ' + joinedNames(book.names) + '.';
    state.pendingWrite = true;
    setStatus(creating, false);
    render();
    if (!state.office) {
      state.pendingWrite = false;
      book.sheets.forEach(function (sheet) {
        download(sheet.name + '.csv', 'text/csv', Engine.toCsv(sheet.values));
      });
      setStatus('Downloaded ' + joinedNames(book.names) + '. This is not an Excel workbook.');
      render();
      return;
    }
    var signature = draft().generated.signature;
    var sent = send('createSampleWorkbook', {
      demo: !!state.demo,
      address: state.address,
      fingerprint: state.drawnFingerprint,
      rowCount: state.rows.length,
      signature: signature,
      sheets: book.sheets.map(function (sheet) {
        return {
          role: sheet.role,
          values: sheet.values,
          boldHeader: !!sheet.boldHeader,
          boldRows: sheet.boldRows || [],
          textColumns: sheet.textColumns || [],
          idColumn: sheet.idColumn
        };
      })
    });
    if (!sent.ok) {
      state.pendingWrite = false;
      setStatus(sent.error, true);
      render();
      return;
    }
    clearWriteTimer();
    var token = ++state.writeToken;
    state.writeTimer = setTimeout(function () {
      if (token !== state.writeToken || !state.pendingWrite) return;
      state.pendingWrite = false;
      setStatus('Excel did not confirm the worksheets. Close this dialog, reopen Data Sampling from the task pane, and try again.', true);
      render();
    }, 45000);
  }
  function applySource(headers, rows, address, demo) {
    state.headers = headers || [];
    state.rows = rows || [];
    state.address = address || '';
    state.demo = !!demo;
    state.drafts = { random: blankDraft(), strat: blankDraft(), sys: blankDraft(), cluster: blankDraft(), split: blankDraft() };
    var nDefault = Engine.defaultSampleSize(state.rows.length);
    ['random', 'strat', 'sys'].forEach(function (key) {
      state.drafts[key].count = String(nDefault);
      state.drafts[key].percent = '20';
    });
    state.clusterView = 'overall';
    state.drawView = 'order';
    state.diagnostic = '';
    state.group = '';
    state.groupPicked = false;
    state.meanMode = 'overall';
    state.method = 'random';
    state.view = 'random';
    state.patternPrev = null;
    state.patternPin = '';
    state.patternZoom = '';
    state.patternQuery = '';
    state.patternIdsOpen = false;
    state.sourceVersion += 1;
    setStatus('');
    scheduleDraw(0);
    state.writtenSignature = '';
  }
  function loadDemo() {
    if (draft().generated && !window.confirm('Load demo data replaces the source in this dialog. The worksheet is not changed.')) return;
    state.acceptSheet = false;
    var table = Engine.demoTable();
    applySource(table.headers, table.rows, table.address, true);
  }
  function onParentMessage(raw) {
    var msg;
    try { msg = JSON.parse(raw || '{}'); } catch (e) { return; }
    if (msg.type === 'SAMPLING_SOURCE') {
      var payload = msg.payload || {};
      if (state.demo && !state.acceptSheet && !payload.force) return;
      applySource(payload.headers || [], payload.rows || [], payload.address || '', !!payload.demo);
      return;
    }
    if (msg.type === 'SAMPLING_SHEET_NAMES') {
      state.existingSheets = msg.names || [];
      if (state.view === 'review') render();
      return;
    }
    if (msg.type === 'SAMPLING_WRITE_RESULT') {
      clearWriteTimer();
      state.writeToken += 1;
      state.pendingWrite = false;
      if (msg.ok) {
        if (draft().generated && draft().generated.signature === msg.signature) state.writtenSignature = msg.signature;
        var parts = (msg.sheets || []).map(function (sheet) {
          if (sheet.role === 'report' || sheet.role === 'splitReport' || sheet.rows == null) return sheet.name;
          return sheet.name + ' (' + Number(sheet.rows).toLocaleString() + ' rows)';
        });
        setStatus('Created ' + (parts.join(', ') || 'the worksheets') + '. ' + (msg.activated || 'Sample') + ' is active. The original worksheet was not changed.');
      } else {
        setStatus(msg.error || 'The worksheets were not created.', true);
      }
      render();
    }
  }
  function bind() {
    document.querySelectorAll('#sidebarNav [data-view]').forEach(function (button) {
      button.addEventListener('click', function () { showView(button.getAttribute('data-view')); });
    });
    qs('backMethod').addEventListener('click', function () { showView(state.method); });
    qs('btnExportHere').addEventListener('click', exportSample);
    qs('countInput').addEventListener('input', function () { adoptSize('count', qs('countInput').value); scheduleDraw(250); });
    qs('percentInput').addEventListener('input', function () { adoptSize('percent', qs('percentInput').value); scheduleDraw(250); });
    qs('seedInput').addEventListener('input', function () { draft().seed = qs('seedInput').value; scheduleDraw(250); });
    qs('stratumChips').addEventListener('click', function (event) {
      var button = event.target.closest ? event.target.closest('button[data-stratum]') : null;
      if (!button) return;
      var name = button.getAttribute('data-stratum');
      var list = activeStrata().slice();
      var at = list.indexOf(name);
      if (at >= 0) list.splice(at, 1);
      else list.push(name);
      draft().strataList = list;
      scheduleDraw(0);
    });
    qs('stratumClear').addEventListener('click', function () {
      draft().strataList = [];
      scheduleDraw(0);
    });
    qs('stratumSearch').addEventListener('input', function () { renderStratumChips(); });
    qs('tabNum').addEventListener('click', function () { state.inspectTab = 'num'; render(); });
    qs('tabCat').addEventListener('click', function () { state.inspectTab = 'cat'; render(); });
    qs('meanOverall').addEventListener('click', function () {
      state.meanMode = 'overall';
      render();
    });
    qs('meanStratum').addEventListener('click', function () {
      state.meanMode = 'stratum';
      render();
    });
    qs('compareStratumMeans').addEventListener('click', function () {
      if (numericNames().indexOf(state.diagnostic) < 0) state.diagnostic = numericNames()[0] || '';
      state.inspectTab = 'num';
      state.meanMode = 'stratum';
      render();
    });
    document.querySelectorAll('input[name="sizeMode"]').forEach(function (input) {
      input.addEventListener('change', function () {
        if (!input.checked) return;
        adoptSize('sizeMode', input.value);
        scheduleDraw(0);
      });
    });
    qs('diagnosticInput').addEventListener('change', function () {
      state.diagnostic = qs('diagnosticInput').value;
      render();
    });
    qs('groupInput').addEventListener('change', function () {
      state.group = qs('groupInput').value;
      state.groupPicked = true;
      render();
    });
    qs('numFit').addEventListener('toggle', function () { onFitToggle('num'); });
    qs('catFit').addEventListener('toggle', function () { onFitToggle('cat'); });
    qs('numGap').addEventListener('toggle', function () {
      if (!qs('numGap').open) { cancelGap('num'); return; }
      paintGap('num');
    });
    qs('catGap').addEventListener('toggle', function () {
      if (!qs('catGap').open) { cancelGap('cat'); return; }
      paintGap('cat');
    });
    document.querySelectorAll('input[name="numGapStat"]').forEach(function (input) {
      input.addEventListener('change', function () {
        if (!input.checked) return;
        state.gapStat = input.value === 'cdf' ? 'cdf' : 'mean';
        if (qs('numGap').open) paintGap('num');
      });
    });
    var distRow = qs('distRow');
    function distBin(event) {
      var node = event.target && event.target.closest ? event.target.closest('.samp-bin') : null;
      return node ? node.getAttribute('data-bin') : '';
    }
    function onDistPoint(event) {
      var bin = distBin(event);
      if (bin !== '') showDistBin(bin);
    }
    distRow.addEventListener('mouseover', onDistPoint);
    distRow.addEventListener('focus', onDistPoint, true);
    distRow.addEventListener('mouseout', function (event) {
      var next = event.relatedTarget;
      if (next && distRow.contains(next)) return;
      if (distRow.contains(document.activeElement)) return;
      clearDistBin();
    });
    distRow.addEventListener('focusin', onDistPoint);
    distRow.addEventListener('focusout', function (event) {
      var next = event.relatedTarget;
      if (next && distRow.contains(next)) return;
      clearDistBin();
    });
    qs('exportReport').addEventListener('change', function () {
      state.exportReport = qs('exportReport').checked;
      render();
    });
    qs('exportRemainder').addEventListener('change', function () {
      if (qs('exportRemainder').disabled) return;
      state.exportRemainder = qs('exportRemainder').checked;
      render();
    });
    qs('btnReview').addEventListener('click', function () { showView('review'); });
    qs('btnResample').addEventListener('click', resample);
    qs('btnExport').addEventListener('click', exportSample);
    document.querySelectorAll('input[name="replacementMode"]').forEach(function (input) {
      input.addEventListener('change', function () {
        if (!input.checked) return;
        draft().replacement = input.value === 'with';
        if (draft().replacement && !draft().draws) draft().draws = String(state.rows.length || '');
        scheduleDraw(0);
      });
    });
    qs('drawsInput').addEventListener('input', function () {
      draft().draws = qs('drawsInput').value;
      scheduleDraw(250);
    });
    qs('useSourceSize').addEventListener('click', function () {
      draft().draws = String(state.rows.length || '');
      scheduleDraw(0);
    });
    document.querySelectorAll('input[name="splitMode"]').forEach(function (input) {
      input.addEventListener('change', function () {
        if (!input.checked) return;
        var current = readSize();
        draft().splitMode = input.value === 'count' ? 'count' : 'percent';
        if (current.ok && draft().splitMode === 'count') draft().splitCount = String(current.n);
        if (current.ok && draft().splitMode === 'percent') {
          var kept = numberOrNull(draft().splitPercent);
          var trial = Engine.resolveTrainingSize({ rowCount: state.rows.length, sizeMode: 'percent', percent: kept, seed: 1 });
          if (!trial.ok || trial.n !== current.n) {
            var p;
            for (p = 1; p <= 99; p++) {
              var next = Engine.resolveTrainingSize({ rowCount: state.rows.length, sizeMode: 'percent', percent: p, seed: 1 });
              if (next.ok && next.n === current.n) { draft().splitPercent = String(p); break; }
            }
          }
        }
        var after = readSize();
        if (!current.ok || !after.ok || current.n !== after.n) scheduleDraw(0);
        else render();
      });
    });
    qs('splitPercent').addEventListener('input', function () {
      draft().splitPercent = qs('splitPercent').value;
      draft().splitMode = 'percent';
      scheduleDraw(250);
    });
    qs('splitCount').addEventListener('input', function () {
      draft().splitCount = qs('splitCount').value;
      draft().splitMode = 'count';
      scheduleDraw(250);
    });
    qs('splitStrategy').addEventListener('change', function () {
      draft().splitStrategy = qs('splitStrategy').value;
      scheduleDraw(0);
    });
    qs('classInput').addEventListener('change', function () {
      draft().classField = qs('classInput').value;
      scheduleDraw(0);
    });
    qs('entityInput').addEventListener('change', function () {
      draft().entityField = qs('entityInput').value;
      scheduleDraw(0);
    });
    qs('clusterInput').addEventListener('change', function () {
      draft().clusterField = qs('clusterInput').value;
      draft().clusterK = '';
      scheduleDraw(0);
    });
    qs('clusterK').addEventListener('input', function () {
      draft().clusterK = qs('clusterK').value;
      scheduleDraw(250);
    });
    qs('clusterOverall').addEventListener('click', function () { state.clusterView = 'overall'; render(); });
    qs('clusterBy').addEventListener('click', function () { state.clusterView = 'cluster'; render(); });
    qs('clusterSortId').addEventListener('click', function () {
      state.clusterSortDir = state.clusterSort === 'id' ? -state.clusterSortDir : 1;
      state.clusterSort = 'id';
      render();
    });
    qs('clusterSortSize').addEventListener('click', function () {
      state.clusterSortDir = state.clusterSort === 'source' ? -state.clusterSortDir : -1;
      state.clusterSort = 'source';
      render();
    });
    var board = qs('designBoard');
    if (board) {
      board.addEventListener('click', onPatternClick);
      board.addEventListener('change', onPatternChange);
      board.addEventListener('input', onPatternInput);
      board.addEventListener('mouseover', onPatternPoint);
      board.addEventListener('focusin', onPatternPoint);
      board.addEventListener('toggle', onPatternToggle);
      board.addEventListener('mouseleave', function () {
        if (state.patternPin) return;
        writePatternRead('Hover a range for a summary. Click to pin it and read its row IDs.', '');
      });
    }
    document.addEventListener('keydown', onPatternKey);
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
              'Simple random selects distinct rows with equal probability. Stratified random splits the rows by a column you choose, allocates the sample in proportion to those groups, and draws at random inside each group. Systematic sampling steps through the current row order from a random start.',
              'A ready range draws on its own. Review & export lists the worksheets and writes them only after you confirm. A sample, or both training and test, is required. The report is included unless you clear it. Remaining rows is optional for a sample that leaves rows out, and is unavailable for a with-replacement draw or a split. The original worksheet is not changed, and the write does not draw again.'
            ]
          },
          {
            id: 'cautions',
            title: 'Assumptions and cautions',
            items: [
              'A blank stratification cell is its own group. A rare group can receive zero rows. The module does not force one row into every group.',
              'Systematic sampling follows the current order. A repeating pattern in that order can make the sample unrepresentative.',
              'A similar mean or a similar group mix does not prove the sample represents a larger population.',
              'The distribution bars count valid values on one shared scale. The gap check is the share of draws from this design with a gap at least as large. It is not proof that the sample matches the source.',
              'The sampling pattern maps every eligible row in the committed draw. Grouping by a field in that map does not change the design, the seed, or the exported rows.',
              'With replacement draws one row at a time and can repeat a row. Cluster sampling keeps each selected group whole. A train/test split puts every row into one set.',
              'A random or class-stratified split is not a chronological split. Keeping groups together does not balance classes. Fit preprocessing on the training rows only.'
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
