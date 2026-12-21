const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadDialogSizes(screen, dpr) {
  const source = fs.readFileSync(path.join(__dirname, 'dialog-sizes.js'), 'utf8');
  const sandbox = {
    window: {
      screen: screen,
      devicePixelRatio: dpr
    }
  };
  sandbox.window.window = sandbox.window;
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  return sandbox.window;
}

describe('dialog-sizes host launch defaults', function () {
  test('Xiaomi-class available desktop restores the Univariate hub 96 by 78 preset', function () {
    const api = loadDialogSizes({ availWidth: 2752, availHeight: 1104, width: 2752, height: 1152 }, 1.25);
    expect(api.isCompactLaunchScreen()).toBe(false);
    expect(api.DIALOG_SIZES.RESULTS_HUB).toEqual({ height: 96, width: 78, displayInIframe: false });
    expect(api.DIALOG_SIZES.RESULTS).toEqual({ height: 92, width: 70, displayInIframe: false });
    expect(api.DIALOG_SIZES.RESULTS_ANOVA).toEqual({ height: 92, width: 72, displayInIframe: false });
    expect(api.getDialogOptions('RESULTS_HUB')).toEqual({ height: 96, width: 78, displayInIframe: false });
  });

  test('Lenovo-class available desktop keeps the compact 96 by 100 results launch', function () {
    const api = loadDialogSizes({ availWidth: 1280, availHeight: 752, width: 1280, height: 800 }, 1.5);
    expect(api.isCompactLaunchScreen()).toBe(true);
    expect(api.DIALOG_SIZES.RESULTS_HUB).toEqual({ height: 96, width: 100, displayInIframe: false });
    expect(api.DIALOG_SIZES.RESULTS).toEqual({ height: 96, width: 100, displayInIframe: false });
    expect(api.DIALOG_SIZES.RESULTS_IFRAME).toEqual({ height: 96, width: 100, displayInIframe: true });
  });

  test('input builders stay 74 by 30 on both host classes', function () {
    const wide = loadDialogSizes({ availWidth: 2293, availHeight: 912, width: 2293, height: 960 }, 1.5);
    const laptop = loadDialogSizes({ availWidth: 1280, availHeight: 752, width: 1280, height: 800 }, 1.5);
    expect(wide.DIALOG_SIZES.REGRESSION_BUILDER).toEqual({ height: 74, width: 30, displayInIframe: false });
    expect(laptop.DIALOG_SIZES.REGRESSION_BUILDER).toEqual({ height: 74, width: 30, displayInIframe: false });
  });

  test('each DIALOG_SIZES access returns a fresh object', function () {
    const api = loadDialogSizes({ availWidth: 2752, availHeight: 1104, width: 2752, height: 1152 }, 1.25);
    const first = api.DIALOG_SIZES.RESULTS_HUB;
    first.width = 12;
    expect(api.DIALOG_SIZES.RESULTS_HUB.width).toBe(78);
  });
});
