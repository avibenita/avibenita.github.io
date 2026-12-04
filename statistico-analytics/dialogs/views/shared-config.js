/* ═══════════════════════════════════════════════════════════════════════════
   shared tooltip bootstrap
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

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
    if (window.StatisticoTooltip && typeof window.StatisticoTooltip.init === 'function') {
      window.StatisticoTooltip.init();
      window.StatisticoTooltip.refresh();
    }
  }

  function ensureTooltipScript() {
    if (window.StatisticoTooltip) {
      initTooltip();
      return;
    }
    const scriptId = 'st-tooltip-template-script';
    if (document.getElementById(scriptId)) return;
    const script = document.createElement('script');
    script.id = scriptId;
    script.src = resolveAssetUrl('src/shared/js/tooltip-template.js?v=20261123notab');
    script.async = true;
    script.onload = initTooltip;
    document.head.appendChild(script);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureTooltipScript);
  } else {
    ensureTooltipScript();
  }
})();

/* ═══════════════════════════════════════════════════════════════════════════
   shared-config.js  –  Theme toggle + utilities for config dialogs
   VERSION: 2026-03-09-003
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const STORAGE_KEY = 'statistico-config-theme';

  function isHubDemoEmbed() {
    try {
      const p = new URLSearchParams(window.location.search || '');
      return p.get('demo') === '1' || p.get('embed') === '1';
    } catch (_) {
      return false;
    }
  }

  // ── Apply theme to <html> and sync button visuals ──────────────────────
  function applyTheme(theme) {
    if (isHubDemoEmbed()) theme = 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    if (isHubDemoEmbed()) {
      document.documentElement.setAttribute('data-hub-embed', '1');
      document.documentElement.classList.add('demo-force-dark', 'demo-embed-root');
    }

    const btn = document.getElementById('cfgThemeToggle');
    if (!btn) return;

    if (isHubDemoEmbed()) {
      btn.hidden = true;
      btn.style.display = 'none';
      return;
    }

    const icon  = btn.querySelector('.cfg-toggle-icon');
    const label = btn.querySelector('.cfg-toggle-label');

    if (icon)  icon.textContent  = theme === 'light' ? '☀️' : '🌙';
    if (label) label.textContent = theme === 'light' ? 'Light' : 'Dark';

    btn.title = theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode';
  }

  function getSaved() {
    if (isHubDemoEmbed()) return 'dark';
    try { return localStorage.getItem(STORAGE_KEY) || 'light'; } catch (_) { return 'light'; }
  }

  function saveTheme(t) {
    if (isHubDemoEmbed()) return;
    try { localStorage.setItem(STORAGE_KEY, t); } catch (_) {}
  }

  function toggleTheme() {
    if (isHubDemoEmbed()) return;
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    saveTheme(next);
    applyTheme(next);
  }

  function injectSiteReturnLink() {
    if (!isHubDemoEmbed()) return;
    try { if (window.self !== window.top) return; } catch (_) {}
    if (document.getElementById('st-site-return')) return;

    if (!document.getElementById('st-site-return-style')) {
      var style = document.createElement('style');
      style.id = 'st-site-return-style';
      style.textContent =
        '.st-site-return{display:inline-flex;align-items:center;gap:6px;flex-shrink:0;margin-right:10px;' +
        'padding:5px 11px;border-radius:999px;text-decoration:none;font-size:11px;font-weight:700;' +
        'color:#e8f6ff;border:1px solid rgba(120,200,255,.45);background:rgba(120,200,255,.16);white-space:nowrap}' +
        '.st-site-return:hover{filter:brightness(1.12);color:#fff}';
      document.head.appendChild(style);
    }

    var a = document.createElement('a');
    a.id = 'st-site-return';
    a.className = 'st-site-return';
    a.href = 'https://statistico.live/Statistico-Website/index-Addins.html';
    a.innerHTML = '← Back to Specialized Tools';
    var header = document.querySelector('.cfg-header');
    if (header) header.insertBefore(a, header.firstChild);
    else document.body.insertBefore(a, document.body.firstChild);
  }

  // Apply saved theme immediately (prevents flash)
  applyTheme(getSaved());

  // Re-sync once DOM is ready (so button icon reflects state)
  document.addEventListener('DOMContentLoaded', function () {
    applyTheme(getSaved());
    injectSiteReturnLink();
    const btn = document.getElementById('cfgThemeToggle');
    if (btn && !isHubDemoEmbed()) btn.addEventListener('click', toggleTheme);
    if (!document.getElementById('statistico-minimal-css')) {
      const link = document.createElement('link');
      link.id = 'statistico-minimal-css';
      link.rel = 'stylesheet';
      link.href = '../shared-minimal.css?v=20260601s';
      document.head.appendChild(link);
    }
  });

  // Expose globally
  window.CfgTheme = { toggle: toggleTheme, apply: applyTheme, get: getSaved };
})();

/* ═══════════════════════════════════════════════════════════════════════════
   CfgSave  –  Shared save / load utilities for all config dialogs
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const SAVE_BTN_TEXT = 'Save this Configuration';
  const SAVE_BTN_TIP = 'Save this configuration';
  const SAVE_BTN_TIP_HTML =
    '<strong class="st-tt-title"><i class="fa-solid fa-floppy-disk" style="margin-right:5px;opacity:.85;"></i>Save this Configuration</strong>' +
    '<span class="st-tt-body">Stores your current setup — selected variables, method, and all options — so you can reload it instantly without re-entering anything.</span>' +
    '<span class="st-tt-hint">Saved in your browser (localStorage), not in the workbook. Will not transfer to other devices or browsers.</span>';
  const LOAD_BTN_TIP = 'Browse saved configurations';
  const LOAD_BTN_TIP_HTML =
    '<strong class="st-tt-title"><i class="fa-solid fa-folder-open" style="margin-right:5px;opacity:.85;"></i>Saved Configurations</strong>' +
    '<span class="st-tt-body">Browse and restore previously saved setups. Selecting one reloads all your variables, method, and options in one click.</span>' +
    '<span class="st-tt-hint">Only configs saved from this analysis type are shown.</span>';
  const LOAD_BTN_TEXT = (count) => count > 0 ? `Saved configs (${count})...` : 'Saved configs...';

  function escHtml(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  // The rich hover tooltip must not linger under modal overlays.
  function hideTooltip() {
    if (window.StatisticoTooltip && typeof window.StatisticoTooltip.hide === 'function') {
      window.StatisticoTooltip.hide();
    }
  }

  /* ── localStorage helpers ─────────────────────────────────────────────── */
  function getSavedList(storageKey) {
    try { return JSON.parse(localStorage.getItem(storageKey) || '[]'); } catch (_) { return []; }
  }
  function putSavedList(storageKey, arr) {
    try { localStorage.setItem(storageKey, JSON.stringify(arr)); } catch (_) {}
  }

  function syncConfigButtons(storageKey) {
    if (!storageKey) return;
    const saveBtn = document.getElementById('btnSaveConfig');
    const loadBtn = document.getElementById('btnLoadPrev');
    const count = getSavedList(storageKey).length;

    if (saveBtn) {
      saveBtn.removeAttribute('title');
      saveBtn.setAttribute('aria-label', SAVE_BTN_TIP);
      saveBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> ' + SAVE_BTN_TEXT;
      saveBtn.removeAttribute('data-tip');
      saveBtn.setAttribute('data-st-tip', SAVE_BTN_TIP);
      saveBtn.setAttribute('data-st-tip-html', SAVE_BTN_TIP_HTML);
    }
    if (loadBtn) {
      loadBtn.removeAttribute('title');
      loadBtn.setAttribute('aria-label', LOAD_BTN_TIP);
      loadBtn.innerHTML = '<i class="fa-solid fa-folder-open"></i> ' + LOAD_BTN_TEXT(count);
      loadBtn.removeAttribute('data-tip');
      loadBtn.setAttribute('data-st-tip', LOAD_BTN_TIP);
      loadBtn.setAttribute('data-st-tip-html', LOAD_BTN_TIP_HTML);
      loadBtn.disabled = count === 0;
    }
    if (window.StatisticoTooltip && typeof window.StatisticoTooltip.refresh === 'function') {
      window.StatisticoTooltip.refresh();
    }
  }

  function detectStorageKey() {
    if (typeof window.STORAGE_KEY === 'string' && window.STORAGE_KEY) return window.STORAGE_KEY;
    const keys = Object.keys(window)
      .filter((k) => /^STORAGE_KEY_/.test(k))
      .map((k) => window[k])
      .filter((v) => typeof v === 'string' && /config/i.test(v));
    const unique = Array.from(new Set(keys));
    return unique.length === 1 ? unique[0] : null;
  }

  function autoSyncConfigButtons() {
    const key = detectStorageKey();
    if (key) syncConfigButtons(key);
  }

  /* ── Prompt dialog (replaces blocked window.prompt) ──────────────────── */
  function showCfgPrompt(title, label, defaultVal, onConfirm) {
    if (document.getElementById('cfgPromptOverlay')) return;
    hideTooltip();
    var overlay = document.createElement('div');
    overlay.id = 'cfgPromptOverlay';
    overlay.className = 'cfg-prompt-overlay';
    overlay.innerHTML =
      '<div class="cfg-prompt-box">' +
        '<div class="cfg-prompt-title"><i class="fa-solid fa-floppy-disk"></i>' + escHtml(SAVE_BTN_TEXT) + '</div>' +
        '<div class="cfg-prompt-label">' + escHtml('Configuration name') + '</div>' +
        '<input class="cfg-prompt-input" id="cfgPromptInput" type="text" value="' + escHtml(defaultVal) + '" />' +
        '<div class="cfg-prompt-actions">' +
          '<button class="cfg-btn cancel" id="cfgPromptCancel"><i class="fa-solid fa-times"></i> Cancel</button>' +
          '<button class="cfg-btn" id="cfgPromptOk" style="background:linear-gradient(135deg,#16a34a,#4ade80);color:#fff;border:none;">' +
            '<i class="fa-solid fa-floppy-disk"></i> Save' +
          '</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);
    if (window.StatisticoTooltip && typeof window.StatisticoTooltip.refresh === 'function') {
      window.StatisticoTooltip.refresh(overlay);
    }
    var input = overlay.querySelector('#cfgPromptInput');
    input.focus(); input.select();
    function confirm() {
      var val = input.value.trim();
      overlay.remove();
      if (val) onConfirm(val);
    }
    function cancel() { overlay.remove(); }
    overlay.querySelector('#cfgPromptOk').addEventListener('click', confirm);
    overlay.querySelector('#cfgPromptCancel').addEventListener('click', cancel);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter')  confirm();
      if (e.key === 'Escape') cancel();
    });
    overlay.addEventListener('click', function (e) { if (e.target === overlay) cancel(); });
  }

  /* ── Saved-list dialog ────────────────────────────────────────────────── */
  function showCfgSavedList(storageKey, buildMeta, onLoad) {
    if (document.getElementById('cfgSavedOverlay')) return;
    hideTooltip();
    var saved = getSavedList(storageKey);
    var overlay = document.createElement('div');
    overlay.id = 'cfgSavedOverlay';
    overlay.className = 'cfg-saved-overlay';

    var listHtml = '';
    if (saved.length === 0) {
      listHtml = '<div class="cfg-saved-empty"><i class="fa-solid fa-layer-group" style="font-size:22px;opacity:.35;display:block;margin-bottom:10px;"></i>No saved configurations yet.<br>Configure and click <strong>Save configuration</strong>.</div>';
    } else {
      saved.forEach(function (item) {
        var date = '';
        try { date = new Date(item.savedAt).toLocaleString(); } catch (_) {}
        var metaStr = buildMeta ? buildMeta(item) : '';
        listHtml +=
          '<div class="cfg-saved-item" onclick="CfgSave._loadById(\'' + escHtml(storageKey) + '\',\'' + escHtml(item.id) + '\')">' +
            '<div class="cfg-saved-item-icon"><i class="fa-solid fa-layer-group"></i></div>' +
            '<div class="cfg-saved-item-body">' +
              '<div class="cfg-saved-item-name">' + escHtml(item.name) + '</div>' +
              '<div class="cfg-saved-item-meta">' + escHtml(metaStr) + (metaStr ? ' &nbsp;·&nbsp; ' : '') + escHtml(date) + '</div>' +
            '</div>' +
            '<button class="cfg-saved-item-del" onclick="CfgSave._deleteById(event,\'' + escHtml(storageKey) + '\',\'' + escHtml(item.id) + '\')" title="Delete"><i class="fa-solid fa-trash"></i></button>' +
          '</div>';
      });
    }

    overlay.innerHTML =
      '<div class="cfg-saved-modal">' +
        '<div class="cfg-saved-modal-head">' +
          '<span><i class="fa-solid fa-list-ul"></i>Saved configs</span>' +
          '<button class="cfg-saved-close" id="cfgSavedClose" title="Close">&#x2715;</button>' +
        '</div>' +
        '<div class="cfg-saved-list" id="cfgSavedList">' + listHtml + '</div>' +
        '<div class="cfg-saved-modal-foot">' +
          '<button class="cfg-btn cancel" id="cfgSavedCloseBtn"><i class="fa-solid fa-times"></i> Close</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);
    if (window.StatisticoTooltip && typeof window.StatisticoTooltip.refresh === 'function') {
      window.StatisticoTooltip.refresh(overlay);
    }

    // Store the onLoad callback for use by item clicks
    CfgSave._pendingLoad[storageKey] = onLoad;
    syncConfigButtons(storageKey);

    overlay.querySelector('#cfgSavedClose').addEventListener('click', function () { overlay.remove(); });
    overlay.querySelector('#cfgSavedCloseBtn').addEventListener('click', function () { overlay.remove(); });
    overlay.addEventListener('click', function (e) { if (e.target === overlay) overlay.remove(); });
  }

  /* ── Internal helpers called from dynamic HTML ────────────────────────── */
  var _pendingLoad = {};

  function _loadById(storageKey, id) {
    var overlay = document.getElementById('cfgSavedOverlay');
    if (overlay) overlay.remove();
    var saved = getSavedList(storageKey);
    var item = saved.find(function (s) { return s.id === id; });
    if (!item) return;
    var cb = _pendingLoad[storageKey];
    if (cb) cb(item);
    syncConfigButtons(storageKey);
  }

  function _deleteById(event, storageKey, id) {
    event.stopPropagation();
    var saved = getSavedList(storageKey).filter(function (s) { return s.id !== id; });
    putSavedList(storageKey, saved);
    var overlay = document.getElementById('cfgSavedOverlay');
    if (overlay) overlay.remove();
    // Reopen with updated list (retrieve current callbacks)
    var cb = _pendingLoad[storageKey];
    // rebuild meta fn not stored – just reopen without meta (still shows names)
    showCfgSavedList(storageKey, null, cb);
    syncConfigButtons(storageKey);
  }

  /* ── Save a config entry ─────────────────────────────────────────────── */
  function saveCfgEntry(storageKey, name, spec, onDone) {
    var saved = getSavedList(storageKey);
    var entry = {
      id:      'cfg_' + Date.now(),
      name:    name.trim(),
      savedAt: new Date().toISOString(),
      spec:    spec
    };
    saved.unshift(entry);
    if (saved.length > 20) saved = saved.slice(0, 20);
    putSavedList(storageKey, saved);
    syncConfigButtons(storageKey);
    if (onDone) onDone(entry);
  }

  function attachFormConfig(storageKey, root) {
    var scope = typeof root === 'string' ? document.querySelector(root) : (root || document);
    if (!scope) scope = document;
    function readSpec() {
      var spec = {};
      scope.querySelectorAll('input, select, textarea').forEach(function (el) {
        if (!el.id || (el.closest && el.closest('.cfg-footer'))) return;
        if (el.type === 'checkbox') spec[el.id] = !!el.checked;
        else if (el.type === 'radio') { if (el.checked) spec[el.name || el.id] = el.value; }
        else spec[el.id] = el.value;
      });
      return spec;
    }
    function applySpec(spec) {
      if (!spec) return;
      Object.keys(spec).forEach(function (key) {
        var el = document.getElementById(key);
        if (el && el.type !== 'radio') {
          if (el.type === 'checkbox') el.checked = !!spec[key];
          else el.value = spec[key] == null ? '' : spec[key];
          try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
          return;
        }
        var match = scope.querySelector('input[type="radio"][name="' + key + '"][value="' + spec[key] + '"]');
        if (match) {
          match.checked = true;
          try { match.dispatchEvent(new Event('change', { bubbles: true })); } catch (e2) {}
        }
      });
    }
    function refresh() {
      syncConfigButtons(storageKey);
      var saveBtn = document.getElementById('btnSaveConfig');
      var runBtn = document.getElementById('run-btn') || document.getElementById('primary-action') || document.getElementById('btnRun');
      if (saveBtn && runBtn) saveBtn.disabled = !!runBtn.disabled;
    }
    var saveBtn = document.getElementById('btnSaveConfig');
    var loadBtn = document.getElementById('btnLoadPrev');
    if (saveBtn && !saveBtn.getAttribute('data-cfg-bound')) {
      saveBtn.setAttribute('data-cfg-bound', '1');
      saveBtn.addEventListener('click', function () {
        if (saveBtn.disabled) return;
        showCfgPrompt('Save this Configuration', 'Configuration name', '', function (name) {
          saveCfgEntry(storageKey, name, readSpec(), refresh);
        });
      });
    }
    if (loadBtn && !loadBtn.getAttribute('data-cfg-bound')) {
      loadBtn.setAttribute('data-cfg-bound', '1');
      loadBtn.addEventListener('click', function () {
        showCfgSavedList(storageKey, function () { return ''; }, function (item) {
          applySpec(item && item.spec);
          refresh();
        });
      });
    }
    var runBtn = document.getElementById('run-btn') || document.getElementById('primary-action') || document.getElementById('btnRun');
    if (runBtn && window.MutationObserver) {
      new MutationObserver(refresh).observe(runBtn, { attributes: true, attributeFilter: ['disabled'] });
    }
    refresh();
  }

  // Expose globally
  window.CfgSave = {
    escHtml:          escHtml,
    getSavedList:     getSavedList,
    putSavedList:     putSavedList,
    showPrompt:       showCfgPrompt,
    showSavedList:    showCfgSavedList,
    saveCfgEntry:     saveCfgEntry,
    syncConfigButtons: syncConfigButtons,
    attachFormConfig: attachFormConfig,
    _loadById:        _loadById,
    _deleteById:      _deleteById,
    _pendingLoad:     _pendingLoad
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      autoSyncConfigButtons();
      setTimeout(autoSyncConfigButtons, 300);
      setTimeout(autoSyncConfigButtons, 1200);
    });
  } else {
    autoSyncConfigButtons();
  }

})();

