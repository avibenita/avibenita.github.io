/**
 * Navigation Template - Inline approach (no fetch required)
 */

function isHomePage() {
  const currentPath = window.location.pathname.replace(/\\/g, '/');
  const currentFile = currentPath.split('/').pop() || 'index.html';
  return currentFile === 'index.html' || currentFile === '' || currentPath === '/' || currentPath.endsWith('/Statistico-Website/');
}

// Navigation links - dynamically adjusted based on page location
function getNavLinks() {
  return {
    home: '/',
    about: '/Statistico-Website/about-us.html',
    contact: '/Statistico-Website/contact.html',
    terms: '/Statistico-Website/terms-and-conditions.html',
    why: '/Statistico-Website/why-another-package.html',
    how: '/Statistico-Website/how-it-works.html',
    workflows: '/Statistico-Website/reusable-workflows.html',
    calculators: '/Statistico-Website/index-Calculators.html',
    analytics: '/Statistico-Website/index-Analytics.html',
    addins: '/Statistico-Website/index-specialized-applications.html',
    ezpaste: '/Statistico-Website/index-EzPaste.html',
    faq: '/Statistico-Website/faq.html',
    explore: '/Statistico-Website/explore.html',
  };
}

const NAV_TEMPLATE = `
<nav class="sticky-nav" id="stickyNav">
  <div class="nav-container">
    <a href="/" class="nav-logo" id="nav-logo-link" aria-label="Statistico home">
      <img class="nav-logo-full-img" src="/Statistico-Website/assets/statistico-logo-nav.png?v=2026-08-08-blue" alt="Statistico" />
    </a>

    <ul class="nav-menu" id="navMenu">
      <!-- Products lead — logo is the Home return -->
      <li class="nav-item nav-item--products-group">
        <div class="nav-products" id="nav-products">
          <div class="nav-products-row" id="nav-products-row" role="group" aria-label="Products">
            <a href="/Statistico-Website/index-Analytics.html" class="nav-link nav-link--product" data-page="analytics" id="link-analytics" title="Core statistical analysis">
              <svg class="nav-product-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="2.5" y1="13" x2="13.5" y2="13"/>
                <rect x="3" y="8" width="2.5" height="5" rx="0.4"/>
                <rect x="7" y="5" width="2.5" height="8" rx="0.4"/>
                <rect x="11" y="2" width="2.5" height="11" rx="0.4"/>
              </svg>
              <span class="nav-product-label">Analytics</span>
            </a>
            <a href="/Statistico-Website/index-Calculators.html" class="nav-link nav-link--product" data-page="calculators" id="link-calculators" title="Calculators &amp; study planning">
              <svg class="nav-product-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="2" y="2" width="12" height="12" rx="2"/>
                <line x1="5" y1="5" x2="11" y2="5"/><line x1="5" y1="8" x2="11" y2="8"/>
                <line x1="5" y1="11" x2="8" y2="11"/>
              </svg>
              <span class="nav-product-label">Calculators</span>
            </a>
            <a href="/Statistico-Website/index-specialized-applications.html" class="nav-link nav-link--product" data-page="addins" id="link-addins" title="Specialized applications">
              <svg class="nav-product-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M2.2 6.3h11.6V13a1 1 0 0 1-1 1H3.2a1 1 0 0 1-1-1V6.3z"/>
                <path d="M2.2 6.3V5.2c0-.66.54-1.2 1.2-1.2h9.2c.66 0 1.2.54 1.2 1.2v1.1"/>
                <path d="M6.1 4V2.85a1.9 1.9 0 0 1 3.8 0V4"/>
                <path d="M6.6 9.4h2.8"/>
              </svg>
              <span class="nav-product-label">Specialized</span>
            </a>
          </div>
        </div>
      </li>

      <li class="nav-item nav-item--sep-left">
        <a href="/Statistico-Website/explore.html" class="nav-link nav-link--secondary" data-page="explore" id="link-explore">Explore All</a>
      </li>
      <li class="nav-item nav-item--more" id="navMoreItem">
        <button type="button" class="nav-link nav-link--secondary nav-more-btn" id="navMoreBtn" aria-expanded="false" aria-haspopup="menu" aria-controls="navMoreMenu">
          <span class="nav-more-label">Resources</span>
          <svg class="nav-more-caret" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="3.5,5.75 8,10.25 12.5,5.75"/>
          </svg>
        </button>
        <ul class="nav-more-menu" id="navMoreMenu" role="menu" aria-labelledby="navMoreBtn" inert>
          <li role="none"><a role="menuitem" href="/Statistico-Website/why-another-package.html" class="nav-more-link" data-page="why" id="link-why">A change in paradigm</a></li>
          <li role="none"><a role="menuitem" href="/Statistico-Website/how-it-works.html" class="nav-more-link" data-page="how" id="link-how">How It Works</a></li>
          <li role="none"><a role="menuitem" href="/Statistico-Website/faq.html" class="nav-more-link" data-page="faq" id="link-faq">FAQ</a></li>
          <li role="none"><a role="menuitem" href="/Statistico-Website/contact.html" class="nav-more-link" data-page="contact" id="link-contact">Contact</a></li>
        </ul>
      </li>

      <!-- Hidden from main nav; kept for routing/ -->
      <li class="nav-item nav-item--hidden" aria-hidden="true">
        <a href="/Statistico-Website/about-us.html" class="nav-link" data-page="about" id="link-about" tabindex="-1">About Us</a>
      </li>
    </ul>

    <button class="theme-toggle" id="themeToggle" type="button" aria-label="Toggle color theme" aria-pressed="false" title="Toggle dark/light">
      <span class="theme-mode-icon" aria-hidden="true">
        <svg class="icon-moon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        <svg class="icon-sun" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="display:none"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
      </span>
      <span class="theme-switch" aria-hidden="true">
        <span class="theme-switch-thumb"></span>
      </span>
      <span class="theme-toggle-label">Dark</span>
    </button>

    <button class="mobile-toggle" id="mobileToggle" type="button" aria-label="Open menu" aria-expanded="false">
      <svg class="mobile-toggle-icon" width="22" height="16" viewBox="0 0 22 16" aria-hidden="true">
        <line x1="1" y1="1.5" x2="21" y2="1.5"/>
        <line x1="1" y1="8" x2="21" y2="8"/>
        <line x1="1" y1="14.5" x2="21" y2="14.5"/>
      </svg>
    </button>
  </div>
</nav>
`;

