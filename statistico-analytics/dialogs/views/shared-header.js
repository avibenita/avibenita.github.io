/**
 * Shared Header Component for Statistico Standalone Views
 * Provides shared navigation across standalone analysis views
 * VERSION: 2026-02-27-laptop-frame
 */

console.log('Loading shared-header.js VERSION 2026-11-21-interpretation');

(function loadViewTransition() {
  if (typeof window === 'undefined' || window.StatisticoViewTransition) return;
  if (typeof document === 'undefined') return;
  var script = document.currentScript;
  if (!script || !script.src) return;
  var src = script.src.replace(/shared-header\.js(?:\?[^#]*)?/, 'shared/view-transition.js?v=20261224vt1');
  if (src === script.src) return;
  if (document.readyState === 'loading' && typeof document.write === 'function') {
    document.write('<script src="' + src.replace(/"/g, '%22') + '"><\/script>');
    return;
  }
  var el = document.createElement('script');
  el.src = src;
  (document.head || document.documentElement).appendChild(el);
})();

(function loadNumberFormat() {
  if (typeof window === 'undefined' || window.StatisticoNumberFormat) return;
  if (typeof document === 'undefined' || document.readyState !== 'loading') return;
  var script = document.currentScript;
  if (!script || !script.src || typeof document.write !== 'function') return;
  var src = script.src.replace(/shared-header\.js(?:\?[^#]*)?/, 'shared/number-format.js?v=20261231dec2');
  if (src === script.src) return;
  document.write('<script src="' + src.replace(/"/g, '%22') + '"><\/script>');
})();

(function loadInterpretationFacts() {
  if (typeof window === 'undefined' || window.StatisticoInterpretation) return;
  if (typeof document === 'undefined' || document.readyState !== 'loading') return;
  var script = document.currentScript;
  if (!script || !script.src || typeof document.write !== 'function') return;
  var src = script.src.replace(/shared-header\.js(?:\?[^#]*)?/, 'shared/interpretation-facts.js?v=20261130views');
  if (src === script.src) return;
  document.write('<script src="' + src.replace(/"/g, '%22') + '"><\/script>');
})();

(function loadOutlierSensitivity() {
  if (typeof window === 'undefined' || window.StatisticoOutlierSensitivity) return;
  if (typeof document === 'undefined' || document.readyState !== 'loading') return;
  var script = document.currentScript;
  if (!script || !script.src || typeof document.write !== 'function') return;
  var src = script.src.replace(/shared-header\.js(?:\?[^#]*)?/, 'shared/uni-outlier-sensitivity.js?v=20261123act');
  if (src === script.src) return;
  document.write('<script src="' + src.replace(/"/g, '%22') + '"><\/script>');
})();

(function () {
  if (typeof Storage === 'undefined' || Storage.prototype.__statisticoOptionalWrite) return;
  var nativeSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    try { return nativeSetItem.call(this, key, value); }
    catch (error) { console.warn('Optional storage write skipped for ' + key); }
  };
  Storage.prototype.__statisticoOptionalWrite = true;
})();

/* Descriptives embeds the univariate views. Those pages keep reading
   univariateResults; inside this embed that read is the selected row,
   and it must not overwrite a real univariate session. */
(function () {
  if (typeof window === 'undefined' || typeof Storage === 'undefined') return;
  var parent = '';
  try { parent = new URLSearchParams(window.location.search || '').get('parent') || ''; } catch (_e) { return; }
  function embeddedPayload() {
    try { return sessionStorage.getItem('statistico.descriptivesExplorer'); } catch (_e) { return null; }
  }
  var active = parent === 'descriptives' || (parent === 'boxplot' && !!embeddedPayload());
  if (!active) return;
  if (parent === 'descriptives') {
    document.documentElement.classList.add('embed-descriptives');
    var embedTitle = 'Descriptives';
    document.title = embedTitle;
    try {
      var titleEl = document.querySelector('title');
      if (titleEl && typeof MutationObserver !== 'undefined') {
        new MutationObserver(function () {
          if (document.title !== embedTitle) document.title = embedTitle;
        }).observe(titleEl, { childList: true, characterData: true, subtree: true });
      }
    } catch (_titleLock) {}
  }
  var nativeGet = Storage.prototype.getItem;
  var nativeSet = Storage.prototype.setItem;
  Storage.prototype.getItem = function (key) {
    if (key === 'univariateResults' && (this === localStorage || this === sessionStorage)) {
      var embedded = null;
      try { embedded = nativeGet.call(sessionStorage, 'statistico.descriptivesExplorer'); } catch (_e) {}
      if (embedded) return embedded;
    }
    return nativeGet.call(this, key);
  };
  Storage.prototype.setItem = function (key, value) {
    if (key === 'univariateResults' && (this === localStorage || this === sessionStorage)) return;
    return nativeSet.call(this, key, value);
  };
  var embedCss = [
    'html.embed-descriptives, html.embed-descriptives body { height: 100% !important; margin: 0 !important; overflow: hidden !important; background: var(--surface-0, #0E141B) !important; }',
    'html.embed-descriptives body { display: flex !important; flex-direction: row !important; }',
    'html.embed-descriptives .sb-nav, html.embed-descriptives #header-container, html.embed-descriptives .statistico-header, html.embed-descriptives .statistico-footer, html.embed-descriptives #uniResultsViewTabs, html.embed-descriptives .dialog-loading-overlay, html.embed-descriptives .stats-cards-panel, html.embed-descriptives #statistics-panel, html.embed-descriptives .fa-times { display: none !important; }',
    'html.embed-descriptives .right-col { flex: 1 1 auto !important; width: 100% !important; min-width: 0 !important; min-height: 0 !important; display: flex !important; flex-direction: column !important; overflow: auto !important; }',
    'html.embed-descriptives #results-container, html.embed-descriptives #results-container.show { display: flex !important; flex: 1 1 auto !important; width: 100% !important; min-height: 0 !important; height: auto !important; padding: 0 !important; overflow: auto !important; }',
    'html.embed-descriptives #histogram-panel, html.embed-descriptives #results-container.show #histogram-panel { width: 100% !important; max-width: none !important; margin: 0 !important; align-self: stretch !important; flex: 1 1 auto !important; min-height: 0 !important; height: auto !important; border: 0 !important; box-shadow: none !important; }'
  ].join('\n');
  function installEmbedSheet() {
    if (document.getElementById('dx-embed-css')) return;
    var style = document.createElement('style');
    style.id = 'dx-embed-css';
    style.textContent = embedCss;
    (document.head || document.documentElement).appendChild(style);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installEmbedSheet);
  else installEmbedSheet();
})();

/* Judgments that used to be printed on result views. Interpret results reads them. */
(function (root) {
  var store = {};
  function clean(value) {
    return String(value == null ? '' : value)
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function asLines(value) {
    var list = Array.isArray(value) ? value : [value];
    var out = [];
    list.forEach(function (item) {
      var text = clean(item);
      if (text && out.indexOf(text) === -1) out.push(text);
    });
    return out;
  }
  function remember(scope, value, append) {
    var key = scope || 'default';
    var lines = asLines(value);
    if (append && store[key] && store[key].length) {
      store[key].forEach(function (line) {
        if (lines.indexOf(line) === -1) lines.unshift(line);
      });
    }
    store[key] = lines;
  }
  function block(viewKey) {
    var keys = Object.keys(store).filter(function (key) { return store[key] && store[key].length; });
    if (!keys.length) return '';
    var use = keys;
    if (viewKey && viewKey !== 'full') {
      var exact = keys.filter(function (key) { return key === viewKey; });
      var loose = exact.length ? exact : keys.filter(function (key) {
        return viewKey.indexOf(key) !== -1 || key.indexOf(viewKey) !== -1;
      });
      use = loose.length ? loose : [];
    }
    if (!use.length) return '';
    var body = use.map(function (key) {
      return '[' + key + ']\n' + store[key].map(function (line) { return '- ' + line; }).join('\n');
    }).join('\n');
    return 'COMPUTED READINGS (these judgments are not printed on the view; state the block for this view in the interpretation):\n' + body;
  }
  root.StatisticoViewReadings = {
    set: function (scope, value) { remember(scope, value, false); },
    add: function (scope, value) { remember(scope, value, true); },
    block: block
  };
})(typeof window !== 'undefined' ? window : globalThis);

(function () {
  function sanitizeDialogHostInfoParam() {
    try {
      if (!window.location || !window.location.search) return;
      const url = new URL(window.location.href);
      if (!url.searchParams.has('_host_Info')) return;
      url.searchParams.delete('_host_Info');
      const nextQuery = url.searchParams.toString();
      const cleanUrl = `${url.pathname}${nextQuery ? `?${nextQuery}` : ''}${url.hash || ''}`;
      window.history.replaceState({}, document.title, cleanUrl);
    } catch (e) {}
  }

  sanitizeDialogHostInfoParam();

  (function applyPersistedTabStyleEarly() {
    document.documentElement.setAttribute('data-tabs', 'contained');
  })();

  /* Default is dark. A saved Auto or Light choice stays in effect across views. */
  (function applySavedThemeEarly() {
    try {
      var root = document.documentElement;
      var params = new URLSearchParams(window.location.search);
      var forced = params.get('demo') === '1' || params.get('embed') === '1';
      var stored = 'dark';
      try {
        var saved = localStorage.getItem('statistico-theme');
        if (saved === 'auto' || saved === 'light' || saved === 'dark') stored = saved;
      } catch (e) {}
      var theme = stored === 'light' ? 'light' : 'dark';
      if (!forced && stored === 'auto') {
        try {
          theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        } catch (e2) {
          theme = 'dark';
        }
      }
      if (forced) {
        theme = 'dark';
        stored = 'dark';
      }
      root.setAttribute('data-theme', theme);
      root.setAttribute('data-theme-pref', stored);
      root.classList.toggle('highcharts-dark', theme !== 'light');
      root.classList.toggle('highcharts-light', theme === 'light');
    } catch (e) {}
  })();

  // Hub / marketing embeds (?embed=1): mark the document and keep the 300px
  // sidebar from swallowing narrow modal iframes before page-specific CSS runs.
  // Demos always stay dark so they don't inherit the marketing site's light theme.
  try {
    const embedParams = new URLSearchParams(window.location.search);
    const isHubEmbed = embedParams.get('embed') === '1';
    const isDemoEmbed = embedParams.get('demo') === '1';
    if (isHubEmbed || isDemoEmbed) {
      document.documentElement.setAttribute('data-hub-embed', '1');
      document.documentElement.setAttribute('data-theme', 'dark');
      document.documentElement.classList.add('demo-force-dark');
      if (isDemoEmbed) {
        document.documentElement.classList.add('demo-embed-root');
      }
      const compactSidebar = () => {
        const nav = document.getElementById('sidebarNav') || document.querySelector('.sb-nav');
        if (!nav) return;
        if (window.innerWidth < 1100) nav.classList.add('collapsed');
      };
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', compactSidebar, { once: true });
      } else {
        compactSidebar();
      }
      window.addEventListener('resize', compactSidebar);

      function injectSiteReturnLink() {
        if (window.self !== window.top) return;
        if (!document.getElementById('st-site-return-style')) {
          const style = document.createElement('style');
          style.id = 'st-site-return-style';
          style.textContent =
            '.st-site-return{display:inline-flex;align-items:center;gap:6px;flex-shrink:0;margin-right:10px;' +
            'padding:5px 11px;border-radius:999px;text-decoration:none;font-size:11px;font-weight:700;' +
            'color:#e8f6ff;border:1px solid rgba(120,200,255,.45);background:rgba(120,200,255,.16);white-space:nowrap}' +
            '.sb-nav-footer>.st-site-return{align-self:stretch;justify-content:center;margin:0 12px 10px;box-sizing:border-box}' +
            '.laptop-frame>.st-site-return{flex:0 0 auto !important;width:auto !important;height:auto !important}' +
            '.st-site-return:hover{filter:brightness(1.12);color:#fff}';
          document.head.appendChild(style);
        }
        const place = () => {
          if (document.getElementById('st-site-return')) return true;
          const bar = document.querySelector('.mv-topbar') || document.querySelector('.cfg-header');
          const sidebarFooter = document.querySelector('.sb-nav-footer');
          if (!bar && !sidebarFooter) return false;
          const a = document.createElement('a');
          a.id = 'st-site-return';
          a.className = 'st-site-return';
          const path = (window.location.pathname || '').toLowerCase();
          const specialized = /\/(publication-tables|multivariable|prepare|gage-rr|process-settings|capability|map-charts|geographic-analysis)\//.test(path);
          a.href = specialized
            ? 'https://statistico.live/Statistico-Website/index-specialized-applications.html'
            : 'https://statistico.live/Statistico-Website/index-Analytics.html';
          a.innerHTML = specialized ? '← Back to Specialized Tools' : '← Back to Core statistical analysis';
          if (bar) bar.insertBefore(a, bar.firstChild);
          else sidebarFooter.insertBefore(a, sidebarFooter.firstChild);
          return true;
        };
        if (place()) return;
        let tries = 0;
        const timer = setInterval(() => {
          tries += 1;
          if (place() || tries > 40) clearInterval(timer);
        }, 50);
      }
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', injectSiteReturnLink, { once: true });
      } else {
        injectSiteReturnLink();
      }
    }
  } catch (_embedInitErr) {}

  function resolveAssetUrl(relPath) {
    const { origin, pathname } = window.location;
    if (pathname.includes('/dialogs/views/')) {
      return `${origin}${pathname.split('/dialogs/views/')[0]}/${relPath}`;
    }
    if (pathname.includes('/taskpane/')) {
      return `${origin}${pathname.split('/taskpane/')[0]}/${relPath}`;
    }
    return `${origin}/${relPath}`;
  }

  function initTooltip() {
    if (!document.body) {
      document.addEventListener('DOMContentLoaded', initTooltip, { once: true });
      return;
    }
    if (window.StatisticoTooltip && typeof window.StatisticoTooltip.init === 'function') {
      window.StatisticoTooltip.init();
      window.StatisticoTooltip.refresh();
    }
  }

  if (window.StatisticoTooltip) {
    initTooltip();
    return;
  }
  if (document.getElementById('st-tooltip-template-script')) return;

  const script = document.createElement('script');
  script.id = 'st-tooltip-template-script';
  script.src = resolveAssetUrl('src/shared/js/tooltip-template.js?v=20261123notab');
  script.async = true;
  script.onload = initTooltip;
  document.head.appendChild(script);
})();

if (typeof window !== 'undefined' && typeof window.switchTab !== 'function') {
  window.switchTab = function switchSharedSidebarTab(tab) {
    if (!tab) return;

    // Standalone pages (e.g. Regression by Group) have no in-page tab panels.
    // Send the user back to the host results page with the requested tab.
    if (typeof StatisticoHeader !== 'undefined'
        && StatisticoHeader.module === 'regression'
        && StatisticoHeader.currentView === 'regression-by-group'
        && typeof StatisticoHeader.navigateTo === 'function') {
      StatisticoHeader.navigateTo('regression/regression-coefficients.html?regTab=' + encodeURIComponent(tab));
      return;
    }

    const tabTitles = {
      explore: 'Descriptives',
      trajectories: 'Trajectories',
      assumptions: 'Assumptions',
      results: 'Test Results',
      posthoc: 'Pairwise Comparisons',
      effects: 'Effect Sizes',
      power: 'Power Analysis',
      report: 'APA Report',
      'ai-interpretation': 'AI Interpretation'
    };

    if (tabTitles[tab] && typeof StatisticoHeader !== 'undefined' && typeof StatisticoHeader.updateTitle === 'function') {
      StatisticoHeader.updateTitle(tabTitles[tab]);
    }

    document.querySelectorAll('.sb-item[data-tab]').forEach((button) => {
      button.classList.toggle('active', button.dataset.tab === tab);
    });

    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tab}`);
    });

    if (typeof window.syncExploreChrome === 'function') {
      window.syncExploreChrome(tab);
    }

    const fitLayout =
      window.fitIndependentLayout ||
      window.fitDependentKplusLayout ||
      window.fitDependentLayout ||
      window.fitLayout;
    if (typeof fitLayout === 'function') requestAnimationFrame(fitLayout);
  };
}

const StatisticoHeader = {
  currentView: 'histogram',
  variableName: 'Variable',
  sampleSize: 0,
  module: 'univariate', // 'univariate' | 'correlations' | 'regression'
  previewTemplateId: 'night',
  PREVIEW_TPL_STORAGE_KEY: 'statistico-preview-tpl',
  _previewReady: false,

  /* ── Theme helpers ──────────────────────────────────────────── */
  /**
   * Marketing / case-study embeds must stay dark even if the website
   * light theme is stored in the shared localStorage key.
   */
  isForcedDarkEmbed() {
    try {
      const root = document.documentElement;
      if (root.classList.contains('demo-force-dark') ||
          root.classList.contains('demo-embed-root') ||
          root.getAttribute('data-hub-embed') === '1') {
        return true;
      }
      const p = new URLSearchParams(window.location.search);
      return p.get('demo') === '1' || p.get('embed') === '1';
    } catch (e) {
      return false;
    }
  },

  HC_FONT_FAMILY: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',

  getSystemTheme() {
    try {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch (e) {
      return 'dark';
    }
  },

  /**
   * Persisted 3-state preference: auto | light | dark (Highcharts demo).
   * Legacy stored "light"/"dark" values remain valid explicit choices.
   */
  getThemePreference() {
    if (this.isForcedDarkEmbed()) return 'dark';
    try {
      const stored = localStorage.getItem('statistico-theme') || 'dark';
      if (stored === 'auto' || stored === 'light' || stored === 'dark') return stored;
    } catch (e) {}
    return 'dark';
  },

  resolveTheme(pref) {
    const preference = pref || this.getThemePreference();
    if (preference === 'auto') return this.getSystemTheme();
    return preference === 'light' ? 'light' : 'dark';
  },

  /**
   * Resolved theme currently painted on the page ('light' | 'dark').
   */
  getTheme() {
    if (this.isForcedDarkEmbed()) return 'dark';
    return this.resolveTheme();
  },

  setThemePreference(pref) {
    if (this.isForcedDarkEmbed()) return;
    const next = (pref === 'auto' || pref === 'light' || pref === 'dark') ? pref : 'dark';
    try { localStorage.setItem('statistico-theme', next); } catch (e) {}
    this.applyTheme(this.resolveTheme(next), { savePreference: false, preference: next });
  },

  getTabStylePreference() {
    return 'contained';
  },

  setTabStylePreference() {
    this.applyTabStyle('contained', { savePreference: false });
  },

  applyTabStyle() {
    const next = 'contained';
    document.documentElement.setAttribute('data-tabs', next);
    if (globalThis.StatisticoWorkspaceTabs && typeof globalThis.StatisticoWorkspaceTabs.applyTabStyle === 'function') {
      try { globalThis.StatisticoWorkspaceTabs.applyTabStyle(next); } catch (_e) {}
    }
  },

  _installSystemThemeListener() {
    if (this._systemThemeListenerBound) return;
    this._systemThemeListenerBound = true;
    try {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = () => {
        if (this.getThemePreference() === 'auto') {
          this.applyTheme(this.resolveTheme('auto'), { savePreference: false, preference: 'auto' });
        } else {
          this._syncThemeSwitcherUI();
        }
      };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    } catch (e) {}
  },

  _bindThemeSwitcher() {
    if (this._themeSwitcherBound) return;
    this._themeSwitcherBound = true;
    document.addEventListener('click', (e) => {
      // Only the switcher buttons. `<html>` also carries data-theme-pref (see
      // applyTheme), so a bare [data-theme-pref] match would cancel every click.
      const btn = e.target && e.target.closest && e.target.closest('button[data-theme-pref]');
      if (!btn) return;
      e.preventDefault();
      this.setThemePreference(btn.getAttribute('data-theme-pref'));
    });
    document.addEventListener('change', (e) => {
      const sel = e.target && e.target.closest && e.target.closest('select.hc-theme-compact-select');
      if (!sel) return;
      this.setThemePreference(sel.value);
    });
  },

  _bindTabStyleSwitcher() {},

  _renderTabStyleSwitcherHtml() {
    return '';
  },

  _syncTabStyleSwitcherUI() {},

  _themeSwitcherTipText() {
    const hint = this.getSystemTheme() === 'dark' ? 'dark' : 'light';
    return `Auto follows your system appearance (currently ${hint}). Light uses the Highcharts palette. Dark keeps the Statistico dark theme.`;
  },

  _escapeAttr(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;');
  },

  _renderNumberFormatHtml() {
    const selected = this.getDecimalPreference();
    const label = selected === 'auto' ? 'Auto' : selected;
    const options = ['auto', '0', '1', '2', '3', '4', '5', '6'].map((value) => {
      const text = value === 'auto' ? 'Auto' : value;
      const active = value === selected ? ' active' : '';
      return `<button type="button" class="header-decimals-option${active}" role="option" aria-selected="${value === selected ? 'true' : 'false'}" onclick="StatisticoHeader.selectDecimalOption('${value}')">${text}</button>`;
    }).join('');
    const example = (window.StatisticoNumberFormat
      ? window.StatisticoNumberFormat.formatNumber({ value: 0.30482, role: 'measurement', preference: selected, locale: 'en-US' })
      : '0.30');
    return `
      <div class="header-decimals-wrap" id="headerDecimalWrap">
        <button type="button" class="header-decimals-btn" id="headerDecimalBtn"
          aria-haspopup="dialog" aria-expanded="false" aria-controls="headerDecimalMenu"
          aria-label="Decimals ${label}" title="Decimals" onclick="StatisticoHeader.toggleDecimalMenu()">
          <span class="header-decimals-btn-label">Decimals</span>
          <span id="headerDecimalValue">${label}</span>
          <span class="header-decimals-btn-arrow" aria-hidden="true">▾</span>
        </button>
        <div class="header-decimals-menu" id="headerDecimalMenu" role="dialog" aria-label="Decimals">
          <div class="header-decimals-heading">Result decimals</div>
          <div class="header-decimals-options" role="listbox" aria-label="Result decimals">${options}</div>
          <div class="header-decimals-example">Example <strong id="headerDecimalExample">${example}</strong></div>
          <button type="button" class="header-decimals-restore" onclick="StatisticoHeader.selectDecimalOption('auto')">Restore Auto</button>
          <p class="header-decimals-note">Each opening starts at 2. Counts, p-values, and percentages follow reporting rules.</p>
          <p class="header-decimals-override" id="headerDecimalOverride" hidden></p>
          <p class="header-decimals-storage" id="headerDecimalStorage" hidden>This choice lasts for this opening only.</p>
        </div>
      </div>`;
  },

  _renderThemeSwitcherHtml(extraClass) {
    const pref = this.getThemePreference();
    const hint = this.getSystemTheme() === 'dark' ? 'dark' : 'light';
    const isSidebar = !!(extraClass && String(extraClass).indexOf('sidebar') !== -1);
    const cls = extraClass ? `hc-theme-switch ${extraClass}` : 'hc-theme-switch';
    const tip = isSidebar
      ? ''
      : ` title="${this._escapeAttr(this._themeSwitcherTipText())}" data-st-tip-pos="top"`;
    const compactSelect = isSidebar
      ? ''
      : `<label class="hc-theme-compact-select-wrap" hidden>
          <span class="hc-theme-compact-select-label">Theme</span>
          <select class="hc-theme-compact-select" aria-label="Color theme">
            <option value="auto"${pref === 'auto' ? ' selected' : ''}>Auto (${hint})</option>
            <option value="light"${pref === 'light' ? ' selected' : ''}>Light</option>
            <option value="dark"${pref === 'dark' ? ' selected' : ''}>Dark</option>
          </select>
        </label>`;
    return `
      <div class="${cls}" id="${isSidebar ? 'sbThemeSwitch' : 'headerThemeSwitch'}" role="radiogroup" aria-label="Color theme"${tip}>
        <button type="button" class="hc-theme-opt" data-theme-pref="auto" aria-pressed="${pref === 'auto' ? 'true' : 'false'}" aria-label="Auto, follow system appearance, currently ${hint}">
          Auto <span class="hc-theme-auto-hint">(${hint})</span>
        </button>
        <button type="button" class="hc-theme-opt" data-theme-pref="light" aria-pressed="${pref === 'light' ? 'true' : 'false'}" aria-label="Light theme">Light</button>
        <button type="button" class="hc-theme-opt" data-theme-pref="dark" aria-pressed="${pref === 'dark' ? 'true' : 'false'}" aria-label="Dark theme">Dark</button>
      </div>${compactSelect}
    `;
  },

  _syncThemeSwitcherUI() {
    const pref = this.getThemePreference();
    const hint = this.getSystemTheme() === 'dark' ? 'dark' : 'light';
    const tip = this._themeSwitcherTipText();
    document.querySelectorAll('.hc-theme-switch').forEach((group) => {
      group.querySelectorAll('button[data-theme-pref]').forEach((btn) => {
        btn.setAttribute('aria-pressed', btn.getAttribute('data-theme-pref') === pref ? 'true' : 'false');
        btn.removeAttribute('title');
        btn.removeAttribute('data-st-tip');
      });
      group.querySelectorAll('.hc-theme-auto-hint').forEach((el) => {
        el.textContent = `(${hint})`;
      });
      const autoBtn = group.querySelector('button[data-theme-pref="auto"]');
      if (autoBtn) autoBtn.setAttribute('aria-label', `Auto, follow system appearance, currently ${hint}`);
    });
    document.querySelectorAll('select.hc-theme-compact-select').forEach((compactSel) => {
      const autoOpt = compactSel.querySelector('option[value="auto"]');
      if (autoOpt) autoOpt.textContent = `Auto (${hint})`;
      if (compactSel.value !== pref) compactSel.value = pref;
    });
    const headerSwitch = document.getElementById('headerThemeSwitch');
    if (headerSwitch) {
      headerSwitch.setAttribute('title', tip);
      headerSwitch.setAttribute('data-st-tip', tip);
      headerSwitch.setAttribute('data-st-tip-pos', 'top');
    }
    const sidebarSwitch = document.getElementById('sbThemeSwitch');
    if (sidebarSwitch) {
      sidebarSwitch.removeAttribute('title');
      sidebarSwitch.removeAttribute('data-st-tip');
    }
    if (window.StatisticoTooltip && typeof window.StatisticoTooltip.refresh === 'function' && headerSwitch) {
      window.StatisticoTooltip.refresh(headerSwitch.parentNode || headerSwitch);
    }
  },

  /**
   * Apply resolved light/dark to the document.
   * Injects CSS custom-property values directly onto <html> so they
   * always win over any per-page :root { } block.
   * @param {'dark'|'light'} theme
   */
  applyTheme(theme, opts) {
    const options = opts || {};
    const forcedDark = this.isForcedDarkEmbed();
    if (forcedDark) theme = 'dark';
    else if (theme === 'auto') theme = this.getSystemTheme();
    theme = theme === 'light' ? 'light' : 'dark';

    const preference = forcedDark
      ? 'dark'
      : (options.preference || (theme === 'auto' ? 'auto' : this.getThemePreference()));

    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-theme-pref', preference);
    root.classList.toggle('highcharts-light', theme === 'light');
    root.classList.toggle('highcharts-dark', theme === 'dark');
    try { root.style.colorScheme = theme; } catch (e) {}

    /* ── Inject CSS variables directly so they beat page-level :root {} ── */
    if (theme === 'light') {
      /* Banking-dashboard light scheme (ZoomCharts / Okeh Dono Efasa):
         cool canvas, white cards, navy header bars, teal KPIs, dark ink. */
      root.style.setProperty('--bank-canvas',    '#E8EEF4');
      root.style.setProperty('--bank-card',      '#FFFFFF');
      root.style.setProperty('--bank-well',      '#F4F7FA');
      root.style.setProperty('--bank-navy',      '#0D2137');
      root.style.setProperty('--bank-navy-mid',  '#16324F');
      root.style.setProperty('--bank-teal',      '#0E8A8A');
      root.style.setProperty('--bank-teal-soft', '#E6F4F4');
      root.style.setProperty('--bank-gold',      '#C48A0A');
      root.style.setProperty('--bank-ink',       '#0D2137');
      root.style.setProperty('--bank-ink-2',     '#2C3E50');
      root.style.setProperty('--bank-muted',     '#4A5D70');
      root.style.setProperty('--bank-border',    '#C5D0DC');
      root.style.setProperty('--surface-0',      '#E8EEF4');
      root.style.setProperty('--surface-1',      '#FFFFFF');
      root.style.setProperty('--surface-2',      '#F4F7FA');
      root.style.setProperty('--border',         '#C5D0DC');
      root.style.setProperty('--accent-1',       '#0E8A8A');
      root.style.setProperty('--accent-2',       '#0D2137');
      root.style.setProperty('--text-primary',   '#0D2137');
      root.style.setProperty('--text-secondary', '#2C3E50');
      root.style.setProperty('--text-muted',     '#4A5D70');
      root.style.setProperty('--text-1',         '#0D2137');
      root.style.setProperty('--text-2',         '#2C3E50');
      root.style.setProperty('--text-3',         '#4A5D70');
      root.style.setProperty('--bg-0',           '#E8EEF4');
      root.style.setProperty('--bg-1',           '#FFFFFF');
      root.style.setProperty('--bg-2',           '#F4F7FA');
      root.style.setProperty('--ink',            '#0D2137');
      root.style.setProperty('--panel-shadow',   '0 2px 8px rgba(13, 33, 55, 0.08)');
      root.style.setProperty('--success',        '#0F7A4A');
      root.style.setProperty('--warning',        '#C48A0A');
      root.style.setProperty('--danger',         '#C0392B');
      root.style.setProperty('--header-color',   '#0D2137');
      root.style.setProperty('--header-bar',     '#0D2137');
      root.style.setProperty('--surface-modal',  '#FFFFFF');
      root.style.setProperty('--surface-plot',   '#ffffff');
      root.style.setProperty('--modal-overlay',  'rgba(15,23,42,.32)');
      root.style.setProperty('--highcharts-background-color', '#ffffff');
    } else {
      /* Soft navy/slate dark mode — lift large surfaces off near-black. */
      root.style.setProperty('--surface-0',      '#0E141B');
      root.style.setProperty('--surface-1',      '#242C37');
      root.style.setProperty('--surface-2',      '#242C37');
      root.style.setProperty('--surface-modal',  '#1A212B');
      root.style.setProperty('--surface-plot',   '#242C37');
      root.style.setProperty('--border',         'rgba(255,255,255,.14)');
      root.style.setProperty('--modal-overlay',  'rgba(0,0,0,.48)');
      root.style.setProperty('--bg-0',           '#0E141B');
      root.style.setProperty('--bg-1',           '#242C37');
      root.style.setProperty('--bg-2',           '#242C37');
      root.style.setProperty('--accent-1',       'rgb(255,165,120)');
      root.style.setProperty('--accent-2',       '#818cf8');
      root.style.setProperty('--text-primary',   '#ffffff');
      root.style.setProperty('--text-secondary', 'rgba(255,255,255,.72)');
      root.style.setProperty('--text-muted',     'rgba(255,255,255,.52)');
      root.style.setProperty('--panel-shadow',   'none');
      root.style.setProperty('--success',        '#34d399');
      root.style.setProperty('--warning',        '#fbbf24');
      root.style.setProperty('--danger',         '#fb7185');
      root.style.setProperty('--header-color',   'rgb(255,165,120)');
      root.style.setProperty('--highcharts-background-color', '#242C37');
    }

    if (!forcedDark && options.savePreference !== false && (theme === 'light' || theme === 'dark') && !options.preference) {
      try { localStorage.setItem('statistico-theme', theme); } catch (e) {}
    }

    this._syncThemeSwitcherUI();

    const btn = document.getElementById('themeToggleBtn');
    if (btn) {
      const icon  = btn.querySelector('.toggle-icon');
      const label = btn.querySelector('.toggle-label');
      if (icon)  icon.textContent  = theme === 'light' ? '☀️' : '🌙';
      if (label) label.textContent = theme === 'light' ? 'Light' : 'Dark';
      if (forcedDark) btn.style.display = 'none';
    }
    const sidebarThemeBtn = document.getElementById('sbThemeToggleBtn');
    if (sidebarThemeBtn) {
      const icon = sidebarThemeBtn.querySelector('.sb-utility-theme-icon');
      const label = sidebarThemeBtn.querySelector('.sb-utility-theme-label');
      if (icon) icon.textContent = theme === 'light' ? '☀️' : '🌙';
      if (label) label.textContent = theme === 'light' ? 'Light' : 'Dark';
      if (forcedDark) sidebarThemeBtn.style.display = 'none';
    }
    const headerThemeBtn = document.getElementById('headerThemeBtn');
    if (headerThemeBtn && forcedDark) headerThemeBtn.style.display = 'none';
    document.querySelectorAll('.hc-theme-switch:not(.st-tab-style-switch)').forEach((el) => {
      if (forcedDark) el.style.display = 'none';
    });

    document.dispatchEvent(new CustomEvent('statistico-theme-changed', {
      detail: { theme, preference }
    }));

    try {
      document.querySelectorAll('iframe').forEach((iframe) => {
        try {
          iframe.contentWindow && iframe.contentWindow.postMessage(
            { type: 'THEME_CHANGE', theme, preference },
            '*'
          );
        } catch (_e) {}
      });
    } catch (_e) {}

    if (this._previewReady) this._syncChartSkinToTheme(theme);
    this._ensureCheckboxStyles();
    this._ensureScrollbarStyles();
  },

  _ensureCheckboxStyles() {
    const id = 'statistico-checkbox-onoff';
    let style = document.getElementById(id);
    if (!style) {
      style = document.createElement('style');
      style.id = id;
      document.head.appendChild(style);
    }
    style.textContent = [
      '.checkbox-label,label:has(> input[type="checkbox"]:not(.highcharts-legend-checkbox):not(.st-export-check)){',
      'display:inline-flex;align-items:center;gap:7px;cursor:pointer;pointer-events:auto!important;position:relative;z-index:2;}',
      '.checkbox-label>input[type="checkbox"],',
      'label:has(> input[type="checkbox"]:not(.highcharts-legend-checkbox):not(.st-export-check))>input[type="checkbox"]{',
      'position:absolute!important;opacity:0!important;width:16px!important;height:16px!important;margin:0!important;',
      'pointer-events:none!important;-webkit-appearance:none!important;appearance:none!important;}',
      '.checkbox-label::before,',
      'label:has(> input[type="checkbox"]:not(.highcharts-legend-checkbox):not(.st-export-check))::before{',
      'content:"";width:16px;height:16px;flex:0 0 16px;box-sizing:border-box;border-radius:4px;',
      'border:1.5px solid rgba(255,165,120,.7);background-color:rgba(255,165,120,.12);',
      'background-repeat:no-repeat;background-position:center;background-size:10px 10px;}',
      '.checkbox-label:has(input:checked)::before,',
      'label:has(> input[type="checkbox"]:not(.highcharts-legend-checkbox):not(.st-export-check):checked)::before{',
      'background-color:rgb(255,165,120);border-color:rgb(255,165,120);',
      'background-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 12 12\'%3E%3Cpath fill=\'none\' stroke=\'%230E141B\' stroke-width=\'2.2\' stroke-linecap=\'round\' stroke-linejoin=\'round\' d=\'M2.2 6.2 4.8 8.8 9.8 3.2\'/%3E%3C/svg%3E");}',
      'html[data-theme="light"] .checkbox-label:has(input:checked)::before,',
      'html[data-theme="light"] label:has(> input[type="checkbox"]:not(.highcharts-legend-checkbox):not(.st-export-check):checked)::before{',
      'background-color:var(--accent-1);border-color:var(--accent-1);',
      'background-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 12 12\'%3E%3Cpath fill=\'none\' stroke=\'%23ffffff\' stroke-width=\'2.2\' stroke-linecap=\'round\' stroke-linejoin=\'round\' d=\'M2.2 6.2 4.8 8.8 9.8 3.2\'/%3E%3C/svg%3E");}',
      '.checkbox-label.is-checked::before,label.is-checked::before{',
      'background-color:rgb(255,165,120);border-color:rgb(255,165,120);',
      'background-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 12 12\'%3E%3Cpath fill=\'none\' stroke=\'%230E141B\' stroke-width=\'2.2\' stroke-linecap=\'round\' stroke-linejoin=\'round\' d=\'M2.2 6.2 4.8 8.8 9.8 3.2\'/%3E%3C/svg%3E");}',
      '#stReportExportOverlay{color-scheme:light;}',
      '#stReportExportOverlay .st-export-check-row{position:relative;}',
      '#stReportExportOverlay .st-export-check-row::before{',
      'content:""!important;display:block!important;width:16px;height:16px;flex:0 0 16px;box-sizing:border-box;',
      'border-radius:4px;border:1.5px solid #f97316;background-color:#fff;background-repeat:no-repeat;',
      'background-position:center;background-size:10px 10px;}',
      '#stReportExportOverlay .st-export-check-row:has(input:checked)::before{',
      'background-color:#f97316;border-color:#f97316;',
      'background-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 12 12\'%3E%3Cpath fill=\'none\' stroke=\'%23ffffff\' stroke-width=\'2.2\' stroke-linecap=\'round\' stroke-linejoin=\'round\' d=\'M2.2 6.2 4.8 8.8 9.8 3.2\'/%3E%3C/svg%3E");}',
      '#stReportExportOverlay .st-export-check-row input[type="checkbox"]{',
      'position:absolute!important;opacity:0!important;pointer-events:none!important;width:16px!important;height:16px!important;',
      'margin:0!important;appearance:none!important;-webkit-appearance:none!important;}',
      '.overlay-toggle .overlay-check{display:none!important;}'
    ].join('');
    this._bindCheckboxToggles();
  },

  _ensureScrollbarStyles() {
    const id = 'statistico-scrollbar-visible';
    let style = document.getElementById(id);
    if (!style) {
      style = document.createElement('style');
      style.id = id;
      document.head.appendChild(style);
    }
    style.textContent = [
      'html{--st-scroll-thumb:rgba(255,165,120,.78);--st-scroll-track:rgba(255,255,255,.1);}',
      'html[data-theme="light"]{--st-scroll-thumb:#2563eb;--st-scroll-track:#e2e8f0;}',
      'html *:not(.ws-tab-scroll):not(.tab-navigation):not(.tabs-nav){',
      'scrollbar-color:var(--st-scroll-thumb) var(--st-scroll-track)!important;}',
      'html *:not(.ws-tab-scroll):not(.tab-navigation):not(.tabs-nav)::-webkit-scrollbar{',
      'width:14px!important;height:14px!important;background:var(--st-scroll-track)!important;}',
      'html *::-webkit-scrollbar-track,html *::-webkit-scrollbar-corner{',
      'background:var(--st-scroll-track)!important;border:none;}',
      'html *::-webkit-scrollbar-thumb{',
      'background-color:var(--st-scroll-thumb)!important;border:2px solid rgba(14,20,27,.55);',
      'border-radius:999px;background-clip:padding-box;min-height:36px;}',
      'html[data-theme="light"] *::-webkit-scrollbar-thumb{border-color:#fff;}',
      'html *::-webkit-scrollbar-thumb:hover{filter:brightness(1.08);}',
      'html *::-webkit-scrollbar-button{display:none;width:0;height:0;}'
    ].join('');
  },

  /**
   * Painted checkboxes hide the native input, so own the toggle here instead of
   * relying on label activation. One click = one flip, then a real change event.
   */
  _bindCheckboxToggles() {
    if (this._checkboxTogglesBound) return;
    this._checkboxTogglesBound = true;
    const isExportOverlayInput = (el) => !!(el && el.closest && el.closest('#stReportExportOverlay'));
    const SEL = 'input[type="checkbox"]:not(.highcharts-legend-checkbox):not(.st-export-check)';
    const sync = (input) => {
      if (isExportOverlayInput(input)) return;
      const label = input.closest ? input.closest('label') : null;
      if (label) label.classList.toggle('is-checked', !!input.checked);
    };
    const syncAll = () => document.querySelectorAll(SEL).forEach(sync);

    document.addEventListener('click', (e) => {
      const label = e.target && e.target.closest ? e.target.closest('label') : null;
      if (!label) return;
      // Column-filter rows toggle themselves and keep the selection mode.
      // A second flip here makes the box look stuck.
      if (label.closest('.uni-excel-filter-dropdown')) return;
      if (e.target.closest('a, button, select, textarea, input:not([type="checkbox"])')) return;
      if (label.closest('#stReportExportOverlay')) {
        const exportInput = label.querySelector('input[type="checkbox"]');
        if (!exportInput || exportInput.disabled) return;
        e.preventDefault();
        exportInput.checked = !exportInput.checked;
        exportInput.dispatchEvent(new Event('input', { bubbles: true }));
        exportInput.dispatchEvent(new Event('change', { bubbles: true }));
        return;
      }
      const input = (label.control && label.control.type === 'checkbox') ? label.control : label.querySelector(SEL);
      if (!input || input.type !== 'checkbox' || input.disabled) return;
      if (isExportOverlayInput(input) || input.classList.contains('highcharts-legend-checkbox') || input.classList.contains('st-export-check')) return;
      if (e.target === input) return;
      e.preventDefault();
      input.checked = !input.checked;
      sync(input);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, true);

    document.addEventListener('change', (e) => {
      if (e.target && e.target.matches && e.target.matches(SEL)) sync(e.target);
    }, true);

    syncAll();
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', syncAll, { once: true });
    }
    window.setTimeout(syncAll, 300);
    try {
      new MutationObserver(() => syncAll()).observe(document.documentElement, { childList: true, subtree: true });
    } catch (_e) {}
  },

  /**
   * Cycle Auto → Light → Dark (legacy 2-state callers still work).
   */
  toggleTheme() {
    if (this.isForcedDarkEmbed()) return;
    const pref = this.getThemePreference();
    const next = pref === 'auto' ? 'light' : pref === 'light' ? 'dark' : 'auto';
    this.setThemePreference(next);
  },
  /* ────────────────────────────────────────────────────────────── */

  /**
   * Initialize the header
   * @param {string} viewName - Current view name (histogram, boxplot, correlation-matrix, etc.)
   * @param {string} variableName - Variable name to display
   * @param {number} sampleSize - Sample size
   * @param {string} module - Module name ('univariate' | 'correlations' | 'regression')
   */
  init(viewName, variableName = 'Variable', sampleSize = 0, module = null) {
    this.currentView = viewName;
    this.variableName = variableName;
    this.sampleSize = sampleSize;
    this._publishedAnalysisN = Number(sampleSize) > 0 ? Number(sampleSize) : 0;
    
    // PCA must not fall through to the univariate sidebar (Distribution / Univariate).
    const viewKey = String(viewName || '');
    if (viewKey.includes('pca')) {
      this.module = 'pca';
    } else if (module) {
      this.module = module;
    } else if (viewName.includes('regression')) {
      this.module = 'regression';
    } else if (viewName.includes('correlation') || viewName.includes('network')) {
      this.module = 'correlations';
    } else if (viewName.includes('logistic')) {
      this.module = 'logistic';
    } else if (viewName.includes('factor')) {
      this.module = 'factor';
    } else if (viewName.includes('reliability')) {
      this.module = 'reliability';
    } else if (viewName.includes('cluster')) {
      this.module = 'cluster';
    } else if (viewName.includes('independent')) {
      this.module = 'independent';
    } else if (viewName.includes('dependent')) {
      this.module = 'dependent';
    } else {
      this.module = 'univariate';
    }

    try {
      if (new URLSearchParams(window.location.search || '').get('parent') === 'descriptives') {
        this.module = 'descriptives-embed';
        document.title = 'Descriptives';
      }
    } catch (_embedModule) {}

    this._installActiveRowFilterStorageInterceptor();
    this._installRowFilterMessagePayloadInterceptor();
    this._clearLegacyPersistentRowFilterState(this.module);
    this._applyActiveRowFilterToModuleStorage(this.module);

    // Apply persisted theme before rendering (avoids flash of wrong theme)
    this.applyTheme(this.resolveTheme(), { savePreference: false, preference: this.getThemePreference() });
    this.applyTabStyle('contained', { savePreference: false });
    this._installSystemThemeListener();
    this._bindThemeSwitcher();
    this._ensureMinimalStyles();
    this._ensureWorkspaceTabAssets();
    this._ensureHighchartsThemeStyles();
    this._ensurePlainTabUnderlineStyles();

    // Keep univariate result dialogs visually capped to a laptop-like viewport.
    this.ensureLaptopFrame();
    
    this._ensureDemoFlagStyles();
    this.render();
    this.showSampleNote();
    this.showDemoFlag();
    this._listenForAnalysisSample();
    this._listenForDemoRun();
    this._installPreviewChartHook();
    this._previewReady = true;
    this._restorePreviewTemplate();
    this._bindLiveControlAiRefresh();
    this._installLayoutDensityWatcher();
    try {
      if (window.StatisticoViewTransition && typeof StatisticoViewTransition.boot === 'function') {
        StatisticoViewTransition.boot();
      }
    } catch (_vtBoot) {}
  },

  /**
   * Wrap body content in a constrained centered frame for large monitors.
   */
  ensureLaptopFrame() {
    if (document.querySelector('.laptop-frame')) return;

    document.body.classList.add('statistico-dialog-sized');

    const frame = document.createElement('div');
    frame.className = 'laptop-frame';

    const bodyChildren = Array.from(document.body.children).filter((node) => {
      const tag = node.tagName;
      return tag !== 'SCRIPT' && !node.classList.contains('laptop-frame');
    });

    bodyChildren.forEach((node) => {
      // Mark content divs (non-custom-elements) as lf-content for universal fill
      if (node.nodeType === 1 && node.tagName.indexOf('-') === -1) {
        node.classList.add('lf-content');
      }
      frame.appendChild(node);
    });

    const firstScript = document.body.querySelector('script');
    if (firstScript) {
      document.body.insertBefore(frame, firstScript);
    } else {
      document.body.appendChild(frame);
    }
  },
  
  /**
   * Update the header center title (view name shown in the dark bar)
   */
  updateTitle(title) {
    try {
      if (new URLSearchParams(window.location.search || '').get('parent') === 'descriptives') {
        document.title = 'Descriptives';
        const embedded = document.getElementById('headerViewName');
        if (embedded) embedded.textContent = 'Descriptives';
        this._refreshQuestionsAnsweredControl('Descriptives');
        return;
      }
    } catch (_embedTitle) {}
    const el = document.getElementById('headerViewName');
    if (el) el.textContent = title;
    this._refreshQuestionsAnsweredControl(title);
  },

  /**
   * Update variable name and sample size
   */
  formatHeaderN() {
    const n = Number(String(this.sampleSize == null ? '' : this.sampleSize).replace('*', ''));
    if (!Number.isFinite(n) || n <= 0) return '';
    const star = String(this.sampleSize).indexOf('*') >= 0;
    return star ? `(n=${n.toLocaleString()}*)` : `(n=${n.toLocaleString()})`;
  },

  findAnalysisSample(message) {
    if (!message || typeof message !== 'object') return null;
    const bodies = [message.sample, message.sampleInfo, message.payload, message.data];
    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i];
      if (!body || typeof body !== 'object') continue;
      if ((body.mode === 'sample' || body.method) && (body.n || body.sampledRows) && body.sourceRows) return body;
      if (body.sample && (body.sample.n || body.sample.sampledRows)) return body.sample;
      if (body.sampleInfo && (body.sampleInfo.n || body.sampleInfo.sampledRows)) return body.sampleInfo;
      if (body.modelSpec && body.modelSpec.sample) return body.modelSpec.sample;
      if (body.spec && body.spec.sample) return body.spec.sample;
    }
    return null;
  },

  showSampleNote(sample) {
    if (document.getElementById('sampleNotice')) return;
    const existing = document.getElementById('statisticoSampleBanner');
    if (!sample) {
      try { sample = JSON.parse(sessionStorage.getItem('statisticoAnalysisSample') || 'null'); } catch (e) { sample = null; }
    }
    const n = sample && (sample.sampledRows || sample.n);
    const source = sample && sample.sourceRows;
    if (!n || !source) {
      if (existing) existing.remove();
      return;
    }
    const noun = this.module === 'meta-analysis' ? 'studies' : 'rows';
    const text = 'This analysis uses a random sample of ' + Number(n).toLocaleString() + ' of ' + Number(source).toLocaleString()
      + ' ' + noun + ', drawn without replacement'
      + (sample.seed ? ' (seed ' + sample.seed + ')' : '')
      + '. Every reported statistic describes that sample.';
    let bar = existing;
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'statisticoSampleBanner';
      bar.style.cssText = 'margin:0;padding:8px 14px;background:rgba(249,115,22,.12);color:inherit;border-bottom:1px solid rgba(249,115,22,.45);font-size:12px;line-height:1.4;';
      const header = document.querySelector('.statistico-header');
      if (header && header.parentNode) header.insertAdjacentElement('afterend', bar);
      else document.body.insertBefore(bar, document.body.firstChild);
    }
    bar.textContent = text;
    try { sessionStorage.setItem('statisticoAnalysisSample', JSON.stringify(sample)); } catch (e) {}
  },

  _listenForAnalysisSample() {
    if (this._sampleListenerInstalled) return;
    if (typeof Office === 'undefined' || !Office.context || !Office.context.ui || typeof Office.context.ui.addHandlerAsync !== 'function') return;
    this._sampleListenerInstalled = true;
    const self = this;
    Office.context.ui.addHandlerAsync(Office.EventType.DialogParentMessageReceived, function onStatisticoHeaderParentMessage(arg) {
      try {
        const parsed = JSON.parse(arg.message || '{}');
        const sample = self.findAnalysisSample(parsed);
        if (sample) self.showSampleNote(sample);
        self.noteDemoFromMessage(parsed);
        if (parsed && typeof window.__applyIndependentBundle === 'function') window.__applyIndependentBundle(parsed);
      } catch (e) {}
    });
  },

  isDemoAddress(address) {
    const text = String(address || '');
    return text.indexOf('Demo') === 0 || text.indexOf('Built-in sample') === 0;
  },

  isDemoRun() {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('demo') === '1') return true;
    } catch (e) {}
    try {
      if (document.body && document.body.classList.contains('demo-embed')) return true;
      if (document.documentElement.classList.contains('demo-embed-root')) return true;
    } catch (e) {}
    try {
      if (window.__statisticoDemo && window.__statisticoDemo.headers && window.__statisticoDemo.rows) return true;
    } catch (e) {}
    try { return sessionStorage.getItem('statisticoDemoRun') === '1'; } catch (e) { return false; }
  },

  setDemoRun(on) {
    try {
      if (on) sessionStorage.setItem('statisticoDemoRun', '1');
      else sessionStorage.removeItem('statisticoDemoRun');
    } catch (e) {}
    this.showDemoFlag();
  },

  noteDemoFromMessage(parsed) {
    if (!parsed || typeof parsed !== 'object') return;
    if (parsed.demoRun === true) {
      this.setDemoRun(true);
      return;
    }
    const bodies = [parsed, parsed.payload, parsed.data];
    let sawWorksheet = false;
    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i];
      if (!body || typeof body !== 'object') continue;
      if (body.demoRun === true || body.mode === 'demo') {
        this.setDemoRun(true);
        return;
      }
      const address = body.address || body.rangeAddress || '';
      if (!address) continue;
      if (this.isDemoAddress(address)) {
        this.setDemoRun(true);
        return;
      }
      sawWorksheet = true;
    }
    if (!sawWorksheet) return;
    try {
      if (window.__statisticoDemo && window.__statisticoDemo.headers) return;
    } catch (e) {}
    this.setDemoRun(false);
  },

  _ensureDemoFlagStyles() {
    if (document.getElementById('statistico-demo-flag-style')) return;
    const style = document.createElement('style');
    style.id = 'statistico-demo-flag-style';
    style.textContent = [
      '.header-demo-flag{display:inline-flex;align-items:center;margin-left:6px;padding:1px 7px;border-radius:999px;vertical-align:middle;',
      'font-size:9px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;line-height:1.5;',
      'color:#ffedd5;background:rgba(249,115,22,.28);border:1px solid rgba(251,146,60,.75);}',
      '.header-demo-flag[hidden]{display:none !important;}',
      'html[data-theme="light"] .header-demo-flag{color:#9a3412;background:rgba(249,115,22,.16);border-color:rgba(234,88,12,.5);}'
    ].join('');
    document.head.appendChild(style);
  },

  showDemoFlag() {
    this._ensureDemoFlagStyles();
    const on = this.isDemoRun();
    const flag = document.getElementById('headerDemoFlag');
    if (!flag) return;
    flag.hidden = !on;
    this._syncHeaderVariableLine();
  },

  _syncHeaderVariableLine() {
    const line = document.getElementById('headerVariableLine');
    if (!line) return;
    const nameEl = document.getElementById('headerVariableName');
    const nEl = document.getElementById('headerSampleSize');
    const flag = document.getElementById('headerDemoFlag');
    const hasName = !!(nameEl && String(nameEl.textContent || '').trim());
    const hasN = !!(nEl && String(nEl.textContent || '').trim());
    const hasDemo = !!(flag && !flag.hidden);
    line.hidden = !hasName && !hasN && !hasDemo;
  },

  _listenForDemoRun() {
    if (this._demoRunListenerInstalled) return;
    this._demoRunListenerInstalled = true;
    const self = this;
    window.addEventListener('statistico-demo-change', function () { self.showDemoFlag(); });
  },

  updateGroupLabel(groupName) {
    this.groupLabel = groupName == null ? '' : String(groupName).trim();
    const el = document.getElementById('headerGroupLabel');
    const nameEl = document.getElementById('headerGroupName');
    if (nameEl) nameEl.textContent = this.groupLabel;
    if (el) el.hidden = !this.groupLabel;
  },

  updateVariable(variableName, sampleSize) {
    this.variableName = variableName;
    this.sampleSize = sampleSize;
    const published = Number(String(sampleSize == null ? '' : sampleSize).replace('*', ''));
    if (Number.isFinite(published) && published > 0) this._publishedAnalysisN = published;
    const varEl = document.getElementById('headerVariableName');
    const nEl = document.getElementById('headerSampleSize');
    if (varEl) varEl.textContent = variableName;

    // Check if sampleSize contains asterisk (indicating trimmed/transformed data)
    const sampleSizeStr = String(sampleSize);
    const hasAsterisk = sampleSizeStr.includes('*');

    if (nEl) {
      if (hasAsterisk && Number(sampleSizeStr.replace('*', '')) > 0) {
        const numericPart = sampleSizeStr.replace('*', '');
        nEl.innerHTML = `(n=${numericPart}<sup>*</sup>)`;
      } else {
        nEl.textContent = this.formatHeaderN();
      }
    }
    this._syncHeaderVariableLine();

    if (hasAsterisk) {
      this.showModificationNotice();
    } else {
      this.hideModificationNotice();
    }
  },

  setAnovaSidebarContext(ctx) {
    this.anovaSidebarContext = Object.assign({}, this.anovaSidebarContext || {}, ctx || {});
    if (this.module !== 'anova') return;
    this._renderSharedSidebar();
    this._mountSidebarUtilities();
  },

  _getBrandLogoSvg() {
    if (typeof StatisticoBrandLogo !== 'undefined' && StatisticoBrandLogo.getSvg) {
      return StatisticoBrandLogo.getSvg();
    }
    return '';
  },

  _getModuleDisplayName() {
    const moduleNames = {
      'univariate': 'Univariate',
      'descriptives-embed': 'Descriptives',
      'correlations': 'Correlations',
      'regression': 'Regression',
      'multivariable': 'Special Charts',
      'independent': 'Independent Means',
      'dependent': 'Dependent Means',
      'logistic': 'Logistic Regression',
      'factor': 'Factor Analysis',
      'pca': 'PCA',
      'reliability': 'Scale Reliability',
      'cluster': 'Cluster Analysis',
      'anova': 'ANOVA',
      'power': 'Power & Sample Size',
      'mixed-model': 'Linear Mixed Model',
      'meta-analysis': 'Meta-Analysis',
      'contingency': 'Contingency Tables',
      'segmentation': (globalThis.__segmentationTitle || (globalThis.__segmentationProduct === 'split' ? 'Split Index™' : (globalThis.__segmentationProduct === 'loyalty' ? 'Loyalty Matrix' : 'Survey Segmentation Matrix'))),
      'pareto': 'Pareto Analysis',
      'process-settings': 'Process Settings Explorer',
      'capability': 'Process Capability',
      'gage-rr': 'Gage R&R (Crossed)',
      'sampling': 'Data Sampling',
      'survey-text': 'Survey Text Explorer',
      'map-charts': 'Map Charts',
      'geographic-analysis': 'Geographic Analysis'
    };
    return moduleNames[this.module] || this.module || 'Core statistical analysis';
  },

  _aboutButtonLabel(moduleName) {
    const names = {
      univariate: 'univariate analysis',
      correlations: 'correlation analysis',
      regression: 'linear regression',
      independent: 'independent means',
      dependent: 'repeated measures',
      logistic: 'logistic regression',
      factor: 'factor analysis',
      pca: 'PCA',
      reliability: 'scale reliability',
      cluster: 'cluster analysis',
      anova: 'ANOVA',
      power: 'power and sample size',
      'mixed-model': 'the linear mixed model',
      'meta-analysis': 'meta-analysis',
      contingency: 'contingency tables',
      multivariable: 'the multivariable explorer',
      capability: 'process capability',
      'gage-rr': 'crossed Gage R&R',
      sampling: 'data sampling'
    };
    const name = names[moduleName];
    return name ? ('About ' + name) : 'About this module';
  },
  
  showModificationNotice() {
    let notice = document.getElementById('header-modification-notice');
    if (!notice) {
      // Create notice element if it doesn't exist
      notice = document.createElement('div');
      notice.id = 'header-modification-notice';
      notice.style.cssText = `
        font-size: 11px;
        font-weight: 600;
        color: #ffa578;
        text-align: center;
        padding: 8px 12px;
        background: linear-gradient(135deg, rgba(255, 165, 120, 0.15), rgba(255, 165, 120, 0.25));
        border-bottom: 2px solid rgba(255, 165, 120, 0.6);
        border-top: 1px solid rgba(255, 165, 120, 0.3);
        box-shadow: 0 2px 8px rgba(255, 165, 120, 0.2);
        letter-spacing: 0.3px;
      `;
      notice.innerHTML = '<i class="fa-solid fa-exclamation-triangle" style="margin-right: 6px;"></i>* Data has been trimmed or transformed';
      
      const headerTarget = document.querySelector('.statistico-shell') || document.querySelector('.statistico-header');
      if (headerTarget && headerTarget.parentNode) {
        headerTarget.parentNode.insertBefore(notice, headerTarget.nextSibling);
      }
    }
    notice.style.display = 'block';
  },
  
  hideModificationNotice() {
    const notice = document.getElementById('header-modification-notice');
    if (notice) {
      notice.style.display = 'none';
    }
  },
  
  /**
   * Render the header HTML
   */
  render() {
    const viewTitles = {
      // Univariate views
      'histogram': 'Distribution \u00B7 Histogram',
      'boxplot': 'Outliers impact \u00B7 Outliers',
      'qqplot': 'Normality \u00B7 PP/QQ',
      'normality': 'Normality \u00B7 Tests',
      'kernel': 'Kernel',
      'descriptive-stats': 'Descriptive Statistics',
      'by-group': 'By-Group Analysis',
      'cdf': 'Distribution \u00B7 CDF',
      'confidence': 'Confidence Intervals',
      'hypothesis': 'One-Sample Test',
      'outliers': 'Outliers',
      'percentile': 'Distribution \u00B7 Percentiles',
      'box-chart': 'Summary & location',
      'transformations': 'Normality \u00B7 Transformations',
      'outlier-impact': 'Explore outlier impact',
      // Correlation views
      'correlation-matrix': 'Correlation Matrix',
      'correlation-network': 'Correlation Network',
      'partial-correlations': 'Partial Correlations',
      'reliability': 'Overview',
      'taylor-diagram': 'Taylor Diagram',
      'correlation-by-group': 'By-Group Analysis',
      'rolling-correlations': 'Rolling Correlations',
      'correlation-tests': 'Correlation Tests',
      // Regression views
      'regression-input': 'Model Setup',
      'regression-results': 'Regression Results',
      'regression-residuals': 'Residual Diagnostics',
      'regression-by-group': 'By-Group Analysis',
      'setup': 'Input & Setup',
      'cap-setup': 'Input & Setup',
      'cap-results': 'Current Capability',
      'cap-reach': 'Reach a Goal',
      'cap-process': 'Process What-If',
      'cap-spec': 'Specification What-If',
      'cap-planner': 'Reach a Goal',
      'cap-by-group': 'By-Group Analysis',
      'gage-setup': 'Input & Setup',
      'gage-overview': 'Overview',
      'gage-diagnostics': 'Diagnostics',
      'gage-anova': 'ANOVA',
      'ps-overview': 'Process Results \u2013 Overview',
      'ps-effects': 'Effects & Interactions',
      'ps-diagnostics': 'Diagnostics',
      'ps-scatters': 'Predictor Scatters',
      'ps-profiler': 'Prediction Profiler',
      'ps-compare': 'Compare Settings',
      // Logistic regression views
      'logistic-results': 'Logistic Regression',

      // Factor analysis views
      'factor-analysis': 'Factor Analysis',

      // PCA views
      'pca-analysis': 'Principal Component Analysis',

      // Cluster analysis
      'cluster-analysis': 'Cluster Analysis',

      // ANOVA views
      'anova-results': 'ANOVA',
      // Power & Sample Size
      'power-results': 'Power & Sample Size',

      // Independent means views
      'independent-results': 'Independent Means (2 Groups)',
      'independent-results-kplus': 'Independent Means (K+ Groups)',
      // Dependent means / repeated measures views
      'dependent-results': 'Dependent Means (Paired)',
      'dependent-results-kplus': 'Repeated Measures (3+ Timepoints)',
      // Mixed model views
      'overview': 'Overview',
      'model-effects': 'Model Effects',
      'marginal-means': 'Marginal Means',
      'diagnostics': 'Diagnostics',
      'advanced': 'Advanced',
      'model-structure': 'Model Structure',
      // Meta-analysis
      'meta-analysis': 'Meta-Analysis',
      'contingency': 'Contingency Tables',
      'contingency-by-group': 'By-Group Analysis',
      'sampling': 'Data Sampling',
      'survey-words': 'Words & Phrases',
      'map-results': 'Map',
      'geo-results': 'Geographic Analysis'
    };

    const moduleNames = {
      'univariate': 'Univariate',
      'descriptives-embed': 'Descriptives',
      'correlations': 'Correlations',
      'regression': 'Regression',
      'multivariable': 'Special Charts',
      'independent': 'Independent Means',
      'dependent': 'Dependent Means',
      'logistic': 'Logistic Regression',
      'factor': 'Factor Analysis',
      'pca': 'PCA',
      'reliability': 'Scale Reliability',
      'cluster': 'Cluster Analysis',
      'anova': 'ANOVA',
      'power': 'Power & Sample Size',
      'mixed-model': 'Linear Mixed Model',
      'meta-analysis': 'Meta-Analysis',
      'contingency': 'Contingency Tables',
      'segmentation': (globalThis.__segmentationTitle || (globalThis.__segmentationProduct === 'split' ? 'Split Index™' : (globalThis.__segmentationProduct === 'loyalty' ? 'Loyalty Matrix' : 'Survey Segmentation Matrix'))),
      'pareto': 'Pareto Analysis',
      'process-settings': 'Process Settings Explorer',
      'capability': 'Process Capability',
      'gage-rr': 'Gage R&R (Crossed)',
      'sampling': 'Data Sampling',
      'survey-text': 'Survey Text Explorer',
      'map-charts': 'Map Charts',
      'geographic-analysis': 'Geographic Analysis'
    };
    const moduleName = moduleNames[this.module] || this._getModuleDisplayName();
    
    const actionButtonsHtml = this._pendingActions ? this._renderActionButtons(this._pendingActions) : '';
    const headerGlobalControls = this._renderHeaderGlobalControls();
    const questionsAnsweredHtml = this._renderQuestionsAnsweredControl();

    // All sidebar-based modules hide the shared-header navrow to avoid duplicate navigation.
    const hideNavrow = (this.module === 'independent' || this.module === 'dependent' || this.module === 'logistic' || this.module === 'factor' || this.module === 'pca' || this.module === 'reliability' || this.module === 'cluster' || this.module === 'anova' || this.module === 'power' || this.module === 'regression' || this.module === 'correlations' || this.module === 'univariate' || this.module === 'mixed-model' || this.module === 'meta-analysis' || this.module === 'contingency' || this.module === 'segmentation' || this.module === 'process-settings' || this.module === 'capability' || this.module === 'gage-rr' || this.module === 'sampling' || this.module === 'survey-text' || this.module === 'map-charts' || this.module === 'geographic-analysis' || this.module === 'multivariable');

    const groupName = String(this.groupLabel || '').trim()
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const variableText = this.variableName && this.variableName !== 'Variable' ? this.variableName : '';
    const sampleText = this.formatHeaderN();
    const showVariableLine = !!(variableText || sampleText || this.isDemoRun());
    const topHeader = `
      <div class="statistico-header">
        <div class="header-left">
          <div class="header-module-frame">
            <div class="header-module-kicker">Module</div>
            <div class="header-module-name-row">
              <div class="header-module-name" id="headerModuleName">${moduleName}</div>
            </div>
          </div>
        </div>
        <div class="header-center">
          <div class="header-view-name" id="headerViewName">${viewTitles[this.currentView] || 'Analysis'}</div>
          <div class="header-group-label" id="headerGroupLabel"${groupName ? '' : ' hidden'}>
            <span class="header-group-kicker">By group</span>
            <span class="header-group-name" id="headerGroupName">${groupName}</span>
          </div>
          <div class="header-variable" id="headerVariableLine"${showVariableLine ? '' : ' hidden'}>
            <span id="headerVariableName">${variableText}</span>
            <span id="headerSampleSize">${sampleText}</span>
            <span class="header-demo-flag" id="headerDemoFlag"${this.isDemoRun() ? '' : ' hidden'} data-st-tip="These results use the built-in demo data, not the worksheet.">Demo</span>
          </div>
        </div>
        <div class="header-right">
          ${hideNavrow ? '' : actionButtonsHtml}
          ${questionsAnsweredHtml}
          ${headerGlobalControls}
        </div>
      </div>
    `;

    const headerHTML = `
      <div class="statistico-shell">
        ${topHeader}
        ${hideNavrow ? '' : `
        <div class="statistico-navrow">
          <div class="navrow-tabs" role="tablist" aria-label="${this.module === 'univariate' ? 'Univariate workflow views' : this.module === 'correlations' ? 'Correlations views' : 'Regression views'}" style="width:100%;">
            ${this.renderNavigation()}
          </div>
        </div>`}
      </div>
      <div id="uni-filter-active-notice"></div>
    `;
    
    // Insert into header-container if it exists, otherwise at beginning of body
    const headerContainer = document.getElementById('header-container');
    if (headerContainer) {
      headerContainer.innerHTML = headerHTML;
      // header-container is only a thin mount-point — must not grow like lf-content
      headerContainer.classList.remove('lf-content');
      headerContainer.style.flex = '0 0 auto';
    } else {
      // Remove any existing header first
      const existingShell = document.querySelector('.statistico-shell');
      if (existingShell) existingShell.remove();
      const existingHeader = document.querySelector('.statistico-header');
      if (existingHeader) existingHeader.remove();
      // Remove leftover <statistico-header> custom elements (they are empty after render)
      document.querySelectorAll('statistico-header').forEach(el => el.remove());
      const mountRoot = document.querySelector('.laptop-frame') || document.body;
      mountRoot.insertAdjacentHTML('afterbegin', headerHTML);
    }

    // Trigger subtle module-name reveal animation
    this.revealModuleName();
    this._mountModuleHelpButton();
    // Trigger view-name slide-in animation
    this.revealViewName();

    // Re-populate the row-filter notice banner now that the header DOM was
    // (re-)mounted. The banner div is part of the header template so it gets
    // wiped on every render; this ensures it stays in sync with state.
    try {
      if (typeof this.updateUniFilterChrome === 'function') {
        this.updateUniFilterChrome();
      }
    } catch (_e) {}

    try {
      this._renderUnivariateResultsTabs();
    } catch (_e) {}

    try {
      if (this.module === 'univariate' && window.UniLive && typeof UniLive.fillSplitSelect === 'function') {
        UniLive.fillSplitSelect();
      }
    } catch (_e2) {}

    // Inject website link into the footer (create footer if absent)
    (function injectSiteLink() {
      const SITE_URL = 'https://statistico.live/Statistico-Website/index.html';
      const LINK_CLASS = 'statistico-footer-site-link';

      let footer = document.querySelector('.statistico-footer');
      if (!footer) {
        footer = document.createElement('div');
        footer.className = 'statistico-footer';
        const yr = new Date().getFullYear();
        footer.appendChild(document.createTextNode(`${yr} Statistico-Interactive (TM) - All rights reserved`));
        const frame = document.querySelector('.laptop-frame') || document.body;
        frame.appendChild(footer);
      }

      // Add site link only once — use target="_blank" so WebView2 passes it to the system browser
      if (!footer.querySelector('.' + LINK_CLASS)) {
        footer.appendChild(document.createTextNode('\u00a0\u00a0'));
        const link = document.createElement('a');
        link.className = LINK_CLASS;
        link.href = SITE_URL;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.title = 'Visit the Statistico website';
        link.innerHTML = '<i class="fas fa-arrow-up-right-from-square"></i> statistico.live';
        footer.appendChild(link);
      }
    })();
    if (window.StatisticoTooltip && typeof window.StatisticoTooltip.refresh === 'function') {
      window.StatisticoTooltip.refresh();
    }
    setTimeout(() => this._injectPerViewAiButton(), 0);
    this._syncRowFilterHeader();
    this._wireQuestionsAnsweredEvents();
    this._refreshQuestionsAnsweredControl();
    this.showDemoFlag();
  },

  _normalizeQuestionKey(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/[^\w\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  },

  _getQuestionsAnsweredContent(forcedTitle = null) {
    const titleText = forcedTitle || (document.getElementById('headerViewName')?.textContent || '');
    const viewKey = this._getInsightGuideViewKey();
    const key = this._normalizeQuestionKey(viewKey);
    const titleKey = this._normalizeQuestionKey(titleText);
    const module = this.module || 'univariate';

    const byView = {
      'histogram': [
        'Is the variable roughly symmetric, skewed, or multi-peaked?',
        'Where are most observations concentrated, and how wide is the spread?',
        'Are there sparse regions, heavy tails, or unusual spikes worth investigating?',
        'Would a transformation or robust method likely improve downstream analysis?'
      ],
      'cdf': [
        'What proportion of observations falls below any chosen cutoff?',
        'At which value do we reach key thresholds (for example 50%, 80%, 95%)?',
        'How quickly does the cumulative curve rise, and where does it flatten?',
        'How can this variable be translated into probability-style statements for stakeholders?'
      ],
      'percentile': [
        'What are the concrete values at key percentiles (P25, median, P75, P90, etc.)?',
        'How can an individual score be interpreted relative to the sample?',
        'Where do natural low/typical/high bands begin and end?',
        'Which percentile cutoffs are appropriate for reporting or decision rules?'
      ],
      'boxplot': [
        'Where is the median, and how wide is the interquartile range?',
        'Is variability balanced on both sides, or is the distribution skewed?',
        'Which points are flagged as potential outliers by IQR rules?',
        'Does spread appear stable enough for methods assuming similar variance?'
      ],
      'kernel': [
        'What smooth distribution pattern emerges beyond histogram bin choices?',
        'Are there hidden sub-peaks suggesting mixed subpopulations?',
        'How do tail behaviors compare between left and right sides?',
        'Is the overall shape consistent with assumptions behind planned tests/models?'
      ],
      'by-group': [
        'How does the variable differ across groups in center, spread, and shape?',
        'Which groups look practically different before formal testing?',
        'Are outliers or skew concentrated in specific groups?',
        'Do visual patterns support the test family selected in the Results section?'
      ],
      'by-group-stats': [
        'Which groups differ in mean/median and variability?',
        'Are observed group gaps large enough to be practically meaningful?',
        'Do sample-size differences make some group summaries less stable?',
        'Which group comparisons should be prioritized in follow-up tests?'
      ],
      'by-group-boxplot': [
        'Which groups show the highest/lowest central tendency?',
        'Where is variability widest or tightest across groups?',
        'Are outliers concentrated in particular groups?',
        'Do group distribution differences suggest unequal-variance procedures?'
      ],
      'by-group-normality': [
        'Which groups satisfy normality assumptions, and which do not?',
        'Are departures mild (tail effects) or strong enough to change test choice?',
        'Is assumption failure isolated to one group or systemic across groups?',
        'Should analysis proceed with parametric, robust, or non-parametric methods?'
      ],
      'by-group-similarity': [
        'Which groups are centered at approximately the same value?',
        'Do the groups have similar variability?',
        'After removing location and scale, do the distributions have similar shapes?',
        'How similar are the groups across location, spread, and shape together?'
      ],
      'qqplot': [
        'How closely do the points follow the reference distribution that is selected now?',
        'Are departures mainly in the tails, the center, or both?',
        'Does the detrended panel bend, or sit in a cloud around zero?',
        'Does this reference look usable, or should a different distribution be tried?'
      ],
      'normality': [
        'What do formal normality tests agree on, and where do they differ?',
        'How strong is the statistical evidence against normality?',
        'Could sample size be making tiny deviations look significant?',
        'Should we keep parametric methods or switch to robust/non-parametric alternatives?'
      ],
      'outliers': [
        'Which cases are statistically unusual, and by what rule are they flagged?',
        'Are extreme values isolated errors, valid rare events, or subgroup effects?',
        'How sensitive are summary statistics/tests to these observations?',
        'What is the most defensible handling choice (keep, winsorize, transform, analyze separately)?'
      ],
      'confidence': [
        'What range of population values is plausible given this sample?',
        'How precise is the estimate, and is precision adequate for decisions?',
        'Would a larger sample materially narrow uncertainty?',
        'Does the interval imply practical importance, not just statistical significance?'
      ],
      'hypothesis': [
        'Is the observed sample evidence consistent with the null reference value?',
        'What is the effect direction and magnitude, beyond p-value alone?',
        'How does uncertainty affect confidence in the decision?',
        'Is the finding statistically significant and practically meaningful?'
      ],
      'correlation matrix': [
        'Which variable pairs are most strongly associated?',
        'Are associations positive or negative and how stable are they?',
        'Do patterns suggest multicollinearity or latent structure?'
      ],
      'partial correlations': [
        'Do associations remain after controlling for covariates?',
        'Which relationships are direct vs confounded?',
        'How much unique association remains after adjustment?'
      ],
      'correlation network': [
        'Which variables are central in the dependency structure?',
        'Are there clusters/communities of related variables?',
        'Where are the strongest links in the system?'
      ],
      'anova': [
        'Do group means differ overall?',
        'Which pairs/groups differ and by how much?',
        'Are assumptions sufficiently met for this conclusion?'
      ],
      'marginal means': [
        'What are adjusted means for each factor level?',
        'Which levels differ after controlling for other terms?',
        'Which pairwise differences remain significant after correction?'
      ],
      'diagnostics': [
        'Are model assumptions reasonably satisfied?',
        'Are influential observations driving results?',
        'Can model-based conclusions be trusted?'
      ],
      'model effects': [
        'Which fixed effects are statistically supported?',
        'How large are estimated effects and uncertainty intervals?',
        'Which terms are practically meaningful vs negligible?'
      ],
      'regression results': [
        'Which predictors explain outcome variance?',
        'What is each predictor effect direction and magnitude?',
        'How well does the model fit overall?'
      ],
      'residual diagnostics': [
        'Are residuals approximately random and unbiased?',
        'Is variance roughly constant across fitted values?',
        'Are there influential points or structure left unexplained?'
      ],
      'logistic regression': [
        'How well does the model separate classes?',
        'Which threshold balances sensitivity and specificity?',
        'Which predictors most affect event odds?'
      ],
      'logistic-power': [
        'Does my study have enough outcome events per predictor (EPV)?',
        'What sample size is needed to detect a given odds ratio with 80% power?',
        'How much power does a multivariable model have for a specific coefficient?',
        'Which planning method fits my design: EPV rule-of-thumb, single-predictor formula, or simulation?'
      ],
      'regression-power': [
        'What power did the fitted model have to detect its observed R²?',
        'How many observations are needed to reach 80/90/95% power?',
        'What is the smallest effect (f² / R²) this sample can reliably detect?',
        'How does power change as the sample grows (power curve)?'
      ],
      'anova-power': [
        'What power did the design have to detect the observed group effect?',
        'How many participants are needed per group to reach 80/90/95% power?',
        'What is the smallest effect (η² / Cohen\u2019s f) this design can reliably detect?',
        'How does power change with total N (power curve)?'
      ],
      'dependent-power': [
        'What power did the repeated-measures design have for the observed within-subject effect?',
        'How many subjects are needed to reach 80/90/95% power?',
        'What is the smallest within-subject effect this sample can reliably detect?',
        'How does the effect size (dz / η² / rank effect) translate into planning terms?'
      ],
      'independent-power': [
        'What power did the group comparison have for the observed effect?',
        'How many participants per group are needed to reach 80/90/95% power?',
        'What is the smallest group difference (Cohen\u2019s d / f) this sample can reliably detect?',
        'How does power change as group sizes grow (power curve)?'
      ],
      'mixed-model-power': [
        'What power did the mixed model have for the selected fixed effect?',
        'How many subjects (not just observations) are needed for 80/90/95% power?',
        'How do ICC and measurements per subject affect the effective sample size?',
        'Is it more efficient to add subjects or add repeated measurements?'
      ],
      'factor analysis': [
        'How many factors should stay, given Kaiser and parallel analysis?',
        'Which items define each factor, and which cross-load or have low communality?',
        'Do the factors correlate enough to keep an oblique rotation?',
        'Which cases sit outside the 95% score ellipse?'
      ],
      'principal component analysis': [
        'How many components capture most variance?',
        'Which variables drive each component?',
        'Can dimensionality be reduced with minimal information loss?'
      ],
      'cluster analysis': [
        'How many meaningful clusters are present?',
        'How distinct and compact are discovered clusters?',
        'Which variables differentiate clusters most strongly?'
      ],
      'multivariable-quadrant': [
        'Which cases sit in high-X / high-Y versus the other three quadrants?',
        'How does bubble size change across the plane?',
        'Do color groups cluster in particular quadrants?',
        'Are the divider lines placing cases where you expect?'
      ],
      'multivariable-bubble': [
        'How do X and Y relate visually across the plotted cases?',
        'Which points are largest, and does size track position?',
        'Do color groups separate, overlap, or mix across the plane?',
        'Are there outliers on any mapped dimension (position, size, or color)?'
      ],
      'multivariable-true3d': [
        'How does Z separate points that look similar in the X–Y plane?',
        'Which combinations of X, Y, and Z stand out?',
        'Does rotating the view reveal hidden clusters or alignments?',
        'Is bubble size still adding a readable fourth dimension?'
      ],
      'multivariable-radar': [
        'Which profiles sit high or low on each dimension?',
        'Where do the profiles agree, and where do they separate?',
        'Does a shared scale or a normalized score change the comparison?',
        'Are any profiles excluded because a value is missing or outside the bounds?'
      ],
      'multivariable-violin': [
        'How do the group distributions differ in centre and spread?',
        'Which groups are wide, narrow, or split into more than one pile?',
        'Where does the median sit relative to the bulk of each group?',
        'Which groups show the observations instead of a density curve?'
      ],
      'quadrant chart': [
        'Which cases sit in high-X / high-Y versus the other three quadrants?',
        'How does bubble size change across the plane?',
        'Do color groups cluster in particular quadrants?',
        'Are the divider lines placing cases where you expect?'
      ],
      'bubble chart': [
        'How do X and Y relate visually across the plotted cases?',
        'Which points are largest, and does size track position?',
        'Do color groups separate, overlap, or mix across the plane?',
        'Are there outliers on any mapped dimension (position, size, or color)?'
      ],
      'radar chart': [
        'Which profiles sit high or low on each dimension?',
        'Where do the profiles agree, and where do they separate?',
        'Does a shared scale or a normalized score change the comparison?',
        'Are any profiles excluded because a value is missing or outside the bounds?'
      ],
      'violin chart': [
        'How do the group distributions differ in centre and spread?',
        'Which groups are wide, narrow, or split into more than one pile?',
        'Where does the median sit relative to the bulk of each group?',
        'Which groups show the observations instead of a density curve?'
      ],
      '3d scatter': [
        'How does Z separate points that look similar in the X–Y plane?',
        'Which combinations of X, Y, and Z stand out?',
        'Does rotating the view reveal hidden clusters or alignments?',
        'Is bubble size still adding a readable fourth dimension?'
      ]
    };

    const byModule = {
      'univariate': [
        'What does this variable look like in terms of center, spread, and shape?',
        'Which assumptions seem acceptable, and which require caution?',
        'Which observations or regions are atypical and potentially influential?',
        'What clear, stakeholder-ready takeaway should this specific view support?'
      ],
      'correlations': [
        'Which variables are associated and in what direction?',
        'Which relationships remain after controls or subgrouping?',
        'Which associations are strongest and actionable?'
      ],
      'regression': [
        'Which predictors materially explain the outcome?',
        'How reliable and stable are coefficient estimates?',
        'Is model fit adequate for inference or prediction?'
      ],
      'independent': [
        'Do groups differ on the outcome?',
        'How large are those differences in practical terms?',
        'Which comparisons remain significant after correction?'
      ],
      'dependent': [
        'Do repeated/paired measurements change over conditions or time?',
        'Where are the largest within-subject differences?',
        'Are assumptions acceptable for repeated-measures conclusions?'
      ],
      'anova': [
        'Is there an overall group effect?',
        'Which groups/levels drive the effect?',
        'How robust is the conclusion under assumption checks?'
      ],
      'mixed-model': [
        'Which fixed effects are supported after accounting for hierarchy?',
        'How much variance is attributable to random structure (ICC)?',
        'Which adjusted means/contrasts are substantively important?'
      ],
      'logistic': [
        'How well does the model classify outcomes?',
        'Which predictors most affect event probability?',
        'What operating threshold is most appropriate?'
      ],
      'factor': [
        'Is the variable set suitable, and did dropping a weak item help?',
        'What do the retained factors mean under the current rotation?',
        'Are the scales reliable after pruning?',
        'Which cases are outliers on the factor-score map?'
      ],
      'reliability': [
        'How internally consistent are the selected items?',
        'Which items weaken or reverse the scale?',
        'Is a single dominant dimension plausible?'
      ],
      'pca': [
        'How many components summarize most variance?',
        'Which loadings define each component?',
        'Is reduced-dimensional representation adequate?'
      ],
      'cluster': [
        'Are natural subgroups present in the data?',
        'How separated are clusters?',
        'Which features characterize each cluster?'
      ],
      'multivariable': [
        'What does the open chart show for this sample?',
        'Which profiles, groups, or cases stand out on the current chart?',
        'What can this picture describe, and what does it leave untested?'
      ],
      'power': [
        'Is planned sample size sufficient for target power/precision?',
        'How sensitive are conclusions to effect-size assumptions?',
        'What design changes most improve power efficiency?'
      ]
    };

    const keys = [key, titleKey].filter(Boolean);
    for (const k of keys) {
      if (byView[k]) return byView[k];
    }
    return byModule[module] || [];
  },

  _renderQuestionsAnsweredControl() {
    // Header chip removed — questions list lives in the AI Explain overlay only.
    return '';
  },

  _refreshQuestionsAnsweredControl(forcedTitle = null) {
    const wrap = document.getElementById('headerQaWrap');
    const list = document.getElementById('headerQaList');
    if (!wrap || !list) return;
    const items = this._getQuestionsAnsweredContent(forcedTitle);
    if (!items.length) {
      wrap.style.display = 'none';
      return;
    }
    wrap.style.display = '';
    list.innerHTML = items.map((q) => `<li>${q}</li>`).join('');
  },

  _toggleQuestionsAnsweredPanel(evt) {
    if (evt) {
      evt.preventDefault();
      evt.stopPropagation();
    }
    const panel = document.getElementById('headerQaPanel');
    const btn = document.getElementById('headerQaBtn');
    if (!panel || !btn) return;
    const open = !panel.classList.contains('show');
    panel.classList.toggle('show', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  },

  _wireQuestionsAnsweredEvents() {
    if (this._qaOutsideBound) return;
    this._qaOutsideBound = true;
    document.addEventListener('click', (e) => {
      const wrap = document.getElementById('headerQaWrap');
      const panel = document.getElementById('headerQaPanel');
      const btn = document.getElementById('headerQaBtn');
      if (!wrap || !panel || !btn) return;
      if (wrap.contains(e.target)) return;
      panel.classList.remove('show');
      btn.setAttribute('aria-expanded', 'false');
    });
  },

  _syncRowFilterHeader() {
    if (this._isHeaderRowFilterSuppressed()) {
      this.updateUniFilterChrome();
      return;
    }
    this._injectUniFilterAssets();
    this.updateUniFilterChrome();
    // _injectUniFilterAssets loads UniRowFilter / Filter API asynchronously
    // and runs _initUniRowFilterFromStorage on script onload. The first
    // updateUniFilterChrome above can fire before any of that has finished,
    // leaving the banner empty even though the persisted state says a row
    // filter is active. Schedule a couple of follow-up refreshes so the
    // banner picks up the live UniRowFilter meta once it lands.
    if (typeof requestAnimationFrame === 'function') {
      try { requestAnimationFrame(() => { try { this.updateUniFilterChrome(); } catch (_e) {} }); } catch (_e) {}
    }
    try { setTimeout(() => { try { this.updateUniFilterChrome(); } catch (_e) {} }, 80); } catch (_e) {}
    try { setTimeout(() => { try { this.updateUniFilterChrome(); } catch (_e) {} }, 320); } catch (_e) {}
    try { setTimeout(() => { try { this.updateUniFilterChrome(); } catch (_e) {} }, 900); } catch (_e) {}
  },

  _syncUniFilterHeader() {
    this._syncRowFilterHeader();
  },
  
  /**
   * Trigger the module-name reveal animation (re-triggereable)
   */
  revealModuleName() {
    const el = document.getElementById('headerModuleName');
    if (!el) return;
    el.classList.remove('is-revealing');
    void el.offsetWidth; // force reflow to restart the animation
    el.classList.add('is-revealing');
  },

  /**
   * Trigger the view-name slide-from-left animation (re-triggereable)
   */
  revealViewName() {
    const el = document.getElementById('headerViewName');
    if (!el) return;
    el.classList.remove('is-sliding-in');
    void el.offsetWidth; // force reflow
    el.classList.add('is-sliding-in');
  },

  /**
   * Build navigation entries for current module
   */
  getNavigationItems() {
    const univariateViews = [
      { id: 'group-core', label: 'Core Descriptive', file: null, isGroup: true },
      { id: 'histogram', label: 'Histogram', file: 'univariate/histogram-standalone-v2.html' },
      { id: 'cdf', label: 'CDF', file: 'univariate/cumulative-distribution.html' },
      { id: 'percentile', label: 'Percentiles', file: 'univariate/percentile-standalone.html' },
      { id: 'boxplot', label: 'Outliers impact', file: 'univariate/boxplot-standalone.html' },
      { id: 'kernel', label: 'Kernel', file: 'univariate/kernel-standalone.html' },
      { id: 'separator-core-by-group', label: '---', file: null, isSeparator: true },
      { id: 'group-by-group', label: 'GROUP COMPARISON', file: null, isGroup: true },
      { id: 'by-group', label: 'By Group', file: 'univariate/by-group.html' },
      { id: 'separator-by-group-advanced', label: '---', file: null, isSeparator: true },
      { id: 'group-advanced', label: 'Advanced Diagnostics', file: null, isGroup: true },
      { id: 'outliers', label: 'Outliers', file: 'univariate/outliers-standalone.html' },
      { id: 'normality', label: 'Tests', file: 'univariate/normality-standalone.html' },
      { id: 'qqplot', label: 'PP/QQ', file: 'univariate/qqplot-standalone.html' },
      { id: 'confidence', label: 'Confidence Intervals', file: 'univariate/confidence-standalone.html' },
      { id: 'hypothesis', label: 'One-Sample Test', file: 'univariate/hypothesis-standalone.html' }
    ];

    const correlationViews = [
      { id: 'correlation-matrix', label: 'Correlation Matrix', file: 'correlations/correlation-matrix-v2.html' },
      { id: 'correlation-network', label: 'Correlation Network', file: 'correlations/correlation-network.html' },
      { id: 'partial-correlations', label: 'Partial Correlations', file: 'correlations/correlation-partial.html' },
      { id: 'descriptive-stats', label: 'Descriptive Statistics', file: 'correlations/descriptive-stats.html' },
      { id: 'correlation-by-group', label: 'By Group', file: 'correlations/by-group.html' }
    ];

    const regressionViews = [
      { id: 'regression-results',   label: 'Regression Results',   file: 'regression/regression-coefficients.html' },
      { id: 'regression-residuals', label: 'Residual Diagnostics', file: 'regression/regression-residuals.html' },
      { id: 'regression-by-group',  label: 'By Group',  file: 'regression/regression-by-group.html' }
    ];

    const independentViews = [
      { id: 'independent-results',       label: '2 Groups',   file: 'independent/independent-results.html' },
      { id: 'independent-results-kplus', label: 'K+ Groups',  file: 'independent/independent-results-kplus.html' }
    ];
    
    return this.module === 'correlations' ? correlationViews :
           this.module === 'regression'   ? regressionViews  :
           this.module === 'independent'  ? independentViews : univariateViews;
  },

  /**
   * Render right-side navigation.
   * Univariate uses tab navigation, correlations keeps dropdown behavior.
   */
  renderNavigation() {
    if (this.module === 'univariate') {
      const views = this.getNavigationItems();
      const coreTabs = [];
      const byGroupTabs = [];
      const advancedTabs = [];
      let bucket = 'core';
      views.forEach((view) => {
        if (view.isSeparator) {
          if (view.id === 'separator-core-by-group') bucket = 'byGroup';
          else if (view.id === 'separator-by-group-advanced') bucket = 'advanced';
          return;
        }
        if (view.isGroup) return;
        if (bucket === 'core') coreTabs.push(view);
        else if (bucket === 'byGroup') byGroupTabs.push(view);
        else advancedTabs.push(view);
      });

      const renderTabButton = (view) => {
        const isDisabled = !view.file;
        const isActive = view.id === this.currentView;
        return `
          <button class="header-tab ${isActive ? 'active' : ''} ${isDisabled ? 'disabled' : ''}"
                  role="tab"
                  aria-selected="${isActive ? 'true' : 'false'}"
                  ${isDisabled ? 'disabled' : ''}
                  ${!isDisabled ? `onclick="StatisticoHeader.navigateTo('${view.file}')"` : ''}>
            ${view.label}
          </button>
        `;
      };

      return `
        <div class="header-tabs-stack">
          <div class="header-tabs-row">
            <span class="header-tab-group header-tab-group--core">Core Descriptive</span>
            <div class="header-tab-row-tabs" role="tablist" aria-label="Core descriptive views">
              ${coreTabs.map(renderTabButton).join('')}
            </div>
          </div>
          <div class="header-tabs-row">
            <span class="header-tab-group header-tab-group--by-group">GROUP COMPARISON</span>
            <div class="header-tab-row-tabs" role="tablist" aria-label="Grouped analysis views">
              ${byGroupTabs.map(renderTabButton).join('')}
            </div>
          </div>
          <div class="header-tabs-row">
            <span class="header-tab-group header-tab-group--advanced">Advanced Diagnostics</span>
            <div class="header-tab-row-tabs" role="tablist" aria-label="Advanced diagnostic views">
              ${advancedTabs.map(renderTabButton).join('')}
            </div>
          </div>
        </div>
      `;
    }

    // Correlations & Regression modules — render as a single row of tabs
    const views = this.getNavigationItems();
    const renderTabButton = (view) => {
      if (view.id === 'separator' || view.isSeparator) return '';
      const isDisabled = !view.file || view.isDisabled;
      const isActive = view.id === this.currentView;
      return `
        <button class="header-tab ${isActive ? 'active' : ''} ${isDisabled ? 'disabled' : ''}"
                role="tab"
                aria-selected="${isActive ? 'true' : 'false'}"
                ${isDisabled ? 'disabled' : ''}
                ${!isDisabled ? `onclick="StatisticoHeader.navigateTo('${view.file}')"` : ''}>
          ${view.label}${isDisabled ? ' <span style="opacity:0.5;font-size:10px;">(Soon)</span>' : ''}
        </button>
      `;
    };

    return `
      <div class="header-tab-row-tabs" role="tablist" aria-label="Correlations views">
        ${views.map(renderTabButton).join('')}
      </div>
    `;
  },

  _isSharedSidebarModule() {
    return ['univariate', 'correlations', 'independent', 'dependent', 'logistic', 'factor', 'pca', 'reliability', 'anova', 'power', 'regression', 'contingency', 'segmentation', 'process-settings', 'capability', 'gage-rr'].includes(this.module);
  },

  _sidebarGroupKey(title) {
    return String(title || 'group').trim().toLowerCase().replace(/\s+/g, '-');
  },

  _isSidebarGroupDefaultOpen() {
    return true;
  },

  _bindCollapsibleSidebarGroups(nav) {
    nav = nav || document.getElementById('sidebarNav');
    if (!nav) return;
    const groups = nav.querySelectorAll('.sb-body .sb-group');
    groups.forEach((group) => {
      const kids = Array.from(group.children);
      let rail = kids.find((c) => c.classList && c.classList.contains('sb-items-rail'));
      if (!rail) {
        rail = document.createElement('div');
        rail.className = 'sb-items-rail';
        kids.forEach((child) => {
          if (child.classList && (child.classList.contains('sb-group-title') || child.classList.contains('sb-group-toggle'))) return;
          rail.appendChild(child);
        });
        group.appendChild(rail);
      }
      group.classList.add('is-open');
      rail.removeAttribute('hidden');
      group.querySelectorAll('.sb-collapse-chevron').forEach((el) => el.remove());
      const toggle = group.querySelector('.sb-group-toggle');
      if (toggle) {
        toggle.removeAttribute('aria-expanded');
        toggle.setAttribute('tabindex', '-1');
      }
    });
  },

  _isSidebarItemActive(item) {
    if (item.active === true) return true;
    if (item.view && item.view === this.currentView) return true;
    if (Array.isArray(item.viewIn) && item.viewIn.includes(this.currentView)) return true;
    if (Array.isArray(item.facets) && item.facets.some((f) => f.view === this.currentView)) return true;
    if (item.file && this._sidebarFileIsCurrent(item.file)) return true;
    if (item.iconTone === 'group' && /by-group/i.test(String(this.currentView || ''))) return true;
    return false;
  },

  _sidebarFileIsCurrent(file) {
    if (!file || typeof location === 'undefined') return false;
    const target = String(file).replace(/\\/g, '/').split('/').pop().split('?')[0];
    const current = String(location.pathname || '').replace(/\\/g, '/').split('/').pop();
    return !!target && target === current;
  },

  _getSidebarItemDescription(item) {
    if (!item) return '';
    if (item.description) return item.description;

    const key = String(item.tab || item.view || item.label || item.id || '').toLowerCase();
    const descriptions = {
      explore: 'Summary stats, histograms, and group profiles.',
      assumptions: 'Check trust assumptions and warnings.',
      results: 'Review ANOVA, Welch, and Kruskal-Wallis.',
      posthoc: 'Pairwise contrasts after a significant omnibus test.',
      effects: 'Magnitude of the group difference.',
      power: 'Observed power and sample-size planning.',
      report: 'APA-style narrative and export.',
      predictions: 'Score cases and inspect predicted risk.',
      diagnostics: 'Inspect fit, residuals, and warnings.',
      roc: 'Evaluate classification performance.',
      descriptives: 'Summarize variables before modeling.',
      ai: 'Get a concise AI interpretation.',
      suitability: 'Check whether factor analysis is appropriate.',
      extraction: 'Choose factors and extraction details.',
      rotation: 'Apply rotation and interpret the loading pattern.',
      scores: 'Inspect computed factor scores.',
      'factor scores': 'Distribution, map, and export of case-level factor scores.',
      viewdata: 'Open the analysis data table.',
      summary: 'See the main analysis snapshot.',
      components: 'Review retained components.',
      interpretation: 'Rotation, loadings, and contributions.',
      loadings: 'Inspect variable contributions.',
      biplot: 'Map scores and loadings together.',
      scoreplot: 'Visualize cases in component space.',
      contribution: 'Rank variable influence.',
      outliers: 'Flag unusual observations.',
      overview: 'Start with the analysis summary.',
      inference: 'Review ANOVA, Welch, and Kruskal-Wallis.',
      comparisons: 'Inspect pairwise contrasts.',
      visuals: 'Explore charts and patterns.',
      patterns: 'Compare group descriptives visually.',
      details: 'Descriptives, raw data, and technical rows.',
      'correlation-matrix': 'Scan pairwise relationships.',
      'correlation-network': 'View relationship structure.',
      'taylor-diagram': 'Compare agreement with a reference.',
      'partial-correlations': 'Control variables and compare residual links.',
      reliability: 'Evaluate internal consistency.',
      'descriptive-stats': 'Summarize variables and distributions.',
      'correlation-by-group': 'Compare results across categories, segments, or conditions to reveal differences, consistency, and patterns hidden by the overall analysis.',
      'correlation-by-group-similarity': 'See how closely groups resemble one another in correlation pattern, strength and sign.',
      'regression-by-group': 'Compare coefficients and residual normality across group levels.',
      'regression-by-group-coefficients': 'Compare coefficients and residual normality across group levels.',
      'regression-by-group-similarity': 'See how closely groups resemble one another in coefficient pattern, strength and sign.',
      histogram: 'Frequency view of the distribution.',
      boxplot: 'Quartiles, whiskers, and outliers.',
      cdf: 'Empirical cumulative distribution.',
      percentile: 'Percentile cut points.',
      kernel: 'Smoothed density estimate.',
      'by-group': 'Compare results across categories, segments, or conditions to reveal differences, consistency, and patterns hidden by the overall analysis.',
      'outlier-impact': 'See how excluding flagged cases moves the mean, spread, and range.',
      normality: 'Shapiro-Wilk, Anderson-Darling, and friends.',
      qqplot: 'PP and QQ probability plots.',
      hypothesis: 'One-sample mean / median test.',
      confidence: 'Interval estimates for mean / median.',
      sbmeans: 'Power for mean comparisons.',
      sbanova: 'Power for ANOVA tests.',
      sbcorr: 'Power for correlations.',
      sbprop: 'Power for proportions.',
      sbreg: 'Power for regression models.',
      sbmodepower: 'Compute achieved or planned power.',
      sbmoden: 'Find sample size for target power.'
    };

    return descriptions[key] || 'Open this analysis section.';
  },

  _byGroupNavCopy() {
    const std = globalThis.StatisticoByGroup;
    return {
      section: (std && std.SIDEBAR_SECTION) || 'GROUP COMPARISON',
      label: (std && std.SIDEBAR_LABEL) || 'By Group',
      description: (std && std.SIDEBAR_DESCRIPTION)
        || 'Compare results across categories, segments, or conditions to reveal differences, consistency, and patterns hidden by the overall analysis.',
      icon: (std && std.SIDEBAR_ICON) || 'fa-layer-group'
    };
  },

  _byGroupNavItem(opts) {
    const copy = this._byGroupNavCopy();
    return Object.assign({
      icon: copy.icon,
      iconTone: 'group',
      label: copy.label,
      description: copy.description
    }, opts || {});
  },

  _byGroupPinnedNav(item) {
    const copy = this._byGroupNavCopy();
    return {
      title: copy.section,
      items: [this._byGroupNavItem(item)]
    };
  },

  _getSharedSidebarConfig() {
    if (this.module === 'univariate') {
      return {
        logoIcon: 'fa-chart-bar',
        logoSub: 'Univariate',
        menuTitle: 'Menu',
        groups: [
          {
            title: 'Core descriptive',
            items: [
              {
                type: 'navigate',
                view: 'distribution',
                icon: 'fa-chart-area',
                label: 'Distribution',
                description: 'Histogram, CDF, percentiles, and the box plot.',
                facets: [
                  { view: 'histogram',  file: 'univariate/histogram-standalone-v2.html', label: 'Histogram' },
                  { view: 'cdf',        file: 'univariate/cumulative-distribution.html', label: 'CDF' },
                  { view: 'percentile', file: 'univariate/percentile-standalone.html',   label: 'Percentiles' },
                  { view: 'box-chart', file: 'univariate/boxplot-standalone.html?classic=1', label: 'Summary & location' }
                ]
              },
              {
                type: 'navigate',
                view: 'boxplot',
                icon: 'fa-chart-gantt',
                label: 'Outliers impact',
                description: 'Flagged points by several methods, and how those cases move the summary.',
                facets: [
                  { view: 'boxplot', file: 'univariate/boxplot-standalone.html', label: 'Outliers' },
                  { view: 'outlier-impact', file: 'univariate/outlier-impact.html', label: 'Impact' }
                ]
              },
              { type: 'navigate', view: 'kernel',  file: 'univariate/kernel-standalone.html',  icon: 'fa-bezier-curve', label: 'Kernel', description: 'Smoothed density estimate.' }
            ]
          },
          {
            title: 'Advanced diagnostics',
            defaultOpen: true,
            items: [
              {
                type: 'navigate',
                view: 'normality-group',
                icon: 'fa-wave-square',
                label: 'Normality',
                description: 'Formal tests, probability plots, and power transformations.',
                facets: [
                  { view: 'normality', file: 'univariate/normality-standalone.html', label: 'Tests' },
                  { view: 'qqplot',    file: 'univariate/qqplot-standalone.html',    label: 'PP / QQ' },
                  { view: 'transformations', file: 'univariate/transformations.html', label: 'Transformations' }
                ]
              },
              { type: 'navigate', view: 'confidence', file: 'univariate/confidence-standalone.html', icon: 'fa-ruler-horizontal', label: 'Confidence intervals', description: 'Interval estimates for mean or median.' },
              { type: 'navigate', view: 'hypothesis', file: 'univariate/hypothesis-standalone.html', icon: 'fa-flask',             label: 'One-sample test', description: 'Test against a reference value.' }
            ]
          }
        ],
        pinnedNav: this._byGroupPinnedNav({
          type: 'navigate',
          view: 'by-group',
          file: 'univariate/by-group.html'
        })
      };
    }

    if (this.module === 'correlations') {
      return {
        logoIcon: 'fa-chart-scatter',
        logoSub: 'Correlations',
        menuTitle: 'Menu',
        groups: [
          {
            title: 'Analysis Views',
            items: [
              { type: 'navigate', viewIn: ['correlation-matrix'], file: 'correlations/correlation-matrix-v2.html', icon: 'fa-table-cells', label: 'Pairwise Matrix', description: 'All r-values, p-values, and scatterplots side by side.' },
              { type: 'navigate', viewIn: ['correlation-network'], file: 'correlations/correlation-network.html', icon: 'fa-circle-nodes', label: 'Network Graph', description: 'Strong correlations as a graph: spot clusters and isolates.' },
              { type: 'navigate', viewIn: ['partial-correlations'], file: 'correlations/correlation-partial.html', icon: 'fa-filter', label: 'Partial r', description: 'Net relationships after holding selected covariates fixed.' }
            ]
          },
          {
            title: 'Descriptives',
            items: [
              { type: 'navigate', viewIn: ['descriptive-stats'], file: 'correlations/descriptive-stats.html', icon: 'fa-list-ol', label: 'Descriptives', description: 'Per-variable mean, SD, skew, and missingness.' }
            ]
          }
        ],
        pinnedNav: this._byGroupPinnedNav({
          type: 'navigate',
          view: 'correlation-by-group',
          viewIn: ['correlation-by-group', 'correlation-by-group-similarity'],
          file: 'correlations/by-group.html'
        })
      };
    }

    if (this.module === 'segmentation') {
      const changeOn = !!(globalThis.__segmentationChangeEnabled);
      const activeTab = globalThis.__segmentationActiveTab || 'overview';
      const split = globalThis.__segmentationProduct === 'split';
      const items = [
        { type: 'tab', tab: 'overview', icon: 'fa-border-all', label: 'Overview', description: 'Four-quadrant loyalty matrix.', active: activeTab === 'overview' },
        { type: 'tab', tab: 'groups', icon: 'fa-chart-column', label: 'Group Comparison', description: '100% stacked segment mix by group.', active: activeTab === 'groups' },
        { type: 'tab', tab: 'change', icon: 'fa-arrow-right-arrow-left', label: 'Change', description: changeOn ? 'Current versus previous time period.' : 'Available when a previous time period is selected.', active: activeTab === 'change' }
      ];
      return {
        logoIcon: split ? 'fa-chart-simple' : 'fa-border-all',
        logoSub: split ? 'Split Index' : 'Loyalty',
        menuTitle: 'Menu',
        groups: split ? [] : [{ title: 'View', items: items }]
      };
    }

    if (this.module === 'contingency') {
      const onByGroup = this.currentView === 'contingency-by-group';
      const activeTab = globalThis.__contingencyActiveTab || 'analysis';
      const resultsFile = 'contingency/contingency-results.html';
      const resultItem = (tab, icon, label, description) => {
        if (onByGroup) {
          return {
            type: 'navigate',
            file: resultsFile + '?tab=' + encodeURIComponent(tab),
            icon,
            label,
            description
          };
        }
        return {
          type: 'tab',
          tab,
          icon,
          label,
          description,
          active: activeTab === tab
        };
      };
      const resultItems = [
        resultItem('analysis', 'fa-table', 'Analysis', 'Counts, percentages, tests, and association.'),
        resultItem('diagnostics', 'fa-stethoscope', 'Diagnostics & Visualization', 'Residual map, expected-count checks, and charts.'),
        resultItem('descriptives', 'fa-chart-column', 'Descriptives', 'Counts, row %, column %, and cell profile.')
      ];
      if (globalThis.__contingencyIs2x2) {
        resultItems.push(resultItem('twobytwo', 'fa-border-all', '2×2 Measures', 'Odds ratio, risk ratio, RD.'));
      }
      return {
        logoIcon: 'fa-table-cells-large',
        logoSub: 'Frequencies',
        menuTitle: 'Menu',
        groups: [
          {
            title: 'Results',
            items: resultItems
          }
        ],
        pinnedNav: this._byGroupPinnedNav({
          type: 'navigate',
          view: 'contingency-by-group',
          viewIn: ['contingency-by-group', 'contingency-by-group-similarity'],
          file: 'contingency/by-group.html'
        })
      };
    }

    if (this.module === 'independent') {
      const analysisItems = [
        { type: 'tab', tab: 'results', icon: 'fa-square-poll-vertical', label: 'Test Results', active: true },
        { type: 'tab', tab: 'assumptions', icon: 'fa-shield-halved', label: 'Assumptions' },
      ];
      if (this.currentView === 'independent-results-kplus') {
        analysisItems.push({ type: 'tab', tab: 'posthoc', icon: 'fa-table-cells', label: 'Pairwise Comparisons' });
      }
      analysisItems.push(
        { type: 'tab', tab: 'effects', icon: 'fa-wave-square', label: 'Effect Sizes' },
        { type: 'tab', tab: 'power', icon: 'fa-bolt', label: 'Power Analysis' }
      );
      return {
        logoIcon: 'fa-equals',
        logoSub: 'Independent',
        menuTitle: 'Menu',
        groups: [
          {
            title: 'Analysis',
            items: analysisItems
          },
          {
            title: 'Tools',
            items: [
              { type: 'tab', tab: 'explore', icon: 'fa-chart-column', label: 'Descriptives' }
            ]
          }
        ]
      };
    }

    if (this.module === 'regression') {
      if (globalThis.__regPublicPreset === 'retail') {
        return {
          logoIcon: 'fa-chart-line',
          logoSub: 'Regression',
          menuTitle: 'Menu',
          groups: [
            {
              title: 'Walkthrough',
              items: [
                { type: 'tab', tab: 'results-overview', navTab: 'model-results', id: 'modelResultsNavBtn', icon: 'fa-square-poll-vertical', label: 'Model Results', description: 'Coefficients, contribution, and the equation', active: true },
                { type: 'tab', tab: 'diag-influence', navTab: 'diagnostics', icon: 'fa-triangle-exclamation', label: 'Influence', description: "Cook's distance and one-store comparisons" },
                { type: 'tab', tab: 'pred-scenario', navTab: 'predictions', icon: 'fa-crosshairs', label: 'Predictions', description: 'Scenario engine and response surface' },
                { type: 'tab', tab: 'transformations', navTab: 'transformations', icon: 'fa-right-left', label: 'Transformations', description: 'Compare predictor or outcome transformations' }
              ]
            }
          ]
        };
      }
      const onByGroup = this.currentView === 'regression-by-group';
      const resultsFile = 'regression/regression-coefficients.html';
      const resultItem = (tab, opts) => {
        const item = {
          id: opts.id,
          icon: opts.icon,
          label: opts.label,
          description: opts.description
        };
        if (onByGroup) {
          item.type = 'navigate';
          item.file = resultsFile + '?regTab=' + encodeURIComponent(tab);
          return item;
        }
        item.type = 'tab';
        item.tab = tab;
        if (opts.navTab) item.navTab = opts.navTab;
        if (opts.active) item.active = true;
        return item;
      };
      return {
        logoIcon: 'fa-chart-line',
        logoSub: 'Regression',
        menuTitle: 'Menu',
        groups: [
          {
            title: 'Model',
            items: [
              resultItem('results-overview', { navTab: 'model-results', id: 'modelResultsNavBtn', icon: 'fa-square-poll-vertical', label: 'Model Results', description: 'Overview & technical specification', active: true }),
              resultItem('ix-summary', { navTab: 'interactions', id: 'interactionsNavBtn', icon: 'fa-arrows-split-up-and-left', label: 'Interactions', description: 'Moderation, plots & tests' }),
              resultItem('pred-overview', { navTab: 'predictions', icon: 'fa-crosshairs', label: 'Predictions', description: 'Fit, what-if & intervals' }),
              resultItem('viz-partial', { navTab: 'visualization', icon: 'fa-chart-line', label: 'Visualization', description: 'Predictor effects & adjusted relationships' }),
              resultItem('transformations', { navTab: 'transformations', icon: 'fa-right-left', label: 'Transformations', description: 'Compare predictor or outcome transformations' }),
              resultItem('diag-overview', { navTab: 'diagnostics', icon: 'fa-stethoscope', label: 'Diagnostics', description: 'Assumptions & residuals' }),
              resultItem('power', { navTab: 'power', id: 'regPowerNavBtn', icon: 'fa-bolt', label: 'Power & Sample Size', description: 'Required N, achieved power & detectable R²' })
            ]
          },
          {
            title: 'Descriptives',
            items: [
              resultItem('correlations', { icon: 'fa-diagram-project', label: 'Correlations', description: 'Pairwise r among variables' }),
              resultItem('descriptive', { icon: 'fa-chart-column', label: 'Descriptives', description: 'Mean, SD, skew & missingness' })
            ]
          }
        ],
        pinnedNav: this._byGroupPinnedNav({
          type: 'navigate',
          view: 'regression-by-group',
          file: 'regression/regression-by-group.html'
        })
      };
    }

    if (this.module === 'process-settings') {
      const fitted = !!globalThis.__psFitted;
      const active = globalThis.__psView || 'setup';
      const resultItem = (view, icon, label, description) => ({
        type: 'js',
        onclick: "switchProcessSettingsView('" + view + "')",
        icon: icon,
        label: label,
        description: fitted ? description : 'Available after the model is fit.',
        active: fitted && active === view
      });
      return {
        logoIcon: 'fa-sliders',
        logoSub: 'Process Settings',
        menuTitle: 'Menu',
        groups: [
          {
            title: 'Results',
            items: [
              resultItem('overview', 'fa-chart-pie', 'Process Results', 'Contribution, coefficients, and fit statistics. Technical holds the specification and ANOVA.'),
              resultItem('effects', 'fa-arrows-split-up-and-left', 'Effects & Interactions', 'Coefficients and interaction profiles.'),
              resultItem('diagnostics', 'fa-stethoscope', 'Diagnostics', 'Observed versus fitted and residual checks.'),
              resultItem('scatters', 'fa-chart-scatter', 'Predictor Scatters', 'Response versus one predictor, with a fit toggle and chart options.'),
              resultItem('profiler', 'fa-sliders', 'Prediction Profiler', 'Move a setting and read the predicted response.'),
              resultItem('compare', 'fa-table-columns', 'Compare Settings', 'Current recipe and candidate on one scale.')
            ]
          }
        ],
        pinnedNav: {
          title: 'Setup',
          items: [
            {
              type: 'js',
              onclick: "switchProcessSettingsView('setup')",
              icon: 'fa-pen-to-square',
              label: fitted ? 'Edit input' : 'Input & Setup',
              description: fitted ? 'Change the data, model, or specifications.' : 'Data, model, specifications, and operating ranges.',
              active: active === 'setup'
            }
          ]
        }
      };
    }

    if (this.module === 'gage-rr') {
      const fitted = !!globalThis.__gageFitted;
      const active = globalThis.__gageView || 'setup';
      const resultItem = (viewName, icon, label, description) => ({
        type: 'js',
        onclick: "switchGageView('" + viewName + "')",
        view: 'gage-' + viewName,
        tab: viewName,
        icon: icon,
        label: label,
        description: viewName === 'setup' || fitted ? description : 'Available after the study is fit.',
        active: active === viewName
      });
      return {
        logoIcon: 'fa-ruler-combined',
        logoSub: 'Gage R&R',
        menuTitle: 'Menu',
        groups: [
          {
            title: 'Gage R&R',
            items: [
              resultItem('overview', 'fa-chart-pie', 'Overview', 'Total Gage R&R, distinct categories, and the variance components.'),
              resultItem('diagnostics', 'fa-chart-line', 'Diagnostics', 'R chart, X̄ chart, and the part-by-operator means.'),
              resultItem('anova', 'fa-table', 'ANOVA', 'Full model, pooling decision, and the report.')
            ]
          }
        ],
        pinnedNav: {
          title: 'Setup',
          items: [
            resultItem('setup', 'fa-pen-to-square', fitted ? 'Edit input' : 'Input & Setup', 'Part, operator, measurement, and optional specification limits.')
          ]
        }
      };
    }

    if (this.module === 'capability') {
      const fitted = !!globalThis.__capFitted;
      const active = globalThis.__capView || 'setup';
      const resultItem = (viewName, tab, icon, label, description) => ({
        type: 'js',
        onclick: "switchCapabilityView('" + viewName + "')",
        view: 'cap-' + viewName,
        tab: tab,
        icon: icon,
        label: label,
        description: fitted || viewName === 'setup' ? description : 'Available after the measurement is analyzed.',
        active: active === viewName
      });
      return {
        logoIcon: 'fa-gauge-high',
        logoSub: 'Capability',
        menuTitle: 'Menu',
        groups: [
          {
            title: 'Capability',
            items: (fitted ? [] : [
              resultItem('setup', 'setup', 'fa-pen-to-square', 'Input & Setup', 'Choose the measurement and set the specification limits.')
            ]).concat([
              resultItem('results', 'results', 'fa-gauge-high', 'Current Capability', 'Assess the observed process against its current specifications.'),
              resultItem('reach', 'reach', 'fa-bullseye', 'Reach a Goal', 'Calculate the process changes needed to reach a capability goal.'),
              resultItem('process', 'process', 'fa-sliders', 'Process What-If', 'Explore how changes in the mean and variation affect capability.'),
              resultItem('spec', 'spec', 'fa-ruler-horizontal', 'Specification What-If', 'Explore how acceptance limits affect capability.')
            ])
          }
        ],
        pinnedNav: this._byGroupPinnedNav({
          type: 'js',
          onclick: "switchCapabilityView('by-group')",
          view: 'cap-by-group',
          tab: 'by-group'
        })
      };
    }

    if (this.module === 'dependent') {
      const isKplus = this.currentView === 'dependent-results-kplus';
      const analysisItems = [
        { type: 'tab', tab: 'results', icon: 'fa-square-poll-vertical', label: isKplus ? 'Overview' : 'Test Results', description: isKplus ? 'Repeated-measures omnibus result.' : 'Paired t and the signed-rank check.', active: true },
        { type: 'tab', tab: 'assumptions', icon: 'fa-shield-halved', label: 'Assumptions', description: isKplus ? 'Sphericity and the repeated-measures checks.' : 'What the change scores need to satisfy.' }
      ];
      if (isKplus) {
        analysisItems.splice(1, 0, { type: 'tab', tab: 'trajectories', icon: 'fa-chart-line', label: 'Trajectories' });
        analysisItems.push({ type: 'tab', tab: 'posthoc', icon: 'fa-table-cells', label: 'Pairwise Comparisons' });
      }
      if (isKplus) {
        analysisItems.push(
          { type: 'tab', tab: 'effects', icon: 'fa-wave-square', label: 'Effect Sizes', description: 'Effect sizes for the repeated-measures result.' },
          { type: 'tab', tab: 'power', icon: 'fa-bolt', label: 'Power & Sample Size', description: 'Sample-size planning for repeated measures.' }
        );
      } else {
        analysisItems.push(
          { type: 'tab', tab: 'effects', icon: 'fa-wave-square', label: 'Effect Sizes', description: 'Effect sizes printed beside the paired result.' },
          { type: 'tab', tab: 'power', icon: 'fa-bolt', label: 'Power Analysis', description: 'Not calculated on this two-occasion page.' },
          { type: 'tab', tab: 'report', icon: 'fa-file-lines', label: 'APA Report', description: 'Written paired result.' }
        );
      }
      return {
        logoIcon: 'fa-clock-rotate-left',
        logoSub: isKplus ? 'Repeated' : 'Paired',
        menuTitle: 'Menu',
        groups: [
          {
            title: 'Analysis',
            items: analysisItems
          },
          {
            title: 'Tools',
            items: [
              { type: 'tab', tab: 'explore', icon: 'fa-chart-column', label: 'Descriptives', description: isKplus ? 'Occasion summaries for the repeated design.' : 'Occasion summaries and the complete-pair count.' }
            ]
          }
        ]
      };
    }

    if (this.module === 'logistic') {
      return {
        logoIcon: 'fa-chart-pie',
        logoSub: 'Logistic',
        menuTitle: 'Menu',
        groups: [
          {
            title: 'Model',
            items: [
              { type: 'tab', tab: 'model-results', icon: 'fa-square-poll-vertical', label: 'Model Results', description: 'Overview & technical specification', active: true },
              { type: 'tab', tab: 'interactions', icon: 'fa-arrows-split-up-and-left', label: 'Interactions', description: 'Moderation, plots & tests' },
              { type: 'tab', tab: 'probabilities', icon: 'fa-crosshairs', label: 'Predict & Explore', description: 'Scenarios & case probabilities' },
              { type: 'tab', tab: 'predictive-performance', icon: 'fa-chart-area', label: 'Model Performance', description: 'Classification, ROC & calibration' },
              { type: 'tab', tab: 'diagnostics', icon: 'fa-stethoscope', label: 'Diagnostics', description: 'Assumptions & residuals' },
              { type: 'tab', tab: 'power', icon: 'fa-bolt', label: 'Power & Sample Size', description: 'Sample size, power, and events per parameter' }
            ]
          },
          {
            title: 'Descriptives',
            items: [
              { type: 'tab', tab: 'correlations', icon: 'fa-diagram-project', label: 'Correlations' },
              { type: 'tab', tab: 'descriptives', icon: 'fa-chart-bar', label: 'Descriptives' }
            ]
          }
        ]
      };
    }

    if (this.module === 'factor') {
      return {
        logoIcon: 'fa-layer-group',
        logoSub: 'Factor',
        menuTitle: 'Menu',
        groups: [{
          title: 'Analysis',
          items: [
            { type: 'tab', tab: 'suitability', icon: 'fa-circle-check', label: 'Suitability', active: true, description: 'KMO, Bartlett, MSA, and a checkbox on each item that refits immediately.' },
            { type: 'tab', tab: 'extraction', icon: 'fa-magnifying-glass-chart', label: 'Extraction', description: 'Drag the scree cutoff. Kaiser and parallel analysis update the solution.' },
            { type: 'tab', tab: 'rotation', icon: 'fa-diagram-project', label: 'Structure and Rotation', description: 'Switch rotation, fade weak loadings, flag cross-loads, and rename factors.' },
            { type: 'tab', tab: 'interpretation', icon: 'fa-lightbulb', label: 'Interpretation', description: 'Rename factors and review the AI-suggested labels against the defining items.' },
            { type: 'tab', tab: 'diagnostics', icon: 'fa-stethoscope', label: 'Diagnostics', description: 'Residuals, RMSR, and RMSEA / TLI when extraction is not PCA.' },
            { type: 'tab', tab: 'scores', icon: 'fa-chart-scatter', label: 'Factor Scores', description: 'Histogram, biplot with a 95% ellipse, outlier refit, and export to Excel.' }
          ]
        }]
      };
    }

    if (this.module === 'pca') {
      return {
        logoIcon: 'fa-chart-scatter',
        logoSub: 'PCA',
        menuTitle: 'Menu',
        groups: [{
          title: 'PCA',
          accessibleName: 'Principal Component Analysis',
          items: [
            { type: 'tab', tab: 'summary', icon: 'fa-clipboard-check', label: 'Summary', active: true },
            { type: 'tab', tab: 'components', icon: 'fa-chart-line', label: 'Components' },
            { type: 'tab', tab: 'interpretation', icon: 'fa-table-columns', label: 'Loadings & Rotation' },
            { type: 'tab', tab: 'scores', icon: 'fa-chart-scatter', label: 'Scores' },
            { type: 'tab', tab: 'diagnostics', icon: 'fa-stethoscope', label: 'Diagnostics' }
          ]
        }]
      };
    }

    if (this.module === 'reliability') {
      return {
        logoIcon: 'fa-check-double',
        logoSub: 'Reliability',
        menuTitle: 'Menu',
        groups: [
          {
            title: 'Reliability views',
            defaultOpen: true,
            items: [
              { type: 'tab', tab: 'overview', icon: 'fa-clipboard-check', label: 'Overview', description: 'Overall reliability, uncertainty, and scale assessment.' },
              { type: 'tab', tab: 'items', icon: 'fa-list-check', label: 'Item Diagnostics', description: 'Identify weak, inconsistent, or potentially reversed items.' },
              { type: 'tab', tab: 'matrix', icon: 'fa-table-cells', label: 'Inter-item Matrix', description: 'Examine correlations among the selected scale items.' },
              { type: 'tab', tab: 'structure', icon: 'fa-chart-line', label: 'Scale Structure', description: 'Assess whether one dominant dimension is plausible.' }
            ]
          },
        ],
        pinnedNav: this._byGroupPinnedNav({
          type: 'tab',
          tab: 'by-group'
        })
      };
    }

    if (this.module === 'anova') {
      const ctx = this.anovaSidebarContext || {};
      const anovaType = String(ctx.type || '').toLowerCase();
      const conditionCount = Number(ctx.conditionCount || 0);
      const isRepeated = anovaType === 'repeated';
      const isTwoWay = anovaType === 'two-way';
      const isPaired = isRepeated && conditionCount === 2;
      const isRepeatedKplus = isRepeated && conditionCount >= 3;
      const resultLabel = isPaired ? 'Paired Test' : 'Test Results';
      const analysisItems = [
        { type: 'tab', tab: 'results', icon: 'fa-square-poll-vertical', label: resultLabel, active: true, description: isPaired ? 'Read paired test statistics, p-value, and confidence interval.' : 'Read the ANOVA table.' }
      ];
      if (isTwoWay) {
        analysisItems.push({
          type: 'tab',
          tab: 'interactions',
          icon: 'fa-chart-line',
          label: 'Interactions',
          description: 'Interaction plot across the two factors.'
        });
      }
      analysisItems.push({ type: 'tab', tab: 'assumptions', icon: 'fa-shield-halved', label: 'Assumptions', description: 'Check model assumptions and warnings.' });

      if (isRepeatedKplus) {
        analysisItems.splice(2, 0, { type: 'tab', tab: 'patterns', icon: 'fa-chart-line', label: 'Trajectories', description: 'Inspect condition trajectories across repeated measurements.' });
      }
      analysisItems.push({ type: 'tab', tab: 'power', icon: 'fa-bolt', label: 'Power & Sample Size', description: 'Required N, achieved power & detectable η²' });
      if (!isPaired) {
        analysisItems.push({ type: 'tab', tab: 'comparisons', icon: 'fa-code-compare', label: 'Pairwise Comparisons', description: 'Inspect pairwise contrasts after omnibus testing.' });
      }
      const groups = [
        {
          title: 'Analysis',
          items: analysisItems
        }
      ];
      if (!isRepeatedKplus) {
        groups.push({
          title: 'Tools',
          items: [
            { type: 'tab', tab: 'patterns', icon: 'fa-chart-column', label: 'Descriptives', description: 'Compare group descriptives visually.' }
          ]
        });
      }

      return {
        logoIcon: 'fa-table-cells',
        logoSub: 'ANOVA',
        menuTitle: 'Menu',
        groups: groups
      };
    }

    if (this.module === 'power') {
      return {
        logoIcon: 'fa-bolt',
        logoSub: 'Power',
        menuTitle: 'Power Module',
        groups: [
          {
            title: 'Test Type',
            items: [
              { type: 'js', id: 'sbMeans', onclick: "switchTest('means')", icon: 'fa-equals', label: 'Means (t-test)' },
              { type: 'js', id: 'sbAnova', onclick: "switchTest('anova')", icon: 'fa-table', label: 'ANOVA', active: true },
              { type: 'js', id: 'sbCorr', onclick: "switchTest('correlation')", icon: 'fa-arrow-trend-up', label: 'Correlation' },
              { type: 'js', id: 'sbProp', onclick: "switchTest('proportion')", icon: 'fa-percent', label: 'Proportions' },
              { type: 'js', id: 'sbReg', onclick: "switchTest('regression')", icon: 'fa-chart-line', label: 'Regression' }
            ]
          },
          {
            title: 'Mode',
            items: [
              { type: 'js', id: 'sbModePower', onclick: "setMode('power')", icon: 'fa-bolt', label: 'Compute Power', active: true },
              { type: 'js', id: 'sbModeN', onclick: "setMode('n')", icon: 'fa-users', label: 'Find Sample Size' }
            ]
          }
        ],
        bottomDecimals: ['2', '3', '4'],
        defaultDecimal: '3'
      };
    }

    return null;
  },

  _getUnivariateResultsSections() {
    return [
      {
        id: 'core',
        tabKey: 'uni-core',
        label: 'Core descriptive',
        icon: 'fa-chart-area',
        views: ['histogram', 'cdf', 'percentile', 'box-chart', 'boxplot', 'kernel', 'outlier-impact'],
        defaultFile: 'univariate/histogram-standalone-v2.html',
        resultTabLimit: 4,
        tabs: [
          { view: 'histogram', tabKey: 'histogram', label: 'Histogram', icon: 'fa-chart-column', file: 'univariate/histogram-standalone-v2.html' },
          { view: 'cdf', tabKey: 'cdf', label: 'Cumulative', icon: 'fa-chart-line', file: 'univariate/cumulative-distribution.html' },
          { view: 'percentile', tabKey: 'percentile', label: 'Percentiles', icon: 'fa-percent', file: 'univariate/percentile-standalone.html' },
          { view: 'box-chart', tabKey: 'box-chart', label: 'Summary & location', icon: 'fa-chart-simple', file: 'univariate/boxplot-standalone.html?classic=1' },
          { view: 'boxplot', tabKey: 'boxplot', label: 'Outliers impact', icon: 'fa-chart-gantt', file: 'univariate/boxplot-standalone.html' },
          { view: 'kernel', tabKey: 'kernel', label: 'Kernel', icon: 'fa-bezier-curve', file: 'univariate/kernel-standalone.html' }
        ]
      },
      {
        id: 'group',
        tabKey: 'uni-group',
        label: 'GROUP COMPARISON',
        icon: 'fa-layer-group',
        views: ['by-group'],
        defaultFile: 'univariate/by-group.html',
        resultTabLimit: 3,
        tabs: [
          { tabKey: 'by-group-stats', label: 'Statistics', icon: 'fa-table', panel: 'stats', inPage: true },
          { tabKey: 'by-group-normality', label: 'Normality', icon: 'fa-wave-square', panel: 'normality', inPage: true },
          { tabKey: 'by-group-similarity', label: 'Similarity Profile™', icon: 'fa-clone', panel: 'similarity', inPage: true }
        ]
      },
      {
        id: 'advanced',
        tabKey: 'uni-advanced',
        label: 'Advanced diagnostics',
        icon: 'fa-shield-halved',
        views: ['normality', 'qqplot', 'transformations', 'confidence', 'hypothesis', 'outliers'],
        defaultFile: 'univariate/normality-standalone.html',
        resultTabLimit: 3,
        tabs: [
          { view: 'normality', tabKey: 'normality', label: 'Tests', icon: 'fa-wave-square', file: 'univariate/normality-standalone.html' },
          { view: 'qqplot', tabKey: 'qqplot', label: 'PP / QQ', icon: 'fa-chart-simple', file: 'univariate/qqplot-standalone.html' },
          { view: 'transformations', tabKey: 'transformations', label: 'Transformations', icon: 'fa-wand-magic-sparkles', file: 'univariate/transformations.html' },
          { view: 'confidence', tabKey: 'confidence', label: 'Confidence intervals', icon: 'fa-ruler-horizontal', file: 'univariate/confidence-standalone.html' },
          { view: 'hypothesis', tabKey: 'hypothesis', label: 'One-sample test', icon: 'fa-vial', file: 'univariate/hypothesis-standalone.html' }
        ]
      }
    ];
  },

  _getActiveUnivariateSection() {
    const sections = this._getUnivariateResultsSections();
    for (let i = 0; i < sections.length; i++) {
      if (sections[i].views.indexOf(this.currentView) !== -1) return sections[i];
    }
    return sections[0];
  },

  _getUniViewCaption(tabKey) {
    const captions = {
      histogram: 'Counts by interval. Binning chooses Sturges, Scott, Freedman–Diaconis, or a custom count from 2 to 100. Explore transformations compares a power copy.',
      transformations: 'Current stays fixed. Transformed shows the log, square root, or Box–Cox histogram, its normal Q–Q plot, and the skewness and Shapiro–Wilk comparison.',
      cdf: 'See how probability accumulates across the value range.',
      percentile: 'Look up cut points and rank-based values.',
      'box-chart': 'Compare the mean and median while trimming or winsorizing the tails.',
      boxplot: 'Compare quartiles, fences, and extreme observations.',
      'boxplot-main': 'Inspect the full range and IQR fence in one view.',
      'boxplot-outliers': 'Review flagged points by detection method.',
      'outlier-impact': 'See how excluding flagged cases moves the mean, spread, and range.',
      kernel: 'Inspect the smoothed density of the distribution.',
      normality: 'Review the formal normality test battery.',
      qqplot: 'Compare sample quantiles against a reference distribution.',
      confidence: 'Interval estimates for the mean or median.',
      hypothesis: 'Test the sample against a reference value.',
      'by-group-stats': 'Compare centres, spread and distributions across groups.',
      'by-group-normality': 'Examine distribution shape and normality strength within each group.',
      'by-group-similarity': 'See how closely groups resemble one another in location, spread and shape.'
    };
    return captions[tabKey] || '';
  },

  _buildUniViewCaptionHtml(tab) {
    if (!tab) return '';
    const text = (tab && tab.caption) || this._getUniViewCaption(tab.tabKey);
    if (!text) return '';
    const body = text.replace(/</g, '&lt;');
    return '<p class="view-switcher-desc uni-view-caption" id="uniViewCaption">'
      + `<span class="uni-view-caption-text">${body}</span>`
      + '</p>';
  },

  _explorePanelDomId(tab) {
    if (!tab) return '';
    if (tab.panelId) return tab.panelId;
    if (!tab.panel) return '';
    if (this.module === 'correlations') return 'corrByGroupPanel-' + tab.panel;
    if (this.module === 'regression') return 'regByGroupPanel-' + tab.panel;
    if (this.module === 'contingency') return 'ctByGroupPanel-' + tab.panel;
    if (this.module === 'univariate' && this.currentView === 'by-group') return 'byGroupPanel-' + tab.panel;
    if (this.module === 'univariate' && this.currentView === 'boxplot') return 'boxplotPanel-' + tab.panel;
    return '';
  },

  _syncExploreTabPanels(cfg) {
    const tabs = (cfg && cfg.tabs) || [];
    const activePanel = cfg && typeof cfg.getActive === 'function' ? cfg.getActive() : '';
    tabs.forEach((tab) => {
      const panelId = this._explorePanelDomId(tab);
      if (!panelId) return;
      const panel = document.getElementById(panelId);
      if (!panel) return;
      const tabId = tab.tabKey ? 'st-tab-' + tab.tabKey : '';
      panel.setAttribute('role', 'tabpanel');
      if (tabId) panel.setAttribute('aria-labelledby', tabId);
      const selected = tab.panel === activePanel;
      panel.setAttribute('aria-hidden', selected ? 'false' : 'true');
      if (!panel.hasAttribute('tabindex')) panel.setAttribute('tabindex', '0');
    });
  },

  _buildUniWsTabBtn(opts) {
    const active = opts.active ? ' active' : '';
    let onclick = '';
    if (opts.tabKey && opts.panel && String(opts.tabKey).indexOf('boxplot-') === 0) {
      onclick = ` onclick="StatisticoHeader.setBoxplotResultsTab('${opts.panel}')"`;
    } else if (opts.inPage && opts.panel) {
      if (opts.explore) {
        onclick = ` onclick="StatisticoHeader.setExploreViewPanel('${opts.panel}')"`;
      } else {
        onclick = ` onclick="StatisticoHeader.setByGroupResultsTab('${opts.panel}')"`;
      }
    } else if (opts.file) {
      onclick = ` onclick="StatisticoHeader.navigateTo('${opts.file}')"`;
    } else if (opts.onSection) {
      onclick = ` onclick="StatisticoHeader.navigateTo('${opts.onSection}')"`;
    }
    const titleAttr = opts.title ? ` data-caption="${opts.title.replace(/"/g, '&quot;')}"` : '';
    const showBadge = !!opts.badge;
    const showHelp = !!opts.help;
    const tabId = opts.tabKey ? ` id="st-tab-${opts.tabKey}"` : '';
    const panelId = opts.panelId || this._explorePanelDomId(opts);
    const inPage = !!opts.inPage;
    const roleAttr = inPage ? ' role="tab"' : '';
    const selectedAttr = inPage
      ? ` aria-selected="${opts.active ? 'true' : 'false'}"`
      : (opts.active ? ' aria-current="page"' : '');
    const controlsAttr = (inPage && panelId) ? ` aria-controls="${panelId}"` : '';
    const tabIndexAttr = inPage ? ` tabindex="${opts.active ? '0' : '-1'}"` : '';
    return `<button type="button" class="ws-mode-tab${active}${showBadge ? ' ws-tab--sim-profile' : ''}"${roleAttr}`
      + selectedAttr
      + (opts.active && inPage ? ' aria-current="true"' : '')
      + tabId
      + controlsAttr
      + tabIndexAttr
      + ` data-uni-tab="${opts.tabKey}"${titleAttr}${onclick}>`
      + `<span class="view-switcher-glow" aria-hidden="true"></span>`
      + `<i class="fa-solid ${opts.icon}" aria-hidden="true"></i>`
      + `<span class="ws-tab-text">`
      + `<span class="ws-tab-label">${opts.label}</span>`
      + (showBadge ? `<span class="ws-tab-badge" title="Statistico original">${String(opts.badge).replace(/</g, '&lt;')}</span>` : '')
      + `</span>`
      + (showHelp
        ? '<span class="ws-tab-help-i" title="About Similarity Profile" aria-label="About Similarity Profile" onmousedown="event.preventDefault(); event.stopPropagation();" onclick="event.preventDefault(); event.stopPropagation(); if (window.openDspHelp) window.openDspHelp();">i</span>'
        : '')
      + `<span class="view-switcher-mark" aria-hidden="true">`
      + `<i class="fa-solid fa-check view-switcher-check"></i>`
      + `</span></button>`;
  },

  setByGroupResultsTab(panel) {
    const next = panel === 'boxplot' ? 'stats' : (panel || 'stats');
    try {
      if (window.StatisticoViewTransition && typeof StatisticoViewTransition.beginInPage === 'function') {
        StatisticoViewTransition.beginInPage(next === 'similarity' ? 'Similarity Profile' : (next === 'normality' ? 'Normality' : 'Statistics'));
      }
    } catch (_vtTab) {}
    if (next === 'similarity') this._markSimilarityProfileSeen();
    if (typeof globalThis.switchByGroupTab === 'function') {
      globalThis.switchByGroupTab(panel);
    } else {
      globalThis.__byGroupActiveTab = next;
    }
    try { this._renderUnivariateResultsTabs(); } catch (_e) {}
    this._syncViewGuide();
  },

  setBoxplotResultsTab(panel) {
    const next = panel === 'outliers' ? 'outliers' : 'main';
    if (this.currentView !== 'boxplot') {
      try { sessionStorage.setItem('statistico.boxplot.panel', next); } catch (_e) {}
      this.navigateTo('univariate/boxplot-standalone.html');
      return;
    }
    try {
      if (window.StatisticoViewTransition && typeof StatisticoViewTransition.beginInPage === 'function') {
        StatisticoViewTransition.beginInPage(next === 'outliers' ? 'Outliers' : 'Summary & location');
      }
    } catch (_vtBox) {}
    globalThis.__boxplotActiveTab = next;
    if (typeof globalThis.switchBoxplotTab === 'function') {
      globalThis.switchBoxplotTab(next);
    }
    try { this._renderUnivariateResultsTabs(); } catch (_e) {}
    this._syncViewGuide();
  },

  _syncViewGuide() {
    if (window.StatisticoViewGuide && typeof window.StatisticoViewGuide.sync === 'function') {
      window.StatisticoViewGuide.sync();
    }
  },

  _TAB_ASSET_VER: '20261226nosplit',
  _SIM_PROFILE_SEEN_KEY: 'statistico.bygroup.similarityProfile.seen',
  _lastViewSwitcherGlowKey: null,

  _hasSeenSimilarityProfile(seenKey) {
    const key = seenKey || this._SIM_PROFILE_SEEN_KEY;
    try { return localStorage.getItem(key) === '1'; } catch (_e) { return true; }
  },

  _markSimilarityProfileSeen(seenKey) {
    const key = seenKey || this._SIM_PROFILE_SEEN_KEY;
    try { localStorage.setItem(key, '1'); } catch (_e) {}
  },

  _maybeInviteSimilarityProfile() {
    const cfg = this._getByGroupExploreConfig();
    if (!cfg || !cfg.inviteTabKey) return;
    const tab = document.querySelector(`[data-uni-tab="${cfg.inviteTabKey}"]`);
    if (!tab || tab.classList.contains('active')) {
      if (tab && tab.classList.contains('active')) this._markSimilarityProfileSeen(cfg.seenKey);
      return;
    }
    if (this._hasSeenSimilarityProfile(cfg.seenKey)) return;
    tab.classList.add('ws-tab-invite');
  },

  _decorateViewSwitcherInviteAndGlow() {
    const activeBtn = document.querySelector('.uni-view-tabs .ws-mode-tab.active, .view-switcher-bar .ws-mode-tab.active');
    const key = activeBtn ? activeBtn.getAttribute('data-uni-tab') : '';
    if (activeBtn && key && key !== this._lastViewSwitcherGlowKey) {
      this._lastViewSwitcherGlowKey = key;
      const reduce = typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduce) {
        activeBtn.classList.add('view-switcher-just-selected');
        window.setTimeout(() => {
          if (activeBtn.isConnected) activeBtn.classList.remove('view-switcher-just-selected');
        }, 1300);
      }
    }
    this._maybeInviteSimilarityProfile();
  },

  _prepareExportSnapshotBody(bodyClone) {
    bodyClone.querySelectorAll(
      '#header-container, .statistico-shell, .sb-nav, #sidebarNav, .statistico-footer,'
      + '#uniResultsViewTabs, .uni-results-tab-stack, .ws-shell--view-tabs,'
      + '.navrow-tabs, .sb-facets'
    ).forEach((n) => n.remove());
    bodyClone.querySelectorAll('.sb-ai-float-btn, .sb-ai-overlay, .loading-overlay, #dialogLoading, #dspHelpModal, #ctSimHelpModal, #corrSimHelpModal').forEach((n) => n.remove());
    bodyClone.querySelectorAll('button, select, input, textarea').forEach((el) => {
      el.setAttribute('disabled', 'disabled');
      el.setAttribute('tabindex', '-1');
      ['onclick', 'onchange', 'oninput', 'onmousedown', 'onmouseup', 'onfocus', 'onblur', 'onkeydown', 'onkeyup'].forEach((ev) => el.removeAttribute(ev));
    });
    const snapshotStyle = document.createElement('style');
    snapshotStyle.textContent = `
      button, select, input, textarea {
        pointer-events: none !important;
        cursor: default !important;
        opacity: 0.48 !important;
        filter: grayscale(30%) !important;
        user-select: none !important;
      }
      button:hover, select:hover, input:hover {
        background: inherit !important;
        box-shadow: none !important;
        transform: none !important;
      }
      #uniResultsViewTabs, .uni-results-tab-stack, .ws-shell--view-tabs,
      .navrow-tabs, .sb-facets, .ws-mode-bar, .uni-view-tabs, .ws-chrome--attached {
        display: none !important;
      }
      .highcharts-exporting-group, .highcharts-button,
      .sb-ai-float-btn, .sb-ai-overlay, .loading-overlay, #dialogLoading {
        display: none !important;
      }
    `;
    bodyClone.prepend(snapshotStyle);
  },

  _getExportDefaultSectionIds(sections) {
    if (!Array.isArray(sections) || !sections.length) return [];
    return sections.map((s) => String(s.id));
  },

  _getExportDefaultCover(options = {}) {
    const d = options.coverDefaults || {};
    const today = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    return {
      enabled: d.enabled === true,
      title: d.title || 'Analysis Report',
      subtitle: d.subtitle || 'Statistico Interactive',
      subject: d.subject || '',
      author: d.author || '',
      organization: d.organization || '',
      preparedFor: d.preparedFor || '',
      reportDate: d.reportDate || today,
      description: d.description || '',
      includeLogo: d.includeLogo !== false,
      useBrandLogo: d.useBrandLogo !== false,
      customLogoDataUrl: d.customLogoDataUrl || '',
      coverBackground: d.coverBackground || 'statistico-dark',
      aiDescriptionPerSection: false,
      aiInterpretationPerSection: false,
      optionsExpanded: d.optionsExpanded === true
    };
  },

  _extractStatInsightFromSnapshot(snapshotHtml) {
    if (!snapshotHtml) return '';
    try {
      const doc = new DOMParser().parseFromString(snapshotHtml, 'text/html');
      const el = doc.getElementById('stat-insight') || doc.getElementById('statInsight');
      return el ? String(el.textContent || '').trim() : '';
    } catch (_) {
      return '';
    }
  },

  async _fetchExportSectionAiContent(section, snap, moduleName, wantDesc, wantInterp) {
    const fallbackDesc = this._getSidebarItemDescription(section);
    const fallbackInterp = this._extractStatInsightFromSnapshot(snap && snap.snapshotHtml);
    if (!wantDesc && !wantInterp) return { description: '', interpretation: '' };

    let description = '';
    let interpretation = '';

    try {
      const viewId = String(section.id || section.view || '');
      let prompt = null;
      if (moduleName === 'correlations') {
        prompt = this._buildCorrelationStructuredPrompt(viewId, 'per-view');
      } else if (moduleName === 'univariate') {
        prompt = this._buildStructuredPrompt(viewId, 'per-view', null, {
          viewDataOverride: snap && snap.viewData ? snap.viewData : null
        });
      }
      if (prompt) {
        const raw = await this._callAiForSidebar(prompt);
        if (!raw) return { description: fallbackDesc, interpretation: fallbackInterp };
        const parsed = this._parseAiStructured(raw) || {};
        if (wantDesc) description = parsed.ABOUT || fallbackDesc;
        if (wantInterp) {
          interpretation = parsed.BOTTOMLINE || parsed.READING || parsed.CONCLUSION || fallbackInterp;
        }
      }
    } catch (_) {}

    if (wantDesc && !description) description = fallbackDesc;
    if (wantInterp && !interpretation) interpretation = fallbackInterp;
    return { description, interpretation };
  },

  _getBrandLogoUrlForExport() {
    if (typeof StatisticoBrandLogo !== 'undefined' && typeof StatisticoBrandLogo.getLogoSrc === 'function') {
      return StatisticoBrandLogo.getLogoSrc();
    }
    const scripts = document.getElementsByTagName('script');
    for (let i = scripts.length - 1; i >= 0; i--) {
      const src = scripts[i].src || '';
      if (src.indexOf('shared-brand-logo.js') !== -1 || src.indexOf('shared-header.js') !== -1) {
        var logoFile = document.documentElement.getAttribute('data-theme') === 'light'
          ? 'statistico-logo-light.png?v=20261005light1'
          : 'statistico-logo-hub.png?v=20261005light1';
        return src.replace(/\/[^/]+$/, '/' + logoFile);
      }
    }
    return '';
  },

  async _resolveExportLogoDataUrl(cover) {
    if (!cover || !cover.includeLogo) return '';
    if (!cover.useBrandLogo && cover.customLogoDataUrl) return cover.customLogoDataUrl;
    const url = this._getBrandLogoUrlForExport();
    if (!url) return '';
    try {
      const res = await fetch(url);
      if (!res.ok) return '';
      const blob = await res.blob();
      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => resolve('');
        reader.readAsDataURL(blob);
      });
    } catch (_) {
      return '';
    }
  },

  _buildExportCoverPageHtml(cover, logoDataUrl, esc) {
    if (!cover || !cover.enabled) return '';
    const rows = [];
    if (cover.subject) rows.push(['Subject', cover.subject]);
    if (cover.author) rows.push(['Author', cover.author]);
    if (cover.organization) rows.push(['Organization', cover.organization]);
    if (cover.preparedFor) rows.push(['Prepared for', cover.preparedFor]);
    if (cover.reportDate) rows.push(['Report date', cover.reportDate]);
    const metaRows = rows.map(([k, v]) => `<div class="cover-meta-row"><span class="cover-meta-key">${esc(k)}</span><span class="cover-meta-val">${esc(v)}</span></div>`).join('');
    const logoHtml = (cover.includeLogo && logoDataUrl)
      ? `<img class="cover-logo" src="${logoDataUrl.replace(/"/g, '&quot;')}" alt="Report logo" />`
      : '';
    const descHtml = cover.description
      ? `<p class="cover-description">${esc(cover.description)}</p>`
      : '';
    const bgClass = `cover-bg--${String(cover.coverBackground || 'statistico-dark').replace(/[^a-z0-9-]/gi, '')}`;
    return `
      <section class="report-cover" id="report-cover">
        <div class="cover-inner ${bgClass}">
          ${logoHtml}
          <p class="cover-eyebrow">${esc(cover.subtitle || 'Statistico Interactive')}</p>
          <h1 class="cover-title">${esc(cover.title || 'Analysis Report')}</h1>
          ${descHtml}
          ${metaRows ? `<div class="cover-meta">${metaRows}</div>` : ''}
        </div>
      </section>
    `;
  },

  _getExportCoverCss() {
    return `
      .report-cover{page-break-after:always;margin:0 0 28px;padding:0;border:none}
      .cover-inner{
        min-height:72vh;display:flex;flex-direction:column;align-items:center;justify-content:center;
        text-align:center;padding:48px 36px;border-radius:18px;
        color:#f8fafc;box-shadow:0 18px 42px rgba(15,23,42,.18)
      }
      .cover-inner.cover-bg--statistico-dark{
        background:linear-gradient(160deg,#06152a 0%,#0b2540 42%,#123a5c 100%);
        color:#f8fafc
      }
      .cover-inner.cover-bg--statistico-light{
        background:linear-gradient(160deg,#e0f2fe 0%,#f0f9ff 48%,#fff 100%);
        color:#0f172a;box-shadow:0 18px 42px rgba(15,23,42,.1)
      }
      .cover-inner.cover-bg--warm-sunset{
        background:linear-gradient(155deg,#7c2d12 0%,#ea580c 45%,#fdba74 100%);
        color:#fff7ed
      }
      .cover-inner.cover-bg--brand-purple{
        background:linear-gradient(155deg,#312e81 0%,#6d28d9 42%,#a78bfa 100%);
        color:#f5f3ff
      }
      .cover-inner.cover-bg--clean-white{
        background:linear-gradient(180deg,#fff 0%,#f8fafc 100%);
        color:#0f172a;border:1px solid #e2e8f0;box-shadow:0 12px 28px rgba(15,23,42,.08)
      }
      .cover-inner.cover-bg--statistico-light .cover-eyebrow,
      .cover-inner.cover-bg--clean-white .cover-eyebrow{color:#0369a1}
      .cover-inner.cover-bg--statistico-light .cover-title,
      .cover-inner.cover-bg--clean-white .cover-title{color:#0f172a}
      .cover-inner.cover-bg--statistico-light .cover-description,
      .cover-inner.cover-bg--clean-white .cover-description{color:#334155}
      .cover-inner.cover-bg--statistico-light .cover-meta-key,
      .cover-inner.cover-bg--clean-white .cover-meta-key{color:#64748b}
      .cover-inner.cover-bg--statistico-light .cover-meta-val,
      .cover-inner.cover-bg--clean-white .cover-meta-val{color:#0f172a}
      .cover-inner.cover-bg--statistico-light .cover-meta,
      .cover-inner.cover-bg--clean-white .cover-meta{border-top-color:rgba(100,116,139,.35)}
      .cover-inner.cover-bg--warm-sunset .cover-eyebrow{color:#ffedd5}
      .cover-inner.cover-bg--brand-purple .cover-eyebrow{color:#ddd6fe}
      .cover-logo{max-width:min(420px,88%);height:auto;margin:0 auto 22px;display:block}
      .cover-eyebrow{margin:0 0 10px;font-size:12px;font-weight:700;letter-spacing:.28em;text-transform:uppercase;color:#93c5fd}
      .cover-title{margin:0 0 14px;font-size:clamp(1.8rem,4vw,2.6rem);font-weight:800;line-height:1.15;color:#fff}
      .cover-description{max-width:640px;margin:0 auto 20px;font-size:15px;line-height:1.55;color:#dbeafe}
      .cover-meta{
        width:min(520px,100%);margin-top:8px;padding-top:18px;border-top:1px solid rgba(148,163,184,.35);
        display:grid;gap:8px;text-align:left
      }
      .cover-meta-row{display:grid;grid-template-columns:130px 1fr;gap:12px;font-size:13px}
      .cover-meta-key{color:#94a3b8;font-weight:600}
      .cover-meta-val{color:#f1f5f9}
      .export-section-ai{margin:0 0 14px;display:grid;gap:10px}
      .export-ai-block{
        padding:12px 14px;border-radius:10px;border:1px solid #e2e8f0;background:#f8fafc;
        font-size:14px;line-height:1.55;color:#334155
      }
      .export-ai-block strong{
        display:block;margin-bottom:6px;font-size:11px;letter-spacing:.5px;text-transform:uppercase;color:#64748b
      }
    `;
  },

  _pickReportSections(sections, onConfirm, options = {}) {
    const defaultIds = Array.isArray(options.defaultIds) && options.defaultIds.length
      ? options.defaultIds.map(String)
      : this._getExportDefaultSectionIds(sections);
    const coverDefaults = this._getExportDefaultCover(options);
    let savedCover = null;
    try {
      const raw = localStorage.getItem('statistico-export-cover');
      if (raw) savedCover = JSON.parse(raw);
    } catch (_) {}
    // Only user preferences are restored from storage. Analysis-specific fields
    // (title, subject, description, reportDate) always come from the caller's
    // coverDefaults so a Univariate export never inherits a Contingency title.
    const savedPrefs = {};
    if (savedCover && typeof savedCover === 'object') {
      ['enabled', 'subtitle', 'author', 'organization', 'preparedFor', 'includeLogo',
        'useBrandLogo', 'customLogoDataUrl', 'coverBackground', 'optionsExpanded'].forEach((k) => {
        if (savedCover[k] !== undefined) savedPrefs[k] = savedCover[k];
      });
    }
    const initialCover = Object.assign({}, coverDefaults, savedPrefs);
    const esc = (value) => String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const existing = document.getElementById('stReportExportOverlay');
    if (existing) existing.remove();
    const overlay = document.createElement('div');
    overlay.id = 'stReportExportOverlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:2147483300;display:flex;align-items:center;justify-content:center;padding:16px;';

    const sectionListHtml = sections.map((s) => {
      const sid = String(s.id);
      const checked = defaultIds.includes(sid) ? 'checked' : '';
      return `
        <label class="st-export-check-row">
          <input type="checkbox" class="st-export-check" data-section-id="${esc(sid)}" ${checked} />
          <span>${esc(s.label)}</span>
        </label>
      `;
    }).join('');

    const coverEnabled = initialCover.enabled ? 'checked' : '';
    const coverPanelDisplay = initialCover.enabled ? 'grid' : 'none';
    const logoEnabled = initialCover.includeLogo !== false ? 'checked' : '';
    const brandLogoChecked = initialCover.useBrandLogo !== false ? 'checked' : '';
    const customLogoChecked = initialCover.useBrandLogo === false ? 'checked' : '';
    const customLogoWrapStyle = initialCover.useBrandLogo === false ? '' : 'display:none;';
    const hideCover = options.hideCover === true;
    const optionsExpanded = !hideCover && initialCover.optionsExpanded === true;
    const optionsBodyDisplay = optionsExpanded ? 'block' : 'none';
    const optionsChevronRotate = optionsExpanded ? 'rotate(180deg)' : 'rotate(0deg)';
    const bg = String(initialCover.coverBackground || 'statistico-dark');
    const bgOptions = [
      ['statistico-dark', 'Statistico dark'],
      ['statistico-light', 'Statistico light'],
      ['warm-sunset', 'Warm sunset'],
      ['brand-purple', 'Brand purple'],
      ['clean-white', 'Clean white']
    ].map(([value, label]) => `<option value="${value}"${bg === value ? ' selected' : ''}>${label}</option>`).join('');

    overlay.innerHTML = `
      <div style="width:min(640px,95vw);max-height:90vh;background:#fff;border-radius:14px;border:1px solid #cbd5e1;box-shadow:0 16px 40px rgba(15,23,42,.32);display:flex;flex-direction:column;overflow:hidden;">
        <style>
          #stReportExportOverlay { color-scheme: light; }
          #stReportExportOverlay .st-export-check-row {
            display:flex;align-items:center;gap:8px;padding:5px 4px;
            border-bottom:1px solid #e5e7eb;color:#0f172a;font-size:13px;
            cursor:pointer;pointer-events:auto;opacity:1;position:relative;user-select:none;
          }
          #stReportExportOverlay .st-export-check-row::before {
            content:"" !important;display:block !important;width:16px;height:16px;flex:0 0 16px;
            box-sizing:border-box;border-radius:4px;border:1.5px solid #f97316;background:#fff;
            background-repeat:no-repeat;background-position:center;background-size:10px 10px;
          }
          #stReportExportOverlay .st-export-check-row:has(input:checked)::before {
            background-color:#f97316;border-color:#f97316;
            background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath fill='none' stroke='%23ffffff' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round' d='M2.2 6.2 4.8 8.8 9.8 3.2'/%3E%3C/svg%3E");
          }
          #stReportExportOverlay .st-export-check-row input[type="checkbox"] {
            position:absolute !important;opacity:0 !important;pointer-events:none !important;
            width:16px !important;height:16px !important;margin:0 !important;
            appearance:none !important;-webkit-appearance:none !important;
          }
          #stReportExportOverlay .st-export-all-btn {
            padding:3px 8px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;
            color:#475569;font-size:11px;font-weight:600;cursor:pointer;
          }
          #stReportExportOverlay .st-export-all-btn:hover { border-color:#f97316;color:#c2410c; }
        </style>
        <div style="flex-shrink:0;padding:14px 18px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;gap:10px;">
          <i class="fa-solid fa-file-export" style="color:#f97316;font-size:16px;"></i>
          <span style="font-size:15px;font-weight:700;color:#0f172a;">Export Report</span>
        </div>
        <div style="flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;">
          <div style="padding:10px 18px 4px;display:flex;align-items:center;justify-content:space-between;gap:12px;">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.6px;color:#64748b;">Sections to include</div>
            <div style="display:flex;gap:6px;">
              <button type="button" id="stExportIncludeAll" class="st-export-all-btn">Include all</button>
              <button type="button" id="stExportExcludeAll" class="st-export-all-btn">Exclude all</button>
            </div>
          </div>
          <div style="padding:0 18px 12px;border-bottom:1px solid #e2e8f0;">${sectionListHtml}</div>
          <div id="stExportOptionsWrap" style="padding:0 18px 12px;background:#f8fafc;${hideCover ? 'display:none;' : ''}">
            <button type="button" id="stExportOptionsToggle" style="width:100%;margin-top:12px;padding:12px 14px;border:2px solid #cbd5e1;border-radius:12px;background:linear-gradient(180deg,#fff 0%,#f1f5f9 100%);color:#0f172a;font-size:13px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;box-shadow:0 2px 8px rgba(15,23,42,.06);">
              <span style="display:flex;align-items:center;gap:8px;"><i class="fa-solid fa-sliders" style="color:#f97316;"></i> Options</span>
              <i class="fa-solid fa-chevron-down" id="stExportOptionsChevron" style="color:#64748b;transition:transform .2s ease;transform:${optionsChevronRotate};"></i>
            </button>
            <div id="stExportOptionsBody" style="display:${optionsBodyDisplay};margin-top:10px;margin-bottom:12px;padding:14px;border:2px solid #e2e8f0;border-radius:12px;background:#fff;">
            <div style="display:grid;gap:10px;margin-bottom:12px;padding-bottom:12px;border-bottom:1px dashed #e2e8f0;">
              <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#475569;font-weight:600;">Cover background
                <select id="stCoverBackground" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;color:#0f172a;background:#fff;">${bgOptions}</select>
              </label>
            </div>
            <label class="st-export-check-row" style="display:flex;align-items:center;gap:8px;color:#0f172a;font-size:13px;font-weight:600;cursor:pointer;margin-bottom:10px;border-bottom:none;padding:0;">
              <input type="checkbox" class="st-export-check" id="stCoverEnabled" ${coverEnabled} style="cursor:pointer;accent-color:#f97316;" />
              <span>Include cover page</span>
            </label>
            <div id="stCoverPanel" style="display:${coverPanelDisplay};gap:10px;">
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#475569;">Title
                  <input id="stCoverTitle" type="text" value="${esc(initialCover.title)}" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;color:#0f172a;" />
                </label>
                <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#475569;">Subtitle
                  <input id="stCoverSubtitle" type="text" value="${esc(initialCover.subtitle)}" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;color:#0f172a;" />
                </label>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#475569;">Subject / variable
                  <input id="stCoverSubject" type="text" value="${esc(initialCover.subject)}" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;color:#0f172a;" />
                </label>
                <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#475569;">Report date
                  <input id="stCoverDate" type="text" value="${esc(initialCover.reportDate)}" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;color:#0f172a;" />
                </label>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#475569;">Author
                  <input id="stCoverAuthor" type="text" value="${esc(initialCover.author)}" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;color:#0f172a;" />
                </label>
                <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#475569;">Organization
                  <input id="stCoverOrg" type="text" value="${esc(initialCover.organization)}" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;color:#0f172a;" />
                </label>
              </div>
              <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#475569;">Prepared for
                <input id="stCoverPreparedFor" type="text" value="${esc(initialCover.preparedFor)}" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;color:#0f172a;" />
              </label>
              <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#475569;">Summary / notes
                <textarea id="stCoverDescription" rows="3" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;color:#0f172a;resize:vertical;">${esc(initialCover.description)}</textarea>
              </label>
              <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;display:grid;gap:8px;background:#f8fafc;">
                <label class="st-export-check-row" style="display:flex;align-items:center;gap:8px;font-size:12px;color:#0f172a;cursor:pointer;border-bottom:none;padding:0;">
                  <input type="checkbox" class="st-export-check" id="stCoverIncludeLogo" ${logoEnabled} style="accent-color:#f97316;" />
                  <span>Include logo on cover</span>
                </label>
                <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#475569;cursor:pointer;">
                  <input type="radio" name="stCoverLogoMode" value="brand" ${brandLogoChecked} />
                  <span>Use Statistico logo</span>
                </label>
                <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#475569;cursor:pointer;">
                  <input type="radio" name="stCoverLogoMode" value="custom" ${customLogoChecked} />
                  <span>Upload custom logo</span>
                </label>
                <div id="stCoverCustomLogoWrap" style="${customLogoWrapStyle}">
                  <input type="file" id="stCoverCustomLogo" accept="image/*" style="font-size:12px;color:#475569;" />
                  <div id="stCoverLogoPreview" style="margin-top:6px;"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
        </div>
        <div style="flex-shrink:0;padding:12px 18px;border-top:1px solid #e2e8f0;display:flex;justify-content:flex-end;gap:8px;background:#fff;box-shadow:0 -8px 20px rgba(15,23,42,.08);">
          <button id="stReportCancelBtn" style="padding:8px 14px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#374151;font-size:13px;font-weight:500;cursor:pointer;">Cancel</button>
          <button id="stReportExportBtn" style="padding:8px 16px;border:1px solid #f97316;border-radius:8px;background:#f97316;color:#fff;font-size:13px;font-weight:600;cursor:pointer;display:flex;align-items:center;gap:6px;">
            <i class="fa-solid fa-file-export"></i> Export HTML
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    overlay.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.disabled = false;
      cb.removeAttribute('disabled');
      cb.classList.add('st-export-check');
    });
    const sectionBoxes = () => overlay.querySelectorAll('input.st-export-check[data-section-id]');
    const syncExportBtn = () => {
      const btn = overlay.querySelector('#stReportExportBtn');
      const n = overlay.querySelectorAll('input.st-export-check[data-section-id]:checked').length;
      if (!btn) return;
      btn.disabled = n === 0;
      btn.style.opacity = n === 0 ? '0.5' : '1';
      btn.style.cursor = n === 0 ? 'not-allowed' : 'pointer';
    };
    const setAllSections = (on) => {
      sectionBoxes().forEach((cb) => { cb.checked = !!on; });
      syncExportBtn();
    };
    const includeAllBtn = overlay.querySelector('#stExportIncludeAll');
    const excludeAllBtn = overlay.querySelector('#stExportExcludeAll');
    if (includeAllBtn) includeAllBtn.addEventListener('click', () => setAllSections(true));
    if (excludeAllBtn) excludeAllBtn.addEventListener('click', () => setAllSections(false));
    sectionBoxes().forEach((cb) => cb.addEventListener('change', syncExportBtn));
    syncExportBtn();
    let customLogoDataUrl = initialCover.useBrandLogo === false ? (initialCover.customLogoDataUrl || '') : '';
    const coverPanel = overlay.querySelector('#stCoverPanel');
    const coverEnabledEl = overlay.querySelector('#stCoverEnabled');
    const customLogoWrap = overlay.querySelector('#stCoverCustomLogoWrap');
    const logoPreview = overlay.querySelector('#stCoverLogoPreview');
    const customLogoInput = overlay.querySelector('#stCoverCustomLogo');
    const optionsToggle = overlay.querySelector('#stExportOptionsToggle');
    const optionsBody = overlay.querySelector('#stExportOptionsBody');
    const optionsChevron = overlay.querySelector('#stExportOptionsChevron');

    const syncCoverPanel = () => {
      if (coverPanel) coverPanel.style.display = coverEnabledEl && coverEnabledEl.checked ? 'grid' : 'none';
    };
    const syncLogoMode = () => {
      const mode = overlay.querySelector('input[name="stCoverLogoMode"]:checked');
      if (customLogoWrap) customLogoWrap.style.display = mode && mode.value === 'custom' ? 'block' : 'none';
    };
    const syncOptionsPanel = () => {
      if (!optionsBody || !optionsChevron) return;
      const open = optionsBody.style.display !== 'none';
      optionsBody.style.display = open ? 'none' : 'block';
      optionsChevron.style.transform = open ? 'rotate(0deg)' : 'rotate(180deg)';
    };
    if (coverEnabledEl) coverEnabledEl.addEventListener('change', syncCoverPanel);
    if (optionsToggle) optionsToggle.addEventListener('click', syncOptionsPanel);
    overlay.querySelectorAll('input[name="stCoverLogoMode"]').forEach((el) => el.addEventListener('change', syncLogoMode));
    if (customLogoInput) {
      customLogoInput.addEventListener('change', () => {
        const file = customLogoInput.files && customLogoInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          customLogoDataUrl = String(reader.result || '');
          if (logoPreview && customLogoDataUrl) {
            logoPreview.innerHTML = `<img src="${customLogoDataUrl.replace(/"/g, '&quot;')}" alt="" style="max-height:52px;max-width:220px;border-radius:8px;border:1px solid #e2e8f0;" />`;
          }
        };
        reader.readAsDataURL(file);
      });
    }
    if (customLogoDataUrl && logoPreview) {
      logoPreview.innerHTML = `<img src="${customLogoDataUrl.replace(/"/g, '&quot;')}" alt="" style="max-height:52px;max-width:220px;border-radius:8px;border:1px solid #e2e8f0;" />`;
    }

    const close = () => overlay.remove();
    overlay.querySelector('#stReportCancelBtn').addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    overlay.querySelector('#stReportExportBtn').addEventListener('click', () => {
      const checked = Array.from(overlay.querySelectorAll('input[data-section-id]:checked'))
        .map((el) => el.getAttribute('data-section-id'));
      if (!checked.length) return;
      const logoMode = overlay.querySelector('input[name="stCoverLogoMode"]:checked');
      const cover = {
        enabled: !!(coverEnabledEl && coverEnabledEl.checked),
        title: (overlay.querySelector('#stCoverTitle') || {}).value || '',
        subtitle: (overlay.querySelector('#stCoverSubtitle') || {}).value || '',
        subject: (overlay.querySelector('#stCoverSubject') || {}).value || '',
        author: (overlay.querySelector('#stCoverAuthor') || {}).value || '',
        organization: (overlay.querySelector('#stCoverOrg') || {}).value || '',
        preparedFor: (overlay.querySelector('#stCoverPreparedFor') || {}).value || '',
        reportDate: (overlay.querySelector('#stCoverDate') || {}).value || '',
        description: (overlay.querySelector('#stCoverDescription') || {}).value || '',
        includeLogo: !!(overlay.querySelector('#stCoverIncludeLogo') && overlay.querySelector('#stCoverIncludeLogo').checked),
        useBrandLogo: !logoMode || logoMode.value !== 'custom',
        customLogoDataUrl: customLogoDataUrl,
        coverBackground: (overlay.querySelector('#stCoverBackground') || {}).value || 'statistico-dark',
        aiDescriptionPerSection: false,
        aiInterpretationPerSection: false,
        optionsExpanded: optionsBody ? optionsBody.style.display !== 'none' : false
      };
      try {
        const { title, subject, description, reportDate, ...prefs } = cover;
        localStorage.setItem('statistico-export-cover', JSON.stringify(prefs));
      } catch (_) {}
      close();
      onConfirm(checked, cover);
    });
  },

  _captureLiveReportSnapshot() {
    const headClone = document.head ? document.head.cloneNode(true) : document.createElement('head');
    headClone.querySelectorAll('script, noscript').forEach((node) => node.remove());
    const bodyClone = document.body ? document.body.cloneNode(true) : document.createElement('body');
    bodyClone.querySelectorAll('script, noscript, #stExportProgressOverlay, #stReportExportOverlay, [data-planning-only]').forEach((node) => node.remove());
    this._prepareExportSnapshotBody(bodyClone);
    const primary = bodyClone.querySelector('.right-col') || bodyClone;
    const payload = primary === bodyClone ? bodyClone.innerHTML : primary.outerHTML;
    return '<!DOCTYPE html><html><head><meta charset="utf-8">' + headClone.innerHTML + '</head><body>' + payload + '</body></html>';
  },

  _exportSegmentationReport() {
    const split = globalThis.__segmentationProduct === 'split';
    const changeOn = !!globalThis.__segmentationChangeEnabled;
    const file = 'segmentation/segmentation-results.html';
    const sections = split
      ? [{ id: 'drivers', label: 'Split Index™', file: file }, { id: 'standardized', label: 'Standardized Split Index', file: file }].concat(globalThis.__segmentationPeriodsOn ? [{ id: 'periods', label: 'Across periods', file: file }] : [])
      : [
          { id: 'overview', label: 'Overview', file: file },
          { id: 'groups', label: 'Group Comparison', file: file }
        ].concat(changeOn ? [{ id: 'change', label: 'Change', file: file }] : []);
    const title = globalThis.__segmentationTitle || (split ? 'Split Index™' : 'Loyalty Matrix');
    this.pickReportSections(sections, (selectedIds, cover) => {
      const selected = sections.filter((section) => selectedIds.includes(String(section.id)));
      this._downloadSegmentationReport(selected, cover, title);
    }, {
      coverDefaults: {
        title: title + ' Report',
        subtitle: 'Statistico Interactive',
        subject: title,
        description: 'Survey results from the active workbook range.'
      }
    });
  },

  async _downloadSegmentationReport(selected, cover, title) {
    const escMap = { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' };
    const esc = (value) => String(value == null ? '' : value).replace(/[<>&"]/g, (ch) => escMap[ch]);
    const escAttr = (value) => esc(value);
    const previous = globalThis.__segmentationActiveTab;
    const progress = document.createElement('div');
    progress.id = 'stExportProgressOverlay';
    progress.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:2147483400;display:flex;align-items:center;justify-content:center;padding:16px;';
    progress.innerHTML = '<div style="min-width:280px;max-width:440px;padding:16px 18px;border-radius:12px;background:#111827;color:#e5e7eb;">Preparing export…</div>';
    document.body.appendChild(progress);
    try {
      const snaps = [];
      for (let i = 0; i < selected.length; i += 1) {
        if (typeof window.switchTab === 'function' && selected[i].id !== globalThis.__segmentationActiveTab) {
          window.switchTab(selected[i].id);
          await new Promise((resolve) => setTimeout(resolve, 400));
        }
        snaps.push({ snapshotHtml: this._captureLiveReportSnapshot(), ok: true });
      }
      const built = this._buildSuccessfulExportSections(selected, snaps, esc, escAttr, { cover: cover || {} });
      if (!built.included.length) {
        alert('No sections could be captured for export.');
        return;
      }
      const logoDataUrl = cover && cover.enabled ? await this._resolveExportLogoDataUrl(cover) : '';
      const coverHtml = this._buildExportCoverPageHtml(cover, logoDataUrl, esc);
      const reportCss = 'body{font-family:Segoe UI,Arial,sans-serif;padding:24px;max-width:1120px;margin:auto;color:#0f172a}h1{margin-bottom:4px}h2{margin-top:28px}nav{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin:18px 0}section{page-break-inside:avoid;border-top:1px solid #e2e8f0;padding-top:14px}.meta{color:#475569;font-size:13px}.report-frame{width:100%;height:760px;border:1px solid #d1d5db;border-radius:10px;background:#fff}' + this._getExportCoverCss();
      const intro = cover && cover.enabled
        ? '<nav><strong>Included sections</strong><ol>' + built.toc + '</ol></nav>'
        : '<h1>' + esc(title) + ' Report</h1><p class="meta"><strong>Generated:</strong> ' + esc(new Date().toLocaleString()) + '</p><nav><strong>Included sections</strong><ol>' + built.toc + '</ol></nav>';
      const pageTitle = (cover && cover.enabled && cover.title) ? cover.title : (title + ' Report');
      const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(pageTitle) + '</title><style>' + reportCss + '</style></head><body>' + coverHtml + intro + built.html + '</body></html>';
      const stamp = new Date().toISOString().slice(0, 19).replace(/[-T:]/g, '');
      const blob = new Blob([html], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = title.replace(/[^a-z0-9]+/gi, '_') + '_Report_' + stamp + '.html';
      document.body.appendChild(link);
      link.click();
      setTimeout(() => { URL.revokeObjectURL(url); link.remove(); }, 1000);
    } finally {
      if (previous && typeof window.switchTab === 'function' && previous !== globalThis.__segmentationActiveTab) {
        window.switchTab(previous);
      }
      const overlay = document.getElementById('stExportProgressOverlay');
      if (overlay) overlay.remove();
    }
  },

  _buildSuccessfulExportSections(selected, snapshotResults, esc, escAttr, exportOptions = {}) {
    const wantDesc = !!(exportOptions.cover && exportOptions.cover.aiDescriptionPerSection);
    const wantInterp = !!(exportOptions.cover && exportOptions.cover.aiInterpretationPerSection);
    const sectionAi = exportOptions.sectionAi || {};
    const included = [];
    selected.forEach((s, i) => {
      const snap = snapshotResults[i] || { ok: false, snapshotHtml: '' };
      if (!s.file || snap.noFile || !snap.ok || !snap.snapshotHtml) return;
      included.push({ section: s, snap });
    });
    const toc = included.map((row, i) => `<li><a href="#sec_${i + 1}">${esc(row.section.label)}</a></li>`).join('');
    const html = included.map((row, i) => {
      const sid = String(row.section.id);
      const ai = sectionAi[sid] || {};
      const aiBlocks = [];
      if (wantDesc && ai.description) {
        aiBlocks.push(`<div class="export-ai-block"><strong>AI Description</strong>${esc(ai.description)}</div>`);
      }
      if (wantInterp && ai.interpretation) {
        aiBlocks.push(`<div class="export-ai-block"><strong>AI Interpretation</strong>${esc(ai.interpretation)}</div>`);
      }
      const aiHtml = aiBlocks.length ? `<div class="export-section-ai">${aiBlocks.join('')}</div>` : '';
      return `
      <section id="sec_${i + 1}">
        <h2>${i + 1}. ${esc(row.section.label)}</h2>
        ${aiHtml}
        <iframe class="report-frame" srcdoc="${escAttr(row.snap.snapshotHtml)}"></iframe>
      </section>
    `;
    }).join('');
    return { included, toc, html };
  },

  _ensurePlainTabUnderlineStyles() {
    const id = 'statistico-tab-underline-fix';
    let style = document.getElementById(id);
    if (!style) {
      style = document.createElement('style');
      style.id = id;
      document.head.appendChild(style);
    }
    style.textContent = [
      '.overview-subtab-btn.active::before,',
      '.ws-mode-bar--slant .ws-mode-tab.active::before {',
      '  background: #ffffff !important;',
      '  box-shadow: none !important;',
      '}',
      'html[data-theme="light"] .overview-subtab-btn.active::before,',
      'html[data-theme="light"] .ws-mode-bar--slant .ws-mode-tab.active::before {',
      '  background: #ffffff !important;',
      '  box-shadow: none !important;',
      '}',
      '.ws-mode-bar--attached:not(.ws-mode-bar--slant) .ws-tab-indicator,',
      '.ws-mode-bar--attached:not(.ws-mode-bar--slant) .ws-tab-cluster.has-active .ws-tab-indicator {',
      '  display: none !important;',
      '  opacity: 0 !important;',
      '  height: 0 !important;',
      '}',
      '',
      '/* Connected workspace tabs — dark inactive, white active panel bridge */',
      '.ws-mode-bar--connected:not(.uni-view-tabs):not(.view-switcher-bar) {',
      '  --ws-connected-tab-active-h: 56px;',
      '  --ws-connected-tab-inactive-h: calc(var(--ws-connected-tab-active-h) * 0.9);',
      '}',
      '.ws-mode-bar--connected.ws-mode-bar--attached:not(.uni-view-tabs):not(.view-switcher-bar) {',
      '  align-items: flex-end !important;',
      '  padding: 10px 16px 0 !important;',
      '  border-bottom: 3px solid #8b5cf6 !important;',
      '  background: var(--surface-1, #1a1f2e) !important;',
      '}',
      '.ws-shell:has(.ws-mode-bar--connected:not(.uni-view-tabs):not(.view-switcher-bar)) {',
      '  border: none !important;',
      '  border-radius: 0 !important;',
      '}',
      '.ws-shell:has(.ws-mode-bar--connected:not(.uni-view-tabs):not(.view-switcher-bar)) > .ws-body {',
      '  background: var(--surface-1, #1a1f2e) !important;',
      '  border: none !important;',
      '  border-radius: 0 !important;',
      '  margin-top: 0 !important;',
      '}',
      '.ws-mode-bar--connected:not(.uni-view-tabs):not(.view-switcher-bar) .ws-tab-cluster {',
      '  align-items: flex-end !important;',
      '  background: transparent !important;',
      '  border: none !important;',
      '  box-shadow: none !important;',
      '  padding: 0 !important;',
      '  gap: 10px !important;',
      '}',
      '.ws-mode-bar--connected:not(.uni-view-tabs):not(.view-switcher-bar) .ws-mode-tab:not(.active) {',
      '  box-sizing: border-box !important;',
      '  height: var(--ws-connected-tab-inactive-h) !important;',
      '  min-height: var(--ws-connected-tab-inactive-h) !important;',
      '  max-height: var(--ws-connected-tab-inactive-h) !important;',
      '  padding: 8px 18px 10px !important;',
      '  background: linear-gradient(180deg, #232b3a 0%, #151b28 100%) !important;',
      '  border: 1px solid rgba(255, 255, 255, 0.1) !important;',
      '  border-bottom-color: transparent !important;',
      '  border-radius: 8px 8px 0 0 !important;',
      '  color: rgba(226, 232, 240, 0.9) !important;',
      '  margin-bottom: 0 !important;',
      '  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05) !important;',
      '}',
      '.ws-mode-bar--connected:not(.uni-view-tabs):not(.view-switcher-bar) .ws-mode-tab:not(.active) .ws-tab-label {',
      '  color: rgba(226, 232, 240, 0.92) !important;',
      '  font-size: 12px !important;',
      '  font-weight: 600 !important;',
      '}',
      '.ws-mode-bar--connected:not(.uni-view-tabs):not(.view-switcher-bar) .ws-mode-tab:not(.active) .ws-tab-sub {',
      '  color: rgba(148, 163, 184, 0.88) !important;',
      '}',
      '.ws-mode-bar--connected:not(.uni-view-tabs):not(.view-switcher-bar) .ws-mode-tab:not(.active) > i {',
      '  color: #a78bfa !important;',
      '  opacity: 0.85 !important;',
      '}',
      '.ws-mode-bar--connected:not(.uni-view-tabs):not(.view-switcher-bar) .ws-mode-tab.active {',
      '  position: relative !important;',
      '  box-sizing: border-box !important;',
      '  background: #ffffff !important;',
      '  background-image: none !important;',
      '  border: 3px solid #8b5cf6 !important;',
      '  border-bottom: 3px solid var(--surface-1, #1a1f2e) !important;',
      '  border-radius: 8px 8px 0 0 !important;',
      '  margin-bottom: -3px !important;',
      '  padding: 10px 18px 12px !important;',
      '  height: var(--ws-connected-tab-active-h) !important;',
      '  min-height: var(--ws-connected-tab-active-h) !important;',
      '  max-height: var(--ws-connected-tab-active-h) !important;',
      '  z-index: 2 !important;',
      '  color: #0f172a !important;',
      '  box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.12) !important;',
      '}',
      '.ws-mode-bar--connected:not(.uni-view-tabs):not(.view-switcher-bar) .ws-mode-tab.active .ws-tab-text {',
      '  gap: 3px !important;',
      '}',
      '.ws-mode-bar--connected:not(.uni-view-tabs):not(.view-switcher-bar) .ws-mode-tab.active .ws-tab-label {',
      '  color: #0f172a !important;',
      '  font-size: 14.5px !important;',
      '  font-weight: 800 !important;',
      '  line-height: 1.15 !important;',
      '}',
      '.ws-mode-bar--connected:not(.uni-view-tabs):not(.view-switcher-bar) .ws-mode-tab.active .ws-tab-sub {',
      '  color: #475569 !important;',
      '  line-height: 1.15 !important;',
      '  margin-bottom: 0 !important;',
      '}',
      '.ws-mode-bar--connected:not(.uni-view-tabs):not(.view-switcher-bar) .ws-mode-tab.active > i {',
      '  color: #7c3aed !important;',
      '  opacity: 1 !important;',
      '}',
      '',
      '/* View switcher — current state vs actionable alternatives */',
      '.uni-view-tabs.ws-mode-bar--connected.ws-mode-bar--attached,',
      '.view-switcher-bar.ws-mode-bar--connected.ws-mode-bar--attached {',
      '  align-items: stretch !important;',
      '  justify-content: flex-start !important;',
      '  width: auto !important;',
      '  max-width: 100% !important;',
      '  min-height: 0 !important;',
      '  padding: 0 !important;',
      '  border: none !important;',
      '  background: transparent !important;',
      '  flex-wrap: nowrap !important;',
      '}',
      '.view-switcher {',
      '  align-items: flex-start !important;',
      '}',
      '.view-switcher-row {',
      '  display: grid !important;',
      '  grid-template-columns: auto minmax(0, 1fr) !important;',
      '  grid-template-areas: "kicker ." "tabs desc" !important;',
      '  align-items: center !important;',
      '  justify-content: start !important;',
      '  column-gap: 28px !important;',
      '  row-gap: 4px !important;',
      '  width: 100% !important;',
      '}',
      '.view-switcher-kicker {',
      '  grid-area: kicker !important;',
      '  justify-self: start !important;',
      '}',
      '.statistico-shell.statistico-shell--with-views {',
      '  margin-bottom: 1cm !important;',
      '}',
      '.view-switcher-row > .ws-mode-bar,',
      '.view-switcher-row > .view-switcher-bar {',
      '  grid-area: tabs !important;',
      '  justify-self: start !important;',
      '}',
      '.view-switcher-desc,',
      '.view-switcher-row .uni-view-caption {',
      '  grid-area: desc !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-tab-cluster,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-tab-cluster {',
      '  display: grid !important;',
      '  grid-auto-flow: column !important;',
      '  grid-auto-columns: max-content !important;',
      '  align-items: stretch !important;',
      '  justify-content: start !important;',
      '  width: max-content !important;',
      '  min-width: 0 !important;',
      '  max-width: 100% !important;',
      '  height: auto !important;',
      '  max-height: none !important;',
      '  padding: 0 !important;',
      '  gap: 8px !important;',
      '  border-radius: 0 !important;',
      '  background: transparent !important;',
      '  border: none !important;',
      '  box-shadow: none !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab {',
      '  flex: 0 0 auto !important;',
      '  box-sizing: border-box !important;',
      '  height: 46px !important;',
      '  min-height: 46px !important;',
      '  max-height: 46px !important;',
      '  min-width: 132px !important;',
      '  margin: 0 !important;',
      '  padding: 0 16px 0 18px !important;',
      '  border-radius: 10px !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab:not(.active),',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab:not(.active) {',
      '  background: linear-gradient(180deg, rgba(42, 54, 82, 0.88) 0%, rgba(18, 26, 42, 0.82) 100%) !important;',
      '  background-image: linear-gradient(180deg, rgba(42, 54, 82, 0.88) 0%, rgba(18, 26, 42, 0.82) 100%) !important;',
      '  border: 1px solid rgba(167, 139, 250, 0.42) !important;',
      '  color: #e2e8f0 !important;',
      '  cursor: pointer !important;',
      '  opacity: 0.88 !important;',
      '  filter: none !important;',
      '  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab:not(.active) .ws-tab-label,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab:not(.active) .ws-tab-label {',
      '  color: #e2e8f0 !important;',
      '  font-size: 13.5px !important;',
      '  font-weight: 650 !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab:not(.active) > i,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab:not(.active) > i {',
      '  color: #c4b5fd !important;',
      '  opacity: 1 !important;',
      '  font-size: 14px !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab:not(.active):hover,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab:not(.active):hover {',
      '  background: linear-gradient(180deg, rgba(92, 72, 196, 0.42) 0%, rgba(28, 36, 62, 0.95) 100%) !important;',
      '  background-image: linear-gradient(180deg, rgba(92, 72, 196, 0.42) 0%, rgba(28, 36, 62, 0.95) 100%) !important;',
      '  border-color: rgba(196, 181, 253, 0.95) !important;',
      '  color: #ffffff !important;',
      '  opacity: 1 !important;',
      '  filter: none !important;',
      '  transform: translateY(-2px) !important;',
      '  box-shadow: 0 10px 22px rgba(124, 92, 255, 0.38), 0 0 0 1px rgba(196, 181, 253, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.18) !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active {',
      '  isolation: isolate !important;',
      '  overflow: visible !important;',
      '  background: rgba(124, 92, 255, 0.34) !important;',
      '  background-image: none !important;',
      '  border: 1px solid rgba(196, 181, 253, 0.72) !important;',
      '  color: #ede9fe !important;',
      '  cursor: default !important;',
      '  font-weight: 650 !important;',
      '  opacity: 1 !important;',
      '  filter: none !important;',
      '  box-shadow: 0 0 14px rgba(124, 92, 255, 0.42), 0 0 28px rgba(124, 92, 255, 0.18), inset 0 0 0 1px rgba(167, 139, 250, 0.22) !important;',
      '  transform: none !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab > :not(.view-switcher-glow),',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab > :not(.view-switcher-glow) {',
      '  position: relative !important;',
      '  z-index: 1 !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab .view-switcher-glow,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab .view-switcher-glow {',
      '  display: none;',
      '  position: absolute;',
      '  inset: 0;',
      '  border-radius: inherit;',
      '  overflow: hidden;',
      '  pointer-events: none;',
      '  z-index: 0;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-glow,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-glow {',
      '  display: block !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-glow::before,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-glow::before {',
      '  content: "" !important;',
      '  display: block !important;',
      '  position: absolute !important;',
      '  top: 50% !important;',
      '  left: 50% !important;',
      '  width: 220px !important;',
      '  height: 220px !important;',
      '  border-radius: 50% !important;',
      '  background: conic-gradient(from 0deg, rgba(196, 181, 253, 0.55) 0%, rgba(120, 200, 255, 0.38) 22%, transparent 40%, transparent 100%) !important;',
      '  animation: view-switcher-rotate-glow 8s linear infinite !important;',
      '  mix-blend-mode: screen;',
      '  opacity: 0.95;',
      '  pointer-events: none;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-glow::after,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-glow::after {',
      '  content: "" !important;',
      '  display: block !important;',
      '  position: absolute !important;',
      '  inset: 5px !important;',
      '  border-radius: inherit !important;',
      '  background: radial-gradient(circle at 28% 18%, rgba(255, 255, 255, 0.18) 0%, rgba(167, 139, 250, 0.12) 38%, transparent 72%) !important;',
      '  animation: view-switcher-pulse-inner 4.5s ease-in-out infinite !important;',
      '  pointer-events: none;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active .ws-tab-label,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active .ws-tab-label {',
      '  color: #ede9fe !important;',
      '  font-size: 13.5px !important;',
      '  font-weight: 650 !important;',
      '  line-height: 1 !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active > i,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active > i {',
      '  color: #c4b5fd !important;',
      '  opacity: 1 !important;',
      '  font-size: 14px !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active::after,',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active:not(:last-child)::after,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active::after {',
      '  display: none !important;',
      '  content: none !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab .ws-tab-sub,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab .ws-tab-sub {',
      '  display: none !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab .view-switcher-check,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab .view-switcher-check {',
      '  display: none !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab .view-switcher-go,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab .view-switcher-go {',
      '  display: inline-flex !important;',
      '  color: #c4b5fd !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-go,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-go {',
      '  display: none !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-check,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-check {',
      '  display: inline-flex !important;',
      '  color: #ddd6fe !important;',
      '}',
      'html[data-theme="light"] .uni-view-tabs.ws-mode-bar--connected .ws-tab-cluster,',
      'html[data-theme="light"] .view-switcher-bar.ws-mode-bar--connected .ws-tab-cluster {',
      '  background: transparent !important;',
      '  border: none !important;',
      '  box-shadow: none !important;',
      '}',
      'html[data-theme="light"] .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab:not(.active),',
      'html[data-theme="light"] .view-switcher-bar.ws-mode-bar--connected .ws-mode-tab:not(.active) {',
      '  background: #ffffff !important;',
      '  background-image: none !important;',
      '  border-color: #C5D0DC !important;',
      '  color: #2C3E50 !important;',
      '  opacity: 1 !important;',
      '  filter: none !important;',
      '  box-shadow: none !important;',
      '}',
      'html[data-theme="light"] .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab:not(.active) .ws-tab-label,',
      'html[data-theme="light"] .view-switcher-bar.ws-mode-bar--connected .ws-mode-tab:not(.active) .ws-tab-label {',
      '  color: #2C3E50 !important;',
      '}',
      'html[data-theme="light"] .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab:not(.active) > i,',
      'html[data-theme="light"] .view-switcher-bar.ws-mode-bar--connected .ws-mode-tab:not(.active) > i {',
      '  color: #0E8A8A !important;',
      '}',
      'html[data-theme="light"] .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab:not(.active):hover,',
      'html[data-theme="light"] .view-switcher-bar.ws-mode-bar--connected .ws-mode-tab:not(.active):hover {',
      '  background: #E6F4F4 !important;',
      '  background-image: none !important;',
      '  border-color: #0E8A8A !important;',
      '  opacity: 1 !important;',
      '  filter: none !important;',
      '  box-shadow: none !important;',
      '}',
      'html[data-theme="light"] .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active,',
      'html[data-theme="light"] .view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active {',
      '  background: #0D2137 !important;',
      '  background-image: none !important;',
      '  border-color: #0D2137 !important;',
      '  color: #ffffff !important;',
      '  opacity: 1 !important;',
      '  filter: none !important;',
      '  box-shadow: none !important;',
      '}',
      'html[data-theme="light"] .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-glow::before,',
      'html[data-theme="light"] .view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-glow::before {',
      '  display: none !important;',
      '}',
      'html[data-theme="light"] .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active .ws-tab-label,',
      'html[data-theme="light"] .view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active .ws-tab-label {',
      '  color: #ffffff !important;',
      '}',
      'html[data-theme="light"] .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active > i,',
      'html[data-theme="light"] .view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active > i {',
      '  color: #ffffff !important;',
      '}',
      '@keyframes view-switcher-rotate-glow {',
      '  from { transform: translate(-50%, -50%) rotate(0deg); }',
      '  to { transform: translate(-50%, -50%) rotate(360deg); }',
      '}',
      '@keyframes view-switcher-pulse-inner {',
      '  0%, 100% { opacity: 0.4; transform: scale(0.96); }',
      '  50% { opacity: 0.75; transform: scale(1.05); }',
      '}',
      '@keyframes view-switcher-cta-hint {',
      '  0% { transform: translateY(0); filter: brightness(1); }',
      '  40% { transform: translateY(-3px); filter: brightness(1.14); box-shadow: 0 10px 22px rgba(124, 92, 255, 0.42), 0 0 0 1px rgba(196, 181, 253, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.18); }',
      '  100% { transform: translateY(0); filter: brightness(1); }',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.view-switcher-cta-hint:not(.active),',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.view-switcher-cta-hint:not(.active) {',
      '  animation: view-switcher-cta-hint 0.95s ease-out 1 both;',
      '}',
      '@media (prefers-reduced-motion: reduce) {',
      '  .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.view-switcher-cta-hint:not(.active),',
      '  .view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.view-switcher-cta-hint:not(.active) {',
      '    animation: none !important;',
      '  }',
      '  .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab:not(.active):hover,',
      '  .view-switcher-bar.ws-mode-bar--connected .ws-mode-tab:not(.active):hover {',
      '    transform: none !important;',
      '  }',
      '  .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-glow::before,',
      '  .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-glow::after,',
      '  .view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-glow::before,',
      '  .view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-glow::after {',
      '    animation: none !important;',
      '  }',
      '}',
      '',
      '/* Invitation pass: parallel views, brief glow, Similarity Profile cue */',
      '.view-switcher-desc, .view-switcher-row .uni-view-caption {',
      '  max-width: 420px !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab:not(.active),',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab:not(.active) {',
      '  opacity: 1 !important;',
      '  border: 1px solid rgba(196, 181, 253, 0.62) !important;',
      '  color: #f8fafc !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab:not(.active) .ws-tab-label,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab:not(.active) .ws-tab-label {',
      '  color: #f8fafc !important;',
      '  font-weight: 700 !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active {',
      '  box-shadow: 0 0 8px rgba(124, 92, 255, 0.22), inset 0 0 0 1px rgba(167, 139, 250, 0.16) !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-glow,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active .view-switcher-glow {',
      '  display: none !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active.view-switcher-just-selected .view-switcher-glow,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active.view-switcher-just-selected .view-switcher-glow {',
      '  display: block !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active.view-switcher-just-selected .view-switcher-glow::before,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active.view-switcher-just-selected .view-switcher-glow::before {',
      '  opacity: 0.55 !important;',
      '  animation: view-switcher-rotate-glow 1.15s linear 1 !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active.view-switcher-just-selected .view-switcher-glow::after,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active.view-switcher-just-selected .view-switcher-glow::after {',
      '  animation: view-switcher-pulse-inner 1.15s ease-out 1 !important;',
      '}',
      '.uni-view-tabs.ws-mode-bar--connected .ws-mode-tab .view-switcher-go,',
      '.view-switcher-bar.ws-mode-bar--connected .ws-mode-tab .view-switcher-go {',
      '  display: none !important;',
      '}',
      '.ws-mode-tab.ws-tab--sim-profile {',
      '  min-width: max-content !important;',
      '}',
      '.ws-tab-help-i {',
      '  display: inline-flex !important;',
      '  align-items: center !important;',
      '  justify-content: center !important;',
      '  width: 16px !important;',
      '  height: 16px !important;',
      '  margin-left: 6px !important;',
      '  padding: 0 !important;',
      '  flex-shrink: 0 !important;',
      '  border: 1px solid rgba(120, 200, 255, 0.45) !important;',
      '  border-radius: 999px !important;',
      '  color: #78c8ff !important;',
      '  background: rgba(120, 200, 255, 0.08) !important;',
      '  font-size: 10px !important;',
      '  font-weight: 700 !important;',
      '  line-height: 1 !important;',
      '  cursor: pointer !important;',
      '}',
      '.ws-tab-badge {',
      '  display: inline-flex !important;',
      '  align-items: center !important;',
      '  margin-left: 6px !important;',
      '  padding: 2px 6px !important;',
      '  border-radius: 999px !important;',
      '  font-size: 8px !important;',
      '  font-weight: 800 !important;',
      '  letter-spacing: .1em !important;',
      '  line-height: 1 !important;',
      '  color: #082f49 !important;',
      '  background: linear-gradient(180deg, #a5f3fc 0%, #22d3ee 100%) !important;',
      '  box-shadow: 0 0 0 1px rgba(103, 232, 249, 0.35) !important;',
      '  white-space: nowrap !important;',
      '}',
      '.ws-mode-tab.ws-tab-invite:not(.active) {',
      '  border-color: rgba(103, 232, 249, 0.78) !important;',
      '  box-shadow: 0 0 10px rgba(103, 232, 249, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.1) !important;',
      '  animation: ws-tab-invite-shimmer 1.6s ease-out 1 both !important;',
      '}',
      '@keyframes ws-tab-invite-shimmer {',
      '  0% { box-shadow: 0 0 0 0 rgba(103, 232, 249, 0); }',
      '  40% { box-shadow: 0 0 14px rgba(103, 232, 249, 0.42), 0 0 0 1px rgba(103, 232, 249, 0.7); }',
      '  100% { box-shadow: 0 0 8px rgba(103, 232, 249, 0.18); }',
      '}',
      'html[data-theme="light"] .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab:not(.active),',
      'html[data-theme="light"] .view-switcher-bar.ws-mode-bar--connected .ws-mode-tab:not(.active) {',
      '  opacity: 1 !important;',
      '  border-color: #C5D0DC !important;',
      '  color: #2C3E50 !important;',
      '}',
      'html[data-theme="light"] .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab:not(.active) .ws-tab-label,',
      'html[data-theme="light"] .view-switcher-bar.ws-mode-bar--connected .ws-mode-tab:not(.active) .ws-tab-label {',
      '  color: #2C3E50 !important;',
      '}',
      'html[data-theme="light"] .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active,',
      'html[data-theme="light"] .view-switcher-bar.ws-mode-bar--connected .ws-mode-tab.active {',
      '  box-shadow: none !important;',
      '}',
      '@media (prefers-reduced-motion: reduce) {',
      '  .ws-mode-tab.ws-tab-invite:not(.active),',
      '  .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active.view-switcher-just-selected .view-switcher-glow::before,',
      '  .uni-view-tabs.ws-mode-bar--connected .ws-mode-tab.active.view-switcher-just-selected .view-switcher-glow::after {',
      '    animation: none !important;',
      '  }',
      '}',
      '',
      '/* Generic chip tabs (non-connected) */',
      '.ws-mode-bar--attached:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab:not(.active),',
      '.ws-mode-bar:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab:not(.active) {',
      '  background: #dbe3ec !important;',
      '  background-image: linear-gradient(180deg, #e2e8f0 0%, #cbd5e1 100%) !important;',
      '  border: 1px solid #b8c4d4 !important;',
      '  color: #334155 !important;',
      '  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.45) !important;',
      '}',
      '.ws-mode-bar--attached:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab:not(.active) .ws-tab-label,',
      '.ws-mode-bar:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab:not(.active) .ws-tab-label {',
      '  color: #334155 !important;',
      '}',
      '.ws-mode-bar--attached:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab:not(.active) .ws-tab-sub,',
      '.ws-mode-bar:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab:not(.active) .ws-tab-sub {',
      '  color: #64748b !important;',
      '}',
      '.ws-mode-bar--attached:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab:not(.active) > i,',
      '.ws-mode-bar:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab:not(.active) > i {',
      '  color: #7c3aed !important;',
      '  opacity: 0.78 !important;',
      '}',
      '.ws-mode-bar--attached:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab:hover:not(.active),',
      '.ws-mode-bar:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab:hover:not(.active) {',
      '  background: #e8eef4 !important;',
      '  background-image: linear-gradient(180deg, #eef2f7 0%, #dde4ed 100%) !important;',
      '  border-color: #94a3b8 !important;',
      '  color: #1e293b !important;',
      '}',
      '.ws-mode-bar--attached:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab.active,',
      '.ws-mode-bar:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab.active {',
      '  background: #ffffff !important;',
      '  background-image: linear-gradient(165deg, #ffffff 0%, #f8fafc 40%, #fff7ed 100%) !important;',
      '  border-color: #8b5cf6 !important;',
      '  color: #0f172a !important;',
      '  box-shadow: 0 3px 14px rgba(0, 0, 0, 0.24), inset 0 1px 0 rgba(255, 255, 255, 1) !important;',
      '}',
      '.ws-mode-bar--attached:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab.active .ws-tab-label,',
      '.ws-mode-bar:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab.active .ws-tab-label {',
      '  color: #0f172a !important;',
      '}',
      '.ws-mode-bar--attached:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab.active .ws-tab-sub,',
      '.ws-mode-bar:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab.active .ws-tab-sub {',
      '  color: #475569 !important;',
      '}',
      '.ws-mode-bar--attached:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab.active > i,',
      '.ws-mode-bar:not(.ws-mode-bar--slant):not(.ws-mode-bar--connected) .ws-mode-tab.active > i {',
      '  color: #7c3aed !important;',
      '  opacity: 1 !important;',
      '}'
    ].join('\n');
    this._ensureContainedTabStyles();
  },

  _ensureContainedTabStyles() {
    const ver = this._TAB_ASSET_VER;
    const containedHref = this.resolveDialogUrl('shared-contained-tabs.css?v=' + ver);
    let contained = document.getElementById('statistico-contained-tabs-css');
    if (!contained) {
      contained = document.createElement('link');
      contained.id = 'statistico-contained-tabs-css';
      contained.rel = 'stylesheet';
    }
    contained.href = containedHref;
    const host = document.body || document.head;
    host.appendChild(contained);
  },

  _ensureLayoutDensityStyles() {
    const ver = this._TAB_ASSET_VER;
    const href = this.resolveDialogUrl('layout-density.css?v=' + ver);
    let link = document.getElementById('statistico-layout-density-css');
    if (!link) {
      link = document.createElement('link');
      link.id = 'statistico-layout-density-css';
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
    link.href = href;
  },

  /**
   * Two presentations of the same page: spacious (original large-monitor
   * layout, no overrides) and compact (laptop-class CSS viewports).
   * Measured on the available CSS viewport, never the physical screen.
   * Leaving compact needs a small margin so a dialog sitting on the
   * threshold does not flip back and forth while it is being resized.
   */
  _LAYOUT_DENSITY_LIMITS: { width: 1680, height: 860, hysteresis: 24 },
  _LAYOUT_DENSITY_OVERRIDE_KEY: 'statistico.layoutDensity.override',
  _LAYOUT_DIAGNOSTICS_ENABLED: false,

  _layoutDiagnosticsEnabled() {
    if (this._LAYOUT_DIAGNOSTICS_ENABLED) return true;
    try {
      const flag = new URLSearchParams(window.location.search).get('layoutDiag');
      return flag === '1' || flag === 'true';
    } catch (_e) {
      return false;
    }
  },

  resolveLayoutDensity(width, height, previous) {
    const w = (typeof width === 'number' && width > 0) ? width : (window.innerWidth || 0);
    const h = (typeof height === 'number' && height > 0) ? height : (window.innerHeight || 0);
    const lim = this._LAYOUT_DENSITY_LIMITS;
    const pad = previous === 'compact' ? lim.hysteresis : 0;
    return (w < lim.width + pad || h < lim.height + pad) ? 'compact' : 'spacious';
  },

  getLayoutDensityOverride() {
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('density');
      if (fromUrl === 'compact' || fromUrl === 'spacious' || fromUrl === 'auto') return fromUrl;
    } catch (_e) {}
    try {
      const stored = window.localStorage.getItem(this._LAYOUT_DENSITY_OVERRIDE_KEY);
      if (stored === 'compact' || stored === 'spacious') return stored;
    } catch (_e2) {}
    return 'auto';
  },

  setLayoutDensityOverride(mode) {
    const value = (mode === 'compact' || mode === 'spacious') ? mode : 'auto';
    try {
      if (value === 'auto') window.localStorage.removeItem(this._LAYOUT_DENSITY_OVERRIDE_KEY);
      else window.localStorage.setItem(this._LAYOUT_DENSITY_OVERRIDE_KEY, value);
    } catch (_e) {}
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('density')) {
        url.searchParams.delete('density');
        window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
      }
    } catch (_e2) {}
    this.applyLayoutDensity();
  },

  applyLayoutDensity(options) {
    const opts = options || {};
    const force = !!opts.force;
    const html = document.documentElement;
    const prev = html.getAttribute('data-density');
    const override = this.getLayoutDensityOverride();
    const density = opts.density
      || (override !== 'auto' ? override : this.resolveLayoutDensity(opts.width, opts.height, prev));
    const nextSource = override === 'auto' && !opts.density ? 'auto' : 'forced';
    const prevSource = html.getAttribute('data-density-source');
    html.setAttribute('data-density-source', nextSource);
    this._renderLayoutDiagnostics(density, override);
    // Compact → Auto at the same resolved density still has to drop a forced
    // fit. The diagnostic label changes before this return, so a no-op here
    // leaves the previous geometry in place.
    if (!force && prev === density) {
      if (prevSource !== nextSource) this._snapDensityChrome();
      if (prevSource !== nextSource && opts.reflow !== false && typeof window.fitLayout === 'function') {
        try { window.fitLayout(); } catch (_eFitSame) {}
      }
      return density;
    }
    html.setAttribute('data-density', density);
    try {
      window.dispatchEvent(new CustomEvent('statistico:densitychange', { detail: { density: density, previous: prev } }));
    } catch (_e) {}
    // After listeners toggle the workspace class, or the width transition
    // keeps the previous mode's used width.
    this._snapDensityChrome();
    if (opts.reflow !== false) {
      try { this._fitResultsToOneView(); } catch (_e2) {}
      if (typeof window.fitLayout === 'function') {
        try { window.fitLayout(); } catch (_eFit) {}
      }
      if (window.Highcharts && Array.isArray(Highcharts.charts)) {
        Highcharts.charts.forEach((chart) => {
          try { if (chart && chart.reflow) chart.reflow(); } catch (_e3) {}
        });
      }
    }
    return density;
  },

  // The sidebar width transitions between token values. Changing the token
  // mid-transition leaves the used width on the previous mode.
  _snapDensityChrome() {
    const nav = document.querySelector('.sb-nav');
    if (!nav) return;
    const prev = nav.style.transition;
    nav.style.transition = 'none';
    void nav.offsetWidth;
    nav.style.transition = prev;
  },

  _installLayoutDensityWatcher() {
    this._ensureLayoutDensityStyles();
    this.applyLayoutDensity({ reflow: false });
    if (this._layoutDensityWatcherInstalled) return;
    this._layoutDensityWatcherInstalled = true;
    const onResize = () => {
      if (this._layoutDensityTimer) clearTimeout(this._layoutDensityTimer);
      this._layoutDensityTimer = setTimeout(() => {
        this.applyLayoutDensity();
      }, 80);
    };
    window.addEventListener('resize', onResize);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', onResize);
    }
    // Moving the dialog to a monitor with another Windows scale changes the
    // device pixel ratio, which does not always fire a resize on its own.
    const watchPixelRatio = () => {
      if (!window.matchMedia) return;
      const mq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      const onChange = () => {
        if (mq.removeEventListener) mq.removeEventListener('change', onChange);
        onResize();
        watchPixelRatio();
      };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
    };
    watchPixelRatio();
    window.addEventListener('storage', (e) => {
      if (e.key === this._LAYOUT_DENSITY_OVERRIDE_KEY) this.applyLayoutDensity();
    });
  },

  _renderLayoutDiagnostics(density, override) {
    if (!this._layoutDiagnosticsEnabled() || !document.body) return;
    if (/[?&]embed=1(&|$)/.test(window.location.search)) return;
    let box = document.getElementById('stLayoutDiag');
    if (!box) {
      box = document.createElement('div');
      box.id = 'stLayoutDiag';
      box.className = 'st-layout-diag';
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', 'Layout diagnostics (temporary)');
      box.innerHTML =
        '<span class="st-layout-diag__title">Layout</span>'
        + '<span class="st-layout-diag__modes" role="radiogroup" aria-label="Layout mode">'
        + '<button type="button" data-layout-mode="auto">Auto</button>'
        + '<button type="button" data-layout-mode="compact">Compact</button>'
        + '<button type="button" data-layout-mode="spacious">Spacious</button>'
        + '</span>'
        + '<span class="st-layout-diag__readout" id="stLayoutDiagReadout"></span>';
      box.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-layout-mode]');
        if (btn) this.setLayoutDensityOverride(btn.getAttribute('data-layout-mode'));
      });
      document.body.appendChild(box);
    }
    box.setAttribute('data-density', density);
    box.querySelectorAll('button[data-layout-mode]').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-layout-mode') === override ? 'true' : 'false');
    });
    const readout = document.getElementById('stLayoutDiagReadout');
    if (readout) {
      const w = window.innerWidth || 0;
      const h = window.innerHeight || 0;
      const dpr = window.devicePixelRatio || 1;
      const scr = window.screen ? `${window.screen.width}\u00D7${window.screen.height}` : '?';
      const lim = this._LAYOUT_DENSITY_LIMITS;
      readout.innerHTML =
        `<b>${density}</b> (${override === 'auto' ? 'auto' : 'forced'})`
        + ` \u00B7 viewport ${w}\u00D7${h}`
        + ` \u00B7 scale ${Math.round(dpr * 100)}%`
        + ` \u00B7 screen ${scr}`
        + ` \u00B7 compact if &lt;${lim.width}\u00D7${lim.height}`;
    }
  },

  _ensureMinimalStyles() {
    const ver = this._TAB_ASSET_VER;
    const href = this.resolveDialogUrl('shared-minimal.css?v=' + ver);
    let link = document.getElementById('statistico-minimal-css');
    if (link) {
      link.href = href;
    } else {
      link = document.createElement('link');
      link.id = 'statistico-minimal-css';
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
    }
  },

  _ensureHighchartsThemeStyles() {
    const ver = this._TAB_ASSET_VER;
    const href = this.resolveDialogUrl('highcharts-theme.css?v=' + ver);
    let link = document.getElementById('statistico-hc-theme-css');
    if (!link) {
      link = document.createElement('link');
      link.id = 'statistico-hc-theme-css';
      link.rel = 'stylesheet';
    }
    link.href = href;
    const host = document.body || document.head;
    host.appendChild(link);
  },

  _ensureWorkspaceTabAssets() {
    const ver = this._TAB_ASSET_VER;
    let link = document.getElementById('statistico-ws-tabs-css');
    const cssHref = this.resolveDialogUrl('shared-workspace-tabs.css?v=' + ver);
    if (link) {
      link.href = cssHref;
    } else {
      link = document.createElement('link');
      link.id = 'statistico-ws-tabs-css';
      link.rel = 'stylesheet';
      link.href = cssHref;
      document.head.appendChild(link);
    }

    this._ensureContainedTabStyles();

    const runInit = () => {
      try {
        if (globalThis.StatisticoWorkspaceTabs) {
          globalThis.StatisticoWorkspaceTabs.init();
        }
      } catch (_e) {}
    };

    if (!document.getElementById('statistico-ws-tabs-js') && !globalThis.StatisticoWorkspaceTabs) {
      const script = document.createElement('script');
      script.id = 'statistico-ws-tabs-js';
      script.src = this.resolveDialogUrl('shared-workspace-tabs.js?v=' + ver);
      script.onload = runInit;
      document.head.appendChild(script);
    } else {
      runInit();
    }
    this._ensureHighchartsThemeStyles();
  },

  _ensureUnivariateWorkspaceTabAssets() {
    this._ensureWorkspaceTabAssets();
  },

  _getUnivariateResultsViewTabs(section) {
    if (!section || !Array.isArray(section.tabs) || !section.tabs.length) return [];
    if (this.currentView === 'boxplot' || this.currentView === 'outlier-impact') {
      const onBox = this.currentView === 'boxplot';
      return [
        { tabKey: 'boxplot-outliers', label: 'Outliers', icon: 'fa-circle-exclamation', panel: 'outliers', panelId: 'boxplotPanel-outliers', inPage: onBox },
        { tabKey: 'outlier-impact', label: 'Impact', icon: 'fa-bolt', view: 'outlier-impact', file: 'univariate/outlier-impact.html' }
      ];
    }
    const limit = typeof section.resultTabLimit === 'number' ? section.resultTabLimit : 3;
    return section.tabs.slice(0, limit);
  },

  _shouldShowUnivariateResultsTabs(activeSection) {
    const viewTabs = this._getUnivariateResultsViewTabs(activeSection);
    if (!viewTabs.length) return false;
    if (activeSection.id === 'group' && this.currentView === 'by-group') return true;
    if (this.currentView === 'boxplot' || this.currentView === 'outlier-impact') return true;
    if (activeSection.id === 'core' && ['histogram', 'cdf', 'percentile', 'box-chart'].indexOf(this.currentView) !== -1) return true;
    return viewTabs.some((t) => t.view === this.currentView);
  },

  _getByGroupExploreConfig() {
    // Shared EXPLORE VIEWS contract for By Group pages. Add a module block here
    // (regression-by-group, etc.) to reuse the same header tabs, captions, and
    // Similarity Profile™ invite without copying the bar markup.
    if (this.module === 'univariate' && this.currentView === 'by-group') {
      return {
        ariaLabel: 'Grouped analysis views',
        inviteTabKey: 'by-group-similarity',
        seenKey: 'statistico.bygroup.similarityProfile.seen',
        getActive: () => globalThis.__byGroupActiveTab || 'stats',
        onSelect: (panel) => this.setByGroupResultsTab(panel),
        tabs: [
          { tabKey: 'by-group-stats', label: 'Statistics', icon: 'fa-table', panel: 'stats', panelId: 'byGroupPanel-stats', caption: 'Compare centres, spread and distributions across groups.' },
          { tabKey: 'by-group-normality', label: 'Normality', icon: 'fa-wave-square', panel: 'normality', panelId: 'byGroupPanel-normality', caption: 'Examine distribution shape and normality strength within each group.' },
          { tabKey: 'by-group-similarity', label: 'Similarity Profile™', icon: 'fa-clone', panel: 'similarity', panelId: 'byGroupPanel-similarity', caption: 'See how closely groups resemble one another in location, spread and shape.', badge: 'STATISTICO', help: true }
        ]
      };
    }
    if (this.module === 'correlations' && this.currentView === 'correlation-by-group') {
      return {
        ariaLabel: 'Correlations by group views',
        inviteTabKey: 'correlation-by-group-similarity',
        seenKey: 'statistico.corr.similarityProfile.seen',
        getActive: () => {
          const tab = globalThis.__corrByGroupActiveTab || 'table';
          return tab === 'profile' ? 'table' : tab;
        },
        onSelect: (panel) => this.setCorrByGroupResultsTab(panel),
        tabs: [
          { tabKey: 'correlation-by-group-table', label: 'Grouped r', icon: 'fa-table', panel: 'table', panelId: 'corrByGroupPanel-table', caption: 'Compare pairwise correlations across group levels.' },
          { tabKey: 'correlation-by-group-similarity', label: 'Similarity Profile™', icon: 'fa-clone', panel: 'similarity', panelId: 'corrByGroupPanel-similarity', caption: 'See how closely groups resemble one another in correlation pattern, strength and sign.', badge: 'STATISTICO', help: true }
        ]
      };
    }
    if (this.module === 'regression' && this.currentView === 'regression-by-group') {
      return {
        ariaLabel: 'Regression by group views',
        inviteTabKey: 'regression-by-group-similarity',
        seenKey: 'statistico.reg.similarityProfile.seen',
        getActive: () => globalThis.__regByGroupActiveTab || 'coefficients',
        onSelect: (panel) => this.setRegByGroupResultsTab(panel),
        tabs: [
          { tabKey: 'regression-by-group-coefficients', label: 'Coefficients', icon: 'fa-table', panel: 'coefficients', panelId: 'regByGroupPanel-coefficients', caption: 'Compare coefficients and residual normality across group levels.' },
          { tabKey: 'regression-by-group-similarity', label: 'Similarity Profile™', icon: 'fa-clone', panel: 'similarity', panelId: 'regByGroupPanel-similarity', caption: 'See how closely groups resemble one another in coefficient pattern, strength and sign.', badge: 'STATISTICO', help: true }
        ]
      };
    }
    if (this.module === 'contingency' && this.currentView === 'contingency-by-group') {
      return {
        ariaLabel: 'Frequencies by group views',
        inviteTabKey: 'contingency-by-group-similarity',
        seenKey: 'statistico.contingency.similarityProfile.seen',
        getActive: () => globalThis.__contingencyByGroupActiveTab || 'association',
        onSelect: (panel) => this.setContingencyByGroupResultsTab(panel),
        tabs: [
          { tabKey: 'contingency-by-group-association', label: 'Association table', icon: 'fa-table', panel: 'association', panelId: 'ctByGroupPanel-association', caption: 'Examine the same association separately within each group. χ², p and V are not a test of whether groups differ.' },
          { tabKey: 'contingency-by-group-table', label: 'Tables', icon: 'fa-border-all', panel: 'table', panelId: 'ctByGroupPanel-table', caption: 'Compare all groups in one table, or inspect a single group. Column % is the comparison default.' },
          { tabKey: 'contingency-by-group-chart', label: 'Chart', icon: 'fa-chart-column', panel: 'chart', panelId: 'ctByGroupPanel-chart', caption: 'Faceted 100% stacked distributions and residual heat maps with shared scales. Descriptive only.' },
          { tabKey: 'contingency-by-group-similarity', label: 'Similarity Profile™', icon: 'fa-clone', panel: 'similarity', panelId: 'ctByGroupPanel-similarity', caption: 'See how closely groups resemble one another in association pattern, strength and residual sign.', badge: 'STATISTICO', help: true }
        ]
      };
    }
    return null;
  },

  setExploreViewPanel(panel) {
    const cfg = this._getByGroupExploreConfig();
    if (!cfg || typeof cfg.onSelect !== 'function') return;
    try {
      if (window.StatisticoViewTransition && typeof StatisticoViewTransition.beginInPage === 'function') {
        const tab = ((cfg.tabs || []).find((item) => item.panel === panel) || {});
        StatisticoViewTransition.beginInPage(tab.label || panel || 'this view');
      }
    } catch (_vtExplore) {}
    cfg.onSelect(panel);
  },

  setCorrByGroupResultsTab(panel) {
    const cfg = this._getByGroupExploreConfig();
    if (cfg && panel === 'similarity') this._markSimilarityProfileSeen(cfg.seenKey);
    if (typeof globalThis.showCorrByGroupPanel === 'function') {
      globalThis.showCorrByGroupPanel(panel);
    } else {
      globalThis.__corrByGroupActiveTab = panel || 'table';
    }
    try { this._renderUnivariateResultsTabs(); } catch (_e) {}
  },

  setRegByGroupResultsTab(panel) {
    const cfg = this._getByGroupExploreConfig();
    if (cfg && panel === 'similarity') this._markSimilarityProfileSeen(cfg.seenKey);
    if (typeof globalThis.showRegByGroupPanel === 'function') {
      globalThis.showRegByGroupPanel(panel);
    } else {
      globalThis.__regByGroupActiveTab = panel || 'coefficients';
    }
    try { this._renderUnivariateResultsTabs(); } catch (_e) {}
  },

  setContingencyByGroupResultsTab(panel) {
    const cfg = this._getByGroupExploreConfig();
    if (cfg && panel === 'similarity') this._markSimilarityProfileSeen(cfg.seenKey);
    if (typeof globalThis.showContingencyByGroupPanel === 'function') {
      globalThis.showContingencyByGroupPanel(panel);
    } else {
      globalThis.__contingencyByGroupActiveTab = panel || 'association';
    }
    try { this._renderUnivariateResultsTabs(); } catch (_e) {}
  },

  _hideExploreViewBar() {
    const stack = document.getElementById('uniResultsViewTabs');
    const shell = document.querySelector('.statistico-shell');
    const headerBar = shell && shell.querySelector('.statistico-header');
    if (stack) {
      stack.hidden = true;
      stack.innerHTML = '';
    }
    if (shell) shell.classList.remove('statistico-shell--with-views');
    if (headerBar) headerBar.classList.remove('statistico-header--with-views');
  },

  _mountExploreViewBar() {
    const rightCol = document.querySelector('.right-col');
    if (!rightCol) return null;
    let stack = document.getElementById('uniResultsViewTabs');
    const shell = document.querySelector('.statistico-shell');
    const headerBar = shell && shell.querySelector('.statistico-header');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'uniResultsViewTabs';
      stack.className = 'uni-results-tab-stack view-switcher-host';
    } else {
      stack.classList.add('uni-results-tab-stack', 'view-switcher-host');
    }
    if (headerBar) {
      if (stack.parentNode !== headerBar) headerBar.appendChild(stack);
    } else if (!stack.parentNode) {
      const header = document.getElementById('header-container');
      const results = document.getElementById('results-container') || rightCol.querySelector('.results-container');
      if (header) header.insertAdjacentElement('afterend', stack);
      else if (results) results.insertAdjacentElement('beforebegin', stack);
      else rightCol.insertBefore(stack, rightCol.firstChild);
    }
    stack.hidden = false;
    if (shell) shell.classList.add('statistico-shell--with-views');
    if (headerBar) headerBar.classList.add('statistico-header--with-views');
    return stack;
  },

  _paintExploreViewBar(cfg) {
    this._ensureWorkspaceTabAssets();
    const stack = this._mountExploreViewBar();
    if (!stack || !cfg) return;
    const activePanel = typeof cfg.getActive === 'function' ? cfg.getActive() : '';
    const viewTabs = cfg.tabs || [];
    const tabsHtml = viewTabs.map((t) => this._buildUniWsTabBtn({
      tabKey: t.tabKey,
      label: t.label,
      icon: t.icon,
      active: t.panel === activePanel,
      inPage: true,
      explore: true,
      panel: t.panel,
      panelId: t.panelId || this._explorePanelDomId(t),
      title: t.caption || this._getUniViewCaption(t.tabKey),
      badge: t.badge,
      help: t.help
    })).join('');
    const activeTab = viewTabs.find((t) => t.panel === activePanel) || viewTabs[0];
    const captionHtml = this.getTabStylePreference() === 'classic'
      ? this._buildUniViewCaptionHtml(activeTab)
      : '';
    const ariaLabel = cfg.ariaLabel || 'Explore views';
    const describedBy = captionHtml ? ' aria-describedby="uniViewCaption"' : '';
    stack.innerHTML =
      '<div class="view-switcher" role="group" aria-label="' + ariaLabel + '"' + describedBy + '>'
      + '<div class="view-switcher-row">'
      + '<span class="view-switcher-kicker">EXPLORE VIEWS</span>'
      + '<nav class="ws-mode-bar ws-mode-bar--attached ws-mode-bar--connected uni-view-tabs view-switcher-bar" role="tablist" aria-label="' + ariaLabel + '">'
      + tabsHtml
      + '</nav>'
      + captionHtml
      + '</div>'
      + '</div>';
    if (globalThis.StatisticoWorkspaceTabs) {
      try { globalThis.StatisticoWorkspaceTabs.init(); } catch (_e) {}
    }
    this._ensurePlainTabUnderlineStyles();
    this._decorateViewSwitcherInviteAndGlow();
    this._syncExploreTabPanels(cfg);
  },

  _mountUniOutlierSensitivity() {
    const api = window.StatisticoOutlierSensitivity;
    if (!api || typeof api.mount !== 'function') return;
    try { api.mount(this); } catch (err) { console.warn('Outlier sensitivity could not be mounted', err); }
  },

  _renderUnivariateResultsTabs() {
    const byGroup = this._getByGroupExploreConfig();
    if (byGroup) {
      this._paintExploreViewBar(byGroup);
      this._mountUniOutlierSensitivity();
      return;
    }
    if (this.module !== 'univariate') {
      this._hideExploreViewBar();
      return;
    }
    this._ensureUnivariateWorkspaceTabAssets();
    const rightCol = document.querySelector('.right-col');
    if (!rightCol) {
      this._mountUniOutlierSensitivity();
      return;
    }

    const activeSection = this._getActiveUnivariateSection();
    const viewTabs = this._getUnivariateResultsViewTabs(activeSection);
    const showTabs = this._shouldShowUnivariateResultsTabs(activeSection);

    let stack = document.getElementById('uniResultsViewTabs');
    const shell = document.querySelector('.statistico-shell');
    const headerBar = shell && shell.querySelector('.statistico-header');
    if (!showTabs) {
      if (stack) {
        stack.hidden = true;
        stack.innerHTML = '';
      }
      if (shell) shell.classList.remove('statistico-shell--with-views');
      if (headerBar) headerBar.classList.remove('statistico-header--with-views');
      this._mountUniOutlierSensitivity();
      return;
    }

    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'uniResultsViewTabs';
      stack.className = 'uni-results-tab-stack view-switcher-host';
    } else {
      stack.classList.add('uni-results-tab-stack', 'view-switcher-host');
    }

    if (headerBar) {
      if (stack.parentNode !== headerBar) headerBar.appendChild(stack);
    } else if (!stack.parentNode) {
      const header = document.getElementById('header-container');
      const results = document.getElementById('results-container') || rightCol.querySelector('.results-container');
      if (header) {
        header.insertAdjacentElement('afterend', stack);
      } else if (results) {
        results.insertAdjacentElement('beforebegin', stack);
      } else {
        rightCol.insertBefore(stack, rightCol.firstChild);
      }
    }
    stack.hidden = false;
    if (shell) shell.classList.add('statistico-shell--with-views');
    if (headerBar) headerBar.classList.add('statistico-header--with-views');

    const activeInPageTab = this.currentView === 'boxplot'
      ? (globalThis.__boxplotActiveTab || 'outliers')
      : (this.currentView === 'outlier-impact' ? '' : (globalThis.__byGroupActiveTab || 'stats'));

    const tabsHtml = viewTabs.map((t) => this._buildUniWsTabBtn({
      tabKey: t.tabKey,
      label: t.label,
      icon: t.icon,
      active: t.inPage ? t.panel === activeInPageTab : t.view === this.currentView,
      file: t.file,
      inPage: t.inPage,
      panel: t.panel,
      panelId: t.panelId || this._explorePanelDomId(t),
      title: this._getUniViewCaption(t.tabKey)
    })).join('');

    const activeTab = viewTabs.find((t) => (
      t.inPage ? t.panel === activeInPageTab : t.view === this.currentView
    )) || viewTabs[0];
    const captionHtml = this.getTabStylePreference() === 'classic'
      ? this._buildUniViewCaptionHtml(activeTab)
      : '';

    const ariaLabel = activeSection.id === 'advanced'
      ? 'Normality and inference views'
      : activeSection.id === 'group'
        ? 'Grouped analysis views'
        : (this.currentView === 'boxplot' || this.currentView === 'outlier-impact')
          ? 'Outliers impact views'
          : 'Distribution views';
    const describedBy = captionHtml ? ' aria-describedby="uniViewCaption"' : '';

    stack.innerHTML =
      '<div class="view-switcher" role="group" aria-label="' + ariaLabel + '"' + describedBy + '>'
      + '<div class="view-switcher-row">'
      + '<span class="view-switcher-kicker">EXPLORE VIEWS</span>'
      + '<nav class="ws-mode-bar ws-mode-bar--attached ws-mode-bar--connected uni-view-tabs view-switcher-bar" role="tablist" aria-label="' + ariaLabel + '">'
      + tabsHtml
      + '</nav>'
      + captionHtml
      + '</div>'
      + '</div>';

    if (globalThis.StatisticoWorkspaceTabs) {
      try { globalThis.StatisticoWorkspaceTabs.init(); } catch (_e) {}
    }
    this._ensurePlainTabUnderlineStyles();
    this._decorateViewSwitcherInviteAndGlow();
    this._syncExploreTabPanels({
      tabs: viewTabs,
      getActive: () => activeInPageTab
    });
    this._mountUniOutlierSensitivity();
  },

  _renderSidebarNavItem(item) {
    const active = this._isSidebarItemActive(item) ? ' active' : '';
    const idAttr = item.id ? ` id="${item.id}"` : '';
    const dataTab = (item.navTab || item.tab) ? ` data-tab="${item.navTab || item.tab}"` : '';
    const dataView = item.view ? ` data-view="${item.view}"` : '';

    if (Array.isArray(item.facets) && item.facets.length > 0) {
      const isGroupActive = !!active;
      const activeFacet = item.facets.find((f) => f.view === this.currentView);
      const targetFacet = activeFacet || item.facets[0];
      const navFile = targetFacet?.file || '';
      const parentNavAttr = navFile ? ` data-nav-file="${navFile}"` : '';
      const parentOnclick = navFile ? ` onclick="StatisticoHeader.navigateTo('${navFile}')"` : '';
      const description = this._getSidebarItemDescription(item);
      const facetsHtml = (this.module === 'univariate')
        ? ''
        : (isGroupActive
        ? `<div class="sb-facets" role="tablist">${item.facets.map((f) => {
            const isActive = f.view === this.currentView;
            return `<button type="button" class="sb-facet${isActive ? ' active' : ''}"`
              + ` role="tab" aria-selected="${isActive ? 'true' : 'false'}"`
              + ` data-view="${f.view}" data-nav-file="${f.file}"`
              + ` onclick="StatisticoHeader.navigateTo('${f.file}')">${f.label}</button>`;
          }).join('')}</div>`
        : '');
      const iconTone = item.iconTone === 'group' ? ' sb-item-icon--group' : '';
      return `<div class="sb-faceted${isGroupActive ? ' is-active-group' : ''}">`
        + `<button type="button" class="sb-item${active}"${idAttr}${dataTab}${dataView}${parentNavAttr}${parentOnclick}>`
        + `<i class="fa-solid ${item.icon || 'fa-circle'} sb-item-icon${iconTone}"></i>`
        + `<span class="sb-item-copy"><span class="sb-item-label">${item.label || ''}</span>`
        + `<span class="sb-item-description">${description}</span></span></button>`
        + facetsHtml
        + `</div>`;
    }

    let onclick = '';
    let navFileAttr = '';
    if (item.type === 'navigate' && item.file) {
      onclick = `StatisticoHeader.navigateTo('${item.file}')`;
      navFileAttr = ` data-nav-file="${item.file}"`;
    } else if (item.type === 'tab' && item.tab) {
      onclick = `switchTab('${item.tab}')`;
    } else if (item.type === 'js' && item.onclick) {
      onclick = item.onclick;
    }
    const onclickAttr = onclick ? ` onclick="${onclick}"` : '';
    const description = this._getSidebarItemDescription(item);
    const iconTone = item.iconTone === 'group' ? ' sb-item-icon--group' : '';

    return `<button type="button" class="sb-item${active}"${idAttr}${dataTab}${dataView}${navFileAttr}${onclickAttr}><i class="fa-solid ${item.icon || 'fa-circle'} sb-item-icon${iconTone}"></i><span class="sb-item-copy"><span class="sb-item-label">${item.label || ''}</span><span class="sb-item-description">${description}</span></span></button>`;
  },

  _renderSidebarPinnedNav(cfg) {
    const pinned = cfg && cfg.pinnedNav;
    if (!pinned || !Array.isArray(pinned.items) || !pinned.items.length) return '';

    const copy = this._byGroupNavCopy();
    const title = pinned.title || copy.section;
    const itemsHtml = pinned.items.map((item) => this._renderSidebarNavItem(item)).join('');

    return `<div class="sb-group sb-group--comparison is-open" data-sb-group="${this._sidebarGroupKey(title)}" role="navigation" aria-label="${title}">`
      + `<div class="sb-group-title">${title}</div>`
      + `<div class="sb-items-rail">${itemsHtml}</div></div>`;
  },

  _renderSharedSidebar() {
    const nav = document.getElementById('sidebarNav');
    if (!nav || !this._isSharedSidebarModule()) return;
    const cfg = this._getSharedSidebarConfig();
    if (!cfg) return;
    const hadFooter = !!nav.querySelector('#sbNavFooter');
    nav.setAttribute('aria-label', 'Analyses');

    const groupsHtml = (cfg.groups || []).map((group) => {
      const itemsHtml = (group.items || []).map((item) => this._renderSidebarNavItem(item)).join('');

      if (!itemsHtml) return '';
      const title = group.title || '';
      const accessible = group.accessibleName
        ? ` aria-label="${String(group.accessibleName).replace(/"/g, '&quot;')}"`
        : '';
      return `<div class="sb-group is-open" data-sb-group="${this._sidebarGroupKey(title)}">`
        + `<div class="sb-group-title"${accessible}>${title}</div>`
        + `<div class="sb-items-rail">${itemsHtml}</div></div>`;
    }).join('');

    nav.innerHTML = `
      <div class="sb-logo">
        <div class="sb-logo-icon" data-statistico-brand-logo></div>
      </div>
      <div class="sb-body">
        ${groupsHtml}${this._renderSidebarPinnedNav(cfg)}
      </div>
    `;
    if (typeof StatisticoBrandLogo !== 'undefined' && StatisticoBrandLogo.mountAll) {
      StatisticoBrandLogo.mountAll(nav);
    }
    if (hadFooter) this._mountSidebarUtilities();
    if (this.module === 'univariate') {
      try { this._mountUniOutlierSensitivity(); } catch (_e) {}
    }
  },

  /**
   * Render dropdown menu items (kept for correlations and legacy).
   */
  renderDropdownItems() {
    const views = this.getNavigationItems();
    
    return views.map(view => {
      if (view.id === 'separator') {
        return '<div class="analysis-separator"></div>';
      }
      
      const isDisabled = !view.file;
      const isActive = view.id === this.currentView;
      
      return `
        <div class="analysis-option ${isActive ? 'active' : ''} ${isDisabled ? 'disabled' : ''}" 
             ${!isDisabled ? `onclick="StatisticoHeader.navigateTo('${view.file}')"` : ''}>
          ${isActive ? '<i class="fa-solid fa-check" style="margin-right: 8px; color: var(--accent-1);"></i>' : ''}
          ${view.label}
          ${isDisabled ? ' <span style="opacity:0.5; margin-left: 8px;">(Coming Soon)</span>' : ''}
        </div>
      `;
    }).join('');
  },
  
  /**
   * Toggle dropdown visibility
   */
  toggleDropdown() {
    const dropdown = document.getElementById('dropdownMenu');
    if (!dropdown) return;
    dropdown.classList.toggle('show');
    
    // Close when clicking outside
    if (dropdown.classList.contains('show')) {
      setTimeout(() => {
        document.addEventListener('click', this.closeDropdownOnClickOutside, true);
      }, 10);
    }
  },
  
  /**
   * Close dropdown when clicking outside
   */
  closeDropdownOnClickOutside(e) {
    const dropdown = document.getElementById('dropdownMenu');
    const button = document.querySelector('.dropdown-btn');
    if (!dropdown || !button) return;
    
    if (!dropdown.contains(e.target) && !button.contains(e.target)) {
      dropdown.classList.remove('show');
      document.removeEventListener('click', StatisticoHeader.closeDropdownOnClickOutside, true);
    }
  },
  
  /**
   * Refresh current view
   */
  refreshView() {
    console.log('🔄 Refreshing view...');
    window.location.reload();
  },

  resolveDialogUrl(filename) {
    if (!filename) return window.location.href;
    if (filename.startsWith('http')) return filename;
    const { origin, pathname } = window.location;
    const marker = '/dialogs/views/';
    const preserveParams = ['embed', 'theme', 'demo'];
    const appendPreservedParams = (url) => {
      try {
        const out = new URL(url, window.location.href);
        const current = new URLSearchParams(window.location.search);
        preserveParams.forEach((key) => {
          if (current.has(key) && !out.searchParams.has(key)) {
            out.searchParams.set(key, current.get(key));
          }
        });
        if (!out.searchParams.has('build')) {
          out.searchParams.set('build', '20261030sel1');
        }
        return out.href;
      } catch (e) {
        return url;
      }
    };
    const idx = pathname.indexOf(marker);
    if (idx !== -1) {
      const rootPath = pathname.slice(0, idx);
      return appendPreservedParams(`${origin}${rootPath}${marker}${filename}`);
    }
    return appendPreservedParams(`./${filename}`);
  },
  
  showByGroupWait(message) {
    let style = document.getElementById('byGroupNavWaitStyle');
    if (!style) {
      style = document.createElement('style');
      style.id = 'byGroupNavWaitStyle';
      style.textContent = '#byGroupNavWait{position:fixed;inset:0;z-index:12000;display:none;align-items:center;justify-content:center;background:rgba(6,12,22,.78)}#byGroupNavWait.is-on{display:flex}#byGroupNavWait .by-group-nav-wait-card{display:flex;flex-direction:column;align-items:center;gap:12px;padding:22px 28px;border-radius:14px;background:#1b2433;color:#f8fafc;border:1px solid rgba(196,181,253,.45);font:700 14px/1.3 Segoe UI,sans-serif}#byGroupNavWait i{font-size:28px;color:#c4b5fd}';
      document.head.appendChild(style);
    }
    let el = document.getElementById('byGroupNavWait');
    if (!el) {
      el = document.createElement('div');
      el.id = 'byGroupNavWait';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.innerHTML = '<div class="by-group-nav-wait-card"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i><span></span></div>';
      (document.body || document.documentElement).appendChild(el);
    }
    const span = el.querySelector('span');
    if (span) span.textContent = message || 'Opening group selection…';
    el.hidden = false;
    el.classList.add('is-on');
  },

  hideByGroupWait() {
    const el = document.getElementById('byGroupNavWait');
    if (!el) return;
    el.classList.remove('is-on');
    el.hidden = true;
  },

  /**
   * Navigate to another view
   */
  navigateTo(filename) {
    console.log('🔄 Navigating to:', filename);
    try {
      if (window.StatisticoViewTransition && typeof StatisticoViewTransition.beginNavigation === 'function') {
        StatisticoViewTransition.beginNavigation(filename);
      }
    } catch (_vtNav) {}
    const go = () => this._navigateToNow(filename);
    if (/by-group\.html/i.test(String(filename || ''))) {
      this.showByGroupWait('Opening group selection…');
      requestAnimationFrame(() => setTimeout(go, 0));
      return;
    }
    go();
  },

  _navigateToNow(filename) {
    try {
      const parent = new URLSearchParams(window.location.search || '').get('parent');
      if (parent === 'descriptives' && window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'statistico-descriptives-nav', file: filename }, window.location.origin);
        return;
      }
    } catch (_dxNav) {}
    const targetUrlRaw = this.resolveDialogUrl(filename);
    let targetUrl = targetUrlRaw;
    try {
      const navUrl = new URL(targetUrlRaw, window.location.href);
      navUrl.searchParams.set('cb', Date.now().toString());
      targetUrl = navUrl.href;
    } catch (_e) {}
    // All modules navigate within the same dialog window (no new dialog opened).
    // Persist module data in sessionStorage so the destination page can restore it.
    try {
      if (window.correlationData) {
        try { sessionStorage.setItem('correlationData', JSON.stringify(window.correlationData)); } catch(e) {}
      } else {
        try {
          const storedCorrelationData = sessionStorage.getItem('correlationData');
          if (storedCorrelationData) {
            window.correlationData = JSON.parse(storedCorrelationData);
            sessionStorage.setItem('correlationData', storedCorrelationData);
          }
        } catch(e) {}
      }
      this._syncRegressionNavStorage();
      if (this.module === 'univariate') {
        this._syncLiveDataToStorage();
      }
      if (this.module === 'contingency') {
        try {
          if (window.contingencyNavData) {
            sessionStorage.setItem('contingencyNavData', JSON.stringify(window.contingencyNavData));
          }
        } catch (_ctNav) {}
      }
    } catch (e) {
      console.warn('Navigation storage sync failed; continuing navigation.', e);
    }
    window.location.assign(targetUrl);
  },

  /**
   * Decide whether a fresh CORRELATION_DATA payload from the parent should
   * be accepted by a correlation child view. When the matrix has applied a
   * row filter and persisted it to sessionStorage, the parent task pane
   * still holds the ORIGINAL unfiltered dataset and re-sends it whenever
   * the child posts {action:'ready'}. Accepting that payload would silently
   * revert the filter for Network / Taylor / Partial / Reliability /
   * Descriptives / etc. when navigating between views.
   *
   * Returns true if the incoming payload should overwrite local state,
   * false to keep the locally-stored (filtered) data.
   */
  shouldAcceptCorrelationPayload(incoming) {
    try {
      const stored = JSON.parse(sessionStorage.getItem('correlationData') || 'null');
      if (!stored) return true;
      const localFiltered = stored.rowFilterActive === true ||
        (Array.isArray(stored.sourceRows) && Array.isArray(stored.sourceRowsAll) &&
          stored.sourceRows.length > 0 && stored.sourceRows.length < stored.sourceRowsAll.length);
      const incomingFiltered = !!(incoming && (
        incoming.rowFilterActive === true ||
        (Array.isArray(incoming.sourceRows) && Array.isArray(incoming.sourceRowsAll) &&
          incoming.sourceRows.length > 0 && incoming.sourceRows.length < incoming.sourceRowsAll.length)
      ));
      if (localFiltered && !incomingFiltered) {
        console.warn('[CORR] Ignoring parent CORRELATION_DATA payload while row filter is active', {
          localUsedRows: Array.isArray(stored.sourceRows) ? stored.sourceRows.length : (Array.isArray(stored.data) ? stored.data.length : null),
          localTotalRows: Array.isArray(stored.sourceRowsAll) ? stored.sourceRowsAll.length : null,
          incomingRows: incoming && Array.isArray(incoming.data) ? incoming.data.length : null
        });
        return false;
      }
    } catch (_e) {}
    return true;
  },

  /**
   * Build the HTML string for action buttons in the header-right area.
   * Groups: [View] | [Model, HTML] | [Theme toggle]  — separated by dividers.
   * @private
   */
  _renderActionButtons({ getData, saveModel, exportHtml, exportJson, moduleName = 'Save model' } = {}) {
    const hasView  = !!getData;
    const hasSaves = !!(saveModel || exportHtml || exportJson);

    let html = '';

    // ── View group ──────────────────────────────────────────────
    if (hasView) {
      html += `<div class="header-action-group">
        <button class="header-action-btn header-action-btn--data"
                id="headerViewDataBtn"
                onclick="StatisticoHeader._toggleViewData()"
                title="Toggle between used observations and all observations">
          <i class="fa-solid fa-eye"></i> View Data
        </button>
      </div>`;
    }

    // ── Divider between View and Saves ──────────────────────────
    if (hasView && hasSaves) {
      html += `<div class="header-action-sep"></div>`;
    }

    // ── Save group ──────────────────────────────────────────────
    if (hasSaves) {
      html += `<div class="header-action-group">`;
      if (saveModel) {
        html += `<button class="header-action-btn header-action-btn--save"
                         onclick="StatisticoHeader._pendingActions.saveModel()"
                         title="${moduleName}">
                   <i class="fa-solid fa-floppy-disk"></i> Model
                 </button>`;
      }
      if (exportHtml) {
        html += `<button class="header-action-btn header-action-btn--html"
                         onclick="StatisticoHeader._pendingActions.exportHtml()"
                         title="Export full analysis as HTML, PDF, or Word">
                   <i class="fa-solid fa-file-export"></i> Export Report
                 </button>`;
      }
      if (exportJson) {
        html += `<button class="header-action-btn header-action-btn--json"
                         onclick="StatisticoHeader._pendingActions.exportJson()"
                         title="Download results as JSON file">
                   <i class="fa-solid fa-download"></i> JSON
                 </button>`;
      }
      html += `</div>`;
    }

    // ── Divider before Theme toggle ─────────────────────────────
    if (hasView || hasSaves) {
      html += `<div class="header-action-sep"></div>`;
    }

    return html;
  },

  /** Open/close the View Data modal (like the Repeated Measures module). */
  _viewDataMode: 'all',   // 'used' | 'all'  — default: show all records

  _toggleViewData() {
    // If modal is already open, close it
    const existing = document.getElementById('hdpModal');
    if (existing) { existing.remove(); this._resetViewBtn(); return; }

    const actions = this._pendingActions;
    if (!actions || !actions.getData) return;
    const result = this._applyHeaderRowFilterToDataResult(actions.getData());
    if (!result) { console.warn('No data available yet'); return; }

    this._viewDataMode = 'all';   // always open on All obs
    this._lastDataResult = result;

    // Mark button active
    const headerBtn = document.getElementById('headerViewDataBtn');
    if (headerBtn) headerBtn.classList.add('header-action-btn--data-active');
    const sidebarBtn = document.getElementById('sbViewDataBtn');
    if (sidebarBtn) sidebarBtn.classList.add('sb-bottom-btn--active');

    this._buildDataModal(result, 'used');
  },

  /** Toggle between used / all inside the modal */
  _switchDataMode(mode) {
    if (!this._lastDataResult) return;
    this._viewDataMode = mode;
    this._populateDataModal(this._lastDataResult, mode);
  },

  /** Build the modal overlay once, then fill it */
  _buildDataModal(result, mode) {
    const modal = document.createElement('div');
    modal.id = 'hdpModal';
    modal.className = 'hdp-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.innerHTML = `
      <div class="hdp-modal-content">
        <div class="hdp-modal-header">
          <span id="hdpModalTitle"><i class="fa-solid fa-table"></i> Data Viewer</span>
          <span id="hdpCaseMark" class="hdp-case-mark" hidden></span>
          <span class="hdp-modal-close"
                onclick="document.getElementById('hdpModal').remove(); StatisticoHeader._resetViewBtn();"
                title="Close">&times;</span>
        </div>
        <div class="hdp-modal-body">
          <div class="hdp-stats-bar">
            <div class="hdp-stat"><div class="hdp-stat-value" id="hdpStatN">--</div><div class="hdp-stat-label">Rows Shown</div></div>
            <div class="hdp-stat"><div class="hdp-stat-value" id="hdpStatCols">--</div><div class="hdp-stat-label">Variables</div></div>
            <div class="hdp-stat"><div class="hdp-stat-value" id="hdpStatExcluded">--</div><div class="hdp-stat-label">Excluded (Missing)</div></div>
            <div class="hdp-stat hdp-stat--right">
              <div class="hdp-mode-toggle">
                <button class="hdp-mode-btn" id="hdpBtnUsed" onclick="StatisticoHeader._switchDataMode('used')">Used obs</button>
                <button class="hdp-mode-btn" id="hdpBtnAll"  onclick="StatisticoHeader._switchDataMode('all')">All obs</button>
              </div>
              <button class="hdp-copy-btn" onclick="StatisticoHeader._copyModalData()" title="Copy to clipboard">
                <i class="fa-solid fa-copy"></i> Copy
              </button>
            </div>
          </div>
          <div class="hdp-range-bar" id="hdpRangeBar"></div>
          <div class="hdp-table-wrap">
            <table class="hdp-modal-table" id="hdpTable">
              <thead><tr id="hdpThead"></tr></thead>
              <tbody id="hdpTbody"></tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    this._populateDataModal(result, mode);
    // Close on backdrop click
    modal.addEventListener('click', (e) => {
      if (e.target === modal) { modal.remove(); this._resetViewBtn(); }
    });
  },

  _populateDataModal(result, mode) {
    const { usedRows, allRows, headers, usedRange, fullRange, columnRoles, notice } = result;
    const isUsed    = mode === 'used';
    const rows      = isUsed ? usedRows : allRows;
    const range     = isUsed ? (usedRange || fullRange) : fullRange;
    const otherRange = isUsed ? fullRange : usedRange;
    const excluded  = (allRows || []).length - (usedRows || []).length;

    // Stats bar
    const el = (id) => document.getElementById(id);
    if (el('hdpStatN'))        el('hdpStatN').textContent        = rows.length;
    if (el('hdpStatCols'))     el('hdpStatCols').textContent     = headers.length;
    if (el('hdpStatExcluded')) el('hdpStatExcluded').textContent = Math.max(0, excluded);

    // Modal title
    const title = el('hdpModalTitle');
    if (title) title.innerHTML = `<i class="fa-solid fa-table"></i> ${isUsed ? 'Used Observations' : 'All Observations'}`;

    // Toggle buttons
    const btnUsed = el('hdpBtnUsed'); const btnAll = el('hdpBtnAll');
    if (btnUsed) { btnUsed.classList.toggle('hdp-mode-btn--active', isUsed);  btnUsed.classList.toggle('hdp-mode-btn--used', isUsed); }
    if (btnAll)  { btnAll.classList.toggle('hdp-mode-btn--active', !isUsed);  btnAll.classList.toggle('hdp-mode-btn--all', !isUsed); }

    // Range bar + optional config notice
    const rb = el('hdpRangeBar');
    if (rb) {
      const rangeHtml = range
        ? `<i class="fa-solid fa-table-cells-large"></i>
           <span class="hdp-range-label">${isUsed ? 'Used range' : 'Full range'}:</span>
           <span class="hdp-range">${range}</span>
           ${otherRange && otherRange !== range
             ? `<span class="hdp-range-secondary">&nbsp;&middot;&nbsp;${isUsed ? 'full range' : 'used range'}: <strong>${otherRange}</strong></span>`
             : ''}`
        : '';
      const noticeHtml = notice
        ? `<span class="hdp-notice"><i class="fa-solid fa-triangle-exclamation"></i> ${notice}</span>`
        : '';
      rb.innerHTML = rangeHtml || noticeHtml
        ? `<div class="hdp-range-row">${rangeHtml}</div>${noticeHtml}`
        : '';
    }

    // Table header
    const thead = el('hdpThead');
    if (thead) {
      thead.innerHTML = '<th class="hdp-th-num">#</th>' +
        headers.map((h, i) => {
          const role = columnRoles ? columnRoles[i] : null;
          const cls  = role === 'y' ? ' hdp-col-y' : role === 'xn' ? ' hdp-col-xn' : role === 'xc' ? ' hdp-col-xc' : '';
          return `<th class="hdp-th${cls}">${h}</th>`;
        }).join('');
    }

    // Table body
    const tbody = el('hdpTbody');
    if (tbody) {
      const cap = 500;
      const display = rows.slice(0, cap);
      const rowKeys = isUsed ? (result.usedCaseKeys || []) : (result.caseKeys || []);
      const selectedKeys = this._caseTrace && typeof this._caseTrace.selectedKeys === 'function'
        ? this._caseTrace.selectedKeys()
        : (this._caseTrace && typeof this._caseTrace.selectedKey === 'function' && this._caseTrace.selectedKey()
          ? [this._caseTrace.selectedKey()]
          : []);
      tbody.innerHTML = display.map((row, ri) => {
        const tds = row.map((v, ci) => {
          const role = columnRoles ? columnRoles[ci] : null;
          const cls  = role === 'y' ? ' hdp-col-y' : role === 'xn' ? ' hdp-col-xn' : role === 'xc' ? ' hdp-col-xc' : '';
          const val  = (v === null || v === undefined || v === '') ? '<span class="hdp-missing">—</span>' : v;
          return `<td class="hdp-td${cls}">${val}</td>`;
        }).join('');
        const caseKey = rowKeys[ri] || '';
        const selected = !!(caseKey && selectedKeys.indexOf(caseKey) >= 0);
        const attrs = caseKey
          ? ` data-case-key="${String(caseKey).replace(/"/g, '&quot;')}" tabindex="0" aria-selected="${selected ? 'true' : 'false'}"`
          : '';
        return `<tr class="hdp-tr${selected ? ' hdp-tr--selected' : ''}"${attrs}><td class="hdp-td hdp-td-num">${ri + 1}</td>${tds}</tr>`;
      }).join('');
      if (rows.length > cap) {
        tbody.innerHTML += `<tr><td class="hdp-more" colspan="${headers.length + 1}">Showing first ${cap} of ${rows.length} rows</td></tr>`;
      }
      if (tbody.dataset.caseBound !== '1') {
        tbody.dataset.caseBound = '1';
        const activate = (event) => {
          const tr = event.target && event.target.closest ? event.target.closest('tr[data-case-key]') : null;
          if (!tr || !tr.dataset.caseKey || !this._caseTrace || typeof this._caseTrace.onSelect !== 'function') return;
          if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
          if (event.type === 'keydown') event.preventDefault();
          this._caseTrace.onSelect(tr.dataset.caseKey);
        };
        tbody.addEventListener('click', activate);
        tbody.addEventListener('keydown', activate);
      }
      const selectedRow = tbody.querySelector('.hdp-tr--selected');
      if (selectedRow && selectedRow.scrollIntoView) selectedRow.scrollIntoView({ block: 'nearest' });
    }

    this._currentModalRows    = rows;
    this._currentModalHeaders = headers;
    this.syncCaseSelection();
  },

  syncCaseSelection() {
    const selectedKeys = this._caseTrace && typeof this._caseTrace.selectedKeys === 'function'
      ? this._caseTrace.selectedKeys()
      : (this._caseTrace && typeof this._caseTrace.selectedKey === 'function' && this._caseTrace.selectedKey()
        ? [this._caseTrace.selectedKey()]
        : []);
    document.querySelectorAll('#hdpTbody tr[data-case-key]').forEach((tr) => {
      const on = !!(tr.dataset.caseKey && selectedKeys.indexOf(tr.dataset.caseKey) >= 0);
      tr.classList.toggle('hdp-tr--selected', on);
      tr.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const selectedRow = document.querySelector('#hdpTbody tr.hdp-tr--selected');
    if (selectedRow && selectedRow.scrollIntoView) selectedRow.scrollIntoView({ block: 'nearest' });
    const mark = document.getElementById('hdpCaseMark');
    if (mark) {
      const text = this._caseTrace && typeof this._caseTrace.highlightLabel === 'function'
        ? this._caseTrace.highlightLabel()
        : '';
      mark.textContent = text || '';
      mark.hidden = !text;
    }
  },

  _copyModalData() {
    const rows = this._currentModalRows; const h = this._currentModalHeaders;
    if (!rows || !h) return;
    let text = 'Row\t' + h.join('\t') + '\n';
    rows.forEach((row, i) => { text += (i + 1) + '\t' + row.map(v => v == null ? '' : v).join('\t') + '\n'; });
    navigator.clipboard.writeText(text).then(() => {
      const btn = document.querySelector('.hdp-copy-btn');
      if (btn) { btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!'; setTimeout(() => { btn.innerHTML = '<i class="fa-solid fa-copy"></i> Copy'; }, 2000); }
    }).catch(() => alert('Failed to copy to clipboard'));
  },

  _resetViewBtn() {
    this._viewDataMode = 'all';
    this._lastDataResult = null;
    const headerBtn = document.getElementById('headerViewDataBtn');
    if (headerBtn) {
      headerBtn.classList.remove('header-action-btn--data-active');
      headerBtn.innerHTML = `<i class="fa-solid fa-eye"></i> View Data`;
      headerBtn.title = 'View model data';
    }
    const sidebarBtn = document.getElementById('sbViewDataBtn');
    if (sidebarBtn) {
      sidebarBtn.classList.remove('sb-bottom-btn--active');
      sidebarBtn.innerHTML = `<i class="fa-solid fa-eye"></i><span class="sb-item-label">View Data</span>`;
      sidebarBtn.title = 'View model data';
    }
  },

  /**
   * Register action buttons (View Data / Model / HTML) into the header top bar.
   * Call this right after StatisticoHeader.init().
   */
  registerActions({ getData, saveModel, exportHtml, exportJson, filterRows, onFilterRows, moduleName = 'Save model' } = {}) {
    const incoming = { getData, saveModel, exportHtml, exportJson, filterRows, onFilterRows, moduleName };
    this._pendingActions = this._mergeActionsWithFallback(incoming);
    this.render();
    this._mountSidebarUtilities();
    this._syncRowFilterHeader();
  },

  /**
   * Enable or disable the AI pill button in the sidebar.
   * Call setAiReady(false) on load and setAiReady(true) once results arrive.
   */
  setAiReady(ready) {
    const btn = document.getElementById('sbAiBtn');
    if (ready) this._aiRunNonce = (this._aiRunNonce || 0) + 1;
    if (!btn) return;
    if (ready) {
      btn.removeAttribute('disabled');
    } else {
      btn.setAttribute('disabled', 'disabled');
    }
  },

  /**
   * Show a section picker overlay so the user can choose which sections to
   * include in an exported report.  Same UI as the internal univariate /
   * correlation pickers; exposed here so individual result pages can call it
   * directly without going through a fallback builder.
   *
   * @param {Array<{id:string, label:string}>} sections
   * @param {function(string[], object=): void} onConfirm  selected ids, then cover options
   * @param {object} [options]  passed through to `_pickReportSections`
   */
  pickReportSections(sections, onConfirm, options = {}) {
    const rows = Array.isArray(sections) ? sections : [];
    this._pickReportSections(rows, (ids, cover) => {
      if (typeof onConfirm === 'function') onConfirm(ids, cover);
    }, Object.assign({
      defaultIds: rows.map((s) => String(s.id))
    }, options || {}));
  },

  _renderHeaderGlobalControls() {
    const cfg = this._getSharedSidebarConfig ? this._getSharedSidebarConfig() : null;
    const decimalOptions = ['auto', '0', '1', '2', '3', '4', '5', '6'];
    const persisted = this.getDecimalPreference();
    const selected = decimalOptions.includes(persisted) ? persisted : '3';
    const optionsHtml = decimalOptions.map((v) => `<option value="${v}" ${v === selected ? 'selected' : ''}>${v === 'auto' ? 'Auto' : v}</option>`).join('');
    const uniFilterHtml = this._shouldRenderHeaderRowFilter()
      ? `
        <div class="header-uni-filter-wrap" id="headerUniFilterWrap">
          <button type="button" class="header-uni-filter-info" id="uniFilterHelpBtn"
            onclick="StatisticoHeader.openUniFilterHelp()"
            title="How row filtering works" aria-label="Filter help">
            <i class="fa-solid fa-circle-info" aria-hidden="true"></i>
          </button>
          <button type="button" class="header-uni-filter-btn uni-filter-btn" id="uniFilterBtn"
            onclick="StatisticoHeader.openUniRowFilter()"
            title="Filter rows from the workbook range (Excel-style column filters)"
            disabled>
            <i class="fa-solid fa-filter" aria-hidden="true"></i>
            <span class="header-uni-filter-label">Filter</span>
            <span data-uni-filter-badge>—</span>
          </button>
        </div>`
      : '';

    return `
      <div class="header-global-controls">
        ${uniFilterHtml}
        <select id="decimalSelect" class="header-decimals-hidden-select" aria-hidden="true" tabindex="-1" onchange="StatisticoHeader.onDecimalChange(this.value)">
          ${optionsHtml}
        </select>
        ${this._renderNumberFormatHtml()}
        ${this._renderThemeSwitcherHtml()}
      </div>
    `;
  },

  onUniSplitChange(value) {
    try { sessionStorage.setItem('statistico.uni.splitBy', value == null ? '' : String(value)); } catch (_e) {}
    if (window.UniLive && typeof UniLive.onSplitChange === 'function') UniLive.onSplitChange(value);
  },

  _shouldRenderHeaderRowFilter() {
    return !this._isHeaderRowFilterSuppressed();
  },

  _isHeaderRowFilterSuppressed() {
    return this.module === 'mixed-model' || this.module === 'independent' || this.module === 'dependent' || this.module === 'regression' || this.module === 'meta-analysis' || this.module === 'contingency' || this.module === 'process-settings' || this.module === 'capability' || this.module === 'gage-rr' || this.module === 'multivariable';
  },

  _mergeActionsWithFallback(actions) {
    let result = { ...actions };

    if (this.module === 'correlations') {
      const fallback = this._buildCorrelationFallbackActions();
      result = {
        ...fallback,
        ...actions,
        moduleName: actions.moduleName || fallback.moduleName || 'Save correlation model',
        getData:    actions.getData    || fallback.getData,
        exportJson: actions.exportJson || fallback.exportJson,
        exportHtml: fallback.exportHtml
      };
    } else if (this.module === 'univariate') {
      const fallback = this._buildUnivariateFallbackActions();
      result = { ...fallback, ...actions, moduleName: actions.moduleName || fallback.moduleName || 'Save model' };
      // Always use shared univariate HTML exporter (section checklist + long report),
      // even if a page registers its own exportHtml.
      result.exportHtml = fallback.exportHtml;
    }

    // Generic: auto-supply exportJson for any module that has getData but no exportJson.
    // This ensures the JSON button is enabled for every analysis module without
    // requiring each page to implement its own download handler.
    if (typeof result.getData === 'function' && typeof result.exportJson !== 'function') {
      result.exportJson = this._buildGenericJsonExport(result.getData, this.module);
    }

    return result;
  },

  /**
   * Returns a generic exportJson callback that downloads the current getData()
   * payload as a JSON file.  Used as a fallback for any module that registers
   * getData but does not supply its own exportJson.
   */
  _buildGenericJsonExport(getData, moduleName) {
    return () => {
      const data = getData();
      if (!data) { alert('No data available for export yet.'); return; }
      const ts   = new Date().toISOString().replace(/[:.TZ]/g, '').replace(/-/g, '').slice(0, 14);
      const safe = String(moduleName || 'data').replace(/[^a-z0-9]/gi, '_');
      const payload = {
        module:      moduleName,
        exportedAt:  new Date().toISOString(),
        headers:     data.headers,
        usedRows:    data.usedRows,
        allRows:     data.allRows,
        columnRoles: data.columnRoles || {},
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href = url;
      a.download = `${safe}_data_${ts}.json`;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
    };
  },

  _ensureDefaultActions() {
    if (this.module === 'univariate') {
      const existing = this._pendingActions || {};
      this._pendingActions = this._mergeActionsWithFallback(existing);
    } else if (this.module === 'correlations') {
      const existing = this._pendingActions || {};
      this._pendingActions = this._mergeActionsWithFallback(existing);
    } else if (this._pendingActions) {
      return;
    }
  },

  _buildCorrelationFallbackActions() {
    const safeName = (name) => String(name || 'Correlations').replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 40);
    const timestamp = () => new Date().toISOString().slice(0, 19).replace(/[-T:]/g, '');
    const downloadBlob = (blob, filename) => {
      if (typeof window.navigator !== 'undefined' && typeof window.navigator.msSaveOrOpenBlob === 'function') {
        window.navigator.msSaveOrOpenBlob(blob, filename);
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement('a'), { href: url, download: filename });
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
    };
    const esc = (value) => String(value ?? '').replace(/[<>&"]/g, (m) => ({ '<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;' }[m]));
    const escAttr = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const absolutize = (value, baseUrl) => {
      if (!value) return value;
      const raw = String(value).trim();
      if (!raw || raw.startsWith('#') || raw.startsWith('data:') || raw.startsWith('javascript:')) return raw;
      try { return new URL(raw, baseUrl).href; } catch (e) { return raw; }
    };
    const normalizeAssetUrls = (root, baseUrl) => {
      if (!root) return;
      ['href', 'src', 'poster'].forEach((attr) => {
        root.querySelectorAll(`[${attr}]`).forEach((el) => {
          const raw = el.getAttribute(attr);
          if (raw) el.setAttribute(attr, absolutize(raw, baseUrl));
        });
      });
    };
    const appendQueryParam = (url, key, value) => {
      try {
        const u = new URL(url, window.location.href);
        u.searchParams.set(key, value);
        return u.href;
      } catch (e) {
        return url;
      }
    };
    const getCorrelationData = () => {
      if (window.correlationData && window.correlationData.headers && window.correlationData.data) return window.correlationData;
      try {
        const stored = sessionStorage.getItem('correlationData');
        if (stored) return JSON.parse(stored);
      } catch (e) {}
      try {
        const stored = localStorage.getItem('correlationData') || localStorage.getItem('correlationResults');
        if (stored) return JSON.parse(stored);
      } catch (e) {}
      return null;
    };
    const getFallbackData = () => {
      const payload = getCorrelationData();
      if (!payload || !Array.isArray(payload.headers) || !Array.isArray(payload.data)) return null;
      const headers = payload.headers.slice();
      const rows = payload.data.map((row) => headers.map((header) => row && typeof row === 'object' ? row[header] : null));
      // Forward source-level filter fields when they exist on the persisted
      // correlationData so the row-filter UI can see the FULL source range
      // (sourceHeaders / sourceRowsAll, e.g. 19 cols × 128 rows) and not
      // just the analysis subset (e.g. 7 cols × 95 rows). Without this,
      // child views like Taylor / Reliability / Descriptives that rely on
      // this fallback would lose the full-source view, so the banner and
      // Excel-style filter table would think nothing is filtered.
      const out = {
        headers,
        allRows: rows,
        usedRows: rows,
        fullRange: null,
        usedRange: null,
        columnRoles: headers.map(() => 'variable'),
        notice: null
      };
      if (Array.isArray(payload.sourceHeaders) && payload.sourceHeaders.length) {
        out.sourceHeaders = payload.sourceHeaders.slice();
      }
      if (Array.isArray(payload.sourceRowsAll) && payload.sourceRowsAll.length) {
        out.sourceRowsAll = payload.sourceRowsAll.map((r) => Array.isArray(r) ? r.slice() : r);
      }
      if (Array.isArray(payload.sourceRows)) {
        out.sourceRows = payload.sourceRows.map((r) => Array.isArray(r) ? r.slice() : r);
      }
      if (typeof payload.rowFilterActive === 'boolean') {
        out.rowFilterActive = payload.rowFilterActive;
      }
      if (payload.columnFilters && typeof payload.columnFilters === 'object') {
        out.columnFilters = payload.columnFilters;
      }
      if (Array.isArray(payload.analysisHeaders) && payload.analysisHeaders.length) {
        out.analysisHeaders = payload.analysisHeaders.slice();
      }
      return out;
    };
    const getCorrelationMenuItems = () => ([
      { id: 'matrix', label: 'Correlation Matrix', file: 'correlations/correlation-matrix-v2.html' },
      { id: 'network', label: 'Correlation Network', file: 'correlations/correlation-network.html' },
      { id: 'partial', label: 'Partial Correlations', file: 'correlations/correlation-partial.html' },
      { id: 'descriptives', label: 'Descriptive Statistics', file: 'correlations/descriptive-stats.html' },
      { id: 'by-group', label: 'By Group', file: 'correlations/by-group.html' }
    ]);
    const extractRichSnapshot = (doc, sourceUrl) => {
      const headClone = (doc.head ? doc.head.cloneNode(true) : document.createElement('head'));
      headClone.querySelectorAll('script, noscript').forEach((n) => n.remove());
      normalizeAssetUrls(headClone, sourceUrl);
      const bodyClone = (doc.body ? doc.body.cloneNode(true) : document.createElement('body'));
      bodyClone.querySelectorAll('script, noscript').forEach((n) => n.remove());
      normalizeAssetUrls(bodyClone, sourceUrl);
      this._prepareExportSnapshotBody(bodyClone);
      const primary = bodyClone.querySelector('.right-col') || bodyClone.querySelector('.container') || bodyClone;
      const payload = primary === bodyClone ? bodyClone.innerHTML : primary.outerHTML;
      return `<!DOCTYPE html><html><head><meta charset="utf-8">${headClone.innerHTML}</head><body>${payload}</body></html>`;
    };
    const captureSectionSnapshot = (url, liveData, viewId) => new Promise((resolve) => {
      const iframe = document.createElement('iframe');
      iframe.style.cssText = 'position:fixed;left:-99999px;top:-99999px;width:1360px;height:900px;opacity:0;pointer-events:none;';
      iframe.setAttribute('aria-hidden', 'true');
      let settled = false;
      let timer = null;
      const finish = (snapshotHtml, ok, viewData) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        try { iframe.remove(); } catch (e) {}
        resolve({ snapshotHtml, ok, viewData: viewData || null });
      };
      const tryCapture = (startedAt) => {
        try {
          const doc = iframe.contentDocument;
          if (!doc) return finish('', false);
          doc.querySelectorAll('#uniResultsViewTabs, .uni-results-tab-stack, .navrow-tabs').forEach((n) => n.remove());
          const hasRenderable = !!doc.querySelector('svg, canvas, .highcharts-root, .highcharts-container, table');
          if (hasRenderable || (Date.now() - startedAt) > 9000) {
            const viewData = viewId ? this._extractViewDataFromIframe(doc, iframe.contentWindow, viewId) : null;
            finish(extractRichSnapshot(doc, url), true, viewData);
          } else {
            setTimeout(() => tryCapture(startedAt), 250);
          }
        } catch (e) {
          finish('', false);
        }
      };
      iframe.addEventListener('load', () => {
        try {
          if (liveData && typeof iframe.contentWindow.handleDataReceived === 'function') {
            iframe.contentWindow.handleDataReceived(liveData);
          }
        } catch (_) {}
        setTimeout(() => tryCapture(Date.now()), liveData ? 1800 : 800);
      }, { once: true });
      timer = setTimeout(() => finish('', false), 12000);
      iframe.src = url;
      document.body.appendChild(iframe);
    });
    const fallbackDataSection = (data) => {
      const rows = data.allRows.slice(0, 500).map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('');
      const head = data.headers.map((header) => `<th>${esc(header)}</th>`).join('');
      return `<section><h2>Data Snapshot</h2><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>${data.allRows.length > 500 ? '<p class="meta">Only the first 500 rows are shown.</p>' : ''}</section>`;
    };
    return {
      moduleName: 'Correlation analysis',
      getData: getFallbackData,
      exportJson: () => {
        const payload = getCorrelationData();
        if (!payload) { alert('No correlation data available for export yet.'); return; }
        downloadBlob(
          new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
          `Correlation_Data_${timestamp()}.json`
        );
      },
      exportHtml: () => {
        const data = getFallbackData();
        const liveData = getCorrelationData();
        if (!data || !liveData) { alert('No correlation data available for export yet.'); return; }
        const sections = getCorrelationMenuItems();
        this._pickReportSections(sections, (selectedIds, cover) => {
          const selected = sections.filter((s) => selectedIds.includes(String(s.id)));

          const progressOverlay = document.createElement('div');
          progressOverlay.id = 'stExportProgressOverlay';
          progressOverlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:2147483400;display:flex;align-items:center;justify-content:center;padding:16px;';
          progressOverlay.innerHTML = `
            <div style="min-width:280px;max-width:440px;padding:16px 18px;border-radius:12px;border:1px solid rgba(148,163,184,.4);background:#111827;color:#e5e7eb;box-shadow:0 12px 28px rgba(2,6,23,.5);display:flex;flex-direction:column;gap:10px;">
              <div style="display:flex;align-items:center;gap:10px;">
                <span id="stExportSpinner" style="width:16px;height:16px;border:2px solid rgba(148,163,184,.3);border-top-color:#f97316;border-radius:999px;display:inline-block;animation:stExSpin .75s linear infinite;flex-shrink:0;"></span>
                <span id="stExportProgressLabel" style="font-size:13px;font-weight:600;letter-spacing:.2px;">Preparing export...</span>
              </div>
              <div style="height:4px;background:rgba(148,163,184,.2);border-radius:4px;overflow:hidden;">
                <div id="stExportProgressBar" style="height:100%;width:0%;background:#f97316;border-radius:4px;transition:width .3s ease;"></div>
              </div>
              <div id="stExportProgressSub" style="font-size:11px;color:#94a3b8;"></div>
            </div>
            <style>@keyframes stExSpin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}</style>
          `;
          document.body.appendChild(progressOverlay);
          const setProgress = (done, total, label) => {
            const pct = total > 0 ? Math.round((done / total) * 100) : 0;
            const bar = document.getElementById('stExportProgressBar');
            const lbl = document.getElementById('stExportProgressLabel');
            const sub = document.getElementById('stExportProgressSub');
            if (bar) bar.style.width = pct + '%';
            if (lbl && label) lbl.textContent = label;
            if (sub) sub.textContent = `${done} of ${total} sections captured`;
          };
          const closeProgress = () => {
            const el = document.getElementById('stExportProgressOverlay');
            if (el) el.remove();
          };

          (async () => {
            try { sessionStorage.setItem('correlationData', JSON.stringify(liveData)); } catch (_) {}
            const snapshotResults = [];
            for (let i = 0; i < selected.length; i += 1) {
              const s = selected[i];
              setProgress(i, selected.length, `Capturing: ${esc(s.label)}...`);
              const url = appendQueryParam(this.resolveDialogUrl(s.file), 'embed', '1');
              snapshotResults.push(await captureSectionSnapshot(url, liveData, String(s.id)));
            }
            setProgress(selected.length, selected.length, 'Building report...');
            const preliminary = this._buildSuccessfulExportSections(selected, snapshotResults, esc, escAttr, { cover });
            if (!preliminary.included.length) {
              closeProgress();
              alert('No sections could be captured for export. Try again or pick different sections.');
              return;
            }
            const sectionAi = {};
            if (cover.aiDescriptionPerSection || cover.aiInterpretationPerSection) {
              for (let i = 0; i < preliminary.included.length; i += 1) {
                const row = preliminary.included[i];
                setProgress(i, preliminary.included.length, `AI content: ${row.section.label}...`);
                sectionAi[String(row.section.id)] = await this._fetchExportSectionAiContent(
                  row.section,
                  row.snap,
                  'correlations',
                  cover.aiDescriptionPerSection,
                  cover.aiInterpretationPerSection
                );
              }
            }
            const exportSections = this._buildSuccessfulExportSections(selected, snapshotResults, esc, escAttr, { cover, sectionAi });
            if (!exportSections.included.length) {
              closeProgress();
              alert('No sections could be captured for export. Try again or pick different sections.');
              return;
            }
            const logoDataUrl = cover && cover.enabled ? await this._resolveExportLogoDataUrl(cover) : '';
            const coverHtml = this._buildExportCoverPageHtml(cover, logoDataUrl, esc);
            const reportCss = `body{font-family:Segoe UI,Arial,sans-serif;padding:24px;max-width:1120px;margin:auto;color:#0f172a}h1{margin-bottom:4px}h2{margin-top:28px}nav{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin:18px 0}section{page-break-inside:avoid;border-top:1px solid #e2e8f0;padding-top:14px}.meta{color:#475569;font-size:13px}.report-frame{width:100%;height:760px;border:1px solid #d1d5db;border-radius:10px;background:#fff}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #d1d5db;padding:6px 8px;text-align:center}th{background:#f1f5f9}a{color:#0ea5e9;text-decoration:none}a:hover{text-decoration:underline}${this._getExportCoverCss()}`;
            const introHtml = cover && cover.enabled
              ? `<nav><strong>Included sections</strong><ol>${exportSections.toc}</ol></nav>`
              : `<h1>Correlation Long Report</h1><p class="meta"><strong>Variables:</strong> ${data.headers.length} &nbsp;&middot;&nbsp; <strong>Rows:</strong> ${data.allRows.length} &nbsp;&middot;&nbsp; <strong>Generated:</strong> ${new Date().toLocaleString()}</p><nav><strong>Included sections</strong><ol>${exportSections.toc}</ol></nav>`;
            const reportBody = `${coverHtml}${introHtml}${exportSections.html}${fallbackDataSection(data)}`;
            const pageTitle = (cover && cover.enabled && cover.title) ? cover.title : 'Correlation Long Report';
            const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(pageTitle)}</title><style>${reportCss}</style></head><body>${reportBody}</body></html>`;
            closeProgress();
            downloadBlob(
              new Blob([html], { type: 'text/html' }),
              `Correlation_Report_${safeName(this.currentTitle || 'Correlation')}_${timestamp()}.html`
            );
          })().catch(() => closeProgress());
        }, {
          coverDefaults: {
            title: 'Correlation Analysis Report',
            subtitle: 'Statistico Interactive',
            subject: `${data.headers.length} variables · ${data.allRows.length} rows`,
            description: 'Correlation matrix export generated from the active workbook range.'
          }
        });
      }
    };
  },

  _buildUnivariateFallbackActions() {
    const coerceNumericVector = (input) => {
      if (!Array.isArray(input)) return [];
      if (!input.length) return [];
      const source = Array.isArray(input[0]) ? input.map((r) => (Array.isArray(r) ? r[0] : r)) : input;
      return source
        .map((v) => (v === null || v === undefined || v === '' ? null : Number(v)))
        .filter((v) => v === null || Number.isFinite(v));
    };

    const pickValues = (obj) => {
      if (!obj || typeof obj !== 'object') return [];
      return coerceNumericVector(
        obj.rawData ||
        obj.values ||
        obj.data?.rawData ||
        obj.data?.values ||
        obj.data ||
        obj.series ||
        []
      );
    };

    const getFallbackData = () => {
      try {
        // Prefer live in-memory globals over potentially stale localStorage
        const liveValues = coerceNumericVector(
          window.currentDataArray ||
          window.originalData ||
          window.currentData ||
          window.data ||
          []
        );

        let parsed = null;
        if (!liveValues.length) {
          // No live data — fall back to storage
          try {
            const raw = localStorage.getItem('univariateResults');
            if (raw) parsed = JSON.parse(raw);
          } catch (e) {}
          if (!parsed) {
            try {
              const rawSession = sessionStorage.getItem('univariateResults');
              if (rawSession) parsed = JSON.parse(rawSession);
            } catch (e) {}
          }
          if (!parsed && window.__statisticoLastUnivariateData && typeof window.__statisticoLastUnivariateData === 'object') {
            parsed = window.__statisticoLastUnivariateData;
          }
        }

        let values = liveValues.length ? liveValues : pickValues(parsed || {});
        if (!values.length) return null;

        const varName =
          (parsed && (parsed.column || parsed.variableName || parsed.variable || parsed.colName)) ||
          this.variableName ||
          'Variable';
        const allRows = values.map((v) => [v === null || v === undefined ? null : v]);
        return {
          headers: [varName],
          allRows,
          usedRows: allRows,
          fullRange: null,
          usedRange: null,
          columnRoles: ['y'],
          notice: null
        };
      } catch (e) {
        return null;
      }
    };

    const downloadBlob = (blob, filename) => {
      // msSaveOrOpenBlob works in WebView2 / Office Add-in without triggering
      // the "open this blob link" dialog that URL.createObjectURL causes
      if (typeof window.navigator !== 'undefined' && typeof window.navigator.msSaveOrOpenBlob === 'function') {
        window.navigator.msSaveOrOpenBlob(blob, filename);
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement('a'), { href: url, download: filename });
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
    };

    const timestamp = () => new Date().toISOString().slice(0, 19).replace(/[-T:]/g, '');
    const safeName = (name) => String(name || 'Variable').replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 30);
    const esc = (value) => String(value ?? '').replace(/[<>&"]/g, (m) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[m]));
    const escAttr = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const absolutize = (value, baseUrl) => {
      if (!value) return value;
      const raw = String(value).trim();
      if (!raw || raw.startsWith('#') || raw.startsWith('data:') || raw.startsWith('javascript:')) return raw;
      try { return new URL(raw, baseUrl).href; } catch (e) { return raw; }
    };
    const normalizeAssetUrls = (root, baseUrl) => {
      if (!root) return;
      ['href', 'src', 'poster'].forEach((attr) => {
        root.querySelectorAll(`[${attr}]`).forEach((el) => {
          const raw = el.getAttribute(attr);
          if (!raw) return;
          el.setAttribute(attr, absolutize(raw, baseUrl));
        });
      });
    };
    const appendQueryParam = (url, key, value) => {
      try {
        const u = new URL(url, window.location.href);
        u.searchParams.set(key, value);
        return u.href;
      } catch (e) {
        return url;
      }
    };
    const extractRichSnapshot = (doc, sourceUrl) => {
      const headClone = (doc.head ? doc.head.cloneNode(true) : document.createElement('head'));
      headClone.querySelectorAll('script, noscript').forEach((n) => n.remove());
      normalizeAssetUrls(headClone, sourceUrl);

      const bodyClone = (doc.body ? doc.body.cloneNode(true) : document.createElement('body'));
      bodyClone.querySelectorAll('script, noscript').forEach((n) => n.remove());
      normalizeAssetUrls(bodyClone, sourceUrl);
      this._prepareExportSnapshotBody(bodyClone);

      const primary =
        bodyClone.querySelector('.right-col') ||
        bodyClone.querySelector('.main-content') ||
        bodyClone.querySelector('.content') ||
        bodyClone.querySelector('.container') ||
        bodyClone;

      const payload = primary === bodyClone ? bodyClone.innerHTML : primary.outerHTML;
      return `<!DOCTYPE html><html><head><meta charset="utf-8">${headClone.innerHTML}</head><body>${payload}</body></html>`;
    };
    const captureSectionSnapshot = (url, liveData, viewId) => new Promise((resolve) => {
      const iframe = document.createElement('iframe');
      iframe.style.cssText = 'position:fixed;left:-99999px;top:-99999px;width:1360px;height:900px;opacity:0;pointer-events:none;';
      iframe.setAttribute('aria-hidden', 'true');
      let settled = false;
      let timer = null;
      const finish = (snapshotHtml, ok, viewData) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        try { iframe.remove(); } catch (e) {}
        resolve({ snapshotHtml, ok, viewData: viewData || null });
      };
      const tryCapture = (startedAt) => {
        try {
          const doc = iframe.contentDocument;
          if (!doc) return finish('', false);
          doc.querySelectorAll('#uniResultsViewTabs, .uni-results-tab-stack').forEach((n) => n.remove());
          if (url.indexOf('boxplot-standalone') !== -1) {
            const main = doc.getElementById('boxplotPanel-main');
            const outliers = doc.getElementById('boxplotPanel-outliers');
            if (main) {
              main.classList.add('is-active');
              main.style.display = '';
            }
            if (outliers) {
              outliers.classList.remove('is-active');
              outliers.style.display = 'none';
            }
          }
          const hasRenderable = !!doc.querySelector('svg, canvas, .highcharts-root, .highcharts-container, .chart, table');
          if (hasRenderable || (Date.now() - startedAt) > 9000) {
            const snapshot = extractRichSnapshot(doc, url);
            const viewData = viewId ? this._extractViewDataFromIframe(doc, iframe.contentWindow, viewId) : null;
            finish(snapshot, true, viewData);
            return;
          }
          setTimeout(() => tryCapture(startedAt), 250);
        } catch (e) {
          finish('', false);
        }
      };
      iframe.addEventListener('load', () => {
        // Inject live data to override any sample-data fallback loaded by the page
        try {
          if (liveData && typeof iframe.contentWindow.handleDataReceived === 'function') {
            iframe.contentWindow.handleDataReceived(liveData);
          }
        } catch (_) {}
        // Wait longer after data injection so charts have time to re-render
        setTimeout(() => tryCapture(Date.now()), liveData ? 1800 : 500);
      }, { once: true });
      timer = setTimeout(() => finish('', false), 6000);
      iframe.src = url;
      document.body.appendChild(iframe);
    });

    // Snapshot the page that is currently open (no iframe reload), so the
    // exported section matches exactly what the user sees.
    const captureLiveSnapshot = (viewId) => {
      try {
        const snapshotHtml = extractRichSnapshot(document, window.location.href);
        if (!snapshotHtml) return { snapshotHtml: '', ok: false, viewData: null };
        const doc = new DOMParser().parseFromString(snapshotHtml, 'text/html');
        doc.querySelectorAll('#stExportProgressOverlay, #stReportExportOverlay, .st-toast, .toast, .custom-dialog-overlay').forEach((n) => n.remove());
        const viewData = viewId ? this._extractViewDataFromIframe(document, window, viewId) : null;
        return { snapshotHtml: doc.documentElement.outerHTML, ok: true, viewData: viewData || null };
      } catch (_) {
        return { snapshotHtml: '', ok: false, viewData: null };
      }
    };

    const computeStats = (values) => {
      const numeric = (values || []).filter((v) => Number.isFinite(v));
      if (!numeric.length) return null;
      const sorted = [...numeric].sort((a, b) => a - b);
      const n = sorted.length;
      const mean = sorted.reduce((a, b) => a + b, 0) / n;
      const variance = n > 1 ? sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1) : 0;
      const q = (p) => {
        const pos = (n - 1) * p;
        const base = Math.floor(pos);
        const rest = pos - base;
        return sorted[base + 1] !== undefined
          ? sorted[base] + rest * (sorted[base + 1] - sorted[base])
          : sorted[base];
      };
      return {
        n,
        mean,
        sd: Math.sqrt(variance),
        min: sorted[0],
        q1: q(0.25),
        median: q(0.5),
        q3: q(0.75),
        max: sorted[n - 1]
      };
    };

    const getUnivariateMenuItems = () => {
      const cfg = this._getSharedSidebarConfig ? this._getSharedSidebarConfig() : null;
      const groups = (cfg && Array.isArray(cfg.groups)) ? cfg.groups : [];
      const items = [];
      const pushNavigate = (entry) => {
        if (!entry || !entry.label) return;
        items.push({
          id: entry.view || entry.file || entry.label,
          label: entry.label,
          file: entry.file || null
        });
      };
      groups.forEach((group) => {
        (group.items || []).forEach((item) => {
          if (item.type !== 'navigate' || !item.label) return;
          if (Array.isArray(item.facets) && item.facets.length) {
            item.facets.forEach((facet) => pushNavigate(facet));
          } else {
            pushNavigate(item);
          }
        });
      });
      const pinned = cfg && cfg.pinnedNav && cfg.pinnedNav.items;
      if (Array.isArray(pinned)) {
        pinned.forEach((item) => {
          if (item.type === 'navigate') pushNavigate(item);
        });
      }
      return items;
    };

    const percentile = (sorted, p) => {
      if (!sorted.length) return null;
      const pos = (sorted.length - 1) * p;
      const base = Math.floor(pos);
      const rest = pos - base;
      return sorted[base + 1] !== undefined
        ? sorted[base] + rest * (sorted[base + 1] - sorted[base])
        : sorted[base];
    };

    const sectionSpecificHtml = (sectionId, sectionLabel, values, stats, variableName) => {
      const sorted = [...values].sort((a, b) => a - b);
      const n = values.length;
      const commonStatsTable = stats ? `
        <table><thead><tr><th>n</th><th>Mean</th><th>SD</th><th>Min</th><th>Q1</th><th>Median</th><th>Q3</th><th>Max</th></tr></thead>
        <tbody><tr><td>${stats.n}</td><td>${stats.mean.toFixed(4)}</td><td>${stats.sd.toFixed(4)}</td><td>${stats.min.toFixed(4)}</td><td>${stats.q1.toFixed(4)}</td><td>${stats.median.toFixed(4)}</td><td>${stats.q3.toFixed(4)}</td><td>${stats.max.toFixed(4)}</td></tr></tbody></table>
      ` : '<p>No numeric summary available.</p>';

      if (sectionId === 'histogram') {
        if (!n) return '<p>No data for histogram.</p>';
        const bins = Math.max(5, Math.min(12, Math.round(Math.sqrt(n))));
        const min = sorted[0];
        const max = sorted[sorted.length - 1];
        const width = (max - min) / bins || 1;
        const counts = Array.from({ length: bins }, () => 0);
        values.forEach((v) => {
          const idx = Math.min(bins - 1, Math.max(0, Math.floor((v - min) / width)));
          counts[idx] += 1;
        });
        const rows = counts.map((c, i) => {
          const lo = min + i * width;
          const hi = i === bins - 1 ? max : lo + width;
          return `<tr><td>${lo.toFixed(4)} - ${hi.toFixed(4)}</td><td>${c}</td></tr>`;
        }).join('');
        return `<p>Histogram distribution for <strong>${esc(variableName)}</strong>.</p><table><thead><tr><th>Bin range</th><th>Frequency</th></tr></thead><tbody>${rows}</tbody></table>`;
      }

      if (sectionId === 'boxplot') {
        return `<p>Box plot five-number summary and spread indicators.</p>${commonStatsTable}`;
      }

      if (sectionId === 'cdf') {
        const points = [0.1, 0.25, 0.5, 0.75, 0.9].map((p) => {
          const x = percentile(sorted, p);
          return `<tr><td>${(p * 100).toFixed(0)}%</td><td>${x !== null ? x.toFixed(4) : '--'}</td></tr>`;
        }).join('');
        return `<p>Cumulative distribution checkpoints.</p><table><thead><tr><th>Percentile</th><th>Value</th></tr></thead><tbody>${points}</tbody></table>`;
      }

      if (sectionId === 'percentile') {
        const points = [0.01, 0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99].map((p) => {
          const x = percentile(sorted, p);
          return `<tr><td>P${(p * 100).toFixed(0)}</td><td>${x !== null ? x.toFixed(4) : '--'}</td></tr>`;
        }).join('');
        return `<p>Detailed percentile table.</p><table><thead><tr><th>Percentile</th><th>Value</th></tr></thead><tbody>${points}</tbody></table>`;
      }

      if (sectionId === 'kernel') {
        return `<p>Kernel density section (smoothed distribution overview).</p>${commonStatsTable}`;
      }

      if (sectionId === 'outliers') {
        if (!stats) return '<p>No outlier analysis available.</p>';
        const iqr = stats.q3 - stats.q1;
        const lower = stats.q1 - 1.5 * iqr;
        const upper = stats.q3 + 1.5 * iqr;
        const outliers = values.filter((v) => v < lower || v > upper);
        const outRows = outliers.length ? outliers.map((v, i) => `<tr><td>${i + 1}</td><td>${v.toFixed(4)}</td></tr>`).join('') : '<tr><td colspan="2">No observations were flagged by the IQR rule.</td></tr>';
        return `<p>IQR-based outlier detection (fences: ${lower.toFixed(4)} to ${upper.toFixed(4)}).</p><table><thead><tr><th>#</th><th>Outlier value</th></tr></thead><tbody>${outRows}</tbody></table>`;
      }

      if (sectionId === 'normality') {
        if (!stats || stats.sd === 0) return '<p>Normality metrics unavailable.</p>';
        const m3 = values.reduce((acc, v) => acc + Math.pow(v - stats.mean, 3), 0) / n;
        const m4 = values.reduce((acc, v) => acc + Math.pow(v - stats.mean, 4), 0) / n;
        const skew = m3 / Math.pow(stats.sd, 3);
        const kurt = (m4 / Math.pow(stats.sd, 4)) - 3;
        return `<p>Distribution shape diagnostics.</p><table><thead><tr><th>Metric</th><th>Value</th></tr></thead><tbody><tr><td>Skewness</td><td>${skew.toFixed(4)}</td></tr><tr><td>Excess Kurtosis</td><td>${kurt.toFixed(4)}</td></tr></tbody></table>`;
      }

      if (sectionId === 'qqplot') {
        const samples = [0.1, 0.25, 0.5, 0.75, 0.9].map((p) => {
          const obs = percentile(sorted, p);
          return `<tr><td>${(p * 100).toFixed(0)}%</td><td>${obs !== null ? obs.toFixed(4) : '--'}</td></tr>`;
        }).join('');
        return `<p>Quantile comparison points for PP/QQ interpretation.</p><table><thead><tr><th>Quantile</th><th>Observed value</th></tr></thead><tbody>${samples}</tbody></table>`;
      }

      if (sectionId === 'hypothesis') {
        if (!stats || n < 2) return '<p>Hypothesis summary unavailable.</p>';
        const se = stats.sd / Math.sqrt(n);
        const t = se ? stats.mean / se : 0;
        return `<p>One-sample hypothesis snapshot (H0: mean = 0).</p><table><thead><tr><th>Statistic</th><th>Value</th></tr></thead><tbody><tr><td>Mean</td><td>${stats.mean.toFixed(4)}</td></tr><tr><td>SE</td><td>${se.toFixed(4)}</td></tr><tr><td>t-stat</td><td>${t.toFixed(4)}</td></tr></tbody></table>`;
      }

      if (sectionId === 'confidence') {
        if (!stats || n < 2) return '<p>Confidence interval unavailable.</p>';
        const se = stats.sd / Math.sqrt(n);
        const z = 1.96;
        const lo = stats.mean - z * se;
        const hi = stats.mean + z * se;
        return `<p>95% confidence interval for the mean.</p><table><thead><tr><th>Mean</th><th>Lower</th><th>Upper</th></tr></thead><tbody><tr><td>${stats.mean.toFixed(4)}</td><td>${lo.toFixed(4)}</td><td>${hi.toFixed(4)}</td></tr></tbody></table>`;
      }

      return `<p>${esc(sectionLabel)} summary.</p>${commonStatsTable}`;
    };

    return {
      getData: () => getFallbackData(),
      exportJson: () => {
        const data = getFallbackData();
        if (!data) { alert('No data available for export yet.'); return; }
        const payload = {
          variableName: data.headers[0],
          sampleSize: data.allRows.length,
          values: data.allRows.map((r) => r[0])
        };
        downloadBlob(
          new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
          `Univariate_${safeName(data.headers[0])}_${timestamp()}.json`
        );
      },
      exportHtml: () => {
        const data = getFallbackData();
        if (!data) { alert('No data available for export yet.'); return; }
        const sections = getUnivariateMenuItems();
        if (!sections.length) {
          alert('No report sections available from the current menu.');
          return;
        }
        this._pickReportSections(sections, (selectedIds, cover) => {
          const selected = sections.filter((s) => selectedIds.includes(String(s.id)));
          const escapedVar = esc(data.headers[0]);

          // ── Progress overlay ──────────────────────────────────────────────
          const progressOverlay = document.createElement('div');
          progressOverlay.id = 'stExportProgressOverlay';
          progressOverlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:2147483400;display:flex;align-items:center;justify-content:center;padding:16px;';
          progressOverlay.innerHTML = `
            <div style="min-width:280px;max-width:440px;padding:16px 18px;border-radius:12px;border:1px solid rgba(148,163,184,.4);background:#111827;color:#e5e7eb;box-shadow:0 12px 28px rgba(2,6,23,.5);display:flex;flex-direction:column;gap:10px;">
              <div style="display:flex;align-items:center;gap:10px;">
                <span id="stExportSpinner" style="width:16px;height:16px;border:2px solid rgba(148,163,184,.3);border-top-color:#f97316;border-radius:999px;display:inline-block;animation:stExSpin .75s linear infinite;flex-shrink:0;"></span>
                <span id="stExportProgressLabel" style="font-size:13px;font-weight:600;letter-spacing:.2px;">Preparing export…</span>
              </div>
              <div style="height:4px;background:rgba(148,163,184,.2);border-radius:4px;overflow:hidden;">
                <div id="stExportProgressBar" style="height:100%;width:0%;background:#f97316;border-radius:4px;transition:width .3s ease;"></div>
              </div>
              <div id="stExportProgressSub" style="font-size:11px;color:#94a3b8;"></div>
            </div>
            <style>@keyframes stExSpin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}</style>
          `;
          document.body.appendChild(progressOverlay);

          const setProgress = (done, total, label) => {
            const pct = total > 0 ? Math.round((done / total) * 100) : 0;
            const bar = document.getElementById('stExportProgressBar');
            const lbl = document.getElementById('stExportProgressLabel');
            const sub = document.getElementById('stExportProgressSub');
            if (bar) bar.style.width = pct + '%';
            if (lbl && label) lbl.textContent = label;
            if (sub) sub.textContent = `${done} of ${total} sections captured`;
          };
          const closeProgress = () => {
            const el = document.getElementById('stExportProgressOverlay');
            if (el) el.remove();
          };
          // ─────────────────────────────────────────────────────────────────

          (async () => {
            const total = selected.length;
            const snapshotResults = [];

            // Ensure every iframe sees the current session's live data
            this._syncLiveDataToStorage();

            // Read it back as the payload to inject directly into each iframe
            let liveData = null;
            try { const r = localStorage.getItem('univariateResults'); if (r) liveData = JSON.parse(r); } catch (_) {}
            for (let i = 0; i < total; i += 1) {
              const s = selected[i];
              setProgress(i, total, `Capturing: ${esc(s.label)}…`);
              if (!s.file) {
                snapshotResults.push({ ok: false, snapshotHtml: '', noFile: true });
              } else if (String(s.id) === String(this.currentView || '')) {
                // The section being exported is the page on screen: snapshot it
                // directly so the report reflects the user's live configuration
                // (H0 / alternative / alpha, bins, CI level…) and the results
                // they are looking at, instead of a freshly loaded default view.
                snapshotResults.push(captureLiveSnapshot(String(s.id)));
              } else {
                const url = appendQueryParam(this.resolveDialogUrl(s.file), 'embed', '1');
                snapshotResults.push(await captureSectionSnapshot(url, liveData, String(s.id)));
              }
            }
            setProgress(total, total, 'Building report…');

            const preliminary = this._buildSuccessfulExportSections(selected, snapshotResults, esc, escAttr, { cover });
            if (!preliminary.included.length) {
              closeProgress();
              alert('No sections could be captured for export. Try again or pick different sections.');
              return;
            }
            const sectionAi = {};
            if (cover.aiDescriptionPerSection || cover.aiInterpretationPerSection) {
              for (let i = 0; i < preliminary.included.length; i += 1) {
                const row = preliminary.included[i];
                setProgress(i, preliminary.included.length, `AI content: ${row.section.label}…`);
                sectionAi[String(row.section.id)] = await this._fetchExportSectionAiContent(
                  row.section,
                  row.snap,
                  'univariate',
                  cover.aiDescriptionPerSection,
                  cover.aiInterpretationPerSection
                );
              }
            }
            const exportSections = this._buildSuccessfulExportSections(selected, snapshotResults, esc, escAttr, { cover, sectionAi });

            const logoDataUrl = cover && cover.enabled ? await this._resolveExportLogoDataUrl(cover) : '';
            const coverHtml = this._buildExportCoverPageHtml(cover, logoDataUrl, esc);
            const reportCss = `body{font-family:Segoe UI,Arial,sans-serif;padding:24px;max-width:1120px;margin:auto;color:#0f172a}h1{margin-bottom:4px}h2{margin-top:28px}nav{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin:18px 0}section{page-break-inside:avoid;border-top:1px solid #e2e8f0;padding-top:14px}.meta{color:#475569;font-size:13px}.report-frame{width:100%;height:760px;border:1px solid #d1d5db;border-radius:10px;background:#fff}a{color:#0ea5e9;text-decoration:none}a:hover{text-decoration:underline}${this._getExportCoverCss()}`;
            const introHtml = cover && cover.enabled
              ? `<nav><strong>Included sections</strong><ol>${exportSections.toc}</ol></nav>`
              : `<h1>Univariate Long Report</h1><p class="meta"><strong>Variable:</strong> ${escapedVar} &nbsp;&middot;&nbsp; <strong>Generated:</strong> ${new Date().toLocaleString()}</p><nav><strong>Included sections</strong><ol>${exportSections.toc}</ol></nav>`;
            const reportBody = `${coverHtml}${introHtml}${exportSections.html}`;
            const pageTitle = (cover && cover.enabled && cover.title) ? cover.title : `${escapedVar} - Long Report`;
            const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${pageTitle}</title><style>${reportCss}</style></head><body>${reportBody}</body></html>`;

            closeProgress();
            downloadBlob(
              new Blob([html], { type: 'text/html' }),
              `Univariate_Report_${safeName(data.headers[0])}_${timestamp()}.html`
            );
          })().catch(() => closeProgress());
        }, {
          coverDefaults: {
            title: 'Univariate Analysis Report',
            subtitle: 'Statistico Interactive',
            subject: data.headers[0],
            description: `Descriptive and inferential views for ${data.headers[0]} (n=${data.allRows.length}).`
          }
        });
      }
    };
  },

  getDecimalPreference() {
    if (window.StatisticoNumberFormat) return window.StatisticoNumberFormat.getPreference();
    try { return '2'; } catch (e) { return '2'; }
  },

  setDecimalPreference(value) {
    if (window.StatisticoNumberFormat) {
      const result = window.StatisticoNumberFormat.setPreference(value);
      this._decimalStorageFailed = !!result.storageFailed;
      return result.value;
    }
    const raw = value === undefined || value === null || value === '' ? '2' : String(value);
    const n = parseInt(raw, 10);
    const safe = raw === 'auto' ? 'auto' : (Number.isFinite(n) && n >= 0 && n <= 6 ? String(n) : '2');
    this._decimalPreference = safe;
    this._decimalStorageFailed = false;
    return safe;
  },

  _installDecimalOverride() {
    if (typeof Number.prototype.__statisticoToFixedOriginal === 'function') return;
    Number.prototype.__statisticoToFixedOriginal = Number.prototype.toFixed;
    Number.prototype.toFixed = function (digits) {
      try {
        const pref = (window.StatisticoNumberFormat && StatisticoNumberFormat.getPreference()) || this._decimalPreference || '2';
        if (pref !== 'auto') {
          const forced = Math.max(0, parseInt(pref, 10) || 0);
          return Number.prototype.__statisticoToFixedOriginal.call(this, forced);
        }
      } catch (e) {}
      return Number.prototype.__statisticoToFixedOriginal.call(this, digits);
    };
  },

  applyDecimalPreferenceToPage(value, options = {}) {
    const normalized = this.setDecimalPreference(value);
    this._installDecimalOverride();
    const headerSelect = document.getElementById('decimalSelect');
    if (headerSelect && headerSelect.value !== normalized) headerSelect.value = normalized;
    const headerValue = document.getElementById('headerDecimalValue');
    if (headerValue) headerValue.textContent = normalized === 'auto' ? 'Auto' : normalized;
    const headerBtn = document.getElementById('headerDecimalBtn');
    if (headerBtn) headerBtn.setAttribute('aria-label', 'Decimals ' + (normalized === 'auto' ? 'Auto' : normalized));
    const headerExample = document.getElementById('headerDecimalExample');
    if (headerExample && window.StatisticoNumberFormat) {
      headerExample.textContent = window.StatisticoNumberFormat.formatNumber({
        value: 0.30482, role: 'measurement', preference: normalized, locale: 'en-US'
      });
    }
    const storageNote = document.getElementById('headerDecimalStorage');
    if (storageNote) storageNote.hidden = !this._decimalStorageFailed;
    const headerMenu = document.getElementById('headerDecimalMenu');
    if (headerMenu) {
      headerMenu.querySelectorAll('.header-decimals-option').forEach((btn) => {
        const valueText = (btn.textContent || '').trim();
        const optionValue = valueText.toLowerCase() === 'auto' ? 'auto' : valueText;
        const active = optionValue === normalized;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }

    const numericValue = normalized === 'auto' ? null : String(Math.max(0, parseInt(normalized, 10) || 0));
    const localSelect = document.getElementById('decimals');
    if (localSelect && numericValue !== null && localSelect.value !== numericValue) {
      localSelect.value = numericValue;
      if (typeof window.updateVisualization === 'function') window.updateVisualization();
    }
    const legacySelect = document.getElementById('decimalsSelect');
    if (legacySelect && numericValue !== null && legacySelect.value !== numericValue) {
      legacySelect.value = numericValue;
      if (typeof window.updateDecimals === 'function') window.updateDecimals(numericValue);
    }

    const hasSetter = typeof window.setDecimalPrecision === 'function';
    const hasUpdater = typeof window.updateDecimalPrecision === 'function';
    if (hasSetter) window.setDecimalPrecision();
    else if (hasUpdater) window.updateDecimalPrecision();
    else if (options && options.isUserChange && typeof window.createHistogram !== 'function') {
      // Pages that still format only through toFixed pick up the preference on the next render.
    }

    document.dispatchEvent(new CustomEvent('statistico-decimals-changed', { detail: { value: normalized } }));
  },

  onDecimalChange(value) {
    this.applyDecimalPreferenceToPage(value, { isUserChange: true });
  },

  setDecimalOverrideNote(text) {
    const note = document.getElementById('headerDecimalOverride');
    if (!note) return;
    const message = text ? String(text) : '';
    note.textContent = message;
    note.hidden = !message;
  },

  toggleDecimalMenu() {
    const menu = document.getElementById('headerDecimalMenu');
    const btn = document.getElementById('headerDecimalBtn');
    if (!menu) return;
    const open = !menu.classList.contains('show');
    menu.classList.toggle('show', open);
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    const header = document.querySelector('.statistico-header');
    if (header) header.classList.toggle('header-decimals-open', open);
  },

  closeDecimalMenu() {
    const menu = document.getElementById('headerDecimalMenu');
    const btn = document.getElementById('headerDecimalBtn');
    if (menu) menu.classList.remove('show');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    const header = document.querySelector('.statistico-header');
    if (header) header.classList.remove('header-decimals-open');
  },

  selectDecimalOption(value) {
    this.onDecimalChange(value);
    this.closeDecimalMenu();
  },

  _uniFilterAssetBase() {
    const { origin, pathname } = window.location;
    if (pathname.includes('/dialogs/views/')) {
      return `${origin}${pathname.split('/dialogs/views/')[0]}/dialogs/views/shared/`;
    }
    return `${origin}/dialogs/views/shared/`;
  },

  _injectUniFilterAssets() {
    const v = '20261020checks';
    const base = this._uniFilterAssetBase();
    const cssHref = `${base}uni-filter-shared.css?v=${v}`;
    const existingCss = document.querySelector('link[data-uni-filter-shared-css]');
    if (!existingCss) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = cssHref;
      link.setAttribute('data-uni-filter-shared-css', '1');
      document.head.appendChild(link);
    } else if (existingCss.getAttribute('href') !== cssHref) {
      existingCss.setAttribute('href', cssHref);
    }
    const scriptSrc = `${base}uni-row-filter.js?v=${v}`;
    const filterApiSrc = `${base}filter.js?v=${v}`;

    // Load the lean Filter API. It has no side effects — just exposes
    // window.Filter — so it's safe to load even on pages that don't use
    // it directly. Migrated views call Filter.attach themselves; legacy
    // views still rely on _initUniRowFilterFromStorage.
    const ensureFilterApi = () => {
      // Trust window.Filter once it is fully loaded. Pages may preload
      // filter.js with a relative href to avoid the boot-time flicker.
      if (window.Filter && typeof window.Filter.attach === 'function') return;
      const existing = document.querySelector('script[data-filter-api]') ||
        document.querySelector('script[src*="/shared/filter.js"]');
      if (existing) return; // already loading
      const fs = document.createElement('script');
      fs.src = filterApiSrc;
      fs.setAttribute('data-filter-api', '1');
      document.head.appendChild(fs);
    };

    const boot = () => {
      try {
        this._ensureUniFilterOverlay();
        this._ensureUniFilterHelpOverlay();
        this._ensureUniFilterInHeader();
        ensureFilterApi();
        // Only run the storage-driven init the FIRST time UniRowFilter is
        // wired up. Re-running it on every header render() races with
        // finishAndClose: it resets _appliedRows back to the full dataset,
        // which would silently revert filters in correlations / regression /
        // ANOVA / etc. Subsequent boots only refresh chrome.
        if (!this._uniFilterBootstrapped) {
          this._initUniRowFilterFromStorage();
          this._installUniFilterChangeListener();
          this._uniFilterBootstrapped = true;
        } else {
          this._ensureUniFilterInHeader();
        }
      } catch (e) {
        console.warn('Row filter bootstrap deferred:', e);
      }
    };
    const existingScript = document.querySelector('script[data-uni-row-filter]') ||
      document.querySelector('script[src*="/shared/uni-row-filter.js"]') ||
      document.querySelector('script[src*="uni-row-filter.js"]');
    // Trust window.UniRowFilter once it is fully loaded (init + finishAndClose
    // exposed). Pages may preload uni-row-filter.js with a relative href
    // (e.g. "../shared/uni-row-filter.js") to eliminate the boot-time
    // "FILTER —" flicker; a stricter URL check would needlessly reload
    // them and reset the closure state.
    const needsReload =
      !window.UniRowFilter ||
      typeof window.UniRowFilter.init !== 'function' ||
      typeof window.UniRowFilter.finishAndClose !== 'function' ||
      !existingScript;
    if (!needsReload) {
      boot();
      return;
    }
    this._uniFilterBootstrapped = false;
    if (existingScript && existingScript.parentNode) existingScript.parentNode.removeChild(existingScript);
    const s = document.createElement('script');
    s.src = scriptSrc;
    s.setAttribute('data-uni-row-filter', '1');
    s.onload = boot;
    document.head.appendChild(s);
  },

  _ensureUniFilterOverlay() {
    const overlayVersion = 'v3';
    const existing = document.getElementById('uniFilterOverlay');
    if (existing && existing.getAttribute('data-overlay-version') === overlayVersion) return;
    if (existing) existing.remove();
    const el = document.createElement('div');
    el.innerHTML = [
      '<div class="sb-ai-overlay" id="uniFilterOverlay" data-overlay-version="v3" onclick="UniRowFilter.close(event)">',
      '<div class="sb-ai-panel" style="width:min(1020px,97vw);max-height:88vh;display:flex;flex-direction:column;" onclick="event.stopPropagation()">',
      '<div style="display:flex;align-items:center;justify-content:flex-start;margin-bottom:12px;">',
      '<span style="font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:.1em;color:var(--accent-1);">',
      '<i class="fa-solid fa-filter" style="margin-right:6px;"></i>Filter Source Range</span>',
      '</div>',
      '<div class="uni-filt-help-panel">',
      '<h4><i class="fa-solid fa-lightbulb"></i> Step-by-step</h4>',
      '<ol>',
      (this.module === 'univariate'
        ? '<li>The table below is your <strong>hub workbook range</strong> (all columns). The analysis column is marked with ★.</li>'
        : '<li>The table below is your <strong>source range</strong> (all columns).</li>'),
      '<li>Click <strong>▼</strong> on a column header to choose which values to keep (Excel-style).</li>',
      '<li>Press <strong>OK</strong> on the dropdown to preview updates in the filter table.</li>',
      '<li>Press <strong>Finish &amp; Apply</strong> to freeze the dataset this module uses.</li>',
      '<li><strong>Filter</strong> controls which rows are analyzed. It is separate from chart zoom/range controls.</li>',
      '<li><strong>Clear all filters</strong> restores every row from the original range.</li>',
      '</ol>',
      '</div>',
      '<div class="uni-filt-toolbar"><div class="uni-filt-summary" id="uniFilterSummary">Filter rows from the workbook range.</div>',
      '<button type="button" class="uni-filt-clear-btn" onclick="StatisticoHeader.clearAllRowFiltersAndApply()">Clear all filters</button></div>',
      '<div id="uniFilterContent" style="overflow:auto;flex:1;min-height:0;max-height:none;border:1px solid rgba(148,163,184,.25);border-radius:8px;"></div>',
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">',
      '<button type="button" onclick="UniRowFilter.close()" style="padding:7px 12px;border:1px solid var(--border);border-radius:7px;background:transparent;color:var(--text-secondary);font-size:12px;font-weight:600;cursor:pointer;">Exit</button>',
      '<button type="button" id="uniFilterApplyBtn" onclick="StatisticoHeader.applyUniRowFilterAndClose()" style="padding:7px 12px;border:1px solid rgba(255,165,120,.5);border-radius:7px;background:rgba(255,165,120,.18);color:#ffd8be;font-size:12px;font-weight:700;cursor:pointer;">Finish &amp; Apply</button>',
      '</div>',
      '</div></div>'
    ].join('');
    while (el.firstChild) document.body.appendChild(el.firstChild);
  },

  _ensureUniFilterHelpOverlay() {
    if (document.getElementById('uniFilterHelpOverlay')) return;
    document.body.insertAdjacentHTML('beforeend',
      '<div class="sb-ai-overlay" id="uniFilterHelpOverlay" onclick="StatisticoHeader.closeUniFilterHelp(event)">' +
      '<div class="uni-filter-help-panel" onclick="event.stopPropagation()">' +
      '<h3><i class="fa-solid fa-circle-info"></i> How to filter & what updates</h3>' +
      '<p><strong>Filter</strong> picks <em>which source rows</em> from the workbook range are shown or analysed. ' +
      'When a module exposes a recalculation hook, the visible results update from the filtered rows.</p>' +
      '<ol>' +
      '<li>Click <strong>Filter</strong> in the header (info icon opens this guide).</li>' +
      '<li>Click <strong>▼</strong> on a column header, choose values, then <strong>OK</strong>.</li>' +
      '<li>Click <strong>Finish &amp; Apply</strong> to freeze the filtered dataset used by this module.</li>' +
      '<li><strong>Clear all filters</strong> restores all rows from the original range.</li>' +
      '<li>Use <strong>View Data</strong> to inspect the currently frozen rows in scope.</li>' +
      '</ol>' +
      '<div class="uni-filter-help-outcomes"><strong>What updates:</strong> View Data and module results refresh after Finish &amp; Apply.</div>' +
      '<button type="button" class="uni-filter-help-close" onclick="StatisticoHeader.closeUniFilterHelp()">Got it</button>' +
      '</div></div>');
  },

  openUniFilterHelp() {
    this._ensureUniFilterHelpOverlay();
    const o = document.getElementById('uniFilterHelpOverlay');
    if (o) o.classList.add('sb-ai-overlay--visible');
  },

  closeUniFilterHelp(e) {
    if (e && e.target && e.target.id !== 'uniFilterHelpOverlay') return;
    const o = document.getElementById('uniFilterHelpOverlay');
    if (o) o.classList.remove('sb-ai-overlay--visible');
  },

  /**
   * One-click "Clear all filters" — resets the staging criteria, commits
   * the cleared (full) dataset to the page (so the page's onApply
   * handler runs, which in turn updates window.<moduleData>, persists
   * to sessionStorage, and publishes the global row-filter state to
   * inactive), and KEEPS the filter table panel open so the user can
   * inspect the cleared state and apply new filters without having to
   * re-open the panel.
   *
   * Replaces the previous UX where "Clear all filters" only reset the
   * staging area and required a separate "Finish & Apply" click — that
   * extra step was easy to miss and caused the filter to look cleared
   * locally while the rest of the session still saw it active. With
   * this single action the rule "filter from any view, clear from any
   * view" holds: clearing is symmetric to filtering.
   */
  clearAllRowFiltersAndApply() {
    try {
      if (typeof UniRowFilter === 'undefined') return;
      if (typeof UniRowFilter.clearAll === 'function') {
        UniRowFilter.clearAll();
      }
      // clearAll resets _columnFilters and rebuilds _filteredRows to
      // the full _allRows, but does NOT touch _appliedRows. Commit
      // without closing so _appliedRows = full set and the page's
      // onApply(allRows) fires — that's the single chokepoint every
      // view (matrix, network, taylor, partial, reliability,
      // descriptives, regression, ANOVA, PCA, …) routes through to
      // update its own data layer + the global filter state.
      if (typeof UniRowFilter.applyWithoutClosing === 'function') {
        UniRowFilter.applyWithoutClosing();
      } else if (typeof UniRowFilter.finishAndClose === 'function') {
        // Older builds without applyWithoutClosing — fall back to
        // the closing variant so at least the clear takes effect.
        UniRowFilter.finishAndClose();
      }
      // Defensive: even if the page's onApply chain failed for some
      // reason, force the global state to inactive so other modules
      // / views don't resurrect the filter on next load.
      try { this._setGenericRowFilterState(null); } catch (_e) {}
      // Re-render the filter table so the user sees the now-full row
      // set straight away (the panel stays open).
      try {
        if (typeof UniRowFilter.renderFilterTable === 'function') {
          UniRowFilter.renderFilterTable();
        }
      } catch (_e) {}
      if (typeof this.updateUniFilterChrome === 'function') {
        try { this.updateUniFilterChrome(); } catch (_e) {}
      }
    } catch (e) {
      console.warn('clearAllRowFiltersAndApply failed:', e);
    }
  },

  applyUniRowFilterAndClose() {
    try {
      if (typeof UniRowFilter === 'undefined' || typeof UniRowFilter.finishAndClose !== 'function') return;
      const metaBefore = (typeof UniRowFilter.getSourceMeta === 'function') ? UniRowFilter.getSourceMeta() : null;
      // Snapshot the filtered rows BEFORE finishAndClose, since the apply
      // path may trigger a render that re-initialises UniRowFilter and
      // clobbers _appliedRows back to the full dataset (race observed in
      // correlations).
      const filteredSnapshot = (typeof UniRowFilter.getSourceMeta === 'function')
        ? (metaBefore && Array.isArray(metaBefore.filteredRows) ? metaBefore.filteredRows.slice() : null)
        : null;
      UniRowFilter.finishAndClose();
      try {
        const total = metaBefore && Array.isArray(metaBefore.allRows) ? metaBefore.allRows.length : 0;
        const shown = filteredSnapshot ? filteredSnapshot.length : 0;
        this._showRowFilterToast(shown, total);
      } catch (_e) {}
      // NOTE: We deliberately do NOT re-publish here. `finishAndClose` already
      // invoked `_onApply` synchronously, which routes through whichever
      // handler the module installed (publishHeaderRowFilterChange for
      // correlations, publishUniFilterChange for univariate). A second publish
      // here used to race against re-init inside render() and reverted
      // correlations to the full dataset.
    } catch (e) {
      console.warn('applyUniRowFilterAndClose failed:', e);
    }
  },

  _showRowFilterToast(shown, total) {
    const wrap = document.getElementById('uniFilterToast') || (() => {
      const el = document.createElement('div');
      el.id = 'uniFilterToast';
      el.style.position = 'fixed';
      el.style.right = '16px';
      el.style.bottom = '16px';
      el.style.zIndex = '99999';
      el.style.padding = '8px 12px';
      el.style.borderRadius = '8px';
      el.style.border = '1px solid rgba(255,165,120,.45)';
      el.style.background = 'rgba(13,21,38,.92)';
      el.style.color = '#ffd8be';
      el.style.fontSize = '12px';
      el.style.fontWeight = '700';
      el.style.boxShadow = '0 8px 24px rgba(0,0,0,.35)';
      el.style.opacity = '0';
      el.style.transition = 'opacity .18s ease';
      document.body.appendChild(el);
      return el;
    })();
    const safeShown = Number.isFinite(Number(shown)) ? Number(shown) : 0;
    const safeTotal = Number.isFinite(Number(total)) ? Number(total) : 0;
    wrap.textContent = `Applied row filter: ${safeShown} of ${safeTotal} rows`;
    wrap.style.opacity = '1';
    if (this._uniFilterToastTimer) clearTimeout(this._uniFilterToastTimer);
    this._uniFilterToastTimer = setTimeout(() => {
      wrap.style.opacity = '0';
    }, 2000);
  },

  _dropMismatchedUniStore(liveN) {
    try {
      const raw = sessionStorage.getItem('univariateResults') || localStorage.getItem('univariateResults');
      if (!raw) return;
      const stored = JSON.parse(raw);
      const storedN = stored && Array.isArray(stored.values) ? stored.values.length : 0;
      const demo = stored && /demo sample|local browser test/i.test(String(stored.dataSource || ''));
      if (demo || (storedN > 0 && storedN !== liveN)) {
        sessionStorage.removeItem('univariateResults');
        localStorage.removeItem('univariateResults');
      }
    } catch (e) {}
  },

  _getUniStored() {
    try {
      const sessionRaw = sessionStorage.getItem('univariateResults');
      if (sessionRaw) return JSON.parse(sessionRaw);
      const localRaw = localStorage.getItem('univariateResults');
      if (!localRaw) return null;
      const parsed = JSON.parse(localRaw);
      if (parsed && parsed.rowFilterActive) {
        const cleaned = this._clearLegacyUniPayloadFilter(parsed);
        try { localStorage.setItem('univariateResults', JSON.stringify(cleaned)); } catch (_e) {}
        return cleaned;
      }
      return parsed;
    } catch (_e) { return null; }
  },

  _clearLegacyUniPayloadFilter(payload) {
    if (!payload || typeof payload !== 'object') return payload;
    const headers = Array.isArray(payload.sourceHeaders) && payload.sourceHeaders.length
      ? payload.sourceHeaders
      : payload.headers;
    const allRows = Array.isArray(headers)
      ? this._normalizeRowFilterRows(payload.sourceRowsAll || payload.allRows || payload.sourceRows || payload.usedRows, headers)
      : [];
    const clean = { ...payload };
    delete clean.columnFilters;
    clean.rowFilterActive = false;
    if (headers && allRows.length) {
      const columnIndex = payload.columnIndex != null ? Number(payload.columnIndex) : 0;
      const values = this._extractRowFilterValues(allRows, columnIndex, payload.transform, payload.trim);
      clean.sourceHeaders = headers.slice();
      clean.sourceRowsAll = allRows.map((r) => r.slice());
      clean.sourceRows = allRows.map((r) => r.slice());
      clean.usedRows = allRows.map((r) => r.slice());
      clean.values = values;
      clean.data = values;
      clean.rawData = values;
      clean.n = values.length;
    }
    return clean;
  },

  /* ─────────────────────────────────────────────────────────────────
     Row-filter state is GLOBAL across all modules and all views.
     A single sessionStorage entry (`statistico-row-filter::active`)
     is the single source of truth. The `moduleName` argument that
     the rest of the codebase passes around is preserved purely for
     diagnostics / `state.module` / `state.view` annotations — the
     storage location and in-memory cache key are the same regardless
     of caller. This guarantees that a filter applied in correlations
     is immediately visible to univariate / regression / ANOVA / …
     and vice versa, until cleared or invalidated by a fresh analysis
     on a different source range (different headers).
  ───────────────────────────────────────────────────────────────── */
  _rowFilterKey(_moduleName) {
    return 'active';
  },

  _rowFilterStorageKey(_moduleName) {
    return 'statistico-row-filter::active';
  },

  _isHeaderRowFilterStateCompatible(state, headers) {
    if (!state || !Array.isArray(state.headers) || !Array.isArray(headers)) return false;
    if (state.headers.length !== headers.length) return false;
    for (let i = 0; i < headers.length; i += 1) {
      if (String(state.headers[i]) !== String(headers[i])) return false;
    }
    return true;
  },

  _normalizeRowFilterRows(rows, headers) {
    const width = Array.isArray(headers) ? headers.length : 0;
    return (Array.isArray(rows) ? rows : []).map((row) => {
      if (Array.isArray(row)) {
        if (!width) return row.slice();
        if (row.length > width) {
          // Some filter UIs include a leading helper/index column.
          // If detected, drop that first column instead of truncating a real data column.
          if (row.length === width + 1) {
            const first = row[0];
            const n = typeof first === 'number' ? first : parseFloat(first);
            if (Number.isFinite(n)) return row.slice(1, 1 + width);
          }
        }
        return row.slice(0, width);
      }
      if (row && typeof row === 'object') {
        return (headers || Object.keys(row)).map((h) => row[h]);
      }
      return [row];
    });
  },

  _cloneRowFilterCriteria(criteria) {
    const MAX_FILTER_VALUES = 400;
    const out = {};
    Object.keys(criteria || {}).forEach((key) => {
      const value = criteria[key];
      if (Array.isArray(value)) {
        if (value.indexOf('__SHOW_NOTHING__') >= 0) out[key] = ['__SHOW_NOTHING__'];
        else out[key] = value.length > MAX_FILTER_VALUES ? [] : value.slice();
      } else if (value && typeof value === 'object') {
        const sourceValues = Array.isArray(value.values) ? value.values : [];
        out[key] = {
          mode: value.mode || 'include',
          values: sourceValues.length > MAX_FILTER_VALUES ? [] : sourceValues.slice()
        };
      } else {
        out[key] = [];
      }
    });
    return out;
  },

  _getCurrentRowFilterCriteria() {
    if (typeof UniRowFilter !== 'undefined' && typeof UniRowFilter.getColumnFilters === 'function') {
      return this._cloneRowFilterCriteria(UniRowFilter.getColumnFilters());
    }
    const state = this._getGenericRowFilterState();
    return this._cloneRowFilterCriteria(state && state.columnFilters);
  },

  _hasActiveRowFilterCriteria(criteria) {
    return Object.keys(criteria || {}).some((key) => {
      const value = criteria[key];
      return (Array.isArray(value) && value.length > 0) ||
        (value && typeof value === 'object' && Array.isArray(value.values) && value.values.length > 0);
    });
  },

  _cellFilterValue(value) {
    if (value === null || value === undefined) return '';
    return String(value).trim();
  },

  _applyRowFilterCriteria(rows, criteria) {
    if (!this._hasActiveRowFilterCriteria(criteria)) return (rows || []).map((r) => Array.isArray(r) ? r.slice() : r);
    const compiled = {};
    Object.keys(criteria || {}).forEach((key) => {
      const filter = criteria[key];
      if (Array.isArray(filter)) {
        if (!filter.length) return;
        if (filter.indexOf('__SHOW_NOTHING__') >= 0) {
          compiled[key] = { mode: 'none', values: null };
          return;
        }
        const selected = {};
        filter.forEach((v) => { selected[this._cellFilterValue(v)] = true; });
        compiled[key] = { mode: 'include', values: selected };
      } else if (filter && typeof filter === 'object') {
        const values = Array.isArray(filter.values) ? filter.values : [];
        if (!values.length) return;
        const selected = {};
        values.forEach((v) => { selected[this._cellFilterValue(v)] = true; });
        compiled[key] = { mode: filter.mode === 'exclude' ? 'exclude' : 'include', values: selected };
      }
    });
    return (rows || []).filter((row) => {
      for (const key of Object.keys(compiled)) {
        const filter = compiled[key];
        const idx = Number(key);
        const value = this._cellFilterValue(Array.isArray(row) ? row[idx] : row && row[idx]);
        if (filter.mode === 'none') return false;
        const matched = !!(filter.values && filter.values[value]);
        if (filter.mode === 'exclude' ? matched : !matched) return false;
      }
      return true;
    }).map((r) => Array.isArray(r) ? r.slice() : r);
  },

  _resolveFilteredRowsForState(headers, allRows, state) {
    if (!state || !this._isHeaderRowFilterStateCompatible(state, headers)) {
      return { rows: allRows.map((r) => r.slice()), active: false };
    }
    const criteria = this._cloneRowFilterCriteria(state.columnFilters);
    if (this._hasActiveRowFilterCriteria(criteria)) {
      const rows = this._applyRowFilterCriteria(allRows, criteria);
      return { rows, active: rows.length !== allRows.length };
    }
    if (state.rowFilterActive && Array.isArray(state.usedRows)) {
      return { rows: this._normalizeRowFilterRows(state.usedRows, headers), active: true };
    }
    return { rows: allRows.map((r) => r.slice()), active: false };
  },

  _getGenericRowFilterState(moduleName) {
    const key = this._rowFilterKey(moduleName);
    const state = this._rowFilterStates || {};
    if (state[key]) return state[key];
    try {
      const storageKey = this._rowFilterStorageKey(moduleName);
      const raw = sessionStorage.getItem(storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      this._rowFilterStates = this._rowFilterStates || {};
      this._rowFilterStates[key] = parsed;
      return parsed;
    } catch (_e) { return null; }
  },

  _setGenericRowFilterState(state, moduleName) {
    this._rowFilterStates = this._rowFilterStates || {};
    const key = this._rowFilterKey(moduleName);
    const nextState = state && typeof state === 'object'
      ? {
        ...state,
        columnFilters: this._cloneRowFilterCriteria(state.columnFilters)
      }
      : state;
    if (nextState) this._rowFilterStates[key] = nextState;
    else delete this._rowFilterStates[key];
    try {
      const storageKey = this._rowFilterStorageKey(moduleName);
      if (nextState) sessionStorage.setItem(storageKey, JSON.stringify(nextState));
      else sessionStorage.removeItem(storageKey);
      localStorage.removeItem(storageKey);
    } catch (_e) {}
  },

  _clearGenericRowFilterState(moduleName) {
    this._setGenericRowFilterState(null, moduleName);
  },

  _clearLegacyPersistentRowFilterState(moduleName) {
    try { localStorage.removeItem(this._rowFilterStorageKey(moduleName)); } catch (_e) {}
    // One-time migration: legacy installations stored the filter under
    // per-module keys (statistico-row-filter::correlations, ::univariate,
    // ::regression, …). Now that the filter is global these are stale
    // and would compete with the unified key. Sweep them.
    if (this.__statisticoLegacyKeysSwept) return;
    this.__statisticoLegacyKeysSwept = true;
    const legacyModules = [
      'univariate', 'correlations', 'regression', 'logistic', 'mixed',
      'anova', 'independent', 'dependent', 'pca', 'factor', 'reliability', 'cluster',
      'pareto', 'power'
    ];
    legacyModules.forEach((m) => {
      const k = `statistico-row-filter::${m}`;
      try { sessionStorage.removeItem(k); } catch (_e) {}
      try { localStorage.removeItem(k); } catch (_e) {}
    });
  },

  /**
   * PUBLIC: clear the global active row filter. Any view's "Clear all
   * filters" button, or any code path that wants to reset the session
   * to full data, can call this. After this returns the next view
   * load (or UniRowFilter re-init) will see no filter at all.
   *
   * Returns true if a filter was cleared, false if there was nothing
   * to clear.
   */
  clearActiveRowFilter() {
    const had = !!this._getGenericRowFilterState();
    this._setGenericRowFilterState(null);
    try {
      if (typeof UniRowFilter !== 'undefined' && typeof UniRowFilter.clearAll === 'function') {
        UniRowFilter.clearAll();
      }
    } catch (_e) {}
    if (typeof this.updateUniFilterChrome === 'function') {
      try { this.updateUniFilterChrome(); } catch (_e) {}
    }
    if (had) {
      try {
        document.dispatchEvent(new CustomEvent('statistico-row-filter-cleared'));
      } catch (_e) {}
    }
    return had;
  },

  /**
   * Build a row-filter "result" object from the persisted correlationData
   * in sessionStorage. Used as a fallback for correlation child views
   * (Network / Taylor / Partial / Reliability / Descriptives) that don't
   * own the matrix's full getData() registration but still need the
   * filter UI (badge, column highlighting, Clear, panel restoration) to
   * reflect the active filter.
   */
  _getCorrelationRowFilterDataFromStorage() {
    try {
      const raw = sessionStorage.getItem('correlationData');
      if (!raw) return null;
      const cd = JSON.parse(raw);
      if (!cd || typeof cd !== 'object') return null;
      const sourceHeaders = (Array.isArray(cd.sourceHeaders) && cd.sourceHeaders.length)
        ? cd.sourceHeaders.slice()
        : (Array.isArray(cd.headers) ? cd.headers.slice() : null);
      const sourceRowsAll = Array.isArray(cd.sourceRowsAll) && cd.sourceRowsAll.length
        ? cd.sourceRowsAll
        : null;
      const sourceRows = Array.isArray(cd.sourceRows) ? cd.sourceRows : null;
      if (!sourceHeaders || !sourceRowsAll) return null;
      const allRows = sourceRowsAll.map((r) => Array.isArray(r) ? r.slice() : r);
      const usedRows = (sourceRows && sourceRows.length)
        ? sourceRows.map((r) => Array.isArray(r) ? r.slice() : r)
        : allRows.map((r) => Array.isArray(r) ? r.slice() : r);
      const rowFilterActive = !!cd.rowFilterActive ||
        (usedRows.length > 0 && usedRows.length < allRows.length);
      return {
        headers: sourceHeaders,
        allRows,
        usedRows,
        sourceHeaders,
        sourceRowsAll: allRows,
        sourceRows: usedRows,
        rowFilterActive
      };
    } catch (_e) {
      return null;
    }
  },

  _getHeaderRowFilterData() {
    if (this.module === 'univariate') return this._getUniStored();
    try {
      const actions = this._pendingActions || {};
      let result = null;
      if (typeof actions.getData === 'function') {
        try { result = actions.getData(); } catch (_e) { result = null; }
      }
      // Fallback for correlation child views (Network / Taylor / Partial /
      // Reliability / Descriptives) that don't register a getData action:
      // read the persisted correlationData from sessionStorage so the
      // shared filter UI can still show badge / blue column / Clear, and
      // restore the active filter on panel re-open.
      if ((!result || typeof result !== 'object') && this.module === 'correlations') {
        result = this._getCorrelationRowFilterDataFromStorage();
      }
      if (!result || typeof result !== 'object') return null;
      const sourceHeaders = Array.isArray(result.sourceHeaders) && result.sourceHeaders.length
        ? result.sourceHeaders
        : result.headers;
      if (!Array.isArray(sourceHeaders) || !sourceHeaders.length) return null;

      const headers = sourceHeaders.slice();
      const state = this._getGenericRowFilterState();
      const canReuseState = this._isHeaderRowFilterStateCompatible(state, headers);
      const payloadRows = this._normalizeRowFilterRows(
        result.sourceRowsAll || result.allRows || result.rows || result.usedRows,
        headers
      );
      const stateAllRows = canReuseState && Array.isArray(state.allRows)
        ? state.allRows.map((r) => Array.isArray(r) ? r.slice() : r)
        : null;
      const stateUsedCount = canReuseState && Array.isArray(state.usedRows) ? state.usedRows.length : 0;
      const allRows = stateAllRows && (!payloadRows.length || (stateUsedCount && payloadRows.length <= stateUsedCount))
        ? stateAllRows
        : payloadRows;
      if (!allRows.length) return null;
      if (state && !canReuseState) this._setGenericRowFilterState(null);
      const resolved = canReuseState
        ? this._resolveFilteredRowsForState(headers, allRows, state)
        : { rows: this._normalizeRowFilterRows(result.sourceRows || result.usedRows || allRows, headers), active: !!result.rowFilterActive };
      let usedRows = resolved.rows;
      let rowFilterActive = resolved.active;

      // Compact generic state stores neither usedRows nor reproducible
      // criteria, so canReuseState may resolve to "all rows / inactive"
      // even when the page (e.g. correlation matrix) holds a real
      // filtered subset. Trust the page's own getData() output in that
      // case — it is the authoritative source of truth.
      if (!rowFilterActive) {
        const liveUsedRows = this._normalizeRowFilterRows(result.sourceRows || result.usedRows || [], headers);
        if (liveUsedRows.length > 0 && liveUsedRows.length < allRows.length) {
          usedRows = liveUsedRows;
          rowFilterActive = true;
        } else if (result.rowFilterActive && liveUsedRows.length > 0) {
          usedRows = liveUsedRows;
          rowFilterActive = true;
        }
      }

      return {
        ...result,
        headers,
        allRows,
        usedRows,
        sourceHeaders: headers,
        sourceRowsAll: allRows,
        sourceRows: usedRows,
        rowFilterActive
      };
    } catch (e) {
      console.warn('Row filter data unavailable:', e);
      return null;
    }
  },

  /**
   * Auto-rebuild correlationData in sessionStorage from a filter payload
   * dispatched by UniRowFilter. Mirrors the matrix's
   * rebuildCorrelationFromSourceRows() logic but lives in shared-header
   * so non-matrix correlation views inherit the same behaviour without
   * having to register onFilterRows themselves.
   *
   * Dispatches `statistico-correlation-data-changed` so views that want
   * to live-refresh on filter change can listen for it.
   */
  _autoRebuildCorrelationDataFromFilter(payload) {
    if (!payload || !Array.isArray(payload.usedRows)) return;
    let cd = null;
    try { cd = JSON.parse(sessionStorage.getItem('correlationData') || 'null'); } catch (_e) {}
    if (!cd || typeof cd !== 'object') {
      cd = (typeof window !== 'undefined' && window.correlationData) ? window.correlationData : null;
    }
    if (!cd || !Array.isArray(cd.headers) || !cd.headers.length) return;

    const sourceHeaders = (Array.isArray(cd.sourceHeaders) && cd.sourceHeaders.length)
      ? cd.sourceHeaders.slice()
      : (Array.isArray(payload.sourceHeaders) && payload.sourceHeaders.length
        ? payload.sourceHeaders.slice()
        : (Array.isArray(payload.headers) ? payload.headers.slice() : cd.headers.slice()));
    const analysisHeaders = cd.headers.slice();
    const headerIndex = {};
    sourceHeaders.forEach((h, i) => { headerIndex[h] = i; });
    const canProject = analysisHeaders.every((h) => Object.prototype.hasOwnProperty.call(headerIndex, h));
    const usedRows = payload.usedRows.map((r) => Array.isArray(r) ? r.slice() : r);
    const allRows = (Array.isArray(payload.allRows) && payload.allRows.length
      ? payload.allRows
      : (Array.isArray(cd.sourceRowsAll) ? cd.sourceRowsAll : usedRows)
    ).map((r) => Array.isArray(r) ? r.slice() : r);

    const projectedData = canProject
      ? usedRows.map((row) => {
        const obj = {};
        analysisHeaders.forEach((h) => {
          obj[h] = Array.isArray(row) ? row[headerIndex[h]] : (row && row[h]);
        });
        return obj;
      })
      : usedRows.map((row) => {
        const obj = {};
        analysisHeaders.forEach((h, idx) => {
          obj[h] = Array.isArray(row) ? row[idx] : (row && row[h]);
        });
        return obj;
      });
    const isFiltered = usedRows.length !== allRows.length;

    const next = {
      ...cd,
      headers: analysisHeaders,
      data: projectedData,
      sourceHeaders,
      sourceRowsAll: allRows,
      sourceRows: usedRows,
      rowFilterActive: isFiltered
    };
    if (typeof window !== 'undefined') window.correlationData = next;
    try { sessionStorage.setItem('correlationData', JSON.stringify(next)); } catch (_e) {}

    try {
      document.dispatchEvent(new CustomEvent('statistico-correlation-data-changed', {
        detail: { correlationData: next, rowFilterActive: isFiltered, usedRows: usedRows.length, allRows: allRows.length }
      }));
    } catch (_e) {}

    console.warn('[ROWFILTER][autoRebuild]', {
      analysisHeaders: analysisHeaders.length,
      sourceHeaders: sourceHeaders.length,
      allRows: allRows.length,
      usedRows: usedRows.length,
      rowFilterActive: isFiltered,
      canProject
    });
  },

  _applyGenericHeaderRowFilterFallback(payload) {
    if (!payload || !Array.isArray(payload.headers) || !Array.isArray(payload.usedRows)) return;
    const headers = payload.headers.slice();
    const usedRows = payload.usedRows.map((r) => Array.isArray(r) ? r.slice() : []);
    const headersMatch = (candidateHeaders) => {
      if (!Array.isArray(candidateHeaders) || candidateHeaders.length !== headers.length) return false;
      for (let i = 0; i < headers.length; i += 1) {
        if (String(candidateHeaders[i]) !== String(headers[i])) return false;
      }
      return true;
    };
    const table = [headers].concat(usedRows);
    try {
      Object.keys(window).forEach((key) => {
        if (!/RangeData$/i.test(key)) return;
        const value = window[key];
        if (!Array.isArray(value) || !Array.isArray(value[0])) return;
        if (!headersMatch(value[0])) return;
        window[key] = table.map((row) => row.slice());
      });
    } catch (_e) {}
  },

  _rowFilterRowsToObjects(headers, rows) {
    return (Array.isArray(rows) ? rows : []).map((row) => {
      const out = {};
      headers.forEach((header, idx) => {
        out[header] = Array.isArray(row) ? row[idx] : (row && row[header]);
      });
      return out;
    });
  },

  _inferRowFilterModuleFromStorageKey(key) {
    const k = String(key || '').toLowerCase();
    if (k.includes('univariate')) return 'univariate';
    if (k.includes('correlation')) return 'correlations';
    if (k.includes('regression')) return 'regression';
    if (k.includes('logistic')) return 'logistic';
    if (k.includes('mixed')) return 'mixed';
    if (k.includes('anova')) return 'anova';
    if (k.includes('independent')) return 'independent';
    if (k.includes('dependent')) return 'dependent';
    if (k.includes('pca')) return 'pca';
    if (k.includes('factor')) return 'factor';
    if (k.includes('reliability')) return 'reliability';
    if (k.includes('cluster')) return 'cluster';
    if (k.includes('pareto')) return 'pareto';
    if (k.includes('power')) return 'power';
    return null;
  },

  _inferRowFilterModuleFromMessageType(type) {
    const t = String(type || '').toLowerCase();
    if (t.includes('univariate')) return 'univariate';
    if (t.includes('correlation')) return 'correlations';
    if (t.includes('regression')) return 'regression';
    if (t.includes('logistic')) return 'logistic';
    if (t.includes('mixed')) return 'mixed';
    if (t.includes('anova')) return 'anova';
    if (t.includes('independent')) return 'independent';
    if (t.includes('dependent')) return 'dependent';
    if (t.includes('pca')) return 'pca';
    if (t.includes('factor')) return 'factor';
    if (t.includes('reliability')) return 'reliability';
    if (t.includes('cluster')) return 'cluster';
    if (t.includes('pareto')) return 'pareto';
    if (t.includes('power')) return 'power';
    return null;
  },

  _firstPayloadRows(payload) {
    if (!payload || typeof payload !== 'object') return null;
    return payload.data || payload.rows || payload.usedRows || payload.sourceRows || payload.allRows || payload.sourceRowsAll || null;
  },

  _rowsForPayloadShape(headers, originalRows, filteredRows) {
    const first = Array.isArray(originalRows) ? originalRows[0] : null;
    if (first && !Array.isArray(first) && typeof first === 'object') {
      return this._rowFilterRowsToObjects(headers, filteredRows);
    }
    return filteredRows.map((r) => Array.isArray(r) ? r.slice() : headers.map((h) => r && r[h]));
  },

  _isWorkbookTablePayload(payload) {
    if (!payload || typeof payload !== 'object') return false;
    if (!Array.isArray(payload.headers) || !payload.headers.length || !Array.isArray(payload.data)) return false;
    const first = payload.data[0];
    return Array.isArray(first) || (!!first && typeof first === 'object');
  },

  _applyActiveRowFilterToWorkbookTablePayload(payload, moduleName) {
    if (!payload || typeof payload !== 'object') return payload;
    const headers = Array.isArray(payload.sourceHeaders) && payload.sourceHeaders.length
      ? payload.sourceHeaders
      : payload.headers;
    if (!Array.isArray(headers) || !headers.length) return payload;
    const state = this._getGenericRowFilterState(moduleName);
    if (!state || !state.rowFilterActive) return payload;
    if (!this._isHeaderRowFilterStateCompatible(state, headers)) return payload;
    const allRows = this._normalizeRowFilterRows(payload.sourceRowsAll || payload.allRows || payload.data || state.allRows, headers);
    if (!allRows.length) return payload;
    const resolved = this._resolveFilteredRowsForState(headers, allRows, state);
    const filteredRows = resolved.rows;
    return {
      ...payload,
      headers: headers.slice(),
      sourceHeaders: headers.slice(),
      data: this._rowsForPayloadShape(headers, payload.data, filteredRows),
      allRows,
      sourceRowsAll: allRows,
      sourceRows: filteredRows.map((r) => r.slice()),
      usedRows: filteredRows.map((r) => r.slice()),
      rowFilterActive: resolved.active
    };
  },

  _extractRowFilterValues(rows, columnIndex, transform, trim) {
    const idx = Number(columnIndex || 0);
    let values = (rows || [])
      .map((row) => Array.isArray(row) ? row[idx] : row && row[idx])
      .filter((v) => v !== '' && v !== null && v !== undefined && !Number.isNaN(parseFloat(v)))
      .map((v) => parseFloat(v));
    const tcfg = trim || { min: 0, max: 100 };
    const minPct = Number(tcfg.min || 0);
    const maxPct = Number(tcfg.max == null ? 100 : tcfg.max);
    if (values.length && (minPct > 0 || maxPct < 100)) {
      const sorted = values.slice().sort((a, b) => a - b);
      const minVal = sorted[Math.floor((sorted.length - 1) * minPct / 100)];
      const maxVal = sorted[Math.floor((sorted.length - 1) * maxPct / 100)];
      values = values.filter((v) => v >= minVal && v <= maxVal);
    }
    const op = transform || 'none';
    if (op === 'ln') values = values.map((v) => (v > 0 ? Math.log(v) : null)).filter((v) => v !== null);
    else if (op === 'log10') values = values.map((v) => (v > 0 ? Math.log10(v) : null)).filter((v) => v !== null);
    else if (op === 'sqrt') values = values.map((v) => (v >= 0 ? Math.sqrt(v) : null)).filter((v) => v !== null);
    else if (op === 'square') values = values.map((v) => v * v);
    return values;
  },

  _applyActiveRowFilterToUnivariatePayload(payload) {
    if (!payload || typeof payload !== 'object') return payload;
    if (this._isWorkbookTablePayload(payload)) {
      return this._applyActiveRowFilterToWorkbookTablePayload(payload, 'univariate');
    }
    const headers = Array.isArray(payload.sourceHeaders) && payload.sourceHeaders.length
      ? payload.sourceHeaders
      : payload.headers;
    if (!Array.isArray(headers) || !headers.length) return payload;
    const state = this._getGenericRowFilterState('univariate');
    if (!state || !state.rowFilterActive) return payload;
    // Headers don't match → skip; clear-on-incompatible is handled by
    // _looksLikeFreshRowFilterPayload at ingress, not here.
    if (!this._isHeaderRowFilterStateCompatible(state, headers)) return payload;
    // Compact state (set by correlations / regression / etc.) carries
    // only columnFilters, not usedRows — _resolveFilteredRowsForState
    // will replay the criteria against allRows. Skip only if neither
    // form of filter is materialised.
    if (!Array.isArray(state.usedRows) && !this._hasActiveRowFilterCriteria(state.columnFilters)) return payload;
    const payloadAllRows = this._normalizeRowFilterRows(payload.sourceRowsAll || payload.allRows || state.allRows || payload.sourceRows || state.usedRows, headers);
    const sourceRowsAll = payloadAllRows.length ? payloadAllRows : (Array.isArray(state.allRows) ? state.allRows.map((r) => r.slice()) : null);
    const resolved = this._resolveFilteredRowsForState(headers, sourceRowsAll || [], state);
    const sourceRows = resolved.rows;
    const columnIndex = payload.columnIndex != null ? Number(payload.columnIndex) : (state.columnIndex != null ? Number(state.columnIndex) : 0);
    const values = this._extractRowFilterValues(sourceRows, columnIndex, payload.transform, payload.trim);
    return {
      ...payload,
      sourceHeaders: headers.slice(),
      sourceRowsAll,
      sourceRows,
      values,
      data: values,
      rawData: values,
      n: values.length,
      rowFilterActive: resolved.active
    };
  },

  _applyActiveRowFilterToPayload(payload, moduleName) {
    if (!payload || typeof payload !== 'object') return payload;
    if (!moduleName) return payload;
    // The page can assert "this payload is already in the unfiltered
    // state" by setting `rowFilterActive: false` explicitly. This is
    // exactly what the Clear-all-filters → Finish & Apply flow does,
    // and we MUST honour it: otherwise the storage interceptor (which
    // fires on setItem before publishHeaderRowFilterChange has a chance
    // to flip the global state to inactive) would re-apply the old
    // criteria and silently resurrect the filter the user just cleared.
    if (payload.rowFilterActive === false) return payload;
    if ((moduleName || this.module) === 'univariate') {
      return this._applyActiveRowFilterToUnivariatePayload(payload);
    }
    const headers = Array.isArray(payload.sourceHeaders) && payload.sourceHeaders.length
      ? payload.sourceHeaders
      : payload.headers;
    if (!Array.isArray(headers) || !headers.length) return payload;
    const state = this._getGenericRowFilterState(moduleName);
    if (!state || !state.rowFilterActive) return payload;
    // Headers don't match the active global filter → don't apply the
    // filter (and don't clear here either — clearing is handled by
    // _looksLikeFreshRowFilterPayload at the storage / message ingress
    // points, which sees genuinely-new analyses; calling clear here
    // would wipe the filter on incidental reads of stale storage).
    if (!this._isHeaderRowFilterStateCompatible(state, headers)) return payload;
    // Compact state (set by publishHeaderRowFilterChange) has only
    // columnFilters; full state (set by publishUniFilterChange) also
    // has usedRows. Either form is valid — the resolve step replays
    // criteria against allRows when usedRows is missing.
    if (!Array.isArray(state.usedRows) && !this._hasActiveRowFilterCriteria(state.columnFilters)) return payload;

    const filteredHeaders = state.headers.slice();
    const payloadAllRows = this._normalizeRowFilterRows(payload.sourceRowsAll || payload.allRows || payload.data || payload.rows, filteredHeaders);
    const stateAllRows = Array.isArray(state.allRows) ? state.allRows.map((r) => Array.isArray(r) ? r.slice() : r) : null;
    const stateUsedCount = Array.isArray(state.usedRows) ? state.usedRows.length : 0;
    const sourceRowsAll = stateAllRows && (!payloadAllRows.length || (stateUsedCount && payloadAllRows.length <= stateUsedCount))
      ? stateAllRows
      : (payloadAllRows.length ? payloadAllRows : stateAllRows);
    const resolved = this._resolveFilteredRowsForState(filteredHeaders, sourceRowsAll || [], state);
    const filteredRows = resolved.rows;
    const sourceRows = filteredRows.map((r) => r.slice());
    const shapedRows = this._rowsForPayloadShape(filteredHeaders, this._firstPayloadRows(payload), filteredRows);

    if (moduleName === 'correlations') {
      const idxByHeader = {};
      filteredHeaders.forEach((h, i) => { idxByHeader[h] = i; });
      let analysisHeaders = Array.isArray(payload.analysisHeaders) && payload.analysisHeaders.length
        ? payload.analysisHeaders.slice()
        : (Array.isArray(payload.headers) ? payload.headers.slice() : []);
      if (!analysisHeaders.length || !analysisHeaders.every((h) => Object.prototype.hasOwnProperty.call(idxByHeader, h))) {
        analysisHeaders = filteredHeaders.slice();
      }
      const projectedRows = analysisHeaders.every((h) => Object.prototype.hasOwnProperty.call(idxByHeader, h))
        ? filteredRows.map((row) => analysisHeaders.map((h) => row[idxByHeader[h]]))
        : filteredRows.map((r) => r.slice());
      const projectedShaped = this._rowsForPayloadShape(analysisHeaders, payload.data, projectedRows);
      const corrOut = {
        ...payload,
        headers: analysisHeaders,
        analysisHeaders: analysisHeaders.slice(),
        sourceHeaders: filteredHeaders,
        sourceRowsAll,
        sourceRows,
        usedRows: projectedRows.map((r) => r.slice()),
        rowFilterActive: resolved.active
      };
      if (Array.isArray(payload.data)) corrOut.data = projectedShaped;
      if (Array.isArray(payload.rows)) corrOut.rows = projectedShaped;
      if (Array.isArray(payload.allRows)) corrOut.allRows = sourceRowsAll || sourceRows;
      return corrOut;
    }

    const out = {
      ...payload,
      headers: filteredHeaders,
      sourceHeaders: filteredHeaders,
      sourceRowsAll,
      sourceRows,
      usedRows: sourceRows,
      rowFilterActive: resolved.active
    };
    if (Array.isArray(payload.data)) out.data = shapedRows;
    if (Array.isArray(payload.rows)) out.rows = shapedRows;
    if (Array.isArray(payload.allRows)) out.allRows = sourceRowsAll || sourceRows;
    return out;
  },

  _applyActiveRowFilterToModuleStorage(moduleName) {
    const keysByModule = {
      univariate: ['univariateResults'],
      correlations: ['correlationData', 'correlationResults'],
      regression: ['regressionNavData', 'regressionData'],
      logistic: ['logisticData', 'logisticResults'],
      mixed: ['mixedData', 'mixedResults'],
      anova: ['anovaData', 'anovaResults'],
      independent: ['independentData', 'independentResults'],
      dependent: ['dependentData', 'dependentResults'],
      pca: ['pcaData', 'pcaResults'],
      factor: ['factorData', 'factorResults'],
      cluster: ['clusterData', 'clusterResults'],
      pareto: ['paretoData', 'paretoResults'],
      power: ['powerData', 'powerResults'],
      segmentation: ['segmentationBundle', 'segmentationSource']
    };
    (keysByModule[moduleName] || []).forEach((key) => {
      try {
        const raw = sessionStorage.getItem(key);
        if (!raw) return;
        const filtered = this._applyActiveRowFilterToPayload(JSON.parse(raw), moduleName);
        if (filtered) {
          sessionStorage.setItem(key, JSON.stringify(filtered));
          if (moduleName === 'correlations' && key === 'correlationData') window.correlationData = filtered;
        }
      } catch (_e) {}
    });
  },

  _persistActiveRowFilterPayload(moduleName, storageKey) {
    const state = this._getGenericRowFilterState(moduleName);
    if (!state || !state.rowFilterActive) return false;
    try {
      const key = storageKey || (moduleName === 'univariate' ? 'univariateResults' : null);
      if (!key) return false;
      const raw = sessionStorage.getItem(key) || localStorage.getItem(key);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      const payload = this._applyActiveRowFilterToPayload(parsed, moduleName);
      if (!payload || payload === parsed) return false;
      const next = JSON.stringify(payload);
      sessionStorage.setItem(key, next);
      return true;
    } catch (_e) {
      return false;
    }
  },

  /**
   * "Fresh" = a brand-new analysis whose source range (headers) is
   * incompatible with the currently-active global filter. In a
   * single-global-filter world we ONLY want to clear the active
   * filter when the user has actually loaded a different dataset;
   * a re-broadcast of the same range (e.g. parent re-sending
   * CORRELATION_DATA when a child view posts {action:'ready'})
   * must NOT wipe the filter, even though the payload itself has
   * no rowFilterActive flag on it.
   */
  _looksLikeFreshRowFilterPayload(payload, moduleName) {
    if (!moduleName || !payload || typeof payload !== 'object') return false;
    if (payload.rowFilterActive || payload.columnFilters) return false;
    const headers = Array.isArray(payload.sourceHeaders) && payload.sourceHeaders.length
      ? payload.sourceHeaders
      : payload.headers;
    if (!Array.isArray(headers) || !headers.length) return false;
    const rows = this._firstPayloadRows(payload);
    if (!Array.isArray(rows) || !rows.length) return false;
    // Only treat as "fresh" if there's actually an active filter to
    // potentially invalidate. No filter? Nothing to do.
    const state = this._getGenericRowFilterState();
    if (!state || !state.rowFilterActive) return false;
    // Same source range as the active filter → just a re-broadcast
    // of the same dataset. Keep the filter; the storage / message
    // interceptor will then apply it to the payload via
    // _applyActiveRowFilterToPayload. Different headers → genuinely
    // new analysis on a different range → clear the filter.
    return !this._isHeaderRowFilterStateCompatible(state, headers);
  },

  _installActiveRowFilterStorageInterceptor() {
    if (window.__statisticoRowFilterStorageInterceptorInstalled) return;
    if (!window.Storage || !Storage.prototype) return;
    window.__statisticoRowFilterStorageInterceptorInstalled = true;
    const nativeGetItem = Storage.prototype.getItem;
    const nativeSetItem = Storage.prototype.setItem;
    Storage.prototype.getItem = function(key) {
      const raw = nativeGetItem.call(this, key);
      try {
        if (!raw || String(key || '').indexOf('statistico-row-filter::') === 0 || !window.StatisticoHeader) return raw;
        const moduleName = window.StatisticoHeader._inferRowFilterModuleFromStorageKey(key);
        if (!moduleName) return raw;
        const parsed = JSON.parse(raw);
        const filtered = window.StatisticoHeader._applyActiveRowFilterToPayload(parsed, moduleName);
        return filtered === parsed ? raw : JSON.stringify(filtered);
      } catch (_e) {
        return raw;
      }
    };
    Storage.prototype.setItem = function(key, value) {
      let nextValue = value;
      try {
        if (String(key || '').indexOf('statistico-row-filter::') !== 0 && window.StatisticoHeader) {
          const moduleName = window.StatisticoHeader._inferRowFilterModuleFromStorageKey(key);
          if (!moduleName) return nativeSetItem.call(this, key, nextValue);
          const parsed = JSON.parse(String(value));
          if (window.StatisticoHeader._looksLikeFreshRowFilterPayload(parsed, moduleName)) {
            window.StatisticoHeader._clearGenericRowFilterState(moduleName);
            return nativeSetItem.call(this, key, nextValue);
          }
          const filtered = window.StatisticoHeader._applyActiveRowFilterToPayload(parsed, moduleName);
          if (filtered !== parsed) nextValue = JSON.stringify(filtered);
        }
      } catch (_e) {}
      return nativeSetItem.call(this, key, nextValue);
    };
  },

  _installRowFilterMessagePayloadInterceptor() {
    if (window.__statisticoRowFilterMessageInterceptorInstalled) return;
    if (!window.Office || !Office.context || !Office.context.ui || typeof Office.context.ui.addHandlerAsync !== 'function') return;
    window.__statisticoRowFilterMessageInterceptorInstalled = true;
    const originalAddHandlerAsync = Office.context.ui.addHandlerAsync.bind(Office.context.ui);
    Office.context.ui.addHandlerAsync = function(eventType, handler, options, callback) {
      const isDialogMessage = Office.EventType && eventType === Office.EventType.DialogParentMessageReceived;
      if (!isDialogMessage || typeof handler !== 'function') {
        return originalAddHandlerAsync(eventType, handler, options, callback);
      }
      const wrappedHandler = function(arg) {
        try {
          const message = JSON.parse(arg && arg.message ? arg.message : '{}');
          if (message && window.StatisticoHeader) {
            const moduleName = window.StatisticoHeader._inferRowFilterModuleFromMessageType(message.module || message.moduleName || message.type || '');
            if (!moduleName) return handler(arg);
            if (message.payload) {
              if (window.StatisticoHeader._looksLikeFreshRowFilterPayload(message.payload, moduleName)) {
                window.StatisticoHeader._clearGenericRowFilterState(moduleName);
                return handler(arg);
              }
              message.payload = window.StatisticoHeader._applyActiveRowFilterToPayload(message.payload, moduleName);
            }
            if (message.data) {
              if (window.StatisticoHeader._looksLikeFreshRowFilterPayload(message.data, moduleName)) {
                window.StatisticoHeader._clearGenericRowFilterState(moduleName);
                return handler(arg);
              }
              message.data = window.StatisticoHeader._applyActiveRowFilterToPayload(message.data, moduleName);
            }
            if (message.payload || message.data) {
              const wrappedArg = Object.create(arg || {});
              wrappedArg.message = JSON.stringify(message);
              return handler(wrappedArg);
            }
          }
        } catch (_e) {}
        return handler(arg);
      };
      return originalAddHandlerAsync(eventType, wrappedHandler, options, callback);
    };
  },

  _applyHeaderRowFilterToDataResult(result) {
    if (!result || this.module === 'univariate') return result;
    const state = this._getGenericRowFilterState();
    if (!state || !state.rowFilterActive) return result;
    if (!this._isHeaderRowFilterStateCompatible(state, result.headers || [])) return result;
    const notice = [
      result.notice,
      `Row filter active: showing ${state.usedRows.length} of ${state.allRows.length} source rows.`
    ].filter(Boolean).join(' ');
    return {
      ...result,
      headers: state.headers.slice(),
      allRows: state.allRows.map((r) => r.slice()),
      usedRows: state.usedRows.map((r) => r.slice()),
      notice
    };
  },

  _setUniFilterMeta(data) {
    if (!data) return;
    this._uniFilterMeta = {
      column: data.column || data.variableName || 'Variable',
      columnIndex: data.columnIndex != null ? Number(data.columnIndex) : 0,
      transform: data.transform || 'none',
      trim: data.trim || { min: 0, max: 100 },
      dataSource: data.dataSource || null,
      sourceHeaders: data.sourceHeaders || null,
      sourceRowsAll: data.sourceRowsAll || data.sourceRows || null
    };
  },

  _uniPayloadSignature(data, viewKey) {
    const d = data || {};
    const values = Array.isArray(d) ? d :
      (Array.isArray(d.values) ? d.values :
        (Array.isArray(d.data) ? d.data :
          (Array.isArray(d.rawData) ? d.rawData :
            (Array.isArray(d.trimmedValues) ? d.trimmedValues :
              (Array.isArray(d.transformedValues) ? d.transformedValues :
                (d.values && Array.isArray(d.values.values) ? d.values.values : []))))));
    const len = values.length;
    const table = Array.isArray(d.descriptiveTable) ? d.descriptiveTable : [];
    const rows = Array.isArray(d.sourceRowsAll) ? d.sourceRowsAll : (Array.isArray(d.sourceRows) ? d.sourceRows : []);
    const col = d.columnIndex != null ? Number(d.columnIndex) : null;
    const columnCells = col != null && rows.length
      ? rows.map((row) => (row && col < row.length ? row[col] : null))
      : [];
    const sample = len
      ? this._uniContentToken(values)
      : (table.length ? `${table.length}|${table[0].Variable || table[0].name || ''}|${table[0].N || ''}` : '');
    const trim = d.trim ? `${d.trim.min || 0}-${d.trim.max || 100}` : '';
    return [
      viewKey || this.currentView || '',
      d.column || d.variableName || d.variable || d.colName || '',
      len || table.length,
      sample,
      this._uniContentToken(columnCells),
      d.transform || '',
      trim,
      d.rowFilterActive ? 'filtered' : '',
      d.sourceRows ? d.sourceRows.length : '',
      d.sourceRowsAll ? d.sourceRowsAll.length : ''
    ].join('::');
  },

  /* First/middle/last misses an edit in the middle of the column, so a saved
     extreme was treated as the same run and the open view kept the old max. */
  _uniContentToken(list) {
    if (!Array.isArray(list) || !list.length) return '0';
    let hash = 0;
    let min = Infinity;
    let max = -Infinity;
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const raw = list[i];
      const num = typeof raw === 'number' ? raw : parseFloat(raw);
      if (num !== num) continue;
      n += 1;
      if (num < min) min = num;
      if (num > max) max = num;
      hash = (Math.imul(hash, 33) + Math.round(num * 1000) + i) | 0;
    }
    if (!n) return '0';
    return n + ':' + min + ':' + max + ':' + hash;
  },

  shouldProcessUniPayload(data, viewKey, windowMs = 2500) {
    try {
      const filtered = this._applyActiveRowFilterToPayload(data, 'univariate');
      if (filtered && filtered !== data && data && typeof data === 'object' && !Array.isArray(data)) {
        Object.keys(data).forEach((key) => { delete data[key]; });
        Object.assign(data, filtered);
      }
    } catch (_e) {}
    const sig = this._uniPayloadSignature(data, viewKey);
    const now = Date.now();
    const last = this._lastUniPayload || {};
    if (last.sig === sig && (now - last.time) < windowMs) {
      console.log('Skipping duplicate univariate payload:', viewKey || this.currentView || '');
      return false;
    }
    this._lastUniPayload = { sig, time: now };
    return true;
  },

  _extractUniValues(rows) {
    const m = this._uniFilterMeta || {};
    if (m.columnIndex == null) return [];
    const idx = Number(m.columnIndex);
    let data = (rows || []).map((r) => r[idx])
      .filter((v) => v !== '' && v !== null && v !== undefined && !Number.isNaN(parseFloat(v)))
      .map((v) => parseFloat(v));
    if (!data.length) return [];
    const trim = m.trim || { min: 0, max: 100 };
    if (trim.min > 0 || trim.max < 100) {
      const sorted = [...data].sort((a, b) => a - b);
      const minVal = sorted[Math.floor((sorted.length - 1) * trim.min / 100)];
      const maxVal = sorted[Math.floor((sorted.length - 1) * trim.max / 100)];
      data = data.filter((v) => v >= minVal && v <= maxVal);
    }
    const t = m.transform || 'none';
    if (t === 'ln') data = data.map((v) => (v > 0 ? Math.log(v) : null)).filter((v) => v !== null);
    else if (t === 'log10') data = data.map((v) => (v > 0 ? Math.log10(v) : null)).filter((v) => v !== null);
    else if (t === 'sqrt') data = data.map((v) => (v >= 0 ? Math.sqrt(v) : null)).filter((v) => v !== null);
    else if (t === 'square') data = data.map((v) => v * v);
    return data;
  },

  publishUniFilterChange(filteredRows, skipDispatch) {
    if (this.module !== 'univariate') {
      return this.publishHeaderRowFilterChange(filteredRows, skipDispatch);
    }
    const m = this._uniFilterMeta || {};
    const allRows = m.sourceRowsAll || filteredRows;
    const values = this._extractUniValues(filteredRows);
    if (!values.length) {
      alert('No numeric values remain after filtering. Adjust filters or clear them.');
      return;
    }
    const payload = {
      column: m.column || 'Variable',
      variableName: m.column || 'Variable',
      columnIndex: m.columnIndex,
      transform: m.transform,
      trim: m.trim,
      dataSource: m.dataSource,
      sourceHeaders: m.sourceHeaders,
      sourceRowsAll: allRows,
      sourceRows: filteredRows,
      values,
      data: values,
      rawData: values,
      n: values.length,
      rowFilterActive: typeof UniRowFilter !== 'undefined' && UniRowFilter.hasActiveFilters()
    };
    this._setGenericRowFilterState({
      headers: (m.sourceHeaders || []).slice ? m.sourceHeaders.slice() : (m.sourceHeaders || []),
      allRows: (allRows || []).map((r) => Array.isArray(r) ? r.slice() : r),
      usedRows: (filteredRows || []).map((r) => Array.isArray(r) ? r.slice() : r),
      columnFilters: this._getCurrentRowFilterCriteria(),
      sourceHeaders: m.sourceHeaders,
      sourceRowsAll: allRows,
      sourceRows: filteredRows,
      columnIndex: m.columnIndex,
      rowFilterActive: payload.rowFilterActive,
      module: 'univariate',
      view: this.currentView
    }, 'univariate');
    try {
      sessionStorage.setItem('univariateResults', JSON.stringify(payload));
    } catch (_e) {}
    this.updateUniFilterChrome(payload);
    if (!skipDispatch) {
      document.dispatchEvent(new CustomEvent('statistico-uni-filter-changed', { detail: payload }));
    }
    return payload;
  },

  publishHeaderRowFilterChange(filteredRows, skipDispatch) {
    const meta = (typeof UniRowFilter !== 'undefined' && typeof UniRowFilter.getSourceMeta === 'function')
      ? UniRowFilter.getSourceMeta()
      : null;
    const data = this._getHeaderRowFilterData();
    const headers = (meta && Array.isArray(meta.headers) && meta.headers.length)
      ? meta.headers.slice()
      : (data && Array.isArray(data.headers) ? data.headers.slice() : []);
    if (!headers.length) return null;
    const rows = this._normalizeRowFilterRows(filteredRows, headers);
    const allRows = (meta && Array.isArray(meta.allRows) && meta.allRows.length)
      ? this._normalizeRowFilterRows(meta.allRows, headers)
      : (data && (data.allRows || data.sourceRowsAll)
        ? this._normalizeRowFilterRows(data.allRows || data.sourceRowsAll, headers)
        : rows);
    const active = typeof UniRowFilter !== 'undefined'
      ? UniRowFilter.hasActiveFilters()
      : rows.length !== allRows.length;
    const allRowsCopy = allRows.map((r) => r.slice());
    const rowsCopy = rows.map((r) => r.slice());
    const payload = {
      ...(data || {}),
      headers: headers.slice(),
      allRows: allRowsCopy,
      usedRows: rowsCopy,
      columnFilters: this._getCurrentRowFilterCriteria(),
      sourceHeaders: headers.slice(),
      sourceRowsAll: allRowsCopy,
      sourceRows: rowsCopy,
      rowFilterActive: active,
      module: this.module,
      view: this.currentView
    };
    try {
      console.warn('[ROWFILTER][dispatch]', {
        module: this.module,
        view: this.currentView,
        headers: headers.length,
        allRows: allRowsCopy.length,
        usedRows: rowsCopy.length,
        active
      });
    } catch (_e) {}
    // Keep shared row-filter state compact: criteria + header identity only.
    // Storing full row matrices here can freeze on large datasets.
    this._setGenericRowFilterState({
      headers: headers.slice(),
      columnFilters: payload.columnFilters,
      rowFilterActive: active,
      module: this.module,
      view: this.currentView
    });
    this.updateUniFilterChrome(payload);

    const actions = this._pendingActions || {};
    const handler = actions.onFilterRows || actions.filterRows;
    if (typeof handler === 'function') {
      try {
        console.warn('[ROWFILTER][handler] invoking module-specific handler', {
          module: this.module,
          hasOnFilterRows: typeof actions.onFilterRows === 'function',
          hasFilterRows: typeof actions.filterRows === 'function'
        });
        handler(payload);
      } catch (e) { console.warn('Row filter handler failed:', e); }
    } else if (this.module === 'correlations') {
      // Non-matrix correlation views (Network / Taylor / Partial /
      // Reliability / Descriptives) don't register an onFilterRows
      // handler. Auto-rebuild correlationData in sessionStorage so the
      // shared filter UI stays coherent and dispatch a custom event so
      // the page can re-render itself.
      console.warn('[ROWFILTER][handler] using correlation auto-rebuild fallback', { module: this.module });
      this._autoRebuildCorrelationDataFromFilter(payload);
    } else {
      console.warn('[ROWFILTER][handler] using generic fallback', { module: this.module });
      this._applyGenericHeaderRowFilterFallback(payload);
    }
    if (!skipDispatch) {
      document.dispatchEvent(new CustomEvent('statistico-row-filter-changed', { detail: payload }));
    }
    if (document.getElementById('hdpModal')) {
      this._lastDataResult = this._applyHeaderRowFilterToDataResult(data);
      this._populateDataModal(this._lastDataResult, 'used');
    }
    return payload;
  },

  updateUniFilterChrome(payload) {
    if (this._isHeaderRowFilterSuppressed()) {
      const notice = document.getElementById('uni-filter-active-notice');
      if (notice) {
        notice.className = '';
        notice.innerHTML = '';
      }
      const wrap = document.getElementById('headerUniFilterWrap');
      if (wrap) {
        wrap.hidden = true;
        wrap.style.display = 'none';
      }
      const varEl = document.getElementById('headerVariableName');
      if (varEl) varEl.textContent = (this.variableName && this.variableName !== 'Variable') ? this.variableName : '';
      const nEl = document.getElementById('headerSampleSize');
      if (nEl) nEl.textContent = this.formatHeaderN();
      this.showDemoFlag();
      return;
    }

    const explicitPayload = arguments.length > 0 && payload && typeof payload === 'object';
    if (!explicitPayload) {
      // A refresh with no payload must not replace the live analysis
      // with a leftover saved run (for example an old n=150 demo).
      payload = null;
    }
    const meta = typeof UniRowFilter !== 'undefined' ? UniRowFilter.getSourceMeta() : null;
    const hasSource = !!(payload && payload.sourceRowsAll && payload.sourceRowsAll.length) ||
      !!(payload && payload.allRows && payload.allRows.length) ||
      !!(meta && meta.allRows && meta.allRows.length);
    const active = (typeof UniRowFilter !== 'undefined' && UniRowFilter.hasActiveFilters()) ||
      !!(payload && payload.rowFilterActive);
    // Prefer the live UniRowFilter meta when it has real data; otherwise
    // fall back to the payload. Without this fallback, render() can fire
    // updateUniFilterChrome() before Filter.attach has had a chance to
    // initialise UniRowFilter, leaving meta.allRows empty and total=0,
    // which suppresses the banner even when the page payload says the
    // filter is active.
    const total = (meta && Array.isArray(meta.allRows) && meta.allRows.length)
      ? meta.allRows.length
      : (payload && payload.sourceRowsAll ? payload.sourceRowsAll.length : (payload && payload.allRows ? payload.allRows.length : 0));
    const showing = (meta && Array.isArray(meta.filteredRows) && meta.filteredRows.length)
      ? meta.filteredRows.length
      : (payload && payload.sourceRows ? payload.sourceRows.length : (payload && payload.usedRows ? payload.usedRows.length : 0));
    const headerIdx = payload && payload.columnIndex != null ? Number(payload.columnIndex) : null;
    const headerVarName = (payload && Array.isArray(payload.sourceHeaders) && headerIdx != null && payload.sourceHeaders[headerIdx])
      ? payload.sourceHeaders[headerIdx]
      : null;
    if (explicitPayload && payload) {
      const nextName = payload.column || payload.variableName || headerVarName;
      if (nextName) this.variableName = nextName;
      const fromPayload = Number(payload.n);
      const fromValues = Array.isArray(payload.values) ? payload.values.length : 0;
      const nextN = Number.isFinite(fromPayload) && fromPayload > 0 ? fromPayload : fromValues;
      if (nextN > 0) {
        this.sampleSize = nextN;
        this._publishedAnalysisN = nextN;
        if (this.module === 'univariate') this._dropMismatchedUniStore(nextN);
      }
    }
    const published = Number(this._publishedAnalysisN);
    if (published > 0) this.sampleSize = published;
    const varName = this.variableName || headerVarName || '';

    const varEl = document.getElementById('headerVariableName');
    if (varEl) {
      varEl.innerHTML = active
        ? `<i class="fa-solid fa-filter uni-title-filter-icon" title="Row filter active"></i>${varName}`
        : varName;
    }
    const nEl = document.getElementById('headerSampleSize');
    if (nEl) nEl.textContent = this.formatHeaderN();
    this.showDemoFlag();

    let notice = document.getElementById('uni-filter-active-notice');
    if (!notice) {
      // Fallback for pages whose header HTML predates the in-template notice div.
      notice = document.createElement('div');
      notice.id = 'uni-filter-active-notice';
      const headerContainer = document.getElementById('header-container');
      if (headerContainer) {
        headerContainer.appendChild(notice);
      } else {
        const anchor = document.querySelector('.statistico-shell') || document.querySelector('.statistico-header');
        if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(notice, anchor.nextSibling);
      }
    } else if (!notice.isConnected) {
      // The element exists in JS memory but was detached from the DOM
      // (e.g. by header-container.innerHTML reassignment during render).
      // Re-attach it so the banner is visible again.
      const headerContainer = document.getElementById('header-container');
      if (headerContainer) {
        headerContainer.appendChild(notice);
      } else {
        const anchor = document.querySelector('.statistico-shell') || document.querySelector('.statistico-header');
        if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(notice, anchor.nextSibling);
      }
    }
    if (active && total) {
      notice.className = 'is-visible';
      const scope = this.module === 'univariate' ? ' from the hub range (all univariate views)' : ' from the source range';
      notice.innerHTML = `<i class="fa-solid fa-filter"></i> Row filter active — showing <strong>${showing}</strong> of <strong>${total}</strong> rows${scope}`;
    } else {
      notice.className = '';
      notice.innerHTML = '';
    }

    const btn = document.getElementById('uniFilterBtn');
    const wrap = document.getElementById('headerUniFilterWrap');
    if (wrap) { wrap.hidden = false; wrap.style.display = 'inline-flex'; }
    if (btn) {
      btn.disabled = !hasSource;
      btn.classList.toggle('disabled', !hasSource);
    }
    if (typeof UniRowFilter !== 'undefined' && hasSource) UniRowFilter.updateBadge();
    else if (btn) {
      const badge = btn.querySelector('[data-uni-filter-badge]');
      if (badge) badge.textContent = hasSource ? `${total || n} rows` : 'no range';
    }
  },

  _ensureUniFilterInHeader() {
    document.querySelectorAll('.panel-heading .uni-filter-btn, .panel-heading-actions .uni-filter-btn').forEach((el) => el.remove());
  },

  _initUniRowFilterFromStorage() {
    if (this._isHeaderRowFilterSuppressed()) return;
    if (this.module !== 'univariate') {
      const data = this._getHeaderRowFilterData();
      if (!data || !data.headers || !(data.allRows || data.sourceRowsAll)) return;
      if (typeof UniRowFilter === 'undefined') return;
      const allRows = data.allRows || data.sourceRowsAll;
      const dataUsedRows = Array.isArray(data.usedRows) ? data.usedRows
        : (Array.isArray(data.sourceRows) ? data.sourceRows : null);
      const dataIsFiltered = !!data.rowFilterActive || (
        Array.isArray(dataUsedRows) && Array.isArray(allRows) &&
        dataUsedRows.length > 0 && dataUsedRows.length < allRows.length
      );
      const existing = this._getGenericRowFilterState();
      const canReuseState = this._isHeaderRowFilterStateCompatible(existing, data.headers);
      UniRowFilter.init({
        headers: data.headers,
        rows: allRows,
        // Non-univariate modules (regression, ANOVA, PCA, factor, cluster…)
        // have no single analysis column; suppress the ★ marker by passing
        // an out-of-range index.
        columnIndex: -1,
        onApply: (rows) => this.publishHeaderRowFilterChange(rows)
      });
      // Restore the filter UI to reflect the active filtered dataset.
      // Prefer the page's own data (correlationData.sourceRows) over the
      // generic compact state, which may not have stored full usedRows
      // (compact-by-design to avoid freezes on large datasets).
      console.warn('[ROWFILTER][initFromStorage]', {
        module: this.module,
        headers: Array.isArray(data.headers) ? data.headers.length : 0,
        allRows: Array.isArray(allRows) ? allRows.length : 0,
        dataUsedRows: Array.isArray(dataUsedRows) ? dataUsedRows.length : null,
        dataIsFiltered,
        canReuseState,
        existingActive: !!(existing && existing.rowFilterActive)
      });
      if (dataIsFiltered && Array.isArray(dataUsedRows) && UniRowFilter.setFilteredRows) {
        if (canReuseState && existing.columnFilters && UniRowFilter.setColumnFilters) {
          UniRowFilter.setColumnFilters(existing.columnFilters, true);
        }
        UniRowFilter.setFilteredRows(dataUsedRows);
      } else if (canReuseState && existing.rowFilterActive && existing.usedRows && UniRowFilter.setFilteredRows) {
        if (existing.columnFilters && UniRowFilter.setColumnFilters) UniRowFilter.setColumnFilters(existing.columnFilters, true);
        UniRowFilter.setFilteredRows(this._resolveFilteredRowsForState(data.headers, allRows, existing).rows);
      }
      this.updateUniFilterChrome(canReuseState ? existing : data);
      if (canReuseState && existing.rowFilterActive && Array.isArray(existing.usedRows)) {
        this.publishHeaderRowFilterChange(this._resolveFilteredRowsForState(data.headers, allRows, existing).rows, true);
      }
      return;
    }
    const data = this._getUniStored();
    if (!data || !data.sourceHeaders || !(data.sourceRowsAll || data.sourceRows)) return;
    this._setUniFilterMeta(data);
    if (typeof UniRowFilter === 'undefined') return;
    const allRows = data.sourceRowsAll || data.sourceRows;
    UniRowFilter.init({
      headers: data.sourceHeaders,
      rows: allRows,
      columnIndex: data.columnIndex != null ? Number(data.columnIndex) : 0,
      onApply: (rows) => this.publishUniFilterChange(rows)
    });
    const existing = this._getGenericRowFilterState('univariate');
    const canReuseState = this._isHeaderRowFilterStateCompatible(existing, data.sourceHeaders);
    if (canReuseState && existing.columnFilters && UniRowFilter.setColumnFilters) {
      UniRowFilter.setColumnFilters(existing.columnFilters, true);
      if (UniRowFilter.setFilteredRows) {
        UniRowFilter.setFilteredRows(this._resolveFilteredRowsForState(data.sourceHeaders, allRows, existing).rows);
      }
    }
    if (data.sourceRows && data.sourceRows.length < allRows.length && UniRowFilter.setFilteredRows) {
      UniRowFilter.setFilteredRows(data.sourceRows);
    }
    if (!canReuseState && data.sourceRows && data.sourceRows.length < allRows.length) {
      this._setGenericRowFilterState({
        headers: data.sourceHeaders.slice(),
        allRows: allRows.map((r) => Array.isArray(r) ? r.slice() : r),
        usedRows: data.sourceRows.map((r) => Array.isArray(r) ? r.slice() : r),
        columnFilters: this._getCurrentRowFilterCriteria(),
        sourceHeaders: data.sourceHeaders,
        sourceRowsAll: allRows,
        sourceRows: data.sourceRows,
        columnIndex: data.columnIndex != null ? Number(data.columnIndex) : 0,
        rowFilterActive: true,
        module: 'univariate',
        view: this.currentView
      }, 'univariate');
    }
    this.updateUniFilterChrome();
  },

  _installUniFilterChangeListener() {
    if (this._uniFilterListenerInstalled) return;
    this._uniFilterListenerInstalled = true;
    document.addEventListener('statistico-uni-filter-changed', (e) => {
      if (e.detail && typeof window.handleDataReceived === 'function') {
        window.handleDataReceived(e.detail);
      }
    });
  },

  openUniRowFilter() {
    if (typeof UniRowFilter === 'undefined') {
      alert('Filter module failed to load. Reload the add-in.');
      return;
    }
    const data = this.module === 'univariate' ? this._getUniStored() : this._getHeaderRowFilterData();
    if (!data || !(data.sourceRowsAll || data.sourceRows || data.allRows)) {
      const moduleName = this.module === 'univariate' ? 'Univariate' : 'this module';
      alert(`Row filtering needs source rows from the workbook range.\n\nRun ${moduleName} with a selected range, then use Filter.`);
      return;
    }
    // If a view (e.g. histogram via its own UniRowFilter.init, or any
    // correlation view via Filter.attach) has already wired UniRowFilter
    // with rows + onApply, do NOT re-init here — that would clobber the
    // page's onApply and reset _appliedRows back to the
    // full dataset. But if UniRowFilter is empty (most univariate views
    // don't wire it themselves and the boot-time storage init may have
    // run before loadData arrived), re-run the storage-driven init now
    // so the panel actually has rows to display.
    const meta = (typeof UniRowFilter.getSourceMeta === 'function') ? UniRowFilter.getSourceMeta() : null;
    const alreadyWired = !!(meta && Array.isArray(meta.allRows) && meta.allRows.length);
    if (!alreadyWired) {
      this._initUniRowFilterFromStorage();
    }
    this._ensureUniFilterOverlay();
    UniRowFilter.open();
  },

  /* ─────────────────────────────────────────────────────────────────
     Shared Sidebar Utilities
     Used by modules that include a vertical .sb-nav sidebar.
     Call StatisticoHeader.initSidebarPage() once after init().
  ───────────────────────────────────────────────────────────────── */

  /**
   * Mark the body as a sidebar-layout page so shared CSS rules apply.
   * Also adds the .sb-layout div around the sidebar + right column if
   * the page uses the standard:
   *   <body>
   *     <div id="header-container"></div>
   *     <nav class="sb-nav" id="sidebarNav">…</nav>
   *     <div class="right-col">…</div>
   *   </body>
   */
  initSidebarPage() {
    document.body.classList.add('sb-page');

    // If the page hasn't wrapped in sb-layout yet, do it now.
    const nav = document.getElementById('sidebarNav');
    const rightCol = document.querySelector('.right-col');
    if (nav && rightCol && !document.querySelector('.sb-layout')) {
      const layout = document.createElement('div');
      layout.className = 'sb-layout lf-content';
      nav.parentNode.insertBefore(layout, nav);
      layout.appendChild(nav);
      layout.appendChild(rightCol);
    }
    this._renderSharedSidebar();
    this.applyTabStyle('contained', { savePreference: false });
    this._ensureMinimalStyles();
    this._installLayoutDensityWatcher();
    this._ensureWorkspaceTabAssets();
    this._ensureHighchartsThemeStyles();
    this._ensurePlainTabUnderlineStyles();
    this._ensureDefaultActions();
    this._mountSidebarUtilities();
    try { this._renderUnivariateResultsTabs(); } catch (_e) {}
    if (window.StatisticoNumberFormat && typeof StatisticoNumberFormat.beginOpening === 'function') {
      StatisticoNumberFormat.beginOpening();
    }
    const openingDecimals = '2';
    this._installDecimalOverride();
    setTimeout(() => this.applyDecimalPreferenceToPage(openingDecimals), 0);
    setTimeout(() => this._injectPerViewAiButton(), 0);
    this._injectUniFilterAssets();
    this._installPreviewChartHook();
    this._previewReady = true;
    this._restorePreviewTemplate();
    this._installResultsFit();
  },

  /* Fit each module view to the right column. Shrink a chart to absorb a
     small overflow. Keep a vertical scrollbar only when the remaining
     report (tables, many sections) cannot fit. */
  _installResultsFit() {
    if (this._resultsFitInstalled) {
      this._fitResultsToOneView();
      return;
    }
    this._resultsFitInstalled = true;
    this._fitResultsToOneView();
    [120, 400, 900, 1600, 2800, 4500].forEach((ms) => {
      setTimeout(() => { try { this._fitResultsToOneView(); } catch (_e) {} }, ms);
    });
    window.addEventListener('resize', () => {
      if (this._resultsFitTimer) clearTimeout(this._resultsFitTimer);
      this._resultsFitTimer = setTimeout(() => this._fitResultsToOneView(), 60);
    });
    const right = document.querySelector('.right-col');
    if (right && typeof MutationObserver !== 'undefined') {
      const obs = new MutationObserver(() => {
        if (this._resultsFitTimer) clearTimeout(this._resultsFitTimer);
        this._resultsFitTimer = setTimeout(() => this._fitResultsToOneView(), 80);
      });
      obs.observe(right, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    }
  },

  _fitResultsToOneView() {
    const right = document.querySelector('.right-col');
    if (!right || right.clientHeight < 80) return;
    const dock = document.getElementById('sbViewActions');
    if (dock) this._placeViewDock(dock);
    const panes = this._resultsFitPanes(right);
    panes.forEach((pane) => this._compressResultsPane(pane, right));
    if (window.Highcharts && Array.isArray(Highcharts.charts)) {
      Highcharts.charts.forEach((chart) => {
        try { if (chart && chart.reflow) chart.reflow(); } catch (_e) {}
      });
    }
  },

  _resultsFitPanes(right) {
    const sel = '.results-container, #results-container, .responsive-container, :scope > .container, .view-container, .tab-panel.active, .content, .view-wrap, .res-workspace, .card-body';
    const found = [];
    right.querySelectorAll(sel).forEach((el) => {
      if (found.indexOf(el) === -1) found.push(el);
    });
    return found.filter((el) => this._isMainResultsPane(el, right));
  },

  _isMainResultsPane(el, right) {
    if (!el || el.closest('.sb-nav, .vg-overlay, .sb-ai-overlay, .modal, .custom-dialog-overlay, .power-overlay')) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    if (!el.getClientRects().length) return false;
    if (el.closest('#tab-ancova, #tab-ix-summary, #tab-res-plots')) return false;
    if (el.querySelector('#tab-res-plots.active, .ancova-subpanel, .ix-unified-layout')) return false;
  /* ANCOVA / Interactions scroll inside .ws-body; compressing the outer pane clips sections. */
    const wsBody = el.querySelector(':scope .ws-shell > .ws-body, :scope > .ws-body');
    if (wsBody) {
      const wsCs = getComputedStyle(wsBody);
      if (wsCs.overflowY === 'auto' || wsCs.overflowY === 'scroll') return false;
    }
    /* The window bar sits on the pane that fills the column, not an inner table. */
    if (el.clientHeight < right.clientHeight * 0.5) return false;
    return true;
  },

  _resultsFitWorkspaceTab() {
    return document.querySelector('#tab-ancova.tab-content.active, #tab-ix-summary.tab-content.active');
  },

  _resultsFitTouchesWorkspace(pane, workspaceTab) {
    if (!pane || !workspaceTab) return false;
    return pane === workspaceTab || workspaceTab.contains(pane) || pane.contains(workspaceTab);
  },

  _clearResultsFitOnPane(pane) {
    if (!pane) return;
    pane.classList.remove('results-fit-scroll');
    ['overflow-x', 'overflow-y', 'display', 'flex-direction', 'min-height', 'gap', 'padding-top', 'padding-bottom', 'height', 'max-height'].forEach((prop) => {
      pane.style.removeProperty(prop);
    });
    pane.querySelectorAll('.chart-panel, .chart-wrap, .boxplot-panel').forEach((chart) => {
      ['flex', 'min-height', 'height', 'max-height', 'overflow', 'margin-bottom', 'margin'].forEach((prop) => {
        chart.style.removeProperty(prop);
      });
      const inner = chart.querySelector('.chart-container, #histogram-chart');
      if (inner) {
        ['height', 'max-height', 'min-height'].forEach((prop) => inner.style.removeProperty(prop));
      }
    });
  },

  clearResultsFitForWorkspaceViews() {
    const workspaceTab = this._resultsFitWorkspaceTab();
    if (!workspaceTab) return;
    const right = document.querySelector('.right-col');
    if (!right) return;
    this._resultsFitPanes(right).forEach((pane) => {
      if (this._resultsFitTouchesWorkspace(pane, workspaceTab)) this._clearResultsFitOnPane(pane);
    });
    [workspaceTab, workspaceTab.querySelector('.tab-panel'), workspaceTab.querySelector('.ws-body'), workspaceTab.querySelector('.ws-shell')].forEach((el) => {
      if (el) this._clearResultsFitOnPane(el);
    });
  },

  _compressResultsPane(pane, right) {
    if (this.currentView === 'independent-results') return;
    if (document.documentElement.getAttribute('data-density') === 'compact'
        && pane.querySelector('#decision-result, #whatif-toggle, #byGroupPanel-stats, #dspPairSection')) {
      this._clearResultsFitOnPane(pane);
      pane.style.setProperty('overflow-x', 'hidden', 'important');
      pane.style.setProperty('overflow-y', 'auto', 'important');
      return;
    }
    const compact = document.documentElement.getAttribute('data-density') === 'compact';
    const workspaceTab = this._resultsFitWorkspaceTab();
    if (workspaceTab && this._resultsFitTouchesWorkspace(pane, workspaceTab)) {
      this._clearResultsFitOnPane(pane);
      return;
    }
    const overflow = () => pane.scrollHeight - pane.clientHeight;
    const charts = this._shrinkableCharts(pane);
    const flexHost = pane.matches('.results-container, #results-container, .responsive-container, .container');
    if (charts.length && flexHost && getComputedStyle(pane).display !== 'flex') {
      pane.style.setProperty('display', 'flex', 'important');
      pane.style.setProperty('flex-direction', 'column', 'important');
      pane.style.setProperty('min-height', '0', 'important');
      pane.style.setProperty('gap', '6px', 'important');
    }
    if (flexHost) {
      pane.querySelectorAll(':scope > .stats-cards-panel, :scope > .controls-panel, :scope > .method-panel, :scope > .config-panel, :scope > .config-section, :scope > .statistico-footer').forEach((child) => {
        child.style.setProperty('flex', '0 0 auto', 'important');
        child.style.setProperty('margin-bottom', '0', 'important');
      });
    }
    charts.forEach((chart) => {
      chart.style.setProperty('flex', '1 1 auto', 'important');
      chart.style.setProperty('min-height', '0', 'important');
      chart.style.setProperty('height', 'auto', 'important');
      chart.style.setProperty('overflow', 'hidden', 'important');
      chart.style.setProperty('margin-bottom', '0', 'important');
    });

    let extra = overflow();
    const floor = 140;
    if (extra > 2 && charts.length) {
      const room = charts.reduce((sum, chart) => sum + Math.max(0, chart.getBoundingClientRect().height - floor), 0);
      if (room >= extra - 2) {
        let left = extra + 2;
        charts.forEach((chart) => {
          if (left <= 0) return;
          const h = chart.getBoundingClientRect().height;
          const give = Math.min(left, Math.max(0, h - floor));
          if (give > 0) {
            chart.style.setProperty('flex', '0 0 auto', 'important');
            chart.style.setProperty('height', Math.max(floor, Math.floor(h - give)) + 'px', 'important');
            left -= give;
          }
        });
      }
    }

    extra = overflow();
    if (extra > 2 && extra <= 160) {
      pane.style.setProperty('padding-top', '4px', 'important');
      pane.style.setProperty('padding-bottom', '2px', 'important');
      pane.style.setProperty('gap', '4px', 'important');
      [...pane.children].forEach((child) => {
        if (!child || child.nodeType !== 1) return;
        const pos = getComputedStyle(child).position;
        if (pos === 'fixed' || pos === 'absolute') return;
        child.style.setProperty('margin-top', '0', 'important');
        child.style.setProperty('margin-bottom', '0', 'important');
      });
      extra = overflow();
    }

    extra = overflow();
    // Compact keeps the result section at its content height and scrolls the
    // pane. A fixed height here clips the decision under the footer.
    if (!compact && extra > 2 && extra <= 240) {
      const blocks = [...pane.children].filter((child) => {
        if (!child || child.nodeType !== 1 || child.offsetHeight < 40) return false;
        const pos = getComputedStyle(child).position;
        if (pos === 'fixed' || pos === 'absolute') return false;
        if (child.querySelector('details.log-support')) return false;
        return child.matches('.results-grid, .visual-output, .chart-wrap, .chart-panel, .boxplot-panel, #main-content, .results-section')
          || !!child.querySelector('.highcharts-container, canvas, .chart-container, .chart-wrap');
      });
      const target = blocks.sort((a, b) => b.offsetHeight - a.offsetHeight)[0];
      const floorBlock = 150;
      if (target && target.offsetHeight - floorBlock >= extra) {
        target.style.setProperty('height', Math.max(floorBlock, Math.floor(target.offsetHeight - extra - 4)) + 'px', 'important');
        target.style.setProperty('min-height', '0', 'important');
        target.style.setProperty('overflow', 'hidden', 'important');
        target.style.setProperty('flex', '1 1 auto', 'important');
      }
    }

    const shell = document.querySelector('.right-col .statistico-shell');
    if (shell) shell.style.setProperty('margin-bottom', '0', 'important');

    /* Disclosures under a chart have to stay reachable. A fixed height on
       their section clips the summary at the bottom of the pane. */
    const disclosureHost = [...pane.children].find((child) => child.nodeType === 1
      && child.querySelector('details.log-support')
      && getComputedStyle(child).display !== 'none');
    if (disclosureHost) {
      ['height', 'max-height', 'overflow', 'flex', 'min-height'].forEach((prop) => disclosureHost.style.removeProperty(prop));
      pane.classList.add('results-fit-scroll');
      pane.style.setProperty('overflow-x', 'hidden', 'important');
      pane.style.setProperty('overflow-y', 'auto', 'important');
      return;
    }

    const paneScroll = compact ? 'auto' : 'hidden';
    if (charts.length && this._fitChartIntoPane(pane, charts[0])) {
      pane.classList.remove('results-fit-scroll');
      pane.style.setProperty('overflow-x', 'hidden', 'important');
      pane.style.setProperty('overflow-y', paneScroll, 'important');
      return;
    }

    if (overflow() <= 2) {
      pane.classList.remove('results-fit-scroll');
      pane.style.setProperty('overflow-x', 'hidden', 'important');
      pane.style.setProperty('overflow-y', paneScroll, 'important');
      return;
    }

    /* The summary and plot could not absorb the extra height. A long
       table or multi-section report still needs the bar. */
    pane.classList.add('results-fit-scroll');
    pane.style.setProperty('overflow-x', 'hidden', 'important');
    pane.style.setProperty('overflow-y', 'auto', 'important');
  },

  _fitChartIntoPane(pane, chart) {
    if (!pane || !chart) return false;
    const paneRect = pane.getBoundingClientRect();
    const chartRect = chart.getBoundingClientRect();
    let below = 0;
    let sib = chart.nextElementSibling;
    while (sib) {
      const pos = getComputedStyle(sib).position;
      if (pos !== 'absolute' && pos !== 'fixed') below += sib.offsetHeight;
      sib = sib.nextElementSibling;
    }
    const padBottom = parseFloat(getComputedStyle(pane).paddingBottom) || 0;
    const available = pane.clientHeight - (chartRect.top - paneRect.top) - below - padBottom;
    if (available < 120) return false;
    const px = Math.floor(available) + 'px';
    chart.style.setProperty('height', px, 'important');
    chart.style.setProperty('max-height', px, 'important');
    chart.style.setProperty('min-height', '0', 'important');
    chart.style.setProperty('flex', '0 0 auto', 'important');
    chart.style.setProperty('overflow', 'hidden', 'important');
    chart.style.setProperty('margin', '0', 'important');
    const inner = chart.querySelector('.chart-container, #histogram-chart');
    if (inner) {
      inner.style.setProperty('height', '100%', 'important');
      inner.style.setProperty('max-height', '100%', 'important');
      inner.style.setProperty('min-height', '0', 'important');
    }
    return true;
  },

  _shrinkableCharts(pane) {
    const nodes = [...pane.querySelectorAll('.chart-panel, .chart-wrap, .boxplot-panel, #histogram-panel')];
    return nodes.filter((chart) => {
      if (!pane.contains(chart) || chart === pane) return false;
      if (chart.closest('#tab-ancova, #tab-ix-summary, .ancova-workspace')) return false;
      /* Histogram sizes itself in fitLayout. Collapsing it here clips the plot. */
      if (chart.id === 'histogram-panel') return false;
      if (nodes.some((other) => other !== chart && other.contains(chart))) return false;
      if (chart.closest('.sb-nav, .modal, .vg-overlay')) return false;
      const h = chart.getBoundingClientRect().height;
      if (h < 80) return false;
      const scrollParent = chart.parentElement && chart.parentElement.closest('.table-wrap, .modal-content');
      if (scrollParent && pane.contains(scrollParent)) return false;
      return true;
    });
  },

  _isValidRegressionNavPayload(payload) {
    return !!(payload && payload.modelSpec && payload.modelSpec.y
      && Array.isArray(payload.headers) && payload.headers.length
      && (Array.isArray(payload.rows) ? payload.rows.length : (Array.isArray(payload.sourceRows) && payload.sourceRows.length)));
  },

  _syncRegressionNavStorage() {
    try {
      let payload = null;
      if (window.regressionNavData && this._isValidRegressionNavPayload(window.regressionNavData)) {
        payload = window.regressionNavData;
      }
      if (!payload) {
        const raw = sessionStorage.getItem('regressionNavData');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (this._isValidRegressionNavPayload(parsed)) payload = parsed;
        }
      }
      if (!payload && window.regressionHeaders && window.regressionRows && window.regressionModelSpec) {
        payload = {
          results: window.regressionResults || null,
          headers: window.regressionHeaders,
          rows: window.regressionRows,
          address: window.regressionAddress || '',
          modelSpec: window.regressionModelSpec
        };
      }
      if (payload && this._isValidRegressionNavPayload(payload)) {
        if (!Array.isArray(payload.rows) && Array.isArray(payload.sourceRows)) {
          payload.rows = payload.sourceRows;
        }
        sessionStorage.setItem('regressionNavData', JSON.stringify(payload));
        window.regressionNavData = payload;
      }
    } catch (e) {
      console.warn('Regression nav storage sync failed.', e);
    }
  },

  _ensureRegressionAncovaNav(nav) {
    if (this.module !== 'regression' || !nav) return;
    if (document.getElementById('ancovaGroupNav')) return;
    const body = nav.querySelector('.sb-body');
    if (!body) return;
    const wrap = document.createElement('div');
    wrap.id = 'ancovaGroupNav';
    wrap.style.display = 'none';
    wrap.innerHTML = ''
      + '<button type="button" class="sb-item" id="ancovaNavBtn" onclick="switchTab(\'ancova\')"'
      + ' data-tab="ancova" title="Adjusted group differences with covariate control.">'
      + '<i class="fa-solid fa-layer-group sb-item-icon"></i>'
      + '<span class="sb-item-copy"><span class="sb-item-label">ANCOVA</span>'
      + '<span class="sb-item-description">Adjusted comparison &amp; group lines</span></span>'
      + '</button>';
    const groups = body.querySelectorAll('.sb-group');
    if (groups.length >= 2) body.insertBefore(wrap, groups[1]);
    else body.appendChild(wrap);
  },

  _ensureRegressionPowerNav(nav) {
    if (this.module !== 'regression' || !nav || globalThis.__regPublicPreset === 'retail') return;
    if (document.getElementById('regPowerNavBtn')) return;
    const rail = nav.querySelector('.sb-group .sb-items-rail')
      || (document.getElementById('regSidebarMain') && document.getElementById('regSidebarMain').querySelector('.sb-group .sb-items-rail'));
    if (!rail) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sb-item';
    btn.id = 'regPowerNavBtn';
    btn.setAttribute('data-tab', 'power');
    btn.setAttribute('title', 'Required sample size, achieved power, and detectable R².');
    btn.setAttribute('onclick', "switchTab('power')");
    btn.innerHTML = ''
      + '<i class="fa-solid fa-bolt sb-item-icon"></i>'
      + '<span class="sb-item-copy"><span class="sb-item-label">Power &amp; Sample Size</span>'
      + '<span class="sb-item-description">Required N, achieved power &amp; detectable R²</span></span>';
    rail.appendChild(btn);
  },

  _ensureAnovaPowerNav(nav) {
    if (this.module !== 'anova' || !nav) return;
    if (nav.querySelector('.sb-item[data-tab="power"]')) return;
    const rails = nav.querySelectorAll('.sb-group .sb-items-rail');
    const analysisRail = rails[0];
    if (!analysisRail) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sb-item';
    btn.id = 'anovaPowerNavBtn';
    btn.setAttribute('data-tab', 'power');
    btn.setAttribute('title', 'Required sample size, achieved power, and detectable η².');
    btn.setAttribute('onclick', "switchTab('power')");
    btn.innerHTML = ''
      + '<i class="fa-solid fa-bolt sb-item-icon"></i>'
      + '<span class="sb-item-copy"><span class="sb-item-label">Power &amp; Sample Size</span>'
      + '<span class="sb-item-description">Required N, achieved power &amp; detectable η²</span></span>';
    const comparisonsBtn = analysisRail.querySelector('.sb-item[data-tab="comparisons"]');
    if (comparisonsBtn) analysisRail.insertBefore(btn, comparisonsBtn);
    else analysisRail.appendChild(btn);
  },

  _ensureRegressionByGroupNav(nav) {
    if (this.module !== 'regression' || !nav) return;
    if (document.getElementById('regByGroupNav')) return;
    if (!document.getElementById('regSidebarMain')) return;
    const main = document.getElementById('regSidebarMain');
    const body = nav.querySelector('.sb-body');
    const anchor = main || body;
    if (!anchor) return;
    if (document.getElementById('regByGroupNav')) return;
    const copy = this._byGroupNavCopy();
    const pinned = document.createElement('div');
    pinned.id = 'regByGroupNav';
    pinned.className = 'sb-group sb-group--comparison is-open';
    pinned.setAttribute('data-sb-group', this._sidebarGroupKey(copy.section));
    pinned.setAttribute('role', 'navigation');
    pinned.setAttribute('aria-label', copy.section);
    pinned.innerHTML = `
      <div class="sb-group-title">${copy.section}</div>
      <div class="sb-items-rail">
        <button type="button" class="sb-item" id="regByGroupNavBtn"
                onclick="StatisticoHeader.navigateTo('regression/regression-by-group.html')"
                data-nav-file="regression/regression-by-group.html"
                title="${copy.description}">
          <i class="fa-solid ${copy.icon} sb-item-icon sb-item-icon--group"></i>
          <span class="sb-item-copy"><span class="sb-item-label">${copy.label}</span><span class="sb-item-description">${copy.description}</span></span>
        </button>
      </div>`;
    anchor.appendChild(pinned);
  },

  _aiIconHtml() {
    return '<i class="st-ai-icon" aria-hidden="true"></i>';
  },

  _sidebarAiButtonInnerHtml(busy) {
    if (busy) return '<i class="fa-solid fa-spinner fa-spin"></i><span>Thinking…</span>';
    if (this.module === 'contingency') return this._aiIconHtml() + '<span>AI Interpretation</span>';
    return this._aiIconHtml() + '<span>Analyze all results</span><sup class="sb-ai-sup sb-ai-sup--all">ALL</sup>';
  },

  _explainViewButtonInnerHtml() {
    return this._aiIconHtml()
      + '<span class="sb-ai-local-label sb-ai-local-label--full">Explain this view</span>'
      + '<span class="sb-ai-local-label sb-ai-local-label--short">View insight</span>'
      + '<sup class="sb-ai-sup">AI</sup>';
  },

  _viewGuideButtonInnerHtml() {
    return '<span class="sb-view-dock-mark" aria-hidden="true"><i class="fa-regular fa-circle-question"></i></span>'
      + '<span class="sb-ai-local-label sb-ai-local-label--full">View guide</span>'
      + '<span class="sb-ai-local-label sb-ai-local-label--short">Guide</span>';
  },

  _interpretResultsButtonInnerHtml() {
    return '<span class="sb-view-dock-mark sb-view-dock-mark--ai" aria-hidden="true">' + this._aiIconHtml() + '</span>'
      + '<span class="sb-ai-local-label sb-ai-local-label--full">Interpret results</span>'
      + '<span class="sb-ai-local-label sb-ai-local-label--short">Interpret</span>';
  },

  _interpretResultsBusyHtml() {
    return '<span class="sb-view-dock-mark sb-view-dock-mark--ai" aria-hidden="true"><i class="fa-solid fa-spinner fa-spin"></i></span>'
      + '<span class="sb-ai-local-label sb-ai-local-label--full">Interpreting…</span>';
  },

  _sidebarAiButtonTitle() {
    if (this.module === 'contingency') {
      return 'Open a separate interpretation of the current contingency analysis. It is not refreshed until you ask.';
    }
    return 'Synthesize findings, diagnostics and limitations across the complete analysis.';
  },

  _explainViewButtonTitle() {
    return 'Interpret the results displayed on this page.';
  },

  _interpretResultsButtonTitle() {
    return 'What do these results suggest? An explanation of the current analysis, separate from the view guide.';
  },

  _viewGuideButtonTitle() {
    return 'How do I use and read this view? Reviewed guidance about the controls, charts, and limits.';
  },

  _viewReadingsPrompt(viewKey) {
    const api = (typeof window !== 'undefined') ? window.StatisticoViewReadings : null;
    if (!api || typeof api.block !== 'function') return '';
    const text = api.block(viewKey);
    return text ? (text + '\n\n') : '';
  },

  _localAiReplyFormat() {
    return `Reply ONLY in this exact format — each key on its own line. Do not use markdown.
BOTTOMLINE: [1-2 sentences describing the most important observation from the current results]
EVIDENCE: [exact displayed value or finding] | [exact finding] | [exact finding]
MEANING: [plain-language statistical interpretation of this view only]
CHECKS: [only warnings relevant to this view] | [next check if needed]
NEXT: [one concrete next action] | [optional second action]
ABOUT: [2 sentences — what this view shows]
CONTROLS: [control: what it does] | [next control]
PATTERNS: [what to look for → meaning] | [next pattern]`;
  },

  _ix() {
    return (typeof window !== 'undefined' && window.StatisticoInterpretation) || null;
  },

  _overallAiReplyFormat() {
    const rules = this._ix() ? this._ix().moduleGroundRules() : '';
    return `Reply ONLY in this exact format — each key on its own line. Do not use markdown.
CONCLUSION: [the main result and its uncertainty, in one or two sentences]
FINDINGS: [prioritized finding 1] | [finding 2] | [finding 3]
SUPPORT: [exact statistic, effect size, CI or n, with source view when known] | [exact statistic] | [exact statistic]
GROUP CONSISTENCY: [the computed group result, or a coverage note that group comparison has not been run or does not apply. Do not call that absence a consistency finding. Do not say "open By Group" when results are already computed or grouping does not apply.]
DIAGNOSTICS: [what the computed diagnostics show, what is missing, and what that means for the conclusion]
INTERPRETATION: [a complete sentence on what the result implies. Omit this key if the only content would be the variable name or a repeated finding.]
LIMITATIONS: [limitation 1] | [limitation 2]
ACTION: [recommended next step 1] | [next step 2]
REPORT: [one polished paragraph suitable for a report]
Do not emit a STRENGTH label. Do not use Strong, High, or any calibrated certainty badge.
${rules ? 'GROUNDED RULES:\n' + rules : ''}`;
  },

  _groupConsistencyAiInstruction() {
    const std = globalThis.StatisticoByGroup;
    if (std && typeof std.aiPromptBlock === 'function') return std.aiPromptBlock();
    const ctx = globalThis.__byGroupStandardContext;
    if (!ctx || !ctx.status) {
      return 'GROUP CONSISTENCY DATA: No group comparison has been computed. Say that group comparison has not been run. Do not treat that as a finding that groups are consistent, and do not say to open By Group.';
    }
    return `GROUP CONSISTENCY DATA: Status=${ctx.status.label}. Prominently report any strong difference or direction reversal. Visible differences are descriptive unless a formal group-comparison test supports them.`;
  },

  _overallAssessmentEmphasis() {
    const map = {
      univariate: 'Prioritize the distributional shape, unusual values, and whether formal tests support the visual reading.',
      correlations: 'Prioritize the strongest relationships, the overall pattern, uncertainty, multiplicity, and non-causality. Do not mention Cronbach alpha or other reliability metrics unless this is the Reliability view.',
      regression: 'Prioritize model fit, important coefficients, effect sizes, diagnostics, and prediction limits.',
      anova: 'Prioritize the omnibus result, effect size, post-hoc differences, and assumptions.',
      independent: 'Prioritize the omnibus or two-group result, effect size, post-hoc differences, and assumptions.',
      dependent: 'Prioritize the omnibus or paired result, effect size, post-hoc differences, and assumptions.',
      cluster: 'Prioritize solution quality, cluster profiles, separation, balance and stability.',
      factor: 'Prioritize factorability, retained dimensions, loadings, communalities, and factor meaning.',
      pca: 'Prioritize retained dimensions, loadings, communalities, and component meaning.',
      reliability: 'Prioritize overall reliability, weak items, improvement if deleted, and dimensionality.',
      logistic: 'Prioritize discrimination (AUC), calibration (Brier, slope, intercept, Hosmer–Lemeshow), threshold trade-offs, and classification counts. Use the computed payload. Do not invent a trust score, reliability percentage, readiness rating, or a strongest-predictor ranking.',
      'meta-analysis': 'Prioritize the pooled effect, heterogeneity, influential studies, and publication-bias indicators.',
      'mixed-model': 'Prioritize fixed effects, ICC or variance components, model fit, and convergence.',
      contingency: 'Prioritize association strength, residuals, and whether the pattern is consistent across cells.',
      power: 'Prioritize achieved power, required sample size, and the smallest detectable effect.',
      capability: 'Prioritize Pp and Ppk from the overall sample standard deviation, which specification limit is binding, the normal-model yield and expected PPM, and whether a planner goal is reachable at the current standard deviation. Do not call these indices Cp or Cpk. Do not infer process stability. A planner scenario is not a change to the worksheet.'
    };
    return (map[this.module] || 'Prioritize the main analytical question, evidence strength, diagnostics, and limitations.')
      + ' Include a dedicated Group consistency reading. If a direction reversal or strong subgroup difference appears, mention it prominently and do not treat the pooled result as the whole story.';
  },

  _sidebarAiOnClick() {
    if (this.module === 'independent') return this._sbAiIndependentInterpret();
    if (typeof window.requestMixedModelAI === 'function') return window.requestMixedModelAI();
    if (typeof window.requestFactorModuleAI === 'function') return window.requestFactorModuleAI();
    if (typeof window.requestReliabilityModuleAI === 'function') return window.requestReliabilityModuleAI();
    if (typeof window.requestClusterModuleAI === 'function') return window.requestClusterModuleAI();
    if (typeof window.requestMetaModuleAI === 'function') return window.requestMetaModuleAI();
    if (typeof window.runParetoAI === 'function') return window.runParetoAI();
    if (this.module === 'univariate' || this.module === 'correlations') {
      return this._sbAiGlobalInterpret();
    }
    if (this.module === 'contingency') return this._sbAiContingencyInterpret();
    return this._sbAiModuleOverallInterpret();
  },

  _mountSidebarUtilities() {
    const nav = document.getElementById('sidebarNav');
    if (!nav) return;
    nav.querySelectorAll('.sb-toggle-btn').forEach((el) => el.remove());
    this._ensureRegressionByGroupNav(nav);
    this._ensureRegressionAncovaNav(nav);
    this._ensureRegressionPowerNav(nav);
    this._ensureAnovaPowerNav(nav);
    if (this.module === 'regression' && this.currentView !== 'regression-by-group'
        && nav && !document.getElementById('regSidebarScrollHint')) {
      const hint = document.createElement('div');
      hint.id = 'regSidebarScrollHint';
      hint.className = 'sb-scroll-hint';
      hint.setAttribute('aria-hidden', 'true');
      hint.style.pointerEvents = 'none';
      hint.innerHTML = '<i class="fa-solid fa-chevron-down"></i><span>More items below</span>';
      nav.appendChild(hint);
    }
    this._bindSidebarNavigation(nav);

    const existing = document.getElementById('sbUtilities');
    if (existing) existing.remove();
    const existingAi = document.getElementById('sbAiSection');
    if (existingAi) existingAi.remove();
    const existingExport = document.getElementById('sbExportWrap');
    if (existingExport) existingExport.remove();
    const existingProductFooter = document.getElementById('sbProductFooter');
    if (existingProductFooter) existingProductFooter.remove();
    const existingFooter = document.getElementById('sbNavFooter');
    if (existingFooter) existingFooter.remove();

    const footer = document.createElement('div');
    footer.id = 'sbNavFooter';
    footer.className = 'sb-nav-footer';

    const actions = this._pendingActions || {};
    const hasView = typeof actions.getData === 'function';
    const hasHtml = typeof actions.exportHtml === 'function';
    const surveySidebar = this.module === 'segmentation';

    // ── AI pill — above export / tools (every sidebar module) ─────────────
    if (!surveySidebar) {
    const hideCompetingAi = this.module === 'independent' || this.module === 'multivariable';
    const isDependentKplus = this.module === 'dependent' && this.currentView === 'dependent-results-kplus';
    const supportsFullAiPill = isDependentKplus;
    if (!hideCompetingAi) {
    const aiSection = document.createElement('div');
    aiSection.id = 'sbAiSection';
    aiSection.className = 'sb-ai-section-wrap';
    const aiTitle = this._sidebarAiButtonTitle();
    aiSection.innerHTML = `
      <button class="sb-ai-sidebar-pill ${supportsFullAiPill ? 'sb-ai-sidebar-pill--full' : ''}"
              id="sbAiBtn"
              onclick="StatisticoHeader._sidebarAiOnClick()"
              title="${aiTitle}">
        ${this._sidebarAiButtonInnerHtml(false)}
      </button>
    `;
    footer.appendChild(aiSection);
    }
    this._mountModuleAboutButton(footer);
    if (!hideCompetingAi && this.module === 'contingency' && window.__contingencyAiDisabled) {
      const aiBtn = aiSection.querySelector('#sbAiBtn');
      if (aiBtn) {
        aiBtn.disabled = true;
        aiBtn.title = 'AI interpretation is unavailable because this selection has no observations.';
      }
    }
    }

    let toolsOpen = false;

    const utilities = document.createElement('div');
    utilities.id = 'sbUtilities';
    utilities.className = 'sb-bottom sb-output-tools' + (toolsOpen ? ' is-open' : '');
    utilities.innerHTML = `
      <button type="button" class="sb-output-tools-toggle" id="sbOutputToolsToggle"
              aria-expanded="${toolsOpen ? 'true' : 'false'}"
              title="Export Report, View Data, and Send feedback">
        <i class="fa-solid fa-screwdriver-wrench sb-bottom-icon"></i>
        <span class="sb-bottom-label">Output &amp; Tools</span>
        <i class="fa-solid fa-chevron-right sb-collapse-chevron" aria-hidden="true"></i>
      </button>
      <div class="sb-output-tools-body" id="sbOutputToolsBody" ${toolsOpen ? '' : 'hidden'}>
        <button class="sb-bottom-btn sb-bottom-btn--html ${hasHtml ? '' : 'sb-bottom-btn--disabled'}"
                id="sbExportHtmlBtn"
                ${hasHtml ? 'onclick="StatisticoHeader._pendingActions.exportHtml()"' : 'disabled'}
                title="${hasHtml ? 'Export full analysis as HTML, PDF, or Word' : 'Export Report is not available for this page yet'}">
          <i class="fa-solid fa-file-export"></i>
          <span class="sb-item-label">Export Report</span>
        </button>
        <button class="sb-bottom-btn sb-bottom-btn--data ${hasView ? '' : 'sb-bottom-btn--disabled'}"
                id="sbViewDataBtn"
                ${hasView ? 'onclick="StatisticoHeader._toggleViewData()"' : 'disabled'}
                title="${hasView ? 'Toggle between used observations and all observations' : 'View Data is not available for this page yet'}">
          <i class="fa-solid fa-eye"></i>
          <span class="sb-item-label">View Data</span>
        </button>
      </div>
    `;
    const toolsBodyEl = utilities.querySelector('#sbOutputToolsBody');
    if (toolsBodyEl) toolsBodyEl.appendChild(this._sidebarFeedbackLink());
    footer.appendChild(utilities);
    nav.appendChild(footer);

    const toolsToggle = document.getElementById('sbOutputToolsToggle');
    const toolsBody = document.getElementById('sbOutputToolsBody');
    if (toolsToggle && toolsBody) {
      toolsToggle.addEventListener('click', () => {
        const open = !utilities.classList.contains('is-open');
        utilities.classList.toggle('is-open', open);
        toolsToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) toolsBody.removeAttribute('hidden');
        else toolsBody.setAttribute('hidden', '');
        try { localStorage.setItem('statistico.sbOutputToolsOpen', open ? '1' : '0'); } catch (_) {}
      });
    }

    this._bindCollapsibleSidebarGroups(nav);

    if (window.StatisticoTooltip && typeof window.StatisticoTooltip.refresh === 'function') {
      window.StatisticoTooltip.refresh();
    }
  },

  feedbackAppVersion: '1.0.1.36',

  _sidebarFeedbackLink() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sb-bottom-btn sb-bottom-btn--feedback';
    btn.id = 'sbFeedbackLink';
    btn.title = 'Send feedback about this analysis';
    btn.innerHTML =
      '<i class="fa-solid fa-comment" aria-hidden="true"></i>' +
      '<span class="sb-item-label">Send feedback</span>';
    btn.addEventListener('click', () => this.openModuleFeedback());
    return btn;
  },

  _ensureModuleFeedback() {
    let overlay = document.getElementById('sbFeedbackOverlay');
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.id = 'sbFeedbackOverlay';
    overlay.className = 'sb-feedback-overlay';
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="sb-feedback-card" role="dialog" aria-modal="true" aria-labelledby="sbFeedbackTitle">' +
      '<h2 id="sbFeedbackTitle">Send feedback</h2>' +
      '<p class="sb-feedback-context" id="sbFeedbackContext"></p>' +
      '<form id="sbFeedbackForm">' +
      '<div class="sb-feedback-types" role="radiogroup" aria-label="Feedback type">' +
      '<label><input type="radio" name="sbFeedbackType" value="Report a problem" checked> Report a problem</label>' +
      '<label><input type="radio" name="sbFeedbackType" value="Suggest an improvement"> Suggest an improvement</label>' +
      '</div>' +
      '<textarea id="sbFeedbackMessage" required placeholder="What happened, or what would help?"></textarea>' +
      '<label class="sb-feedback-file">Screenshot <span>optional</span>' +
      '<input id="sbFeedbackFile" type="file" accept="image/*"></label>' +
      '<label class="sb-feedback-check"><input id="sbFeedbackData" type="checkbox"> Include the current analysis data</label>' +
      '<p class="sb-feedback-note">Worksheet values are included only if you check this.</p>' +
      '<input id="sbFeedbackEmail" type="email" autocomplete="email" placeholder="If you’d like a reply">' +
      '<div class="sb-feedback-actions">' +
      '<button type="button" id="sbFeedbackCancel">Not now</button>' +
      '<button type="submit" id="sbFeedbackSend">Send feedback</button>' +
      '</div>' +
      '<p class="sb-feedback-status" id="sbFeedbackStatus" role="status"></p>' +
      '</form>' +
      '<div id="sbFeedbackThanks" class="sb-feedback-thanks" hidden>' +
      '<p>Thank you—your feedback was sent.</p>' +
      '<div class="sb-feedback-actions"><button type="button" id="sbFeedbackClose">Close</button></div>' +
      '</div></div>';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) this.closeModuleFeedback();
    });
    document.getElementById('sbFeedbackCancel').addEventListener('click', () => this.closeModuleFeedback());
    document.getElementById('sbFeedbackClose').addEventListener('click', () => this.closeModuleFeedback());
    document.getElementById('sbFeedbackForm').addEventListener('submit', (event) => this.submitModuleFeedback(event));
    if (!this._feedbackEscapeBound) {
      this._feedbackEscapeBound = true;
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') this.closeModuleFeedback();
      });
    }
    return overlay;
  },

  openModuleFeedback() {
    const overlay = this._ensureModuleFeedback();
    const form = document.getElementById('sbFeedbackForm');
    const thanks = document.getElementById('sbFeedbackThanks');
    const status = document.getElementById('sbFeedbackStatus');
    const context = document.getElementById('sbFeedbackContext');
    if (form) form.hidden = false;
    if (thanks) thanks.hidden = true;
    if (status) status.textContent = '';
    const view = typeof this._aiViewLabel === 'function'
      ? this._aiViewLabel(this.currentView)
      : String(this.currentView || 'Current view');
    if (context) {
      context.textContent = this._getModuleDisplayName() + ' · ' + view + ' · version ' + this.feedbackAppVersion;
    }
    overlay.hidden = false;
    const message = document.getElementById('sbFeedbackMessage');
    if (message) message.focus();
  },

  closeModuleFeedback() {
    const overlay = document.getElementById('sbFeedbackOverlay');
    if (overlay) overlay.hidden = true;
  },

  _feedbackAnalysisData() {
    const actions = this._pendingActions || {};
    if (typeof actions.getData !== 'function') return 'Analysis data: requested, but this view has no data export.';
    try {
      let text = '';
      try { text = JSON.stringify(actions.getData()); } catch (e) { text = String(actions.getData()); }
      if (!text) return 'Analysis data: requested, but none was available.';
      if (text.length > 12000) text = text.slice(0, 12000) + '\n[truncated]';
      return 'Analysis data:\n' + text;
    } catch (e) {
      return 'Analysis data: requested, but it could not be read.';
    }
  },

  submitModuleFeedback(event) {
    if (event && event.preventDefault) event.preventDefault();
    const status = document.getElementById('sbFeedbackStatus');
    const send = document.getElementById('sbFeedbackSend');
    const messageEl = document.getElementById('sbFeedbackMessage');
    const emailEl = document.getElementById('sbFeedbackEmail');
    const fileEl = document.getElementById('sbFeedbackFile');
    const dataEl = document.getElementById('sbFeedbackData');
    const typeEl = document.querySelector('input[name="sbFeedbackType"]:checked');
    const message = String(messageEl && messageEl.value || '').trim();
    const email = String(emailEl && emailEl.value || '').trim();
    const kind = String(typeEl && typeEl.value || 'Report a problem');
    const file = fileEl && fileEl.files && fileEl.files[0];
    if (!message) {
      if (status) status.textContent = 'Enter your feedback.';
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (status) status.textContent = 'That email does not look valid. You can leave it blank.';
      return;
    }
    if (file && file.size > 4 * 1024 * 1024) {
      if (status) status.textContent = 'Choose a screenshot smaller than 4 MB.';
      return;
    }
    const view = typeof this._aiViewLabel === 'function'
      ? this._aiViewLabel(this.currentView)
      : String(this.currentView || 'Current view');
    const moduleName = this._getModuleDisplayName();
    const text = [
      'Type: ' + kind,
      'Module: ' + moduleName,
      'View: ' + view,
      'Version: ' + this.feedbackAppVersion,
      '',
      message,
      '',
      email ? 'From: ' + email : 'From: (no email given)',
      '',
      dataEl && dataEl.checked ? this._feedbackAnalysisData() : 'Analysis data: not included',
      file ? 'Screenshot: ' + file.name : 'Screenshot: none'
    ].join('\n');
    if (status) status.textContent = 'Sending…';
    if (send) send.disabled = true;
    const finish = (ok, notice) => {
      if (send) send.disabled = false;
      if (ok) {
        const form = document.getElementById('sbFeedbackForm');
        const thanks = document.getElementById('sbFeedbackThanks');
        if (form) form.hidden = true;
        if (thanks) thanks.hidden = false;
        if (messageEl) messageEl.value = '';
        if (emailEl) emailEl.value = '';
        if (fileEl) fileEl.value = '';
        if (dataEl) dataEl.checked = false;
        return;
      }
      if (status) status.textContent = notice || 'Feedback could not be sent. Please try again.';
    };
    fetch('https://statistico-license.statistico-interactive.workers.dev/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ action: 'feedback', message: text, email: email })
    })
      .then((res) => res.json())
      .then((workerBody) => finish(!!(workerBody && workerBody.ok === true)))
      .catch(() => finish(false));
  },

  PREVIEW_TEMPLATES: {
    night: {
      id: 'night', name: 'Night ink', desc: 'Default dark canvas',
      light: false, wrapBg: '#242C37', pngBg: '#242C37', chartBg: '#242C37',
      textureKind: 'none', cssTexture: 'none', texSize: '24px 24px', texOpacity: '0',
      axis: '#94a3b8', grid: 'rgba(148,163,184,.15)', grid3d: 'rgba(186,198,214,.38)',
      minorGrid: 'rgba(148,163,184,.18)', line: '#334155',
      legend: '#f8fafc', legendTitle: '#e2e8f0', legendHidden: '#64748b', label: '#e2e8f0',
      tooltipBg: 'rgba(15,23,42,.95)', tooltipBorder: '#334155', tooltipText: '#e2e8f0',
      cut: 'rgba(251,191,36,.8)', cutLabel: '#fbbf24',
      shades: { NW: 'rgba(56,189,248,0.07)', NE: 'rgba(52,211,153,0.07)', SW: 'rgba(148,163,184,0.05)', SE: 'rgba(251,191,36,0.06)' },
      qFill: 'rgba(15,23,42,.7)', qFillEmpty: 'rgba(15,23,42,.42)', qStroke: 'rgba(226,232,240,.22)',
      qText: '#f8fafc', qTextEmpty: '#e2e8f0', qOutline: '2px rgba(12,22,36,.9)',
      frameBottom: 'rgba(148,163,184,.35)', frameWall: 'rgba(148,163,184,.22)',
      markerLine: 'rgba(255,255,255,.28)',       swatch: '#242C37'
    },
    hcLight: {
      id: 'hcLight', name: 'Highcharts light', desc: 'Official Highcharts light canvas',
      light: true, wrapBg: '#ffffff', pngBg: '#ffffff', chartBg: '#ffffff',
      textureKind: 'none', cssTexture: 'none', texSize: '24px 24px', texOpacity: '0',
      axis: '#2C3E50', grid: '#D8E0E8', grid3d: '#C5D0DC',
      minorGrid: '#f2f2f2', line: '#cccccc',
      legend: '#333333', legendTitle: '#000000', legendHidden: '#999999', label: '#333333',
      tooltipBg: '#f7f7f7', tooltipBorder: '#cccccc', tooltipText: '#333333',
      cut: 'rgba(0,34,255,.75)', cutLabel: '#0022ff',
      shades: { NW: 'rgba(44,175,254,0.08)', NE: 'rgba(0,226,114,0.08)', SW: 'rgba(51,78,255,0.06)', SE: 'rgba(254,106,53,0.08)' },
      qFill: 'rgba(247,247,247,.92)', qFillEmpty: 'rgba(255,255,255,.7)', qStroke: 'rgba(230,230,230,.9)',
      qText: '#333333', qTextEmpty: '#666666', qOutline: '2px rgba(255,255,255,.9)',
      frameBottom: 'rgba(204,204,204,.5)', frameWall: 'rgba(230,230,230,.6)',
      markerLine: 'rgba(51,51,51,.28)', swatch: '#ffffff'
    },
    paper: {
      id: 'paper', name: 'Paper light', desc: 'Warm off-white sheet',
      light: true, wrapBg: '#f6f1e7', pngBg: '#f6f1e7', chartBg: 'transparent',
      textureKind: 'paper',
      cssTexture: 'repeating-linear-gradient(0deg, rgba(120,90,50,.07) 0 1px, transparent 1px 22px), repeating-linear-gradient(90deg, rgba(120,90,50,.05) 0 1px, transparent 1px 22px)',
      texSize: '22px 22px', texOpacity: '1',
      axis: '#57534e', grid: 'rgba(120,113,108,.2)', grid3d: 'rgba(120,113,108,.28)',
      minorGrid: 'rgba(120,113,108,.12)', line: '#a8a29e',
      legend: '#1c1917', legendTitle: '#44403c', legendHidden: '#a8a29e', label: '#1c1917',
      tooltipBg: 'rgba(255,252,247,.96)', tooltipBorder: '#d6d3d1', tooltipText: '#1c1917',
      cut: 'rgba(180,83,9,.85)', cutLabel: '#b45309',
      shades: { NW: 'rgba(14,165,233,0.1)', NE: 'rgba(16,185,129,0.1)', SW: 'rgba(120,113,108,0.08)', SE: 'rgba(245,158,11,0.1)' },
      qFill: 'rgba(255,252,247,.86)', qFillEmpty: 'rgba(255,252,247,.55)', qStroke: 'rgba(120,113,108,.35)',
      qText: '#1c1917', qTextEmpty: '#57534e', qOutline: '2px rgba(255,255,255,.9)',
      frameBottom: 'rgba(120,113,108,.35)', frameWall: 'rgba(120,113,108,.22)',
      markerLine: 'rgba(28,25,23,.28)', swatch: '#f6f1e7'
    },
    slate: {
      id: 'slate', name: 'Slate dots', desc: 'Cool dotted slate',
      light: false, wrapBg: '#1e293b', pngBg: '#1e293b', chartBg: 'transparent',
      textureKind: 'dots',
      cssTexture: 'radial-gradient(rgba(148,163,184,.32) 1px, transparent 1.6px)',
      texSize: '14px 14px', texOpacity: '1',
      axis: '#cbd5e1', grid: 'rgba(148,163,184,.18)', grid3d: 'rgba(186,198,214,.4)',
      minorGrid: 'rgba(148,163,184,.16)', line: '#475569',
      legend: '#f8fafc', legendTitle: '#e2e8f0', legendHidden: '#64748b', label: '#e2e8f0',
      tooltipBg: 'rgba(15,23,42,.95)', tooltipBorder: '#475569', tooltipText: '#e2e8f0',
      cut: 'rgba(251,191,36,.85)', cutLabel: '#fbbf24',
      shades: { NW: 'rgba(56,189,248,0.09)', NE: 'rgba(52,211,153,0.09)', SW: 'rgba(148,163,184,0.07)', SE: 'rgba(251,191,36,0.08)' },
      qFill: 'rgba(15,23,42,.72)', qFillEmpty: 'rgba(15,23,42,.45)', qStroke: 'rgba(226,232,240,.22)',
      qText: '#f8fafc', qTextEmpty: '#e2e8f0', qOutline: '2px rgba(15,23,42,.9)',
      frameBottom: 'rgba(148,163,184,.4)', frameWall: 'rgba(148,163,184,.25)',
      markerLine: 'rgba(255,255,255,.3)', swatch: '#1e293b'
    },
    parchment: {
      id: 'parchment', name: 'Parchment', desc: 'Aged paper texture',
      light: true, wrapBg: '#ead9b2', pngBg: '#ead9b2', chartBg: 'transparent',
      textureKind: 'linen',
      cssTexture: 'repeating-linear-gradient(115deg, rgba(146,107,56,.16) 0 2px, transparent 2px 8px), repeating-linear-gradient(0deg, rgba(120,80,30,.08) 0 1px, transparent 1px 16px)',
      texSize: '16px 16px', texOpacity: '1',
      axis: '#5c4030', grid: 'rgba(120,80,30,.22)', grid3d: 'rgba(120,80,30,.3)',
      minorGrid: 'rgba(120,80,30,.12)', line: '#b08968',
      legend: '#3b2416', legendTitle: '#5c4030', legendHidden: '#a07858', label: '#3b2416',
      tooltipBg: 'rgba(255,248,230,.96)', tooltipBorder: '#c4a574', tooltipText: '#3b2416',
      cut: 'rgba(146,64,14,.9)', cutLabel: '#9a3412',
      shades: { NW: 'rgba(14,116,144,0.1)', NE: 'rgba(21,128,61,0.1)', SW: 'rgba(120,80,30,0.08)', SE: 'rgba(180,83,9,0.12)' },
      qFill: 'rgba(255,248,230,.84)', qFillEmpty: 'rgba(255,248,230,.5)', qStroke: 'rgba(146,107,56,.4)',
      qText: '#3b2416', qTextEmpty: '#5c4030', qOutline: '2px rgba(255,248,230,.9)',
      frameBottom: 'rgba(146,107,56,.4)', frameWall: 'rgba(146,107,56,.25)',
      markerLine: 'rgba(59,36,22,.3)', swatch: '#ead9b2'
    },
    carbon: {
      id: 'carbon', name: 'Carbon', desc: 'Diagonal carbon weave',
      light: false, wrapBg: '#0b1220', pngBg: '#0b1220', chartBg: 'transparent',
      textureKind: 'carbon',
      cssTexture: 'repeating-linear-gradient(135deg, rgba(255,255,255,.045) 0 2px, transparent 2px 7px), repeating-linear-gradient(45deg, rgba(0,0,0,.28) 0 3px, transparent 3px 8px)',
      texSize: '10px 10px', texOpacity: '1',
      axis: '#94a3b8', grid: 'rgba(148,163,184,.14)', grid3d: 'rgba(186,198,214,.36)',
      minorGrid: 'rgba(148,163,184,.14)', line: '#334155',
      legend: '#f8fafc', legendTitle: '#e2e8f0', legendHidden: '#64748b', label: '#e2e8f0',
      tooltipBg: 'rgba(8,12,22,.96)', tooltipBorder: '#334155', tooltipText: '#e2e8f0',
      cut: 'rgba(251,191,36,.8)', cutLabel: '#fbbf24',
      shades: { NW: 'rgba(56,189,248,0.08)', NE: 'rgba(52,211,153,0.08)', SW: 'rgba(148,163,184,0.06)', SE: 'rgba(251,191,36,0.07)' },
      qFill: 'rgba(8,12,22,.78)', qFillEmpty: 'rgba(8,12,22,.48)', qStroke: 'rgba(226,232,240,.2)',
      qText: '#f8fafc', qTextEmpty: '#e2e8f0', qOutline: '2px rgba(8,12,22,.95)',
      frameBottom: 'rgba(148,163,184,.38)', frameWall: 'rgba(148,163,184,.22)',
      markerLine: 'rgba(255,255,255,.28)', swatch: '#0b1220'
    },
    board: {
      id: 'board', name: 'Presentation', desc: 'Clean white for slides',
      light: true, wrapBg: '#ffffff', pngBg: '#ffffff', chartBg: 'transparent',
      textureKind: 'none', cssTexture: 'none', texSize: '24px 24px', texOpacity: '0',
      axis: '#475569', grid: 'rgba(148,163,184,.28)', grid3d: 'rgba(100,116,139,.32)',
      minorGrid: 'rgba(148,163,184,.16)', line: '#cbd5e1',
      legend: '#0f172a', legendTitle: '#334155', legendHidden: '#94a3b8', label: '#0f172a',
      tooltipBg: 'rgba(255,255,255,.97)', tooltipBorder: '#cbd5e1', tooltipText: '#0f172a',
      cut: 'rgba(217,119,6,.9)', cutLabel: '#b45309',
      shades: { NW: 'rgba(14,165,233,0.08)', NE: 'rgba(16,185,129,0.08)', SW: 'rgba(148,163,184,0.07)', SE: 'rgba(245,158,11,0.09)' },
      qFill: 'rgba(248,250,252,.9)', qFillEmpty: 'rgba(248,250,252,.6)', qStroke: 'rgba(148,163,184,.4)',
      qText: '#0f172a', qTextEmpty: '#475569', qOutline: '2px rgba(255,255,255,.95)',
      frameBottom: 'rgba(148,163,184,.4)', frameWall: 'rgba(148,163,184,.25)',
      markerLine: 'rgba(15,23,42,.28)', swatch: '#ffffff'
    },
    navy: {
      id: 'navy', name: 'Navy grid', desc: 'Blueprint grid on navy',
      light: false, wrapBg: '#071526', pngBg: '#071526', chartBg: 'transparent',
      textureKind: 'grid',
      cssTexture: 'linear-gradient(rgba(56,189,248,.13) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,.13) 1px, transparent 1px)',
      texSize: '28px 28px', texOpacity: '1',
      axis: '#7dd3fc', grid: 'rgba(56,189,248,.16)', grid3d: 'rgba(125,211,252,.32)',
      minorGrid: 'rgba(56,189,248,.1)', line: '#1e3a5f',
      legend: '#e0f2fe', legendTitle: '#bae6fd', legendHidden: '#64748b', label: '#e0f2fe',
      tooltipBg: 'rgba(7,21,38,.96)', tooltipBorder: '#1e3a5f', tooltipText: '#e0f2fe',
      cut: 'rgba(251,191,36,.85)', cutLabel: '#fde68a',
      shades: { NW: 'rgba(56,189,248,0.1)', NE: 'rgba(52,211,153,0.09)', SW: 'rgba(30,58,95,0.18)', SE: 'rgba(251,191,36,0.08)' },
      qFill: 'rgba(7,21,38,.78)', qFillEmpty: 'rgba(7,21,38,.48)', qStroke: 'rgba(125,211,252,.25)',
      qText: '#e0f2fe', qTextEmpty: '#bae6fd', qOutline: '2px rgba(7,21,38,.95)',
      frameBottom: 'rgba(56,189,248,.28)', frameWall: 'rgba(56,189,248,.16)',
      markerLine: 'rgba(186,230,253,.35)', swatch: '#071526'
    },
    sage: {
      id: 'sage', name: 'Sage linen', desc: 'Soft green linen weave',
      light: true, wrapBg: '#e7eee6', pngBg: '#e7eee6', chartBg: 'transparent',
      textureKind: 'linen',
      cssTexture: 'repeating-linear-gradient(90deg, rgba(64,92,64,.09) 0 1px, transparent 1px 15px), repeating-linear-gradient(0deg, rgba(64,92,64,.06) 0 1px, transparent 1px 15px)',
      texSize: '15px 15px', texOpacity: '1',
      axis: '#3f4f3f', grid: 'rgba(64,92,64,.18)', grid3d: 'rgba(64,92,64,.26)',
      minorGrid: 'rgba(64,92,64,.1)', line: '#93a393',
      legend: '#1f2a1f', legendTitle: '#3f4f3f', legendHidden: '#8aa08a', label: '#1f2a1f',
      tooltipBg: 'rgba(247,252,246,.96)', tooltipBorder: '#b7c6b7', tooltipText: '#1f2a1f',
      cut: 'rgba(146,64,14,.88)', cutLabel: '#9a3412',
      shades: { NW: 'rgba(14,116,144,0.1)', NE: 'rgba(21,128,61,0.12)', SW: 'rgba(64,92,64,0.08)', SE: 'rgba(180,83,9,0.1)' },
      qFill: 'rgba(247,252,246,.86)', qFillEmpty: 'rgba(247,252,246,.55)', qStroke: 'rgba(64,92,64,.3)',
      qText: '#1f2a1f', qTextEmpty: '#3f4f3f', qOutline: '2px rgba(247,252,246,.95)',
      frameBottom: 'rgba(64,92,64,.35)', frameWall: 'rgba(64,92,64,.22)',
      markerLine: 'rgba(31,42,31,.28)', swatch: '#e7eee6'
    }
  },

  getPreviewTemplate(id) {
    const key = id || this.previewTemplateId || 'night';
    return this.PREVIEW_TEMPLATES[key] || this.PREVIEW_TEMPLATES.night;
  },

  _readStoredPreviewTemplateId() {
    try {
      const id = localStorage.getItem(this.PREVIEW_TPL_STORAGE_KEY);
      if (id && this.PREVIEW_TEMPLATES[id]) return id;
    } catch (e) {}
    return this.previewTemplateId || 'night';
  },

  _syncChartSkinToTheme(theme) {
    const resolved = theme || this.getTheme();
    const id = resolved === 'light' ? 'hcLight' : 'night';
    if (window.Highcharts) {
      try {
        Highcharts.setOptions({
          chart: {
            backgroundColor: resolved === 'light' ? '#ffffff' : '#242C37',
            style: { fontFamily: this.HC_FONT_FAMILY, fontSize: '1rem' }
          },
          xAxis: {
            labels: { style: { color: resolved === 'light' ? '#2C3E50' : '#94a3b8', textOutline: 'none' } },
            title: { style: { color: resolved === 'light' ? '#2C3E50' : '#94a3b8' } },
            gridLineColor: resolved === 'light' ? '#D8E0E8' : 'rgba(148,163,184,.15)',
            lineColor: resolved === 'light' ? '#C5D0DC' : 'rgba(148,163,184,.35)',
            tickColor: resolved === 'light' ? '#C5D0DC' : 'rgba(148,163,184,.35)'
          },
          yAxis: {
            labels: { style: { color: resolved === 'light' ? '#2C3E50' : '#94a3b8', textOutline: 'none' } },
            title: { style: { color: resolved === 'light' ? '#2C3E50' : '#94a3b8' } },
            gridLineColor: resolved === 'light' ? '#D8E0E8' : 'rgba(148,163,184,.15)'
          }
        });
      } catch (e) {}
    }
    this.applyPreviewTemplate(id, { silent: true, skipStore: true });
  },

  _restorePreviewTemplate() {
    this._syncChartSkinToTheme(this.getTheme());
  },

  applyPreviewTemplate(id, opts) {
    const tpl = this.getPreviewTemplate(id);
    this.previewTemplateId = tpl.id;
    if (!(opts && opts.skipStore)) {
      try { localStorage.setItem(this.PREVIEW_TPL_STORAGE_KEY, tpl.id); } catch (e) {}
    }
    const root = document.documentElement;
    const previewVars = [
      '--preview-bg', '--preview-tex', '--preview-tex-size', '--preview-tex-opacity',
      '--preview-axis', '--preview-grid', '--preview-legend', '--preview-label', '--preview-ink'
    ];
    if (tpl.id === 'night' || tpl.id === 'hcLight') {
      root.removeAttribute('data-preview-tpl');
      root.classList.remove('preview-tpl-light');
      previewVars.forEach((prop) => root.style.removeProperty(prop));
    } else {
      root.setAttribute('data-preview-tpl', tpl.id);
      root.style.setProperty('--preview-bg', tpl.wrapBg);
      root.style.setProperty('--preview-tex', tpl.cssTexture === 'none' ? 'none' : tpl.cssTexture);
      root.style.setProperty('--preview-tex-size', tpl.texSize || '24px 24px');
      root.style.setProperty('--preview-tex-opacity', tpl.texOpacity == null ? '1' : String(tpl.texOpacity));
      root.style.setProperty('--preview-axis', tpl.axis);
      root.style.setProperty('--preview-grid', tpl.grid);
      root.style.setProperty('--preview-legend', tpl.legend);
      root.style.setProperty('--preview-label', tpl.label || tpl.legend);
      root.style.setProperty('--preview-ink', tpl.light ? '#1c1917' : '#e2e8f0');
      root.classList.toggle('preview-tpl-light', !!tpl.light);
      this._stampPreviewCanvases();
    }
    this._installPreviewChartHook();
    if (!(opts && opts.skipCharts)) {
      this._restyleHighchartsForPreview(tpl);
      this._restylePlotlyForPreview(tpl);
    }
    if (!(opts && opts.silent)) {
      try {
        window.dispatchEvent(new CustomEvent('statistico:preview-template', { detail: { id: tpl.id, template: tpl } }));
      } catch (e) {}
    }
    const grid = document.getElementById('stTplGrid');
    if (grid) {
      grid.querySelectorAll('.st-tpl-card').forEach((card) => {
        card.classList.toggle('is-active', card.getAttribute('data-tpl') === tpl.id);
      });
    }
    if (tpl.id !== 'night' && tpl.id !== 'hcLight') {
      requestAnimationFrame(() => this._stampPreviewCanvases());
      setTimeout(() => {
        this._stampPreviewCanvases();
        if (!(opts && opts.skipCharts)) {
          this._restyleHighchartsForPreview(tpl);
          this._restylePlotlyForPreview(tpl);
        }
      }, 280);
    }
    return tpl;
  },

  _stampPreviewCanvases() {
    const skipSel = '.sb-nav, .st-tpl-overlay, #header-container, .statistico-shell, .sb-nav-footer';
    const mark = (el) => {
      if (!el || el.nodeType !== 1) return;
      if (el.closest(skipSel)) return;
      el.setAttribute('data-preview-canvas', '');
    };
    document.querySelectorAll('.highcharts-container, .js-plotly-plot, .plotly-graph-div').forEach((el) => {
      mark(el.closest('.hist-card, .chart-wrap, .chart-panel, .panel, .boxplot-wrap, .view-card, .results-container, .card, .wrap, [data-preview-canvas]') || el.parentElement);
    });
    document.querySelectorAll([
      '.results-container',
      '.view-wrap',
      '.view-card',
      '.chart-wrap',
      '.hist-card',
      '.hist-chart',
      '.chart-panel',
      '.boxplot-wrap',
      '.right-col .wrap',
      '.right-col .card',
      '#histogram-panel',
      '#histogram-chart',
      '#groupBoxplotChart'
    ].join(',')).forEach(mark);
  },

  _installPreviewChartHook() {
    if (this._previewHookInstalled) return;
    this._previewHookInstalled = true;
    const self = this;
    const tryHook = () => {
      if (self._hcLoadHooked) return true;
      if (!window.Highcharts || typeof Highcharts.addEvent !== 'function' || !Highcharts.Chart) return false;
      self._hcLoadHooked = true;
      try {
        const light = self.getTheme() === 'light';
        Highcharts.setOptions({
          chart: {
            backgroundColor: light ? '#ffffff' : '#242C37',
            style: {
              fontFamily: self.HC_FONT_FAMILY,
              fontSize: '1rem'
            }
          },
          title: { style: { fontSize: '1.2em' } },
          subtitle: { style: { fontSize: '0.8em' } },
          legend: { itemStyle: { fontSize: '0.8em' } },
          tooltip: { style: { fontSize: '0.8em' } },
          xAxis: {
            labels: { style: { fontSize: '0.8em', color: light ? '#2C3E50' : '#94a3b8', textOutline: 'none' } },
            title: { style: { fontSize: '0.8em', color: light ? '#2C3E50' : '#94a3b8' } }
          },
          yAxis: {
            labels: { style: { fontSize: '0.8em', color: light ? '#2C3E50' : '#94a3b8', textOutline: 'none' } },
            title: { style: { fontSize: '0.8em', color: light ? '#2C3E50' : '#94a3b8' } }
          }
        });
      } catch (e) {}
      Highcharts.addEvent(Highcharts.Chart, 'load', function () {
        const tpl = self.getPreviewTemplate(self.getTheme() === 'light' ? 'hcLight' : 'night');
        if (tpl.id !== 'night') self._stampPreviewCanvases();
        self._applyPreviewToHighchart(this, tpl);
      });
      return true;
    };
    if (!tryHook()) {
      let n = 0;
      const timer = setInterval(() => {
        n += 1;
        if (tryHook() || n > 40) clearInterval(timer);
      }, 200);
    }
  },

  _applyPreviewToHighchart(chart, tpl) {
    if (!chart || typeof chart.update !== 'function') return;
    const isLight = !!(tpl && tpl.light);
    const chartBg = (tpl && tpl.id === 'night')
      ? '#242C37'
      : ((tpl && tpl.chartBg) || (isLight ? '#ffffff' : '#242C37'));
    const axisColor = tpl.axis;
    const axisPatch = (axis) => {
      const userTitle = (axis && axis.userOptions && axis.userOptions.title && axis.userOptions.title.style) || {};
      const userLabels = (axis && axis.userOptions && axis.userOptions.labels && axis.userOptions.labels.style) || {};
      const userAxis = (axis && axis.userOptions) || {};
      const patch = {
        title: {
          style: {
            color: userTitle.color || axisColor,
            fontSize: userTitle.fontSize || '0.8em',
            fontWeight: userTitle.fontWeight
          }
        },
        labels: {
          style: {
            color: userLabels.color || axisColor,
            fontSize: userLabels.fontSize || '0.8em',
            fontWeight: userLabels.fontWeight,
            textOutline: 'none'
          }
        },
        gridLineColor: userAxis.gridLineColor || tpl.grid,
        minorGridLineColor: tpl.minorGrid,
        lineColor: tpl.line,
        tickColor: tpl.line
      };
      if (userAxis.gridLineWidth != null) patch.gridLineWidth = userAxis.gridLineWidth;
      return patch;
    };
    try {
      chart.update({
        chart: {
          backgroundColor: chartBg,
          plotBackgroundColor: chartBg,
          style: { fontFamily: this.HC_FONT_FAMILY, fontSize: '1rem' }
        },
        title: { style: { color: tpl.legend, fontSize: '1.2em' } },
        subtitle: { style: { color: tpl.axis, fontSize: '0.8em' } },
        legend: {
          itemStyle: { color: tpl.legend, fontSize: '0.8em' },
          itemHoverStyle: { color: isLight ? '#000000' : '#fff' },
          itemHiddenStyle: { color: tpl.legendHidden },
          title: { style: { color: tpl.legendTitle } }
        },
        tooltip: {
          backgroundColor: tpl.tooltipBg,
          borderColor: tpl.tooltipBorder,
          style: { color: tpl.tooltipText, fontSize: '0.8em' }
        },
        xAxis: (chart.xAxis || []).map(axisPatch),
        yAxis: (chart.yAxis || []).map(axisPatch)
      }, true, false, false);
    } catch (e) {}
  },

  _restyleHighchartsForPreview(tpl) {
    const charts = (window.Highcharts && Highcharts.charts) || [];
    charts.forEach((chart) => this._applyPreviewToHighchart(chart, tpl));
  },

  _restylePlotlyForPreview(tpl) {
    if (!window.Plotly || typeof Plotly.relayout !== 'function') return;
    document.querySelectorAll('.js-plotly-plot, .plotly-graph-div').forEach((gd) => {
      try {
        Plotly.relayout(gd, {
          paper_bgcolor: tpl.id === 'night' ? '#242C37' : (tpl.light ? (tpl.chartBg || '#ffffff') : (tpl.chartBg === 'transparent' ? 'rgba(0,0,0,0)' : (tpl.chartBg || '#242C37'))),
          plot_bgcolor: tpl.id === 'night' ? '#242C37' : (tpl.light ? (tpl.chartBg || '#ffffff') : (tpl.chartBg === 'transparent' ? 'rgba(0,0,0,0)' : (tpl.chartBg || '#242C37'))),
          'font.color': tpl.axis,
          'xaxis.tickfont.color': tpl.axis,
          'yaxis.tickfont.color': tpl.axis,
          'xaxis.title.font.color': tpl.axis,
          'yaxis.title.font.color': tpl.axis,
          'xaxis.gridcolor': tpl.grid,
          'yaxis.gridcolor': tpl.grid,
          'xaxis.linecolor': tpl.line,
          'yaxis.linecolor': tpl.line
        });
      } catch (e) {}
    });
  },

  openTemplateLibrary() {
    let overlay = document.getElementById('stTplOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'stTplOverlay';
      overlay.className = 'st-tpl-overlay';
      overlay.innerHTML = `
        <div class="st-tpl-dialog" role="dialog" aria-labelledby="stTplTitle">
          <div class="st-tpl-head">
            <div class="st-tpl-head-copy">
              <i class="fa-solid fa-swatchbook"></i>
              <span id="stTplTitle">Change style</span>
            </div>
            <button type="button" class="st-tpl-close" id="stTplClose" aria-label="Close">&times;</button>
          </div>
          <p class="st-tpl-lead">Skins the live chart preview — colors and textures on the canvas itself, not only the export cover.</p>
          <div class="st-tpl-grid" id="stTplGrid"></div>
        </div>`;
      document.body.appendChild(overlay);
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.classList.remove('is-open');
      });
      overlay.querySelector('#stTplClose').addEventListener('click', () => overlay.classList.remove('is-open'));
    }
    const grid = overlay.querySelector('#stTplGrid');
    const current = this.previewTemplateId || 'night';
    grid.innerHTML = Object.keys(this.PREVIEW_TEMPLATES).map((key) => {
      const t = this.PREVIEW_TEMPLATES[key];
      const tex = t.cssTexture === 'none' ? 'none' : t.cssTexture;
      return `<button type="button" class="st-tpl-card${t.id === current ? ' is-active' : ''}" data-tpl="${t.id}">
        <span class="st-tpl-swatch" style="background-color:${t.swatch};background-image:${tex};background-size:${t.texSize};"></span>
        <span class="st-tpl-name">${t.name}</span>
        <span class="st-tpl-desc">${t.desc}</span>
      </button>`;
    }).join('');
    grid.querySelectorAll('.st-tpl-card').forEach((card) => {
      card.addEventListener('click', () => {
        this.applyPreviewTemplate(card.getAttribute('data-tpl'));
      });
    });
    overlay.classList.add('is-open');
  },

  exportPreviewPng() {
    const charts = ((window.Highcharts && Highcharts.charts) || []).filter(Boolean);
    let chart = null;
    let area = 0;
    charts.forEach((c) => {
      const a = (c.chartWidth || 0) * (c.chartHeight || 0);
      if (a > area) { area = a; chart = c; }
    });
    if (!chart || typeof chart.getSVG !== 'function') {
      alert('No chart is available to save as PNG yet.');
      return;
    }
    this._rasterizeHighchartsPng(chart);
  },

  _rasterizeHighchartsPng(chart) {
    const tpl = this.getPreviewTemplate();
    const w = Math.max(320, chart.chartWidth || 800);
    const h = Math.max(240, chart.chartHeight || 500);
    let svg = chart.getSVG({
      chart: { width: w, height: h, backgroundColor: (tpl.chartBg && tpl.chartBg !== 'transparent') ? tpl.chartBg : (tpl.light ? '#ffffff' : 'transparent') }
    });
    if (svg.indexOf('xmlns') === -1) {
      svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    const scale = 2;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext('2d');
      this._paintPreviewTexture(ctx, canvas.width, canvas.height, tpl, scale);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const title = (document.getElementById('chartTitle') || {}).textContent || this.currentView || 'chart';
      const ts = new Date().toISOString().replace(/[:.TZ]/g, '').replace(/-/g, '').slice(0, 14);
      const safe = String(title).replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'chart';
      const done = (href) => {
        const a = document.createElement('a');
        a.href = href;
        a.download = `${safe}_${ts}.png`;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => a.remove(), 400);
      };
      if (canvas.toBlob) {
        canvas.toBlob((b) => {
          if (!b) { done(canvas.toDataURL('image/png')); return; }
          const pngUrl = URL.createObjectURL(b);
          done(pngUrl);
          setTimeout(() => URL.revokeObjectURL(pngUrl), 1500);
        }, 'image/png');
      } else {
        done(canvas.toDataURL('image/png'));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      alert('Could not export the chart as PNG.');
    };
    img.src = url;
  },

  _paintPreviewTexture(ctx, w, h, tpl, scale) {
    ctx.fillStyle = tpl.pngBg || '#111827';
    ctx.fillRect(0, 0, w, h);
    const kind = tpl.textureKind || 'none';
    if (kind === 'none') return;
    const s = scale || 1;
    if (kind === 'dots') {
      ctx.fillStyle = tpl.light ? 'rgba(80,70,60,.22)' : 'rgba(148,163,184,.32)';
      const step = 14 * s;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          ctx.beginPath();
          ctx.arc(x + 2 * s, y + 2 * s, 1.2 * s, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return;
    }
    if (kind === 'grid') {
      ctx.strokeStyle = 'rgba(56,189,248,.18)';
      ctx.lineWidth = Math.max(1, s * 0.7);
      const step = 28 * s;
      ctx.beginPath();
      for (let x = 0; x <= w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
      for (let y = 0; y <= h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
      ctx.stroke();
      return;
    }
    if (kind === 'paper') {
      ctx.strokeStyle = 'rgba(120,90,50,.1)';
      ctx.lineWidth = 1;
      const step = 22 * s;
      ctx.beginPath();
      for (let y = 0; y <= h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
      for (let x = 0; x <= w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
      ctx.stroke();
      return;
    }
    if (kind === 'linen' || kind === 'carbon') {
      ctx.strokeStyle = tpl.light ? 'rgba(120,80,30,.14)' : 'rgba(255,255,255,.06)';
      ctx.lineWidth = Math.max(1, s);
      const step = (kind === 'carbon' ? 7 : 8) * s;
      ctx.beginPath();
      for (let i = -h; i < w + h; i += step) {
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h, h);
      }
      ctx.stroke();
    }
  },

  _bindSidebarNavigation(nav) {
    if (!nav) return;
    nav.querySelectorAll('.sb-item[onclick*="StatisticoHeader.navigateTo"]').forEach((btn) => {
      if (btn.getAttribute('data-nav-file')) return;
      const raw = btn.getAttribute('onclick') || '';
      const match = raw.match(/navigateTo\(['"]([^'"]+)['"]\)/);
      if (match && match[1]) btn.setAttribute('data-nav-file', match[1]);
    });

    if (document.documentElement.dataset.statisticoNavBound !== '1') {
      document.documentElement.dataset.statisticoNavBound = '1';
      const routeSidebarEvent = (e) => {
        const btn = e.target && e.target.closest ? e.target.closest('.sb-item[data-nav-file]') : null;
        const navBtn = btn || this._sidebarButtonAtPoint(e);
        if (!navBtn) return;
        e.preventDefault();
        e.stopPropagation();
        this.navigateTo(navBtn.getAttribute('data-nav-file'));
      };
      document.addEventListener('pointerdown', routeSidebarEvent, true);
      document.addEventListener('mousedown', routeSidebarEvent, true);
      document.addEventListener('click', routeSidebarEvent, true);
    }

    if (nav.dataset.statisticoNavBound === '1') return;
    nav.dataset.statisticoNavBound = '1';
    nav.addEventListener('click', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('.sb-item[data-nav-file]') : null;
      if (!btn || !nav.contains(btn)) return;
      e.preventDefault();
      e.stopPropagation();
      this.navigateTo(btn.getAttribute('data-nav-file'));
    }, true);
  },

  _sidebarButtonAtPoint(e) {
    if (!e || typeof e.clientX !== 'number' || typeof e.clientY !== 'number') return null;
    const nav = document.getElementById('sidebarNav');
    if (!nav) return null;
    const navRect = nav.getBoundingClientRect();
    if (e.clientX < navRect.left || e.clientX > navRect.right || e.clientY < navRect.top || e.clientY > navRect.bottom) {
      return null;
    }
    const buttons = nav.querySelectorAll('.sb-item[data-nav-file]');
    for (const btn of buttons) {
      const rect = btn.getBoundingClientRect();
      if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
        return btn;
      }
    }
    return null;
  },

  /**
   * Sidebar collapse control was removed; keep the rail expanded.
   */
  toggleSidebar() {
    const nav = document.getElementById('sidebarNav');
    if (nav) nav.classList.remove('collapsed');
  },

  // ── Global AI Interpretation (univariate sidebar) ────────────────────────

  /**
   * Place a lone local AI button in the shared in-view dock.
   */
  _mountLocalAiButton(btn) {
    if (!btn) return;
    btn.type = 'button';
    btn.classList.add('sb-ai-local-btn');
    btn.classList.remove('sb-ai-local-btn--header', 'sb-ai-local-btn--sticky', 'is-floating-free');
    let group = btn.closest ? btn.closest('#sbViewActions') : null;
    if (!group) group = document.getElementById('sbViewActions');
    if (!group) {
      group = document.createElement('div');
      group.id = 'sbViewActions';
      group.className = 'sb-view-actions sb-view-dock';
    }
    if (btn.parentElement !== group) group.appendChild(btn);
    this._placeViewDock(group);
  },

  _wireLocalAiCompactLabel(btn, headerRight) {
    if (!btn) return;
    const apply = () => {
      if (!btn.isConnected) return;
      const host = headerRight || document.querySelector('.header-right');
      const overflow = !!(host && host.scrollWidth > host.clientWidth + 1);
      const narrow = window.innerWidth <= 1400;
      const wasCompact = btn.classList.contains('is-compact');
      const compact = overflow || narrow || (wasCompact && window.innerWidth <= 1480);
      btn.classList.toggle('is-compact', compact);
    };
    requestAnimationFrame(apply);
    if (btn.dataset.compactWired === '1') return;
    btn.dataset.compactWired = '1';
    window.addEventListener('resize', apply);
    if (typeof ResizeObserver === 'function' && headerRight) {
      const ro = new ResizeObserver(apply);
      ro.observe(headerRight);
    }
  },

  /**
   * Legacy floating host used only when no header/results column is available.
   */
  _mountFloatingAiButton(btn) {
    if (!btn) return;
    btn.type = 'button';
    let host = document.getElementById('sbAiFloatHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'sbAiFloatHost';
      host.className = 'sb-ai-float-host';
      document.documentElement.appendChild(host);
    }
    host.appendChild(btn);
    this._wireSbAiFloatDrag(btn);
  },

  _wireSbAiFloatDrag(btn) {
    if (!btn || btn.dataset.floatDragWired === '1') return;
    btn.dataset.floatDragWired = '1';
    const storageKey = 'statistico.sbAiFloatPos.v2';
    if (!btn.title.includes('Drag to reposition')) {
      btn.title = (btn.title ? btn.title + ' — ' : '') + 'Drag to reposition';
    }

    const applySavedPos = (saved) => {
      if (!saved || !Number.isFinite(saved.left) || !Number.isFinite(saved.top)) return;
      const maxLeft = Math.max(8, window.innerWidth - btn.offsetWidth - 8);
      const maxTop = Math.max(8, window.innerHeight - btn.offsetHeight - 8);
      const left = Math.min(Math.max(8, saved.left), maxLeft);
      const top = Math.min(Math.max(8, saved.top), maxTop);
      btn.style.left = left + 'px';
      btn.style.top = top + 'px';
      btn.style.right = 'auto';
      btn.style.bottom = 'auto';
      btn.style.width = 'max-content';
      btn.classList.add('is-floating-free');
    };

    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
      requestAnimationFrame(() => applySavedPos(saved));
    } catch (_e) {}

    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let startLeft = 0;
    let startTop = 0;

    const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      dragging = true;
      moved = false;
      const rect = btn.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      if (!btn.classList.contains('is-floating-free')) {
        btn.style.left = rect.left + 'px';
        btn.style.top = rect.top + 'px';
        btn.style.right = 'auto';
        btn.style.bottom = 'auto';
        btn.style.width = 'max-content';
        btn.classList.add('is-floating-free');
      }
      startLeft = parseFloat(btn.style.left) || rect.left;
      startTop = parseFloat(btn.style.top) || rect.top;
      btn.classList.add('sb-ai-float-btn--dragging');
      try { btn.setPointerCapture(e.pointerId); } catch (_e) {}
    });

    btn.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
      moved = true;
      e.preventDefault();
      btn.style.left = clamp(startLeft + dx, 8, window.innerWidth - btn.offsetWidth - 8) + 'px';
      btn.style.top = clamp(startTop + dy, 8, window.innerHeight - btn.offsetHeight - 8) + 'px';
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      btn.classList.remove('sb-ai-float-btn--dragging');
      try { btn.releasePointerCapture(e.pointerId); } catch (_e) {}
      if (moved) {
        sessionStorage.setItem(storageKey, JSON.stringify({
          left: parseFloat(btn.style.left),
          top: parseFloat(btn.style.top)
        }));
        btn.dataset.suppressClick = '1';
        setTimeout(() => { delete btn.dataset.suppressClick; }, 0);
      }
    };

    btn.addEventListener('pointerup', endDrag);
    btn.addEventListener('pointercancel', endDrag);

    btn.addEventListener('click', (e) => {
      if (btn.dataset.suppressClick) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, true);
  },

  _injectPerViewAiButton() {
    if (!this._supportsInsightGuide()) return;
    this._ensureViewGuideScript(() => this._mountViewActions());
  },

  _mountModuleAboutButton() {
    const legacy = document.getElementById('sbModuleAbout');
    if (legacy) legacy.remove();
    this._mountModuleHelpButton();
  },

  _mountModuleHelpButton() {
    if (this.module === 'segmentation') return;
    const row = document.querySelector('.statistico-header .header-module-name-row');
    if (!row) return;
    let btn = document.getElementById('sbModuleAboutBtn');
    if (btn && !row.contains(btn)) {
      btn.remove();
      btn = null;
    }
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'sbModuleAboutBtn';
      btn.className = 'st-module-help';
      btn.innerHTML = '<span class="st-module-help-glyph" aria-hidden="true">?</span>';
      row.appendChild(btn);
    }
    const moduleName = this.module;
    const label = this._aboutButtonLabel(moduleName);
    const body = 'What this method does, when to use it, and what it cannot show.';
    const hint = 'Click to open the guide.';
    btn.setAttribute('data-module', moduleName);
    btn.setAttribute('aria-label', label);
    btn.setAttribute('aria-expanded', btn.getAttribute('aria-expanded') || 'false');
    btn.setAttribute('aria-controls', 'moduleGuideOverlay');
    btn.removeAttribute('title');
    btn.setAttribute('data-st-tip', label + '. ' + body + ' ' + hint);
    btn.setAttribute('data-st-tip-html',
      '<strong class="st-tt-title">' + this._escapeAiHtml(label) + '</strong>'
      + '<span class="st-tt-body">' + this._escapeAiHtml(body) + '</span>'
      + '<span class="st-tt-hint">' + this._escapeAiHtml(hint) + '</span>');
    this._wireModuleHelpButton(btn, moduleName);
    if (window.StatisticoTooltip && typeof window.StatisticoTooltip.refresh === 'function') {
      window.StatisticoTooltip.refresh(row);
    }
  },

  _wireModuleHelpButton(btn, moduleName) {
    if (!btn || btn.dataset.helpWired === '1') return;
    btn.dataset.helpWired = '1';
    btn.addEventListener('click', () => {
      this._ensureModuleGuideScript(() => {
        const guide = window.StatisticoModuleGuide;
        if (!guide) return;
        if (typeof guide.paintAboutButtons === 'function') guide.paintAboutButtons(btn.parentNode || document);
        if (guide.has(moduleName)) guide.toggle(moduleName);
      });
    });
    this._ensureModuleGuideScript(() => {
      const guide = window.StatisticoModuleGuide;
      if (guide && typeof guide.paintAboutButtons === 'function') {
        guide.paintAboutButtons(btn.parentNode || document);
      }
    });
  },

  _ensureModuleGuideScript(done) {
    const finish = typeof done === 'function' ? done : function () {};
    if (window.StatisticoModuleGuide) {
      finish();
      return;
    }
    if (!this._moduleGuideWaiters) this._moduleGuideWaiters = [];
    this._moduleGuideWaiters.push(finish);
    if (document.getElementById('statistico-module-guide-js')) return;
    const script = document.createElement('script');
    script.id = 'statistico-module-guide-js';
    const headerScript = document.querySelector('script[src*="shared-header.js"]');
    const fromHeader = headerScript && headerScript.src
      ? headerScript.src.replace(/shared-header\.js(\?[^#]*)?/, 'shared/module-guide.js?v=20261231radar1')
      : '';
    script.src = fromHeader || this.resolveDialogUrl('shared/module-guide.js?v=20261231radar1');
    const release = () => {
      const waiters = this._moduleGuideWaiters || [];
      this._moduleGuideWaiters = null;
      waiters.forEach((fn) => { try { fn(); } catch (_e) {} });
    };
    script.onload = release;
    script.onerror = () => {
      script.remove();
      release();
    };
    document.head.appendChild(script);
  },

  _ensureViewGuideScript(done) {
    const finish = typeof done === 'function' ? done : function () {};
    if (window.StatisticoViewGuide) {
      finish();
      return;
    }
    if (!this._viewGuideWaiters) this._viewGuideWaiters = [];
    this._viewGuideWaiters.push(finish);
    if (document.getElementById('statistico-view-guide-js')) return;
    const script = document.createElement('script');
    script.id = 'statistico-view-guide-js';
    const headerScript = document.querySelector('script[src*="shared-header.js"]');
    const fromHeader = headerScript && headerScript.src
      ? headerScript.src.replace(/shared-header\.js(\?[^#]*)?/, 'shared/view-guide.js?v=20261231scg1')
      : '';
    script.src = fromHeader || this.resolveDialogUrl('shared/view-guide.js?v=20261231scg1');
    const release = () => {
      const waiters = this._viewGuideWaiters || [];
      this._viewGuideWaiters = null;
      waiters.forEach((fn) => { try { fn(); } catch (_e) {} });
    };
    script.onload = release;
    script.onerror = () => {
      script.remove();
      release();
    };
    document.head.appendChild(script);
  },

  _mountUnivariateViewActions() {
    this._mountViewActions();
  },

  _mountViewActions() {
    if (document.getElementById('sbViewGuideBtn') && document.getElementById('sbAiFloatBtn')) {
      const group = document.getElementById('sbViewActions');
      if (group) this._placeViewDock(group);
      return;
    }
    const existing = document.getElementById('sbAiFloatBtn');
    if (existing) existing.remove();
    const oldGroup = document.getElementById('sbViewActions');
    if (oldGroup) oldGroup.remove();

    const guide = document.createElement('button');
    guide.id = 'sbViewGuideBtn';
    guide.type = 'button';
    guide.className = 'sb-guide-btn';
    guide.title = this._viewGuideButtonTitle();
    guide.setAttribute('aria-expanded', 'false');
    guide.setAttribute('aria-controls', 'viewGuideOverlay');
    guide.innerHTML = this._viewGuideButtonInnerHtml();
    guide.addEventListener('click', () => {
      this._ensureViewGuideScript(() => {
        if (window.StatisticoViewGuide) window.StatisticoViewGuide.toggle();
      });
    });

    const btn = document.createElement('button');
    btn.id = 'sbAiFloatBtn';
    btn.type = 'button';
    btn.className = 'sb-ai-float-btn sb-ai-local-btn';
    btn.title = this._interpretResultsButtonTitle();
    btn.innerHTML = this._interpretResultsButtonInnerHtml();
    btn.addEventListener('click', () => {
      if (StatisticoHeader.module === 'independent') StatisticoHeader._sbAiIndependentTabInterpret();
      else StatisticoHeader._sbAiPerViewInterpret();
    });

    const group = document.createElement('div');
    group.id = 'sbViewActions';
    group.className = 'sb-view-actions sb-view-dock';
    group.setAttribute('role', 'region');
    group.setAttribute('aria-label', 'Help for this view');
    group.appendChild(guide);
    group.appendChild(btn);
    this._mountViewActionGroup(group);
    this._bindViewGuideSync();
    this._syncViewGuide();
  },

  _bindViewGuideSync() {
    if (document.documentElement.dataset.statisticoGuideSync === '1') return;
    document.documentElement.dataset.statisticoGuideSync = '1';
    document.addEventListener('click', (event) => {
      const hit = event.target && event.target.closest
        ? event.target.closest('.sb-item, .ws-mode-tab, .sb-facet, .sb-cluster-nav')
        : null;
      if (!hit) return;
      setTimeout(() => this._syncViewGuide(), 0);
    });
  },

  _mountViewActionGroup(group) {
    if (!group) return;
    const guide = group.querySelector('#sbViewGuideBtn');
    const interpret = group.querySelector('#sbAiFloatBtn');
    if (guide) guide.classList.remove('sb-guide-btn--header');
    if (interpret) {
      interpret.classList.remove('sb-ai-local-btn--header', 'sb-ai-local-btn--sticky', 'is-floating-free');
    }
    const headerSep = document.querySelector('.header-right > .sb-ai-local-sep');
    if (headerSep) headerSep.remove();
    this._placeViewDock(group);
  },

  /**
   * Put View guide and Interpret results in a column beside the results.
   * Panels stay in the left track and end before the buttons start.
   */
  _placeViewDock(group) {
    if (!group) return;
    group.classList.add('sb-view-dock');
    group.classList.remove('is-inline');
    const col = document.querySelector('.right-col');
    if (!col) {
      this._mountFloatingAiButton(group);
      return;
    }
    const header = col.querySelector(':scope > #header-container');
    let row = col.querySelector(':scope > .right-main-row');
    if (!row) {
      row = document.createElement('div');
      row.className = 'right-main-row';
      const main = document.createElement('div');
      main.className = 'right-main';
      row.appendChild(main);
      if (header) header.insertAdjacentElement('afterend', row);
      else col.insertBefore(row, col.firstChild);
    }
    const main = row.querySelector(':scope > .right-main');
    [...col.children].forEach((el) => {
      if (el === header || el === row || el === group) return;
      if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
      main.appendChild(el);
    });
    if (group.parentElement !== row) row.appendChild(group);
    group.style.top = '';
    group.style.right = '';
    group.style.position = '';
    const sync = () => {
      if (!group.isConnected) return;
      group.style.transformOrigin = 'top right';
      const room = row.clientHeight - 16;
      const needed = group.offsetHeight;
      group.style.transform = '';
      if (room > 80 && needed > room) {
        const scale = Math.max(0.72, Math.min(1, room / needed));
        group.style.transform = 'scale(' + scale.toFixed(3) + ')';
      }
    };
    sync();
    if (group.dataset.dockPlaced === '1') return;
    group.dataset.dockPlaced = '1';
    window.addEventListener('resize', sync);
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(sync);
      ro.observe(row);
    }
  },

  _supportsInsightGuide() {
    if (this.module === 'univariate') return true;
    if (this.module === 'cluster') return true;
    if (this.module === 'meta-analysis') return true;
    if (this.module === 'multivariable') return true;
    if (this.module === 'mixed-model') return true;
    return this._isSharedSidebarModule();
  },

  _getUnivariateViewLabels() {
    return {
      histogram: 'Histogram',
      boxplot: 'Outliers impact',
      'outlier-impact': 'Impact',
      'boxplot-outliers': 'Outliers',
      cdf: 'CDF',
      percentile: 'Percentiles',
      kernel: 'Kernel',
      'by-group': 'By-Group Analysis',
      'by-group-stats': 'Grouped Statistics',
      'by-group-boxplot': 'Grouped Box Plots',
      'by-group-normality': 'Group Normality Analysis',
      'by-group-similarity': 'Similarity Profile™',
      outliers: 'Outliers',
      normality: 'Tests',
      transformations: 'Transformations',
      qqplot: 'PP/QQ',
      confidence: 'Confidence Intervals',
      hypothesis: 'One-Sample Test'
    };
  },

  _getInsightGuideViewKey() {
    const onMultivariable = this.module === 'multivariable' || /\/multivariable\//.test(String(location.pathname || ''));
    if (onMultivariable) {
      let mode = this.currentView;
      if (typeof window.getMvInsightMode === 'function') {
        try { mode = window.getMvInsightMode() || mode; } catch (_e) {}
      }
      if (mode === 'true3d' || mode === 'multivariable-true3d') return 'multivariable-true3d';
      if (mode === 'bubble' || mode === 'multivariable-bubble') return 'multivariable-bubble';
      if (mode === 'radar' || mode === 'multivariable-radar') return 'multivariable-radar';
      if (mode === 'violin' || mode === 'multivariable-violin') return 'multivariable-violin';
      return 'multivariable-quadrant';
    }
    if (this.module === 'univariate' && this.currentView === 'by-group') {
      const tab = globalThis.__byGroupActiveTab || 'stats';
      return `by-group-${tab}`;
    }
    if (this.module === 'univariate' && this.currentView === 'boxplot') {
      return globalThis.__boxplotActiveTab === 'outliers' ? 'boxplot-outliers' : 'boxplot';
    }
    if (this.module === 'correlations' && this.currentView === 'correlation-by-group') {
      const tab = globalThis.__corrByGroupActiveTab || 'table';
      if (tab === 'similarity') return 'correlation-by-group-similarity';
      return 'correlation-by-group';
    }
    if (this.module === 'regression' && this.currentView === 'regression-by-group') {
      const tab = globalThis.__regByGroupActiveTab || 'coefficients';
      if (tab === 'similarity') return 'regression-by-group-similarity';
      return 'regression-by-group';
    }
    if (this.module === 'contingency' && this.currentView === 'contingency-by-group') {
      const tab = globalThis.__contingencyByGroupActiveTab || 'association';
      if (tab === 'table') return 'contingency-by-group-table';
      if (tab === 'chart') return 'contingency-by-group-chart';
      if (tab === 'similarity') return 'contingency-by-group-similarity';
      return 'contingency-by-group';
    }
    if (this.module === 'univariate' || this.module === 'correlations') return this.currentView;
    if (this.module === 'independent') return `independent-${this._getIndependentActiveTab()}`;
    if (this.module === 'meta-analysis') {
      const active = document.querySelector('.sb-item.active[data-tab]');
      if (active) return `meta-${active.getAttribute('data-tab')}`;
      return 'meta-summary';
    }
    if (this.module === 'cluster') {
      // The cluster results dialog navigates via data-nav-key (km-map, hi-profiles, ...).
      const activeNav = document.querySelector('.sb-cluster-nav.active[data-nav-key]');
      if (activeNav) return `cluster-${activeNav.getAttribute('data-nav-key')}`;
    }
    const activeSidebar = document.querySelector('.sb-item.active[data-tab], .sb-item.active[id]');
    const tab = activeSidebar?.dataset?.tab || activeSidebar?.id || this._getIndependentActiveTab();

    if (this.module === 'process-settings') {
      const psView = String(this.currentView || '');
      if (psView === 'ps-overview') {
        const inner = document.querySelector('#view-overview:not([hidden]) .ws-mode-tab.active[data-ps-tab]');
        if (inner && inner.dataset.psTab) return 'process-settings-ps-' + inner.dataset.psTab;
        return 'process-settings-ps-overview';
      }
      if (psView.indexOf('ps-') === 0) return 'process-settings-' + psView;
    }
    // For modules that host an in-page workspace tab bar (regression, etc.),
    // prefer the active inner tab so the Insight Guide can describe the
    // specific chart the user is looking at (e.g. Predictor Effects vs
    // Unique Contribution) instead of the broader sidebar section.
    if (this.module === 'regression') {
      const innerTab = document.querySelector(
        '.tab-content.active .ws-mode-tab.active[data-viz-tab], ' +
        '.tab-content.active .ws-mode-tab.active[data-pred-tab], ' +
        '.tab-content.active .ws-mode-tab.active[data-diag-tab], ' +
        '.tab-content.active .ws-mode-tab.active[data-reg-tab], ' +
        '.tab-content.active .ws-mode-tab.active[data-ix-tab], ' +
        '.tab-content.active .ws-mode-tab.active[data-ancova-tab]'
      );
      const innerKey = innerTab && (
        innerTab.dataset.vizTab ||
        innerTab.dataset.predTab ||
        innerTab.dataset.diagTab ||
        innerTab.dataset.regTab ||
        innerTab.dataset.ixTab ||
        innerTab.dataset.ancovaTab
      );
      if (innerKey) return `regression-${innerKey}`;
    }

    // Logistic results uses a parent-sidebar tab (e.g. model-results) plus an
    // inner sub-view selected by data-sub on workspace tabs. Combine them so
    // the AI prompt is anchored on the actual sub-view (overview, technical,
    // roc-thresholds, calibration, scenario-engine, risk-profiles, etc.).
    if (this.module === 'segmentation') {
      const segTab = globalThis.__segmentationActiveTab
        || (globalThis.__segmentationProduct === 'split' ? 'drivers' : 'overview');
      return `segmentation-${segTab}`;
    }
    if (this.module === 'logistic' && tab) {
      const subBtn = document.querySelector('.ws-mode-tab.active[data-sub]');
      const subSection = document.querySelector('.subview.active[data-parent="' + tab + '"]');
      const sub = subBtn?.dataset?.sub || subSection?.dataset?.sub;
      if (sub) return `logistic-${tab}-${sub}`;
    }

    return `${this.module}-${tab || this.currentView || 'view'}`;
  },

  _getInsightGuideLabel() {
    const key = this._getInsightGuideViewKey();
    const labels = {
      ...this._getUnivariateViewLabels(),
      ...this._correlationViewLabels(),
      ...this._independentViewLabels(),
      ...this._genericModuleViewLabels()
    };
    return labels[key] || labels[this.currentView] || key.replace(/^[^-]+-/, '').replace(/[-_]/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
  },

  _genericModuleViewLabels() {
    return {
      'meta-summary': 'Summary',
      'meta-forest': 'Forest Plot',
      'meta-heterogeneity': 'Heterogeneity',
      'meta-bias': 'Small-study Effects',
      'meta-studies': 'Study Details',
      'contingency-analysis': 'Analysis',
      'contingency-overview': 'Analysis',
      'contingency-table': 'Analysis',
      'contingency-diagnostics': 'Diagnostics & Visualization',
      'contingency-twobytwo': '2×2 Measures',
      'contingency-by-group': 'By-Group Analysis',
      'contingency-by-group-association': 'Association table',
      'contingency-by-group-table': 'Tables by Group',
      'contingency-by-group-chart': 'Charts by Group',
      'contingency-by-group-similarity': 'Similarity Profile™',
      'regression-by-group': 'By-Group Analysis',
      'cap-setup': 'Input & Setup',
      'cap-results': 'Current Capability',
      'cap-reach': 'Reach a Goal',
      'cap-process': 'Process What-If',
      'cap-spec': 'Specification What-If',
      'cap-planner': 'Reach a Goal',
      'cap-by-group': 'By-Group Analysis',
      'gage-setup': 'Input & Setup',
      'gage-overview': 'Overview',
      'gage-diagnostics': 'Diagnostics',
      'gage-anova': 'ANOVA',
      'regression-by-group-coefficients': 'Coefficients',
      'regression-by-group-similarity': 'Similarity Profile™',
      'segmentation-overview': 'Overview',
      'segmentation-groups': 'Group Comparison',
      'segmentation-change': 'Change',
      'segmentation-drivers': 'Split Index™',
      'segmentation-periods': 'Across periods',
      'segmentation-standardized': 'Standardized',
      'dependent-explore': 'Descriptives',
      'dependent-trajectories': 'Trajectories',
      'dependent-assumptions': 'Assumptions',
      'dependent-results': 'Test Results',
      'dependent-posthoc': 'Pairwise Comparisons',
      'dependent-effects': 'Effect Sizes',
      'dependent-power': 'Power Analysis',
      'dependent-report': 'APA Report',
      'dependent-ai-interpretation': 'AI Interpretation',
      'logistic-model-results': 'Model Results',
      'logistic-predictive-performance': 'Model Performance',
      'logistic-probabilities': 'Predict & Explore',
      'logistic-interactions': 'Interactions',
      'logistic-diagnostics': 'Diagnostics',
      'logistic-correlations': 'Correlations',
      'logistic-descriptives': 'Descriptives',
      'logistic-model-results-overview':       'Model Results — Overview',
      'logistic-model-results-technical':      'Model Results — Technical',
      'logistic-predictive-performance-overview':       'Model Performance — Overview',
      'logistic-predictive-performance-roc-thresholds': 'Model Performance — ROC & Thresholds',
      'logistic-predictive-performance-calibration':    'Model Performance — Calibration',
      'logistic-probabilities-overview':       'Predict & Explore — Overview',
      'logistic-probabilities-scenario-engine':'Predict & Explore — Scenario Engine',
      'logistic-probabilities-case-predictions': 'Predict & Explore — Case Predictions',
      'logistic-model-results-coefficients': 'Model Results — Coefficients',
      'logistic-probabilities-risk-profiles':  'Predict & Explore — Risk Profiles',
      'logistic-interactions-workspace':       'Interactions',
      'logistic-interactions-overview':        'Interactions — Overview',
      'logistic-interactions-visualization':   'Interactions — Visualization',
      'logistic-interactions-technical':       'Interactions — Technical',
      'logistic-diagnostics-overview':         'Diagnostics — Overview',
      'logistic-diagnostics-residuals':        'Diagnostics — Residual Plots',
      'logistic-diagnostics-influence':        'Diagnostics — Influence',
      'logistic-power':                        'Power & Sample Size',
      'factor-suitability': 'Suitability',
      'factor-extraction': 'Extraction',
      'factor-rotation': 'Structure and Rotation',
      'factor-interpretation': 'Interpretation',
      'factor-diagnostics': 'Diagnostics',
      'factor-scores': 'Scores',
      'factor-ai': 'AI Summary',
      'factor-viewdata': 'View Data',
      'pca-summary': 'Summary',
      'pca-components': 'Components',
      'pca-interpretation': 'Loadings & Rotation',
      'pca-scores': 'Scores',
      'pca-diagnostics': 'Diagnostics',
      'reliability-overview': 'Overview',
      'reliability-items': 'Item Diagnostics',
      'reliability-matrix': 'Inter-item Matrix',
      'reliability-structure': 'Scale Structure',
      'reliability-by-group': 'By Group',
      'anova-overview': 'Summary',
      'anova-inference': 'Inference',
      'anova-comparisons': 'Pairwise Comparisons',
      'anova-diagnostics': 'Diagnostics',
      'anova-visuals': 'Visuals',
      'anova-report': 'Report',
      'anova-power': 'Power & Sample Size',
      'regression-power': 'Power & Sample Size',
      'mixed-model-power': 'Power & Sample Size',
      'power-sbMeans': 'Means Power',
      'power-sbAnova': 'ANOVA Power',
      'power-sbCorr': 'Correlation Power',
      'power-sbProp': 'Proportion Power',
      'power-sbReg': 'Regression Power',
      'regression-results': 'Regression Results',
      'regression-overview': 'Results Overview',
      'regression-detail': 'Results Detail',
      'regression-diagnostics': 'Diagnostics',
      'regression-residuals': 'Residuals',
      'regression-results-overview': 'Model Results — Overview',
      'regression-results-detail':   'Model Results — Technical',
      'regression-pred-overview':    'Predictions — Overview',
      'regression-pred-scenario':    'Predictions — Scenario Engine',
      'regression-viz-partial':      'Visualization — Predictor Effects',
      'regression-viz-unique':       'Visualization — Adjusted Relationships',
      'regression-transformations':  'Transformations',
      'ps-scatters': 'Predictor Scatters',
      'process-settings-ps-overview': 'Process Results — Overview',
      'process-settings-ps-technical': 'Process Results — Technical',
      'process-settings-ps-scatters': 'Predictor Scatters',
      'capability-results': 'Process Capability',
      'capability-setup': 'Input & Setup',
      'capability-by-group': 'By-Group Analysis',
      'gage-rr-setup': 'Input & Setup',
      'gage-rr-overview': 'Overview',
      'gage-rr-diagnostics': 'Diagnostics',
      'gage-rr-anova': 'ANOVA',
      'regression-diag-overview':    'Diagnostics — Overview',
      'regression-diag-plots':       'Diagnostics — Residual Plots',
      'regression-diag-influence':   'Diagnostics — Influence',
      'regression-ix-summary':       'Interactions',
      'regression-ix-viz':           'Interactions',
      'regression-ix-details':       'Interactions',
      'regression-ancova':             'ANCOVA',
      'regression-ancova-results':     'ANCOVA',
      'regression-ancova-assumptions': 'ANCOVA',
      'regression-ancova-viz':         'ANCOVA',
      'cluster-km-overview':    'Cluster Overview',
      'cluster-km-sizes':       'Cluster Overview',
      'cluster-km-profiles':    'Interactive Cluster Profiles',
      'cluster-km-map':         'Cluster Separation',
      'cluster-km-select':      'Optimal Cluster Selection',
      'cluster-km-diagnostics': 'Model Diagnostics',
      'cluster-km-assign':      'Prediction & Assignment',
      'cluster-hi-overview':    'Hierarchical — Overview',
      'cluster-hi-dendrogram':  'Hierarchical — Dendrogram',
      'cluster-wf-selection':   'Cluster Selection',
      'cluster-wf-profiles':    'Cluster Profiles',
      'cluster-wf-map':         'Diagnostics and Map',
      'cluster-wf-assign':      'Assign and Export',
      'cluster-hi-clusters':    'Hierarchical — Clusters',
      'cluster-hi-profiles':    'Hierarchical — Profiles & Centroids',
      'cluster-hi-map':         'Hierarchical — Separation & Map',
      'multivariable-quadrant': 'Quadrant Chart',
      'multivariable-bubble':   'Bubble Chart',
      'multivariable-true3d':   '3D Scatter',
      'multivariable-radar':    'Radar Chart',
      'multivariable-violin':   'Violin Chart'
    };
  },

  _genericModuleControlsDoc(key) {
    const moduleName = this._getModuleDisplayName();
    const label = this._getInsightGuideLabel();
    const docs = {
      'dependent-explore': 'Review paired or repeated-measures descriptives, missingness, and within-subject patterns before interpreting the test.',
      'dependent-trajectories': 'Inspect individual and group trajectories across timepoints to understand change patterns.',
      'dependent-assumptions': 'Check normality of differences, sphericity or related diagnostics, and the recommended testing route.',
      'dependent-results': 'Read the paired/repeated-measures test statistic, p-value, confidence interval, and decision against alpha.',
      'dependent-posthoc': 'Review pairwise comparisons with correction when the omnibus test is significant.',
      'dependent-effects': 'Use the effect-size panel to distinguish practical magnitude from statistical significance.',
      'dependent-power':
        'Power & sample-size planning for the repeated-measures / paired design. Read the metric cards (Achieved Power at the current number of subjects, required N, observed effect size), pick a target power with the 80/90/95% chips, and follow the power curve to see how power grows with N. '
        + 'For nonparametric routes (e.g. Friedman) the engine converts the rank effect (Kendall\u2019s W) to a planning effect f — an approximation for planning, not an exact nonparametric power. Expand Technicals for the formulas, effect-size conversions, and method notes.',
      'independent-power':
        'Power & sample-size planning for the between-groups comparison. Read Achieved Power at the current group sizes, the required N per group for the 80/90/95% target chips, and the smallest detectable effect (Cohen\u2019s d or f). The power curve shows how power grows as group sizes increase. Expand Technicals for formulas and assumptions.',
      'anova-power':
        'Power & sample-size planning for the ANOVA design. Read Achieved Power for the observed group effect (η² / Cohen\u2019s f), the total N required for the 80/90/95% target chips, and the power curve over sample size. Calculations use the noncentral F distribution. Expand Technicals for formulas and effect-size conversions.',
      'regression-power':
        'Power & sample-size planning for the regression model. Read Achieved Power for the observed model R² (converted to Cohen\u2019s f²), the number of observations required for the 80/90/95% target chips, and the smallest detectable R². The power curve shows power versus sample size given the number of predictors. Expand Technicals for formulas.',
      'mixed-model-power':
        'Power & sample-size planning for a fixed effect in the mixed model. Power is planned primarily in SUBJECTS (clustering units), not total observations: the ICC and measurements-per-subject cards show how repeated measurements are discounted into an effective sample size. Read Achieved Power for the selected fixed effect (partial η² / f²) and the subjects required for the 80/90/95% targets. Expand Technicals for the method.',
      'dependent-report': 'Use the APA report view for publication-ready wording and consistency checks.',
      'dependent-ai-interpretation': 'Get an AI-assisted interpretation of the repeated-measures analysis.',
      'logistic-model-results': 'Review effect directions, odds ratios, confidence intervals, and model significance together.',
      'logistic-predictive-performance': 'Evaluate classification quality, ROC trade-offs, and threshold-dependent performance.',
      'logistic-probabilities': 'Inspect predicted probabilities and risk patterns across observations and scenarios.',
      'logistic-interactions': 'Examine interaction effects on event probability for combined predictor conditions.',
      'logistic-diagnostics': 'Use residual and influence diagnostics to check separation, leverage, and model stability.',
      'logistic-power':
        'Three local tabs. Power & Sample Size is the Hsieh approximation for one binary exposure: overall event probability, exposure prevalence, assumed odds ratio, and alpha. It reports power at the planning N and the N required for the selected target. It does not solve a detectable odds ratio, and it does not cover numeric predictors or interactions — those belong on Simulation. Sample Adequacy is events per estimated parameter, excluding the intercept, and it is not a power calculation. Simulation runs only when the user presses Run simulation. Planning inputs are assumptions, not evidence that the fitted model is reliable.',
      'logistic-correlations': 'Inspect quick correlation-style screening indicators before deeper model interpretation.',
      'power-sbMeans':
        'Standalone power calculator for a two-means comparison (t-test). Switch between Compute Power (given N) and Required N (given target power) in the sidebar, set effect size (Cohen\u2019s d), α, and tails, then read achieved power or required sample size and the power curve.',
      'power-sbAnova':
        'Standalone power calculator for a one-way ANOVA. Switch between Compute Power and Required N modes, set the effect size (Cohen\u2019s f or η²), number of groups, and α, then read achieved power or required total N and the power curve (noncentral F).',
      'power-sbCorr':
        'Standalone power calculator for a correlation test. Set the expected correlation r, α, and tails, then read achieved power at a given N or the N required for target power.',
      'power-sbProp':
        'Standalone power calculator for a proportions comparison. Set the two expected proportions and α, then read achieved power at given group sizes or the N required for target power.',
      'power-sbReg':
        'Standalone power calculator for multiple regression. Set R² (or f²), the number of predictors, and α, then read achieved power at a given N or the N required for target power.',
      'meta-summary':
        'Read the model setup (fixed vs random-effects), effect type, pooled effect with ± and 95% CI bar, and KPI tiles (LCL / point / UCL / z·p / I² / k). The plain-language magnitude, evidence, and consistency judgments are in the computed readings, not printed on the view.',
      'meta-forest':
        'This is a forest plot: each study is a point with a horizontal 95% CI, and the pooled effect is usually marked as a diamond or vertical reference. Describe study-to-study consistency, which studies pull left/right, and how the pooled estimate sits relative to the null (0 or 1 depending on scale). Do not recite Egger statistics here — those belong on Small-study Effects.',
      'meta-heterogeneity':
        'Read Q, df, p for Q, I², k, and τ²/τ with the heterogeneity interpretation. Describe whether between-study variance appears low, moderate, or substantial and stress uncertainty when k is small. Do NOT recommend switching fixed vs random effects solely from a non-significant Q or I² = 0. Do not re-interpret the pooled CI here except as context.',
      'meta-bias':
        'This combines Egger\'s regression test (intercept, SE of intercept, t(df), p, n) with a funnel plot of log-ratio effect vs SE of log effect (for RR/OR), including the pooled log-effect line and Pseudo-95% limits (μ̂ ± 1.96×SE; expected funnel limits, not a CI for the pooled effect). Describe whether points sit inside the funnel and whether Egger suggests small-study effects. Stress that asymmetry is not only publication bias, and with k < 10 results are unstable / limited reliability. Do not re-walk the full pooled-effect narrative from Summary.',
      'meta-studies':
        'Read the study audit table (study, arm n, effect, 95% CI, weight %; optional Technical columns for SE, sampling variance, IV weight). Note the pooled footer row and any sensitivity banner if studies were unchecked. Use Source data for continuous means/SDs. Identify influential or heavily weighted studies — do not restate I² or Egger results.',
      'factor-suitability':
        'Read overall KMO, Bartlett’s chi-square and p, the determinant of R, the correlation heatmap, and the item-level MSA bars. Each item has a checkbox: unchecking it drops that variable and refits the factor solution immediately, so KMO, variance, loadings, and reliability all update. MSA below 0.50 is weak. Improve Factorability still compares removal strategies before a full re-run. Numbers on screen are shown to 2 decimal places. Bartlett p below 0.001 is shown as < 0.001. A very small determinant stays in scientific notation so it does not collapse to 0.00. The suitability judgment is in the computed readings. Quote the figures as shown.',
      'factor-extraction':
        'The scree is a bar chart of PCA eigenvalues. Kept factors are blue; the tail is dim. Drag the dashed orange Keep k cutoff, or click a bar or a row in the eigenvalue table, to change how many factors are retained. Cumulative variance, loadings, and communalities update immediately. The horizontal dashed line is Kaiser’s criterion (λ = 1). The orange dashed curve is Horn’s parallel analysis (95th percentile of random eigenvalues). The method switch (PCA, Principal axis, Maximum likelihood) changes extraction without reopening setup. RMSEA and TLI are shown for principal axis and maximum likelihood, and marked n/a for PCA. Eigenvalues, percents, and fit indices are shown to 2 decimal places. Quote them as shown.',
      'factor-rotation':
        'A segmented switch above the loadings matrix sets the rotation: Unrotated, Varimax (orthogonal), Promax (oblique), or Oblimin (oblique). Changing it re-rotates immediately. When an oblique rotation is on, the Factor correlation matrix (Φ) drawer opens; |r| > 0.30 is highlighted, and the note says whether the factors actually correlate. The loading cutoff slider runs from 0.00 to 0.60 in steps of 0.05 (default 0.40): loadings below it fade, positive loadings at or above it are blue, negative ones are orange, and the primary loading on a row is bold. A Cross-load badge means |loading| > 0.30 on two or more factors, independent of the slider. A Low h² badge means communality below 0.30. A checkbox beside each variable drops or restores that item and refits. Click a factor header to rename it; Enter saves and Escape cancels. Custom names follow through the scree, the score map, the reliability cards, and exported Excel headers. Reliability cards show Cronbach’s α and McDonald’s ω for items whose primary |loading| is at least 0.30. Loadings and coefficients are shown to 2 decimal places. Quote them as shown.',
      'factor-interpretation':
        'This page names the factors and reviews simple structure. Click a factor title to rename it. AI-suggested names are labeled as suggestions and should be checked against the defining items. If a header is no longer the default Factor 1, Factor 2, and so on, that is the analyst’s name — use it, and treat any AI label as an alternative. Cross-loading items and low-communality items are called out. Quoted loadings are to 2 decimal places.',
      'factor-diagnostics':
        'Read RMSR, mean communality, the residual correlation matrix, and — when extraction is principal axis or maximum likelihood — RMSEA and TLI. Residual cells are shown to 2 decimal places. |residual| > 0.10 is outlined. For Promax or Oblimin this matrix uses the LL′ approximation, so a small discrepancy can come from ignoring Φ; the Φ drawer on Structure and Rotation is where the factor correlations are shown. A cluster of large residuals among the same items is a reason to keep one more factor on the scree or to uncheck a noisy item. Quote the fit figures as shown.',
      'factor-scores':
        'The histogram shows the distribution of the selected factor’s scores, or an overlay of two factors. The map plots cases on any pair of factors, with variable loading vectors from the origin and a 95% Hotelling T² ellipse. Points outside the ellipse are marked. Click a point or lasso a region to select cases; those rows are highlighted in the table and in the active Excel worksheet. Refit without selected outliers drops them and refits; Restore brings them back. Export factor scores to Excel writes Regression, Bartlett, or Anderson–Rubin scores into new columns, using the current factor names as headers. The 3D button plots the first three factors when at least three are kept. Scores and tooltips are shown to 2 decimal places. Case numbers are worksheet rows, shown as integers. Quote scores as shown.',
      'factor-ai':
        'The AI summary drafts a write-up from the current solution: factorability, the factors kept on the scree, the rotation in force, defining loadings, reliability, and cautions. Use the analyst’s factor names and the 2-decimal figures on screen. This view does not choose how many factors to keep; that is done by dragging the scree cutoff.',
      'factor-viewdata':
        'The table is the numeric input used for the analysis. Whole-number source values are shown as integers. Other values are shown to 2 decimal places. Use it to confirm the range, not to interpret factors.',
      'pca-summary': 'The headline states how many components were retained and the percent of variance they explain. Cases, variables, and excluded rows are one line. KMO and Bartlett sit on the next line, with the adequacy word beside them. The sentence under the headline names the scree elbow when one was found, and how many eigenvalues meet the Kaiser criterion. A requested count is mentioned only when that is the selection in use. Open Components for the scree and the eigenvalue table.',
      'pca-components': 'Scree and Variance are two charts of the same eigenvalues. Switching them does not change how many components are retained. Scree draws the Kaiser line at eigenvalue 1. Variance adds the cumulative percent on the right axis. The eigenvalue table stays visible. Hover or keyboard focus on a row highlights that component on the chart.',
      'pca-interpretation': 'None shows the unrotated loadings only. Varimax is an orthogonal rotation with no Kaiser normalization: components stay uncorrelated and each variable’s sum of squared loadings is unchanged. Promax is oblique with power 4. Its table is the pattern matrix P. The correlation matrix Φ has ones on the diagonal. Communality h² is the row sum of squared loadings for None and Varimax, and diag(P Φ Pᵀ) for Promax. Unexplained proportion is 1 − h². Side-by-side names both matrices. Scores are not rotated.',
      'pca-scores': 'The plot uses the original component scores. Loading vectors are the unrotated loadings on those same axes, so rotation affects the loading table only. X and Y cannot be the same component. With one retained component there is no two-axis plot. Hover or focus a variable for its full name. Close labels are separated with leader lines.',
      'pca-diagnostics': 'Each case is scored as the sum of squared component scores divided by that component’s eigenvalue. A case is flagged when its statistic is strictly above the 90th percentile of the charted cases. Ties at the cut are not flagged. Previous and Next walk flagged cases in the original case order. A flag invites inspection. It does not drop the case.',
      'anova-overview': 'Review model setup, group structure, alpha, and high-level conclusion.',
      'anova-inference': 'Read omnibus statistics, p-values, degrees of freedom, and variance decomposition.',
      'anova-comparisons': 'Inspect post-hoc contrasts and correction methods to locate group differences.',
      'anova-diagnostics': 'Check residual assumptions, variance homogeneity, and influential patterns.',
      'anova-visuals': 'Use group plots to compare means, spread, intervals, and outliers visually.',
      'anova-report': 'Use report wording to verify the statistical story is coherent and complete.',
      'contingency-by-group':
        'This view examines the same row×column association separately within each grouping level, plus an Overall row for the included levels. χ², p, and Cramér’s V in each row describe that group only. They are not a test of whether the association differs between groups. Evidence is “association detected” vs “not detected” at α = 0.05. The expected-count check flags sparse cells that can make the χ² approximation unreliable in a subgroup even when Overall is acceptable. Strength bars are a descriptive comparison of V (0–1), not a homogeneity test.',
      'contingency-by-group-table':
        'All groups together places the table under a two-level header. Main columns defaults to the grouping variable, with the column variable as sub-columns; Main columns can switch that nesting. Column % is the comparison default because groups and column categories can differ in size. Count, Row %, and adjusted residuals are also available. Pills switch between the combined table, Overall, and a single level. Combined comparison is the default for 2–3 levels, optional with horizontal scrolling for 4–6, and hidden above 6. This remains descriptive — it is not a test that associations differ between groups.',
      'contingency-by-group-chart':
        'Distribution shows one 100% stacked bar panel per grouping level, with identical 0–100% scales. Within a panel, column-variable categories sit side by side and row-variable levels are stacked segments, so you can compare composition across both grouping and treatment. Association pattern shows adjusted-residual heat maps for the same levels on one shared colour scale. Neither chart tests whether associations differ between groups.',
      'contingency-by-group-similarity':
        'Similarity Profile™ compares group association structures (Overall omitted) on pattern (Tucker congruence of aligned adjusted residuals), strength (Cramér’s V ratio), and residual-sign agreement. Scores are 0–100 descriptive similarity, not a homogeneity or interaction test. The layout is an overall-similarity gauge, an overlay of residual or column-% profiles, and a pairwise table with a three-component profile. Click a table row for the profile. 90–100 Very similar, 75–89 Mostly similar, 50–74 Mixed similarity, below 50 Substantially different.',
      'regression-by-group':
        'Compare the same regression specification across grouping levels: coefficient table (β, 95% CI, p), model-consistency strip, residual-normality chips, and per-group R² / RMSE. Overall is the pooled fit; group columns are separate OLS fits. Stability flags sign reversals and coefficient spread. This is not a Chow or interaction test.',
      'regression-by-group-coefficients':
        'Compare the same regression specification across grouping levels: coefficient table (β, 95% CI, p), model-consistency strip, residual-normality chips, and per-group R² / RMSE. Overall is the pooled fit; group columns are separate OLS fits. Stability flags sign reversals and coefficient spread. This is not a Chow or interaction test.',
      'regression-by-group-similarity':
        'Similarity Profile™ compares group coefficient structures (Overall omitted; intercept omitted) on pattern (Tucker congruence of aligned β-vectors), strength (mean |β| ratio), and sign agreement. Scores are 0–100 descriptive similarity, not a Chow, interaction, or coefficient-difference test. Click a pairwise table row for the three-component profile. 90–100 Very similar, 75–89 Mostly similar, 50–74 Mixed similarity, below 50 Substantially different. Terms that do not vary inside a group are skipped.',

      // Regression — workspace sub-views (chart-aware so the AI explanation
      // matches what the user actually sees, not the coefficients table).
      'regression-results-overview':
        'Read the KPI strip and the predictor contribution chart. Contribution is the drop in full-model R², in percentage points, when that predictor is removed from the same analyzed rows. The coefficient table and fitted equation follow. Significance, fit strength, and sample-size judgments are in the computed readings, not printed on the view.',
      'regression-results-detail':
        'Read the coefficients table (estimate, SE, t, p, 95% CI), ANOVA decomposition, and inference details. Use this view to interpret each predictor numerically once the overall model is supported.',
      'regression-pred-overview':
        'Inspect observed-vs-predicted, residual scatter, and overall fit quality (RMSE / MAE / R^2). Use this view to judge how well the model reproduces the sample, not which predictors matter.',
      'regression-pred-scenario':
        'Scenario is the starting prediction view: sliders and inputs produce one fitted value, with an approximate confidence interval for the mean and a wider prediction interval for one new case. Reset to means returns the baseline. Response Surface is the same prediction, not a new model. 2D Slice is the default: one predictor on the horizontal axis, predicted outcome on the vertical axis, and the other predictors held at the values shown. Contour uses color for the predicted outcome across the two predictors. 3D Surface is a turnable view of that grid; height is the predicted outcome, and dragging only changes the angle. The orange marker is the current scenario and shows the predicted value beside it. Slider changes move the marker. Clicking the slice or contour sets the displayed predictor. Changing a held predictor redraws the surface from the existing coefficients and does not refit. Pale bands, a dashed stretch, and gray cells are combinations outside the observed data. If the note says the surface is flat because the model includes no interaction or curvature, the displayed predictors are additive. Do not draw uncertainty bands on the surface, do not treat the approximate intervals as valid at every grid point, and do not make 3D the main prediction. Axis titles use readable labels and units.',
      'regression-viz-partial':
        'Read the selected-predictor strip (β, standardised β, SE, t, p, 95% CI), the coefficient table (click a row to switch predictors), and the partial-effect chart (observed data, adjusted prediction line, 95% confidence band). Global fit metrics (R², RMSE) live on Predictions → Overview — interpret the effect of the chosen predictor here.',
      'regression-viz-unique':
        'Each panel is one predictor. The line under the name is B, SE, and p. The chart is the adjusted relationship: both axes are what remains after the other predictors, and the slope equals that predictor’s coefficient. It does not show a unique percentage of variance. How to read the axes is in the view guide.',
      'regression-transformations':
        'Read the comparison table of every candidate together. Outcome Y reports R² (fitted scale), adjusted R² (fitted scale), CV RMSE and CV MAE in the original outcome units; do not rank transformed-response R² across outcome forms. Predictor X reports R², adjusted R², and CV RMSE. Lower CV RMSE is better. CV error vs Original is the held-out change against the untransformed form. The lowest CV RMSE is exploratory. Original selected is a preview of the current baseline, not an automatic model change. Use this model is what changes the active analysis. Held out uses the five-fold predictions. Fitted uses the training fit. Use the computed transformation payload when it is present.',
      'process-settings-ps-overview':
        'Read the analyzed n, R², adjusted R², and the overall F-test. Predictor contribution is the drop in full-model R², in percentage points, when that predictor is removed from the same analyzed rows. The coefficient table and fitted equation use this fit. The recipe, specifications, and Open Prediction Profiler sit above the results. Significance, fit strength, and sample-size judgments are in the computed readings, not printed on the view.',
      'process-settings-ps-technical':
        'Read the model specification, predictor roles, fitted terms, interactions, and categorical reference levels. Sample accounting lists analyzed and excluded rows. The ANOVA table gives sums of squares, degrees of freedom, mean squares, the F-statistic, and its p-value. The residual standard deviation is the spread of the profiler\u2019s projected output curve.',
      'process-settings-ps-scatters':
        'One predictor is shown at a time, chosen from the radio list. The cards report the rows used by the selected curve, Pearson r for a linear fit or observed-versus-fitted r for another curve, curve R² as the percentage of variation that curve explains, and the full model’s loss of R² when that predictor is removed, labeled in percentage points (pp). The linear Pearson t test is written as p < 0.0001 when it is smaller than 0.0001. Show fit only hides or shows the trend. Chart options changes the window, curve, and X-axis transform without refitting the process model. A categorical predictor shows the observed points and the same specification lines, with no curve.',
      'capability-setup':
        'Choose one numeric measurement and enter the lower and upper specification limits. Leave the target blank to use the midpoint for Cpm. Run analysis opens the capability results. The worksheet is not changed. Do not invent Pp, Ppk, yield, or a planner result on this screen.',
      'capability-results':
        'This is the current process only. Cards show the sample descriptives, observed out of spec, and the actual specification. Pp, Ppk, PPU, and PPL use the overall sample standard deviation (n − 1). Reach a goal opens a separate view. Do not describe a hypothetical curve on this screen.',
      'capability-planner':
        'Reach a capability goal is the planning panel on the capability results. Ppk goal, Reduce variation, Shift mean, and Both are the basic controls. Calculate required change draws one hypothetical proposal on the existing chart. Advanced holds specification exploration, modeled yield, and expected PPM, each with its own calculation. The proposal is not written to the worksheet or the capability results. Close planner restores the ordinary chart.',
      'capability-by-group':
        'Compare Pp and Ppk across the selected grouping column. The status describes whether capability stays in a similar band, varies, or changes which specification limit is binding. Group differences are descriptive and are not a formal test that the groups differ.',
      'regression-diag-overview':
        'Read the assumption verdict strip, the residual histogram with normal overlay, and the high-level test summary. Use this view to decide if the model is trustworthy before interpreting coefficients.',
      'regression-diag-plots':
        'The default residual chart is fitted value on X and raw residual on Y, with a zero line. Observed versus fitted is the companion, with an identity line. A selected point is the same case on the other residual chart, the influence view, and View Data. Selection and chart-mode changes do not refit. For ordinary unweighted regression with one numeric predictor, Residual lines and Error squares start off. Squares use one screen scale so their areas follow the squared residuals, and the total is SSE over every analyzed row. In a crowded sample only the selected square is drawn. Residual versus leverage uses standardized residuals and says so. A perfect fit leaves standardized residuals and Cook\'s distance unavailable, never zero. Multiple regression does not draw one fitted line against one raw predictor. Weighted fits do not draw error squares. Describe the pattern, the linked case, and the square scope. Do not report coefficients.',
      'regression-diag-influence':
        'Leverage describes unusual predictor values. Influence describes how much the fitted model changes when a case is omitted. Do not call a case influential only because leverage is high. Cook\'s distance above 0.5 is the influence flag. Unavailable Cook\'s distance or standardized residual is unavailable, not zero. Compare without this case is a temporary refit: report n, coefficients, and changes in R² and RMSE, and say that each fit uses its own sample. Reset comparison restores the baseline. Selection alone does not exclude the case, and the comparison does not replace the saved analysis. A change in fit does not by itself show better generalization.',
      'regression-ix-summary':
        'Read the headline interaction sentence, the main plot with focal on the x-axis and moderator levels as lines, and the side coefficient and model-comparison stats. Open Technical details for simple slopes, full tables, and coding notes.',
      'regression-ix-viz':
        'Read the headline interaction sentence, the main plot with focal on the x-axis and moderator levels as lines, and the side coefficient and model-comparison stats. Open Technical details for simple slopes, full tables, and coding notes.',
      'regression-ix-details':
        'Read the headline interaction sentence, the main plot with focal on the x-axis and moderator levels as lines, and the side coefficient and model-comparison stats. Open Technical details for simple slopes, full tables, and coding notes.',
      'regression-ancova':
        'Read the KPI strip and factor/covariate labels, then the adjusted-means CI chart and adjusted difference, alongside the group regression chart. Use the assumption strip for slope tests and residual status; open Diagnostics for full residual plots. Technical details holds the formula and slope table.',
      'regression-ancova-results':
        'Read the KPI strip and factor/covariate labels, then the adjusted-means CI chart and adjusted difference, alongside the group regression chart. Use the assumption strip for slope tests and residual status; open Diagnostics for full residual plots. Technical details holds the formula and slope table.',
      'regression-ancova-assumptions':
        'Read the KPI strip and factor/covariate labels, then the adjusted-means CI chart and adjusted difference, alongside the group regression chart. Use the assumption strip for slope tests and residual status; open Diagnostics for full residual plots. Technical details holds the formula and slope table.',
      'regression-ancova-viz':
        'Read the KPI strip and factor/covariate labels, then the adjusted-means CI chart and adjusted difference, alongside the group regression chart. Use the assumption strip for slope tests and residual status; open Diagnostics for full residual plots. Technical details holds the formula and slope table.',

      // Logistic — workspace sub-views (each describes the actual chart/table
      // shown, not a generic "logistic regression" overview).
      'logistic-model-results-overview':
        'Read the three opening cards: observations with the event count and event rate, AUC on the fitted sample, and the likelihood-ratio p-value against an intercept-only model. When a term has been unchecked, read the Model change strip first: original model, current model, and the signed change for AUC, McFadden pseudo-R², and AIC on the same fitted cases. Lower AIC is the better penalized fit. All other results on the page are the current model. Predictor contribution is the drop in McFadden pseudo-R² when that predictor is removed; if the predictor is part of an interaction, that interaction is removed with it. The overview coefficient table shows include, predictor, odds ratio, 95% CI to three decimals, and p. Beta, SE, z, and the term-by-term original-model comparison are on the Coefficients tab. Sensitivity and specificity are on Model Performance. The page does not print a trust score. Use the computed payload, including modelChange when a term was checked or unchecked.',
      'logistic-model-results-technical':
        'Read the coefficient table on the log-odds scale, plus odds ratios with 95% CI, Wald z, p, the model equation, and the omnibus likelihood-ratio, Wald, and score statistics. Use the computed payload. Do not add a trust score or a strongest-predictor ranking.',
      'logistic-model-results-coefficients':
        'This is the Coefficients tab. Read beta, the standard error, z, the odds ratio and its interval, and the p-value, plus the model equation and the omnibus likelihood-ratio, Wald, and score statistics. The overview table is the shorter odds-ratio list. Use the computed payload. Do not add a trust score or a strongest-predictor ranking.',
      'logistic-predictive-performance-overview':
        'Read AUC, sensitivity, specificity, precision, accuracy, F1, the confusion-matrix counts, and the threshold summary. These are the classification numbers at the current cutoff. Do not add a quality label that is not printed on the page.',
      'logistic-predictive-performance-roc-thresholds':
        'The ROC curve is on the left and the classification matrix is on the right. Use Youden threshold or the slider. A case is predicted positive when its probability is at least the cutoff, and that cutoff is the only one on the page. Each matrix cell opens the fitted cases in that cell: case, observed outcome, probability, and predicted class. Threshold trade-offs and Decision costs sit under the curve. Decision cost is false positives times their cost plus false negatives times their cost. Changing a cost does not change probabilities, AUC, or the ROC curve. The costs are an illustration on the fitted sample, not a recommended policy.',
      'logistic-predictive-performance-calibration':
        'A calibration plot bins observations by predicted probability and plots the observed event rate per bin against the predicted rate. The 45-degree dashed line is perfect calibration; systematic deviation above means under-prediction and below means over-prediction. Read curvature, not single points.',
      'logistic-probabilities-overview':
        'Read the distribution of predicted probabilities for the fitted model, optionally split by the observed outcome. Use this view to spot bimodality (good separation), pile-up near 0.5 (poor separation), or extreme probabilities (possible separation issues).',
      'logistic-probabilities-scenario-engine':
        'Move a numeric input. The chart follows that input, with event probability on the vertical axis and the current point labeled. Find target opens a dialog for one numeric predictor and a target probability. Apply writes that input and does not refit. Log-odds contributions converts the linear predictor to odds and then to a probability on two linked charts. Hover reads a value. Click applies it. The scenario uses the fitted model.',
      'logistic-probabilities-case-predictions':
        'Each row is a fitted case, with the predicted probability and the class at the current cutoff. The table may be a preview. Classification, calibration, and the distribution counts use every fitted case. A case opened from the classification matrix is the same case here.',
      'logistic-probabilities-risk-profiles':
        'Compare predicted probabilities across user-defined subgroups or covariate strata. Read whether the absolute risk gap between profiles is clinically meaningful, not only whether the predictor is statistically significant.',
      'logistic-interactions-workspace':
        'Read the finding line, then the interaction plot: predicted event probability with the focal predictor on the x-axis and the moderator as separate lines at −1 SD, the mean, and +1 SD, or one curve per category. Diverging curves indicate moderation. The side cards show the interaction coefficient and the change in McFadden R² when that interaction is removed. Technical details holds the product-term table and log-odds simple slopes. Other predictors are held at their means. Do not invent a joint test when several product terms are shown.',
      'logistic-interactions-overview':
        'Read the finding line, then the interaction plot: predicted event probability with the focal predictor on the x-axis and the moderator as separate lines at −1 SD, the mean, and +1 SD, or one curve per category. Diverging curves indicate moderation. The side cards show the interaction coefficient and the change in McFadden R² when that interaction is removed. Technical details holds the product-term table and log-odds simple slopes. Other predictors are held at their means. Do not invent a joint test when several product terms are shown.',
      'logistic-interactions-visualization':
        'Inspect the interaction plot — predicted probability curves at −1 SD, the mean, and +1 SD of a numeric moderator, or one curve per category, with the focal predictor on the x-axis. Diverging curves indicate stronger moderation; parallel curves indicate weak or no moderation. Read the spread on the probability scale.',
      'logistic-interactions-technical':
        'Read interaction coefficients on the log-odds scale, the Wald p-value, the odds-ratio interval, and the simple slopes. Several product terms are not a joint test of the interaction.',
      'logistic-diagnostics-overview':
        'Read the residual and influence counts in the Checks table, and any computation warning shown above it. Use the computed payload for separation risk, sparse cells, and whether influence was computed. Do not add a trust or readiness rating.',
      'logistic-diagnostics-residuals':
        'Inspect deviance and Pearson residuals, optionally stratified by predicted probability bins. Patterns (curvature, large residuals at the extremes) suggest mis-specification rather than random noise.',
      'logistic-diagnostics-influence':
        'Read Cook\'s distance, leverage, and DFBETAS against the guides on the page. Compare without this case fits a temporary model with that row left out and shows the original and temporary probabilities. Close comparison restores the display. The temporary fit does not replace the model, the exports, or the worksheet.',

      // Cluster (K-means / Hierarchical) — the Separation & Map views get the
      // most elaborate docs because they carry the visual separation story.
      'cluster-km-overview':
        'Read the analysis summary (variables, cases, excluded rows, distance metric, k, standardisation), the Cluster quality panel (convergence, iterations, WCSS, between-cluster SS, explained variance, average silhouette), and the Cluster summary table (size, share, dominant profile per cluster). The structure judgment (silhouette strength, explained variance, and size balance) is in the computed readings, not printed on the view. Use this view to judge whether the solution is trustworthy before exploring the clusters.',
      'cluster-km-sizes':
        'Read the bar chart of cluster sizes with percentage labels and the Assignments table listing which cluster each case belongs to. Use this view to spot degenerate solutions (one giant cluster, or tiny clusters that may be outlier groups) and to trace individual cases back to the worksheet.',
      'cluster-km-profiles':
        'Read the profile line chart (one line per cluster across all variables) together with the centers table below it. The Standardised / Raw means toggle switches BOTH: standardised shows mean z-scores (comparable across variables, colour-coded by sign), raw shows original units (comparable to SPSS Final Cluster Centers). The Original order / By separation toggle reorders variables by discriminatory power — the spread of cluster means — so the variables that most distinguish the clusters come first. Use this view to characterise what each cluster IS — which variables it sits high or low on.',
      'cluster-km-map':
        'This page combines the two separation views. TOP — the cluster map: every case is a dot coloured by its assigned cluster, with larger semi-transparent markers at each cluster center. In PCA (auto) mode the axes are the first two principal components of the analysis matrix (the flattest 2-D view of the full variable space; the axis percentages are each component\u2019s share of total variance — a very dominant PC1 usually means unstandardised variables). In Variables mode any two original variables form the axes in raw units. The Center trails checkbox (PCA view) overlays each center\u2019s dashed walk from its random starting seed to its final position. Drag to zoom; click legend entries to isolate clusters. BOTTOM — the centroid-distance heatmap: pairwise distances between cluster centers in the setup metric, shaded on a blue scale where deeper blue means farther apart (better separated) and the palest cells are the closest, least-distinct pairs. Read the two together: a pale heatmap cell names the suspicious pair, and the map shows whether those clusters actually intermingle or are merely adjacent.',
      'cluster-km-diagnostics':
        'Read convergence (converged flag, iterations, WCSS), the variance decomposition (total / within / between SS and explained variance), the convergence-process chart, the per-cluster silhouette table, the case silhouette plot, and the stability explorer. Stability compares a preserved reference with the current labels on shared row ids. Adjusted Rand ignores label order. A reassignment count appears only after label matching when k is the same. Different k is described as splits and merges, not as a forced one-to-one rate. Do not treat agreement as proof that k is correct, and do not make a causal claim.',
      'cluster-km-select':
        'Compare candidate k under the same data, scaling, and start. Elbow is within-cluster sum of squares. Silhouette, Calinski–Harabasz, and Davies–Bouldin are shown when they are defined. Davies–Bouldin prefers a lower value. Clicking a candidate previews it. Apply selected k refits. The indices can disagree. None of them establishes a universally optimal k. A missing index is undefined, not zero.',
      'cluster-km-assign':
        'Score a hypothetical case against the fitted centers without refitting and without changing the worksheet. Report the nearest center, the second nearest, the distance margin, and any value outside the observed range. Distances are not membership probabilities. Do not convert distances into percentages.',
      'cluster-hi-overview':
        'Read the analysis summary (variables, cases, distance metric, linkage, k, standardisation), the Cluster quality panel (explained variance, average silhouette), and the Cluster summary table. The structure judgment is in the computed readings, not printed on the view. Use this view to judge whether the hierarchical solution is trustworthy before exploring the tree.',
      'cluster-hi-dendrogram':
        'Read the dendrogram: leaves are cases, and each join shows the distance (height) at which two groups merge. Long vertical gaps before a merge indicate well-separated groups; cutting the tree where gaps are largest suggests a natural k. The dashed cut line is INTERACTIVE: dragging it up or down previews how many clusters each level yields, and the Apply button re-runs the whole module at that k, refreshing every page. Use this view to judge whether the chosen k respects the tree structure and to explore alternative cuts.',
      'cluster-hi-clusters':
        'Read cluster sizes at the chosen cut, the quality stats (WCSS, between-cluster SS, explained variance, average silhouette, and the cophenetic correlation — how faithfully the dendrogram preserves the original pairwise distances, with values above ~0.75 indicating a good fit), the Suggested k panel (candidate k values scored by the largest linkage jump; pills re-run the module at that k when clicked), the merge-distance progression chart (merge height over the final merges with the cut at k marked — a sharp jump right of the marker means the cut stopped before forcing genuinely different clusters together, while a smooth rise with no jump suggests weak structure), the per-cluster silhouette table with plain-language readings, the merge-steps table, and case assignments. Use this view to judge whether the chosen k respects the tree structure and to understand the composition of each cluster.',
      'cluster-hi-profiles':
        'Read the profile line chart (one line per cluster at the chosen cut) with the centroid table below it. The Standardised / Raw means toggle switches both together: standardised shows mean z-scores colour-coded by sign, raw shows original units. The Original order / By separation toggle reorders variables by discriminatory power, putting the most cluster-separating variables first. Use this view to characterise what each hierarchical cluster represents.',
      'cluster-hi-map':
        'This page combines the two separation views for the hierarchical solution at the chosen cut. TOP — the cluster map: each dot is a case coloured by its cluster, with larger semi-transparent markers at the centroids (mean vectors). PCA (auto) projects all variables onto the two directions preserving the most variance (axis percentages = share of variance; a dominant PC1 usually signals unstandardised inputs); Variables mode plots any two raw variables instead. The Merge trails checkbox overlays the hierarchy above the cut: dashed amber connectors run from each pair of clusters to the centroid of their union, in the order the tree would merge them next — short connectors flag pairs that are nearly one group (what a smaller k would fuse), long connectors mean the cut separates genuinely distant groups. Drag to zoom; click legend entries to isolate clusters. BOTTOM — the centroid-distance heatmap: pairwise distances between centroids on a blue scale, deeper blue meaning farther apart (better separated) and the palest cells marking the closest, least-distinct pairs. Read them together — a pale cell names the weakest pair, the map shows whether their members truly overlap — and cross-check ambiguous cases against the dendrogram\u2019s merge heights.',
      'cluster-wf-selection':
        'Cluster Selection compares k for the current solution. The feature strip sets scaling and which variables enter. Elbow is within-cluster sum of squares. Average silhouette, Calinski–Harabasz, and Davies–Bouldin are drawn against k. Drag the orange line or the slider, or click a point, to re-partition. Davies–Bouldin prefers a lower value. There is no single correct k. A persona name is not used on this page.',
      'cluster-wf-profiles':
        'Cluster Profiles shows what each cluster is high or low on. Click a persona name to rename it. The name is a label. Snake plot is each cluster’s mean z-score, with zero as the global mean. Heatmap shows raw means and the percent lift against the global mean. Blue is above that mean and rose is below. The percent is not a test.',
      'cluster-wf-map':
        'Diagnostics & Map places cases on PCA, 3D PCA, or two variables. Diamonds are centroids. Hulls outline clusters. Dashed curves are 95% ellipses. Orange vectors are feature loadings. Click a point to mark that worksheet row. The silhouette plot lists cases. A bar left of the axis is a negative silhouette. Highlight in Excel sends the selected rows. It does not remove them from the clustering.',
      'cluster-wf-assign':
        'Assign & Export scores a what-if profile against the current centroids. Each slider starts at that variable’s mean. The result names the nearest centroid and the runner-up. The score is a distance, not a mixture probability. Export writes the current assignments as tags and does not refit.',
      'multivariable-quadrant':
        'A quadrant bubble chart: each case is a bubble on two numeric axes, split by divider lines into four regions. Bubble size encodes a third numeric variable; optional color groups or scales cases. Use Variables to remap roles, Quadrants to set divider method and labels, and click a bubble (Ctrl+click for multi-select) to inspect it.',
      'multivariable-bubble':
        'A bubble chart: each case is plotted by two numeric axes, with bubble size encoding a third variable and optional color for groups or a scale. Use it to compare position and magnitude together. Hover for values; click to select; legend click focuses a group, Ctrl+click hides it, double-click isolates it.',
      'multivariable-true3d':
        'A 3D scatter of X, Y, and Z, with bubble size as a fourth encoding. Drag the plot to rotate so points that overlap in two dimensions can separate along the third. Use the 3D sliders for alpha, beta, and depth, and map Z in Variables.',
      'multivariable-radar':
        'A radar chart of 1 to 4 profiles across 3 to 8 numeric dimensions. Each spoke is one dimension. A shared scale uses the same lower and upper bound on every spoke. A normalized scale turns each value into a 0–100 score from that dimension’s bounds. Those scores are not percentages. Click a legend name to hide or show a profile.',
      'multivariable-violin':
        'A violin chart of one numeric column, optionally split by a group. Width shows estimated density, not sample size. A group with fewer than 10 values or fewer than 3 distinct values shows the observations. The median mark and the values table report n, the median, and Q1–Q3. Click a legend name to hide or show a group.',
      'segmentation-overview':
        'Loyalty Matrix. Four segments are formed by the two cut-offs. The interpretation-ready summary is in the computed payload under interpretation, with segment percentages under loyalty.overall. These are descriptive shares, not significance tests.',
      'segmentation-groups':
        'Group comparison of the loyalty segments. Use the visible bars and the computed payload. Do not treat percentage differences as significance tests.',
      'segmentation-change':
        'Change between the current and previous survey period, in percentage points. Use the computed payload. These are descriptive changes, not significance tests.',
      'segmentation-drivers':
        'Split Index™. The chart has two vertical axes: Dimensions mean score on the left, in each factor’s original units (blue = high group, red = low group), and Split Index on the right (gray columns). Factors measured on smaller scales look compressed next to factors on larger scales. The Standardized view puts the lines on a common z-score scale; do not describe these lines as z-scores. When splitIndex.scalesDiffer is true, say that the factors appear to be on different scales and direct the user to Standardized, using splitIndex.scaleNotice. A larger Split Index means the factor separates the two groups more. The splitting factor’s observed minimum, maximum, cut-off, and the number of cases in each group are in splitIndex.splittingFactor. Pattern readings are not printed under the chart. They are in the computed payload at splitIndex.factors, each with pattern and reading. Factors whose Split Index is above the average Split Index plus one standard deviation are listed in splitIndex.explainingFactors, and splitIndex.explainingFactorNote states that each may be an explaining factor. The Highlight control starts off (splitIndex.highlightExplainingFactors is false), so do not describe gold columns as visible unless that flag is true. The interpretation summary is in interpretation. Use those readings, the means, and the splitting-factor counts. Do not invent significance tests, do not treat an explaining factor as a proven cause, and do not tell the user to look for pattern cards or export buttons.',
      'segmentation-periods':
        'Across periods. Grouped columns compare the Split Index of each factor in every survey period. Use splitIndex.periodComparison. A taller column means the factor separates the two groups more in that period. These are descriptive comparisons, not significance tests.',
      'segmentation-standardized':
        'Standardized view. The lines are each group’s mean on a common scale: z = (group mean − the factor’s overall mean) / the factor’s overall standard deviation. Read splitIndex.standardized.scaleNote. For each factor use highGroupZ, lowGroupZ, overallMean, overallSd, highGroupMean, and lowGroupMean. The overall mean and standard deviation use every included case and do not change when the cut-off moves. A point of +0.60 means that group averages 0.60 standard deviations above the factor’s overall mean. The columns remain the standardized Split Index, the original mean difference divided by the pooled within-group standard deviation, and that column is not the gap between the lines. The splitting factor’s range, cut-off, and case counts are in splitIndex.splittingFactor. These are descriptive comparisons, not significance tests or causes.'
    };
    return docs[key] || `This ${moduleName} ${label} view summarizes the active analysis section. Use the visible controls, tables, and plots to understand the current model state and diagnostics.`;
  },

  _collectGenericInsightSnapshot() {
    const activePanel = document.querySelector('.tab-panel.active, .tab-content.active, .panel.active, section.active') ||
      document.querySelector('.right-col .view-container') ||
      document.querySelector('.right-col') ||
      document.body;
    const clean = (text) => (text || '').replace(/\s+/g, ' ').trim();
    const source = (activePanel || document.body).cloneNode(true);
    source.querySelectorAll('[data-planning-only]').forEach((el) => el.remove());
    const visibleText = clean(source.innerText || '').slice(0, 2600);
    const controls = Array.from((activePanel || document).querySelectorAll('button, select, input[type="radio"], input[type="checkbox"], input[type="range"]'))
      .filter((el) => !el.closest('[data-planning-only]'))
      .map((el) => clean(el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || el.id || el.name || el.value))
      .filter(Boolean)
      .slice(0, 18);
    let payload = null;
    if (typeof window.buildAIPayload === 'function') {
      try {
        payload = this._roundAiPayload(window.buildAIPayload(), 4);
      } catch (_) { payload = null; }
    }
    if (this.module === 'regression' && this._getInsightGuideViewKey() === 'regression-transformations') {
      const state = window._regTransformState;
      if (state && state.result) {
        payload = this._roundAiPayload({
          mode: state.mode,
          source: state.source,
          selectedId: state.selectedId || 'original',
          n: state.result.n,
          chartView: state.chartView || 'accuracy',
          chartSource: state.chartSource || null,
          appliedOutcome: window._regAppliedOutcome ? window._regAppliedOutcome.id : null,
          appliedPredictor: window._regAppliedTransform ? window._regAppliedTransform.id : null,
          candidates: (state.result.candidates || []).map(function (row) {
            return {
              id: row.id,
              available: !!row.available,
              status: row.status || null,
              r2: Number.isFinite(row.r2) ? row.r2 : null,
              adjR2: Number.isFinite(row.adjR2) ? row.adjR2 : null,
              cvRmse: Number.isFinite(row.cvRmse) ? row.cvRmse : null,
              cvMae: Number.isFinite(row.cvMae) ? row.cvMae : null,
              cvReason: row.cvReason || null
            };
          })
        }, 4);
      }
    }
    return {
      visibleText,
      controls,
      payload: payload ? JSON.stringify(payload).slice(0, 2200) : ''
    };
  },

  _buildGenericInsightGuidePrompt(viewKey) {
    const label = this._getInsightGuideLabel();
    const moduleName = this._getModuleDisplayName();
    const controlsDoc = this._genericModuleControlsDoc(viewKey);
    const snapshot = this._collectGenericInsightSnapshot();
    this._lastAiMeta = { primarySignal: `${moduleName} - ${label}` };

    // Some module sub-views are chart-driven (partial regression, ROC,
    // calibration, residual diagnostics, interaction plots, scenario
    // sliders, etc.). Without a guardrail the LLM tends to fall back to
    // "coefficient + standard error + p-value" boilerplate from the
    // coefficients table. Inject a per-view nudge that names the chart
    // and tells the model to describe the visual structure, not the
    // numeric estimate cards from a different view.
    const POWER_PLANNING_GUARD =
      'This is a power & sample-size PLANNING tool, not a results table: metric cards (Achieved Power, sample size, effect size), 80/90/95% target-power chips, a power-vs-N curve, and a collapsible Technicals panel. '
      + 'Explain achieved power vs required N, how the target chips and the power curve are read, and what the smallest detectable effect means. '
      + 'Do not interpret the module\u2019s test results, coefficients, or p-values here — only the power planning question.';

    const chartGuards = {
      'regression-viz-partial':
        'This is a partial-effect plot for one selected predictor: observed data, an adjusted prediction line (others at mean), and a 95% confidence band. The strip above shows that predictor\'s β, SE, t, p, and CI. Describe the slope, band width, and scatter — global R² / RMSE belong on Overview.',
      'regression-viz-unique':
        'Each chart is an adjusted relationship. The line above it is B, SE, and p. Axes are residualised: e(x | others) on x and e(y | others) on y, and the slope equals that predictor’s coefficient. Describe the slope, the scatter, and that compact line. Do not call the picture a unique percentage of variance.',
      'capability-setup':
        'This is the input form. The user chooses one numeric measurement and enters LSL, USL, and an optional target. Do not invent Pp, Ppk, yield, or a planner result. Say what still has to be set before Run analysis.',
      'capability-results':
        'This is the capability result for one measurement: descriptives and specification cards, a Ppk gauge, cards for Pp, Ppk, Cpu, Cpl, Cpm, expected PPM, and yield, plus the distribution against LSL and USL. Observed out of spec is a descriptive card. Find settings can open a planning panel above that same chart. Pp and Ppk use the overall sample standard deviation (n − 1). Do not call them Cp or Cpk. Yield and expected PPM assume a normal distribution. The histogram, when it is on, shows the observed values and a two-row table of ranges and counts. A proposed scenario, when calculated, is hypothetical and is not the analyzed sample. Describe the gauge, the binding limit, and whether the mean is centered. Do not treat the picture as proof the process is stable.',
      'capability-planner':
        'This is the Reach a capability goal panel on the capability results, not a separate page. Describe the Ppk goal, the selected change (reduce variation, shift the mean, or both), and the current-versus-proposed comparison. The chart is the same distribution chart, with the current process and at most one hypothetical overlay. Specification exploration keeps the process curve and changes only the drawn limits. The scenario is not written back to the worksheet. Yield and expected PPM in Advanced are normal-model estimates and are not Ppk.',
      'capability-by-group':
        'This compares Pp and Ppk across groups. The status says whether capability stays in a similar band, varies, or changes which specification limit is binding. It is descriptive. Do not call it a test that the groups differ. Small groups are shown and are not used in the consistency status.',
      'process-settings-ps-scatters':
        'This view shows one predictor at a time. The four cards are the curve sample, Pearson r or observed-versus-fitted r, curve R² as the percentage of variation that curve explains, and the full model’s loss of R² when that predictor is removed, labeled pp. Curve R² and the pp contribution answer different questions. A linear fit’s two-sided t test is written as p < 0.0001 when it is smaller than 0.0001. Show fit and zoom change the display only. Categorical predictors show the observed points and the specification lines, without a curve. Describe the cloud, the selected fit when it is shown, and where points sit relative to the limits. Do not read the scatter as partial-regression coefficients.',
      'regression-transformations':
        'This is a transformation comparison, not the coefficient table. Read every candidate in the table. In Outcome Y, quote R² (fitted scale) only as a within-row fit on that response scale, and quote CV RMSE and CV MAE in original outcome units. Do not rank transformed-scale R². In Predictor X, quote R², adjusted R², and CV RMSE. Lower CV RMSE is better. Say that the lowest CV RMSE is exploratory. Original selected does not change the active model. Use this model is the action that updates the active analysis. Do not invent a Compare button or a prediction-error checkbox. Do not treat a fitted score as held-out error.',
      'regression-pred-overview':
        'This is an observed-vs-predicted scatter with overall fit metrics (RMSE, MAE, R^2). Describe the diagonal alignment, scatter, and any systematic curvature — not coefficient values.',
      'regression-pred-scenario':
        'Describe the scenario card first: the current fitted value and how the sliders move it. If Response Surface is open, say which mode is showing. 2D Slice is the default reading view. Contour compares predictor combinations by color. 3D is a turnable picture of the same predictions and is not the main result. The orange marker is the current scenario and its label is the predicted value. Pale, dashed, and gray regions are outside the observed combinations. Quote the flat-surface sentence only when it is on the note: “The surface is flat because this model includes no interaction or curvature.” Do not invent surface confidence bands, and do not describe the coefficient table.',
      'regression-diag-plots':
        'Describe the linked residual charts: raw residual against fitted, with a zero line, and observed against fitted, with an identity line. Name the selected case when one is highlighted. Mention residual lines or error squares only when those overlays are on, and say that the square areas follow the raw squared residuals on one screen scale. SSE uses every analyzed row. Do not call a standardized or studentized chart a raw-residual chart. Do not treat an unavailable diagnostic as zero. Do not report coefficient estimates.',
      'regression-diag-influence':
        'Separate leverage from influence. Leverage is an unusual predictor value. Influence is how the fit changes when the case is omitted. Cook\'s distance above 0.5 is the influence flag. If Compare without this case is open, describe that temporary comparison and say Reset comparison restores the baseline. Do not treat the comparison as the saved model, and do not call a high-leverage case influential from leverage alone.',
      'regression-ix-viz':
        'This is an interaction plot with predicted lines at representative moderator levels. Describe whether the lines diverge, are parallel, or cross — not the coefficient table.',
      'regression-ancova-viz':
        'This view shows adjusted means with CI, an adjusted mean difference, and group regression lines. Describe the visual story (parallelism, gap between groups) — not coefficient values.',
      'regression-by-group-similarity':
        'This is Similarity Profile™: a pairwise table of 0–100 descriptive scores (pattern / strength / sign) comparing aligned β-vectors across groups, plus a pair profile. Focus READING on practical similarity, not significance. Cite Pattern / Strength / Sign when a pair is mixed. Do not call this a published coefficient — it is Statistico\'s Similarity Profile™. Use Very similar / Mostly similar / Mixed similarity / Substantially different. Do not treat Overall as a group, and do not invent a Chow or interaction test.',
      'by-group-similarity':
        'This is Similarity Profile™: a homogeneity gauge, the same Kernel / Histograms / Boxplots chart panel as Statistics (labels use col="level" (n=N)), and a pairwise table of 0–100 descriptive scores (location / spread / shape) plus a pair profile. Focus READING on practical similarity, not significance. Cite Location / Spread / Shape when a pair is mixed. Do not call this a published coefficient — it is Statistico\'s Similarity Profile™. Use Very similar / Mostly similar / Mixed similarity / Substantially different.',
      'correlation-by-group-similarity':
        'This is Similarity Profile™: a homogeneity gauge, a congruence scatter of pairwise r in one group vs the other, and a pairwise table of 0–100 descriptive scores (pattern / strength / sign) plus a pair profile. Group labels use col="level" (n=N). Focus READING on practical similarity, not significance. Cite Pattern / Strength / Sign when a pair is mixed. Do not call this a published coefficient — it is Statistico\'s Similarity Profile™. Use Very similar / Mostly similar / Mixed similarity / Substantially different.',
      'logistic-predictive-performance-roc-thresholds':
        'The ROC curve is on the left and the classification matrix is on the right. Describe the curve, the AUC, and the counts at the current cutoff. A matrix cell lists the fitted cases in that cell. Threshold trade-offs and Decision costs are under the curve. A cost change does not change probabilities, AUC, or the curve. Do not describe coefficients.',
      'logistic-predictive-performance-calibration':
        'This is a calibration plot of observed vs predicted probability per bin. Describe deviation from the 45-degree line, not coefficient inference.',
      'logistic-probabilities-overview':
        'This is a histogram / density of predicted probabilities, often split by outcome. Describe separation, bimodality, or pile-up — not coefficients.',
      'logistic-probabilities-scenario-engine':
        'Describe the scenario chart for the predictor being moved, the labeled point, and Find target when that dialog is the subject. Log-odds contributions converts the linear predictor to odds and then to a probability. Hover does not change the scenario. Apply and a chart click do. Do not describe the coefficient table.',
      'logistic-probabilities-risk-profiles':
        'This compares predicted probabilities across subgroups / covariate strata. Describe absolute risk gaps, not coefficient inference.',
      'logistic-interactions-workspace':
        'This is an interaction plot of predicted event probability, with the focal predictor on the x-axis and moderator lines at −1 SD, the mean, and +1 SD, or one curve per category. Describe diverging versus parallel curves, the coefficient card, and the McFadden change. Do not invent a joint test.',
      'logistic-interactions-visualization':
        'This is an interaction plot of predicted probability at −1 SD, the mean, and +1 SD of the moderator. Describe diverging vs parallel curves on the probability scale, not coefficient inference.',
      'logistic-diagnostics-residuals':
        'These are deviance/Pearson residual plots, often by probability bin. Describe pattern, large residuals, and curvature — not coefficient values.',
      'logistic-diagnostics-influence':
        'Describe Cook\'s distance, leverage, and DFBETAS. If Compare without this case is open, describe the temporary probabilities and say the original model is unchanged. Do not treat the temporary fit as the saved model.',
      'logistic-power':
        'This planning view has three tabs: Power & Sample Size, Sample Adequacy, and Simulation. '
        + 'Power & Sample Size uses the Hsieh approximation for one selected binary exposure and shows power at N, required N, the assumed odds ratio, and a power curve. It does not produce a detectable odds ratio. Numeric predictors and interactions are not given an analytic result; they point to Simulation. '
        + 'Sample Adequacy reports events per estimated parameter against the selected target. It does not calculate power. '
        + 'Simulation reports Monte Carlo power only after Run simulation, including attempted and usable fits. '
        + 'Do not describe these planning numbers as proof that the fitted model is reliable.',
      'cluster-km-map':
        'This is a two-part visual page: an interactive scatter (cluster map) with a PCA/Variables axis toggle, plus a centroid-distance heatmap below it. '
        + 'Describe the visual separation story: tightness of same-coloured groups, gaps or overlap between clusters, where the centers sit, what the PCA axis percentages imply, and which heatmap pairs are palest (closest — deeper blue means farther apart). '
        + 'Do not recite WCSS / silhouette / iteration numbers here — those belong to the Diagnostics view. '
        + 'Say that overlap in this 2-D view is not overlap in the full feature space. A selected point’s distances are to every center in that fitted space.',
      'cluster-km-select':
        'Describe the previewed k separately from the applied k. Say which index is highest or, for Davies–Bouldin, lowest. Do not declare an optimal k. A missing value is undefined, not zero.',
      'cluster-km-assign':
        'Describe the nearest center, the second nearest, and the distance margin. Mention a range warning when a value is outside the data. Do not turn distances into probabilities or percentages.',
      'cluster-km-diagnostics':
        'Describe convergence, the silhouette plot, and the stability comparison when a reference has been set. Adjusted Rand ignores label order. Do not give a reassignment rate when the two solutions have different k.',
      'cluster-hi-map':
        'This is a two-part visual page for the hierarchical cut: an interactive scatter (cluster map) with a PCA/Variables axis toggle and an optional Merge trails overlay (dashed connectors showing which clusters the tree would merge next), plus a centroid-distance heatmap below it. '
        + 'Describe the visual separation story: cohesion and overlap of the coloured groups, centroid positions, what the PCA axis percentages imply, and which centroid pairs the heatmap flags as closest (palest cells — deeper blue means farther apart). '
        + 'Do not recite merge-step or silhouette numbers here — those belong to the Clusters and Diagnostics views.',
      'cluster-wf-selection':
        'Describe the elbow, silhouette, and the other k curves, and the k the orange line is on. Davies–Bouldin prefers a lower value. Do not invent a single correct k.',
      'cluster-wf-profiles':
        'Describe the snake plot or the heatmap, and use a persona name only as a label. A z-score is a deviation from the global mean. A heatmap percent is a lift against that mean, not a test.',
      'cluster-wf-map':
        'Describe the map, the centroids, and the silhouette bars. A bar left of the axis is a negative silhouette. Highlight in Excel does not remove cases from the clustering.',
      'cluster-wf-assign':
        'Describe the nearest centroid and the runner-up for the what-if profile. The score is a distance, not a mixture probability. Export writes tags and does not refit.',
      'cluster-hi-dendrogram':
        'This is a dendrogram (merge tree) with a draggable cut line the user can apply to re-run at a new k. Describe merge heights, long stems, and where cutting the tree gives well-separated groups — and, if the current cut looks suboptimal, say where a better cut would fall — not numeric tables from other views.',
      'multivariable-quadrant':
        'This is a quadrant bubble chart, not a histogram. Describe position on X and Y, which quadrant each cluster of points occupies, bubble size, and optional color groups. Do not discuss distribution shape, skew, or binning.',
      'multivariable-bubble':
        'This is a bubble chart of two numeric axes with size encoding a third variable. Describe the X–Y relationship, size pattern, color grouping, and outliers. Do not discuss histogram shape, symmetry, or binning.',
      'multivariable-true3d':
        'This is a 3D scatter with optional bubble size. Describe how Z separates points that overlap in X–Y, and what rotation reveals. Do not discuss histogram shape or univariate distribution.',
      'multivariable-radar':
        'This is a radar chart of profiles across named dimensions. Describe which profiles sit high or low on each spoke, where the shapes agree or separate, and the scale in use. A normalized score is 0–100 from the chosen bounds, not a percentage. Do not discuss quadrants, bubble size, or a fitted model.',
      'multivariable-violin':
        'This is a violin chart of one numeric column, optionally by group. Width shows estimated density, not sample size. Describe centre, spread, and shape from the drawn groups, and use n, the median, and Q1–Q3 from the values table. Do not treat a wider violin as a larger sample, and do not discuss quadrants or radar spokes.',
      'meta-forest':
        'This is a forest plot of study effects with CIs and the pooled estimate. Describe study consistency, outliers, and where the pooled effect sits relative to the null — not Egger funnel statistics.',
      'meta-bias':
        'This is a funnel plot (with pseudo-95% boundaries) plus Egger\'s test. Describe asymmetry / small-study effects and the Egger t(df)/p — not the full Summary narrative.',
      'regression-power': POWER_PLANNING_GUARD,
      'anova-power': POWER_PLANNING_GUARD,
      'dependent-power': POWER_PLANNING_GUARD
        + ' If the analysis is nonparametric (e.g. Friedman), note that power is an approximation obtained by converting the rank effect (Kendall\u2019s W) to a parametric planning effect f.',
      'independent-power': POWER_PLANNING_GUARD,
      'mixed-model-power': POWER_PLANNING_GUARD
        + ' Emphasise that mixed-model power is planned in SUBJECTS, not total observations: ICC and measurements-per-subject determine the effective sample size, so adding subjects usually helps more than adding repeats.',
      'segmentation-drivers':
        'This is a dual-axis Split Index chart. The blue and red lines are group means in each factor’s original units, so a factor on a small scale looks compressed beside a factor on a large scale. Do not call these lines z-scores. When splitIndex.scalesDiffer is true, tell the user and use splitIndex.scaleNotice; the Standardized view is the common scale. The gray columns are the raw Split Index. Use splitIndex.splittingFactor for the splitting factor’s minimum, maximum, cut-off, and the number of cases in each group. Factor pattern readings (Strong differentiator, Shared strength, Shared weakness, Group-specific weakness) are in the computed payload under splitIndex.factors, not printed on the page. Cite those readings, the group means, and the Split Index values. Also use splitIndex.explainingFactors and splitIndex.explainingFactorNote: a factor above the average Split Index plus one standard deviation may be an explaining factor because it separates the two groups more than the typical factor. Say that only for factors in explainingFactors, and say it is descriptive, not causal. Gold columns and the gold area are hidden until Highlight is on. Mention gold only when splitIndex.highlightExplainingFactors is true. Do not refer to pattern cards, a copy-chart button, or an interpretation-ready summary button.',
      'segmentation-periods':
        'This compares the Split Index of each factor across survey periods. Each column group is one factor, and each color is one period. A taller column means that factor separates the two groups more in that period. Use splitIndex.periodComparison.factors, where splitIndexByPeriod maps each period to its Split Index. Describe which factors change between periods and which stay steady. Do not treat the comparison as a significance test or a cause.',
      'segmentation-standardized':
        'This view puts every factor on one scale. The blue and red lines are z-scores: each group mean minus that factor’s overall mean, divided by that factor’s overall standard deviation. Follow splitIndex.standardized.scaleNote. Cite highGroupZ, lowGroupZ, overallMean, and overallSd, and keep highGroupMean and lowGroupMean as the original units. The overall mean and standard deviation use every included case and stay fixed when the cut-off moves. Do not describe the lines as if each group had been standardized separately. A value of +0.60 means the group is 0.60 standard deviations above the factor’s overall mean. The columns are still the standardized Split Index (mean difference divided by the pooled standard deviation), not the vertical gap between the z-score lines. Use splitIndex.splittingFactor for the range, the cut-off, and the case counts. Do not treat either number as a significance test or a cause.'
    };
    const chartGuard = chartGuards[viewKey];
    const partialPlotGuard = chartGuard
      ? `
THIS VIEW IS A CHART / INTERACTIVE TOOL — NOT A COEFFICIENTS TABLE
- ${chartGuard}
- Do NOT instruct the user to read coefficient values, standard errors, or p-values from this view; that information lives on the dedicated coefficients / model-results view.
- Do NOT suggest navigating to other views.
`
      : '';

    return `You are explaining the "${label}" view inside the ${moduleName} module of Statistico.

WHAT THIS VIEW DOES:
${controlsDoc}
${partialPlotGuard}
VISIBLE STATE FROM THE CURRENT VIEW:
${snapshot.visibleText || '(No visible text captured.)'}

VISIBLE CONTROLS:
${snapshot.controls.length ? snapshot.controls.map((c) => `- ${c}`).join('\n') : '(No visible controls captured.)'}

COMPUTED PAYLOAD WHEN AVAILABLE:
${snapshot.payload || '(No structured payload exposed by this page.)'}
${viewKey === 'logistic-model-results-overview' && typeof window !== 'undefined' && window.__logisticModelChange ? `
MODEL CHANGE AFTER CHECKING OR UNCHECKING A TERM:
${JSON.stringify(window.__logisticModelChange)}
The most useful reading is what changed. Name the removed terms. Use the signed change for AUC, McFadden pseudo-R², and AIC. Lower AIC is the better penalized fit on the same sample. If interactionsRemoved is non-empty, those interactions were removed with their predictors. Do not recompute the statistics.
` : ''}

${this._viewReadingsPrompt(viewKey)}
YOUR TASK:
1. Start with the current result — not a definition of the chart or table.
2. Cite exact values that are visible on this page.
3. Interpret what those values mean for this view only.
4. Flag only cautions that apply to this view.
5. Suggest one concrete next step, preferably another Statistico view.
6. Put educational material only in ABOUT / CONTROLS / PATTERNS — those are shown collapsed.

RULES:
- Keep the explanation specific to this active view, not the full module.
- Do not infer causality.
- If values are absent, describe what to inspect rather than inventing numbers.
- Keep each section concise and practical.
- Do not calculate new statistics.

${this._localAiReplyFormat()}`;
  },

  async _sbAiDependentKplusInterpret() {
    const sidebarBtn = document.getElementById('sbAiBtn');
    const setBusy = (busy) => {
      if (!sidebarBtn) return;
      sidebarBtn.disabled = busy;
      sidebarBtn.innerHTML = busy
        ? '<i class="fa-solid fa-spinner fa-spin"></i><span>Thinking…</span>'
        : this._sidebarAiButtonInnerHtml(false);
    };
    if (typeof switchTab === 'function') switchTab('ai-interpretation');
    setBusy(true);
    try {
      if (typeof generateAIInterpretation === 'function') {
        await generateAIInterpretation();
      }
    } finally {
      setBusy(false);
    }
  },

  async _sbAiIndependentInterpret() {
    const sidebarBtn = document.getElementById('sbAiBtn');
    const floatBtn = document.getElementById('sbAiFloatBtn');
    const legacyBtn = document.getElementById('aiSummaryBtn');
    const setBusy = (busy) => {
      [sidebarBtn, legacyBtn].forEach((btn) => {
        if (!btn) return;
        btn.disabled = busy;
        btn.innerHTML = busy
          ? '<i class="fa-solid fa-spinner fa-spin"></i><span>Generating...</span>'
          : this._sidebarAiButtonInnerHtml(false);
      });
      if (floatBtn) floatBtn.disabled = busy;
    };
    this._lastAiInvoke = { mode: 'full', kind: 'independent' };
    if (this._openCachedAi('overall', 'full', this.currentView)) {
      this._aiForceRefresh = false;
      return;
    }
    setBusy(true);
    try {
      this._lastAiMeta = null;
      const payload = this._getIndependentAiPayload();
      const repeated = payload && payload.analysis && /repeated/i.test(String(payload.analysis.module || ''));
      if (this._showRuleAssessment(repeated ? 'repeated' : 'independent', payload, this.currentView)) return;
      const browsedViews = this._independentFullAnalysisViews(payload);
      for (let i = 0; i < browsedViews.length; i += 1) {
        const label = browsedViews[i];
        [sidebarBtn, legacyBtn].forEach((btn) => {
          if (btn) btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i><span>${i + 1}/${browsedViews.length} - ${label}</span>`;
        });
        await new Promise((resolve) => setTimeout(resolve, 90));
      }
      [sidebarBtn, legacyBtn].forEach((btn) => {
        if (btn) btn.innerHTML = '<i class="fa-solid fa-brain fa-spin"></i><span>Synthesizing all views...</span>';
      });
      const prompt = this._buildIndependentStructuredPrompt(payload);
      if (!prompt) { this._showAiOverlay(null, this.currentView, 'full'); return; }
      const raw = await this._callAiForSidebar(prompt);
      if (!raw) return;
      const sections = this._parseAiStructured(raw);
      this._showAiOverlay(sections, this.currentView, 'full', this._lastAiMeta);
    } catch (err) {
      this._showAiOverlay({ error: err.message || 'AI request failed.' }, this.currentView, 'full', this._lastAiMeta);
    } finally {
      this._aiForceRefresh = false;
      setBusy(false);
    }
  },

  async _sbAiIndependentTabInterpret() {
    this._lastAiInvoke = { mode: 'per-view', kind: 'independent' };
    const activeTabHint = this._getIndependentActiveTab();
    if (this._openCachedAi('local', 'per-view', `independent-${activeTabHint}`)) {
      this._aiForceRefresh = false;
      return;
    }
    const btn = document.getElementById('sbAiFloatBtn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = this._interpretResultsBusyHtml();
    }
    try {
      this._lastAiMeta = null;
      const payload = this._getIndependentAiPayload();
      const activeTab = this._getIndependentActiveTab();
      const prompt = this._buildIndependentTabPrompt(payload, activeTab);
      if (!prompt) { this._showAiOverlay(null, `independent-${activeTab}`, 'per-view'); return; }
      const raw = await this._callAiForSidebar(prompt);
      if (!raw) return;
      const sections = this._parseAiStructured(raw);
      this._showAiOverlay(sections, `independent-${activeTab}`, 'per-view', this._lastAiMeta);
    } catch (err) {
      const activeTab = this._getIndependentActiveTab();
      this._showAiOverlay({ error: err.message || 'AI request failed.' }, `independent-${activeTab}`, 'per-view', this._lastAiMeta);
    } finally {
      this._aiForceRefresh = false;
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = this._interpretResultsButtonInnerHtml();
      }
    }
  },

  _independentViewLabels() {
    return {
      'independent-setup': 'Setup',
      'independent-explore': 'Descriptives',
      'independent-assumptions': 'Assumptions',
      'independent-results': 'Test Results',
      'independent-posthoc': 'Pairwise Comparisons',
      'independent-effects': 'Effect Sizes',
      'independent-power': 'Power Analysis'
    };
  },

  _getIndependentActiveTab() {
    const panel = document.querySelector('.tab-panel.active[id^="tab-"]');
    return panel?.id?.replace(/^tab-/, '') || 'results';
  },

  _independentFullAnalysisViews(payload) {
    const hasPosthoc = !!(payload?.posthoc?.available || payload?.posthoc?.rows?.length);
    const hasPower = payload?.power?.available !== false;
    return [
      'Setup',
      'Descriptives',
      'Assumptions',
      'Test Results',
      ...(hasPosthoc ? ['Pairwise Comparisons'] : []),
      'Effect Sizes',
      ...(hasPower ? ['Power Analysis'] : [])
    ];
  },

  _getIndependentAiPayload() {
    if (typeof window.buildAIPayload !== 'function') return null;
    try {
      return window.buildAIPayload();
    } catch (err) {
      console.error('Failed to build independent AI payload:', err);
      return null;
    }
  },

  _compactIndependentAiPayload(payload) {
    const compact = JSON.parse(JSON.stringify(payload || {}));
    if (compact.groups?.variables?.length > 12) {
      compact.groups.variables = compact.groups.variables.slice(0, 12);
      compact.groups.variablesTruncated = true;
    }
    if (compact.posthoc?.rows?.length > 20) {
      compact.posthoc.totalRows = compact.posthoc.rows.length;
      compact.posthoc.rows = compact.posthoc.rows.slice(0, 20);
      compact.posthoc.rowsTruncated = true;
    }
    return compact;
  },

  _independentPrimarySignal(payload) {
    if (!payload) return '';
    const f = (value, digits = 3) => Number.isFinite(Number(value)) ? Number(value).toFixed(digits) : 'N/A';
    const compareMode = payload.design?.compareMode || '';
    const designMode = compareMode === 'k-plus' || Number(payload.design?.k) > 2 || (payload.groups?.variables?.length || 0) > 2
      ? 'k-plus'
      : 'two-group';
    if (designMode === 'k-plus') {
      const primary = payload.results?.decision?.primary || {};
      const effect = payload.effects?.kplus || {};
      const effectValue = effect.eta2 ?? effect.omega2 ?? effect.epsilon2;
      const effectLabel = effect.eta2 !== undefined ? 'eta2' : effect.omega2 !== undefined ? 'omega2' : 'epsilon2';
      return `${payload.design?.k || payload.groups?.variables?.length || 'K'} groups · ${primary.test || 'primary test'} p=${f(primary.p, 4)} · ${effectLabel}=${f(effectValue)}`;
    }
    const framework = payload.design?.primaryFramework || payload.setup?.framework || 'primary';
    const p = framework === 'nonparametric'
      ? payload.results?.nonparametric?.mannWhitneyU?.p
      : payload.results?.parametric?.welch?.p ?? payload.results?.parametric?.student?.p;
    const effect = payload.effects?.hedgesG ?? payload.effects?.cliffsDelta ?? payload.effects?.rankBiserial;
    return `2 groups · ${framework} p=${f(p, 4)} · effect=${f(effect)}`;
  },

  _buildIndependentStructuredPrompt(payload) {
    if (!payload) return null;
    const compact = this._compactIndependentAiPayload(payload);
    const primarySignal = this._independentPrimarySignal(payload);
    const viewsBrowsed = this._independentFullAnalysisViews(payload);
    const ix = this._ix();
    const posthoc = payload.posthoc || (payload.results && payload.results.posthoc) || {};
    const requiredFindings = [];
    if (ix && (posthoc.method || posthoc.procedure || posthoc.correction || posthoc.adjustment || (posthoc.rows && posthoc.rows.length))) {
      requiredFindings.push(ix.describePairwise({
        procedure: posthoc.method || posthoc.procedure,
        correction: posthoc.correction || posthoc.adjustment,
        familySize: posthoc.familySize || (posthoc.rows && posthoc.rows.length)
      }));
    }
    this._lastAiMeta = {
      primarySignal,
      viewsBrowsed,
      strengthLevel: null,
      strengthNote: null,
      omitStrengthBadge: true,
      requiredFindings: requiredFindings
    };

    return `You are interpreting a Statistico Independent Means analysis from pre-computed results.

Do not recompute any statistic. Use only the values in the JSON. Be conservative: independent group comparisons do not imply causality.
If a field is null or unavailable, do not invent it. If assumptions are mixed, say that interpretation depends on the robust/nonparametric result.

Primary signal: ${primarySignal || 'available in JSON'}
Views browsed for this full analysis: ${viewsBrowsed.join(', ')}

Computed independent-means payload:
${JSON.stringify(compact, null, 2)}

${requiredFindings.length ? 'REQUIRED FACTS (include these sentences; do not contradict them):\n' + requiredFindings.join('\n') + '\n' : ''}${this._viewReadingsPrompt('full')}
${this._overallAssessmentEmphasis()}

${this._groupConsistencyAiInstruction()}

${this._overallAiReplyFormat()}`;
  },

  _buildIndependentTabPrompt(payload, tab) {
    if (!payload) return null;
    const compact = this._compactIndependentAiPayload(payload);
    const labels = this._independentViewLabels();
    const label = labels[`independent-${tab}`] || 'Current Tab';
    const focusMap = {
      setup: 'analysis design, selected framework, alpha, confidence, and comparison setup',
      explore: 'group descriptives, sample sizes, balance, means, medians, spread, and missingness',
      assumptions: 'normality, homogeneity, recommendation, and whether the selected framework is robust',
      results: 'primary parametric/nonparametric test result, p-value, confidence interval, and decision',
      posthoc: 'pairwise post-hoc comparisons, correction method, and which groups differ',
      effects: 'effect sizes and practical magnitude, not only statistical significance',
      power: 'power & sample-size PLANNING: achieved power at the current group sizes, the N required for the 80/90/95% target-power chips, the smallest detectable effect (Cohen\u2019s d / f), and how the power-vs-N curve is read — do not reinterpret the test result or p-values here',
      report: 'publication-ready interpretation and consistency across reported results'
    };

    this._lastAiMeta = {
      primarySignal: `${label} tab`,
      strengthLevel: null,
      strengthNote: null
    };

    return `You are interpreting only the active "${label}" tab of a Statistico Independent Means analysis.

Focus on: ${focusMap[tab] || focusMap.results}.
Use the JSON only as supporting computed data. Do not turn this into the full all-tabs analysis; keep it local to this tab.
Do not infer causality. If a value is null or unavailable, say it is not available.

Computed independent-means payload:
${JSON.stringify(compact, null, 2)}

${this._viewReadingsPrompt('independent-' + tab)}
${this._localAiReplyFormat()}`;
  },

  _trimAiValue(value, depth) {
    if (depth > 5) return null;
    if (Array.isArray(value)) {
      if (value.length > 24) return { omittedItems: value.length };
      return value.slice(0, 24).map((item) => this._trimAiValue(item, depth + 1));
    }
    if (value && typeof value === 'object') {
      const out = {};
      Object.keys(value).slice(0, 40).forEach((key) => {
        out[key] = this._trimAiValue(value[key], depth + 1);
      });
      return out;
    }
    return value;
  },

  _ruleModuleRequest() {
    const moduleName = this.module;
    try {
      if (moduleName === 'logistic' && typeof window.buildAIPayload === 'function') return { kind: 'logistic', payload: window.buildAIPayload(), view: 'logistic' };
      if (moduleName === 'anova' && window._bundle) return { kind: 'anova', payload: window._bundle, view: 'anova' };
      if (moduleName === 'regression') {
        const session = window._regCaseSession;
        const comparison = session && typeof session.state === 'function' ? session.state().comparison : null;
        return { kind: 'regression', payload: { results: window.regressionResultsForAI || window.regressionResults, temporaryRefit: comparison && comparison.payload }, view: 'regression' };
      }
      if (moduleName === 'pca' && window.__pcaResult) return { kind: 'pca', payload: window.__pcaResult, view: 'pca' };
      if (moduleName === 'capability' && typeof window.buildAIPayload === 'function') return { kind: 'capability', payload: window.buildAIPayload(), view: 'capability' };
      if (moduleName === 'power' && window.currentPowerResults) return { kind: 'power', payload: window.currentPowerResults, view: 'power' };
      if ((moduleName === 'dependent' || moduleName === 'repeated') && typeof window.buildAIPayload === 'function') return { kind: 'repeated', payload: window.buildAIPayload(), view: moduleName };
      if (moduleName === 'reliability' && window.__reliabilityBundle) return { kind: 'reliability', payload: window.__reliabilityBundle.aiPackage || window.__reliabilityBundle, view: 'reliability' };
    } catch (_) {}
    return null;
  },

  _moduleOverallSources() {
    const sources = [];
    const take = (label, value) => {
      if (value == null) return;
      try {
        const json = JSON.stringify(this._roundAiPayload(this._trimAiValue(value, 0), 4));
        if (json && json !== '{}' && json !== 'null' && json !== '[]') sources.push(label + ':\n' + json.slice(0, 7000));
      } catch (_) {}
    };
    if (typeof window.buildAIPayload === 'function') {
      try { take('Computed analysis', window.buildAIPayload()); } catch (_) {}
    }
    if (this.module === 'anova' && window._bundle) take('ANOVA results', window._bundle);
    if (this.module === 'pca' && window.__pcaResult) take('PCA results', window.__pcaResult);
    if (this.module === 'logistic' && window.__logisticState) {
      const s = window.__logisticState;
      take('Logistic results', {
        results: s.results,
        coefficients: s.coefficients,
        diagnostics: s.diagnostics,
        descriptives: s.descriptives,
        modelChange: window.__logisticModelChange || null
      });
    }
    if (this.module === 'regression') take('Regression results', window.regressionResultsForAI || window.regressionResults);
    if (this.module === 'segmentation' && window.__segmentationBundle) take('Segmentation results', window.__segmentationBundle);
    let panels = Array.from(document.querySelectorAll('.tab-panel, .ct-bg-panel, .by-group-panel, .reg-bg-panel, .corr-bg-panel'));
    if (!panels.length) {
      const wrap = document.querySelector('.wrap, .view-container, .main-content');
      if (wrap) panels = [wrap];
    }
    const texts = panels.map((el) => {
      const name = el.id || 'panel';
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 700);
      return text ? name + ': ' + text : '';
    }).filter(Boolean).slice(0, 8);
    return { sources: sources, panelText: texts.join('\n') };
  },

  _buildModuleOverallPrompt() {
    const packed = this._moduleOverallSources();
    const moduleName = this._getModuleDisplayName();
    const views = Array.from(document.querySelectorAll('#sidebarNav .sb-item-label'))
      .map((el) => (el.textContent || '').trim())
      .filter((label) => label && label !== 'Analyze all results' && label !== 'Explain this view')
      .slice(0, 12);
    if (!packed.sources.length && !packed.panelText) return null;
    const ix = this._ix();
    const requiredFindings = [];
    if (ix && this.module === 'logistic') {
      let logisticPayload = null;
      try { if (typeof window.buildAIPayload === 'function') logisticPayload = window.buildAIPayload(); } catch (_) {}
      requiredFindings.push.apply(requiredFindings, ix.logisticStatements(logisticPayload || (typeof window !== 'undefined' && window.__logisticState) || {}));
    }
    if (ix && this.module === 'anova') {
      const bundle = typeof window !== 'undefined' ? window._bundle : null;
      const posthoc = bundle && (bundle.posthoc || (bundle.results && bundle.results.posthoc));
      if (posthoc) requiredFindings.push(ix.describePairwise({
        procedure: posthoc.method || posthoc.procedure,
        correction: posthoc.correction || posthoc.adjustment,
        familySize: posthoc.familySize || (posthoc.rows && posthoc.rows.length)
      }));
    }
    if (ix && this.module === 'regression') requiredFindings.push.apply(requiredFindings, ix.regressionStatements(typeof window !== 'undefined' ? window : {}));
    this._lastAiMeta = {
      primarySignal: moduleName,
      viewsBrowsed: views,
      strengthLevel: null,
      strengthNote: null,
      omitStrengthBadge: true,
      requiredFindings: requiredFindings
    };
    return `You are writing the overall assessment of a Statistico ${moduleName} analysis.

This is the whole analysis, not an explanation of the tab that happens to be open. Synthesize the main result, effect size or model quality, diagnostics, and whether the finding holds across groups.
Do not recompute statistics. Do not invent numbers that are absent. Do not describe only the current screen.

Views in this module: ${views.join(', ') || moduleName}

${packed.sources.join('\n\n') || '(No structured payload was exposed.)'}

VISIBLE RESULTS ACROSS PANELS:
${packed.panelText || '(No panel text captured.)'}

${requiredFindings.length ? 'REQUIRED FACTS (include these sentences; do not contradict them):\n' + requiredFindings.join('\n') + '\n' : ''}${this._viewReadingsPrompt('full')}
${this._overallAssessmentEmphasis()}

${this._groupConsistencyAiInstruction()}

${this._overallAiReplyFormat()}`;
  },

  async _sbAiModuleOverallInterpret() {
    const btn = document.getElementById('sbAiBtn');
    const setBusy = (busy) => {
      if (!btn) return;
      btn.disabled = busy;
      btn.innerHTML = busy
        ? '<i class="fa-solid fa-spinner fa-spin"></i><span>Thinking…</span>'
        : this._sidebarAiButtonInnerHtml(false);
    };
    this._lastAiInvoke = { mode: 'full', kind: this.module || 'module' };
    if (this._openCachedAi('overall', 'full', this.currentView)) {
      this._aiForceRefresh = false;
      return;
    }
    setBusy(true);
    try {
      const rule = this._ruleModuleRequest();
      if (rule && this._showRuleAssessment(rule.kind, rule.payload, rule.view)) return;
      const prompt = this._buildModuleOverallPrompt();
      if (!prompt) { this._showAiOverlay(null, this.currentView, 'full'); return; }
      const raw = await this._callAiForSidebar(prompt);
      if (!raw) return;
      const sections = this._parseAiStructured(raw);
      this._showAiOverlay(sections, this.currentView, 'full', this._lastAiMeta);
    } catch (err) {
      this._showAiOverlay({ error: err.message || 'AI request failed.' }, this.currentView, 'full', this._lastAiMeta);
    } finally {
      this._aiForceRefresh = false;
      setBusy(false);
    }
  },

  _contingencyOverallSource() {
    let payload = null;
    if (typeof window.buildAIPayload === 'function') {
      try { payload = window.buildAIPayload(); } catch (_) { payload = null; }
    }
    let bundle = window.__contingencyResult || null;
    if (!bundle) {
      try { bundle = JSON.parse(sessionStorage.getItem('contingencyBundle') || 'null'); } catch (_) { bundle = null; }
    }
    if (!payload && bundle && bundle.tests) {
      const tests = bundle.tests || {};
      payload = {
        rowVar: bundle.rowVar,
        colVar: bundle.colVar,
        representedN: Number.isFinite(bundle.representedN) ? bundle.representedN : bundle.N,
        nRows: bundle.nRows,
        nCols: bundle.nCols,
        tests: {
          pearson: tests.pearson || null,
          likelihoodRatio: tests.likelihoodRatio || null,
          fisher: tests.fisher || null,
          cramersV: tests.cramersV,
          phi: tests.phi,
          contingencyC: tests.contingencyC
        },
        diagnostics: bundle.diagnostics || null,
        measures2x2: bundle.measures2x2 || null,
        interpretation: bundle.interpretation || null
      };
    }
    return { payload: payload, bundle: bundle };
  },

  _contingencyResidualHighlights(bundle) {
    const mat = bundle && bundle.stdResiduals;
    const rows = (bundle && bundle.rowLabels) || [];
    const cols = (bundle && bundle.colLabels) || [];
    if (!mat || !rows.length || !cols.length) return [];
    const cells = [];
    rows.forEach((row, i) => {
      cols.forEach((col, j) => {
        const v = mat[i] && mat[i][j];
        if (Number.isFinite(v)) cells.push({ row: row, column: col, adjustedResidual: Number(v.toFixed(2)) });
      });
    });
    cells.sort((a, b) => Math.abs(b.adjustedResidual) - Math.abs(a.adjustedResidual));
    return cells.slice(0, 8);
  },

  _buildContingencyOverallPrompt() {
    const source = this._contingencyOverallSource();
    const payload = source.payload;
    const bundle = source.bundle;
    if (!payload && !bundle) return null;
    const highlights = this._contingencyResidualHighlights(bundle);
    const compact = this._roundAiPayload(Object.assign({}, payload || {}, {
      rowLabels: bundle && bundle.rowLabels,
      colLabels: bundle && bundle.colLabels,
      largestAdjustedResiduals: highlights
    }), 4);
    const nCells = (bundle && bundle.nRows && bundle.nCols) ? bundle.nRows * bundle.nCols : 0;
    if (nCells > 36) {
      delete compact.observed;
      delete compact.expected;
    }
    const views = ['Analysis', 'Diagnostics & visualization'];
    if (compact.measures2x2) views.push('2×2 measures');
    const groupCtx = globalThis.__byGroupStandardContext;
    if (groupCtx && groupCtx.status) views.push('By Group');
    this._lastAiMeta = {
      primarySignal: compact.rowVar && compact.colVar ? (compact.rowVar + ' × ' + compact.colVar) : 'Contingency table',
      viewsBrowsed: views,
      strengthLevel: null,
      strengthNote: null
    };
    const selection = compact.selection || {};
    const retainedRows = (selection.retainedRowCategories || compact.rowLabels || []).join(', ') || '(none)';
    const retainedCols = (selection.retainedColumnCategories || compact.colLabels || []).join(', ') || '(none)';
    const excludedRows = (selection.excludedRowCategories || []).join(', ') || 'none';
    const excludedCols = (selection.excludedColumnCategories || []).join(', ') || 'none';
    const testsNote = compact.testsAvailable === false
      ? ('Association tests and effect sizes are unavailable. Reason: ' + (compact.testsUnavailableReason || selection.testsReason || 'not reported') + ' Do not quote a chi-square, p-value, or effect size.')
      : 'Use the supplied test statistics. Do not recompute them.';
    return `You are writing the overall assessment of a Statistico contingency-table analysis.

This snapshot is the current category selection only.
Row variable: ${compact.rowVar || 'rows'}. Retained row categories: ${retainedRows}. Excluded row categories: ${excludedRows}.
Column variable: ${compact.colVar || 'columns'}. Retained column categories: ${retainedCols}. Excluded column categories: ${excludedCols}.
Active N: ${selection.activeN != null ? selection.activeN : (compact.representedN != null ? compact.representedN : 'not reported')} of base N ${selection.baseN != null ? selection.baseN : 'not reported'}.
${testsNote}

Synthesize the association test, strength, adjusted-residual pattern, expected-count checks, 2×2 measures when present, and group consistency into one decision. This is the whole analysis, not an explanation of the tab that happens to be open.
Do not recompute statistics. Do not invent numbers that are absent. Adjusted residuals describe cells inside the table: orange/positive means more cases than independence, blue/negative means fewer. They are not a test that groups differ.
A |residual| around 2 is a large cell departure. Expected counts below 5 weaken the chi-square approximation. Category inclusion drops observations; it does not adjust for another variable.

Views covered: ${views.join(', ')}

Computed results:
${JSON.stringify(compact, null, 2)}

${this._viewReadingsPrompt('full')}
${this._overallAssessmentEmphasis()}

${this._groupConsistencyAiInstruction()}

${this._overallAiReplyFormat()}`;
  },

  async _sbAiContingencyInterpret() {
    if (window.__contingencyAiDisabled) return;
    const btn = document.getElementById('sbAiBtn');
    const setBusy = (busy) => {
      if (!btn) return;
      btn.disabled = busy;
      btn.innerHTML = busy
        ? '<i class="fa-solid fa-spinner fa-spin"></i><span>Thinking…</span>'
        : this._sidebarAiButtonInnerHtml(false);
    };
    this._lastAiInvoke = { mode: 'full', kind: 'contingency' };
    if (this._openCachedAi('overall', 'full', this.currentView)) {
      this._aiForceRefresh = false;
      return;
    }
    setBusy(true);
    try {
      const source = this._contingencyOverallSource();
      if (source.payload && this._showRuleAssessment('contingency', source.payload, this.currentView)) return;
      const prompt = this._buildContingencyOverallPrompt();
      if (!prompt) { this._showAiOverlay(null, this.currentView, 'full'); return; }
      const raw = await this._callAiForSidebar(prompt);
      if (!raw) return;
      const sections = this._parseAiStructured(raw);
      this._showAiOverlay(sections, this.currentView, 'full', this._lastAiMeta);
    } catch (err) {
      this._showAiOverlay({ error: err.message || 'AI request failed.' }, this.currentView, 'full', this._lastAiMeta);
    } finally {
      this._aiForceRefresh = false;
      setBusy(false);
    }
  },

  /**
   * Per-view AI: explains the current chart/analysis in a structured format.
   */
  async _sbAiPerViewInterpret() {
    const btn = document.getElementById('sbAiFloatBtn');
    const markBusy = (busy) => {
      if (!btn) return;
      btn.disabled = busy;
      btn.innerHTML = busy
        ? this._interpretResultsBusyHtml()
        : this._interpretResultsButtonInnerHtml();
    };
    this._lastAiInvoke = { mode: 'per-view', kind: 'generic' };
    const viewKey = this._getInsightGuideViewKey();
    if (this._openCachedAi('local', 'per-view', viewKey)) {
      this._aiForceRefresh = false;
      return;
    }
    markBusy(true);
    try {
      // Rule-based Insight Guide for meta heterogeneity (deterministic stats — not AI)
      if (viewKey === 'meta-heterogeneity' &&
          typeof window.buildMetaHeterogeneityInsightGuide === 'function') {
        const guide = window.buildMetaHeterogeneityInsightGuide();
        if (guide && guide.sections) {
          this._showAiOverlay(guide.sections, viewKey, 'per-view', guide.meta || { ruleBased: true });
          return;
        }
      }
      if ((this.module === 'multivariable' || String(viewKey).indexOf('multivariable-') === 0) &&
          typeof window.buildMultivariableInsightGuide === 'function') {
        const mvGuide = window.buildMultivariableInsightGuide();
        if (mvGuide && mvGuide.sections) {
          this._showAiOverlay(mvGuide.sections, viewKey, 'per-view', Object.assign({
            includeQuestions: true,
            openReading: true
          }, mvGuide.meta || {}));
          return;
        }
      }
      if (this.module === 'univariate' && this._ix()) {
        const built = this._ix().buildUnivariateViewAssessment(this._univariateInput(this._collectAllViewsData()), viewKey);
        this._lastAiMeta = built.meta;
        this._showAiOverlay(built.sections, viewKey, 'per-view', built.meta);
        return;
      }
      let prompt;
      if (this.module === 'factor' && viewKey === 'factor-suitability' &&
          typeof window.buildFactorSuitabilityAiPrompt === 'function') {
        prompt = window.buildFactorSuitabilityAiPrompt();
      } else {
        if (this.module === 'correlations' && this._ix()) {
          const assessmentKind = viewKey === 'partial-correlations' ? 'partial-correlations' : 'correlations';
          const built = this._ix().buildKnownModuleAssessment(assessmentKind, this._collectAllCorrelationViewsData());
          if (built) {
            this._lastAiMeta = built.meta;
            this._showAiOverlay(built.sections, viewKey, 'per-view', built.meta);
            return;
          }
        }
        prompt = this.module === 'correlations'
          ? this._buildCorrelationStructuredPrompt(viewKey, 'per-view')
          : this.module === 'univariate'
            ? this._buildStructuredPrompt(viewKey, 'per-view')
            : this._buildGenericInsightGuidePrompt(viewKey);
      }
      if (!prompt) { this._showAiOverlay(null, viewKey); return; }
      const raw = await this._callAiForSidebar(prompt);
      if (!raw) return;
      const sections = this._parseAiStructured(raw);
      this._showAiOverlay(sections, viewKey, 'per-view', this._lastAiMeta);
    } catch (err) {
      this._showAiOverlay({ error: err.message || 'AI request failed.' }, viewKey, 'per-view', this._lastAiMeta);
    } finally {
      this._aiForceRefresh = false;
      markBusy(false);
    }
  },

  /**
   * Full-analysis AI: sweeps all 9 views via hidden iframes, aggregates their
   * real computed data, then synthesises into one diagnostic report.
   */
  async _sbAiGlobalInterpret() {
    const btn = document.getElementById('sbAiBtn');

    const setLabel = (html) => {
      if (btn) btn.innerHTML = html;
    };

    this._lastAiInvoke = { mode: 'full', kind: this.module };
    if (this._openCachedAi('overall', 'full', this.currentView)) {
      this._aiForceRefresh = false;
      return;
    }
    if (btn) btn.disabled = true;
    setLabel(`<i class="fa-solid fa-spinner fa-spin"></i><span>${this.module === 'correlations' ? 'Collecting views…' : 'Loading views…'}</span>`);

    try {
      const allData = this.module === 'correlations'
        ? this._collectAllCorrelationViewsData()
        : await this._collectAllViewsViaIframes((done, total, label) => {
            setLabel(`<i class="fa-solid fa-spinner fa-spin"></i><span>${done}/${total} — ${label}</span>`);
          });
      if (allData && this.currentView === 'qqplot') {
        allData.qqplot = Object.assign({}, allData.qqplot || {}, this._readQqPlotState(document));
      }

      if (this.module === 'correlations' && this._ix() && allData) {
        const built = this._ix().buildKnownModuleAssessment('correlations', allData);
        if (built) {
          this._lastAiMeta = built.meta;
          this._showAiOverlay(built.sections, this.currentView, 'full', built.meta);
          return;
        }
      }

      if (this.module === 'univariate' && this._ix()) {
        const built = this._ix().buildUnivariateAssessment(this._univariateInput(allData));
        this._lastAiMeta = built.meta;
        this._showAiOverlay(built.sections, this.currentView, 'full', built.meta);
        return;
      }

      setLabel('<i class="fa-solid fa-brain fa-spin"></i><span>Thinking…</span>');

      const prompt = this.module === 'correlations'
        ? this._buildCorrelationStructuredPrompt(this.currentView, 'full', allData)
        : this._buildStructuredPrompt(
            (this.module === 'univariate' && this.currentView === 'by-group')
              ? this._getInsightGuideViewKey()
              : this.currentView,
            'full',
            allData
          );
      if (!prompt) { this._showAiOverlay(null, this.currentView, 'full'); return; }

      const raw = await this._callAiForSidebar(prompt);
      if (!raw) return;
      const sections = this._parseAiStructured(raw);
      this._showAiOverlay(sections, this.currentView, 'full', this._lastAiMeta);
    } catch (err) {
      this._showAiOverlay({ error: err.message || 'AI request failed.' }, this.currentView, 'full');
    } finally {
      this._aiForceRefresh = false;
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = this._sidebarAiButtonInnerHtml(false);
      }
    }
  },

  // ── Data helpers ─────────────────────────────────────────────────────────

  _readStoredUnivariate() {
    try {
      const raw = sessionStorage.getItem('univariateResults') || localStorage.getItem('univariateResults');
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  },

  _readJsonStore(key) {
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  },

  _univariateInput(collected) {
    const ix = this._ix();
    const liveGroups = globalThis.__byGroupStandardContext || this._readJsonStore('statisticoGroupContext');
    const groupInput = ix && typeof ix.groupsFromContext === 'function'
      ? ix.groupsFromContext(liveGroups)
      : { status: 'unavailable', reason: 'the comparison result was not supplied.' };
    const liveHypothesis = (typeof window !== 'undefined' && (window.currentTestResults || window.currentHypothesisResults))
      || this._readJsonStore('univariateHypothesisResults');
    const hypothesis = ix && typeof ix.hypothesisFromRecord === 'function'
      ? (ix.hypothesisFromRecord(liveHypothesis) || { status: 'unavailable', reason: 'No completed reference-value test is available for this assessment.' })
      : liveHypothesis;
    const input = {
      stored: this._readStoredUnivariate(),
      descriptives: this._getUnivariateDescriptives(),
      collected: collected || {},
      groups: groupInput,
      hypothesis: hypothesis,
      sensitivity: window.StatisticoOutlierSensitivity && typeof window.StatisticoOutlierSensitivity.interpretationInput === 'function'
        ? window.StatisticoOutlierSensitivity.interpretationInput()
        : null
    };
    return ix ? ix.assembleUnivariateInput(input) : input;
  },

  _showRuleAssessment(kind, payload, view) {
    const ix = this._ix();
    if (!ix || typeof ix.buildKnownModuleAssessment !== 'function') return false;
    let built = null;
    try { built = ix.buildKnownModuleAssessment(kind, payload); } catch (_) { built = null; }
    if (!built || !built.sections) return false;
    this._lastAiMeta = built.meta;
    this._lastAiInvoke = { mode: 'full', kind: kind };
    this._showAiOverlay(built.sections, view || this.currentView, 'full', built.meta);
    return true;
  },

  _getUnivariateDescriptives() {
    let parsed = null;
    try { const r = localStorage.getItem('univariateResults'); if (r) parsed = JSON.parse(r); } catch (_) {}
    if (!parsed) { try { const r = sessionStorage.getItem('univariateResults'); if (r) parsed = JSON.parse(r); } catch (_) {} }

    const coerce = (arr) => {
      if (!Array.isArray(arr)) return [];
      const src = Array.isArray(arr[0]) ? arr.map((r) => (Array.isArray(r) ? r[0] : r)) : arr;
      return src.map((v) => (v === null || v === undefined || v === '' ? null : Number(v))).filter((v) => v === null || Number.isFinite(v));
    };
    const values = (parsed
      ? coerce(parsed.rawData || parsed.values || parsed.data?.rawData || parsed.data?.values || parsed.data || [])
      : coerce(window.currentDataArray || window.originalData || window.data || [])
    ).filter((v) => v !== null && Number.isFinite(v));

    if (!values.length) return null;

    const n    = values.length;
    const mean = values.reduce((a, b) => a + b, 0) / n;
    const sd   = Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1));
    const srt  = [...values].sort((a, b) => a - b);
    const med  = srt[Math.floor(n * 0.5)];
    const q1   = srt[Math.floor(n * 0.25)];
    const q3   = srt[Math.floor(n * 0.75)];
    const iqr  = q3 - q1;
    let skew = null, kurt = null;
    if (n >= 3 && sd > 0) skew = (n / ((n - 1) * (n - 2))) * values.reduce((a, v) => a + ((v - mean) / sd) ** 3, 0);
    if (n >= 4 && sd > 0) kurt = ((n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3))) * values.reduce((a, v) => a + ((v - mean) / sd) ** 4, 0) - (3 * (n - 1) ** 2) / ((n - 2) * (n - 3));

    const varName = (parsed && (parsed.column || parsed.variableName || parsed.variable || parsed.colName)) || this.variableName || 'Variable';
    const f = (v, dp = 3) => (v === null || !Number.isFinite(v)) ? 'N/A' : Number(v).toFixed(dp);

    return { n, varName, mean, sd, med, q1, q3, iqr, min: srt[0], max: srt[n-1], skew, kurt, f };
  },

  /**
   * Read live DOM / window values from the active view so the AI can
   * comment on the exact state the user sees (slider positions, results).
   */
  _collectViewData(view) {
    const el  = (id) => document.getElementById(id);
    const txt = (id) => { const e = el(id); return e ? (e.textContent || e.value || '').trim() : null; };
    const val = (id) => { const e = el(id); return e ? e.value : null; };
    const d   = {};

    if (view === 'histogram') {
      d.binMethod      = val('binningMethod');
      d.numBins        = val('numBins');
      d.showNormalCurve = el('showNormalCurve')?.checked ? 'yes' : 'no';
      d.leftTrunc      = val('leftTruncation');
      d.rightTrunc     = val('rightTruncation');
      d.remainingN     = txt('remainingN');
      d.mean           = txt('stat-mean');
      d.stddev         = txt('stat-stddev');
      d.skewness       = txt('stat-skewness');
      d.kurtosis       = txt('stat-kurtosis');
      d.min            = txt('stat-min');
      d.q25            = txt('stat-q25');
      d.median         = txt('stat-median');
      d.q75            = txt('stat-q75');
      d.max            = txt('stat-max');
    }

    if (view === 'kernel') {
      d.kernelType = val('kernelType');
      d.bandwidth  = val('bandwidth');
      d.mean       = txt('statMean');
      d.stddev     = txt('statStdDev');
      d.min        = txt('statMin');
      d.max        = txt('statMax');
    }

    if (view === 'cdf') {
      d.distributionOverlay = val('distribution-select') || 'none';
      d.q1     = txt('q1-value');
      d.median = txt('median-value');
      d.avg    = txt('avg-value');
      d.q3     = txt('q3-value');
      d.p95    = txt('p95-value');
      d.currentX  = txt('x-value');
      d.currentFx = txt('probability');
    }

    if (view === 'percentile') {
      d.percentileQueried = val('percentile-value') || val('percentile-slider');
      d.result = txt('arrow-text');
      const active = document.querySelector('.method-option.active, [data-method].active');
      d.method = active?.dataset?.method || null;
    }

    if (view === 'normality' && window.currentNormalityResults) {
      d.tests     = window.currentNormalityResults;
      d.passCount = txt('pass-count');
      d.failCount = txt('fail-count');
      d.alpha     = txt('significance');
    }

    if (view === 'outliers') {
      d.outlierSummary = txt('outlierCount');
      const mBtn = document.querySelector('.method-btn.active, [class*="method"][class*="active"]');
      d.method = mBtn?.textContent?.trim() || null;
    }

    if (view === 'confidence') {
      d.lcl          = txt('stat-lcl');
      d.center       = txt('stat-center');
      d.ucl          = txt('stat-ucl');
      d.confidenceLevel = txt('stat-confidence');
      d.method       = txt('stat-method');
      d.pointEstimate = txt('point-estimate');
      d.marginError  = txt('margin-error');
    }

    if (view === 'qqplot') {
      Object.assign(d, this._readQqPlotState(document));
    }

    if (view === 'transformations' && window.currentTransformationState) {
      Object.assign(d, window.currentTransformationState);
    }

    if (view === 'boxplot') {
      d.footerNote = txt('boxplot-footer');
    }

    if (view === 'by-group' || (typeof view === 'string' && view.startsWith('by-group-'))) {
      const ctx = globalThis.__byGroupAiContext;
      if (ctx) {
        d.variable = ctx.variable;
        d.groupingColumn = ctx.groupingColumn;
        d.activeTab = ctx.activeTab;
        d.groupCount = ctx.groupCount;
        d.totalRows = ctx.totalRows;
        d.groups = ctx.groups;
        d.normality = ctx.normality;
      }
    }

    return d;
  },

  /**
   * Write the current page's live in-memory data to localStorage so that
   * any iframe spawned for export or AI analysis picks up the correct data
   * rather than a stale or sample-data fallback.
   *
   * Priority: live window globals → DOM stat cells → existing localStorage.
   * If nothing is found, localStorage is left unchanged.
   */
  _syncLiveDataToStorage() {
    try {
      if (this.module === 'univariate' && this._persistActiveRowFilterPayload('univariate', 'univariateResults')) {
        return;
      }
      // 1. Try live in-memory arrays (set by individual view pages after data loads)
      const coerce = (arr) => {
        if (!Array.isArray(arr)) return [];
        const src = Array.isArray(arr[0]) ? arr.map((r) => (Array.isArray(r) ? r[0] : r)) : arr;
        return src.map((v) => (v === null || v === undefined || v === '' ? null : Number(v)))
                  .filter((v) => v === null || Number.isFinite(v));
      };

      const liveValues = coerce(
        window.currentDataArray || window.originalData || window.currentData || window.data || []
      ).filter((v) => v !== null && Number.isFinite(v));

      if (!liveValues.length) return;   // nothing to write — leave storage as-is

      // 2. Get variable name from the header or page globals
      const varName = this.variableName ||
        document.getElementById('headerVariableName')?.textContent?.trim() ||
        window.currentVariableName || 'Variable';

      // 3. Merge into existing stored object so we don't lose keys other views need
      let existing = {};
      try { const r = sessionStorage.getItem('univariateResults') || localStorage.getItem('univariateResults'); if (r) existing = JSON.parse(r); } catch (_) {}
      const {
        rowFilterActive: _rowFilterActive,
        columnFilters: _columnFilters,
        sourceRows: _sourceRows,
        usedRows: _usedRows,
        ...existingClean
      } = existing || {};

      const fresh = {
        ...existingClean,
        values:       liveValues,
        rawData:      liveValues,
        data:         liveValues,
        variableName: varName,
        column:       varName,
        colName:      varName,
        rowFilterActive: false,
        _syncedAt:    Date.now()
      };

      localStorage.setItem('univariateResults', JSON.stringify(fresh));
      try { sessionStorage.setItem('univariateResults', JSON.stringify(fresh)); } catch (_) {}
    } catch (_) {}
  },

  // ── Prompt builders ──────────────────────────────────────────────────────

  /**
   * Spin a hidden iframe for every non-hypothesis univariate view, wait for
   * the page to render its results (data loads from localStorage), extract
   * the key values, then resolve with the aggregated object.
   *
   * @param {Function} onProgress  - called with (completed, total, viewLabel)
   * @returns {Promise<Object>}    - same shape as _collectAllViewsData()
   */
  async _collectAllViewsViaIframes(onProgress) {
    const views = [
      { id: 'histogram',  url: 'univariate/histogram-standalone-v2.html'     },
      { id: 'boxplot',    url: 'univariate/boxplot-standalone.html'        },
      { id: 'cdf',        url: 'univariate/cumulative-distribution.html'   },
      { id: 'percentile', url: 'univariate/percentile-standalone.html'     },
      { id: 'kernel',     url: 'univariate/kernel-standalone.html'         },
      { id: 'outliers',   url: 'univariate/outliers-standalone.html'       },
      { id: 'normality',  url: 'univariate/normality-standalone.html'      },
      { id: 'qqplot',     url: 'univariate/qqplot-standalone.html'         },
      { id: 'transformations', url: 'univariate/transformations.html'      },
      { id: 'confidence', url: 'univariate/confidence-standalone.html'     }
    ];
    const labels = {
      histogram:'Histogram', boxplot:'Box Plot & Outliers', cdf:'CDF', percentile:'Percentiles',
      kernel:'Kernel', outliers:'Outliers', normality:'Tests',
      qqplot:'PP/QQ', transformations:'Transformations', confidence:'Confidence Intervals', hypothesis:'One-Sample Test'
    };

    const total = views.length;
    let done = 0;
    const allData = {};

    // Ensure iframes see the current session's data, not a stale fallback
    this._syncLiveDataToStorage();

    // Read the live data payload once so all iframes get the same injection
    let liveData = null;
    try { const r = localStorage.getItem('univariateResults'); if (r) liveData = JSON.parse(r); } catch (_) {}

    // Run in parallel batches of 3 to keep it fast without hammering the browser
    const batchSize = 3;
    for (let i = 0; i < views.length; i += batchSize) {
      const batch = views.slice(i, i + batchSize);
      await Promise.all(batch.map(async (view) => {
        const url = this.resolveDialogUrl(view.url);
        const data = await this._captureViewDataFromIframe(url, view.id, liveData);
        if (data && Object.keys(data).length) allData[view.id] = data;
        done++;
        if (onProgress) onProgress(done, total, labels[view.id] || view.id);
      }));
    }

    return allData;
  },

  /**
   * Load one view URL in a hidden iframe, wait for results to render,
   * then extract the data values from its document / window.
   * Resolves with null on timeout or error.
   *
   * @param {string} url
   * @param {string} viewId
   * @returns {Promise<Object|null>}
   */
  _captureViewDataFromIframe(url, viewId, liveData) {
    return new Promise((resolve) => {
      const iframe = document.createElement('iframe');
      iframe.style.cssText = 'position:fixed;left:-99999px;top:-99999px;width:1360px;height:900px;opacity:0;pointer-events:none;';
      iframe.setAttribute('aria-hidden', 'true');
      let settled = false;

      const finish = (data) => {
        if (settled) return;
        settled = true;
        try { iframe.remove(); } catch (_) {}
        resolve(data);
      };

      const tryExtract = (startedAt) => {
        try {
          const doc = iframe.contentDocument;
          const win = iframe.contentWindow;
          if (!doc || !win) return finish(null);

          // Wait until the results are visible or the page has had enough time
          const resultsReady = !!(
            doc.querySelector('.results-container.show, .main-content, .right-col') &&
            (doc.querySelector('svg, canvas, .highcharts-root, table') ||
             (Date.now() - startedAt) > 5000)
          );

          if (resultsReady || (Date.now() - startedAt) > 9000) {
            finish(this._extractViewDataFromIframe(doc, win, viewId));
          } else {
            setTimeout(() => tryExtract(startedAt), 300);
          }
        } catch (_) {
          finish(null);
        }
      };

      iframe.addEventListener('load', () => {
        // Inject live data to override any sample-data fallback loaded by the page
        try {
          if (liveData && typeof iframe.contentWindow.handleDataReceived === 'function') {
            iframe.contentWindow.handleDataReceived(liveData);
          }
        } catch (_) {}
        setTimeout(() => tryExtract(Date.now()), liveData ? 1800 : 800);
      }, { once: true });
      setTimeout(() => finish(null), 12000);   // hard cap per view

      iframe.src = url;
      document.body.appendChild(iframe);
    });
  },

  /**
   * Read DOM elements and window globals from an iframe's document/window.
   * Mirror of _collectViewData but operates on an external doc/win pair.
   */
  _extractViewDataFromIframe(doc, win, viewId) {
    const txt = (id) => { const e = doc.getElementById(id); return e ? (e.textContent || '').trim() || null : null; };
    const val = (id) => { const e = doc.getElementById(id); return e ? e.value || null : null; };
    const d   = {};

    if (viewId === 'histogram') {
      d.mean      = txt('stat-mean');
      d.stddev    = txt('stat-stddev');
      d.skewness  = txt('stat-skewness');
      d.kurtosis  = txt('stat-kurtosis');
      d.min       = txt('stat-min');
      d.q25       = txt('stat-q25');
      d.median    = txt('stat-median');
      d.q75       = txt('stat-q75');
      d.max       = txt('stat-max');
      d.binMethod = val('binningMethod');
      d.numBins   = val('numBins');
      d.remainingN = txt('remainingN');
      d.showNormalCurve = doc.getElementById('showNormalCurve')?.checked ? 'yes' : 'no';
    }

    if (viewId === 'kernel') {
      d.kernelType = val('kernelType');
      d.bandwidth  = val('bandwidth');
      d.mean       = txt('statMean');
      d.stddev     = txt('statStdDev');
      d.min        = txt('statMin');
      d.max        = txt('statMax');
    }

    if (viewId === 'cdf') {
      d.q1              = txt('q1-value');
      d.median          = txt('median-value');
      d.avg             = txt('avg-value');
      d.q3              = txt('q3-value');
      d.p95             = txt('p95-value');
      d.distributionOverlay = val('distribution-select') || 'none';
    }

    if (viewId === 'percentile') {
      d.percentileQueried = val('percentile-value') || val('percentile-slider');
      d.result   = txt('arrow-text');
      const active = doc.querySelector('.method-option.active, [data-method].active');
      d.method   = active?.dataset?.method || null;
    }

    if (viewId === 'normality') {
      d.passCount = txt('pass-count');
      d.failCount = txt('fail-count');
      d.alpha     = txt('significance');
      if (win.currentNormalityResults) d.tests = win.currentNormalityResults;
      if (win.currentNormalityMeta) d.meta = win.currentNormalityMeta;
      if (win.currentNormalityMeta && Number.isFinite(win.currentNormalityMeta.alpha)) d.alphaValue = win.currentNormalityMeta.alpha;
    }

    if (viewId === 'outliers') {
      d.summary = txt('outlierCount');
      const mBtn = doc.querySelector('.method-btn.active, button[class*="method"][class*="active"]');
      d.method  = mBtn?.textContent?.trim() || null;
      if (win.currentOutliersData) {
        const od = win.currentOutliersData;
        d.numeric = od;
        d.count       = od.outliers?.length ?? od.count;
        d.method      = od.method || d.method;
        if (od.bounds) { d.lowerBound = od.bounds.lower; d.upperBound = od.bounds.upper; }
      }
    }

    if (viewId === 'confidence') {
      d.lcl            = txt('stat-lcl');
      d.ucl            = txt('stat-ucl');
      d.center         = txt('stat-center');
      d.confidenceLevel = txt('stat-confidence');
      d.method         = txt('stat-method');
      d.pointEstimate  = txt('point-estimate');
      d.marginError    = txt('margin-error');
      if (win.currentCIResults) {
        const ci = win.currentCIResults;
        d.numeric = ci;
        d.level  = ci.level;
        d.method = ci.method || d.method;
        d.estimate = ci.estimate;
      }
    }

    if (viewId === 'qqplot') {
      Object.assign(d, this._readQqPlotState(doc));
    }

    if (viewId === 'transformations' && win.currentTransformationState) {
      Object.assign(d, win.currentTransformationState);
    }

    if (viewId === 'boxplot') {
      d.footerNote = txt('boxplot-footer');
    }

    // Return null if nothing was captured (page didn't load results)
    return Object.values(d).some((v) => v !== null && v !== undefined) ? d : null;
  },

  /**
   * Collect results from ALL views that have been computed this session.
   * Works regardless of which view is currently active — reads every
   * available global and DOM element across the full univariate suite.
   */
  _collectAllViewsData() {
    const el  = (id) => document.getElementById(id);
    const txt = (id) => { const e = el(id); return e ? (e.textContent || '').trim() || null : null; };
    const val = (id) => { const e = el(id); return e ? e.value || null : null; };
    const out = {};

    // ── Histogram ─────────────────────────────────────────────────────────
    const histMean = txt('stat-mean');
    if (histMean) {
      out.histogram = {
        binMethod:     val('binningMethod'),
        numBins:       val('numBins'),
        normalOverlay: el('showNormalCurve')?.checked ? 'yes' : 'no',
        leftTrunc:     val('leftTruncation'),
        rightTrunc:    val('rightTruncation'),
        remainingN:    txt('remainingN'),
        mean:          histMean,
        stddev:        txt('stat-stddev'),
        skewness:      txt('stat-skewness'),
        kurtosis:      txt('stat-kurtosis'),
        min:           txt('stat-min'),
        q25:           txt('stat-q25'),
        median:        txt('stat-median'),
        q75:           txt('stat-q75'),
        max:           txt('stat-max')
      };
    }

    // ── Kernel density ────────────────────────────────────────────────────
    const kdeMean = txt('statMean');
    if (kdeMean) {
      out.kernel = {
        kernelType: val('kernelType'),
        bandwidth:  val('bandwidth'),
        mean:       kdeMean,
        stddev:     txt('statStdDev'),
        min:        txt('statMin'),
        max:        txt('statMax')
      };
    }

    // ── CDF ───────────────────────────────────────────────────────────────
    const cdfQ1 = txt('q1-value');
    if (cdfQ1) {
      out.cdf = {
        distributionOverlay: val('distribution-select') || 'none',
        q1:      cdfQ1,
        median:  txt('median-value'),
        avg:     txt('avg-value'),
        q3:      txt('q3-value'),
        p95:     txt('p95-value'),
        currentX:  txt('x-value'),
        currentFx: txt('probability')
      };
    }

    // ── Percentile ────────────────────────────────────────────────────────
    const pctResult = txt('arrow-text');
    if (pctResult) {
      const activeMethod = document.querySelector('.method-option.active, [data-method].active');
      out.percentile = {
        percentileQueried: val('percentile-value') || val('percentile-slider'),
        result:  pctResult,
        method:  activeMethod?.dataset?.method || null
      };
    }

    // ── Normality ─────────────────────────────────────────────────────────
    if (window.currentNormalityResults || window.currentNormalityMeta) {
      out.normality = {
        alpha:      window.currentNormalityMeta && window.currentNormalityMeta.alpha,
        alphaValue: window.currentNormalityMeta && window.currentNormalityMeta.alpha,
        meta:       window.currentNormalityMeta || null,
        passCount:  txt('pass-count'),
        failCount:  txt('fail-count'),
        tests:      window.currentNormalityResults
      };
    }

    // ── Outliers ──────────────────────────────────────────────────────────
    const outlierSummary = txt('outlierCount');
    if (outlierSummary) {
      const mBtn = document.querySelector('.method-btn.active, [class*="method"][class*="active"]');
      out.outliers = {
        summary: outlierSummary,
        method:  mBtn?.textContent?.trim() || null
      };
    }
    if (window.currentOutliersData) {
      const od = window.currentOutliersData;
      out.outliers = out.outliers || {};
      out.outliers.numeric = od;
      out.outliers.count  = od.outliers?.length ?? od.count;
      out.outliers.method = od.method || out.outliers.method;
      if (od.bounds) { out.outliers.lowerBound = od.bounds.lower; out.outliers.upperBound = od.bounds.upper; }
    }

    // ── Confidence intervals ───────────────────────────────────────────────
    const ciLcl = txt('stat-lcl');
    if (ciLcl) {
      out.confidence = {
        lcl:              ciLcl,
        center:           txt('stat-center'),
        ucl:              txt('stat-ucl'),
        confidenceLevel:  txt('stat-confidence'),
        method:           txt('stat-method'),
        pointEstimate:    txt('point-estimate'),
        marginError:      txt('margin-error')
      };
    }
    if (window.currentCIResults) {
      const ci = window.currentCIResults;
      out.confidence = out.confidence || {};
      out.confidence.numeric = ci;
      Object.assign(out.confidence, {
        level: ci.level, method: ci.method, estimate: ci.estimate, side: ci.side, parameter: ci.parameter
      });
    }

    // ── QQ / PP ───────────────────────────────────────────────────────────
    const qqState = this._readQqPlotState(document);
    if (document.querySelector('input[name="plotType"], input[name="referenceDistribution"], #distributionSelect')) {
      out.qqplot = qqState;
    }

    if (window.currentTransformationState) {
      out.transformations = window.currentTransformationState;
    }

    return out;
  },

  _correlationViewLabels() {
    return {
      'correlation-matrix': 'Matrix',
      'correlation-network': 'Network',
      'partial-correlations': 'Partial',
      reliability: 'Reliability',
      'taylor-diagram': 'Taylor Diagram',
      'descriptive-stats': 'Descriptives',
      'correlation-by-group': 'By Group',
      'correlation-by-group-similarity': 'Similarity Profile™',
      correlations: 'Correlations'
    };
  },

  _getCorrelationDataset() {
    let payload = window.correlationData || null;
    if (!payload) {
      try {
        const stored = sessionStorage.getItem('correlationData');
        if (stored) payload = JSON.parse(stored);
      } catch (e) {}
    }
    if (!payload) {
      try {
        const stored = localStorage.getItem('correlationData') || localStorage.getItem('correlationResults');
        if (stored) payload = JSON.parse(stored);
      } catch (e) {}
    }
    if (!payload || !Array.isArray(payload.headers) || !Array.isArray(payload.data)) return null;
    const headers = payload.headers.slice();
    const rows = payload.data
      .map((row) => headers.map((header) => this._toFiniteNumber(this._rowField(row, header))))
      .filter((row) => row.some((value) => Number.isFinite(value)));
    if (!headers.length || !rows.length) return null;
    return { headers, rows, raw: payload };
  },

  _pearsonFromPairs(x, y) {
    if (typeof StatisticoCorrelationStats !== 'undefined' && StatisticoCorrelationStats.pearson) {
      const result = StatisticoCorrelationStats.pearson(x, y);
      if (!result) return null;
      return {
        r: Number.isFinite(result.r) ? result.r : null,
        n: Number.isFinite(result.n) ? result.n : 0,
        p: Number.isFinite(result.p) ? result.p : null,
        reason: result.reason || null
      };
    }
    const pairs = x.map((xi, i) => [this._toFiniteNumber(xi), this._toFiniteNumber(y[i])]).filter(([xi, yi]) => xi != null && yi != null);
    const n = pairs.length;
    if (n < 2) return null;
    const xs = pairs.map((p) => p[0]);
    const ys = pairs.map((p) => p[1]);
    const mx = xs.reduce((a, b) => a + b, 0) / n;
    const my = ys.reduce((a, b) => a + b, 0) / n;
    const num = xs.reduce((acc, xi, i) => acc + (xi - mx) * (ys[i] - my), 0);
    const den = Math.sqrt(xs.reduce((acc, xi) => acc + (xi - mx) ** 2, 0) * ys.reduce((acc, yi) => acc + (yi - my) ** 2, 0));
    if (!den) return null;
    return { r: num / den, n };
  },

  _toFiniteNumber(value) {
    if (value == null || value === '') return null;
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    const n = parseFloat(String(value).replace(/,/g, '').replace(/^\uFEFF/, '').trim());
    return Number.isFinite(n) ? n : null;
  },

  _rowField(row, header) {
    if (!row || header == null) return undefined;
    if (Object.prototype.hasOwnProperty.call(row, header)) return row[header];
    const wanted = String(header).replace(/^\uFEFF/, '').trim();
    for (const key of Object.keys(row)) {
      if (String(key).replace(/^\uFEFF/, '').trim() === wanted) return row[key];
    }
    return row[header];
  },

  _fmtCorrP(p) {
    if (!Number.isFinite(p)) return 'N/A';
    if (p < 0.001) return '<.001';
    return p.toFixed(3);
  },

  _corrPValue(r, df) {
    if (typeof StatisticoCorrelationStats !== 'undefined' && StatisticoCorrelationStats.twoSidedTPValue) {
      return StatisticoCorrelationStats.twoSidedTPValue(r, df);
    }
    if (!Number.isFinite(r) || !Number.isFinite(df) || df <= 0) return null;
    if (Math.abs(r) === 1) return 0;
    const t = r * Math.sqrt(df / (1 - r * r));
    if (!Number.isFinite(t)) return null;
    if (typeof jStat !== 'undefined' && jStat.studentt && typeof jStat.studentt.cdf === 'function') {
      return 2 * jStat.studentt.cdf(-Math.abs(t), df);
    }
    const z = Math.abs(t);
    const tt = 1 / (1 + 0.2316419 * z);
    const d = 0.3989423 * Math.exp(-z * z / 2);
    const tail = d * tt * (0.3193815 + tt * (-0.3565638 + tt * (1.781478 + tt * (-1.821256 + tt * 1.330274))));
    return Math.min(1, Math.max(0, 2 * tail));
  },

  _invertSquareMatrix(matrix) {
    const n = matrix.length;
    const tryInvert = (src) => {
      const aug = src.map((row, i) => row.concat(Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))));
      for (let i = 0; i < n; i++) {
        let maxRow = i;
        for (let k = i + 1; k < n; k++) {
          if (Math.abs(aug[k][i]) > Math.abs(aug[maxRow][i])) maxRow = k;
        }
        [aug[i], aug[maxRow]] = [aug[maxRow], aug[i]];
        if (Math.abs(aug[i][i]) < 1e-12) throw new Error('singular');
        const pivot = aug[i][i];
        for (let j = 0; j < 2 * n; j++) aug[i][j] /= pivot;
        for (let k = 0; k < n; k++) {
          if (k === i) continue;
          const factor = aug[k][i];
          for (let j = 0; j < 2 * n; j++) aug[k][j] -= factor * aug[i][j];
        }
      }
      return aug.map((row) => row.slice(n));
    };
    const regularize = (eps) => matrix.map((row, i) => row.map((v, j) => v + (i === j ? eps : 0)));
    try { return tryInvert(regularize(1e-6)); } catch (_e) {
      return tryInvert(regularize(1e-4));
    }
  },

  _getPartialSelectedPair() {
    if (window.partialSelectedPair?.x && window.partialSelectedPair?.y) return window.partialSelectedPair;
    try {
      const saved = JSON.parse(sessionStorage.getItem('partialSelectedPair') || 'null');
      if (saved?.x && saved?.y) return saved;
    } catch (_e) {}
    return null;
  },

  _setPartialSelectedPair(x, y) {
    if (!x || !y || x === y) return;
    const pair = { x, y };
    window.partialSelectedPair = pair;
    try { sessionStorage.setItem('partialSelectedPair', JSON.stringify(pair)); } catch (_e) {}
  },

  _partialComparisonOnCompleteCases(source, xName, yName, controlNames) {
    const controls = (controlNames || []).filter((name) => name && name !== xName && name !== yName);
    const dataRows = source?.raw?.data || source?.data;
    if (!dataRows || !xName || !yName) return null;
    if (typeof StatisticoCorrelationStats === 'undefined' || !StatisticoCorrelationStats.partialCorrelation) return null;
    const computed = StatisticoCorrelationStats.partialCorrelation(dataRows, xName, yName, controls);
    if (!computed) return null;
    const unadj = computed.unadjusted || {};
    const result = {
      x: xName,
      y: yName,
      controls,
      n: computed.n,
      headerRows: Array.isArray(dataRows) ? dataRows.length : computed.n,
      q: computed.q,
      droppedControls: computed.droppedControls || [],
      unadjusted: { r: unadj.r, p: unadj.p, df: unadj.df, n: unadj.n },
      partial: {
        r: Number.isFinite(computed.r) ? computed.r : null,
        p: Number.isFinite(computed.p) ? computed.p : null,
        df: computed.df,
        n: computed.n,
        reason: computed.reason || null
      }
    };
    result.deltaR = Number.isFinite(result.partial.r) && Number.isFinite(result.unadjusted.r)
      ? result.partial.r - result.unadjusted.r
      : null;
    result.change = this._describePartialChange(result);
    return result;
  },

  _analysisAlpha() {
    if (typeof document === 'undefined') return null;
    const el = document.getElementById('alpha') || document.getElementById('significance');
    if (!el) return null;
    const n = parseFloat(el.value || el.textContent);
    return Number.isFinite(n) && n > 0 && n < 1 ? n : null;
  },

  _describePartialChange(cmp) {
    const r0 = cmp?.unadjusted?.r;
    const r1 = cmp?.partial?.r;
    const p0 = cmp?.unadjusted?.p;
    const p1 = cmp?.partial?.p;
    if (!cmp?.controls?.length) {
      return { code: 'unadjusted', label: 'No controls applied; both values are the unadjusted correlation' };
    }
    if (!Number.isFinite(r0) || !Number.isFinite(r1)) {
      return { code: 'unknown', label: 'Change could not be classified' };
    }
    const abs0 = Math.abs(r0);
    const abs1 = Math.abs(r1);
    const small = 0.10;
    const threshold = typeof this._analysisAlpha === 'function' && this._analysisAlpha() != null ? this._analysisAlpha() : 0.05;
    const sig0 = Number.isFinite(p0) && p0 < threshold;
    const sig1 = Number.isFinite(p1) && p1 < threshold;
    if (r0 * r1 < 0 && abs0 >= 0.05 && abs1 >= 0.05) {
      return { code: 'sign-reversal', label: 'Sign reversal after adjustment' };
    }
    if (abs0 < small && !sig0 && (abs1 >= small || sig1)) {
      return { code: 'emerges', label: 'Association emerges after adjustment' };
    }
    if ((abs0 >= small || sig0) && abs1 < small && !sig1) {
      return { code: 'disappears', label: 'Association attenuates to near zero after adjustment' };
    }
    if (abs1 > abs0 + 0.05) {
      return { code: 'strengthens', label: 'Association strengthens after adjustment' };
    }
    if (abs1 < abs0 - 0.05) {
      return { code: 'weakens', label: 'Association weakens after adjustment' };
    }
    return { code: 'persists', label: 'Association is similar after adjustment' };
  },

  _computePartialInsightData(dataset, controls, excluded, selectedPair) {
    if (!dataset) return { controls: controls || [], excluded: excluded || [], selected: null, others: [] };
    const analysisVars = dataset.headers.filter((name) => !(controls || []).includes(name) && !(excluded || []).includes(name));
    const pairKey = (a, b) => [a, b].sort().join('\u0001');
    const comparisons = [];
    for (let i = 0; i < analysisVars.length; i++) {
      for (let j = i + 1; j < analysisVars.length; j++) {
        const cmp = this._partialComparisonOnCompleteCases(dataset, analysisVars[i], analysisVars[j], controls);
        if (cmp) comparisons.push(cmp);
      }
    }
    const score = (cmp) => {
      if ((controls || []).length) return Math.abs(cmp.deltaR || 0);
      return Math.abs(cmp.unadjusted?.r || 0);
    };
    comparisons.sort((a, b) => score(b) - score(a));
    let selected = null;
    if (selectedPair?.x && selectedPair?.y) {
      selected = comparisons.find((cmp) => pairKey(cmp.x, cmp.y) === pairKey(selectedPair.x, selectedPair.y))
        || this._partialComparisonOnCompleteCases(dataset, selectedPair.x, selectedPair.y, controls);
    }
    if (!selected) selected = comparisons[0] || null;
    const others = comparisons.filter((cmp) => !selected || pairKey(cmp.x, cmp.y) !== pairKey(selected.x, selected.y)).slice(0, 4);
    return {
      controls: controls || [],
      excluded: excluded || [],
      selected,
      selectedByUser: !!(selectedPair?.x && selectedPair?.y && selected && pairKey(selected.x, selected.y) === pairKey(selectedPair.x, selectedPair.y)),
      others,
      headerRows: dataset.raw?.data?.length || dataset.rows?.length || null
    };
  },

  _computeCorrelationMatrixData(dataset) {
    if (!dataset) return null;
    const cols = dataset.headers.map((_, idx) => dataset.rows.map((row) => row[idx]));
    const pairs = [];
    for (let i = 0; i < dataset.headers.length; i += 1) {
      for (let j = i + 1; j < dataset.headers.length; j += 1) {
        const result = this._pearsonFromPairs(cols[i], cols[j]);
        if (result) {
          pairs.push({
            x: dataset.headers[i],
            y: dataset.headers[j],
            r: result.r,
            abs: Number.isFinite(result.r) ? Math.abs(result.r) : null,
            n: result.n,
            p: Number.isFinite(result.p) ? result.p : null,
            reason: result.reason || null
          });
        }
      }
    }
    const ranked = pairs.filter((pair) => Number.isFinite(pair.r)).sort((a, b) => b.abs - a.abs);
    const avgAbs = ranked.length ? ranked.reduce((acc, p) => acc + p.abs, 0) / ranked.length : null;
    return { pairs, strongest: ranked.slice(0, 10), avgAbs };
  },

  _computeCorrelationDescriptives(dataset) {
    if (!dataset) return [];
    const f = (v, d = 3) => Number.isFinite(v) ? Number(v).toFixed(d) : 'N/A';
    return dataset.headers.map((header, idx) => {
      const values = dataset.rows.map((row) => row[idx]).filter((v) => Number.isFinite(v));
      const n = values.length;
      if (!n) return { variable: header, n: 0 };
      const sorted = values.slice().sort((a, b) => a - b);
      const moments = (typeof StatisticoCorrelationStats !== 'undefined' && StatisticoCorrelationStats.sampleMoments)
        ? StatisticoCorrelationStats.sampleMoments(values)
        : null;
      const mean = moments && Number.isFinite(moments.mean) ? moments.mean : values.reduce((a, b) => a + b, 0) / n;
      const sd = moments && Number.isFinite(moments.sd) ? moments.sd : (n > 1 ? Math.sqrt(values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1)) : 0);
      const median = n % 2 === 0 ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2 : sorted[Math.floor(n / 2)];
      const skew = moments ? (moments.skew == null ? NaN : moments.skew) : (n >= 3 && sd > 0
        ? (n / ((n - 1) * (n - 2))) * values.reduce((acc, v) => acc + ((v - mean) / sd) ** 3, 0)
        : NaN);
      return {
        variable: header, n, mean: f(mean), sd: f(sd),
        min: f(sorted[0]), median: f(median), max: f(sorted[n - 1]), skew: f(skew)
      };
    });
  },

  _computeCorrelationReliability(dataset) {
    if (!dataset || dataset.headers.length < 2 || dataset.rows.length < 2) return null;
    const completeRows = dataset.rows.filter((row) => row.every((value) => Number.isFinite(value)));
    if (completeRows.length < 2) return null;
    const variance = (arr) => {
      if (!arr || arr.length < 2) return NaN;
      const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
      return arr.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (arr.length - 1);
    };
    const itemVars = dataset.headers.map((_, idx) => variance(completeRows.map((row) => row[idx])));
    const totalScores = completeRows.map((row) => row.reduce((acc, v) => acc + v, 0));
    const totalVar = variance(totalScores);
    const k = dataset.headers.length;
    const alpha = Number.isFinite(totalVar) && totalVar > 0 && itemVars.every(Number.isFinite)
      ? (k / (k - 1)) * (1 - itemVars.reduce((a, b) => a + b, 0) / totalVar)
      : NaN;
    const matrix = this._computeCorrelationMatrixData(dataset);
    const finitePairs = (matrix?.pairs || []).filter((p) => Number.isFinite(p.r));
    const avgR = finitePairs.length ? finitePairs.reduce((acc, p) => acc + p.r, 0) / finitePairs.length : NaN;
    const standardizedAlpha = Number.isFinite(avgR) ? (k * avgR) / (1 + (k - 1) * avgR) : NaN;
    return { alpha, standardizedAlpha, items: k, subjects: completeRows.length };
  },

  _collectAllCorrelationViewsData() {
    const dataset = this._getCorrelationDataset();
    if (!dataset) return null;
    const matrix = this._computeCorrelationMatrixData(dataset);
    const descriptives = this._computeCorrelationDescriptives(dataset);
    const reliability = this._computeCorrelationReliability(dataset);
    const threshold = Number(document.getElementById('networkThresholdSlider')?.value || window.networkThreshold || 0.3);
    const connectedNames = new Set();
    (matrix?.pairs || []).forEach((pair) => {
      if (pair.abs >= threshold) {
        connectedNames.add(pair.x);
        connectedNames.add(pair.y);
      }
    });
    let savedPartialRoles = null;
    try { savedPartialRoles = JSON.parse(sessionStorage.getItem('partialCorrelationRoles') || 'null'); } catch (e) {}
    const controls = (Array.isArray(window.partialControlVariables) ? window.partialControlVariables
      : Array.isArray(savedPartialRoles?.controls) ? savedPartialRoles.controls
      : Array.from(document.querySelectorAll('#controlCheckboxes input[type="checkbox"]:checked')))
        .map((input) => typeof input === 'string' ? input : (input.value || input.dataset?.varName || input.parentElement?.textContent?.trim()))
        .filter(Boolean);
    const excluded = Array.isArray(window.partialExcludedVariables) ? window.partialExcludedVariables
      : Array.isArray(savedPartialRoles?.excluded) ? savedPartialRoles.excluded
      : [];
    const pca = window.pcaData ? {
      firstComponentVariance: window.pcaData.firstComponentVariance,
      eigenvalues: window.pcaData.eigenvalues
    } : null;
    const selectedPair = this._getPartialSelectedPair();
    return {
      data: { variables: dataset.headers, rows: dataset.rows.length },
      matrix,
      network: {
        threshold,
        connected: connectedNames.size,
        disconnected: dataset.headers.filter((name) => !connectedNames.has(name))
      },
      descriptives,
      partial: this._computePartialInsightData(dataset, controls, excluded, selectedPair),
      reliability,
      pca
    };
  },

  _formatCorrelationViewsData(allData) {
    if (!allData) return null;
    const f = (value, digits = 3) => Number.isFinite(Number(value)) ? Number(value).toFixed(digits) : 'N/A';
    const lines = [];
    lines.push(`[ Data ] Variables=${allData.data.variables.length}; Rows=${allData.data.rows}`);
    if (allData.matrix) {
      lines.push('[ Matrix ]');
      lines.push(`  Pair count=${allData.matrix.pairs.length}; Average |r|=${f(allData.matrix.avgAbs)}`);
      allData.matrix.strongest.slice(0, 6).forEach((pair) => {
        lines.push(`  ${pair.x} vs ${pair.y}: r=${f(pair.r)}, n=${pair.n}`);
      });
    }
    if (allData.network) {
      lines.push('[ Network ]');
      lines.push(`  Threshold |r|>=${f(allData.network.threshold, 2)}; Connected variables=${allData.network.connected}; Disconnected=${allData.network.disconnected.join(', ') || 'none'}`);
    }
    if (allData.reliability) {
      lines.push('[ Reliability ]');
      lines.push(`  Cronbach alpha=${f(allData.reliability.alpha)}; Standardized alpha=${f(allData.reliability.standardizedAlpha)}; Items=${allData.reliability.items}; Subjects=${allData.reliability.subjects}`);
    }
    if (allData.pca) {
      lines.push('[ PCA / Taylor dimensionality cue ]');
      lines.push(`  First component variance=${f(allData.pca.firstComponentVariance, 1)}%; Eigenvalues=${(allData.pca.eigenvalues || []).slice(0, 6).map((v) => f(v, 2)).join(', ')}`);
    }
    if (allData.partial && (allData.partial.controls?.length || allData.partial.excluded?.length || allData.partial.selected)) {
      const p = allData.partial;
      const fc = (value) => Number.isFinite(Number(value)) ? Number(value).toFixed(3) : 'N/A';
      lines.push('[ Partial Correlations ]');
      lines.push(`  Header / filtered rows=${p.headerRows ?? allData.data.rows}`);
      lines.push(`  Control variables (${p.controls?.length || 0})=${p.controls?.length ? p.controls.join(', ') : 'none'}`);
      if (p.excluded?.length) lines.push(`  Excluded variables=${p.excluded.join(', ')}`);
      if (p.selected) {
        const s = p.selected;
        const source = p.selectedByUser ? 'selected by user' : 'largest change after adjustment';
        lines.push(`  PRIORITY PAIR (${source}): ${s.x} vs ${s.y}`);
        lines.push('  Same-observation comparison (complete cases on the pair AND all controls):');
        lines.push(`    Analysis N=${s.n}`);
        lines.push(`    Before adjustment: r=${fc(s.unadjusted.r)}, p=${this._fmtCorrP(s.unadjusted.p)}, df=${s.unadjusted.df}`);
        lines.push(`    After controlling for ${s.controls.length ? s.controls.join(', ') : 'no covariates'}: r=${fc(s.partial.r)}, p=${this._fmtCorrP(s.partial.p)}, df=${s.partial.df}`);
        lines.push(`    Change in r=${fc(s.deltaR)}`);
        if (s.change?.label) lines.push(`    Change pattern=${s.change.code}: ${s.change.label}`);
        lines.push('    Sample note: Both r values use the same complete-case observations. Only the partial r is adjusted.');
        if (p.headerRows && s.n !== p.headerRows) {
          lines.push(`    Use Analysis N=${s.n}, not the header row count ${p.headerRows}. The difference between the two r values is an adjustment effect, not a missing-data change.`);
        }
        lines.push('    A larger |partial r| is not automatically the preferable result. Interpretation depends on whether the selected controls are appropriate for the research question.');
      }
      if (p.others?.length) {
        lines.push('  Other adjusted pairs (same-N):');
        p.others.forEach((cmp) => {
          lines.push(`    ${cmp.x} vs ${cmp.y}: unadj r=${fc(cmp.unadjusted.r)} p=${this._fmtCorrP(cmp.unadjusted.p)} → partial r=${fc(cmp.partial.r)} p=${this._fmtCorrP(cmp.partial.p)} n=${cmp.n}`);
        });
      }
    }
    if (allData.descriptives?.length) {
      lines.push('[ Descriptives ]');
      allData.descriptives.slice(0, 8).forEach((d) => {
        lines.push(`  ${d.variable}: n=${d.n}, mean=${d.mean}, sd=${d.sd}, median=${d.median || 'N/A'}, range=[${d.min}, ${d.max}], skew=${d.skew || 'N/A'}`);
      });
    }
    return lines.join('\n');
  },

  /**
   * Serialise the collected cross-view data into a readable text block
   * for insertion into the AI prompt.
   */
  _formatAllViewsData(allData, f) {
    if (!allData || !Object.keys(allData).length) return null;
    const lines = [];

    if (allData.histogram) {
      const h = allData.histogram;
      lines.push('[ Histogram ]');
      if (h.mean)      lines.push(`  Mean=${h.mean}, SD=${h.stddev}, Skewness=${h.skewness}, Kurtosis=${h.kurtosis}`);
      if (h.min)       lines.push(`  Min=${h.min}, Q25=${h.q25}, Median=${h.median}, Q75=${h.q75}, Max=${h.max}`);
      if (h.binMethod) lines.push(`  Binning: ${h.binMethod}${h.numBins ? ', bins=' + h.numBins : ''}`);
      if (h.remainingN) lines.push(`  Data after truncation: n=${h.remainingN}`);
    }

    if (allData.kernel) {
      const k = allData.kernel;
      lines.push('[ Kernel Density ]');
      if (k.kernelType) lines.push(`  Kernel: ${k.kernelType}, Bandwidth: ${k.bandwidth}`);
      if (k.mean)       lines.push(`  Mean=${k.mean}, SD=${k.stddev}, Range=[${k.min}, ${k.max}]`);
    }

    if (allData.cdf) {
      const c = allData.cdf;
      lines.push('[ CDF ]');
      if (c.q1)   lines.push(`  Q1=${c.q1}, Median=${c.median}, Mean=${c.avg}, Q3=${c.q3}, P95=${c.p95}`);
      if (c.currentX && c.currentFx) lines.push(`  At x=${c.currentX}: F(x)=${c.currentFx}`);
      if (c.distributionOverlay && c.distributionOverlay !== 'none') lines.push(`  Overlay: ${c.distributionOverlay}`);
    }

    if (allData.percentile) {
      const p = allData.percentile;
      lines.push('[ Percentile ]');
      if (p.percentileQueried) lines.push(`  P${p.percentileQueried} = ${p.result} (method: ${p.method || 'unknown'})`);
    }

    if (allData.normality) {
      const n = allData.normality;
      lines.push('[ Normality Tests ]');
      lines.push(`  Alpha=${n.alpha || '0.05'}, Pass=${n.passCount || '?'}, Fail=${n.failCount || '?'}`);
      if (n.tests && typeof n.tests === 'object') {
        const rows = Array.isArray(n.tests) ? n.tests : Object.entries(n.tests).map(([name, row]) => Object.assign({ name }, row));
        rows.forEach((r) => {
          if (r?.pValue !== undefined && Number.isFinite(Number(r.pValue))) {
            const p = Number(r.pValue);
            const shown = p === 0 || p < 0.001 ? '<.001' : p.toFixed(3).replace(/^0(?=\.)/, '');
            const alpha = Number(n.alphaValue != null ? n.alphaValue : n.alpha);
            const below = Number.isFinite(alpha) ? p < alpha : null;
            const reading = below === null ? 'alpha not recorded' : (below ? 'p below alpha; evidence of departure on this test' : 'no clear evidence of departure on this test');
            lines.push(`  ${r.name || 'Test'}: p=${shown} → ${reading}`);
          }
        });
      }
    }

    if (allData.outliers) {
      const o = allData.outliers;
      lines.push('[ Outliers ]');
      const cnt = o.count ?? o.summary ?? '?';
      lines.push(`  Detected: ${cnt}${o.method ? ' (method: ' + o.method + ')' : ''}`);
      if (o.lowerBound !== undefined) lines.push(`  Bounds: [${f(o.lowerBound)}, ${f(o.upperBound)}]`);
    }

    if (allData.confidence) {
      const ci = allData.confidence;
      lines.push('[ Confidence Interval ]');
      const lcl = ci.lcl ?? ci.lower; const ucl = ci.ucl ?? ci.upper;
      if (lcl) lines.push(`  CI: [${f(lcl)}, ${f(ucl)}], level=${ci.confidenceLevel || ci.level || '95%'}, method=${ci.method || '?'}`);
      if (ci.pointEstimate || ci.estimate) lines.push(`  Estimate=${ci.pointEstimate || f(ci.estimate)}, Margin=${ci.marginError || '?'}`);
    }

    if (allData.transformations) {
      const t = allData.transformations;
      lines.push('[ Transformations ]');
      lines.push(`  Family: ${t.family || 'original'}${t.lambda != null ? ', λ=' + t.lambda : ''}`);
      if (t.blocked) lines.push(`  Blocked: ${t.blocked}`);
      else lines.push(`  Skewness ${t.skewFrom} → ${t.skewTo}; Shapiro–Wilk p ${t.pFrom} → ${t.pTo}`);
      lines.push('  Current charts stay fixed. Transformed charts and the comparison update. Bar labels are percents of the sample. Do not describe a kernel density on these histograms. A larger Shapiro–Wilk p is not proof of normality. Export does not replace the analyzed column.');
    }

    if (allData.qqplot) {
      const q = allData.qqplot;
      lines.push('[ QQ/PP Plot ]');
      const referenceName = q.referenceDistribution || q.distribution;
      lines.push(`  Type: ${q.plotType?.toUpperCase() || 'QQ'}, compared against: ${referenceName || 'the selected reference'}`);
      if (referenceName && String(referenceName).toLowerCase() !== 'normal') {
        lines.push(`  Judge this plot against ${referenceName}. Do not describe it as a normal-distribution check.`);
      }
    }

    return lines.join('\n');
  },

  /**
   * Controls reference for each view — passed to AI so it can describe
   * how the user interacts with this view.
   */
  _viewControlsDoc() {
    return {
      histogram: `Controls available: (1) Binning menu — Sturges, Scott, or Freedman–Diaconis chooses the bar count from the data; Custom keeps the count you set; (2) Bins stepper and slider, 2–100 — sets the bar count directly and switches Binning to Custom; (3) Normal, Mean, and Median checkboxes — reference marks. Normal uses this sample’s mean and standard deviation. There is no kernel-density curve on this chart; (4) Data Range — limits which observations are drawn. Reset restores the full range. The summary keeps n for the displayed sample; (5) Explore transformations — opens the Current versus Transformed comparison.`,
      transformations: `Current shows the original histogram and its normal Q–Q plot, and those charts stay fixed. Transformed, under its own heading, shows skewness and Shapiro–Wilk p for the current sample and then the transformed sample, followed by the transformed histogram and normal Q–Q plot. Family buttons: Original, Log, Square root, Box–Cox. Box–Cox puts λ, the value, Estimate λ, and Reset on that same row. Estimate λ searches −2 to 2 in steps of 0.05 by the Box–Cox profile log-likelihood. Bars are labeled with the percent of the sample. Q–Q hover values are shown to two decimals. Log, square root, and Box–Cox require every value to be positive and add no offset. Copy column, in the Transformed header, copies the transformed values to the clipboard. Original disables that copy.`,

      boxplot: `Two tabbed views under Box plot: (1) Box plot — stacked charts showing the full data range and the IQR-fence view together; (2) Outliers — the full outlier detection module (IQR, Z-Score, Grubbs, MAD) with scatter visualization and detail table. Switch tabs in the header bar.`,
      'boxplot-outliers': `Outliers tab of Box plot. Detection method buttons: IQR (1.5×IQR), Z-Score (|z| > 3), Grubbs, and MAD. By Index / By Value reorder the chart. Show Details opens the flagged-point list. A flag is a rule, not a decision to delete the row.`,

      cdf: `Controls available: (1) Distribution overlay dropdown (None / Normal / Log-Normal / Exponential / Uniform) — adds a theoretical CDF curve for visual comparison; (2) Toggle Distribution button — shows or hides the theoretical overlay; (3) Value slider (noUiSlider) — drag the marker along the x-axis to read F(x), the cumulative probability at any point; (4) Quartile shortcut cards (Q1, Median, Q3, P95) — click to jump the slider to those key positions.`,

      percentile: `Controls available: (1) Interpolation method radios (SAS / Excel-inclusive / Excel-exclusive / Nearest Rank) — different algorithms for computing a percentile from discrete data; (2) Percentile slider (0–100) — drag to query any percentile; (3) Percentile input field — type a value directly; (4) Preset buttons (P25, P50, P75, P90) — one-click common percentiles.`,

      kernel: `Controls available: (1) Kernel Type dropdown (Gaussian / Epanechnikov / Triangular / Uniform) — shape of the smoothing kernel; Gaussian is the standard choice; (2) Bandwidth slider (0.1–3) — controls smoothness: low bandwidth = spiky/noisy curve; high bandwidth = over-smoothed; (3) Reset button — returns bandwidth to auto-selected default.`,

      outliers: `Controls available: (1) Detection method buttons (IQR / Z-Score / Grubbs / MAD) — each uses a different statistical criterion; IQR uses 1.5×IQR fence; Z-Score uses standard deviation multiples; Grubbs is a formal significance test; MAD is robust to non-normality; (2) Sort order buttons (By Index / By Value) — reorder the outlier table; (3) Toggle Table button — show or hide the detailed outlier list.`,

      normality: `Controls available: (1) Alpha slider (0.01–0.15) — sets the significance threshold for all six tests simultaneously; drag left for stricter evidence of non-normality, right for more lenient. The gauge and pass/fail counts update in real time. Six tests run in parallel: Shapiro-Wilk, Anderson-Darling, Kolmogorov-Smirnov, Cramér-von Mises, D'Agostino-Pearson, and Jarque-Bera.`,

      qqplot: `Controls available: (1) Plot type radios (QQ / PP) — QQ plot compares quantiles; PP plot compares cumulative probabilities; (2) Reference distribution radios (Normal / Exponential / Uniform / Log-Normal / Gamma / Weibull) — the theoretical distribution selected now. Read referenceDistribution from LIVE CONTROLS. Points close to the diagonal support that selected reference. The detrended panel shows residuals from that line. Do not treat the plot as a normal check unless the selected reference is Normal.`,

      confidence: `Controls available: (1) Method radios (Classical / Bootstrap) — classical uses t/chi-squared formulas; bootstrap resamples the data; (2) Parameter radios (Mean / Std Dev / Median / Percentile when bootstrap) — what population parameter to estimate; (3) Confidence level selector (90% / 95% / 99%) plus a fine-grained alpha slider; (4) Bootstrap iterations input — higher = more accurate but slower; (5) Optional finite population size — applies finite population correction.`,

      hypothesis: `Controls available: hypothesis-test setup fields define the null and alternative hypothesis, alpha sets the decision threshold, and test-specific inputs determine the statistic and p-value. Use this view to connect the formal decision rule to the practical interpretation of the sample evidence.`,

      'by-group-stats': `Controls available: (1) Group by / Change — pick the categorical column that splits the numeric variable; (2) Group level checkboxes in the dialog — include or exclude specific levels; (3) Minimum group size — keep only levels with at least n rows; (4) Source row filter (header) — limits which rows enter every group; (5) Kernel / Histograms / Boxplots toggle — overlapping kernel densities, one compact histogram panel per group, or one box plot; (6) Select a group in the statistics table or click a histogram card — opens a zoomed popup of that group's chart (click again, press Esc, or click outside to close). The table shows per-group N, mean, CI, spread, and shape statistics.`,

      'by-group-boxplot': `Controls available: Boxplots now live on the Statistics tab. Use the Kernel / Histograms / Boxplots toggle. One combined box plot compares quartiles, medians, and whiskers across groups on a common y-axis.`,

      'by-group-normality': `Controls available: (1) Group by / Change and level filters — same as other tabs; (2) Fixed α = 0.05 for all six tests. Each column shows group name, n, a distribution sparkline, a plain-English Verdict row, six formal normality p-values, and NSI. Shapiro–Wilk is flagged (⚠) when tied/discrete scores make it unreliable; the Verdict row ignores it in that case.`,

      'by-group-similarity': `Controls available: (1) Group by / Change and level filters — same as other tabs; (2) Homogeneity gauge — overall 0–100 similarity across pairs; (3) Chart panel — the same Kernel / Histograms / Boxplots toggle as Statistics, with group labels col="level" (n=N); (4) Pairwise table rows — click a pair for the three-component profile. Scores are 0–100 descriptive similarity, not p-values.`
    };
  },

  _buildByGroupStructuredPrompt(view, mode) {
    const ctx = globalThis.__byGroupAiContext;
    if (!ctx || !Array.isArray(ctx.groups) || !ctx.groups.length) return null;

    const tab = (typeof view === 'string' && view.startsWith('by-group-'))
      ? view.replace('by-group-', '')
      : (ctx.activeTab || 'stats');
    const f = (v, dp = 3) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? 'N/A' : Number(v).toFixed(dp));
    const fp = (v) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? 'N/A' : Number(v).toFixed(4));

    const groupStatsBlock = ctx.groups.map((g) => [
      `${g.name} (n=${g.n})`,
      `  mean=${f(g.mean)}, SD=${f(g.stdDev)}, median=${f(g.median)}`,
      `  Q1=${f(g.q1)}, Q3=${f(g.q3)}, min=${f(g.min)}, max=${f(g.max)}`,
      `  skew=${f(g.skew)}, kurtosis=${f(g.kurtosis)}`,
      g.lcl !== undefined ? `  95% CI for mean: [${f(g.lcl)}, ${f(g.ucl)}]` : ''
    ].filter(Boolean).join('\n')).join('\n\n');

    const means = ctx.groups.map((g) => ({ name: g.name, mean: g.mean, n: g.n }));
    const meanSpread = means.length > 1
      ? Math.max(...means.map((m) => m.mean)) - Math.min(...means.map((m) => m.mean))
      : 0;
    const highest = means.reduce((a, b) => (b.mean > a.mean ? b : a), means[0]);
    const lowest = means.reduce((a, b) => (b.mean < a.mean ? b : a), means[0]);

    let tabBlock = '';
    if (tab === 'stats') {
      tabBlock = [
        'ACTIVE TAB: Grouped Statistics (descriptive table + Kernel / Histograms / Boxplots chart toggle)',
        `Compare ${ctx.groups.length} groups on ${ctx.variable} split by ${ctx.groupingColumn}.`,
        `Mean spread across groups: ${f(meanSpread)} (${lowest.name}=${f(lowest.mean)} vs ${highest.name}=${f(highest.mean)}).`,
        'Focus READING on whether central tendency, spread, and shape differ meaningfully between named groups — not on a single pooled sample.'
      ].join('\n');
    } else if (tab === 'boxplot') {
      tabBlock = [
        'ACTIVE TAB: Grouped Box Plots (one chart, all groups)',
        ctx.groups.map((g) => `${g.name} (n=${g.n}): median=${f(g.median)}, IQR=[${f(g.q1)}, ${f(g.q3)}], range=[${f(g.min)}, ${f(g.max)}]`).join('\n'),
        'Focus READING on relative spread, median shifts, and whether whiskers/boxes overlap between groups.'
      ].join('\n\n');
    } else if (tab === 'normality') {
      const normLines = (ctx.normality || []).map((gr) => {
        const testSummary = (gr.tests || [])
          .map((t) => `${t.name}: p=${fp(t.pValue)}${t.unreliable ? ' (unreliable ⚠)' : ''} → ${t.pass ? 'pass' : 'fail'}`)
          .join('; ');
        return [
          `${gr.group} (n=${gr.n}) — Verdict: ${gr.verdict}${gr.hasTies ? ' [ties present]' : ''}`,
          `  NSI=${gr.nsi}`,
          `  Tests: ${testSummary || 'n/a'}`
        ].join('\n');
      }).join('\n\n');
      tabBlock = [
        'ACTIVE TAB: Group Normality Analysis (verdict + six tests per group)',
        normLines,
        'Focus READING on each group\'s Verdict and whether groups differ in normality support. Mention Shapiro–Wilk caution when ties are flagged.'
      ].join('\n\n');
    } else if (tab === 'similarity') {
      const sim = ctx.similarity || {};
      const pairLines = (sim.pairs || []).map((p) =>
        `${p.a}–${p.b}: overall=${f(p.overall, 1)}, location=${f(p.location, 1)}, spread=${f(p.spread, 1)}, shape=${f(p.shape, 1)} (${p.band})`
      ).join('\n');
      const similar = sim.mostSimilar;
      const distinct = sim.mostDistinct;
      const outlier = sim.mostDifferentGroup;
      tabBlock = [
        'ACTIVE TAB: Similarity Profile™ (pairwise location / spread / shape, 0–100)',
        `Group homogeneity: ${f(sim.homogeneity, 1)} (${sim.homogeneityBand || 'n/a'}).`,
        similar ? `Most similar pair: ${similar.a} vs ${similar.b} = ${f(similar.overall, 1)} (${similar.band}).` : '',
        distinct ? `Most distinct pair: ${distinct.a} vs ${distinct.b} = ${f(distinct.overall, 1)} (${distinct.band}).` : '',
        outlier ? `Group most different from the others: ${outlier.group} (mean similarity ${f(outlier.meanSimilarity, 1)}).` : '',
        pairLines || 'No pairwise scores.',
        'Focus READING on practical similarity, not significance. Cite the three components when a pair is mixed. Do not call this a published coefficient — it is Statistico\'s Similarity Profile™. Do not use good/acceptable/poor; use Very similar / Mostly similar / Mixed similarity / Substantially different.'
      ].filter(Boolean).join('\n');
    }

    const viewNames = {
      stats: 'Grouped Statistics',
      boxplot: 'Grouped Box Plots',
      normality: 'Group Normality Analysis',
      similarity: 'Similarity Profile™'
    };
    const viewName = viewNames[tab] || 'Grouped Analysis';
    const controlsDoc = this._viewControlsDoc();
    const controlsKey = `by-group-${tab}`;

    if (mode === 'full') {
      const boxplotLines = ctx.groups.map((g) => `${g.name} (n=${g.n}): median=${f(g.median)}, IQR=[${f(g.q1)}, ${f(g.q3)}]`).join('\n');
      const normLines = (ctx.normality || []).map((gr) => {
        const passes = (gr.tests || []).filter((t) => t.pass && !t.unreliable).length;
        return `${gr.group} (n=${gr.n}): Verdict=${gr.verdict}, NSI=${gr.nsi}, reliable passes=${passes}/${(gr.tests || []).filter((t) => !t.unreliable).length}`;
      }).join('\n');
      const sim = ctx.similarity || {};
      const similar = sim.mostSimilar;
      const distinct = sim.mostDistinct;
      const simLines = (sim.pairs || []).slice(0, 12).map((p) =>
        `${p.a}–${p.b}: overall=${f(p.overall, 1)} (L=${f(p.location, 1)}, S=${f(p.spread, 1)}, H=${f(p.shape, 1)}; ${p.band})`
      ).join('\n');
      return `You are a senior statistician writing a grouped comparison report for "${ctx.variable}" split by "${ctx.groupingColumn}".

GROUPED DATA (${ctx.totalRows} rows across ${ctx.groupCount} groups — do NOT treat as one pooled sample):
${groupStatsBlock}

[ Statistics tab ]
Mean spread: ${f(meanSpread)} (${lowest.name}=${f(lowest.mean)} vs ${highest.name}=${f(highest.mean)})

[ Box plots — Statistics chart toggle ]
${boxplotLines}

[ Normality tab ]
${normLines || '(Run normality tab to populate)'}

[ Similarity Profile™ ]
Homogeneity: ${f(sim.homogeneity, 1)} (${sim.homogeneityBand || 'n/a'})
${similar ? `Most similar: ${similar.a} vs ${similar.b} = ${f(similar.overall, 1)} (${similar.band})` : ''}
${distinct ? `Most distinct: ${distinct.a} vs ${distinct.b} = ${f(distinct.overall, 1)} (${distinct.band})` : ''}
${sim.mostDifferentGroup ? `Most different group: ${sim.mostDifferentGroup.group} (mean similarity ${f(sim.mostDifferentGroup.meanSimilarity, 1)})` : ''}
${simLines || '(Need at least two groups)'}

RULES:
- Compare groups by name; always cite n per group
- Do NOT report a single overall mean/SD as if there is one sample
- Similarity scores are descriptive 0–100 values, not p-values. Do not label them good/poor.

${this._viewReadingsPrompt(view)}
${this._overallAssessmentEmphasis()}

${this._groupConsistencyAiInstruction()}

${this._overallAiReplyFormat()}`;
    }

    return `You are explaining the "${viewName}" tab inside Statistico Grouped Analysis. The user is comparing "${ctx.variable}" across groups defined by "${ctx.groupingColumn}".

THIS IS A GROUPED COMPARISON — NOT a single-sample univariate view.
Total filtered rows: ${ctx.totalRows} across ${ctx.groupCount} groups.

PER-GROUP STATISTICS:
${groupStatsBlock}

${tabBlock}

CONTROLS FOR THIS TAB:
${controlsDoc[controlsKey] || controlsDoc['by-group-stats']}

RULES:
- Compare groups explicitly (e.g., Control vs Treatment); cite n= for each group mentioned
- Do NOT describe one pooled mean, SD, or median for all ${ctx.totalRows} observations
- Do NOT say "the data" as a single entity — say "each group" or name groups
- Use exact numbers from PER-GROUP STATISTICS / ACTIVE TAB blocks above
- Be specific to this tab (${viewName}), not generic univariate advice

${this._viewReadingsPrompt(view)}
${this._localAiReplyFormat()}`;
  },

  _correlationControlsDoc() {
    return {
      'correlation-matrix': 'Matrix view shows all pairwise correlations. Sort or scan for strongest positive and negative relationships, then use Network/Partial/Reliability for follow-up.',
      'correlation-network': 'Network view highlights relationships above the threshold, can show only connected variables, and uses chart scale to inspect dense graphs.',
      'partial-correlations': 'Partial correlation removes the part of each variable that can be predicted linearly from the listed controls, then correlates what remains. Compare the unadjusted r and the partial r on the SAME complete-case observations. Follow the actual change: the association may weaken, disappear, strengthen, emerge, or reverse sign. Only the partial r is adjusted.',
      reliability: 'Reliability view evaluates whether selected variables behave like a consistent scale using alpha, omega, item-total correlations, alpha-if-deleted, and PCA dimensionality cues.',
      'taylor-diagram': 'Taylor view compares variables against a reference using correlation, standard deviation, and centered RMSE-style geometry.',
      'descriptive-stats': 'Descriptives lists each variable on its own: N, mean, SD, minimum, median, maximum, skew, and kurtosis, plus a histogram of the selected row. It does not show correlations.',
      'correlation-by-group': 'By Group compares overall and per-level r for each variable pair, with n per group and a sparkline of group-specific correlations.',
      'correlation-by-group-similarity': 'Similarity Profile™ compares group correlation structures (not Overall) on pattern (Tucker congruence of aligned pairwise r), strength (mean |r|), and sign agreement. Scores are 0–100 descriptive similarity, not a matrix-difference test. The layout matches Regression: a homogeneity gauge, a congruence scatter (r in one group vs r in the other), and a pairwise table with a three-component profile. Click a table row for the profile; click a congruence point to open that pair’s scatter. Group labels use col="level" (n=N).'
    };
  },

  _readOnScreenDescriptives() {
    const body = document.getElementById('stats-body');
    if (!body) return [];
    const fields = ['variable', 'n', 'mean', 'sd', 'min', 'median', 'max', 'skew', 'kurt'];
    return Array.from(body.querySelectorAll('tr')).map((tr) => {
      const cells = Array.from(tr.children).map((td) => String(td.textContent || '').replace(/\s+/g, ' ').trim());
      if (!cells[0]) return null;
      const row = { selected: tr.classList.contains('selected') };
      fields.forEach((key, i) => { row[key] = cells[i] || '—'; });
      return row;
    }).filter(Boolean);
  },

  _buildDescriptivesInsightPrompt(allData) {
    const onScreen = this._readOnScreenDescriptives();
    const lines = [];
    if (onScreen.length) {
      onScreen.forEach((row) => {
        lines.push(`${row.selected ? '* ' : '  '}${row.variable}: N=${row.n}, mean=${row.mean}, SD=${row.sd}, min=${row.min}, median=${row.median}, max=${row.max}, skew=${row.skew}, kurtosis=${row.kurt}`);
      });
    } else if (allData?.descriptives?.length) {
      allData.descriptives.forEach((d) => {
        lines.push(`  ${d.variable}: N=${d.n}, mean=${d.mean}, SD=${d.sd}, min=${d.min}, median=${d.median || 'N/A'}, max=${d.max}, skew=${d.skew || 'N/A'}`);
      });
    }
    const panel = document.getElementById('histogram-panel');
    const histShown = !!(panel && panel.style.display !== 'none');
    const histName = String(document.getElementById('histogram-title')?.textContent || '').trim();
    const bins = document.getElementById('bins-value')?.textContent || document.getElementById('num-bins')?.value || '';
    const normal = document.getElementById('show-normal')?.checked ? 'on' : 'off';
    const histLine = histShown && histName && histName.toLowerCase() !== 'histogram'
      ? `Histogram on screen: ${histName}. Bins=${bins || 'default'}. Normal curve=${normal}.`
      : 'No variable histogram is open. The table is the whole view.';

    return `You are explaining the Descriptive Statistics view. This screen summarizes each variable on its own. It is not a correlation analysis.

WHAT IS ON SCREEN:
A table with one row per variable: sample size, mean, standard deviation, minimum, median, maximum, skewness, and kurtosis. Clicking a row opens that variable's histogram. A starred row is the one currently plotted.

DISPLAYED STATISTICS:
${lines.join('\n') || '(no descriptive table is loaded)'}

${histLine}

RULES:
- Write only about each variable's own level, spread, and shape.
- Do not mention correlations, r, p-values, partial correlations, networks, Cronbach alpha, or any relationship between variables. None of those are results of this view.
- BOTTOMLINE names the plotted variable when a histogram is open, otherwise the variable whose center or spread stands out, and states that center and spread with the numbers shown.
- EVIDENCE quotes N, mean, SD, median, min, max, skew, or kurtosis from the table above. Compare mean with median when they differ.
- MEANING explains what those numbers say about the histogram: where the values sit, how wide they are, and whether skew says the tail stretches toward higher or lower values.
- CHECKS stays inside this view: small N, mean far from median, an extreme min or max, or skew and kurtosis far from zero.
- NEXT stays on this screen: open another variable's histogram, or use Normality Tests for the plotted variable.

${this._viewReadingsPrompt('descriptive-stats')}
${this._localAiReplyFormat()}`;
  },

  _buildCorrelationStructuredPrompt(view, mode, preCollectedData = null) {
    const allData = preCollectedData || this._collectAllCorrelationViewsData();
    if (!allData) return null;
    const dataBlock = this._formatCorrelationViewsData(allData);
    const labels = this._correlationViewLabels();
    const viewLabel = labels[view] || labels.correlations;
    const controls = this._correlationControlsDoc();

    const partialRules = view === 'partial-correlations' ? `
PARTIAL VIEW RULES — the finding is the change in r, not the fact that controls were applied:
- Prioritize the PRIORITY PAIR. BOTTOMLINE must state its unadjusted r and p, its partial r and p, the analysis N, and the actual Change pattern (weakens, disappears, strengthens, emerges, sign-reversal, or persists).
- If Change pattern=emerges, describe an association that appears after adjustment. Do not force a "drop in r" story when r increased or reversed sign.
- EVIDENCE must include those four numbers, the analysis N, the control-variable labels, and the Change pattern.
- MEANING must explain the result AND the mechanism: partial correlation residualizes each variable against the controls (removes the part that can be predicted linearly from them) and then correlates what remains. The remaining parts can show a weaker, stronger, newly visible, or reversed linear association.
- Do not claim that adjustment reveals a causal relationship.
- A larger |partial r| is not automatically the preferable result. Note that meaning depends on whether the selected controls are appropriate for the question being studied; name the controls when making that caution.
- In CHECKS, distinguish three levels of conclusion:
  Supported: the descriptive change after adjustment (emerges / weakens / strengthens / reverses / persists).
  Requires additional calculations: which particular control contributes most to that change, and whether each control belongs in the adjustment set.
  Not established: that the controls cause the association, that adjustment uncovered the "true" effect, or that no relationship exists.
- Use the Analysis N from the same-observation comparison. Do not quote the header / filtered row count as the sample size if it differs.
- Both r values use the same complete cases; only the partial r is adjusted. Do not treat a missing-data n change as an adjustment effect.
` : '';

    if (mode !== 'full' && (view === 'descriptive-stats' || view === 'descriptives')) {
      return this._buildDescriptivesInsightPrompt(allData);
    }

    if (mode === 'full') {
      return `You are a senior statistician writing a full correlation-analysis report that synthesises ALL available correlation views.

RESULTS FROM ALL CORRELATION VIEWS:
${dataBlock}

RULES:
- Treat the data above as authoritative.
- Synthesize Matrix, Network, Descriptives, Partial controls, and PCA/Taylor dimensionality cues when present.
- When a PRIORITY PAIR is present under Partial Correlations, report its same-N unadjusted vs partial r, p-values, analysis N, control labels, and the actual Change pattern (increase, decrease, emergence, or sign reversal). Do not quote the header row count as the analysis N. Do not claim causality, and do not treat a larger partial r as automatically preferable.
- Cite exact values where useful.
- Do not overclaim causality; these are associations.
- Mention disconnected variables if present.
- Do not mention Cronbach alpha, omega, or other reliability metrics unless the Reliability view is included in the data and the question is specifically about a scale.

${this._viewReadingsPrompt('full')}
${this._overallAssessmentEmphasis()}

${this._groupConsistencyAiInstruction()}

${this._overallAiReplyFormat()}`;
    }

    return `You are explaining the "${viewLabel}" correlation view to a data analyst.

WHAT THIS VIEW DOES:
${controls[view] || controls['correlation-matrix']}

ALL AVAILABLE CORRELATION RESULTS:
${dataBlock}

RULES:
- Start with the current result — not a tutorial about what this chart is.
- Be practical and concise.
- Do not overclaim causality.
- Mention exact values when they clarify the reading.
- Do not mention Cronbach alpha unless this is the Reliability view.${partialRules}${view === 'correlation-by-group-similarity' ? `
- Focus BOTTOMLINE and EVIDENCE on practical similarity, not significance. Cite Pattern / Strength / Sign when a pair is mixed.
- Do not call this a published coefficient — it is Statistico's Similarity Profile™.
- Use Very similar / Mostly similar / Mixed similarity / Substantially different.` : ''}

${this._viewReadingsPrompt(view)}
${this._localAiReplyFormat()}`;
  },

  /**
   * Build a view-specific or full-analysis prompt.
   * Per-view mode produces two-part output: HOW TO USE + RESULTS.
   * Full-analysis mode produces the five-section structured report.
   */
  _buildStructuredPrompt(view, mode, preCollectedData = null, promptOpts = {}) {
    if (view === 'by-group' || (typeof view === 'string' && view.startsWith('by-group-'))) {
      return this._buildByGroupStructuredPrompt(view, mode);
    }

    const d = this._getUnivariateDescriptives();
    if (!d) return null;

    const { n, varName, mean, sd, med, q1, q3, iqr, min, max, skew, kurt, f } = d;

    const viewData = promptOpts.viewDataOverride || this._collectViewData(view);
    const normalityRows = []
      .concat(viewData && viewData.tests ? viewData.tests : [])
      .concat(viewData && viewData.normalityTests ? viewData.normalityTests : [])
      .concat(preCollectedData && preCollectedData.normality && preCollectedData.normality.tests ? preCollectedData.normality.tests : [])
      .concat(typeof window !== 'undefined' && window.currentNormalityResults ? window.currentNormalityResults : []);
    const completedNormality = (Array.isArray(normalityRows) ? normalityRows : Object.values(normalityRows))
      .filter((r) => r && Number.isFinite(Number(r.pValue)));
    let normalityStatus = completedNormality.length ? 'completed' : 'not_run';

    // Diagnostic labels are descriptive only. They are not a certainty badge.
    const strengthLevel = null;

    const strengthNote = completedNormality.length
      ? `Completed normality tests are available (n=${n}). Do not describe them as not tested.`
      : `Normality tests have not been supplied with this request (n=${n}).`;

    const primarySignal = `n = ${n}; mean = ${f(mean)}; IQR = ${f(iqr)}`;

    // Store meta so _showAiOverlay can display JS-computed values
    this._lastAiMeta = { primarySignal, strengthLevel, strengthNote, omitStrengthBadge: true };

    // ── Step 5: Build signals block for AI (AI translates, not computes) ─────
    const statsBlock = [
      `Variable: ${varName}  |  n = ${n}`,
      `Mean = ${f(mean)},  SD = ${f(sd)},  Median = ${f(med)}`,
      `Q1 = ${f(q1)},  Q3 = ${f(q3)},  IQR = ${f(iqr)}`,
      `Min = ${f(min)},  Max = ${f(max)}`,
      skew !== null ? `Skewness = ${f(skew)},  Excess Kurtosis = ${f(kurt)}` : '',
    ].filter(Boolean).join('\n');

    const signalsJson = JSON.stringify({
      sample_size: n,
      mean, standard_deviation: sd, median: med,
      q1, q3, iqr, min, max,
      skewness: skew, excess_kurtosis: kurt,
      normality_status: normalityStatus,
      completed_normality_tests: completedNormality.length
    }, null, 2);

    // Serialise live view state for additional context
    const viewDataLines = Object.entries(viewData)
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => {
        if (typeof v === 'object') {
          return Object.entries(v).filter(([, r]) => r?.pValue !== undefined)
            .map(([name, r]) => {
              const p = Number(r.pValue);
              const pText = Number.isFinite(p) ? (Math.abs(p) < 0.001 ? 'p < .001' : `p = ${f(p, 4)}`) : 'p not available';
              const reading = !Number.isFinite(p)
                ? 'no p-value recorded'
                : (r.significant ? 'p below the recorded cutoff on this test' : 'no clear evidence of departure on this test');
              return `  ${name}: ${pText}; ${reading}`;
            })
            .join('\n');
        }
        return `  ${k}: ${v}`;
      })
      .join('\n');

    if (mode === 'full') {
      const allData = preCollectedData || this._collectAllViewsData();
      const allDataBlock = this._formatAllViewsData(allData, f);

      return `You are a senior statistician writing a full-variable diagnostic report that synthesises ALL available analysis results.

COMPUTED VALUES (quote these; do not invent others):
${signalsJson}

RAW STATISTICS (cite numbers when useful):
${statsBlock}

RESULTS FROM COMPLETED ANALYSES:
${allDataBlock || '(No additional view results available — base statistics only)'}

RULES:
- If completed normality tests are listed, describe those tests. Do not call them not tested.
- A nonsignificant test is not proof of normality. Do not use majority voting across tests.
- Quote the sample size, mean, and confidence interval when they are supplied.
- Do not say "strong symmetry", "wide central spread", or give a one-word practical interpretation.
- A one-sided bound is not a two-sided interval. A planning figure is not an observed result.
- Do NOT repeat the same fact across sections

TASK: Write a decision-oriented overall assessment. Synthesise the computed values and completed results. Where test results exist, cite exact numbers. Cover the main result, the uncertainty, the diagnostics that were actually run, and the limitations.

${this._viewReadingsPrompt('full')}
${this._overallAssessmentEmphasis()}

${this._groupConsistencyAiInstruction()}

${this._overallAiReplyFormat()}`;
    }

    // ── Per-view: Insight Guide (elaborate view explanation + controls guidance) ──
    const viewName = { histogram:'Histogram', boxplot:'Box Plot & Outliers', 'boxplot-outliers':'Outliers', cdf:'Cumulative Distribution Function',
      percentile:'Percentiles', kernel:'Kernel', outliers:'Outliers',
      normality:'Tests', qqplot:'PP/QQ', transformations:'Transformations', confidence:'Confidence Intervals',
      hypothesis:'One-Sample Test' }[view] || view;

    const controlsDoc = this._viewControlsDoc();

    return `You are explaining the "${viewName}" view inside Statistico, a statistical analytics platform, to a data practitioner who has just opened this view.

CONTROLS FOR THIS VIEW:
${controlsDoc[view] || 'No specific controls documented.'}

CURRENT DATA STATE (live values from this view):
${viewDataLines || '  (no live values)'}

DESCRIPTIVE STATISTICS:
n = ${n}, Mean = ${f(mean)}, SD = ${f(sd)}, Median = ${f(med)}, Skewness = ${skew !== null ? f(skew) : 'n/a'}

YOUR TASK:
1. Start with the current result — not a definition of what this view is.
2. Cite exact values from the current data state.
3. Interpret what those values mean for this view only.
4. Flag only cautions that apply to this view (outliers, small n, skew, assumption failure).
5. Suggest one concrete next step.
6. Put educational material only in ABOUT / CONTROLS / PATTERNS.

RULES:
- Be concrete and specific to this view type — not a generic stats lesson
- Do NOT be vague — every sentence should give actionable information
- Do NOT calculate new statistics

${this._viewReadingsPrompt(view)}
${this._localAiReplyFormat()}`;
  },

  // ── AI number formatting ─────────────────────────────────────────────────

  /** Round nested numbers for AI JSON (keeps integers; default 4 decimals). */
  _roundAiPayload(value, decimals = 4) {
    if (Array.isArray(value)) {
      return value.map((v) => this._roundAiPayload(v, decimals));
    }
    if (value && typeof value === 'object') {
      const out = {};
      Object.keys(value).forEach((k) => {
        out[k] = this._roundAiPayload(value[k], decimals);
      });
      return out;
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      if (Number.isInteger(value)) return value;
      const d = Math.max(0, Math.min(8, decimals | 0));
      return Number(value.toFixed(d));
    }
    return value;
  },

  /**
   * Collapse over-precise floats in AI prose (e.g. -0.41696856796333339 → -0.417).
   * Leaves short decimals and integers alone; uses 3 dp for effects / most stats,
   * and p < .001 style for very small p-values when the token looks like a p-value.
   */
  _formatAiProseNumbers(text) {
    if (typeof text !== 'string' || !text) return text;
    return text.replace(/([Pp]\s*(?:[=≈~]|value\s*[=≈~])\s*)(-?\d+\.\d+)/g, (full, lead, num) => {
      const n = Number(num);
      if (!Number.isFinite(n)) return full;
      if (Math.abs(n) > 0 && Math.abs(n) < 0.001) return `${lead}< .001`;
      return `${lead}${n.toFixed(3)}`;
    }).replace(/(-?\d+\.\d{5,})(e[-+]?\d+)?/gi, (m, coeff, exp) => {
      const n = Number(m);
      if (!Number.isFinite(n)) return m;
      if (exp) return Number(n.toPrecision(4)).toString();
      return n.toFixed(3);
    });
  },

  // ── AI API call ──────────────────────────────────────────────────────────

  _aiResponseCurrent(requestFingerprint, serial) {
    const ix = this._ix();
    const current = this._aiFingerprint();
    if (serial !== this._aiRequestSerial) return false;
    if (ix) return ix.acceptResponse(requestFingerprint, current);
    return requestFingerprint === current;
  },

  async _callAiForSidebar(prompt) {
    const PROXY_URL = 'https://statistico-ai.statistico.workers.dev/';
    const requestFingerprint = this._aiFingerprint();
    this._aiPromptFingerprint = requestFingerprint;
    const serial = (this._aiRequestSerial = (this._aiRequestSerial || 0) + 1);
    const controlBlock = this._liveControlBlock();
    const fullPrompt = controlBlock ? `${prompt}\n\n${controlBlock}` : prompt;

    let lastErr = null;
    for (const model of ['openai/gpt-oss-120b', 'openai/gpt-oss-20b']) {
      try {
        const r = await fetch(PROXY_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: `You are a senior statistical analyst embedded inside Statistico, a professional analytics platform used by data practitioners.
Your task is to translate pre-computed diagnostic signals into clear, human analytical insight.

CRITICAL RULES (strictly enforced):
- Use only numbers and results that are supplied. Do not invent a statistic, a test, or a sample size.
- A missing p-value is not a nonsignificant result. Never print p = 0; use p < .001 when the value is smaller than .001.
- Do not assign Strong, High, or any other calibrated certainty label.
- A nonsignificant normality test is not proof of normality. Completed tests override a stale not-tested flag.
- Do not say a plot was visually inspected unless an image was supplied.
- A one-sided bound stays one bound. A planning or What If figure is not an observed result.
- Name the actual multiplicity adjustment, the logistic event level, and a temporary regression refit when those results are supplied.
- Do NOT repeat the same idea across sections
- Do NOT give UI instructions or mention charts, sliders, or interface elements unless the user prompt explicitly asks for CONTROLS / PATTERNS guidance
- LIVE CONTROLS in the user message are the settings on screen now. Interpret the result for those settings. Do not substitute a default such as the normal distribution when another reference is selected.
- NUMBER FORMAT: report effects, SEs, CIs, Q, τ², and intercepts to 3 decimal places; I² to 1 decimal with %; p-values to 3 decimals (use p < .001 when smaller). Never paste long floating-point tails from JSON.

Always follow the exact output format requested. Prefer the BOTTOMLINE / CONCLUSION keys over tutorial text. Never wrap the reply in markdown fences.` },
              { role: 'user',   content: fullPrompt }
            ],
            max_tokens: 1200,
            temperature: 0.3
          })
        });
        if (!r.ok) { const e = await r.json().catch(() => ({})); lastErr = new Error(e?.error?.message || `HTTP ${r.status}`); if (r.status === 404) continue; throw lastErr; }
        const d = await r.json();
        const text = d?.choices?.[0]?.message?.content?.trim();
        if (!text) { lastErr = new Error('Empty response'); continue; }
        if (!this._aiResponseCurrent(requestFingerprint, serial)) return null;
        return this._formatAiProseNumbers(text);
      } catch (err) { lastErr = err; if (err.message?.includes('not found')) continue; throw err; }
    }
    throw lastErr || new Error('No AI model available');
  },

  // ── Response parser ──────────────────────────────────────────────────────

  _aiListKeys() {
    return ['EVIDENCE', 'IMPLICATIONS', 'ACTION', 'NEXT', 'CONTROLS', 'PATTERNS',
      'CHECKS', 'FINDINGS', 'SUPPORT', 'LIMITATIONS', 'DIAGNOSTICS', 'GROUP CONSISTENCY'];
  },

  _cleanAiText(value) {
    if (value == null) return '';
    if (Array.isArray(value)) return value.map((v) => this._cleanAiText(v)).filter(Boolean);
    return this._formatAiProseNumbers(String(value)
      .replace(/```(?:json)?/gi, '')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^#+\s+/gm, '')
      .replace(/^\s*[-*]\s+/gm, '')
      .trim());
  },

  _escapeAiHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  },

  _asAiList(value) {
    if (!value) return [];
    if (Array.isArray(value)) return value.map((v) => this._cleanAiText(v)).filter(Boolean);
    const cleaned = this._cleanAiText(value);
    if (!cleaned) return [];
    if (cleaned.includes('|')) return cleaned.split('|').map((s) => s.trim()).filter(Boolean);
    return [cleaned];
  },

  _normalizeStrength(raw, jsLevel) {
    const src = String(jsLevel || raw || '');
    if (!src.trim()) return null;
    if (/strong|high/i.test(src)) return { level: 'strong', label: 'Strong' };
    if (/inconclusive/i.test(src)) return { level: 'inconclusive', label: 'Inconclusive' };
    if (/tentative|low/i.test(src)) return { level: 'tentative', label: 'Tentative' };
    if (/moderate/i.test(src)) return { level: 'moderate', label: 'Moderate' };
    return { level: 'moderate', label: 'Moderate' };
  },

  _readQqPlotState(doc) {
    const root = doc || document;
    const labels = {
      normal: 'Normal',
      exponential: 'Exponential',
      uniform: 'Uniform',
      lognormal: 'Log-Normal',
      gamma: 'Gamma',
      weibull: 'Weibull'
    };
    const plotEl = root.querySelector('input[name="plotType"]:checked');
    const distEl = root.querySelector('input[name="referenceDistribution"]:checked')
      || root.querySelector('#distributionSelect');
    const key = distEl && distEl.value ? String(distEl.value) : null;
    return {
      plotType: plotEl && plotEl.value ? plotEl.value : 'qq',
      distribution: key,
      referenceDistribution: key ? (labels[key] || key) : null
    };
  },

  _controlCaption(el) {
    if (!el) return '';
    if (el.id) {
      const lab = el.ownerDocument.querySelector('label[for="' + (window.CSS && CSS.escape ? CSS.escape(el.id) : el.id) + '"]');
      if (lab && lab.textContent) return lab.textContent.replace(/\s+/g, ' ').trim().slice(0, 80);
    }
    const wrap = el.closest && el.closest('label');
    if (wrap && wrap.textContent) {
      const text = wrap.textContent.replace(/\s+/g, ' ').trim();
      if (text) return text.slice(0, 80);
    }
    const aria = el.getAttribute && el.getAttribute('aria-label');
    if (aria) return aria.trim();
    if (el.name) return el.name;
    if (el.id) return el.id;
    return '';
  },

  _isChromeControl(el) {
    if (!el || !el.closest) return true;
    return !!el.closest('#sbAiOverlay, #sbAiFloatBtn, #sbAiBtn, [data-ai-action], .sb-nav, .sb-ai-float, .header-tabs-stack, #sbUtilities, #sbAiSection, #sbNavFooter, .sb-product-footer');
  },

  _liveControlLines(doc) {
    const root = doc || document;
    const lines = [];
    const seen = new Set();
    const push = (line) => {
      const text = String(line || '').replace(/\s+/g, ' ').trim();
      if (!text || seen.has(text)) return;
      seen.add(text);
      lines.push(text);
    };
    root.querySelectorAll('input, select, textarea').forEach((el) => {
      if (this._isChromeControl(el) || el.disabled) return;
      const type = String(el.type || '').toLowerCase();
      if (type === 'hidden' || type === 'file' || type === 'button' || type === 'submit' || type === 'reset') return;
      if ((type === 'radio' || type === 'checkbox') && !el.checked) return;
      const caption = this._controlCaption(el);
      if (!caption) return;
      let value = el.value == null ? '' : String(el.value);
      if (el.tagName === 'SELECT' && el.selectedIndex >= 0 && el.options[el.selectedIndex]) {
        const opt = el.options[el.selectedIndex].textContent.replace(/\s+/g, ' ').trim();
        if (opt && opt.toLowerCase() !== value.toLowerCase()) value = value + ' (' + opt + ')';
      }
      if (type === 'checkbox') value = 'on';
      if (!value) return;
      push(caption + ' = ' + value.slice(0, 80));
    });
    root.querySelectorAll('button[aria-pressed="true"], button.active, button.is-active').forEach((el) => {
      if (this._isChromeControl(el)) return;
      const caption = (el.textContent || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
      if (!caption) return;
      push(caption.slice(0, 80) + ' = selected');
    });
    return lines;
  },

  _liveControlBlock() {
    const lines = this._liveControlLines(document);
    if (!lines.length) return '';
    const shown = lines.slice(0, 80);
    const more = lines.length > shown.length ? '\n- (' + (lines.length - shown.length) + ' more controls)' : '';
    return `LIVE CONTROLS (settings on screen now; they override defaults):
${shown.map((line) => '- ' + line).join('\n')}${more}

Interpret this view for these settings.
If a reference distribution is listed, judge the plot against that distribution and quote it in EVIDENCE.
Do not describe a normal-distribution check unless the selected reference is Normal.
Do not recommend switching to a setting that is already selected.`;
  },

  _bindLiveControlAiRefresh() {
    if (this._liveControlAiBound || typeof document === 'undefined') return;
    this._liveControlAiBound = true;
    const onControl = (event) => {
      const el = event.target;
      if (!el || this._isChromeControl(el)) return;
      const tag = String(el.tagName || '').toLowerCase();
      const type = String(el.type || '').toLowerCase();
      const isField = tag === 'select' || tag === 'textarea' || (tag === 'input' && type !== 'hidden' && type !== 'file' && type !== 'button');
      const isToggle = tag === 'button' || !!(el.closest && el.closest('button, [role="radio"], .method-btn, .dist-option, .radio-option'));
      if (event.type !== 'click' && !isField) return;
      if (event.type === 'click' && !isToggle) return;
      if (!document.getElementById('sbAiOverlay')) return;
      this._scheduleAiControlRefresh();
    };
    document.addEventListener('change', onControl, true);
    document.addEventListener('input', onControl, true);
    document.addEventListener('click', onControl, true);
  },

  _scheduleAiControlRefresh(attempt) {
    const n = attempt || 0;
    clearTimeout(this._liveControlAiTimer);
    if (n > 8) return;
    this._liveControlAiTimer = setTimeout(() => {
      const overlay = document.getElementById('sbAiOverlay');
      if (!overlay) return;
      this.markOpenAiStale();
    }, 650);
  },

  _aiFingerprint() {
    const bits = [this.module, this.currentView, this.variableName, this.sampleSize, this._aiRunNonce || 0];
    if (this.module === 'contingency' && typeof window.__contingencySelectionKey === 'function') {
      try { bits.push(String(window.__contingencySelectionKey())); } catch (_e) {}
    }
    if (this.module === 'correlations') {
      const pair = this._getPartialSelectedPair();
      bits.push(pair ? `${pair.x}|${pair.y}` : '');
      bits.push((window.partialControlVariables || []).join(','));
    }
    try {
      const stored = localStorage.getItem('univariateResults')
        || sessionStorage.getItem('univariateResults')
        || sessionStorage.getItem('metaBundle')
        || '';
      bits.push(String(stored).length + ':' + String(stored).slice(0, 64));
    } catch (_e) {}
    try { bits.push(this._liveControlLines(document).join(';')); } catch (_e2) {}
    if (this.module === 'univariate' && window.StatisticoOutlierSensitivity && typeof window.StatisticoOutlierSensitivity.fingerprint === 'function') {
      try { bits.push(window.StatisticoOutlierSensitivity.fingerprint()); } catch (_e3) {}
    }
    return bits.join('|');
  },

  _storeAiCache(scope, sections, meta, view) {
    this._aiCache = this._aiCache || {};
    this._aiCache[scope] = {
      fingerprint: this._aiPromptFingerprint || this._aiFingerprint(),
      sections,
      meta,
      view,
      ts: Date.now()
    };
  },

  _readAiCache(scope) {
    const hit = this._aiCache && this._aiCache[scope];
    if (!hit) return null;
    return Object.assign({}, hit, { stale: hit.fingerprint !== this._aiFingerprint() });
  },

  /**
   * Parse structured KEY: lines or JSON into a plain object.
   * Accepts the new local/overall keys plus the legacy CONCLUSION/ABOUT set.
   */
  _parseAiStructured(raw) {
    if (!raw) return null;
    raw = this._formatAiProseNumbers(raw);
    const trimmed = String(raw).trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
    if (trimmed.startsWith('{')) {
      try {
        const json = JSON.parse(trimmed);
        if (json && typeof json === 'object') return this._normalizeAiJson(json);
      } catch (_e) { /* fall through to KEY: parser */ }
    }

    const sectionKeys = [
      'BOTTOMLINE', 'MEANING', 'CHECKS', 'FINDINGS', 'SUPPORT', 'DIAGNOSTICS',
      'LIMITATIONS', 'REPORT', 'ABOUT', 'CONCLUSION', 'EVIDENCE', 'INTERPRETATION',
      'IMPLICATIONS', 'ACTION', 'INSIGHT', 'MEANS', 'NEXT', 'STRENGTH',
      'GROUP CONSISTENCY', 'GROUP_CONSISTENCY',
      'CONTROLS', 'PATTERNS', 'READING'
    ];
    const result = {};
    const lines = raw.split('\n');
    let current = null;
    const buf = [];
    const listKeys = this._aiListKeys();

    const flush = () => {
      if (!current) return;
      const joined = this._cleanAiText(buf.join(' ').trim());
      if (listKeys.includes(current)) {
        result[current] = this._asAiList(joined);
      } else {
        result[current] = joined;
      }
    };

    lines.forEach((line) => {
      const cleanedLine = String(line || '')
        .replace(/^\s*[-*]\s*/, '')
        .replace(/^\*+/, '')
        .replace(/:\*+/, ':')
        .replace(/\*+$/g, '')
        .trim();
      let matched = false;
      for (const key of sectionKeys) {
        if (cleanedLine.toUpperCase().startsWith(key + ':')) {
          flush();
          current = key;
          buf.length = 0;
          buf.push(cleanedLine.slice(key.length + 1).trim());
          matched = true;
          break;
        }
      }
      if (!matched && current) buf.push(cleanedLine);
    });
    flush();
    if (result['GROUP CONSISTENCY'] && !result.GROUP_CONSISTENCY) {
      result.GROUP_CONSISTENCY = result['GROUP CONSISTENCY'];
    }
    if (!Object.keys(result).length) {
      const cleaned = this._cleanAiText(raw);
      return cleaned ? { INSIGHT: cleaned } : null;
    }
    return result;
  },

  _normalizeAiJson(json) {
    const pick = (...keys) => {
      for (const key of keys) {
        if (json[key] != null && json[key] !== '') return json[key];
      }
      return null;
    };
    return {
      BOTTOMLINE: this._cleanAiText(pick('bottomLine', 'BOTTOMLINE', 'READING')),
      EVIDENCE: this._asAiList(pick('evidence', 'EVIDENCE')),
      MEANING: this._cleanAiText(pick('meaning', 'MEANING', 'MEANS')),
      CHECKS: this._asAiList(pick('checks', 'CHECKS')),
      NEXT: this._asAiList(pick('nextStep', 'NEXT', 'ACTION')),
      ABOUT: this._cleanAiText(
        (json.about && typeof json.about === 'object') ? json.about.what : pick('about', 'ABOUT')
      ),
      CONTROLS: this._asAiList(pick('interact', 'CONTROLS') || (json.about && json.about.interact)),
      PATTERNS: this._asAiList(pick('lookFor', 'PATTERNS') || (json.about && json.about.lookFor)),
      CONCLUSION: this._cleanAiText(pick('conclusion', 'CONCLUSION')),
      STRENGTH: this._cleanAiText(pick('evidenceStrength', 'STRENGTH')),
      FINDINGS: this._asAiList(pick('mainFindings', 'FINDINGS', 'EVIDENCE')),
      GROUP_CONSISTENCY: this._cleanAiText(pick('groupConsistency', 'GROUP_CONSISTENCY', 'GROUP CONSISTENCY')),
      SUPPORT: this._asAiList(pick('supportingEvidence', 'SUPPORT')),
      DIAGNOSTICS: this._asAiList(pick('diagnostics', 'DIAGNOSTICS')),
      INTERPRETATION: this._cleanAiText(pick('practicalInterpretation', 'INTERPRETATION')),
      LIMITATIONS: this._asAiList(pick('limitations', 'LIMITATIONS', 'IMPLICATIONS')),
      ACTION: this._asAiList(pick('nextSteps', 'ACTION')),
      REPORT: this._cleanAiText(pick('reportSummary', 'REPORT')),
      INSIGHT: this._cleanAiText(pick('insight', 'INSIGHT'))
    };
  },

  // ── Overlay renderer ─────────────────────────────────────────────────────

  _aiViewLabel(view) {
    const viewLabels = {
      histogram:'Histogram', boxplot:'Box Plot & Outliers', cdf:'CDF', percentile:'Percentiles',
      kernel:'Kernel', outliers:'Outliers', normality:'Tests',
      qqplot:'PP/QQ', transformations:'Transformations', confidence:'Confidence Intervals', hypothesis:'One-Sample Test',
      'by-group-stats':'Grouped Statistics', 'by-group-boxplot':'Grouped Box Plots',
      'by-group-normality':'Group Normality Analysis', 'by-group-similarity':'Similarity Profile™', 'by-group':'By-Group Analysis',
      ...this._correlationViewLabels(),
      ...this._independentViewLabels(),
      ...this._genericModuleViewLabels()
    };
    return viewLabels[view] || String(view || 'View').replace(/[-_]/g, ' ');
  },

  _renderAiText(value, allowHtml) {
    if (value == null || value === '') return '';
    if (allowHtml) return String(value);
    return this._escapeAiHtml(this._cleanAiText(value));
  },

  _renderAiList(items, allowHtml) {
    const list = this._asAiList(items);
    if (!list.length) return '';
    return `<ul class="sb-ai-list">${list.map((i) => `<li>${this._renderAiText(i, allowHtml)}</li>`).join('')}</ul>`;
  },

  _aiSectionCard(cls, label, bodyHtml, icon) {
    if (!bodyHtml) return '';
    return `<div class="sb-ai-section ${cls}">
      <div class="sb-ai-section-label">${icon ? `<i class="${icon}"></i> ` : ''}${label}</div>
      <div class="sb-ai-section-body">${bodyHtml}</div>
    </div>`;
  },

  _aiGroupConsistencyCard(value, textCard) {
    let text = this._cleanAiText(value);
    const ctx = globalThis.__byGroupStandardContext;
    if (!text && ctx && ctx.status) {
      const bits = [ctx.status.label + ' — ' + ctx.status.hint];
      if (ctx.directionChanges) bits.push('A direction reversal was detected and should be treated as potentially critical.');
      if (ctx.differsText) bits.push(ctx.differsText);
      if (ctx.status.descriptive) bits.push('These group differences are descriptive unless a formal comparison test supports them.');
      text = bits.join(' ');
    }
    if (!text) {
      text = 'Group comparison has not been run, so there is no group-consistency finding.';
    }
    const reversal = /direction changes|revers/i.test(text);
    const varies = /varies by group|strong difference/i.test(text);
    const cls = reversal
      ? 'sb-ai-section--group-consistency is-reversal'
      : varies
        ? 'sb-ai-section--group-consistency is-varies'
        : 'sb-ai-section--group-consistency';
    return textCard(cls, 'Group consistency', text, 'fa-solid fa-layer-group');
  },

  _reviewedGuideForView(view) {
    const guide = window.StatisticoViewGuide;
    if (!guide || typeof guide.resolve !== 'function') return null;
    try {
      return guide.resolve({ module: this.module, key: view || this.currentView, label: '' }) || null;
    } catch (_e) {
      return null;
    }
  },

  _aboutThisViewHtml(sections, viewLabel, meta) {
    const allowHtml = !!meta?.ruleBased;
    const questions = (!meta?.ruleBased || meta?.includeQuestions) ? this._getQuestionsAnsweredContent() : [];
    const what = sections.ABOUT || '';
    const interact = this._asAiList(sections.CONTROLS);
    const lookFor = this._asAiList(sections.PATTERNS);
    if (!what && !questions.length && !interact.length && !lookFor.length) return '';
    const parts = [];
    if (what) {
      parts.push(`<div class="sb-ai-about-block"><div class="sb-ai-about-kicker">What this view shows</div><p>${this._renderAiText(what, allowHtml)}</p></div>`);
    }
    if (questions.length) {
      parts.push(`<div class="sb-ai-about-block"><div class="sb-ai-about-kicker">Questions it answers</div>${this._renderAiList(questions, false)}</div>`);
    }
    if (interact.length) {
      parts.push(`<div class="sb-ai-about-block"><div class="sb-ai-about-kicker">How to interact</div>${this._renderAiList(interact, allowHtml)}</div>`);
    }
    if (lookFor.length) {
      parts.push(`<div class="sb-ai-about-block"><div class="sb-ai-about-kicker">${meta?.guideLabels?.patterns || 'What to look for'}</div>${this._renderAiList(lookFor, allowHtml)}</div>`);
    }
    return `<div class="sb-ai-section sb-ai-section--about sb-ai-collapsible">
      <div class="sb-ai-collapsible-hdr" data-target="sb-about">
        <span><i class="fa-solid fa-circle-info"></i> About this view — ${this._escapeAiHtml(viewLabel)}</span>
        <i class="fa-solid fa-chevron-down sb-ai-chevron"></i>
      </div>
      <div class="sb-ai-collapsible-body" id="sb-about">${parts.join('')}</div>
    </div>`;
  },

  _copyAiOverlayText() {
    const overlay = document.getElementById('sbAiOverlay');
    const body = overlay ? overlay.querySelector('.sb-ai-body') : null;
    let text = body ? String(body.innerText || '').trim() : '';
    if (!text) return;
    const ix = this._ix();
    if (ix) {
      text = ix.textForCopy({
        text: text,
        stale: !!(overlay && overlay.dataset.stale === '1'),
        fingerprint: overlay && overlay.dataset.stale === '1' ? 'previous' : 'current',
        currentFingerprint: 'current'
      });
    }
    const done = () => this._flashAiAction('Copied');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(done);
    } else {
      done();
    }
  },

  _openCachedAi(scope, mode, fallbackView) {
    if (this._aiForceRefresh) return false;
    const cache = this._readAiCache(scope);
    if (!cache || !cache.sections) return false;
    if (cache.stale) return false;
    if (scope === 'local' && cache.view && fallbackView && cache.view !== fallbackView) return false;
    this._showAiOverlay(
      cache.sections,
      cache.view || fallbackView,
      mode,
      Object.assign({}, cache.meta || {}, { stale: cache.stale, fromCache: true })
    );
    return true;
  },

  markOpenAiStale() {
    const overlay = document.getElementById('sbAiOverlay');
    if (!overlay) return;
    const mode = overlay.classList.contains('sb-ai-overlay--overall') ? 'full' : 'per-view';
    const cache = this._readAiCache(mode === 'full' ? 'overall' : 'local');
    if (!cache || !cache.sections || !cache.stale) return;
    this._showAiOverlay(
      cache.sections,
      cache.view || this.currentView,
      mode,
      Object.assign({}, cache.meta || {}, { stale: true, fromCache: true })
    );
  },

  _refreshLastAi() {
    this._aiForceRefresh = true;
    const overlay = document.getElementById('sbAiOverlay');
    if (overlay) overlay.remove();
    if (this._lastAiInvoke?.mode === 'full') return this._sidebarAiOnClick();
    if (this.module === 'independent') return this._sbAiIndependentTabInterpret();
    return this._sbAiPerViewInterpret();
  },

  _flashAiAction(label) {
    const el = document.getElementById('sbAiActionStatus');
    if (!el) return;
    el.textContent = label;
    el.hidden = false;
    clearTimeout(this._aiActionTimer);
    this._aiActionTimer = setTimeout(() => { el.hidden = true; }, 1600);
  },

  _showAiOverlay(sections, view, mode = 'per-view', meta = null) {
    const ix = this._ix();
    if (ix && sections && !sections.error && meta && Array.isArray(meta.requiredFindings)) {
      sections = ix.enforceRequiredFindings(sections, meta.requiredFindings);
    }
    if (ix && mode === 'full' && sections && !sections.error && !meta?.ruleBased) {
      const classified = ix.classifyInterpretationResponse({ parsed: sections, mode: 'full' });
      if (!classified.ok) sections = { error: classified.error };
    }
    if (ix && sections && !sections.error && sections.INTERPRETATION) {
      sections.INTERPRETATION = ix.usableNarrative(sections.INTERPRETATION, this.variableName);
    }
    if (window.StatisticoViewGuide && typeof window.StatisticoViewGuide.close === 'function') {
      window.StatisticoViewGuide.close({ silent: true });
    }
    if (window.StatisticoModuleGuide && typeof window.StatisticoModuleGuide.close === 'function') {
      window.StatisticoModuleGuide.close({ silent: true });
    }
    const existing = document.getElementById('sbAiOverlay');
    if (existing) existing.remove();

    const viewLabel = this._aiViewLabel(view);
    const moduleName = this._getModuleDisplayName();
    const title = mode === 'full'
      ? `Overall assessment — ${moduleName}`
      : `View insight — ${viewLabel}`;
    const titleIconHtml = mode === 'full'
      ? '<i class="fa-solid fa-brain"></i>'
      : this._aiIconHtml();
    const allowHtml = !!meta?.ruleBased;
    const scope = mode === 'full' ? 'overall' : 'local';
    if (sections && !sections.error && !meta?.fromCache) this._storeAiCache(scope, sections, meta, view);
    if (!meta?.fromCache && this._aiPromptFingerprint && this._aiPromptFingerprint !== this._aiFingerprint()) {
      this._scheduleAiControlRefresh();
    }
    const stale = !!meta?.stale;

    const card = (cls, label, html, icon) => this._aiSectionCard(cls, label, html, icon);
    const textCard = (cls, label, value, icon) => {
      const cleaned = this._cleanAiText(value);
      return cleaned ? card(cls, label, `<p class="sb-ai-insight-body">${this._renderAiText(cleaned, allowHtml)}</p>`, icon) : '';
    };
    const listCard = (cls, label, value, icon) => {
      const html = this._renderAiList(value, allowHtml);
      return html ? card(cls, label, html, icon) : '';
    };

    let bodyHtml;
    if (!sections) {
      bodyHtml = '<p class="sb-ai-empty">No analysis data available. Run the analysis first.</p>';
    } else if (sections.error) {
      bodyHtml = `<p class="sb-ai-empty sb-ai-error"><i class="fa-solid fa-triangle-exclamation"></i> ${this._escapeAiHtml(sections.error)}</p>`;
    } else if (mode === 'full') {
      const strengthNote = meta?.omitStrengthBadge
        ? ''
        : (meta?.strengthNote && /\d|p\s*[<>=]|alpha|silhouette|threshold/i.test(String(meta.strengthNote))
          ? this._cleanAiText(meta.strengthNote)
          : '');
      const strength = strengthNote ? { level: 'ruled', label: '' } : null;
      const findings = sections.FINDINGS && sections.FINDINGS.length ? sections.FINDINGS : sections.EVIDENCE;
      const support = sections.SUPPORT && sections.SUPPORT.length ? sections.SUPPORT : null;
      bodyHtml = `
        ${stale ? `<div class="sb-ai-stale"><i class="fa-solid fa-rotate"></i> Out of date — results changed since this assessment was generated. <button type="button" class="sb-ai-stale-btn" data-ai-action="refresh">Update interpretation</button></div>` : ''}
        ${(meta?.primarySignal) ? `
        <div class="sb-ai-primary-signal">
          <span class="sb-ai-signal-label">Primary Signal</span>
          <span class="sb-ai-signal-value">${this._escapeAiHtml(meta.primarySignal)}</span>
        </div>` : ''}
        ${(meta?.viewsBrowsed?.length) ? `
        <div class="sb-ai-views-browsed">
          <div class="sb-ai-views-label"><i class="fa-solid fa-layer-group"></i> Views Browsed</div>
          <div class="sb-ai-view-chips">
            ${meta.viewsBrowsed.map((label) => `<span class="sb-ai-view-chip">${this._escapeAiHtml(label)}</span>`).join('')}
          </div>
        </div>` : ''}
        ${textCard('sb-ai-section--conclusion', 'Overall conclusion', sections.CONCLUSION)}
        ${strength ? `<div class="sb-ai-section sb-ai-section--strength">
          <div class="sb-ai-section-label">Evidence strength</div>
          <div class="sb-ai-section-body sb-ai-strength-body">
            <span class="sb-ai-strength-note">${this._escapeAiHtml(strengthNote)}</span>
          </div>
        </div>` : ''}
        ${listCard('sb-ai-section--evidence', 'Main findings', findings)}
        ${this._aiGroupConsistencyCard(sections.GROUP_CONSISTENCY || sections['GROUP CONSISTENCY'], textCard)}
        ${listCard('sb-ai-section--support', 'Supporting evidence', support)}
        ${listCard('sb-ai-section--diagnostics', 'Diagnostics and assumptions', sections.DIAGNOSTICS)}
        ${textCard('sb-ai-section--interpretation', 'Practical interpretation', sections.INTERPRETATION)}
        ${listCard('sb-ai-section--limitations', 'Limitations', sections.LIMITATIONS && sections.LIMITATIONS.length ? sections.LIMITATIONS : sections.IMPLICATIONS)}
        ${listCard('sb-ai-section--action', 'Recommended next steps', sections.ACTION)}
        ${sections.REPORT ? `<div class="sb-ai-section sb-ai-section--report sb-ai-collapsible">
          <div class="sb-ai-collapsible-hdr" data-target="sb-report">
            <span><i class="fa-solid fa-file-lines"></i> Report-ready summary</span>
            <i class="fa-solid fa-chevron-down sb-ai-chevron"></i>
          </div>
          <div class="sb-ai-collapsible-body" id="sb-report"><p data-ai-report>${this._renderAiText(sections.REPORT, false)}</p></div>
        </div>` : ''}
      `;
    } else {
      const bottomLine = sections.BOTTOMLINE || sections.READING || sections.CONCLUSION || sections.INSIGHT;
      const meaning = sections.MEANING || sections.MEANS || sections.INTERPRETATION;
      const evidence = sections.EVIDENCE || sections.FINDINGS;
      const checks = sections.CHECKS || sections.LIMITATIONS;
      const next = sections.NEXT || sections.ACTION;
      const reviewedGuide = this._reviewedGuideForView(view);
      bodyHtml = `
        ${stale ? `<div class="sb-ai-stale"><i class="fa-solid fa-rotate"></i> Out of date — results changed since this interpretation was generated. <button type="button" class="sb-ai-stale-btn" data-ai-action="refresh">Update interpretation</button></div>` : ''}
        ${meta?.resultBadge ? `<div class="sb-ai-result-badge">${this._escapeAiHtml(meta.resultBadge)}</div>` : ''}
        ${textCard('sb-ai-section--conclusion', 'Bottom line', bottomLine)}
        ${listCard('sb-ai-section--evidence', 'Evidence from this view', evidence)}
        ${textCard('sb-ai-section--means', 'What it means', meaning)}
        ${listCard('sb-ai-section--checks', 'Checks and cautions', checks)}
        ${listCard('sb-ai-section--next', 'Suggested next step', next)}
        ${reviewedGuide ? '' : this._aboutThisViewHtml(sections, viewLabel, meta)}
      `;
    }

    const reviewedGuide = mode === 'full' ? null : this._reviewedGuideForView(view);
    const footerNote = meta?.ruleBased
      ? 'Rule-based explanation of the current statistics — not an AI narrative.'
      : 'AI-generated interpretation. Verify critical decisions and domain conclusions.';
    const guideNote = reviewedGuide
      ? '<div class="sb-ai-guide-note">How to use and read this view is in <strong>View guide</strong>.</div>'
      : '';
    const overlay = document.createElement('div');
    overlay.id = 'sbAiOverlay';
    overlay.className = 'sb-ai-overlay' + (mode === 'full' ? ' sb-ai-overlay--overall' : ' sb-ai-overlay--local');
    overlay.dataset.stale = stale ? '1' : '0';
    const scopeLabel = mode === 'full' ? 'Full analysis' : 'This view';
    const scopeHtml = this.module === 'independent'
      ? `<div class="sb-ai-scope-switch" role="group" aria-label="Interpretation scope">
          <button type="button" class="sb-ai-scope-btn${mode === 'full' ? '' : ' is-selected'}" data-ai-scope="view">This view</button>
          <button type="button" class="sb-ai-scope-btn${mode === 'full' ? ' is-selected' : ''}" data-ai-scope="full">Full analysis</button>
        </div>`
      : `<span class="sb-ai-scope">${scopeLabel}</span>`;
    overlay.innerHTML = `
      <div class="sb-ai-panel ${mode === 'full' ? 'sb-ai-panel--overall' : 'sb-ai-panel--local'}">
        <div class="sb-ai-header">
          <div class="sb-ai-header-copy">
            ${scopeHtml}
            <span class="sb-ai-title">${titleIconHtml} ${this._escapeAiHtml(title)}</span>
          </div>
          <button class="sb-ai-close" onclick="document.getElementById('sbAiOverlay').remove()" title="Close">&times;</button>
        </div>
        <div class="sb-ai-body">${bodyHtml}</div>
        <div class="sb-ai-footer">
          <div class="sb-ai-actions">
            <button type="button" class="sb-ai-action-btn" data-ai-action="copy"><i class="fa-solid fa-copy"></i> Copy</button>
            <button type="button" class="sb-ai-action-btn" data-ai-action="refresh"><i class="fa-solid fa-rotate"></i> Refresh</button>
            <span id="sbAiActionStatus" class="sb-ai-action-status" hidden></span>
          </div>
          ${guideNote}
          <div class="sb-ai-disclaimer">${footerNote}</div>
        </div>
      </div>
    `;
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) { overlay.remove(); return; }
      const scopeBtn = e.target.closest('[data-ai-scope]');
      if (scopeBtn && this.module === 'independent') {
        const scope = scopeBtn.getAttribute('data-ai-scope');
        if (scope === 'full' && mode !== 'full') this._sbAiIndependentInterpret();
        else if (scope === 'view' && mode === 'full') this._sbAiIndependentTabInterpret();
        return;
      }
      const actionBtn = e.target.closest('[data-ai-action]');
      if (actionBtn) {
        const action = actionBtn.getAttribute('data-ai-action');
        if (action === 'copy') this._copyAiOverlayText();
        else if (action === 'refresh') this._refreshLastAi();
        return;
      }
      const hdr = e.target.closest('.sb-ai-collapsible-hdr');
      if (!hdr) return;
      const id   = hdr.dataset.target;
      const body = document.getElementById(id);
      if (!body) return;
      const open = body.classList.toggle('sb-ai-collapsible-body--open');
      hdr.querySelector('.sb-ai-chevron')?.classList.toggle('sb-ai-chevron--open', open);
    });
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('sb-ai-overlay--visible'));
  }
};

window.StatisticoHeader = StatisticoHeader;
window.openUniSourceFilter = function () { StatisticoHeader.openUniRowFilter(); };
window.openUniFilterHelp = function () { StatisticoHeader.openUniFilterHelp(); };
window.updateUniFilterButtonState = function () { StatisticoHeader.updateUniFilterChrome(); };

// Auto-initialize on DOM load
document.addEventListener('DOMContentLoaded', () => {
  console.log('✅ StatisticoHeader loaded and ready');
  try { StatisticoHeader._installResultsFit(); } catch (_e) {}

  // Recovery: if logistic results page inline script crashed, reload from v3
  (function _logisticRecovery() {
    try {
      var href = window.location.href || '';
      if (href.indexOf('logistic-results') === -1) return;
      if (window.switchTab) return; // inline script initialized fine
      console.warn('[shared-header] Logistic results page script failed — fetching v3 recovery...');
      var base = href.split('/logistic/')[0] + '/logistic/';
      var v3url = base + 'logistic-results-v3.html?recovered=1&cb=' + Date.now();
      var xhr = new XMLHttpRequest();
      xhr.open('GET', v3url, true);
      xhr.onload = function () {
        if (xhr.status === 200 && xhr.responseText.length > 500) {
          document.open();
          document.write(xhr.responseText);
          document.close();
        }
      };
      xhr.send();
    } catch (_e) { console.error('[shared-header] recovery error', _e); }
  })();
  
  // Add keyboard shortcut for refresh
  document.addEventListener('keydown', (e) => {
    // Ctrl+R or Cmd+R or F5
    if ((e.ctrlKey || e.metaKey) && e.key === 'r') {
      e.preventDefault();
      StatisticoHeader.refreshView();
    } else if (e.key === 'F5') {
      e.preventDefault();
      StatisticoHeader.refreshView();
    }
  });

  document.addEventListener('click', (e) => {
    const menu = document.getElementById('headerDecimalMenu');
    const btn = document.getElementById('headerDecimalBtn');
    if (!menu || !btn) return;
    if (!menu.contains(e.target) && !btn.contains(e.target)) {
      StatisticoHeader.closeDecimalMenu();
    }
  });
});
