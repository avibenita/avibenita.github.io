/** @jest-environment node */
const fmt = require('./number-format.js');

describe('Statistico number format', () => {
  beforeEach(() => {
    fmt.setPreference('3');
  });

  test('missing and invalid settings fall back to 3 decimals', () => {
    expect(fmt.DEFAULT_PREFERENCE).toBe('3');
    expect(fmt.normalizePreference('')).toBe('3');
    expect(fmt.normalizePreference(null)).toBe('3');
    expect(fmt.normalizePreference('9')).toBe('3');
    expect(fmt.normalizePreference('nope')).toBe('3');
    expect(fmt.setPreference('4').value).toBe('4');
    expect(fmt.setPreference('auto').value).toBe('auto');
    expect(fmt.formatNumber({ value: 0.30482, role: 'measurement', preference: '3' })).toBe('0.305');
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
});
