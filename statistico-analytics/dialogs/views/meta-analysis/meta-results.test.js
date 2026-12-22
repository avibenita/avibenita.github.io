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
    expect(html).toMatch(/meta-results-ui\.js\?v=20261222phase1e/);
    expect(html).toMatch(/id="looPanel"/);
    expect(html).toMatch(/id="forestFindSelected"/);
    expect(html).toMatch(/id="funnelLimitsToggle"/);
    expect(html).toMatch(/id="metaStudyFooter"/);
  });

  test('keeps included, visible, and highlighted as separate study controls', () => {
    expect(html).toMatch(/id="exclusionPreview"/);
    expect(html).toMatch(/id="inclusionUndoBtn"/);
    expect(html).toMatch(/data-pin-baseline/);
    expect(html).toMatch(/id="summaryBaselineRef"/);
    expect(html).toMatch(/id="forestBaselineRef"/);
    expect(html).toMatch(/id="forestVisibleSearch"/);
    expect(html).toMatch(/function openExclusionPreview/);
    expect(html).toMatch(/function applyExclusionPreview/);
    expect(html).toMatch(/function cancelExclusionPreview/);
    expect(html).toMatch(/function undoInclusion/);
    const ui = fs.readFileSync(path.join(__dirname, 'meta-results-ui.js'), 'utf8');
    expect(ui).toMatch(/Included/);
    expect(ui).toMatch(/Visible/);
    expect(ui).toMatch(/Highlighted/);
    expect(ui).toMatch(/exclusionApply/);
    expect(ui).toMatch(/Prediction interval/);
    expect(html).not.toMatch(/switchTab\('selection'\)/);
  });

  test('keeps a compact exclusion preview and one Undo control', () => {
    const ui = fs.readFileSync(path.join(__dirname, 'meta-results-ui.js'), 'utf8');
    expect(ui).toMatch(/Without /);
    expect(ui).toMatch(/More details/);
    expect(ui).toMatch(/Apply exclusion/);
    expect(ui).toMatch(/Pending exclusion/);
    expect(ui).not.toMatch(/Prospective/);
    expect(ui).not.toMatch(/exclusionUndo/);
    expect(html).toMatch(/Applied exclusion/);
    expect(html).toMatch(/Pending exclusion|exclusion-pending-flag/);
    expect((html.match(/id="inclusionUndoBtn"/g) || []).length).toBe(1);
    expect(html).toMatch(/scrollHighlightedLoo/);
    expect(html).toMatch(/removePlotLine\('baseline-ref'\)/);
    expect(html).toMatch(/function fmtPct/);
    expect(html).toMatch(/p < \.001/);
    expect(html).not.toMatch(/p = </);
  });
});
