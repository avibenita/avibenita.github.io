const desc = require('./contingency-descriptives');
const fs = require('fs');
const path = require('path');

describe('Contingency Descriptives', () => {
  const bundle = {
    N: 80,
    rowLabels: ['A', 'B'],
    colLabels: ['Yes', 'No'],
    observed: [[36, 24], [12, 8]],
    rowTotals: [60, 20],
    colTotals: [48, 32],
    expected: [[36, 24], [12, 8]],
    stdResiduals: [[0, 0], [0, 0]]
  };

  test('zero denominator is unavailable', () => {
    expect(desc.pct(4, 0)).toBeNull();
    expect(desc.pct(4, 10)).toBe(40);
  });

  test('cell profile reuses table counts, totals, and adjusted residuals', () => {
    const cell = desc.cellProfile(bundle, 0, 0);
    expect(cell.observed).toBe(36);
    expect(cell.rowTotal).toBe(60);
    expect(cell.colTotal).toBe(48);
    expect(cell.rowPct).toBe(60);
    expect(cell.colPct).toBe(75);
    expect(cell.expected).toBe(36);
    expect(cell.residualType).toBe('Adjusted residual');
  });

  test('results page and sidebar expose Descriptives', () => {
    const html = fs.readFileSync(path.join(__dirname, 'contingency-results.html'), 'utf8');
    const header = fs.readFileSync(path.join(__dirname, '../shared-header.js'), 'utf8');
    expect(html).toMatch(/id="ctDescWorkspace"/);
    expect(html).toMatch(/contingency-descriptives\.js\?v=20261220share/);
    expect(html).toMatch(/function renderContingencyDescriptives/);
    expect(header).toMatch(/resultItem\('descriptives'/);
  });
});
