const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..', '..');
const contractSrc = fs.readFileSync(path.join(__dirname, 'independent-contract.js'), 'utf8');
const hostSrc = fs.readFileSync(path.join(__dirname, 'independent-input-panel.js'), 'utf8');
const whatif = require(path.join(root, 'dialogs/views/independent/independent-whatif.js'));
const cases = JSON.parse(fs.readFileSync(
  'C:/Users/benit/AppData/Local/Temp/indep-validation-evidence/work/independent-means-validation/cases.json',
  'utf8'
));

function loadHost() {
  const context = {
    console: { log() {}, warn() {}, error() {} },
    Math,
    Date,
    JSON,
    document: {
      getElementById() { return null; },
      getElementsByTagName() { return []; }
    },
    sessionStorage: {
      store: {},
      getItem(k) { return this.store[k] || null; },
      setItem(k, v) { this.store[k] = String(v); },
      removeItem(k) { delete this.store[k]; }
    },
    localStorage: { setItem() {} }
  };
  context.window = context;
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(contractSrc, context);
  vm.runInContext(hostSrc, context);
  return context;
}

function fixture(id) {
  return cases.find((c) => c.id === id);
}

function close(actual, expected, abs, rel) {
  return Math.abs(actual - expected) <= (abs + rel * Math.abs(expected));
}

