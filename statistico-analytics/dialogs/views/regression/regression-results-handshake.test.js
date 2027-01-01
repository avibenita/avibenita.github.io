const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'regression-coefficients.html'), 'utf8');
const hubApps = fs.readFileSync(path.join(__dirname, '../../../taskpane/hub-app-apps.js'), 'utf8');
const hub28 = fs.readFileSync(path.join(__dirname, '../../../taskpane/hub-app-28.js'), 'utf8');
const hubHtml = fs.readFileSync(path.join(__dirname, '../../../taskpane/hub.html'), 'utf8');

describe('Regression results dialog handshake', () => {
  test('registers the parent listener before asking for model data', () => {
    const readyBlock = html.slice(html.indexOf('Office.onReady((info) => {'));
    const handlerAt = readyBlock.indexOf('addHandlerAsync');
    const readyAt = readyBlock.indexOf("askParentForModelData('ready')");
    expect(handlerAt).toBeGreaterThan(-1);
    expect(readyAt).toBeGreaterThan(handlerAt);
    expect(readyBlock).toContain("askParentForModelData('requestData')");
    expect(readyBlock).toContain('The model data did not arrive');
  });

  test('does not leave the waiting overlay up when the model spec is missing', () => {
    expect(html).toContain('The model specification did not arrive');
    expect(html).not.toMatch(/function applyRegressionPayload\(payload, addressFallback\) \{\s*if \(!payload \|\| !payload\.modelSpec\) return;/);
  });

  test('hub keeps the payload through builder-to-results handoff and retries the send', () => {
    expect(hubHtml).toContain('hub-app-apps.js?v=20270101geo3');
    expect(hubApps).toContain('function scheduleRegressionResultsSendsFromHub()');
    expect(hubApps).toContain('function rebuildHubRegressionDataPayload()');
    expect(hubApps).toContain('if (hubRegressionFlowActive && hubRegressionModelSpec) return;');
    expect(hub28).toContain('hubRegressionHandoff = true');
    expect(hub28).toContain('function scheduleRegressionResultsSendsFromHub()');
    expect(hub28).toContain('if (hubRegressionFlowActive && hubRegressionModelSpec) return;');
  });
});
