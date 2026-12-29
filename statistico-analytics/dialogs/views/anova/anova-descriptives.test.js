const fs = require('fs');
const path = require('path');
const vm = require('vm');
const desc = require('./anova-descriptives');

function loadDemo() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../shared/demo-fixtures.js'), 'utf8'), ctx);
  return (ctx.StatisticoDemoFixtures || ctx.window.StatisticoDemoFixtures).tables.anova;
}

function loadEngine() {
  const code = fs.readFileSync(path.join(__dirname, '../../../taskpane/anova/anova-input-panel.js'), 'utf8');
  const ctx = {
    window: {}, console, Math, Number, JSON, isFinite, parseFloat, parseInt, String, Object, Set, Map, Array, Date, Float64Array, Infinity, NaN
  };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return ctx;
}

describe('ANOVA descriptive statistics', () => {
  test('the textbook five-value sample keeps inclusive quantiles', () => {
    const stats = desc.describe([1, 2, 3, 4, 5]);
    expect(stats.n).toBe(5);
    expect(stats.mean).toBe(3);
    expect(stats.median).toBe(3);
    expect(stats.variance).toBe(2.5);
    expect(stats.q1).toBe(2);
    expect(stats.q3).toBe(4);
    expect(stats.iqr).toBe(2);
    expect(stats.sd).toBeCloseTo(Math.sqrt(2.5), 12);
    expect(stats.se).toBeCloseTo(Math.sqrt(2.5) / Math.sqrt(5), 12);
    const t = desc.tCritTwoSided(4, 0.95);
    expect(t).toBeCloseTo(2.7764451051977987, 6);
    expect(stats.ciLow).toBeCloseTo(3 - t * stats.se, 10);
    expect(stats.ciHigh).toBeCloseTo(3 + t * stats.se, 10);
    expect(stats.skewness).toBeCloseTo(0, 12);
  });

  test('n below 2 suppresses dispersion and n below the shape thresholds stays undefined', () => {
    const one = desc.describe([4.2]);
    expect(one.n).toBe(1);
    expect(one.mean).toBe(4.2);
    expect(one.sd).toBeNaN();
    expect(one.ciLow).toBeNaN();
    const two = desc.describe([1, 3]);
    expect(two.sd).toBeCloseTo(Math.SQRT2, 12);
    expect(two.skewness).toBeNaN();
    expect(two.kurtosis).toBeNaN();
    const constant = desc.describe([5, 5, 5, 5]);
    expect(constant.sd).toBe(0);
    expect(constant.skewness).toBeNaN();
    expect(constant.kurtosis).toBeNaN();
    const empty = desc.describe([]);
    expect(empty.n).toBe(0);
    expect(empty.mean).toBeNaN();
  });

  test('ties keep every observation and the inclusive median', () => {
    const stats = desc.describe([2, 2, 2, 8]);
    expect(stats.n).toBe(4);
    expect(stats.median).toBe(2);
    expect(stats.min).toBe(2);
    expect(stats.max).toBe(8);
  });

  test('the last histogram bin includes the upper endpoint', () => {
    const hist = desc.histogram([1, 2, 3, 4, 5], 4);
    const total = hist.counts.reduce((s, n) => s + n, 0);
    expect(total).toBe(5);
    expect(hist.edges[hist.edges.length - 1].high).toBe(5);
    expect(hist.counts[hist.counts.length - 1]).toBeGreaterThan(0);
  });

  test('a value on an interior edge enters the bin that starts there', () => {
    const hist = desc.histogram([0, 1, 2, 3, 4], 4);
    const onEdge = desc.countOnSharedEdges([1], hist);
    expect(hist.edges[1].low).toBe(1);
    expect(onEdge.counts[1]).toBe(1);
    expect(onEdge.counts[0]).toBe(0);
  });

  test('constant values use one centered bin', () => {
    const hist = desc.histogram([7, 7, 7], 12);
    expect(hist.bins).toBe(1);
    expect(hist.counts).toEqual([3]);
  });

  test('empty input has no histogram edges', () => {
    expect(desc.histogram([], 12)).toBeNull();
    expect(desc.groupedHistograms([], [{ label: 'A', cases: [] }], 12)).toBeNull();
  });
});