describe('Independent Means validation repairs', () => {
  const host = loadHost();
  const small = fixture('small_unequal');
  const ties = fixture('ties');
  const tiny = fixture('tiny_tail');
  const constant = fixture('constant_diff');
  const training = fixture('training164');
  const tooth = fixture('ToothGrowth');

  test('I01 Student and Welch intervals follow the selected test and confidence', () => {
    const a = small.groups[0].values;
    const b = small.groups[1].values;
    const student = host.computeStudent(a, b, 'two-sided', 0.05);
    const welch = host.computeWelch(a, b, 'two-sided', 0.05);
    expect(close(student.t, -2.01996959199051, 5e-8, 1e-7)).toBe(true);
    expect(student.df).toBe(11);
    expect(close(student.p, 0.0684198211864231, 5e-8, 1e-7)).toBe(true);
    expect(close(student.ciLow, -21.4185334177275, 5e-8, 1e-7)).toBe(true);
    expect(close(student.ciHigh, 0.918533417727449, 5e-8, 1e-7)).toBe(true);
    expect(student.ciLow < 0 && student.ciHigh > 0).toBe(true);
    expect(close(welch.t, -2.49716320238655, 5e-8, 1e-7)).toBe(true);
    expect(close(welch.ciLow, -19.5784323169503, 5e-8, 1e-7)).toBe(true);
    expect(close(welch.ciHigh, -0.92156768304966, 5e-8, 1e-7)).toBe(true);
    const welch99 = host.computeWelch(a, b, 'two-sided', 0.01);
    expect(welch99.ciLow).toBeLessThan(welch.ciLow);
    expect(welch99.ciHigh).toBeGreaterThan(welch.ciHigh);
  });

  test('I02 Mann-Whitney uses tie-corrected variance without continuity correction', () => {
    const mw = host.computeMannWhitney(ties.groups[0].values, ties.groups[1].values, 'two-sided');
    expect(mw.u).toBe(9.5);
    expect(close(mw.z, -1.40083749200696, 5e-8, 1e-7)).toBe(true);
    expect(close(mw.p, 0.16126267435289, 5e-8, 1e-7)).toBe(true);
    const reverse = host.computeMannWhitney(ties.groups[1].values, ties.groups[0].values, 'two-sided');
    expect(close(reverse.z, 1.40083749200696, 5e-8, 1e-7)).toBe(true);
    const tied = host.computeMannWhitney([1, 1, 1], [1, 1, 1], 'two-sided');
    expect(Number.isFinite(tied.p)).toBe(false);
  });

  test('I05 tiny Welch and Student tails stay positive', () => {
    const welch = host.computeWelch(tiny.groups[0].values, tiny.groups[1].values, 'two-sided', 0.05);
    const student = host.computeStudent(tiny.groups[0].values, tiny.groups[1].values, 'two-sided', 0.05);
    expect(welch.p).toBeGreaterThan(0);
    expect(student.p).toBeGreaterThan(0);
    expect(Math.abs(welch.p - 3.22511937456631e-51) / 3.22511937456631e-51).toBeLessThan(1e-4);
    expect(Math.abs(student.p - 2.95281956954523e-51) / 2.95281956954523e-51).toBeLessThan(1e-4);
  });

  test('I08 constant and singleton samples do not invent ordinary inference', () => {
    const welch = host.computeWelch(constant.groups[0].values, constant.groups[1].values, 'two-sided', 0.05);
    expect(Number.isFinite(welch.t)).toBe(false);
    expect(Number.isFinite(welch.p)).toBe(false);
    expect(host.sd([4])).toBeNaN();
    const anova = host.computeOneWayAnovaFromArrays(constant.groups.map((g) => g.values));
    expect(Number.isFinite(anova.f)).toBe(false);
    expect(Number.isFinite(anova.p)).toBe(false);
    const bundle = host.buildIndependentBundle(
      constant.headers,
      constant.rows,
      { compareMode: 'two-vars', selectedColumns: ['A', 'B'], groupA: 'A', groupB: 'B', confidence: 0.95 }
    );
    expect(Number.isFinite(bundle.effects.hedgesG)).toBe(false);
  });

  test('I11 APA text uses the selected alpha and does not call permutation a t-test', () => {
    const rows = small.rows;
    const bundle = host.buildIndependentBundle(small.headers, rows, {
      compareMode: 'two-vars',
      selectedColumns: ['A', 'B'],
      groupA: 'A',
      groupB: 'B',
      confidence: 0.99,
      hypothesis: 'two-sided',
      primaryTest: 'welch'
    });
    expect(bundle.report.apaWelch).toMatch(/no significant/);
    expect(bundle.report.apaWelch).toMatch(/alpha=0.010/);
    expect(bundle.report.apaPermutation).toMatch(/permutation mean-difference/i);
    expect(bundle.setup.designValidation.status).not.toBe('paired-warning');
  });

  test('I07 empty filter stays empty', () => {
    const sent = [];
    host.__sent = sent;
    vm.runInContext(
      'independentRangeData = ' + JSON.stringify([training.headers].concat(training.rows)) + ';' +
      'independentDialog = { messageChild: function (s) { __sent.push(JSON.parse(s)); } };' +
      'sessionStorage.setItem("independentModelSpec", ' + JSON.stringify(JSON.stringify({
        compareMode: 'two-vars',
        selectedColumns: training.headers.slice(0, 2),
        groupA: training.headers[0],
        groupB: training.headers[1],
        permutationIterations: 200
      })) + ');' +
      'independentFilteredRows = null;' +
      'independentFilterActive = false;' +
      'recomputeIndependentFromFilteredRows([]);',
      host
    );
    const message = sent.find((x) => x.type === 'INDEPENDENT_BUNDLE');
    expect(message.payload.explore.n1).toBe(0);
    expect(message.payload.explore.n2).toBe(0);
    expect(message.payload.setup.emptyAnalysis).toBe(true);
  });

  test('I06 what-if rank correction follows the requested family', () => {
    const groups = tooth.groups.map((g, i) => ({
      name: g.name,
      values: g.values.filter(Number.isFinite).slice(i === 0 ? 1 : 0)
    }));
    const bonf = whatif.compute({ groups, alpha: 0.05, method: 'dunn', correction: 'bonferroni' });
    const holm = whatif.compute({ groups, alpha: 0.05, method: 'dunn', correction: 'holm' });
    const none = whatif.compute({ groups, alpha: 0.05, method: 'dunn', correction: 'none' });
    const rowB = bonf.posthocRows.find((r) => r.comparison === 'Dose 0.5 vs Dose 1');
    const rowH = holm.posthocRows.find((r) => r.comparison === 'Dose 0.5 vs Dose 1');
    const rowN = none.posthocRows.find((r) => r.comparison === 'Dose 0.5 vs Dose 1');
    expect(close(rowB.adjP, 0.00161789173062931, 5e-8, 1e-7)).toBe(true);
    expect(rowH.adjP).not.toBe(rowB.adjP);
    expect(close(rowN.adjP, rowN.rawP, 5e-8, 1e-7)).toBe(true);
    expect(bonf.correction).toBe('bonferroni');
  });

  test('I09 what-if Tukey matches the R small_unequal A/C probability', () => {
    const groups = small.groups.map((g) => ({ name: g.name, values: g.values }));
    const model = whatif.compute({ groups, alpha: 0.05, method: 'tukey' });
    const row = model.posthocRows.find((r) => r.comparison === 'A vs C');
    expect(close(row.adjP, 0.9283821904, 5e-8, 1e-7)).toBe(true);
  });

  test('I03 training omnibus eta stays on the three-group model', () => {
    const bundle = host.buildIndependentBundle(training.headers, training.rows, {
      compareMode: 'k-plus',
      selectedColumns: training.headers,
      confidence: 0.95,
      permutationIterations: 200
    });
    expect(close(bundle.results.omnibus.etaSquared, 0.0563990119103931, 5e-8, 1e-7)).toBe(true);
    expect(bundle.effects.eta2).not.toBeCloseTo(bundle.results.omnibus.etaSquared, 6);
  });
});
