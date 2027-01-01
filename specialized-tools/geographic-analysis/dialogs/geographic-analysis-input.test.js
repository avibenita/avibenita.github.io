/** @jest-environment node */
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'geographic-analysis-input.html'), 'utf8');
const js = fs.readFileSync(path.join(__dirname, 'geographic-analysis-input.js'), 'utf8');

test('geographic input uses a variable list, Geography and Values drops, and Create Map', () => {
  expect(html).toMatch(/id="geo-box"/);
  expect(html).toMatch(/id="values-box"/);
  expect(html).toMatch(/id="geo-box-icon"/);
  expect(html).toMatch(/fa-map-location-dot/);
  expect(html).toMatch(/id="change-map"/);
  expect(html).toMatch(/Create Map/);
  expect(html).toMatch(/id="create-matched"/);
  expect(html).toMatch(/id="exclude-remaining"/);
  expect(html).toMatch(/id="review-footer"/);
  expect(html).toMatch(/Summarize by/);
  expect(html).toMatch(/geographic-analysis-input\.js\?v=20270101geo3/);
  expect(html).toMatch(/id="return-worksheet"/);
  expect(html).toMatch(/id="reset-demo"/);
  expect(html).toMatch(/Return to worksheet/);
  expect(html).toMatch(/geo-review-list/);
  expect(html).not.toMatch(/geo-review-table/);
  expect(html).toMatch(/<title>Geographic Analysis<\/title>/);
  expect(html).not.toMatch(/id="browse-maps"/);
  expect(html).not.toMatch(/Map details/);
  expect(html).not.toMatch(/Confirm map/);
  expect(html).not.toMatch(/id="zoneGeography"/);
  expect(html).not.toMatch(/Run Analysis/);
  expect(js).toMatch(/data-geo-icon/);
  expect(js).toMatch(/Use as geography/);
  expect(js).toMatch(/geo-field-menu/);
  expect(js).toMatch(/detectGeography/);
  expect(js).toMatch(/Retail-50\.csv/);
  expect(js).toMatch(/demoLocked/);
  expect(js).toMatch(/Demo • US retail/);
  expect(js).not.toMatch(/Matched values:/);
  expect(js).toMatch(/geo-map-index\.json/);
  expect(js).toMatch(/Create map with /);
  expect(js).toMatch(/Review ' \+ unresolved \+ ' unmatched rows/);
  expect(js).toMatch(/geo-review-item/);
  expect(js).toMatch(/geo-review-value/);
  expect(js).not.toMatch(/radio\.name = 'geography'/);
  expect(js).not.toMatch(/Confirm map/);
  expect(js).not.toMatch(/needsLayerConfirm/);
  expect(js).not.toMatch(/layerConfirmed/);
});