describe('ANOVA demo descriptives bind to included rows', () => {
  const demo = loadDemo();
  const engine = loadEngine();
  const bundle = engine.buildAnovaBundle(demo.headers, demo.rows, {
    type: 'between',
    dv: 'adhesion_mpa',
    factor1: 'coating',
    factor2: 'cure_temp_band',
    posthocMethod: 'tukey',
    alpha: 0.05
  });
  const pack = desc.collectCases({
    headers: demo.headers,
    rows: demo.rows,
    spec: bundle.spec
  });

  test('the balanced demo keeps 168 unique coupon marks', () => {
    expect(demo.headers[0]).toBe('coupon_id');
    expect(pack.cases).toHaveLength(168);
    expect(new Set(pack.cases.map((c) => c.id)).size).toBe(168);
    expect(pack.missingResponse).toBe(0);
    expect(pack.otherExclusions).toBe(0);
    expect(pack.idColumn).toBe('coupon_id');
  });

  test('combination, coating, and cure scopes keep the demo cell counts', () => {
    const scopes = desc.scopesFor(bundle, pack.cases);
    expect(scopes.map((s) => s.id)).toEqual(['overall', 'a', 'b', 'ab']);
    expect(desc.defaultScopeId(bundle)).toBe('ab');
    const cells = desc.groupCases(pack.cases, scopes[3], bundle, bundle.aLevels, bundle.bLevels);
    expect(cells).toHaveLength(6);
    expect(cells.every((g) => g.cases.length === 28)).toBe(true);
    expect(cells.map((g) => g.label)).toEqual([
      'Polyurethane · Low', 'Polyurethane · High',
      'Epoxy · Low', 'Epoxy · High',
      'Acrylic · Low', 'Acrylic · High'
    ]);
    const coating = desc.groupCases(pack.cases, scopes[1], bundle, bundle.aLevels, bundle.bLevels);
    expect(coating.map((g) => g.cases.length)).toEqual([56, 56, 56]);
    const cure = desc.groupCases(pack.cases, scopes[2], bundle, bundle.aLevels, bundle.bLevels);
    expect(cure.map((g) => g.cases.length)).toEqual([84, 84]);
  });

  test('raw demo means match the included rows rather than adjusted margins', () => {
    const all = desc.describe(pack.cases.map((c) => c.y));
    expect(all.n).toBe(168);
    expect(all.mean).toBeCloseTo(60.90572023809527, 10);
    expect(all.sd).toBeCloseTo(Math.sqrt(9900.108985851195 / 167), 10);
    expect(all.sd).toBeCloseTo(7.70, 2);
    const low = desc.describe(pack.cases.filter((c) => c.b === 'Low').map((c) => c.y));
    const high = desc.describe(pack.cases.filter((c) => c.b === 'High').map((c) => c.y));
    expect(low.mean).toBeCloseTo(59.90672619047618, 10);
    expect(high.mean).toBeCloseTo(61.90471428571428, 10);
    const cellMeans = desc.groupCases(pack.cases, { kind: 'combinations' }, bundle, bundle.aLevels, bundle.bLevels)
      .map((g) => desc.describe(g.cases.map((c) => c.y)).mean);
    const unweighted = cellMeans.reduce((s, v) => s + v, 0) / cellMeans.length;
    expect(unweighted).toBeCloseTo(all.mean, 10);
    const t = desc.tCritTwoSided(167, 0.95);
    expect(all.ciLow).toBeCloseTo(all.mean - t * all.se, 10);
    expect(bundle.twoWay.N).toBe(168);
  });

  test('missing responses and empty cells stay separate from fitted counts', () => {
    const rows = demo.rows.map((r) => r.slice());
    rows[0][demo.headers.indexOf('adhesion_mpa')] = '';
    rows[1][demo.headers.indexOf('coating')] = '';
    const missing = desc.collectCases({ headers: demo.headers, rows: rows, spec: bundle.spec });
    expect(missing.missingResponse).toBe(1);
    expect(missing.otherExclusions).toBe(1);
    expect(missing.cases).toHaveLength(166);
    const emptyCellRows = demo.rows.filter((r) => !(r[2] === 'Acrylic' && r[3] === 'High'));
    const reduced = desc.collectCases({ headers: demo.headers, rows: emptyCellRows, spec: bundle.spec });
    const cells = desc.groupCases(reduced.cases, { kind: 'combinations' }, bundle, bundle.aLevels, bundle.bLevels);
    const acrylicHigh = cells.find((g) => g.label === 'Acrylic · High');
    expect(acrylicHigh.cases).toHaveLength(0);
    expect(desc.describe(acrylicHigh.cases.map((c) => c.y)).n).toBe(0);
    expect(desc.describe(acrylicHigh.cases.map((c) => c.y)).mean).toBeNaN();
  });

  test('unequal cells keep their own n and raw means', () => {
    const rows = demo.rows.filter((r, i) => !(r[2] === 'Epoxy' && r[3] === 'High' && i % 2 === 0));
    const packU = desc.collectCases({ headers: demo.headers, rows: rows, spec: bundle.spec });
    const cells = desc.groupCases(packU.cases, { kind: 'combinations' }, bundle, bundle.aLevels, bundle.bLevels);
    const epoxyHigh = cells.find((g) => g.label === 'Epoxy · High');
    expect(epoxyHigh.cases.length).toBeLessThan(28);
    expect(epoxyHigh.cases.length).toBeGreaterThan(0);
    const stats = desc.describe(epoxyHigh.cases.map((c) => c.y));
    const rawMean = epoxyHigh.cases.reduce((s, c) => s + c.y, 0) / epoxyHigh.cases.length;
    expect(stats.mean).toBeCloseTo(rawMean, 12);
  });

  test('shared 12-bin edges reconstruct the pooled demo counts', () => {
    const all = pack.cases.map((c) => c.y);
    const pooled = desc.histogram(all, 12);
    expect(pooled.counts).toEqual([2, 5, 11, 24, 28, 26, 26, 20, 13, 6, 5, 2]);
    const scopes = desc.scopesFor(bundle, pack.cases);
    [['a', [56, 56, 56]], ['b', [84, 84]], ['ab', [28, 28, 28, 28, 28, 28]]].forEach(([id, sizes]) => {
      const scope = scopes.find((s) => s.id === id);
      const groups = desc.groupCases(pack.cases, scope, bundle, bundle.aLevels, bundle.bLevels);
      expect(groups.map((g) => g.cases.length)).toEqual(sizes);
      const grouped = desc.groupedHistograms(all, groups, 12);
      const rebuilt = grouped.edges.map((_, i) => grouped.panels.reduce((s, p) => s + p.counts[i], 0));
      expect(rebuilt).toEqual(pooled.counts);
      expect(desc.equalGroupSizes(groups)).toBe(true);
      grouped.panels.forEach((panel, i) => {
        expect(panel.mean).toBeCloseTo(desc.describe(groups[i].cases.map((c) => c.y)).mean, 12);
      });
    });
  });

  test('unequal groups and empty cells keep shared edges without dividing by zero', () => {
    const rows = demo.rows.filter((r) => !(r[2] === 'Acrylic' && r[3] === 'High'));
    const reduced = desc.collectCases({ headers: demo.headers, rows: rows, spec: bundle.spec });
    const groups = desc.groupCases(reduced.cases, { kind: 'combinations' }, bundle, bundle.aLevels, bundle.bLevels);
    expect(desc.equalGroupSizes(groups)).toBe(false);
    const grouped = desc.groupedHistograms(reduced.cases.map((c) => c.y), groups, 12);
    const empty = grouped.panels.find((p) => p.label === 'Acrylic · High');
    expect(empty.n).toBe(0);
    expect(empty.empty).toBe(true);
    expect(empty.mean).toBeNaN();
    expect(empty.counts.every((n) => n === 0)).toBe(true);
  });

  test('histogram panel means match the raw included-row means', () => {
    const all = pack.cases.map((c) => c.y);
    const overall = desc.groupedHistograms(all, [{ label: 'All observations', cases: pack.cases }], 12);
    expect(overall.panels[0].mean).toBeCloseTo(60.90572023809527, 10);
    const coating = desc.groupCases(pack.cases, { kind: 'factor', factor: 'a' }, bundle, bundle.aLevels, bundle.bLevels);
    const grouped = desc.groupedHistograms(all, coating, 7);
    expect(grouped.panels.map((p) => p.label)).toEqual(['Polyurethane', 'Epoxy', 'Acrylic']);
    expect(grouped.panels[0].mean).toBeCloseTo(60.151875, 10);
    expect(grouped.panels[1].mean).toBeCloseTo(66.5186607142857, 10);
    expect(grouped.panels[2].mean).toBeCloseTo(56.046625, 10);
    const constant = desc.groupedHistograms([4, 4, 4], [{ label: 'Same', cases: [4, 4, 4] }], 12);
    expect(constant.min).toBe(4);
    expect(constant.max).toBe(4);
    expect(constant.panels[0].mean).toBe(4);
    const single = desc.groupedHistograms([9], [{ label: 'One', cases: [9] }], 12);
    expect(single.panels[0].n).toBe(1);
    expect(single.panels[0].mean).toBe(9);
  });
});

