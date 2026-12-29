/** @jest-environment node */
// Pages rebuilds this public folder from specialized-tools, so both copies stay identical.
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'geographic-analysis-input.html'), 'utf8');
const js = fs.readFileSync(path.join(__dirname, 'geographic-analysis-input.js'), 'utf8');

test('geography and measure are assigned by dragging into drop areas', () => {
  expect(html).toMatch(/id="zoneGeography"/);
  expect(html).toMatch(/id="zoneMeasure"/);
  expect(html).toMatch(/data-zone="geography"/);
  expect(html).toMatch(/data-zone="measure"/);
  expect(html).not.toMatch(/name="geography"/);
  expect(html).not.toMatch(/geo-var-head/);
  expect(html).toMatch(/geographic-analysis-input\.js\?v=20261229geo11/);
  expect(html).toMatch(/overflow-y:\s*auto/);
  expect(html).toMatch(/\.geo-assign \{[\s\S]*overflow:\s*hidden/);
  expect(html).toMatch(/geo-match-row/);
  expect(html).not.toMatch(/Aggregates are computed in each area/);
  expect(html).toMatch(/id="expression"[\s\S]*id="builder-tokens"/);
  expect(html).toMatch(/\.geo-input-stack label \{[^}]*flex:\s*0 0 auto/);
  expect(js).toMatch(/assignToZone/);
  expect(js).toMatch(/draggable = !assigned/);
  expect(js).toMatch(/matched \+ '\/' \+ matched\.total \+ ' matched/);
  expect(js).not.toMatch(/examples\.join/);
  expect(js).not.toMatch(/radio\.type = 'radio'/);
  expect(js).not.toMatch(/check\.type = 'checkbox'/);
});