const NAV_STYLE = `
:root {
  --site-surface-0: #0c1624;
  --site-surface-1: #1a1f2e;
  --site-surface-2: #242938;
  --site-border: #2d3748;
  --site-text-primary: #ffffff;
  --site-text-secondary: rgba(255,255,255,0.82);
  --site-text-muted: rgba(255,255,255,0.62);
  --site-shadow-xl: 0px 8px 28px rgba(0, 0, 0, 0.34);
  --site-bg-glow-warm: rgba(255,165,120,.15);
  --site-bg-glow-cool: rgba(120,200,255,.12);
}

:root[data-theme="light"] {
  --site-surface-0: #f5f8fc;
  --site-surface-1: #ffffff;
  --site-surface-2: #e8f0fa;
  --site-border: rgba(15, 23, 42, 0.12);
  --site-text-primary: #0b1220;
  --site-text-secondary: rgba(15, 23, 42, 0.86);
  --site-text-muted: rgba(15, 23, 42, 0.68);
  --site-shadow-xl: 0 12px 32px rgba(15, 23, 42, 0.08);
  --site-bg-glow-warm: rgba(255,165,120,.10);
  --site-bg-glow-cool: rgba(120,200,255,.09);
}

.sticky-nav,
.sticky-nav * {
  font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
}

.sticky-nav {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 1000;
  background: #183B46;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  border-bottom: none;
  box-shadow: none;
  transition: box-shadow 0.3s ease;
}

.sticky-nav.scrolled {
  box-shadow: 0 8px 18px rgba(0, 0, 0, 0.22);
}

:root[data-theme="light"] .sticky-nav {
  background: #e7f2f4;
  border-bottom: none;
  box-shadow: none;
}

.nav-container {
  max-width: none;
  width: 100%;
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  padding: 8px 20px 8px 14px;
  min-height: 92px;
  box-sizing: border-box;
  flex-wrap: nowrap;
  white-space: nowrap;
}

.nav-logo {
  text-decoration: none;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 13px;
  margin-right: 36px;
  width: auto;
  height: 72px;
  transition: opacity 0.2s ease;
  flex-shrink: 0;
  position: relative;
  overflow: visible;
}

.nav-logo:hover { opacity: 0.88; }

/* Full artwork logo: dark canvas melts into the dark nav via screen blend */
.nav-logo-full-img {
  height: 70px;
  width: auto;
  display: block;
  mix-blend-mode: screen;
  filter: brightness(1.32) contrast(1.08);
  transition: height 0.3s ease, filter 0.25s ease;
}

.nav-logo:hover .nav-logo-full-img {
  filter: brightness(1.28) contrast(1.04);
}

:root[data-theme="light"] .nav-logo-full-img {
  /* On light nav, present the artwork as a rounded dark card */
  mix-blend-mode: normal;
  border-radius: 12px;
  box-shadow:
    0 0 0 1px rgba(37, 99, 235, 0.25),
    0 6px 16px rgba(15, 23, 42, 0.24);
  filter: none;
}

/* Hide legacy logo remnants */
.nav-logo--dark, .nav-logo--light { display: none !important; }
.nav-logo .goldish { display: none; }

/* ── Brand name typography ── */
.brand-tm {
  font-size: 0.55em;
  vertical-align: super;
  line-height: 0;
}

.brand-sub {
  font-size: 0.8em;
  margin-left: 2px;
  font-weight: 500;
  vertical-align: baseline;
  -webkit-text-fill-color: rgba(120, 200, 255, 0.88);
  background: none !important;
  -webkit-background-clip: unset !important;
  background-clip: unset !important;
}

:root[data-theme="light"] .brand-sub {
  -webkit-text-fill-color: rgba(29, 78, 216, 0.75);
}

.nav-menu {
  display: flex;
  list-style: none;
  margin: 0;
  padding: 0;
  gap: 4px;
  align-items: center;
  flex: 1;
  flex-wrap: nowrap;
  min-width: 0;
  white-space: nowrap;
}

.nav-item {
  position: relative;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  white-space: nowrap;
}

.nav-item--more {
  display: flex;
  align-items: center;
  position: relative;
  z-index: 1000;
}

.nav-more-btn {
  cursor: pointer;
  font-family: inherit;
  white-space: nowrap;
}

.nav-link.nav-more-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  line-height: 1;
}

.nav-more-label {
  display: block;
  line-height: 1;
}

.nav-more-btn .nav-more-caret {
  display: block;
  flex: 0 0 auto;
  align-self: center;
  width: 12px;
  height: 12px;
  transform-origin: 50% 50%;
  transition: transform 0.2s ease;
}

.nav-more-btn[aria-expanded="true"] {
  background: rgba(255, 255, 255, 0.08);
}

.nav-item--more[data-open="true"] .nav-more-caret {
  transform: rotate(180deg);
}

.nav-more-menu {
  position: absolute;
  top: calc(100% + 10px);
  left: 0;
  min-width: 216px;
  margin: 0;
  padding: 6px;
  list-style: none;
  background: rgba(20, 50, 61, 0.94);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255,255,255,0.18);
  border-radius: 12px;
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.45), 0 2px 6px rgba(0, 0, 0, 0.25);
  z-index: 210;
  opacity: 0;
  visibility: hidden;
  transform: translateY(-6px);
  pointer-events: none;
  transition: opacity 0.18s ease, transform 0.18s ease, visibility 0s linear 0.18s;
}

.nav-item--more[data-open="true"] .nav-more-menu {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
  pointer-events: auto;
  transition: opacity 0.18s ease, transform 0.18s ease, visibility 0s;
}

.nav-more-link {
  display: flex;
  align-items: center;
  min-height: 38px;
  padding: 8px 12px;
  border-radius: 8px;
  color: var(--site-text-primary);
  text-decoration: none;
  font-weight: 600;
  font-size: 0.94rem;
  white-space: nowrap;
  transition: background 0.15s ease;
}

.nav-more-link:hover,
.nav-more-link:focus-visible {
  background: rgba(255, 255, 255, 0.08);
  filter: none;
  outline: none;
}

.nav-more-link:focus-visible {
  box-shadow: inset 0 0 0 2px rgba(120, 200, 255, 0.9);
}

.nav-more-link.active {
  background: rgba(120, 200, 255, 0.16);
  color: rgb(170, 220, 255);
}

:root[data-theme="light"] .nav-more-menu {
  background: rgba(255, 255, 255, 0.95);
  border-color: rgba(15, 23, 42, 0.16);
  box-shadow: 0 14px 34px rgba(15, 23, 42, 0.18), 0 2px 6px rgba(15, 23, 42, 0.08);
}

:root[data-theme="light"] .nav-more-link {
  color: var(--site-text-primary);
}

:root[data-theme="light"] .nav-more-link:hover,
:root[data-theme="light"] .nav-more-link:focus-visible {
  background: rgba(15, 23, 42, 0.06);
}

:root[data-theme="light"] .nav-more-link:focus-visible {
  box-shadow: inset 0 0 0 2px rgba(29, 78, 216, 0.7);
}

:root[data-theme="light"] .nav-more-link.active {
  background: #d5e6fb;
  color: #1e3a8a;
}

@media (prefers-reduced-motion: reduce) {
  .nav-more-menu,
  .nav-item--more[data-open="true"] .nav-more-menu,
  .nav-more-btn .nav-more-caret {
    transition: none;
  }
}

.sticky-nav .theme-toggle {
  position: static;
  flex-shrink: 0;
}

.sticky-nav .nav-link:focus-visible,
.sticky-nav .nav-more-btn:focus-visible,
.sticky-nav .theme-toggle:focus-visible,
.sticky-nav .mobile-toggle:focus-visible {
  outline: 2px solid rgba(120, 200, 255, 0.95);
  outline-offset: 2px;
}

.sticky-nav.nav-tight .nav-container {
  padding-left: 10px;
  padding-right: 10px;
}

.sticky-nav.nav-tight .nav-logo {
  margin-right: 14px;
}

.sticky-nav.nav-tight .nav-menu {
  gap: 2px;
}

.sticky-nav.nav-tight .nav-item--sep-left {
  margin-left: 12px;
  padding-left: 12px;
}

.sticky-nav.nav-tight .nav-link,
.sticky-nav.nav-tight .nav-products-row .nav-link--product,
.sticky-nav.nav-tight .nav-products-row .nav-link--product-lite {
  padding-left: 8px;
  padding-right: 8px;
}

.sticky-nav.nav-measuring .nav-menu {
  position: static !important;
  transform: none !important;
  opacity: 1 !important;
  visibility: hidden !important;
  display: flex !important;
  flex-direction: row !important;
  flex-wrap: nowrap !important;
  width: auto !important;
  padding: 0 !important;
}

/* legacy separator classes — kept for compatibility but lines removed */
.nav-item--product-start,
.nav-item--after-products {
  margin-left: 8px;
}

.nav-item--product-start::before,
.nav-item--after-products::before {
  display: none;
}

/* ── Products group — primary destinations immediately after the logo ── */
.nav-item--products-group {
  margin-left: 0;
  padding-left: 0;
  border-left: none;
  display: flex;
  align-items: center;
  margin-right: 0;
}

.nav-products {
  display: flex;
  align-items: center;
}

.nav-products-row {
  display: flex;
  flex-wrap: nowrap;
  gap: 2px;
  align-items: center;
  padding: 4px;
  border: 1px solid rgba(176, 224, 255, 0.32);
  border-radius: 999px;
  background: rgba(4, 16, 24, 0.48);
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.28), 0 1px 0 rgba(255, 255, 255, 0.05);
  white-space: nowrap;
}

:root[data-theme="light"] .nav-products-row {
  background: rgba(255, 255, 255, 0.92);
  border-color: rgba(15, 23, 42, 0.22);
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.1);
}

.nav-products-row .nav-link--product,
.nav-products-row .nav-link--product-lite {
  border: 1px solid transparent !important;
  background: transparent !important;
  box-shadow: none !important;
  border-radius: 999px;
  position: relative;
  min-height: 38px;
  padding: 7px 16px;
  font-size: 0.96rem;
  font-weight: 600;
  color: #ffffff;
  box-sizing: border-box;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.nav-products-row .nav-link--product:not(:first-child),
.nav-products-row .nav-link--product-lite:not(:first-child) {
  margin-left: 0;
}

.nav-product-label {
  display: inline;
  line-height: 1.15;
  white-space: nowrap;
  text-align: left;
}

.nav-products-row .nav-product-icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  display: block;
  color: #ffffff;
  opacity: 1;
  align-self: center;
}

.nav-products-row .nav-link:hover .nav-product-icon {
  color: rgba(170,220,255,1);
}

.nav-products-row .nav-link.active .nav-product-icon {
  color: rgb(120,200,255);
}

:root[data-theme="light"] .nav-products-row .nav-product-icon {
  color: #1d4ed8;
}

:root[data-theme="light"] .nav-products-row .nav-link:hover .nav-product-icon {
  color: rgba(37,99,235,0.78);
}

:root[data-theme="light"] .nav-products-row .nav-link.active .nav-product-icon {
  color: rgba(29,78,216,0.95);
}

/* Separator before secondary nav cluster */
.nav-item--sep-left {
  margin-left: 18px;
  padding-left: 18px;
  border-left: none;
  position: relative;
}

.nav-item--sep-left::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  width: 1px;
  height: 24px;
  transform: translateY(-50%);
  background: rgba(255, 255, 255, 0.2);
}

:root[data-theme="light"] .nav-item--sep-left::before {
  background: rgba(15, 23, 42, 0.18);
}

/* Hidden items (About) — kept in DOM for link wiring */
.nav-item--hidden {
  display: none !important;
}

.nav-link {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 8px 12px;
  color: #F4F7FC;
  text-decoration: none;
  font-weight: 600;
  font-size: 0.95rem;
  border-radius: 8px;
  position: relative;
  background: transparent;
  border: none;
  box-shadow: none;
  transition: color 0.18s ease, background 0.18s ease;
  white-space: nowrap;
  overflow: visible;
  line-height: 1.15;
}

.nav-link--secondary {
  min-height: 40px;
  padding: 8px 12px;
  gap: 7px;
  font-size: 0.96rem;
  font-weight: 600;
  border-radius: 999px;
  color: #ffffff !important;
  -webkit-text-fill-color: #ffffff;
  opacity: 1;
}

.nav-link--secondary svg {
  width: 15px;
  height: 15px;
  color: #ffffff;
  stroke: #ffffff;
  opacity: 1;
}

.nav-link i,
.nav-link svg {
  flex-shrink: 0;
}

.nav-link i {
  font-size: 0.82rem;
  line-height: 1;
}

.nav-link::before {
  display: none;
}

.nav-link:hover {
  color: #FFFFFF;
  background: rgba(120,200,255,0.08);
  transform: none;
  box-shadow: none;
}

.nav-link--secondary:hover {
  color: #ffffff !important;
  -webkit-text-fill-color: #ffffff;
  background: rgba(255, 255, 255, 0.08);
}

.nav-link.active {
  color: #ffffff;
  font-weight: 600;
  background: transparent;
  border: none;
  box-shadow: none;
}

.nav-link--secondary.active {
  color: #ffffff;
  font-weight: 600;
  background: transparent;
}

.nav-link.active::after,
.nav-link--secondary.active::after,
.nav-products-row .nav-link--product.active::after,
.nav-products-row .nav-link--product-lite.active::after {
  content: '';
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 4px;
  height: 2px;
  border-radius: 2px;
  background: linear-gradient(90deg, rgb(255,165,120), rgba(120,200,255,0.98));
}

.nav-products-row .nav-link--product:hover,
.nav-products-row .nav-link--product-lite:hover {
  color: #ffffff;
  background: rgba(120, 200, 255, 0.1) !important;
}

.nav-products-row .nav-link--product.active,
.nav-products-row .nav-link--product-lite.active {
  color: #ffffff;
  font-weight: 700;
  background: #1c5a90 !important;
  border: 1px solid rgba(176, 224, 255, 0.7) !important;
  box-shadow: none !important;
}

.nav-products-row .nav-link--product.active::after,
.nav-products-row .nav-link--product-lite.active::after {
  display: none;
}

:root[data-theme="light"] .nav-logo { background: none; }

:root[data-theme="light"] .nav-link {
  color: rgba(15, 23, 42, 0.72);
}

:root[data-theme="light"] .nav-link:hover {
  color: rgba(15, 23, 42, 0.92);
  background: rgba(15, 23, 42, 0.05);
}

:root[data-theme="light"] .nav-link--secondary {
  color: #0b1220 !important;
  -webkit-text-fill-color: #0b1220;
}

:root[data-theme="light"] .nav-link--secondary svg {
  color: #0b1220;
  stroke: #0b1220;
}

:root[data-theme="light"] .nav-more-btn[aria-expanded="true"] {
  background: rgba(15, 23, 42, 0.06);
}

.nav-link--secondary.active::after {
  left: 12px;
  right: 12px;
}

:root[data-theme="light"] .nav-link--secondary:hover {
  color: #0b1220 !important;
  -webkit-text-fill-color: #0b1220;
  background: rgba(15, 23, 42, 0.06);
}

:root[data-theme="light"] .nav-link--secondary.active {
  color: #0f172a;
  font-weight: 600;
}

:root[data-theme="light"] .nav-link.active::after,
:root[data-theme="light"] .nav-link--secondary.active::after,
:root[data-theme="light"] .nav-products-row .nav-link--product.active::after,
:root[data-theme="light"] .nav-products-row .nav-link--product-lite.active::after {
  background: linear-gradient(90deg, rgba(180, 83, 9, 0.92), rgba(37, 99, 235, 0.95));
}

:root[data-theme="light"] .nav-products-row .nav-link--product,
:root[data-theme="light"] .nav-products-row .nav-link--product-lite {
  color: #0b1220;
}

:root[data-theme="light"] .nav-products-row .nav-link--product:hover,
:root[data-theme="light"] .nav-products-row .nav-link--product-lite:hover {
  color: #0f172a;
  background: rgba(37, 99, 235, 0.1) !important;
}

:root[data-theme="light"] .nav-products-row .nav-link--product.active,
:root[data-theme="light"] .nav-products-row .nav-link--product-lite.active {
  color: #0b1220;
  font-weight: 700;
  background: #d5e6fb !important;
  border: 1px solid rgba(29, 78, 216, 0.45) !important;
  box-shadow: none !important;
}

:root[data-theme="light"] .nav-link.active {
  color: #0f172a;
  background: transparent;
  border: none;
  box-shadow: none;
}

:root[data-theme="light"] .nav-link-tag {
  border-color: rgba(180, 83, 9, 0.3);
  background: rgba(180, 83, 9, 0.1);
  color: rgba(146, 64, 14, 0.96);
}

/* Product link classes — layout only; visual state comes from .nav-link */
.nav-link--product,
.nav-link--product-lite {
  font-weight: inherit;
  border: none;
  background: transparent;
  box-shadow: none;
  color: inherit;
}

/* ── Analytics animated icon ── */
.ai-icon {
  overflow: visible;
  fill: currentColor;
  flex-shrink: 0;
  display: block;
}

/* Universal AI sparkles icon (3 four-pointed stars) */
.st-ai-icon {
  display: inline-block;
  width: 1em;
  height: 1em;
  flex: 0 0 1em;
  vertical-align: -0.125em;
  background-color: currentColor;
  -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='black' d='M9.15 1.85c.24-.7 1.16-.7 1.4 0l1.72 4.95c.09.26.29.46.55.55l4.95 1.72c.7.24.7 1.16 0 1.4l-4.95 1.72c-.26.09-.46.29-.55.55l-1.72 4.95c-.24.7-1.16.7-1.4 0L7.43 12.74c-.09-.26-.29-.46-.55-.55L1.93 10.47c-.7-.24-.7-1.16 0-1.4l4.95-1.72c.26-.09.46-.29.55-.55z'/%3E%3Cpath fill='black' d='M18.12 1.2c.18-.52.82-.52 1 0l.98 2.82c.06.18.2.32.38.38l2.82.98c.52.18.52.82 0 1l-2.82.98a.55.55 0 0 0-.38.38l-.98 2.82c-.18.52-.82.52-1 0l-.98-2.82a.55.55 0 0 0-.38-.38l-2.82-.98c-.52-.18-.52-.82 0-1l2.82-.98a.55.55 0 0 0 .38-.38z'/%3E%3Cpath fill='black' d='M17.48 13.15c.14-.42.68-.42.82 0l.72 2.08c.05.14.16.25.3.3l2.08.72c.42.14.42.68 0 .82l-2.08.72a.4.4 0 0 0-.3.3l-.72 2.08c-.14.42-.68.42-.82 0l-.72-2.08a.4.4 0 0 0-.3-.3l-2.08-.72c-.42-.14-.42-.68 0-.82l2.08-.72a.4.4 0 0 0 .3-.3z'/%3E%3C/svg%3E") center / contain no-repeat;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='black' d='M9.15 1.85c.24-.7 1.16-.7 1.4 0l1.72 4.95c.09.26.29.46.55.55l4.95 1.72c.7.24.7 1.16 0 1.4l-4.95 1.72c-.26.09-.46.29-.55.55l-1.72 4.95c-.24.7-1.16.7-1.4 0L7.43 12.74c-.09-.26-.29-.46-.55-.55L1.93 10.47c-.7-.24-.7-1.16 0-1.4l4.95-1.72c.26-.09.46-.29.55-.55z'/%3E%3Cpath fill='black' d='M18.12 1.2c.18-.52.82-.52 1 0l.98 2.82c.06.18.2.32.38.38l2.82.98c.52.18.52.82 0 1l-2.82.98a.55.55 0 0 0-.38.38l-.98 2.82c-.18.52-.82.52-1 0l-.98-2.82a.55.55 0 0 0-.38-.38l-2.82-.98c-.52-.18-.52-.82 0-1l2.82-.98a.55.55 0 0 0 .38-.38z'/%3E%3Cpath fill='black' d='M17.48 13.15c.14-.42.68-.42.82 0l.72 2.08c.05.14.16.25.3.3l2.08.72c.42.14.42.68 0 .82l-2.08.72a.4.4 0 0 0-.3.3l-.72 2.08c-.14.42-.68.42-.82 0l-.72-2.08a.4.4 0 0 0-.3-.3l-2.08-.72c-.42-.14-.42-.68 0-.82l2.08-.72a.4.4 0 0 0 .3-.3z'/%3E%3C/svg%3E") center / contain no-repeat;
}
.st-ai-icon::before { content: none !important; }
.ai-b {
  transform-box: fill-box;
  transform-origin: 50% 100%;
  animation: aiBg 2.4s ease-in-out infinite;
}
.ai-b1 { animation-delay: 0.00s; }
.ai-b2 { animation-delay: 0.30s; }
.ai-b3 { animation-delay: 0.60s; }
.ai-b4 { animation-delay: 0.90s; }
@keyframes aiBg {
  0%,100% { transform: scaleY(0.07); opacity: 0.22; }
  40%,55% { transform: scaleY(1);    opacity: 0.90; }
}
.ai-dot {
  animation: aiDot 2.4s ease-in-out infinite;
}
@keyframes aiDot {
  0%    { transform: translate(2.25px, 11px); }
  25%   { transform: translate(6.05px,  4px); }
  50%   { transform: translate(9.85px,  1px); }
  75%   { transform: translate(13.65px, 5px); }
  100%  { transform: translate(2.25px,  11px); }
}

.nav-link-tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-left: 4px;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid rgba(255,165,120,0.35);
  background: rgba(255,165,120,0.15);
  color: rgba(255,233,220,0.98);
  font-size: 0.63rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  line-height: 1;
  font-weight: 700;
}

/* ── Products dropdown ── */
.nav-item--dropdown {
  position: relative;
}

.nav-link--product-parent {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 8px 12px;
  background: rgba(255,165,120,0.08);
  border: 1px solid rgba(255,165,120,0.22);
  border-radius: 16px;
  color: rgba(255,239,231,0.95);
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease, transform 0.18s ease;
  white-space: nowrap;
  font-family: inherit;
}

.nav-link--product-parent:hover {
  background: rgba(255,165,120,0.16);
  transform: translateY(-1px);
  color: #fff;
}

.nav-dropdown-caret {
  font-size: 0.9rem;
  line-height: 1;
  display: inline-block;
  transition: transform 0.22s ease;
}

.nav-item--dropdown[data-open="true"] .nav-dropdown-caret {
  transform: rotate(180deg);
}

.nav-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%) translateY(-6px);
  min-width: 256px;
  background: linear-gradient(160deg, #0f1e35 0%, #162336 100%);
  border: 1px solid rgba(255,165,120,0.22);
  border-radius: 18px;
  padding: 6px 6px 8px;
  list-style: none;
  margin: 0;
  box-shadow: 0 16px 48px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.04);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s;
  z-index: 200;
}

.nav-dropdown::before {
  content: '';
  position: absolute;
  top: -6px;
  left: 50%;
  transform: translateX(-50%);
  width: 12px;
  height: 6px;
  clip-path: polygon(50% 0%, 0% 100%, 100% 100%);
  background: rgba(255,165,120,0.3);
}

.nav-item--dropdown[data-open="true"] .nav-dropdown {
  opacity: 1;
  visibility: visible;
  pointer-events: all;
  transform: translateX(-50%) translateY(0);
}

.nav-dropdown-header {
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: .08em;
  text-transform: uppercase;
  color: rgba(255,165,120,.6);
  padding: 8px 12px 6px;
  user-select: none;
}

.nav-dropdown-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 12px;
  border-radius: 12px;
  text-decoration: none;
  color: rgba(220,235,255,0.88);
  transition: background 0.15s ease, color 0.15s ease;
  position: relative;
}

.nav-dropdown-item:hover,
.nav-dropdown-item.active {
  background: rgba(255,165,120,0.1);
  color: #fff;
  filter: none;
}

.nav-dropdown-item.active {
  background: rgba(255,165,120,0.15);
}

.nav-dropdown-arrow {
  margin-left: auto;
  font-size: 0.8rem;
  color: rgba(255,165,120,0.4);
  opacity: 0;
  transform: translateX(-4px);
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.nav-dropdown-item:hover .nav-dropdown-arrow {
  opacity: 1;
  transform: translateX(0);
}

.nav-dropdown-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: rgba(255,165,120,0.1);
  display: grid;
  place-items: center;
  flex-shrink: 0;
  font-size: 0.9rem;
  color: rgba(255,165,120,0.9);
}

.nav-dropdown-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-dropdown-title {
  font-size: 0.88rem;
  font-weight: 700;
  line-height: 1.2;
}

.nav-dropdown-desc {
  font-size: 0.74rem;
  color: rgba(180,200,230,0.65);
  line-height: 1.2;
}

:root[data-theme="light"] .nav-link--product-parent {
  background: rgba(180,83,9,0.07);
  border-color: rgba(180,83,9,0.22);
  color: rgba(30,41,59,0.92);
}

:root[data-theme="light"] .nav-link--product-parent:hover {
  background: rgba(180,83,9,0.13);
  color: #0f172a;
}

:root[data-theme="light"] .nav-dropdown {
  background: linear-gradient(160deg, #f8fbff 0%, #eef5ff 100%);
  border-color: rgba(180,83,9,0.18);
  box-shadow: 0 16px 48px rgba(15,23,42,0.18);
}

:root[data-theme="light"] .nav-dropdown-header {
  color: rgba(180,83,9,0.55);
}

:root[data-theme="light"] .nav-dropdown-item {
  color: rgba(15,23,42,0.82);
}

:root[data-theme="light"] .nav-dropdown-item:hover {
  background: rgba(180,83,9,0.07);
  color: #0f172a;
}

:root[data-theme="light"] .nav-dropdown-icon {
  background: rgba(180,83,9,0.1);
  color: rgba(180,83,9,0.85);
}

:root[data-theme="light"] .nav-dropdown-desc {
  color: rgba(15,23,42,0.48);
}

.nav-link.active .nav-link-tag {
  background: rgba(255,255,255,0.2);
  border-color: rgba(255,255,255,0.36);
  color: #ffffff;
}

.theme-toggle {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  min-height: 42px;
  margin-left: auto;
  padding: 7px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,0.2);
  background: linear-gradient(180deg, rgba(49, 61, 90, 0.92), rgba(39, 49, 76, 0.9));
  color: rgba(245,249,255,0.96);
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 8px 22px rgba(5, 10, 26, 0.28);
}

.theme-toggle:hover {
  background: linear-gradient(180deg, rgba(58, 72, 104, 0.95), rgba(44, 57, 88, 0.92));
  transform: translateY(-1px);
}

.theme-mode-icon {
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: rgba(255, 196, 106, 0.14);
  color: #ffcd6f;
  font-size: 0.78rem;
}

.theme-switch {
  position: relative;
  width: 38px;
  height: 22px;
  border-radius: 999px;
  background: rgba(255,255,255,0.24);
  border: 1px solid rgba(255,255,255,0.24);
}

.theme-switch-thumb {
  position: absolute;
  top: 1px;
  left: 1px;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: #ffffff;
  box-shadow: 0 2px 7px rgba(0, 0, 0, 0.25);
  transition: transform 0.22s ease;
}

.theme-toggle-label {
  font-size: 0.86rem;
  font-weight: 700;
  line-height: 1;
}

:root[data-theme="light"] .theme-toggle {
  border-color: rgba(15, 23, 42, 0.2);
  background: linear-gradient(180deg, rgba(255,255,255,0.96), rgba(240,246,255,0.94));
  color: rgba(15, 23, 42, 0.92);
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.1);
}

:root[data-theme="light"] .theme-toggle:hover {
  background: linear-gradient(180deg, rgba(255,255,255,0.99), rgba(234,243,255,0.97));
}

:root[data-theme="light"] .theme-mode-icon {
  background: rgba(37, 99, 235, 0.12);
  color: #1d4ed8;
}

:root[data-theme="light"] .theme-switch {
  background: rgba(148, 163, 184, 0.35);
  border-color: rgba(148, 163, 184, 0.42);
}

:root[data-theme="light"] .theme-switch-thumb {
  transform: translateX(16px);
}

.sticky-nav.scrolled .nav-container {
  min-height: 76px;
  padding-top: 6px;
  padding-bottom: 6px;
}

.sticky-nav.scrolled .nav-link {
  min-height: 36px;
  border-radius: 999px;
}

.sticky-nav.scrolled .nav-logo {
  opacity: 1;
  height: 52px;
}

.sticky-nav.scrolled .nav-logo-full-img {
  height: 50px;
}

.mobile-toggle {
  display: none;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  margin-left: 8px;
  padding: 0;
  background: transparent;
  border: none;
  border-radius: 8px;
  color: #ffffff;
  cursor: pointer;
  flex-shrink: 0;
}

.mobile-toggle-icon {
  display: block;
  width: 22px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
}

:root[data-theme="light"] .mobile-toggle {
  color: #0b1220;
}

.mobile-toggle:hover {
  background: rgba(255, 165, 120, 0.1);
  color: rgb(255,165,120);
}

body {
  padding-top: 96px;
}

/* Hero section breathing room — home/marketing hero only (Analytics-style grid heroes use compact padding below) */
.hero:not(.grid):not(.hub-hero) {
  padding-top: 80px !important;
  padding-bottom: 64px !important;
  margin-bottom: 16px !important;
}

/* ===== Light-mode page content overrides (global, applied to all pages) ===== */

/* Hero section backgrounds */
:root[data-theme="light"] .hiw-hero,
:root[data-theme="light"] .faq-hero {
  background:
    radial-gradient(ellipse at 15% 0%,  rgba(255,165,120,.18), transparent 40%),
    radial-gradient(ellipse at 85% 95%, rgba(120,200,255,.14), transparent 40%),
    linear-gradient(180deg, #eef5ff 0%, #e4effe 60%, #dae8fc 100%) !important;
}

:root[data-theme="light"] .about-hero {
  background:
    radial-gradient(ellipse at 16% 0%,  rgba(255,165,120,.18), transparent 40%),
    radial-gradient(ellipse at 84% 95%, rgba(120,200,255,.14), transparent 40%),
    linear-gradient(180deg, #eef5ff 0%, #e4effe 60%, #dae8fc 100%) !important;
}

/* Page hero h1 (hardcoded white in dark mode) */
:root[data-theme="light"] .hiw-hero h1,
:root[data-theme="light"] .about-hero h1 {
  color: #0f172a !important;
  text-shadow: none !important;
}

/* Page hero subtitle / body text */
:root[data-theme="light"] .hiw-hero-sub {
  color: rgba(15,23,42,.75) !important;
}

:root[data-theme="light"] .about-hero p {
  color: rgba(15,23,42,.72) !important;
}

/* Hero badges / kickers */
:root[data-theme="light"] .hiw-hero .page-kicker,
:root[data-theme="light"] .faq-hero .page-kicker,
:root[data-theme="light"] .about-hero .page-kicker {
  background: rgba(37,99,235,.07);
  border-color: rgba(37,99,235,.24);
  color: rgba(37,99,235,.88);
}

:root[data-theme="light"] .hiw-badge {
  background: linear-gradient(135deg, rgba(255,165,120,.14), rgba(120,200,255,.1));
  border-color: rgba(180,83,9,.3);
  color: rgba(146,64,14,.9);
}

/* Sticky progress nav (how-it-works) */
:root[data-theme="light"] .hiw-progress-wrap {
  background: linear-gradient(180deg, rgba(238,245,255,.97), rgba(228,240,255,.93)) !important;
  border-bottom-color: rgba(15,23,42,.1);
}

:root[data-theme="light"] .hiw-progress-step {
  color: rgba(15,23,42,.52);
}

:root[data-theme="light"] .hiw-progress-step:hover {
  color: rgba(15,23,42,.86);
}

:root[data-theme="light"] .hiw-progress-step.is-active {
  color: rgba(37,99,235,.92) !important;
}

:root[data-theme="light"] .hiw-progress-dot {
  background: rgba(15,23,42,.11);
  border-color: rgba(15,23,42,.10);
  box-shadow: inset 0 0 0 2px rgba(238,245,255,.9);
}

:root[data-theme="light"] .hiw-progress-step.is-active .hiw-progress-dot {
  background: linear-gradient(135deg, rgba(255,140,80,.9), rgba(37,99,235,.85));
  border-color: rgba(37,99,235,.35);
  box-shadow: 0 0 0 4px rgba(37,99,235,.08), 0 0 12px rgba(37,99,235,.15);
}

/* how-it-works slide modal */
:root[data-theme="light"] .hiw-modal-panel {
  background: linear-gradient(160deg, #f8fbff, #eef5ff) !important;
  border-color: rgba(37,99,235,.2);
}

/* FAQ search bar */
:root[data-theme="light"] .faq-search-wrap {
  background: rgba(255,255,255,.88);
  border-color: rgba(15,23,42,.16);
}

:root[data-theme="light"] .faq-search-wrap:focus-within {
  background: rgba(255,255,255,.97);
  border-color: rgba(37,99,235,.38);
}

/* FAQ accordion hover border */
:root[data-theme="light"] .faq-item:hover {
  border-color: rgba(15,23,42,.18) !important;
}

/* Shared product / home heroes */
:root[data-theme="light"] .hero {
  border-bottom-color: rgba(15, 23, 42, 0.12);
  background:
    radial-gradient(1000px 500px at 18% -15%, rgba(255, 165, 120, 0.16), transparent 62%),
    radial-gradient(900px 480px at 85% 10%, rgba(120, 200, 255, 0.15), transparent 62%),
    linear-gradient(165deg, #f8fbff 0%, #eef5ff 52%, #e7f0ff 100%) !important;
}

:root[data-theme="light"] .hero h1 {
  color: #0f172a !important;
  text-shadow: none !important;
}

:root[data-theme="light"] .hero h2,
:root[data-theme="light"] .hero .subtitle {
  color: rgba(15, 23, 42, 0.78) !important;
}

:root[data-theme="light"] .hero-text {
  color: #0f172a;
}

:root[data-theme="light"] .hero .hero-lead,
:root[data-theme="light"] .hero-lead {
  color: rgba(15, 23, 42, 0.78) !important;
}

:root[data-theme="light"] .hero-lead-aside {
  color: rgba(15, 23, 42, 0.58) !important;
}

:root[data-theme="light"] .hero-kicker,
:root[data-theme="light"] .hero .kicker,
:root[data-theme="light"] .kicker {
  color: rgba(30, 64, 175, 0.92);
  border-color: rgba(37, 99, 235, 0.3);
  background: rgba(37, 99, 235, 0.08);
}

:root[data-theme="light"] .hero-highlight {
  color: rgba(29, 78, 216, 0.92) !important;
}

:root[data-theme="light"] .hero-proof,
:root[data-theme="light"] .hero .signal {
  color: rgba(15, 23, 42, 0.72);
  border-color: rgba(15, 23, 42, 0.16);
  background: rgba(15, 23, 42, 0.06);
}

:root[data-theme="light"] .hero-promise-card {
  background: rgba(255, 255, 255, 0.82);
  border-color: rgba(37, 99, 235, 0.22);
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.08);
}

:root[data-theme="light"] .hero-promise-copy p {
  color: rgba(15, 23, 42, 0.82);
}

:root[data-theme="light"] .hero .cta-secondary {
  background: rgba(15, 23, 42, 0.05);
  color: rgba(15, 23, 42, 0.88);
  border-color: rgba(15, 23, 42, 0.16);
}

:root[data-theme="light"] .hero .cta-secondary:hover {
  background: rgba(15, 23, 42, 0.09);
}

:root[data-theme="light"] .hero-proof-pill {
  background: rgba(15, 23, 42, 0.05);
  border-color: rgba(15, 23, 42, 0.14);
  color: rgba(15, 23, 42, 0.78);
}

:root[data-theme="light"] .hero-subline,
:root[data-theme="light"] .hero .hero-subline {
  color: rgba(15, 23, 42, 0.78) !important;
}

:root[data-theme="light"] .hero-promise {
  color: rgba(15, 23, 42, 0.88) !important;
}

:root[data-theme="light"] .hero-brand .hero-by,
:root[data-theme="light"] .hero-by {
  color: rgba(15, 23, 42, 0.62) !important;
}

:root[data-theme="light"] .hero.grid::after {
  opacity: 0.28;
  background-image:
    linear-gradient(to right, rgba(37,99,235,.10) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(37,99,235,.10) 1px, transparent 1px),
    linear-gradient(to right, rgba(217,119,6,.10) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(217,119,6,.10) 1px, transparent 1px);
}

/* ===== Visual hierarchy trail (site breadcrumbs) ===== */
.si-trail,
.lr-breadcrumb.si-trail,
.pt-breadcrumb.si-trail,
.hub-breadcrumb,
.hub-breadcrumb.si-trail {
  position: relative;
  width: 100%;
  max-width: none !important;
  margin: 0 !important;
  padding: 10px 24px 6px !important;
  box-sizing: border-box;
  z-index: 2;
  text-align: left;
  background: #0a1321;
}

:root[data-theme="light"] .si-trail,
:root[data-theme="light"] .lr-breadcrumb.si-trail,
:root[data-theme="light"] .pt-breadcrumb.si-trail,
:root[data-theme="light"] .hub-breadcrumb,
:root[data-theme="light"] .hub-breadcrumb.si-trail {
  background: #f4f7fb;
}

.si-trail ol {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-start;
  gap: 0;
  list-style: none;
  margin: 0;
  padding: 0;
}

.si-trail li {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
}

.si-trail a {
  text-decoration: none !important;
  color: inherit;
}

.si-trail li:not(:last-child)::after {
  content: "" !important;
  width: 16px;
  height: 10px;
  margin: 0 4px;
  flex: 0 0 auto;
  background:
    linear-gradient(90deg, rgba(255,165,120,.5), rgba(120,200,255,.5)) center / 10px 1.5px no-repeat,
    radial-gradient(circle at 100% 50%, rgba(120,200,255,.9) 0 1.5px, transparent 2px);
  filter: drop-shadow(0 0 3px rgba(120,200,255,.22));
}

.si-trail-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 4px 2px 5px;
  border-radius: 0;
  font-size: 0.74rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  line-height: 1.2;
  border: none;
  background: transparent;
  box-shadow: none;
  color: rgba(228,236,248,.78);
  transition: color .18s ease, opacity .18s ease;
}

.si-trail-chip i {
  font-size: 0.72rem;
  opacity: 0.88;
  flex: 0 0 auto;
}

.si-trail-label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 16rem;
}

.si-trail-chip--root {
  color: rgba(255,210,170,.88);
}

.si-trail-chip--hub {
  color: rgba(186,224,255,.9);
}

.si-trail-chip--node {
  color: rgba(228,236,248,.78);
}

.si-trail-chip--current {
  color: #f4f8ff;
  font-weight: 700;
  box-shadow: inset 0 -1.5px 0 rgba(255,165,120,.72);
}

.si-trail a:hover .si-trail-chip {
  color: #fff;
  opacity: 1;
}

:root[data-theme="light"] .si-trail li:not(:last-child)::after {
  background:
    linear-gradient(90deg, rgba(180,83,9,.4), rgba(37,99,235,.4)) center / 10px 1.5px no-repeat,
    radial-gradient(circle at 100% 50%, rgba(37,99,235,.8) 0 1.5px, transparent 2px);
  filter: none;
}

:root[data-theme="light"] .si-trail-chip {
  color: rgba(15,23,42,.62);
  background: transparent;
  border: none;
  box-shadow: none;
}

:root[data-theme="light"] .si-trail-chip--root {
  color: rgba(146,64,14,.88);
}

:root[data-theme="light"] .si-trail-chip--hub {
  color: rgba(29,78,216,.88);
}

:root[data-theme="light"] .si-trail-chip--current {
  color: #0f172a;
  box-shadow: inset 0 -1.5px 0 rgba(180,83,9,.55);
}

:root[data-theme="light"] .si-trail a:hover .si-trail-chip {
  color: #0f172a;
}

@media (max-width: 640px) {
  .si-trail,
  .lr-breadcrumb.si-trail,
  .pt-breadcrumb.si-trail,
  .hub-breadcrumb.si-trail {
    padding: 10px 16px 6px !important;
  }
  .si-trail-label { max-width: 9.5rem; }
  .si-trail-chip { font-size: 0.7rem; }
  .si-trail li:not(:last-child)::after { width: 12px; margin: 0 3px; }
}

/* Analytics / module content panels on light page surfaces */
:root[data-theme="light"] .why-panel,
:root[data-theme="light"] .gallery-copy,
:root[data-theme="light"] .related-card,
:root[data-theme="light"] a.related-card,
:root[data-theme="light"] .final-cta,
:root[data-theme="light"] .ai-caution,
:root[data-theme="light"] .content-panel {
  background:
    radial-gradient(480px 200px at 8% 0%, rgba(255,165,120,.08), transparent 65%),
    #ffffff !important;
  border-color: rgba(15, 23, 42, 0.10) !important;
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.06);
}

:root[data-theme="light"] .why-panel h2,
:root[data-theme="light"] .gallery-copy h3,
:root[data-theme="light"] .related-card h4,
:root[data-theme="light"] .final-cta h2,
:root[data-theme="light"] .content-panel h3,
:root[data-theme="light"] .section-title {
  color: #0b1220 !important;
}

:root[data-theme="light"] .why-panel p,
:root[data-theme="light"] .why-panel .why-position,
:root[data-theme="light"] .gallery-copy p,
:root[data-theme="light"] .related-card p,
:root[data-theme="light"] .final-cta p,
:root[data-theme="light"] .content-panel p,
:root[data-theme="light"] .content-panel ul,
:root[data-theme="light"] .ai-caution {
  color: rgba(15, 23, 42, 0.78) !important;
}

:root[data-theme="light"] .why-chain,
:root[data-theme="light"] .why-brand {
  color: rgba(15, 23, 42, 0.72) !important;
}

:root[data-theme="light"] .why-chain span {
  background: rgba(37, 99, 235, 0.06);
  border-color: rgba(37, 99, 235, 0.16);
  color: rgba(30, 64, 175, 0.88);
}

:root[data-theme="light"] .why-chain i {
  color: rgba(15, 23, 42, 0.28) !important;
}

:root[data-theme="light"] .live-step span,
:root[data-theme="light"] .lr-flow-step span,
:root[data-theme="light"] .shot-missing span,
:root[data-theme="light"] .shot-missing p {
  color: rgba(15, 23, 42, 0.72) !important;
}

:root[data-theme="light"] .live-arrow,
:root[data-theme="light"] .lr-flow-arrow {
  color: rgba(15, 23, 42, 0.28) !important;
}

:root[data-theme="light"] .goldish {
  color: rgba(146, 64, 14, 0.95) !important;
  text-shadow: none !important;
}

/* Homepage / hub dark bands that keep token text */
:root[data-theme="light"] .ecosystem-centerpiece,
:root[data-theme="light"] .compare-section,
:root[data-theme="light"] .how-it-works,
:root[data-theme="light"] .use-cases {
  background:
    radial-gradient(circle at 50% 0%, rgba(255,165,120,.08), transparent 28%),
    linear-gradient(180deg, #f7faff 0%, #eef4fb 100%) !important;
}

:root[data-theme="light"] .ecosystem-shell {
  background:
    linear-gradient(160deg, rgba(255,255,255,.96) 0%, rgba(237,245,255,.94) 100%) !important;
  border-color: rgba(37, 99, 235, 0.16) !important;
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.08) !important;
}

:root[data-theme="light"] .ecosystem-lead,
:root[data-theme="light"] .ecosystem-centerpiece .section-sub,
:root[data-theme="light"] .compare-intro p {
  color: rgba(15, 23, 42, 0.78) !important;
}

:root[data-theme="light"] .ecosystem-centerpiece .section-title,
:root[data-theme="light"] .compare-section .section-title {
  color: #0b1220 !important;
}

/* Contact + legal heroes */
:root[data-theme="light"] .contact-hero,
:root[data-theme="light"] .legal-hero {
  background:
    radial-gradient(ellipse at 16% 0%, rgba(255,165,120,.18), transparent 36%),
    radial-gradient(ellipse at 84% 95%, rgba(120,200,255,.16), transparent 38%),
    linear-gradient(180deg, #f8fbff 0%, #eef5ff 60%, #e7f0ff 100%) !important;
}

:root[data-theme="light"] .contact-hero h1,
:root[data-theme="light"] .legal-hero h1 {
  color: #0f172a !important;
  text-shadow: none !important;
}

:root[data-theme="light"] .contact-hero p,
:root[data-theme="light"] .legal-hero p {
  color: rgba(15, 23, 42, 0.72) !important;
}

:root[data-theme="light"] .contact-card h2 {
  color: #0f172a;
}

:root[data-theme="light"] .meta {
  background: rgba(37, 99, 235, 0.06);
  border-color: rgba(37, 99, 235, 0.2);
  color: rgba(15, 23, 42, 0.72);
}

:root[data-theme="light"] .legal-section h2 {
  color: rgba(146, 64, 14, 0.95);
}

/* Analytics path-clarity panel */
:root[data-theme="light"] .path-clarity-panel {
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.95), rgba(237, 245, 255, 0.92));
  border-color: rgba(37, 99, 235, 0.22);
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.08);
}

:root[data-theme="light"] .path-clarity-head {
  color: rgba(29, 78, 216, 0.92);
}

:root[data-theme="light"] .path-card {
  border-color: rgba(15, 23, 42, 0.12);
  background: rgba(255, 255, 255, 0.72);
}

:root[data-theme="light"] .path-card p,
:root[data-theme="light"] .path-card ul {
  color: rgba(15, 23, 42, 0.72);
}

/* Home shift workflow comparison */
:root[data-theme="light"] .hero-flow-row--old {
  background: rgba(15, 23, 42, 0.05);
  border-color: rgba(15, 23, 42, 0.14);
  color: rgba(15, 23, 42, 0.62);
}

:root[data-theme="light"] .hero-flow-row--old .hero-flow-label {
  color: rgba(15, 23, 42, 0.48);
}

:root[data-theme="light"] .hero-flow-row--new {
  background: linear-gradient(135deg, rgba(255, 165, 120, 0.14), rgba(120, 200, 255, 0.1));
  border-color: rgba(217, 119, 6, 0.35);
  color: rgba(120, 53, 15, 0.95);
}

/* ===== Shared hero & content typography (Analytics reference) ===== */

.hero.grid,
.hero.grid *,
.about-hero,
.about-hero *,
.faq-hero,
.faq-hero *,
.hiw-hero,
.hiw-hero *,
.contact-hero,
.contact-hero *,
.legal-hero,
.legal-hero *,
.hero.hub-hero,
.hero.hub-hero * {
  text-align: center;
}

.hero.grid,
.about-hero,
.faq-hero,
.hiw-hero,
.contact-hero,
.legal-hero,
.why-header,
.hero.hub-hero {
  position: relative;
  overflow: hidden;
  padding: 34px 0 14px !important;
  margin-bottom: 0 !important;
  border-bottom: 1px solid rgba(120, 200, 255, 0.2);
  background:
    radial-gradient(1000px 500px at 18% -15%, rgba(255, 165, 120, 0.22), transparent 62%),
    radial-gradient(900px 480px at 85% 10%, rgba(120, 200, 255, 0.2), transparent 62%),
    linear-gradient(165deg, #0f1d31 0%, #0d1829 50%, #0a1321 100%);
}

.hero.grid::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(to right, rgba(255,165,120,.16) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255,165,120,.16) 1px, transparent 1px),
    linear-gradient(to right, rgba(120,200,255,.22) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(120,200,255,.22) 1px, transparent 1px);
  background-size:
    var(--grid-size, 24px) var(--grid-size, 24px),
    var(--grid-size, 24px) var(--grid-size, 24px),
    var(--grid-major, 120px) var(--grid-major, 120px),
    var(--grid-major, 120px) var(--grid-major, 120px);
  opacity: .56;
}

.hero.grid .hero-content,
.about-hero-inner,
.faq-hero-card,
.hiw-hero-card,
.contact-hero-inner,
.legal-hero-inner,
.why-header-card,
.hero.hub-hero .hero-inner {
  position: relative;
  z-index: 1;
  text-align: center;
  max-width: 860px;
  margin: 0 auto;
  padding: 0 20px;
}

.hero.grid .hero-kicker,
.page-kicker,
.why-eyebrow,
.kicker,
.hero.hub-hero .eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.82rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.11em;
  color: rgba(120, 200, 255, 0.95);
  padding: 7px 12px;
  border-radius: 999px;
  border: 1px solid rgba(120, 200, 255, 0.35);
  background: rgba(9, 19, 33, 0.52);
  margin-bottom: 14px;
}

.hero.grid h1,
.about-hero h1,
.faq-hero h1,
.hiw-hero h1,
.contact-hero h1,
.legal-hero h1,
.why-header h1,
.hero.hub-hero h1 {
  font-size: clamp(1.75rem, 3vw, 2.8rem);
  margin: 0 0 8px;
  color: var(--site-text-primary, #ffffff);
  text-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  background: none;
  -webkit-text-fill-color: currentColor;
  background-clip: border-box;
}

.hero.grid h2,
.about-hero h2,
.faq-hero h2,
.hiw-hero h2,
.contact-hero h2,
.legal-hero h2,
.why-header h2,
.hiw-hero-sub,
.hero.hub-hero .subtitle {
  font-size: clamp(1rem, 1.4vw, 1.2rem);
  margin: 0 0 10px;
  color: rgba(255, 255, 255, 0.86);
  font-weight: 500;
  font-family: 'Playfair Display', serif;
  font-style: italic;
  line-height: 1.45;
}

.hero.grid .hero-lead,
.hiw-hero-intro,
.about-hero .hero-lead,
.faq-hero .hero-lead,
.contact-hero .hero-lead,
.legal-hero .hero-lead,
.why-header .hero-lead,
.hero.hub-hero .lead {
  max-width: 760px;
  margin: 0 auto;
  color: var(--site-text-secondary, rgba(255, 255, 255, 0.8));
  font-size: clamp(0.9rem, 1.15vw, 1rem);
  line-height: 1.65;
}

.hero.grid .hero-lead p,
.hiw-hero-intro {
  margin: 0 0 8px;
}

.hero.grid .hero-highlight,
.about-hero .hero-highlight,
.faq-hero .hero-highlight,
.why-hero-emotional,
.hero.hub-hero .signal {
  color: rgba(120, 200, 255, 0.96);
  font-weight: 600;
  font-size: 0.98rem;
  margin-top: 10px;
  font-style: normal;
  font-family: inherit;
}

.hero.grid .hero-proof,
.hiw-badge {
  margin: 10px auto 0;
  width: fit-content;
  font-size: 0.86rem;
  color: rgba(255, 255, 255, 0.78);
  padding: 8px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(15, 23, 38, 0.54);
}

.section-title,
.section-head h2,
.why-section h2,
.why-closing h2,
.rw-section h2,
.rw-closing h2,
.hiw-section-title,
.legal-section h2,
.contact-card h2 {
  font-size: clamp(1.6rem, 2.5vw, 2.2rem);
  line-height: 1.15;
  letter-spacing: -0.01em;
}

.why-section p,
.why-closing p,
.rw-section p,
.rw-closing p,
.section-head p,
.about-panel p,
.contact-card p,
.legal-section p,
.legal-card > p {
  font-size: 1rem;
  line-height: 1.7;
}

main > section:not(.hero):not(.about-hero):not(.hiw-hero):not(.faq-hero) {
  padding: 62px 0;
}

.faq-body {
  padding: 62px 0 80px;
}

:root[data-theme="light"] .about-hero,
:root[data-theme="light"] .faq-hero,
:root[data-theme="light"] .hiw-hero,
:root[data-theme="light"] .contact-hero,
:root[data-theme="light"] .legal-hero,
:root[data-theme="light"] .why-header,
:root[data-theme="light"] .hero.hub-hero {
  border-bottom-color: rgba(15, 23, 42, 0.12);
  background:
    radial-gradient(1000px 500px at 18% -15%, rgba(255, 165, 120, 0.16), transparent 62%),
    radial-gradient(900px 480px at 85% 10%, rgba(120, 200, 255, 0.15), transparent 62%),
    linear-gradient(165deg, #f8fbff 0%, #eef5ff 52%, #e7f0ff 100%);
}

:root[data-theme="light"] .about-hero h1,
:root[data-theme="light"] .faq-hero h1,
:root[data-theme="light"] .hiw-hero h1,
:root[data-theme="light"] .contact-hero h1,
:root[data-theme="light"] .legal-hero h1,
:root[data-theme="light"] .why-header h1,
:root[data-theme="light"] .hero.hub-hero h1 {
  color: #0f172a;
  text-shadow: none;
}

:root[data-theme="light"] .about-hero h2,
:root[data-theme="light"] .faq-hero h2,
:root[data-theme="light"] .hiw-hero h2,
:root[data-theme="light"] .contact-hero h2,
:root[data-theme="light"] .legal-hero h2,
:root[data-theme="light"] .why-header h2,
:root[data-theme="light"] .hiw-hero-sub,
:root[data-theme="light"] .hero.hub-hero .subtitle {
  color: rgba(15, 23, 42, 0.78);
}

:root[data-theme="light"] .hero-highlight,
:root[data-theme="light"] .why-hero-emotional,
:root[data-theme="light"] .hero.hub-hero .signal {
  color: rgba(29, 78, 216, 0.92);
}

/* Shared footer styles for all pages */
footer#contact {
  background: var(--site-surface-1, #1a1f2e);
  border-top: 1px solid rgba(255, 165, 120, 0.12);
  color: var(--site-text-secondary, rgba(255,255,255,0.82));
  padding: 48px 0 20px;
  margin-top: 24px;
}

footer#contact .container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 20px;
}

footer#contact .footer-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 24px;
  margin-bottom: 22px;
}

footer#contact .footer-section h4 {
  color: rgb(255,165,120);
  margin: 0 0 10px;
  letter-spacing: 0.2px;
}

footer#contact .footer-section a {
  display: block;
  color: var(--site-text-secondary, rgba(255,255,255,0.82));
  margin: 6px 0;
  text-decoration: none;
  transition: color 0.2s ease;
}

footer#contact .footer-section a:hover {
  color: rgb(255,165,120);
}

footer#contact .footer-bottom {
  border-top: 1px solid rgba(255, 165, 120, 0.12);
  margin-top: 16px;
  padding-top: 14px;
  text-align: center;
  font-size: 0.95rem;
}

.linkedin-badge-wrap {
  margin-top: 8px;
  line-height: 0;
}

.linkedin-badge-wrap--inline {
  margin-top: 18px;
}

.linkedin-badge-label {
  margin: 0 0 10px;
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--site-text-muted, rgba(201,212,228,.66));
}

.contact-linkedin {
  margin-top: 22px;
  padding-top: 20px;
  border-top: 1px solid var(--border, rgba(255,255,255,.11));
}

a.linkedin-profile-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  width: auto;
  margin-top: 4px;
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px solid rgba(255, 165, 120, 0.4);
  background: linear-gradient(135deg, rgba(255, 165, 120, 0.16), rgba(120, 200, 255, 0.08));
  color: var(--site-text-primary, #f4f8ff);
  font-weight: 700;
  line-height: 1.3;
  text-decoration: none;
}

footer#contact .footer-section a.linkedin-profile-btn {
  display: inline-flex;
}

@media (max-width: 1600px) {
  .nav-container {
    padding-left: 12px;
    padding-right: 12px;
  }

  .nav-logo {
    height: 58px;
    margin-right: 16px;
  }

  .nav-logo-full-img {
    height: 56px;
  }

  .nav-products-row .nav-link--product,
  .nav-products-row .nav-link--product-lite {
    min-height: 36px;
    padding: 6px 14px;
    font-size: 0.92rem;
  }

  .nav-link--secondary {
    min-height: 38px;
    padding: 6px 12px;
    font-size: 0.92rem;
  }

  .nav-item--sep-left {
    margin-left: 16px;
    padding-left: 16px;
  }

  .theme-toggle-label {
    display: none;
  }
}

.sticky-nav.nav-mode-mobile .theme-toggle {
  display: inline-flex;
  padding: 6px 8px;
  gap: 6px;
}

.sticky-nav.nav-mode-mobile .theme-toggle-label {
  display: none;
}

.sticky-nav.nav-mode-mobile .mobile-toggle {
  display: inline-flex;
}

.sticky-nav.nav-mode-mobile .nav-menu {
  position: fixed;
  z-index: 1000;
  max-height: calc(100vh - 74px);
  overflow-y: auto;
  box-sizing: border-box;
  top: 74px;
  left: 0;
  right: 0;
  background: #183B46;
  backdrop-filter: none;
  flex-direction: column;
  gap: 0;
  padding: 20px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
  border-top: none;
  transform: translateY(-100vh);
  opacity: 0;
  visibility: hidden;
  transition: all 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
}

:root[data-theme="light"] .sticky-nav.nav-mode-mobile .nav-menu {
  background: linear-gradient(180deg, rgba(248, 251, 255, 0.98) 0%, rgba(238, 245, 255, 0.98) 100%);
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.12);
  border-top: 1px solid rgba(15, 23, 42, 0.10);
}

:root[data-theme="light"] .sticky-nav.nav-mode-mobile .nav-item--products-group {
  border-top-color: rgba(15, 23, 42, 0.10);
}

:root[data-theme="light"] .sticky-nav.nav-mode-mobile .nav-products-row .nav-link--product:not(:first-child),
:root[data-theme="light"] .sticky-nav.nav-mode-mobile .nav-products-row .nav-link--product-lite:not(:first-child) {
  border-top-color: rgba(15, 23, 42, 0.08);
}

.sticky-nav.nav-mode-mobile .nav-menu.active {
  transform: translateY(0);
  opacity: 1;
  visibility: visible;
}

.sticky-nav.nav-mode-mobile .nav-item {
  width: 100%;
  flex-direction: column;
  align-items: stretch;
}

.sticky-nav.nav-mode-mobile .nav-item--product-start,
.sticky-nav.nav-mode-mobile .nav-item--after-products {
  margin-left: 0;
  padding-left: 0;
}

.sticky-nav.nav-mode-mobile .nav-item--product-start::before,
.sticky-nav.nav-mode-mobile .nav-item--after-products::before {
  display: none;
}

.sticky-nav.nav-mode-mobile .nav-item--products-group {
  margin-left: 0;
  margin-right: 0;
  padding-left: 0;
  border-left: none;
  width: 100%;
}

.sticky-nav.nav-mode-mobile .nav-products {
  width: 100%;
  align-items: center;
}

.sticky-nav.nav-mode-mobile .nav-products-row {
  flex-direction: column;
  align-items: stretch;
  width: 100%;
  gap: 4px;
  padding: 6px;
  border-radius: 16px;
  box-sizing: border-box;
}

.sticky-nav.nav-mode-mobile .nav-products-row .nav-link--product:not(:first-child),
.sticky-nav.nav-mode-mobile .nav-products-row .nav-link--product-lite:not(:first-child) {
  margin-left: 0;
  padding-left: 16px;
}

.sticky-nav.nav-mode-mobile .nav-products-row > .nav-link {
  width: 100%;
  min-height: 44px;
  margin-bottom: 0;
  border-radius: 12px;
  padding: 12px 16px;
  font-size: 1rem;
  justify-content: center;
  align-items: center;
}

.sticky-nav.nav-mode-mobile .nav-product-label {
  text-align: left;
}

.sticky-nav.nav-mode-mobile .nav-item--sep-left {
  margin-left: 0;
  padding-left: 0;
  border-left: none;
  border-top: 1px solid rgba(255,255,255,0.1);
  padding-top: 10px;
  margin-top: 12px;
}

.sticky-nav.nav-mode-mobile .nav-item--sep-left::before {
  display: none;
}

:root[data-theme="light"] .sticky-nav.nav-mode-mobile .nav-item--sep-left {
  border-top-color: var(--site-border);
}

.sticky-nav.nav-mode-mobile .nav-link {
  width: 100%;
  justify-content: center;
  padding: 12px 16px;
  margin-bottom: 8px;
  border-radius: 12px;
  font-size: 0.95rem;
}

.sticky-nav.nav-mode-mobile .nav-link-tag {
  display: none;
}

.sticky-nav.nav-mode-mobile .nav-item--more {
  display: flex;
}

.sticky-nav.nav-mode-mobile .nav-more-menu {
  position: static;
  display: none;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  box-shadow: none;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  background: rgba(255,255,255,0.05);
  transform: none;
}

:root[data-theme="light"] .sticky-nav.nav-mode-mobile .nav-more-menu {
  background: rgba(15, 23, 42, 0.04);
}

.sticky-nav.nav-mode-mobile .nav-item--more[data-open="true"] .nav-more-menu {
  display: block;
}

.sticky-nav.nav-mode-mobile .nav-more-link {
  justify-content: center;
}

/* Mobile: flatten dropdown inline */
.sticky-nav.nav-mode-mobile .nav-item--dropdown {
  width: 100%;
}

.sticky-nav.nav-mode-mobile .nav-link--product-parent {
  width: 100%;
  justify-content: center;
  padding: 12px 16px;
  margin-bottom: 4px;
  border-radius: 12px;
  font-size: 0.95rem;
}

.sticky-nav.nav-mode-mobile .nav-dropdown {
  position: static;
  transform: none;
  opacity: 1;
  visibility: visible;
  pointer-events: all;
  box-shadow: none;
  background: rgba(255,255,255,0.04);
  border-color: rgba(255,165,120,0.12);
  border-radius: 12px;
  padding: 4px;
  margin-bottom: 8px;
  display: none;
}

.sticky-nav.nav-mode-mobile .nav-dropdown::before { display: none; }
.sticky-nav.nav-mode-mobile .nav-dropdown-header { display: none; }

.sticky-nav.nav-mode-mobile .nav-item--dropdown[data-open="true"] .nav-dropdown {
  display: block;
}

.sticky-nav.nav-mode-mobile .nav-container {
  padding: 0 16px;
  min-height: 68px;
}

.sticky-nav.nav-mode-mobile .nav-logo {
  height: 48px;
  margin-right: 12px;
  font-size: 0.96rem;
}

.sticky-nav.nav-mode-mobile .nav-logo-full-img {
  height: 46px;
}

body:has(.sticky-nav.nav-mode-mobile) {
  padding-top: 74px;
}

.nav-explore-short { display: none; }
@media (max-width: 1360px) {
  html[data-home-nav="explore"] .nav-explore-full { display: none; }
  html[data-home-nav="explore"] .nav-explore-short { display: inline; }
}

@media (max-width: 1360px) {
  footer#contact .footer-grid {
    grid-template-columns: 1fr;
    gap: 18px;
  }
}

/* Product hub heroes — quieter grid, sans subtitles, one primary CTA */
.product-hero.hero.grid::after {
  background-image:
    linear-gradient(to right, rgba(255,255,255,.05) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255,255,255,.05) 1px, transparent 1px),
    linear-gradient(to right, rgba(170, 205, 230, .09) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(170, 205, 230, .09) 1px, transparent 1px);
  opacity: 1;
}

.product-hero .hero-kicker-row {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-bottom: 14px;
}

.product-hero .hero-kicker-row .hero-kicker {
  margin-bottom: 0;
}

.product-hero .hero-flagship {
  font-size: 0.72rem;
  font-weight: 650;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(255, 214, 170, 0.92);
}

.product-hero.hero.grid h2 {
  font-family: Inter, "Segoe UI", system-ui, sans-serif;
  font-style: normal;
  font-weight: 500;
  letter-spacing: -0.011em;
}

.product-hero .hero-meta {
  margin: 14px 0 0;
  font-size: 0.84rem;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: rgba(228, 236, 248, 0.62);
}

.product-hero .hero-cta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 14px 18px;
  margin-top: 20px;
}

.product-hero .btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 46px;
  padding: 0 20px;
  border-radius: 14px;
  background: linear-gradient(180deg, #ffbf9b 0%, #f2a277 100%);
  color: #0f172a;
  font-weight: 700;
  font-size: 0.95rem;
  text-decoration: none;
  border: none;
  box-shadow: 0 10px 24px rgba(242, 162, 119, 0.26);
  transition: transform .18s ease, filter .18s ease;
}

.product-hero .btn-primary:hover {
  transform: translateY(-1px);
  filter: brightness(1.05);
}

.product-hero .btn-secondary {
  color: rgba(228, 236, 248, 0.78);
  font-weight: 600;
  font-size: 0.92rem;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.product-hero .btn-secondary:hover {
  color: #fff;
}

#analytics-modules,
#calculator-families,
#specialized-tools {
  scroll-margin-top: 110px;
}

:root[data-theme="light"] .product-hero.hero.grid::after {
  background-image:
    linear-gradient(to right, rgba(15,23,42,.045) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(15,23,42,.045) 1px, transparent 1px),
    linear-gradient(to right, rgba(15,23,42,.07) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(15,23,42,.07) 1px, transparent 1px);
}

:root[data-theme="light"] .product-hero .hero-flagship {
  color: #9a3412;
}

:root[data-theme="light"] .product-hero .hero-meta {
  color: rgba(15, 23, 42, 0.58);
}

:root[data-theme="light"] .product-hero .btn-secondary {
  color: rgba(15, 23, 42, 0.72);
}

:root[data-theme="light"] .product-hero .btn-secondary:hover {
  color: #0f172a;
}
`;

