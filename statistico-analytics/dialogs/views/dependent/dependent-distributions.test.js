/** @jest-environment node */
const D = require('./dependent-distributions.js');

describe('dependent tail probabilities', () => {
  test('F(2, 142) = 95.89 upper tail matches the closed form', () => {
    const f = 95.89;
    const df2 = 142;
    const x = df2 / (df2 + 2 * f);
    const closed = Math.pow(x, df2 / 2);
    const p = D.fUpperTail(f, 2, df2);
    expect(p).toBeGreaterThan(1e-28);
    expect(p).toBeLessThan(1e-25);
    expect(Math.abs(p - closed) / closed).toBeLessThan(1e-6);
  });

  test('a non-positive F has upper tail 1', () => {
    expect(D.fUpperTail(0, 2, 142)).toBe(1);
  });

  test('chi-square df 2 at the 5% point is about 0.05', () => {
    const p = D.chiSquareUpperTail(5.991464547107979, 2);
    expect(p).toBeGreaterThan(0.045);
    expect(p).toBeLessThan(0.055);
  });

  test('Mauchly chi-square for W = 0.9994, n = 72, k = 3 is not the old 0.10 floor', () => {
    const stat = D.mauchlyFromW(0.9994, 72, 3);
    expect(stat.df).toBe(2);
    expect(stat.chiSquare).toBeGreaterThan(0.03);
    expect(stat.chiSquare).toBeLessThan(0.05);
    expect(stat.p).toBeGreaterThan(0.97);
    expect(stat.p).toBeLessThan(0.995);
  });
});

describe('Mauchly from orthonormal contrasts', () => {
  test('two occasions are not tested', () => {
    const m = D.mauchly([[1, 2], [3, 4], [5, 6]]);
    expect(m.applicable).toBe(false);
    expect(m.p).toBeNull();
  });

  test('identical occasion differences are reported as singular', () => {
    const cases = [];
    for (let i = 0; i < 12; i++) cases.push([i, i + 1, i + 2]);
    const m = D.mauchly(cases);
    expect(m.applicable).toBe(true);
    expect(m.singular).toBe(true);
    expect(m.p).toBeNull();
  });

  test('equal orthonormal contrast variances give W = 1 and Greenhouse-Geisser = 1', () => {
    const s2 = Math.sqrt(2);
    const s6 = Math.sqrt(6);
    const c1 = [1 / s2, -1 / s2, 0];
    const c2 = [1 / s6, 1 / s6, -2 / s6];
    const z1 = [1, -1, 0, 0, 1, -1, 0, 0, 1, -1, 0, 0];
    const z2 = [0, 0, 1, -1, 0, 0, 1, -1, 0, 0, 1, -1];
    const cases = z1.map(function (a, i) {
      const b = z2[i];
      return [a * c1[0] + b * c2[0], a * c1[1] + b * c2[1], a * c1[2] + b * c2[2]];
    });
    const m = D.mauchly(cases);
    expect(m.singular).toBe(false);
    expect(m.W).toBeCloseTo(1, 8);
    expect(m.p).toBeCloseTo(1, 6);
    expect(m.epsilonGG).toBeCloseTo(1, 8);
    expect(m.epsilonHF).toBeCloseTo(1, 6);
  });
});
