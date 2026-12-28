/**
 * Paired / repeated-measures Descriptives.
 * Matches by subject row. Never connects across subjects.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../shared/group-descriptives'));
  } else {
    root.DependentDescriptives = factory(root.GroupDescriptives);
  }
})(typeof self !== 'undefined' ? self : this, function (shared) {
  'use strict';

  function toNum(v) {
    if (v === null || v === undefined || v === '') return NaN;
    var n = typeof v === 'number' ? v : parseFloat(v);
    return isFinite(n) ? n : NaN;
  }

  function columnsOf(setup, headers) {
    setup = setup || {};
    headers = headers || [];
    var cols = [];
    if (Array.isArray(setup.selectedColumns) && setup.selectedColumns.length) cols = setup.selectedColumns.slice();
    else {
      if (setup.groupA) cols.push(setup.groupA);
      if (setup.groupB) cols.push(setup.groupB);
    }
    return cols.filter(function (name) { return name && headers.indexOf(name) >= 0; });
  }

  function collectPairs(opts) {
    opts = opts || {};
    var grid = opts.analysisRows && opts.analysisRows.length ? opts.analysisRows : opts.rangeData;
    if (!grid || !grid.length) {
      return { rawAvailable: false, subjects: [], conditions: [], completePairs: 0, missingPairs: 0, subjectCount: 0 };
    }
    var headers = grid[0] || [];
    var rows = grid.slice(1);
    var conditions = columnsOf(opts.setup || {}, headers);
    var idIdx = shared.detectIdColumn(headers, conditions);
    var subjects = [];
    var completePairs = 0;
    var missingPairs = 0;
    rows.forEach(function (row, i) {
      if (!Array.isArray(row)) return;
      var values = conditions.map(function (col) { return toNum(row[headers.indexOf(col)]); });
      var present = values.filter(function (v) { return isFinite(v); }).length;
      var complete = conditions.length >= 2 && present === conditions.length;
      if (complete) completePairs += 1;
      else missingPairs += 1;
      subjects.push({
        id: idIdx >= 0 && row[idIdx] !== '' && row[idIdx] != null ? String(row[idIdx]) : String(i + 1),
        sourceIndex: i,
        values: values,
        complete: complete
      });
    });
    return {
      rawAvailable: true,
      subjects: subjects,
      conditions: conditions,
      completePairs: completePairs,
      missingPairs: missingPairs,
      subjectCount: subjects.length,
      idColumn: idIdx >= 0 ? headers[idIdx] : null
    };
  }

  function conditionCases(pack) {
    var cases = [];
    (pack.subjects || []).forEach(function (sub) {
      (pack.conditions || []).forEach(function (cond, ci) {
        if (!isFinite(sub.values[ci])) return;
        cases.push({ id: sub.id + ' · ' + cond, subjectId: sub.id, a: cond, b: '', y: sub.values[ci] });
      });
    });
    return cases;
  }

  function changeValues(pack, fromIdx, toIdx) {
    var out = [];
    (pack.subjects || []).forEach(function (sub) {
      var a = sub.values[fromIdx];
      var b = sub.values[toIdx];
      if (!isFinite(a) || !isFinite(b)) return;
      out.push({ id: sub.id, y: b - a, before: a, after: b });
    });
    return out;
  }

  function describeChange(values) {
    var stats = shared.describe(values);
    var constant = values.length > 1 && values.every(function (v) { return v === values[0]; });
    if (constant || !(stats.se > 0)) {
      stats.ciLow = NaN;
      stats.ciHigh = NaN;
    }
    return stats;
  }

  function createWorkspace(host) {
    host = host || {};
    var state = { mode: 'condition', subjectId: null, fromIdx: 0, toIdx: null };
    function bundle() { return host.getBundle ? host.getBundle() : null; }
    function pack() {
      var b = bundle() || {};
      return collectPairs({
        analysisRows: host.getAnalysisRows ? host.getAnalysisRows() : null,
        rangeData: host.getRangeData ? host.getRangeData() : null,
        setup: b.setup || {}
      });
    }
    function esc(s) {
      return host.escapeHtml ? host.escapeHtml(s) : String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function fmt(v) { return isFinite(v) ? Number(v).toFixed(3) : '—'; }

    function render() {
      var root = document.getElementById(host.rootId || 'depDescWorkspace');
      if (!root) return;
      var b = bundle();
      var data = pack();
      if (!b) {
        root.innerHTML = '<div class="gd-desc-empty">Descriptives appear when the analysis is ready.</div>';
        return;
      }
      if (!data.rawAvailable) {
        root.innerHTML = '<div class="gd-desc-empty">Paired descriptives need the matched subject rows.</div>';
        return;
      }
      var two = data.conditions.length === 2;
      if (data.conditions.length === 2) {
        state.fromIdx = 0;
        state.toIdx = 1;
      } else if (data.conditions.length > 2) {
        if (state.fromIdx >= data.conditions.length) state.fromIdx = 0;
        if (state.toIdx != null && (state.toIdx >= data.conditions.length || state.toIdx === state.fromIdx)) {
          state.toIdx = null;
        }
      }
      var contrastReady = data.conditions.length === 2 || (data.conditions.length > 2 && state.toIdx != null && state.fromIdx !== state.toIdx);
      var modes = [
        { id: 'condition', label: 'Condition' },
        { id: 'trajectories', label: 'Subject trajectories' }
      ];
      if (data.conditions.length >= 2) modes.push({ id: 'change', label: 'Change' });
      modes.push({ id: 'table', label: 'Table' });

      var cases = conditionCases(data);
      var change = contrastReady ? changeValues(data, state.fromIdx, state.toIdx) : [];
      var changeStats = describeChange(change.map(function (c) { return c.y; }));
      var selected = data.subjects.filter(function (s) { return s.id === state.subjectId; })[0] || null;
      var completeLabel = two ? 'Complete pairs' : 'Complete cases';

      var plot = '';
      if (state.mode === 'trajectories') plot = renderTrajectories(data, selected);
      else if (state.mode === 'change') plot = renderChange(data, change, changeStats, contrastReady, two);
      else if (state.mode === 'table') plot = renderTable(data, changeStats, two, contrastReady);
      else plot = renderConditions(data, cases, selected);

      var profile = renderProfile(data, selected, changeStats, two, contrastReady, completeLabel);
      root.innerHTML =
        '<nav class="gd-desc-scope" aria-label="Paired descriptives"><span>View</span>' +
        modes.map(function (m) {
          return '<button type="button" class="gd-desc-btn' + (state.mode === m.id ? ' on' : '') + '" data-dep-mode="' + m.id + '">' + m.label + '</button>';
        }).join('') +
        '<span class="gd-desc-context">Subjects ' + data.subjectCount + ' · ' + completeLabel + ' ' + data.completePairs + ' · Missing ' + data.missingPairs + '</span></nav>' +
        '<div class="gd-desc-main' + (state.mode === 'table' ? ' is-matrix' : '') + '"><article class="gd-desc-plot"><div class="gd-desc-plotbody">' + plot +
        '</div><footer class="gd-desc-info">' + (selected ? ('Subject ' + esc(selected.id)) : 'Click a subject, condition, or change to inspect it.') +
        '</footer></article>' + (state.mode === 'table' ? '' : '<aside class="gd-desc-stats">' + profile + '</aside>') + '</div>';

      root.querySelectorAll('[data-dep-mode]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.mode = btn.getAttribute('data-dep-mode');
          render();
        });
      });
      root.querySelectorAll('[data-dep-subject]').forEach(function (el) {
        el.addEventListener('click', function () {
          state.subjectId = el.getAttribute('data-dep-subject');
          render();
        });
      });
      var fromSel = root.querySelector('[data-dep-from]');
      var toSel = root.querySelector('[data-dep-to]');
      if (fromSel) fromSel.addEventListener('change', function () { state.fromIdx = parseInt(fromSel.value, 10); render(); });
      if (toSel) toSel.addEventListener('change', function () {
        state.toIdx = toSel.value === '' ? null : parseInt(toSel.value, 10);
        render();
      });
      var clear = root.querySelector('[data-desc-all]');
      if (clear) clear.addEventListener('click', function () { state.subjectId = null; render(); });
    }

    function renderConditions(data, cases, selected) {
      var groups = data.conditions.map(function (cond) {
        return { label: cond, cases: cases.filter(function (c) { return c.a === cond; }) };
      });
      var vals = cases.map(function (c) { return c.y; });
      var min = vals.length ? Math.min.apply(null, vals) : 0;
      var max = vals.length ? Math.max.apply(null, vals) : 1;
      if (min === max) { min -= 1; max += 1; }
      function xOf(v) { return 24 + ((v - min) / (max - min)) * 312; }
      if (groups.length > 3) {
        var htmlMany = '<svg class="gd-desc-svg" viewBox="0 0 740 ' + Math.max(220, groups.length * 48 + 36) + '" role="img" aria-label="Condition observations">';
        groups.forEach(function (g, gi) {
          var y = 28 + gi * 48;
          var stats = shared.describe(g.cases.map(function (c) { return c.y; }));
          htmlMany += '<text class="gd-desc-tick" x="8" y="' + y + '">' + esc(g.label) + ' · n=' + stats.n + '</text>';
          g.cases.forEach(function (c, pi) {
            var on = selected && selected.id === c.subjectId;
            htmlMany += '<circle cx="' + (160 + ((c.y - min) / (max - min)) * 540) + '" cy="' + (y - 4 + (pi % 5) * 2) +
              '" r="' + (on ? 5.5 : 4) + '" fill="' + (on ? '#ffb882' : '#65dfd0') + '" stroke="' + (on ? '#fff4ea' : 'none') +
              '" stroke-width="1.5" data-dep-subject="' + esc(c.subjectId) +
              '"><title>' + esc(c.id) + (on ? ' · selected' : '') + '</title></circle>';
          });
        });
        htmlMany += '</svg>';
        return htmlMany;
      }
      var html = '<div class="gd-desc-lanes cols-' + Math.min(3, Math.max(2, groups.length)) + '">';
      groups.forEach(function (g) {
        var stats = shared.describe(g.cases.map(function (c) { return c.y; }));
        html += '<div class="gd-desc-lane"><div class="gd-desc-lanehead">' + esc(g.label) + ' · n=' + stats.n + '</div>';
        html += '<svg class="gd-desc-svg" viewBox="0 0 360 180" role="img" aria-label="' + esc(g.label) + '">';
        html += '<text class="gd-desc-tick" x="24" y="168">' + fmt(min) + '</text>';
        html += '<text class="gd-desc-tick" x="336" y="168" text-anchor="end">' + fmt(max) + '</text>';
        g.cases.forEach(function (c, pi) {
          var on = selected && selected.id === c.subjectId;
          html += '<circle cx="' + xOf(c.y) + '" cy="' + (78 + (pi % 7) * 6) + '" r="' + (on ? 5.5 : 4) + '" fill="' + (on ? '#ffb882' : '#65dfd0') +
            '" stroke="' + (on ? '#fff4ea' : 'none') + '" stroke-width="1.5" data-dep-subject="' + esc(c.subjectId) +
            '"><title>' + esc(c.id) + (on ? ' · selected' : '') + '</title></circle>';
        });
        html += '</svg>';
        html += '<div class="gd-desc-note">Mean ' + fmt(stats.mean) + ' · SD ' + fmt(stats.sd) + '</div></div>';
      });
      html += '</div>';
      return html;
    }

    function renderTrajectories(data, selected) {
      var html = '<svg class="gd-desc-svg" viewBox="0 0 640 280" role="img" aria-label="Subject trajectories">';
      var vals = [];
      data.subjects.forEach(function (s) { s.values.forEach(function (v) { if (isFinite(v)) vals.push(v); }); });
      var min = vals.length ? Math.min.apply(null, vals) : 0;
      var max = vals.length ? Math.max.apply(null, vals) : 1;
      if (min === max) { min -= 1; max += 1; }
      function x(i) { return 80 + (data.conditions.length <= 1 ? 0 : i * (480 / (data.conditions.length - 1))); }
      function y(v) { return 230 - ((v - min) / (max - min)) * 190; }
      data.conditions.forEach(function (cond, i) {
        html += '<text class="gd-desc-tick" x="' + x(i) + '" y="258" text-anchor="middle">' + esc(cond) + '</text>';
      });
      data.subjects.forEach(function (sub) {
        var pts = [];
        sub.values.forEach(function (v, i) { if (isFinite(v)) pts.push({ i: i, v: v }); });
        var on = selected && selected.id === sub.id;
        for (var p = 1; p < pts.length; p++) {
          html += '<line x1="' + x(pts[p - 1].i) + '" y1="' + y(pts[p - 1].v) + '" x2="' + x(pts[p].i) + '" y2="' + y(pts[p].v) +
            '" stroke="' + (on ? '#ffb882' : '#65dfd0') + '" stroke-width="' + (on ? 3 : 1.5) + '" stroke-dasharray="' + (on ? '0' : '4 3') +
            '" data-dep-subject="' + esc(sub.id) + '"/>';
        }
        pts.forEach(function (pt) {
          html += '<circle cx="' + x(pt.i) + '" cy="' + y(pt.v) + '" r="' + (on ? 5.5 : 4) + '" fill="' + (on ? '#ffb882' : '#65dfd0') +
            '" stroke="' + (on ? '#fff4ea' : 'none') + '" stroke-width="1.5" data-dep-subject="' + esc(sub.id) +
            '"><title>' + esc(sub.id) + (on ? ' · selected' : '') + '</title></circle>';
        });
      });
      html += '</svg>';
      return html;
    }

    function renderChange(data, change, stats, contrastReady, two) {
      var html = '';
      if (!two) {
        html += '<div class="gd-desc-modes"><label>From <select data-dep-from="1">';
        data.conditions.forEach(function (cond, i) {
          html += '<option value="' + i + '"' + (state.fromIdx === i ? ' selected' : '') + '>' + esc(cond) + '</option>';
        });
        html += '</select></label><label>To <select data-dep-to="1"><option value="">Choose condition</option>';
        data.conditions.forEach(function (cond, i) {
          html += '<option value="' + i + '"' + (state.toIdx === i ? ' selected' : '') + '>' + esc(cond) + '</option>';
        });
        html += '</select></label></div>';
      }
      if (!contrastReady) {
        return html + '<div class="gd-desc-note">Choose two different conditions before a change is shown.</div>';
      }
      var increased = change.filter(function (c) { return c.y > 0; }).length;
      var decreased = change.filter(function (c) { return c.y < 0; }).length;
      html += '<div class="gd-desc-note">Change is ' + esc(data.conditions[state.toIdx]) + ' − ' +
        esc(data.conditions[state.fromIdx]) + ', from matched rows only. n = ' + stats.n +
        ', mean change ' + fmt(stats.mean) + ', raw mean 95% CI ' +
        (isFinite(stats.ciLow) ? (fmt(stats.ciLow) + ' – ' + fmt(stats.ciHigh)) : 'Unavailable') +
        '. Increased ' + increased + ' · Decreased ' + decreased + '.</div>';
      html += '<div class="gd-desc-table-wrap"><table class="gd-desc-matrix"><thead><tr><th>Subject</th><th>Before</th><th>After</th><th>Change</th></tr></thead><tbody>';
      change.forEach(function (row) {
        html += '<tr data-dep-subject="' + esc(row.id) + '" tabindex="0"><td>' + esc(row.id) + '</td><td>' + fmt(row.before) + '</td><td>' +
          fmt(row.after) + '</td><td>' + fmt(row.y) + '</td></tr>';
      });
      html += '</tbody></table></div>';
      return html;
    }

    function renderTable(data, changeStats, two, contrastReady) {
      var html = '<div class="gd-desc-table-wrap"><table class="gd-desc-matrix"><thead><tr><th>Condition</th><th>n</th><th>Mean</th><th>SD</th><th>Median</th></tr></thead><tbody>';
      data.conditions.forEach(function (cond, ci) {
        var vals = data.subjects.map(function (s) { return s.values[ci]; }).filter(isFinite);
        var stats = shared.describe(vals);
        html += '<tr><td>' + esc(cond) + '</td><td>' + stats.n + '</td><td>' + fmt(stats.mean) + '</td><td>' + fmt(stats.sd) + '</td><td>' + fmt(stats.median) + '</td></tr>';
      });
      html += '</tbody></table></div>';
      html += '<div class="gd-desc-missing">Subjects ' + data.subjectCount + ' · ' + (two ? 'Complete pairs ' : 'Complete cases ') +
        data.completePairs + ' · Missing ' + data.missingPairs + '</div>';
      if (contrastReady) html += '<div class="gd-desc-note">Mean change ' + fmt(changeStats.mean) + ' from ' + changeStats.n + ' matched rows.</div>';
      else html += '<div class="gd-desc-note">More than two conditions need an explicit contrast before a change is shown.</div>';
      return html;
    }

    function renderProfile(data, selected, changeStats, two, contrastReady, completeLabel) {
      var html = '<section class="gd-desc-stats-head"><b>' + (selected ? 'Subject profile' : 'Change profile') + '</b>' +
        (selected ? '<button type="button" class="gd-desc-btn" data-desc-all="1">Clear selection</button>' : '') + '</section>';
      html += '<table class="gd-desc-stats-table"><tbody>';
      html += '<tr><td>Subjects</td><td>' + data.subjectCount + '</td></tr>';
      html += '<tr><td>' + completeLabel + '</td><td>' + data.completePairs + '</td></tr>';
      html += '<tr><td>Missing</td><td>' + data.missingPairs + '</td></tr>';
      if (selected) {
        data.conditions.forEach(function (cond, i) {
          html += '<tr><td>' + esc(cond) + '</td><td>' + fmt(selected.values[i]) + '</td></tr>';
        });
        if (contrastReady && isFinite(selected.values[state.fromIdx]) && isFinite(selected.values[state.toIdx])) {
          html += '<tr><td>Change</td><td>' + fmt(selected.values[state.toIdx] - selected.values[state.fromIdx]) + '</td></tr>';
        }
      } else if (contrastReady) {
        html += '<tr><td>Mean change</td><td>' + fmt(changeStats.mean) + '</td></tr>';
        html += '<tr><td>Raw mean 95% CI</td><td>' + (isFinite(changeStats.ciLow) ? (fmt(changeStats.ciLow) + ' – ' + fmt(changeStats.ciHigh)) : 'Unavailable') + '</td></tr>';
      } else {
        html += '<tr><td>Change</td><td>Needs an explicit contrast</td></tr>';
      }
      html += '</tbody></table>';
      html += '<div class="gd-desc-note">Lines stay within one subject. Repeated rows are not treated as independent.</div>';
      return html;
    }

    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      var tab = document.getElementById(host.tabId || 'tab-explore');
      if (!tab || !tab.classList.contains('active')) return;
      if (!state.subjectId) return;
      state.subjectId = null;
      render();
    });

    return { render: render, clearIfStale: function () { state.subjectId = null; render(); }, state: state };
  }

  return {
    collectPairs: collectPairs,
    conditionCases: conditionCases,
    changeValues: changeValues,
    describeChange: describeChange,
    createWorkspace: createWorkspace
  };
});
