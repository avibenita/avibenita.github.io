/** @jest-environment jsdom */
const fmt = require('../shared/number-format.js');

describe('Univariate decimal display', () => {
  beforeEach(() => {
    window.StatisticoNumberFormat = fmt;
    window.__statisticoUniDecimalsBound = false;
    jest.resetModules();
    require('./uni-decimals.js');
  });

  test('measurements follow the header decimal preference', () => {
    fmt.setPreference('2');
    expect(window.StatisticoUniDecimals.number(1.23456, 'statistic')).toBe('1.23');
    fmt.setPreference('4');
    expect(window.StatisticoUniDecimals.number(1.23456, 'statistic')).toBe('1.2346');
  });

  test('counts stay integers when decimals change', () => {
    fmt.setPreference('2');
    expect(window.StatisticoUniDecimals.count(5000)).toBe('5,000');
    fmt.setPreference('4');
    expect(window.StatisticoUniDecimals.count(5000)).toBe('5,000');
  });

  test('tiny p-values stay floored instead of rounding to zero', () => {
    fmt.setPreference('2');
    expect(window.StatisticoUniDecimals.pValue(0.00004, 0.05)).toBe('< .001');
    expect(window.StatisticoUniDecimals.pValue(0.00004, 0.05)).not.toBe('0.00');
  });

  test('changing decimals re-renders the current view', () => {
    const seen = [];
    window.StatisticoUniDecimals.bind(() => { seen.push(fmt.getPreference()); });
    fmt.setPreference('4');
    window.setDecimalPrecision();
    expect(seen).toEqual(['4']);
  });
});