const FOOTER_TEMPLATE = `
<footer id="contact">
  <div class="container">
    <div class="footer-grid">
      <div class="footer-section">
        <h4>Products</h4>
        <a href="/Statistico-Website/index-Analytics.html" id="footer-link-analytics">Core statistical analysis</a>
        <a href="/Statistico-Website/index-Calculators.html" id="footer-link-calculators">Calculators &amp; study planning</a>
        <a href="/Statistico-Website/index-specialized-applications.html" id="footer-link-addins">Specialized applications</a>
      </div>
      <div class="footer-section">
        <h4>Resources</h4>
        <a href="/Statistico-Website/explore.html" id="footer-link-explore">Explore Statistico</a>
        <a href="/Statistico-Website/why-another-package.html" id="footer-link-why">A change in paradigm</a>
        <a href="/Statistico-Website/how-it-works.html" id="footer-link-how">How It Works</a>
        <a href="/Statistico-Website/reusable-workflows.html" id="footer-link-workflows">Reusable Workflows</a>
        <a href="/Statistico-Website/faq.html" id="footer-link-faq">FAQ</a>
      </div>
      <div class="footer-section">
        <h4>Company</h4>
        <a href="/Statistico-Website/about-us.html" id="footer-link-about">About Us</a>
        <a href="/Statistico-Website/contact.html" id="footer-link-contact">Contact</a>
        <a href="/Statistico-Website/terms-and-conditions.html" id="footer-link-terms">Terms & Conditions</a>
      </div>
      <div class="footer-section footer-section--linkedin">
        <h4>Connect</h4>
        <a class="linkedin-profile-btn" href="https://www.linkedin.com/in/metricsinstitute" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-linkedin"></i> View LinkedIn profile</a>
      </div>
    </div>
    <div class="footer-bottom">© 2026 Statistico™ Platform. Revolutionizing statistical computing, one analysis at a time.</div>
  </div>
</footer>
`;

