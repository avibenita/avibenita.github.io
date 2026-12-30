/* Shared tooltip template for Statistico surfaces */
(function () {
  'use strict';

  if (window.StatisticoTooltip) return;

  const TOOLTIP_ID = 'statistico-shared-tooltip';
  const STYLE_ID = 'statistico-shared-tooltip-style';
  const SCRIPT_FLAG = 'data-st-tooltip-managed';
  let activeAnchor = null;
  let initialized = false;
  let moveCheckRaf = null;
  let openQuietUntil = 0;

  function holdOpenTooltip() {
    openQuietUntil = Date.now() + 700;
    hide();
    window.setTimeout(function () {
      if (Date.now() >= openQuietUntil) hide();
    }, 720);
  }

  function openingQuiet() {
    return Date.now() < openQuietUntil;
  }

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .st-tooltip {
        position: fixed;
        z-index: 2147483000;
        max-width: 280px;
        min-width: 140px;
        padding: 10px 12px;
        border-radius: 10px;
        /* Office's dark color-scheme was repainting this light card as the
           page canvas. Lock the element to light and beat later !important rules. */
        color-scheme: light !important;
        forced-color-adjust: none !important;
        background: #f8fafc !important;
        background-color: #f8fafc !important;
        background-image: linear-gradient(#f8fafc, #f8fafc) !important;
        color: #1e293b !important;
        -webkit-text-fill-color: #1e293b !important;
        border: 1px solid rgba(15, 23, 42, .12) !important;
        font-size: 11.5px;
        font-weight: 400;
        line-height: 1.45;
        box-shadow:
          0 1px 2px rgba(15, 23, 42, .08),
          0 12px 32px rgba(15, 23, 42, .28),
          0 0 0 1px rgba(255,255,255,.7) inset;
        pointer-events: none;
        opacity: 0;
        transform: translateY(6px);
        transition: opacity .14s ease, transform .14s ease;
        white-space: normal;
      }
      .st-tooltip[data-visible="1"] {
        opacity: 1;
        transform: translateY(0);
      }
      .st-tooltip[data-place="above"] {
        transform: translateY(-4px);
      }
      .st-tooltip[data-place="above"][data-visible="1"] {
        opacity: 1;
        transform: translateY(0);
      }
      .st-tt-title {
        display: block;
        font-size: 12px;
        font-weight: 700;
        color: #0f172a !important;
        -webkit-text-fill-color: #0f172a !important;
        margin-bottom: 4px;
        letter-spacing: .01em;
      }
      .st-tt-body {
        display: block;
        font-size: 11px;
        color: #475569 !important;
        -webkit-text-fill-color: #475569 !important;
        line-height: 1.5;
      }
      .st-tt-hint {
        display: block;
        margin-top: 5px;
        font-size: 10.5px;
        color: #64748b !important;
        -webkit-text-fill-color: #64748b !important;
        font-style: italic;
      }
      /* Suppress legacy CSS tooltips once managed by this script */
      [${SCRIPT_FLAG}="1"].info-balloon::after,
      [${SCRIPT_FLAG}="1"].info-balloon:hover::after,
      [${SCRIPT_FLAG}="1"].info-balloon:focus::after {
        content: none !important;
        opacity: 0 !important;
        visibility: hidden !important;
      }
      [${SCRIPT_FLAG}="1"] .metric-tip,
      [${SCRIPT_FLAG}="1"]:hover .metric-tip {
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      [${SCRIPT_FLAG}="1"].stat-info-tip--wrapped::after,
      [${SCRIPT_FLAG}="1"].stat-info-tip--wrapped:hover::after,
      [${SCRIPT_FLAG}="1"].stat-info-tip--wrapped:focus-visible::after {
        content: none !important;
        opacity: 0 !important;
        visibility: hidden !important;
      }
      [${SCRIPT_FLAG}="1"].res-tooltip .res-tooltiptext,
      [${SCRIPT_FLAG}="1"].res-tooltip:hover .res-tooltiptext {
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      [${SCRIPT_FLAG}="1"].hub-family-note .hub-family-tip,
      [${SCRIPT_FLAG}="1"].hub-family-note:hover .hub-family-tip,
      [${SCRIPT_FLAG}="1"].hub-family-note:focus-visible .hub-family-tip {
        display: none !important;
      }
    `;
    document.head.appendChild(style);
  }

  function paintTooltip(node) {
    if (!node || !node.style) return;
    const set = (prop, value) => node.style.setProperty(prop, value, 'important');
    set('color-scheme', 'light');
    set('forced-color-adjust', 'none');
    set('background', '#f8fafc');
    set('background-color', '#f8fafc');
    set('background-image', 'linear-gradient(#f8fafc, #f8fafc)');
    set('color', '#1e293b');
    set('-webkit-text-fill-color', '#1e293b');
    set('border', '1px solid rgba(15, 23, 42, 0.12)');
    set('box-shadow', '0 1px 2px rgba(15, 23, 42, 0.08), 0 12px 32px rgba(15, 23, 42, 0.28), inset 0 0 0 1px rgba(255, 255, 255, 0.7)');
  }

  function ensureTooltipNode() {
    let node = document.getElementById(TOOLTIP_ID);
    if (!node) {
      if (!document.body) return null;
      node = document.createElement('div');
      node.id = TOOLTIP_ID;
      node.className = 'st-tooltip';
      node.setAttribute('role', 'tooltip');
      node.setAttribute('data-visible', '0');
      document.body.appendChild(node);
    }
    paintTooltip(node);
    return node;
  }

  function isTabControl(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.getAttribute('role') === 'tab') return true;
    const cls = el.classList;
    if (!cls) return false;
    return cls.contains('ws-mode-tab')
      || cls.contains('hub-nav-tab')
      || cls.contains('header-tab')
      || cls.contains('sb-facet');
  }

  function clearTabTooltip(el) {
    const title = (el.getAttribute('title') || '').trim();
    const tip = (el.getAttribute('data-st-tip') || '').trim();
    if (!el.getAttribute('data-caption')) {
      const caption = tip || title;
      if (caption) el.setAttribute('data-caption', caption);
    }
    el.removeAttribute('title');
    el.removeAttribute('data-st-tip');
    el.removeAttribute('data-st-tip-html');
    el.removeAttribute('data-tip');
    el.removeAttribute('data-st-title-orig');
    el.removeAttribute(SCRIPT_FLAG);
  }

  function resolveText(el) {
    if (!el) return '';
    const labeled = (
      el.getAttribute('data-st-tip') ||
      el.getAttribute('data-tip') ||
      el.getAttribute('data-info') ||
      el.getAttribute('title') ||
      ''
    ).trim();
    if (labeled) return labeled;
    if (el.classList && el.classList.contains('hub-family-note')) {
      const inner = el.querySelector('.hub-family-tip');
      const innerText = inner && inner.textContent ? inner.textContent.trim() : '';
      if (innerText) return innerText;
      return (el.getAttribute('aria-label') || '').trim();
    }
    return '';
  }

  function resolveHtml(el) {
    if (!el) return '';
    return (el.getAttribute('data-st-tip-html') || '').trim();
  }

  function prepareElement(el) {
    if (!el) return;
    if (el.closest && el.closest(".hub-family-module") && !(el.classList && el.classList.contains("hub-family-note"))) return;
    if (isTabControl(el)) {
      clearTabTooltip(el);
      return;
    }
    const text = resolveText(el);
    const html = resolveHtml(el);
    if (!text && !html) return;
    if (!el.getAttribute('data-st-tip') && text) el.setAttribute('data-st-tip', text);
    if (el.getAttribute('title')) {
      el.setAttribute('data-st-title-orig', el.getAttribute('title'));
      el.removeAttribute('title');
    }
    el.setAttribute(SCRIPT_FLAG, '1');
  }

  function prepareLegacyElements(root) {
    const scope = root && root.querySelectorAll ? root : document;

    scope.querySelectorAll('.info-balloon[data-info]').forEach((el) => {
      if (!el.getAttribute('data-st-tip')) {
        el.setAttribute('data-st-tip', (el.getAttribute('data-info') || '').trim());
      }
      prepareElement(el);
    });

    scope.querySelectorAll('.metric-help').forEach((el) => {
      if (el.getAttribute('data-st-tip') || el.getAttribute('data-st-tip-html')) return;
      const tip = el.querySelector('.metric-tip');
      if (tip && tip.textContent.trim()) {
        el.setAttribute('data-st-tip', tip.textContent.trim());
      }
      prepareElement(el);
    });

    scope.querySelectorAll('.res-tooltip').forEach((el) => {
      if (el.getAttribute('data-st-tip') || el.getAttribute('data-st-tip-html')) return;
      const tip = el.querySelector('.res-tooltiptext');
      if (tip && tip.textContent.trim()) {
        el.setAttribute('data-st-tip', tip.textContent.trim());
      }
      prepareElement(el);
    });

    scope.querySelectorAll('.hub-family-note').forEach((el) => {
      if (!el.getAttribute('data-st-tip')) {
        const text = resolveText(el);
        if (text) el.setAttribute('data-st-tip', text);
      }
      if (!el.getAttribute('data-st-tip-place')) el.setAttribute('data-st-tip-place', 'above');
      prepareElement(el);
    });

    scope.querySelectorAll(
      '[data-st-tip], [data-st-tip-html], [data-tip], [title], .ws-mode-tab, .hub-nav-tab, .header-tab, .sb-facet, [role="tab"]'
    ).forEach(prepareElement);
  }

  function prefersAbove(anchor) {
    return !!(anchor && anchor.getAttribute('data-st-tip-place') === 'above');
  }

  function applyTipMeasure(anchor, node) {
    if (prefersAbove(anchor)) {
      node.setAttribute('data-place', 'above');
      node.style.setProperty('box-sizing', 'border-box', 'important');
      node.style.setProperty('max-width', '188px', 'important');
      node.style.setProperty('min-width', '0', 'important');
      node.style.setProperty('width', 'max-content', 'important');
    } else {
      node.removeAttribute('data-place');
      node.style.removeProperty('box-sizing');
      node.style.removeProperty('max-width');
      node.style.removeProperty('min-width');
      node.style.removeProperty('width');
    }
  }

  function positionTooltip(anchor, node) {
    const margin = 8;
    const rect = anchor.getBoundingClientRect();
    const nodeRect = node.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const above = prefersAbove(anchor);

    let top = above ? rect.top - nodeRect.height - margin : rect.bottom + margin;
    const leftCentered = rect.left + (rect.width / 2) - (nodeRect.width / 2);
    let left = Math.max(margin, Math.min(leftCentered, vw - nodeRect.width - margin));

    if (above) {
      if (top < margin) top = rect.bottom + margin;
    } else if (top + nodeRect.height > vh - margin) {
      top = rect.top - nodeRect.height - margin;
    }
    if (top < margin) top = margin;
    if (top + nodeRect.height > vh - margin) {
      top = Math.max(margin, vh - nodeRect.height - margin);
    }

    node.style.left = `${Math.round(left)}px`;
    node.style.top = `${Math.round(top)}px`;
  }

  function tipsDismissed() {
    return !!(document.documentElement && document.documentElement.classList.contains('hub-tips-dismissed'));
  }

  function releaseHubTipsIfReady() {
    if (window.StatisticoHubFamily && typeof window.StatisticoHubFamily.releaseLaunchTooltips === 'function') {
      window.StatisticoHubFamily.releaseLaunchTooltips(document);
    }
  }

  function showFor(anchor) {
    if (!anchor || openingQuiet()) return;
    if (anchor.classList && anchor.classList.contains('hub-family-note')) {
      releaseHubTipsIfReady();
      if (tipsDismissed()) return;
    }
    prepareElement(anchor);
    const html = resolveHtml(anchor);
    const text = resolveText(anchor);
    if (!html && !text) return;
    const node = ensureTooltipNode();
    if (html) {
      node.innerHTML = html;
    } else {
      node.textContent = text;
    }
    node.setAttribute('data-visible', '0');
    applyTipMeasure(anchor, node);
    node.style.left = '-9999px';
    node.style.top = '0px';
    activeAnchor = anchor;
    // Measure in this turn. A later frame was letting a stray move hide the
    // note before it ever became visible.
    void node.offsetWidth;
    if (activeAnchor !== anchor) return;
    positionTooltip(anchor, node);
    node.setAttribute('data-visible', '1');
  }

  function hide() {
    const node = document.getElementById(TOOLTIP_ID);
    if (node) node.setAttribute('data-visible', '0');
    activeAnchor = null;
  }

  function closestTooltipAnchor(target) {
    if (!target || !target.closest) return null;
    const anchor = target.closest(`[${SCRIPT_FLAG}="1"]`);
    if (anchor && isTabControl(anchor)) {
      clearTabTooltip(anchor);
      return null;
    }
    return anchor;
  }

  function isPointerOverAnchor(anchor, x, y) {
    if (!anchor || !anchor.getBoundingClientRect) return false;
    if (Number.isFinite(x) && Number.isFinite(y) && !(x === 0 && y === 0)) {
      const rect = anchor.getBoundingClientRect();
      const pad = 8;
      if (x >= rect.left - pad && x <= rect.right + pad && y >= rect.top - pad && y <= rect.bottom + pad) {
        return true;
      }
    }
    const under = document.elementFromPoint(x, y);
    if (!under) return false;
    return anchor === under || (anchor.contains && anchor.contains(under));
  }

  function familyNoteAt(ev) {
    if (!ev || !document.elementsFromPoint || !Number.isFinite(ev.clientX) || !Number.isFinite(ev.clientY)) return null;
    if (ev.clientX === 0 && ev.clientY === 0) return null;
    const stack = document.elementsFromPoint(ev.clientX, ev.clientY);
    for (let i = 0; i < stack.length; i++) {
      const el = stack[i];
      if (el.classList && el.classList.contains('hub-family-note')) return el;
    }
    return null;
  }

  function handlePointerOver(ev) {
    if (openingQuiet()) return;
    releaseHubTipsIfReady();
    const note = familyNoteAt(ev);
    const anchor = note || closestTooltipAnchor(ev.target);
    if (!anchor) return;
    showFor(anchor);
  }

  function handlePointerOut(ev) {
    if (!activeAnchor) return;
    const anchor = closestTooltipAnchor(ev.target);
    if (!anchor) return;
    const to = ev.relatedTarget;
    if (to && anchor.contains(to)) return;
    if (activeAnchor === anchor) hide();
  }

  function handlePointerMove(ev) {
    if (!activeAnchor) {
      releaseHubTipsIfReady();
      const note = familyNoteAt(ev);
      if (note) {
        showFor(note);
        return;
      }
      // Safety net: a visible tooltip with no active anchor is orphaned.
      const node = document.getElementById(TOOLTIP_ID);
      if (node && node.getAttribute('data-visible') === '1') hide();
      return;
    }
    if (moveCheckRaf) return;
    moveCheckRaf = requestAnimationFrame(() => {
      moveCheckRaf = null;
      if (!activeAnchor) return;
      if (!isPointerOverAnchor(activeAnchor, ev.clientX, ev.clientY)) {
        hide();
      }
    });
  }

  function handleFocusIn(ev) {
    const anchor = closestTooltipAnchor(ev.target);
    if (!anchor) return;
    if (ev.target.matches && ev.target.matches(':focus-visible')) {
      showFor(anchor);
    }
  }

  function handleFocusOut(ev) {
    const anchor = closestTooltipAnchor(ev.target);
    if (!anchor) return;
    if (activeAnchor === anchor) hide();
  }

  function init() {
    if (!document.body) {
      document.addEventListener('DOMContentLoaded', init, { once: true });
      return;
    }
    ensureStyle();
    ensureTooltipNode();
    prepareLegacyElements(document);

    if (initialized) {
      holdOpenTooltip();
      return;
    }
    initialized = true;

    document.addEventListener('pointerover', handlePointerOver, true);
    document.addEventListener('pointerout', handlePointerOut, true);
    document.addEventListener('pointermove', handlePointerMove, true);
    // Clicking an anchor triggers its action (often a modal): retire the tooltip.
    document.addEventListener('pointerdown', hide, true);
    document.addEventListener('mousedown', hide, true);

    // Fallback for environments without reliable pointer events
    document.addEventListener('mouseover', handlePointerOver, true);
    document.addEventListener('mouseout', handlePointerOut, true);

    document.addEventListener('focusin', handleFocusIn, true);
    document.addEventListener('focusout', handleFocusOut, true);

    window.addEventListener('scroll', hide, true);
    window.addEventListener('blur', hide);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) hide();
    });
    holdOpenTooltip();
  }

  function refresh(scope) {
    prepareLegacyElements(scope && scope.querySelectorAll ? scope : document);
  }

  window.StatisticoTooltip = { init, refresh, hide, holdOpenTooltip };
})();
