/** @jest-environment node */
const fmt = require('./number-format.js');

describe('Statistico number format', () => {
  beforeEach(() => {
    fmt.beginOpening();
    fmt.setPercentDigits(null);
  });

  test('each opening starts at 2 decimals even after a different choice', () => {
    expect(fmt.DEFAULT_PREFERENCE).toBe('2');
    expect(fmt.getPreference()).toBe('2');
    expect(fmt.normalizePreference('')).toBe('2');
    expect(fmt.normalizePreference(null)).toBe('2');
    expect(fmt.normalizePreference('9')).toBe('2');
    expect(fmt.normalizePreference('nope')).toBe('2');
    expect(fmt.setPreference('4').value).toBe('4');
    expect(fmt.getPreference()).toBe('4');
    expect(fmt.beginOpening()).toBe('2');
    expect(fmt.getPreference()).toBe('2');
    expect(fmt.setPreference('auto').value).toBe('auto');
    expect(fmt.formatNumber({ value: 0.30482, role: 'measurement', preference: '3' })).toBe('0.305');
    expect(fmt.formatNumber({ value: 0.30482, role: 'measurement' })).toBe('0.30');
  });

  test('Auto uses 2 decimals for measurements and groups counts', () => {
    expect(fmt.formatNumber({ value: 0.30482, role: 'measurement', preference: 'auto' })).toBe('0.30');
    expect(fmt.formatCount(5000, 'en-US')).toBe('5,000');
    expect(fmt.formatNumber({ value: 0.30482, role: 'measurement', preference: '4' })).toBe('0.3048');
  });

  test('nonzero values stay visible and negative zero is normalized', () => {
    expect(fmt.formatNumber({ value: 0.000001, role: 'measurement', preference: '2' })).not.toBe('0.00');
    expect(fmt.formatNumber({ value: 0.000002, role: 'measurement', preference: '2' })).not.toBe(
      fmt.formatNumber({ value: 0.000001, role: 'measurement', preference: '2' })
    );
    expect(fmt.formatNumber({ value: -0.0000001, role: 'measurement', preference: '2' })).not.toMatch(/^-0(?:\.0+)?$/);
    expect(fmt.formatNumber({ value: -0, role: 'measurement', preference: '2' })).toBe('0.00');
  });

  test('p-values keep the reporting rule and the side of alpha', () => {
    expect(fmt.formatPValue(0.0004)).toBe('p < .001');
    expect(fmt.formatPValue(0.04996, { alpha: 0.05 })).not.toBe(fmt.formatPValue(0.05004, { alpha: 0.05 }));
    expect(fmt.formatPValue(0.04996, { alpha: 0.05 })).toMatch(/0\.04996|p < 0\.050/);
    expect(fmt.formatPValue(0.05004, { alpha: 0.05 })).toMatch(/0\.05004|p > 0\.050/);
  });

  test('axis ticks keep shared decimals and unique labels', () => {
    const plan = { decimals: 3 };
    expect(fmt.formatAxisTick(0, plan, 'en-US')).toBe('0.000');
    expect(fmt.formatAxisTick(0.025, plan, 'en-US')).toBe('0.025');
    expect(fmt.formatAxisTick(0.05, plan, 'en-US')).toBe('0.050');
    const nice = fmt.niceTicks(-0.8, 1.45, 840);
    expect(nice.ticks.length).toBeGreaterThan(2);
    const labels = nice.ticks.map((tick) => fmt.formatAxisTick(tick, nice, 'en-US'));
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels.some((label) => label === '-0' || label === '-0.0')).toBe(false);
  });

  test('decimal-comma locales keep a comma decimal mark', () => {
    expect(fmt.formatNumber({ value: 0.3, role: 'measurement', preference: '2', locale: 'de-DE' })).toBe('0,30');
    expect(fmt.formatCount(5000, 'de-DE')).toMatch(/5.000/);
  });

  test('percentages keep one decimal and ignore general Decimals', () => {
    fmt.setPreference('4');
    expect(fmt.formatPercent(0.78617, { unit: 'fraction' })).toBe('78.6%');
    expect(fmt.formatPercent(78.617, { unit: 'percent' })).toBe('78.6%');
    expect(fmt.formatPercent(0.5, { unit: 'percent' })).toBe('0.5%');
    expect(fmt.formatPercent(0, { unit: 'percent' })).toBe('0.0%');
    expect(fmt.formatPercent(50, { unit: 'percent' })).toBe('50.0%');
    expect(fmt.formatPercent(100, { unit: 'percent' })).toBe('100.0%');
    expect(fmt.formatPercent(78.617, '4')).toBe('78.6%');
    expect(fmt.formatPercent(78.617, 'auto')).toBe('78.6%');
    expect(fmt.formatNumber({ value: 78.617, role: 'percent', preference: '4' })).toBe('78.6%');
    expect(fmt.resolveDecimals('percent', '4')).toBe(1);
    expect(fmt.formatPercentagePoints(0.449, { unit: 'fraction' })).toBe('44.9 pp');
  });

  test('an explicit percentage override includes zero and clears back to one decimal', () => {
    expect(fmt.formatPercent(0.78617, { unit: 'fraction', digits: 2 })).toBe('78.62%');
    expect(fmt.formatPercent(0.78617, { unit: 'fraction', digits: 0 })).toBe('79%');
    fmt.setPercentDigits(2);
    expect(fmt.formatPercent(78.617)).toBe('78.62%');
    fmt.setPercentDigits(0);
    expect(fmt.formatPercent(78.617)).toBe('79%');
    fmt.setPercentDigits(null);
    expect(fmt.formatPercent(78.617)).toBe('78.6%');
  });

  test('missing percentages stay missing and negative zero is suppressed', () => {
    expect(fmt.formatPercent(null)).toBe('—');
    expect(fmt.formatPercent(undefined)).toBe('—');
    expect(fmt.formatPercent('')).toBe('—');
    expect(fmt.formatPercent(Number.NaN)).toBe('—');
    expect(fmt.formatPercent(null)).not.toBe('0.0%');
    expect(fmt.formatPercentagePoints(null, { unit: 'fraction' })).toBe('—');
    expect(fmt.formatPercent(-0.0001, { unit: 'percent' })).toBe('0.0%');
    expect(fmt.formatNumber({ value: null, role: 'percent' })).toBe('—');
  });

  test('formatted export uses the same percentage text as the cards', () => {
    const exported = '<td>' + fmt.formatPercent(0.78617, { unit: 'fraction' }) + '</td>';
    expect(exported).toBe('<td>78.6%</td>');
    expect(fmt.formatPercent(0.78617, { unit: 'fraction' })).toBe(
      fmt.formatNumber({ value: 0.78617, role: 'percent', unit: 'fraction', preference: '4' })
    );
  });

  test('Excel percentage cells stay numeric with a one-decimal display format', () => {
    const fraction = fmt.excelPercentCell(0.78617, { unit: 'fraction' });
    expect(fraction.value).toBe(0.78617);
    expect(fraction.numberFormat).toBe('0.0%');
    expect(fraction.text).toBe('78.6%');
    const scaled = fmt.excelPercentCell(78.617, { unit: 'percent' });
    expect(scaled.value).toBeCloseTo(0.78617);
    expect(scaled.numberFormat).toBe('0.0%');
    const points = fmt.excelPercentCell(0.449, { unit: 'fraction', asPercentagePoints: true });
    expect(points.value).toBeCloseTo(44.9);
    expect(points.numberFormat).toBe('0.0" pp"');
    expect(fmt.excelPercentCell(null, { unit: 'fraction' }).value).toBeNull();
  });
});
