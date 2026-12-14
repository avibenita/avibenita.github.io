/** @jest-environment node */
const fs = require('fs');
const https = require('https');
const path = require('path');
const Engine = require('./map-charts-engine.js');

function topo(properties, copyright) {
  return {
    copyright: copyright || 'Copyright (c) 2026 Highsoft AS, Based on data from Natural Earth',
    copyrightShort: 'Natural Earth',
    copyrightUrl: 'http://www.naturalearthdata.com',
    objects: { default: { geometries: properties.map(function (props) { return { properties: props }; }) } }
  };
}

function usCatalog() {
  return Engine.catalogFromTopology(topo(Engine.demoFeatures()), 'us');
}

function worldCatalog() {
  return Engine.catalogFromTopology(topo([
    { 'hc-key': 'ca', 'hc-a2': 'CA', 'iso-a2': 'CA', 'iso-a3': 'CAN', name: 'Canada' },
    { 'hc-key': 'cn', 'hc-a2': 'CN', 'iso-a2': 'CN', 'iso-a3': 'CHN', name: 'China' },
    { 'hc-key': 'cnm', 'hc-a2': 'CN', 'iso-a2': null, 'iso-a3': '-99', name: 'Cyprus No Mans Area' },
    { 'hc-key': 'us', 'hc-a2': 'US', 'iso-a2': 'US', 'iso-a3': 'USA', name: 'United States of America' }
  ]), 'world');
}

function snapshot(rows, assignment, catalog) {
  const headers = assignment.headers || ['State', 'Requests', 'Population'];
  return Engine.buildSnapshot({
    address: 'Service!A1:C' + (rows.length + 1),
    headers: headers,
    rows: rows,
    numberFormats: assignment.numberFormats || null
  }, assignment, catalog || usCatalog());
}

function demoSnapshot() {
  const table = Engine.demoTable();
  return Engine.buildSnapshot(table, Engine.demoAssignment(), usCatalog());
}

function getJson(url) {
  return new Promise(function (resolve, reject) {
    https.get(url, function (res) {
      const chunks = [];
      res.on('data', function (chunk) { chunks.push(chunk); });
      res.on('end', function () {
        try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
        catch (err) { reject(err); }
      });
    }).on('error', reject);
  });
}

