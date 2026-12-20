const fs = require('fs');
const path = require('path');

describe('Meta-Analysis Lenovo results shell', () => {
  const html = fs.readFileSync(path.join(__dirname, 'meta-results.html'), 'utf8');

  test('keeps the six views and the Meta-Analysis title', () => {
    expect(html).toMatch(/<title>Meta-Analysis Results<\/title>/);
    expect(html).not.toMatch(/Distribution and Univariate/);
    ['summary', 'forest', 'heterogeneity', 'bias', 'studies', 'descriptives'].forEach((tab) => {
      expect(html).toMatch(new RegExp("switchTab\\('" + tab + "'\\)"));
    });
  });

  test('summary uses one interval graphic and a KPI strip', () => {
    expect(html).toMatch(/id="summaryReadout"/);
    expect(html).toMatch(/95% prediction/);
    expect(html).toMatch(/class="kpi-strip"/);
    expect(html).toMatch(/id="tileI2"/);
    expect(html).toMatch(/id="tileTau2"/);
    expect(html).toMatch(/id="tileK"/);
  });

  test('loads leave-one-out and linked selection helpers', () => {
    expect(html).toMatch(/meta-results-ui\.js\?v=20261220lenovo/);
    expect(html).toMatch(/id="looPanel"/);
    expect(html).toMatch(/id="forestFindSelected"/);
    expect(html).toMatch(/id="funnelLimitsToggle"/);
    expect(html).toMatch(/id="metaStudyFooter"/);
  });
});
