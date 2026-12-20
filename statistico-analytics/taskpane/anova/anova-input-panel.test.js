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
