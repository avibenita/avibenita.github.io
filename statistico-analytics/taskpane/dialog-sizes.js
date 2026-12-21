/**
 * Shared Office dialog dimension presets for Core statistical analysis.
 *
 * All values are percentages of screen height/width as required by
 * Office.context.ui.displayDialogAsync.
 *
 * INPUT BUILDER HEIGHT — single source of truth for every *-input.html dialog:
 *   taskpane/dialog-sizes.js  →  inputBuilderSize()  →  DIALOG_SIZES.REGRESSION_BUILDER
 *   (also SETUP, INPUT_BUILDER, MIXED_*, etc. — all clone inputBuilderSize())
 *
 * Call sites pass the preset to displayDialogAsync, e.g.:
 *   Office.context.ui.displayDialogAsync(url, DIALOG_SIZES.REGRESSION_BUILDER, cb)
 *   Office.context.ui.displayDialogAsync(url, getInputBuilderDialogOptions(), cb)
 *
 * IMPORTANT: Office.js mutates the options object passed to displayDialogAsync.
 * Always pass a fresh clone — use DIALOG_SIZES.KEY (returns a new object each
 * access) or getDialogOptions('KEY').
 *
 * Add this script to every taskpane HTML before other scripts:
 *   <script src="./dialog-sizes.js?v=20261221uw78"></script>
 */

/** Bump when changing presets — keep in sync with taskpane HTML ?v= query strings. */
const DIALOG_SIZES_ASSET_VER = '20261221uw78';

/** All model-builder / *-input.html Office dialogs (% of screen). Was 92; reduced 20% → 74. */
const INPUT_BUILDER_HEIGHT_PERCENT = 74;
const INPUT_BUILDER_WIDTH_PERCENT = 30;

function inputBuilderSize() {
  return {
    height: INPUT_BUILDER_HEIGHT_PERCENT,
    width: INPUT_BUILDER_WIDTH_PERCENT,
    displayInIframe: false
  };
}

/**
 * Laptop-class hosts keep the compact full-width results launch added for the
 * Lenovo fit. Larger available desktops restore the pre-Lenovo result presets.
 * Classification uses available CSS pixels and physical pixels, not monitor names.
 */
function isCompactLaunchScreen() {
  var scr = (typeof window !== 'undefined' && window.screen) ? window.screen : {};
  var cssW = scr.availWidth || scr.width || 1920;
  var cssH = scr.availHeight || scr.height || 1080;
  var dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1;
  var physW = cssW * dpr;
  var physH = cssH * dpr;
  return (cssW <= 1700 && cssH <= 1100) || (physW <= 1920 && physH <= 1200);
}

const LARGE_DISPLAY_RESULT_PRESETS = {
  RESULTS:             { height: 92, width: 70, displayInIframe: false },
  RESULTS_HUB:         { height: 96, width: 78, displayInIframe: false },
  RESULTS_CORRELATION: { height: 92, width: 70, displayInIframe: false },
  RESULTS_ANOVA:       { height: 92, width: 72, displayInIframe: false },
  BASE_ANALYTICS:      { height: 80, width: 60, displayInIframe: false },
  RESULTS_IFRAME:      { height: 72, width: 70, displayInIframe: true }
};

const COMPACT_DISPLAY_RESULT_PRESET = { height: 96, width: 100, displayInIframe: false };

function resultPreset(key) {
  var large = LARGE_DISPLAY_RESULT_PRESETS[key] || LARGE_DISPLAY_RESULT_PRESETS.RESULTS;
  if (isCompactLaunchScreen()) {
    return {
      height: COMPACT_DISPLAY_RESULT_PRESET.height,
      width: COMPACT_DISPLAY_RESULT_PRESET.width,
      displayInIframe: !!large.displayInIframe
    };
  }
  return large;
}

const DIALOG_SIZE_PRESETS = {
  /** @deprecated Use REGRESSION_BUILDER or getInputBuilderDialogOptions() for input dialogs. */
  SETUP:               inputBuilderSize(),
  INPUT_BUILDER:       inputBuilderSize(),
  MIXED_SETUP:         inputBuilderSize(),
  RESULTS:             LARGE_DISPLAY_RESULT_PRESETS.RESULTS,
  RESULTS_HUB:         LARGE_DISPLAY_RESULT_PRESETS.RESULTS_HUB,
  RESULTS_CORRELATION: LARGE_DISPLAY_RESULT_PRESETS.RESULTS_CORRELATION,
  RESULTS_ANOVA:       LARGE_DISPLAY_RESULT_PRESETS.RESULTS_ANOVA,
  MIXED_BUILDER:       inputBuilderSize(),
  MIXED_CONFIG_HUB:    inputBuilderSize(),
  REGRESSION_BUILDER:  inputBuilderSize(),
  BASE_ANALYTICS:      LARGE_DISPLAY_RESULT_PRESETS.BASE_ANALYTICS,
  RESULTS_IFRAME:      LARGE_DISPLAY_RESULT_PRESETS.RESULTS_IFRAME
};

function cloneDialogOptions(preset) {
  return {
    height: preset.height,
    width: preset.width,
    displayInIframe: !!preset.displayInIframe
  };
}

function resolveDialogPreset(key) {
  if (LARGE_DISPLAY_RESULT_PRESETS[key]) return resultPreset(key);
  return DIALOG_SIZE_PRESETS[key] || resultPreset('RESULTS');
}

function getDialogOptions(key) {
  return cloneDialogOptions(resolveDialogPreset(key));
}

/** Fresh options for every model-builder / config input dialog. */
function getInputBuilderDialogOptions() {
  return getDialogOptions('REGRESSION_BUILDER');
}

/** Each property access returns a fresh options object safe for displayDialogAsync. */
const DIALOG_SIZES = window.DIALOG_SIZES = new Proxy(DIALOG_SIZE_PRESETS, {
  get: function (target, prop) {
    if (Object.prototype.hasOwnProperty.call(target, prop) || LARGE_DISPLAY_RESULT_PRESETS[prop]) {
      return cloneDialogOptions(resolveDialogPreset(prop));
    }
    return target[prop];
  }
});

window.DIALOG_SIZES_ASSET_VER = DIALOG_SIZES_ASSET_VER;
window.INPUT_BUILDER_HEIGHT_PERCENT = INPUT_BUILDER_HEIGHT_PERCENT;
window.getDialogOptions = getDialogOptions;
window.getInputBuilderDialogOptions = getInputBuilderDialogOptions;
window.isCompactLaunchScreen = isCompactLaunchScreen;
