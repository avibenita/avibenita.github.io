const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'outliers-standalone.html'), 'utf8');

test('Detected Outliers keeps one table scrollbar and a taller table panel', () => {
  expect(html).toMatch(/#outliersTableContainer\.visible \{[\s\S]*overflow:\s*hidden;/);
  expect(html).toMatch(/\.outliers-table-container \{[\s\S]*overflow-y:\s*auto;/);
  expect(html).not.toMatch(/#outliersTableContainer\.visible \{[\s\S]*overflow:\s*auto;/);
  expect(html).toMatch(/\.results-panel \{[\s\S]*max-height:\s*48%;/);
  expect(html).toMatch(/#outliersTableContainer\.visible \{[\s\S]*min-height:\s*180px;/);
});

test('selecting an outlier point selects the matching table row', () => {
  expect(html).toMatch(/obsIndex:\s*o\.index/);
  expect(html).toMatch(/obsIndex:\s*item\.idx/);
  expect(html).toMatch(/data-index="\$\{o\.index\}"/);
  expect(html).toMatch(/function selectOutlierRow/);
  expect(html).toMatch(/this\.series\.name !== 'Outliers'/);
  expect(html).toMatch(/selectOutlierRow\(idx, true\)/);
});
