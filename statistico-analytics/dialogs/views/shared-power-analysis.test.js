const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadPower() {
  const code = fs.readFileSync(path.join(__dirname, 'shared-power-analysis.js'), 'utf8');
  const ctx = { window: {}, console, Math, Number, parseInt, parseFloat, isFinite, String, Object };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return ctx.StatisticoPowerAnalysis;
}

describe('ANOVA power context', () => {
  const power = loadPower();

  test('a one-way result keeps the existing group count and eta-squared', () => {
    const ctx = power.anovaContext({
      spec: { alpha: 0.05 },
      oneWay: { N: 6, k: 2, etaSq: 0.7714285714285715, cohenF: Math.sqrt(0.7714285714285715 / (1 - 0.7714285714285715)) }
    });
    expect(ctx.design).toBe('one-way');
    expect(ctx.n).toBe(6);
    expect(ctx.k).toBe(2);
    expect(ctx.df1).toBe(1);
    expect(ctx.df2).toBe(4);
    expect(ctx.effect).toBeCloseTo(0.7714285714285715, 12);
  });

  test('a two-way result uses the cell count and the largest eta-squared', () => {
    const ctx = power.anovaContext({
      spec: { alpha: 0.05 },
      twoWay: {
        estimable: true,
        N: 168,
        dfA: 2,
        dfB: 1,
        etaSqA: 0.31497780908313056,
        etaSqB: 0.016935386291764172,
        etaSqAB: 0.1764281258174174
      }
    });
    expect(ctx.design).toBe('two-way');
    expect(ctx.n).toBe(168);
    expect(ctx.k).toBe(6);
    expect(ctx.df1).toBe(5);
    expect(ctx.df2).toBe(162);
    expect(ctx.effect).toBeCloseTo(0.31497780908313056, 12);
    expect(ctx.f2).toBeCloseTo(0.31497780908313056 / (1 - 0.31497780908313056), 12);
  });

  test('an inestimable two-way result does not invent a power context', () => {
    expect(power.anovaContext({
      twoWay: { estimable: false, N: 0, dfA: null, dfB: null, etaSqA: null, etaSqB: null, etaSqAB: null }
    })).toBeNull();
  });
});

describe('ANOVA power page wiring', () => {
  const html = fs.readFileSync(path.join(__dirname, 'anova/anova-results.html'), 'utf8');
  const js = fs.readFileSync(path.join(__dirname, 'shared-power-analysis.js'), 'utf8');

  test('the results page loads the power script that reads a two-way bundle', () => {
    expect(html).toMatch(/shared-power-analysis\.js\?v=20261219power/);
    expect(js).toMatch(/design: 'two-way'/);
    expect(js).toMatch(/customRequiredN\.textContent = '—'/);
    expect(js).not.toMatch(/if \(!ctx\) \{\s*if \(customRequiredN\) \{\s*customRequiredN\.textContent = 'Error'/);
  });
});
