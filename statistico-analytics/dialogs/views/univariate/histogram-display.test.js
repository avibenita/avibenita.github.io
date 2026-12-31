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

function illustrativeModel() {
  const edges = Array.from({ length: 15 }, (_, i) => -0.8 + i * 2.25 / 14);
  const bins = [];
  for (let i = 0; i < 14; i++) {
    bins.push({
      index: i,
      lo: edges[i],
      hi: edges[i + 1],
      last: i === 13,
      count: 1,
      center: (edges[i] + edges[i + 1]) / 2,
      width: edges[i + 1] - edges[i]
    });
  }
  return { min: edges[0], max: edges[14], binWidth: bins[0].width, bins, n: 14 };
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

    const autoTip = display.tooltipHtml(model.bins[6], model.n, { preference: 'auto', locale: 'en-US', model });
    const threeTip = display.tooltipHtml(model.bins[6], model.n, { preference: '3', locale: 'en-US', model });
    expect(autoTip.count).toBe(threeTip.count);
    expect(autoTip.range).not.toBe(threeTip.range);
    expect(display.sameBins(model, display.buildBins(values, 14))).toBe(true);
  });

  test('tooltips report bounds, inclusion, count, and percent', () => {
    const model = display.buildBins([-0.8, -0.1, 0.2, 1.45], 2);
    const first = display.tooltipHtml(model.bins[0], 4, { preference: '2', locale: 'en-US', model });
    const last = display.tooltipHtml(model.bins[1], 4, { preference: '2', locale: 'en-US', model });
    expect(first.inclusion).toMatch(/excludes the upper bound/);
    expect(last.inclusion).toMatch(/includes both ends/);
    expect(first.html).toMatch(/observations/);
    expect(first.range).toMatch(/ to /);
    expect(last.range).toMatch(/\u2212|1\.45|0\./);
  });

  test('constant and empty series stay defined', () => {
    expect(display.buildBins([], 10).bins).toHaveLength(0);
    expect(display.rangePlan(display.buildBins([], 10), 'auto', 'en-US').labels).toHaveLength(0);
    const constant = display.buildBins([1.2, 1.2, 1.2], 8);
    expect(constant.bins).toHaveLength(1);
    expect(constant.bins[0].count).toBe(3);
    expect(fmt.niceTicks(1.2, 1.2, 400).ticks).toEqual([1.2]);
    const plan = display.rangePlan(constant, 'auto', 'en-US', 640, 13);
    expect(plan.labels).toHaveLength(1);
    expect(plan.labels[0].text).toMatch(/1\.20 to 1\.20/);
  });

  test('illustrative Speed edges use Auto 2 places and manual 3 places', () => {
    const model = illustrativeModel();
    expect(model.bins[0].lo).toBeCloseTo(-0.8, 12);
    expect(model.bins[0].hi).toBeCloseTo(-0.639285714, 8);
    const autoPlan = display.rangePlan(model, 'auto', 'en-US', 900, 13);
    const threePlan = display.rangePlan(model, '3', 'en-US', 900, 13);
    const defaultPlan = display.rangePlan(model, fmt.DEFAULT_PREFERENCE, 'en-US', 900, 13);
    expect(autoPlan.labels[0].text).toBe('\u22120.80 to \u22120.64');
    expect(threePlan.labels[0].text).toBe('\u22120.800 to \u22120.639');
    expect(defaultPlan.labels[0].text).toBe('\u22120.800 to \u22120.639');
    expect(fmt.DEFAULT_PREFERENCE).toBe('3');
    expect(autoPlan.labels).toHaveLength(14);
    expect(autoPlan.labels[0].hi).toBe(autoPlan.labels[1].lo);
  });

  test('Speed 14-bin ranges stay complete at Auto, 0, 3, and 6', () => {
    const values = speedLike(5000);
    const model = display.buildBins(values, 14);
    const raw = model.bins.map((bin) => [bin.lo, bin.hi, bin.count]);
    ['auto', '0', '3', '6'].forEach((preference) => {
      const plan = display.rangePlan(model, preference, 'en-US', 900, 13);
      expect(plan.labels).toHaveLength(14);
      plan.labels.forEach((label, index) => {
        expect(label.text).toMatch(/ to /);
        expect(label.lo).toBeTruthy();
        expect(label.hi).toBeTruthy();
        if (index > 0) expect(label.lo).toBe(plan.labels[index - 1].hi);
      });
      expect(model.bins.map((bin) => [bin.lo, bin.hi, bin.count])).toEqual(raw);
    });
    const zeroPlan = display.rangePlan(model, '0', 'en-US', 900, 13);
    expect(zeroPlan.digits).toBeGreaterThanOrEqual(2);
    expect(zeroPlan.overrideNote).toMatch(/Ranges need \d+ decimals/);
  });

  test('negative, zero-crossing, tiny, and integral edges stay distinct', () => {
    const negative = display.rangePlan(display.buildBins([-4.2, -3.1, -1.4, -0.2], 3), 'auto', 'en-US');
    expect(negative.labels.every((label) => label.text.indexOf('\u2212') !== -1)).toBe(true);

    const crossing = display.rangePlan(display.buildBins([-1.2, -0.1, 0.4, 1.1], 4), 'auto', 'en-US');
    expect(crossing.labels).toHaveLength(4);
    expect(crossing.labels.some((label) => /0\.00|0 to|to 0/.test(label.text) || label.lo.indexOf('\u2212') === 0)).toBe(true);

    const tiny = display.rangePlan(display.buildBins([1.2e-6, 1.8e-6, 2.4e-6, 3.1e-6], 3), 'auto', 'en-US');
    expect(tiny.labels[0].lo).not.toBe(tiny.labels[0].hi);
    expect(tiny.scale === 1 || tiny.scale < 1e-4).toBe(true);

    const integral = display.rangePlan(display.buildBins([0, 1, 2, 3, 4, 5, 6], 3), 'auto', 'en-US');
    expect(integral.start).toBe(0);
    expect(integral.labels[0].text).toMatch(/0 to /);

    const zeroish = display.rangePlan(display.buildBins([-0.0004, 0.0002, 0.0008], 2), '2', 'en-US');
    expect(zeroish.labels.join(' ')).not.toMatch(/\u22120\.00 to 0\.00/);
  });

  test('dense labels stack or thin instead of shrinking type or scrolling', () => {
    const model = illustrativeModel();
    const plan = display.rangePlan(model, '6', 'en-US', 280, 14);
    expect(plan.layout.fontPx).toBeGreaterThanOrEqual(14);
    expect(['stack', 'sparse']).toContain(plan.layout.mode);
    expect(plan.layout.mode).not.toBe('line');
    expect(plan.layout.scroll).toBe(false);
    expect(plan.layout.minWidth).toBe(280);
    expect(plan.layout.shown.length).toBeGreaterThan(0);
    expect(plan.layout.shown.length).toBeLessThanOrEqual(14);
    expect(plan.labels[0].html).toMatch(/hist-range-lo/);
    expect(plan.labels[0].html).toMatch(/to /);
  });

  test('two-decimal Speed labels read as a lower line above to plus the upper line', () => {
    const plan = display.rangePlan(illustrativeModel(), '2', 'en-US', 900, 14);
    expect(plan.labels[0].lo).toBe('\u22120.80');
    expect(plan.labels[0].hi).toBe('\u22120.64');
    expect(plan.labels[0].html).toContain('\u22120.80');
    expect(plan.labels[0].html).toContain('to \u22120.64');
    expect(plan.layout.mode).not.toBe('line');
  });

  test('fourteen Speed bins thin to bins 1, 3, 5, 8, 10, 12 and 14 when seven labels fit', () => {
    const plan = display.rangePlan(display.buildBins(speedLike(5000), 14), '4', 'en-US', 720, 14);
    expect(plan.layout.shownCount).toBeLessThanOrEqual(14);
    if (plan.layout.shownCount === 7) {
      expect(plan.layout.shown).toEqual([0, 2, 4, 7, 9, 11, 13]);
      expect(plan.layout.caption).toBe('Showing 7 of 14 ranges');
    }
    expect(plan.layout.shown[0]).toBe(0);
    expect(plan.layout.shown[plan.layout.shown.length - 1]).toBe(13);
  });

  test('16 Speed bins at 5 decimals keep the full plot and complete ranges', () => {
    const model = display.buildBins(speedLike(5000), 16);
    const plan = display.rangePlan(model, '5', 'en-US', 1100, 12);
    expect(plan.labels).toHaveLength(16);
    expect(plan.digits).toBe(5);
    expect(plan.layout.fontPx).toBeGreaterThanOrEqual(12);
    expect(plan.layout.scroll).toBe(false);
    expect(plan.layout.minWidth).toBe(1100);
    expect(plan.layout.mode).not.toBe('scroll');
    plan.labels.forEach((label, index) => {
      expect(label.text).toMatch(/ to /);
      if (index > 0) expect(label.lo).toBe(plan.labels[index - 1].hi);
    });
    if (plan.layout.shownCount < 16) {
      expect(plan.layout.caption).toBe('Showing ' + plan.layout.shownCount + ' of 16 ranges');
      expect(plan.layout.shown[0]).toBe(0);
      expect(plan.layout.shown[plan.layout.shown.length - 1]).toBe(15);
    }
  });

  test('50 Speed bins stay on the available plot width at every precision', () => {
    const model = display.buildBins(speedLike(5000), 50);
    expect(model.bins.reduce((sum, bin) => sum + bin.count, 0)).toBe(5000);
    ['auto', '0', '3', '6'].forEach((preference) => {
      const plan = display.rangePlan(model, preference, 'en-US', 720, 12, 20);
      expect(plan.labels).toHaveLength(50);
      expect(plan.layout.scroll).toBe(false);
      expect(plan.layout.minWidth).toBe(720);
      expect(plan.layout.shownCount).toBeGreaterThan(0);
      expect(plan.layout.shownCount).toBeLessThan(50);
      expect(plan.layout.caption).toMatch(/^Showing \d+ of 50 ranges$/);
      plan.layout.shown.forEach((index) => {
        expect(plan.labels[index].text).toMatch(/ to /);
      });
    });
    const three = display.rangePlan(model, '3', 'en-US', 720, 12, 20);
    const six = display.rangePlan(model, '6', 'en-US', 720, 12, 20);
    expect(three.layout.minWidth).toBe(six.layout.minWidth);
  });

  test('a single fitting range follows the active bin', () => {
    const model = display.buildBins(speedLike(5000), 50);
    const plan = display.rangePlan(model, '6', 'en-US', 160, 13, 21);
    expect(plan.layout.scroll).toBe(false);
    expect(plan.layout.minWidth).toBe(160);
    if (plan.layout.shownCount === 1) {
      expect(plan.layout.shown).toEqual([21]);
      expect(plan.labels[21].text).toMatch(/ to /);
    }
  });

  test('Speed n=5000 Sturges stays 14 and two bins on 0..4 split 2 and 3', () => {
    expect(display.automaticBinCount('sturges', speedLike(5000))).toBe(14);
    const model = display.buildBins([0, 1, 2, 3, 4], 2);
    expect(model.bins.map((bin) => bin.count)).toEqual([2, 3]);
    expect(model.bins.reduce((sum, bin) => sum + bin.count, 0)).toBe(5);
    expect(model.min).toBe(0);
    expect(model.max).toBe(4);
  });

  test('manual bin entry accepts 2 to 100 and rejects blank, fractions, and ends', () => {
    expect(display.parseBinEntry('60')).toEqual({ ok: true, value: 60 });
    expect(display.parseBinEntry('2')).toEqual({ ok: true, value: 2 });
    expect(display.parseBinEntry('100')).toEqual({ ok: true, value: 100 });
    ['0', '101', '2.5', '', '  ', 'abc'].forEach((raw) => {
      expect(display.parseBinEntry(raw)).toEqual({ ok: false, error: 'Enter a whole number from 2 to 100.' });
    });
  });

  test('hover readout is one line with half-open bounds and a closed last bin', () => {
    const model = display.buildBins(speedLike(5000), 14);
    const line = display.hoverLine(model.bins[9], model.n, { preference: '4', locale: 'en-US' });
    expect(line).toMatch(/^Bin 10 · \[/);
    expect(line).toMatch(/\d of 5,000 · \d+\.\d%$/);
    expect(line).not.toMatch(/\d+\.\d{2}%/);
    expect(line).not.toMatch(/\n/);
    expect(display.boundsExplanation(model.bins[9])).toMatch(/excludes the upper bound/);
    expect(display.hoverLine(model.bins[13], model.n, { preference: '4', locale: 'en-US' })).toMatch(/\] · /);
  });

  test('frequency scale starts at zero and gives a peak near 1080 a 1250 ceiling by 250', () => {
    const scale = display.yScale([1080], 0);
    expect(scale.max).toBe(1250);
    expect(scale.tickInterval).toBe(250);
    expect(scale.ticks[0]).toBe(0);
    expect(scale.ticks[scale.ticks.length - 1]).toBe(1250);
    expect(scale.ticks).toEqual([0, 250, 500, 750, 1000, 1250]);
    expect(display.yLimit([10, 40, 12], 55)).toBeGreaterThanOrEqual(55);
    expect(display.yScale([40], 55).max).toBeGreaterThanOrEqual(55);
    const wide = display.yScale([2648], 7429.6, 7429.6 * 0.03);
    expect(wide.max).toBeGreaterThanOrEqual(7429.6);
    expect(wide.max).toBeLessThan(10000);
    expect(wide.ticks[0]).toBe(0);
    expect(wide.ticks[wide.ticks.length - 1]).toBe(wide.max);
  });

  test('constant samples collapse to one bin and empty samples stay empty', () => {
    expect(display.automaticBinCount('sturges', [3, 3, 3])).toBe(1);
    expect(display.buildBins([3, 3, 3], 8).bins).toHaveLength(1);
    expect(display.automaticBinCount('sturges', [])).toBe(0);
    expect(display.yLimit([10, 40, 12], 55)).toBeGreaterThanOrEqual(55);
  });

  test('shared-range bins keep the last right boundary and every finite value', () => {
    const left = [-2, -1, 0, 1];
    const right = [-1, 0.5, 3];
    const shared = display.buildBinsOnRange(left, -2, 3, 5);
    const other = display.buildBinsOnRange(right, -2, 3, 5);
    expect(shared.min).toBe(-2);
    expect(shared.max).toBe(3);
    expect(shared.bins[shared.bins.length - 1].last).toBe(true);
    expect(shared.bins.reduce((sum, bin) => sum + bin.count, 0)).toBe(left.length);
    expect(other.bins.reduce((sum, bin) => sum + bin.count, 0)).toBe(right.length);
    expect(display.orderedEdges(shared)).toEqual(display.orderedEdges(other));
    expect(display.buildBinsOnRange([3, 3], -2, 3, 5).bins.reduce((sum, bin) => sum + bin.count, 0)).toBe(2);
  });
});
