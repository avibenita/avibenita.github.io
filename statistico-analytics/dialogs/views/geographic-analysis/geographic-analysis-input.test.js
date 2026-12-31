/** @jest-environment node */
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'geographic-analysis-input.html'), 'utf8');
const js = fs.readFileSync(path.join(__dirname, 'geographic-analysis-input.js'), 'utf8');

test('geographic input uses one variable list, a map row, and Create Map', () => {
  expect(js).toMatch(/radio\.name = 'geography'/);
  expect(js).toMatch(/radio\.type = 'radio'/);
  expect(js).toMatch(/check\.type = 'checkbox'/);
  expect(html).toMatch(/id="browse-maps"/);
  expect(html).toMatch(/Create Map/);
  expect(html).toMatch(/id="create-matched"/);
  expect(html).toMatch(/id="review-footer"/);
  expect(html).toMatch(/id="review-close"/);
  expect(html).toMatch(/id="review-scroll"/);
  expect(js).toMatch(/rows need review/);
  expect(html).toMatch(/geographic-analysis-input\.js\?v=20261231geo12/);
  expect(html).toMatch(/<title>Geographic Analysis<\/title>/);
  expect(html).not.toMatch(/id="zoneGeography"/);
  expect(html).not.toMatch(/id="reference-map"/);
  expect(html).not.toMatch(/Run Analysis/);
  expect(js).toMatch(/geo-map-index\.json/);
  expect(js).toMatch(/Create map with /);
  expect(js).not.toMatch(/draggable = !assigned/);
});
