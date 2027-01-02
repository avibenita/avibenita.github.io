/**
 * Geographic Analysis matching and record summaries.
 * US states and world countries join on the Highcharts hc-key from the
 * TopoJSON properties. Names and supported codes resolve to that key.
 * Matching never fuzzy-matches and never sends worksheet values to a geocoder.
 * Single-column measures use Sum, N, Mean, Median, Min, or Max of finite
 * numeric observations, including zeros. N counts those valid values.
 * Calculated measures aggregate each referenced field on complete rows,
 * then evaluate a restricted expression once. Median averages the middle
 * pair for even n. Display rounding happens after the calculation.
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
      level: 'admin1',
      geometryUrl: '../map-charts/mapdata/us-all.topo.json',
      sourceUrl: 'https://code.highcharts.com/mapdata/countries/us/us-all.topo.json',
      joinBy: ['hc-key', 'areaKey']
    },
    world: {
      id: 'world',
      label: 'World countries',
      geography: 'country',
      level: 'country',
      geometryUrl: '../map-charts/mapdata/world.topo.json',
      sourceUrl: 'https://code.highcharts.com/mapdata/custom/world.topo.json',
      joinBy: ['hc-key', 'areaKey']
    },
    ca: {
      id: 'ca',
      label: 'Canada provinces and territories',
      geography: 'province',
      level: 'admin1',
      geometryUrl: '../map-charts/mapdata/ca-all.topo.json',
      sourceUrl: 'https://code.highcharts.com/mapdata/countries/ca/ca-all.topo.json',
      joinBy: ['hc-key', 'areaKey']
    },
    il: {
      id: 'il',
      label: 'Israel districts',
      geography: 'district',
      level: 'admin1',
      geometryUrl: '../map-charts/mapdata/il-all.topo.json',
      sourceUrl: 'https://code.highcharts.com/mapdata/countries/il/il-all.topo.json',
      joinBy: ['hc-key', 'areaKey']
    },
    fr: {
      id: 'fr',
      label: 'France regions',
      geography: 'region',
      level: 'admin1',
      geometryUrl: '../map-charts/mapdata/fr-all.topo.json',
      sourceUrl: 'https://code.highcharts.com/mapdata/countries/fr/fr-all.topo.json',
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
    },
    ca: {
      quebec: 'ca-qc',
      'newfoundland': 'ca-nl',
      'colombie britannique': 'ca-bc',
      'territoires du nord-ouest': 'ca-nt',
      'terre-neuve-et-labrador': 'ca-nl',
      'nouveau-brunswick': 'ca-nb',
      'nouvelle-ecosse': 'ca-ns',
      'nouvelle-écosse': 'ca-ns',
      'ile du prince-edouard': 'ca-pe',
      'île du prince-édouard': 'ca-pe',
      'territoire du yukon': 'ca-yt'
    },
    il: {
      'southern district': 'il-hd',
      'central district': 'il-hm',
      'northern district': 'il-hz',
      'tel aviv district': 'il-ta',
      'jerusalem district': 'il-jm',
      'haifa district': 'il-ha'
    },
    fr: {
      'ile-de-france': 'fr-idf',
      'ile de france': 'fr-idf',
      corsica: 'fr-cor',
      brittany: 'fr-bre',
      normandy: 'fr-nor'
    }
  };

  var STATISTICS = [
    { id: 'sum', label: 'Sum' },
    { id: 'n', label: 'N' },
    { id: 'mean', label: 'Mean' },
    { id: 'median', label: 'Median' },
    { id: 'min', label: 'Min' },
    { id: 'max', label: 'Max' }
  ];

  var AGGREGATES = ['sum', 'n', 'mean', 'median', 'min', 'max'];
  var AGGREGATE_LABELS = {
    sum: 'SUM',
    n: 'N',
    mean: 'MEAN',
    median: 'MEDIAN',
    min: 'MIN',
    max: 'MAX'
  };

  function normalizeKey(value) {
    var text = String(value == null ? '' : value);
    if (typeof text.normalize === 'function') text = text.normalize('NFC');
    return text.replace(/[\u00A0\u1680\u2000-\u200B\u202F\u205F\u3000\uFEFF]/g, ' ').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function isExcelError(value) {
    if (value && typeof value === 'object') {
      if (value.error || value.type === 'Error') return true;
    }
    var text = String(value == null ? '' : value).trim().toUpperCase();
    return /^#(N\/A|VALUE!|REF!|DIV\/0!|NAME\?|NULL!|NUM!|GETTING_DATA|SPILL!|CALC!|FIELD!|BLOCKED!|UNKNOWN!|CONNECT!)$/.test(text);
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

  function identifierText(raw, displayed) {
    if (isExcelError(raw) || isExcelError(displayed)) {
      return { text: originalText(displayed || raw), error: true };
    }
    var shown = displayed == null ? '' : String(displayed);
    if (shown !== '') return { text: shown, error: false };
    if (typeof raw === 'number' && Number.isFinite(raw)) return { text: String(raw), error: false };
    return { text: originalText(raw), error: false };
  }

  function geographyValue(table, rowIndex, column) {
    var row = table && table.rows && table.rows[rowIndex];
    var shown = table && table.texts && table.texts[rowIndex];
    return identifierText(row && row[column], shown && shown[column]);
  }

  function cellAddress(table, rowIndex, column) {
    var letter = columnLetter(table && table.address, column);
    var rowNumber = headerRowNumber(table && table.address) + 1 + rowIndex;
    var sheet = '';
    var address = String((table && table.address) || '');
    var bang = address.lastIndexOf('!');
    if (bang >= 0) sheet = address.slice(0, bang) + '!';
    return sheet + letter + rowNumber;
  }

  function geographyFingerprint(table, assignment) {
    var column = assignedIndex(table, assignment, 'geography', 'geographyIndex');
    var rows = (table && table.rows) || [];
    return rows.map(function (row, index) {
      var ident = geographyValue(table, index, column);
      return cellAddress(table, index, column) + '=' + ident.text;
    }).join('|');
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

  function catalogFromIndex(index, presetId) {
    var layer = index && index.layers && index.layers[presetId];
    if (!layer || !Array.isArray(layer.features)) {
      return { ok: false, message: 'The map index does not list this layer.' };
    }
    return catalogFromTopology({
      title: layer.title,
      version: layer.version,
      copyright: layer.copyright,
      copyrightShort: layer.copyrightShort,
      copyrightUrl: layer.copyrightUrl,
      objects: {
        default: {
          geometries: layer.features.map(function (feature) {
            return {
              properties: {
                name: feature.name,
                'hc-key': feature.id,
                'iso-a2': feature.iso2,
                'iso-a3': feature.iso3,
                'hc-a2': feature.hc,
                'postal-code': feature.postal,
                hasc: feature.hasc,
                iso_3166_2: feature.iso3166,
                type: presetId === 'us' ? 'State' : feature.type
              }
            };
          })
        }
      }
    }, presetId);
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
      var featureName = props && (props.name || props['woe-name']);
      if (!props || !featureName || !props['hc-key']) return;
      if (presetId === 'us' && props.type && props.type !== 'State' && props.type !== 'Federal District') return;
      features.push({
        id: String(props['hc-key']),
        name: String(featureName),
        iso2: usableCode(props['iso-a2']),
        iso3: usableCode(props['iso-a3']),
        hc: usableCode(props['hc-a2']),
        postal: usableCode(props['postal-code']),
        hasc: usableCode(props.hasc === '-99' ? '' : props.hasc),
        iso3166: usableCode(props.iso_3166_2),
        type: props.type || ''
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
      if (presetId === 'us' || presetId === 'ca' || presetId === 'il' || presetId === 'fr') {
        claim(feature.postal, feature.id);
        claim(feature.hc, feature.id);
        claim(feature.hasc, feature.id);
        claim(feature.iso3166, feature.id);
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
      title: topology.title || preset.label,
      version: topology.version || '',
      lookupVersion: presetId + ':' + (topology.version || 'unknown'),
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
    var ident = identifierText(text, null);
    var raw = ident.text;
    var key = normalizeKey(raw);
    if (ident.error || isExcelError(text)) return { status: 'unknown', reason: 'Geography cell has an error', raw: raw };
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

  function minValue(values) {
    if (!values || !values.length) return null;
    var lowest = values[0];
    for (var i = 1; i < values.length; i += 1) {
      if (values[i] < lowest) lowest = values[i];
    }
    return lowest;
  }

  function maxValue(values) {
    if (!values || !values.length) return null;
    var highest = values[0];
    for (var i = 1; i < values.length; i += 1) {
      if (values[i] > highest) highest = values[i];
    }
    return highest;
  }

  function aggregateValues(values, statistic) {
    if (statistic === 'n') return values ? values.length : 0;
    if (!values || !values.length) return null;
    if (statistic === 'sum') return sum(values);
    if (statistic === 'mean') return mean(values);
    if (statistic === 'median') return median(values);
    if (statistic === 'min') return minValue(values);
    if (statistic === 'max') return maxValue(values);
    return null;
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

  function assignedIndex(table, assignment, nameKey, indexKey) {
    var headers = (table && table.headers) || [];
    var index = assignment && assignment[indexKey];
    if (index != null && index !== '' && Number(index) >= 0 && Number(index) < headers.length) {
      return Number(index);
    }
    return columnIndex(headers, assignment && assignment[nameKey]);
  }

  function columnLetter(address, index) {
    var local = String(address || '');
    var bang = local.lastIndexOf('!');
    if (bang >= 0) local = local.slice(bang + 1);
    var match = local.match(/\$?([A-Za-z]+)/);
    var start = (match ? match[1] : 'A').toUpperCase();
    var number = 0;
    for (var i = 0; i < start.length; i += 1) number = number * 26 + (start.charCodeAt(i) - 64);
    number += Number(index) || 0;
    var letters = '';
    while (number > 0) {
      var rem = (number - 1) % 26;
      letters = String.fromCharCode(65 + rem) + letters;
      number = Math.floor((number - 1) / 26);
    }
    return letters || 'A';
  }

  function columnId(index) {
    return 'c' + index;
  }

  function columnIndexFromId(id) {
    var match = /^c(\d+)$/.exec(String(id || ''));
    return match ? Number(match[1]) : -1;
  }

  function headerId(headers, name) {
    var index = columnIndex(headers, name);
    return index < 0 ? '' : columnId(index);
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

  function columnFiniteCount(table, column) {
    var rows = (table && table.rows) || [];
    var finite = 0;
    rows.forEach(function (row) {
      if (parseNumeric(row && row[column]).ok) finite += 1;
    });
    return finite;
  }

  function numericColumns(table, geography, geographyIndex) {
    var headers = (table && table.headers) || [];
    var blocked = geographyIndex != null && geographyIndex !== '' ? Number(geographyIndex) : columnIndex(headers, geography);
    return headers.filter(function (header, column) {
      if (column === blocked) return false;
      return columnFiniteCount(table, column) > 0;
    }).map(String);
  }

  function scoreSelectedGeography(table, column, catalogs) {
    var rows = (table && table.rows) || [];
    var layers = [];
    Object.keys(PRESETS).forEach(function (layerId) {
      var catalog = catalogs && catalogs[layerId];
      if (!catalog || !catalog.ok) return;
      var matchedRows = 0;
      var areas = {};
      var samples = [];
      rows.forEach(function (_, index) {
        var ident = geographyValue(table, index, column);
        var raw = ident.text;
        var match = ident.error
          ? { status: 'unknown' }
          : matchToken(catalog, raw);
        if (match.status === 'matched') {
          matchedRows += 1;
          areas[match.id] = match.name;
          if (samples.length < 3 && samples.indexOf(raw + ' → ' + match.name) < 0) {
            samples.push(raw + ' → ' + match.name);
          }
        }
      });
      layers.push({
        layerId: layerId,
        label: PRESETS[layerId].label,
        matchedRows: matchedRows,
        areaCount: Object.keys(areas).length,
        complete: rows.length > 0 && matchedRows === rows.length,
        samples: samples
      });
    });
    var complete = layers.filter(function (layer) { return layer.complete; });
    var partial = layers.filter(function (layer) { return layer.matchedRows > 0; });
    var labels = distinctGeographyLabels(table, column).filter(function (label) {
      return label.key && !label.error;
    });
    var codeOnly = labels.length > 0 && labels.every(function (label) {
      return label.key.length <= 3 && !/[a-z]{4,}/.test(label.key);
    });
    var countryOnly = 0;
    var adminOnly = 0;
    labels.forEach(function (label) {
      var countryHit = false;
      var adminHit = false;
      Object.keys(PRESETS).forEach(function (id) {
        if (!catalogs[id] || matchToken(catalogs[id], label.text).status !== 'matched') return;
        if (PRESETS[id].level === 'country') countryHit = true;
        else adminHit = true;
      });
      if (countryHit && !adminHit) countryOnly += 1;
      if (adminHit && !countryHit) adminOnly += 1;
    });
    var mixedLevels = countryOnly > 0 && adminOnly > 0;
    if (!partial.length) {
      return { ok: false, ambiguous: false, none: true, needsConfirm: false, codeOnly: codeOnly, mixedLevels: mixedLevels, layerId: '', layers: layers, best: null, labels: labels, alternatives: [] };
    }
    partial.sort(function (a, b) {
      if (b.matchedRows !== a.matchedRows) return b.matchedRows - a.matchedRows;
      return b.areaCount - a.areaCount;
    });
    var best = partial[0];
    var tied = partial.filter(function (layer) {
      return layer.matchedRows === best.matchedRows && layer.areaCount === best.areaCount;
    });
    if (tied.length > 1) {
      return { ok: false, ambiguous: true, needsConfirm: true, codeOnly: codeOnly, mixedLevels: mixedLevels, layerId: '', layers: tied, best: null, labels: labels, alternatives: tied };
    }
    return {
      ok: !!best.complete,
      ambiguous: false,
      partial: !best.complete,
      needsConfirm: false,
      codeOnly: codeOnly,
      mixedLevels: mixedLevels,
      layerId: best.layerId,
      layers: layers,
      best: best,
      labels: labels,
      alternatives: []
    };
  }

  function headerGeographyHint(header) {
    var key = normalizeKey(header);
    if (!key) return '';
    if (/\b(country|countries|nation|nations)\b/.test(key)) return 'country';
    if (/\b(state|states|province|provinces|district|districts|territory|territories)\b/.test(key)) return 'admin1';
    return '';
  }

  function columnLooksLikeMeasure(table, column) {
    var rows = (table && table.rows) || [];
    var numeric = 0;
    var text = 0;
    rows.forEach(function (row) {
      var value = row && row[column];
      if (value == null || value === '') return;
      if (parseNumeric(value).ok) numeric += 1;
      else text += 1;
    });
    return numeric > 0 && text === 0;
  }

  function uniqueMatchRate(table, column, catalog) {
    var labels = distinctGeographyLabels(table, column).filter(function (label) {
      return label.key && !label.error;
    });
    if (!labels.length) return 0;
    var matched = 0;
    labels.forEach(function (label) {
      if (matchToken(catalog, label.text).status === 'matched') matched += 1;
    });
    return matched / labels.length;
  }

  function identifierFormatBonus(table, column) {
    var labels = distinctGeographyLabels(table, column).filter(function (label) {
      return label.key && !label.error;
    });
    if (!labels.length) return 0;
    var codes = 0;
    var names = 0;
    labels.forEach(function (label) {
      if (label.key.length <= 3 && !/[a-z]{4,}/.test(label.key)) codes += 1;
      else names += 1;
    });
    if (codes === labels.length || names === labels.length) return 12;
    return 4;
  }

  function matchedSamples(table, column, catalog) {
    var preferred = ['fo', 'um'];
    var found = [];
    var seen = {};
    (table && table.rows || []).forEach(function (_, index) {
      var ident = geographyValue(table, index, column);
      if (ident.error) return;
      var raw = ident.text;
      var key = normalizeKey(raw);
      if (!key || seen[key]) return;
      var match = matchToken(catalog, raw);
      if (match.status !== 'matched') return;
      seen[key] = true;
      found.push({ raw: raw, name: match.name, key: key });
    });
    found.sort(function (a, b) {
      var ai = preferred.indexOf(a.key);
      var bi = preferred.indexOf(b.key);
      if (ai >= 0 && bi < 0) return -1;
      if (bi >= 0 && ai < 0) return 1;
      if (ai >= 0 && bi >= 0) return ai - bi;
      return 0;
    });
    return found.slice(0, 4).map(function (item) {
      return item.raw + ' → ' + item.name;
    });
  }

  function detectGeography(table, catalogs) {
    var headers = (table && table.headers) || [];
    var candidates = [];
    headers.forEach(function (header, column) {
      var hint = headerGeographyHint(header);
      var measureLike = columnLooksLikeMeasure(table, column);
      Object.keys(PRESETS).forEach(function (layerId) {
        var catalog = catalogs && catalogs[layerId];
        if (!catalog || !catalog.ok) return;
        var score = scoreColumn((table && table.rows) || [], column, catalog);
        if (!score.matchedRows) return;
        var uniqueRate = uniqueMatchRate(table, column, catalog);
        var points = score.matchedRows * 10 + score.distinctLabels * 4 + uniqueRate * 40 + identifierFormatBonus(table, column);
        if (hint && PRESETS[layerId].level === hint) points += 50;
        if (hint && PRESETS[layerId].level !== hint) points -= 25;
        if (measureLike && !hint) points -= 120;
        if (uniqueRate < 0.5) points -= 40;
        if (score.distinctLabels <= 1 && score.matchedRows < 3 && !hint) points -= 20;
        var shortCodes = distinctGeographyLabels(table, column).filter(function (label) {
          return label.key && !label.error && label.key.length <= 3 && !/[a-z]{4,}/.test(label.key);
        });
        if (shortCodes.length && uniqueRate < 0.85) points -= 18;
        candidates.push({
          column: column,
          geography: String(header),
          layerId: layerId,
          label: PRESETS[layerId].label,
          matchedRows: score.matchedRows,
          distinctLabels: score.distinctLabels,
          nonblank: score.nonblank,
          uniqueRate: uniqueRate,
          headerHint: hint,
          points: points
        });
      });
    });
    candidates.sort(function (a, b) {
      if (b.points !== a.points) return b.points - a.points;
      if (b.matchedRows !== a.matchedRows) return b.matchedRows - a.matchedRows;
      return a.column - b.column;
    });
    if (!candidates.length) {
      return { ok: false, none: true, ambiguous: false, column: -1, layerId: '', alternatives: [], candidates: candidates };
    }
    var best = candidates[0];
    var credibleByColumn = {};
    candidates.forEach(function (item) {
      if (item.uniqueRate < 0.5 || !item.matchedRows) return;
      if (columnLooksLikeMeasure(table, item.column) && !item.headerHint) return;
      if (!credibleByColumn[item.column] || item.points > credibleByColumn[item.column].points) {
        credibleByColumn[item.column] = item;
      }
    });
    var credibleColumns = Object.keys(credibleByColumn);
    var close = candidates.filter(function (item) {
      return item.points >= best.points - 25 && (item.column !== best.column || item.layerId !== best.layerId);
    });
    if (best.uniqueRate < 0.5 || (columnLooksLikeMeasure(table, best.column) && !best.headerHint)) {
      return {
        ok: false,
        none: true,
        ambiguous: false,
        column: -1,
        layerId: '',
        alternatives: [],
        candidates: candidates
      };
    }
    if (credibleColumns.length > 1 || close.length) {
      var alternatives = credibleColumns.length > 1
        ? credibleColumns.map(function (column) { return credibleByColumn[column]; })
        : [best].concat(close);
      alternatives = alternatives.filter(function (item, index, list) {
        return list.findIndex(function (other) {
          return other.column === item.column && other.layerId === item.layerId;
        }) === index;
      });
      return {
        ok: false,
        none: false,
        ambiguous: true,
        column: -1,
        layerId: '',
        geography: '',
        alternatives: alternatives,
        candidates: candidates
      };
    }
    return {
      ok: true,
      none: false,
      ambiguous: false,
      column: best.column,
      geography: best.geography,
      layerId: best.layerId,
      matchedRows: best.matchedRows,
      distinctLabels: best.distinctLabels,
      alternatives: [],
      candidates: candidates
    };
  }

  function areaNoun(layerId, count) {
    var nouns = {
      us: ['state', 'states'],
      world: ['country', 'countries'],
      ca: ['province or territory', 'provinces and territories'],
      il: ['district', 'districts'],
      fr: ['region', 'regions']
    };
    var pair = nouns[layerId] || ['area', 'areas'];
    return count === 1 ? pair[0] : pair[1];
  }

  function layerRequirement(layerId) {
    var copy = {
      us: 'US states needs a state on each row. A country value alone cannot locate a row within the US.',
      world: 'World countries needs a country name or code on each row.',
      ca: 'Canada provinces and territories needs a province or territory on each row.',
      il: 'Israel districts needs a district on each row.',
      fr: 'France regions needs a region on each row.'
    };
    return copy[layerId] || '';
  }

  function acceptedExamples(catalog) {
    if (!catalog || !catalog.ok || !catalog.features) return [];
    return catalog.features.slice(0, 4).map(function (feature) {
      return feature.name;
    });
  }

  function discoverGeography(table, catalogs) {
    var headers = (table && table.headers) || [];
    var rows = (table && table.rows) || [];
    var failedLayers = [];
    Object.keys(PRESETS).forEach(function (id) {
      if (!catalogs || !catalogs[id] || !catalogs[id].ok) failedLayers.push(id);
    });
    var fields = headers.map(function (header, column) {
      var labels = distinctGeographyLabels(table, column);
      var blank = 0;
      var unknown = 0;
      var nonblank = 0;
      rows.forEach(function (_, index) {
        var ident = geographyValue(table, index, column);
        if (ident.error) unknown += 1;
        else if (!normalizeKey(ident.text)) blank += 1;
        else nonblank += 1;
      });
      var layers = [];
      Object.keys(PRESETS).forEach(function (layerId) {
        var catalog = catalogs && catalogs[layerId];
        if (!catalog || !catalog.ok) return;
        var matchedRows = 0;
        var areas = {};
        var unmatched = 0;
        var ambiguous = 0;
        rows.forEach(function (_, index) {
          var ident = geographyValue(table, index, column);
          var match = ident.error ? { status: 'unknown' } : matchToken(catalog, ident.text);
          if (match.status === 'matched') {
            matchedRows += 1;
            areas[match.id] = true;
          } else if (match.status === 'ambiguous') ambiguous += 1;
          else if (normalizeKey(ident.text) || ident.error) unmatched += 1;
        });
        if (!matchedRows) return;
        layers.push({
          layerId: layerId,
          label: PRESETS[layerId].label,
          matchedRows: matchedRows,
          areaCount: Object.keys(areas).length,
          unmatched: unmatched,
          ambiguous: ambiguous,
          uniqueRate: uniqueMatchRate(table, column, catalog),
          samples: matchedSamples(table, column, catalog),
          complete: rows.length > 0 && matchedRows === rows.length
        });
      });
      layers.sort(function (a, b) {
        if (b.matchedRows !== a.matchedRows) return b.matchedRows - a.matchedRows;
        return b.areaCount - a.areaCount;
      });
      var numeric = columnLooksLikeMeasure(table, column);
      var best = layers[0] || null;
      var candidate = !!(best && best.uniqueRate >= 0.5 && !(numeric && !headerGeographyHint(header)));
      var reason = '';
      if (!candidate) {
        if (!nonblank && !unknown) reason = 'This field is blank.';
        else if (unknown && !nonblank) reason = 'This field contains worksheet errors.';
        else if (numeric) reason = 'These values are numbers, not map names or codes.';
        else if (best && best.uniqueRate < 0.5) reason = 'Too few distinct values match a verified map.';
        else reason = 'No verified map accepts these values.';
      }
      var groupable = labels.filter(function (label) {
        return label.key && !label.error;
      }).length > 1;
      return {
        column: column,
        geography: String(header),
        letter: columnLetter(table && table.address, column),
        blank: blank,
        unknown: unknown,
        nonblank: nonblank,
        layers: layers,
        best: best,
        candidate: candidate,
        groupable: groupable,
        mapsPolygons: candidate,
        reason: reason,
        examples: labels.filter(function (label) {
          return label.key && !label.error;
        }).slice(0, 4).map(function (label) {
          return label.text;
        }),
        labels: labels
      };
    });
    var detected = detectGeography(table, catalogs);
    var candidates = fields.filter(function (field) { return field.candidate; });
    var maps = Object.keys(PRESETS).map(function (id) {
      var catalog = catalogs && catalogs[id];
      var verified = !!(catalog && catalog.ok);
      var compatible = [];
      if (verified) {
        candidates.forEach(function (field) {
          field.layers.forEach(function (layer) {
            if (layer.layerId !== id || layer.uniqueRate < 0.5) return;
            compatible.push({
              column: field.column,
              geography: field.geography,
              letter: field.letter,
              matchedRows: layer.matchedRows,
              areaCount: layer.areaCount,
              unmatched: layer.unmatched,
              total: rows.length
            });
          });
        });
      }
      return {
        layerId: id,
        label: PRESETS[id].label,
        level: PRESETS[id].level,
        verified: verified,
        works: compatible.length > 0,
        fields: compatible,
        accepted: verified ? acceptedExamples(catalog) : [],
        areaNoun: areaNoun(id, 2),
        requirement: layerRequirement(id)
      };
    });
    return {
      detected: detected,
      fields: fields,
      candidates: candidates,
      maps: maps,
      failedLayers: failedLayers,
      total: rows.length
    };
  }

  function distinctGeographyLabels(table, column) {
    var rows = (table && table.rows) || [];
    var groups = {};
    var order = [];
    rows.forEach(function (_, index) {
      var ident = geographyValue(table, index, column);
      var key = ident.error ? ('error:' + ident.text) : normalizeKey(ident.text);
      if (!groups[key]) {
        groups[key] = {
          key: key,
          text: ident.text,
          error: ident.error,
          frequency: 0,
          addresses: []
        };
        order.push(key);
      }
      groups[key].frequency += 1;
      groups[key].addresses.push(cellAddress(table, index, column));
    });
    return order.map(function (key) { return groups[key]; });
  }

  function groupColumns(table, geography, measureNames) {
    var headers = (table && table.headers) || [];
    var rows = (table && table.rows) || [];
    var blocked = {};
    blocked[String(geography || '')] = true;
    (measureNames || []).forEach(function (name) { blocked[String(name)] = true; });
    return headers.filter(function (header, column) {
      var name = String(header);
      if (blocked[name]) return false;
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

  function tokenize(text) {
    var source = String(text || '');
    var tokens = [];
    var i = 0;
    while (i < source.length) {
      var ch = source.charAt(i);
      if (/\s/.test(ch)) {
        i += 1;
        continue;
      }
      if (ch === '−') {
        tokens.push({ type: '-' });
        i += 1;
        continue;
      }
      if (ch === '×') {
        tokens.push({ type: '*' });
        i += 1;
        continue;
      }
      if (ch === '÷') {
        tokens.push({ type: '/' });
        i += 1;
        continue;
      }
      if ('+-*/(),'.indexOf(ch) >= 0) {
        tokens.push({ type: ch });
        i += 1;
        continue;
      }
      if (/[0-9.]/.test(ch)) {
        var j = i;
        while (j < source.length && /[0-9.]/.test(source.charAt(j))) j += 1;
        var raw = source.slice(i, j);
        if (!/^\d+(\.\d+)?$/.test(raw) && !/^\.\d+$/.test(raw)) {
          return { ok: false, reason: 'Malformed expression' };
        }
        var number = Number(raw);
        if (!Number.isFinite(number)) return { ok: false, reason: 'Malformed expression' };
        tokens.push({ type: 'number', value: number });
        i = j;
        continue;
      }
      if (/[A-Za-z_]/.test(ch)) {
        var k = i;
        while (k < source.length && /[A-Za-z0-9_]/.test(source.charAt(k))) k += 1;
        tokens.push({ type: 'id', value: source.slice(i, k) });
        i = k;
        continue;
      }
      return { ok: false, reason: 'Unsafe or malformed expression' };
    }
    return { ok: true, tokens: tokens };
  }

  function collectColumns(node, into) {
    var found = into || {};
    if (!node) return found;
    if (node.type === 'agg') found[node.columnId] = true;
    collectColumns(node.left, found);
    collectColumns(node.right, found);
    collectColumns(node.expr, found);
    return found;
  }

  function resolveColumnId(token, headers) {
    if (columnIndexFromId(token) >= 0 && columnIndexFromId(token) < headers.length) return token;
    var index = columnIndex(headers, token);
    return index < 0 ? '' : columnId(index);
  }

  function parseExpression(text, headers) {
    var names = headers || [];
    var tokenized = tokenize(text);
    if (!tokenized.ok) return tokenized;
    var tokens = tokenized.tokens;
    var pos = 0;
    function peek() { return tokens[pos]; }
    function eat(type) {
      var token = peek();
      if (!token || (type && token.type !== type)) return null;
      pos += 1;
      return token;
    }
    function parsePrimary() {
      var token = peek();
      if (!token) return { ok: false, reason: 'Malformed expression' };
      if (token.type === 'number') {
        pos += 1;
        return { ok: true, node: { type: 'const', value: token.value } };
      }
      if (token.type === '-') {
        pos += 1;
        var inner = parsePrimary();
        if (!inner.ok) return inner;
        return { ok: true, node: { type: 'neg', expr: inner.node } };
      }
      if (token.type === '(') {
        pos += 1;
        var grouped = parseAdd();
        if (!grouped.ok) return grouped;
        if (!eat(')')) return { ok: false, reason: 'Malformed expression' };
        return grouped;
      }
      if (token.type === 'id') {
        var fn = String(token.value || '').toLowerCase();
        if (AGGREGATES.indexOf(fn) < 0) {
          return { ok: false, reason: 'Unaggregated or unknown field' };
        }
        pos += 1;
        if (!eat('(')) return { ok: false, reason: 'Malformed expression' };
        var field = eat('id');
        if (!field) return { ok: false, reason: 'Malformed expression' };
        var id = resolveColumnId(field.value, names);
        if (!id) return { ok: false, reason: 'Unknown field' };
        if (!eat(')')) return { ok: false, reason: 'Malformed expression' };
        return { ok: true, node: { type: 'agg', fn: fn, columnId: id } };
      }
      return { ok: false, reason: 'Malformed expression' };
    }
    function parseMul() {
      var left = parsePrimary();
      if (!left.ok) return left;
      while (peek() && (peek().type === '*' || peek().type === '/')) {
        var op = peek().type;
        pos += 1;
        var right = parsePrimary();
        if (!right.ok) return right;
        left = { ok: true, node: { type: 'bin', op: op, left: left.node, right: right.node } };
      }
      return left;
    }
    function parseAdd() {
      var left = parseMul();
      if (!left.ok) return left;
      while (peek() && (peek().type === '+' || peek().type === '-')) {
        var op = peek().type;
        pos += 1;
        var right = parseMul();
        if (!right.ok) return right;
        left = { ok: true, node: { type: 'bin', op: op, left: left.node, right: right.node } };
      }
      return left;
    }
    var tree = parseAdd();
    if (!tree.ok) return tree;
    if (pos !== tokens.length) return { ok: false, reason: 'Malformed expression' };
    var columns = Object.keys(collectColumns(tree.node));
    return { ok: true, tree: tree.node, columns: columns, expression: String(text || '') };
  }

  function fieldDisplayName(columnIdValue, headers) {
    var index = columnIndexFromId(columnIdValue);
    if (index < 0 || !headers || headers[index] == null) return columnIdValue;
    var name = String(headers[index]);
    var duplicates = 0;
    headers.forEach(function (header) { if (String(header) === name) duplicates += 1; });
    return duplicates > 1 ? (name + ' · ' + columnIdValue) : name;
  }

  function fieldEditorToken(columnIdValue, headers) {
    var index = columnIndexFromId(columnIdValue);
    if (index < 0 || !headers || headers[index] == null) return columnIdValue;
    var name = String(headers[index]);
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return columnIdValue;
    var duplicates = 0;
    headers.forEach(function (header) { if (String(header) === name) duplicates += 1; });
    return duplicates > 1 ? columnIdValue : name;
  }

  function formulaLabel(node, headers) {
    if (!node) return '';
    if (node.type === 'const') return String(node.value);
    if (node.type === 'neg') return '−' + formulaLabel(node.expr, headers);
    if (node.type === 'agg') {
      return (AGGREGATE_LABELS[node.fn] || node.fn.toUpperCase()) + '(' + fieldDisplayName(node.columnId, headers) + ')';
    }
    if (node.type === 'bin') {
      var symbol = node.op === '*' ? ' × ' : node.op === '/' ? ' ÷ ' : node.op === '-' ? ' − ' : ' + ';
      return '(' + formulaLabel(node.left, headers) + symbol + formulaLabel(node.right, headers) + ')';
    }
    return '';
  }

  function serializeTree(node, headers, named) {
    if (!node) return '';
    if (node.type === 'const') return String(node.value);
    if (node.type === 'neg') return '-' + serializeTree(node.expr, headers, named);
    if (node.type === 'agg') {
      var token = named ? fieldEditorToken(node.columnId, headers) : node.columnId;
      return (AGGREGATE_LABELS[node.fn] || node.fn.toUpperCase()) + '(' + token + ')';
    }
    if (node.type === 'bin') {
      return '(' + serializeTree(node.left, headers, named) + node.op + serializeTree(node.right, headers, named) + ')';
    }
    return '';
  }

  function canonicalExpression(text, headers) {
    var parsed = parseExpression(text, headers);
    if (!parsed.ok) return parsed;
    return {
      ok: true,
      tree: parsed.tree,
      columns: parsed.columns,
      expression: serializeTree(parsed.tree, headers, false),
      named: serializeTree(parsed.tree, headers, true),
      label: formulaLabel(parsed.tree, headers)
    };
  }

  function displayExpression(text, headers) {
    var canonical = canonicalExpression(text, headers);
    if (!canonical.ok) return String(text || '');
    var label = canonical.label;
    if (label.charAt(0) === '(' && label.charAt(label.length - 1) === ')') {
      var depth = 0;
      var wrapped = true;
      for (var i = 0; i < label.length; i += 1) {
        if (label.charAt(i) === '(') depth += 1;
        if (label.charAt(i) === ')') depth -= 1;
        if (depth === 0 && i < label.length - 1) wrapped = false;
      }
      if (wrapped) label = label.slice(1, -1);
    }
    return label;
  }

  function presetExpression(preset, firstId, secondId) {
    if (!firstId || !secondId || firstId === secondId) return '';
    if (preset === 'difference') return 'SUM(' + firstId + ')-SUM(' + secondId + ')';
    if (preset === 'ratio') return 'SUM(' + firstId + ')/SUM(' + secondId + ')';
    if (preset === 'pctchange') return '(SUM(' + firstId + ')-SUM(' + secondId + '))/SUM(' + secondId + ')';
    return '(SUM(' + firstId + ')-SUM(' + secondId + '))/SUM(' + firstId + ')';
  }

  function measureMode(assignment) {
    return assignment && assignment.mode === 'calculated' ? 'calculated' : 'single';
  }

  function measureStatistic(assignment) {
    var statistic = assignment && assignment.statistic;
    if (STATISTICS.some(function (item) { return item.id === statistic; })) return statistic;
    return 'sum';
  }

  function referencedColumns(table, assignment) {
    var headers = (table && table.headers) || [];
    if (measureMode(assignment) === 'single') {
      var measureIndex = assignedIndex(table, assignment, 'measure', 'measureIndex');
      return measureIndex >= 0 ? [columnId(measureIndex)] : [];
    }
    var parsed = parseExpression(assignment && assignment.expression, headers);
    return parsed.ok ? parsed.columns : [];
  }

  function referencedNames(table, assignment) {
    var headers = (table && table.headers) || [];
    return referencedColumns(table, assignment).map(function (id) {
      var index = columnIndexFromId(id);
      return index >= 0 ? String(headers[index]) : id;
    });
  }

  function matchRows(table, assignment, catalog, corrections) {
    var headers = (table && table.headers) || [];
    var rows = (table && table.rows) || [];
    var geoIndex = assignedIndex(table, assignment, 'geography', 'geographyIndex');
    var groupIndex = assignedIndex(table, assignment, 'group', 'groupIndex');
    var start = headerRowNumber(table && table.address) + 1;
    var records = [];
    var counts = { matched: 0, blank: 0, unknown: 0, ambiguous: 0, excluded: 0 };
    var areas = {};
    var distinct = {};
    rows.forEach(function (row, index) {
      var ident = geoIndex >= 0 ? geographyValue(table, index, geoIndex) : { text: '', error: false };
      var raw = ident.text;
      var cacheKey = ident.error ? ('error:' + raw) : normalizeKey(raw);
      var match = distinct[cacheKey];
      if (!match) {
        match = ident.error
          ? { status: 'unknown', reason: 'Geography cell has an error', raw: raw }
          : matchToken(catalog, raw);
        distinct[cacheKey] = match;
      } else {
        match = {
          status: match.status,
          reason: match.reason,
          raw: raw,
          id: match.id,
          name: match.name,
          candidates: match.candidates,
          byCode: match.byCode
        };
      }
      var correction = lookupCorrection(corrections, table && table.address, assignment && assignment.layerId, raw);
      match = applyCorrection(match, correction, catalog);
      if (match.status === 'matched') {
        counts.matched += 1;
        areas[match.id] = true;
      } else if (counts[match.status] != null) {
        counts[match.status] += 1;
      }
      var values = {};
      headers.forEach(function (_, column) {
        var parsed = parseNumeric(row && row[column]);
        values[columnId(column)] = parsed.ok ? parsed.value : null;
      });
      records.push({
        sourceRow: start + index,
        index: index,
        raw: raw,
        address: geoIndex >= 0 ? cellAddress(table, index, geoIndex) : '',
        match: match,
        values: values,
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
          reason: record.match.reason || status,
          raw: record.raw,
          key: normalizeKey(record.raw),
          frequency: 0,
          sourceRows: [],
          addresses: [],
          candidates: record.match.candidates || []
        };
      }
      groups[key].frequency += 1;
      groups[key].sourceRows.push(record.sourceRow);
      if (record.address) groups[key].addresses.push(record.address);
    });
    return Object.keys(groups).map(function (key) { return groups[key]; }).sort(function (a, b) {
      if (a.status !== b.status) return a.status < b.status ? -1 : 1;
      return a.raw < b.raw ? -1 : 1;
    });
  }

  function unmatchedCount(counts) {
    return (counts.blank || 0) + (counts.unknown || 0) + (counts.ambiguous || 0);
  }

  function validateMeasure(table, assignment) {
    var headers = (table && table.headers) || [];
    var geography = assignment && assignment.geography;
    var mode = measureMode(assignment);
    if (mode === 'single') {
      var measureIndex = assignedIndex(table, assignment, 'measure', 'measureIndex');
      if (measureIndex < 0) {
        return { ok: false, reason: 'Choose one numeric field.' };
      }
      var geoIndex = assignedIndex(table, assignment, 'geography', 'geographyIndex');
      if (measureIndex === geoIndex) {
        return { ok: false, reason: 'The Geography field cannot be the measure.' };
      }
      if (columnFiniteCount(table, measureIndex) < 1) {
        return { ok: false, reason: 'The selected field has no usable numbers.' };
      }
      return { ok: true, mode: 'single', statistic: measureStatistic(assignment), columns: [columnId(measureIndex)] };
    }
    if (!assignment || !String(assignment.expression || '').trim()) {
      return { ok: false, reason: 'Choose a calculation.' };
    }
    var parsed = parseExpression(assignment && assignment.expression, headers);
    if (!parsed.ok) return parsed;
    if (parsed.columns.length < 1) {
      return { ok: false, reason: 'A calculated measure needs at least one numeric field.' };
    }
    var geoIndex = assignedIndex(table, assignment, 'geography', 'geographyIndex');
    var geoId = geoIndex >= 0 ? columnId(geoIndex) : headerId(headers, geography);
    var checked = assignment && assignment.checkedIds;
    for (var i = 0; i < parsed.columns.length; i += 1) {
      var index = columnIndexFromId(parsed.columns[i]);
      if (index < 0 || parsed.columns[i] === geoId || columnFiniteCount(table, index) < 1) {
        return { ok: false, reason: 'Calculated measures can use only usable numeric fields.' };
      }
      if (checked && checked.length && checked.indexOf(parsed.columns[i]) < 0) {
        return { ok: false, reason: 'Use only the assigned measure fields, or add ' + fieldDisplayName(parsed.columns[i], headers) + ' to Values.' };
      }
    }
    if (checked && checked.length > 1) {
      for (var c = 0; c < checked.length; c += 1) {
        if (parsed.columns.indexOf(checked[c]) < 0) {
          return { ok: false, reason: 'Reference or remove ' + fieldDisplayName(checked[c], headers) + '.' };
        }
      }
    }
    var canonical = serializeTree(parsed.tree, headers, false);
    return {
      ok: true,
      mode: 'calculated',
      statistic: 'calculated',
      columns: parsed.columns,
      tree: parsed.tree,
      expression: canonical,
      formula: formulaLabel(parsed.tree, headers),
      format: assignment.format === 'percentage' ? 'percentage' : (assignment.format === 'ratio' ? 'ratio' : 'number'),
      name: assignment.measureName || 'Calculated measure'
    };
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
    if (assignedIndex(table, assignment, 'geography', 'geographyIndex') < 0) {
      return { ok: false, reason: 'Choose one Geography field.' };
    }
    var measure = validateMeasure(table, assignment);
    if (!measure.ok) return { ok: false, reason: measure.reason };
    var matched = matchRows(table, assignment, catalog, corrections);
    if (unmatchedCount(matched.counts)) {
      return { ok: false, reason: 'Correct or exclude unresolved geography values.', matched: matched };
    }
    if (!matched.counts.matched) {
      return { ok: false, reason: 'Keep at least one matched row.', matched: matched };
    }
    var snapshot = assembleSnapshot(table, assignment, catalog, matched, measure);
    var view = viewModel(snapshot, {});
    var ranking = view.ranking || [];
    if (!ranking.length || ranking.every(function (area) {
      return area.status === 'missing' || area.status === 'unavailable';
    })) {
      return { ok: false, reason: 'Every area is unavailable for this measure.', matched: matched };
    }
    return { ok: true, reason: '', matched: matched, measure: measure };
  }

  function freeze(value) {
    if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
    Object.keys(value).forEach(function (key) { freeze(value[key]); });
    return Object.freeze(value);
  }

  function assembleSnapshot(table, assignment, catalog, matched, measure) {
    return {
      ok: true,
      address: table.address || '',
      headers: (table.headers || []).slice(),
      layerId: assignment.layerId,
      geography: assignment.geography,
      mode: measure.mode,
      statistic: measure.statistic,
      measure: measure.mode === 'single' ? assignment.measure : (measure.name || 'Calculated measure'),
      measureName: measure.mode === 'single' ? assignment.measure : (measure.name || 'Calculated measure'),
      format: measure.mode === 'calculated' ? measure.format : 'number',
      expression: measure.expression || '',
      formula: measure.mode === 'single'
        ? ((STATISTICS.filter(function (item) { return item.id === measure.statistic; })[0] || {}).label || 'Sum') + '(' + assignment.measure + ')'
        : displayExpression(measure.expression, table.headers || []),
      tree: measure.tree || null,
      columns: (measure.columns || []).slice(),
      group: assignment.group || '',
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
      copyrightUrl: catalog.copyrightUrl || '',
      lookupVersion: catalog.lookupVersion || '',
      mapVersion: catalog.version || '',
      fingerprint: geographyFingerprint(table, assignment)
    };
  }

  function buildSnapshot(table, assignment, catalog, corrections) {
    var gate = canRun(table, assignment, catalog, corrections);
    if (!gate.ok) return { ok: false, reason: gate.reason, matched: gate.matched || null };
    return freeze(assembleSnapshot(table, assignment, catalog, gate.matched, gate.measure));
  }

  function selectedPayload(table, assignment, catalog, corrections) {
    var snapshot = buildSnapshot(table, assignment, catalog, corrections);
    if (!snapshot.ok) return snapshot;
    var headers = table.headers || [];
    var keep = {};
    keep[assignedIndex(table, assignment, 'geography', 'geographyIndex')] = true;
    (snapshot.columns || []).forEach(function (id) {
      keep[columnIndexFromId(id)] = true;
    });
    var groupIndex = assignedIndex(table, assignment, 'group', 'groupIndex');
    if (groupIndex >= 0) keep[groupIndex] = true;
    var indexes = Object.keys(keep).map(Number).filter(function (index) { return index >= 0; }).sort(function (a, b) { return a - b; });
    var selectedHeaders = indexes.map(function (index) { return headers[index]; });
    var retained = (snapshot.records || []).filter(function (record) { return record.match.status === 'matched'; });
    return {
      ok: true,
      address: snapshot.address,
      headers: selectedHeaders,
      rows: retained.map(function (record) {
        return indexes.map(function (index) { return record.cells[index]; });
      }),
      rowIds: retained.map(function (record) { return record.sourceRow; }),
      keys: retained.map(function (record) { return record.match.id; }),
      snapshot: snapshot,
      lookupVersion: snapshot.lookupVersion,
      mapVersion: snapshot.mapVersion,
      fingerprint: snapshot.fingerprint,
      excluded: snapshot.counts.excluded || 0,
      layerId: snapshot.layerId,
      geography: snapshot.geography,
      mode: snapshot.mode,
      statistic: snapshot.statistic,
      measure: snapshot.measure,
      measureName: snapshot.measureName,
      format: snapshot.format,
      expression: snapshot.expression,
      formula: snapshot.formula,
      group: snapshot.group,
      features: snapshot.features,
      exclusions: snapshot.exclusions,
      filter: { group: 'All' }
    };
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

  function finiteColumnValues(records, columnIdValue) {
    var values = [];
    records.forEach(function (record) {
      var value = record.values && record.values[columnIdValue];
      if (value != null && Number.isFinite(value)) values.push(value);
    });
    return values;
  }

  function completeRecords(records, columns) {
    return records.filter(function (record) {
      return columns.every(function (id) {
        var value = record.values && record.values[id];
        return value != null && Number.isFinite(value);
      });
    });
  }

  function evaluateTree(node, aggregates) {
    if (!node) return { ok: false, reason: 'Malformed expression' };
    if (node.type === 'const') return { ok: true, value: node.value };
    if (node.type === 'neg') {
      var inner = evaluateTree(node.expr, aggregates);
      if (!inner.ok) return inner;
      return { ok: true, value: -inner.value };
    }
    if (node.type === 'agg') {
      var bag = aggregates[node.columnId];
      if (!bag) return { ok: false, reason: 'Unknown field' };
      var value = bag[node.fn];
      if (node.fn === 'n') return { ok: true, value: bag.n };
      if (value == null || !Number.isFinite(value)) return { ok: false, reason: 'Unavailable aggregate' };
      return { ok: true, value: value };
    }
    if (node.type === 'bin') {
      var left = evaluateTree(node.left, aggregates);
      if (!left.ok) return left;
      var right = evaluateTree(node.right, aggregates);
      if (!right.ok) return right;
      if (node.op === '/' && right.value === 0) return { ok: false, reason: 'Zero denominator' };
      var result = node.op === '+' ? left.value + right.value
        : node.op === '-' ? left.value - right.value
        : node.op === '*' ? left.value * right.value
        : left.value / right.value;
      if (!Number.isFinite(result)) return { ok: false, reason: 'Nonfinite result' };
      return { ok: true, value: result };
    }
    return { ok: false, reason: 'Malformed expression' };
  }

  function fieldAggregates(records, columns) {
    var aggregates = {};
    columns.forEach(function (id) {
      var values = finiteColumnValues(records, id);
      aggregates[id] = {
        n: values.length,
        sum: sum(values),
        mean: mean(values),
        median: median(values),
        min: minValue(values),
        max: maxValue(values)
      };
    });
    return aggregates;
  }

  function areaSummary(records, snapshot) {
    var count = records.length;
    if (!count) {
      return {
        count: 0,
        validN: 0,
        omitted: 0,
        missing: 0,
        sum: null,
        mean: null,
        median: null,
        min: null,
        max: null,
        value: null,
        status: 'absent',
        reason: ''
      };
    }
    if (snapshot.mode === 'calculated') {
      var complete = completeRecords(records, snapshot.columns || []);
      var omitted = count - complete.length;
      if (!complete.length) {
        return {
          count: count,
          validN: 0,
          omitted: omitted,
          missing: omitted,
          sum: null,
          mean: null,
          median: null,
          min: null,
          max: null,
          value: null,
          status: 'unavailable',
          reason: 'No complete rows'
        };
      }
      var evaluated = evaluateTree(snapshot.tree, fieldAggregates(complete, snapshot.columns || []));
      if (!evaluated.ok) {
        return {
          count: count,
          validN: complete.length,
          omitted: omitted,
          missing: omitted,
          sum: null,
          mean: null,
          median: null,
          min: null,
          max: null,
          value: null,
          status: 'unavailable',
          reason: evaluated.reason
        };
      }
      return {
        count: count,
        validN: complete.length,
        omitted: omitted,
        missing: omitted,
        sum: null,
        mean: null,
        median: null,
        min: null,
        max: null,
        value: evaluated.value,
        status: evaluated.value === 0 ? 'zero' : 'value',
        reason: ''
      };
    }
    var column = (snapshot.columns || [])[0];
    var values = finiteColumnValues(records, column);
    var missing = count - values.length;
    var statistic = snapshot.statistic || 'sum';
    var value = aggregateValues(values, statistic);
    var status = 'value';
    if (statistic === 'n') status = value === 0 ? 'zero' : 'value';
    else if (value == null) status = 'missing';
    else if (value === 0) status = 'zero';
    return {
      count: count,
      validN: values.length,
      omitted: missing,
      missing: missing,
      sum: sum(values),
      mean: mean(values),
      median: median(values),
      min: minValue(values),
      max: maxValue(values),
      value: value,
      status: status,
      reason: value == null && statistic !== 'n' ? 'No valid numbers' : ''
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
    var rows = recordsInView(snapshot, opts);
    var matched = rows.filter(function (record) { return record.match.status === 'matched'; });
    if (!matched.length) {
      return {
        ok: true,
        empty: true,
        statistic: snapshot.statistic,
        mode: snapshot.mode,
        group: opts.group || 'All',
        areas: [],
        ranking: [],
        matchedRows: 0,
        areaCount: 0,
        scale: { kind: 'empty', min: null, max: null },
        total: null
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
      var summary = areaSummary(records, snapshot);
      return {
        areaKey: feature.id,
        name: feature.name,
        records: records,
        count: summary.count,
        validN: summary.validN,
        omitted: summary.omitted,
        missing: summary.missing,
        sum: summary.sum,
        mean: summary.mean,
        median: summary.median,
        min: summary.min,
        max: summary.max,
        value: summary.value,
        status: summary.status,
        reason: summary.reason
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
    var pooled = areaSummary(matched, snapshot);
    return {
      ok: true,
      empty: false,
      statistic: snapshot.statistic,
      mode: snapshot.mode,
      group: opts.group || 'All',
      measure: snapshot.measure,
      measureName: snapshot.measureName,
      format: snapshot.format,
      formula: snapshot.formula,
      areas: areas,
      ranking: ranking,
      matchedRows: matched.length,
      areaCount: ranking.length,
      excluded: unmatchedCount(snapshot.counts) + (snapshot.counts.excluded || 0),
      scale: scaleFor(ranking.map(function (area) { return area.value; })),
      joinBy: snapshot.joinBy.slice(),
      total: pooled.value,
      totalN: pooled.validN,
      totalOmitted: pooled.omitted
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
      if (area.status === 'absent' || area.status === 'missing' || area.status === 'unavailable') point.value = null;
      else point.value = area.value;
      if (area.status === 'missing' || area.status === 'unavailable') point.colorKey = 'missing';
      return point;
    });
  }

  function retailRecordingTable() {
    var frequencies = {
      as: 17, br: 18, bu: 17, cn: 18, dk: 17, es: 17, fm: 18, fo: 18, fr: 18,
      gb: 17, gl: 17, gr: 17, gu: 17, in: 18, jp: 18, ki: 18, mp: 17, mv: 17,
      mx: 18, ph: 18, pt: 18, sc: 18, sh: 17, sp: 17, sw: 18, um: 18, us: 18
    };
    var rows = [];
    var i;
    function retailRow(country, seed) {
      return [
        80 + (seed % 40),
        12 + (seed % 9),
        900 + (seed % 50),
        8 + (seed % 6),
        40 + (seed % 20),
        10 + seed,
        3 + (seed % 3),
        4 + (seed % 8),
        seed % 2 ? 'North' : 'South',
        seed % 2 ? 'Mall' : 'Street',
        country
      ];
    }
    for (i = 0; i < 25; i += 1) rows.push(retailRow('', i));
    Object.keys(frequencies).forEach(function (code) {
      var n;
      for (n = 0; n < frequencies[code]; n += 1) rows.push(retailRow(code, 20 + n));
    });
    return {
      source: 'fixture',
      address: "'Retail data'!A1:K500",
      headers: [
        'Monthly Sales ($000)',
        'Advertising ($000)',
        'Floor Area (m²)',
        'Employees',
        'Local Income ($000)',
        'Competitor Distance (km)',
        'Customer Rating',
        'Store Age (years)',
        'Region',
        'Store Format',
        'Country'
      ],
      rows: rows
    };
  }

  var demoCsvCache = '';

  function parseCsv(text) {
    var lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(function (line) {
      return line.length;
    });
    function split(line) {
      return String(line).split(',').map(function (cell) {
        var trimmed = cell.trim();
        if (trimmed !== '' && /^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
        return trimmed;
      });
    }
    if (!lines.length) return { headers: [], rows: [] };
    return {
      headers: split(lines[0]).map(function (header) { return String(header); }),
      rows: lines.slice(1).map(split)
    };
  }

  function readDemoCsv() {
    if (demoCsvCache) return demoCsvCache;
    if (typeof require === 'function') {
      try {
        var fs = require('fs');
        var path = require('path');
        demoCsvCache = fs.readFileSync(path.join(__dirname, 'Retail-50.csv'), 'utf8');
        return demoCsvCache;
      } catch (err) {}
    }
    return '';
  }

  function setDemoCsv(text) {
    demoCsvCache = String(text || '');
    return demoCsvCache;
  }

  function tableFromCsv(text, meta) {
    var parsed = parseCsv(text);
    var table = {
      source: (meta && meta.source) || 'demo',
      datasetId: (meta && meta.datasetId) || 'retail-50',
      address: (meta && meta.address) || '',
      headers: parsed.headers,
      rows: parsed.rows
    };
    return table;
  }

  function demoTable() {
    return tableFromCsv(readDemoCsv(), {
      source: 'demo',
      datasetId: 'retail-50',
      address: ''
    });
  }

  function demoAssignment() {
    return {
      layerId: 'us',
      geography: 'State',
      geographyIndex: 0,
      mode: 'single',
      statistic: 'sum',
      measure: 'Sales_USD',
      measureIndex: 2,
      group: 'Month',
      groupIndex: 1
    };
  }

  function acceptWorksheetUpdate(current, incoming, options) {
    options = options || {};
    if (options.demoLocked && incoming && incoming.source !== 'demo' && !options.explicitRange) {
      return { accept: false, reason: 'demo' };
    }
    if (options.revision != null && incoming && incoming.revision != null && incoming.revision < options.revision) {
      return { accept: false, reason: 'stale' };
    }
    return { accept: true };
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
    presetIds: function () { return Object.keys(PRESETS); },
    geometryFile: function (layerId) {
      var preset = PRESETS[layerId];
      if (!preset) return '';
      return String(preset.geometryUrl || '').split('/').pop();
    },
    STATISTICS: STATISTICS,
    CURATED: CURATED,
    normalizeKey: normalizeKey,
    originalText: originalText,
    headerRowNumber: headerRowNumber,
    catalogFromTopology: catalogFromTopology,
    catalogFromIndex: catalogFromIndex,
    matchToken: matchToken,
    parseNumeric: parseNumeric,
    median: median,
    mean: mean,
    sum: sum,
    min: minValue,
    max: maxValue,
    formatMatchPercent: formatMatchPercent,
    correctionScope: correctionScope,
    suggestRoles: suggestRoles,
    numericColumns: numericColumns,
    groupColumns: groupColumns,
    columnId: columnId,
    headerId: headerId,
    columnLetter: columnLetter,
    assignedIndex: assignedIndex,
    scoreSelectedGeography: scoreSelectedGeography,
    detectGeography: detectGeography,
    discoverGeography: discoverGeography,
    areaNoun: areaNoun,
    layerRequirement: layerRequirement,
    matchedSamples: matchedSamples,
    headerGeographyHint: headerGeographyHint,
    parseExpression: parseExpression,
    formulaLabel: formulaLabel,
    canonicalExpression: canonicalExpression,
    displayExpression: displayExpression,
    presetExpression: presetExpression,
    matchRows: matchRows,
    reviewItems: reviewItems,
    validateMeasure: validateMeasure,
    canRun: canRun,
    buildSnapshot: buildSnapshot,
    selectedPayload: selectedPayload,
    viewModel: viewModel,
    seriesPoints: seriesPoints,
    demoTable: demoTable,
    retailRecordingTable: retailRecordingTable,
    demoAssignment: demoAssignment,
    parseCsv: parseCsv,
    tableFromCsv: tableFromCsv,
    setDemoCsv: setDemoCsv,
    acceptWorksheetUpdate: acceptWorksheetUpdate,
    replyIsCurrent: replyIsCurrent,
    geometryFailure: geometryFailure,
    identifierText: identifierText,
    geographyValue: geographyValue,
    cellAddress: cellAddress,
    geographyFingerprint: geographyFingerprint,
    distinctGeographyLabels: distinctGeographyLabels,
    isExcelError: isExcelError,
    referenceRows: referenceRows
  };

  function referenceRows(catalog) {
    if (!catalog || !catalog.ok) return [];
    return catalog.features.map(function (feature) {
      return {
        key: feature.id,
        name: feature.name,
        code: feature.postal || feature.iso2 || feature.hc || ''
      };
    });
  }
});
