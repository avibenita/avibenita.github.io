/**
 * Meta-Analysis results interactions.
 * Included, Visible, and Highlighted are independent study states.
 * Highlighting never refits the model. Exclusion is previewed before Apply.
 */
(function (root) {
  'use strict';

  var pinnedId = null;
  var hoverId = null;
  var looCache = { key: '', result: null, token: 0 };
  var previewId = null;
  var funnelLimitsOn = true;
  var baselinePinned = false;
  var previewDetailsOpen = false;

  function host() { return root.MetaResultsHost || {}; }

  function studies() {
    var b = host().getBundle && host().getBundle();
    return (b && b.studies) || [];
  }

  function studyId(study, idx) {
    if (host().studyId) return host().studyId(study, idx);
    if (study && study.sourceId) return String(study.sourceId);
    if (study && study.rowIndex != null && isFinite(study.rowIndex)) return 'r' + study.rowIndex;
    return String((study && study.name) || ('r' + (idx || 0)));
  }

  function findStudy(id) {
    var list = studies();
    for (var i = 0; i < list.length; i++) {
      if (studyId(list[i], i) === id) return list[i];
    }
    var primary = host().getPrimaryBundle && host().getPrimaryBundle();
    var all = (primary && primary.studies) || [];
    for (var j = 0; j < all.length; j++) {
      if (studyId(all[j], j) === id) return all[j];
    }
    return null;
  }

  function sourceStillPresent(id) {
    if (!id) return false;
    var primary = host().getPrimaryBundle && host().getPrimaryBundle();
    var list = (primary && primary.studies) || studies();
    for (var i = 0; i < list.length; i++) {
      if (studyId(list[i], i) === id) return true;
    }
    return false;
  }

  function fmt(n, d) {
    if (host().fmt) return host().fmt(n, d);
    return n == null || !isFinite(n) ? '—' : Number(n).toFixed(d == null ? 3 : d);
  }

  function fmtPct(n) {
    if (host().fmtPct) return host().fmtPct(n);
    if (n == null || !isFinite(n)) return '—';
    if (root.StatisticoNumberFormat && typeof root.StatisticoNumberFormat.formatPercent === 'function') {
      return root.StatisticoNumberFormat.formatPercent(n);
    }
    var raw = Number.prototype.__statisticoToFixedOriginal || Number.prototype.toFixed;
    return raw.call(Number(n), 1) + '%';
  }

  function fmtSigned(n, d) {
    if (n == null || !isFinite(n)) return '—';
    var s = fmt(Math.abs(n), d);
    if (n > 0) return '+' + s;
    if (n < 0) return '\u2212' + s;
    return s;
  }

  function fmtInterval(lo, hi) {
    if (lo == null || hi == null || !isFinite(lo) || !isFinite(hi)) return '—';
    return '[' + fmt(lo) + ', ' + fmt(hi) + ']';
  }

  function measureLabel() {
    var b = host().getBundle && host().getBundle();
    var spec = (b && b.spec) || {};
    var m = spec.effectMeasure || '';
    if (m === 'md') return 'MD';
    if (m === 'smd' || m === 'hedges') return "Hedges' g";
    if (m === 'cohend') return "Cohen's d";
    return 'effect';
  }

  function withoutLabel(preview) {
    if (preview && preview.studyName) return 'Without ' + preview.studyName;
    if (preview && preview.title) {
      var m = String(preview.title).match(/without (.+)$/i);
      if (m) return 'Without ' + m[1];
    }
    return 'Without study';
  }

  function studyN(s) {
    if (!s) return NaN;
    if (isFinite(s.totalN)) return s.totalN;
    if (isFinite(s.n)) return s.n;
    if (isFinite(s.n1) || isFinite(s.n2)) return (s.n1 || 0) + (s.n2 || 0);
    return NaN;
  }

  function studyCi(s) {
    if (host().studyCi) return host().studyCi(s);
    var lo = s && (isFinite(s.ciLower) ? s.ciLower : s.yi - 1.96 * s.se);
    var hi = s && (isFinite(s.ciUpper) ? s.ciUpper : s.yi + 1.96 * s.se);
    return { lo: lo, hi: hi };
  }

  function isIncluded(id) {
    if (host().isIncluded) return host().isIncluded(id);
    return true;
  }

  function isVisible(id) {
    if (host().isVisible) return host().isVisible(id);
    return true;
  }

  function syncCompact() {
    var w = window.innerWidth || document.documentElement.clientWidth;
    var h = window.innerHeight || document.documentElement.clientHeight;
    var compact = w < 1250 || h < 720;
    document.documentElement.classList.toggle('meta-compact', compact);
    document.documentElement.setAttribute('data-meta-compact', compact ? '1' : '0');
  }

  function stateChip(label, on) {
    return '<span class="study-state-chip' + (on ? ' is-on' : '') + '">' + label + '</span>';
  }

  function renderFooter() {
    var el = document.getElementById('metaStudyFooter');
    if (!el) return;
    var id = pinnedId;
    var study = id ? findStudy(id) : null;
    if (!study) {
      el.hidden = true;
      el.innerHTML = '';
      return;
    }
    var ci = studyCi(study);
    var se = isFinite(study.se) ? study.se : Math.sqrt(study.vi);
    var n = studyN(study);
    var sizes = '';
    if (isFinite(study.n1) && isFinite(study.n2)) sizes = ' · n ' + Math.round(study.n1) + ' / ' + Math.round(study.n2);
    else if (isFinite(n)) sizes = ' · N ' + Math.round(n);
    el.hidden = false;
    el.innerHTML =
      '<strong>' + (study.name || id) + '</strong>' +
      ' · ID ' + id + sizes +
      ' · effect ' + fmt(study.yi) +
      ' · 95% CI [' + fmt(ci.lo) + ', ' + fmt(ci.hi) + ']' +
      ' · SE ' + fmt(se) +
      ' · weight ' + (isFinite(study.weightPct) ? fmtPct(study.weightPct) : '—') +
      ' ' + stateChip('Included', isIncluded(id)) +
      ' ' + stateChip('Visible', isVisible(id)) +
      ' ' + stateChip('Highlighted', true) +
      ' <button type="button" class="meta-study-clear" id="metaStudyClear">Clear</button>';
    var btn = document.getElementById('metaStudyClear');
    if (btn) btn.onclick = function () { clearSelection(); };
  }

  function applySelectionChrome() {
    document.querySelectorAll('[data-study-id]').forEach(function (node) {
      var id = node.getAttribute('data-study-id');
      node.classList.toggle('is-study-pinned', !!pinnedId && id === pinnedId);
      node.classList.toggle('is-study-hover', !!hoverId && id === hoverId && id !== pinnedId);
      node.classList.toggle('is-study-included', isIncluded(id));
      node.classList.toggle('is-study-excluded', !isIncluded(id));
    });
    renderFooter();
    if (host().onSelectionChanged) host().onSelectionChanged(pinnedId, hoverId);
  }

  function pin(id) {
    if (id && !sourceStillPresent(id)) id = null;
    pinnedId = id || null;
    applySelectionChrome();
  }

  function hover(id) {
    hoverId = id || null;
    applySelectionChrome();
  }

  function clearSelection() {
    pinnedId = null;
    hoverId = null;
    applySelectionChrome();
  }

  function getPinned() { return pinnedId; }
  function getHover() { return hoverId; }

  function reconcileSelection() {
    if (pinnedId && !sourceStillPresent(pinnedId)) pinnedId = null;
    applySelectionChrome();
  }

  function looKey() {
    var b = host().getPrimaryBundle && host().getPrimaryBundle();
    var src = host().getSource && host().getSource();
    var spec = (b && b.spec) || {};
    var excluded = host().getExcludedIds ? host().getExcludedIds() : (host().getExcludedNames ? host().getExcludedNames() : []);
    return JSON.stringify({
      rows: src && src.rows ? src.rows.length : 0,
      k: b && b.k,
      measure: spec.effectMeasure,
      model: spec.model,
      tau: spec.tauEstimator,
      hk: spec.hartungKnapp,
      excluded: excluded
    });
  }

  function includedIndexes() {
    if (host().includedRowIndexes) return host().includedRowIndexes();
    var src = host().getSource && host().getSource();
    var b = host().getPrimaryBundle && host().getPrimaryBundle();
    if (!src || !src.rows || !b || !b.spec) return null;
    var excluded = {};
    (host().getExcludedNames ? host().getExcludedNames() : []).forEach(function (n) { excluded[n] = true; });
    var studyCol = b.spec.studyCol;
    var idx = [];
    src.rows.forEach(function (row, i) {
      var name = String(row[studyCol] || ('Study ' + (i + 1)));
      if (!excluded[name]) idx.push(i);
    });
    return idx;
  }

  function renderLoo() {
    var wrap = document.getElementById('looPanel');
    if (!wrap) return;
    var status = document.getElementById('looStatus');
    var list = document.getElementById('looList');
    var preview = document.getElementById('looPreview');
    var src = host().getSource && host().getSource();
    var engine = root.MetaEngine;
    if (!src || !src.rows || !engine || !engine.leaveOneOut) {
      if (status) status.textContent = 'Source data unavailable — leave-one-out cannot refit the model.';
      if (list) list.innerHTML = '';
      if (preview) preview.hidden = true;
      return;
    }
    var key = looKey();
    if (looCache.key !== key || !looCache.result) {
      var token = ++looCache.token;
      if (status) status.textContent = 'Fitting leave-one-out previews…';
      setTimeout(function () {
        if (token !== looCache.token) return;
        var b = host().getBundle && host().getBundle();
        var result = engine.leaveOneOut(src.headers, src.rows, (b && b.spec) || {}, {
          includedRowIndexes: includedIndexes(),
          studies: (b && b.studies) || []
        });
        if (token !== looCache.token) return;
        looCache = { key: key, result: result, token: token };
        paintLoo(result);
      }, 20);
      return;
    }
    paintLoo(looCache.result);
  }

  function paintLoo(result) {
    var status = document.getElementById('looStatus');
    var list = document.getElementById('looList');
    var note = document.getElementById('looNote');
    if (note) {
      note.textContent = 'Preview compares the current model with the model after omitting one study. Apply is required before inclusion changes.';
    }
    if (!result || result.disabled || result.error) {
      if (status) status.textContent = (result && (result.reason || result.error)) || 'Leave-one-out unavailable.';
      if (list) list.innerHTML = '';
      closeLooPreview();
      return;
    }
    if (status) status.textContent = result.rows.length + ' included studies, ranked by absolute change in the pooled estimate.';
    if (!list) return;
    var baseline = result.baseline;
    var maxAbs = 0.05;
    result.rows.forEach(function (r) {
      if (r.delta != null) maxAbs = Math.max(maxAbs, Math.abs(r.delta), Math.abs((r.ciUpper || 0) - (r.ciLower || 0)) / 2);
    });
    list.innerHTML = result.rows.map(function (r) {
      if (r.error) {
        return '<button type="button" class="loo-row is-failed" data-loo-id="' + r.sourceId + '">' +
          '<span class="loo-name">' + (r.name || r.sourceId) + '</span>' +
          '<span class="loo-fail">' + r.error + '</span></button>';
      }
      var mid = 50 + (r.effect - baseline.pooled.effect) / maxAbs * 40;
      var lo = 50 + (r.ciLower - baseline.pooled.effect) / maxAbs * 40;
      var hi = 50 + (r.ciUpper - baseline.pooled.effect) / maxAbs * 40;
      return '<button type="button" class="loo-row' + (previewId === r.sourceId ? ' is-preview' : '') +
        '" data-loo-id="' + r.sourceId + '" data-study-id="' + r.sourceId + '">' +
        '<span class="loo-name">' + (r.name || r.sourceId) + '</span>' +
        '<span class="loo-track"><i class="loo-base"></i>' +
        '<i class="loo-ci" style="left:' + Math.min(lo, hi) + '%;width:' + Math.max(1.5, Math.abs(hi - lo)) + '%"></i>' +
        '<i class="loo-est" style="left:' + mid + '%"></i></span>' +
        '<span class="loo-val">' + fmt(r.effect) + ' [' + fmt(r.ciLower) + ', ' + fmt(r.ciUpper) + ']</span>' +
        '<span class="loo-delta">Δ ' + fmt(r.delta) + '</span></button>';
    }).join('');
    list.querySelectorAll('[data-loo-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openLooPreview(btn.getAttribute('data-loo-id'));
      });
    });
    if (previewId) openLooPreview(previewId);
    scrollHighlightedLoo();
  }

  function scrollHighlightedLoo() {
    if (!pinnedId) return;
    var row = document.querySelector('#looList [data-study-id="' + pinnedId + '"]');
    if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
  }

  function comparisonRows(current, prospective, detailed) {
    current = current || {};
    prospective = prospective || {};
    var kChange = (current.k != null && prospective.k != null) ? (prospective.k - current.k) : null;
    var effectChange = (current.effect != null && prospective.effect != null) ? (prospective.effect - current.effect) : null;
    var html = '' +
      '<tr><td>Studies</td><td>' + (current.k == null ? '—' : current.k) + '</td><td>' + (prospective.k == null ? '—' : prospective.k) + '</td><td>' + (kChange == null ? '—' : (kChange > 0 ? '+' : (kChange < 0 ? '\u2212' : '')) + Math.abs(kChange)) + '</td></tr>' +
      '<tr><td>Pooled ' + measureLabel() + '</td><td>' + fmt(current.effect) + '</td><td>' + fmt(prospective.effect) + '</td><td>' + fmtSigned(effectChange) + '</td></tr>' +
      '<tr><td>95% CI</td><td>' + fmtInterval(current.ciLower, current.ciUpper) + '</td><td>' + fmtInterval(prospective.ciLower, prospective.ciUpper) + '</td><td></td></tr>';
    if (detailed) {
      html +=
        '<tr><td>Prediction interval</td><td>' + fmtInterval(current.piLower, current.piUpper) + '</td><td>' + fmtInterval(prospective.piLower, prospective.piUpper) + '</td><td></td></tr>' +
        '<tr><td>I²</td><td>' + fmtPct(current.I2) + '</td><td>' + fmtPct(prospective.I2) + '</td><td></td></tr>' +
        '<tr><td>τ²</td><td>' + fmt(current.tau2) + '</td><td>' + fmt(prospective.tau2) + '</td><td></td></tr>' +
        '<tr><td>df</td><td>' + (current.df == null ? '—' : current.df) + '</td><td>' + (prospective.df == null ? '—' : prospective.df) + '</td><td></td></tr>';
    }
    return html;
  }

  function previewActionsHtml() {
    return '<div class="exclusion-preview-actions">' +
      '<button type="button" id="exclusionMore">More details</button>' +
      '<button type="button" id="exclusionCancel">Cancel</button>' +
      '<button type="button" id="exclusionApply">Apply exclusion</button>' +
      '</div>';
  }

  function bindPreviewActions() {
    var apply = document.getElementById('exclusionApply');
    var cancel = document.getElementById('exclusionCancel');
    var more = document.getElementById('exclusionMore');
    if (apply) apply.onclick = function () { if (host().applyExclusionPreview) host().applyExclusionPreview(); };
    if (cancel) cancel.onclick = function () { if (host().cancelExclusionPreview) host().cancelExclusionPreview(); };
    if (more) more.onclick = function () {
      previewDetailsOpen = !previewDetailsOpen;
      if (host().getExclusionPreview) renderExclusionPreview(host().getExclusionPreview());
    };
  }

  function renderExclusionPreview(preview) {
    var box = document.getElementById('exclusionPreview');
    if (!box) return;
    if (!preview) {
      previewDetailsOpen = false;
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.hidden = false;
    var title = preview.title || 'Preview exclusion';
    var without = withoutLabel(preview);
    var fail = preview.error ? '<p class="loo-fail">' + preview.error + '</p>' : '';
    box.innerHTML =
      '<div class="exclusion-preview-bar">' +
      '<strong>' + title + '</strong>' +
      '<span class="exclusion-pending-flag">Pending exclusion</span>' +
      previewActionsHtml() +
      '</div>' +
      fail +
      '<table class="loo-preview-table exclusion-compact-table"><thead><tr><th></th><th>Current</th><th>' + without + '</th><th>Change</th></tr></thead><tbody>' +
      comparisonRows(preview.current, preview.prospective, previewDetailsOpen) +
      '</tbody></table>';
    var more = document.getElementById('exclusionMore');
    if (more) more.textContent = previewDetailsOpen ? 'Fewer details' : 'More details';
    bindPreviewActions();
  }

  function openLooPreview(id) {
    previewId = id;
    pin(id);
    var box = document.getElementById('looPreview');
    var result = looCache.result;
    if (!box || !result || !result.baseline) return;
    var row = (result.rows || []).filter(function (r) { return r.sourceId === id; })[0];
    var base = result.baseline;
    if (!row) {
      box.hidden = true;
      return;
    }
    var current = root.MetaEngine && MetaEngine.snapshotModel ? MetaEngine.snapshotModel(base) : {
      k: base.k,
      effect: base.pooled.effect,
      ciLower: base.pooled.ciLower,
      ciUpper: base.pooled.ciUpper,
      piLower: base.pooled.piLower,
      piUpper: base.pooled.piUpper,
      I2: base.heterogeneity && base.heterogeneity.I2,
      tau2: base.heterogeneity && base.heterogeneity.tau2,
      df: base.pooled && base.pooled.df != null ? base.pooled.df : (base.heterogeneity && base.heterogeneity.df)
    };
    var prospective = {
      k: row.k,
      effect: row.effect,
      ciLower: row.ciLower,
      ciUpper: row.ciUpper,
      piLower: row.piLower,
      piUpper: row.piUpper,
      I2: row.I2,
      tau2: row.tau2,
      df: row.df
    };
    box.hidden = true;
    box.innerHTML = '';
    if (host().previewExcludeId) host().previewExcludeId(id, { silent: true, title: 'Preview without ' + (row.name || id), studyName: row.name || id });
    var list = document.getElementById('looList');
    if (list) {
      list.querySelectorAll('.loo-row').forEach(function (n) {
        n.classList.toggle('is-preview', n.getAttribute('data-loo-id') === id);
      });
    }
  }

  function closeLooPreview() {
    previewId = null;
    var box = document.getElementById('looPreview');
    if (box) {
      box.hidden = true;
      box.innerHTML = '';
    }
    var list = document.getElementById('looList');
    if (list) list.querySelectorAll('.loo-row').forEach(function (n) { n.classList.remove('is-preview'); });
  }

  function closePreview() {
    closeLooPreview();
    renderExclusionPreview(null);
  }

  function invalidateLoo() {
    looCache = { key: '', result: null, token: looCache.token + 1 };
    closeLooPreview();
  }

  function funnelLimitsVisible() { return funnelLimitsOn; }
  function setFunnelLimits(on) {
    funnelLimitsOn = !!on;
    var btn = document.getElementById('funnelLimitsToggle');
    if (btn) btn.setAttribute('aria-pressed', funnelLimitsOn ? 'true' : 'false');
    if (host().redrawFunnel) host().redrawFunnel();
  }

  function isBaselinePinned() { return baselinePinned; }

  function setBaselinePinned(on) {
    baselinePinned = !!on;
    document.querySelectorAll('[data-pin-baseline]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', baselinePinned ? 'true' : 'false');
      btn.classList.toggle('is-on', baselinePinned);
      btn.textContent = baselinePinned ? 'Baseline pinned' : 'Pin baseline';
    });
    if (host().onBaselineChanged) host().onBaselineChanged(baselinePinned);
  }

  function bindVisibleSearch(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', function () {
      if (host().setVisibleQuery) host().setVisibleQuery(el.value || '');
    });
  }

  function bind() {
    syncCompact();
    window.addEventListener('resize', syncCompact);
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        if (previewId || (document.getElementById('exclusionPreview') && !document.getElementById('exclusionPreview').hidden)) {
          if (host().cancelExclusionPreview) host().cancelExclusionPreview();
          else closePreview();
        } else clearSelection();
      }
    });
    var limits = document.getElementById('funnelLimitsToggle');
    if (limits) {
      limits.addEventListener('click', function () { setFunnelLimits(!funnelLimitsOn); });
    }
    var findBtn = document.getElementById('forestFindSelected');
    if (findBtn) {
      findBtn.addEventListener('click', function () {
        if (!pinnedId) return;
        var row = document.querySelector('#forestPlot [data-study-id="' + pinnedId + '"], #studiesTable tr[data-study-id="' + pinnedId + '"]');
        if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
        if (host().scrollForestTo) host().scrollForestTo(pinnedId);
      });
    }
    document.querySelectorAll('[data-pin-baseline]').forEach(function (btn) {
      btn.addEventListener('click', function () { setBaselinePinned(!baselinePinned); });
    });
    var undoBtn = document.getElementById('inclusionUndoBtn');
    if (undoBtn) undoBtn.addEventListener('click', function () { if (host().undoInclusion) host().undoInclusion(); });
    bindVisibleSearch('studiesSearch');
    bindVisibleSearch('forestVisibleSearch');
  }

  root.MetaResultsUi = {
    bind: bind,
    pin: pin,
    hover: hover,
    clearSelection: clearSelection,
    getPinned: getPinned,
    getHover: getHover,
    reconcileSelection: reconcileSelection,
    renderLoo: renderLoo,
    invalidateLoo: invalidateLoo,
    closePreview: closePreview,
    closeLooPreview: closeLooPreview,
    renderExclusionPreview: renderExclusionPreview,
    scrollHighlightedLoo: scrollHighlightedLoo,
    funnelLimitsVisible: funnelLimitsVisible,
    studyId: studyId,
    syncCompact: syncCompact,
    isBaselinePinned: isBaselinePinned,
    setBaselinePinned: setBaselinePinned,
    isIncluded: isIncluded,
    isVisible: isVisible
  };
})(typeof window !== 'undefined' ? window : this);