describe('map charts matching and rates', () => {
  test('demo counts and rates, with Wyoming overtaking California', () => {
    const built = demoSnapshot();
    expect(built.canOpen).toBe(true);
    expect(Engine.reviewLine(built)).toBe('11 of 11 matched · 0 unmatched · 11 usable values · 11 rates');
    const count = Engine.viewModel(built, 0, 'count', 'dark', 'us-ca');
    const rate = Engine.viewModel(built, 0, 'rate', 'dark', 'us-ca');
    const california = rate.rows.find(function (row) { return row.id === 'us-ca'; });
    const wyoming = rate.rows.find(function (row) { return row.id === 'us-wy'; });
    expect(california.primary).toBe('4.0');
    expect(wyoming.primary).toBe('15.0');
    expect(count.rows.find(function (row) { return row.id === 'us-ca'; }).rank)
      .toBeLessThan(count.rows.find(function (row) { return row.id === 'us-wy'; }).rank);
    expect(wyoming.rank).toBeLessThan(california.rank);
    expect(rate.selected.ranked).toBe(true);
    expect(rate.selected.id).toBe('us-ca');
    expect(rate.selected.lines.join(' ')).toContain('among displayed regions');
    expect(count.chart.sizeBy).toBe('area');
    expect(count.chart.minSize).toBe(0);
    expect(count.chart.zMin).toBe(0);
    expect(count.chart.sized.find(function (point) { return point['hc-key'] === 'us-ca'; }).z).toBe(1560);
  });

  test('a 4-to-1 pair keeps circle area proportional when the scale starts at zero', () => {
    expect(Engine.bubbleAreaRatio(4, 1, 4)).toBe(4);
    expect(Engine.bubbleDiameter(4, 0, 4, 0, 40) / Engine.bubbleDiameter(1, 0, 4, 0, 40)).toBe(2);
    const built = snapshot([
      ['CA', 4, 1000],
      ['WY', 1, 1000]
    ], { mapId: 'us', location: 'State', measures: [{ column: 'Requests', type: 'count', population: '' }] });
    const view = Engine.viewModel(built, 0, 'count', 'dark');
    expect(view.chart.zMax).toBe(4);
    expect(view.chart.sized.map(function (point) { return point.z; }).sort()).toEqual([1, 4]);
  });

  test('CA plus California is a duplicate, and shuffled rows join on the same keys', () => {
    const duplicate = snapshot([
      ['CA', 10, 1000],
      ['California', 12, 1000]
    ], Engine.demoAssignment());
    expect(duplicate.canOpen).toBe(false);
    expect(duplicate.rows.every(function (row) { return row.reason === 'One row per region. California is already in this range.'; })).toBe(true);
    expect(Engine.reviewLine(duplicate)).toContain('duplicate regions');

    const forward = demoSnapshot();
    const reversed = Engine.buildSnapshot({
      address: Engine.demoTable().address,
      headers: Engine.demoTable().headers,
      rows: Engine.demoTable().rows.slice().reverse()
    }, Engine.demoAssignment(), usCatalog());
    const key = function (built) {
      return built.rows.map(function (row) { return row.regionId + ':' + row.values[0].count; }).sort();
    };
    expect(key(reversed)).toEqual(key(forward));
  });

  test('invalid population keeps the count, and zero is distinct from missing', () => {
    const built = snapshot([
      ['WY', 90, -1],
      ['OR', 0, 4000000],
      ['ID', '', 2000000],
      ['CA', 1560, 39000000]
    ], Engine.demoAssignment());
    expect(built.canOpen).toBe(true);
    const count = Engine.viewModel(built, 0, 'count', 'dark', 'us-wy');
    const rate = Engine.viewModel(built, 0, 'rate', 'dark', 'us-wy');
    expect(count.rows.map(function (row) { return row.id; })).toEqual(expect.arrayContaining(['us-wy', 'us-or', 'us-ca']));
    expect(count.rows.map(function (row) { return row.id; })).not.toContain('us-id');
    expect(count.chart.hollow.map(function (point) { return point['hc-key']; })).toEqual(['us-or']);
    expect(count.chart.sized.map(function (point) { return point['hc-key']; })).not.toContain('us-or');
    expect(rate.rows.map(function (row) { return row.id; })).toEqual(['us-ca', 'us-or']);
    expect(rate.rows[1].primary).toBe('0.0');
    expect(rate.selected.ranked).toBe(false);
    expect(rate.selected.lines.join(' ')).toContain('not ranked');
    expect(Engine.reviewRows(built).find(function (row) { return row.locationText === 'WY'; }).reason)
      .toContain('Population');
    expect(count.legend).not.toContain('gradient');
  });

  test('tied values share a competition rank and sort alphabetically inside the tie', () => {
    const built = snapshot([
      ['WY', 5, 1000],
      ['CA', 10, 1000],
      ['AZ', 10, 1000]
    ], { mapId: 'us', location: 'State', measures: [{ column: 'Requests', type: 'count', population: '' }] });
    const view = Engine.viewModel(built, 0, 'count', 'dark');
    expect(view.rows.map(function (row) { return row.name + ':' + row.rank; })).toEqual([
      'Arizona:1',
      'California:1',
      'Wyoming:3'
    ]);
  });

  test('Canada matches CAN on the world map and CA stays California on the US map', () => {
    expect(Engine.matchToken(usCatalog(), 'CA').id).toBe('us-ca');
    expect(Engine.matchToken(usCatalog(), 'California').name).toBe('California');
    const world = worldCatalog();
    expect(Engine.matchToken(world, 'CAN').id).toBe('ca');
    expect(Engine.matchToken(world, 'CA').name).toBe('Canada');
    expect(Engine.matchToken(world, 'CN').name).toBe('China');
    expect(Engine.matchToken(world, '-99').status).toBe('unmatched');
    const built = Engine.buildSnapshot({
      address: 'Sheet1!A1:B2',
      headers: ['Country', 'Requests'],
      rows: [['CAN', 20]]
    }, {
      mapId: 'world',
      location: 'Country',
      measures: [{ column: 'Requests', type: 'count', population: '' }]
    }, world);
    expect(built.rows[0].regionId).toBe('ca');
    expect(built.canOpen).toBe(true);
  });

  test('supplied averages keep their sign and percent format, without a second rate', () => {
    const mixed = Engine.buildSnapshot({
      address: 'Sheet1!A1:B4',
      headers: ['State', 'Score'],
      rows: [['CA', -2], ['WY', 0], ['OR', 4]],
      numberFormats: null
    }, {
      mapId: 'us',
      location: 'State',
      measures: [{ column: 'Score', type: 'supplied', population: 'Population' }]
    }, usCatalog());
    const view = Engine.viewModel(mixed, 0, 'count', 'dark');
    expect(view.control).toBe('supplied');
    expect(view.chart.scale.mode).toBe('diverging');
    expect(view.chart.scale.min).toBeLessThan(0);
    expect(view.chart.scale.max).toBeGreaterThan(0);
    expect(view.chart.scale.zero).toBeCloseTo(2 / 6, 8);
    expect(view.chart.kind).toBe('choropleth');
    expect(mixed.measures[0].population).toBe('');

    const percent = Engine.buildSnapshot({
      address: 'Sheet1!A1:B2',
      headers: ['State', 'Share'],
      rows: [['CA', 0.12]],
      numberFormats: [['@', '0%'], ['@', '0%']]
    }, {
      mapId: 'us',
      location: 'State',
      measures: [{ column: 'Share', type: 'supplied' }]
    }, usCatalog());
    expect(Engine.viewModel(percent, 0, 'count', 'dark').rows[0].primary).toBe('12%');
    expect(Engine.viewModel(percent, 0, 'count', 'light').chart.scale.mode).toBe('swatch');
  });

  test('a denominator is not copied onto another measure', () => {
    const built = Engine.buildSnapshot({
      address: 'Sheet1!A1:D2',
      headers: ['State', 'Requests', 'Population', 'Score'],
      rows: [['CA', 1560, 39000000, 3]]
    }, {
      mapId: 'us',
      location: 'State',
      measures: [
        { column: 'Requests', type: 'count', population: 'Population' },
        { column: 'Score', type: 'count', population: '' }
      ]
    }, usCatalog());
    expect(built.measures[0].rates).toBe(1);
    expect(built.measures[1].rates).toBe(0);
    expect(built.rows[0].values[0].rate).toBe(4);
    expect(built.rows[0].values[1].rate).toBe(null);
    expect(Engine.viewModel(built, 1, 'rate', 'dark').rateEnabled).toBe(false);
  });

  test('rejects empty, disjoint, and ambiguous headers, and blocks a map with no usable rows', () => {
    expect(Engine.inspectTable({ headers: ['State'], rows: [] }).message).toContain('header row');
    expect(Engine.inspectTable({ address: 'Sheet1!A1:B2,Sheet1!D1:E2', headers: ['State', 'Requests'], rows: [['CA', 1]] }).message)
      .toContain('disjoint');
    expect(Engine.inspectTable({ headers: ['State', 'state'], rows: [['CA', 'CA']] }).message).toContain('used more than once');
    expect(Engine.inspectTable({ headers: ['State', ''], rows: [['CA', 1]] }).message).toContain('blank');
    const none = snapshot([['Atlantis', 5, 10]], Engine.demoAssignment());
    expect(none.canOpen).toBe(false);
    expect(Engine.reviewLine(none)).toBe('0 of 1 matched · 1 unmatched · 0 usable values · 0 rates');
    const same = Engine.buildSnapshot({
      headers: ['State', 'State'],
      rows: [['CA', 'WY']]
    }, Engine.demoAssignment(), usCatalog());
    expect(same.tableError).toContain('used more than once');
  });

  test('worksheet text is preserved, and a failed geometry load does not substitute the demo', () => {
    expect(Engine.originalText('<b>CA</b>')).toBe('<b>CA</b>');
    const failed = Engine.geometryFailure(Engine.PRESETS.us);
    expect(failed.substituteDemo).toBe(false);
    expect(failed.topology).toBe(null);
    expect(failed.message).toContain('US states');
    expect(Engine.replyIsCurrent(2, 2)).toBe(true);
    expect(Engine.replyIsCurrent(1, 2)).toBe(false);
    expect(Engine.suggest(['Country', 'Score'], 'world').location).toBe('Country');
    expect(Engine.suggest(['State', 'Requests', 'Population'], 'us')).toEqual({
      location: 'State',
      value: 'Requests',
      population: 'Population'
    });
  });

  test('all-zero counts do not invent a size scale', () => {
    const built = snapshot([
      ['CA', 0, 100],
      ['WY', 0, 100]
    ], Engine.demoAssignment());
    const view = Engine.viewModel(built, 0, 'count', 'dark');
    expect(view.chart.sized).toEqual([]);
    expect(view.chart.hollow).toHaveLength(2);
    expect(view.legend).toBe('All displayed counts are zero.');
    expect(view.rows.map(function (row) { return row.rank; })).toEqual([1, 1]);
  });

  test('text numbers follow one workbook locale and never drop separators', () => {
    expect(Engine.readNumber(',', '', 'count')).toMatchObject({ invalid: true });
    expect(Engine.readNumber(',', '', 'count').value).toBeUndefined();
    expect(Engine.readNumber('%', '', 'supplied')).toMatchObject({ invalid: true });
    expect(Engine.readNumber('1,5', '', 'supplied')).toMatchObject({ ambiguous: true });
    expect(Engine.readNumber('1,560', '', 'count')).toMatchObject({ ambiguous: true });
    expect(Engine.readNumber('1,2,3', 'en-US', 'count')).toMatchObject({ invalid: true });
    expect(Engine.readNumber('0', 'en-US', 'count')).toEqual({ value: 0, unit: '' });
    expect(Engine.readNumber('1,560', 'en-US', 'count')).toEqual({ value: 1560, unit: '' });
    expect(Engine.readNumber('1,5', 'de-DE', 'supplied')).toEqual({ value: 1.5, unit: '' });
    expect(Engine.readNumber('1,5', 'de-DE', 'count')).toMatchObject({ invalid: true, reason: 'Not a nonnegative whole number' });
    expect(Engine.readNumber('12%', '', 'supplied')).toEqual({ value: 12, unit: '%' });
    expect(Engine.readNumber('4,5%', 'de-DE', 'supplied')).toEqual({ value: 4.5, unit: '%' });

    const ambiguous = Engine.buildSnapshot({
      address: 'Sheet1!A1:B3',
      headers: ['State', 'Requests'],
      rows: [['CA', '1,5'], ['WY', ',']],
      locale: ''
    }, { mapId: 'us', location: 'State', measures: [{ column: 'Requests', type: 'count', population: '' }] }, usCatalog());
    expect(ambiguous.rows[0].values[0].count).toBeNull();
    expect(ambiguous.rows[0].reason).toContain('Row ' + ambiguous.rows[0].sourceRow);
    expect(ambiguous.rows[0].reason).toContain('Ambiguous number');
    expect(ambiguous.rows[1].reason).toContain('Not a usable number');
    expect(ambiguous.rows[1].values[0].count).not.toBe(0);

    const grouped = Engine.buildSnapshot({
      address: 'Sheet1!A1:B2',
      headers: ['State', 'Requests'],
      rows: [['CA', '1,560']],
      locale: 'en-US'
    }, { mapId: 'us', location: 'State', measures: [{ column: 'Requests', type: 'count', population: '' }] }, usCatalog());
    expect(grouped.rows[0].values[0].count).toBe(1560);

    const average = Engine.buildSnapshot({
      address: 'Sheet1!A1:B2',
      headers: ['State', 'Score'],
      rows: [['CA', '1,5']],
      locale: 'de-DE'
    }, { mapId: 'us', location: 'State', measures: [{ column: 'Score', type: 'supplied' }] }, usCatalog());
    expect(average.rows[0].values[0].supplied).toBe(1.5);
  });

  test('the selected card keeps the count beside the rate, and the legend is explicit', () => {
    const built = demoSnapshot();
    const count = Engine.viewModel(built, 0, 'count', 'dark', 'us-ca');
    const rate = Engine.viewModel(built, 0, 'rate', 'dark', 'us-ca');
    expect(count.selected.emphasis).toBe('1,560 Requests');
    expect(count.selected.aside).toBe('4.0 per 100,000');
    expect(rate.selected.emphasis).toBe('4.0 per 100,000');
    expect(rate.selected.aside).toBe('1,560 Requests');
    expect(count.chart.colorAxis.showInLegend).toBe(false);
    expect(count.chart.colorAxis.dataClasses).toBeNull();
    expect(rate.chart.colorAxis.showInLegend).toBe(true);
    expect(rate.chart.colorAxis.dataClasses).toBeNull();
    expect(rate.chart.colorAxis.stops.length).toBeGreaterThan(0);
    const flat = snapshot([['CA', 3, 100], ['WY', 3, 100]], Engine.demoAssignment());
    const swatch = Engine.viewModel(flat, 0, 'rate', 'dark');
    expect(swatch.chart.scale.mode).toBe('swatch');
    expect(swatch.chart.colorAxis.dataClasses).toHaveLength(1);
    expect(swatch.chart.colorAxis.stops).toBeNull();
    const bare = snapshot([['WY', 90, -1]], Engine.demoAssignment());
    const pinned = Engine.viewModel(bare, 0, 'count', 'dark', 'us-wy');
    expect(pinned.selected.aside).toBe('');
    expect(pinned.selected.rateNote).toContain('unavailable');
  });
});