// Load components immediately (no fetch required)
(function() {
  'use strict';

  // Ensure Font Awesome is loaded — nav-template is self-contained
  if (!document.querySelector('link[href*="font-awesome"]')) {
    const faLink = document.createElement('link');
    faLink.rel  = 'stylesheet';
    faLink.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css';
    document.head.appendChild(faLink);
  }

  if (!document.querySelector('link[href*="Playfair+Display"]')) {
    const playfairLink = document.createElement('link');
    playfairLink.rel = 'stylesheet';
    playfairLink.href = 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,400;1,500;1,600;1,700&display=swap';
    document.head.appendChild(playfairLink);
  }

  const THEME_STORAGE_KEY = 'statistico-theme';

  function getStoredTheme() {
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === 'light' || savedTheme === 'dark') {
        return savedTheme;
      }
    } catch (error) {
      // Ignore storage errors and fall back to default theme.
    }
    return 'dark';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (error) {
      // Ignore storage errors.
    }
    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) {
      const isLight = theme === 'light';
      themeToggle.setAttribute('aria-pressed', String(isLight));
      themeToggle.title = isLight ? 'Switch to dark mode' : 'Switch to light mode';
      themeToggle.classList.toggle('is-light', isLight);
      const themeLabel = themeToggle.querySelector('.theme-toggle-label');
      if (themeLabel) {
        themeLabel.textContent = isLight ? 'Light' : 'Dark';
      }
      const themeIcon = themeToggle.querySelector('.theme-mode-icon i');
      if (themeIcon) {
        themeIcon.className = isLight ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
      }
      const iconMoon = themeToggle.querySelector('.icon-moon');
      const iconSun  = themeToggle.querySelector('.icon-sun');
      if (iconMoon) iconMoon.style.display = isLight ? 'none'   : '';
      if (iconSun)  iconSun.style.display  = isLight ? ''       : 'none';
    }
  }

  function initializeThemeToggle() {
    const themeToggle = document.getElementById('themeToggle');
    if (!themeToggle) return;
    applyTheme(document.documentElement.getAttribute('data-theme') || getStoredTheme());
    themeToggle.addEventListener('click', function() {
      const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
      const nextTheme = currentTheme === 'light' ? 'dark' : 'light';
      applyTheme(nextTheme);
    });
  }

  applyTheme(getStoredTheme());

  // Inject shared header styles so all pages use the same header.
  let styleEl = document.getElementById('statistico-shared-nav-style');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'statistico-shared-nav-style';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = NAV_STYLE;

  // Insert navigation
  const navPlaceholder = document.getElementById('nav-placeholder');
  if (navPlaceholder) {
    navPlaceholder.innerHTML = NAV_TEMPLATE;
    initializeNavigation();
    initializeThemeToggle();
  }

  // Visual hierarchy trail on product + content pages
  ensureSiteTrail();

  // Insert footer
  const footerPlaceholder = document.getElementById('footer-placeholder');
  if (footerPlaceholder) {
    footerPlaceholder.innerHTML = FOOTER_TEMPLATE;
    
    // Wire up footer links
    const links = getNavLinks();
    const footerAnalyticsLink = document.getElementById('footer-link-analytics');
    const footerCalculatorsLink = document.getElementById('footer-link-calculators');
    const footerExploreLink = document.getElementById('footer-link-explore');
    const footerWhyLink = document.getElementById('footer-link-why');
    const footerHowLink = document.getElementById('footer-link-how');
    const footerWorkflowsLink = document.getElementById('footer-link-workflows');
    const footerFaqLink = document.getElementById('footer-link-faq');
    const footerAboutLink = document.getElementById('footer-link-about');
    const footerContactLink = document.getElementById('footer-link-contact');
    const footerTermsLink = document.getElementById('footer-link-terms');
    const footerAddinsLink = document.getElementById('footer-link-addins');

    if (footerAnalyticsLink) footerAnalyticsLink.href = links.analytics;
    if (footerCalculatorsLink) footerCalculatorsLink.href = links.calculators;
    if (footerExploreLink) footerExploreLink.href = links.explore;
    if (footerWhyLink) footerWhyLink.href = links.why;
    if (footerHowLink) footerHowLink.href = links.how;
    if (footerWorkflowsLink) footerWorkflowsLink.href = links.workflows;
    if (footerFaqLink) footerFaqLink.href = links.faq;
    if (footerAboutLink) footerAboutLink.href = links.about;
    if (footerContactLink) footerContactLink.href = links.contact;
    if (footerTermsLink) footerTermsLink.href = links.terms;
    if (footerAddinsLink) footerAddinsLink.href = links.addins;
  }

  // Initialize navigation functionality
  function initializeNavigation() {
    const stickyNav = document.getElementById('stickyNav');
    const mobileToggle = document.getElementById('mobileToggle');
    const navMenu = document.getElementById('navMenu');

    if (!stickyNav || !mobileToggle || !navMenu) return;

    // Wire up navigation links with correct paths
    const links = getNavLinks();
    document.getElementById('nav-logo-link').href = links.home;
    document.getElementById('link-why').href = links.why;
    const linkExplore = document.getElementById('link-explore');
    if (linkExplore) linkExplore.href = links.explore;
    document.getElementById('link-how').href = links.how;
    const linkHowMore = document.getElementById('link-how-more');
    if (linkHowMore) linkHowMore.href = links.how;
    document.getElementById('link-faq').href = links.faq;
    const linkFaqMore = document.getElementById('link-faq-more');
    if (linkFaqMore) linkFaqMore.href = links.faq;
    const linkContactMore = document.getElementById('link-contact-more');
    if (linkContactMore) linkContactMore.href = links.contact;
    const footerFaqLink = document.getElementById('footer-link-faq');
    if (footerFaqLink) footerFaqLink.href = links.faq;
    document.getElementById('link-calculators').href = links.calculators;
    document.getElementById('link-analytics').href = links.analytics;
    document.getElementById('link-addins').href = links.addins;
    document.getElementById('link-about').href = links.about;
    document.getElementById('link-contact').href = links.contact;

    const moreItem = document.getElementById('navMoreItem');
    const moreBtn = document.getElementById('navMoreBtn');
    const moreMenu = document.getElementById('navMoreMenu');
    const navContainer = stickyNav.querySelector('.nav-container');

    function closeMoreMenu() {
      if (!moreItem || !moreBtn || !moreMenu) return;
      moreItem.removeAttribute('data-open');
      moreBtn.setAttribute('aria-expanded', 'false');
      moreMenu.inert = true;
    }

    function openMoreMenu() {
      if (!moreItem || !moreBtn || !moreMenu) return;
      moreMenu.inert = false;
      moreItem.setAttribute('data-open', 'true');
      moreBtn.setAttribute('aria-expanded', 'true');
    }

    function closeMobileMenu() {
      navMenu.classList.remove('active');
      mobileToggle.setAttribute('aria-expanded', 'false');
      mobileToggle.setAttribute('aria-label', 'Open menu');
    }

    function setNavMode(mode) {
      stickyNav.classList.remove('nav-mode-full', 'nav-mode-compact', 'nav-mode-mobile');
      stickyNav.classList.add('nav-mode-' + mode);
      if (mode !== 'mobile') closeMobileMenu();
    }

    function headerRowFits() {
      if (!navContainer) return true;
      const theme = document.getElementById('themeToggle');
      const cs = getComputedStyle(navContainer);
      const containerRect = navContainer.getBoundingClientRect();
      const leftLimit = containerRect.left + (parseFloat(cs.paddingLeft) || 0);
      const rightLimit = containerRect.right - (parseFloat(cs.paddingRight) || 0);
      const themeRect = theme ? theme.getBoundingClientRect() : null;
      const themeStyle = theme ? getComputedStyle(theme) : null;
      if (theme && themeStyle.display !== 'none' && themeRect.width > 0) {
        if (themeStyle.position === 'absolute' || themeStyle.position === 'fixed') return false;
        if (themeRect.left < leftLimit - 1 || themeRect.right > rightLimit + 1) return false;
      }
      const nodes = [
        stickyNav.querySelector('.nav-logo'),
        ...navMenu.querySelectorAll('.nav-item, .nav-link, .nav-more-btn')
      ];
      let minLeft = Infinity;
      let maxNavRight = -Infinity;
      nodes.forEach(function(el) {
        if (!el) return;
        const style = getComputedStyle(el);
        if (style.display === 'none') return;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        minLeft = Math.min(minLeft, rect.left);
        maxNavRight = Math.max(maxNavRight, rect.right);
      });
      if (!isFinite(minLeft) || !isFinite(maxNavRight)) return true;
      if (minLeft < leftLimit - 1) return false;
      if (theme && themeRect && themeRect.width > 0) {
        return maxNavRight <= themeRect.left - 16;
      }
      return maxNavRight <= rightLimit + 1;
    }

    let fittingHeader = false;
    let pendingHeaderFit = false;
    function fitHeaderNav() {
      if (!navContainer) return;
      if (fittingHeader) {
        pendingHeaderFit = true;
        return;
      }
      fittingHeader = true;
      try {
        stickyNav.classList.add('nav-measuring');
        const wasMobile = stickyNav.classList.contains('nav-mode-mobile');
        const attempts = [
          ['full', false],
          ['full', true],
          ['mobile', true]
        ];
        let mode = 'mobile';
        let tight = true;
        for (let i = 0; i < attempts.length; i++) {
          stickyNav.classList.toggle('nav-tight', attempts[i][1]);
          setNavMode(attempts[i][0]);
          if (headerRowFits()) {
            mode = attempts[i][0];
            tight = attempts[i][1];
            break;
          }
        }
        stickyNav.classList.remove('nav-measuring');
        stickyNav.classList.toggle('nav-tight', tight);
        setNavMode(mode);
        if (wasMobile !== (mode === 'mobile')) closeMoreMenu();
      } finally {
        stickyNav.classList.remove('nav-measuring');
        fittingHeader = false;
        if (pendingHeaderFit) {
          pendingHeaderFit = false;
          requestAnimationFrame(fitHeaderNav);
        }
      }
    }

    let headerFitTimer = 0;
    function scheduleHeaderFit() {
      fitHeaderNav();
      requestAnimationFrame(fitHeaderNav);
      clearTimeout(headerFitTimer);
      headerFitTimer = setTimeout(fitHeaderNav, 80);
    }

    scheduleHeaderFit();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(scheduleHeaderFit);
    }
    window.addEventListener('resize', scheduleHeaderFit);
    if (typeof ResizeObserver === 'function' && navContainer) {
      const navFitObserver = new ResizeObserver(function() {
        scheduleHeaderFit();
      });
      navFitObserver.observe(navContainer);
    }

    // Mobile menu toggle
    mobileToggle.addEventListener('click', function() {
      const open = navMenu.classList.toggle('active');
      mobileToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      mobileToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      if (!open) closeMoreMenu();
    });

    if (moreBtn && moreMenu && moreItem) {
      const moreItems = function() {
        return Array.prototype.slice.call(moreMenu.querySelectorAll('[role="menuitem"]'));
      };
      moreBtn.addEventListener('click', function() {
        if (moreItem.getAttribute('data-open') === 'true') closeMoreMenu();
        else openMoreMenu();
      });
      moreMenu.addEventListener('keydown', function(e) {
        const items = moreItems();
        const index = items.indexOf(document.activeElement);
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          items[(index + 1 + items.length) % items.length].focus();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          items[(index - 1 + items.length) % items.length].focus();
        } else if (e.key === 'Home') {
          e.preventDefault();
          items[0].focus();
        } else if (e.key === 'End') {
          e.preventDefault();
          items[items.length - 1].focus();
        }
      });
      moreBtn.addEventListener('keydown', function(e) {
        const isOpen = moreItem.getAttribute('data-open') === 'true';
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || (!isOpen && (e.key === 'Enter' || e.key === ' '))) {
          e.preventDefault();
          openMoreMenu();
          const items = moreItems();
          const target = e.key === 'ArrowUp' ? items[items.length - 1] : items[0];
          if (target) target.focus();
        }
      });
      moreItem.addEventListener('focusout', function(e) {
        if (e.relatedTarget && !moreItem.contains(e.relatedTarget)) closeMoreMenu();
      });
      document.addEventListener('click', function(e) {
        if (!moreItem.contains(e.target)) closeMoreMenu();
      });
      window.addEventListener('blur', closeMoreMenu);
      document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
          const wasOpen = moreItem.getAttribute('data-open') === 'true';
          closeMoreMenu();
          if (wasOpen) moreBtn.focus();
          else closeMobileMenu();
        }
      });
    }

    // Set active page
    setActivePage();

    // Scroll effect
    window.addEventListener('scroll', function() {
      if (window.pageYOffset > 100) {
        stickyNav.classList.add('scrolled');
      } else {
        stickyNav.classList.remove('scrolled');
      }
    });

    // Smooth scroll for anchor links (on same page)
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function(e) {
        const href = this.getAttribute('href');
        if (href !== '#' && href.length > 1) {
          const target = document.querySelector(href);
          if (target) {
            e.preventDefault();
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            navMenu.classList.remove('active');
          }
        }
      });
    });

    // Section highlighting for internal pages
    const sections = document.querySelectorAll('section[id]');
    if (sections.length > 0) {
      window.addEventListener('scroll', function() {
        let current = '';
        sections.forEach(section => {
          const sectionTop = section.offsetTop;
          if (window.pageYOffset >= sectionTop - 200) {
            current = section.getAttribute('id');
          }
        });

        document.querySelectorAll('.nav-link[href^="#"]').forEach(link => {
          link.classList.remove('active');
          if (link.getAttribute('href') === '#' + current) {
            link.classList.add('active');
          }
        });
      });
    }
  }

  // Set active page based on URL
  function setActivePage() {
    const currentPath = window.location.pathname.replace(/\\/g, '/');
    const currentFile = currentPath.split('/').pop() || 'index.html';

    let activePage = '';
    if (currentFile === 'index.html' || currentFile === '' || currentPath === '/' || currentPath.endsWith('/Statistico-Website/')) {
      activePage = 'home';
    } else if (currentFile === 'why-another-package.html') {
      activePage = 'why';
    } else if (currentFile === 'explore.html') {
      activePage = 'explore';
    } else if (currentFile === 'how-it-works.html') {
      activePage = 'how';
    } else if (currentFile === 'reusable-workflows.html') {
      activePage = 'how';
    } else if (currentFile === 'faq.html') {
      activePage = 'faq';
    } else if (currentFile === 'index-Calculators.html' || currentPath.indexOf('/calculators/') >= 0) {
      activePage = 'calculators';
    } else if (currentFile === 'multivariable-visualisation.html') {
      activePage = 'addins';
    } else if (currentFile === 'publication-tables.html' || currentFile === 'data-manipulation.html' || currentFile === 'index-Analytics.html' || currentPath.indexOf('/analytics/') >= 0) {
      activePage = 'analytics';
    } else if (currentFile === 'index-specialized-applications.html' || currentFile === 'index-Addins.html' || currentFile === 'index-EzPaste.html') {
      activePage = 'addins';
    } else if (currentPath.indexOf('/ezpaste/') >= 0) {
      activePage = 'addins';
    } else if (currentFile === 'about-us.html') {
      activePage = 'about';
    } else if (currentFile === 'contact.html') {
      activePage = 'contact';
    }
    
    // Set active class
    document.querySelectorAll('.nav-link, .nav-more-link').forEach(link => {
      link.classList.remove('active');
      if (link.getAttribute('data-page') === activePage) {
        link.classList.add('active');
      }
    });

    const resourcesBtn = document.getElementById('navMoreBtn');
    const resourcesMenu = document.getElementById('navMoreMenu');
    if (resourcesBtn && resourcesMenu && resourcesMenu.querySelector('.nav-more-link.active')) {
      resourcesBtn.classList.add('active');
    }
  }

})();

