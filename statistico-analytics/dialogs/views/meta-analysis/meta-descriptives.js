/**
 * Meta-analysis Descriptives.
 * Study count stays separate from estimate count. Effects are not averaged as a pooling substitute.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MetaDescriptives = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function studyKey(study, idx) {
    return String((study && (study.id || study.name)) || ('Study ' + (idx + 1)));
  }

  function studyCi(study) {
    if (!study) return { lo: NaN, hi: NaN };
    var lo = isFinite(study.ciLower) ? study.ciLower : study.ciLo;
    var hi = isFinite(study.ciUpper) ? study.ciUpper : study.ciHi;
    if ((!isFinite(lo) || !isFinite(hi)) && isFinite(study.yi) && isFinite(study.se)) {
      lo = study.yi - 1.96 * study.se;
      hi = study.yi + 1.96 * study.se;
    }
    return { lo: lo, hi: hi };
  }

  function studyN(study) {
    if (!study) return NaN;
    if (isFinite(study.n)) return study.n;
    if (isFinite(study.ni)) return study.ni;
    if (isFinite(study.totalN)) return study.totalN;
    if (isFinite(study.n1) || isFinite(study.n2)) return (study.n1 || 0) + (study.n2 || 0);
    return NaN;
  }

  function effectMeasure(bundle) {
    if (!bundle) return '';
    if (bundle.measure) return bundle.measure;
    if (bundle.effectMeasure) return bundle.effectMeasure;
    var spec = bundle.spec || {};
    var raw = spec.effectMeasure || spec.measure || '';
    var labels = { smd: 'SMD', md: 'Mean difference', hedges: "Hedges' g", cohend: "Cohen's d", or: 'Odds ratio', rr: 'Risk ratio', rd: 'Risk difference' };
    return labels[raw] || raw;
  }

  function modelName(bundle) {
    if (!bundle) return '';
    if (bundle.modelLabel) return bundle.modelLabel;
    var model = bundle.model || (bundle.spec && bundle.spec.model) || '';
    if (model === 'fixed') return 'Fixed-effect';
    if (model === 'random') return 'Random-effects';
    return model;
  }

  function participantTotal(studies) {
    var names = {};
    var total = 0;
    var any = false;
    (studies || []).forEach(function (s) {
      var n = studyN(s);
      if (!isFinite(n)) return;
      var key = String(s.name || s.id || '');
      if (key && names[key]) return;
      if (key) names[key] = true;
      total += n;
      any = true;
    });
    return any ? total : null;
  }

  function createWorkspace(host) {
    host = host || {};
    var state = { selected: null };
    function bundle() { return host.getBundle ? host.getBundle() : null; }
    function esc(s) {
      return host.escapeHtml ? host.escapeHtml(s) : String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function fmt(v) { return isFinite(v) ? Number(v).toFixed(3) : '—'; }

    function render() {
      var root = document.getElementById(host.rootId || 'metaDescWorkspace');
      if (!root) return;
      var b = bundle();
      if (!b || !Array.isArray(b.studies)) {
        root.innerHTML = '<div class="gd-desc-empty">Descriptives appear when the studies are ready.</div>';
        return;
      }
      var studies = b.studies;
      var k = studies.length;
      var estimateCount = studies.filter(function (s) { return isFinite(s.yi); }).length;
      var participants = participantTotal(studies);
      var selected = studies.filter(function (s, i) { return studyKey(s, i) === state.selected; })[0] || null;
      var selectedIdx = selected ? studies.indexOf(selected) : -1;
      root.innerHTML =
        '<nav class="gd-desc-scope"><span>Studies</span>' +
        '<span class="gd-desc-context">k = ' + k + ' · Estimates ' + estimateCount +
        (participants != null ? ' · Participants ' + participants : '') +
        (effectMeasure(b) ? ' · ' + esc(effectMeasure(b)) : '') +
        (modelName(b) ? ' · ' + esc(modelName(b)) : '') + '</span></nav>' +
        '<div class="gd-desc-main"><article class="gd-desc-plot"><div class="gd-desc-plotbody">' + renderForest(studies) +
        '</div></article><aside class="gd-desc-stats">' + renderProfile(b, selected, selectedIdx, k, estimateCount, participants) + '</aside></div>';
      root.querySelectorAll('[data-meta-study]').forEach(function (el) {
        el.addEventListener('click', function () {
          state.selected = el.getAttribute('data-meta-study');
          render();
        });
      });
      var clear = root.querySelector('[data-desc-all]');
      if (clear) clear.addEventListener('click', function () { state.selected = null; render(); });
    }

    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      var tab = document.getElementById(host.tabId || 'tab-descriptives');
      if (!tab || !tab.classList.contains('active')) return;
      if (!state.selected) return;
      state.selected = null;
      render();
    });

    function renderForest(studies) {
      var vals = [];
      studies.forEach(function (s) {
        var ci = studyCi(s);
        if (isFinite(ci.lo)) vals.push(ci.lo);
        if (isFinite(ci.hi)) vals.push(ci.hi);
        if (isFinite(s.yi)) vals.push(s.yi);
      });
      var min = vals.length ? Math.min.apply(null, vals) : -1;
      var max = vals.length ? Math.max.apply(null, vals) : 1;
      if (min === max) { min -= 1; max += 1; }
      function x(v) { return 180 + ((v - min) / (max - min)) * 420; }
      var height = Math.max(220, studies.length * 36 + 40);
      var html = '<svg class="gd-desc-svg" viewBox="0 0 640 ' + height + '" role="img" aria-label="Study estimates">';
      studies.forEach(function (s, i) {
        var y = 28 + i * 36;
        var key = studyKey(s, i);
        var on = state.selected === key;
        html += '<g data-meta-study="' + esc(key) + '" class="gd-desc-rowlab">';
        html += '<text class="gd-desc-tick" x="8" y="' + (y + 4) + '">' + (on ? '✓ ' : '') + esc(s.name || key) + '</text>';
        var ci = studyCi(s);
        if (isFinite(ci.lo) && isFinite(ci.hi)) {
          html += '<path class="gd-desc-ci" d="M' + x(ci.lo) + ' ' + y + 'H' + x(ci.hi) + '"/>';
        }
        if (isFinite(s.yi)) {
          html += '<circle class="gd-desc-pt' + (on ? ' is-on' : '') + '" cx="' + x(s.yi) + '" cy="' + y + '" r="' + (on ? 6.5 : 5) + '" fill="' + (on ? '#ffb882' : '#65dfd0') + '" stroke="' + (on ? '#fff4ea' : 'none') + '" stroke-width="1.5"/>';
        }
        html += '</g>';
      });
      html += '</svg>';
      return html;
    }

    function renderProfile(b, study, idx, k, estimateCount, participants) {
      var html = '<section class="gd-desc-stats-head"><b>Study profile</b>' +
        (study ? '<button type="button" class="gd-desc-btn" data-desc-all="1">Clear selection</button>' : '') + '</section>';
      html += '<table class="gd-desc-stats-table"><tbody>';
      html += '<tr><td>Study count k</td><td>' + k + '</td></tr>';
      html += '<tr><td>Estimate count</td><td>' + estimateCount + '</td></tr>';
      if (participants != null) html += '<tr><td>Participants</td><td>' + participants + '</td></tr>';
      html += '<tr><td>Effect measure</td><td>' + esc(effectMeasure(b) || '—') + '</td></tr>';
      html += '<tr><td>Model</td><td>' + esc(modelName(b) || '—') + '</td></tr>';
      if (!study) {
        html += '</tbody></table><div class="gd-desc-note">Click a study to inspect its estimate, interval, and model weight. Descriptive study summaries are not a substitute for pooling.</div>';
        return html;
      }
      html += '<tr><td>Study</td><td>' + esc(study.name || studyKey(study, idx)) + '</td></tr>';
      html += '<tr><td>Estimate</td><td>' + fmt(study.yi) + '</td></tr>';
      var ci = studyCi(study);
      html += '<tr><td>95% CI</td><td>' + (isFinite(ci.lo) && isFinite(ci.hi) ? (fmt(ci.lo) + ' to ' + fmt(ci.hi)) : 'Unavailable') + '</td></tr>';
      html += '<tr><td>Model weight</td><td>' + (isFinite(study.weightPct) ? (fmt(study.weightPct) + '%') : 'Unavailable') + '</td></tr>';
      if (isFinite(study.n) || isFinite(study.n1) || isFinite(study.ni)) {
        html += '<tr><td>Participants</td><td>' + (study.n || study.ni || ((study.n1 || 0) + (study.n2 || 0))) + '</td></tr>';
      }
      html += '</tbody></table>';
      html += '<div class="gd-desc-note">Overlapping cohorts are not summed. The pooled model result stays on Summary and Forest Plot.</div>';
      return html;
    }

    return { render: render, state: state };
  }

  return { createWorkspace: createWorkspace, studyKey: studyKey, studyCi: studyCi, participantTotal: participantTotal };
});
