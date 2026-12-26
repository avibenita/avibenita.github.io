/** @jest-environment node */
const fs = require('fs');
const path = require('path');
const Engine = require('./geographic-analysis-engine.js');

function topo(properties, copyright) {
  return {
    copyright: copyright || 'Copyright (c) 2026 Highsoft AS, Based on data from Natural Earth',
    copyrightShort: 'Natural Earth',
    copyrightUrl: 'http://www.naturalearthdata.com',
    objects: { default: { geometries: properties.map(function (props) { return { properties: props }; }) } }
  };
}

function usCatalog() {
  return Engine.catalogFromTopology(topo([
    { 'hc-key': 'us-ca', 'hc-a2': 'CA', 'postal-code': 'CA', name: 'California', type: 'State' },
    { 'hc-key': 'us-or', 'hc-a2': 'OR', 'postal-code': 'OR', name: 'Oregon', type: 'State' },
    { 'hc-key': 'us-tx', 'hc-a2': 'TX', 'postal-code': 'TX', name: 'Texas', type: 'State' },
    { 'hc-key': 'us-dc', 'hc-a2': 'DC', 'postal-code': 'DC', name: 'District of Columbia', type: 'Federal District' }
  ]), 'us');
}

function worldCatalog() {
  return Engine.catalogFromTopology(topo([
    { 'hc-key': 'ca', 'hc-a2': 'CA', 'iso-a2': 'CA', 'iso-a3': 'CAN', name: 'Canada' },
    { 'hc-key': 'us', 'hc-a2': 'US', 'iso-a2': 'US', 'iso-a3': 'USA', name: 'United States of America' },
    { 'hc-key': 'gb', 'hc-a2': 'GB', 'iso-a2': 'GB', 'iso-a3': 'GBR', name: 'United Kingdom' }
  ]), 'world');
}

