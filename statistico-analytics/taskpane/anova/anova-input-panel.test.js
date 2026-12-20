const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadEngine() {
  const code = fs.readFileSync(path.join(__dirname, 'anova-input-panel.js'), 'utf8');
  const ctx = {
    window: {},
    console,
    Math,
    Number,
    JSON,
    isFinite,
    parseFloat,
    parseInt,
    String,
    Object,
    Set,
    Array,
    Date
  };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return ctx;
}

function roundTrip(value) {
  return JSON.parse(JSON.stringify(value));
}

describe('ANOVA empty designs', () => {
  const engine = loadEngine();

  test('an empty two-way model does not become a significant F test after JSON', () => {
    const result = roundTrip(engine.twoWayAnova({}, [], []));
    expect(result.estimable).toBe(false);
    expect(result.N).toBe(0);
    expect(result.FA).toBeNull();
    expect(result.pA).toBeNull();
    expect(result.pB).toBeNull();
    expect(result.pAB).toBeNull();
    expect(result.dfA).toBeNull();
    expect(result.dfError).toBeNull();
    expect(result.etaSqA).toBeNull();
    expect(engine.reportedP(result.pA)).toBe(false);
    expect(engine.reportedSig(result.pA, 0.05)).toBe(false);
    expect(isFinite(result.pA)).toBe(true);
  });

  test('columns that match no rows do not report Factor A as significant', () => {
    const headers = ['id', 'x', 'y'];
    const rows = Array.from({ length: 144 }, function (_, i) { return [i, i, i * 2]; });
    const bundle = roundTrip(engine.buildAnovaBundle(headers, rows, {
      type: 'two-way',
      dv: 'outcome',
      factor1: 'Factor A',
      factor2: 'Factor B',
      posthocMethod: 'tukey',
      alpha: 0.05
    }));
    expect(bundle.aLevels).toEqual([]);
    expect(bundle.bLevels).toEqual([]);
    expect(bundle.spec.dv).toBe('outcome');
    expect(bundle.missingColumns).toEqual(['outcome', 'Factor A', 'Factor B']);
    expect(bundle.twoWay.pA).toBeNull();
    expect(bundle.twoWay.dfA).toBeNull();
    expect(bundle.twoWay.dfError).toBeNull();
    expect(bundle.interactionSig).toBe(false);
    expect(bundle.report.apa).toMatch(/was not computed/);
    expect(bundle.report.apa).not.toMatch(/p < \.001/);
    expect(bundle.report.apa).not.toMatch(/significant main effect/);
  });

  test('one observation in every cell has no residual degrees of freedom', () => {
    const cells = { 'A::X': [1], 'A::Y': [2], 'B::X': [3], 'B::Y': [4] };
    const result = engine.twoWayAnova(cells, ['A', 'B'], ['X', 'Y']);
    expect(result.estimable).toBe(false);
    expect(result.pA).toBeNull();
    expect(result.dfError).toBeNull();
  });

  test('one-way and repeated-measures models with no groups are not tests', () => {
    const one = engine.oneWayAnova({}, []);
    const repeated = engine.repeatedMeasuresAnova([], []);
    expect(one.estimable).toBe(false);
    expect(one.p).toBeNull();
    expect(one.df1).toBeNull();
    expect(repeated.estimable).toBe(false);
    expect(repeated.p).toBeNull();
    expect(repeated.dfConditions).toBeNull();
    expect(engine.buildReport_1way(one, { H: NaN, df: -1, p: NaN }, [], [], 0.05).apa).toMatch(/was not computed/);
    expect(engine.buildReport_rm(repeated, [], 0.05).apa).toMatch(/was not computed/);
  });
});

