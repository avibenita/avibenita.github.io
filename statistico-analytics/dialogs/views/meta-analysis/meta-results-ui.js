/**
 * Meta-Analysis results interactions: linked study selection, compact layout,
 * leave-one-out preview. Does not change estimates, exports, or Excel data.
 */
(function (root) {
  'use strict';

  var pinnedId = null;
  var hoverId = null;
  var looCache = { key: '', result: null, token: 0 };
  var previewId = null;
  var funnelLimitsOn = true;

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

  function syncCompact() {
    var w = window.innerWidth || document.documentElement.clientWidth;
    var h = window.innerHeight || document.documentElement.clientHeight;
    var compact = w < 1250 || h < 720;
    document.documentElement.classList.toggle('meta-compact', compact);
    document.documentElement.setAttribute('data-meta-compact', compact ? '1' : '0');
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
      ' · weight ' + (isFinite(study.weightPct) ? fmt(study.weightPct, 1) + '%' : '—') +
      ' <button type="button" class="meta-study-clear" id="metaStudyClear">Clear</button>';
    var btn = document.getElementById('metaStudyClear');
    if (btn) btn.onclick = function () { clearSelection(); };
  }

  function applySelectionChrome() {
    document.querySelectorAll('[data-study-id]').forEach(function (node) {
      var id = node.getAttribute('data-study-id');
      node.classList.toggle('is-study-pinned', !!pinnedId && id === pinnedId);
      node.classList.toggle('is-study-hover', !!hoverId && id === hoverId && id !== pinnedId);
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
    var excluded = host().getExcludedNames ? host().getExcludedNames() : [];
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
        var b = host().getPrimaryBundle && host().getPrimaryBundle();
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
      note.textContent = 'Influence alone is no reason to exclude a study. Preview leaves inclusion, outputs, and the workbook unchanged.';
    }
    if (!result || result.disabled || result.error) {
      if (status) status.textContent = (result && (result.reason || result.error)) || 'Leave-one-out unavailable.';
      if (list) list.innerHTML = '';
      closePreview();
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
        openPreview(btn.getAttribute('data-loo-id'));
      });
    });
    if (previewId) openPreview(previewId);
  }

  function openPreview(id) {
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
    box.hidden = false;
    var fail = row.error ? '<p class="loo-fail">' + row.error + '</p>' : '';
    box.innerHTML =
      '<div class="loo-preview-head"><strong>Preview without ' + (row.name || id) + '</strong>' +
      '<button type="button" id="looPreviewClose">Close</button></div>' +
      fail +
      '<table class="loo-preview-table"><thead><tr><th></th><th>Current</th><th>Preview</th></tr></thead><tbody>' +
      '<tr><td>k</td><td>' + base.k + '</td><td>' + (row.k == null ? '—' : row.k) + '</td></tr>' +
      '<tr><td>Estimate</td><td>' + fmt(base.pooled.effect) + '</td><td>' + fmt(row.effect) + '</td></tr>' +
      '<tr><td>95% CI</td><td>[' + fmt(base.pooled.ciLower) + ', ' + fmt(base.pooled.ciUpper) + ']</td><td>' +
      (row.ciLower == null ? '—' : ('[' + fmt(row.ciLower) + ', ' + fmt(row.ciUpper) + ']')) + '</td></tr>' +
      '<tr><td>I²</td><td>' + fmt(base.heterogeneity.I2, 1) + '%</td><td>' + (row.I2 == null ? '—' : fmt(row.I2, 1) + '%') + '</td></tr>' +
      '<tr><td>τ²</td><td>' + fmt(base.heterogeneity.tau2) + '</td><td>' + fmt(row.tau2) + '</td></tr>' +
      '</tbody></table>';
    var close = document.getElementById('looPreviewClose');
    if (close) close.onclick = closePreview;
  }

  function closePreview() {
    previewId = null;
    var box = document.getElementById('looPreview');
    if (box) {
      box.hidden = true;
      box.innerHTML = '';
    }
    var list = document.getElementById('looList');
    if (list) list.querySelectorAll('.loo-row').forEach(function (n) { n.classList.remove('is-preview'); });
  }

  function invalidateLoo() {
    looCache = { key: '', result: null, token: looCache.token + 1 };
    closePreview();
  }

  function funnelLimitsVisible() { return funnelLimitsOn; }
  function setFunnelLimits(on) {
    funnelLimitsOn = !!on;
    var btn = document.getElementById('funnelLimitsToggle');
    if (btn) btn.setAttribute('aria-pressed', funnelLimitsOn ? 'true' : 'false');
    if (host().redrawFunnel) host().redrawFunnel();
  }

  function bind() {
    syncCompact();
    window.addEventListener('resize', syncCompact);
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        if (previewId) closePreview();
        else clearSelection();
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
    funnelLimitsVisible: funnelLimitsVisible,
    studyId: studyId,
    syncCompact: syncCompact
  };
})(typeof window !== 'undefined' ? window : this);
