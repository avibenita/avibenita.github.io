/**
 * Map Charts matching, rates, and ranks.
 * US states and world countries join on the Highcharts hc-key from the
 * TopoJSON properties. Row order is never a join key.
 * Calculated rate = 100000 * count / population. Display rounding happens
 * after sorting. Counts stay exact integers. Supplied rates are not
 * normalized a second time.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.StatisticoMapCharts = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var PRESETS = {
    us: {
      id: 'us',
      label: 'US states',
      geography: 'state',
      geometryUrl: 'mapdata/us-all.topo.json',
      sourceUrl: 'https://code.highcharts.com/mapdata/countries/us/us-all.topo.json',
      joinBy: ['hc-key', 'hc-key']
    },
    world: {
      id: 'world',
      label: 'World countries',
      geography: 'country',
      geometryUrl: 'mapdata/world.topo.json',
      sourceUrl: 'https://code.highcharts.com/mapdata/custom/world.topo.json',
      joinBy: ['hc-key', 'hc-key']
    }
  };

  var COLORS = {
    dark: { low: '#071c22', high: '#d6fff6', neg: '#ffa578', mid: '#242C37', pos: '#78c8ff', swatch: '#0E8A8A', missing: '#5b6d86', border: '#a4bbce', bubble: '#3ee0d0', bubbleLine: '#07141c' },
    light: { low: '#e8fbf7', high: '#075a5a', neg: '#c2410c', mid: '#f8fafc', pos: '#0369a1', swatch: '#0E8A8A', missing: '#D7E2EC', border: '#91A5B8', bubble: '#0b6e6e', bubbleLine: '#042028' }
  };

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

  function disjointAddress(address) {
    var text = String(address || '');
    var quoted = false;
    var i;
    for (i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (ch === "'") {
        if (quoted && text.charAt(i + 1) === "'") { i += 1; continue; }
        quoted = !quoted;
        continue;
      }
      if (ch === ',' && !quoted) return true;
    }
    return false;
  }

  function inspectTable(table) {
    var values = table && (table.values || null);
    var headers;
    var rows;
    if (values) {
      headers = values[0] || [];
      rows = values.slice(1);
    } else {
      headers = table && table.headers;
      rows = table && table.rows;
    }
    if (!headers || !headers.length || !rows || !rows.length) {
      return { ok: false, message: 'Select one rectangular range with a header row and at least one data row.' };
    }
    var address = table.address || '';
    if (disjointAddress(address)) {
      return { ok: false, message: 'The selection is disjoint. Select one rectangular block with a header row.' };
    }
    var width = headers.length;
    var names = [];
    var seen = {};
    var i;
    for (i = 0; i < width; i++) {
      var name = originalText(headers[i]).trim();
      if (!name) {
        return { ok: false, message: 'A header cell is blank. Give every column a name in the first row.' };
      }
      var key = normalizeKey(name);
      if (seen[key]) {
        return { ok: false, message: 'The header "' + name + '" is used more than once. Rename one of those columns.' };
      }
      seen[key] = true;
      names.push(name);
    }
    for (i = 0; i < rows.length; i++) {
      if (!rows[i] || rows[i].length !== width) {
        return { ok: false, message: 'The selection is not rectangular. Select one block with the same number of columns in every row.' };
      }
    }
    return {
      ok: true,
      headers: names,
      rows: rows,
      address: address,
      source: table.source || '',
      numberFormats: table.numberFormats || null,
      locale: table.locale || '',
      headerRow: headerRowNumber(address)
    };
  }

  function columnIndex(headers, name) {
    if (!name) return -1;
    for (var i = 0; i < headers.length; i++) {
      if (headers[i] === name) return i;
    }
    return -1;
  }

  function populationOptions(headers, location, value) {
    return (headers || []).filter(function (name) {
      return name && name !== location && name !== value;
    });
  }

  function clearedDenominator(previous, location, value) {
    if (!previous) return '';
    if (previous === location) return previous + ' is the location, so the population is None.';
    if (previous === value) return previous + ' is the value, so the population is None.';
    return previous + ' is not in this range, so the population is None.';
  }

  function encodingFor(measure, mode, legend) {
    if (legend === 'All displayed counts are zero.') return legend;
    var name = String(measure && measure.column || 'values');
    if (!measure || measure.type !== 'count') return (measure && measure.unit) || name;
    if (mode === 'rate') return 'Colour shows ' + name.toLowerCase() + ' per 100,000 residents';
    if (!(measure.rates > 0)) return 'Select a population column to compare rates.';
    return 'Circle area shows total ' + name.toLowerCase();
  }

  function suggest(headers, mapId) {
    function exact(candidates) {
      var c, i;
      for (c = 0; c < candidates.length; c++) {
        var want = normalizeKey(candidates[c]);
        for (i = 0; i < headers.length; i++) {
          if (normalizeKey(headers[i]) === want) return headers[i];
        }
      }
      return '';
    }
    return {
      location: exact(mapId === 'world' ? ['country', 'location'] : ['state', 'location']),
      value: exact(['requests', 'count', 'value']),
      population: exact(['population'])
    };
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
      var iso2 = usableCode(props['iso-a2']);
      var iso3 = usableCode(props['iso-a3']);
      var hc = usableCode(props['hc-a2']);
      var postal = usableCode(props['postal-code']);
      features.push({
        id: String(props['hc-key']),
        name: String(props.name),
        iso2: iso2,
        iso3: iso3,
        hc: hc,
        postal: postal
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
      ambiguous: ambiguous
    };
  }

  function matchToken(catalog, text) {
    var key = normalizeKey(text);
    if (!key) return { status: 'blank', reason: 'Location is blank' };
    if (!catalog || !catalog.ok) return { status: 'unmatched', reason: 'No matching region' };
    if (catalog.ambiguous[key]) return { status: 'ambiguous', reason: 'Ambiguous name' };
    var ids = catalog.owner[key];
    if (!ids || ids.length !== 1) return { status: 'unmatched', reason: 'No matching region' };
    var feature = catalog.byId[ids[0]];
    return {
      status: 'matched',
      id: feature.id,
      name: feature.name,
      reason: '',
      byCode: normalizeKey(feature.name) !== key
    };
  }

  function isTwoLetterCode(text) {
    return /^[a-z]{2}$/.test(normalizeKey(text));
  }

  function headerNamed(headers, names) {
    var i, n;
    for (i = 0; i < headers.length; i++) {
      for (n = 0; n < names.length; n++) {
        if (normalizeKey(headers[i]) === names[n]) return headers[i];
      }
    }
    return '';
  }

  function clearedLocationMessage(table, assignment, catalog) {
    var mapId = assignment && assignment.mapId;
    var headers = table.headers || [];
    var offered = mapId === 'world'
      ? headerNamed(headers, ['state'])
      : (mapId === 'us' ? headerNamed(headers, ['country', 'countries']) : '');
    if (!offered) {
      if (assignment.previous && assignment.previous.location && assignment.previous.mapId && assignment.previous.mapId !== mapId) {
        return 'Choose a location column. ' + assignment.previous.location + ' is not carried onto this map.';
      }
      return 'Choose a location column.';
    }
    var index = columnIndex(headers, offered);
    var hits = [];
    (table.rows || []).forEach(function (raw) {
      var token = originalText(raw[index]);
      if (!isTwoLetterCode(token)) return;
      var match = matchToken(catalog, token);
      if (match.status !== 'matched') return;
      hits.push({ token: token, region: match.name });
    });
    var lead = mapId === 'world'
      ? 'Choose a location column. State was used for US states.'
      : 'Choose a location column. Country was used for world countries.';
    if (!hits.length) return lead;
    var example = hits[0];
    hits.forEach(function (hit) {
      if (normalizeKey(hit.token) === 'ca') example = hit;
    });
    var from = '';
    if (normalizeKey(example.token) === 'ca' && mapId === 'world') from = 'California';
    if (normalizeKey(example.token) === 'ca' && mapId === 'us') from = 'Canada';
    var change = from
      ? example.token + ' would change from ' + from + ' to ' + example.region + '.'
      : example.token + ' would mean ' + example.region + '.';
    var noun = mapId === 'world' ? 'countries' : 'states';
    return lead + ' ' + hits.length + ' of ' + table.rows.length + ' codes also match ' + noun + '. ' + change;
  }

  function geographyStatus(rows, assignment) {
    var mapId = assignment.mapId;
    var headerKey = normalizeKey(assignment.location);
    var previous = assignment.previous || null;
    var headerConflicts = (mapId === 'world' && headerKey === 'state')
      || (mapId === 'us' && (headerKey === 'country' || headerKey === 'countries'));
    var bindingConflicts = !!(previous && previous.mapId && previous.mapId !== mapId
      && normalizeKey(previous.location) === headerKey && headerKey);
    var samples = [];
    if (headerConflicts || bindingConflicts) {
      rows.forEach(function (row) {
        if (row.status !== 'matched' || !row.byCode || !isTwoLetterCode(row.locationText)) return;
        samples.push({ token: row.locationText, region: row.regionName });
      });
    }
    var needsConfirm = samples.length > 0 && !assignment.confirmed;
    var example = samples[0] || null;
    samples.forEach(function (sample) {
      if (normalizeKey(sample.token) === 'ca') example = sample;
    });
    var prompt = '';
    if (needsConfirm && example) {
      var noun = mapId === 'world' ? 'country codes' : 'state codes';
      prompt = example.token + ' will mean ' + example.region + '. Are these ' + noun + '?';
    }
    return {
      needsConfirm: needsConfirm,
      blocked: needsConfirm,
      prompt: prompt,
      samples: samples
    };
  }

  function isPercentFormat(format) {
    if (!format) return false;
    return String(format).replace(/"[^"]*"/g, '').indexOf('%') >= 0;
  }

  function cellFormat(table, rowIndex, colIndex) {
    var formats = table.numberFormats;
    if (!formats || !formats.length) return '';
    var row;
    if (formats.length === table.rows.length + 1) row = formats[rowIndex + 1];
    else if (formats.length === table.rows.length) row = formats[rowIndex];
    if (!row || row[colIndex] == null) return '';
    return String(row[colIndex]);
  }

  function formatPlain(value) {
    if (!Number.isFinite(value)) return '';
    if (Object.is(value, -0)) value = 0;
    if (Number.isInteger(value)) return value.toLocaleString('en-US');
    var rounded = Math.round(value * 1e10) / 1e10;
    var negative = rounded < 0;
    var text = String(Math.abs(rounded));
    var bits = text.split('.');
    bits[0] = Number(bits[0]).toLocaleString('en-US');
    return (negative ? '-' : '') + (bits.length > 1 ? bits[0] + '.' + bits[1] : bits[0]);
  }

  function formatCount(value) {
    return Number(value).toLocaleString('en-US');
  }

  function formatRate(value) {
    return Number(value).toFixed(1);
  }

  function isSpaceSeparator(ch) {
    return ch === ' ' || ch === '\u00a0' || ch === '\u202f';
  }

  function localeSeparators(locale) {
    var tag = String(locale || '').trim();
    if (!tag) return null;
    var parts;
    try { parts = new Intl.NumberFormat(tag).formatToParts(1234567.89); }
    catch (err) { return null; }
    var group = '';
    var decimal = '';
    parts.forEach(function (part) {
      if (part.type === 'group' && !group) group = part.value;
      if (part.type === 'decimal') decimal = part.value;
    });
    if (!decimal) return null;
    return { group: group, decimal: decimal };
  }

  function punctuationOnly(text) {
    return !/\d/.test(text);
  }

  function splitGroups(integer, group) {
    if (!group || integer.indexOf(group) < 0) {
      if (group && isSpaceSeparator(group) && /[\s\u00a0\u202f]/.test(integer)) {
        return integer.split(/[\s\u00a0\u202f]+/);
      }
      return [integer];
    }
    return integer.split(group);
  }

  function parsePlainToken(body, separators) {
    if (!body || punctuationOnly(body)) return { invalid: true, reason: 'Not a usable number' };
    if (!separators) {
      if (/^[0-9]+$/.test(body)) return { value: Number(body) };
      if (/^[0-9]+\.[0-9]{1,2}$/.test(body)) return { value: Number(body) };
      if (/^[0-9]+([.,\s\u00a0\u202f'][0-9]+)+$/.test(body)) {
        return { ambiguous: true, reason: 'Ambiguous number. The workbook locale is unknown, so this text was not converted.' };
      }
      return { invalid: true, reason: 'Not a usable number' };
    }
    var decimal = separators.decimal;
    var group = separators.group;
    var decimalAt = -1;
    var seen = 0;
    var i;
    if (!group || decimal !== group) {
      for (i = 0; i < body.length; i++) {
        if (body.charAt(i) === decimal) { seen += 1; decimalAt = i; }
      }
      if (seen > 1) return { invalid: true, reason: 'Not a usable number' };
    }
    var integer = decimalAt >= 0 ? body.slice(0, decimalAt) : body;
    var fraction = decimalAt >= 0 ? body.slice(decimalAt + 1) : '';
    if (decimalAt >= 0 && !/^[0-9]+$/.test(fraction)) return { invalid: true, reason: 'Not a usable number' };
    if (!integer) return { invalid: true, reason: 'Not a usable number' };
    var groups = splitGroups(integer, group);
    if (groups.length > 1) {
      if (!/^[0-9]{1,3}$/.test(groups[0])) return { invalid: true, reason: 'Not a usable number' };
      for (i = 1; i < groups.length; i++) {
        if (!/^[0-9]{3}$/.test(groups[i])) return { invalid: true, reason: 'Not a usable number' };
      }
      integer = groups.join('');
    } else if (!/^[0-9]+$/.test(integer)) {
      return { invalid: true, reason: 'Not a usable number' };
    }
    var numeric = Number(integer + (fraction ? '.' + fraction : ''));
    if (!Number.isFinite(numeric)) return { invalid: true, reason: 'Not a usable number' };
    return { value: numeric };
  }

  function readNumber(value, locale, kind) {
    if (value == null || value === '') return { missing: true };
    if (typeof value === 'object') return { missing: true };
    var unit = '';
    var numeric = value;
    if (typeof value === 'string') {
      var text = value.trim();
      if (!text || text.charAt(0) === '#') return { missing: true };
      if (text.charAt(text.length - 1) === '%') {
        text = text.slice(0, -1).trim();
        unit = '%';
        if (!text) return { invalid: true, reason: 'Not a usable number' };
      }
      var sign = 1;
      if (text.charAt(0) === '+' || text.charAt(0) === '-') {
        sign = text.charAt(0) === '-' ? -1 : 1;
        text = text.slice(1).trim();
      }
      var parsed = parsePlainToken(text, localeSeparators(locale));
      if (parsed.ambiguous || parsed.invalid || parsed.value == null) return parsed;
      numeric = sign * parsed.value;
    }
    if (typeof numeric !== 'number' || !Number.isFinite(numeric)) return { invalid: true, reason: 'Not a usable number' };
    if (kind === 'count' && (numeric < 0 || !Number.isInteger(numeric))) {
      return { invalid: true, reason: 'Not a nonnegative whole number' };
    }
    if (kind === 'population' && numeric <= 0) return { invalid: true, reason: 'Not a usable number' };
    return { value: numeric, unit: unit };
  }

  function parseCount(value, locale) {
    return readNumber(value, locale, 'count');
  }

  function parsePopulation(value, locale) {
    return readNumber(value, locale, 'population');
  }

  function parseSupplied(value, locale) {
    return readNumber(value, locale, 'supplied');
  }

  function inspectAssignment(table, assignment) {
    var mapId = assignment && assignment.mapId;
    if (!PRESETS[mapId]) return { ok: false, message: 'Choose a map.' };
    var location = assignment.location || '';
    var locationIndex = columnIndex(table.headers, location);
    if (!location) return { ok: false, message: 'Choose a location column.', locationMissing: true };
    if (locationIndex < 0) return { ok: false, message: 'The column "' + location + '" is not in this range. Choose another column.' };
    var measures = assignment.measures || [];
    if (!measures.length) return { ok: false, message: 'Choose a value column.' };
    var used = {};
    used[location] = 'location';
    var parsed = [];
    var i;
    for (i = 0; i < measures.length; i++) {
      var measure = measures[i] || {};
      var column = measure.column || '';
      if (!column) {
        return { ok: false, message: i === 0 ? 'Choose a value column.' : 'Choose a column for each additional measure.' };
      }
      var index = columnIndex(table.headers, column);
      if (index < 0) return { ok: false, message: 'The column "' + column + '" is not in this range. Choose another column.' };
      if (used[column]) {
        return { ok: false, message: column === location
          ? 'Location and value must be different columns.'
          : 'Each measure needs its own value column.' };
      }
      var type = measure.type === 'supplied' ? 'supplied' : (measure.type === 'count' ? 'count' : '');
      if (!type) return { ok: false, message: 'Choose Count or an existing rate or average.' };
      var population = type === 'count' ? (measure.population || '') : '';
      var populationIndex = -1;
      if (population) {
        populationIndex = columnIndex(table.headers, population);
        if (populationIndex < 0) return { ok: false, message: 'The column "' + population + '" is not in this range. Choose another column.' };
        if (population === location || population === column) {
          return { ok: false, message: 'Population must be a different column from location and value.' };
        }
      }
      used[column] = 'value';
      parsed.push({
        column: column,
        index: index,
        type: type,
        population: population,
        populationIndex: populationIndex
      });
    }
    return { ok: true, locationIndex: locationIndex, measures: parsed, mapId: mapId };
  }

  function evaluateMeasure(raw, measure, table, rowIndex) {
    var result = {
      usable: false,
      rateUsable: false,
      count: null,
      population: null,
      rate: null,
      supplied: null,
      unit: '',
      populationNote: '',
      note: ''
    };
    var locale = table && table.locale;
    if (measure.type === 'supplied') {
      var format = cellFormat(table, rowIndex, measure.index);
      var supplied = parseSupplied(raw[measure.index], locale);
      if (supplied.missing) return result;
      if (supplied.ambiguous || supplied.invalid || supplied.value == null) {
        result.note = supplied.reason || 'Not a usable number';
        return result;
      }
      var shown = supplied.value;
      var unit = supplied.unit || '';
      if (!unit && isPercentFormat(format)) {
        shown = supplied.value * 100;
        unit = '%';
      }
      result.usable = true;
      result.supplied = shown;
      result.unit = unit;
      return result;
    }
    var count = parseCount(raw[measure.index], locale);
    if (count.missing) return result;
    if (count.ambiguous || count.invalid || count.value == null) {
      result.note = count.reason || 'Not a nonnegative whole number';
      return result;
    }
    result.usable = true;
    result.count = count.value;
    if (!measure.population) return result;
    var population = parsePopulation(raw[measure.populationIndex], locale);
    if (population.value == null) {
      result.populationNote = population.ambiguous
        ? 'Count kept. ' + population.reason
        : 'Count kept. Population cannot be used for a rate.';
      return result;
    }
    result.population = population.value;
    result.rate = 100000 * count.value / population.value;
    result.rateUsable = true;
    return result;
  }

  function buildSnapshot(table, assignment, catalog) {
    var empty = { ok: false, canOpen: false, rows: [], measures: [], matched: 0, usable: 0, rates: 0, duplicateCount: 0 };
    var inspected = inspectTable(table);
    if (!inspected.ok) return Object.assign({}, empty, { tableError: inspected.message });
    if (!catalog || !catalog.ok) return Object.assign({}, empty, { tableError: 'Map boundaries are not available.' });
    var assigned = inspectAssignment(inspected, assignment);
    if (!assigned.ok) {
      var message = assigned.locationMissing
        ? clearedLocationMessage(inspected, assignment || {}, catalog)
        : assigned.message;
      return Object.assign({}, empty, { tableError: message });
    }

    var rows = [];
    var idCounts = {};
    inspected.rows.forEach(function (raw, index) {
      var locationText = originalText(raw[assigned.locationIndex]);
      var match = matchToken(catalog, locationText);
      var row = {
        sourceRow: inspected.headerRow + 1 + index,
        locationText: locationText,
        regionId: match.id || '',
        regionName: match.name || '',
        byCode: !!match.byCode,
        status: match.status,
        reason: match.reason,
        valueText: originalText(raw[assigned.measures[0].index]),
        values: assigned.measures.map(function (measure) {
          return evaluateMeasure(raw, measure, inspected, index);
        })
      };
      if (match.status === 'matched') idCounts[match.id] = (idCounts[match.id] || 0) + 1;
      rows.push(row);
    });

    var duplicateIds = {};
    Object.keys(idCounts).forEach(function (id) {
      if (idCounts[id] > 1) duplicateIds[id] = true;
    });
    rows.forEach(function (row) {
      if (row.regionId && duplicateIds[row.regionId]) {
        row.status = 'duplicate';
        row.reason = 'One row per region. ' + row.regionName + ' is already in this range.';
      } else if (row.status === 'matched' && row.values[0].note) {
        row.reason = 'Row ' + row.sourceRow + ': ' + row.values[0].note;
      } else if (row.status === 'matched' && row.values[0].populationNote && !row.values[0].usable) {
        row.reason = 'Row ' + row.sourceRow + ': ' + row.values[0].populationNote;
      } else if (row.status === 'matched' && !row.values[0].usable) {
        row.reason = 'Row ' + row.sourceRow + ': Missing value';
      }
    });
    var geography = geographyStatus(rows, assignment);
    if (geography.blocked) {
      rows.forEach(function (row) {
        if (row.status !== 'matched' || !row.byCode || !isTwoLetterCode(row.locationText)) return;
        var codeNote = 'Code match. Not confirmed as ' + row.regionName + '.';
        row.reason = row.reason ? codeNote + ' ' + row.reason : codeNote;
        row.codeMatch = true;
      });
    }

    var measures = assigned.measures.map(function (measure, index) {
      var usable = 0;
      var rates = 0;
      var units = {};
      rows.forEach(function (row) {
        if (row.status !== 'matched') return;
        var value = row.values[index];
        if (value.usable) usable += 1;
        if (value.rateUsable) rates += 1;
        if (value.unit) units[value.unit] = true;
      });
      var unitKeys = Object.keys(units);
      return {
        column: measure.column,
        type: measure.type,
        population: measure.population,
        usable: usable,
        rates: rates,
        unit: unitKeys.length === 1 ? unitKeys[0] : ''
      };
    });
    var usableCounts = measures.map(function (measure) { return measure.usable; });
    var firstUsable = usableCounts.findIndex(function (count) { return count > 0; });
    var matched = rows.filter(function (row) { return row.regionId && row.status !== 'unmatched' && row.status !== 'ambiguous' && row.status !== 'blank'; }).length;
    var unmatched = rows.length - matched;
    return {
      ok: true,
      canOpen: firstUsable >= 0 && Object.keys(duplicateIds).length === 0 && !geography.blocked,
      tableError: '',
      mapId: assigned.mapId,
      preset: PRESETS[assigned.mapId],
      address: inspected.address,
      source: inspected.source,
      location: assignment.location,
      features: catalog.features.map(function (feature) { return { id: feature.id, name: feature.name }; }),
      copyright: catalog.copyright,
      copyrightShort: catalog.copyrightShort,
      copyrightUrl: catalog.copyrightUrl,
      rows: rows,
      measures: measures,
      matched: matched,
      unmatched: unmatched,
      total: rows.length,
      usable: measures[0].usable,
      rates: measures[0].rates,
      duplicateCount: Object.keys(duplicateIds).length,
      firstUsable: firstUsable,
      geography: geography
    };
  }

  function reviewLine(snapshot) {
    if (!snapshot || snapshot.tableError) return snapshot && snapshot.tableError ? snapshot.tableError : '';
    var total = snapshot.total != null ? snapshot.total : (snapshot.rows ? snapshot.rows.length : 0);
    var unmatched = snapshot.unmatched != null ? snapshot.unmatched : total - snapshot.matched;
    var label = snapshot.geography && snapshot.geography.blocked ? 'code matches' : 'matched';
    var parts = [snapshot.matched + ' of ' + total + ' ' + label, unmatched + ' unmatched'];
    if (!(snapshot.geography && snapshot.geography.blocked)) {
      parts.push(snapshot.usable + ' usable values');
      if (snapshot.measures[0] && snapshot.measures[0].type === 'count' && snapshot.measures[0].population) {
        parts.push(snapshot.rates + ' rates');
      }
    }
    if (snapshot.duplicateCount) parts.push('duplicate regions');
    if (snapshot.geography && snapshot.geography.prompt) parts.push(snapshot.geography.prompt);
    return parts.join(' · ');
  }

  function reviewRows(snapshot) {
    if (!snapshot || !snapshot.rows) return [];
    return snapshot.rows.map(function (row) {
      var note = row.reason;
      if (!note && row.values && row.values[0] && row.values[0].note) note = 'Row ' + row.sourceRow + ': ' + row.values[0].note;
      if (!note && row.values && row.values[0] && row.values[0].populationNote) note = 'Row ' + row.sourceRow + ': ' + row.values[0].populationNote;
      return {
        sourceRow: row.sourceRow,
        locationText: row.locationText,
        regionName: row.regionName || '',
        valueText: row.valueText,
        reason: note || ''
      };
    });
  }

  function precisionFor(values, minimum) {
    var unique = [];
    values.forEach(function (value) {
      if (unique.indexOf(value) < 0) unique.push(value);
    });
    var decimals = minimum;
    var guard = 0;
    while (guard < 8) {
      var labels = {};
      var clash = false;
      unique.forEach(function (value) {
        var label = Number(value).toFixed(decimals);
        if (labels[label]) clash = true;
        labels[label] = true;
      });
      if (!clash) return decimals;
      decimals += 1;
      guard += 1;
    }
    return decimals;
  }

  function formatFixed(value, decimals) {
    if (!Number.isFinite(value)) return '';
    if (Object.is(value, -0)) value = 0;
    if (decimals <= 0) return Math.round(value).toLocaleString('en-US');
    var negative = value < 0;
    var text = Math.abs(value).toFixed(decimals);
    var bits = text.split('.');
    bits[0] = Number(bits[0]).toLocaleString('en-US');
    return (negative ? '-' : '') + bits[0] + '.' + bits[1];
  }

  function legendTicks(min, max) {
    if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
    if (max < min) {
      var swap = min;
      min = max;
      max = swap;
    }
    if (max === min) return [min];
    var span = max - min;
    var divisions = [5, 4, 3, 2, 6];
    var nice = [1, 2, 2.5, 5];
    var d;
    for (d = 0; d < divisions.length; d++) {
      var step = span / divisions[d];
      if (!(step > 0)) continue;
      var mag = Math.pow(10, Math.floor(Math.log10(step)));
      var ratio = step / mag;
      var snapped = null;
      var k;
      for (k = 0; k < nice.length; k++) {
        if (Math.abs(ratio - nice[k]) < 1e-6) snapped = nice[k];
      }
      if (snapped == null) continue;
      step = snapped * mag;
      var count = Math.round(span / step);
      if (count < 1 || count > 6) continue;
      if (Math.abs(min + count * step - max) > Math.max(1e-8, span * 1e-8)) continue;
      var ticks = [];
      for (k = 0; k <= count; k++) ticks.push(min + k * step);
      ticks[0] = min;
      ticks[ticks.length - 1] = max;
      return ticks;
    }
    return [min, max];
  }

  function formatLegendTick(value, min, max, mode) {
    var whole = Math.abs(value - Math.round(value)) < 1e-8;
    var isMax = Math.abs(value - max) < 1e-8;
    if (mode === 'rate' && isMax && whole && max < 10 && max > 0) return Number(max).toFixed(1);
    if (whole && Math.abs(value) < 1e15) return String(Math.round(value));
    var decimals = 1;
    while (decimals < 6 && Math.abs(Number(Math.abs(value).toFixed(decimals)) - Math.abs(value)) > Math.pow(10, -decimals) / 2) {
      decimals += 1;
    }
    return (value < 0 ? '-' : '') + Math.abs(value).toFixed(decimals);
  }

  function referenceCounts(max) {
    if (!(max > 0)) return [];
    var values = [max];
    [0.5, 0.25].forEach(function (share) {
      var target = max * share;
      if (!(target > 0)) return;
      var mag = Math.pow(10, Math.floor(Math.log10(target)));
      var nice = Math.round(target / mag) * mag;
      if (Number.isInteger(max)) nice = Math.round(nice);
      if (nice >= max || nice <= 0) return;
      if (values.indexOf(nice) >= 0) return;
      values.push(nice);
    });
    return values.slice(0, 3);
  }

  function joinNames(names) {
    if (!names.length) return '';
    if (names.length === 1) return names[0];
    if (names.length === 2) return names[0] + ' and ' + names[1];
    return names.slice(0, -1).join(', ') + ', and ' + names[names.length - 1];
  }

  function regionBasis(count, mapId) {
    var word = mapId === 'world'
      ? (count === 1 ? 'country' : 'countries')
      : (count === 1 ? 'state' : 'states');
    return count + ' ' + word;
  }

  function rankRows(items, valueOf) {
    var sorted = items.slice().sort(function (a, b) {
      var diff = valueOf(b) - valueOf(a);
      if (diff) return diff;
      return a.name.localeCompare(b.name, 'en');
    });
    return sorted.map(function (item) {
      var value = valueOf(item);
      var ahead = 0;
      sorted.forEach(function (other) { if (valueOf(other) > value) ahead += 1; });
      return { item: item, rank: ahead + 1, value: value };
    });
  }

  function scaleFor(values, kind) {
    if (!values.length) return { mode: 'empty' };
    var min = values[0];
    var max = values[0];
    values.forEach(function (value) {
      if (value < min) min = value;
      if (value > max) max = value;
    });
    if (min === max) return { mode: 'swatch', min: min, max: max };
    if (min < 0 && max > 0) return { mode: 'diverging', min: min, max: max, zero: (0 - min) / (max - min) };
    if (kind === 'calculated') return { mode: 'sequential', min: 0, max: max };
    return { mode: 'sequential', min: min, max: max };
  }

  function stopsFor(scale, theme) {
    var colors = COLORS[theme] || COLORS.dark;
    if (scale.mode === 'diverging') return [[0, colors.neg], [scale.zero, colors.mid], [1, colors.pos]];
    if (scale.mode === 'sequential') return [[0, colors.low], [1, colors.high]];
    if (scale.mode === 'swatch') return [[0, colors.swatch], [1, colors.swatch]];
    return [];
  }

  function viewModel(snapshot, measureIndex, mode, theme, selectedId) {
    var measure = snapshot.measures[measureIndex];
    var palette = COLORS[theme === 'light' ? 'light' : 'dark'];
    var useRate = measure.type === 'count' && mode === 'rate';
    var ranked = [];
    snapshot.rows.forEach(function (row) {
      if (row.status !== 'matched') return;
      var value = row.values[measureIndex];
      var number = null;
      if (measure.type === 'supplied') number = value.usable ? value.supplied : null;
      else if (useRate) number = value.rateUsable ? value.rate : null;
      else number = value.usable ? value.count : null;
      if (number == null) return;
      ranked.push({
        id: row.regionId,
        name: row.regionName,
        number: number,
        count: value.count,
        population: value.population,
        rate: value.rate,
        unit: value.unit || measure.unit || ''
      });
    });
    var countPool = [];
    var ratePool = [];
    if (measure.type === 'count') {
      snapshot.rows.forEach(function (row) {
        if (row.status !== 'matched') return;
        var value = row.values[measureIndex];
        if (!value || !value.usable || value.count == null) return;
        countPool.push({
          id: row.regionId,
          name: row.regionName,
          number: value.count
        });
        if (value.rateUsable && value.rate != null) {
          ratePool.push({
            id: row.regionId,
            name: row.regionName,
            number: value.rate
          });
        }
      });
    }
    var countOrdered = rankRows(countPool, function (item) { return item.number; });
    var rateOrdered = rankRows(ratePool, function (item) { return item.number; });
    var rateDecimals = precisionFor(ratePool.map(function (item) { return item.number; }), 1);
    var suppliedDecimals = measure.type === 'supplied'
      ? precisionFor(ranked.map(function (item) { return item.number; }), 0)
      : 0;
    var ordered = rankRows(ranked, function (item) { return item.number; });
    var total = ordered.length;
    function displaySupplied(value, unit) {
      var body = suppliedDecimals > 0 ? formatFixed(value, suppliedDecimals) : formatPlain(value);
      return body + (unit === '%' ? '%' : '');
    }
    var rows = ordered.map(function (entry) {
      var primary = measure.type === 'supplied'
        ? displaySupplied(entry.item.number, entry.item.unit)
        : (useRate ? formatFixed(entry.item.number, rateDecimals) : formatCount(entry.item.number));
      var lines = [
        entry.item.name,
        'Rank ' + entry.rank + ' of ' + total + ' among displayed regions'
      ];
      var countLabel = '';
      var rateLabel = '';
      var rateNote = '';
      if (measure.type === 'count') {
        countLabel = formatCount(entry.item.count) + ' ' + measure.column;
        lines.push(countLabel);
        if (entry.item.population != null) lines.push(formatPlain(entry.item.population) + ' ' + measure.population);
        if (entry.item.rate != null) {
          rateLabel = formatFixed(entry.item.rate, rateDecimals) + ' per 100,000';
          if (useRate) lines.push(rateLabel);
        } else {
          rateNote = 'No usable population, so a rate per 100,000 is unavailable.';
        }
      } else {
        lines.push(primary + (entry.item.unit && entry.item.unit !== '%' ? ' ' + entry.item.unit : ''));
      }
      var emphasis = measure.type === 'count' ? (useRate ? rateLabel : countLabel) : primary;
      var aside = measure.type === 'count' ? (useRate ? countLabel : rateLabel) : '';
      return {
        id: entry.item.id,
        name: entry.item.name,
        rank: entry.rank,
        primary: primary,
        lines: lines,
        emphasis: emphasis,
        aside: aside,
        rateNote: rateNote,
        rankLabel: 'Rank ' + entry.rank + ' of ' + total + ' among displayed regions',
        selected: entry.item.id === selectedId
      };
    });
    var maxCount = 0;
    var sized = [];
    var hollow = [];
    if (measure.type === 'count' && !useRate) {
      rows.forEach(function (row) {
        var source = ranked.filter(function (item) { return item.id === row.id; })[0];
        if (source.count === 0) hollow.push({ 'hc-key': row.id, z: 1, name: row.name, zero: true });
        else {
          sized.push({ 'hc-key': row.id, z: source.count, name: row.name });
          if (source.count > maxCount) maxCount = source.count;
        }
      });
    }
    var scaleValues = rows.map(function (row) {
      return ranked.filter(function (item) { return item.id === row.id; })[0].number;
    });
    var scale = (measure.type === 'supplied' || useRate) ? scaleFor(scaleValues, useRate ? 'calculated' : 'supplied') : { mode: 'empty' };
    scale.stops = stopsFor(scale, theme === 'light' ? 'light' : 'dark');
    scale.swatch = palette.swatch;
    var areas = snapshot.features.map(function (feature) {
      var found = rows.filter(function (row) { return row.id === feature.id; })[0];
      var value = null;
      if (found && (measure.type === 'supplied' || useRate)) {
        value = ranked.filter(function (item) { return item.id === feature.id; })[0].number;
      }
      return { 'hc-key': feature.id, value: value, name: feature.name };
    });
    var selected = null;
    if (selectedId) {
      var selectedRow = rows.filter(function (row) { return row.id === selectedId; })[0];
      if (selectedRow) {
        selected = {
          ranked: true,
          id: selectedId,
          lines: selectedRow.lines,
          name: selectedRow.name,
          emphasis: selectedRow.emphasis,
          aside: selectedRow.aside,
          rateNote: selectedRow.rateNote,
          rankLabel: selectedRow.rankLabel
        };
      }
      else {
        var feature = snapshot.features.filter(function (item) { return item.id === selectedId; })[0];
        var name = feature ? feature.name : 'This region';
        selected = {
          ranked: false,
          id: selectedId,
          name: name,
          lines: [name + ' is selected.', 'No usable value, so it is not ranked among displayed regions.']
        };
      }
    }
    function byId(orderedRanks) {
      var map = {};
      orderedRanks.forEach(function (entry) { map[entry.item.id] = entry; });
      return map;
    }
    function leaderText(orderedRanks, formatValue) {
      var leaders = orderedRanks.filter(function (entry) { return entry.rank === 1; });
      if (!leaders.length) return '';
      return joinNames(leaders.map(function (entry) { return entry.item.name; })) + ' · ' + formatValue(leaders[0].value);
    }
    function rankText(valueText, entry, orderedRanks) {
      return valueText + ' · Rank ' + entry.rank + ' of ' + orderedRanks.length;
    }
    var countById = byId(countOrdered);
    var rateById = byId(rateOrdered);
    var countBasis = regionBasis(countOrdered.length, snapshot.mapId);
    var rateBasis = rateOrdered.length ? regionBasis(rateOrdered.length, snapshot.mapId) : '';
    var splitBasis = !!(rateBasis && rateBasis !== countBasis);
    var panel;
    if (measure.type === 'supplied') {
      var suppliedLabel = (measure.unit && measure.unit !== '%') ? measure.unit : measure.column;
      var topRows = rows.filter(function (row) { return row.rank === 1; });
      if (selected && selected.ranked) {
        var picked = ordered.filter(function (entry) { return entry.item.id === selectedId; })[0];
        var pickedRow = rows.filter(function (row) { return row.id === selectedId; })[0];
        panel = {
          title: selected.name,
          rows: [{
            label: suppliedLabel,
            text: rankText(pickedRow.primary, picked, ordered),
            emphasis: true,
            basis: ''
          }]
        };
      } else if (selected) {
        panel = {
          title: selected.name || 'This region',
          rows: [{ label: suppliedLabel, text: 'No usable value, so it is not ranked.', emphasis: false, basis: '' }]
        };
      } else {
        panel = {
          title: 'Leaders across ' + regionBasis(ordered.length, snapshot.mapId),
          rows: [{
            label: suppliedLabel,
            text: topRows.length ? (joinNames(topRows.map(function (row) { return row.name; })) + ' · ' + topRows[0].primary) : '',
            emphasis: true,
            basis: ''
          }]
        };
      }
    } else if (selected && selected.ranked) {
      var countEntry = countById[selectedId];
      var rateEntry = rateById[selectedId];
      panel = {
        title: selected.name,
        rows: [
          {
            label: 'Total ' + String(measure.column || 'count').toLowerCase(),
            text: countEntry ? rankText(formatCount(countEntry.value), countEntry, countOrdered) : 'Unavailable',
            emphasis: !useRate && !!countEntry,
            basis: ''
          },
          {
            label: 'Per 100,000',
            text: rateEntry ? rankText(formatFixed(rateEntry.value, rateDecimals), rateEntry, rateOrdered) : 'Unavailable',
            emphasis: useRate && !!rateEntry,
            basis: ''
          }
        ]
      };
    } else if (selected) {
      panel = {
        title: selected.name || 'This region',
        rows: [{ label: String(measure.column || 'Value'), text: 'No usable value, so it is not ranked.', emphasis: false, basis: '' }]
      };
    } else {
      panel = {
        title: splitBasis || !countOrdered.length ? 'Leaders' : ('Leaders across ' + countBasis),
        rows: [
          {
            label: 'Total ' + String(measure.column || 'count').toLowerCase(),
            text: leaderText(countOrdered, formatCount),
            emphasis: !useRate,
            basis: splitBasis ? countBasis : ''
          },
          {
            label: 'Per 100,000',
            text: rateOrdered.length ? leaderText(rateOrdered, function (value) { return formatFixed(value, rateDecimals); }) : 'Unavailable',
            emphasis: useRate && rateOrdered.length > 0,
            basis: splitBasis ? rateBasis : ''
          }
        ]
      };
    }
    var legend = '';
    if (measure.type === 'count' && !useRate) {
      if (!sized.length && hollow.length) legend = 'All displayed counts are zero.';
      else if (sized.length) legend = 'Circle area represents ' + measure.column + '. Largest = ' + formatCount(maxCount) + '.';
      if (hollow.length && sized.length) legend += ' Zero is a hollow circle.';
    } else if (scale.mode === 'swatch' && scaleValues.length) {
      legend = rows[0].primary + (useRate ? ' per 100,000' : (measure.unit ? ' ' + measure.unit : ''));
    } else if (useRate) legend = 'per 100,000';
    else if (measure.unit) legend = measure.unit;
    return {
      measureIndex: measureIndex,
      mode: measure.type === 'count' ? (useRate ? 'rate' : 'count') : 'supplied',
      control: measure.type === 'count' ? 'count-rate' : 'supplied',
      rateEnabled: measure.type === 'count' && measure.rates > 0,
      rateReason: measure.type === 'count' && measure.rates > 0 ? '' : 'No usable population, so a rate per 100,000 is unavailable.',
      heading: measure.type === 'supplied' ? measure.column : (useRate ? measure.column + ' per 100,000' : measure.column),
      geography: snapshot.preset.label,
      rows: rows,
      selected: selected,
      panel: panel,
      legend: legend,
      encoding: encodingFor(measure, measure.type === 'count' ? (useRate ? 'rate' : 'count') : 'supplied', legend),
      usableCount: total,
      missingLabel: 'No usable value',
      missingColor: palette.missing,
      borderColor: palette.border,
      bubbleColor: palette.bubble,
      bubbleLine: palette.bubbleLine,
      copyright: snapshot.copyright || '',
      copyrightShort: snapshot.copyrightShort || '',
      copyrightUrl: snapshot.copyrightUrl || '',
      chart: {
        kind: measure.type === 'count' && !useRate ? 'bubbles' : 'choropleth',
        joinBy: ['hc-key', 'hc-key'],
        sizeBy: 'area',
        minSize: 0,
        zMin: 0,
        zMax: maxCount,
        hollowSize: 12,
        sized: sized,
        hollow: hollow,
        areas: areas,
        scale: scale,
        bubbleRanges: measure.type === 'count' && !useRate ? referenceCounts(maxCount).map(function (value) {
          return { value: value, label: formatCount(value) };
        }) : [],
        colorAxis: colorAxisSpec(measure.type === 'count' && !useRate ? 'bubbles' : 'choropleth', scale, rows, useRate ? 'rate' : 'supplied')
      }
    };
  }

  function colorAxisSpec(kind, scale, rows, mode) {
    if (kind !== 'choropleth' || !scale || scale.mode === 'empty') {
      return { showInLegend: false, min: 0, max: 1, stops: null, dataClasses: null, tickPositions: null, tickLabels: null };
    }
    if (scale.mode === 'swatch') {
      return {
        showInLegend: true,
        min: scale.min,
        max: scale.max,
        stops: null,
        dataClasses: [{
          from: scale.min,
          to: scale.max,
          color: scale.swatch,
          name: rows && rows.length ? rows[0].primary : ''
        }],
        tickPositions: null,
        tickLabels: null
      };
    }
    var ticks = legendTicks(scale.min, scale.max);
    return {
      showInLegend: true,
      min: scale.min,
      max: scale.max,
      stops: scale.stops,
      dataClasses: null,
      startOnTick: false,
      endOnTick: false,
      tickPositions: ticks,
      tickLabels: ticks.map(function (tick) { return formatLegendTick(tick, scale.min, scale.max, mode); })
    };
  }

  function bubbleDiameter(z, zMin, zMax, minSize, maxSize) {
    var span = zMax - zMin;
    var share = span > 0 ? (z - zMin) / span : 0.5;
    if (share >= 0) share = Math.sqrt(share);
    return Math.ceil(minSize + share * (maxSize - minSize)) / 2;
  }

  function bubbleAreaRatio(larger, smaller, zMax) {
    var big = bubbleDiameter(larger, 0, zMax, 0, 40);
    var small = bubbleDiameter(smaller, 0, zMax, 0, 40);
    return (big * big) / (small * small);
  }

  function geometryFailure(preset) {
    var label = preset && preset.label ? preset.label : 'map';
    return {
      ok: false,
      topology: null,
      substituteDemo: false,
      message: 'The ' + label + ' boundaries did not load.'
    };
  }

  function replyIsCurrent(replyGeneration, currentGeneration) {
    return replyGeneration === currentGeneration;
  }

  function demoUsTable() {
    return {
      source: 'demo',
      address: 'Service!A1:C12',
      headers: ['State', 'Requests', 'Population'],
      rows: [
        ['WA', 410, 8000000],
        ['OR', 300, 4000000],
        ['CA', 1560, 39000000],
        ['NV', 384, 3200000],
        ['ID', 180, 2000000],
        ['MT', 72, 1200000],
        ['WY', 90, 600000],
        ['UT', 272, 3400000],
        ['CO', 360, 6000000],
        ['AZ', 750, 7500000],
        ['NM', 231, 2100000]
      ],
      numberFormats: null
    };
  }

  function demoWorldTable() {
    return {
      source: 'demo',
      address: 'Countries!A1:C9',
      headers: ['Country', 'Requests', 'Population'],
      rows: [
        ['CAN', 2000, 40000000],
        ['USA', 660, 330000000],
        ['MEX', 520, 130000000],
        ['DEU', 415, 83000000],
        ['FRA', 340, 68000000],
        ['GBR', 268, 67000000],
        ['AUS', 260, 26000000],
        ['JPN', 250, 125000000]
      ],
      numberFormats: null
    };
  }

  function demoTable(mapId) {
    return mapId === 'world' ? demoWorldTable() : demoUsTable();
  }

  function demoAssignment(mapId) {
    if (mapId === 'world') {
      return {
        mapId: 'world',
        location: 'Country',
        measures: [{ column: 'Requests', type: 'count', population: 'Population' }]
      };
    }
    return {
      mapId: 'us',
      location: 'State',
      measures: [{ column: 'Requests', type: 'count', population: 'Population' }]
    };
  }

  function demoFeatures() {
    return ['WA', 'OR', 'CA', 'NV', 'ID', 'MT', 'WY', 'UT', 'CO', 'AZ', 'NM'].map(function (code) {
      var names = {
        WA: 'Washington', OR: 'Oregon', CA: 'California', NV: 'Nevada', ID: 'Idaho',
        MT: 'Montana', WY: 'Wyoming', UT: 'Utah', CO: 'Colorado', AZ: 'Arizona', NM: 'New Mexico'
      };
      return {
        'hc-key': 'us-' + code.toLowerCase(),
        'hc-a2': code,
        'postal-code': code,
        name: names[code],
        type: 'State'
      };
    });
  }

  return {
    PRESETS: PRESETS,
    normalizeKey: normalizeKey,
    originalText: originalText,
    inspectTable: inspectTable,
    suggest: suggest,
    populationOptions: populationOptions,
    clearedDenominator: clearedDenominator,
    encodingFor: encodingFor,
    catalogFromTopology: catalogFromTopology,
    matchToken: matchToken,
    buildSnapshot: buildSnapshot,
    reviewLine: reviewLine,
    reviewRows: reviewRows,
    viewModel: viewModel,
    bubbleDiameter: bubbleDiameter,
    bubbleAreaRatio: bubbleAreaRatio,
    geometryFailure: geometryFailure,
    replyIsCurrent: replyIsCurrent,
    readNumber: readNumber,
    formatCount: formatCount,
    formatRate: formatRate,
    isPercentFormat: isPercentFormat,
    demoTable: demoTable,
    demoAssignment: demoAssignment,
    demoFeatures: demoFeatures
  };
});
