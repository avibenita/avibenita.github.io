const S = require('./sampling-engine.js');

function strataOf(rows, column) {
  return rows.map(function (row) { return row[column]; });
}

function distinct(indices) {
  return new Set(indices).size === indices.length;
}

describe('data sampling engine', () => {
  test('repeats the same indices for the same rows, options, and seed', () => {
    var table = S.demoTable();
    var request = { method: 'random', seed: 42, n: 200, rowCount: table.rows.length, sourceKey: 'demo' };
    var a = S.sample(request);
    var b = S.sample(request);
    expect(a.ok).toBe(true);
    expect(a.indices).toEqual(b.indices);
    expect(a.indices.length).toBe(200);
    expect(distinct(a.indices)).toBe(true);
    expect(a.indices.slice().sort(function (x, y) { return x - y; })).toEqual(a.indices);
  });

  test('a different seed generally draws different rows', () => {
    var table = S.demoTable();
    var base = { method: 'random', n: 200, rowCount: table.rows.length, sourceKey: 'demo' };
    var a = S.sample(Object.assign({ seed: 1 }, base));
    var b = S.sample(Object.assign({ seed: 2 }, base));
    expect(a.indices).not.toEqual(b.indices);
  });

  test('n = 1 and n = N stay inside the source, and n = N keeps every row', () => {
    var rows = [[1], [2], [3], [4]];
    var one = S.sample({ method: 'random', seed: 7, n: 1, rowCount: 4 });
    var all = S.sample({ method: 'random', seed: 7, n: 4, rowCount: 4 });
    expect(one.indices).toEqual([expect.any(Number)]);
    expect(one.indices[0]).toBeGreaterThanOrEqual(0);
    expect(one.indices[0]).toBeLessThan(4);
    expect(all.indices).toEqual([0, 1, 2, 3]);
    expect(S.sample({ method: 'sys', seed: 9, n: 4, rowCount: 4 }).indices).toEqual([0, 1, 2, 3]);
    expect(rows.length).toBe(4);
  });

  test('rejects an empty source, a bad size, and a bad seed', () => {
    expect(S.sample({ method: 'random', seed: 1, n: 1, rowCount: 0 }).ok).toBe(false);
    expect(S.resolveSampleSize({ sizeMode: 'count', count: 0, seed: 1, rowCount: 10 }).ok).toBe(false);
    expect(S.resolveSampleSize({ sizeMode: 'count', count: 11, seed: 1, rowCount: 10 }).ok).toBe(false);
    expect(S.resolveSampleSize({ sizeMode: 'count', count: 1.5, seed: 1, rowCount: 10 }).ok).toBe(false);
    expect(S.resolveSampleSize({ sizeMode: 'count', count: 2, seed: -1, rowCount: 10 }).ok).toBe(false);
    expect(S.resolveSampleSize({ sizeMode: 'count', count: 2, seed: 1.2, rowCount: 10 }).ok).toBe(false);
    expect(S.resolveSampleSize({ sizeMode: 'count', count: 2, seed: 4294967296, rowCount: 10 }).ok).toBe(false);
  });

  test('samples by row identity when values are duplicated', () => {
    var rows = [['A', 5], ['A', 5], ['B', 5]];
    var draw = S.sample({ method: 'random', seed: 3, n: 2, rowCount: 3 });
    expect(draw.indices.length).toBe(2);
    expect(distinct(draw.indices)).toBe(true);
    var sheet = S.sheetValues(['Group', 'Score'], rows, draw.indices);
    expect(sheet.length).toBe(3);
    expect(sheet[0]).toEqual(['Group', 'Score']);
    expect(rows[0]).toEqual(['A', 5]);
  });

  test('keeps a missing stratum as its own group and can leave a rare group unsampled', () => {
    var labels = [];
    var i;
    for (i = 0; i < 98; i++) labels.push('common');
    labels.push('');
    labels.push(null);
    var draw = S.sample({ method: 'strat', seed: 4, n: 2, rowCount: 100, strata: labels, stratumName: 'Group' });
    expect(draw.ok).toBe(true);
    expect(draw.allocation.map(function (row) { return row.key; })).toEqual(['common', '(Missing)']);
    var missing = draw.allocation.filter(function (row) { return row.key === '(Missing)'; })[0];
    expect(missing.source).toBe(2);
    var zeros = draw.allocation.filter(function (row) { return row.allocated === 0; });
    expect(zeros.length === 0 || zeros.every(function (row) { return row.selected === 0; })).toBe(true);
    expect(draw.warnings.join(' ')).not.toMatch(/at least one row/i);
  });

  test('uses largest remainders and breaks ties by first appearance', () => {
    var alloc = S.allocateProportional([7, 2, 1], 4);
    expect(alloc.ok).toBe(true);
    expect(alloc.counts).toEqual([3, 1, 0]);
    var many = [];
    var labels = [];
    var g;
    for (g = 0; g < 5; g++) {
      var k;
      for (k = 0; k < 10; k++) {
        labels.push('G' + g);
        many.push([g]);
      }
    }
    var draw = S.sample({ method: 'strat', seed: 11, n: 2, rowCount: 50, strata: labels, stratumName: 'G' });
    expect(draw.allocation.reduce(function (sum, row) { return sum + row.allocated; }, 0)).toBe(2);
    expect(draw.allocation.filter(function (row) { return row.allocated === 0; }).length).toBe(3);
    expect(draw.warnings.length).toBe(3);
    expect(many.length).toBe(50);
  });

  test('rounds a percentage explicitly and rejects a rounded size of zero', () => {
    var rounded = S.resolveSampleSize({ sizeMode: 'percent', percent: 33.3, seed: 1, rowCount: 10 });
    expect(rounded.ok).toBe(true);
    expect(rounded.n).toBe(3);
    expect(rounded.note).toContain('N=10');
    expect(rounded.note).toContain('n=3');
    var tiny = S.resolveSampleSize({ sizeMode: 'percent', percent: 0.04, seed: 1, rowCount: 1000 });
    expect(tiny.ok).toBe(false);
    expect(tiny.message).toContain('n=0');
    var sheet = S.resolveSampleSize({ sizeMode: 'percent', percent: 20, seed: 42, rowCount: 178 });
    expect(sheet.ok).toBe(true);
    expect(sheet.n).toBe(36);
    expect(sheet.note).toContain('N=178');
    expect(sheet.note).toContain('n=36');
    expect(S.defaultSampleSize(178)).toBe(36);
  });

  test('systematic sampling uses a non-integer interval without repeated or out-of-range rows', () => {
    var seed;
    for (seed = 0; seed < 40; seed++) {
      var draw = S.sample({ method: 'sys', seed: seed, n: 7, rowCount: 10 });
      expect(draw.ok).toBe(true);
      expect(draw.indices.length).toBe(7);
      expect(distinct(draw.indices)).toBe(true);
      draw.indices.forEach(function (index) {
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(10);
      });
      expect(draw.interval).toBeCloseTo(10 / 7);
    }
    var demo = S.demoTable();
    var wide = S.sample({ method: 'sys', seed: 42, n: 200, rowCount: 1000 });
    expect(wide.indices.length).toBe(200);
    expect(distinct(wide.indices)).toBe(true);
    expect(demo.rows.length).toBe(1000);
    expect(demo.headers).toEqual(['Row ID', 'Group', 'Site', 'Score']);
  });

  test('refuses a stale export and writes the previewed rows, not a new draw', () => {
    var table = S.demoTable();
    var request = {
      method: 'random', seed: 42, n: 200, rowCount: 1000,
      sizeMode: 'count', stratumName: '', sourceKey: 'demo'
    };
    var draw = S.sample(request);
    expect(S.canExport(draw, request).ok).toBe(true);
    var changed = Object.assign({}, request, { seed: 43 });
    expect(S.canExport(draw, changed).ok).toBe(false);
    var sheet = S.sheetValues(table.headers, table.rows, draw.indices);
    expect(sheet.length).toBe(201);
    expect(sheet[1]).toEqual(table.rows[draw.indices[0]]);
    expect(sheet[200]).toEqual(table.rows[draw.indices[199]]);
    var again = S.sample(request);
    expect(S.sheetValues(table.headers, table.rows, again.indices)).toEqual(sheet);
    expect(table.rows.length).toBe(1000);
  });

  test('saved settings regenerate the same ids, and a taken worksheet name is refused', () => {
    var table = S.demoTable();
    var saved = { method: 'strat', seed: 42, n: 200, rowCount: 1000, stratumName: 'Group', sizeMode: 'count', sourceKey: 'demo' };
    saved.strata = strataOf(table.rows, 1);
    var first = S.sample(saved);
    var restored = S.sample(Object.assign({}, saved));
    expect(restored.indices).toEqual(first.indices);
    expect(S.worksheetNameProblem('Sample_Data', ['Sheet1'])).toBe('');
    expect(S.worksheetNameProblem('Sample_Data', ['sample_data'])).toMatch(/already exists/);
    expect(S.worksheetNameProblem('Bad:Name', [])).toMatch(/cannot contain/);
    expect(S.worksheetNameProblem('', [])).toMatch(/Enter a worksheet name/);
  });

  test('demo Site crosses Group at the stated cell sizes', () => {
    var table = S.demoTable();
    var counts = {};
    table.rows.forEach(function (row) {
      var key = row[1] + '|' + row[2];
      counts[key] = (counts[key] || 0) + 1;
    });
    expect(counts).toEqual({
      'A|East': 300,
      'A|West': 200,
      'B|East': 180,
      'B|West': 120,
      'C|East': 120,
      'C|West': 80
    });
    expect(table.address).toBe('Demo data · 1,000 × 4');
  });

  test('keeps every column by default and drops only the ones left out', () => {
    var headers = ['A', 'B', 'C'];
    var rows = [[1, 'x', 9], [2, 'y', 8]];
    var all = S.keepColumns(headers, rows, [0, 1, 2]);
    expect(all.headers).toEqual(headers);
    expect(all.rows).toEqual(rows);
    var part = S.keepColumns(headers, rows, [2, 0]);
    expect(part.headers).toEqual(['A', 'C']);
    expect(part.rows).toEqual([[1, 9], [2, 8]]);
    expect(part.rows).toHaveLength(rows.length);
  });

  test('allocates Group and the Group × Site cross without changing the single-field quotas', () => {
    var table = S.demoTable();
    var group = strataOf(table.rows, 1);
    var single = S.sample({ method: 'strat', seed: 42, n: 200, rowCount: 1000, strata: group, stratumName: 'Group' });
    var byGroup = {};
    single.allocation.forEach(function (row) { byGroup[row.key] = row.selected; });
    expect(byGroup).toEqual({ A: 100, B: 60, C: 40 });
    var crossed = table.rows.map(function (row) { return row[1] + '\u001f' + row[2]; });
    var joint = S.sample({ method: 'strat', seed: 42, n: 200, rowCount: 1000, strata: crossed, stratumName: 'Group\u001fSite' });
    var byCell = {};
    joint.allocation.forEach(function (row) { byCell[row.label] = row.selected; });
    expect(byCell).toEqual({
      'A × East': 60,
      'A × West': 40,
      'B × East': 36,
      'B × West': 24,
      'C × East': 24,
      'C × West': 16
    });
    expect(joint.indices.length).toBe(200);
    expect(distinct(joint.indices)).toBe(true);
    expect(S.sample(Object.assign({ method: 'strat', seed: 42, n: 200, rowCount: 1000, strata: crossed, stratumName: 'Group\u001fSite' })).indices).toEqual(joint.indices);
  });

  test('summarizes a numeric column and a category shift in percentage points', () => {
    var summary = S.numericSummary([[1], [3], [null]], null, 0);
    expect(summary.valid).toBe(2);
    expect(summary.missing).toBe(1);
    expect(summary.mean).toBe(2);
    expect(summary.median).toBe(2);
    expect(summary.sd).toBeCloseTo(Math.sqrt(2));
    var shares = S.groupShares(['A', 'A', 'B', 'B'], [0, 2, 2, 3]);
    var moved = shares.filter(function (row) { return row.key === 'A'; })[0];
    expect(moved.sourcePct).toBe(50);
    expect(moved.samplePct).toBe(25);
    expect(moved.pp).toBe(-25);
  });

  test('a 178-row source at the default size draws 36 rows and keeps missing values in the total', () => {
    expect(S.defaultSampleSize(178)).toBe(36);
    var rows = [];
    for (var i = 0; i < 178; i++) rows.push([i < 174 ? (1 + (i % 5)) : null]);
    var source = S.numericSummary(rows, null, 0);
    expect(source.valid).toBe(174);
    expect(source.missing).toBe(4);
    expect(source.valid + source.missing).toBe(178);
    var drawn = S.sample({ method: 'random', seed: 42, n: 36, rowCount: 178 });
    expect(drawn.ok).toBe(true);
    expect(drawn.indices.length).toBe(36);
    expect(distinct(drawn.indices)).toBe(true);
    var sample = S.numericSummary(rows, drawn.indices, 0);
    expect(sample.valid + sample.missing).toBe(36);
    expect(S.sample({ method: 'random', seed: 42, n: 36, rowCount: 178 }).indices).toEqual(drawn.indices);
    expect(S.resolveSampleSize({ sizeMode: 'count', count: 36, seed: 42, rowCount: 178 }).fractionText).toBe('20.2%');
    expect(S.resolveSampleSize({ sizeMode: 'count', count: 50, seed: 42, rowCount: 178 }).fractionText).toBe('28.1%');
  });

  test('measures category overlap, a simple-random tail, and a mean gap', () => {
    var countries = S.categoryBalance([105, 27, 20, 16, 10], [25, 3, 4, 2, 2], ['Israel', 'A', 'B', 'C', 'D']);
    expect(countries.ok).toBe(true);
    expect(countries.overlap).toBeCloseTo(89.5443, 4);
    expect(countries.largest.key).toBe('Israel');
    expect(countries.largest.pp).toBeCloseTo(10.45568, 3);
    var reference = S.srsBalanceProbability([105, 27, 20, 16, 10], [25, 3, 4, 2, 2]);
    expect(reference.exact).toBe(true);
    expect(reference.probability * 100).toBeCloseTo(38.1308, 4);
    expect(S.categoryBalance([3, 2], [3, 2]).overlap).toBeCloseTo(100, 8);
    var missing = S.categoryBalance([4, 1], [2, 0], ['A', '(Missing)']);
    expect(missing.ok).toBe(true);
    expect(missing.levels).toBe(2);
    expect(missing.overlap).toBeCloseTo(80, 8);
    expect(missing.shares[1].key).toBe('(Missing)');
    expect(S.categoryBalance([5], [2]).overlap).toBeCloseTo(100, 8);
    expect(S.categoryBalance([], []).ok).toBe(false);
    expect(S.categoryBalance([2], [3]).ok).toBe(false);
    var gap = S.meanGap(
      { valid: 173, missing: 5, mean: 3.88, sd: 1.19, median: 4 },
      { valid: 35, missing: 1, mean: 4.03, sd: 1.05, median: 4 }
    );
    expect(gap.ok).toBe(true);
    expect(gap.gap).toBeCloseTo(0.15, 8);
    expect(gap.standardized).toBeCloseTo(0.12605, 5);
    expect(S.meanGap({ valid: 4, mean: 5, sd: 0, missing: 0 }, { valid: 2, mean: 5, sd: 0, missing: 0 }).standardized).toBeNull();
    expect(S.meanGap({ valid: 0, mean: null, sd: null, missing: 3 }, { valid: 0, mean: null, sd: null, missing: 1 }).ok).toBe(false);
    var wideCounts = [10, 2, 2, 2, 2, 10, 6, 6];
    var wide = S.srsBalanceProbability([20, 20, 20, 20, 20, 20, 20, 20], wideCounts);
    expect(wide.exact).toBe(false);
    expect(wide.draws).toBe(10000);
    expect(wide.probability).toBeGreaterThan(0);
    expect(wide.probability).toBeLessThan(1);
    expect(S.srsBalanceProbability([20, 20, 20, 20, 20, 20, 20, 20], wideCounts).probability).toBe(wide.probability);
  });

  test('describes a numeric column with the sample standard deviation and skips blanks', () => {
    var stats = S.meanSd([1, 2, 3]);
    expect(stats.mean).toBe(2);
    expect(stats.sd).toBeCloseTo(1);
    expect(S.meanSd([5]).sd).toBeNull();
    expect(S.meanSd([]).mean).toBeNull();
    var values = S.numericValues([['x'], [''], [4], [null], ['6']], null, 0);
    expect(values).toEqual([4, 6]);
  });

  test('reports field similarity, a fixed allocation, and a midrank', () => {
    var country = S.categoryBalance([105, 27, 20, 16, 10], [25, 3, 4, 2, 2], ['Israel', 'USA', 'UK', 'France', 'Other']);
    expect(country.largest.key).toBe('Israel');
    expect(S.formatSimilarity(country.overlap)).toBe('89.5%');
    expect(S.formatSigned(country.largest.pp, 1)).toBe('+10.5');
    expect(S.formatSimilarity(99.96)).toBe('<100%');
    expect(S.formatSimilarity(100, true)).toBe('100%');
    var joint = S.categoryBalance(
      [300, 200, 180, 120, 120, 80],
      [60, 40, 36, 24, 24, 16]
    );
    expect(joint.overlap).toBeCloseTo(100, 8);
    expect(joint.distance).toBe(0);
    expect(joint.levels).toBe(6);
    expect(joint.shares.filter(function (row) { return row.sample > 0; }).length).toBe(6);
    expect(S.countsFixedByStrata(
      ['A\u001fEast', 'A\u001fWest', 'B\u001fEast'],
      ['A\u001fEast', 'A\u001fWest', 'B\u001fEast']
    )).toBe(true);
    expect(S.countsFixedByStrata(['East', 'West', 'East'], ['A', 'A', 'B'])).toBe(false);
    var curve = S.cumulativeSimilarity([1, 1, 2, 2, 3, 3, 4, 4], [1, 1, 4, 4]);
    expect(curve.ok).toBe(true);
    expect(curve.D).toBeCloseTo(0.25, 8);
    expect(curve.similarity).toBeCloseTo(75, 8);
    expect(curve.threshold).toBe(1);
    expect(curve.sourceShare).toBeCloseTo(0.25, 8);
    expect(curve.sampleShare).toBeCloseTo(0.5, 8);
    expect(S.formatSimilarity(curve.similarity)).toBe('75.0%');
    var tied = S.cumulativeSimilarity([1, null, 2, ''], [1]);
    expect(tied.sourceValid).toBe(2);
    expect(tied.sampleValid).toBe(1);
    expect(tied.D).toBeCloseTo(0.5, 8);
    expect(S.cumulativeSimilarity([5, 5, 5], [5, 5]).D).toBe(0);
    expect(S.cumulativeSimilarity([null, ''], [null]).ok).toBe(false);
    expect(S.cumulativeSimilarity([], [1]).ok).toBe(false);
    var rank = S.midrankPercentile(4000, 200, 5000);
    expect(rank.variation).toBe(true);
    expect(rank.percentile).toBeCloseTo(82, 8);
    expect(rank.lowerPct).toBeCloseTo(80, 8);
    expect(rank.tiePct).toBeCloseTo(4, 8);
    expect(rank.morePct).toBeCloseTo(16, 8);
    var compared = S.compareSimilarities(0.5, [0.5 + 5e-13, 0.4, 0.6]);
    expect(compared.ties).toBe(1);
    expect(compared.lower).toBe(1);
    expect(compared.more).toBe(1);
    expect(S.compareSimilarities(0.9, [0.4, 0.4, 0.4]).variation).toBe(false);
    expect(S.midrankPercentile(0, 5, 5).variation).toBe(false);
    var request = { method: 'random', n: 4, seed: 42, rowCount: 8 };
    var first = S.sample(request).indices.join(',');
    S.sample({ method: 'random', n: 4, seed: S.referenceSeed(0), rowCount: 8 });
    S.sample({ method: 'random', n: 4, seed: S.referenceSeed(1), rowCount: 8 });
    expect(S.sample(request).indices.join(',')).toBe(first);
    expect(S.referenceSeed(0)).toBe(S.referenceSeed(0));
    expect(S.referenceSeed(0)).not.toBe(S.referenceSeed(1));
  });

  test('compares numerical means within allocation strata', () => {
    function expand(means, counts, keys) {
      var values = [];
      var labels = [];
      keys.forEach(function (key, index) {
        var i;
        for (i = 0; i < counts[index]; i++) {
          values.push(means[index]);
          labels.push(key);
        }
      });
      return { values: values, labels: labels };
    }
    var keys = ['A\u001fEast', 'A\u001fWest', 'B\u001fEast', 'B\u001fWest', 'C\u001fEast', 'C\u001fWest'];
    var source = expand([50, 50, 52, 48, 55, 45], [300, 200, 180, 120, 120, 80], keys);
    var sample = expand([52, 47, 52, 48, 55, 45], [60, 40, 36, 24, 24, 16], keys);
    var compared = S.stratumMeanComparison(source.labels, source.values, sample.labels, sample.values, keys);
    expect(compared.ok).toBe(true);
    expect(compared.overall.sourceMean).toBeCloseTo(50.32, 8);
    expect(compared.overall.sampleMean).toBeCloseTo(50.32, 8);
    expect(compared.overall.gap).toBeCloseTo(0, 8);
    expect(compared.overall.sourceValid).toBe(1000);
    expect(compared.overall.sampleValid).toBe(200);
    expect(compared.rows.map(function (row) { return row.gap; })).toEqual([2, -3, 0, 0, 0, 0]);
    expect(compared.rows[0].sourceValid).toBe(300);
    expect(compared.rows[0].sampleValid).toBe(60);
    expect(compared.largest.key).toBe('A\u001fWest');
    expect(compared.largest.gap).toBe(-3);
    expect(compared.comparable).toBe(6);
    expect(compared.strata).toBe(6);
    var unweighted = (50 + 50 + 52 + 48 + 55 + 45) / 6;
    expect(compared.overall.sourceMean).not.toBeCloseTo(unweighted, 2);

    var tied = S.stratumMeanComparison(['A', 'B', 'C'], [1, 2, 3], ['A', 'B'], [3, 0], ['A', 'B', 'C']);
    expect(tied.rows[2].reason).toBe('No sampled rows');
    expect(tied.rows[2].gap).toBeNull();
    expect(tied.comparable).toBe(2);
    expect(tied.ties.map(function (row) { return row.key; })).toEqual(['A', 'B']);

    var missing = S.stratumMeanComparison(
      ['A', 'A', 'B'],
      [10, null, 4],
      ['A', 'B'],
      [null, 4],
      ['A', 'B']
    );
    expect(missing.rows[0].sourceValid).toBe(1);
    expect(missing.rows[0].sourceMissing).toBe(1);
    expect(missing.rows[0].sampleValid).toBe(0);
    expect(missing.rows[0].sampleMissing).toBe(1);
    expect(missing.rows[0].reason).toBe('No valid sample values');
    expect(missing.rows[1].gap).toBe(0);
    expect(missing.overall.sourceMean).toBeCloseTo(7, 8);
    expect(missing.overall.sampleMean).toBe(4);

    var single = S.stratumMeanComparison(['Only'], [8], ['Only'], [8], ['Only']);
    expect(single.rows[0].sourceMean).toBe(8);
    expect(single.rows[0].gap).toBe(0);
    var triple = S.stratumMeanComparison(
      ['A\u001fE\u001f1', 'A\u001fE\u001f2'],
      [1, 5],
      ['A\u001fE\u001f1'],
      [3],
      ['A\u001fE\u001f1', 'A\u001fE\u001f2']
    );
    expect(triple.rows.map(function (row) { return row.key; })).toEqual(['A\u001fE\u001f1', 'A\u001fE\u001f2']);
    expect(triple.rows[0].gap).toBe(2);
    expect(triple.rows[1].reason).toBe('No sampled rows');
    expect(S.stratumMeanComparison(['A'], [1], [], []).rows[0].reason).toBe('No sampled rows');
    expect(S.stratumMeanComparison(['A'], [1, 2], [], []).ok).toBe(false);
  });

  test('default export is the sample plus a report, and the remainder is disjoint', () => {
    var table = S.demoTable();
    var request = { method: 'random', seed: 42, n: 200, rowCount: 1000, sizeMode: 'count', sourceKey: 'demo' };
    var draw = S.sample(request);
    var book = S.exportWorkbook({
      headers: table.headers,
      rows: table.rows,
      indices: draw.indices,
      textColumns: [0],
      existing: [],
      includeReport: true,
      includeRemainder: false,
      demo: true,
      address: table.address,
      location: table.address,
      method: 'random',
      methodLabel: 'Simple random',
      requested: '200 rows',
      fraction: '20.0%',
      seed: 42,
      runId: S.makeRunId(42, 1000),
      time: '2026-12-14T19:00:00.000Z'
    });
    expect(book.ok).toBe(true);
    expect(book.names).toEqual(['Created Sample', 'Sampling report']);
    expect(S.tabColorForSuffix('')).toBe('#FFA578');
    expect(S.tabColorForSuffix('2')).toBe('#78C8FF');
    expect(S.tabColorForSuffix('3')).toBe('#98C379');
    expect(S.tabColorForSuffix('4')).toBe('#78E4BA');
    expect(S.tabColorForSuffix('5')).toBe('#FFA578');
    expect(book.sheets[0].values).toHaveLength(201);
    expect(book.sheets[0].values[1][0]).toBe(String(table.rows[draw.indices[0]][0]));
    expect(book.sheets[0].values[1][1]).toBe(table.rows[draw.indices[0]][1]);
    expect(book.sheets[0].values[0]).toEqual(table.headers);
    var report = book.sheets[1].values.map(function (row) { return row.join('|'); }).join('\n');
    expect(report).toContain('Without replacement');
    expect(report).toContain('sampling-906-1');
    expect(report).toContain('Seed|42');
    expect(report).toContain('A seed alone cannot restore changed data.');
    expect(report).toContain('Demo row ' + (draw.indices[0] + 1));
    var mapHeader = book.sheets[1].values.findIndex(function (row) { return row[0] === 'Output row'; });
    expect(book.sheets[1].values.length - mapHeader - 1).toBe(200);

    var withRest = S.exportWorkbook(Object.assign({}, {
      headers: table.headers,
      rows: table.rows,
      indices: draw.indices,
      includeReport: true,
      includeRemainder: true
    }));
    expect(withRest.names).toEqual(['Created Sample', 'Sampling report', 'Remaining rows']);
    expect(withRest.sheets[2].values).toHaveLength(801);
    var chosen = {};
    draw.indices.forEach(function (index) { chosen[index] = true; });
    expect(withRest.remainder.length).toBe(800);
    withRest.remainder.forEach(function (index) { expect(chosen[index]).toBeUndefined(); });
    expect(draw.indices.length + withRest.remainder.length).toBe(1000);

    var one = S.exportWorkbook({
      headers: table.headers,
      rows: table.rows,
      indices: draw.indices,
      includeReport: false,
      includeRemainder: false
    });
    expect(one.names).toEqual(['Created Sample']);

    var census = S.exportWorkbook({
      headers: table.headers,
      rows: table.rows,
      indices: table.rows.map(function (_, index) { return index; }),
      includeReport: false,
      includeRemainder: true
    });
    expect(census.remainderDisabled).toBe(true);
    expect(census.names).toEqual(['Created Sample']);
  });

  test('keeps duplicate values, blanks, and formula text safe, and suffixes colliding names together', () => {
    var headers = ['Note', 'Row ID', 'When'];
    var rows = [
      ['=1+1', 7, new Date(2020, 0, 2)],
      ['=1+1', 8, ''],
      ['plain', 9, null]
    ];
    var book = S.exportWorkbook({
      headers: headers,
      rows: rows,
      indices: [0, 1],
      textColumns: [1],
      includeReport: false,
      includeRemainder: true,
      address: 'Service!A2:C5'
    });
    expect(book.sheets[0].values[1]).toEqual(["'=1+1", '7', '2020-01-02']);
    expect(book.sheets[0].values[2][0]).toBe("'=1+1");
    expect(book.sheets[0].values[2][2]).toBe('');
    expect(book.sheets[1].values).toHaveLength(2);
    expect(book.sheets[1].values[1][0]).toBe('plain');
    var report = S.exportWorkbook({
      headers: headers,
      rows: rows,
      indices: [0],
      includeReport: true,
      address: 'Service!A2:C5'
    });
    var mapping = report.sheets[1].values.filter(function (row) { return row[0] === 2; });
    expect(mapping[0][2]).toBe('3');

    var named = S.proposeWorkbookNames(['sample', 'report', 'remainder'], ['Created Sample']);
    expect(named.names).toEqual(['Created Sample 2', 'Sampling report 2', 'Remaining rows 2']);
    var taken = S.proposeWorkbookNames(['sample', 'report'], ['Created Sample', 'Created Sample 2', 'Sampling report 2']);
    expect(taken.names).toEqual(['Created Sample 3', 'Sampling report 3']);

    var finger = S.sourceFingerprint(headers, rows);
    rows[2][0] = 'changed';
    expect(S.sourceFingerprint(headers, rows)).not.toBe(finger);
    expect(S.exportRecovery([])).toMatch(/Nothing was written/);
    expect(S.exportRecovery(['Sample'])).toMatch(/Delete those sheets/);

    var strata = ['A', 'A', 'B'];
    var draw = S.sample({ method: 'strat', seed: 1, n: 1, rowCount: 3, strata: strata, stratumName: 'Group' });
    var stratified = S.exportWorkbook({
      headers: ['Group'],
      rows: strata.map(function (value) { return [value]; }),
      indices: draw.indices,
      method: 'strat',
      allocation: draw.allocation,
      stratumLabel: 'Group',
      includeReport: true
    });
    var text = stratified.sheets[1].values.map(function (row) { return row.join('|'); }).join('\n');
    expect(text).toContain('B|1|0|0');
    expect(text).not.toContain('test set');
  });
});