function acceptanceTable() {
  return {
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

function acceptanceAssignment(extra) {
  return Object.assign({
    layerId: 'us',
    geography: 'State',
    statistic: 'count',
    measure: 'Value',
    group: '',
    acknowledged: true
  }, extra || {});
}

function area(view, key) {
  return view.areas.filter(function (item) { return item.areaKey === key; })[0];
}

function realTopo(name) {
  var candidates = [
    path.join(__dirname, '../../map-charts/dialogs/mapdata', name),
    path.join(__dirname, '../map-charts/mapdata', name)
  ];
  for (var i = 0; i < candidates.length; i += 1) {
    if (fs.existsSync(candidates[i])) return JSON.parse(fs.readFileSync(candidates[i], 'utf8'));
  }
  throw new Error('Missing ' + name);
}

describe('Geographic Analysis matching and summaries', function () {
  test('acceptance A matches 4 of 6 US rows and summarizes CA and OR', function () {
    var catalog = usCatalog();
    var table = acceptanceTable();
    var matched = Engine.matchRows(table, acceptanceAssignment(), catalog, null);
    expect(matched.counts.matched).toBe(4);
    expect(matched.total).toBe(6);
    expect(Engine.formatMatchPercent(matched.counts.matched, matched.total)).toBe('66.7%');
    expect(matched.areaCount).toBe(2);
    expect(matched.counts.unknown).toBe(1);
    expect(matched.counts.blank).toBe(1);
    expect(matched.records[0].sourceRow).toBe(2);
    expect(matched.records[0].match.id).toBe('us-ca');
    expect(matched.records[1].match.id).toBe('us-ca');

    var snapshot = Engine.buildSnapshot(table, acceptanceAssignment(), catalog, null);
    expect(snapshot.ok).toBe(true);
    expect(Object.isFrozen(snapshot)).toBe(true);

    var counts = Engine.viewModel(snapshot, { statistic: 'count' });
    var california = area(counts, 'us-ca');
    var oregon = area(counts, 'us-or');
    var texas = area(counts, 'us-tx');
    expect(california.count).toBe(3);
    expect(california.validN).toBe(2);
    expect(california.missing).toBe(1);
    expect(california.sum).toBe(30);
    expect(california.mean).toBe(15);
    expect(california.median).toBe(15);
    expect(oregon.value).toBe(1);
    expect(oregon.status).toBe('value');
    expect(texas.status).toBe('absent');
    expect(texas.value).toBe(null);

    var sums = Engine.viewModel(snapshot, { statistic: 'sum' });
    expect(area(sums, 'us-ca').value).toBe(30);
    expect(area(sums, 'us-or').value).toBe(0);
    expect(area(sums, 'us-or').status).toBe('zero');
    expect(area(sums, 'us-tx').status).toBe('absent');

    var means = Engine.viewModel(snapshot, { statistic: 'mean' });
    expect(area(means, 'us-ca').value).toBe(15);
    expect(area(means, 'us-or').value).toBe(0);

    var medians = Engine.viewModel(snapshot, { statistic: 'median' });
    expect(area(medians, 'us-ca').value).toBe(15);
    expect(area(medians, 'us-or').value).toBe(0);
    expect(counts.joinBy).toEqual(['hc-key', 'areaKey']);
  });

  test('acceptance B filters to the CA blank row and recovers A', function () {
    var catalog = usCatalog();
    var snapshot = Engine.buildSnapshot(acceptanceTable(), acceptanceAssignment({ statistic: 'mean' }), catalog, null);
    var filtered = Engine.viewModel(snapshot, { statistic: 'mean', onlySourceRows: [4] });
    var california = area(filtered, 'us-ca');
    expect(california.count).toBe(1);
    expect(california.validN).toBe(0);
    expect(california.missing).toBe(1);
    expect(california.mean).toBe(null);
    expect(california.value).toBe(null);
    expect(california.status).toBe('missing');
    expect(filtered.matchedRows).toBe(1);

    var restored = Engine.viewModel(snapshot, { statistic: 'mean' });
    expect(area(restored, 'us-ca').count).toBe(3);
    expect(area(restored, 'us-ca').validN).toBe(2);
    expect(area(restored, 'us-ca').mean).toBe(15);
    expect(area(restored, 'us-or').value).toBe(0);
    expect(restored.matchedRows).toBe(4);
  });

  test('median averages the middle pair and keeps a single observation', function () {
    expect(Engine.median([20, 10])).toBe(15);
    expect(Engine.median([9, 1, 2])).toBe(2);
    expect(Engine.median([0])).toBe(0);
    expect(Engine.median([])).toBe(null);
    expect(Engine.mean([10, 20])).toBe(15);
    expect(Engine.sum([10, 20])).toBe(30);
  });

  test('partial matches stay blocked until exclusions are acknowledged', function () {
    var catalog = usCatalog();
    var blocked = Engine.canRun(acceptanceTable(), acceptanceAssignment({ acknowledged: false }), catalog, null);
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toMatch(/Acknowledge/);
    var allowed = Engine.canRun(acceptanceTable(), acceptanceAssignment({ acknowledged: true }), catalog, null);
    expect(allowed.ok).toBe(true);
  });

  test('ambiguous aliases require review and unsupported input cannot run', function () {
    var catalog = Engine.catalogFromTopology(topo([
      { 'hc-key': 'us-aa', name: 'Springfield', type: 'State' },
      { 'hc-key': 'us-bb', name: 'Springfield', type: 'State' },
      { 'hc-key': 'us-ca', 'postal-code': 'CA', name: 'California', type: 'State' }
    ]), 'us');
    expect(catalog.ambiguous.springfield).toEqual(['us-aa', 'us-bb']);
    var table = {
      address: 'Places!A1:B3',
      headers: ['State', 'Value'],
      rows: [['Springfield', 4], ['CA', 2]]
    };
    var assignment = acceptanceAssignment({ acknowledged: true });
    var matched = Engine.matchRows(table, assignment, catalog, null);
    expect(matched.counts.ambiguous).toBe(1);
    expect(matched.records[0].match.status).toBe('ambiguous');
    expect(Engine.canRun(table, assignment, catalog, null).ok).toBe(false);

    var corrections = {};
    corrections[Engine.correctionScope(table.address, 'us')] = {
      springfield: { action: 'map', areaKey: 'us-aa' }
    };
    var reviewed = Engine.canRun(table, assignment, catalog, corrections);
    expect(reviewed.ok).toBe(true);
    expect(reviewed.matched.records[0].match.id).toBe('us-aa');

    var cities = {
      address: 'Cities!A1:B3',
      headers: ['City', 'Value'],
      rows: [['Seattle', 1], ['Portland', 2]]
    };
    var world = worldCatalog();
    var cityRun = Engine.canRun(cities, {
      layerId: 'world',
      geography: 'City',
      statistic: 'count',
      acknowledged: true
    }, world, null);
    expect(cityRun.ok).toBe(false);
    expect(cityRun.reason).toMatch(/No rows match/);
  });

  test('leading zeros stay in the key and do not match a shorter code', function () {
    expect(Engine.normalizeKey('  06 ')).toBe('06');
    var catalog = usCatalog();
    expect(Engine.matchToken(catalog, '06').status).toBe('unknown');
    expect(Engine.matchToken(catalog, 'CA').id).toBe('us-ca');
    expect(Engine.matchToken(catalog, ' california ').id).toBe('us-ca');
  });

  test('suggestions rank verified layers and require a choice when tied', function () {
    var catalogs = { us: usCatalog(), world: worldCatalog() };
    var suggestion = Engine.suggestRoles(acceptanceTable(), catalogs);
    expect(suggestion.ok).toBe(true);
    expect(suggestion.layerId).toBe('us');
    expect(suggestion.geography).toBe('State');

    var tied = Engine.suggestRoles({
      address: 'Codes!A1:B2',
      headers: ['Code', 'Value'],
      rows: [['CA', 1]]
    }, catalogs);
    expect(tied.ambiguous).toBe(true);
    expect(tied.layerId).toBe('');
  });

  test('real US and world topology expose verified hc-key joins', function () {
    var us = Engine.catalogFromTopology(realTopo('us-all.topo.json'), 'us');
    var world = Engine.catalogFromTopology(realTopo('world.topo.json'), 'world');
    expect(us.ok).toBe(true);
    expect(world.ok).toBe(true);
    expect(us.features.length).toBe(51);
    expect(world.features.length).toBeGreaterThan(200);
    expect(Engine.matchToken(us, 'CA').id).toBe('us-ca');
    expect(Engine.matchToken(us, 'California').id).toBe('us-ca');
    expect(Engine.matchToken(us, 'Washington DC').id).toBe('us-dc');
    expect(Engine.matchToken(world, 'USA').id).toBe('us');
    expect(Engine.matchToken(world, 'Canada').id).toBe('ca');
    expect(us.joinBy).toEqual(['hc-key', 'areaKey']);
    expect(us.copyrightShort).toBe('Natural Earth');
    var snapshot = Engine.buildSnapshot(acceptanceTable(), acceptanceAssignment(), us, null);
    var view = Engine.viewModel(snapshot, { statistic: 'sum' });
    var points = Engine.seriesPoints(view);
    expect(points.length).toBe(51);
    expect(points.filter(function (point) { return point.areaKey === 'us-ca'; })[0].value).toBe(30);
    expect(points.filter(function (point) { return point.areaKey === 'us-or'; })[0].value).toBe(0);
    expect(points.filter(function (point) { return point.areaKey === 'us-tx'; })[0].value).toBe(null);
  });

  test('corrections stay scoped to the range and layer', function () {
    var catalog = usCatalog();
    var table = acceptanceTable();
    var corrections = {};
    corrections[Engine.correctionScope(table.address, 'us')] = {
      unknown: { action: 'map', areaKey: 'us-tx' }
    };
    var matched = Engine.matchRows(table, acceptanceAssignment(), catalog, corrections);
    expect(matched.counts.matched).toBe(5);
    expect(matched.records[4].match.id).toBe('us-tx');
    var other = Engine.matchRows(table, acceptanceAssignment({ layerId: 'world' }), worldCatalog(), corrections);
    expect(other.records[4].match.status).toBe('unknown');
  });

  test('empty groups and missing numeric text stay distinct from zero', function () {
    var catalog = usCatalog();
    var table = {
      address: 'Groups!A1:C4',
      headers: ['State', 'Value', 'Region'],
      rows: [['CA', 0, 'West'], ['OR', 'n/a', 'East'], ['CA', 4, 'West']]
    };
    var snapshot = Engine.buildSnapshot(table, acceptanceAssignment({
      statistic: 'mean',
      group: 'Region',
      acknowledged: true
    }), catalog, null);
    var west = Engine.viewModel(snapshot, { statistic: 'mean', group: 'West' });
    expect(area(west, 'us-ca').value).toBe(2);
    expect(area(west, 'us-ca').validN).toBe(2);
    var east = Engine.viewModel(snapshot, { statistic: 'mean', group: 'East' });
    expect(area(east, 'us-or').status).toBe('missing');
    expect(area(east, 'us-or').value).toBe(null);
    var none = Engine.viewModel(snapshot, { statistic: 'mean', group: 'North' });
    expect(none.empty).toBe(true);
    expect(Engine.parseNumeric('1,5').ok).toBe(false);
    expect(Engine.parseNumeric(0).value).toBe(0);
    expect(Engine.groupColumns(acceptanceTable(), 'State', '')).toEqual([]);
    expect(Engine.groupColumns(table, 'State', 'Value')).toEqual(['Region']);
  });
});
