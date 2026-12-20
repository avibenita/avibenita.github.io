/** @jest-environment node */
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'correlation-matrix.html'), 'utf8');

function linearFit(points) {
  const n = points.length;
  if (n < 2) return null;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) {
    const x = points[i][0];
    const y = points[i][1];
    sx += x; sy += y; sxx += x * x; sxy += x * y;
  }
  const den = n * sxx - sx * sx;
  if (!den) return null;
  const slope = (n * sxy - sx * sy) / den;
  const intercept = (sy - slope * sx) / n;
  if (!isFinite(slope) || !isFinite(intercept)) return null;
  return { slope: slope, intercept: intercept };
}

function sampleLine(points, fit) {
  let minX = Infinity, maxX = -Infinity;
  for (let i = 0; i < points.length; i++) {
    if (points[i][0] < minX) minX = points[i][0];
    if (points[i][0] > maxX) maxX = points[i][0];
  }
  const line = [];
  for (let i = 0; i <= 50; i++) {
    const x = minX + (maxX - minX) * (i / 50);
    line.push([x, fit.intercept + fit.slope * x]);
  }
  return line;
}

describe('correlation matrix scatter fit', () => {
  test('linear fit is drawn from the unrounded least-squares line', () => {
    expect(html).toContain('const fit = linearFit(points);');
    expect(html).toContain('const y = fit.intercept + fit.slope * x;');
    expect(html).not.toContain('regression.linear(points)');
  });

  test('curve fits request more than the library default of 2 decimals', () => {
    expect(html).toContain('regression.polynomial(points, { order: 2, precision: precision })');
    expect(html).toContain('regression.exponential(points, { precision: precision })');
    expect(html).toContain('regression.logarithmic(points, { precision: precision })');
    expect(html).toContain('regression.power(points, { precision: precision })');
    expect(html).toContain('const precision = 12;');
  });

  test('a shallow negative slope stays a straight line instead of two-decimal steps', () => {
    const points = [];
    for (let i = 0; i < 40; i++) {
      const x = i / 30;
      points.push([x, 0.705 - 0.014 * x + ((i % 5) - 2) * 0.002]);
    }
    const fit = linearFit(points);
    expect(fit.slope).toBeLessThan(-0.01);
    expect(fit.slope).toBeGreaterThan(-0.02);

    const line = sampleLine(points, fit);
    const uniqueY = new Set(line.map((point) => point[1].toFixed(6)));
    expect(uniqueY.size).toBeGreaterThan(10);

    const x0 = line[0][0];
    const y0 = line[0][1];
    const x1 = line[line.length - 1][0];
    const y1 = line[line.length - 1][1];
    let maxDev = 0;
    for (let i = 0; i < line.length; i++) {
      const expected = y0 + (y1 - y0) * ((line[i][0] - x0) / (x1 - x0));
      maxDev = Math.max(maxDev, Math.abs(line[i][1] - expected));
    }
    expect(maxDev).toBeLessThan(1e-12);

    const rounded = line.map((point) => Math.round(point[1] * 100) / 100);
    expect(new Set(rounded).size).toBeLessThan(uniqueY.size);
  });

  test('zero variance in x leaves the linear fit undefined', () => {
    expect(linearFit([[1, 2], [1, 3], [1, 4]])).toBeNull();
    expect(linearFit([[1, 2]])).toBeNull();
  });
});