describe('population choices and map encoding', () => {
  test('the demo population list keeps None and excludes the assigned columns', () => {
    const headers = Engine.demoTable().headers;
    expect(Engine.populationOptions(headers, 'State', 'Requests')).toEqual(['Population']);
    expect(Engine.populationOptions(headers, 'State', 'Population')).toEqual(['Requests']);
    expect(Engine.clearedDenominator('Requests', 'State', 'Requests')).toBe('Requests is the value, so the population is None.');
    expect(Engine.clearedDenominator('State', 'State', 'Requests')).toBe('State is the location, so the population is None.');
    expect(Engine.clearedDenominator('', 'State', 'Requests')).toBe('');
  });

  test('a stale population assignment is still rejected', () => {
    const built = Engine.buildSnapshot(Engine.demoTable(), {
      mapId: 'us',
      location: 'State',
      measures: [{ column: 'Requests', type: 'count', population: 'Requests' }]
    }, usCatalog());
    expect(built.canOpen).toBe(false);
    expect(built.tableError).toContain('Population must be a different column');
  });

  test('the switch text follows the active measure', () => {
    const built = demoSnapshot();
    const count = Engine.viewModel(built, 0, 'count', 'dark', 'us-ca');
    const rate = Engine.viewModel(built, 0, 'rate', 'dark', 'us-ca');
    expect(count.encoding).toBe('Circle area shows total requests');
    expect(rate.encoding).toBe('Colour shows requests per 100,000 residents');
    expect(count.selected.emphasis).toBe('1,560 Requests');
    expect(count.rows.find(function (row) { return row.id === 'us-ca'; }).rank).toBe(1);
    expect(rate.selected.emphasis).toBe('4.0 per 100,000');
    expect(rate.rows.find(function (row) { return row.id === 'us-ca'; }).rank).toBe(11);
    const again = Engine.viewModel(built, 0, 'count', 'light', 'us-ca');
    expect(again.selected.emphasis).toBe('1,560 Requests');
    expect(again.rows.find(function (row) { return row.id === 'us-ca'; }).rank).toBe(1);
    expect(again.missingColor).toBe('#D7E2EC');
    expect(again.borderColor).toBe('#91A5B8');
    expect(count.missingColor).toBe('#5b6d86');
    expect(count.borderColor).toBe('#e7eef6');
    expect(count.bubbleColor).toBe('#3ee0d0');
    expect(rate.chart.colorAxis.stops[0][1]).toBe('#071c22');
    expect(rate.chart.colorAxis.stops[1][1]).toBe('#d6fff6');

    const bare = snapshot([['CA', 10]], {
      mapId: 'us',
      location: 'State',
      headers: ['State', 'Requests'],
      measures: [{ column: 'Requests', type: 'count', population: '' }]
    });
    expect(Engine.viewModel(bare, 0, 'count', 'dark').encoding).toBe('Select a population column to compare rates.');

    const supplied = snapshot([['CA', 0.12]], {
      mapId: 'us',
      location: 'State',
      headers: ['State', 'Score'],
      measures: [{ column: 'Score', type: 'supplied', population: '' }],
      numberFormats: [['0%', '0%']]
    });
    expect(Engine.viewModel(supplied, 0, 'count', 'dark').encoding).toBe('%');
  });
});

