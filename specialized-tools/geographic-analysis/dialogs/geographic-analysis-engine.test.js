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
    { 'hc-key': 'us-wa', 'hc-a2': 'WA', 'postal-code': 'WA', name: 'Washington', type: 'State' },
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
    address: 'Orders!A1:C5',
    headers: ['State', 'Sales', 'Cost'],
    rows: [
      ['CA', 100, 60],
      ['California', 900, 810],
      ['CA', '', 20],
      ['OR', 0, 0]
    ]
  };
}

function salesAssignment(extra) {
  return Object.assign({
    layerId: 'us',
    geography: 'State',
    mode: 'single',
    statistic: 'sum',
    measure: 'Sales',
    group: ''
  }, extra || {});
}

function marginAssignment(extra) {
  return Object.assign({
    layerId: 'us',
    geography: 'State',
    mode: 'calculated',
    measureName: 'Margin',
    format: 'percentage',
    expression: '(SUM(c1)-SUM(c2))/SUM(c1)',
    group: ''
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
  test('acceptance Sales gives CA sum 1000, N 2, mean 500 and OR N 1', function () {
    var catalog = usCatalog();
    var table = acceptanceTable();
    var matched = Engine.matchRows(table, salesAssignment(), catalog, null);
    expect(matched.counts.matched).toBe(4);
    expect(matched.total).toBe(4);
    expect(Engine.formatMatchPercent(matched.counts.matched, matched.total)).toBe('100.0%');
    expect(matched.areaCount).toBe(2);
    expect(matched.records[0].sourceRow).toBe(2);
    expect(matched.records[0].match.id).toBe('us-ca');
    expect(matched.records[1].match.id).toBe('us-ca');

    var snapshot = Engine.buildSnapshot(table, salesAssignment(), catalog, null);
    expect(snapshot.ok).toBe(true);
    expect(Object.isFrozen(snapshot)).toBe(true);

    var sums = Engine.viewModel(snapshot, {});
    var california = area(sums, 'us-ca');
    var oregon = area(sums, 'us-or');
    var texas = area(sums, 'us-tx');
    expect(california.value).toBe(1000);
    expect(california.validN).toBe(2);
    expect(california.mean).toBe(500);
    expect(california.missing).toBe(1);
    expect(oregon.validN).toBe(1);
    expect(oregon.value).toBe(0);
    expect(oregon.status).toBe('zero');
    expect(texas.status).toBe('absent');
    expect(texas.value).toBe(null);

    var counts = Engine.viewModel(Engine.buildSnapshot(table, salesAssignment({ statistic: 'n' }), catalog, null), {});
    expect(area(counts, 'us-ca').value).toBe(2);
    expect(area(counts, 'us-or').value).toBe(1);

    var means = Engine.viewModel(Engine.buildSnapshot(table, salesAssignment({ statistic: 'mean' }), catalog, null), {});
    expect(area(means, 'us-ca').value).toBe(500);
    expect(area(means, 'us-or').value).toBe(0);
    expect(sums.joinBy).toEqual(['hc-key', 'areaKey']);
  });

  test('acceptance Margin uses two complete CA records and leaves OR unavailable', function () {
    var catalog = usCatalog();
    var table = acceptanceTable();
    var snapshot = Engine.buildSnapshot(table, marginAssignment(), catalog, null);
    expect(snapshot.ok).toBe(true);
    var view = Engine.viewModel(snapshot, {});
    var california = area(view, 'us-ca');
    var oregon = area(view, 'us-or');
    expect(california.validN).toBe(2);
    expect(california.omitted).toBe(1);
    expect(california.value).toBe(0.13);
    expect(california.status).toBe('value');
    expect(oregon.status).toBe('unavailable');
    expect(oregon.reason).toBe('Zero denominator');
    expect(oregon.value).toBe(null);
    var rowAverage = ((100 - 60) / 100 + (900 - 810) / 900) / 2;
    expect(california.value).not.toBe(rowAverage);
    expect(view.total).toBe(0.13);
  });

  test('geography alone, nonnumeric fields, unresolved layers, and invalid formulas cannot run', function () {
    var catalog = usCatalog();
    var table = acceptanceTable();
    expect(Engine.canRun(table, { layerId: 'us', geography: 'State', mode: 'single' }, catalog, null).ok).toBe(false);
    expect(Engine.canRun(table, salesAssignment({ measure: 'State' }), catalog, null).ok).toBe(false);
    expect(Engine.canRun(table, salesAssignment({ layerId: '' }), catalog, null).ok).toBe(false);
    expect(Engine.canRun(table, marginAssignment({ expression: 'Sales-Cost' }), catalog, null).ok).toBe(false);
    expect(Engine.canRun(table, marginAssignment({ expression: 'SUM(c1)+eval(1)' }), catalog, null).ok).toBe(false);
    expect(Engine.parseExpression('SUM(c9)', table.headers).ok).toBe(false);
    expect(Engine.numericColumns(table, 'State')).toEqual(['Sales', 'Cost']);
  });

  test('median averages the middle pair and keeps a single observation', function () {
    expect(Engine.median([20, 10])).toBe(15);
    expect(Engine.median([9, 1, 2])).toBe(2);
    expect(Engine.median([0])).toBe(0);
    expect(Engine.median([])).toBe(null);
    expect(Engine.mean([10, 20])).toBe(15);
    expect(Engine.sum([10, 20])).toBe(30);
    expect(Engine.min([4, -2, 9])).toBe(-2);
    expect(Engine.max([4, -2, 9])).toBe(9);
  });

  test('unresolved rows stay blocked until they are corrected or excluded', function () {
    var catalog = usCatalog();
    var table = {
      address: 'States!A1:B4',
      headers: ['State', 'Sales'],
      rows: [['CA', 10], ['unknown', 50], ['', 8]]
    };
    var assignment = salesAssignment();
    var blocked = Engine.canRun(table, assignment, catalog, null);
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toMatch(/Correct or exclude/);
    var corrections = {};
    corrections[Engine.correctionScope(table.address, 'us')] = {
      unknown: { action: 'exclude' },
      '': { action: 'exclude' }
    };
    var allowed = Engine.canRun(table, assignment, catalog, corrections);
    expect(allowed.ok).toBe(true);
    expect(allowed.matched.counts.excluded).toBe(2);
    expect(allowed.matched.counts.matched).toBe(1);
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
      headers: ['State', 'Sales'],
      rows: [['Springfield', 4], ['CA', 2]]
    };
    var assignment = salesAssignment();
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
      headers: ['City', 'Sales'],
      rows: [['Seattle', 1], ['Portland', 2]]
    };
    var cityRun = Engine.canRun(cities, {
      layerId: 'world',
      geography: 'City',
      mode: 'single',
      statistic: 'sum',
      measure: 'Sales'
    }, worldCatalog(), null);
    expect(cityRun.ok).toBe(false);
    expect(cityRun.reason).toMatch(/Correct or exclude|Keep at least one/);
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
      headers: ['Code', 'Sales'],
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
    var snapshot = Engine.buildSnapshot(acceptanceTable(), salesAssignment(), us, null);
    var view = Engine.viewModel(snapshot, {});
    var points = Engine.seriesPoints(view);
    expect(points.length).toBe(51);
    expect(points.filter(function (point) { return point.areaKey === 'us-ca'; })[0].value).toBe(1000);
    expect(points.filter(function (point) { return point.areaKey === 'us-or'; })[0].value).toBe(0);
    expect(points.filter(function (point) { return point.areaKey === 'us-tx'; })[0].value).toBe(null);
  });

  test('corrections stay scoped to the range and layer', function () {
    var catalog = usCatalog();
    var table = {
      address: 'States!A1:B3',
      headers: ['State', 'Sales'],
      rows: [['CA', 10], ['unknown', 50]]
    };
    var corrections = {};
    corrections[Engine.correctionScope(table.address, 'us')] = {
      unknown: { action: 'map', areaKey: 'us-tx' }
    };
    var matched = Engine.matchRows(table, salesAssignment(), catalog, corrections);
    expect(matched.counts.matched).toBe(2);
    expect(matched.records[1].match.id).toBe('us-tx');
    var other = Engine.matchRows(table, salesAssignment({ layerId: 'world' }), worldCatalog(), corrections);
    expect(other.records[1].match.status).toBe('unknown');
  });

  test('empty groups, missing numbers, negative results, and a constant map stay distinct', function () {
    var catalog = usCatalog();
    var table = {
      address: 'Groups!A1:D5',
      headers: ['State', 'Sales', 'Cost', 'Region'],
      rows: [['CA', 0, 4, 'West'], ['OR', 'n/a', 1, 'East'], ['CA', 4, 1, 'West'], ['WA', 5, 5, 'West']]
    };
    var snapshot = Engine.buildSnapshot(table, salesAssignment({
      statistic: 'mean',
      group: 'Region'
    }), catalog, null);
    var west = Engine.viewModel(snapshot, { group: 'West' });
    expect(area(west, 'us-ca').value).toBe(2);
    expect(area(west, 'us-ca').validN).toBe(2);
    var east = Engine.viewModel(snapshot, { group: 'East' });
    expect(area(east, 'us-or').status).toBe('missing');
    expect(area(east, 'us-or').validN).toBe(0);
    expect(area(east, 'us-or').value).toBe(null);
    var none = Engine.viewModel(snapshot, { group: 'North' });
    expect(none.empty).toBe(true);
    expect(Engine.parseNumeric('1,5').ok).toBe(false);
    expect(Engine.parseNumeric(0).value).toBe(0);

    var diff = Engine.buildSnapshot(table, {
      layerId: 'us',
      geography: 'State',
      mode: 'calculated',
      measureName: 'Gap',
      format: 'number',
      expression: 'SUM(c1)-SUM(c2)'
    }, catalog, null);
    var gap = Engine.viewModel(diff, {});
    expect(area(gap, 'us-ca').value).toBe(-1);
    expect(gap.scale.min).toBe(-1);

    var constant = Engine.buildSnapshot({
      address: 'Flat!A1:B3',
      headers: ['State', 'Sales'],
      rows: [['CA', 7], ['OR', 7]]
    }, salesAssignment(), catalog, null);
    expect(Engine.viewModel(constant, {}).scale.kind).toBe('constant');
    expect(Engine.replyIsCurrent(3, 3)).toBe(true);
    expect(Engine.replyIsCurrent(3, 4)).toBe(false);
  });

  test('Retail-50 demo matches 50 US states and keeps pooled sales and margin', function () {
    var us = Engine.catalogFromTopology(realTopo('us-all.topo.json'), 'us');
    var world = Engine.catalogFromTopology(realTopo('world.topo.json'), 'world');
    var table = Engine.demoTable();
    expect(table.headers).toEqual(['State', 'Month', 'Sales_USD', 'Cost_USD']);
    expect(table.rows).toHaveLength(600);
    expect(table.source).toBe('demo');
    expect(table.datasetId).toBe('retail-50');
    expect(table.address).toBe('');
    expect(table.rows.some(function (row) { return row[0] === 'Alaska'; })).toBe(true);
    expect(table.rows.some(function (row) { return row[0] === 'Hawaii'; })).toBe(true);
    var score = Engine.scoreSelectedGeography(table, 0, { us: us, world: world });
    expect(score.ok).toBe(true);
    expect(score.layerId).toBe('us');
    expect(score.best.matchedRows).toBe(600);
    expect(score.best.areaCount).toBe(50);
    var sales = Engine.viewModel(Engine.buildSnapshot(table, Engine.demoAssignment(), us, null), {});
    expect(area(sales, 'us-ca').value).toBe(12200000);
    expect(sales.total).toBe(244732000);
    var margin = Engine.viewModel(Engine.buildSnapshot(table, marginAssignment({
      geographyIndex: 0,
      checkedIds: ['c2', 'c3'],
      expression: '(SUM(c2)-SUM(c3))/SUM(c2)'
    }), us, null), {});
    expect(area(margin, 'us-ca').value).toBeCloseTo(0.0950327868852459, 10);
    expect(area(margin, 'us-co').value).toBeCloseTo(0.2650327868852459, 10);
    expect(margin.total).toBeCloseTo(0.14514744291715018, 10);
    var january = Engine.viewModel(Engine.buildSnapshot(table, Engine.demoAssignment(), us, null), { group: '2026-01' });
    expect(area(january, 'us-ca').value).toBe(820000);
    var januaryMargin = Engine.viewModel(Engine.buildSnapshot(table, marginAssignment({
      geographyIndex: 0,
      checkedIds: ['c2', 'c3'],
      expression: '(SUM(c2)-SUM(c3))/SUM(c2)',
      group: 'Month',
      groupIndex: 1
    }), us, null), { group: '2026-01' });
    expect(area(januaryMargin, 'us-ca').value).toBeCloseTo(0.07, 10);
    var blocked = Engine.acceptWorksheetUpdate(table, { source: 'excel', rows: new Array(499) }, { demoLocked: true });
    expect(blocked.accept).toBe(false);
    expect(Engine.acceptWorksheetUpdate(table, { source: 'excel' }, { demoLocked: true, explicitRange: true }).accept).toBe(true);

    var renamed = {
      address: table.address,
      headers: ['X', 'Month', 'Sales_USD', 'Cost_USD'],
      rows: table.rows
    };
    var renamedScore = Engine.scoreSelectedGeography(renamed, 0, { us: us, world: world });
    expect(renamedScore.layerId).toBe('us');
    expect(renamedScore.best.matchedRows).toBe(600);

    var unknown = {
      address: table.address,
      headers: table.headers,
      rows: table.rows.map(function (row, index) {
        return index === 5 ? ['Atlantis', row[1], row[2], row[3]] : row.slice();
      })
    };
    var partial = Engine.scoreSelectedGeography(unknown, 0, { us: us, world: world });
    expect(partial.partial).toBe(true);
    expect(partial.best.matchedRows).toBe(599);
    expect(Engine.canRun(unknown, salesAssignment(), us, null).ok).toBe(false);

    var arbitrary = {
      address: 'Orders!A1:B3',
      headers: ['State', 'Sales'],
      rows: [['Narnia', 1], ['Atlantis', 2]]
    };
    expect(Engine.scoreSelectedGeography(arbitrary, 0, { us: us, world: world }).none).toBe(true);

    var codes = {
      address: 'Codes!A1:B2',
      headers: ['Code', 'Sales'],
      rows: [['CA', 1]]
    };
    var tied = Engine.scoreSelectedGeography(codes, 0, { us: us, world: world });
    expect(tied.ambiguous).toBe(true);
    expect(Engine.matchToken(us, 'CA').name).toBe('California');
    expect(Engine.matchToken(world, 'CA').name).toBe('Canada');

    var numeric = {
      address: 'Fips!A1:B2',
      headers: ['Code', 'Sales'],
      rows: [['06', 1], ['41', 2]]
    };
    expect(Engine.scoreSelectedGeography(numeric, 0, { us: us, world: world }).none).toBe(true);

    var duplicates = {
      address: 'Dup!A1:C3',
      headers: ['State', 'State', 'Sales'],
      rows: [['CA', 'Oregon', 10], ['WA', 'Washington', 20]]
    };
    expect(Engine.matchRows(duplicates, salesAssignment({
      geography: 'State',
      geographyIndex: 1,
      measure: 'Sales',
      measureIndex: 2
    }), us, null).records[0].match.id).toBe('us-or');
  });

  test('validation brief matches assets, confirmations, and review corrections', function () {
    var us = Engine.catalogFromTopology(realTopo('us-all.topo.json'), 'us');
    var world = Engine.catalogFromTopology(realTopo('world.topo.json'), 'world');
    expect(us.version).toBe('2.3.3');
    expect(world.version).toBe('2.3.3');
    expect(us.lookupVersion).toBe('us:2.3.3');
    expect(us.joinBy).toEqual(['hc-key', 'areaKey']);
    expect(world.joinBy).toEqual(['hc-key', 'areaKey']);

    var ca = {
      address: 'Codes!A1:B2',
      headers: ['Code', 'Sales'],
      rows: [['CA', 1]]
    };
    var tied = Engine.scoreSelectedGeography(ca, 0, { us: us, world: world });
    expect(tied.needsConfirm).toBe(true);
    expect(Engine.matchToken(us, 'CA').name).toBe('California');
    expect(Engine.matchToken(world, 'CA').name).toBe('Canada');

    var reviewTable = {
      address: 'States!A1:B6',
      headers: ['State', 'Sales'],
      rows: [['CA', 10], ['California', 20], ['OR', 30], ['', 40], ['Calfornia', 50]]
    };
    var matched = Engine.matchRows(reviewTable, salesAssignment(), us, null);
    expect(matched.counts.matched).toBe(3);
    expect(matched.total).toBe(5);
    expect(matched.areaCount).toBe(2);
    expect(Engine.canRun(reviewTable, salesAssignment(), us, null).ok).toBe(false);

    var corrections = {};
    corrections[Engine.correctionScope(reviewTable.address, 'us')] = {
      calfornia: { action: 'map', areaKey: 'us-ca' },
      '': { action: 'exclude' }
    };
    var reviewed = Engine.canRun(reviewTable, salesAssignment(), us, corrections);
    expect(reviewed.ok).toBe(true);
    expect(reviewed.matched.counts.matched).toBe(4);
    expect(reviewed.matched.counts.excluded).toBe(1);
    expect(reviewed.matched.areaCount).toBe(2);

    var changed = {
      address: reviewTable.address,
      headers: reviewTable.headers,
      rows: [['CA', 10], ['California', 20], ['OR', 30], ['', 40], ['Oregon', 50]]
    };
    expect(Engine.geographyFingerprint(reviewTable, salesAssignment())).not.toBe(
      Engine.geographyFingerprint(changed, salesAssignment())
    );

    var renamed = {
      address: 'Orders!A1:B3',
      headers: ['X', 'Sales'],
      rows: [['California', 1], ['Oregon', 2]]
    };
    expect(Engine.scoreSelectedGeography(renamed, 0, { us: us, world: world }).layerId).toBe('us');

    var numeric = {
      address: 'Ids!A1:B3',
      headers: ['Id', 'Sales'],
      rows: [[6, 1], [41, 2]]
    };
    expect(Engine.identifierText(6, '06').text).toBe('06');
    expect(Engine.scoreSelectedGeography(numeric, 0, { us: us, world: world }).none).toBe(true);

    var identical = {
      address: 'Same!A1:B3',
      headers: ['State', 'Sales'],
      rows: [['California', 1], ['California', 2]]
    };
    var same = Engine.matchRows(identical, salesAssignment(), us, null);
    expect(same.counts.matched).toBe(2);
    expect(same.areaCount).toBe(1);
    expect(Engine.distinctGeographyLabels(identical, 0)[0].frequency).toBe(2);

    var invalid = {
      address: 'Bad!A1:B3',
      headers: ['State', 'Sales'],
      rows: [['Narnia', 1], ['#N/A', 2]]
    };
    expect(Engine.scoreSelectedGeography(invalid, 0, { us: us, world: world }).none).toBe(true);
    expect(Engine.matchToken(us, '#N/A').reason).toMatch(/error/);
    expect(Engine.cellAddress(reviewTable, 0, 0)).toBe('States!A2');
  });

  test('verified Canada, Israel, and France layers match their own keys', function () {
    var canada = Engine.catalogFromTopology(realTopo('ca-all.topo.json'), 'ca');
    var israel = Engine.catalogFromTopology(realTopo('il-all.topo.json'), 'il');
    var france = Engine.catalogFromTopology(realTopo('fr-all.topo.json'), 'fr');
    expect(canada.version).toBe('2.3.3');
    expect(israel.version).toBe('2.3.3');
    expect(france.version).toBe('2.3.3');
    expect(canada.features.length).toBe(13);
    expect(israel.features.length).toBe(6);
    expect(france.features.length).toBe(18);
    expect(canada.joinBy).toEqual(['hc-key', 'areaKey']);
    expect(Engine.matchToken(canada, 'ON').name).toBe('Ontario');
    expect(Engine.matchToken(canada, 'Quebec').id).toBe('ca-qc');
    expect(Engine.matchToken(israel, 'Jerusalem').id).toBe('il-jm');
    expect(Engine.matchToken(france, 'FR-IDF').name).toBe('Île-de-France');
    expect(Engine.matchToken(canada, 'New Caledonia').status).toBe('unknown');
    var index = {
      layers: {
        ca: {
          title: canada.title,
          version: canada.version,
          features: canada.features
        }
      }
    };
    expect(Engine.catalogFromIndex(index, 'ca').features.length).toBe(13);
    expect(Engine.geometryFile('fr')).toBe('fr-all.topo.json');
  });

  test('retail Country codes match 474 of 499 world rows across 27 areas', function () {
    var world = Engine.catalogFromTopology(realTopo('world.topo.json'), 'world');
    var us = Engine.catalogFromTopology(realTopo('us-all.topo.json'), 'us');
    var ca = Engine.catalogFromTopology(realTopo('ca-all.topo.json'), 'ca');
    var il = Engine.catalogFromTopology(realTopo('il-all.topo.json'), 'il');
    var fr = Engine.catalogFromTopology(realTopo('fr-all.topo.json'), 'fr');
    var frequencies = {
      as: 17, br: 18, bu: 17, cn: 18, dk: 17, es: 17, fm: 18, fo: 18, fr: 18,
      gb: 17, gl: 17, gr: 17, gu: 17, in: 18, jp: 18, ki: 18, mp: 17, mv: 17,
      mx: 18, ph: 18, pt: 18, sc: 18, sh: 17, sp: 17, sw: 18, um: 18, us: 18
    };
    var rows = [];
    var i;
    for (i = 0; i < 25; i += 1) rows.push(['', 10 + i]);
    Object.keys(frequencies).forEach(function (code) {
      var n;
      for (n = 0; n < frequencies[code]; n += 1) rows.push([code, 20 + n]);
    });
    expect(rows).toHaveLength(499);
    var table = {
      address: "'Retail data'!A1:B500",
      headers: ['Country', 'Competitor Distance (km)'],
      rows: rows
    };
    var catalogs = { us: us, world: world, ca: ca, il: il, fr: fr };
    var score = Engine.scoreSelectedGeography(table, 0, catalogs);
    expect(score.layerId).toBe('world');
    expect(score.needsConfirm).toBe(false);
    var matched = Engine.matchRows(table, {
      layerId: 'world',
      geography: 'Country',
      geographyIndex: 0,
      mode: 'single',
      statistic: 'mean',
      measure: 'Competitor Distance (km)',
      measureIndex: 1
    }, world, null);
    expect(matched.counts.matched).toBe(474);
    expect(matched.counts.blank).toBe(25);
    expect(matched.areaCount).toBe(27);
    expect(Engine.reviewItems(matched)).toHaveLength(1);
    var excluded = {};
    excluded[Engine.correctionScope(table.address, 'world')] = { '': { action: 'exclude' } };
    var ready = Engine.matchRows(table, {
      layerId: 'world',
      geography: 'Country',
      geographyIndex: 0,
      mode: 'single',
      statistic: 'mean',
      measure: 'Competitor Distance (km)',
      measureIndex: 1
    }, world, excluded);
    expect(ready.counts.matched).toBe(474);
    expect(ready.counts.excluded).toBe(25);
    var view = Engine.viewModel(Engine.buildSnapshot(table, {
      layerId: 'world',
      geography: 'Country',
      geographyIndex: 0,
      mode: 'single',
      statistic: 'mean',
      measure: 'Competitor Distance (km)',
      measureIndex: 1,
    }, world, excluded), {});
    expect(view.matchedRows).toBe(474);
    expect(area(view, 'as').validN).toBeGreaterThan(0);
  });

  test('Canada provinces aggregate a non-world layer end to end', function () {
    var canada = Engine.catalogFromTopology(realTopo('ca-all.topo.json'), 'ca');
    var table = {
      address: 'Canada!A1:B4',
      headers: ['Province', 'Sales'],
      rows: [['ON', 10], ['Ontario', 30], ['QC', 5], ['Quebec', 15]]
    };
    var snapshot = Engine.buildSnapshot(table, {
      layerId: 'ca',
      geography: 'Province',
      geographyIndex: 0,
      mode: 'single',
      statistic: 'mean',
      measure: 'Sales',
      measureIndex: 1
    }, canada, null);
    expect(snapshot.ok).toBe(true);
    var view = Engine.viewModel(snapshot, {});
    expect(area(view, 'ca-on').value).toBe(20);
    expect(area(view, 'ca-qc').value).toBe(10);
    expect(view.matchedRows).toBe(4);
  });

  test('the run payload keeps selected fields, row ids, and verified keys', function () {
    var payload = Engine.selectedPayload(acceptanceTable(), salesAssignment(), usCatalog(), null);
    expect(payload.ok).toBe(true);
    expect(payload.headers).toEqual(['State', 'Sales']);
    expect(payload.rowIds).toEqual([2, 3, 4, 5]);
    expect(payload.keys).toEqual(['us-ca', 'us-ca', 'us-ca', 'us-or']);
    expect(payload.formula).toBe('Sum(Sales)');
    expect(payload.rows[2][1]).toBe('');
  });

  test('Geo-Simple detection picks Country and World without confirming a partial match', function () {
    var catalogs = {
      us: Engine.catalogFromTopology(realTopo('us-all.topo.json'), 'us'),
      world: Engine.catalogFromTopology(realTopo('world.topo.json'), 'world'),
      ca: Engine.catalogFromTopology(realTopo('ca-all.topo.json'), 'ca'),
      il: Engine.catalogFromTopology(realTopo('il-all.topo.json'), 'il'),
      fr: Engine.catalogFromTopology(realTopo('fr-all.topo.json'), 'fr')
    };
    var retail = Engine.retailRecordingTable();
    expect(retail.rows).toHaveLength(499);
    expect(retail.headers[10]).toBe('Country');
    var detected = Engine.detectGeography(retail, catalogs);
    expect(detected.ok).toBe(true);
    expect(detected.geography).toBe('Country');
    expect(detected.layerId).toBe('world');
    expect(detected.column).toBe(10);
    var matched = Engine.matchRows(retail, {
      layerId: 'world',
      geography: 'Country',
      geographyIndex: 10,
      mode: 'single',
      statistic: 'mean',
      measure: 'Competitor Distance (km)',
      measureIndex: 5
    }, catalogs.world, null);
    expect(matched.counts.matched).toBe(474);
    expect(matched.counts.blank).toBe(25);
    expect(matched.areaCount).toBe(27);
    expect(Engine.reviewItems(matched)).toHaveLength(1);
    var samples = Engine.matchedSamples(retail, 10, catalogs.world);
    expect(samples.join(' ')).toMatch(/fo → Faroe Islands/);
    expect(samples.join(' ')).toMatch(/um → United States Minor Outlying Islands/);
    expect(samples.join(' ')).not.toMatch(/Afghanistan|Albania/);

    var renamed = {
      address: 'Places!A1:B3',
      headers: ['Place', 'Sales'],
      rows: [['Canada', 1], ['Japan', 2], ['France', 3]]
    };
    var renamedDetect = Engine.detectGeography(renamed, catalogs);
    expect(renamedDetect.ok).toBe(true);
    expect(renamedDetect.geography).toBe('Place');
    expect(renamedDetect.layerId).toBe('world');

    var ids = {
      address: 'Ids!A1:B3',
      headers: ['Id', 'Sales'],
      rows: [[6, 1], [41, 2], [12, 3]]
    };
    expect(Engine.detectGeography(ids, catalogs).none).toBe(true);

    var caOnly = {
      address: 'Codes!A1:B3',
      headers: ['Code', 'Sales'],
      rows: [['CA', 1], ['CA', 2]]
    };
    var caDetect = Engine.detectGeography(caOnly, catalogs);
    expect(caDetect.ambiguous).toBe(true);
    expect(caDetect.alternatives.some(function (item) { return item.layerId === 'us'; })).toBe(true);
    expect(caDetect.alternatives.some(function (item) { return item.layerId === 'world'; })).toBe(true);
    expect(Engine.matchToken(catalogs.us, 'CA').name).toBe('California');
    expect(Engine.matchToken(catalogs.world, 'CA').name).toBe('Canada');

    var twoFields = {
      address: 'Both!A1:C3',
      headers: ['Country', 'State', 'Sales'],
      rows: [['United States of America', 'California', 1], ['Canada', 'Ontario', 2]]
    };
    var two = Engine.detectGeography(twoFields, catalogs);
    expect(two.ambiguous).toBe(true);
    expect(two.alternatives.some(function (item) { return item.geography === 'Country'; })).toBe(true);
    expect(two.alternatives.some(function (item) { return item.geography === 'State'; })).toBe(true);

    var none = {
      address: 'Words!A1:B2',
      headers: ['Note', 'Sales'],
      rows: [['hello', 1], ['world', 2]]
    };
    expect(Engine.detectGeography(none, catalogs).none).toBe(true);

    var demo = Engine.demoTable();
    var demoDetect = Engine.detectGeography(demo, catalogs);
    expect(demoDetect.ok).toBe(true);
    expect(demoDetect.geography).toBe('State');
    expect(demoDetect.layerId).toBe('us');
    expect(demo.rows).toHaveLength(600);

    var full = {
      address: 'States!A1:B3',
      headers: ['State', 'Sales'],
      rows: [['California', 1], ['Oregon', 2], ['Washington', 3]]
    };
    expect(Engine.scoreSelectedGeography(full, 0, catalogs).layerId).toBe('us');
    expect(Engine.scoreSelectedGeography(full, 0, catalogs).needsConfirm).toBe(false);
    expect(Engine.canRun(full, {
      layerId: 'us',
      geography: 'State',
      geographyIndex: 0,
      mode: 'single',
      statistic: 'sum',
      measure: 'Sales',
      measureIndex: 1
    }, catalogs.us, null).ok).toBe(true);
  });

  test('discovery scans every column, keeps Region independent, and reports verified maps', function () {
    var catalogs = {
      us: Engine.catalogFromTopology(realTopo('us-all.topo.json'), 'us'),
      world: Engine.catalogFromTopology(realTopo('world.topo.json'), 'world'),
      ca: Engine.catalogFromTopology(realTopo('ca-all.topo.json'), 'ca'),
      il: Engine.catalogFromTopology(realTopo('il-all.topo.json'), 'il'),
      fr: Engine.catalogFromTopology(realTopo('fr-all.topo.json'), 'fr')
    };
    var retail = Engine.retailRecordingTable();
    var found = Engine.discoverGeography(retail, catalogs);
    expect(found.candidates).toHaveLength(1);
    expect(found.candidates[0].geography).toBe('Country');
    expect(found.candidates[0].letter).toBe('K');
    expect(found.candidates[0].best.layerId).toBe('world');
    expect(found.candidates[0].best.matchedRows).toBe(474);
    expect(found.candidates[0].best.areaCount).toBe(27);
    expect(found.total).toBe(499);
    var region = found.fields.filter(function (field) { return field.geography === 'Region'; })[0];
    expect(region.candidate).toBe(false);
    expect(region.groupable).toBe(true);
    expect(region.examples.join(' ')).toMatch(/North|South/);
    expect(found.maps.filter(function (map) { return map.verified; }).map(function (map) { return map.layerId; }).sort()).toEqual(['ca', 'fr', 'il', 'us', 'world']);
    expect(found.maps.filter(function (map) { return map.layerId === 'world'; })[0].works).toBe(true);
    expect(found.fields.filter(function (field) { return field.geography === 'Country'; })[0].layers.some(function (layer) {
      return layer.layerId === 'us' && layer.uniqueRate < 0.5;
    })).toBe(true);
    expect(found.maps.filter(function (map) { return map.layerId === 'us'; })[0].works).toBe(false);
    expect(found.maps.filter(function (map) { return map.layerId === 'us'; })[0].requirement).toMatch(/country value alone cannot locate/);

    var namedRegion = {
      address: 'Places!A1:C3',
      headers: ['Country', 'Region', 'Sales'],
      rows: [['United States of America', 'California', 1], ['United States of America', 'Oregon', 2], ['Canada', 'Washington', 3]]
    };
    var named = Engine.discoverGeography(namedRegion, catalogs);
    expect(named.fields.filter(function (field) { return field.geography === 'Region'; })[0].candidate).toBe(true);
    expect(named.detected.ambiguous).toBe(true);

    var zeros = {
      address: 'Codes!A1:B2',
      headers: ['Code', 'Sales'],
      rows: [['01', 1], ['02', 2]]
    };
    expect(Engine.normalizeKey('01')).toBe('01');
    expect(Engine.matchToken(catalogs.us, '01').status).not.toBe('matched');
    expect(Engine.discoverGeography(zeros, catalogs).candidates).toHaveLength(0);

    var failed = Engine.discoverGeography(retail, { us: catalogs.us });
    expect(failed.failedLayers).toEqual(expect.arrayContaining(['world', 'ca', 'il', 'fr']));
    expect(failed.maps.filter(function (map) { return map.layerId === 'world'; })[0].verified).toBe(false);
  });

  test('percentage change, named formulas, and a three-field returns adjustment', function () {
    var catalog = usCatalog();
    var table = Engine.demoTable();
    var us = Engine.catalogFromTopology(realTopo('us-all.topo.json'), 'us');
    var colorado = {
      layerId: 'us',
      geography: 'State',
      geographyIndex: 0,
      mode: 'calculated',
      checkedIds: ['c2', 'c3'],
      group: ''
    };
    var difference = Engine.viewModel(Engine.buildSnapshot(table, Object.assign({}, colorado, {
      measureName: 'Difference',
      format: 'number',
      expression: Engine.presetExpression('difference', 'c2', 'c3')
    }), us, null), {});
    var ratio = Engine.viewModel(Engine.buildSnapshot(table, Object.assign({}, colorado, {
      measureName: 'Ratio',
      format: 'ratio',
      expression: Engine.presetExpression('ratio', 'c2', 'c3')
    }), us, null), {});
    var change = Engine.viewModel(Engine.buildSnapshot(table, Object.assign({}, colorado, {
      measureName: 'Percentage change',
      format: 'percentage',
      expression: Engine.presetExpression('pctchange', 'c2', 'c3')
    }), us, null), {});
    expect(area(difference, 'us-co').value).toBe(1002354);
    expect(area(ratio, 'us-co').value).toBeCloseTo(3782000 / 2779646, 12);
    expect(area(change, 'us-co').value).toBeCloseTo(1002354 / 2779646, 12);
    expect(Engine.displayExpression('(SUM(c2)-SUM(c3))/SUM(c2)', table.headers)).toBe('(SUM(Sales_USD) − SUM(Cost_USD)) ÷ SUM(Sales_USD)');
    expect(Engine.parseExpression('SUM(Sales_USD)/SUM(Cost_USD)', table.headers).ok).toBe(true);
    expect(Engine.parseExpression('(SUM(c2)-SUM(c3)/SUM(c2)', table.headers).ok).toBe(false);
    expect(Engine.validateMeasure(table, Object.assign({}, colorado, {
      expression: '(SUM(c2)-SUM(c3))/SUM(c2)',
      checkedIds: ['c2', 'c3', 'c1']
    })).ok).toBe(false);

    var returnsTable = {
      address: 'Demo!A1:D2',
      headers: ['State', 'Sales', 'Cost', 'Returns'],
      rows: [['CA', 1000, 700, 50]]
    };
    var returns = Engine.viewModel(Engine.buildSnapshot(returnsTable, {
      layerId: 'us',
      geography: 'State',
      mode: 'calculated',
      measureName: 'Profit after returns',
      format: 'percentage',
      checkedIds: ['c1', 'c2', 'c3'],
      expression: '(SUM(Sales)-SUM(Cost)-SUM(Returns))/SUM(Sales)'
    }, catalog, null), {});
    expect(area(returns, 'us-ca').value).toBe(0.25);
    expect(Engine.canRun(returnsTable, {
      layerId: 'us',
      geography: 'State',
      mode: 'calculated',
      expression: 'SUM(c1)+SUM(c9)',
      checkedIds: ['c1']
    }, catalog, null).ok).toBe(false);

    var zero = Engine.viewModel(Engine.buildSnapshot({
      address: 'Z!A1:C2',
      headers: ['State', 'Sales', 'Cost'],
      rows: [['CA', 0, 10]]
    }, marginAssignment({
      expression: Engine.presetExpression('ratio', 'c1', 'c2'),
      format: 'ratio',
      measureName: 'Ratio'
    }), catalog, null), {});
    expect(area(zero, 'us-ca').value).toBe(0);

    var missingTable = {
      address: 'M!A1:C4',
      headers: ['State', 'Sales', 'Cost'],
      rows: [['CA', 100, 60], ['OR', 50, ''], ['OR', '', 40]]
    };
    var missing = Engine.viewModel(Engine.buildSnapshot(missingTable, marginAssignment(), catalog, null), {});
    expect(area(missing, 'us-ca').value).toBe(0.4);
    expect(area(missing, 'us-or').status).toBe('unavailable');
    expect(area(missing, 'us-or').reason).toBe('No complete rows');
    expect(Engine.canRun({
      address: 'M!A1:C3',
      headers: ['State', 'Sales', 'Cost'],
      rows: [['CA', 100, ''], ['CA', '', 40]]
    }, marginAssignment(), catalog, null).reason).toBe('Every area is unavailable for this measure.');
  });
});
