/**
 * Meta-analysis Descriptives.
 * Study-size versus effect scatter. Pooling stays on Summary and Forest Plot.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MetaDescriptives = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function studyKey(study, idx) {
    if (study && study.sourceId) return String(study.sourceId);
    if (study && study.rowIndex != null && isFinite(study.rowIndex)) return 'r' + study.rowIndex;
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

  function studySe(study) {
    if (!study) return NaN;
    if (isFinite(study.se)) return study.se;
    if (isFinite(study.vi) && study.vi >= 0) return Math.sqrt(study.vi);
    return NaN;
  }

  function effectMeasure(bundle) {
    if (!bundle) return '';
    if (bundle.measure) return bundle.measure;
    if (bundle.effectMeasure) return bundle.effectMeasure;
    var spec = bundle.spec || {};
    var raw = spec.effectMeasure || spec.measure || '';
    var labels = {
      smd: "Hedges' g",
      md: 'Mean difference',
      hedges: "Hedges' g",
      cohend: "Cohen's d",
      or: 'Odds ratio',
      rr: 'Risk ratio',
      rd: 'Risk difference',
      logor: 'Log odds ratio',
      logrr: 'Log risk ratio',
      fisherz: "Fisher's z"
    };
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

  function median(values) {
    var xs = (values || []).filter(isFinite).slice().sort(function (a, b) { return a - b; });
    if (!xs.length) return NaN;
    var mid = Math.floor(xs.length / 2);
    return xs.length % 2 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2;
  }

  function xMode(studies) {
    var withN = (studies || []).filter(function (s) { return isFinite(studyN(s)); }).length;
    return withN ? 'n' : 'se';
  }

  function createWorkspace(host) {
    host = host || {};
    var state = {
      selected: null,
      xMin: '',
      xMax: '',
      yMin: '',
      yMax: '',
      drag: null
    };
    function bundle() { return host.getBundle ? host.getBundle() : null; }
    function selectedKey() {
      if (host.getSelected) return host.getSelected();
      return state.selected;
    }
    function setSelected(key) {
      state.selected = key;
      if (host.onSelect) host.onSelect(key);
    }
    function esc(s) {
      return host.escapeHtml ? host.escapeHtml(s) : String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function fmt(v) { return isFinite(v) ? Number(v).toFixed(3) : '—'; }
    function fmtPct(v) {
      if (!isFinite(v)) return '—';
      var nf = (typeof window !== 'undefined' && window.StatisticoNumberFormat) ||
        (typeof self !== 'undefined' && self.StatisticoNumberFormat);
      if (nf && typeof nf.formatPercent === 'function') {
        return nf.formatPercent(v);
      }
      var raw = Number.prototype.__statisticoToFixedOriginal || Number.prototype.toFixed;
      return raw.call(Number(v), 1) + '%';
    }

    function inRange(study, mode) {
      var x = mode === 'n' ? studyN(study) : studySe(study);
      var y = study && study.yi;
      if (state.xMin !== '' && isFinite(Number(state.xMin)) && !(x >= Number(state.xMin))) return false;
      if (state.xMax !== '' && isFinite(Number(state.xMax)) && !(x <= Number(state.xMax))) return false;
      if (state.yMin !== '' && isFinite(Number(state.yMin)) && !(y >= Number(state.yMin))) return false;
      if (state.yMax !== '' && isFinite(Number(state.yMax)) && !(y <= Number(state.yMax))) return false;
      return true;
    }

    function regionActive() {
      return state.xMin !== '' || state.xMax !== '' || state.yMin !== '' || state.yMax !== '';
    }

    function render() {
      var root = document.getElementById(host.rootId || 'metaDescWorkspace');
      if (!root) return;
      var b = bundle();
      if (!b || !Array.isArray(b.studies)) {
        root.innerHTML = '<div class="gd-desc-empty">Descriptives appear when the studies are ready.</div>';
        return;
      }
      var studies = b.studies;
      var k = b.modelK != null ? b.modelK : studies.length;
      var estimateCount = studies.filter(function (s) { return isFinite(s.yi); }).length;
      var participants = participantTotal(studies);
      var missingN = studies.filter(function (s) { return !isFinite(studyN(s)); }).length;
      var mode = xMode(studies);
      var selectedId = selectedKey();
      var selected = studies.filter(function (s, i) { return studyKey(s, i) === selectedId; })[0] || null;
      var selectedIdx = selected ? studies.indexOf(selected) : -1;
      var highlighted = regionActive() ? studies.filter(function (s) { return inRange(s, mode); }) : [];
      root.innerHTML =
        '<nav class="gd-desc-scope"><span>Studies</span>' +
        '<span class="gd-desc-context">k = ' + k + ' · Estimates ' + estimateCount +
        (participants != null ? ' · Participants ' + participants : '') +
        (missingN ? ' · Missing size ' + missingN : '') +
        (effectMeasure(b) ? ' · ' + esc(effectMeasure(b)) : '') +
        (modelName(b) ? ' · ' + esc(modelName(b)) : '') + '</span></nav>' +
        '<div class="meta-desc-controls">' +
        '<label>x min <input type="number" step="any" data-desc-range="xMin" value="' + esc(state.xMin) + '"></label>' +
        '<label>x max <input type="number" step="any" data-desc-range="xMax" value="' + esc(state.xMax) + '"></label>' +
        '<label>effect min <input type="number" step="any" data-desc-range="yMin" value="' + esc(state.yMin) + '"></label>' +
        '<label>effect max <input type="number" step="any" data-desc-range="yMax" value="' + esc(state.yMax) + '"></label>' +
        '<button type="button" class="gd-desc-btn" data-desc-clear-region="1">Clear</button>' +
        (regionActive()
          ? '<span class="meta-desc-region-note">' + highlighted.length + ' selected · unweighted median effect ' +
            fmt(median(highlighted.map(function (s) { return s.yi; }))) + '</span>'
          : '<span class="meta-desc-region-note">Drag a region or type ranges. Median is unweighted.</span>') +
        '</div>' +
        '<div class="gd-desc-main"><article class="gd-desc-plot"><div class="gd-desc-plotbody">' +
        renderScatter(studies, mode, selectedId, highlighted) +
        '</div></article><aside class="gd-desc-stats">' +
        renderProfile(b, selected, selectedIdx, k, estimateCount, participants, missingN, mode) +
        '</aside></div>';

      root.querySelectorAll('[data-meta-study]').forEach(function (el) {
        el.addEventListener('click', function () {
          setSelected(el.getAttribute('data-meta-study'));
          if (!host.onSelect) render();
        });
        el.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            setSelected(el.getAttribute('data-meta-study'));
            if (!host.onSelect) render();
          }
        });
      });
      root.querySelectorAll('[data-desc-range]').forEach(function (inp) {
        inp.addEventListener('change', function () {
          state[inp.getAttribute('data-desc-range')] = inp.value;
          render();
        });
      });
      var clearRegion = root.querySelector('[data-desc-clear-region]');
      if (clearRegion) {
        clearRegion.addEventListener('click', function () {
          state.xMin = state.xMax = state.yMin = state.yMax = '';
          render();
        });
      }
      var clear = root.querySelector('[data-desc-all]');
      if (clear) {
        clear.addEventListener('click', function () {
          setSelected(null);
          if (!host.onSelect) render();
        });
      }
      bindDrag(root.querySelector('.meta-desc-svg'), studies, mode);
    }

    function bindDrag(svg, studies, mode) {
      if (!svg) return;
      var box = svg.querySelector('.meta-desc-brush');
      function point(ev) {
        var r = svg.getBoundingClientRect();
        var vb = svg.viewBox.baseVal;
        return {
          x: ((ev.clientX - r.left) / r.width) * vb.width,
          y: ((ev.clientY - r.top) / r.height) * vb.height
        };
      }
      svg.addEventListener('mousedown', function (ev) {
        if (ev.target && ev.target.closest && ev.target.closest('[data-meta-study]')) return;
        var p = point(ev);
        state.drag = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
        if (box) {
          box.setAttribute('x', p.x);
          box.setAttribute('y', p.y);
          box.setAttribute('width', 0);
          box.setAttribute('height', 0);
          box.style.display = 'block';
        }
      });
      svg.addEventListener('mousemove', function (ev) {
        if (!state.drag || !box) return;
        var p = point(ev);
        state.drag.x1 = p.x;
        state.drag.y1 = p.y;
        var x = Math.min(state.drag.x0, state.drag.x1);
        var y = Math.min(state.drag.y0, state.drag.y1);
        box.setAttribute('x', x);
        box.setAttribute('y', y);
        box.setAttribute('width', Math.abs(state.drag.x1 - state.drag.x0));
        box.setAttribute('height', Math.abs(state.drag.y1 - state.drag.y0));
      });
      function finish() {
        if (!state.drag) return;
        var scale = svg._metaScale;
        if (scale) {
          var x0 = Math.min(state.drag.x0, state.drag.x1);
          var x1 = Math.max(state.drag.x0, state.drag.x1);
          var y0 = Math.min(state.drag.y0, state.drag.y1);
          var y1 = Math.max(state.drag.y0, state.drag.y1);
          if (Math.abs(x1 - x0) > 4 && Math.abs(y1 - y0) > 4) {
            state.xMin = String(scale.xInv(x0));
            state.xMax = String(scale.xInv(x1));
            state.yMin = String(scale.yInv(y1));
            state.yMax = String(scale.yInv(y0));
          }
        }
        state.drag = null;
        render();
      }
      svg.addEventListener('mouseup', finish);
      svg.addEventListener('mouseleave', function () { if (state.drag) finish(); });
    }

    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      var tab = document.getElementById(host.tabId || 'tab-descriptives');
      if (!tab || !tab.classList.contains('active')) return;
      if (!selectedKey() && !regionActive()) return;
      state.xMin = state.xMax = state.yMin = state.yMax = '';
      setSelected(null);
      if (!host.onSelect) render();
    });

    function renderScatter(studies, mode, selectedId, highlighted) {
      var xs = [];
      var ys = [];
      studies.forEach(function (s) {
        var x = mode === 'n' ? studyN(s) : studySe(s);
        if (isFinite(x)) xs.push(x);
        if (isFinite(s.yi)) ys.push(s.yi);
      });
      var xMin = xs.length ? Math.min.apply(null, xs) : 0;
      var xMax = xs.length ? Math.max.apply(null, xs) : 1;
      var yMin = ys.length ? Math.min.apply(null, ys) : -1;
      var yMax = ys.length ? Math.max.apply(null, ys) : 1;
      if (xMin === xMax) { xMin -= 1; xMax += 1; }
      if (yMin === yMax) { yMin -= 0.2; yMax += 0.2; }
      var xPad = (xMax - xMin) * 0.08;
      var yPad = (yMax - yMin) * 0.12;
      xMin -= xPad; xMax += xPad; yMin -= yPad; yMax += yPad;
      var left = 56, right = 18, top = 16, bottom = 42, w = 640, h = 360;
      function xPos(v) { return left + ((v - xMin) / (xMax - xMin)) * (w - left - right); }
      function yPos(v) { return top + (1 - (v - yMin) / (yMax - yMin)) * (h - top - bottom); }
      function xInv(px) { return xMin + ((px - left) / (w - left - right)) * (xMax - xMin); }
      function yInv(py) { return yMax - ((py - top) / (h - top - bottom)) * (yMax - yMin); }
      var html = '<svg class="gd-desc-svg meta-desc-svg" viewBox="0 0 ' + w + ' ' + h +
        '" role="img" aria-label="Study size versus effect">';
      html += '<rect class="meta-desc-brush" x="0" y="0" width="0" height="0" style="display:none" fill="rgba(130,206,255,.18)" stroke="#82ceff"/>';
      html += '<line class="gd-desc-grid" x1="' + left + '" y1="' + yPos(0) + '" x2="' + (w - right) + '" y2="' + yPos(0) + '"/>';
      html += '<text class="gd-desc-axis" x="' + ((left + w - right) / 2) + '" y="' + (h - 10) +
        '" text-anchor="middle">' + (mode === 'n' ? 'Total participants' : 'Standard error') + '</text>';
      html += '<text class="gd-desc-axis" transform="translate(16 ' + ((top + h - bottom) / 2) +
        ') rotate(-90)" text-anchor="middle">Effect</text>';
      html += '<text class="gd-desc-tick" x="' + left + '" y="' + (h - 24) + '">' + fmt(xMin + xPad) + '</text>';
      html += '<text class="gd-desc-tick" x="' + (w - right) + '" y="' + (h - 24) + '" text-anchor="end">' + fmt(xMax - xPad) + '</text>';
      studies.forEach(function (s, i) {
        var x = mode === 'n' ? studyN(s) : studySe(s);
        if (!isFinite(x) || !isFinite(s.yi)) return;
        var key = studyKey(s, i);
        var on = selectedId === key;
        var inSel = highlighted.indexOf(s) >= 0;
        html += '<g data-meta-study="' + esc(key) + '" tabindex="0" role="button" aria-pressed="' + on +
          '" aria-label="' + esc(s.name || key) + '">';
        html += '<circle class="gd-desc-pt' + (on ? ' is-on' : '') + '" cx="' + xPos(x) + '" cy="' + yPos(s.yi) +
          '" r="' + (on ? 7 : 5) + '" fill="' + (on ? '#ffb882' : inSel ? '#95eddf' : '#65dfd0') +
          '" stroke="' + (on ? '#fff4ea' : 'none') + '" stroke-width="1.5"/>';
        html += '</g>';
      });
      html += '</svg>';
      setTimeout(function () {
        var svg = document.querySelector('#metaDescWorkspace .meta-desc-svg');
        if (svg) svg._metaScale = { xInv: xInv, yInv: yInv };
      }, 0);
      return html;
    }

    function renderProfile(b, study, idx, k, estimateCount, participants, missingN, mode) {
      var html = '<section class="gd-desc-stats-head"><b>Study profile</b>' +
        (study ? '<button type="button" class="gd-desc-btn" data-desc-all="1">Clear selection</button>' : '') +
        '</section>';
      html += '<table class="gd-desc-stats-table"><tbody>';
      html += '<tr><td>Study count k</td><td>' + k + '</td></tr>';
      html += '<tr><td>Estimate count</td><td>' + estimateCount + '</td></tr>';
      if (participants != null) html += '<tr><td>Participants</td><td>' + participants + '</td></tr>';
      html += '<tr><td>Missing size</td><td>' + missingN + '</td></tr>';
      html += '<tr><td>X axis</td><td>' + (mode === 'n' ? 'Total participants' : 'Standard error') + '</td></tr>';
      html += '<tr><td>Effect measure</td><td>' + esc(effectMeasure(b) || '—') + '</td></tr>';
      html += '<tr><td>Model</td><td>' + esc(modelName(b) || '—') + '</td></tr>';
      var effects = (b.studies || []).map(function (s) { return s.yi; });
      html += '<tr><td>Unweighted median effect</td><td>' + fmt(median(effects)) + '</td></tr>';
      if (!study) {
        html += '</tbody></table><div class="gd-desc-note">Select a study to compare it with the overall values. Descriptive summaries are not a substitute for pooling.</div>';
        return html;
      }
      html += '<tr><td>Study</td><td>' + esc(study.name || studyKey(study, idx)) + '</td></tr>';
      html += '<tr><td>Source ID</td><td>' + esc(studyKey(study, idx)) + '</td></tr>';
      html += '<tr><td>Estimate</td><td>' + fmt(study.yi) + '</td></tr>';
      var ci = studyCi(study);
      html += '<tr><td>95% CI</td><td>' + (isFinite(ci.lo) && isFinite(ci.hi) ? (fmt(ci.lo) + ' to ' + fmt(ci.hi)) : 'Unavailable') + '</td></tr>';
      html += '<tr><td>SE</td><td>' + fmt(studySe(study)) + '</td></tr>';
      html += '<tr><td>Model weight</td><td>' + (isFinite(study.weightPct) ? fmtPct(study.weightPct) : 'Unavailable') + '</td></tr>';
      html += '<tr><td>Participants</td><td>' + (isFinite(studyN(study)) ? String(Math.round(studyN(study))) : 'Unavailable') + '</td></tr>';
      html += '</tbody></table>';
      html += '<div class="gd-desc-note">Overlapping cohorts are not summed. The pooled model result stays on Summary and Forest Plot.</div>';
      return html;
    }

    return { render: render, state: state };
  }

  return {
    createWorkspace: createWorkspace,
    studyKey: studyKey,
    studyCi: studyCi,
    studyN: studyN,
    participantTotal: participantTotal,
    median: median,
    xMode: xMode
  };
});
