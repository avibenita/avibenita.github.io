/** @jest-environment node */
const display = require('./histogram-display.js');
const fmt = require('../shared/number-format.js');

function speedLike(n) {
  const values = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    values.push(-0.79554560552346 + t * (1.4484695190465 + 0.79554560552346));
  }
  values[0] = -0.79554560552346;
  values[n - 1] = 1.4484695190465;
  return values;
}

describe('Univariate histogram display', () => {
  test('14 bins on the Speed range keep membership when labels change', () => {
    const values = speedLike(5000);
    const model = display.buildBins(values, 14);
    expect(model.bins).toHaveLength(14);
    expect(model.min).toBeCloseTo(-0.79554560552346, 10);
    expect(model.max).toBeCloseTo(1.4484695190465, 10);
    expect(model.bins.reduce((sum, bin) => sum + bin.count, 0)).toBe(5000);
    expect(model.bins[13].last).toBe(true);
    expect(model.bins[13].hi).toBe(model.max);

    const autoTip = display.tooltipHtml(model.bins[6], model.n, { preference: 'auto', locale: 'en-US' });
    const zeroTip = display.tooltipHtml(model.bins[6], model.n, { preference: '0', locale: 'en-US' });
    expect(autoTip.count).toBe(zeroTip.count);
    expect(autoTip.range).not.toBe(zeroTip.range);
    expect(display.sameBins(model, display.buildBins(values, 14))).toBe(true);
  });

  test('tooltips report bounds, inclusion, count, and percent', () => {
    const model = display.buildBins([-0.8, -0.1, 0.2, 1.45], 2);
    const first = display.tooltipHtml(model.bins[0], 4, { preference: '2', locale: 'en-US' });
    const last = display.tooltipHtml(model.bins[1], 4, { preference: '2', locale: 'en-US' });
    expect(first.inclusion).toMatch(/excludes the upper bound/);
    expect(last.inclusion).toMatch(/includes both ends/);
    expect(first.html).toMatch(/observations/);
    expect(last.range.endsWith(']')).toBe(true);
  });

  test('constant and empty series stay defined', () => {
    expect(display.buildBins([], 10).bins).toHaveLength(0);
    const constant = display.buildBins([1.2, 1.2, 1.2], 8);
    expect(constant.bins).toHaveLength(1);
    expect(constant.bins[0].count).toBe(3);
    expect(fmt.niceTicks(1.2, 1.2, 400).ticks).toEqual([1.2]);
  });
});