describe('ANOVA column binding', () => {
  const engine = loadEngine();

  test('144 rows with matching columns produce a two-way test', () => {
    const headers = ['score', 'group', 'site'];
    const rows = Array.from({ length: 144 }, function (_, i) {
      return [10 + (i % 7) + (i % 2), i % 2 ? 'A' : 'B', i % 3 ? 'X' : 'Y'];
    });
    const bundle = roundTrip(engine.buildAnovaBundle(headers, rows, {
      type: 'two-way',
      dv: 'score',
      factor1: 'group',
      factor2: 'site',
      posthocMethod: 'tukey',
      alpha: 0.05
    }));
    expect(bundle.spec.dv).toBe('score');
    expect(bundle.spec.factor1).toBe('group');
    expect(bundle.spec.factor2).toBe('site');
    expect(bundle.aLevels.slice().sort()).toEqual(['A', 'B']);
    expect(bundle.bLevels.slice().sort()).toEqual(['X', 'Y']);
    expect(bundle.twoWay.estimable).toBe(true);
    expect(bundle.twoWay.N).toBe(144);
    expect(bundle.missingColumns).toBeUndefined();
  });

  test('trimmed and numeric headers still find the configured columns', () => {
    const headers = [2024, ' group ', 'site'];
    const rows = Array.from({ length: 12 }, function (_, i) {
      return [1 + (i % 3), i % 2 ? 'A' : 'B', i % 2 ? 'X' : 'Y'];
    });
    const bundle = engine.buildAnovaBundle(headers, rows, {
      type: 'two-way',
      dv: '2024',
      factor1: 'group',
      factor2: 'site'
    });
    expect(bundle.spec.dv).toBe('2024');
    expect(bundle.spec.factor1).toBe('group');
    expect(bundle.aLevels.length).toBe(2);
    expect(bundle.bLevels.length).toBe(2);
    expect(bundle.twoWay.N).toBe(12);
  });

  test('a between-subjects demo spec with two factors is a two-way model', () => {
    const headers = ['adhesion_mpa', 'coating', 'cure_temp_band'];
    const rows = [
      [1, 'Epoxy', 'Low'], [2, 'Epoxy', 'Low'], [3, 'Epoxy', 'High'], [4, 'Epoxy', 'High'],
      [5, 'Acrylic', 'Low'], [6, 'Acrylic', 'Low'], [7, 'Acrylic', 'High'], [8, 'Acrylic', 'High']
    ];
    const bundle = engine.buildAnovaBundle(headers, rows, {
      type: 'between',
      dv: 'adhesion_mpa',
      factor1: 'coating',
      factor2: 'cure_temp_band'
    });
    expect(bundle.type).toBe('two-way');
    expect(bundle.twoWay.N).toBe(8);
    expect(bundle.aLevels.length).toBe(2);
  });
});

describe('ANOVA estimable designs keep the existing F test', () => {
  const engine = loadEngine();

  test('balanced two-way sums of squares, degrees of freedom, and p-values stay put', () => {
    const cells = {
      'A::X': [1, 2, 3],
      'A::Y': [2, 3, 4],
      'B::X': [4, 5, 6],
      'B::Y': [5, 6, 7]
    };
    const result = engine.twoWayAnova(cells, ['A', 'B'], ['X', 'Y']);
    expect(result.estimable).toBe(true);
    expect(result.N).toBe(12);
    expect(result.dfA).toBe(1);
    expect(result.dfB).toBe(1);
    expect(result.dfAB).toBe(1);
    expect(result.dfError).toBe(8);
    expect(result.ssA).toBe(27);
    expect(result.ssError).toBe(8);
    expect(result.FA).toBe(27);
    expect(result.FB).toBe(3);
    expect(result.FAB).toBe(0);
    expect(result.pA).toBeCloseTo(0.0000012156634894289198, 12);
    expect(result.pB).toBeCloseTo(0.07933523985994484, 12);
    expect(result.pAB).toBeCloseTo(0.9505199383665665, 12);
    expect(result.etaSqA).toBeCloseTo(0.7105263157894737, 12);
    expect(engine.reportedSig(result.pA, 0.05)).toBe(true);
    expect(engine.reportedSig(result.pB, 0.05)).toBe(false);
  });

  test('one-way F, df, and p stay on the Wilson-Hilferty values', () => {
    const result = engine.oneWayAnova({ a: [1, 2, 3], b: [4, 5, 6] }, ['a', 'b']);
    expect(result.estimable).toBe(true);
    expect(result.N).toBe(6);
    expect(result.df1).toBe(1);
    expect(result.df2).toBe(4);
    expect(result.F).toBe(13.5);
    expect(result.etaSq).toBeCloseTo(0.7714285714285715, 12);
    expect(result.p).toBeCloseTo(0.0003355500293202862, 12);
  });

  test('a reported p-value is a finite probability, including a real zero', () => {
    expect(engine.reportedP(0)).toBe(true);
    expect(engine.reportedSig(0, 0.05)).toBe(true);
    expect(engine.reportedP(null)).toBe(false);
    expect(engine.reportedP(undefined)).toBe(false);
    expect(engine.reportedP(NaN)).toBe(false);
    expect(engine.reportedP(-0.01)).toBe(false);
    expect(engine.reportedP(1.2)).toBe(false);
    expect(engine.finiteP(NaN)).toBeNull();
    expect(engine.finiteP(1.2)).toBe(1);
  });
});