function trailIconForLabel(label) {
  const t = String(label || '').trim().toLowerCase();
  if (t === 'statistico') return 'fa-house';
  if (t === 'analytics') return 'fa-chart-column';
  if (t === 'applications' || t === 'specialized tools' || t === 'specialized applications') return 'fa-toolbox';
  if (t === 'calculators') return 'fa-calculator';
  if (t === 'ezpaste' || t.indexOf('ezpaste') === 0) return 'fa-bullseye';
  if (t === 'the paradigm' || t === 'a change in paradigm') return 'fa-lightbulb';
  if (t === 'explore' || t === 'explore statistico' || t === 'explore all') return 'fa-compass';
  if (t === 'how it works') return 'fa-route';
  if (t === 'reusable workflows' || t.indexOf('workflow') >= 0) return 'fa-rotate';
  if (t === 'faq') return 'fa-circle-question';
  if (t === 'about' || t === 'about us') return 'fa-building';
  if (t === 'contact') return 'fa-envelope';
  if (t === 'terms' || t.indexOf('terms') === 0) return 'fa-file-contract';
  if (t === 'privacy' || t.indexOf('privacy') === 0) return 'fa-shield-halved';
  if (t === 'platform' || t === 'launcher') return 'fa-sitemap';
  if (t.indexOf('publication') >= 0) return 'fa-graduation-cap';
  if (t.indexOf('meta') >= 0) return 'fa-layer-group';
  if (t.indexOf('visualis') >= 0 || t.indexOf('visualiz') >= 0 || t.indexOf('multivariable') >= 0) return 'fa-circle-dot';
  if (t.indexOf('bubble') >= 0) return 'fa-circle';
  if (t.indexOf('manipulat') >= 0 || t.indexOf('prepare') >= 0) return 'fa-table-columns';
  if (t.indexOf('contingency') >= 0 || (t.indexOf('frequency') >= 0 && t.indexOf('table') >= 0)) return 'fa-border-all';
  if (t.indexOf('regression') >= 0) return 'fa-chart-line';
  if (t.indexOf('anova') >= 0) return 'fa-table-cells';
  if (t.indexOf('factor') >= 0) return 'fa-diagram-project';
  if (t.indexOf('cluster') >= 0 || t.indexOf('k-means') >= 0 || t.indexOf('hierarchical') >= 0) return 'fa-circle-nodes';
  if (t.indexOf('pca') >= 0 || t.indexOf('principal') >= 0) return 'fa-compass';
  if (t.indexOf('correlation') >= 0) return 'fa-grip';
  if (t.indexOf('univariate') >= 0) return 'fa-chart-simple';
  if (t.indexOf('mixed') >= 0) return 'fa-layer-group';
  if (t.indexOf('independent') >= 0 || t.indexOf('paired') >= 0) return 'fa-not-equal';
  return 'fa-file-lines';
}