describe('comparison panel and legends', () => {
  test('leaders name both metrics, and a pin replaces them with both ranks', () => {
    const built = demoSnapshot();
    const open = Engine.viewModel(built, 0, 'count', 'light');
    expect(open.panel.title).toBe('Leaders across 11 states');
    expect(open.panel.rows[0].text).toBe('California · 1,560');
    expect(open.panel.rows[0].emphasis).toBe(true);
    expect(open.panel.rows[1].text).toBe('Wyoming · 15.0');
    expect(open.panel.rows[1].emphasis).toBe(false);

    const california = Engine.viewModel(built, 0, 'count', 'dark', 'us-ca');
    expect(california.panel.title).toBe('California');
    expect(california.panel.rows[0].text).toBe('1,560 · Rank 1 of 11');
    expect(california.panel.rows[0].emphasis).toBe(true);
    expect(california.panel.rows[1].text).toBe('4.0 · Rank 11 of 11');
    expect(california.panel.rows[1].emphasis).toBe(false);

    const rate = Engine.viewModel(built, 0, 'rate', 'dark', 'us-ca');
    expect(rate.panel.rows[0].emphasis).toBe(false);
    expect(rate.panel.rows[1].emphasis).toBe(true);
    expect(rate.panel.rows[0].text).toBe('1,560 · Rank 1 of 11');
    expect(rate.panel.rows[1].text).toBe('4.0 · Rank 11 of 11');

    const wyoming = Engine.viewModel(built, 0, 'count', 'dark', 'us-wy');
    expect(wyoming.panel.title).toBe('Wyoming');
    expect(wyoming.panel.rows[0].text).toBe('90 · Rank 10 of 11');
    expect(wyoming.panel.rows[1].text).toBe('15.0 · Rank 1 of 11');
  });

  test('tied leaders are named, and a missing population omits the rate rank', () => {
    const tied = snapshot([
      ['WY', 5, 1000],
      ['CA', 10, 1000],
      ['AZ', 10, 1000]
    ], { mapId: 'us', location: 'State', measures: [{ column: 'Requests', type: 'count', population: '' }] });
    const leaders = Engine.viewModel(tied, 0, 'count', 'dark');
    expect(leaders.panel.rows[0].text).toBe('Arizona and California · 10');
    expect(leaders.panel.rows[1].text).toBe('Unavailable');

    const bare = snapshot([
      ['CA', 100, 100000],
      ['WY', 50, -1]
    ], Engine.demoAssignment());
    const split = Engine.viewModel(bare, 0, 'count', 'dark');
    expect(split.panel.title).toBe('Leaders');
    expect(split.panel.rows[0].text).toBe('California · 100');
    expect(split.panel.rows[0].basis).toBe('2 states');
    expect(split.panel.rows[1].text).toBe('California · 100.0');
    expect(split.panel.rows[1].basis).toBe('1 state');
    const pinned = Engine.viewModel(bare, 0, 'count', 'dark', 'us-wy');
    expect(pinned.panel.rows[0].text).toBe('50 · Rank 2 of 2');
    expect(pinned.panel.rows[1].text).toBe('Unavailable');
    expect(pinned.panel.rows[1].text).not.toContain('Rank');
  });

  test('displayed precision grows when different ranks would share a label', () => {
    const built = snapshot([
      ['CA', 2510, 25000000],
      ['WY', 2511, 25000000]
    ], Engine.demoAssignment());
    const view = Engine.viewModel(built, 0, 'rate', 'dark');
    const labels = view.rows.map(function (row) { return row.primary; });
    expect(labels[0]).not.toBe(labels[1]);
    expect(view.rows[0].rank).not.toBe(view.rows[1].rank);
    expect(labels).toEqual(['10.044', '10.040']);
  });

  test('count circles use the size scale, and rate ticks include both limits', () => {
    const built = demoSnapshot();
    const count = Engine.viewModel(built, 0, 'count', 'dark');
    expect(count.chart.bubbleRanges.map(function (item) { return item.value; })).toEqual([1560, 800, 400]);
    expect(count.chart.bubbleRanges.map(function (item) { return item.label; })).toEqual(['1,560', '800', '400']);
    expect(count.chart.colorAxis.showInLegend).toBe(false);
    const rate = Engine.viewModel(built, 0, 'rate', 'dark');
    expect(rate.chart.colorAxis.tickPositions).toEqual([0, 5, 10, 15]);
    expect(rate.chart.colorAxis.tickLabels).toEqual(['0', '5', '10', '15']);
    expect(rate.chart.colorAxis.min).toBe(0);
    expect(rate.chart.colorAxis.max).toBe(15);

    const world = Engine.buildSnapshot(Engine.demoTable('world'), Engine.demoAssignment('world'), worldCatalog());
    const worldRate = Engine.viewModel(world, 0, 'rate', 'light');
    expect(worldRate.chart.scale.max).toBe(5);
    expect(worldRate.chart.colorAxis.tickPositions).toEqual([0, 1, 2, 3, 4, 5]);
    expect(worldRate.chart.colorAxis.tickLabels).toEqual(['0', '1', '2', '3', '4', '5.0']);
    expect(worldRate.missingColor).toBe('#D7E2EC');
    expect(worldRate.borderColor).toBe('#91A5B8');

    const flat = snapshot([['CA', 3, 100], ['WY', 3, 100]], Engine.demoAssignment());
    const swatch = Engine.viewModel(flat, 0, 'rate', 'dark');
    expect(swatch.chart.colorAxis.dataClasses).toHaveLength(1);
    expect(swatch.chart.colorAxis.tickPositions).toBeNull();
    const zeros = snapshot([['CA', 0, 100], ['WY', 0, 100]], Engine.demoAssignment());
    expect(Engine.viewModel(zeros, 0, 'count', 'dark').chart.bubbleRanges).toEqual([]);
  });
});

