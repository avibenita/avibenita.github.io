/** @jest-environment jsdom */

const fs = require('fs');
const path = require('path');

function loadApi() {
  const source = fs.readFileSync(path.join(__dirname, 'view-transition.js'), 'utf8');
  delete window.StatisticoViewTransition;
  window.eval(source);
  return window.StatisticoViewTransition;
}

describe('shared view transition', () => {
  beforeEach(() => {
    document.documentElement.innerHTML = '<head></head><body><div class="right-col"><div id="results-container">Ready values 12.4</div></div></body>';
    sessionStorage.clear();
    localStorage.clear();
    delete global.StatisticoViewTransition;
    delete global.Highcharts;
  });

  afterEach(() => {
    const api = global.StatisticoViewTransition;
    if (api && api._state) {
      api.markReady(api._state.token);
    }
  });

  test('maps destination files to the view labels used in the menu', () => {
    const api = loadApi();
    expect(api.labelFromFile('univariate/histogram-standalone-v2.html')).toBe('Histogram');
    expect(api.labelFromFile('univariate/boxplot-standalone.html')).toBe('Outliers impact');
    expect(api.labelFromFile('univariate/boxplot-standalone.html?classic=1')).toBe('Summary & location');
    expect(api.labelFromFile('regression/regression-residuals.html')).toBe('Residual Diagnostics');
  });

  test('records a pending destination before navigation', () => {
    const api = loadApi();
    const pending = api.beginNavigation('univariate/boxplot-standalone.html', 'Outliers impact');
    const stored = JSON.parse(sessionStorage.getItem('statistico.viewTransition'));
    expect(pending.label).toBe('Outliers impact');
    expect(stored.file).toContain('boxplot-standalone.html');
    expect(stored.token).toBe(pending.token);
  });

  test('reuses parsed payloads until the stored text changes', () => {
    const api = loadApi();
    sessionStorage.setItem('univariateResults', JSON.stringify({ column: 'Score', n: 12 }));
    const first = api.readPayload('univariateResults');
    const second = api.readPayload('univariateResults');
    expect(second).toBe(first);
    sessionStorage.setItem('univariateResults', JSON.stringify({ column: 'Score', n: 13 }));
    expect(api.readPayload('univariateResults').n).toBe(13);
  });

  test('keeps derived results only for a matching analysis fingerprint', () => {
    const api = loadApi();
    const payload = {
      workbook: 'Book1',
      sheet: 'Sheet1',
      range: 'A1:A20',
      transferId: 9,
      column: 'Score',
      rowFilterActive: false,
      splitBy: '',
      method: 'iqr15'
    };
    api.cacheSet('histogram', payload, { mean: 4.2 });
    expect(api.cacheGet('histogram', payload)).toEqual({ mean: 4.2 });
    expect(api.cacheGet('histogram', Object.assign({}, payload, { column: 'Age' }))).toBeNull();
    api.invalidateCache();
    expect(api.cacheGet('histogram', payload)).toBeNull();
  });

  test('ignores a stale completion after a newer switch starts', () => {
    document.getElementById('results-container').textContent = '';
    const api = loadApi();
    const first = api.beginInPage('Histogram');
    const second = api.beginInPage('Outliers impact');
    api.markReady(first.token);
    expect(api._state.revealed).toBe(false);
    api.markReady(second.token);
    expect(api._state.revealed).toBe(true);
  });
});
