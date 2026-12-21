const UniversalDescriptives = require('./universal-descriptives');

describe('Universal Descriptives summaries', () => {
  test('[1,2,3,missing] gives valid 3, missing 1, mean and median 2, SD 1', () => {
    const summary = UniversalDescriptives.describeNumeric([1, 2, 3, null]);
    expect(summary.n).toBe(3);
    expect(summary.missing).toBe(1);
    expect(summary.mean).toBe(2);
    expect(summary.median).toBe(2);
    expect(summary.sd).toBe(1);
  });

  test('A,A,B,missing gives A 66.67% of 3', () => {
    const summary = UniversalDescriptives.describeCategorical(['A', 'A', 'B', '']);
    expect(summary.n).toBe(3);
    expect(summary.missing).toBe(1);
    expect(summary.top.level).toBe('A');
    expect(summary.top.share).toBeCloseTo(2 / 3, 10);
  });

  test('empty, constant, and single-value inputs stay defined or dashed', () => {
    const empty = UniversalDescriptives.describeNumeric([]);
    expect(empty.n).toBe(0);
    expect(Number.isNaN(empty.mean)).toBe(true);

    const one = UniversalDescriptives.describeNumeric([4]);
    expect(one.n).toBe(1);
    expect(one.mean).toBe(4);
    expect(Number.isNaN(one.sd)).toBe(true);

    const constant = UniversalDescriptives.describeNumeric([5, 5, 5, 5]);
    expect(constant.sd).toBe(0);
    expect(Number.isNaN(constant.skewness)).toBe(true);
    expect(Number.isNaN(constant.kurtosis)).toBe(true);
  });

  test('tied modes are both reported', () => {
    const summary = UniversalDescriptives.describeCategorical(['A', 'B', 'A', 'B']);
    expect(summary.tied).toBe(true);
    expect(summary.modes.map((row) => row.level).sort()).toEqual(['A', 'B']);
  });

  test('histogram last bin includes the maximum', () => {
    const hist = UniversalDescriptives.histogram([1, 2, 3, 4, 10], 3);
    const total = hist.counts.reduce((sum, n) => sum + n, 0);
    expect(total).toBe(5);
    expect(hist.edges[hist.edges.length - 1].hi).toBe(10);
    expect(hist.edges[hist.edges.length - 1].count).toBeGreaterThan(0);
  });

  test('quantiles follow PERCENTILE.INC / type 7', () => {
    const sorted = [1, 2, 3, 4];
    expect(UniversalDescriptives.percentileInc(sorted, 0.25)).toBe(1.75);
    expect(UniversalDescriptives.percentileInc(sorted, 0.5)).toBe(2.5);
    expect(UniversalDescriptives.percentileInc(sorted, 0.75)).toBe(3.25);
  });

  test('IDs and dummy columns are excluded', () => {
    const headers = ['store_id', 'sales', 'region', 'region_North'];
    const rows = [['S1', 10, 'North', 1], ['S2', 12, 'South', 0]];
    const vars = UniversalDescriptives.classifyVariables(headers, rows, [
      { name: 'sales', kind: 'numeric', role: 'Outcome' },
      { name: 'region', kind: 'categorical', role: 'Predictor' }
    ]);
    expect(vars.map((v) => v.name)).toEqual(['sales', 'region']);
  });

  test('regression analysis sample uses complete model rows', () => {
    const model = UniversalDescriptives.regressionModel({
      headers: ['sales', 'spend', 'region'],
      rows: [
        [10, 2, 'North'],
        [12, null, 'South'],
        [9, 3, 'North']
      ],
      y: 'sales',
      xn: ['spend'],
      xc: ['region'],
      parentN: 2
    });
    expect(model.scopes[0].included).toBe(2);
    expect(model.scopes[0].eligible).toBe(3);
    expect(model.scopes[1].id).toBe('eligible');
    expect(model.variables.map((v) => v.name)).toEqual(['sales', 'spend', 'region']);
  });
});