describe('sampling extensions', () => {
  function ids(prefix, count) {
    var out = [];
    var i;
    for (i = 0; i < count; i++) out.push(prefix);
    return out;
  }

  test('random split sizes, coverage, and half-up rounding', () => {
    var wide = S.sample({ method: 'split', strategy: 'random', sizeMode: 'percent', percent: 80, n: 800, seed: 7, rowCount: 1000 });
    expect(wide.ok).toBe(true);
    expect(wide.n).toBe(800);
    expect(wide.test).toBe(200);
    expect(wide.trainIndices.length + wide.testIndices.length).toBe(1000);
    var seen = {};
    wide.trainIndices.concat(wide.testIndices).forEach(function (index) {
      expect(seen[index]).toBeUndefined();
      seen[index] = true;
    });
    var again = S.sample({ method: 'split', strategy: 'random', sizeMode: 'percent', percent: 80, n: 800, seed: 7, rowCount: 1000 });
    expect(again.trainIndices).toEqual(wide.trainIndices);
    var seven = S.sample({ method: 'split', strategy: 'random', sizeMode: 'percent', percent: 80, n: 6, seed: 1, rowCount: 7 });
    expect(seven.n).toBe(6);
    expect(seven.test).toBe(1);
    expect(S.resolveTrainingSize({ rowCount: 5, sizeMode: 'percent', percent: 50, seed: 1 }).n).toBe(3);
    expect(S.sample({ method: 'split', strategy: 'random', sizeMode: 'percent', percent: 80, n: 1, seed: 1, rowCount: 1 }).ok).toBe(false);
  });

  test('stratified split quotas and a singleton class block only that mode', () => {
    var classes = ids('A', 50).concat(ids('B', 30), ids('C', 20));
    var split = S.sample({
      method: 'split', strategy: 'strat', sizeMode: 'percent', percent: 80, n: 80, seed: 3, rowCount: 100, classValues: classes, className: 'Class'
    });
    expect(split.ok).toBe(true);
    var train = { A: 0, B: 0, C: 0 };
    var test = { A: 0, B: 0, C: 0 };
    split.trainIndices.forEach(function (index) { train[classes[index]] += 1; });
    split.testIndices.forEach(function (index) { test[classes[index]] += 1; });
    expect(train).toEqual({ A: 40, B: 24, C: 16 });
    expect(test).toEqual({ A: 10, B: 6, C: 4 });
    var blocked = classes.slice();
    blocked[0] = 'Z';
    var stratified = S.sample({
      method: 'split', strategy: 'strat', sizeMode: 'percent', percent: 80, n: 80, seed: 3, rowCount: 100, classValues: blocked, className: 'Class'
    });
    expect(stratified.ok).toBe(false);
    var random = S.sample({
      method: 'split', strategy: 'random', sizeMode: 'percent', percent: 80, n: 80, seed: 3, rowCount: 100
    });
    expect(random.ok).toBe(true);
    expect(random.n).toBe(80);
  });

  test('grouped split uses the closest prefix and does not divide a group', () => {
    var labels = ids('G6', 6).concat(ids('G3', 3), ids('G1', 1));
    var split = S.sample({
      method: 'split',
      strategy: 'group',
      sizeMode: 'count',
      n: 8,
      seed: 1,
      rowCount: 10,
      groupValues: labels,
      groupName: 'Entity',
      inject: { groupOrder: ['t:G6', 't:G3', 't:G1'] }
    });
    expect(split.ok).toBe(true);
    expect(split.n).toBe(9);
    expect(split.test).toBe(1);
    var trainLabels = {};
    var testLabels = {};
    split.trainIndices.forEach(function (index) { trainLabels[labels[index]] = true; });
    split.testIndices.forEach(function (index) { testLabels[labels[index]] = true; });
    expect(trainLabels.G1).toBeUndefined();
    expect(testLabels.G6).toBeUndefined();
    expect(testLabels.G3).toBeUndefined();
    expect(Object.keys(trainLabels).sort().join()).not.toEqual(expect.stringContaining('shared'));
    Object.keys(trainLabels).forEach(function (key) { expect(testLabels[key]).toBeUndefined(); });
  });

  test('with-replacement draws keep repeats, frequencies, and draw order', () => {
    var rows = [[10], [20], [30], [40]];
    var draw = S.sample({
      method: 'random', replacement: true, n: 5, seed: 1, rowCount: 4,
      inject: { draws: [0, 0, 2, 0, 3] }
    });
    expect(draw.ok).toBe(true);
    expect(draw.n).toBe(5);
    expect(draw.unique).toBe(3);
    expect(draw.repeated).toBe(2);
    expect(draw.coverage).toBe(0.75);
    expect(draw.frequencies.map(function (item) { return item.count; })).toEqual([3, 0, 1, 1]);
    var summary = S.numericSummary(rows, draw.draws, 0);
    expect(summary.mean).toBe(20);
    var book = S.exportWorkbook({
      design: 'replacement',
      headers: ['Value'],
      rows: rows,
      draws: draw.draws,
      frequencies: draw.frequencies,
      unique: draw.unique,
      repeated: draw.repeated,
      undrawn: draw.undrawn,
      coverage: '75.0%',
      expectedUnique: '3.05',
      includeReport: true,
      includeRemainder: true,
      seed: 1,
      algorithm: draw.algorithm
    });
    expect(book.ok).toBe(true);
    expect(book.names).toEqual(['Created Sample', 'Sampling report']);
    expect(book.sheets[0].values.slice(1).map(function (row) { return row[0]; })).toEqual([10, 10, 30, 10, 40]);
    expect(book.sheets[0].values[1][1]).toBe(1);
    var copies = S.sample({ method: 'random', replacement: true, n: 4, seed: 2, rowCount: 1, inject: { draws: [0, 0, 0, 0] } });
    expect(copies.draws).toEqual([0, 0, 0, 0]);
    var same = S.sample({ method: 'random', replacement: true, n: 4, seed: 9, rowCount: 4 });
    var more = S.sample({ method: 'random', replacement: true, n: 6, seed: 9, rowCount: 4 });
    expect(same.n).toBe(4);
    expect(same.order).toBe('draw');
    expect(more.n).toBe(6);
    expect(more.repeated).toBeGreaterThan(0);
    var replay = S.sample({ method: 'random', replacement: true, n: 6, seed: 9, rowCount: 4 });
    expect(replay.draws).toEqual(more.draws);
    expect(S.expectedUnique(1, 4)).toBe(1);
  });

  test('cluster sampling keeps whole clusters and reports inclusion separately from row share', () => {
    var labels = ids('A', 2).concat(ids('B', 5), ids('C', 3), ids('D', 10));
    var scores = [1, 3, 5, 5, 5, 5, 5, 9, 9, 9, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4];
    var draw = S.sample({
      method: 'cluster', n: 2, seed: 4, rowCount: 20, clusterValues: labels, clusterName: 'School',
      inject: { clusters: ['t:A', 't:D'] }
    });
    expect(draw.ok).toBe(true);
    expect(draw.indices.length).toBe(12);
    expect(draw.k).toBe(2);
    expect(draw.clusterCount).toBe(4);
    expect(draw.inclusion).toBe(0.5);
    expect(20 - draw.indices.length).toBe(8);
    function mean(list) {
      return S.meanSd(list).mean;
    }
    var selectedA = draw.clusters.filter(function (row) { return row.label === 'A'; })[0];
    expect(selectedA.selected).toBe(true);
    expect(mean(selectedA.indices.map(function (index) { return scores[index]; }))).toBe(mean([1, 3]));
    var missed = draw.clusters.filter(function (row) { return row.label === 'B'; })[0];
    expect(missed.selected).toBe(false);
    var all = S.sample({
      method: 'cluster', n: 4, seed: 4, rowCount: 20, clusterValues: labels, clusterName: 'School'
    });
    expect(all.indices.length).toBe(20);
    var book = S.exportWorkbook({
      headers: ['School'],
      rows: labels.map(function (value) { return [value]; }),
      indices: all.indices,
      includeRemainder: true,
      method: 'cluster'
    });
    expect(book.remainderDisabled).toBe(true);
    expect(book.names).toEqual(['Created Sample', 'Sampling report']);
    var blank = labels.slice();
    blank[5] = ' ';
    expect(S.sample({
      method: 'cluster', n: 1, seed: 1, rowCount: 20, clusterValues: blank, clusterName: 'School'
    }).ok).toBe(false);
    var legacy = S.sample({ method: 'random', seed: 42, n: 5, rowCount: 20 });
    var legacyAgain = S.sample({ method: 'random', seed: 42, n: 5, rowCount: 20 });
    expect(legacy.indices).toEqual(legacyAgain.indices);
    expect(legacy.order).toBe('source');
  });

  test('demo west cluster and seed-42 split match the recording review', () => {
    var table = S.demoTable();
    var groups = table.rows.map(function (row) { return row[1]; });
    var sites = table.rows.map(function (row) { return row[2]; });
    var west = [];
    table.rows.forEach(function (row, index) {
      if (row[2] === 'West') west.push(index);
    });
    expect(west).toHaveLength(400);
    var mix = { A: 0, B: 0, C: 0 };
    west.forEach(function (index) { mix[groups[index]] += 1; });
    expect(mix).toEqual({ A: 200, B: 120, C: 80 });
    function overlap(keys, indices) {
      var shares = S.groupShares(keys, indices);
      return S.categoryBalance(
        shares.map(function (row) { return row.source; }),
        shares.map(function (row) { return row.sample; }),
        shares.map(function (row) { return row.key; })
      );
    }
    expect(overlap(sites, west).overlap).toBeCloseTo(40, 8);
    expect(overlap(groups, west).overlap).toBeCloseTo(100, 8);
    var clustered = S.sample({
      method: 'cluster', n: 1, seed: 42, rowCount: 1000, clusterValues: sites, clusterName: 'Site',
      inject: { clusters: ['t:West'] }
    });
    expect(clustered.ok).toBe(true);
    expect(clustered.indices).toEqual(west);
    expect(clustered.inclusion).toBe(0.5);
    expect(clustered.rowFraction).toBe(0.4);
    expect(clustered.k).toBe(1);
    expect(clustered.clusterCount).toBe(2);
    var split = S.sample({
      method: 'split', strategy: 'random', sizeMode: 'percent', percent: 80, n: 800, seed: 42, rowCount: 1000
    });
    expect(split.ok).toBe(true);
    expect(split.n).toBe(800);
    expect(split.test).toBe(200);
    var train = { A: 0, B: 0, C: 0 };
    var test = { A: 0, B: 0, C: 0 };
    split.trainIndices.forEach(function (index) { train[groups[index]] += 1; });
    split.testIndices.forEach(function (index) { test[groups[index]] += 1; });
    expect(train).toEqual({ A: 392, B: 239, C: 169 });
    expect(test).toEqual({ A: 108, B: 61, C: 31 });
    function shown(gap) {
      return (gap > 0 ? '+' : '') + gap.toFixed(1);
    }
    expect(shown(S.splitGapPp(392, 800, 108, 200))).toBe('-5.0');
    expect(shown(S.splitGapPp(239, 800, 61, 200))).toBe('-0.6');
    expect(shown(S.splitGapPp(169, 800, 31, 200))).toBe('+5.6');
  });

  test('small frames visit each unit and new sheet names stay collision-safe', () => {
    var clusterHits = [0, 0, 0, 0];
    var drawHits = [0, 0, 0, 0];
    var seed;
    for (seed = 1; seed <= 4000; seed++) {
      var clustered = S.sample({
        method: 'cluster', n: 1, seed: seed, rowCount: 4, clusterValues: ['A', 'B', 'C', 'D'], clusterName: 'ID'
      });
      clusterHits[clustered.indices[0]] += 1;
      var replaced = S.sample({ method: 'random', replacement: true, n: 1, seed: seed, rowCount: 4 });
      drawHits[replaced.draws[0]] += 1;
    }
    clusterHits.forEach(function (count) { expect(count).toBeGreaterThan(750); expect(count).toBeLessThan(1250); });
    drawHits.forEach(function (count) { expect(count).toBeGreaterThan(750); expect(count).toBeLessThan(1250); });
    var named = S.proposeWorkbookNames(['training', 'test', 'splitReport'], ['Training']);
    expect(named.names).toEqual(['Training 2', 'Test 2', 'Split report 2']);
    var quiet = S.exportWorkbook({
      design: 'split',
      headers: ['ID'],
      rows: [['a'], ['b'], ['c'], ['d']],
      trainIndices: [0, 1],
      testIndices: [2, 3],
      includeReport: false,
      seed: 1
    });
    expect(quiet.names).toEqual(['Training', 'Test']);
  });

  test('ratings, shared bins, and a constant field stay on the source scale', () => {
    var ratings = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5];
    var frame = S.distributionFrame(ratings);
    expect(frame.kind).toBe('rating');
    expect(frame.labels).toEqual(['1', '2', '3', '4', '5']);
    var source = S.histogramCounts(ratings, frame);
    var sample = S.histogramCounts([1, 1, 2, 2], frame);
    expect(source.percents).toEqual([20, 20, 20, 20, 20]);
    expect(sample.counts).toEqual([2, 2, 0, 0, 0]);
    expect(sample.percents[0]).toBe(50);
    expect(S.sharedPercentScale([source, sample])).toBe(50);
    var missing = S.histogramCounts([1, null, 1, 2], frame);
    expect(missing.valid).toBe(3);
    expect(missing.counts[0]).toBe(2);
    var constant = S.distributionFrame([4, 4, 4]);
    expect(constant.kind).toBe('constant');
    expect(constant.bins).toBe(1);
    expect(S.histogramCounts([4], constant).percents).toEqual([100]);
    expect(S.distributionFrame([null, null]).ok).toBe(false);
    var wide = S.distributionFrame([0, 3, 12]);
    expect(wide.kind).toBe('continuous');
    expect(wide.bins).toBe(12);
    var peak = S.histogramCounts([0, 12], wide);
    expect(peak.counts[0]).toBe(1);
    expect(peak.counts[11]).toBe(1);
    expect(peak.counts.reduce(function (sum, count) { return sum + count; }, 0)).toBe(2);
    var redraw = S.histogramCounts([12], wide);
    expect(redraw.counts.length).toBe(12);
    expect(redraw.counts[11]).toBe(1);
  });

  test('the rating example has exact mean-gap probability 2/210', () => {
    var values = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5];
    var means = S.absoluteMeanGap(values, [1, 1, 2, 2]);
    expect(means.sourceMean).toBe(3);
    expect(means.sampleMean).toBe(1.5);
    expect(means.gap).toBe(1.5);
    var binned = Math.abs((5 / 12) - 3);
    expect(Math.abs(means.gap - binned)).toBeGreaterThan(1);
    var exact = S.exactDesignGaps({ design: 'srs', statistic: 'mean', payload: values, n: 4 });
    expect(exact.exact).toBe(true);
    expect(exact.discarded).toBe(0);
    expect(exact.gaps.length).toBe(210);
    var report = S.exactTail(1.5, exact.gaps);
    expect(report.tail).toBe(2);
    expect(report.valid).toBe(210);
    expect(report.probability).toBeCloseTo(2 / 210, 12);
    var zero = S.exactTail(0, exact.gaps);
    expect(zero.variable).toBe(true);
    expect(zero.probability).toBe(1);
    var pairs = S.exactDesignGaps({ design: 'srs', statistic: 'mean', payload: [1, 2, 3, 4], n: 2 });
    expect(S.exactTail(1, pairs.gaps)).toMatchObject({ tail: 2, valid: 6, probability: 1 / 3 });
    var missing = S.exactDesignGaps({ design: 'srs', statistic: 'mean', payload: [1, null, 3, null], n: 2 });
    expect(missing.discarded).toBe(1);
    expect(missing.gaps.length).toBe(5);
    expect(S.exactTail(1, missing.gaps).probability).toBeCloseTo(4 / 5, 12);
  });

  test('gap tails keep ties, a zero gap, and the simulation formula', () => {
    var tied = S.referenceTail(1, [1, 1, 0.5]);
    expect(tied.tail).toBe(2);
    expect(tied.probability).toBeCloseTo(3 / 4, 12);
    var near = S.referenceTail(1, [1 + 1e-12, 1 - 1e-6]);
    expect(near.tail).toBe(1);
    expect(S.referenceTail(0, [1, 2]).probability).toBe(1);
    expect(S.referenceTail(3, [1, 2]).probability).toBeCloseTo(1 / 3, 12);
    expect(S.cumulativeSimilarity([0, 1, 1, 1], [1]).D).toBeCloseTo(0.25, 8);
    expect(S.cumulativeSimilarity([1, 1, 1], [1]).D).toBe(0);
    expect(S.totalVariation([5, 5], [4, 0]).gap).toBeCloseTo(0.5, 12);
    expect(S.absoluteMeanGap([1, 100], [1, 1, 100]).gap).toBeCloseTo(16.5, 8);
    var strat = S.exactDesignGaps({
      design: 'strat', statistic: 'mean', payload: [1, 5, 1, 5], n: 2, strata: ['A', 'A', 'B', 'B']
    });
    expect(strat.gaps.slice().sort(function (a, b) { return a - b; })).toEqual([0, 0, 2, 2]);
    expect(S.exactTail(2, strat.gaps).probability).toBe(0.5);
    var cluster = S.exactDesignGaps({
      design: 'cluster', statistic: 'mean', payload: [1, 2, 9], n: 1, clusterValues: ['A', 'B', 'C']
    });
    expect(S.exactTail(5, cluster.gaps)).toMatchObject({ tail: 1, valid: 3 });
    var big = [];
    var i;
    for (i = 0; i < 30; i++) big.push(i);
    expect(S.exactDesignGaps({ design: 'srs', statistic: 'mean', payload: big, n: 10 }).exact).toBe(false);
    var systematic = S.sample({ method: 'sys', seed: S.referenceSeed(0), n: 2, rowCount: 10 });
    var again = S.sample({ method: 'sys', seed: S.referenceSeed(0), n: 2, rowCount: 10 });
    expect(systematic.indices).toEqual(again.indices);
    expect(systematic.indices[0]).toBeLessThan(systematic.indices[1]);
    expect(S.referenceSeed(0)).not.toBe(42);
  });

  test('source ranges, equal schools, and worksheet row numbers cover the frame', () => {
    var ranges = S.sourceRanges(1000, 10);
    expect(ranges).toHaveLength(10);
    expect(ranges[0]).toEqual({ start: 0, end: 100 });
    expect(ranges[9]).toEqual({ start: 900, end: 1000 });
    expect(S.sourceRanges(7, 10).map(function (range) { return range.end; })).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(S.sourceRanges(1, 10)).toEqual([{ start: 0, end: 1 }]);
    expect(S.sourceRanges(0, 10)).toEqual([]);
    var schools = [];
    var s;
    var r;
    for (s = 0; s < 10; s++) for (r = 0; r < 100; r++) schools.push('S' + s);
    expect(S.allocateProportional([100, 100, 100, 100, 100, 100, 100, 100, 100, 100], 200).counts).toEqual([20, 20, 20, 20, 20, 20, 20, 20, 20, 20]);
    var strat = S.sample({ method: 'strat', seed: 42, n: 200, rowCount: 1000, strata: schools, stratumName: 'School' });
    var got = {};
    strat.indices.forEach(function (index) { got[schools[index]] = (got[schools[index]] || 0) + 1; });
    expect(Object.keys(got).length).toBe(10);
    Object.keys(got).forEach(function (key) { expect(got[key]).toBe(20); });
    var clustered = S.sample({ method: 'cluster', seed: 3, n: 2, rowCount: 1000, clusterValues: schools, clusterName: 'School' });
    expect(clustered.indices.length).toBe(200);
    expect(clustered.clusters.filter(function (row) { return row.selected; }).length).toBe(2);
    clustered.clusters.forEach(function (row) { if (row.selected) expect(row.source).toBe(100); });
    var uneven = ['A', 'B', 'B', 'C', 'C', 'C', 'C', 'C', 'C', 'C'];
    var one = S.sample({ method: 'cluster', seed: 4, n: 1, rowCount: 10, clusterValues: uneven, clusterName: 'ID' });
    var chosen = one.clusters.filter(function (row) { return row.selected; })[0];
    expect(one.indices.length).toBe(chosen.source);
    expect([1, 2, 7]).toContain(chosen.source);
    var systematic = S.sample({ method: 'sys', seed: 5, n: 200, rowCount: 1000 });
    expect(systematic.indices.length).toBe(200);
    for (r = 1; r < systematic.indices.length; r++) expect(systematic.indices[r] - systematic.indices[r - 1]).toBe(5);
    var replaced = S.sample({ method: 'random', replacement: true, seed: 8, n: 50, rowCount: 1000 });
    expect(replaced.frequencies.reduce(function (sum, item) { return sum + item.count; }, 0)).toBe(50);
    var split = S.sample({ method: 'split', seed: 1, n: 800, rowCount: 1000, sizeMode: 'count', strategy: 'random' });
    var all = split.trainIndices.concat(split.testIndices).sort(function (a, b) { return a - b; });
    expect(all.length).toBe(1000);
    expect(new Set(all).size).toBe(1000);
    expect(all[0]).toBe(0);
    expect(all[999]).toBe(999);
    expect(S.sourceRowLabel(0, 'Sheet!A5:D1004', false)).toBe('6');
    expect(S.sourceRowLabel(1, 'Sheet!A5:D1004', false)).toBe('7');
    var dup = S.sample({ method: 'random', seed: 9, n: 2, rowCount: 3 });
    expect(new Set(dup.indices).size).toBe(2);
  });
});