/* ═══════════════════════════════════════════════════════════════════════════
   Input-view range picker
   The worksheet used range is the default. Select range, the current
   selection, or a named range replaces it from inside the module.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  function postParent(payload) {
    try {
      if (window.Office && Office.context && Office.context.ui && typeof Office.context.ui.messageParent === 'function') {
        Office.context.ui.messageParent(JSON.stringify(payload));
        return true;
      }
    } catch (e) {}
    return false;
  }

  function setActive(root, mode) {
    if (!root) return;
    var buttons = root.querySelectorAll('[data-range-mode]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].classList.toggle('is-active', buttons[i].getAttribute('data-range-mode') === mode);
    }
  }

  function injectStyles() {
    if (document.getElementById('cfg-input-range-style')) return;
    var style = document.createElement('style');
    style.id = 'cfg-input-range-style';
    style.textContent =
      '.cfg-range-anchor{position:relative;margin-left:auto;min-width:0;max-width:78%;display:inline-flex;align-items:center;gap:8px;justify-content:flex-end}' +
      '.cfg-range-kicker{flex:none;font-size:10px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--cfg-text3,#64748b)}' +
      '.cfg-range-anchor .reg-model-meta,.cfg-range-anchor .cfg-range-launch{margin-left:0;max-width:280px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:default;font-size:12px;font-weight:700;color:var(--cfg-text);font-variant-numeric:tabular-nums}' +
      '.cfg-range-change{flex:none;border:1px solid var(--cfg-border);background:var(--cfg-surface,#fff);color:var(--cfg-text);border-radius:999px;padding:4px 10px;font-size:11px;font-weight:700;line-height:1.2;cursor:pointer}' +
      '.cfg-range-change:hover,.cfg-range-anchor.is-open .cfg-range-change{border-color:var(--cfg-run-from,#f97316);color:var(--cfg-run-from,#f97316)}' +
      '.cfg-range-menu{position:fixed;z-index:80;min-width:220px;padding:6px;border:1px solid var(--cfg-border);border-radius:8px;background:var(--cfg-surface,#fff);box-shadow:0 10px 28px rgba(15,23,42,.18);display:flex;flex-direction:column;gap:4px}' +
      '.cfg-range-menu[hidden]{display:none}' +
      '.cfg-range-menu button{display:block;width:100%;text-align:left;border:1px solid transparent;background:transparent;color:var(--cfg-text);border-radius:6px;padding:7px 8px;font-size:12px;font-weight:600;cursor:pointer}' +
      '.cfg-range-menu button:hover{background:var(--cfg-surface2,rgba(0,0,0,.04))}' +
      '.cfg-range-menu button.is-active{border-color:var(--cfg-run-from,#f97316);box-shadow:inset 0 0 0 1px var(--cfg-run-from,#f97316)}' +
      '.cfg-range-menu select{height:28px;width:100%;border-radius:6px;border:1px solid var(--cfg-border);background:var(--cfg-surface2,#fff);color:var(--cfg-text);font-size:11px}' +
      '.cfg-range-note{font-size:11px;color:#c2410c;padding:0 4px}' +
      '.cfg-range-spinner{position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;gap:10px;background:var(--cfg-bg,#f4f7fb);color:var(--cfg-text3,#64748b);font-size:14px;font-weight:650}' +
      '.cfg-range-spinner[hidden]{display:none}' +
      '.cfg-range-spinner i{font-size:22px;color:var(--cfg-run-from,#f97316)}' +
      '.ps-data-actions .cfg-btn.is-active,.cfg-btn-small.is-active{box-shadow:inset 0 0 0 1px var(--cfg-run-from,#f97316);border-color:var(--cfg-run-from,#f97316)}';
    document.head.appendChild(style);
  }

  function rowCount(body) {
    if (!body || typeof body !== 'object') return null;
    if (Array.isArray(body.rows)) return body.rows.length;
    if (Array.isArray(body.values) && body.values.length) return Math.max(0, body.values.length - 1);
    return null;
  }

  function addressFromMessage(message) {
    var bodies = [message && message.payload, message && message.data, message];
    for (var i = 0; i < bodies.length; i++) {
      var body = bodies[i];
      if (!body || typeof body !== 'object' || !body.address) continue;
      return { address: String(body.address), rows: rowCount(body) };
    }
    return null;
  }

  function ensureUsedButton() {
    if (document.getElementById('use-used') || document.getElementById('btnUseUsed')) return true;
    var anchor = document.getElementById('use-selection') || document.getElementById('btnUseSelection') ||
      document.getElementById('pick-range') || document.getElementById('btnPickRange');
    if (!anchor || !anchor.parentNode) return false;
    injectStyles();
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = anchor.id.indexOf('btn') === 0 ? 'btnUseUsed' : 'use-used';
    btn.className = anchor.className;
    btn.setAttribute('data-range-mode', 'used');
    btn.title = 'Use the detected worksheet range';
    btn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Used range';
    anchor.parentNode.insertBefore(btn, anchor);
    var selection = document.getElementById('use-selection') || document.getElementById('btnUseSelection');
    var pick = document.getElementById('pick-range') || document.getElementById('btnPickRange');
    if (selection) selection.setAttribute('data-range-mode', 'selection');
    if (pick) pick.setAttribute('data-range-mode', 'prompt');
    var group = anchor.parentNode;
    group.addEventListener('click', function (ev) {
      var target = ev.target;
      while (target && target !== group && !(target.getAttribute && target.getAttribute('data-range-mode'))) {
        target = target.parentNode;
      }
      if (!target || target === group) return;
      setActive(group, target.getAttribute('data-range-mode'));
    });
    btn.addEventListener('click', function () {
      var addr = document.getElementById('mvRangeAddr') || document.getElementById('data-note');
      if (addr) addr.textContent = 'Reading the worksheet range…';
      postParent({ action: 'useUsed' });
    });
    setActive(group, 'used');
    return true;
  }

  function isStatusText(text) {
    return /reading|select a range|choose a named|loading range/i.test(text || '');
  }

  var RANGE_RELOAD_KEY = 'statistico.rangeReload';

  function markRangeReload() {
    try { localStorage.setItem(RANGE_RELOAD_KEY, String(Date.now())); } catch (e) {}
  }

  function rangeReloadPending() {
    try {
      var stamp = Number(localStorage.getItem(RANGE_RELOAD_KEY) || 0);
      return stamp > 0 && Date.now() - stamp < 20000;
    } catch (e) { return false; }
  }

  function clearRangeReload() {
    try { localStorage.removeItem(RANGE_RELOAD_KEY); } catch (e) {}
  }

  function showRangeSpinner() {
    markRangeReload();
    var spinner = document.getElementById('loadingSpinner');
    var main = document.getElementById('mainContent');
    if (spinner) {
      spinner.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Loading range…';
      spinner.style.display = 'flex';
      if (main) main.style.display = 'none';
      return;
    }
    var overlay = document.getElementById('cfgRangeSpinner');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'cfgRangeSpinner';
      overlay.className = 'cfg-range-spinner';
      overlay.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Loading range…</span>';
      document.body.appendChild(overlay);
    }
    overlay.hidden = false;
  }

  function hideRangeSpinner() {
    clearRangeReload();
    var overlay = document.getElementById('cfgRangeSpinner');
    if (overlay) overlay.hidden = true;
    var spinner = document.getElementById('loadingSpinner');
    var main = document.getElementById('mainContent');
    if (!spinner || !main) return;
    if (!/loading range/i.test(spinner.textContent || '')) return;
    spinner.style.display = 'none';
    main.style.display = 'flex';
  }

  function restoreInputAfterRangeError() {
    hideRangeSpinner();
    var spinner = document.getElementById('loadingSpinner');
    var main = document.getElementById('mainContent');
    if (spinner) spinner.style.display = 'none';
    if (main) main.style.display = 'flex';
  }

  function watchRangeReload(host) {
    if (!host || !rangeReloadPending()) return;
    var text = (host.textContent || '').trim();
    if (text && text !== '-' && !isStatusText(text)) {
      clearRangeReload();
      return;
    }
    var spinner = document.getElementById('loadingSpinner');
    if (spinner && spinner.style.display !== 'none') {
      spinner.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Loading range…';
    }
    var obs = new MutationObserver(function () {
      var next = (host.textContent || '').trim();
      if (next && next !== '-' && !isStatusText(next)) {
        clearRangeReload();
        obs.disconnect();
      }
    });
    obs.observe(host, { childList: true, characterData: true, subtree: true });
  }

  function attachMenu(host) {
    if (!host || !host.parentNode || document.getElementById('cfgInputRange')) return false;
    injectStyles();
    var wrap = document.createElement('span');
    wrap.className = 'cfg-range-anchor';
    host.parentNode.insertBefore(wrap, host);
    var kicker = document.createElement('span');
    kicker.className = 'cfg-range-kicker';
    kicker.textContent = 'Range';
    wrap.appendChild(kicker);
    wrap.appendChild(host);
    host.classList.add('cfg-range-launch');
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'cfg-range-change';
    button.textContent = 'Change range';
    button.setAttribute('aria-haspopup', 'menu');
    button.setAttribute('aria-expanded', 'false');
    wrap.appendChild(button);

    var menu = document.createElement('div');
    menu.id = 'cfgInputRange';
    menu.className = 'cfg-range-menu';
    menu.setAttribute('role', 'menu');
    menu.hidden = true;
    menu.innerHTML =
      '<button type="button" data-range-mode="used" class="is-active">Used range</button>' +
      '<button type="button" data-range-mode="prompt">Select range</button>' +
      '<button type="button" data-range-mode="selection">Current selection</button>' +
      '<button type="button" data-range-mode="named">Named range</button>' +
      '<select id="cfgInputNamedRange" hidden><option value="">— Select a named range —</option></select>' +
      '<div class="cfg-range-note" id="cfgInputRangeNote"></div>';
    document.body.appendChild(menu);

    var note = menu.querySelector('#cfgInputRangeNote');
    var named = menu.querySelector('#cfgInputNamedRange');
    var waitTimer = null;

    function clearWait() {
      if (waitTimer) {
        clearTimeout(waitTimer);
        waitTimer = null;
      }
    }

    function expectReply() {
      clearWait();
      waitTimer = setTimeout(function () {
        waitTimer = null;
        if (!isStatusText(host.textContent)) return;
        restoreInputAfterRangeError();
        var saved = host.getAttribute('data-range-label');
        if (saved) host.textContent = saved;
        showNote('Close the Statistico pane and open it again, then change the range.');
        openMenu();
      }, 13000);
    }

    function showNote(text) {
      if (note) note.textContent = text || '';
    }

    function place() {
      var rect = button.getBoundingClientRect();
      var width = Math.max(220, menu.offsetWidth || 220);
      var left = Math.min(window.innerWidth - width - 8, Math.max(8, rect.right - width));
      menu.style.left = left + 'px';
      menu.style.top = (rect.bottom + 6) + 'px';
    }

    function closeMenu() {
      menu.hidden = true;
      button.setAttribute('aria-expanded', 'false');
      wrap.classList.remove('is-open');
    }

    function openMenu() {
      menu.hidden = false;
      button.setAttribute('aria-expanded', 'true');
      wrap.classList.add('is-open');
      place();
    }

    function toggleMenu() {
      if (menu.hidden) openMenu();
      else closeMenu();
    }

    button.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      toggleMenu();
    });
    document.addEventListener('click', function () { closeMenu(); });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') closeMenu();
    });
    window.addEventListener('resize', function () {
      if (!menu.hidden) place();
    });

    menu.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var target = ev.target;
      while (target && target !== menu && !(target.getAttribute && target.getAttribute('data-range-mode'))) {
        target = target.parentNode;
      }
      if (!target || target === menu) return;
      var mode = target.getAttribute('data-range-mode');
      setActive(menu, mode);
      showNote('');
      if (mode === 'named') {
        named.hidden = false;
        place();
        postParent({ action: 'listNamedRanges' });
        return;
      }
      named.hidden = true;
      if (!isStatusText(host.textContent)) host.setAttribute('data-range-label', host.textContent);
      host.textContent = mode === 'prompt' ? 'Select a range in Excel…' : 'Reading the worksheet range…';
      closeMenu();
      var action = mode === 'prompt' ? 'pickRange' : (mode === 'selection' ? 'useSelection' : 'useUsed');
      if (!postParent({ action: action })) {
        clearWait();
        restoreInputAfterRangeError();
        showNote('Range changes are available inside Excel.');
        openMenu();
      } else if (mode === 'prompt') {
        showRangeSpinner();
        expectReply();
      } else {
        expectReply();
      }
    });

    named.addEventListener('change', function () {
      if (!named.value) return;
      setActive(menu, 'named');
      if (!isStatusText(host.textContent)) host.setAttribute('data-range-label', host.textContent);
      host.textContent = 'Reading the worksheet range…';
      showNote('');
      closeMenu();
      if (!postParent({ action: 'useNamed', name: named.value })) {
        clearWait();
        restoreInputAfterRangeError();
        showNote('Range changes are available inside Excel.');
        openMenu();
      } else {
        expectReply();
      }
    });

    watchRangeReload(host);

    menu.__cfgRange = {
      host: host,
      setAddress: function (found) {
        if (!found || !found.address || !isStatusText(host.textContent)) return;
        clearWait();
        host.textContent = found.address;
        host.title = found.address;
        showNote('');
        hideRangeSpinner();
      },
      setError: function (text) {
        clearWait();
        restoreInputAfterRangeError();
        var saved = host.getAttribute('data-range-label');
        if (saved && isStatusText(host.textContent)) host.textContent = saved;
        showNote(text || 'Could not read that range.');
        openMenu();
      },
      setNames: function (names) {
        var current = named.value;
        named.innerHTML = '<option value="">— Select a named range —</option>';
        (names || []).forEach(function (name) {
          var option = document.createElement('option');
          option.value = name;
          option.textContent = name;
          if (name === current) option.selected = true;
          named.appendChild(option);
        });
        named.hidden = false;
        if (!menu.hidden) place();
      }
    };
    return true;
  }

  function install() {
    if (document.getElementById('cfgInputRange')) return true;
    var host = document.getElementById('tbRange') || document.getElementById('pt2SourceBadge');
    if (host) return attachMenu(host);
    if (document.getElementById('pick-range') || document.getElementById('btnPickRange') ||
        document.getElementById('use-selection') || document.getElementById('btnUseSelection')) {
      return ensureUsedButton();
    }
    return false;
  }

  function escapeHtml(text) {
    return String(text || '').replace(/[&<>"]/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch];
    });
  }

  function sheetStillLoading() {
    var main = document.getElementById('mainContent');
    if (!main) return true;
    var display = main.style.display;
    return display === 'none' || display === '';
  }

  function showEmptySheetMessage(text) {
    var spinner = document.getElementById('loadingSpinner');
    if (!spinner) return false;
    if (!document.getElementById('cfg-empty-sheet-style')) {
      var style = document.createElement('style');
      style.id = 'cfg-empty-sheet-style';
      style.textContent = '.cfg-empty-sheet{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;max-width:440px;text-align:center;color:var(--cfg-text,#0f172a);font-size:14px;line-height:1.45}.cfg-empty-sheet i{font-size:22px;color:var(--cfg-run-from,#f97316)}.cfg-empty-sheet strong{font-size:15px}';
      document.head.appendChild(style);
    }
    var message = text || 'This worksheet is empty. Add a header row and at least one data row, or load the demo data.';
    var isEmpty = /^This worksheet is empty\./.test(message);
    var title = isEmpty ? 'This worksheet is empty.' : 'No worksheet data';
    var detail = isEmpty ? message.replace(/^This worksheet is empty\.\s*/, '') : message;
    spinner.style.display = 'flex';
    spinner.innerHTML = '<div class="cfg-empty-sheet"><i class="fa-solid fa-table" aria-hidden="true"></i><strong>' + escapeHtml(title) + '</strong><span>' + escapeHtml(detail) + '</span></div>';
    var status = document.getElementById('statistico-demo-status');
    if (status && !/^Demo data/.test(status.textContent || '')) status.textContent = message;
    return true;
  }

  function onParentMessage(arg) {
    var message;
    try { message = JSON.parse(arg && arg.message ? arg.message : '{}'); } catch (e) { return; }
    if (message.message && /RANGE_ERROR$/.test(message.type || '')) {
      if (sheetStillLoading() && showEmptySheetMessage(message.message)) return;
      var errorBar = document.getElementById('cfgInputRange');
      if (errorBar && errorBar.__cfgRange) errorBar.__cfgRange.setError(message.message);
      return;
    }
    var bar = document.getElementById('cfgInputRange');
    if (!bar || !bar.__cfgRange) return;
    if (message.type === 'NAMED_RANGES') {
      bar.__cfgRange.setNames(message.names || []);
      return;
    }
    if (message.type === 'INPUT_RANGE_READY') {
      if (message.address) bar.__cfgRange.setAddress({ address: message.address });
      else hideRangeSpinner();
      postParent({ action: 'requestData' });
      return;
    }
    var found = addressFromMessage(message);
    if (found) bar.__cfgRange.setAddress(found);
  }

  function bindMessages() {
    if (!window.Office || !Office.onReady) return;
    Office.onReady(function () {
      if (!Office.context || !Office.context.ui || typeof Office.context.ui.addHandlerAsync !== 'function') return;
      try {
        Office.context.ui.addHandlerAsync(Office.EventType.DialogParentMessageReceived, onParentMessage, function () {
          postParent({ action: 'requestData' });
        });
        setTimeout(function () {
          if (!sheetStillLoading() || document.querySelector('.cfg-empty-sheet')) return;
          showEmptySheetMessage('This worksheet is empty. Add a header row and at least one data row, or load the demo data.');
        }, 3500);
      } catch (e) {}
    });
  }

  function start() {
    if (!install()) return;
    bindMessages();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