function enhanceTrailNav(nav) {
  if (!nav || nav.dataset.siTrailEnhanced === '1') return;
  nav.classList.add('si-trail');
  const items = Array.from(nav.querySelectorAll(':scope > ol > li'));
  items.forEach(function(li, i) {
    if (li.querySelector('.si-trail-chip')) return;
    const link = li.querySelector('a');
    const isCurrent = li.hasAttribute('aria-current') || (!link && i === items.length - 1);
    const label = ((link ? link.textContent : li.textContent) || '').replace(/\s+/g, ' ').trim();
    if (!label) return;

    let role = 'node';
    if (i === 0) role = 'root';
    else if (i === 1 && items.length > 2) role = 'hub';
    else if (isCurrent || !link) role = 'current';
    else if (i === 1) role = 'hub';

    const chip = document.createElement('span');
    chip.className = 'si-trail-chip si-trail-chip--' + role;
    chip.innerHTML = '<i class="fa-solid ' + trailIconForLabel(label) + '" aria-hidden="true"></i><span class="si-trail-label"></span>';
    chip.querySelector('.si-trail-label').textContent = label;

    if (link) {
      link.textContent = '';
      link.appendChild(chip);
    } else {
      li.textContent = '';
      if (!li.hasAttribute('aria-current') && isCurrent) li.setAttribute('aria-current', 'page');
      li.appendChild(chip);
    }
  });
  nav.dataset.siTrailEnhanced = '1';
}

