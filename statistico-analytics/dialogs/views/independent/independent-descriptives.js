/**
 * Independent Means Descriptives adapter.
 * Uses raw included rows only. Summary-only results never invent observations.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../shared/group-descriptives'));
  } else {
    root.IndependentDescriptives = factory(root.GroupDescriptives);
  }
})(typeof self !== 'undefined' ? self : this, function (shared) {
  'use strict';

  function toNum(v) {
    if (v === null || v === undefined || v === '') return NaN;
    var n = typeof v === 'number' ? v : parseFloat(v);
    return isFinite(n) ? n : NaN;
  }

  function levelKey(v) {
    return String(v === null || v === undefined ? '' : v).trim();
  }

  function gridOf(opts) {
    var grid = opts.analysisRows && opts.analysisRows.length ? opts.analysisRows : opts.rangeData;
    if (!grid || !grid.length) return null;
    return grid;
  }

  function groupColumns(setup, headers) {
    setup = setup || {};
    headers = headers || [];
    if (setup.groupColumn && setup.valueColumn && headers.indexOf(setup.groupColumn) >= 0 && headers.indexOf(setup.valueColumn) >= 0) {
      return { mode: 'long', groupColumn: setup.groupColumn, valueColumn: setup.valueColumn };
    }
    var cols = [];
    if (Array.isArray(setup.selectedColumns) && setup.selectedColumns.length) cols = setup.selectedColumns.slice();
    else {
      if (setup.groupA) cols.push(setup.groupA);
      if (setup.groupB) cols.push(setup.groupB);
    }
    cols = cols.filter(function (name) { return name && headers.indexOf(name) >= 0; });
    return { mode: 'wide', columns: cols };
  }

  function collectCases(opts) {
    opts = opts || {};
    var grid = gridOf(opts);
    var setup = opts.setup || {};
    if (!grid) {
      return {
        cases: [],
        missingResponse: null,
        otherExclusions: null,
        rawAvailable: false,
        summaryGroups: summaryGroupsFromBundle(opts.bundle),
        summaryAll: summaryAllFromBundle(opts.bundle)
      };
    }
    var headers = grid[0] || [];
    var rows = grid.slice(1);
    var spec = groupColumns(setup, headers);
    var idIdx = shared.detectIdColumn(headers, spec.mode === 'long' ? [spec.groupColumn, spec.valueColumn] : spec.columns);
    var cases = [];
    var missingResponse = 0;
    var otherExclusions = 0;
    rows.forEach(function (row, i) {
      if (!Array.isArray(row)) {
        otherExclusions += 1;
        return;
      }
      var src = i;
      var idBase = idIdx >= 0 && row[idIdx] !== '' && row[idIdx] != null ? String(row[idIdx]) : String(src + 1);
      if (spec.mode === 'long') {
        var y = toNum(row[headers.indexOf(spec.valueColumn)]);
        var g = levelKey(row[headers.indexOf(spec.groupColumn)]);
        if (!isFinite(y)) {
          missingResponse += 1;
          return;
        }
        if (!g) {
          otherExclusions += 1;
          return;
        }
        cases.push({ id: idBase, sourceIndex: src, a: g, b: '', y: y });
        return;
      }
      spec.columns.forEach(function (col) {
        var yWide = toNum(row[headers.indexOf(col)]);
        if (!isFinite(yWide)) {
          missingResponse += 1;
          return;
        }
        cases.push({
          id: idBase + ' · ' + col,
          sourceIndex: src,
          a: col,
          b: '',
          y: yWide
        });
      });
    });
    return {
      cases: cases,
      missingResponse: missingResponse,
      otherExclusions: otherExclusions,
      rawAvailable: true,
      idColumn: idIdx >= 0 ? headers[idIdx] : null
    };
  }

  function summaryFromExplore(bundle) {
    var e = (bundle && bundle.explore) || {};
    var s = (bundle && bundle.setup) || {};
    var desc = (bundle && bundle.results && bundle.results.omnibus && bundle.results.omnibus.groupDescriptives) ||
      (bundle && bundle.groupDescriptives) || [];
    if (desc.length) {
      return desc.map(function (g) {
        return summaryGroup(g.name || g.level || 'Group', g.n, g.mean, g.sd, g.median);
      });
    }
    if (isFinite(toNum(e.n1)) || isFinite(toNum(e.mean1))) {
      return [
        summaryGroup(s.groupA || 'Group A', e.n1, e.mean1, e.sd1, e.med1),
        summaryGroup(s.groupB || 'Group B', e.n2, e.mean2, e.sd2, e.med2)
      ];
    }
    return [];
  }

  function summaryGroup(label, n, mean, sd, median) {
    n = toNum(n);
    mean = toNum(mean);
    sd = toNum(sd);
    median = toNum(median);
    var se = n >= 2 && isFinite(sd) ? sd / Math.sqrt(n) : NaN;
    var t = n >= 2 ? shared.tCritTwoSided(n - 1, 0.95) : NaN;
    return {
      key: 'a:' + label,
      label: label,
      cases: [],
      summary: {
        n: isFinite(n) ? n : 0,
        mean: mean,
        sd: sd,
        se: se,
        ciLow: isFinite(t) && isFinite(se) ? mean - t * se : NaN,
        ciHigh: isFinite(t) && isFinite(se) ? mean + t * se : NaN,
        median: median,
        q1: NaN, q3: NaN, iqr: NaN, min: NaN, max: NaN, range: NaN,
        variance: isFinite(sd) ? sd * sd : NaN,
        skewness: NaN, kurtosis: NaN, whiskerLow: NaN, whiskerHigh: NaN
      }
    };
  }

  function summaryGroupsFromBundle(bundle) {
    return summaryFromExplore(bundle);
  }

  function summaryAllFromBundle(bundle) {
    var groups = summaryFromExplore(bundle);
    var n = 0;
    var sum = 0;
    groups.forEach(function (g) {
      if (g.summary && isFinite(g.summary.n) && isFinite(g.summary.mean)) {
        n += g.summary.n;
        sum += g.summary.mean * g.summary.n;
      }
    });
    if (!n) return shared.describe([]);
    return {
      n: n,
      mean: sum / n,
      sd: NaN, se: NaN, ciLow: NaN, ciHigh: NaN, median: NaN,
      q1: NaN, q3: NaN, iqr: NaN, min: NaN, max: NaN, range: NaN,
      variance: NaN, skewness: NaN, kurtosis: NaN, whiskerLow: NaN, whiskerHigh: NaN
    };
  }

  function scopesFor() {
    return [
      { id: 'groups', label: 'Groups', kind: 'factor', factor: 'a', name: 'Groups' },
      { id: 'overall', label: 'Overall', kind: 'overall' }
    ];
  }

  function defaultScopeId() {
    return 'groups';
  }

  function groupCases(cases, scope, bundle) {
    return shared.groupCases(cases, scope && scope.kind === 'overall' ? scope : { kind: 'factor', factor: 'a' }, bundle);
  }

  function createWorkspace(host) {
    host = host || {};
    return shared.createWorkspace({
      rootId: host.rootId || 'indepDescWorkspace',
      tabId: host.tabId || 'tab-explore',
      getBundle: host.getBundle,
      getPack: function () {
        var bundle = host.getBundle ? host.getBundle() : null;
        return collectCases({
          analysisRows: host.getAnalysisRows ? host.getAnalysisRows() : null,
          rangeData: host.getRangeData ? host.getRangeData() : null,
          setup: (bundle && bundle.setup) || {},
          bundle: bundle
        });
      },
      scopesFor: scopesFor,
      defaultScopeId: defaultScopeId,
      groupCases: groupCases,
      escapeHtml: host.escapeHtml,
      verifiedUnit: host.verifiedUnit,
      responseLabel: host.responseLabel || function () {
        var bundle = host.getBundle ? host.getBundle() : null;
        var s = (bundle && bundle.setup) || {};
        return s.valueColumn || 'Score';
      },
      factorLabel: host.factorLabel,
      decimalPlaces: host.decimalPlaces,
      meanNote: 'Each group uses its own included observations.',
      contextText: function (bundle, pack) {
        var s = (bundle && bundle.setup) || {};
        var response = s.valueColumn || (Array.isArray(s.selectedColumns) ? s.selectedColumns.join(' · ') : '') || 'Score';
        var n = pack && pack.cases ? pack.cases.length : ((pack.summaryAll && pack.summaryAll.n) || 0);
        return response + ' · Groups · N = ' + n;
      }
    });
  }

  return {
    collectCases: collectCases,
    scopesFor: scopesFor,
    defaultScopeId: defaultScopeId,
    groupCases: groupCases,
    createWorkspace: createWorkspace
  };
});