describe('geography switch', () => {
  function shippedWorld() {
    const world = JSON.parse(fs.readFileSync(path.join(__dirname, 'mapdata', 'world.topo.json'), 'utf8'));
    return Engine.catalogFromTopology(world, 'world');
  }

  function stateOnWorld(confirmed) {
    return Engine.buildSnapshot(Engine.demoTable('us'), {
      mapId: 'world',
      location: 'State',
      previous: { mapId: 'us', location: 'State' },
      confirmed: !!confirmed,
      measures: [{ column: 'Requests', type: 'count', population: 'Population' }]
    }, shippedWorld());
  }

  function countryRow(rows) {
    return Engine.buildSnapshot({
      address: 'Sheet1!A1:C' + (rows.length + 1),
      headers: ['Country', 'Requests', 'Population'],
      rows: rows
    }, {
      mapId: 'world',
      location: 'Country',
      measures: [{ column: 'Requests', type: 'count', population: 'Population' }]
    }, shippedWorld());
  }

  test('the US demo does not open state codes as countries', () => {
    const blocked = stateOnWorld(false);
    const expected = {
      CA: 'Canada',
      AZ: 'Azerbaijan',
      CO: 'Colombia',
      ID: 'Indonesia',
      MT: 'Malta'
    };
    expect(blocked.canOpen).toBe(false);
    Object.keys(expected).forEach(function (code) {
      const row = blocked.rows.find(function (item) { return item.locationText === code; });
      expect(row.regionName).toBe(expected[code]);
      expect(row.codeMatch).toBe(true);
    });
    expect(blocked.rows.find(function (row) { return row.locationText === 'WY'; }).status).toBe('unmatched');
    expect(blocked.matched).toBe(5);
    expect(blocked.unmatched).toBe(6);
    expect(Engine.reviewLine(blocked)).toBe('5 of 11 code matches · 6 unmatched · CA will mean Canada. Are these country codes?');
    const review = Engine.reviewRows(blocked).find(function (row) { return row.locationText === 'CA'; });
    expect(review.sourceRow).toBe(4);
    expect(review.regionName).toBe('Canada');
    expect(review.reason).toContain('Code match');
    expect(review.reason).toContain('Not confirmed as Canada');
  });

  test('clearing the location explains the state column instead of rematching it', () => {
    const cleared = Engine.buildSnapshot(Engine.demoTable('us'), {
      mapId: 'world',
      location: '',
      previous: { mapId: 'us', location: 'State' },
      measures: [{ column: 'Requests', type: 'count', population: 'Population' }]
    }, shippedWorld());
    expect(cleared.canOpen).toBe(false);
    expect(cleared.tableError).toBe('Choose a location column. State was used for US states. 5 of 11 codes also match countries. CA would change from California to Canada.');
    expect(Engine.reviewLine(cleared)).toBe(cleared.tableError);
  });

  test('confirmation allows the partial country matches and still blocks duplicate keys', () => {
    const partial = stateOnWorld(true);
    expect(partial.canOpen).toBe(true);
    expect(partial.matched).toBe(5);
    expect(partial.unmatched).toBe(6);
    expect(Engine.reviewLine(partial)).toBe('5 of 11 matched · 6 unmatched · 5 usable values · 5 rates');
    expect(partial.rows.find(function (row) { return row.locationText === 'CA'; }).regionName).toBe('Canada');

    const aliases = countryRow([['CA', 10, 1000], ['Canada', 12, 1000]]);
    expect(aliases.canOpen).toBe(false);
    expect(aliases.duplicateCount).toBe(1);
    expect(Engine.reviewLine(aliases)).toContain('duplicate regions');

    const codes = countryRow([['CA', 10, 1000], ['CAN', 12, 1000]]);
    expect(codes.canOpen).toBe(false);
    expect(codes.rows.every(function (row) { return row.regionName === 'Canada'; })).toBe(true);
  });

  test('a Country column accepts CA and CAN without a state-code warning', () => {
    const alpha2 = countryRow([['CA', 1560, 39000000]]);
    const alpha3 = countryRow([['CAN', 1560, 39000000]]);
    expect(alpha2.canOpen).toBe(true);
    expect(alpha3.canOpen).toBe(true);
    expect(alpha2.rows[0].regionName).toBe('Canada');
    expect(alpha3.rows[0].regionName).toBe('Canada');
    expect(Engine.reviewLine(alpha2)).not.toContain('code matches');
    expect(Engine.reviewLine(alpha2)).toBe('1 of 1 matched · 0 unmatched · 1 usable values · 1 rates');
  });

  test('CA on the US map stays California, including after a round trip of the demo fixtures', () => {
    const states = demoSnapshot();
    expect(states.rows.find(function (row) { return row.locationText === 'CA'; }).regionName).toBe('California');
    expect(Engine.demoTable('world').headers).toEqual(['Country', 'Requests', 'Population']);
    expect(Engine.demoTable('world').rows.map(function (row) { return row[0]; })).not.toContain('CA');
    expect(Engine.demoAssignment('world')).toEqual({
      mapId: 'world',
      location: 'Country',
      measures: [{ column: 'Requests', type: 'count', population: 'Population' }]
    });
    expect(Engine.demoTable('us').rows).toEqual(Engine.demoTable().rows);
    expect(Engine.demoAssignment('us').location).toBe('State');
    const restored = Engine.buildSnapshot(Engine.demoTable('us'), Engine.demoAssignment('us'), usCatalog());
    expect(restored.rows.find(function (row) { return row.locationText === 'CA'; }).regionName).toBe('California');
    expect(restored.canOpen).toBe(true);
  });

  test('world demo ranks come only from the country fixture', () => {
    const built = Engine.buildSnapshot(Engine.demoTable('world'), Engine.demoAssignment('world'), shippedWorld());
    expect(built.canOpen).toBe(true);
    expect(built.rows.map(function (row) { return row.locationText; }).sort()).toEqual(['AUS', 'CAN', 'DEU', 'FRA', 'GBR', 'JPN', 'MEX', 'USA']);
    expect(built.rows.every(function (row) { return row.regionId.indexOf('us-') !== 0; })).toBe(true);
    const count = Engine.viewModel(built, 0, 'count', 'dark', 'au');
    const rate = Engine.viewModel(built, 0, 'rate', 'dark', 'au');
    expect(rate.rows.find(function (row) { return row.name === 'Canada'; }).primary).toBe('5.0');
    expect(rate.rows.find(function (row) { return row.name === 'Canada'; }).rank).toBe(1);
    const australiaCount = count.rows.find(function (row) { return row.name === 'Australia'; });
    const australiaRate = rate.rows.find(function (row) { return row.name === 'Australia'; });
    expect(australiaRate.primary).toBe('1.0');
    expect(australiaCount.rank).toBeGreaterThan(australiaRate.rank);
    expect(rate.selected.id).toBe(australiaRate.id);
    expect(count.chart.colorAxis.showInLegend).toBe(false);
    expect(rate.chart.colorAxis.showInLegend).toBe(true);
    expect(rate.chart.colorAxis.stops.length).toBeGreaterThan(0);
    expect(rate.chart.colorAxis.dataClasses).toBe(null);
  });

  test('a location column with no matches stays closed', () => {
    const none = countryRow([['Atlantis', 5, 1000]]);
    expect(none.canOpen).toBe(false);
    expect(none.matched).toBe(0);
    expect(none.unmatched).toBe(1);
    expect(Engine.reviewLine(none)).toBe('0 of 1 matched · 1 unmatched · 0 usable values · 0 rates');
  });
});