describe('ANOVA summary refuses a missing p-value', () => {
  const html = fs.readFileSync(
    path.join(__dirname, '../../dialogs/views/anova/anova-results.html'),
    'utf8'
  );
  const header = fs.readFileSync(
    path.join(__dirname, '../../dialogs/views/shared-header.js'),
    'utf8'
  );

  test('the summary treats only a real probability as a p-value', () => {
    expect(html).toMatch(/function _pReported\(p\) \{\s*return typeof p === 'number' && Number\.isFinite\(p\) && p >= 0 && p <= 1;/);
    expect(html).toMatch(/function fmtP\(p\) \{\s*if \(!_pReported\(p\)\) return '—';/);
    expect(html).toMatch(/cannot be tested/);
    expect(html).toMatch(/Each factor needs at least two groups/);
    expect(html).toMatch(/The selected columns were not found in the current data/);
    expect(html).not.toMatch(/>All pairs</);
  });

  test('ANOVA opens on Test Results and keeps Summary links on that table', () => {
    expect(html).toMatch(/switchTab\('results'\)/);
    expect(html).toMatch(/if \(id === 'overview' \|\| id === 'summary'\) id = 'results'/);
    expect(html).toMatch(/'results':\s+'Test Results'/);
    expect(html).toMatch(/Response \(Y\)/);
    expect(html).toMatch(/Grouping variables \(X\)/);
    expect(html).toMatch(/Grouping variable \(X\)/);
    expect(html).toMatch(/id="anovaHero"/);
    expect(html).toMatch(/η² = SS term \/ SS total/);
    expect(html).toMatch(/function populateAnovaTable/);
    expect(html).toMatch(/switchTab\('interactions'\)/);
    expect(html).toMatch(/function switchDrillChart/);
    expect(html).toMatch(/averaged over/);
    expect(html).toMatch(/'comparisons':\s+'Pairwise Comparisons'/);
    expect(html).toMatch(/aria-controls="anovaHypothesesPanel"/);
    expect(html).toMatch(/id="anovaHypothesesPanel"/);
    expect(html).toMatch(/SE\(Δ\)/);
    expect(html).not.toMatch(/Alternatives negate each null/);
    expect(html).not.toMatch(/<th class="col-meaning-cell col-meaning">Meaning<\/th>/);
    expect(header).toMatch(/label: resultLabel, active: true/);
    expect(header).not.toMatch(/tab: 'overview'[\s\S]{0,80}label: 'Summary'/);
  });
});

describe('ANOVA demo run stays on the demo table', () => {
  const engine = loadEngine();
  const inputHtml = fs.readFileSync(
    path.join(__dirname, '../../dialogs/views/anova/anova-input.html'),
    'utf8'
  );
  const panel = fs.readFileSync(path.join(__dirname, 'anova-input-panel.js'), 'utf8');
  const hub = fs.readFileSync(path.join(__dirname, '../hub-app-apps.js'), 'utf8');

  function loadAnovaDemo() {
    const code = fs.readFileSync(
      path.join(__dirname, '../../dialogs/views/shared/demo-fixtures.js'),
      'utf8'
    );
    const ctx = { window: {} };
    vm.createContext(ctx);
    vm.runInContext(code, ctx);
    return (ctx.StatisticoDemoFixtures || ctx.window.StatisticoDemoFixtures).tables.anova;
  }

  test('the builder sends the demo rows with the model', () => {
    expect(inputHtml).toMatch(/body\.demo\s*=/);
    expect(inputHtml).toMatch(/window\.__statisticoDemo/);
    expect(inputHtml).toMatch(/action: 'anovaModel'/);
  });

  test('the hub keeps the adopted demo table for the results runner', () => {
    expect(hub).toMatch(/window\.__statisticoAnovaRun = gr && gr\.values/);
    expect(panel).toMatch(/window\.__statisticoAnovaRun/);
    expect(panel).toMatch(/anovaScopeLocked = demoRun/);
  });

  test('the ANOVA demo table produces a two-way result on 168 rows', () => {
    const demo = loadAnovaDemo();
    expect(demo.rows.length).toBe(168);
    const bundle = roundTrip(engine.buildAnovaBundle(demo.headers, demo.rows, {
      type: 'between',
      dv: 'adhesion_mpa',
      factor1: 'coating',
      factor2: 'cure_temp_band',
      posthocMethod: 'tukey',
      alpha: 0.05
    }));
    expect(bundle.type).toBe('two-way');
    expect(bundle.missingColumns).toBeUndefined();
    expect(bundle.spec.dv).toBe('adhesion_mpa');
    expect(bundle.spec.factor1).toBe('coating');
    expect(bundle.spec.factor2).toBe('cure_temp_band');
    expect(bundle.aLevels.slice().sort()).toEqual(['Acrylic', 'Epoxy', 'Polyurethane']);
    expect(bundle.bLevels.slice().sort()).toEqual(['High', 'Low']);
    expect(bundle.twoWay.estimable).toBe(true);
    expect(bundle.twoWay.N).toBe(168);
    expect(bundle.twoWay.FA).toBeCloseTo(51.89210245938332, 8);
    expect(bundle.twoWay.FAB).toBeCloseTo(29.06625837637375, 8);
    expect(bundle.twoWay.dfAB).toBe(2);
    expect(bundle.twoWay.dfError).toBe(162);
    expect(bundle.twoWay.etaSqAB).toBeCloseTo(1746.657673761898 / 9900.108985851188, 10);
    expect(bundle.twoWay.ssAB / bundle.twoWay.ssTotal).toBeCloseTo(0.1764281258174174, 10);
    expect(engine.reportedP(bundle.twoWay.pA)).toBe(true);
    const coatingLow = bundle.simpleEffects.find(function (s) {
      return s.stratum === 'cure_temp_band = Low' && s.withinFactor === 'coating';
    });
    const coatingHigh = bundle.simpleEffects.find(function (s) {
      return s.stratum === 'cure_temp_band = High' && s.withinFactor === 'coating';
    });
    const tempPoly = bundle.simpleEffects.find(function (s) {
      return s.stratum === 'coating = Polyurethane' && s.withinFactor === 'cure_temp_band';
    });
    expect(coatingLow.rows[0].diff).toBeCloseTo(1.4758214285714217, 8);
    expect(coatingHigh.rows[0].diff).toBeCloseTo(-14.209392857142838, 8);
    expect(bundle.posthoc[0].diff).toBeCloseTo(-6.366785714285719, 8);
    expect(tempPoly.rows).toHaveLength(1);
    expect(bundle.cellDesc.every(function (c) { return c.n === 28; })).toBe(true);
    expect(bundle.twoWay.ssError).toBeCloseTo(4867.474504035714, 8);
    expect(coatingLow.rows[0].se).toBeCloseTo(1.4649753511773476, 8);
    expect(coatingLow.rows[0].se / Math.SQRT2).toBeCloseTo(1.0358940050886463, 8);
    expect(coatingLow.rows[0].p).toBeCloseTo(0.573183, 3);
    expect(coatingLow.rows[1].p).toBeCloseTo(0.000006116, 7);
    expect(coatingLow.rows[2].p).toBeCloseTo(0.000383603, 6);
    expect(coatingLow.rows[0].ciLow).toBeCloseTo(-1.989512095408005, 8);
    expect(coatingLow.rows[0].ciHigh).toBeCloseTo(4.941154952550848, 8);
    expect(bundle.posthoc[0].n1).toBe(56);
    expect(bundle.posthoc[0].se).toBeCloseTo(Math.sqrt(bundle.twoWay.msError * (1 / 56 + 1 / 56)), 10);
    const tempMarg = bundle.posthoc.find(function (r) { return r.factor === 'cure_temp_band'; });
    expect(tempMarg.n1).toBe(84);
    expect(tempMarg.n2).toBe(84);
    expect(tempMarg.k).toBe(2);
    expect(tempMarg.se).toBeCloseTo(Math.sqrt(bundle.twoWay.msError * (1 / 84 + 1 / 84)), 10);
    const highPa = coatingHigh.rows.find(function (r) {
      return /Polyurethane/.test(r.comparison) && /Acrylic/.test(r.comparison);
    });
    expect(highPa.diff).toBeCloseTo(0.9936428571428593, 10);
    expect(highPa.se).toBeCloseTo(1.4649753511773476, 10);
    expect(highPa.se / Math.SQRT2).toBeCloseTo(1.0358940050886463, 10);
    expect(highPa.p).toBeCloseTo(0.7764733161070372, 8);
    expect(highPa.k).toBe(3);
    expect(highPa.df).toBe(162);
  });

  test('pairwise comparison markup names scope counts and marginal-mean weights', () => {
    const html = fs.readFileSync(path.join(__dirname, '../../dialogs/views/anova/anova-results.html'), 'utf8');
    expect(html).toMatch(/Across temperatures/);
    expect(html).toMatch(/Equal weights across/);
    expect(html).toMatch(/What are marginal means\?/);
    expect(html).toMatch(/n = ' \+ ns\[0\]\.n \+ ' per '/);
    expect(html).toMatch(/anova-input-panel\.js\?v=20261220paircounts/);
    expect(html).toMatch(/buildAnovaBundle\(_vdCols, _vdFiltered, twoSpec\)/);
  });

  test('Tukey keeps one unrounded contrast, updates CI with alpha, and handles edge families', () => {
    const demo = loadAnovaDemo();
    const spec = {
      type: 'between', dv: 'adhesion_mpa', factor1: 'coating', factor2: 'cure_temp_band',
      posthocMethod: 'tukey', alpha: 0.05
    };
    const a05 = engine.buildAnovaBundle(demo.headers, demo.rows, spec);
    const a01 = engine.buildAnovaBundle(demo.headers, demo.rows, Object.assign({}, spec, { alpha: 0.01 }));
    const low05 = a05.simpleEffects.find(function (s) {
      return s.stratum === 'cure_temp_band = Low' && s.withinFactor === 'coating';
    }).rows[0];
    const low01 = a01.simpleEffects.find(function (s) {
      return s.stratum === 'cure_temp_band = Low' && s.withinFactor === 'coating';
    }).rows[0];
    expect(low01.p).toBe(low05.p);
    expect(low01.ciLow).not.toBeCloseTo(low05.ciLow, 4);

    const swapped = engine.tukeyHSD({
      Epoxy: a05.cells['Epoxy::Low'],
      Polyurethane: a05.cells['Polyurethane::Low'],
      Acrylic: a05.cells['Acrylic::Low']
    }, ['Epoxy', 'Polyurethane', 'Acrylic'], a05.twoWay.msError, a05.twoWay.dfError, 0.05);
    expect(swapped[0].diff).toBeCloseTo(-low05.diff, 10);
    expect(swapped[0].p).toBeCloseTo(low05.p, 10);
    expect(swapped[0].ciLow).toBeCloseTo(-low05.ciHigh, 10);
    expect(swapped[0].ciHigh).toBeCloseTo(-low05.ciLow, 10);

    const zero = engine.tukeyHSD({ A: [1, 2, 3, 4], B: [1, 2, 3, 4] }, ['A', 'B'], 1, 6, 0.05);
    expect(zero[0].diff).toBe(0);
    expect(zero[0].p).toBe(1);

    const two = engine.tukeyHSD({ A: [1, 2, 3, 4, 5], B: [3, 4, 5, 6, 8] }, ['A', 'B'], 2.2, 8, 0.05);
    const t = Math.abs(two[0].diff / two[0].se);
    expect(two[0].q).toBeCloseTo(t * Math.SQRT2, 10);
    expect(two[0].p).toBeCloseTo(0.04703181123818362, 6);

    const empty = engine.tukeyHSD({ A: [1, 2], B: [] }, ['A', 'B'], 2, 4, 0.05);
    expect(empty[0].unavailable).toMatch(/not estimable/);
    expect(empty[0].p).toBeNaN();

    const uneq = engine.tukeyHSD({ A: [1, 2, 3], B: [4, 5, 6, 7, 8] }, ['A', 'B'], 1.5, 6, 0.05);
    expect(uneq[0].se).toBeCloseTo(Math.sqrt(1.5 * (1 / 3 + 1 / 5)), 12);

    const games = engine.buildAnovaBundle(demo.headers, demo.rows, Object.assign({}, spec, { posthocMethod: 'games' }));
    const bonf = engine.buildAnovaBundle(demo.headers, demo.rows, Object.assign({}, spec, { posthocMethod: 'bonferroni' }));
    expect(games.simpleEffects[0].rows[0].method).toBe('Games-Howell');
    expect(bonf.simpleEffects[0].rows[0].method).toBe('Bonferroni');
    expect(games.simpleEffects[0].rows[0].se).toBeGreaterThan(0);
    expect(bonf.simpleEffects[0].rows[0].se).toBeCloseTo(low05.se, 10);
  });

  test('unbalanced two-way Tukey uses fitted cell n and pooled marginal n', () => {
    const headers = ['y', 'a', 'b'];
    const rows = [];
    const cells = {
      'A1::B1': [1, 2, 3, 4],
      'A2::B1': [3, 4, 5],
      'A3::B1': [2, 2, 3, 4, 5],
      'A1::B2': [2, 3, 4, 5, 6],
      'A2::B2': [6, 7],
      'A3::B2': [4, 5, 6]
    };
    Object.keys(cells).forEach(function (key) {
      const parts = key.split('::');
      cells[key].forEach(function (v) { rows.push([v, parts[0], parts[1]]); });
    });
    const bundle = engine.buildAnovaBundle(headers, rows, {
      type: 'between', dv: 'y', factor1: 'a', factor2: 'b', posthocMethod: 'tukey', alpha: 0.05
    });
    const within = bundle.simpleEffects.find(function (s) {
      return s.stratum === 'b = B1' && s.withinFactor === 'a';
    });
    expect(within.rows[0].n1).toBe(4);
    expect(within.rows[0].n2).toBe(3);
    expect(within.rows[0].se).toBeCloseTo(Math.sqrt(bundle.twoWay.msError * (1 / 4 + 1 / 3)), 10);
    const marg = bundle.posthoc.find(function (r) { return r.factor === 'a' && /A1 vs .*A2/.test(r.comparison); });
    expect(marg.n1).toBe(9);
    expect(marg.n2).toBe(5);
    expect(marg.se).toBeCloseTo(Math.sqrt(bundle.twoWay.msError * (1 / 9 + 1 / 5)), 10);
    const margB = bundle.simpleEffects.find(function (s) {
      return s.stratum === 'a = A1' && s.withinFactor === 'b';
    });
    expect(margB.rows[0].n1).toBe(4);
    expect(margB.rows[0].n2).toBe(5);
  });

  test('the same demo model on a 178-row sheet without those columns stays untested', () => {
    const headers = ['id', 'x', 'y'];
    const rows = Array.from({ length: 178 }, function (_, i) { return [i, i, i * 2]; });
    const bundle = roundTrip(engine.buildAnovaBundle(headers, rows, {
      type: 'between',
      dv: 'adhesion_mpa',
      factor1: 'coating',
      factor2: 'cure_temp_band',
      posthocMethod: 'tukey',
      alpha: 0.05
    }));
    expect(bundle.missingColumns).toEqual(['adhesion_mpa', 'coating', 'cure_temp_band']);
    expect(bundle.twoWay.N).toBe(0);
    expect(bundle.twoWay.pA).toBeNull();
    expect(bundle.aLevels).toEqual([]);
  });

  test('adopting the demo message locks those rows against the workbook range', () => {
    const demo = loadAnovaDemo();
    let begun = null;
    engine.window.StatisticoGlobalRange = {
      beginRun(values, address, mode) { begun = { values, address, mode }; },
      load() { return { values: [['id'], [1]], address: 'Sheet1', mode: 'used' }; }
    };
    expect(engine.applyAnovaScope({
      demo: {
        headers: demo.headers,
        rows: demo.rows,
        address: 'Demo data · Coating adhesion experiment'
      }
    })).toBe(true);
    expect(begun.mode).toBe('demo');
    expect(begun.values.length).toBe(169);
    engine.syncAnovaRangeFromStore();
    expect(begun.values[0]).toEqual(demo.headers);
  });
});