describe('ANOVA Descriptives workspace markup', () => {
  const html = fs.readFileSync(path.join(__dirname, 'anova-results.html'), 'utf8');

  test('the Descriptives tab is one workspace without the stacked panels', () => {
    expect(html).toMatch(/id="anovaDescWorkspace"/);
    expect(html).toMatch(/anova-descriptives\.js\?v=20261220share/);
    expect(html).toMatch(/group-descriptives\.js\?v=20261220share/);
    expect(html).toMatch(/group-descriptives\.css\?v=20261220share/);
    const css = fs.readFileSync(path.join(__dirname, '../shared/group-descriptives.css'), 'utf8');
    expect(css).toMatch(/gd-desc-histwrap/);
    expect(css).toMatch(/gd-desc-histmean/);
    expect(css).not.toMatch(/gd-desc-histsvg\{[^}]*max-height:112px/);
    const js = fs.readFileSync(path.join(__dirname, '../shared/group-descriptives.js'), 'utf8');
    expect(js).toMatch(/gd-desc-histmean/);
    expect(js).toMatch(/Mean ' \+ fmt\(panel\.mean, 3\)/);
    expect(html).toMatch(/function renderAnovaDescriptives/);
    expect(html).not.toMatch(/id="panelOverallHist"/);
    expect(html).not.toMatch(/id="panelTimes"/);
    expect(html).not.toMatch(/id="hintTim"/);
    expect(html).not.toMatch(/id="timEtaBadge"/);
    expect(html).toMatch(/id="panelInteraction"/);
    expect(html).toMatch(/function populateAnovaTable/);
    expect(css).toMatch(/gd-desc-matrix/);
    expect(html).toMatch(/decimalPlaces: function/);
  });
});