describe('shipped map files', () => {
  test('local US and world TopoJSON join the verified keys', () => {
    const us = JSON.parse(fs.readFileSync(path.join(__dirname, 'mapdata', 'us-all.topo.json'), 'utf8'));
    const world = JSON.parse(fs.readFileSync(path.join(__dirname, 'mapdata', 'world.topo.json'), 'utf8'));
    const states = Engine.catalogFromTopology(us, 'us');
    const countries = Engine.catalogFromTopology(world, 'world');
    expect(Engine.matchToken(states, 'CA').id).toBe('us-ca');
    expect(Engine.matchToken(states, 'Wyoming').id).toBe('us-wy');
    expect(Engine.matchToken(states, 'DC').name).toBe('District of Columbia');
    expect(Engine.matchToken(countries, 'CAN').name).toBe('Canada');
    expect(Engine.matchToken(countries, 'CA').name).toBe('Canada');
    expect(Engine.matchToken(countries, 'CHN').name).toBe('China');
    expect(us.copyright).toContain('Natural Earth');
    expect(world.copyright).toContain('Natural Earth');
  });
});

describe('live Highcharts map files', () => {
  test('US and world TopoJSON use the verified keys and Natural Earth credit', async () => {
    const us = await getJson(Engine.PRESETS.us.sourceUrl);
    const world = await getJson(Engine.PRESETS.world.sourceUrl);
    const states = Engine.catalogFromTopology(us, 'us');
    const countries = Engine.catalogFromTopology(world, 'world');
    expect(states.ok).toBe(true);
    expect(countries.ok).toBe(true);
    expect(Engine.matchToken(states, 'CA').id).toBe('us-ca');
    expect(Engine.matchToken(states, 'Wyoming').id).toBe('us-wy');
    expect(Engine.matchToken(states, 'DC').name).toBe('District of Columbia');
    expect(Engine.matchToken(countries, 'CAN').id).toBe('ca');
    expect(Engine.matchToken(countries, 'CA').name).toBe('Canada');
    expect(Engine.matchToken(countries, 'CHN').name).toBe('China');
    expect(us.copyright).toContain('Natural Earth');
    expect(world.copyrightShort).toBe('Natural Earth');
    expect(world.copyrightUrl).toContain('naturalearthdata.com');
    expect(us.objects.default.geometries[0].properties['hc-key']).toBeTruthy();
    expect(world.objects.default.geometries[0].properties['iso-a3']).toBeTruthy();
  }, 20000);
});