function resolveTrailCrumbs() {
  const links = getNavLinks();
  const path = window.location.pathname.replace(/\\/g, '/');
  const file = path.split('/').pop() || '';

  const isHome =
    path === '/' ||
    path.endsWith('/Statistico-Website/') ||
    path.endsWith('/Statistico-Website') ||
    ((file === 'index.html' || file === '') && path.indexOf('/analytics/') < 0 && path.indexOf('/ezpaste/') < 0 && path.indexOf('/demos/') < 0);

  if (isHome) return null;

  // Skip standalone demos / legacy help shells
  if (path.indexOf('/demos/') >= 0 || path.indexOf('/legacy-help/') >= 0 || path.indexOf('/docs/') >= 0) {
    return null;
  }

  const analyticsModules = {
    'univariate.html': 'Univariate Analysis',
    'correlation.html': 'Correlation Analysis',
    'contingency-tables.html': 'Frequency & Contingency Tables',
    'linear-regression.html': 'Linear Regression',
    'logistic-regression.html': 'Logistic Regression',
    'anova.html': 'ANOVA',
    'independent-means.html': 'Independent Means',
    'paired-repeated.html': 'Paired / Repeated Means',
    'mixed-models.html': 'Mixed Models',
    'meta-analysis.html': 'Meta-Analysis',
    'factor-analysis.html': 'Factor Analysis',
    'pca.html': 'Principal Component Analysis',
    'reliability.html': 'Scale Reliability',
    'k-means.html': 'K-Means Clustering',
    'hierarchical.html': 'Hierarchical Clustering'
  };

  if (analyticsModules[file]) {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'Core statistical analysis', href: links.analytics },
      { label: analyticsModules[file] }
    ];
  }

  const calculatorPages = {
    'power-sample-size.html': 'Power & Sample Size',
    'precision-sample-size.html': 'Precision-Based Sample Size',
    'distributions.html': 'Statistical Distributions'
  };

  if (calculatorPages[file]) {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'Calculators & study planning', href: links.calculators },
      { label: calculatorPages[file] }
    ];
  }

  if (file === 'publication-tables.html') {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'Core statistical analysis', href: links.analytics },
      { label: 'Publication Tables' }
    ];
  }

  if (file === 'multivariable-visualisation.html') {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'Specialized applications', href: links.addins },
      { label: '3D Charts' }
    ];
  }

  if (file === 'data-manipulation.html') {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'Core statistical analysis', href: links.analytics },
      { label: 'Data Manipulation' }
    ];
  }

  if (file === 'index-Analytics.html') {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'Core statistical analysis' }
    ];
  }

  if (file === 'index-Analytics-launcher.html') {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'Core statistical analysis', href: links.analytics },
      { label: 'Platform' }
    ];
  }

  if (file === 'index-Calculators.html') {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'Calculators & study planning' }
    ];
  }

  if (file === 'index-specialized-applications.html') {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'Specialized applications' }
    ];
  }

  if (file === 'index-EzPaste.html') {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'Specialized applications', href: links.addins },
      { label: 'EzPaste' }
    ];
  }

  if (file === 'why-another-package.html') {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'A change in paradigm' }
    ];
  }

  if (file === 'how-it-works.html') {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'How It Works' }
    ];
  }

  if (file === 'reusable-workflows.html') {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'Reusable Workflows' }
    ];
  }

  if (file === 'faq.html') {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'FAQ' }
    ];
  }

  if (file === 'about-us.html') {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'About' }
    ];
  }

  if (file === 'contact.html') {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'Contact' }
    ];
  }

  if (file === 'terms-and-conditions.html') {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'Terms' }
    ];
  }

  if (file === 'privacy-policy.html') {
    return [
      { label: 'Statistico', href: links.home },
      { label: 'Privacy' }
    ];
  }

  return null;
}

function ensureSiteTrail() {
  let nav = document.querySelector('.hub-breadcrumb, .lr-breadcrumb, .pt-breadcrumb, nav.si-trail[aria-label="Breadcrumb"]');
  if (!nav) {
    const crumbs = resolveTrailCrumbs();
    if (!crumbs || crumbs.length < 2) return;

    nav = document.createElement('nav');
    nav.className = 'si-trail container';
    nav.setAttribute('aria-label', 'Breadcrumb');

    const ol = document.createElement('ol');
    crumbs.forEach(function(crumb, i) {
      const li = document.createElement('li');
      const isLast = i === crumbs.length - 1;
      if (isLast || !crumb.href) {
        li.setAttribute('aria-current', 'page');
        li.textContent = crumb.label;
      } else {
        const a = document.createElement('a');
        a.href = crumb.href;
        a.textContent = crumb.label;
        li.appendChild(a);
      }
      ol.appendChild(li);
    });
    nav.appendChild(ol);

    const placeholder = document.getElementById('nav-placeholder');
    if (placeholder) {
      placeholder.insertAdjacentElement('afterend', nav);
    } else {
      document.body.insertBefore(nav, document.body.firstChild);
    }
  }

  enhanceTrailNav(nav);
}

