/**
 * Contingency Tables Descriptives.
 * Reuses the active table counts, percentages, expected counts, and residuals.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ContingencyDescriptives = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function pct(n, d) {
    if (!(d > 0) || !isFinite(n)) return null;
    return 100 * n / d;
  }

  function residualAt(bundle, r, c) {
    var grid = (bundle && (bundle.stdResiduals || bundle.stdResid)) || null;
    if (!grid || !grid[r] || grid[r][c] == null || !isFinite(grid[r][c])) return null;
    return grid[r][c];
  }

  function cellProfile(bundle, r, c) {
    if (!bundle || !bundle.observed) return null;
    var observed = bundle.observed[r][c];
    var rowTotal = bundle.rowTotals[r];
    var colTotal = bundle.colTotals[c];
    return {
      row: bundle.rowLabels[r],
      col: bundle.colLabels[c],
      observed: observed,
      rowTotal: rowTotal,
      colTotal: colTotal,
      rowPct: pct(observed, rowTotal),
      colPct: pct(observed, colTotal),
      expected: bundle.expected && bundle.expected[r] ? bundle.expected[r][c] : null,
      residual: residualAt(bundle, r, c),
      residualType: residualAt(bundle, r, c) == null ? null : 'Adjusted residual'
    };
  }

  function createWorkspace(host) {
    host = host || {};
    var state = { mode: 'stacked', measure: 'row', cell: null };
    function bundle() { return host.getBundle ? host.getBundle() : null; }
    function esc(s) {
      return host.escapeHtml ? host.escapeHtml(s) : String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function fmt(v, d) { return isFinite(v) ? Number(v).toFixed(d == null ? 1 : d) : 'Unavailable'; }

    function render() {
      var root = document.getElementById(host.rootId || 'ctDescWorkspace');
      if (!root) return;
      var b = bundle();
      if (!b || !b.observed) {
        root.innerHTML = '<div class="gd-desc-empty">Descriptives appear when the table is ready.</div>';
        return;
      }
      var profile = state.cell ? cellProfile(b, state.cell.r, state.cell.c) : null;
      var plot = state.mode === 'table' ? renderTable(b) : renderStacked(b);
      root.innerHTML =
        '<nav class="gd-desc-scope"><span>Show</span>' +
        '<button type="button" class="gd-desc-btn' + (state.measure === 'count' ? ' on' : '') + '" data-ct-measure="count">Counts</button>' +
        '<button type="button" class="gd-desc-btn' + (state.measure === 'row' ? ' on' : '') + '" data-ct-measure="row">Row %</button>' +
        '<button type="button" class="gd-desc-btn' + (state.measure === 'col' ? ' on' : '') + '" data-ct-measure="col">Column %</button>' +
        '<span class="gd-desc-context">N = ' + (b.N || 0) + ((b.frequencyWeightingApplied || b.frequencyColumn || b.weightVar) ? ' · Frequency weights kept' : '') + '</span></nav>' +
        '<div class="gd-desc-modes" style="margin:8px 0">' +
        '<button type="button" class="gd-desc-btn' + (state.mode === 'stacked' ? ' on' : '') + '" data-ct-mode="stacked">Stacked bars</button>' +
        '<button type="button" class="gd-desc-btn' + (state.mode === 'table' ? ' on' : '') + '" data-ct-mode="table">Table</button>' +
        '<span class="gd-desc-note">Mosaic is unavailable in this view.</span></div>' +
        '<div class="gd-desc-main' + (state.mode === 'table' ? ' is-matrix' : '') + '"><article class="gd-desc-plot"><div class="gd-desc-plotbody">' + plot +
        '</div></article>' + (state.mode === 'table' ? '' : '<aside class="gd-desc-stats">' + renderProfile(b, profile) + '</aside>') + '</div>';

      root.querySelectorAll('[data-ct-measure]').forEach(function (btn) {
        btn.addEventListener('click', function () { state.measure = btn.getAttribute('data-ct-measure'); render(); });
      });
      root.querySelectorAll('[data-ct-mode]').forEach(function (btn) {
        btn.addEventListener('click', function () { state.mode = btn.getAttribute('data-ct-mode'); render(); });
      });
      root.querySelectorAll('[data-ct-cell]').forEach(function (el) {
        el.addEventListener('click', function () {
          var parts = el.getAttribute('data-ct-cell').split(':');
          state.cell = { r: parseInt(parts[0], 10), c: parseInt(parts[1], 10) };
          render();
        });
      });
      var clear = root.querySelector('[data-desc-all]');
      if (clear) clear.addEventListener('click', function () { state.cell = null; render(); });
    }

    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      var tab = document.getElementById(host.tabId || 'tab-descriptives');
      if (!tab || !tab.classList.contains('active')) return;
      if (!state.cell) return;
      state.cell = null;
      render();
    });

    function renderStacked(b) {
      var html = '<div class="gd-desc-stackwrap">';
      b.rowLabels.forEach(function (row, r) {
        html += '<div class="gd-desc-stackrow"><div class="gd-desc-lanehead">' + esc(row) + ' · row total ' + b.rowTotals[r] + '</div><div class="gd-desc-stack">';
        b.colLabels.forEach(function (col, c) {
          var count = b.observed[r][c];
          var rowP = pct(count, b.rowTotals[r]);
          var share = b.rowTotals[r] ? 100 * count / b.rowTotals[r] : 0;
          var label = state.measure === 'count' ? String(count) : (state.measure === 'col'
            ? (pct(count, b.colTotals[c]) == null ? 'Unavailable' : fmt(pct(count, b.colTotals[c])) + '% of column')
            : (rowP == null ? 'Unavailable' : fmt(rowP) + '% of row'));
          var on = state.cell && state.cell.r === r && state.cell.c === c;
          html += '<button type="button" class="gd-desc-stackseg' + (on ? ' is-on' : '') + '" style="width:' + Math.max(share, count ? 4 : 0) + '%" data-ct-cell="' + r + ':' + c +
            '" title="' + esc(row + ' × ' + col) + '">' + esc(col) + ' ' + label + '</button>';
        });
        html += '</div></div>';
      });
      html += '<div class="gd-desc-note">Denominators: row % uses the row total; column % uses the column total. A zero denominator is unavailable.</div></div>';
      return html;
    }

    function renderTable(b) {
      var html = '<div class="gd-desc-table-wrap"><table class="gd-desc-matrix"><thead><tr><th></th>';
      b.colLabels.forEach(function (col) { html += '<th>' + esc(col) + '</th>'; });
      html += '<th>Row total</th></tr></thead><tbody>';
      b.rowLabels.forEach(function (row, r) {
        html += '<tr><th>' + esc(row) + '</th>';
        b.colLabels.forEach(function (col, c) {
          var count = b.observed[r][c];
          var text = state.measure === 'count' ? String(count)
            : state.measure === 'col' ? (pct(count, b.colTotals[c]) == null ? 'Unavailable' : fmt(pct(count, b.colTotals[c])) + '%')
            : (pct(count, b.rowTotals[r]) == null ? 'Unavailable' : fmt(pct(count, b.rowTotals[r])) + '%');
          html += '<td data-ct-cell="' + r + ':' + c + '">' + text + '</td>';
        });
        html += '<td>' + b.rowTotals[r] + '</td></tr>';
      });
      html += '</tbody></table></div>';
      return html;
    }

    function renderProfile(b, profile) {
      var html = '<section class="gd-desc-stats-head"><b>Cell profile</b>' +
        (profile ? '<button type="button" class="gd-desc-btn" data-desc-all="1">Clear selection</button>' : '') + '</section>';
      if (!profile) return html + '<div class="gd-desc-note">Click a cell to inspect count, totals, and percentages.</div>';
      html += '<table class="gd-desc-stats-table"><tbody>';
      html += '<tr><td>Cell</td><td>' + esc(profile.row + ' × ' + profile.col) + '</td></tr>';
      html += '<tr><td>Count</td><td>' + profile.observed + '</td></tr>';
      html += '<tr><td>Row total</td><td>' + profile.rowTotal + '</td></tr>';
      html += '<tr><td>Column total</td><td>' + profile.colTotal + '</td></tr>';
      html += '<tr><td>Row %</td><td>' + (profile.rowPct == null ? 'Unavailable' : fmt(profile.rowPct) + '%') + '</td></tr>';
      html += '<tr><td>Column %</td><td>' + (profile.colPct == null ? 'Unavailable' : fmt(profile.colPct) + '%') + '</td></tr>';
      if (profile.expected != null) html += '<tr><td>Expected count</td><td>' + fmt(profile.expected, 2) + '</td></tr>';
      if (profile.residual != null) html += '<tr><td>' + esc(profile.residualType) + '</td><td>' + fmt(profile.residual, 2) + '</td></tr>';
      html += '</tbody></table>';
      return html;
    }

    return { render: render, state: state };
  }

  return { cellProfile: cellProfile, pct: pct, residualAt: residualAt, createWorkspace: createWorkspace };
});
