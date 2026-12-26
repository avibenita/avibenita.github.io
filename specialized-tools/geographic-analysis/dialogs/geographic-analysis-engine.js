/**
 * Geographic Analysis matching and record summaries.
 * US states and world countries join on the Highcharts hc-key from the
 * TopoJSON properties. Names and supported codes resolve to that key.
 * Matching never fuzzy-matches and never sends worksheet values to a geocoder.
 * Count uses every matched row. Sum, mean, and median use finite numeric
 * observations, including zeros. Median averages the middle pair for even n.
 * Display rounding happens after the calculation.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.StatisticoGeographicAnalysis = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var PRESETS = {
    us: {
      id: 'us',
      label: 'US states',
      geography: 'state',
      geometryUrl: '../../map-charts/dialogs/mapdata/us-all.topo.json',
      sourceUrl: 'https://code.highcharts.com/mapdata/countries/us/us-all.topo.json',
      joinBy: ['hc-key', 'areaKey']
    },
    world: {
      id: 'world',
      label: 'World countries',
      geography: 'country',
      geometryUrl: '../../map-charts/dialogs/mapdata/world.topo.json',
      sourceUrl: 'https://code.highcharts.com/mapdata/custom/world.topo.json',
      joinBy: ['hc-key', 'areaKey']
    }
  };

  var CURATED = {
    us: {
      'washington dc': 'us-dc',
      'washington d.c.': 'us-dc',
      'd.c.': 'us-dc'
    },
    world: {
      usa: 'us',
      'u.s.': 'us',
      'u.s.a.': 'us',
      'united states': 'us',
      uk: 'gb',
      'great britain': 'gb',
      czechia: 'cz'
    }
  };

  var STATISTICS = [
    { id: 'count', label: 'Record count' },
    { id: 'sum', label: 'Sum' },
    { id: 'mean', label: 'Mean' },
    { id: 'median', label: 'Median' }
  ];

  function normalizeKey(value) {
    return String(value == null ? '' : value).trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function originalText(value) {
    if (value == null) return '';
    if (typeof value === 'object') {
      if (value.message) return String(value.message);
      if (value.error) return String(value.error);
      return '';
    }
    return String(value);
  }

  function headerRowNumber(address) {
    var local = String(address || '');
    var bang = local.lastIndexOf('!');
    if (bang >= 0) local = local.slice(bang + 1);
    var match = local.match(/\$?[A-Z]+\$?(\d+)/i);
    return match ? Number(match[1]) : 1;
  }

  function usableCode(value) {
    var key = normalizeKey(value);
    if (!key || key === '-99') return '';
    return key;
  }

  function catalogFromTopology(topology, presetId) {
    var preset = PRESETS[presetId];
    var geometries = topology && topology.objects && topology.objects.default && topology.objects.default.geometries;
    if (!preset || !Array.isArray(geometries)) {
      return { ok: false, message: 'The map file does not have the expected region ids.' };
    }
    var features = [];
    geometries.forEach(function (geometry) {
      var props = geometry && geometry.properties;
      if (!props || !props.name || !props['hc-key']) return;
      if (presetId === 'us' && props.type && props.type !== 'State' && props.type !== 'Federal District') return;
      features.push({
        id: String(props['hc-key']),
        name: String(props.name),
        iso2: usableCode(props['iso-a2']),
        iso3: usableCode(props['iso-a3']),
        hc: usableCode(props['hc-a2']),
        postal: usableCode(props['postal-code'])
      });
    });
    if (!features.length) {
      return { ok: false, message: 'The map file does not list any regions.' };
    }
    var iso2Owner = {};
    features.forEach(function (feature) {
      if (feature.iso2 && !iso2Owner[feature.iso2]) iso2Owner[feature.iso2] = feature.id;
    });
    var owner = {};
    function claim(code, id) {
      if (!code) return;
      if (!owner[code]) owner[code] = [];
      if (owner[code].indexOf(id) < 0) owner[code].push(id);
    }
    features.forEach(function (feature) {
      claim(usableCode(feature.name), feature.id);
      claim(usableCode(feature.id), feature.id);
      if (presetId === 'us') {
        claim(feature.postal, feature.id);
        claim(feature.hc, feature.id);
        return;
      }
      claim(feature.iso2, feature.id);
      claim(feature.iso3, feature.id);
      if (feature.hc && !(iso2Owner[feature.hc] && iso2Owner[feature.hc] !== feature.id)) {
        claim(feature.hc, feature.id);
      }
    });
    var curated = CURATED[presetId] || {};
    Object.keys(curated).forEach(function (alias) {
      var id = curated[alias];
      var exists = features.some(function (feature) { return feature.id === id; });
      if (exists) claim(usableCode(alias), id);
    });
    var ambiguous = {};
    Object.keys(owner).forEach(function (code) {
      if (owner[code].length > 1) ambiguous[code] = owner[code].slice();
    });
    var byId = {};
    features.forEach(function (feature) { byId[feature.id] = feature; });
    return {
      ok: true,
      presetId: presetId,
      copyright: topology.copyright || '',
      copyrightShort: topology.copyrightShort || '',
      copyrightUrl: topology.copyrightUrl || '',
      features: features,
      byId: byId,
      owner: owner,
      ambiguous: ambiguous,
      joinBy: preset.joinBy.slice()
    };
  }

  function matchToken(catalog, text) {
    var raw = originalText(text);
    var key = normalizeKey(raw);
    if (!key) return { status: 'blank', reason: 'Geography is blank', raw: raw };
    if (!catalog || !catalog.ok) return { status: 'unknown', reason: 'No matching area', raw: raw };
    if (catalog.ambiguous[key]) {
      return {
        status: 'ambiguous',
        reason: 'Ambiguous name',
        raw: raw,
        candidates: catalog.ambiguous[key].slice()
      };
    }
    var ids = catalog.owner[key];
    if (!ids || ids.length !== 1) return { status: 'unknown', reason: 'No matching area', raw: raw };
    var feature = catalog.byId[ids[0]];
    return {
      status: 'matched',
      id: feature.id,
      name: feature.name,
      reason: '',
      raw: raw,
      byCode: normalizeKey(feature.name) !== key
    };
  }

  function parseNumeric(value) {
    if (value == null || value === '') return { ok: false, missing: true };
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) return { ok: false, missing: true };
      return { ok: true, value: value };
    }
    if (typeof value === 'boolean') return { ok: false, missing: true };
    var text = String(value).trim();
    if (!text) return { ok: false, missing: true };
    if (!/^-?\d+(\.\d+)?$/.test(text) && !/^-?\.\d+$/.test(text)) {
      return { ok: false, missing: true };
    }
    var number = Number(text);
    if (!Number.isFinite(number)) return { ok: false, missing: true };
    return { ok: true, value: number };
  }

  function median(values) {
    if (!values || !values.length) return null;
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    var n = sorted.length;
    return (sorted[Math.floor(n / 2)] + sorted[Math.floor((n - 1) / 2)]) / 2;
  }

  function mean(values) {
    if (!values || !values.length) return null;
    var sum = 0;
    for (var i = 0; i < values.length; i += 1) sum += values[i];
    return sum / values.length;
  }

  function sum(values) {
    if (!values || !values.length) return null;
    var total = 0;
    for (var i = 0; i < values.length; i += 1) total += values[i];
    return total;
  }

  function formatMatchPercent(matched, total) {
    var points = total ? (matched / total) * 100 : 0;
    var formatter = typeof globalThis !== 'undefined' ? globalThis.StatisticoNumberFormat : null;
    if (formatter && typeof formatter.formatPercent === 'function') {
      return formatter.formatPercent({ value: points, unit: 'percent' });
    }
    var rounded = Math.round(points * 10) / 10;
    var text = rounded.toFixed(1);
    if (text === '-0.0') text = '0.0';
    return text + '%';
  }

  function correctionScope(address, layerId) {
    return String(address || '') + '|' + String(layerId || '');
  }

  function lookupCorrection(corrections, address, layerId, raw) {
    if (!corrections) return null;
    var scope = corrections[correctionScope(address, layerId)];
    if (!scope) return null;
    return scope[normalizeKey(raw)] || null;
  }

  function applyCorrection(match, correction, catalog) {
    if (!correction) return match;
    if (correction.action === 'exclude') {
      return {
        status: 'excluded',
        reason: 'Excluded in review',
        raw: match.raw,
        previous: match.status
      };
    }
    if (correction.action === 'map' && correction.areaKey && catalog && catalog.byId[correction.areaKey]) {
      var feature = catalog.byId[correction.areaKey];
      return {
        status: 'matched',
        id: feature.id,
        name: feature.name,
        reason: '',
        raw: match.raw,
        corrected: true,
        byCode: false
      };
    }
    return match;
  }

  function columnIndex(headers, name) {
    if (name == null || name === '') return -1;
    var wanted = String(name);
    for (var i = 0; i < headers.length; i += 1) {
      if (String(headers[i]) === wanted) return i;
    }
    return -1;
  }

  function scoreColumn(rows, column, catalog) {
    var matchedRows = 0;
    var distinct = {};
    var nonblank = 0;
    rows.forEach(function (row) {
      var text = originalText(row && row[column]);
      if (!normalizeKey(text)) return;
      nonblank += 1;
      var match = matchToken(catalog, text);
      if (match.status === 'matched') {
        matchedRows += 1;
        distinct[match.id] = true;
      }
    });
    return {
      matchedRows: matchedRows,
      distinctLabels: Object.keys(distinct).length,
      nonblank: nonblank
    };
  }

  function suggestRoles(table, catalogs) {
    var headers = (table && table.headers) || [];
    var rows = (table && table.rows) || [];
    var scores = [];
    Object.keys(PRESETS).forEach(function (layerId) {
      var catalog = catalogs && catalogs[layerId];
      if (!catalog || !catalog.ok) return;
      headers.forEach(function (header, column) {
        var score = scoreColumn(rows, column, catalog);
        scores.push({
          layerId: layerId,
          geography: String(header),
          column: column,
          matchedRows: score.matchedRows,
          distinctLabels: score.distinctLabels,
          nonblank: score.nonblank
        });
      });
    });
    scores.sort(function (a, b) {
      if (b.matchedRows !== a.matchedRows) return b.matchedRows - a.matchedRows;
      if (b.distinctLabels !== a.distinctLabels) return b.distinctLabels - a.distinctLabels;
      return a.column - b.column;
    });
    var usable = scores.filter(function (score) { return score.matchedRows > 0; });
    if (!usable.length) {
      return { ok: false, ambiguous: true, reason: 'No column matches a verified map layer.', scores: scores };
    }
    var best = usable[0];
    var ties = usable.filter(function (score) {
      return score.matchedRows === best.matchedRows && score.distinctLabels === best.distinctLabels;
    });
    var layers = {};
    var columns = {};
    ties.forEach(function (score) {
      layers[score.layerId] = true;
      columns[score.geography] = true;
    });
    var ambiguous = Object.keys(layers).length > 1 || Object.keys(columns).length > 1;
    return {
      ok: !ambiguous,
      ambiguous: ambiguous,
      layerId: ambiguous ? '' : best.layerId,
      geography: ambiguous ? '' : best.geography,
      matchedRows: best.matchedRows,
      distinctLabels: best.distinctLabels,
      scores: scores,
      ties: ties
    };
  }

  function numericColumns(table, geography) {
    var headers = (table && table.headers) || [];
    var rows = (table && table.rows) || [];
    return headers.filter(function (header, column) {
      if (String(header) === String(geography || '')) return false;
      var finite = 0;
      rows.forEach(function (row) {
        if (parseNumeric(row && row[column]).ok) finite += 1;
      });
      return finite > 0;
    }).map(String);
  }

  function groupColumns(table, geography, measure) {
    var headers = (table && table.headers) || [];
    var rows = (table && table.rows) || [];
    return headers.filter(function (header, column) {
      var name = String(header);
      if (name === String(geography || '') || name === String(measure || '')) return false;
      var labels = 0;
      var numeric = 0;
      rows.forEach(function (row) {
        var text = originalText(row && row[column]).trim();
        if (!text) return;
        labels += 1;
        if (parseNumeric(row[column]).ok) numeric += 1;
      });
      return labels > 0 && numeric < labels;
    }).map(String);
  }

  function matchRows(table, assignment, catalog, corrections) {
    var headers = (table && table.headers) || [];
    var rows = (table && table.rows) || [];
    var geoIndex = columnIndex(headers, assignment && assignment.geography);
    var measureIndex = columnIndex(headers, assignment && assignment.measure);
    var groupIndex = columnIndex(headers, assignment && assignment.group);
    var start = headerRowNumber(table && table.address) + 1;
    var records = [];
    var counts = { matched: 0, blank: 0, unknown: 0, ambiguous: 0, excluded: 0 };
    var areas = {};
    rows.forEach(function (row, index) {
      var raw = geoIndex >= 0 ? originalText(row && row[geoIndex]) : '';
      var match = matchToken(catalog, raw);
      var correction = lookupCorrection(corrections, table && table.address, assignment && assignment.layerId, raw);
      match = applyCorrection(match, correction, catalog);
      if (match.status === 'matched') {
        counts.matched += 1;
        areas[match.id] = true;
      } else if (counts[match.status] != null) {
        counts[match.status] += 1;
      }
      var numeric = measureIndex >= 0 ? parseNumeric(row && row[measureIndex]) : { ok: false, missing: true };
      records.push({
        sourceRow: start + index,
        index: index,
        raw: raw,
        match: match,
        value: numeric.ok ? numeric.value : null,
        valueMissing: !numeric.ok,
        group: groupIndex >= 0 ? originalText(row && row[groupIndex]) : '',
        cells: (row || []).slice()
      });
    });
    return {
      records: records,
      counts: counts,
      areaCount: Object.keys(areas).length,
      total: rows.length
    };
  }

  function reviewItems(matched) {
    var groups = {};
    (matched.records || []).forEach(function (record) {
      var status = record.match.status;
      if (status === 'matched') return;
      var key = status + '|' + normalizeKey(record.raw);
      if (!groups[key]) {
        groups[key] = {
          status: status,
          raw: record.raw,
          key: normalizeKey(record.raw),
          frequency: 0,
          sourceRows: [],
          candidates: record.match.candidates || []
        };
      }
      groups[key].frequency += 1;
      groups[key].sourceRows.push(record.sourceRow);
    });
    return Object.keys(groups).map(function (key) { return groups[key]; }).sort(function (a, b) {
      if (a.status !== b.status) return a.status < b.status ? -1 : 1;
      return a.raw < b.raw ? -1 : 1;
    });
  }

  function unmatchedCount(counts) {
    return (counts.blank || 0) + (counts.unknown || 0) + (counts.ambiguous || 0);
  }

  function canRun(table, assignment, catalog, corrections) {
    if (!table || !table.headers || !table.headers.length) {
      return { ok: false, reason: 'Load a worksheet range first.' };
    }
    if (!assignment || !assignment.layerId || !PRESETS[assignment.layerId]) {
      return { ok: false, reason: 'Choose a map layer.' };
    }
    if (!catalog || !catalog.ok) {
      return { ok: false, reason: 'The map layer is not loaded.' };
    }
    if (!assignment.geography || columnIndex(table.headers, assignment.geography) < 0) {
      return { ok: false, reason: 'Choose a Geography column.' };
    }
    var statistic = assignment.statistic || 'count';
    if (statistic !== 'count') {
      if (!assignment.measure || columnIndex(table.headers, assignment.measure) < 0) {
        return { ok: false, reason: 'Sum, Mean, and Median need a numeric column.' };
      }
    }
    var matched = matchRows(table, assignment, catalog, corrections);
    if (!matched.counts.matched) {
      return { ok: false, reason: 'No rows match this map layer.', matched: matched };
    }
    if (matched.counts.ambiguous) {
      return { ok: false, reason: 'Ambiguous geography values need review.', matched: matched };
    }
    if (unmatchedCount(matched.counts) && !assignment.acknowledged) {
      return { ok: false, reason: 'Acknowledge excluded rows before running.', matched: matched };
    }
    return { ok: true, reason: '', matched: matched };
  }

  function freeze(value) {
    if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
    Object.keys(value).forEach(function (key) { freeze(value[key]); });
    return Object.freeze(value);
  }

  function buildSnapshot(table, assignment, catalog, corrections) {
    var gate = canRun(table, assignment, catalog, corrections);
    if (!gate.ok) return { ok: false, reason: gate.reason, matched: gate.matched || null };
    var matched = gate.matched;
    var snapshot = {
      ok: true,
      address: table.address || '',
      headers: (table.headers || []).slice(),
      layerId: assignment.layerId,
      geography: assignment.geography,
      statistic: assignment.statistic || 'count',
      measure: assignment.measure || '',
      group: assignment.group || '',
      acknowledged: !!assignment.acknowledged,
      joinBy: (catalog.joinBy || PRESETS[assignment.layerId].joinBy).slice(),
      features: catalog.features.map(function (feature) {
        return { id: feature.id, name: feature.name };
      }),
      records: matched.records,
      counts: matched.counts,
      areaCount: matched.areaCount,
      total: matched.total,
      exclusions: reviewItems(matched).filter(function (item) { return item.status !== 'matched'; }),
      copyright: catalog.copyright || '',
      copyrightShort: catalog.copyrightShort || '',
      copyrightUrl: catalog.copyrightUrl || ''
    };
    return freeze(snapshot);
  }

  function recordsInView(snapshot, options) {
    var opts = options || {};
    var rows = snapshot.records || [];
    if (opts.onlySourceRows && opts.onlySourceRows.length) {
      var wanted = {};
      opts.onlySourceRows.forEach(function (row) { wanted[row] = true; });
      rows = rows.filter(function (record) { return wanted[record.sourceRow]; });
    }
    var group = opts.group;
    if (group && group !== 'All') {
      rows = rows.filter(function (record) { return record.group === group; });
    }
    return rows;
  }

  function areaSummary(records, statistic) {
    var values = [];
    var missing = 0;
    records.forEach(function (record) {
      if (record.valueMissing || record.value == null || !Number.isFinite(record.value)) missing += 1;
      else values.push(record.value);
    });
    var count = records.length;
    var validN = values.length;
    var total = sum(values);
    var avg = mean(values);
    var mid = median(values);
    var value = null;
    if (statistic === 'count') value = count;
    else if (statistic === 'sum') value = total;
    else if (statistic === 'mean') value = avg;
    else if (statistic === 'median') value = mid;
    var status = 'value';
    if (!count) status = 'absent';
    else if (statistic !== 'count' && value == null) status = 'missing';
    else if (value === 0) status = 'zero';
    return {
      count: count,
      validN: validN,
      missing: missing,
      sum: total,
      mean: avg,
      median: mid,
      value: value,
      status: status
    };
  }

  function scaleFor(values) {
    var finite = values.filter(function (value) { return value != null && Number.isFinite(value); });
    if (!finite.length) return { kind: 'empty', min: null, max: null };
    var min = finite[0];
    var max = finite[0];
    finite.forEach(function (value) {
      if (value < min) min = value;
      if (value > max) max = value;
    });
    if (min === max) return { kind: 'constant', min: min, max: max };
    if (min < 0 && max > 0) {
      var bound = Math.max(Math.abs(min), Math.abs(max));
      return { kind: 'diverging', min: -bound, max: bound };
    }
    return { kind: 'sequential', min: min < 0 ? min : 0, max: max };
  }

  function viewModel(snapshot, options) {
    if (!snapshot || !snapshot.ok) return { ok: false, reason: 'No analysis snapshot.' };
    var opts = options || {};
    var statistic = opts.statistic || snapshot.statistic || 'count';
    var rows = recordsInView(snapshot, opts);
    var matched = rows.filter(function (record) { return record.match.status === 'matched'; });
    if (!matched.length) {
      return {
        ok: true,
        empty: true,
        statistic: statistic,
        group: opts.group || 'All',
        areas: [],
        ranking: [],
        matchedRows: 0,
        areaCount: 0,
        scale: { kind: 'empty', min: null, max: null }
      };
    }
    var grouped = {};
    matched.forEach(function (record) {
      var id = record.match.id;
      if (!grouped[id]) grouped[id] = [];
      grouped[id].push(record);
    });
    var areas = snapshot.features.map(function (feature) {
      var records = grouped[feature.id] || [];
      var summary = records.length ? areaSummary(records, statistic) : {
        count: 0,
        validN: 0,
        missing: 0,
        sum: null,
        mean: null,
        median: null,
        value: null,
        status: 'absent'
      };
      return {
        areaKey: feature.id,
        name: feature.name,
        records: records,
        count: summary.count,
        validN: summary.validN,
        missing: summary.missing,
        sum: summary.sum,
        mean: summary.mean,
        median: summary.median,
        value: summary.value,
        status: summary.status
      };
    });
    var ranking = areas.filter(function (area) { return area.status !== 'absent'; }).slice().sort(function (a, b) {
      var av = a.value;
      var bv = b.value;
      if (av == null && bv == null) return a.name < b.name ? -1 : 1;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (bv !== av) return bv - av;
      return a.name < b.name ? -1 : 1;
    });
    var scaleValues = ranking.map(function (area) { return area.value; });
    return {
      ok: true,
      empty: false,
      statistic: statistic,
      group: opts.group || 'All',
      measure: snapshot.measure,
      areas: areas,
      ranking: ranking,
      matchedRows: matched.length,
      areaCount: ranking.length,
      excluded: unmatchedCount(snapshot.counts) + (snapshot.counts.excluded || 0),
      scale: scaleFor(scaleValues),
      joinBy: snapshot.joinBy.slice()
    };
  }

  function seriesPoints(view) {
    return (view.areas || []).map(function (area) {
      var point = {
        areaKey: area.areaKey,
        name: area.name,
        n: area.validN,
        count: area.count,
        status: area.status
      };
      if (area.status === 'absent' || area.status === 'missing') point.value = null;
      else point.value = area.value;
      if (area.status === 'missing') point.colorKey = 'missing';
      return point;
    });
  }

  function demoTable() {
    return {
      source: 'demo',
      address: 'States!A1:B7',
      headers: ['State', 'Value'],
      rows: [
        ['CA', 10],
        ['California', 20],
        ['CA', ''],
        ['OR', 0],
        ['unknown', 50],
        ['', 8]
      ]
    };
  }

  function demoAssignment() {
    return {
      layerId: 'us',
      geography: 'State',
      statistic: 'count',
      measure: 'Value',
      group: '',
      acknowledged: true
    };
  }

  function replyIsCurrent(sent, current) {
    return sent === current;
  }

  function geometryFailure(preset) {
    return {
      ok: false,
      message: 'The ' + ((preset && preset.label) || 'map') + ' boundaries could not be loaded.'
    };
  }

  return {
    PRESETS: PRESETS,
    STATISTICS: STATISTICS,
    CURATED: CURATED,
    normalizeKey: normalizeKey,
    originalText: originalText,
    headerRowNumber: headerRowNumber,
    catalogFromTopology: catalogFromTopology,
    matchToken: matchToken,
    parseNumeric: parseNumeric,
    median: median,
    mean: mean,
    sum: sum,
    formatMatchPercent: formatMatchPercent,
    correctionScope: correctionScope,
    suggestRoles: suggestRoles,
    numericColumns: numericColumns,
    groupColumns: groupColumns,
    matchRows: matchRows,
    reviewItems: reviewItems,
    canRun: canRun,
    buildSnapshot: buildSnapshot,
    viewModel: viewModel,
    seriesPoints: seriesPoints,
    demoTable: demoTable,
    demoAssignment: demoAssignment,
    replyIsCurrent: replyIsCurrent,
    geometryFailure: geometryFailure
  };
});
