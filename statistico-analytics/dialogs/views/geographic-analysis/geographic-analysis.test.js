/** @jest-environment node */
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'geographic-analysis.html'), 'utf8');

test('geographic results keep the legend high value on the high color and redraw when Decimals changes', () => {
  expect(html).toMatch(/linear-gradient\(to top, ' \+ palette\.low \+ ', ' \+ palette\.high/);
  expect(html).toMatch(/linear-gradient\(to top, ' \+ palette\.neg \+ ', ' \+ palette\.mid \+ ', ' \+ palette\.pos/);
  expect(html).not.toMatch(/linear-gradient\(' \+ palette\.low/);
  expect(html).toMatch(/statistico-decimals-changed/);
  expect(html).toMatch(/formatNumber\(\{ value: value, role: 'measurement' \}\)/);
  expect(html).toMatch(/minColor: palette\.low, maxColor: palette\.high/);
});
