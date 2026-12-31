/** @jest-environment node */
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'regression-coefficients.html'), 'utf8');

describe('Regression residual plots layout', function () {
  test('keeps one residual-plots scroll owner and purpose groups', function () {
    expect(html).toContain('id="resPlotFitTab"');
    expect(html).toContain('id="resPlotDistTab"');
    expect(html).toContain('Fit &amp; spread');
    expect(html).toContain('#tab-res-plots .view-switcher,');
    expect(html).toContain('#tab-res-plots .res-plot-groups {');
    expect(html).toContain('justify-content: flex-start;');
    expect(html).toContain("window.setResPlotGroup = function (group)");
    expect(html).toMatch(/#tab-res-plots \.ws-body \{\s*overflow: hidden;/);
    expect(html).toContain('#tab-res-plots .ws-body > .res-workspace {');
    expect(html).toContain('overflow-y: auto;');
    expect(html).toContain('height: clamp(260px, calc(100dvh - 390px), 420px);');
    expect(html).toContain('#tab-res-plots .chart-panel-b > [id].res-plot-desc');
  });

  test('moves residuals versus leverage onto Influence and reuses residual distribution helpers', function () {
    const plotsFn = html.slice(html.indexOf('function loadResPlots()'), html.indexOf('// ── Case trace:'));
    expect(plotsFn).toContain('Observed vs fitted');
    expect(plotsFn).toContain('Residual distribution');
    expect(html).toContain('api.residualDistribution(_resData.residuals');
    expect(plotsFn).not.toContain('resChart4');
    expect(html).toContain('function renderResLeverageChart()');
    expect(html).toContain('id="resChart4"');
    expect(html).toContain('renderResLeverageChart();');
  });

  test('does not change the standardized residual definition used by scale-location and Q-Q', function () {
    expect(html).toContain('return scale > 0 && Number.isFinite(r) ? r / scale : null;');
    expect(html).toContain('residual / √MSE');
  });

  test('does not let the results fitter compress residual plot cards while scrolling', function () {
    const header = fs.readFileSync(path.join(__dirname, '..', 'shared-header.js'), 'utf8');
    expect(header).toContain("el.closest('#tab-ancova, #tab-ix-summary, #tab-res-plots')");
    expect(header).toContain("#tab-res-plots.active");
    expect(html).toContain('function clearResPlotFitStyles()');
    expect(html).toContain('window._resPlotResizeBound');
  });
});
