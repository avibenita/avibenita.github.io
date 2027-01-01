/* global Office */
/**
 * Core statistical analysis hub: loads module cards from modules.config.json (single source of truth).
 * Ribbon entries are declared separately in manifest.xml — see modules.config.json → ribbonMenu.
 */

(function ensureHubAccordionStyles() {
  var STYLE_ID = "hub-accordion-live-css";
  var css = [
    ".category-tiles{display:flex !important;flex-direction:column !important;flex-wrap:nowrap !important;gap:10px;align-items:stretch;}",
    ".calc-group .category-section-header{padding:2px 2px 0;}",
    ".calc-group .category-modules{margin-top:6px;}",
    ".hub-accordion-panel{width:100%;flex:0 0 auto;height:auto !important;max-height:none !important;box-sizing:border-box;border:1px solid rgba(180,156,255,.32);border-radius:10px;background:#152033;overflow:hidden;transition:border-color .16s ease,box-shadow .16s ease,background .16s ease,transform .12s ease;}",
    ".hub-accordion-head{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:58px;padding:12px 14px;border:none;background:transparent;color:inherit;text-align:left;cursor:pointer;font-family:inherit;}",
    ".hub-accordion-panel:hover,.hub-accordion-panel:hover .hub-accordion-head{background:#243556 !important;}",
    ".hub-accordion-panel:hover{border-color:var(--section-color,#a78bfa) !important;box-shadow:0 0 0 1px var(--section-color,#a78bfa) !important;transform:translateY(-1px);}",
    ".hub-accordion-icon{width:28px;height:28px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;background:rgba(255,255,255,.07);color:var(--section-color,#cbd5e1);font-size:12px;}",
    ".hub-accordion-copy{flex:1;min-width:0;}",
    ".hub-accordion-title{display:block;font-size:11.5px;font-weight:800;color:#fff;letter-spacing:.045em;text-transform:uppercase;line-height:1.2;white-space:nowrap;}",
    ".hub-accordion-desc{display:-webkit-box;margin-top:3px;font-size:11px;color:#94a3b8;line-height:1.4;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:2;}",
    ".hub-accordion-caret{font-size:12px;color:#cbd5e1;flex-shrink:0;width:16px;text-align:center;transition:transform .18s ease,color .16s ease;}",
    ".hub-accordion-panel.is-open .hub-accordion-caret{transform:rotate(180deg);}",
    ".hub-accordion-body{display:none;padding:0 12px 12px;height:auto;overflow:visible;}",
    ".hub-accordion-panel.is-open .hub-accordion-body{display:flex !important;flex-direction:column !important;gap:10px;border-top:1px solid rgba(226,232,240,.1);padding-top:10px;height:auto !important;max-height:none !important;overflow:visible !important;}",
    ".hub-accordion-body .category-modules{width:100%;display:flex !important;flex-direction:column !important;flex-wrap:nowrap !important;gap:8px;height:auto !important;overflow:visible !important;}",
    ".hub-accordion-body .category-module-btn{width:100%;display:flex !important;}",
    ".hub-standalone-command{width:100%;max-width:100%;min-width:0;box-sizing:border-box;padding:0;}",
    ".hub-standalone-command .category-modules{width:100%;display:flex !important;flex-direction:column !important;flex-wrap:nowrap !important;}",
    ".hub-standalone-command .category-module-btn{width:100%;max-width:100%;box-sizing:border-box;display:flex !important;}",
    "html[data-hub-nav='family'] #hubNavTabs{display:none !important;}",
    "html[data-hub-nav='family'] #advisorStrip{display:none !important;}",
    "html[data-hub-nav='family'] .hub-analytics-allbar{display:none !important;}",
    "html[data-hub-nav='family'] #hubRangeSection{display:none !important;}",
    ".hub-family-heading{margin:2px 2px 8px;font-size:15px;font-weight:700;line-height:1.3;color:#fff;overflow-wrap:anywhere;}",
    ".hub-family-lead{margin:0 2px 10px;font-size:12px;line-height:1.45;color:#94a3b8;overflow-wrap:anywhere;}",
    ".hub-family-more{margin:14px 2px 6px;font-size:11px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#94a3b8;}",
    ".hub-family-list{display:flex;flex-direction:column;gap:8px;width:100%;min-width:0;}",
    ".hub-family-row{display:flex;align-items:flex-start;gap:10px;width:100%;max-width:100%;min-width:0;box-sizing:border-box;padding:12px;border:1px solid rgba(148,163,184,.22);border-radius:10px;background:#1e344c;color:#f1f5f9;text-align:left;cursor:pointer;font-family:inherit;}",
    ".hub-family-row:hover{background:#27415c;}",
    ".hub-family-row:focus-visible,.hub-family-back:focus-visible{outline:2px solid #c4b5fd;outline-offset:2px;}",
    ".hub-family-icon{width:28px;height:28px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;flex:0 0 28px;background:rgba(255,255,255,.08);color:#c4b5fd;font-size:12px;}",
    ".hub-family-icon svg{width:16px;height:16px;display:block;}",
    ".hub-family-copy{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px;}",
    ".hub-family-title,.hub-family-desc{display:block;white-space:normal;overflow-wrap:anywhere;}",
    ".hub-family-title{font-size:13px;font-weight:700;line-height:1.3;color:#fff;}",
    ".hub-family-desc{font-size:11.5px;font-weight:500;line-height:1.4;color:#94a3b8;}",
    ".hub-family-chevron{flex:0 0 auto;margin-top:4px;font-size:11px;color:#94a3b8;}",
    ".hub-family-back{display:inline-flex;align-items:center;margin:0 0 8px;padding:4px 0;border:0;background:transparent;color:#93c5fd;font:inherit;font-size:12px;font-weight:700;cursor:pointer;}",
    ".hub-family-empty{margin:8px 2px;font-size:12.5px;line-height:1.45;color:#cbd5e1;}",
    ".hub-family-error{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 8px;padding:8px 10px;border-radius:8px;background:rgba(239,68,68,.12);color:#fecaca;font-size:12px;line-height:1.4;}",
    ".hub-family-error button{border:0;border-radius:7px;padding:4px 8px;background:#f4c84a;color:#1c1404;font-weight:700;cursor:pointer;}",
    ".hub-launcher-section{margin:14px 2px 8px;font-size:11px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#94a3b8;}",
    ".hub-launcher-section[data-section='analysis']{color:#78c8ff;}",
    ".hub-launcher-section[data-section='planning']{color:#ffa578;}",
    ".hub-launcher-section[data-section='applications']{color:#98c379;}",
    ".hub-launcher-stack{display:flex;flex-direction:column;gap:10px;width:100%;min-width:0;}",
    ".hub-family-card{--hub-family-accent:#94a3b8;--hub-family-line:color-mix(in srgb, var(--hub-family-accent) 42%, #334963);box-sizing:border-box;width:100%;border:1px solid var(--hub-family-line);border-inline-start:3px solid var(--hub-family-accent);border-radius:12px;background:color-mix(in srgb, var(--hub-family-accent) 12%, #152033);background-clip:padding-box;padding:0;min-width:0;overflow:hidden;position:relative;transition:background 300ms cubic-bezier(.22,.61,.36,1),border-color 300ms cubic-bezier(.22,.61,.36,1);}",
    ".hub-launcher-stack[data-section='analysis'] .hub-family-card{--hub-family-accent:#78c8ff;}",
    ".hub-launcher-stack[data-section='planning'] .hub-family-card{--hub-family-accent:#ffa578;}",
    ".hub-launcher-stack[data-section='applications'] .hub-family-card{--hub-family-accent:#98c379;}",
    ".hub-family-card:not(.is-open):hover,.hub-family-card:not(.is-open):focus-within{overflow:visible;z-index:6;background:color-mix(in srgb, var(--hub-family-accent) 17%, #18283d);background-clip:padding-box;border-color:color-mix(in srgb, var(--hub-family-accent) 55%, #334963);}",
    ".hub-family-card.is-open{overflow:visible;position:relative;z-index:4;background:color-mix(in srgb, var(--hub-family-accent) 12%, #121c2b);background-clip:padding-box;border-color:color-mix(in srgb, var(--hub-family-accent) 66%, #5c7390);border-inline-start-color:color-mix(in srgb, var(--hub-family-accent) 70%, #fff);}",
    ".hub-family-card-head{display:flex;align-items:center;gap:8px;min-width:0;box-sizing:border-box;padding:12px 12px;border:0;border-radius:0;background:transparent;transition:background 300ms cubic-bezier(.22,.61,.36,1);}",
    ".hub-family-card.is-open .hub-family-card-head{background:linear-gradient(90deg, color-mix(in srgb, var(--hub-family-accent) 42%, #1d4258) 0%, color-mix(in srgb, var(--hub-family-accent) 24%, #173044) 46%, color-mix(in srgb, var(--hub-family-accent) 10%, #121c2b) 100%);}",
    ".hub-family-toggle{flex:1 1 auto;display:flex;align-items:center;gap:10px;min-width:0;padding:0;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer;font:inherit;}",
    ".hub-family-toggle:focus-visible,.hub-family-module:focus-visible{outline:2px solid var(--hub-family-accent);outline-offset:2px;}",
    ".hub-family-card .hub-family-title{font-size:13.5px;font-weight:700;}",
    ".hub-family-card .hub-family-subtitle{display:block;margin-top:1px;font-size:11px;font-weight:500;line-height:1.3;color:#d5e2ec;}",
    ".hub-family-caret{flex:0 0 auto;font-size:11px;color:#94a3b8;transition:transform 300ms cubic-bezier(.22,.61,.36,1),color 300ms cubic-bezier(.22,.61,.36,1);}",
    ".hub-family-card.is-open .hub-family-caret{transform:rotate(180deg);color:#f8fafc;}",
    ".hub-family-body{display:block;box-sizing:border-box;margin:0;padding:0;border:0;border-radius:0;background:#0c1320;box-shadow:inset 0 1px 0 rgba(255,255,255,.05);}",
    ".hub-family-body[hidden]{display:none !important;}",
    ".hub-family-body-clip{padding:8px 8px 10px;}",
    ".hub-family-card .hub-family-icon{background:color-mix(in srgb, var(--hub-family-accent) 22%, #101a2c);color:var(--hub-family-accent);box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--hub-family-accent) 36%, transparent);}",
    ".hub-family-card.is-open .hub-family-icon{background:color-mix(in srgb, var(--hub-family-accent) 34%, #101a2c);}",
    ".hub-family-roster{display:block;position:absolute;z-index:30;left:28px;right:auto;top:auto;bottom:calc(100% + 8px);box-sizing:border-box;width:max-content;max-width:calc(100% - 40px);margin:0;padding:8px 10px 9px;border-radius:12px;border:1.5px solid #0e4456;background:#176484;color:#f8fafc;-webkit-text-fill-color:#f8fafc;color-scheme:dark;forced-color-adjust:none;box-shadow:0 1px 2px rgba(8,20,32,.28),0 12px 28px rgba(8,20,32,.38);font:400 11.5px/1.4 \"Segoe UI\",Tahoma,sans-serif;font-style:normal;letter-spacing:0;text-align:left;white-space:normal;pointer-events:none;opacity:0;visibility:hidden;transform:translateY(4px);transition:opacity 140ms ease,transform 140ms ease,visibility 0s linear 140ms;}",
    ".hub-family-roster::before,.hub-family-roster::after{content:\"\";position:absolute;left:16px;border-style:solid;border-color:transparent;}",
    ".hub-family-roster::before{bottom:-8px;border-width:8px 7px 0;border-top-color:#0e4456;}",
    ".hub-family-roster::after{bottom:-6px;border-width:7px 6px 0;border-top-color:#176484;}",
    ".hub-family-card:not(.is-open):hover .hub-family-roster,.hub-family-card:not(.is-open) .hub-family-toggle:focus-visible .hub-family-roster{opacity:1;visibility:visible;transform:none;transition-delay:160ms;}",
    ".hub-family-roster.is-placed{opacity:1;visibility:visible;transform:none;z-index:80;transition-delay:0s;}",
    ".hub-family-card.is-open .hub-family-roster{display:none;}",
    ".hub-family-roster-label{display:block;margin:0 0 4px;font-weight:700;letter-spacing:.01em;color:#ffffff;-webkit-text-fill-color:#ffffff;}",
    ".hub-family-roster>span:not(.hub-family-roster-label){display:block;margin:0 0 1px;padding-left:0.15em;white-space:normal;}",
    ".hub-family-roster>span:not(.hub-family-roster-label)::before{content:\"\\2022\\00a0\";font-weight:700;}",
    ".hub-family-roster sup{font-size:.65em;line-height:0;margin-left:1px;}",
    ".hub-family-modules{display:flex;flex-direction:column;gap:0;margin:0;}",
    ".hub-family-group{display:flex;flex-direction:column;gap:1px;opacity:0;transform:translateY(-6px);transition:opacity 190ms cubic-bezier(.22,.61,.36,1),transform 210ms cubic-bezier(.22,.61,.36,1);}",
    ".hub-family-card.is-open .hub-family-group{opacity:1;transform:none;overflow:visible;transition-delay:calc(var(--group-i, 0) * 32ms);}",
    ".hub-family-divider{display:block;margin:16px 10px 6px;padding:0;color:color-mix(in srgb, var(--hub-family-accent) 70%, #e8f4f8);font-size:10.5px;font-weight:700;letter-spacing:.04em;text-transform:none;line-height:1.3;}",
    ".hub-family-divider::before,.hub-family-divider::after{content:none;display:none;}",
    ".hub-family-group:first-child .hub-family-divider{margin-top:2px;}",
    ".hub-family-module{position:relative;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:2px 8px;width:100%;min-width:0;min-height:32px;padding:6px 10px;border:0;border-radius:8px;background:rgba(255,255,255,.03);color:#f8fafc;text-align:left;cursor:pointer;font:inherit;font-size:13px;font-weight:600;line-height:1.3;box-shadow:inset 0 -1px 0 rgba(148,163,184,.12);transition:background 160ms ease,color 160ms ease;}",
    ".hub-family-group .hub-family-module:last-child{box-shadow:none;}",
    ".hub-family-module-wrap{position:relative;}",
    ".hub-family-note-gap{flex:0 0 14px;width:14px;height:14px;}",
    ".hub-family-note{position:absolute;z-index:3;right:28px;top:50%;transform:translateY(-50%);overflow:visible;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:16px;min-width:16px;max-width:16px;height:16px;min-height:16px;max-height:16px;margin:0;padding:0;border-radius:50%;border:1px solid rgba(148,163,184,.38);background:transparent;color:#8ea0b5;font:700 9px/1 inherit;font-style:italic;cursor:help;pointer-events:auto;appearance:none;box-shadow:none;}",
    ".hub-family-tip{display:none;position:absolute;z-index:8;right:0;bottom:calc(100% + 8px);box-sizing:border-box;width:max-content;max-width:188px;margin:0;padding:8px 10px;border-radius:10px;border:1px solid rgba(15,23,42,.12);background:#f8fafc;color:#1e293b;-webkit-text-fill-color:#1e293b;color-scheme:light;forced-color-adjust:none;box-shadow:0 1px 2px rgba(15,23,42,.08),0 12px 32px rgba(15,23,42,.28);font:400 11.5px/1.45 \"Segoe UI\",Tahoma,sans-serif;font-style:normal;letter-spacing:0;text-align:left;text-transform:none;white-space:normal;pointer-events:none;}",
    ".hub-family-note:hover .hub-family-tip,.hub-family-note:focus-visible .hub-family-tip{display:block;}",
    "html.hub-tips-dismissed .hub-family-tip,html.hub-tips-dismissed .hub-family-note:hover .hub-family-tip,html.hub-tips-dismissed .hub-family-note:focus-visible .hub-family-tip,html.hub-tips-dismissed .hub-family-roster{display:none !important;opacity:0 !important;visibility:hidden !important;}",
    ".hub-family-module-wrap:hover .hub-family-note,.hub-family-note:hover{color:#d7e6ee;border-color:color-mix(in srgb, var(--hub-family-accent) 50%, #8ea0b5);}",
    ".hub-family-module-wrap:hover .hub-family-module{background:color-mix(in srgb, var(--hub-family-accent) 24%, #121a28);color:#f8fafc;}",
    ".hub-family-module-wrap:hover .hub-family-module i{color:color-mix(in srgb, var(--hub-family-accent) 72%, #fff);transform:translateX(3px);}",
    ".hub-family-module:hover,.hub-family-module:focus-visible{background:color-mix(in srgb, var(--hub-family-accent) 24%, #121a28);color:#f8fafc;}",
    ".hub-family-module > span:not(.hub-family-note):not(.hub-family-note-gap){flex:1 1 auto;display:block;min-width:0;white-space:normal;overflow-wrap:anywhere;}",
    ".hub-family-module sup{font-size:.65em;line-height:0;margin-left:1px;}",
    ".hub-family-module i{flex:0 0 auto;font-size:10px;color:#6b7c90;transition:color 180ms ease,transform 180ms cubic-bezier(.22,.61,.36,1);}",
    ".hub-family-module:hover i,.hub-family-module:focus-visible i{color:color-mix(in srgb, var(--hub-family-accent) 72%, #fff);transform:translateX(3px);}",
    "@media (prefers-reduced-motion:reduce){.hub-family-card,.hub-family-caret,.hub-family-group,.hub-family-module,.hub-family-module i,.hub-family-roster{transition:none !important;}}"
  ].join("");
  function apply() {
    var style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      (document.head || document.documentElement).appendChild(style);
    }
    style.textContent = css;
  }
  if (document.head) apply();
  else document.addEventListener("DOMContentLoaded", apply);
})();

/* Previous task-pane structure: Statistical Methods, Interactive Calculators,
   and Specialized Tools, with the accordion lists below. That markup and the
   renderer further down are unchanged. Set this to true to show them again. */
var HUB_USE_LEGACY_STRUCTURE = false;
var HUB_NAV_FAMILY = null;
var HUB_NAV_EPOCH = 0;
var HUB_FAMILY_ERROR = null;

let MODULES = [];
let hubConfigDialog = null;
let hubUnivariateFlowActive = false;
let hubUnivariateModuleId = "univariate";
let hubUnivariateStartView = null;
let hubRegressionFlowActive = false;
let hubRegressionConfigDialog = null;
let hubRegressionResultsDialog = null;
let hubRegressionModelSpec = null;
let hubRegressionDataPayload = null;
let hubRegressionHandoff = false;
let hubAnovaFlowActive = false;
let hubAnovaDialog = null;
let hubIndependentFlowActive = false;
let hubIndependentDialog = null;
let hubCorrelationFlowActive = false;
let hubCorrelationDialog = null;
let hubCorrelationResultsDialog = null;
let hubCorrelationMatrixData = null;
let hubCorrelationSnapshot = null;
let hubPendingCorrelationRunData = null;
let hubPendingCorrelationViewUrl = null;
let hubParetoFlowActive = false;
let hubParetoConfigDialog = null;
let hubParetoResultsDialog = null;
let hubBuilderDialog = null;
let hubPublicationTablesFlowActive = false;
let hubPublicationTablesResultsDialog = null;
// Dialog dimensions are defined in dialog-sizes.js (DIALOG_SIZES)
const HUB_CATEGORY_TILES = [
  /* ── Explore & Summarize ─────────────────────────────────────────── */
  {
    id: "explore-univariate",
    section: "Explore & Summarize",
    sectionId: "explore",
    sectionSubtitle: "Explore distributions, relationships, and categorical patterns",
    title: "Univariate Analysis",
    icon: "fa-chart-bar",
    accent: "#f97316",
    accentDark: "#c2410c",
    color: "#f97316",
    colorDark: "#c2410c",
    subtitle: "Distributions, percentiles, normality, and outliers",
    desc: "Start here when you need to understand individual variables — descriptive summaries, plots, and assumption checks — before modeling or group tests.",
    info: [
      "Descriptive statistics, box plots, density plots, and percentiles",
      "Normality checks with QQ/PP plots",
      "Works from your Active Range in Excel",
      "Useful first pass before regression or group comparisons"
    ],
    modules: [
      { id: "univariate", label: "Univariate Analysis", tip: "Distribution summaries, outliers, and normality checks for single variables." }
    ]
  },
  {
    id: "explore-correlations",
    sectionId: "explore",
    title: "Correlations",
    icon: "fa-grip",
    accent: "#f97316",
    accentDark: "#c2410c",
    color: "#f97316",
    colorDark: "#c2410c",
    subtitle: "Pairwise associations and correlation matrices",
    desc: "Measure how numeric variables move together — pairwise associations and a full correlation matrix from your Active Range.",
    info: [
      "Pairwise associations and correlation matrices",
      "Works from your Active Range in Excel",
      "Useful first pass before regression or group comparisons"
    ],
    modules: [
      { id: "correlations", label: "Correlation Analysis", tip: "Pairwise associations and correlation matrix between numeric variables." }
    ]
  },
  {
    id: "explore-contingency",
    sectionId: "explore",
    title: "Frequency & Contingency Tables",
    icon: "fa-table-cells",
    accent: "#f97316",
    accentDark: "#c2410c",
    color: "#8b5cf6",
    colorDark: "#6d28d9",
    subtitle: "Association in two-way tables",
    desc: "Test whether two categorical variables are associated, with χ², residuals, and 2×2 risk measures.",
    info: [
      "Contingency Tables: two-way association, χ², residuals, and 2×2 risk measures",
      "Works from your Active Range in Excel"
    ],
    modules: [
      { id: "contingency", label: "Frequencies & Crosstabs", tip: "Association between two categorical variables — χ², Cramér’s V, residuals, and 2×2 odds/risk measures." }
    ]
  },
  /* ── Compare Groups ──────────────────────────────────────────────── */
  {
    id: "compare-two-groups",
    section: "Compare Groups",
    sectionId: "compare",
    sectionSubtitle: "Compare outcomes across independent, paired or repeated observations",
    title: "Two Independent Groups",
    icon: "fa-arrows-left-right",
    accent: "#10b981",
    accentDark: "#0f766e",
    color: "#06b6d4",
    colorDark: "#0e7490",
    subtitle: "Two-group mean comparison",
    desc: "Compare a numeric outcome across two independent groups. The module recommends parametric or nonparametric methods from your design.",
    info: [
      "Student/Welch t and Mann–Whitney alternatives",
      "Effect sizes and assumption checks",
      "Works from your Active Range in Excel"
    ],
    modules: [
      { id: "independent", label: "Independent Samples t-Test", tip: "Compare two independent groups on a numeric outcome." }
    ]
  },
  {
    id: "compare-paired",
    sectionId: "compare",
    title: "Paired & Repeated Measures",
    icon: "fa-rotate",
    accent: "#10b981",
    accentDark: "#0f766e",
    color: "#06b6d4",
    colorDark: "#0e7490",
    subtitle: "Same cases measured more than once",
    desc: "Compare paired or repeated measurements for the same cases. Parametric and nonparametric alternatives are available inside the module.",
    info: [
      "Paired t, Wilcoxon, and related alternatives",
      "Effect sizes and assumption checks",
      "Works from your Active Range in Excel"
    ],
    modules: [
      { id: "dependent", label: "Paired / Repeated Measures", tip: "Compare paired or repeated measurements for the same cases." }
    ]
  },
  {
    id: "compare-k-groups",
    sectionId: "compare",
    title: "Three or More Groups",
    icon: "fa-scale-balanced",
    accent: "#10b981",
    accentDark: "#0f766e",
    color: "#10b981",
    colorDark: "#0f766e",
    subtitle: "ANOVA with post-hoc comparisons",
    desc: "Test whether means differ across three or more groups, with post-hoc options and effect sizes.",
    info: [
      "ANOVA / Welch and Kruskal–Wallis alternatives",
      "Post-hoc comparisons and effect sizes",
      "Works from your Active Range in Excel"
    ],
    modules: [
      { id: "anova", label: "One-Way ANOVA", tip: "Compare means across 3+ groups with post-hoc support." }
    ]
  },
  /* ── Model & Predict ─────────────────────────────────────────────── */
  {
    id: "model-relationships",
    section: "Model & Predict",
    sectionId: "model",
    sectionSubtitle: "Explain outcomes, estimate effects, and produce predictions",
    title: "Regression Models",
    icon: "fa-chart-line",
    accent: "#0ea5e9",
    accentDark: "#0369a1",
    color: "#0ea5e9",
    colorDark: "#0369a1",
    subtitle: "Model continuous or binary outcomes using fixed predictors.",
    desc: "Explain and predict continuous or binary outcomes from one or more predictors, with coefficients and fit diagnostics.",
    info: [
      "Linear regression: continuous outcomes, coefficients, and diagnostics",
      "Logistic: binary outcomes with odds ratios and classification",
      "Diagnostics stay inside each model rather than as separate modules"
    ],
    modules: [
      { id: "regression", label: "Linear Regression", tip: "Linear regression with coefficients, intervals, and diagnostics." },
      { id: "logistic", label: "Logistic Regression", tip: "Binary outcome modeling with odds ratios and model fit metrics." }
    ]
  },
  {
    id: "model-mixed",
    sectionId: "model",
    title: "Mixed & Multilevel Models",
    icon: "fa-layer-group",
    accent: "#0ea5e9",
    accentDark: "#0369a1",
    color: "#0ea5e9",
    colorDark: "#0369a1",
    subtitle: "Analyse clustered or repeated observations with fixed and random effects.",
    desc: "Model grouped, nested, or repeated-measures data using fixed predictors plus random subject variation.",
    info: [
      "Linear mixed models for clustered or repeated observations",
      "Fixed effects plus random subject variation",
      "Useful when ANOVA-style comparisons are not enough",
      "Diagnostics stay inside the module"
    ],
    modules: [
      { id: "mixed", label: "Mixed-Effects Models", tip: "Mixed-effects models for grouped or repeated-measures style data." }
    ]
  },
  /* ── Discover Structure ──────────────────────────────────────────── */
  {
    id: "reduce-dimensions",
    section: "Discover Structure",
    sectionId: "structure",
    sectionSubtitle: "Uncover latent dimensions, relationships, or groups",
    title: "Latent Structure",
    icon: "fa-layer-group",
    accent: "#ec4899",
    accentDark: "#be185d",
    color: "#ec4899",
    colorDark: "#be185d",
    tabStyle: "soft",
    subtitle: "PCA, factor analysis, and scale reliability",
    desc: "Reduce many correlated variables into fewer components or latent factors, and assess the internal consistency of multi-item scales.",
    info: [
      "Factor analysis: latent constructs and rotations",
      "PCA: variance-maximizing dimension reduction",
      "Scale Reliability: Cronbach’s alpha, omega, and item diagnostics",
      "Scree plots, loadings, and adequacy checks"
    ],
    modules: [
      { id: "factor", label: "Factor Analysis", tip: "Latent factor extraction and rotation for construct discovery." },
      { id: "pca", label: "Principal Component Analysis", tip: "Principal component reduction for compact feature representation." },
      { id: "reliability", label: "Scale Reliability (Alpha / Omega)", tip: "Internal consistency of multi-item scales: alpha, omega, and item diagnostics." }
    ]
  },
  {
    id: "segment-data",
    sectionId: "structure",
    title: "Segmentation",
    icon: "fa-object-group",
    accent: "#ec4899",
    accentDark: "#be185d",
    color: "#14b8a6",
    colorDark: "#0f766e",
    subtitle: "K-means and hierarchical clustering",
    desc: "Group cases into segments based on similarity — either by partitioning into k clusters or by building a merge tree.",
    info: [
      "K-means: partition cases around centroids",
      "Hierarchical: agglomerative tree with dendrogram",
      "Distance metrics and optional standardisation",
      "Cluster sizes, profiles, and case assignments"
    ],
    modules: [
      { id: "kmeans", label: "K-Means Clustering", tip: "Partition cases into k groups around centroids." },
      { id: "hierarchical", label: "Hierarchical Clustering", tip: "Agglomerative merge tree with dendrogram; cut at k." }
    ]
  },
  /* ── Synthesize & Evaluate ───────────────────────────────────────── */
  {
    id: "meta-analysis-tools",
    section: "Synthesize & Evaluate",
    sectionId: "synthesize",
    sectionSubtitle: "Evidence synthesis and method evaluation",
    title: "Meta-Analysis",
    icon: "fa-layer-group",
    accent: "#818cf8",
    accentDark: "#4f46e5",
    color: "#6366f1",
    colorDark: "#4338ca",
    subtitle: "Pool study-level effect sizes into an overall estimate",
    desc: "Combine continuous, binary, or precomputed study effects with fixed or random-effects models — including forest plots, heterogeneity, and publication-bias checks.",
    info: [
      "Continuous (Hedges' g), binary (log OR), or direct effect + SE",
      "Fixed-effects and DerSimonian–Laird random-effects models",
      "Forest plot, I² / Q heterogeneity, and funnel / Egger bias checks",
      "Works from study-level rows in your Active Range"
    ],
    modules: [
      {
        id: "meta-analysis",
        label: "Run Meta-Analysis",
        tip: "Pool study effect sizes with fixed/random effects, forest plot, and heterogeneity diagnostics."
      }
    ]
  }
];
const TOOLS_CATEGORY_TILES = [
  /* ── Specialized Tools — purpose-built workflows on the Excel range ──
     Each tile carries its own family (sectionId) so the category view never
     repeats the "Specialized Tools" name as an accordion heading. */
  {
    id: "report-tables",
    section: "Reporting",
    sectionId: "reporting",
    sectionSubtitle: "Build journal-ready tables from your Excel data",
    title: "Publication Tables",
    icon: "fa-graduation-cap",
    accent: "#eab308",
    accentDark: "#a16207",
    color: "#eab308",
    colorDark: "#a16207",
    subtitle: "Turn raw data into polished, journal-ready tables",
    desc: "Build Table 1 / baseline-characteristics, frequency, and group-comparison tables — with p-values, standardized differences, and manuscript-ready styling.",
    info: [
      "Table 1 / baseline characteristics",
      "Group comparisons with p-values & SMD",
      "Mixed continuous + hierarchical categorical rows",
      "Clinical, APA, journal & compact styles",
      "Copy to Word/Excel or export .doc/.xls"
    ],
    modules: [
      { id: "publication-tables", label: "Publication-Ready Tables", tip: "Build a publication-ready Table 1 or descriptive summary from your Excel data — formatted for Word and journals." }
    ]
  },
  {
    id: "taylor-diagram",
    section: "Reporting",
    sectionId: "reporting",
    title: "Taylor Diagram",
    icon: "fa-compass-drafting",
    accent: "#0284c7",
    accentDark: "#0369a1",
    color: "#0284c7",
    colorDark: "#0369a1",
    subtitle: "Compare series with a reference",
    desc: "Plot correlation, spread, and centered RMSE against one reference series, and keep the full correlation matrix with the summaries.",
    info: [
      "One reference series and the numeric series compared with it",
      "Angle is correlation, radius is standard deviation, distance is centered RMSE",
      "Descriptives include variable summaries and the full correlation matrix",
      "Works from the active range, or from the built-in demo"
    ],
    modules: [
      { id: "taylor", label: "Taylor Diagram", tip: "Compare each series with a reference using correlation, spread, and centered RMSE." }
    ]
  },
  {
    id: "quality-ops",
    section: "Prioritization",
    sectionId: "prioritization",
    title: "Identify the Vital Few",
    icon: "fa-chart-column",
    iconSvg: '<svg viewBox="0 0 22 19" fill="none" xmlns="http://www.w3.org/2000/svg" width="16" height="16" style="display:block"><rect x="0.5" y="5" width="4" height="13" fill="currentColor" opacity="0.9" rx="0.4"/><rect x="5.5" y="8.5" width="4" height="9.5" fill="currentColor" opacity="0.75" rx="0.4"/><rect x="10.5" y="12" width="4" height="6" fill="currentColor" opacity="0.6" rx="0.4"/><rect x="15.5" y="15" width="4" height="3" fill="currentColor" opacity="0.45" rx="0.4"/><path d="M 2.5 18 C 5 7, 12 2, 21 1.5" stroke="rgba(251,146,60,0.95)" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg>',
    accent: "#eab308",
    accentDark: "#a16207",
    color: "#f97316",
    colorDark: "#c2410c",
    subtitle: "Reveal the small number of contributors driving most outcomes.",
    desc: "Use Pareto (80/20) analysis to find the few categories that account for most of the total — ideal for quality, operations, and prioritization.",
    info: [
      "Interactive Pareto chart with cumulative curve",
      "80/20 vital-few highlighting",
      "Works from your Active Range in Excel",
      "Useful for defects, costs, volume, and similar counts"
    ],
    modules: [
      {
        id: "pareto2080",
        label: "Pareto Analysis (80/20)",
        tip: "Identify the vital few contributors using interactive Pareto analysis with the 80/20 rule."
      }
    ]
  },
  {
    id: "process-settings",
    section: "Process Improvement",
    sectionId: "improvement",
    title: "Process settings explorer",
    icon: "fa-sliders",
    accent: "#38bdf8",
    accentDark: "#0284c7",
    color: "#38bdf8",
    colorDark: "#0284c7",
    subtitle: "Pin the current recipe and compare a candidate on the fitted model",
    desc: "Fit one continuous response from the working range, pin the operating settings, and see how a candidate moves the predicted mean and its margin to specification.",
    info: [
      "Uses the worksheet working range, or a built-in demo",
      "Same ordinary least-squares fit, encoding, and mean-response interval as Linear Regression",
      "Data and starting specification limits are set in Input & Setup",
      "Limits and the target can be changed in the results views without a new fit"
    ],
    modules: [
      {
        id: "process-settings",
        label: "Process Settings Explorer",
        tip: "Pin current settings and compare a candidate on the fitted regression."
      }
    ]
  },
  {
    id: "gage-rr",
    section: "Process Improvement",
    sectionId: "improvement",
    title: "Gage R&R (Crossed)",
    icon: "fa-ruler-combined",
    accent: "#f59e0b",
    accentDark: "#b45309",
    color: "#f59e0b",
    colorDark: "#b45309",
    subtitle: "See how much of the variation comes from the measurement system",
    desc: "Analyze a balanced crossed study. Part, operator, and the part-by-operator interaction are separated from repeatability, with optional specification limits.",
    info: [
      "Long data: one reading per row, mapped to Part, Operator, and Measurement",
      "Requires at least two parts, two operators, and the same number of repeats in every cell",
      "ANOVA variance components, %Study Var, and %Tolerance when both limits are set",
      "R chart, X̄ chart, and the interaction plot trace a point back to its Excel rows"
    ],
    modules: [
      {
        id: "gage-rr",
        label: "Gage R&R (Crossed)",
        tip: "Separate measurement-system variation from part-to-part variation in a balanced crossed study."
      }
    ]
  },
  {
    id: "capability-range",
    section: "Process Capability",
    sectionId: "quality",
    title: "Capability from data",
    icon: "fa-gauge-high",
    accent: "#14b8a6",
    accentDark: "#0f766e",
    color: "#14b8a6",
    colorDark: "#0f766e",
    subtitle: "Cp and Cpk from a measurement column, overall and by group",
    desc: "Select a measurement column and enter the specification limits. Mean and standard deviation come from the worksheet range. Compare capability across a grouping column.",
    info: [
      "Uses the worksheet working range, or a built-in demo",
      "Cp, Cpk, Cpu, Cpl, Cpm, and expected defects",
      "Distribution drawn against LSL, USL, mean, and target",
      "By Group compares capability across categories"
    ],
    modules: [
      {
        id: "capability-range",
        label: "Process Capability (from data)",
        tip: "Compute Cp and Cpk from a measurement column, then compare groups."
      }
    ]
  },
  {
    id: "survey-tools",
    section: "Survey Tools",
    sectionId: "survey",
    title: "Survey Tools",
    icon: "fa-border-all",
    accent: "#eab308",
    accentDark: "#a16207",
    color: "#0d9488",
    colorDark: "#0f766e",
    subtitle: "Open-ended comments, loyalty segments, and the factors that separate them.",
    desc: "Explore one open-ended question, classify respondents on two survey dimensions, or compare how survey factors differ between two groups.",
    info: [
      "Survey Text Explorer — words, themes, and comments from one open-ended question",
      "Split Index™ — factors that differentiate two respondent groups",
      "Loyalty Matrix — Satisfaction × Intention to stay",
      "Each module has its own input, including a time field where it applies"
    ],
    modules: [
      {
        id: "split-index",
        label: "Split Index\u2122",
        tip: "Measure how strongly each survey factor differentiates two respondent groups, including change over time."
      },
      {
        id: "loyalty-matrix",
        label: "Loyalty Matrix",
        tip: "Classify respondents into four loyalty segments and compare the mix across groups and time."
      },
      {
        id: "survey-text",
        label: "Survey Text Explorer",
        tip: "Explore one open-ended question by words, themes, original comments, and groups."
      }
    ]
  },
  /* ── Visualization ───────────────────────────────────────────────────
     Applied visual workflow using Excel data. */
  {
    id: "specialized-bubble",
    section: "Visualization",
    sectionId: "visualization",
    sectionSubtitle: "Interactive charts from your Excel data",
    title: "Special Charts",
    icon: "fa-chart-scatter",
    accent: "#34d399",
    accentDark: "#059669",
    color: "#14b8a6",
    colorDark: "#0f766e",
    subtitle: "Bubble and scatter, radar profiles, and violin distributions",
    desc: "Choose Bubble & Scatter, Radar, or Violin. Each tool has its own setup.",
    info: [
      "Bubble & Scatter: Bubble, Quadrant, and 3D Scatter",
      "Radar: compare 1 to 4 prepared profiles on 3 to 8 dimensions",
      "Violin: one numeric column, optionally by group"
    ],
    modules: [
      { id: "multivariable", label: "Open Special Charts", tip: "Opens Special Charts. Choose Bubble & Scatter, Radar, or Violin." }
    ]
  },
  {
    id: "map-charts",
    section: "Visualization",
    sectionId: "visualization",
    title: "Map Charts",
    icon: "fa-map",
    accent: "#2dd4bf",
    accentDark: "#0f766e",
    color: "#14b8a6",
    colorDark: "#0f766e",
    subtitle: "Counts and rates on US state or world country boundaries",
    desc: "Match a location column to US states or world countries and map a count, a rate per 100,000, or a value already in the sheet.",
    info: [
      "US states or world countries from one worksheet range, or a built-in demo",
      "Counts can use an optional population column for rates per 100,000",
      "Worksheet values stay in the session. Only map boundaries are downloaded",
      "Unmatched rows are flagged. Duplicate regions block the map"
    ],
    modules: [
      { id: "map-charts", label: "Map Charts", tip: "Map a location column to US states or world countries." }
    ]
  },
  {
    id: "geographic-analysis",
    section: "Visualization",
    sectionId: "visualization",
    title: "Geographic Analysis",
    icon: "fa-map-location-dot",
    accent: "#2dd4bf",
    accentDark: "#0f766e",
    color: "#14b8a6",
    colorDark: "#0f766e",
    subtitle: "Single-column and calculated measures on US states or world countries",
    desc: "Match a geography field to US states or world countries, then summarize a numeric measure by area.",
    info: [
      "US states or world countries from one worksheet range, or a built-in demo",
      "Single-column Sum, N, Mean, Median, Min, or Max, or a calculated measure",
      "Worksheet values stay in the session. Only map boundaries are downloaded",
      "Unmatched rows need review. Ambiguous names cannot run until they are mapped or excluded"
    ],
    modules: [
      { id: "geographic-analysis", label: "Geographic Analysis", tip: "Summarize records by US state or world country." }
    ]
  },
  {
    id: "ezpaste",
    section: "Export & Reporting",
    sectionId: "delivery",
    title: "EzPaste",
    icon: "fa-file-excel",
    accent: "#34d399",
    accentDark: "#059669",
    color: "#14b8a6",
    colorDark: "#0f766e",
    subtitle: "Batch-export Excel charts and ranges to PowerPoint, Word, and more",
    desc: "Automate exporting Excel charts and tables into PowerPoint, Word, PDF, and HTML — instead of copying one object at a time.",
    info: [
      "Batch-export charts and ranges",
      "Targets PowerPoint, Word, PDF, and HTML",
      "Keeps layout and formatting consistent",
      "Opens the EzPaste workflow from the hub"
    ],
    modules: [
      {
        id: "ezpaste-open",
        label: "EzPaste\u2122 — Excel to PowerPoint",
        tip: "Open the EzPaste overview in your browser — automate Excel charts and tables into PowerPoint, Word, PDF, and HTML.",
        browserUrl: "https://statistico.live/Statistico-Website/index-EzPaste.html"
      }
    ]
  }
];
/* ── Calculators — standalone tools driven by entered parameters, not a
   worksheet range. Own top-level cluster; mirrors the website's Calculators Hub. */
const CALCULATOR_CATEGORY_TILES = [
  {
    id: "two-by-two",
    section: "Probability & Inference",
    sectionId: "inference",
    sectionSubtitle: "A 2×2 table, or a larger table up to 6×6, from typed counts",
    title: "Contingency calculator",
    icon: "fa-table-cells",
    accent: "#c4b5fd",
    accentDark: "#6d28d9",
    color: "#a78bfa",
    colorDark: "#6d28d9",
    subtitle: "2×2 and larger tables, typed by hand",
    desc: "Enter counts yourself. A 2×2 table compares two groups. Larger tables cover several groups with one event, a general R×C association, or the same categories measured twice. No worksheet range is used.",
    info: [
      "Manual counts only — nothing is read from Excel",
      "2×2: independent groups, case–control, and paired before/after",
      "Larger tables up to 6×6: groups × event, general R×C, and paired categories",
      "Standalone calculator — no Active Range needed"
    ],
    modules: [
      {
        id: "calc-2x2",
        label: "Contingency tables",
        tip: "Type a 2×2 table, or a larger table up to 6×6.",
        dialogPath: "contingency/contingency-2x2.html"
      }
    ]
  },
  {
    id: "distribution-tools",
    section: "Probability & Inference",
    sectionId: "inference",
    sectionSubtitle: "Probabilities, quantiles, and critical values",
    title: "Distribution calculators",
    icon: "fa-chart-area",
    accent: "#38bdf8",
    accentDark: "#0284c7",
    color: "#2563eb",
    colorDark: "#1d4ed8",
    subtitle: "Probability, quantiles, and tails for common distributions",
    desc: "Look up probabilities, critical values, and tail areas for common statistical distributions — no worksheet range required.",
    info: [
      "Normal, t, chi-square, F, and related families",
      "PDF / CDF and quantile calculations",
      "Left-, right-, and two-tailed probabilities",
      "Standalone calculator — enter parameters directly"
    ],
    modules: [
      {
        id: "calc-distribution-hub",
        label: "Distribution calculators",
        tip: "Open the distribution family hub in a dialog.",
        dialogUrl: "https://statistico.live/statistico-calculators/0Distribution_Calculators/index-distribution.html"
      }
    ]
  },
  {
    id: "precision-sample",
    section: "Study Planning",
    sectionId: "planning",
    title: "Precision-based sample size",
    icon: "fa-bullseye",
    accent: "#38bdf8",
    accentDark: "#0284c7",
    color: "#38bdf8",
    colorDark: "#0284c7",
    subtitle: "Sample size from a margin of error",
    desc: "Find the sample size that keeps a confidence interval within a chosen margin of error, or the margin of error a known sample size will produce.",
    info: [
      "Means, proportions, and differences",
      "Margin of error and confidence level",
      "Works in either direction: n from E, or E from n",
      "Standalone calculator — no Active Range needed"
    ],
    modules: [
      {
        id: "calc-precision",
        label: "Precision/sample size",
        tip: "Sample size from a margin of error, or the reverse.",
        dialogUrl: "https://statistico.live/statistico-calculators/Precision-Based%20-Sample/PrecisionSampleCalculator.html"
      }
    ]
  },
  {
    id: "power-sample",
    section: "Study Planning",
    sectionId: "planning",
    title: "Power-based sample size",
    icon: "fa-bolt",
    accent: "#818cf8",
    accentDark: "#4f46e5",
    color: "#818cf8",
    colorDark: "#4f46e5",
    subtitle: "Sample size for a target statistical power",
    desc: "Find how many observations a test needs to detect an effect of a given size at a chosen power and significance level.",
    info: [
      "t-tests, proportions, ANOVA, and regression",
      "Target power, significance level, and effect size",
      "Solve for sample size or for achieved power",
      "Standalone calculator — no Active Range needed"
    ],
    modules: [
      {
        id: "calc-power",
        label: "Power analysis",
        tip: "Sample size for a target statistical power.",
        dialogUrl: "https://statistico.live/statistico-calculators/power-sample-size-calculator/PowerCalculator.html"
      }
    ]
  },
  {
    id: "effect-size-family",
    section: "Study Planning",
    sectionId: "planning",
    title: "Effect size converter",
    icon: "fa-right-left",
    accent: "#38bdf8",
    accentDark: "#0284c7",
    color: "#a855f7",
    colorDark: "#7e22ce",
    subtitle: "Convert common effect-size measures—with assumptions shown",
    desc: "Convert an effect size you already have, and see which conversions are exact, which are approximations, and which inputs are still missing.",
    info: [
      "Mean differences, ANOVA, correlation, and binary outcomes",
      "Each result is marked exact or approximate",
      "Missing sample size, degrees of freedom, or baseline risk stay blank",
      "Send a result to the Power Calculator or copy a meta-analysis row"
    ],
    modules: [
      {
        id: "calc-effect-size",
        label: "Effect-size converter",
        tip: "Convert common effect-size measures, with assumptions shown.",
        dialogUrl: "https://statistico.live/statistico-calculators/effect-size/EffectSizeConverter.html"
      }
    ]
  },
  {
    id: "erlang-family",
    section: "Operations & Quality",
    sectionId: "operations",
    title: "Call center staffing",
    icon: "fa-headset",
    accent: "#38bdf8",
    accentDark: "#0284c7",
    color: "#f59e0b",
    colorDark: "#b45309",
    subtitle: "Erlang C and operational staffing design",
    desc: "Estimate how many agents you need to meet service-level targets using Erlang C and related staffing simulations.",
    info: [
      "Erlang C staffing calculations",
      "Service level, wait time, and occupancy trade-offs",
      "Simulation support for operational scenarios",
      "Standalone planning tool for call-center design"
    ],
    modules: [
      {
        id: "calc-erlang",
        label: "Erlang C model",
        tip: "Steady-state staffing from the Erlang C model.",
        dialogUrl: "https://statistico.live/statistico-calculators/erlang/ErlangCalculator.html"
      },
      {
        id: "calc-erlang-sim",
        label: "Simulations",
        tip: "Staff from a queue simulation, including abandonment and handle-time shape.",
        dialogUrl: "https://statistico.live/statistico-calculators/erlang/ErlangCalculator.html?mode=simulation"
      }
    ]
  },
  {
    id: "process-capability",
    section: "Operations & Quality",
    sectionId: "operations",
    title: "Process capability",
    icon: "fa-gauge-high",
    accent: "#34d399",
    accentDark: "#059669",
    color: "#14b8a6",
    colorDark: "#0f766e",
    subtitle: "Cp, Cpk, and defect rate inside specification limits",
    desc: "Judge whether a normal process fits its specification limits. Enter the limits, mean, and standard deviation — no worksheet range required.",
    info: [
      "Cp, Cpk, Cpu, Cpl, and Cpm",
      "Expected parts per million outside the limits",
      "Distribution drawn against LSL, USL, mean, and target",
      "Standalone calculator — enter parameters directly"
    ],
    modules: [
      {
        id: "calc-cpk",
        label: "Process Capability",
        tip: "Open the process capability calculator.",
        dialogUrl: "https://statistico.live/statistico-calculators/process-capability/CpkCalculator.html"
      }
    ]
  }
];
const PREPARE_CATEGORY_TILES = [
  {
    id: "prepare-data",
    section: "Data Preparation",
    sectionId: "prepare",
    sectionSubtitle: "Check the Active Range, then recode, compute, filter, and reshape for analysis",
    title: "Check & Prepare Data",
    icon: "fa-broom",
    accent: "#14b8a6",
    accentDark: "#0f766e",
    color: "#14b8a6",
    colorDark: "#0f766e",
    subtitle: "Scan for data-quality issues, then prepare a new worksheet without changing the source.",
    desc: "One utility: scan the Active Range, inspect findings, then recode, compute, reverse-score, filter, and reshape. Suggested corrections are never applied automatically. The original range is never overwritten.",
    info: [
      "Data Check runs automatically when the dialog opens",
      "Fix opens the matching Prepare operation with the variable already selected",
      "Preview and Recipe stay in the same dialog",
      "Writes a new Prepared_Data worksheet; analysis-level transforms stay in each analysis dialog"
    ],
    modules: [
      { id: "prepare-data", label: "Check & Prepare Data", tip: "Scan the Active Range, then recode, compute, filter, and reshape into a new worksheet." }
    ]
  },
  {
    id: "data-sampling",
    section: "Data Preparation",
    sectionId: "prepare",
    title: "Data Sampling",
    icon: "fa-dice",
    accent: "#14b8a6",
    accentDark: "#0f766e",
    color: "#14b8a6",
    colorDark: "#0f766e",
    subtitle: "Draw a reproducible sample into a new worksheet.",
    desc: "Simple, stratified, systematic, or cluster sampling, a with-replacement resample, or a train/test split. Review confirms the result before any worksheet is created. The original range is not changed.",
    info: [
      "Same rows, options, and seed select the same rows",
      "The preview does not write to Excel",
      "Review & export creates the sample or the training and test sheets, plus a report unless you clear it. Remaining rows is optional for a sample that leaves rows out."
    ],
    modules: [
      { id: "data-sampling", label: "Data Sampling", tip: "Draw a reproducible sample or a train/test split from the Active Range and review it before writing worksheets." }
    ]
  }
];
/* Three top-level clusters, mirroring the website: Core statistical analysis /
   Calculators Hub / Specialized Tools. */
let HUB_CLUSTER_TILES = {
  analytics: HUB_CATEGORY_TILES,
  calculators: CALCULATOR_CATEGORY_TILES,
  tools: PREPARE_CATEGORY_TILES.concat(TOOLS_CATEGORY_TILES)
};
let HUB_CLUSTER_META = {
  analytics: {
    eyebrow: "Statistico flagship",
    name: "Statistical Methods",
    tagline: "Tests, models, diagnostics, and multivariate analyses using worksheet data",
    color: "#c4b5fd",
    colorDark: "#6d28d9",
    icon: "fa-chart-line",
    brandFrom: "#c4b5fd",
    brandTo: "#a78bfa"
  },
  calculators: {
    eyebrow: "Statistico calculators",
    name: "Interactive Calculators",
    tagline: "Explore distributions, plan sample sizes, and compare scenarios.",
    color: "#7dd3fc",
    colorDark: "#0369a1",
    icon: "fa-calculator",
    brandFrom: "#7dd3fc",
    brandTo: "#38bdf8"
  },
  tools: {
    eyebrow: "Statistico tools",
    name: "Specialized Tools",
    tagline: "Purpose-built workflows for preparation, visualization, prioritization, and reporting",
    color: "#f4b183",
    colorDark: "#8a4f1c",
    icon: "fa-toolbox",
    brandFrom: "#f4b183",
    brandTo: "#c97a32"
  }
};
let HUB_VISIBLE_CLUSTERS = ["analytics", "calculators", "tools"];
let HUB_LICENSE = null;
/* The worksheet-data card is shown for Statistical Methods and the
   data-dependent Specialized Tools. Calculators take entered parameters
   and never read the worksheet, so the card is hidden there. */
let HUB_RANGE_VISIBLE_CLUSTERS = ["analytics", "tools"];
let HUB_ADVISOR_VISIBLE_CLUSTERS = ["analytics"];
let ACTIVE_CLUSTER = "analytics";
let ACTIVE_TOOLS_SECTION = "all";
var TOOLS_SECTION_META = {
  prepare: {
    id: "prepare",
    label: "Data Preparation",
    subtitle: "Check issues, then recode and prepare a new worksheet.",
    icon: "fa-broom",
    color: "#14b8a6",
    colorDark: "#0f766e"
  },
  reporting: {
    id: "reporting",
    label: "Reporting",
    subtitle: "Journal-ready tables from your worksheet data.",
    icon: "fa-table",
    color: "#eab308",
    colorDark: "#a16207"
  },
  visualization: {
    id: "visualization",
    label: "Visualization",
    subtitle: "Interactive charts and maps.",
    icon: "fa-braille",
    color: "#34d399",
    colorDark: "#059669"
  },
  prioritization: {
    id: "prioritization",
    label: "Prioritization",
    subtitle: "Pareto (80/20) analysis of the vital few.",
    icon: "fa-ranking-star",
    color: "#f97316",
    colorDark: "#c2410c"
  },
  improvement: {
    id: "improvement",
    label: "Process Improvement",
    subtitle: "Compare a candidate recipe, or separate measurement-system variation from part variation.",
    icon: "fa-sliders",
    color: "#38bdf8",
    colorDark: "#0284c7"
  },
  quality: {
    id: "quality",
    label: "Process Capability",
    subtitle: "Cp and Cpk from a worksheet range, overall and by group.",
    icon: "fa-gauge-high",
    color: "#14b8a6",
    colorDark: "#0f766e"
  },
  survey: {
    id: "survey",
    label: "Survey Tools",
    subtitle: "Explore open-ended comments, or segment respondents on two survey dimensions.",
    icon: "fa-border-all",
    color: "#0d9488",
    colorDark: "#0f766e"
  },
  delivery: {
    id: "delivery",
    label: "Export & Reporting",
    subtitle: "Automate Excel export to PPT and Word.",
    icon: "fa-file-excel",
    iconPair: ["fa-file-excel", "fa-file-powerpoint"],
    color: "#34d399",
    colorDark: "#059669"
  }
};
var TOOLS_SECTION_ORDER = ["prepare", "reporting", "visualization", "prioritization", "improvement", "quality", "delivery", "survey"];
var TOOLS_RANGE_SECTIONS = ["prepare", "reporting", "visualization", "prioritization", "improvement", "quality", "survey"];
var CALC_SECTION_META = {
  inference: {
    id: "inference",
    label: "Probability & Inference",
    subtitle: "",
    icon: "fa-chart-area",
    color: "#38bdf8",
    colorDark: "#0284c7"
  },
  planning: {
    id: "planning",
    label: "Study Planning",
    subtitle: "",
    icon: "fa-ruler-combined",
    color: "#818cf8",
    colorDark: "#4f46e5"
  },
  operations: {
    id: "operations",
    label: "Operations & Quality",
    subtitle: "",
    icon: "fa-industry",
    color: "#f59e0b",
    colorDark: "#b45309"
  }
};
var CALC_SECTION_ORDER = ["inference", "planning", "operations"];
var CALC_BUTTON_ORDER = ["distribution-tools", "two-by-two", "precision-sample", "power-sample", "effect-size-family", "erlang-family", "process-capability"];
var ANALYTICS_SECTION_STORAGE_KEY = "statistico.hub.analyticsSection";
var ANALYTICS_SECTION_META = {
  explore: {
    id: "explore",
    label: "Explore & Summarize",
    subtitle: "Explore distributions, relationships, and categories.",
    icon: "fa-chart-bar",
    color: "#f97316",
    colorDark: "#c2410c"
  },
  compare: {
    id: "compare",
    label: "Compare Groups",
    subtitle: "Compare outcomes across groups or occasions.",
    icon: "fa-scale-balanced",
    color: "#10b981",
    colorDark: "#0f766e"
  },
  model: {
    id: "model",
    label: "Model & Predict",
    subtitle: "Explain outcomes, estimate effects, and build predictions.",
    icon: "fa-chart-line",
    color: "#0ea5e9",
    colorDark: "#0369a1"
  },
  structure: {
    id: "structure",
    label: "Discover Structure",
    subtitle: "Find latent dimensions and natural groups.",
    icon: "fa-circle-nodes",
    color: "#ec4899",
    colorDark: "#be185d"
  },
  synthesize: {
    id: "synthesize",
    label: "Synthesize & Evaluate",
    subtitle: "Pool study results and assess heterogeneity and bias.",
    icon: "fa-flask",
    color: "#818cf8",
    colorDark: "#4f46e5"
  }
};
var ANALYTICS_FAMILY_ORDER = ["explore", "compare", "model", "structure", "synthesize"];
var ACTIVE_ANALYTICS_SECTION = "all";
var HUB_OPEN_SECTIONS = { analytics: {}, calculators: {}, tools: {} };

/** Family (accordion) metadata table for the given cluster. */
function getClusterSectionMeta(clusterId) {
  if (clusterId === "tools") return TOOLS_SECTION_META;
  if (clusterId === "calculators") return CALC_SECTION_META;
  return ANALYTICS_SECTION_META;
}

/** Display order of families for the given cluster. */
function getClusterSectionOrder(clusterId) {
  if (clusterId === "tools") return TOOLS_SECTION_ORDER;
  if (clusterId === "calculators") return CALC_SECTION_ORDER;
  return ANALYTICS_FAMILY_ORDER;
}

/** Resolve which family a tile belongs to inside the given cluster. */
function getClusterTileSectionId(clusterId, tile, tiles) {
  if (clusterId === "tools") return getToolsTileSectionId(tile, tiles);
  if (clusterId === "calculators") return getCalcTileSectionId(tile, tiles);
  return getAnalyticsTileSectionId(tile, tiles);
}
let HUB_ACTIONS = {};

/** Ensures the clustering cards appear even if a cached or older modules.config.json omits them (inserted after PCA). */
var CLUSTERING_MODULE_CARDS = [
  {
    id: "kmeans",
    group: "multivariate",
    icon: "fa-braille",
    color: "#14b8a6",
    bg: "rgba(20,184,166,.12)",
    name: "K-means Clustering",
    desc: "Partition observations into k groups by iteratively assigning cases to the nearest centroid.",
    info: [
      "Euclidean or Manhattan distance",
      "Standardisation optional",
      "Cluster sizes, centers & case assignments",
      "Mean z-score profiles by cluster",
      "Runs in the task pane — no cloud round-trip"
    ]
  },
  {
    id: "hierarchical",
    group: "multivariate",
    icon: "fa-sitemap",
    color: "#0ea5e9",
    bg: "rgba(14,165,233,.12)",
    name: "Hierarchical Clustering",
    desc: "Build an agglomerative merge tree and cut it at k to label clusters — with a full dendrogram.",
    info: [
      "Average, complete, or single linkage",
      "Euclidean or Manhattan distance",
      "Dendrogram of the merge structure",
      "Sizes, merge steps & assignments at k",
      "Runs in the task pane — no cloud round-trip"
    ]
  }
];

function ensureClusterModule(list) {
  /* Drop the legacy combined card and make sure both single-method cards exist. */
  var out = list.filter(function(m) { return m.id !== "cluster"; });
  var afterId = "pca";
  CLUSTERING_MODULE_CARDS.forEach(function(card) {
    if (!out.some(function(m) { return m.id === card.id; })) {
      var idx = out.findIndex(function(m) { return m.id === afterId; });
      if (idx >= 0) out.splice(idx + 1, 0, card);
      else out.push(card);
    }
    afterId = card.id;
  });
  return out;
}

async function loadModulesConfig() {
  const url = new URL("modules.config.json", window.location.href);
  url.searchParams.set("v", String(Date.now()));
  const res = await fetch(url.toString(), { cache: "no-store" });
  if (!res.ok) throw new Error("HTTP " + res.status);
  const data = await res.json();
  const list = data && Array.isArray(data.modules) ? data.modules : [];
  if (!list.length) throw new Error("No modules in config");
  return list;
}

function renderModules(list) {
  ["descriptive", "comparisons", "multivariate", "reporting"].forEach(function(g) {
    const block = document.querySelector('.group-block[data-group="' + g + '"]');
    if (!block) return;
    block.querySelectorAll(".module-card").forEach(function(c) { c.remove(); });
    const cards = list.filter(function(m) { return m.group === g; });
    cards.forEach(function(m) { block.appendChild(makeCard(m)); });
    block.classList.toggle("hidden", cards.length === 0);
  });
  const noResults = document.getElementById("noResults");
  if (noResults) noResults.style.display = list.length ? "none" : "block";
}

function parkRangeInStickyChrome(range) {
  var chrome = document.getElementById("hubStickyChrome");
  var allBar = document.getElementById("hubAnalyticsAllBar");
  if (!chrome) return false;
  if (allBar && allBar.parentElement === chrome) {
    chrome.insertBefore(range, allBar);
  } else if (range.parentElement !== chrome) {
    chrome.insertBefore(range, chrome.firstChild);
  }
  return true;
}

/* Keep the Active Range bar in the frozen chrome (logo / tabs / search stay
   put while modules scroll). On Specialized Tools section views, park it under
   the first category header so it still sits above Report Tables. Must run
   after every tile re-render, and before wiping #categoryTiles. */
function placeHubRangeSection() {
  var range = document.getElementById("hubRangeSection");
  var holder = document.getElementById("categoryTiles");
  if (!range || !holder) return;
  if (ACTIVE_CLUSTER !== "analytics") {
    if (!parkRangeInStickyChrome(range) && holder.parentElement) {
      holder.parentElement.insertBefore(range, holder);
    }
    return;
  }
  if (parkRangeInStickyChrome(range)) return;
  var allBar = document.getElementById("hubAnalyticsAllBar");
  if (allBar && allBar.classList.contains("is-active") && allBar.parentElement) {
    allBar.parentElement.insertBefore(range, allBar);
    return;
  }
  if (holder.parentElement) holder.parentElement.insertBefore(range, holder);
}

function collectFamilyCatalog() {
  var catalog = {};
  ["analytics", "calculators", "tools"].forEach(function (clusterId) {
    (HUB_CLUSTER_TILES[clusterId] || []).forEach(function (tile) {
      if (!tile || tile.hidden) return;
      getCategoryModules(tile).forEach(function (mod) {
        if (!mod || !mod.id || catalog[mod.id]) return;
        catalog[mod.id] = {
          id: mod.id,
          hidden: false,
          locked: !!mod.locked,
          comingSoon: !!mod.comingSoon,
          label: mod.label || tile.title || mod.id,
          description: mod.tip || tile.subtitle || "",
          icon: tile.icon || "fa-table-cells",
          iconSvg: tile.iconSvg || "",
          module: mod
        };
      });
    });
  });
  return catalog;
}

function renderFamilyNavigation() {
  var api = window.StatisticoHubFamily;
  var holder = document.getElementById("categoryTiles");
  var noResults = document.getElementById("noResults");
  if (!holder || !api) return;
  if (noResults) noResults.style.display = "none";
  document.documentElement.setAttribute("data-hub-nav", "family");
  var catalog = collectFamilyCatalog();
  var model = api.buildNavigationModel(catalog);
  var html;
  if (!HUB_NAV_FAMILY) {
    html = api.renderHomeHtml(model, HUB_FAMILY_ERROR);
  } else {
    var spec = api.getFamilySpec(HUB_NAV_FAMILY);
    var packed = null;
    [model.families, model.more].forEach(function (list) {
      (list || []).forEach(function (row) {
        if (row.id === HUB_NAV_FAMILY) packed = row;
      });
    });
    var modules = packed
      ? packed.moduleIds.map(function (id) { return catalog[id]; }).filter(Boolean)
      : [];
    html = api.renderFamilyHtml(spec || { id: HUB_NAV_FAMILY, label: "Analysis", description: "" }, modules, HUB_FAMILY_ERROR);
  }
  holder.innerHTML = html;
  placeHubRangeSection();
  syncAnalyticsAllBar();
  var advisor = document.getElementById("advisorStrip");
  if (advisor) advisor.style.display = "none";
  if (window.StatisticoTooltip && typeof window.StatisticoTooltip.refresh === "function") {
    window.StatisticoTooltip.refresh(holder);
  }
}

function hubLaunchStillCurrent(launchEpoch) {
  if (HUB_USE_LEGACY_STRUCTURE || !window.StatisticoHubFamily || launchEpoch == null) return true;
  return window.StatisticoHubFamily.shouldApplyLaunchResult(launchEpoch, HUB_NAV_EPOCH);
}

function revealHubFamilyCard(id) {
  var body = document.getElementById("hub-family-body-" + id);
  var card = body && body.closest(".hub-family-card");
  var scroller = document.getElementById("hubScrollBody");
  if (!card || !scroller) return;
  var cardRect = card.getBoundingClientRect();
  var viewRect = scroller.getBoundingClientRect();
  var pad = 8;
  if (cardRect.height <= viewRect.height - pad) {
    var below = cardRect.bottom - (viewRect.bottom - pad);
    var above = viewRect.top - cardRect.top;
    if (below > 0) scroller.scrollTop += below;
    else if (above > 0) scroller.scrollTop -= above;
    return;
  }
  scroller.scrollTop += cardRect.top - viewRect.top;
}

var HUB_FAMILY_OPEN_MS = 300;
var HUB_FAMILY_EASE = "cubic-bezier(0.22, 0.61, 0.36, 1)";
var HUB_FAMILY_EASE_REVERSE = "cubic-bezier(0.64, 0, 0.78, 0.39)";

function familyMotionReduced() {
  return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

function familyToggleButton(body) {
  if (!body) return null;
  return document.querySelector('.hub-family-toggle[aria-controls="' + body.id + '"]');
}

function releaseFamilyBody(body) {
  body.style.height = "";
  body.style.overflow = "";
  body.style.transition = "";
}

function finishFamilyMotion(body, motion, onDone) {
  var settled = false;
  function done(ev) {
    if (ev && (ev.target !== body || ev.propertyName !== "height")) return;
    body.removeEventListener("transitionend", done);
    if (settled || body._familyMotion !== motion) return;
    settled = true;
    onDone();
  }
  body.addEventListener("transitionend", done);
  setTimeout(done, HUB_FAMILY_OPEN_MS + 70);
  return done;
}

function closeHubFamilyBody(body) {
  if (!body) return;
  var card = body.closest(".hub-family-card");
  if (card && card.hasAttribute("data-family-static")) return;
  var btn = familyToggleButton(body);
  if (btn) btn.setAttribute("aria-expanded", "false");
  if (card) card.classList.remove("is-open");
  if (body.hasAttribute("hidden")) {
    releaseFamilyBody(body);
    return;
  }
  body._familyMotion = (body._familyMotion || 0) + 1;
  var motion = body._familyMotion;
  if (familyMotionReduced()) {
    body.setAttribute("hidden", "");
    releaseFamilyBody(body);
    return;
  }
  var height = body.getBoundingClientRect().height;
  body.style.overflow = "hidden";
  body.style.transition = "none";
  body.style.height = height + "px";
  void body.offsetHeight;
  body.style.transition = "height " + HUB_FAMILY_OPEN_MS + "ms " + HUB_FAMILY_EASE_REVERSE;
  body.style.height = "0px";
  finishFamilyMotion(body, motion, function () {
    if (body._familyMotion !== motion) return;
    body.setAttribute("hidden", "");
    releaseFamilyBody(body);
  });
}

function settleOpenFamilyBody(body, motion) {
  finishFamilyMotion(body, motion, function () {
    var card = body.closest(".hub-family-card");
    if (!card || !card.classList.contains("is-open") || body.hasAttribute("hidden")) return;
    body.style.height = "auto";
    body.style.overflow = "";
    body.style.transition = "";
    revealHubFamilyCard(body.id.replace(/^hub-family-body-/, ""));
  });
}

function openHubFamilyBody(body) {
  if (!body) return;
  var card = body.closest(".hub-family-card");
  var btn = familyToggleButton(body);
  body._familyMotion = (body._familyMotion || 0) + 1;
  var motion = body._familyMotion;
  if (btn) btn.setAttribute("aria-expanded", "true");
  body.removeAttribute("hidden");
  if (familyMotionReduced()) {
    if (card) card.classList.add("is-open");
    releaseFamilyBody(body);
    revealHubFamilyCard(body.id.replace(/^hub-family-body-/, ""));
    return;
  }
  body.style.overflow = "hidden";
  body.style.transition = "none";
  body.style.height = "0px";
  var target = body.scrollHeight;
  void body.offsetHeight;
  if (card) card.classList.add("is-open");
  body.style.transition = "height " + HUB_FAMILY_OPEN_MS + "ms " + HUB_FAMILY_EASE;
  body.style.height = target + "px";
  settleOpenFamilyBody(body, motion);
  requestAnimationFrame(function () {
    if (body._familyMotion !== motion) return;
    revealHubFamilyCard(body.id.replace(/^hub-family-body-/, ""));
  });
}

function syncFamilyBodyHeight(body) {
  if (!body || body.hasAttribute("hidden")) return;
  var card = body.closest(".hub-family-card");
  if (!card || !card.classList.contains("is-open")) return;
  if (familyMotionReduced()) {
    releaseFamilyBody(body);
    return;
  }
  var from = body.getBoundingClientRect().height;
  body.style.height = "auto";
  var to = body.scrollHeight;
  if (Math.abs(to - from) < 1) {
    body.style.height = "auto";
    body.style.overflow = "";
    body.style.transition = "";
    return;
  }
  body._familyMotion = (body._familyMotion || 0) + 1;
  var motion = body._familyMotion;
  body.style.overflow = "hidden";
  body.style.transition = "none";
  body.style.height = from + "px";
  void body.offsetHeight;
  body.style.transition = "height " + HUB_FAMILY_OPEN_MS + "ms " + HUB_FAMILY_EASE;
  body.style.height = to + "px";
  settleOpenFamilyBody(body, motion);
}

function toggleHubFamilyCard(id) {
  if (typeof restoreHubFamilyRoster === "function") restoreHubFamilyRoster();
  var body = document.getElementById("hub-family-body-" + id);
  if (!body) return;
  var card = body.closest(".hub-family-card");
  if (card && card.classList.contains("is-open")) {
    closeHubFamilyBody(body);
    return;
  }
  document.querySelectorAll(".hub-family-body").forEach(function (other) {
    if (other === body) return;
    var otherCard = other.closest(".hub-family-card");
    var otherOpen = (otherCard && otherCard.classList.contains("is-open")) || !other.hasAttribute("hidden");
    if (!otherOpen) return;
    closeHubFamilyBody(other);
  });
  openHubFamilyBody(body);
}

function openHubFamily(id) {
  var api = window.StatisticoHubFamily;
  var spec = api && api.getFamilySpec(id);
  if (!spec || spec.direct) return;
  HUB_NAV_FAMILY = spec.id;
  HUB_NAV_EPOCH += 1;
  HUB_FAMILY_ERROR = null;
  renderCategoryTiles("");
  var back = document.getElementById("hubFamilyBack");
  if (back && typeof back.focus === "function") back.focus();
}

function closeHubFamily() {
  var focusId = HUB_NAV_FAMILY;
  HUB_NAV_FAMILY = null;
  HUB_NAV_EPOCH += 1;
  HUB_FAMILY_ERROR = null;
  try {
    if (window.StatisticoHubFamily) sessionStorage.removeItem(window.StatisticoHubFamily.RETURN_FAMILY_KEY);
  } catch (e) {}
  renderCategoryTiles("");
  var btn = focusId ? document.querySelector('.hub-family-row[data-family-id="' + focusId + '"]') : null;
  if (btn && typeof btn.focus === "function") btn.focus();
}

function demoAddressText(address) {
  var text = String(address || "");
  return text.indexOf("Demo") === 0 || text.indexOf("Built-in sample") === 0;
}

function analysisRunIsDemo() {
  try {
    var gr = window.StatisticoGlobalRange && typeof StatisticoGlobalRange.load === "function" && StatisticoGlobalRange.load();
    if (!gr) return false;
    return gr.mode === "demo" || demoAddressText(gr.address);
  } catch (e) {
    return false;
  }
}

function stampDemoRunMessage(message) {
  if (!analysisRunIsDemo()) return message;
  var text = typeof message === "string" ? message : JSON.stringify(message || {});
  try {
    var parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || parsed.demoRun === true) return text;
    parsed.demoRun = true;
    return JSON.stringify(parsed);
  } catch (e) {
    return text;
  }
}

function setDialogMethod(obj, key, fn) {
  if (!obj) return false;
  try {
    obj[key] = fn;
    if (obj[key] === fn) return true;
  } catch (e) {}
  try {
    Object.defineProperty(obj, key, { configurable: true, writable: true, value: fn });
    return obj[key] === fn;
  } catch (e2) {}
  return false;
}

function stampDialogDemoRun(dlg) {
  if (!dlg || typeof dlg.messageChild !== "function" || dlg.messageChild.__demoRunStamp) return;
  var send = dlg.messageChild.bind(dlg);
  function stamped(message) {
    return send(stampDemoRunMessage(message));
  }
  stamped.__demoRunStamp = true;
  setDialogMethod(dlg, "messageChild", stamped);
}

function installDemoRunStamp() {
  var ui = (typeof Office !== "undefined" && Office.context && Office.context.ui) ? Office.context.ui : null;
  if (!ui || typeof ui.displayDialogAsync !== "function" || ui.displayDialogAsync.__demoRunStamp) return;
  if (ui.__hubFamilyOrig) return;
  var orig = ui.displayDialogAsync.bind(ui);
  function wrapped(url, options, callback) {
    return orig(url, options, function (res) {
      try { stampDialogDemoRun(res && res.value); } catch (e) {}
      if (typeof callback === "function") callback(res);
    });
  }
  wrapped.__demoRunStamp = true;
  ui.displayDialogAsync = wrapped;
}

if (typeof Office !== "undefined" && typeof Office.onReady === "function") {
  Office.onReady(function () { installDemoRunStamp(); });
}
installDemoRunStamp();

function beginHubLaunchWatch(epoch, onFail) {
  installDemoRunStamp();
  var ui = (typeof Office !== "undefined" && Office.context && Office.context.ui) ? Office.context.ui : null;
  if (!ui || typeof ui.displayDialogAsync !== "function") return;
  if (ui.__hubFamilyOrig && ui.displayDialogAsync !== ui.__hubFamilyOrig) {
    ui.displayDialogAsync = ui.__hubFamilyOrig;
  }
  var orig = ui.displayDialogAsync;
  ui.__hubFamilyOrig = orig;
  var restored = false;
  function restore() {
    if (restored) return;
    restored = true;
    if (ui.displayDialogAsync === wrapped) ui.displayDialogAsync = orig;
    if (ui.__hubFamilyOrig === orig) ui.__hubFamilyOrig = null;
  }
  function wrapped(url, options, callback) {
    restore();
    return orig.call(ui, url, options, function (res) {
      try { stampDialogDemoRun(res && res.value); } catch (e) {}
      var current = hubLaunchStillCurrent(epoch);
      var failed = !!(res && Office.AsyncResultStatus && res.status === Office.AsyncResultStatus.Failed);
      if (!current) {
        if (res && res.value && typeof res.value.close === "function") {
          try { res.value.close(); } catch (e) {}
        }
        return;
      }
      if (typeof callback === "function") callback(res);
      if (failed && typeof onFail === "function") onFail(res);
    });
  }
  ui.displayDialogAsync = wrapped;
  setTimeout(restore, 8000);
}

function showFamilyLaunchError(moduleId, label) {
  HUB_FAMILY_ERROR = { moduleId: moduleId, label: label || moduleId };
  renderCategoryTiles("");
}

function launchHubFamilyModule(moduleId) {
  var catalog = collectFamilyCatalog();
  var row = catalog[moduleId];
  if (!row) {
    showFamilyLaunchError(moduleId, moduleId);
    return;
  }
  HUB_FAMILY_ERROR = null;
  var epoch = HUB_NAV_EPOCH;
  renderCategoryTiles("");
  beginHubLaunchWatch(epoch, function () {
    if (!hubLaunchStillCurrent(epoch)) return;
    showFamilyLaunchError(moduleId, row.label);
  });
  HUB_ACTIONS["family:" + moduleId] = row.module;
  try {
    runHubModuleAction("family:" + moduleId);
  } catch (err) {
    if (hubLaunchStillCurrent(epoch)) showFamilyLaunchError(moduleId, row.label);
  }
}

function retryHubFamilyModule(moduleId) {
  launchHubFamilyModule(moduleId);
}

function openHubPower() {
  launchHubFamilyModule("calc-power");
}

function restoreHubFamilyFromNavigation() {
  if (HUB_USE_LEGACY_STRUCTURE || !window.StatisticoHubFamily) return;
  var api = window.StatisticoHubFamily;
  var stored = null;
  var queryFamily = null;
  try {
    stored = sessionStorage.getItem(api.RETURN_FAMILY_KEY);
    if (stored) sessionStorage.removeItem(api.RETURN_FAMILY_KEY);
  } catch (e) {}
  try {
    queryFamily = new URLSearchParams(window.location.search || "").get("hubFamily");
  } catch (e2) {}
  var spec = api.getFamilySpec(queryFamily || stored);
  if (!spec || spec.direct) return;
  HUB_NAV_FAMILY = spec.id;
}

function renderCategoryTiles(query) {
  var holder = document.getElementById("categoryTiles");
  var noResults = document.getElementById("noResults");
  if (!holder) return;
  var range = document.getElementById("hubRangeSection");
  // Rescue the range node if a previous tools-tab render parked it inside
  // #categoryTiles — innerHTML replacement would otherwise delete it.
  if (range && holder.contains(range)) {
    if (!parkRangeInStickyChrome(range) && holder.parentElement) {
      holder.parentElement.insertBefore(range, holder);
    }
  }
  HUB_ACTIONS = {};
  if (!HUB_USE_LEGACY_STRUCTURE && window.StatisticoHubFamily) {
    renderFamilyNavigation();
    return;
  }
  document.documentElement.removeAttribute("data-hub-nav");
  var allSource = (HUB_CLUSTER_TILES[ACTIVE_CLUSTER] || []).filter(function (c) {
    return !c.hidden;
  });
  var source = allSource;
  var clusterMeta = HUB_CLUSTER_META[ACTIVE_CLUSTER] || HUB_CLUSTER_META.analytics;
  var clusterColor = clusterMeta.color || "#1f6fff";
  var clusterColorDark = clusterMeta.colorDark || clusterColor;
  var q = (query || "").trim().toLowerCase();
  var list = source.filter(function (c) {
    var mods = getCategoryModules(c);
    if (!q) return true;
    if (c.title.toLowerCase().indexOf(q) >= 0) return true;
    if ((c.subtitle || "").toLowerCase().indexOf(q) >= 0) return true;
    if ((c.section || "").toLowerCase().indexOf(q) >= 0) return true;
    var familyMeta = getClusterSectionMeta(ACTIVE_CLUSTER)[getClusterTileSectionId(ACTIVE_CLUSTER, c, allSource)];
    if (familyMeta && familyMeta.label.toLowerCase().indexOf(q) >= 0) return true;
    return mods.some(function (m) { return m.label.toLowerCase().indexOf(q) >= 0; });
  });
  var html = "";
  var sectionOrder = getClusterSectionOrder(ACTIVE_CLUSTER);
  sectionOrder.forEach(function (sectionId) {
    var familyTiles = list.filter(function (c) {
      return getClusterTileSectionId(ACTIVE_CLUSTER, c, allSource) === sectionId;
    });
    if (!familyTiles.length) return;
    if (ACTIVE_CLUSTER === "calculators") {
      familyTiles.sort(function (a, b) {
        return CALC_BUTTON_ORDER.indexOf(a.id) - CALC_BUTTON_ORDER.indexOf(b.id);
      });
    }
    var tilesHtml = '<div class="category-modules">' + familyTiles.map(function (c) {
      var tabStyle = c.tabStyle === "soft" ? "soft" : "pill";
      var scopePrefix = ACTIVE_CLUSTER + ":" + c.id;
      var mods = getCategoryModules(c);
      return mods.map(function (m) {
        return renderCategoryModuleBtn(m, tabStyle, scopePrefix, mods.length === 1);
      }).join("");
    }).join("") + "</div>";
    html += '<div class="calc-group">' + renderClusterSectionHeader(sectionId) + tilesHtml + "</div>";
  });
  if (ACTIVE_CLUSTER === "tools") {
    var standaloneTiles = list.filter(function (c) { return !!c.standalone; });
    if (standaloneTiles.length) {
      var standaloneHtml = standaloneTiles.map(function (c) {
        var tabStyle = c.tabStyle === "soft" ? "soft" : "pill";
        var scopePrefix = ACTIVE_CLUSTER + ":" + c.id;
        var mods = getCategoryModules(c);
        return mods.map(function (m) {
          return renderCategoryModuleBtn(m, tabStyle, scopePrefix, mods.length === 1);
        }).join("");
      }).join("");
      html += '<div class="hub-standalone-command"><div class="category-modules">' + standaloneHtml + "</div></div>";
    }
  }
  holder.innerHTML = html;
  holder.querySelectorAll(".hub-accordion-panel").forEach(function (panel) {
    applyHubAccordionOpenState(panel, panel.classList.contains("is-open"));
  });
  if (noResults) noResults.style.display = list.length ? "none" : "block";
  syncAnalyticsAllBar(q);
  placeHubRangeSection();
  bindCategoryInfoButtons(list);
}

function getToolsTileSectionId(tile, tiles) {
  var list = tiles || TOOLS_CATEGORY_TILES;
  if (tile && tile.sectionId) return tile.sectionId;
  var idx = list.indexOf(tile);
  for (var i = idx; i >= 0; i--) {
    if (list[i] && list[i].sectionId) return list[i].sectionId;
  }
  return "reporting";
}

function getCalcTileSectionId(tile, tiles) {
  var list = tiles || CALCULATOR_CATEGORY_TILES;
  if (tile && tile.sectionId) return tile.sectionId;
  var idx = list.indexOf(tile);
  for (var i = idx; i >= 0; i--) {
    if (list[i] && list[i].sectionId) return list[i].sectionId;
  }
  return "distributions";
}

function getAnalyticsTileSectionId(tile, tiles) {
  var list = tiles || HUB_CATEGORY_TILES;
  if (tile && tile.sectionId) return tile.sectionId;
  var idx = list.indexOf(tile);
  for (var i = idx; i >= 0; i--) {
    if (list[i] && list[i].sectionId) return list[i].sectionId;
  }
  return "explore";
}

function loadStoredAnalyticsSection() {
  try {
    var stored = window.localStorage && window.localStorage.getItem(ANALYTICS_SECTION_STORAGE_KEY);
    if (stored === "all" || ANALYTICS_SECTION_META[stored]) return stored;
  } catch (_e) {}
  return "all";
}

function persistAnalyticsSection(sectionId) {
  try {
    if (window.localStorage) {
      window.localStorage.setItem(ANALYTICS_SECTION_STORAGE_KEY, sectionId);
    }
  } catch (_e) {}
}

function getAvailableAnalyticsSections() {
  var tiles = (HUB_CLUSTER_TILES.analytics || HUB_CATEGORY_TILES || []).filter(function (c) {
    return !c.hidden;
  });
  var present = {};
  tiles.forEach(function (tile) {
    present[getAnalyticsTileSectionId(tile, tiles)] = true;
  });
  return ANALYTICS_FAMILY_ORDER.filter(function (id) { return present[id]; });
}

function isAnalyticsAllView() {
  return ACTIVE_CLUSTER === "analytics";
}

function getHubOpenSectionSet() {
  if (!HUB_OPEN_SECTIONS[ACTIVE_CLUSTER]) HUB_OPEN_SECTIONS[ACTIVE_CLUSTER] = {};
  return HUB_OPEN_SECTIONS[ACTIVE_CLUSTER];
}

function applyHubAccordionOpenState(panel, open) {
  if (!panel) return;
  if (open) panel.classList.add("is-open");
  else panel.classList.remove("is-open");
  panel.style.setProperty("height", "auto", "important");
  panel.style.setProperty("max-height", "none", "important");
  var head = panel.querySelector(".hub-accordion-head");
  if (head) head.setAttribute("aria-expanded", open ? "true" : "false");
  var body = panel.querySelector(".hub-accordion-body");
  if (!body) return;
  body.style.setProperty("display", open ? "flex" : "none", "important");
  if (open) {
    body.style.setProperty("flex-direction", "column", "important");
    body.style.setProperty("height", "auto", "important");
    body.style.setProperty("overflow", "visible", "important");
  }
}

function revealHubAccordionPanel(panel) {
  if (!panel) return;
  function run() {
    var scroller = document.getElementById("hubScrollBody");
    if (!scroller) {
      var node = panel.parentElement;
      while (node && node !== document.body) {
        var oy = window.getComputedStyle(node).overflowY;
        if ((oy === "auto" || oy === "scroll") && node.scrollHeight > node.clientHeight + 1) {
          scroller = node;
          break;
        }
        node = node.parentElement;
      }
    }
    if (!scroller) scroller = document.scrollingElement || document.documentElement;
    var pad = 12;
    var pRect = panel.getBoundingClientRect();
    var sRect = scroller.getBoundingClientRect ? scroller.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    var viewH = sRect.bottom - sRect.top;
    var delta = 0;
    if (pRect.height + pad * 2 >= viewH) {
      delta = pRect.top - sRect.top - pad;
    } else {
      if (pRect.bottom > sRect.bottom - pad) delta += pRect.bottom - (sRect.bottom - pad);
      if (pRect.top - delta < sRect.top + pad) delta -= (sRect.top + pad) - (pRect.top - delta);
    }
    if (Math.abs(delta) <= 1) return;
    if (typeof scroller.scrollBy === "function") {
      try { scroller.scrollBy({ top: delta, behavior: "smooth" }); return; } catch (_e) {}
    }
    scroller.scrollTop += delta;
  }
  if (window.requestAnimationFrame) {
    requestAnimationFrame(function () { requestAnimationFrame(run); });
  } else {
    setTimeout(run, 40);
  }
}

function toggleHubAccordion(sectionId) {
  if (!sectionId) return;
  var openSet = getHubOpenSectionSet();
  openSet[sectionId] = !openSet[sectionId];
  var panel = document.querySelector('.hub-accordion-panel[data-section="' + sectionId + '"]');
  if (!panel) return;
  var open = !!openSet[sectionId];
  applyHubAccordionOpenState(panel, open);
  if (open) revealHubAccordionPanel(panel);
  syncHubExpandAllButton();
  if (window.StatisticoTooltip && typeof window.StatisticoTooltip.hide === "function") {
    window.StatisticoTooltip.hide();
  }
}

function getHubVisibleSectionIds() {
  var allSource = (HUB_CLUSTER_TILES[ACTIVE_CLUSTER] || []).filter(function (c) {
    return !c.hidden;
  });
  var sectionOrder = getClusterSectionOrder(ACTIVE_CLUSTER);
  return sectionOrder.filter(function (sectionId) {
    return allSource.some(function (c) {
      return getClusterTileSectionId(ACTIVE_CLUSTER, c, allSource) === sectionId;
    });
  });
}

function areAllVisibleHubSectionsOpen() {
  var openSet = getHubOpenSectionSet();
  var ids = getHubVisibleSectionIds();
  if (!ids.length) return false;
  return ids.every(function (id) { return !!openSet[id]; });
}

function syncHubExpandAllButton() {}

function toggleHubExpandAll() {
  var expand = !areAllVisibleHubSectionsOpen();
  var openSet = getHubOpenSectionSet();
  getHubVisibleSectionIds().forEach(function (id) {
    openSet[id] = expand;
  });
  var input = document.getElementById("hubSearch");
  renderCategoryTiles(input ? input.value : "");
  if (window.StatisticoTooltip && typeof window.StatisticoTooltip.refresh === "function") {
    window.StatisticoTooltip.refresh();
  }
}

function hubAccordionIconHtml(meta) {
  if (meta.iconPair && meta.iconPair.length > 1) {
    return '<span class="hub-accordion-icon hub-accordion-icon--pair" aria-hidden="true">' +
      '<i class="fa-solid ' + escapeHtml(meta.iconPair[0]) + ' hub-office-excel"></i>' +
      '<i class="fa-solid ' + escapeHtml(meta.iconPair[1]) + ' hub-office-ppt"></i>' +
      '</span>';
  }
  return '<span class="hub-accordion-icon"><i class="fa-solid ' + escapeHtml(meta.icon) + '" aria-hidden="true"></i></span>';
}

function renderHubAccordionPanel(sectionId, tilesHtml, open) {
  var meta = getClusterSectionMeta(ACTIVE_CLUSTER)[sectionId];
  if (!meta) return tilesHtml || "";
  return (
    '<div class="hub-accordion-panel' + (open ? " is-open" : "") + '" data-section="' + escapeHtml(sectionId) + '"' +
    ' style="--section-color:' + escapeHtml(meta.color) + ';">' +
    '<button type="button" class="hub-accordion-head" aria-expanded="' + (open ? "true" : "false") + '"' +
    ' aria-label="' + escapeHtml(meta.label) + '"' +
    ' onclick="toggleHubAccordion(\'' + sectionId + '\')">' +
    hubAccordionIconHtml(meta) +
    '<span class="hub-accordion-copy">' +
    '<span class="hub-accordion-title">' + escapeHtml(meta.label) + "</span>" +
    (meta.subtitle ? '<span class="hub-accordion-desc">' + escapeHtml(meta.subtitle).replace(/\n/g, "<br>") + "</span>" : "") +
    "</span>" +
    '<i class="fa-solid fa-chevron-down hub-accordion-caret" aria-hidden="true"></i>' +
    "</button>" +
    '<div class="hub-accordion-body" style="display:' + (open ? "flex" : "none") + ' !important;flex-direction:column;">' + (tilesHtml || "") + "</div>" +
    "</div>"
  );
}

function syncAnalyticsAllBar(query) {
  var bar = document.getElementById("hubAnalyticsAllBar");
  var input = document.getElementById("hubSearch");
  if (!HUB_USE_LEGACY_STRUCTURE && window.StatisticoHubFamily) {
    if (bar) {
      bar.classList.remove("is-active");
      bar.hidden = true;
    }
    document.documentElement.setAttribute("data-hub-nav", "family");
    return;
  }
  if (bar) {
    bar.classList.add("is-active");
    bar.hidden = false;
  }
  if (input) {
    input.placeholder = ACTIVE_CLUSTER === "tools" ? "Search tools…"
      : ACTIVE_CLUSTER === "calculators" ? "Search calculators…"
      : "Search methods…";
    if (typeof query === "string") input.value = query;
  }
  syncHubExpandAllButton();
}

function renderClusterSectionHeader(sectionId) {
  var meta = getClusterSectionMeta(ACTIVE_CLUSTER)[sectionId];
  if (!meta) return "";
  return (
    '<div class="category-section-header" style="--section-color:' + escapeHtml(meta.color) + ';margin:0 0 6px;">' +
    '<div class="category-section-title">' + escapeHtml(meta.label) + "</div>" +
    "</div>"
  );
}

function renderCalcSectionHeader(sectionId, withDivider) {
  var meta = CALC_SECTION_META[sectionId];
  if (!meta) return "";
  return (
    '<div class="category-section-header' + (withDivider ? " with-divider" : "") + '"' +
    ' style="--section-color:' + escapeHtml(meta.color) + ';margin:0 0 6px;">' +
    '<div class="category-section-title">' + escapeHtml(meta.label) + "</div>" +
    "</div>"
  );
}

function renderAnalyticsSectionHeader(sectionId, withDivider) {
  var meta = ANALYTICS_SECTION_META[sectionId];
  if (!meta) return "";
  return (
    '<div class="category-section-header' + (withDivider ? " with-divider" : "") + '"' +
    ' style="--section-color:' + escapeHtml(meta.color) + ';">' +
    '<div class="category-section-title">' + escapeHtml(meta.label) + "</div>" +
    (meta.subtitle ? '<div class="category-section-subtitle">' + escapeHtml(meta.subtitle) + "</div>" : "") +
    "</div>"
  );
}

function renderToolsSectionHeader(sectionId, withDivider) {
  var meta = TOOLS_SECTION_META[sectionId];
  if (!meta) return "";
  return (
    '<div class="category-section-header' + (withDivider ? " with-divider" : "") + '"' +
    ' style="--section-color:' + escapeHtml(meta.color) + ';">' +
    '<div class="category-section-title">' + escapeHtml(meta.label) + "</div>" +
    (meta.subtitle ? '<div class="category-section-subtitle">' + escapeHtml(meta.subtitle) + "</div>" : "") +
    "</div>"
  );
}

function renderCategoryTileHtml(c, clusterColor, clusterColorDark) {
  var color = c.accent || clusterColor;
  var colorDark = c.accentDark || clusterColorDark;
  var icon = c.icon || "fa-table-cells-large";
  var iconContent = c.iconSvg
    ? c.iconSvg
    : '<i class="fa-solid ' + escapeHtml(icon) + '"></i>';
  return (
    '<div class="category-tile" data-tile-id="' + escapeHtml(c.id) + '" style="--cat-color:' + escapeHtml(color) + ";--cat-color-dark:" + escapeHtml(colorDark) + ';">' +
    '<div class="category-title-row">' +
    '<div class="category-icon">' + iconContent + '</div>' +
    '<div class="category-title">' + escapeHtml(c.title) + "</div>" +
    '<button type="button" class="category-info-btn" data-tile-info="' + escapeHtml(c.id) + '" title="About this module" aria-label="About ' + escapeHtml(c.title) + '">i</button>' +
    "</div>" +
    '<div class="category-subtitle">' + escapeHtml(c.subtitle) + "</div>" +
    renderCategoryGroups(c, ACTIVE_CLUSTER + ":" + c.id) +
    "</div>"
  );
}

function findHubCategoryTile(tileId) {
  var clusters = [PREPARE_CATEGORY_TILES, HUB_CATEGORY_TILES, CALCULATOR_CATEGORY_TILES, TOOLS_CATEGORY_TILES];
  for (var i = 0; i < clusters.length; i++) {
    var found = (clusters[i] || []).find(function (c) { return c.id === tileId; });
    if (found) return found;
  }
  return null;
}

function bindCategoryInfoButtons(list) {
  var holder = document.getElementById("categoryTiles");
  if (!holder) return;
  holder.querySelectorAll(".category-info-btn").forEach(function (btn) {
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      var tileId = btn.getAttribute("data-tile-info");
      var tile = (list || []).find(function (c) { return c.id === tileId; }) || findHubCategoryTile(tileId);
      if (!tile) return;
      showPopup({
        icon: tile.icon || "fa-circle-info",
        name: tile.title,
        desc: tile.desc || tile.subtitle || "",
        info: tile.info || []
      }, btn);
    });
  });
}

function withLicenseState(modules) {
  var list = modules || [];
  if (!HUB_LICENSE || !window.StatisticoHubEntitlement || typeof window.StatisticoHubEntitlement.planAllows !== "function") {
    return list;
  }
  return list.map(function (mod) {
    var copy = {};
    Object.keys(mod || {}).forEach(function (key) { copy[key] = mod[key]; });
    copy.locked = !window.StatisticoHubEntitlement.planAllows(HUB_LICENSE.plan, mod && mod.id);
    return copy;
  });
}

function getCategoryModules(category) {
  var raw = [];
  if (category && Array.isArray(category.modules)) raw = category.modules;
  else if (category && Array.isArray(category.subgroups)) {
    raw = category.subgroups.reduce(function (all, g) {
      return all.concat(Array.isArray(g.modules) ? g.modules : []);
    }, []);
  }
  return withLicenseState(raw);
}

function renderCategoryGroups(category, scopePrefix) {
  var tabStyle = category.tabStyle === "soft" ? "soft" : "pill";
  if (Array.isArray(category.subgroups) && category.subgroups.length) {
    return category.subgroups.map(function (g, idx) {
      var mods = withLicenseState(g.modules || []);
      return (
        '<div class="category-subgroup' + (idx > 0 ? " with-divider" : "") + '">' +
        '<div class="category-subgroup-label">' + escapeHtml(g.label || "") + "</div>" +
        '<div class="category-modules">' +
        (mods.map(function (m) { return renderCategoryModuleBtn(m, tabStyle, scopePrefix, mods.length === 1); }).join("")) +
        "</div></div>"
      );
    }).join("");
  }
  var mods = getCategoryModules(category);
  return '<div class="category-modules">' + mods.map(function (m) { return renderCategoryModuleBtn(m, tabStyle, scopePrefix, mods.length === 1); }).join("") + "</div>";
}

function renderCategoryModuleBtn(m, tabStyle, scopePrefix, fullWidth) {
  var tip = m.tip || m.label;
  var styleClass = tabStyle === "soft" ? " category-module-btn--soft" : "";
  if (m.comingSoon) styleClass += " category-module-btn--soon";
  if (m.locked) styleClass += " category-module-btn--locked";
  if (fullWidth) styleClass += " category-module-btn--full";
  var actionKey = (String(scopePrefix || "scope") + ":" + String(m.id || "item")).replace(/[^a-zA-Z0-9:_-]/g, "-");
  HUB_ACTIONS[actionKey] = m;
  var soonMark = m.comingSoon ? ' <span class="soon-badge">Soon</span>' : "";
  var lockMark = m.locked ? ' <span class="plan-badge">Professional</span>' : "";
  var chevron = m.locked ? "fa-lock" : "fa-chevron-right";
  var labelHtml = escapeHtml(m.label).replace(/EzPaste\u2122/g, 'EzPaste<sup class="hub-tm">™</sup>');
  return '<button class="category-module-btn' + styleClass + '" data-module-id="' + escapeHtml(m.id) + '" data-st-tip="' + escapeHtml(tip) + '" onclick="runHubModuleAction(\'' + escapeHtml(actionKey) + '\')"><span class="category-module-label">' + labelHtml + soonMark + lockMark + '</span><i class="fa-solid ' + chevron + ' category-module-chevron" aria-hidden="true"></i></button>';
}

var GROUP_COLORS = {
  descriptive: { color: "#f97316", bg: "rgba(249,115,22,.1)" },
  comparisons: { color: "#10b981", bg: "rgba(16,185,129,.1)" },
  multivariate: { color: "#8b5cf6", bg: "rgba(139,92,246,.1)" },
  reporting: { color: "#eab308", bg: "rgba(234,179,8,.1)" }
};

function makeCard(m) {
  const div = document.createElement("div");
  div.className = "module-card";
  div.setAttribute("data-module-id", m.id);
  div.onclick = function() { navigateToModule(m.id); };
  var gc = GROUP_COLORS[m.group] || GROUP_COLORS.descriptive;
  var iconBg = gc.bg;
  var iconColor = gc.color;
  var wrapSt = ' style="background:' + iconBg + ' !important"';
  var iSt = ' style="color:' + iconColor + ' !important"';
  div.innerHTML =
    '<div class="module-icon"' + wrapSt + ">" +
    '  <i class="fa-solid ' + m.icon + '"' + iSt + "></i>" +
    "</div>" +
    '<div class="module-name">' + escapeHtml(m.name) + "</div>" +
    '<button class="mod-info-btn" type="button" title="What\'s included">i</button>' +
    '<i class="fa-solid fa-chevron-right module-arrow"></i>';

  div.querySelector(".mod-info-btn").addEventListener("click", function(e) {
    e.stopPropagation();
    showPopup(m, this);
  });
  return div;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const popup = document.getElementById("infoPopup");
const popupScrim = document.getElementById("infoPopupScrim");
const popupClose = document.getElementById("popupClose");
const ptitle = document.getElementById("popupTitle");
const plist = document.getElementById("popupList");
let _activeBtn = null;
let _activePopupKey = null;

function popupKeyFor(btn) {
  if (!btn || !btn.getAttribute) return null;
  return btn.getAttribute("data-tile-info") || btn.getAttribute("data-module-id") || null;
}

function showPopup(m, btn) {
  var key = popupKeyFor(btn);
  var alreadyOpen = popup && popup.classList.contains("open");
  var sameTarget = (key && key === _activePopupKey) || (!key && _activeBtn === btn);
  if (alreadyOpen && sameTarget) {
    closePopup();
    return;
  }
  _activeBtn = btn;
  _activePopupKey = key;
  if (ptitle) {
    ptitle.innerHTML =
      '<i class="fa-solid ' + m.icon + '" style="color:var(--accent-1);font-size:11px;"></i> ' + escapeHtml(m.name);
  }
  const pdesc = document.getElementById("popupDesc");
  if (pdesc) pdesc.textContent = m.desc || "";
  if (plist) {
    plist.innerHTML = (m.info || []).map(function(b) { return "<li>" + escapeHtml(b) + "</li>"; }).join("");
  }
  if (popup && btn) {
    const r = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const W = 260;
    let left = r.right - W;
    if (left < 6) left = 6;
    if (left + W > vw - 6) left = vw - W - 6;
    popup.style.left = left + "px";
    popup.style.top = (r.bottom + 5) + "px";
    popup.classList.add("open");
    var popupH = popup.offsetHeight || 0;
    if (r.bottom + 5 + popupH > vh - 8) {
      var above = r.top - popupH - 5;
      popup.style.top = Math.max(8, above) + "px";
    }
    if (popupScrim) {
      popupScrim.classList.add("open");
      popupScrim.setAttribute("aria-hidden", "false");
    }
  }
}

function closePopup() {
  if (popup) popup.classList.remove("open");
  if (popupScrim) {
    popupScrim.classList.remove("open");
    popupScrim.setAttribute("aria-hidden", "true");
  }
  _activeBtn = null;
  _activePopupKey = null;
}

document.addEventListener("click", function(e) {
  if (!popup || !popup.classList.contains("open")) return;
  if (popup.contains(e.target)) return;
  if (e.target && e.target.closest && (
    e.target.closest(".category-info-btn") || e.target.closest(".mod-info-btn")
  )) return;
  closePopup();
});
if (popupScrim) {
  popupScrim.addEventListener("click", function () { closePopup(); });
}
if (popupClose) {
  popupClose.addEventListener("click", function (e) {
    e.preventDefault();
    e.stopPropagation();
    closePopup();
  });
}

function filterModules(q) {
  renderCategoryTiles(q || "");
  if (window.StatisticoTooltip && typeof window.StatisticoTooltip.refresh === "function") {
    window.StatisticoTooltip.refresh();
  }
}

function getHubScopeName() {
  try {
    var params = new URLSearchParams(window.location.search || "");
    var scope = (params.get("scope") || "").trim();
    return scope || null;
  } catch (e) {
    return null;
  }
}

function clusterHasEntitledModules(clusterId) {
  var catalog = (HUB_CLUSTER_TILES[clusterId] || []).filter(function (tile) { return !tile.hidden; });
  return catalog.some(function (tile) { return getCategoryModules(tile).length > 0; });
}

function syncEntitledClusterVisibility() {
  if (!HUB_LICENSE) return;
  var visibleIds = [];
  document.querySelectorAll(".hub-nav-tab[data-cluster]").forEach(function (btn) {
    var clusterId = btn.getAttribute("data-cluster");
    var visible = clusterHasEntitledModules(clusterId);
    if (visible) visibleIds.push(clusterId);
    var wrap = btn.closest ? btn.closest(".hub-nav-tools-wrap") : null;
    if (wrap) wrap.style.display = visible ? "" : "none";
    else btn.style.display = visible ? "" : "none";
  });
  if (visibleIds.length) HUB_VISIBLE_CLUSTERS = visibleIds;
  if (visibleIds.length && visibleIds.indexOf(ACTIVE_CLUSTER) < 0) {
    ACTIVE_CLUSTER = visibleIds[0];
  }
}

function installResolvedLicense(resolved, channel) {
  HUB_LICENSE = {
    plan: resolved.plan,
    source: resolved.source,
    email: resolved.email || "",
    expiresAt: resolved.expiresAt || null,
    expiredFrom: resolved.expiredFrom || null,
    channel: channel.channel,
    scope: channel.scope,
    procedureAdvisor: channel.procedureAdvisor !== false,
    licenseApi: channel.licenseApi || "",
    defaultPlan: channel.defaultPlan || "FREE"
  };
  if (window.StatisticoHubEntitlement && typeof window.StatisticoHubEntitlement.setCurrent === "function") {
    window.StatisticoHubEntitlement.setCurrent(HUB_LICENSE);
  }
  syncEntitledClusterVisibility();
  var available = getAvailableAnalyticsSections();
  if (ACTIVE_ANALYTICS_SECTION !== "all" && available.indexOf(ACTIVE_ANALYTICS_SECTION) < 0) {
    ACTIVE_ANALYTICS_SECTION = "all";
  }
  syncHubLicenseBanner();
  return HUB_LICENSE;
}

function applyHubScopeConfig(scopeCfg) {
  /* AppSource is the Early Access campaign. The scope unlocks the full
     product. It does not ask for an email or replace the catalog. */
  var api = window.StatisticoHubEntitlement;
  var channel = api && typeof api.readChannel === "function" ? api.readChannel(scopeCfg || {}) : null;
  if (!channel) {
    channel = {
      scope: getHubScopeName() || "appsource-v1",
      channel: "appsource",
      defaultPlan: "EARLY_ACCESS",
      procedureAdvisor: true,
      licenseApi: ""
    };
  }
  channel.defaultPlan = "EARLY_ACCESS";
  return Promise.resolve(installResolvedLicense({
    plan: "EARLY_ACCESS",
    source: "campaign",
    email: "",
    expiresAt: null,
    expiredFrom: null
  }, channel));
}

function loadHubScopeConfigIfAny() {
  var scopeName = getHubScopeName();
  if (!scopeName) return Promise.resolve();
  var scopeUrl = new URL("hub-scopes/" + encodeURIComponent(scopeName) + ".json", window.location.href);
  scopeUrl.searchParams.set("v", String(Date.now()));
  return fetch(scopeUrl.toString(), { cache: "no-store" })
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (cfg) {
      return applyHubScopeConfig(cfg || {});
    })
    .catch(function (err) {
      console.warn("Hub scope load failed:", err);
      return applyHubScopeConfig({
        scope: scopeName,
        channel: "appsource",
        defaultPlan: "FREE",
        procedureAdvisor: true
      });
    });
}

function syncClusterHeader() {
  var meta = HUB_CLUSTER_META[ACTIVE_CLUSTER] || HUB_CLUSTER_META.analytics;
  var tabAccent = ACTIVE_CLUSTER === "tools" ? "#e6c56a"
    : ACTIVE_CLUSTER === "calculators" ? "#7dd3fc"
    : "#c4b5fd";
  document.documentElement.setAttribute("data-hub-cluster", ACTIVE_CLUSTER);
  var lead = document.getElementById("hubClusterLead");
  if (lead) {
    var showLead = ACTIVE_CLUSTER === "calculators" && !!meta.tagline;
    lead.textContent = showLead ? meta.tagline : "";
    lead.classList.toggle("is-visible", showLead);
  }
  document.documentElement.style.setProperty("--hub-tab-accent", tabAccent);
  document.documentElement.style.setProperty("--hub-brand-color", meta.colorDark || meta.color || "#f97316");
  document.documentElement.style.setProperty("--hub-brand-from", meta.brandFrom || meta.color || "#f97316");
  document.documentElement.style.setProperty("--hub-brand-to", meta.brandTo || meta.colorDark || meta.color || "#ea580c");
  document.querySelectorAll(".hub-nav-tab[data-cluster]").forEach(function (btn) {
    var active = btn.getAttribute("data-cluster") === ACTIVE_CLUSTER;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
    if (active) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });
  var range = document.getElementById("hubRangeSection");
  var advisor = document.getElementById("advisorStrip");
  var showRange = HUB_RANGE_VISIBLE_CLUSTERS.indexOf(ACTIVE_CLUSTER) >= 0;
  if (ACTIVE_CLUSTER === "tools" && showRange) {
    showRange = ACTIVE_TOOLS_SECTION === "all" || TOOLS_RANGE_SECTIONS.indexOf(ACTIVE_TOOLS_SECTION) >= 0;
  }
  var showAdvisor = HUB_ADVISOR_VISIBLE_CLUSTERS.indexOf(ACTIVE_CLUSTER) >= 0;
  if (HUB_LICENSE && HUB_LICENSE.procedureAdvisor === false) showAdvisor = false;
  if (!HUB_USE_LEGACY_STRUCTURE && window.StatisticoHubFamily) {
    document.documentElement.setAttribute("data-hub-nav", "family");
    showRange = false;
    showAdvisor = false;
  }
  if (range) range.style.display = showRange ? "" : "none";
  if (advisor) advisor.style.display = showAdvisor ? "" : "none";
  syncHubToolsMenuSelection();
  syncHubAnalyticsMenuSelection();
  syncAnalyticsAllBar();
  // Range placement is handled by renderCategoryTiles (called via filterModules
  // after every cluster switch) so the node isn't parked against stale tiles.
}

function isHubToolsMenuOpen() {
  var menu = document.getElementById("hubToolsMenu");
  return !!(menu && menu.classList.contains("open"));
}

function openHubToolsMenu() {
  var menu = document.getElementById("hubToolsMenu");
  var btn = document.querySelector('.hub-nav-tab[data-cluster="tools"]');
  if (!menu) return;
  menu.classList.add("open");
  menu.setAttribute("aria-hidden", "false");
  if (btn) {
    btn.setAttribute("aria-expanded", "true");
    btn.classList.add("menu-open");
  }
  syncHubToolsMenuSelection();
}

function closeHubToolsMenu() {
  var menu = document.getElementById("hubToolsMenu");
  var btn = document.querySelector('.hub-nav-tab[data-cluster="tools"]');
  if (!menu) return;
  menu.classList.remove("open");
  menu.setAttribute("aria-hidden", "true");
  if (btn) {
    btn.setAttribute("aria-expanded", "false");
    btn.classList.remove("menu-open");
  }
}

function syncHubToolsMenuSelection() {
  var menu = document.getElementById("hubToolsMenu");
  if (!menu) return;
  menu.querySelectorAll("[data-tools-section]").forEach(function (item) {
    var on = item.getAttribute("data-tools-section") === ACTIVE_TOOLS_SECTION;
    item.classList.toggle("active", on);
    if (on) item.setAttribute("aria-current", "true");
    else item.removeAttribute("aria-current");
  });
}

function toggleHubToolsMenu(ev) {
  if (ev) {
    ev.preventDefault();
    ev.stopPropagation();
  }
  closeHubAnalyticsMenu();
  var wasOpen = isHubToolsMenuOpen();
  if (ACTIVE_CLUSTER !== "tools") {
    setHubCluster("tools");
    openHubToolsMenu();
    return;
  }
  if (wasOpen) closeHubToolsMenu();
  else openHubToolsMenu();
}

function setHubToolsSection(sectionId) {
  if (sectionId !== "all" && !TOOLS_SECTION_META[sectionId]) return;
  ACTIVE_TOOLS_SECTION = sectionId;
  ACTIVE_CLUSTER = "tools";
  closeHubToolsMenu();
  closeHubAnalyticsMenu();
  syncClusterHeader();
  closePopup();
  filterModules("");
}

function isHubAnalyticsMenuOpen() {
  var menu = document.getElementById("hubAnalyticsMenu");
  return !!(menu && menu.classList.contains("open"));
}

function openHubAnalyticsMenu() {
  var menu = document.getElementById("hubAnalyticsMenu");
  var btn = document.querySelector('.hub-nav-tab[data-cluster="analytics"]');
  if (!menu) return;
  menu.classList.add("open");
  menu.setAttribute("aria-hidden", "false");
  if (btn) {
    btn.setAttribute("aria-expanded", "true");
    btn.classList.add("menu-open");
  }
  syncHubAnalyticsMenuSelection();
}

function closeHubAnalyticsMenu() {
  var menu = document.getElementById("hubAnalyticsMenu");
  var btn = document.querySelector('.hub-nav-tab[data-cluster="analytics"]');
  if (!menu) return;
  menu.classList.remove("open");
  menu.setAttribute("aria-hidden", "true");
  if (btn) {
    btn.setAttribute("aria-expanded", "false");
    btn.classList.remove("menu-open");
  }
}

function syncHubAnalyticsMenuSelection() {
  var menu = document.getElementById("hubAnalyticsMenu");
  if (!menu) return;
  var available = getAvailableAnalyticsSections();
  menu.querySelectorAll("[data-analytics-section]").forEach(function (item) {
    var id = item.getAttribute("data-analytics-section");
    var on = id === ACTIVE_ANALYTICS_SECTION;
    item.classList.toggle("active", on);
    if (on) item.setAttribute("aria-current", "true");
    else item.removeAttribute("aria-current");
    if (id === "all") {
      item.style.display = "";
      return;
    }
    item.style.display = available.indexOf(id) >= 0 ? "" : "none";
  });
}

function toggleHubAnalyticsMenu(ev) {
  if (ev) {
    ev.preventDefault();
    ev.stopPropagation();
  }
  closeHubToolsMenu();
  var wasOpen = isHubAnalyticsMenuOpen();
  if (ACTIVE_CLUSTER !== "analytics") {
    setHubCluster("analytics");
    openHubAnalyticsMenu();
    return;
  }
  if (wasOpen) closeHubAnalyticsMenu();
  else openHubAnalyticsMenu();
}

function setHubAnalyticsSection(sectionId) {
  if (sectionId !== "all" && !ANALYTICS_SECTION_META[sectionId]) return;
  ACTIVE_ANALYTICS_SECTION = sectionId;
  ACTIVE_CLUSTER = "analytics";
  persistAnalyticsSection(sectionId);
  closeHubAnalyticsMenu();
  closeHubToolsMenu();
  syncClusterHeader();
  closePopup();
  filterModules("");
}

function setHubCluster(clusterId) {
  if (!HUB_CLUSTER_TILES[clusterId]) return;
  ACTIVE_CLUSTER = clusterId;
  if (clusterId !== "tools") closeHubToolsMenu();
  if (clusterId !== "analytics") closeHubAnalyticsMenu();
  syncClusterHeader();
  closePopup();
  filterModules("");
}

function openExternalDialogUrl(url, options) {
  if (!url) return;
  var dialogUrl = String(url);
  dialogUrl += (dialogUrl.indexOf("?") >= 0 ? "&" : "?") + "fromHub=1&cb=" + Date.now();
  var opts = options || DIALOG_SIZES.RESULTS;
  if (!Office || !Office.context || !Office.context.ui || typeof Office.context.ui.displayDialogAsync !== "function") {
    window.open(dialogUrl, "_blank");
    return;
  }
  Office.context.ui.displayDialogAsync(dialogUrl, opts, function (res) {
    if (res.status === Office.AsyncResultStatus.Failed) {
      console.error("Failed to open external dialog:", res.error && res.error.message);
    }
  });
}

function openInUserBrowser(url) {
  if (!url) return;
  var ui = Office && Office.context && Office.context.ui;
  if (ui && typeof ui.openBrowserWindow === "function") {
    ui.openBrowserWindow(url);
    return;
  }
  if (ui && typeof ui.openBrowserWindowAsync === "function") {
    ui.openBrowserWindowAsync(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

function denyUnentitledModule(moduleId) {
  if (!HUB_LICENSE) return false;
  var api = window.StatisticoHubEntitlement;
  if (api && typeof api.planAllows === "function" && api.planAllows(HUB_LICENSE.plan, moduleId)) return false;
  showHubEarlyAccess();
  return true;
}

function runHubModuleAction(actionKey) {
  dismissHubButtonTooltips();
  var module = HUB_ACTIONS[actionKey];
  if (!module) return;
  if (denyUnentitledModule(module.id)) return;
  if (module.comingSoon) {
    window.alert((module.label || "This module") + " is coming soon.");
    return;
  }
  if (module.browserUrl) {
    dismissAllHubDialogs();
    openInUserBrowser(module.browserUrl);
    return;
  }
  if (module.dialogPath) {
    dismissAllHubDialogs();
    openExternalDialogUrl(getDialogsBaseUrl() + module.dialogPath, module.dialogOptions || DIALOG_SIZES.RESULTS);
    return;
  }
  if (module.dialogUrl) {
    dismissAllHubDialogs();
    openExternalDialogUrl(module.dialogUrl, module.dialogOptions);
    return;
  }
  navigateToModule(module.id);
}

function dismissHubButtonTooltips() {
  if (window.StatisticoHubFamily && typeof window.StatisticoHubFamily.dismissLaunchTooltips === "function") {
    window.StatisticoHubFamily.dismissLaunchTooltips(document);
  } else if (document.documentElement) {
    document.documentElement.classList.add("hub-tips-dismissed");
  }
  if (typeof restoreHubFamilyRoster === "function") restoreHubFamilyRoster();
}

function releaseHubButtonTooltips() {
  if (window.StatisticoHubFamily && typeof window.StatisticoHubFamily.releaseLaunchTooltips === "function") {
    window.StatisticoHubFamily.releaseLaunchTooltips(document);
  }
}

function getDialogsBaseUrl() {
  var href = window.location.href;
  if (href.includes("/taskpane/")) return href.split("/taskpane/")[0] + "/dialogs/views/";
  return window.location.origin + "/dialogs/views/";
}

function getGlobalRangePayload() {
  try {
    if (!window.StatisticoGlobalRange || typeof StatisticoGlobalRange.load !== "function") return null;
    var gr = StatisticoGlobalRange.load();
    if (!gr || !gr.values || !Array.isArray(gr.values) || gr.values.length < 2) return null;
    return gr;
  } catch (e) {
    return null;
  }
}

function rememberAnalysisSample(sample) {
  window.__hubAnalysisSample = sample || null;
  try {
    if (!sample) sessionStorage.removeItem("statisticoAnalysisSample");
    else sessionStorage.setItem("statisticoAnalysisSample", JSON.stringify(sample));
  } catch (e) {}
}

function sampleFromMessage(msg) {
  if (!msg || typeof msg !== "object") return null;
  var bodies = [msg.sample, msg.payload, msg.data, msg.spec];
  var i;
  for (i = 0; i < bodies.length; i++) {
    var body = bodies[i];
    if (!body || typeof body !== "object") continue;
    if (body.mode === "sample" && body.n) return body;
    if (body.sample && body.sample.mode === "sample") return body.sample;
    if (body.spec && body.spec.sample && body.spec.sample.mode === "sample") return body.spec.sample;
  }
  return null;
}

function rangeForNewAnalysis() {
  if (window.StatisticoGlobalRange && typeof StatisticoGlobalRange.endRun === "function") {
    StatisticoGlobalRange.endRun();
  }
  rememberAnalysisSample(null);
  return getGlobalRangePayload() || { values: [], address: "", mode: "used" };
}

var hubModuleRangeReady = Promise.resolve(null);
var hubPreserveInputRange = false;
var hubInputRangeError = "";
var hubActiveRangeDialog = null;
var hubNamedRangeCache = [];
var hubNamedRangeRefresh = null;

function refreshNamedRangeCache() {
  var list = window.hubListNamedRanges;
  if (typeof list !== "function") {
    hubNamedRangeRefresh = Promise.resolve(hubNamedRangeCache);
    return hubNamedRangeRefresh;
  }
  hubNamedRangeRefresh = Promise.resolve(list()).then(function (names) {
    hubNamedRangeCache = names || [];
    return hubNamedRangeCache;
  }, function () { return hubNamedRangeCache; });
  return hubNamedRangeRefresh;
}

function beginModuleInputRange(fallback) {
  var base = fallback || { values: [], address: "", mode: "used" };
  var capture = window.hubCaptureRange;
  if (typeof capture !== "function") return Promise.resolve(base);
  return Promise.resolve(capture("used")).then(function (result) {
    if (result && result.values && result.values.length >= 2 && !result.emptySheet) {
      return { values: result.values, address: result.address || "", mode: "used" };
    }
    if (result && result.error) hubInputRangeError = result.error;
    return base;
  }, function () { return base; });
}

function armModuleInputRange() {
  if (hubPreserveInputRange) {
    hubPreserveInputRange = false;
    var kept = getGlobalRangePayload() || rangeForNewAnalysis();
    hubModuleRangeReady = Promise.resolve(kept);
    return hubModuleRangeReady;
  }
  refreshNamedRangeCache();
  hubModuleRangeReady = beginModuleInputRange(rangeForNewAnalysis());
  return hubModuleRangeReady;
}

function afterModuleInputRange(fn) {
  return hubModuleRangeReady.then(function (range) {
    var result = fn(range);
    flushInputRangeError(hubActiveRangeDialog);
    return result;
  }, function () {
    var result = fn(null);
    flushInputRangeError(hubActiveRangeDialog);
    return result;
  });
}

function flushInputRangeError(dlg) {
  if (!hubInputRangeError || !dlg) return;
  var message = hubInputRangeError;
  hubInputRangeError = "";
  setTimeout(function () { replyInputRange(dlg, "", message); }, 400);
}

function inputRangeAction(msg) {
  if (!msg || typeof msg !== "object") return null;
  if (msg.action === "useUsed") return { mode: "used" };
  if (msg.action === "pickRange") return { mode: "prompt" };
  if (msg.action === "useSelection") return { mode: "selection" };
  if (msg.action === "useNamed") return { mode: "named", name: msg.name || "" };
  if (msg.action === "setInputRange") return { mode: msg.mode || "used", name: msg.name || "" };
  if (msg.action === "listNamedRanges") return { mode: "list" };
  return null;
}

function replyInputRange(dlg, type, message) {
  if (!dlg) return;
  var payloads = [{ type: "INPUT_RANGE_ERROR", message: message || "" }];
  if (type && type !== "INPUT_RANGE_ERROR") payloads.push({ type: type, message: message || "" });
  payloads.forEach(function (payload) {
    try { dlg.messageChild(JSON.stringify(payload)); } catch (e) {}
  });
}

function rememberRangeDialog(dlg) {
  hubActiveRangeDialog = dlg || null;
  return dlg;
}

function noteRangeWait(text) {
  var el = document.getElementById("hubRangeBadgeText");
  if (el && text) el.textContent = text;
}

function whenDialogClosed(dlg, fn) {
  var ran = false;
  function go() {
    if (ran) return;
    ran = true;
    setTimeout(fn, 80);
  }
  if (!dlg || typeof dlg.close !== "function") {
    go();
    return;
  }
  try {
    dlg.addEventHandler(Office.EventType.DialogEventReceived, function (arg) {
      var code = arg && (arg.error != null ? arg.error : arg.errorCode);
      if (code != null && Number(code) !== 12006) return;
      go();
    });
  } catch (e) {}
  hubActiveRangeDialog = null;
  try { dlg.close(); } catch (e2) { go(); return; }
  setTimeout(go, 2000);
}

function withTimeout(promise, ms, fallback) {
  return new Promise(function (resolve) {
    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      resolve(fallback);
    }, ms);
    Promise.resolve(promise).then(function (value) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(value);
    }, function (err) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve({ error: (err && err.message) || "Could not read that range." });
    });
  });
}

function reopenAfterRangeRead(reopen) {
  hubPreserveInputRange = true;
  setTimeout(function () {
    try { reopen(); } catch (e) {}
  }, 200);
}

function handleInputRangeMessage(msg, dlg, onRange, errorType, reopen) {
  var action = inputRangeAction(msg);
  if (!action) return false;
  if (action.mode === "list") {
    var names = hubNamedRangeCache || [];
    try { if (dlg) dlg.messageChild(JSON.stringify({ type: "NAMED_RANGES", names: names })); } catch (e) {}
    if (hubNamedRangeRefresh) {
      hubNamedRangeRefresh.then(function (fresh) {
        try { if (dlg) dlg.messageChild(JSON.stringify({ type: "NAMED_RANGES", names: fresh || [] })); } catch (e2) {}
      });
    }
    return true;
  }
  var capture = window.hubCaptureRange;
  if (typeof capture !== "function") {
    if (dlg) replyInputRange(dlg, errorType, "Range changes are unavailable.");
    return true;
  }
  function deliverOpen(result) {
    if (!result || !result.values || result.values.length < 2) {
      replyInputRange(dlg, errorType, (result && result.error) || "Could not read that range. Select a header row plus data.");
      return;
    }
    if (typeof onRange === "function") onRange({ values: result.values, address: result.address || "", mode: action.mode });
    try {
      if (dlg) dlg.messageChild(JSON.stringify({ type: "INPUT_RANGE_READY", address: result.address || "", mode: action.mode }));
    } catch (e3) {}
    if (typeof window.__hubRefreshOpenDialog === "function") window.__hubRefreshOpenDialog();
  }
  // Named range, used range, and the current selection are read while the form stays open.
  if (action.mode !== "prompt" && dlg) {
    noteRangeWait(action.mode === "named" && action.name ? ("Reading named range " + action.name + "…") : "Reading the worksheet range…");
    withTimeout(
      capture(action.mode, "Select the data range (header row + data).", action.name),
      12000,
      { error: "Could not read that range. Try again." }
    ).then(deliverOpen, function (err) {
      replyInputRange(dlg, errorType, (err && err.message) || "Could not read that range.");
    });
    return true;
  }
  if (typeof reopen !== "function") {
    Promise.resolve(capture(action.mode, "Select the data range (header row + data).", action.name)).then(deliverOpen, function (err) {
      replyInputRange(dlg, errorType, (err && err.message) || "Could not read that range.");
    });
    return true;
  }
  // The Excel range prompt cannot appear while this form is open.
  noteRangeWait("Select a range in Excel…");
  whenDialogClosed(dlg, function () {
    withTimeout(
      capture(action.mode, "Select the data range (header row + data).", action.name),
      120000,
      { error: "Could not read that range. Open the module and try again." }
    ).then(function (result) {
      var failed = !result || !result.values || result.values.length < 2;
      var message = failed ? ((result && result.error) || "Could not read that range. Select a header row plus data.") : "";
      if (failed && /cancel/i.test(message)) message = "";
      hubInputRangeError = message;
      if (!failed && typeof onRange === "function") onRange({ values: result.values, address: result.address || "", mode: action.mode });
      reopenAfterRangeRead(reopen);
    });
  });
  return true;
}

function adoptAnalysisScope(gr, msg) {
  var demo = msg && msg.demo;
  if (demo && Array.isArray(demo.headers) && Array.isArray(demo.rows) && demo.rows.length) {
    var demoValues = [demo.headers].concat(demo.rows);
    if (window.StatisticoGlobalRange && typeof StatisticoGlobalRange.beginRun === "function") {
      StatisticoGlobalRange.beginRun(demoValues, demo.address || "Demo data", "demo", null);
    }
    gr = { values: demoValues, address: demo.address || "Demo data", mode: "demo" };
  }
  var sample = sampleFromMessage(msg);
  if (!sample || !gr || !gr.values || !window.StatisticoGlobalRange || typeof StatisticoGlobalRange.drawSample !== "function") {
    rememberAnalysisSample(null);
    return gr;
  }
  var values = StatisticoGlobalRange.drawSample(gr.values, sample.n, sample.seed);
  var info = {
    mode: "sample",
    method: "random-without-replacement",
    n: Math.max(0, values.length - 1),
    sampledRows: Math.max(0, values.length - 1),
    seed: sample.seed,
    sourceRows: sample.sourceRows || Math.max(0, gr.values.length - 1)
  };
  StatisticoGlobalRange.beginRun(values, gr.address, gr.mode, info);
  rememberAnalysisSample(info);
  return { values: values, address: gr.address || "", mode: gr.mode || "used", sample: info };
}

function setSelectedModuleCard(moduleId, active) {
  document.querySelectorAll('[data-module-id="' + moduleId + '"]').forEach(function (el) {
    el.classList.toggle("selected", !!active);
  });
}

function finishHubUnivariateFlow() {
  hubUnivariateFlowActive = false;
  if (!hubConfigDialog && !(window.HubResultsBridge && HubResultsBridge.hasActive())) {
    setSelectedModuleCard(hubUnivariateModuleId, false);
    hubUnivariateModuleId = "univariate";
    hubUnivariateStartView = null;
  }
}

function finishHubRegressionFlow() {
  hubRegressionFlowActive = false;
  hubRegressionHandoff = false;
  hubRegressionModelSpec = null;
  hubRegressionDataPayload = null;
  if (!hubRegressionConfigDialog && !hubRegressionResultsDialog) setSelectedModuleCard("regression", false);
}

function finishHubAnovaFlow() {
  hubAnovaFlowActive = false;
  if (!hubAnovaDialog && !(window.HubResultsBridge && HubResultsBridge.hasActive())) {
    setSelectedModuleCard("anova", false);
  }
}

function finishHubIndependentFlow() {
  hubIndependentFlowActive = false;
  if (!hubIndependentDialog && !(window.HubResultsBridge && HubResultsBridge.hasActive())) {
    setSelectedModuleCard("independent", false);
  }
}

function finishHubCorrelationFlow() {
  hubCorrelationFlowActive = false;
  if (!hubCorrelationDialog && !hubCorrelationResultsDialog) setSelectedModuleCard("correlations", false);
}

function buildHubCorrelationMatrixData(runData, gr) {
  var data = runData || {};
  var dataValues = (data.data && data.data.values) || (gr && gr.values) || [];
  if (!dataValues || dataValues.length < 2) return null;
  var headers = dataValues[0] || [];
  var rows = dataValues.slice(1);
  var dataObjects = rows.map(function (row) {
    var obj = {};
    headers.forEach(function (header, idx) { obj[header] = row[idx]; });
    return obj;
  });
  var selectedVars = data.variables || headers;
  return {
    data: dataObjects,
    headers: selectedVars,
    selectedVariables: selectedVars,
    method: data.method || "pearson",
    address: (data.data && data.data.address) || (gr && gr.address) || "",
    sourceHeaders: headers,
    sourceRowsAll: rows,
    sourceRows: rows,
    sampleInfo: data.sample || null
  };
}

function retainHubCorrelationSnapshot(matrixData) {
  if (!matrixData || !matrixData.sourceRowsAll && !(matrixData.sourceRows && matrixData.sourceRows.length)) {
    hubCorrelationSnapshot = null;
    hubCorrelationMatrixData = matrixData || null;
    return null;
  }
  var rows = matrixData.sourceRowsAll || matrixData.sourceRows || [];
  var sameRows = hubCorrelationSnapshot && hubCorrelationSnapshot.rows === rows;
  hubCorrelationSnapshot = {
    id: sameRows ? hubCorrelationSnapshot.id : ("corr-" + Date.now().toString(36)),
    address: matrixData.address || "",
    columnNames: (matrixData.sourceHeaders || matrixData.headers || []).slice(),
    analysisColumns: (matrixData.selectedVariables || matrixData.headers || []).slice(),
    method: matrixData.method || "pearson",
    filter: matrixData.rowFilterActive ? { active: true } : null,
    rows: rows,
    sampleInfo: matrixData.sampleInfo || null,
    retainedAt: Date.now()
  };
  hubCorrelationMatrixData = matrixData;
  hubCorrelationMatrixData.analysisId = hubCorrelationSnapshot.id;
  return hubCorrelationSnapshot;
}

function releaseHubCorrelationSnapshot() {
  hubCorrelationSnapshot = null;
  hubCorrelationMatrixData = null;
}

function hubToNumber(value) {
  if (typeof value === "number" && isFinite(value)) return value;
  if (value == null || value === "") return null;
  var n = parseFloat(value);
  return isFinite(n) ? n : null;
}

function hubNormalTwoTail(z) {
  var abs = Math.abs(z);
  var t = 1 / (1 + 0.2316419 * abs);
  var d = 0.3989422804014327 * Math.exp(-0.5 * abs * abs);
  var p = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return Math.max(0, Math.min(1, 2 * p));
}

function hubPearson(xs, ys) {
  var n = Math.min(xs.length, ys.length);
  if (n < 3) return { r: null, p: null, n: n };
  var mx = 0, my = 0, i;
  for (i = 0; i < n; i++) { mx += xs[i]; my += ys[i]; }
  mx /= n; my /= n;
  var num = 0, dx2 = 0, dy2 = 0;
  for (i = 0; i < n; i++) {
    var dx = xs[i] - mx, dy = ys[i] - my;
    num += dx * dy; dx2 += dx * dx; dy2 += dy * dy;
  }
  if (!dx2 || !dy2) return { r: null, p: null, n: n };
  var r = num / Math.sqrt(dx2 * dy2);
  var df = n - 2;
  var t = Math.abs(r) * Math.sqrt(df / Math.max(1e-15, 1 - r * r));
  return { r: r, p: hubNormalTwoTail(t), n: n };
}

function hubRanks(values) {
  var order = values.map(function (val, idx) { return { val: val, idx: idx }; });
  order.sort(function (a, b) { return a.val - b.val; });
  var ranks = new Array(values.length);
  for (var i = 0; i < order.length; i++) {
    var j = i;
    while (j < order.length - 1 && order[j].val === order[j + 1].val) j++;
    var avg = (i + j + 2) / 2;
    for (var k = i; k <= j; k++) ranks[order[k].idx] = avg;
    i = j;
  }
  return ranks;
}

function hubCorrelate(xs, ys, method) {
  if (String(method || "").toLowerCase() === "spearman") {
    return hubPearson(hubRanks(xs), hubRanks(ys));
  }
  return hubPearson(xs, ys);
}

function hubPairColumns(rows, indexes, colA, colB) {
  var xs = [], ys = [];
  for (var i = 0; i < indexes.length; i++) {
    var row = rows[indexes[i]];
    var a = hubToNumber(row[colA]);
    var b = hubToNumber(row[colB]);
    if (a != null && b != null) { xs.push(a); ys.push(b); }
  }
  return { xs: xs, ys: ys };
}

function hubLevelKey(value) {
  return value == null || value === "" ? "(blank)" : String(value);
}

function hubColumnMeta(snapshot) {
  var analysis = {};
  (snapshot.analysisColumns || []).forEach(function (name) { analysis[name] = true; });
  return snapshot.columnNames.map(function (name, idx) {
    var counts = {};
    var missing = 0;
    for (var r = 0; r < snapshot.rows.length; r++) {
      var value = snapshot.rows[r][idx];
      if (value == null || value === "") missing++;
      var key = hubLevelKey(value);
      counts[key] = (counts[key] || 0) + 1;
    }
    var levels = Object.keys(counts).map(function (level) { return { level: level, n: counts[level] }; });
    levels.sort(function (a, b) {
      return String(a.level).localeCompare(String(b.level), undefined, { numeric: true });
    });
    return {
      name: name,
      analysis: !!analysis[name],
      missing: missing,
      levelCount: levels.length,
      groupable: levels.length >= 2 && levels.length <= 40,
      levels: levels.length <= 40 ? levels : []
    };
  });
}

function sendCorrelationChild(message) {
  if (!hubCorrelationResultsDialog) return;
  try {
    hubCorrelationResultsDialog.messageChild(JSON.stringify(message));
  } catch (e) {
    console.warn("Correlation dialog message failed", e);
  }
}

function sendCorrelationSnapshotMeta() {
  var snap = hubCorrelationSnapshot;
  if (!snap || !snap.rows || !snap.rows.length) {
    sendCorrelationChild({ type: "CORRELATION_SNAPSHOT_META", ok: false });
    return;
  }
  sendCorrelationChild({
    type: "CORRELATION_SNAPSHOT_META",
    ok: true,
    analysisId: snap.id,
    address: snap.address,
    method: snap.method,
    rowCount: snap.rows.length,
    retainedAt: snap.retainedAt,
    analysisColumns: snap.analysisColumns,
    columns: hubColumnMeta(snap),
    sourceRows: snap.rows,
    sample: snap.sampleInfo || null
  });
}

function computeGroupedCorrelations(msg) {
  var snap = hubCorrelationSnapshot;
  if (!snap || !snap.rows || !msg || (msg.analysisId && msg.analysisId !== snap.id)) {
    return { type: "GROUPED_CORRELATION_RESULTS", ok: false };
  }
  var groupName = msg.groupVariable;
  var groupIdx = snap.columnNames.indexOf(groupName);
  if (groupIdx < 0) return { type: "GROUPED_CORRELATION_RESULTS", ok: false, error: "missing-group" };
  var included = Array.isArray(msg.includedLevels) && msg.includedLevels.length
    ? msg.includedLevels.map(String)
    : null;
  var buckets = {};
  var allIndexes = [];
  for (var r = 0; r < snap.rows.length; r++) {
    var level = hubLevelKey(snap.rows[r][groupIdx]);
    if (included && included.indexOf(level) === -1) continue;
    allIndexes.push(r);
    if (!buckets[level]) buckets[level] = [];
    buckets[level].push(r);
  }
  var groups = Object.keys(buckets).map(function (level) {
    return { group: level, n: buckets[level].length };
  }).sort(function (a, b) {
    return String(a.group).localeCompare(String(b.group), undefined, { numeric: true });
  });
  var cols = snap.analysisColumns.filter(function (name) { return snap.columnNames.indexOf(name) >= 0; });
  var method = msg.method || snap.method || "pearson";
  var pairs = [];
  for (var i = 0; i < cols.length; i++) {
    for (var j = i + 1; j < cols.length; j++) {
      var ia = snap.columnNames.indexOf(cols[i]);
      var ib = snap.columnNames.indexOf(cols[j]);
      var overallVals = hubPairColumns(snap.rows, allIndexes, ia, ib);
      var overall = hubCorrelate(overallVals.xs, overallVals.ys, method);
      var groupResults = groups.map(function (g) {
        var vals = hubPairColumns(snap.rows, buckets[g.group], ia, ib);
        var result = hubCorrelate(vals.xs, vals.ys, method);
        return { group: g.group, r: result.r, p: result.p, n: result.n };
      });
      pairs.push({
        pair: cols[i] + "–" + cols[j],
        varA: cols[i],
        varB: cols[j],
        overall: overall,
        groupResults: groupResults
      });
    }
  }
  return {
    type: "GROUPED_CORRELATION_RESULTS",
    ok: true,
    analysisId: snap.id,
    method: method,
    groupVariable: groupName,
    rowCount: allIndexes.length,
    groups: groups,
    pairs: pairs
  };
}

function samplePointIndexes(count, limit, seed) {
  var n = count;
  var take = Math.min(limit, n);
  var randState = seed >>> 0;
  function nextRand() {
    randState = (randState + 0x6D2B79F5) | 0;
    var t = Math.imul(randState ^ (randState >>> 15), 1 | randState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  var order = new Array(n);
  for (var i = 0; i < n; i++) order[i] = i;
  for (var k = 0; k < take; k++) {
    var j = k + Math.floor(nextRand() * (n - k));
    var swap = order[k];
    order[k] = order[j];
    order[j] = swap;
  }
  return order.slice(0, take);
}

function computeGroupedScatterSample(msg) {
  var snap = hubCorrelationSnapshot;
  if (!snap || !snap.rows || !msg || (msg.analysisId && msg.analysisId !== snap.id)) {
    return { type: "GROUPED_SCATTER_SAMPLE", ok: false };
  }
  var groupIdx = snap.columnNames.indexOf(msg.groupVariable);
  var colA = snap.columnNames.indexOf(msg.varA);
  var colB = snap.columnNames.indexOf(msg.varB);
  if (groupIdx < 0 || colA < 0 || colB < 0) return { type: "GROUPED_SCATTER_SAMPLE", ok: false };
  var limit = Math.max(200, Math.min(2000, msg.limit || 2000));
  var included = Array.isArray(msg.includedLevels) && msg.includedLevels.length ? msg.includedLevels.map(String) : null;
  var buckets = { __all: [] };
  for (var r = 0; r < snap.rows.length; r++) {
    var row = snap.rows[r];
    var a = hubToNumber(row[colA]);
    var b = hubToNumber(row[colB]);
    if (a == null || b == null) continue;
    var level = hubLevelKey(row[groupIdx]);
    if (included && included.indexOf(level) === -1) continue;
    buckets.__all.push([a, b]);
    if (!buckets[level]) buckets[level] = [];
    buckets[level].push([a, b]);
  }
  function take(points, salt) {
    var idx = samplePointIndexes(points.length, limit, (msg.seed >>> 0) ^ salt);
    var out = new Array(idx.length);
    for (var i = 0; i < idx.length; i++) out[i] = points[idx[i]];
    return { shown: out.length, total: points.length, points: out };
  }
  var seed = 20260927;
  var text = String(snap.id) + "|" + msg.varA + "|" + msg.varB;
  for (var c = 0; c < text.length; c++) seed = Math.imul(seed ^ text.charCodeAt(c), 16777619);
  msg.seed = seed >>> 0;
  var groups = Object.keys(buckets).filter(function (key) { return key !== "__all"; }).sort(function (a, b) {
    return String(a).localeCompare(String(b), undefined, { numeric: true });
  }).map(function (level, index) {
    var sample = take(buckets[level], index + 1);
    return { group: level, n: sample.total, shown: sample.shown, points: sample.points };
  });
  var overall = take(buckets.__all, 0);
  return {
    type: "GROUPED_SCATTER_SAMPLE",
    ok: true,
    analysisId: snap.id,
    varA: msg.varA,
    varB: msg.varB,
    seed: msg.seed,
    overall: overall,
    groups: groups
  };
}

function sendHubCorrelationResultsData() {
  if (!hubCorrelationResultsDialog || !hubCorrelationMatrixData) return;
  var m = hubCorrelationMatrixData;
  var snap = hubCorrelationSnapshot;
  hubCorrelationResultsDialog.messageChild(JSON.stringify({
    type: "CORRELATION_DATA",
    payload: {
      analysisId: snap && snap.id,
      data: m.data,
      headers: m.headers,
      selectedVariables: m.selectedVariables,
      method: m.method,
      address: m.address,
      sourceHeaders: m.sourceHeaders,
      sourceRowsAll: m.sourceRowsAll,
      sourceRows: m.sourceRows,
      sampleInfo: (snap && snap.sampleInfo) || m.sampleInfo || null
    }
  }));
}

function openHubCorrelationResultsAt(dialogUrl) {
  Office.context.ui.displayDialogAsync(
    dialogUrl,
    DIALOG_SIZES.RESULTS_CORRELATION,
    function (res) {
      if (res.status === Office.AsyncResultStatus.Failed) {
        console.error("Could not open correlation results:", res.error && res.error.message);
        finishHubCorrelationFlow();
        return;
      }
      var dialog = res.value;
      hubCorrelationResultsDialog = dialog;
      if (window.HubResultsBridge) HubResultsBridge.registerDialog(dialog);
      var onClosed = function () {
        hubCorrelationResultsDialog = null;
        if (hubPendingCorrelationViewUrl && hubCorrelationMatrixData) {
          var next = hubPendingCorrelationViewUrl;
          hubPendingCorrelationViewUrl = null;
          setTimeout(function () { openHubCorrelationResultsAt(next); }, 120);
          return;
        }
        releaseHubCorrelationSnapshot();
        finishHubCorrelationFlow();
      };
      if (window.StatisticoDialogHost) {
        StatisticoDialogHost.onUserClosed(dialog, onClosed);
      }
      dialog.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
        try {
          var msg = JSON.parse(arg.message || "{}");
          if (msg.action === "ready") sendHubCorrelationResultsData();
          else if (msg.action === "requestCorrelationSnapshotMeta") sendCorrelationSnapshotMeta();
          else if (msg.action === "requestGroupedCorrelations") sendCorrelationChild(computeGroupedCorrelations(msg));
          else if (msg.action === "requestGroupedScatterSample") sendCorrelationChild(computeGroupedScatterSample(msg));
          else if (msg.action === "switchView" && msg.view) {
            queueHubCorrelationViewSwitch(msg.view);
          } else if (msg.action === "close" || msg.action === "closeDialog") {
            if (window.StatisticoDialogHost) {
              StatisticoDialogHost.closeFromMessage(dialog, onClosed);
            } else {
              dialog.close();
              onClosed();
            }
          }
        } catch (e) {}
      });
      if (!window.StatisticoDialogHost) {
        dialog.addEventHandler(Office.EventType.DialogEventReceived, onClosed);
      }
      setTimeout(sendHubCorrelationResultsData, 1100);
    }
  );
}

function queueHubCorrelationViewSwitch(viewPath) {
  hubPendingCorrelationViewUrl = getDialogsBaseUrl() + viewPath;
  if (hubCorrelationResultsDialog) {
    try { hubCorrelationResultsDialog.close(); } catch (e) {}
    return;
  }
  if (hubPendingCorrelationViewUrl && hubCorrelationMatrixData) {
    var target = hubPendingCorrelationViewUrl;
    hubPendingCorrelationViewUrl = null;
    openHubCorrelationResultsAt(target);
  }
}

function openCorrelationResultsFromHub(runData) {
  var gr = getGlobalRangePayload();
  var matrixData = buildHubCorrelationMatrixData(runData, gr);
  if (!matrixData) {
    finishHubCorrelationFlow();
    return;
  }
  retainHubCorrelationSnapshot(matrixData);
  try { sessionStorage.setItem("correlationAnalysisId", hubCorrelationSnapshot ? hubCorrelationSnapshot.id : ""); } catch (e) {}
  openHubCorrelationResultsAt(getDialogsBaseUrl() + "correlations/correlation-matrix-v2.html?v=" + Date.now());
}

function sendUnivariateDialogData() {
  afterModuleInputRange(function () {
    var gr = getGlobalRangePayload();
    if (!hubConfigDialog || !gr) return;
    var headers = gr.values[0] || [];
    var rows = gr.values.slice(1);
    hubConfigDialog.messageChild(JSON.stringify({
      type: "UNIVARIATE_DATA",
      payload: { headers: headers, rows: rows, address: gr.address || "", savedSpec: null }
    }));
  });
}

function openUnivariateConfigFromHub(moduleId, startView) {
  armModuleInputRange();
  var gr = rangeForNewAnalysis();
  hubUnivariateModuleId = moduleId || "univariate";
  hubUnivariateStartView = startView || null;
  hubUnivariateFlowActive = true;
  setSelectedModuleCard(hubUnivariateModuleId, true);
  Office.context.ui.displayDialogAsync(
    getDialogsBaseUrl() + "univariate/univariate-input.html?v=" + Date.now(),
    DIALOG_SIZES.REGRESSION_BUILDER,
    function (asyncResult) {
      if (asyncResult.status === Office.AsyncResultStatus.Failed) {
        console.error("Failed to open univariate config dialog:", asyncResult.error && asyncResult.error.message);
        finishHubUnivariateFlow();
        return;
      }
      hubConfigDialog = rememberRangeDialog(asyncResult.value);
      setTimeout(sendUnivariateDialogData, 550);
      hubConfigDialog.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
        try {
          var message = JSON.parse(arg.message || "{}");
          if (handleInputRangeMessage(message, hubConfigDialog, null, "", function () {
            openUnivariateConfigFromHub(moduleId, startView);
          })) return;
          if (message.action === "ready" || message.action === "requestData") {
            sendUnivariateDialogData();
          } else if (message.action === "univariateResults" && message.data) {
            var liveRange = getGlobalRangePayload();
            if (liveRange) gr = liveRange;
            if (message.demo && Array.isArray(message.demo.headers) && Array.isArray(message.demo.rows) && message.demo.rows.length) {
              gr = adoptAnalysisScope(gr, message);
              message.data.sourceHeaders = message.demo.headers.slice();
              message.data.sourceRows = message.demo.rows.map(function (row) { return row.slice(); });
            }
            var runSpec = Object.assign({}, message.spec || {});
            if (hubUnivariateStartView) runSpec.startView = hubUnivariateStartView;
            var uniData = message.data;
            if (uniData.sample && uniData.sample.mode === "sample" && Array.isArray(uniData.sourceRows) && uniData.sourceRows.length && window.StatisticoGlobalRange) {
              StatisticoGlobalRange.beginRun([uniData.sourceHeaders || []].concat(uniData.sourceRows), gr.address, gr.mode, uniData.sample);
              rememberAnalysisSample(uniData.sample);
            } else if (uniData.sample && uniData.sample.mode === "sample") {
              var uniScoped = adoptAnalysisScope(gr, { sample: uniData.sample });
              uniData.sourceHeaders = uniScoped.values[0] || uniData.sourceHeaders;
              uniData.sourceRows = uniScoped.values.slice(1);
            } else if (gr && gr.values && (!uniData.sourceRows || !uniData.sourceRows.length)) {
              uniData.sourceHeaders = uniData.sourceHeaders || gr.values[0] || [];
              uniData.sourceRows = gr.values.slice(1);
              rememberAnalysisSample(null);
            }
            window.__hubUnivariateLive = { data: uniData, spec: runSpec };
            try {
              sessionStorage.setItem("univariateHubRunData", JSON.stringify({
                data: uniData,
                spec: runSpec
              }));
              sessionStorage.setItem("univariateModelSpec", JSON.stringify(runSpec));
            } catch (e) {}
            try { hubConfigDialog.close(); } catch (e2) {}
            hubConfigDialog = null;
            if (window.HubResultsBridge) HubResultsBridge.open(hubUnivariateModuleId, 500);
          } else if (message.action === "close") {
            try { hubConfigDialog.close(); } catch (e) {}
            hubConfigDialog = null;
            finishHubUnivariateFlow();
          }
        } catch (e) {}
      });
      hubConfigDialog.addEventHandler(Office.EventType.DialogEventReceived, function () {
        hubConfigDialog = null;
        if (!window.HubResultsBridge || !HubResultsBridge.hasActive()) finishHubUnivariateFlow();
      });
    }
  );
  return true;
}

function sendRegressionBuilderDataFromHub() {
  afterModuleInputRange(function () {
    if (!hubRegressionConfigDialog) return;
    var gr = getGlobalRangePayload();
    if (gr && gr.values && gr.values.length >= 2) {
      hubRegressionDataPayload = {
        headers: gr.values[0] || [],
        rows: gr.values.slice(1),
        address: gr.address || "",
        savedModelSpec: null
      };
    }
    if (!hubRegressionDataPayload) return;
    hubRegressionConfigDialog.messageChild(JSON.stringify({
      type: "REGRESSION_DATA",
      payload: hubRegressionDataPayload
    }));
  });
}

function rebuildHubRegressionDataPayload() {
  if (hubRegressionDataPayload && hubRegressionDataPayload.rows && hubRegressionDataPayload.rows.length) return true;
  try {
    var gr = (typeof getGlobalRangePayload === "function" && getGlobalRangePayload()) || null;
    if (!gr || !gr.values || gr.values.length < 2) return false;
    hubRegressionDataPayload = {
      headers: gr.values[0] || [],
      rows: gr.values.slice(1),
      address: gr.address || "",
      sample: (hubRegressionDataPayload && hubRegressionDataPayload.sample) || (hubRegressionModelSpec && hubRegressionModelSpec.sample) || null,
      savedModelSpec: null
    };
    return !!(hubRegressionDataPayload.rows && hubRegressionDataPayload.rows.length);
  } catch (e) {
    return false;
  }
}

function sendRegressionResultsDataFromHub() {
  if (!hubRegressionResultsDialog) return;
  if (!rebuildHubRegressionDataPayload()) return;
  try {
    hubRegressionResultsDialog.messageChild(JSON.stringify({
      type: "REGRESSION_RESULTS",
      payload: {
        headers: hubRegressionDataPayload.headers || [],
        rows: hubRegressionDataPayload.rows || [],
        address: hubRegressionDataPayload.address || "",
        modelSpec: hubRegressionModelSpec || {},
        sample: (hubRegressionDataPayload && hubRegressionDataPayload.sample) || (hubRegressionModelSpec && hubRegressionModelSpec.sample) || null
      }
    }));
  } catch (e) {
    console.error("Could not send regression results:", e);
  }
}

function scheduleRegressionResultsSendsFromHub() {
  [600, 1200, 2000, 4000, 7000].forEach(function (delayMs) {
    setTimeout(sendRegressionResultsDataFromHub, delayMs);
  });
}

function openRegressionResultsFromHub() {
  Office.context.ui.displayDialogAsync(
    getDialogsBaseUrl() + "regression/regression-coefficients.html?cb=" + Date.now(),
    DIALOG_SIZES.RESULTS,
    function (res) {
      if (res.status === Office.AsyncResultStatus.Failed) {
        console.error("Could not open regression results:", res.error && res.error.message);
        finishHubRegressionFlow();
        return;
      }
      hubRegressionResultsDialog = res.value;
      hubRegressionResultsDialog.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
        try {
          var msg = JSON.parse(arg.message || "{}");
          if (msg.action === "ready" || msg.action === "requestData") sendRegressionResultsDataFromHub();
          else if (window.UniExcelHost && UniExcelHost.handle(msg, hubRegressionResultsDialog)) return;
          else if (msg.action === "close") {
            hubRegressionResultsDialog.close();
            hubRegressionResultsDialog = null;
            finishHubRegressionFlow();
          }
        } catch (e) {}
      });
      hubRegressionResultsDialog.addEventHandler(Office.EventType.DialogEventReceived, function () {
        hubRegressionResultsDialog = null;
        finishHubRegressionFlow();
      });
      scheduleRegressionResultsSendsFromHub();
    }
  );
}

function openRegressionConfigFromHub() {
  armModuleInputRange();
  var gr = rangeForNewAnalysis();
  hubRegressionDataPayload = {
    headers: gr.values[0] || [],
    rows: gr.values.slice(1),
    address: gr.address || "",
    savedModelSpec: null
  };
  hubRegressionFlowActive = true;
  setSelectedModuleCard("regression", true);
  Office.context.ui.displayDialogAsync(
    getDialogsBaseUrl() + "regression/regression-input.html?v=" + Date.now(),
    DIALOG_SIZES.REGRESSION_BUILDER,
    function (res) {
      if (res.status === Office.AsyncResultStatus.Failed) {
        console.error("Could not open regression config:", res.error && res.error.message);
        finishHubRegressionFlow();
        return;
      }
      hubRegressionConfigDialog = rememberRangeDialog(res.value);
      setTimeout(sendRegressionBuilderDataFromHub, 600);
      setTimeout(sendRegressionBuilderDataFromHub, 1200);
      setTimeout(sendRegressionBuilderDataFromHub, 2000);
      hubRegressionConfigDialog.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
        try {
          var msg = JSON.parse(arg.message || "{}");
          if (handleInputRangeMessage(msg, hubRegressionConfigDialog, null, "", function () {
            openRegressionConfigFromHub();
          })) return;
          if (msg.action === "ready" || msg.action === "requestData") {
            sendRegressionBuilderDataFromHub();
          } else if (msg.action === "regressionModel") {
            var liveRegression = getGlobalRangePayload();
            if (liveRegression) gr = liveRegression;
            hubRegressionModelSpec = msg.payload || msg.data || {};
            var regScoped = adoptAnalysisScope(gr, msg);
            hubRegressionDataPayload = {
              headers: regScoped.values[0] || [],
              rows: regScoped.values.slice(1),
              address: regScoped.address || "",
              sample: regScoped.sample || null,
              savedModelSpec: null
            };
            hubRegressionHandoff = true;
            hubRegressionConfigDialog.close();
            hubRegressionConfigDialog = null;
            setTimeout(openRegressionResultsFromHub, 500);
          } else if (msg.action === "close") {
            hubRegressionConfigDialog.close();
            hubRegressionConfigDialog = null;
            finishHubRegressionFlow();
          }
        } catch (e) {}
      });
      hubRegressionConfigDialog.addEventHandler(Office.EventType.DialogEventReceived, function () {
        hubRegressionConfigDialog = null;
        if (hubRegressionHandoff) {
          hubRegressionHandoff = false;
          return;
        }
        // Keep the model payload while the results dialog is opening.
        if (hubRegressionFlowActive && hubRegressionModelSpec) return;
        if (!hubRegressionResultsDialog) finishHubRegressionFlow();
      });
    }
  );
  return true;
}

function openAnovaConfigFromHub() {
  armModuleInputRange();
  try { window.__statisticoAnovaRun = null; } catch (e) {}
  var gr = rangeForNewAnalysis();
  hubAnovaFlowActive = true;
  setSelectedModuleCard("anova", true);
  Office.context.ui.displayDialogAsync(
    getDialogsBaseUrl() + "anova/anova-input.html?v=" + Date.now(),
    DIALOG_SIZES.REGRESSION_BUILDER,
    function (res) {
      if (res.status === Office.AsyncResultStatus.Failed) {
        finishHubAnovaFlow();
        return;
      }
      hubAnovaDialog = rememberRangeDialog(res.value);
      var sendAnovaData = function () {
        afterModuleInputRange(function () {
          var live = getGlobalRangePayload();
          if (live) gr = live;
          if (!hubAnovaDialog || !gr) return;
          hubAnovaDialog.messageChild(JSON.stringify({
            type: "ANOVA_DATA",
            payload: {
              headers: gr.values[0] || [],
              rows: gr.values.slice(1),
              address: gr.address || "",
              savedModelSpec: null
            }
          }));
        });
      };
      setTimeout(sendAnovaData, 550);
      hubAnovaDialog.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
        try {
          var msg = JSON.parse(arg.message || "{}");
          if (handleInputRangeMessage(msg, hubAnovaDialog, null, "", function () { openAnovaConfigFromHub(); })) return;
          if (msg.action === "ready" || msg.action === "requestData") {
            sendAnovaData();
          } else if (msg.action === "anovaModel") {
            var liveAnova = getGlobalRangePayload();
            if (liveAnova) gr = liveAnova;
            gr = adoptAnalysisScope(gr, msg);
            try {
              window.__statisticoAnovaRun = gr && gr.values && gr.values.length >= 2
                ? { values: gr.values, address: gr.address || "", mode: gr.mode || "used" }
                : null;
            } catch (e) {}
            try { sessionStorage.setItem("anovaModelSpec", JSON.stringify(msg.data || msg.payload || {})); } catch (e) {}
            try { hubAnovaDialog.close(); } catch (e) {}
            hubAnovaDialog = null;
            if (window.HubResultsBridge) HubResultsBridge.open("anova", 500);
          } else if (msg.action === "close") {
            try { hubAnovaDialog.close(); } catch (e) {}
            hubAnovaDialog = null;
            finishHubAnovaFlow();
          }
        } catch (e) {}
      });
      hubAnovaDialog.addEventHandler(Office.EventType.DialogEventReceived, function () {
        hubAnovaDialog = null;
        if (!window.HubResultsBridge || !HubResultsBridge.hasActive()) finishHubAnovaFlow();
      });
    }
  );
  return true;
}

function openIndependentConfigFromHub() {
  armModuleInputRange();
  var gr = rangeForNewAnalysis();
  hubIndependentFlowActive = true;
  setSelectedModuleCard("independent", true);
  Office.context.ui.displayDialogAsync(
    getDialogsBaseUrl() + "independent/independent-input.html?v=" + Date.now(),
    DIALOG_SIZES.REGRESSION_BUILDER,
    function (res) {
      if (res.status === Office.AsyncResultStatus.Failed) {
        finishHubIndependentFlow();
        return;
      }
      hubIndependentDialog = rememberRangeDialog(res.value);
      var sendIndependentData = function () {
        afterModuleInputRange(function () {
          var live = getGlobalRangePayload();
          if (live) gr = live;
          if (!hubIndependentDialog || !gr) return;
          hubIndependentDialog.messageChild(JSON.stringify({
            type: "INDEPENDENT_DATA",
            payload: {
              headers: gr.values[0] || [],
              rows: gr.values.slice(1),
              address: gr.address || "",
              savedModelSpec: null
            }
          }));
        });
      };
      setTimeout(sendIndependentData, 550);
      hubIndependentDialog.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
        try {
          var msg = JSON.parse(arg.message || "{}");
          if (handleInputRangeMessage(msg, hubIndependentDialog, null, "", function () { openIndependentConfigFromHub(); })) return;
          if (msg.action === "ready" || msg.action === "requestData") {
            sendIndependentData();
          } else if (msg.action === "independentModel") {
            var liveIndependent = getGlobalRangePayload();
            if (liveIndependent) gr = liveIndependent;
            gr = adoptAnalysisScope(gr, msg);
            try { sessionStorage.setItem("independentModelSpec", JSON.stringify(msg.data || msg.payload || {})); } catch (e) {}
            try { hubIndependentDialog.close(); } catch (e) {}
            hubIndependentDialog = null;
            if (window.HubResultsBridge) HubResultsBridge.open("independent", 500);
          } else if (msg.action === "close") {
            try { hubIndependentDialog.close(); } catch (e) {}
            hubIndependentDialog = null;
            finishHubIndependentFlow();
          }
        } catch (e) {}
      });
      hubIndependentDialog.addEventHandler(Office.EventType.DialogEventReceived, function () {
        hubIndependentDialog = null;
        if (!window.HubResultsBridge || !HubResultsBridge.hasActive()) finishHubIndependentFlow();
      });
    }
  );
  return true;
}

function openTaylorConfigFromHub() {
  armModuleInputRange();
  var gr = rangeForNewAnalysis();
  setSelectedModuleCard("taylor", true);
  Office.context.ui.displayDialogAsync(
    getDialogsBaseUrl() + "taylor/taylor-input.html?v=" + Date.now(),
    DIALOG_SIZES.REGRESSION_BUILDER,
    function (res) {
      if (res.status === Office.AsyncResultStatus.Failed) {
        setSelectedModuleCard("taylor", false);
        return;
      }
      var dlg = rememberRangeDialog(res.value);
      var sendTaylorData = function () {
        afterModuleInputRange(function () {
          var live = getGlobalRangePayload();
          if (live) gr = live;
          if (!dlg || !gr) return;
          dlg.messageChild(JSON.stringify({
            type: "TAYLOR_DATA",
            payload: { values: gr.values, address: gr.address || "" }
          }));
        });
      };
      setTimeout(sendTaylorData, 550);
      dlg.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
        try {
          var msg = JSON.parse(arg.message || "{}");
          if (handleInputRangeMessage(msg, dlg, null, "", function () { openTaylorConfigFromHub(); })) return;
          if (msg.action === "ready" || msg.action === "requestData") {
            sendTaylorData();
          } else if (msg.action === "runAnalysis") {
            var liveTaylor = getGlobalRangePayload();
            if (liveTaylor) gr = liveTaylor;
            gr = adoptAnalysisScope(gr, msg);
            try { sessionStorage.setItem("taylorRun", JSON.stringify(msg.data || {})); } catch (e) {}
            try { dlg.close(); } catch (e2) {}
            dlg = null;
            if (window.HubResultsBridge) HubResultsBridge.open("taylor", 500);
            else setSelectedModuleCard("taylor", false);
          } else if (msg.action === "close") {
            try { dlg.close(); } catch (e3) {}
            dlg = null;
            setSelectedModuleCard("taylor", false);
          }
        } catch (e4) {}
      });
      dlg.addEventHandler(Office.EventType.DialogEventReceived, function () {
        dlg = null;
      });
    }
  );
  return true;
}

function openCorrelationConfigFromHub() {
  armModuleInputRange();
  var gr = rangeForNewAnalysis();
  hubCorrelationFlowActive = true;
  setSelectedModuleCard("correlations", true);
  Office.context.ui.displayDialogAsync(
    getDialogsBaseUrl() + "correlations/correlation-config.html?v=" + Date.now(),
    DIALOG_SIZES.REGRESSION_BUILDER,
    function (res) {
      if (res.status === Office.AsyncResultStatus.Failed) {
        finishHubCorrelationFlow();
        return;
      }
      hubCorrelationDialog = rememberRangeDialog(res.value);
      var sendCorrelationData = function () {
        afterModuleInputRange(function () {
          var live = getGlobalRangePayload();
          if (live) gr = live;
          if (!hubCorrelationDialog || !gr) return;
          hubCorrelationDialog.messageChild(JSON.stringify({
            type: "CORRELATION_DATA",
            payload: { values: gr.values, address: gr.address || "" }
          }));
        });
      };
      setTimeout(sendCorrelationData, 550);
      hubCorrelationDialog.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
        try {
          var msg = JSON.parse(arg.message || "{}");
          if (handleInputRangeMessage(msg, hubCorrelationDialog, null, "", function () { openCorrelationConfigFromHub(); })) return;
          if (msg.action === "ready" || msg.action === "requestData") {
            sendCorrelationData();
          } else if (msg.action === "runAnalysis") {
            var liveCorrelation = getGlobalRangePayload();
            if (liveCorrelation) gr = liveCorrelation;
            gr = adoptAnalysisScope(gr, msg);
            hubPendingCorrelationRunData = msg.data || {};
            rememberAnalysisSample(hubPendingCorrelationRunData.sample || null);
            try { hubCorrelationDialog.close(); } catch (e) {}
            hubCorrelationDialog = null;
            setTimeout(function () {
              if (hubPendingCorrelationRunData && !hubCorrelationResultsDialog) {
                var pending = hubPendingCorrelationRunData;
                hubPendingCorrelationRunData = null;
                openCorrelationResultsFromHub(pending);
              }
            }, 500);
          } else if (msg.action === "close") {
            try { hubCorrelationDialog.close(); } catch (e) {}
            hubCorrelationDialog = null;
            finishHubCorrelationFlow();
          }
        } catch (e) {}
      });
      hubCorrelationDialog.addEventHandler(Office.EventType.DialogEventReceived, function () {
        hubCorrelationDialog = null;
        if (hubPendingCorrelationRunData && !hubCorrelationResultsDialog) {
          var pending = hubPendingCorrelationRunData;
          hubPendingCorrelationRunData = null;
          setTimeout(function () { openCorrelationResultsFromHub(pending); }, 120);
          return;
        }
        if (!hubCorrelationResultsDialog) finishHubCorrelationFlow();
      });
    }
  );
  return true;
}

/* ═══════════════════════════════════════════════════════════════════════════
   PARETO 20/80 — flow
   ═══════════════════════════════════════════════════════════════════════════ */
function finishHubParetoFlow() {
  hubParetoFlowActive = false;
  hubParetoConfigDialog = null;
  hubParetoResultsDialog = null;
  setSelectedModuleCard("pareto2080", false);
}

function openParetoFromHub() {
  return openBuilderDialogFromHub({
    moduleId: "pareto2080",
    dialogPath: "pareto/pareto-input.html",
    dialogOptions: DIALOG_SIZES.REGRESSION_BUILDER,
    dataType: "PARETO_DATA",
    payloadBuilder: function (gr) {
      // Always open the builder fresh.
      return {
        headers: gr.values[0] || [],
        rows: gr.values.slice(1),
        address: gr.address || "",
        savedModelSpec: null
      };
    },
    modelActions: ["paretoModel"],
    onModel: function (msg) {
      sessionStorage.setItem("paretoModelSpec", JSON.stringify(msg.payload || msg.data || {}));
    },
    hubResultsKey: "pareto2080",
    nextDelayMs: 500
  });
}

function openMultivariableDialogFromHub() {
  return openBuilderDialogFromHub({
    moduleId: "multivariable",
    dialogPath: "multivariable/mv-input.html",
    dialogOptions: DIALOG_SIZES.REGRESSION_BUILDER,
    dataType: "MV_DATA",
    payloadBuilder: function (gr) {
      return {
        headers: (gr && gr.values && gr.values[0]) || [],
        rows: (gr && gr.values && gr.values.slice(1)) || [],
        address: (gr && gr.address) || "",
        savedModelSpec: (function () {
          try { return JSON.parse(sessionStorage.getItem("mvResumeSpec") || "null"); } catch (e) { return null; }
        })()
      };
    },
    modelActions: ["mvModel"],
    closeActions: ["close", "mvCancelEdit"],
    onModel: function (msg) {
      sessionStorage.setItem("mvModelSpec", JSON.stringify(msg.payload || msg.data || {}));
      try { sessionStorage.removeItem("mvResumeSpec"); sessionStorage.removeItem("mvEditing"); } catch (e) {}
    },
    hubResultsKey: "multivariable",
    nextDelayMs: 500
  });
}

function openMultivariableFromHub() {
  // Open the guided input dialog immediately (like Pareto). Range can be
  // adjusted inside the dialog via Use selection / Select range / Load sample.
  return openMultivariableDialogFromHub();
}

function openMultivariableSampleFromHub() {
  setSelectedModuleCard("multivariable-sample", true);
  var finish = function () { setSelectedModuleCard("multivariable-sample", false); };

  function afterInsert(result) {
    if (!result || !result.ok) {
      try {
        window.alert("Could not write the sample sheet.\n\n" + ((result && result.error) || "Unknown error") +
          "\n\nOpening Special Charts with built-in sample data instead.");
      } catch (e) {}
      finish();
      openMultivariableDialogFromHub();
      return;
    }
    finish();
    openMultivariableDialogFromHub();
  }

  // Panel script may not be loaded yet — load bridge then insert.
  if (window.HubResultsBridge && typeof HubResultsBridge.ensureLoaded === "function") {
    HubResultsBridge.ensureLoaded("multivariable", function () {
      if (window.StatisticoMvSample && typeof StatisticoMvSample.insertSheet === "function") {
        StatisticoMvSample.insertSheet().then(afterInsert, function (err) {
          afterInsert({ ok: false, error: (err && err.message) || String(err) });
        });
      } else if (window.MvSampleData) {
        // Fallback: seed global range only (no worksheet write).
        var t = MvSampleData.getTable();
        if (window.StatisticoGlobalRange) StatisticoGlobalRange.save(t.values, "MV Sample (built-in)", "used");
        afterInsert({ ok: true, values: t.values });
      } else {
        afterInsert({ ok: false, error: "Sample module not loaded" });
      }
    });
    return true;
  }

  if (window.StatisticoMvSample && typeof StatisticoMvSample.insertSheet === "function") {
    StatisticoMvSample.insertSheet().then(afterInsert, function (err) {
      afterInsert({ ok: false, error: (err && err.message) || String(err) });
    });
    return true;
  }

  afterInsert({ ok: false, error: "Hub results bridge unavailable" });
  return true;
}

function freshDialogOptions(options) {
  var fallback = (typeof getInputBuilderDialogOptions === "function")
    ? getInputBuilderDialogOptions()
    : { height: 74, width: 30, displayInIframe: false };
  var src = options && options.dialogOptions;
  var height = src && Number(src.height);
  var width = src && Number(src.width);
  if (!(height >= 1 && height <= 100 && width >= 1 && width <= 100)) return fallback;
  return { height: height, width: width, displayInIframe: !!src.displayInIframe };
}

function openBuilderDialogFromHub(options, attempt) {
  attempt = attempt || 0;
  var rangeReady = attempt > 0
    ? Promise.resolve(getGlobalRangePayload() || { values: [], address: "", mode: "used" })
    : armModuleInputRange();
  var gr = attempt > 0
    ? (getGlobalRangePayload() || { values: [], address: "", mode: "used" })
    : rangeForNewAnalysis();
  var handedOffToResults = false;
  setSelectedModuleCard(options.moduleId, true);
  Office.context.ui.displayDialogAsync(
    getDialogsBaseUrl() + options.dialogPath + (options.dialogPath.indexOf("?") >= 0 ? "&" : "?") + "v=" + Date.now(),
    freshDialogOptions(options),
    function (res) {
      if (res.status === Office.AsyncResultStatus.Failed) {
        var err = res.error || {};
        var errCode = Number(err.code);
        if ((errCode === 12007 || errCode === 12009) && attempt < 8) {
          setTimeout(function () { openBuilderDialogFromHub(options, attempt + 1); }, 400);
          return;
        }
        setSelectedModuleCard(options.moduleId, false);
        var code = err.code != null ? " (code " + err.code + ")" : "";
        var detail = err.message || "Unknown error";
        console.error("Failed to open module dialog:", detail, err);
        try {
          window.alert(
            "Could not open the analysis popup" + code + ".\n\n" +
            detail + "\n\n" +
            "Try closing any other Statistico dialogs, then click the module again."
          );
        } catch (e) {}
        return;
      }
      hubBuilderDialog = rememberRangeDialog(res.value);
      var dlg = hubBuilderDialog;
      var sendPayload = function () {
        window.__hubRefreshOpenDialog = sendPayload;
        rangeReady.then(function (next) {
          var live = getGlobalRangePayload();
          if (live && live.values && live.values.length >= 2) gr = live;
          else if (next && next.values && next.values.length >= 2) gr = next;
          if (!dlg) return;
          dlg.messageChild(JSON.stringify({
            type: options.dataType,
            payload: options.payloadBuilder ? options.payloadBuilder(gr) : {}
          }));
          flushInputRangeError(dlg);
        });
      };
      setTimeout(sendPayload, options.initialDelayMs || 550);
      if (options.retryDelayMs) setTimeout(sendPayload, options.retryDelayMs);
      dlg.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
        try {
          var msg = JSON.parse(arg.message || "{}");
          if (msg.action === "ready" || msg.action === "requestData") {
            sendPayload();
            return;
          }
          if (handleInputRangeMessage(msg, dlg, null, "MV_RANGE_ERROR", function () {
            openBuilderDialogFromHub(options);
          })) return;
          var modelActions = options.modelActions || [];
          if (modelActions.indexOf(msg.action) >= 0) {
            gr = adoptAnalysisScope(gr, msg);
            if (typeof options.onModel === "function") options.onModel(msg);
            handedOffToResults = !!(options.hubResultsKey && window.HubResultsBridge);
            try { dlg.close(); } catch (e) {}
            dlg = null;
            hubBuilderDialog = null;
            if (handedOffToResults) {
              HubResultsBridge.open(options.hubResultsKey, options.nextDelayMs || 380);
            } else if (typeof options.nextUrl === "function") {
              setSelectedModuleCard(options.moduleId, false);
              setTimeout(function () {
                window.location.href = options.nextUrl();
              }, options.nextDelayMs || 380);
            } else {
              setSelectedModuleCard(options.moduleId, false);
            }
            return;
          }
          var closeActions = options.closeActions || ["close"];
          if (closeActions.indexOf(msg.action) >= 0) {
            var cancelEdit = msg.action === "mvCancelEdit";
            try { dlg.close(); } catch (e) {}
            dlg = null;
            hubBuilderDialog = null;
            setSelectedModuleCard(options.moduleId, false);
            if (cancelEdit && options.hubResultsKey && window.HubResultsBridge) {
              try { sessionStorage.removeItem("mvEditing"); } catch (e2) {}
              HubResultsBridge.open(options.hubResultsKey, options.nextDelayMs || 380);
            }
          }
        } catch (e) {}
      });
      dlg.addEventHandler(Office.EventType.DialogEventReceived, function () {
        dlg = null;
        hubBuilderDialog = null;
        if (window.__hubRefreshOpenDialog === sendPayload) window.__hubRefreshOpenDialog = null;
        /* Keep selected only while handing off to results; X-close clears. */
        if (handedOffToResults) return;
        setSelectedModuleCard(options.moduleId, false);
      });
    }
  );
  return true;
}

/* ═══════════════════════════════════════════════════════════════════════════
   PUBLICATION TABLES — flow
   The builder is a single dialog (Build / Preview / Details). On open we
   send the worksheet range already shown in the task pane. A click on an
   empty cell does not replace that range. The live selection is read only
   when the task pane has no range yet.
   ═══════════════════════════════════════════════════════════════════════════ */
function finishHubPublicationTablesFlow() {
  hubPublicationTablesFlowActive = false;
  if (!hubPublicationTablesResultsDialog) setSelectedModuleCard("publication-tables", false);
}

function cellHasValue(value) {
  return value != null && String(value).trim() !== "";
}

function publicationTablesTablePayload(values, address) {
  if (!values || values.length < 2) return null;
  var headers = values[0] || [];
  var rows = values.slice(1);
  var headerFilled = false;
  var r, c;
  for (c = 0; c < headers.length; c++) {
    if (cellHasValue(headers[c])) { headerFilled = true; break; }
  }
  if (!headerFilled || !rows.length) return null;
  var dataFilled = false;
  for (r = 0; r < rows.length && !dataFilled; r++) {
    var row = rows[r] || [];
    for (c = 0; c < row.length; c++) {
      if (cellHasValue(row[c])) { dataFilled = true; break; }
    }
  }
  if (!dataFilled) return null;
  return { headers: headers, rows: rows, address: address || "" };
}

function pushPublicationTablesPayload(payload) {
  if (!hubPublicationTablesResultsDialog || !payload) return;
  if (!payload.headers || !payload.headers.length || !payload.rows || !payload.rows.length) return;
  try {
    hubPublicationTablesResultsDialog.messageChild(JSON.stringify({
      type: "PUBTABLES_DATA",
      payload: payload
    }));
  } catch (e) {}
}

function sendPublicationTablesDataFromHub() {
  if (!hubPublicationTablesResultsDialog) return;
  afterModuleInputRange(function () {
    sendPublicationTablesDataNow();
  });
}

function sendPublicationTablesDataNow() {
  if (!hubPublicationTablesResultsDialog) return;
  var gr = getGlobalRangePayload();
  var stored = gr ? publicationTablesTablePayload(gr.values, gr.address || "") : null;
  if (stored) {
    pushPublicationTablesPayload(stored);
    return;
  }
  if (typeof Excel === "undefined" || !Excel.run) return;
  Excel.run(function (ctx) {
    var rng = ctx.workbook.getSelectedRange();
    rng.load(["values", "address", "rowCount"]);
    return ctx.sync().then(function () {
      if (!rng.rowCount || rng.rowCount < 2) return;
      var built = publicationTablesTablePayload(rng.values, rng.address || "");
      if (!built) return;
      if (window.StatisticoGlobalRange && typeof StatisticoGlobalRange.save === "function") {
        StatisticoGlobalRange.save(rng.values, rng.address, "selection");
      }
      pushPublicationTablesPayload(built);
    });
  }).catch(function () {});
}

function openPublicationTablesConfigFromHub() {
  armModuleInputRange();
  hubPublicationTablesFlowActive = true;
  setSelectedModuleCard("publication-tables", true);
  Office.context.ui.displayDialogAsync(
    getDialogsBaseUrl() + "publication-tables/publication-tables-builder.html?v=" + Date.now(),
    DIALOG_SIZES.REGRESSION_BUILDER,
    function (res) {
      if (res.status === Office.AsyncResultStatus.Failed) {
        console.error("Could not open publication tables builder:", res.error && res.error.message);
        finishHubPublicationTablesFlow();
        return;
      }
      hubPublicationTablesResultsDialog = rememberRangeDialog(res.value);
      if (window.HubResultsBridge) HubResultsBridge.registerDialog(hubPublicationTablesResultsDialog);
      // Same multi-shot pattern as Regression/ANOVA: the dialog's handler
      // may not be registered on the first ready ping.
      setTimeout(sendPublicationTablesDataFromHub, 550);
      setTimeout(sendPublicationTablesDataFromHub, 1200);
      setTimeout(sendPublicationTablesDataFromHub, 2000);
      hubPublicationTablesResultsDialog.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
        try {
          var msg = JSON.parse(arg.message || "{}");
          if (handleInputRangeMessage(msg, hubPublicationTablesResultsDialog, null, "", function () {
            openPublicationTablesConfigFromHub();
          })) return;
          if (msg.action === "ready" || msg.action === "requestData" || msg.action === "refreshData") {
            sendPublicationTablesDataFromHub();
          } else if (msg.action === "close") {
            hubPublicationTablesResultsDialog.close();
            hubPublicationTablesResultsDialog = null;
            finishHubPublicationTablesFlow();
          }
        } catch (e) {}
      });
      hubPublicationTablesResultsDialog.addEventHandler(Office.EventType.DialogEventReceived, function () {
        hubPublicationTablesResultsDialog = null;
        finishHubPublicationTablesFlow();
      });
    }
  );
  return true;
}

function nextModuleResultUrl(moduleId) {
  return "./" + moduleId + "/" + moduleId + ".html?v=" + Date.now() + "&fromHub=1&autoConfig=1&directDialog=1&openResults=1";
}

function openDependentConfigFromHub() {
  return openBuilderDialogFromHub({
    moduleId: "dependent",
    dialogPath: "dependent/dependent-input.html",
    dialogOptions: DIALOG_SIZES.REGRESSION_BUILDER,
    dataType: "DEPENDENT_DATA",
    payloadBuilder: function (gr) {
      // Always open the builder fresh.
      return { headers: gr.values[0] || [], rows: gr.values.slice(1), address: gr.address || "", savedModelSpec: null };
    },
    modelActions: ["dependentModel"],
    onModel: function (msg) {
      sessionStorage.setItem("dependentModelSpec", JSON.stringify(msg.data || msg.payload || {}));
    },
    hubResultsKey: "dependent"
  });
}

function openFactorConfigFromHub() {
  return openBuilderDialogFromHub({
    moduleId: "factor",
    dialogPath: "factor/factor-input.html",
    dialogOptions: DIALOG_SIZES.REGRESSION_BUILDER,
    dataType: "FACTOR_DATA",
    payloadBuilder: function (gr) {
      // Always open the builder fresh.
      return { headers: gr.values[0] || [], rows: gr.values.slice(1), address: gr.address || "", analysisMode: "factor", savedModelSpec: null };
    },
    modelActions: ["factorModel", "regressionModel"],
    onModel: function (msg) {
      var spec = msg.payload || msg.data || {};
      spec.analysisMode = "factor";
      sessionStorage.setItem("factorModelSpec", JSON.stringify(spec));
    },
    hubResultsKey: "factor",
    nextDelayMs: 450
  });
}

function openLogisticConfigFromHub() {
  try { sessionStorage.removeItem("logisticModelSpec"); } catch (e) {}
  var cachedValues = null;
  var cachedPayload = null;
  return openBuilderDialogFromHub({
    moduleId: "logistic",
    dialogPath: "logistic/logistic-input.html?dialog=1",
    dialogOptions: DIALOG_SIZES.REGRESSION_BUILDER,
    dataType: "LOGISTIC_DATA",
    payloadBuilder: function (gr) {
      var values = (gr && gr.values) || [];
      if (cachedPayload && cachedValues === values) return cachedPayload;
      cachedValues = values;
      cachedPayload = (window.StatisticoColumnType && typeof StatisticoColumnType.logisticDialogPayload === "function")
        ? StatisticoColumnType.logisticDialogPayload(values, (gr && gr.address) || "", {
            analysisMode: "logistic",
            savedModelSpec: null,
            restoreSavedModel: false
          })
        : {
            headers: values[0] || [],
            rows: values.slice(1),
            address: (gr && gr.address) || "",
            analysisMode: "logistic",
            savedModelSpec: null,
            restoreSavedModel: false
          };
      return cachedPayload;
    },
    modelActions: ["logisticModel", "regressionModel"],
    onModel: function (msg) {
      var spec = msg.payload || msg.data || {};
      spec.analysisMode = "logistic";
      sessionStorage.setItem("logisticModelSpec", JSON.stringify(spec));
    },
    hubResultsKey: "logistic",
    nextDelayMs: 450
  });
}

function openPcaConfigFromHub() {
  return openBuilderDialogFromHub({
    moduleId: "pca",
    dialogPath: "factor/factor-input.html?mode=pca",
    dialogOptions: DIALOG_SIZES.REGRESSION_BUILDER,
    dataType: "FACTOR_DATA",
    payloadBuilder: function (gr) {
      // Always open the builder fresh.
      return { headers: gr.values[0] || [], rows: gr.values.slice(1), address: gr.address || "", analysisMode: "pca", savedModelSpec: null };
    },
    modelActions: ["factorModel", "regressionModel"],
    onModel: function (msg) {
      var spec = msg.payload || msg.data || {};
      spec.analysisMode = "pca";
      sessionStorage.setItem("pcaModelSpec", JSON.stringify(spec));
    },
    hubResultsKey: "pca",
    nextDelayMs: 450
  });
}

function openReliabilityConfigFromHub() {
  try { sessionStorage.removeItem("reliabilityModelSpec"); } catch (e) {}
  return openBuilderDialogFromHub({
    moduleId: "reliability",
    dialogPath: "reliability/reliability-input.html",
    dialogOptions: DIALOG_SIZES.REGRESSION_BUILDER,
    dataType: "RELIABILITY_DATA",
    payloadBuilder: function (gr) {
      return { headers: gr.values[0] || [], rows: gr.values.slice(1), address: gr.address || "", savedModelSpec: null };
    },
    modelActions: ["reliabilityModel"],
    onModel: function (msg) {
      var spec = msg.payload || msg.data || {};
      spec.analysisMode = "reliability";
      sessionStorage.setItem("reliabilityModelSpec", JSON.stringify(spec));
    },
    hubResultsKey: "reliability",
    nextDelayMs: 450
  });
}

function openMixedConfigFromHub() {
  return openBuilderDialogFromHub({
    moduleId: "mixed",
    dialogPath: "mixed/mixed-input.html",
    dialogOptions: DIALOG_SIZES.REGRESSION_BUILDER,
    dataType: "MIXED_DATA",
    payloadBuilder: function (gr) {
      // Always open the builder fresh.
      return { headers: gr.values[0] || [], rows: gr.values.slice(1), address: gr.address || "", savedModelSpec: null };
    },
    modelActions: ["mixedModel"],
    onModel: function (msg) {
      sessionStorage.setItem("mixedModelSpec", JSON.stringify(msg.payload || msg.data || {}));
    },
    hubResultsKey: "mixed",
    nextDelayMs: 500
  });
}

function openSurveyTextFromHub() {
  try { sessionStorage.removeItem("surveyTextSpec"); } catch (e) {}
  window.__hubSurveyText = null;
  return openBuilderDialogFromHub({
    moduleId: "survey-text",
    dialogPath: "survey-text/survey-text-input.html",
    dialogOptions: DIALOG_SIZES.REGRESSION_BUILDER,
    dataType: "SURVEY_TEXT_DATA",
    payloadBuilder: function (gr) {
      var values = (gr && gr.values) || [];
      return {
        headers: values[0] || [],
        rows: values.length > 1 ? values.slice(1) : [],
        address: (gr && gr.address) || "",
        savedSpec: null
      };
    },
    modelActions: ["surveyTextModel"],
    onModel: function (msg) {
      var data = msg.payload || msg.data || {};
      window.__hubSurveyText = data;
      try { sessionStorage.setItem("surveyTextSpec", JSON.stringify(data.spec || {})); } catch (e) {}
      if (data.demo && data.rows) {
        try {
          sessionStorage.setItem("surveyTextSource", JSON.stringify({
            headers: data.headers,
            rows: data.rows,
            address: data.address || "Synthetic demo",
            demo: true,
            demoId: data.demoId || ""
          }));
        } catch (e2) {}
      } else {
        try { sessionStorage.removeItem("surveyTextSource"); } catch (e3) {}
      }
    },
    hubResultsKey: "survey-text",
    nextDelayMs: 450,
    initialDelayMs: 400,
    retryDelayMs: 1200,
    closeActions: ["close", "cancel"]
  });
}

function openSegmentationFromHub(product) {
  var which = product === "split" ? "split" : "loyalty";
  window.__hubSegmentationSpec = null;
  try {
    sessionStorage.removeItem("segmentationModelSpec");
    sessionStorage.setItem("segmentationProduct", which);
  } catch (e) {}
  return openBuilderDialogFromHub({
    moduleId: which === "split" ? "split-index" : "loyalty-matrix",
    dialogPath: "segmentation/segmentation-input.html?product=" + which,
    dialogOptions: DIALOG_SIZES.REGRESSION_BUILDER,
    dataType: "SEGMENTATION_DATA",
    payloadBuilder: function (gr) {
      return {
        headers: gr.values[0] || [],
        rows: gr.values.slice(1),
        address: gr.address || "",
        savedSpec: null
      };
    },
    modelActions: ["segmentationModel"],
    onModel: function (msg) {
      var data = msg.payload || msg.data || {};
      var spec = (data && data.spec) ? data.spec : data;
      spec = spec && typeof spec === "object" ? spec : {};
      var launched = "";
      try { launched = sessionStorage.getItem("segmentationProduct") || ""; } catch (e) {}
      if (launched === "split" || launched === "loyalty") spec.product = launched;
      window.__hubSegmentationSpec = spec;
      sessionStorage.setItem("segmentationModelSpec", JSON.stringify(spec));
    },
    hubResultsKey: "segmentation",
    nextDelayMs: 450,
    initialDelayMs: 400,
    retryDelayMs: 1200,
    closeActions: ["close", "cancel"]
  });
}

function openContingencyConfigFromHub() {
  try { sessionStorage.removeItem("contingencyModelSpec"); } catch (e) {}
  return openBuilderDialogFromHub({
    moduleId: "contingency",
    dialogPath: "contingency/contingency-input.html",
    dialogOptions: DIALOG_SIZES.REGRESSION_BUILDER,
    dataType: "CONTINGENCY_DATA",
    payloadBuilder: function (gr) {
      return {
        headers: gr.values[0] || [],
        rows: gr.values.slice(1),
        address: gr.address || "",
        savedSpec: null
      };
    },
    modelActions: ["contingencyModel"],
    onModel: function (msg) {
      var data = msg.payload || msg.data || {};
      var spec = (data && data.spec) ? data.spec : data;
      window.__hubContingencySpec = spec || {};
      try { sessionStorage.setItem("contingencyModelSpec", JSON.stringify(window.__hubContingencySpec)); } catch (e) {}
      if (data.demoTable && Array.isArray(data.headers) && Array.isArray(data.rows) && data.rows.length) {
        window.__hubContingencyTable = {
          headers: data.headers,
          rows: data.rows,
          address: data.address || ""
        };
        if (window.StatisticoGlobalRange && typeof StatisticoGlobalRange.beginRun === "function") {
          StatisticoGlobalRange.beginRun([data.headers].concat(data.rows), data.address || "Demo data", "demo", null);
        }
      } else if (data.demoTable === false) {
        window.__hubContingencyTable = null;
        if (window.StatisticoGlobalRange && typeof StatisticoGlobalRange.endRun === "function") StatisticoGlobalRange.endRun();
      }
    },
    hubResultsKey: "contingency",
    nextDelayMs: 450,
    initialDelayMs: 400,
    retryDelayMs: 1200,
    closeActions: ["close", "cancel"]
  });
}

function openMetaConfigFromHub() {
  try { sessionStorage.removeItem("metaModelSpec"); } catch (e) {}
  return openBuilderDialogFromHub({
    moduleId: "meta-analysis",
    dialogPath: "meta-analysis/meta-input.html",
    dialogOptions: DIALOG_SIZES.REGRESSION_BUILDER,
    dataType: "META_DATA",
    payloadBuilder: function (gr) {
      // Always open the builder fresh from the Active Range.
      return {
        headers: gr.values[0] || [],
        rows: gr.values.slice(1),
        address: gr.address || "",
        savedSpec: null
      };
    },
    modelActions: ["metaModel"],
    onModel: function (msg) {
      var data = msg.payload || msg.data || {};
      var spec = (data && data.spec) ? data.spec : data;
      sessionStorage.setItem("metaModelSpec", JSON.stringify(spec || {}));
    },
    hubResultsKey: "meta-analysis",
    nextDelayMs: 450,
    initialDelayMs: 400,
    retryDelayMs: 1200,
    closeActions: ["close", "cancel"]
  });
}

function buildClusterNumericCandidates(gr, threshold) {
  var values = (gr && gr.values) || [];
  if (!values.length) return [];
  var headers = values[0] || [];
  var rows = values.slice(1);
  var th = isFinite(Number(threshold)) ? Number(threshold) : 0.8;
  var out = [];
  headers.forEach(function (h, j) {
    var num = 0, nm = 0;
    rows.forEach(function (r) {
      var v = r[j];
      if (v === null || v === undefined || v === "") return;
      nm++;
      var n = Number(v);
      if (isFinite(n)) num++;
    });
    if (nm > 0 && num / nm >= th) out.push({ index: j, label: String(h || ("V" + (j + 1))) });
  });
  return out;
}

function openClusterConfigFromHub(lockedMethod) {
  var moduleId = lockedMethod === "kmeans" || lockedMethod === "hierarchical" ? lockedMethod : "cluster";
  return openBuilderDialogFromHub({
    moduleId: moduleId,
    dialogPath: "cluster/cluster-input.html",
    dialogOptions: DIALOG_SIZES.REGRESSION_BUILDER,
    dataType: "CLUSTER_DATA",
    payloadBuilder: function (gr) {
      // Always open the builder fresh.
      return {
        headers: gr.values[0] || [],
        rows: gr.values.slice(1),
        address: gr.address || "",
        savedModelSpec: null,
        lockedMethod: moduleId === "cluster" ? null : moduleId
      };
    },
    modelActions: ["clusterModel"],
    onModel: function (msg) {
      var spec = msg.payload || msg.data || {};
      if (moduleId !== "cluster") spec.clusterMethod = moduleId;
      sessionStorage.setItem("clusterModelSpec", JSON.stringify(spec));
      sessionStorage.setItem("clusterSpec", JSON.stringify(spec));
    },
    hubResultsKey: moduleId,
    nextDelayMs: 480
  });
}

function dismissAllHubDialogs() {
  var hadOpen = false;
  [
    hubConfigDialog,
    hubRegressionConfigDialog,
    hubRegressionResultsDialog,
    hubAnovaDialog,
    hubIndependentDialog,
    hubCorrelationDialog,
    hubCorrelationResultsDialog,
    hubParetoConfigDialog,
    hubParetoResultsDialog,
    hubBuilderDialog,
    hubPublicationTablesResultsDialog,
    hubCapabilityDialog,
    hubGageDialog
  ].forEach(function (dlg) {
    if (dlg) {
      hadOpen = true;
      try { dlg.close(); } catch (e) {}
    }
  });
  hubConfigDialog = null;
  hubRegressionConfigDialog = null;
  hubRegressionResultsDialog = null;
  hubAnovaDialog = null;
  hubIndependentDialog = null;
  hubCorrelationDialog = null;
  hubCorrelationResultsDialog = null;
  hubPendingCorrelationRunData = null;
  hubPendingCorrelationViewUrl = null;
  hubCorrelationMatrixData = null;
  hubCorrelationSnapshot = null;
  hubParetoConfigDialog = null;
  hubParetoResultsDialog = null;
  hubBuilderDialog = null;
  hubPublicationTablesResultsDialog = null;
  hubCapabilityDialog = null;
  hubCapabilityModel = null;
  hubGageDialog = null;
  hubGageModel = null;
  if (window.HubResultsBridge) HubResultsBridge.dismissAll();
  if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
  return hadOpen;
}

function openPrepareDataFromHub(kind) {
  if (window.HubResultsBridge && typeof HubResultsBridge.open === "function") {
    var key = kind === "prepare-dataset" ? "prepare-dataset" : (kind === "prepare-quality" ? "prepare-quality" : "prepare-data");
    HubResultsBridge.open(key, 80);
    return true;
  }
  return false;
}

/* Second entry point for the same Data Preparation module. The card under
   Specialized Tools stays the permanent home; this shortcut lives on the
   Statistical Methods worksheet-data card. */
function hubOpenPrepareData(event) {
  if (event) {
    if (event.preventDefault) event.preventDefault();
    if (event.stopPropagation) event.stopPropagation();
  }
  var pop = document.getElementById("hubRangePopover");
  if (pop) pop.classList.remove("open");
  var info = document.getElementById("hubRangeInfo");
  if (info) info.classList.remove("open");
  openPrepareDataFromHub("prepare-data");
}

function openPrepareQualityFromHub() {
  return openPrepareDataFromHub("prepare-quality");
}

function openPrepareDatasetFromHub() {
  return openPrepareDataFromHub("prepare-dataset");
}

var hubProcessSettingsModel = null;
var hubProcessSettingsTable = null;
var hubProcessSettingsKind = "input";
var hubProcessSettingsHandoff = false;

function processSettingsPayload(gr) {
  var values = gr && gr.values;
  if (!values || values.length < 2) {
    return { headers: [], rows: [], address: "", source: "empty" };
  }
  return {
    headers: values[0] || [],
    rows: values.slice(1),
    address: gr.address || "",
    source: "excel"
  };
}

function sendProcessSettingsPayload(dlg) {
  if (!dlg) return;
  var payload;
  if (hubProcessSettingsTable && hubProcessSettingsTable.headers && hubProcessSettingsTable.headers.length) {
    payload = {
      headers: hubProcessSettingsTable.headers,
      rows: hubProcessSettingsTable.rows || [],
      address: hubProcessSettingsTable.address || "",
      source: "excel"
    };
  } else {
    payload = processSettingsPayload(getGlobalRangePayload());
  }
  if (hubProcessSettingsKind === "input" && hubProcessSettingsModel) payload.savedModelSpec = hubProcessSettingsModel;
  if (hubProcessSettingsKind === "results" && hubProcessSettingsModel) payload.modelSpec = hubProcessSettingsModel;
  try {
    dlg.messageChild(JSON.stringify({
      type: "PROCESS_SETTINGS_DATA",
      payload: payload
    }));
  } catch (e) {}
}

function openProcessSettingsDialog(kind) {
  hubProcessSettingsKind = kind;
  var rangeReady = (kind === "input" && !hubProcessSettingsTable) ? armModuleInputRange() : Promise.resolve();
  var file = kind === "results" ? "process-settings/process-settings.html" : "process-settings/process-settings-input.html";
  var size = kind === "results" ? DIALOG_SIZES.RESULTS : DIALOG_SIZES.REGRESSION_BUILDER;
  var base = getDialogsBaseUrl() + file + "?v=" + Date.now();
  setSelectedModuleCard("process-settings", true);
  if (!Office || !Office.context || !Office.context.ui || typeof Office.context.ui.displayDialogAsync !== "function") {
    if (kind === "input") window.open(base + "&demo=1", "_blank");
    setSelectedModuleCard("process-settings", false);
    return true;
  }
  Office.context.ui.displayDialogAsync(base, size, function (res) {
    if (res.status === Office.AsyncResultStatus.Failed) {
      setSelectedModuleCard("process-settings", false);
      var err = res.error || {};
      window.alert("Could not open Process Settings Explorer.\n\n" + (err.message || "Unknown error"));
      return;
    }
    hubBuilderDialog = rememberRangeDialog(res.value);
    var dlg = hubBuilderDialog;
    var send = function () {
      rangeReady.then(function () {
        sendProcessSettingsPayload(dlg);
        flushInputRangeError(dlg);
      });
    };
    setTimeout(send, 550);
    setTimeout(send, 1400);
    dlg.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
      var msg;
      try { msg = JSON.parse(arg.message || "{}"); } catch (e) { return; }
      if (msg.action === "ready" || msg.action === "requestData") {
        send();
        return;
      }
      if (msg.action === "refreshData") {
        var refresh = window.hubRefreshGlobalRange;
        Promise.resolve(typeof refresh === "function" ? refresh() : null).then(function () {
          hubProcessSettingsTable = null;
          sendProcessSettingsPayload(dlg);
        }, function () {
          sendProcessSettingsPayload(dlg);
        });
        return;
      }
      if (inputRangeAction(msg) && inputRangeAction(msg).mode !== "list") {
        hubProcessSettingsHandoff = true;
        hubProcessSettingsTable = null;
      }
      if (handleInputRangeMessage(msg, dlg, null, "PROCESS_SETTINGS_ERROR", function () {
        openProcessSettingsDialog(kind);
      })) return;
      if (msg.action === "processSettingsModel") {
        hubProcessSettingsModel = msg.payload || null;
        if (msg.payload && msg.payload.table && msg.payload.table.headers) hubProcessSettingsTable = msg.payload.table;
        hubProcessSettingsHandoff = true;
        try { dlg.close(); } catch (e) {}
        dlg = null;
        hubBuilderDialog = null;
        setTimeout(function () { openProcessSettingsDialog("results"); }, 450);
        return;
      }
      if (msg.action === "editInput") {
        if (msg.payload) hubProcessSettingsModel = msg.payload;
        hubProcessSettingsHandoff = true;
        try { dlg.close(); } catch (e) {}
        dlg = null;
        hubBuilderDialog = null;
        setTimeout(function () { openProcessSettingsDialog("input"); }, 450);
        return;
      }
      if (msg.action === "close") {
        try { dlg.close(); } catch (e) {}
        dlg = null;
        hubBuilderDialog = null;
        hubProcessSettingsModel = null;
        hubProcessSettingsTable = null;
        setSelectedModuleCard("process-settings", false);
      }
    });
    dlg.addEventHandler(Office.EventType.DialogEventReceived, function () {
      dlg = null;
      hubBuilderDialog = null;
      if (hubProcessSettingsHandoff) {
        hubProcessSettingsHandoff = false;
        return;
      }
      hubProcessSettingsModel = null;
      hubProcessSettingsTable = null;
      setSelectedModuleCard("process-settings", false);
      if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
    });
  });
  return true;
}

function openProcessSettingsFromHub() {
  hubProcessSettingsModel = null;
  hubProcessSettingsTable = null;
  return openProcessSettingsDialog("input");
}

var hubGageDialog = null;
var hubGageModel = null;
var hubGageKind = "input";
var hubGageHandoff = false;

function gagePayload(gr) {
  var values = gr && gr.values;
  if (!values || values.length < 2) {
    return { headers: [], rows: [], address: "", source: "empty" };
  }
  return {
    headers: values[0] || [],
    rows: values.slice(1),
    address: gr.address || "",
    source: "excel"
  };
}

function sendGagePayload(dlg) {
  if (!dlg) return;
  try {
    if (hubGageKind === "results" && hubGageModel) {
      dlg.messageChild(JSON.stringify({ type: "GAGE_RR_RESULT", payload: hubGageModel }));
      return;
    }
    var payload = gagePayload(getGlobalRangePayload());
    if (hubGageModel && hubGageModel.source === "demo" && hubGageModel.table) {
      payload = {
        headers: hubGageModel.table.headers || [],
        rows: hubGageModel.table.rows || [],
        address: hubGageModel.table.address || "",
        source: "demo"
      };
    }
    if (hubGageModel) {
      payload.mapping = hubGageModel.mapping;
      payload.spec = hubGageModel.spec;
    }
    dlg.messageChild(JSON.stringify({ type: "GAGE_RR_DATA", payload: payload }));
  } catch (e) {}
}

function openGageRrDialog(kind) {
  hubGageKind = kind || "input";
  var rangeReady = hubGageKind === "input" && !(hubGageModel && hubGageModel.source === "demo" && hubGageModel.table)
    ? armModuleInputRange()
    : Promise.resolve();
  var base = getDialogsBaseUrl() + "gage-rr/gage-rr.html?v=" + Date.now() + (hubGageKind === "results" ? "&results=1" : "");
  var size = hubGageKind === "results" ? DIALOG_SIZES.RESULTS : DIALOG_SIZES.REGRESSION_BUILDER;
  setSelectedModuleCard("gage-rr", true);
  if (!Office || !Office.context || !Office.context.ui || typeof Office.context.ui.displayDialogAsync !== "function") {
    if (hubGageKind === "input") window.open(base + "&demo=1", "_blank");
    setSelectedModuleCard("gage-rr", false);
    return true;
  }
  Office.context.ui.displayDialogAsync(base, size, function (res) {
    if (res.status === Office.AsyncResultStatus.Failed) {
      setSelectedModuleCard("gage-rr", false);
      var err = res.error || {};
      window.alert("Could not open Gage R&R.\n\n" + (err.message || "Unknown error"));
      return;
    }
    hubGageDialog = rememberRangeDialog(res.value);
    var dlg = hubGageDialog;
    var send = function () {
      rangeReady.then(function () {
        sendGagePayload(dlg);
        flushInputRangeError(dlg);
      });
    };
    setTimeout(send, 550);
    setTimeout(send, 1400);
    dlg.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
      var msg;
      try { msg = JSON.parse(arg.message || "{}"); } catch (e) { return; }
      if (msg.action === "ready" || msg.action === "requestData") {
        send();
        return;
      }
      if (msg.action === "refreshData") {
        if (hubGageModel && hubGageModel.source === "demo") hubGageModel.source = "worksheet";
        var refresh = window.hubRefreshGlobalRange;
        Promise.resolve(typeof refresh === "function" ? refresh() : null).then(function () {
          sendGagePayload(dlg);
        }, function () {
          sendGagePayload(dlg);
        });
        return;
      }
      if (typeof inputRangeAction === "function" && inputRangeAction(msg) && inputRangeAction(msg).mode !== "list") {
        hubGageHandoff = true;
        hubGageModel = null;
      }
      if (handleInputRangeMessage(msg, dlg, null, "GAGE_RR_ERROR", function () { openGageRrDialog("input"); })) return;
      if (msg.action === "gageModel" || msg.action === "editInput") {
        if (msg.payload) hubGageModel = msg.payload;
        hubGageHandoff = true;
        try { dlg.close(); } catch (e) {}
        dlg = null;
        hubGageDialog = null;
        var nextKind = msg.action === "gageModel" ? "results" : "input";
        setTimeout(function () { openGageRrDialog(nextKind); }, 450);
        return;
      }
      if (msg.action === "close") {
        try { dlg.close(); } catch (e) {}
        dlg = null;
        hubGageDialog = null;
        hubGageModel = null;
        setSelectedModuleCard("gage-rr", false);
      }
    });
    dlg.addEventHandler(Office.EventType.DialogEventReceived, function () {
      dlg = null;
      hubGageDialog = null;
      if (hubGageHandoff) {
        hubGageHandoff = false;
        return;
      }
      hubGageModel = null;
      setSelectedModuleCard("gage-rr", false);
      if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
    });
  });
  return true;
}

function openGageRrFromHub() {
  hubGageModel = null;
  return openGageRrDialog("input");
}

var hubMapDialog = null;
var hubMapModel = null;
var hubMapFormats = null;
var hubMapHandoff = false;

function mapChartsAddressParts(address) {
  var text = String(address || "");
  var quoted = false;
  var i;
  for (i = 0; i < text.length; i++) {
    var ch = text.charAt(i);
    if (ch === "'") {
      if (quoted && text.charAt(i + 1) === "'") { i += 1; continue; }
      quoted = !quoted;
      continue;
    }
    if (ch === "," && !quoted) return null;
  }
  var bang = text.lastIndexOf("!");
  if (bang < 0) return null;
  var sheet = text.slice(0, bang);
  if (sheet.charAt(0) === "'" && sheet.charAt(sheet.length - 1) === "'") sheet = sheet.slice(1, -1).replace(/''/g, "'");
  var local = text.slice(bang + 1);
  if (!sheet || !local) return null;
  return { sheet: sheet, local: local };
}

function attachMapNumberFormats(payload) {
  if (!payload || !payload.values || typeof Excel === "undefined" || !Excel.run) return Promise.resolve(payload);
  var parts = mapChartsAddressParts(payload.address);
  if (!parts) return Promise.resolve(payload);
  return Excel.run(function (ctx) {
    var rng = ctx.workbook.worksheets.getItem(parts.sheet).getRange(parts.local);
    rng.load("numberFormat");
    return ctx.sync().then(function () {
      payload.numberFormats = rng.numberFormat;
      return payload;
    });
  }).catch(function () { return payload; });
}

function mapChartsLocale() {
  try {
    if (typeof Office === "undefined" || !Office.context) return "";
    return Office.context.contentLanguage || Office.context.displayLanguage || "";
  } catch (e) { return ""; }
}

function mapChartsPayload() {
  var gr = getGlobalRangePayload();
  var values = gr && gr.values;
  var locale = mapChartsLocale();
  if (!values || values.length < 2) {
    return {
      headers: [],
      rows: [],
      address: "",
      source: "empty",
      locale: locale,
      assignment: hubMapModel && hubMapModel.assignment
    };
  }
  return {
    headers: values[0] || [],
    rows: values.slice(1),
    address: gr.address || "",
    source: "excel",
    locale: locale,
    numberFormats: hubMapFormats || null,
    assignment: hubMapModel && hubMapModel.assignment
  };
}

function sendMapChartsPayload(dlg) {
  if (!dlg) return;
  try {
    dlg.messageChild(JSON.stringify({ type: "MAP_CHARTS_DATA", payload: mapChartsPayload() }));
  } catch (e) {}
}

function openMapChartsDialog() {
  var rangeReady = armModuleInputRange();
  var base = getDialogsBaseUrl() + "map-charts/map-charts.html?v=" + Date.now();
  setSelectedModuleCard("map-charts", true);
  if (!Office || !Office.context || !Office.context.ui || typeof Office.context.ui.displayDialogAsync !== "function") {
    window.open(base + "&demo=1", "_blank");
    setSelectedModuleCard("map-charts", false);
    return true;
  }
  function show(enriched) {
    hubMapFormats = (enriched && enriched.numberFormats) || null;
    Office.context.ui.displayDialogAsync(base, DIALOG_SIZES.RESULTS, function (res) {
      if (res.status === Office.AsyncResultStatus.Failed) {
        setSelectedModuleCard("map-charts", false);
        var err = res.error || {};
        window.alert("Could not open Map Charts.\n\n" + (err.message || "Unknown error"));
        return;
      }
      hubMapDialog = rememberRangeDialog(res.value);
      var dlg = hubMapDialog;
      var send = function () {
        rangeReady.then(function () {
          sendMapChartsPayload(dlg);
          flushInputRangeError(dlg);
        });
      };
      setTimeout(send, 550);
      setTimeout(send, 1400);
      dlg.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
        var msg;
        try { msg = JSON.parse(arg.message || "{}"); } catch (e) { return; }
        if (msg.action === "ready" || msg.action === "requestData") {
          send();
          return;
        }
        if (msg.action === "useSelection" || msg.action === "useUsed") {
          if (msg.assignment) hubMapModel = { assignment: msg.assignment, source: "excel" };
          hubMapHandoff = true;
        }
        if (typeof inputRangeAction === "function" && inputRangeAction(msg) && inputRangeAction(msg).mode !== "list") {
          hubMapHandoff = true;
        }
        if (handleInputRangeMessage(msg, dlg, null, "MAP_CHARTS_ERROR", function () { openMapChartsDialog(); })) return;
        if (msg.action === "close") {
          try { dlg.close(); } catch (e) {}
          dlg = null;
          hubMapDialog = null;
          hubMapModel = null;
          hubMapFormats = null;
          setSelectedModuleCard("map-charts", false);
        }
      });
      dlg.addEventHandler(Office.EventType.DialogEventReceived, function () {
        dlg = null;
        hubMapDialog = null;
        if (hubMapHandoff) {
          hubMapHandoff = false;
          return;
        }
        hubMapModel = null;
        hubMapFormats = null;
        setSelectedModuleCard("map-charts", false);
        if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
      });
    });
  }
  rangeReady.then(function () {
    return attachMapNumberFormats(getGlobalRangePayload());
  }).then(show, function () { show(null); });
  return true;
}

function openMapChartsFromHub() {
  hubMapModel = null;
  hubMapFormats = null;
  return openMapChartsDialog();
}

var hubGeoDialog = null;
var hubGeoModel = null;
var hubGeoHandoff = false;
var hubGeoDemoLocked = false;
var hubGeoResultGroup = "All";

function geoAnalysisPayload() {
  var gr = getGlobalRangePayload();
  var values = gr && gr.values;
  var locale = mapChartsLocale();
  if (!values || values.length < 2) {
    return {
      headers: [],
      rows: [],
      address: "",
      source: "empty",
      locale: locale,
      assignment: hubGeoModel && hubGeoModel.assignment
    };
  }
  return {
    headers: values[0] || [],
    rows: values.slice(1),
    address: gr.address || "",
    source: "excel",
    locale: locale,
    assignment: hubGeoModel && hubGeoModel.assignment
  };
}

function geoAddressParts(address) {
  var raw = String(address || "").trim();
  var bang = raw.lastIndexOf("!");
  if (bang <= 0) return null;
  var sheet = raw.slice(0, bang);
  if (sheet.charAt(0) === "'" && sheet.charAt(sheet.length - 1) === "'") {
    sheet = sheet.slice(1, -1).replace(/''/g, "'");
  }
  return { sheet: sheet, local: raw.slice(bang + 1) };
}

function sendGeoRangePayload(dlg, payload) {
  if (!dlg || !payload) return;
  if (hubGeoDemoLocked && payload.source !== "demo") return;
  try {
    dlg.messageChild(JSON.stringify({ type: "GEO_ANALYSIS_DATA", payload: payload }));
  } catch (e) {}
}

function readGeoRangeForDialog(dlg) {
  if (hubGeoDemoLocked) return;
  var gr = getGlobalRangePayload();
  var address = gr && gr.address;
  var parts = geoAddressParts(address);
  if (!parts || typeof Excel === "undefined" || !Excel.run) {
    sendGeoAnalysisPayload(dlg);
    return;
  }
  Excel.run(function (ctx) {
    var rng = ctx.workbook.worksheets.getItem(parts.sheet).getRange(parts.local);
    rng.load(["values", "text", "address"]);
    return ctx.sync().then(function () {
      var values = rng.values || [];
      sendGeoRangePayload(dlg, {
        headers: values[0] || [],
        rows: values.slice(1),
        texts: (rng.text || []).slice(1),
        address: rng.address || address,
        source: "excel",
        locale: mapChartsLocale(),
        reread: true,
        assignment: hubGeoModel && hubGeoModel.assignment
      });
    });
  }).catch(function () {
    sendGeoAnalysisPayload(dlg);
  });
}

function selectGeoCell(address) {
  var parts = geoAddressParts(address);
  if (!parts || typeof Excel === "undefined" || !Excel.run) return;
  Excel.run(function (ctx) {
    var rng = ctx.workbook.worksheets.getItem(parts.sheet).getRange(parts.local);
    rng.select();
    return ctx.sync();
  }).catch(function () {});
}

function writeGeoReferenceSheet(msg, dlg) {
  function reply(payload) {
    if (!dlg) return;
    try { dlg.messageChild(JSON.stringify(payload)); } catch (e) {}
  }
  var rows = (msg && msg.rows) || [];
  if (!rows.length || typeof Excel === "undefined" || !Excel.run) {
    reply({ type: "GEO_REFERENCE_ERROR", message: "The map reference sheet could not be added." });
    return;
  }
  var sheetName = "Statistico map reference";
  var values = [["Canonical key", "Name", "Code"]].concat(rows.map(function (row) {
    return [row.key || "", row.name || "", row.code || ""];
  }));
  Excel.run(function (ctx) {
    var existing = ctx.workbook.worksheets.getItemOrNullObject(sheetName);
    return ctx.sync().then(function () {
      var sheet = existing.isNullObject ? ctx.workbook.worksheets.add(sheetName) : existing;
      var used = sheet.getUsedRangeOrNullObject();
      return ctx.sync().then(function () {
        if (!used.isNullObject) used.clear();
        sheet.getRangeByIndexes(0, 0, values.length, 3).values = values;
        sheet.activate();
        return ctx.sync();
      });
    });
  }).then(function () {
    if (!msg.validate) {
      reply({ type: "GEO_REFERENCE_WRITTEN", message: "Added the Statistico map reference sheet." });
      return;
    }
    var parts = geoAddressParts(msg.address);
    if (!parts || msg.column < 0) {
      reply({ type: "GEO_REFERENCE_WRITTEN", message: "Added the Statistico map reference sheet." });
      return;
    }
    return Excel.run(function (ctx) {
      var source = ctx.workbook.worksheets.getItem(parts.sheet).getRange(parts.local);
      source.load("rowCount");
      return ctx.sync().then(function () {
        if (source.rowCount < 2) return ctx.sync();
        var body = ctx.workbook.worksheets.getItem(parts.sheet).getRangeByIndexes(1, msg.column, source.rowCount - 1, 1);
        body.dataValidation.load("type");
        return ctx.sync().then(function () {
          if (body.dataValidation.type && body.dataValidation.type !== "None") return ctx.sync();
          body.dataValidation.rule = {
            list: {
              inCellDropDown: true,
              source: "='" + sheetName + "'!$B$2:$B$" + values.length
            }
          };
          return ctx.sync();
        });
      });
    }).then(function () {
      reply({ type: "GEO_REFERENCE_WRITTEN", message: "Added the Statistico map reference sheet and the accepted-name list." });
    }).catch(function () {
      reply({ type: "GEO_REFERENCE_WRITTEN", message: "Added the Statistico map reference sheet. The accepted-name list could not be applied." });
    });
  }).catch(function (err) {
    reply({ type: "GEO_REFERENCE_ERROR", message: (err && err.message) || "The map reference sheet could not be added." });
  });
}

function sendGeoAnalysisPayload(dlg) {
  if (!dlg) return;
  if (hubGeoDemoLocked) return;
  try {
    dlg.messageChild(JSON.stringify({ type: "GEO_ANALYSIS_DATA", payload: geoAnalysisPayload() }));
  } catch (e) {}
}

function sendGeoAnalysisRun(dlg) {
  if (!dlg || !hubGeoModel) return;
  try {
    var runPayload = hubGeoModel;
    if (hubGeoResultGroup && hubGeoResultGroup !== "All") {
      runPayload = Object.assign({}, hubGeoModel, { resultGroup: hubGeoResultGroup });
    }
    dlg.messageChild(JSON.stringify({ type: "GEO_ANALYSIS_RUN", payload: runPayload }));
  } catch (e) {}
}

function openGeoAnalysisResultsDialog() {
  var base = getDialogsBaseUrl() + "geographic-analysis/geographic-analysis.html?v=" + Date.now();
  setSelectedModuleCard("geographic-analysis", true);
  Office.context.ui.displayDialogAsync(base, DIALOG_SIZES.RESULTS, function (res) {
    if (res.status === Office.AsyncResultStatus.Failed) {
      setSelectedModuleCard("geographic-analysis", false);
      var err = res.error || {};
      window.alert("Could not open Geographic Analysis results.\n\n" + (err.message || "Unknown error"));
      return;
    }
    hubGeoDialog = res.value;
    var dlg = hubGeoDialog;
    var send = function () { sendGeoAnalysisRun(dlg); };
    setTimeout(send, 550);
    setTimeout(send, 1400);
    dlg.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
      var msg;
      try { msg = JSON.parse(arg.message || "{}"); } catch (e) { return; }
      if (msg.action === "ready" || msg.action === "requestData") {
        send();
        return;
      }
      if (msg.action === "editInput") {
        hubGeoHandoff = true;
        if (msg.resultGroup) hubGeoResultGroup = msg.resultGroup;
        try { dlg.close(); } catch (e) {}
        dlg = null;
        hubGeoDialog = null;
        setTimeout(function () { openGeoAnalysisInputDialog(true); }, 450);
        return;
      }
      if (msg.action === "close") {
        try { dlg.close(); } catch (e) {}
        dlg = null;
        hubGeoDialog = null;
        hubGeoModel = null;
        setSelectedModuleCard("geographic-analysis", false);
      }
    });
    dlg.addEventHandler(Office.EventType.DialogEventReceived, function () {
      dlg = null;
      hubGeoDialog = null;
      if (hubGeoHandoff) {
        hubGeoHandoff = false;
        return;
      }
      hubGeoModel = null;
      setSelectedModuleCard("geographic-analysis", false);
      if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
    });
  });
}

function openGeoAnalysisInputDialog(keepModel) {
  var rangeReady = armModuleInputRange();
  var base = getDialogsBaseUrl() + "geographic-analysis/geographic-analysis-input.html?v=" + Date.now();
  setSelectedModuleCard("geographic-analysis", true);
  if (!Office || !Office.context || !Office.context.ui || typeof Office.context.ui.displayDialogAsync !== "function") {
    window.open(base + "&demo=1", "_blank");
    setSelectedModuleCard("geographic-analysis", false);
    return true;
  }
  function show() {
    Office.context.ui.displayDialogAsync(base, DIALOG_SIZES.REGRESSION_BUILDER, function (res) {
      if (res.status === Office.AsyncResultStatus.Failed) {
        setSelectedModuleCard("geographic-analysis", false);
        var err = res.error || {};
        window.alert("Could not open Geographic Analysis.\n\n" + (err.message || "Unknown error"));
        return;
      }
      hubGeoDialog = rememberRangeDialog(res.value);
      var dlg = hubGeoDialog;
      var send = function () {
        window.__hubRefreshOpenDialog = send;
        rangeReady.then(function () {
          var payload = geoAnalysisPayload();
          if (keepModel && hubGeoModel) {
            if (hubGeoModel.table && hubGeoModel.table.source === "demo") {
              hubGeoDemoLocked = true;
              payload = {
                headers: hubGeoModel.table.headers || [],
                rows: hubGeoModel.table.rows || [],
                address: "",
                source: "demo",
                datasetId: hubGeoModel.table.datasetId || "retail-50",
                revision: hubGeoModel.table.revision || hubGeoModel.revision
              };
            }
            payload.assignment = hubGeoModel.assignment;
            payload.corrections = hubGeoModel.corrections || {};
          }
          if (hubGeoDemoLocked && (!payload || payload.source !== "demo")) return;
          try {
            dlg.messageChild(JSON.stringify({ type: "GEO_ANALYSIS_DATA", payload: payload }));
          } catch (e) {}
          flushInputRangeError(dlg);
        });
      };
      setTimeout(send, 550);
      setTimeout(send, 1400);
      dlg.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
        var msg;
        try { msg = JSON.parse(arg.message || "{}"); } catch (e) { return; }
        if (msg.action === "geoDemoLock") {
          hubGeoDemoLocked = !!msg.locked;
          return;
        }
        if (msg.action === "ready" || msg.action === "requestData") {
          send();
          return;
        }
        if (typeof inputRangeAction === "function" && inputRangeAction(msg) && inputRangeAction(msg).mode !== "list") {
          if (hubGeoModel) {
            hubGeoModel.table = null;
            hubGeoModel.corrections = {};
            if (msg.assignment) hubGeoModel.assignment = msg.assignment;
          }
          if (inputRangeAction(msg).mode === "prompt") hubGeoHandoff = true;
        }
        if (handleInputRangeMessage(msg, dlg, null, "GEO_ANALYSIS_ERROR", function () { openGeoAnalysisInputDialog(!!hubGeoModel); })) return;
        if (msg.action === "geoAnalysisModel") {
          hubGeoModel = msg.payload || {};
          hubGeoHandoff = true;
          try { dlg.close(); } catch (e) {}
          dlg = null;
          hubGeoDialog = null;
          setTimeout(openGeoAnalysisResultsDialog, 450);
          return;
        }
        if (msg.action === "reReadGeoRange") {
          readGeoRangeForDialog(dlg);
          return;
        }
        if (msg.action === "goToGeoCell") {
          selectGeoCell(msg.address);
          return;
        }
        if (msg.action === "writeGeoReference") {
          writeGeoReferenceSheet(msg, dlg);
          return;
        }
        if (msg.action === "close") {
          try { dlg.close(); } catch (e) {}
          dlg = null;
          hubGeoDialog = null;
          hubGeoModel = null;
          setSelectedModuleCard("geographic-analysis", false);
        }
      });
      dlg.addEventHandler(Office.EventType.DialogEventReceived, function () {
        dlg = null;
        hubGeoDialog = null;
        if (window.__hubRefreshOpenDialog === send) window.__hubRefreshOpenDialog = null;
        if (hubGeoHandoff) {
          hubGeoHandoff = false;
          return;
        }
        hubGeoModel = null;
        setSelectedModuleCard("geographic-analysis", false);
        if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
      });
    });
  }
  rangeReady.then(show, function () { show(); });
  return true;
}

function openGeoAnalysisFromHub() {
  hubGeoModel = null;
  hubGeoDemoLocked = false;
  hubGeoResultGroup = "All";
  return openGeoAnalysisInputDialog(false);
}

var hubCapabilityDialog = null;

function capabilityPayload(gr) {
  var values = gr && gr.values;
  if (!values || values.length < 2) {
    return { headers: [], rows: [], address: "", source: "empty" };
  }
  return {
    headers: values[0] || [],
    rows: values.slice(1),
    address: gr.address || "",
    source: "excel"
  };
}

var hubCapabilityModel = null;
var hubCapabilityKind = "input";
var hubCapabilityHandoff = false;

function sendCapabilityPayload(dlg) {
  if (!dlg) return;
  try {
    if (hubCapabilityKind === "results" && hubCapabilityModel) {
      dlg.messageChild(JSON.stringify({ type: "CAPABILITY_RESULT", payload: hubCapabilityModel }));
      return;
    }
    var payload = capabilityPayload(getGlobalRangePayload());
    if (hubCapabilityModel && hubCapabilityModel.source === "demo" && hubCapabilityModel.table) {
      payload = {
        headers: hubCapabilityModel.table.headers || [],
        rows: hubCapabilityModel.table.rows || [],
        address: hubCapabilityModel.table.address || "",
        source: "demo"
      };
    }
    if (hubCapabilityModel) {
      payload.measure = hubCapabilityModel.measure;
      payload.spec = hubCapabilityModel.spec;
      payload.groupName = hubCapabilityModel.groupName;
      payload.levelSelections = hubCapabilityModel.levelSelections;
    }
    dlg.messageChild(JSON.stringify({ type: "CAPABILITY_DATA", payload: payload }));
  } catch (e) {}
}

function openCapabilityDialog(kind) {
  hubCapabilityKind = kind || "input";
  var rangeReady = hubCapabilityKind === "input" && !(hubCapabilityModel && hubCapabilityModel.source === "demo" && hubCapabilityModel.table)
    ? armModuleInputRange()
    : Promise.resolve();
  var base = getDialogsBaseUrl() + "capability/capability.html?v=" + Date.now() + (hubCapabilityKind === "results" ? "&results=1" : "");
  var size = hubCapabilityKind === "results" ? DIALOG_SIZES.RESULTS : DIALOG_SIZES.REGRESSION_BUILDER;
  setSelectedModuleCard("capability-range", true);
  if (!Office || !Office.context || !Office.context.ui || typeof Office.context.ui.displayDialogAsync !== "function") {
    if (hubCapabilityKind === "input") window.open(base + "&demo=1", "_blank");
    setSelectedModuleCard("capability-range", false);
    return true;
  }
  Office.context.ui.displayDialogAsync(base, size, function (res) {
    if (res.status === Office.AsyncResultStatus.Failed) {
      setSelectedModuleCard("capability-range", false);
      var err = res.error || {};
      window.alert("Could not open Process Capability.\n\n" + (err.message || "Unknown error"));
      return;
    }
    hubCapabilityDialog = rememberRangeDialog(res.value);
    var dlg = hubCapabilityDialog;
    var send = function () {
      rangeReady.then(function () {
        sendCapabilityPayload(dlg);
        flushInputRangeError(dlg);
      });
    };
    setTimeout(send, 550);
    setTimeout(send, 1400);
    dlg.addEventHandler(Office.EventType.DialogMessageReceived, function (arg) {
      var msg;
      try { msg = JSON.parse(arg.message || "{}"); } catch (e) { return; }
      if (msg.action === "ready" || msg.action === "requestData") {
        send();
        return;
      }
      if (msg.action === "refreshData") {
        if (hubCapabilityModel && hubCapabilityModel.source === "demo") hubCapabilityModel.source = "worksheet";
        var refresh = window.hubRefreshGlobalRange;
        Promise.resolve(typeof refresh === "function" ? refresh() : null).then(function () {
          sendCapabilityPayload(dlg);
        }, function () {
          sendCapabilityPayload(dlg);
        });
        return;
      }
      if (typeof inputRangeAction === "function" && inputRangeAction(msg) && inputRangeAction(msg).mode !== "list") {
        hubCapabilityHandoff = true;
        hubCapabilityModel = null;
      }
      if (handleInputRangeMessage(msg, dlg, null, "CAPABILITY_ERROR", function () { openCapabilityDialog("input"); })) return;
      if (msg.action === "capabilityModel" || msg.action === "editInput") {
        if (msg.payload) hubCapabilityModel = msg.payload;
        hubCapabilityHandoff = true;
        try { dlg.close(); } catch (e) {}
        dlg = null;
        hubCapabilityDialog = null;
        var nextKind = msg.action === "capabilityModel" ? "results" : "input";
        setTimeout(function () { openCapabilityDialog(nextKind); }, 450);
        return;
      }
      if (msg.action === "close") {
        try { dlg.close(); } catch (e) {}
        dlg = null;
        hubCapabilityDialog = null;
        hubCapabilityModel = null;
        setSelectedModuleCard("capability-range", false);
      }
    });
    dlg.addEventHandler(Office.EventType.DialogEventReceived, function () {
      dlg = null;
      hubCapabilityDialog = null;
      if (hubCapabilityHandoff) {
        hubCapabilityHandoff = false;
        return;
      }
      hubCapabilityModel = null;
      setSelectedModuleCard("capability-range", false);
      if (window.StatisticoDialogHost) StatisticoDialogHost.releaseTaskpaneAfterDialog();
    });
  });
  return true;
}

function openCapabilityFromHub() {
  hubCapabilityModel = null;
  return openCapabilityDialog("input");
}

function openSamplingConfigFromHub() {
  window.__hubSamplingSource = null;
  return openBuilderDialogFromHub({
    moduleId: "data-sampling",
    dialogPath: "sampling/sampling-input.html",
    dialogOptions: DIALOG_SIZES.REGRESSION_BUILDER,
    dataType: "SAMPLING_DATA",
    payloadBuilder: function (gr) {
      return { headers: (gr && gr.values && gr.values[0]) || [], rows: (gr && gr.values) ? gr.values.slice(1) : [], address: (gr && gr.address) || "" };
    },
    modelActions: ["samplingModel"],
    onModel: function (msg) {
      var data = msg.data || msg.payload || {};
      window.__hubSamplingSource = {
        headers: data.headers || [],
        rows: data.rows || [],
        address: data.address || "",
        demo: !!(msg.demo || data.demo)
      };
    },
    hubResultsKey: "data-sampling",
    nextDelayMs: 450
  });
}

function navigateToModuleCore(id, launchEpoch) {
  if (launchEpoch != null && !hubLaunchStillCurrent(launchEpoch)) return;
  var gr = getGlobalRangePayload();
  if (id === "prepare-data" || id === "prepare-quality" || id === "prepare-dataset") {
    if (openPrepareDataFromHub(id)) return;
  }
  if (id === "data-sampling") {
    if (openSamplingConfigFromHub()) return;
  }
  if (id === "univariate") {
    if (openUnivariateConfigFromHub("univariate", null)) return;
  }
  if (id === "regression") {
    if (openRegressionConfigFromHub()) return;
  }
  if (id === "anova") {
    if (openAnovaConfigFromHub()) return;
  }
  if (id === "independent") {
    if (openIndependentConfigFromHub()) return;
  }
  if (id === "correlations") {
    if (openCorrelationConfigFromHub()) return;
  }
  if (id === "taylor") {
    if (openTaylorConfigFromHub()) return;
  }
  if (id === "dependent") {
    if (openDependentConfigFromHub()) return;
  }
  if (id === "factor") {
    if (openFactorConfigFromHub()) return;
  }
  if (id === "logistic") {
    if (openLogisticConfigFromHub()) return;
  }
  if (id === "contingency") {
    if (openContingencyConfigFromHub()) return;
  }
  if (id === "frequency-tables") {
    window.alert("Frequency Tables is coming soon. Use Contingency Tables for two-way association, or Publication Tables for frequency distributions.");
    return;
  }
  if (id === "pca") {
    if (openPcaConfigFromHub()) return;
  }
  if (id === "reliability") {
    if (openReliabilityConfigFromHub()) return;
  }
  if (id === "meta-analysis") {
    if (openMetaConfigFromHub()) return;
  }
  if (id === "mixed") {
    if (openMixedConfigFromHub()) return;
  }
  if (id === "cluster") {
    if (openClusterConfigFromHub()) return;
  }
  if (id === "kmeans" || id === "hierarchical") {
    if (openClusterConfigFromHub(id)) return;
  }
  if (id === "pareto2080") {
    if (openParetoFromHub()) return;
  }
  if (id === "segmentation" || id === "survey-segmentation" || id === "loyalty-matrix") {
    if (openSegmentationFromHub("loyalty")) return;
  }
  if (id === "split-index") {
    if (openSegmentationFromHub("split")) return;
  }
  if (id === "survey-text") {
    if (openSurveyTextFromHub()) return;
  }
  if (id === "multivariable") {
    if (openMultivariableFromHub()) return;
  }
  if (id === "multivariable-sample") {
    if (openMultivariableSampleFromHub()) return;
  }
  if (id === "publication-tables") {
    if (openPublicationTablesConfigFromHub()) return;
  }
  if (id === "process-settings") {
    if (openProcessSettingsFromHub()) return;
  }
  if (id === "gage-rr") {
    if (openGageRrFromHub()) return;
  }
  if (id === "map-charts") {
    if (openMapChartsFromHub()) return;
  }
  if (id === "geographic-analysis") {
    if (openGeoAnalysisFromHub()) return;
  }
  if (id === "capability-range") {
    if (openCapabilityFromHub()) return;
  }
  if (launchEpoch != null && !hubLaunchStillCurrent(launchEpoch)) return;
  var url = "./" + id + "/" + id + ".html?v=" + Date.now() + "&fromHub=1";
  if (gr && gr.values && gr.values.length >= 2) url += "&autoConfig=1&directDialog=1";
  if (!HUB_USE_LEGACY_STRUCTURE && HUB_NAV_FAMILY && window.StatisticoHubFamily) {
    try { sessionStorage.setItem(window.StatisticoHubFamily.RETURN_FAMILY_KEY, HUB_NAV_FAMILY); } catch (e) {}
    url += "&hubFamily=" + encodeURIComponent(HUB_NAV_FAMILY);
  }
  window.location.href = url;
}

function navigateToModule(id, launchEpoch) {
  var epoch = launchEpoch == null ? HUB_NAV_EPOCH : launchEpoch;
  var hadOpenDialog = dismissAllHubDialogs();
  var proceed = function () {
    if (!hubLaunchStillCurrent(epoch)) return;
    if (hadOpenDialog) setTimeout(function () { navigateToModuleCore(id, epoch); }, 150);
    else navigateToModuleCore(id, epoch);
  };
  // Re-read the worksheet before launching: the stored range is a snapshot
  // from when the hub loaded, so edits made since (even saved ones) would
  // otherwise feed the module stale data.
  var refresh = typeof window.hubRefreshGlobalRange === "function" ? window.hubRefreshGlobalRange() : null;
  if (refresh && typeof refresh.then === "function") {
    var done = false;
    var once = function () { if (!done) { done = true; proceed(); } };
    refresh.then(once, once);
    // Safety net: never let a stalled Excel.run block the module launch.
    setTimeout(once, 2500);
  } else {
    proceed();
  }
}

function showAdvisor() {
  if (window.StatisticoProcedureAdvisor && typeof window.StatisticoProcedureAdvisor.open === "function") {
    window.StatisticoProcedureAdvisor.open();
    return;
  }
  window.alert(
    "AI Procedure Advisor is loading.\n\nPlease refresh the hub and try again."
  );
}

function showError(msg) {
  const list = document.getElementById("categoryTiles");
  if (list) {
    list.innerHTML =
      '<div style="text-align:center;padding:24px;color:#ef4444;font-size:12px;">' +
      '<i class="fa-solid fa-triangle-exclamation" style="font-size:28px;margin-bottom:10px;display:block;"></i>' +
      escapeHtml(msg) +
      "</div>";
  }
}

window.hubOpenPrepareData = hubOpenPrepareData;
window.navigateToModule = navigateToModule;
window.filterModules = filterModules;
window.showAdvisor = showAdvisor;
window.setHubCluster = setHubCluster;
window.setHubToolsSection = setHubToolsSection;
window.toggleHubToolsMenu = toggleHubToolsMenu;
window.setHubAnalyticsSection = setHubAnalyticsSection;
window.toggleHubAnalyticsMenu = toggleHubAnalyticsMenu;
window.toggleHubAccordion = toggleHubAccordion;
window.toggleHubExpandAll = toggleHubExpandAll;
window.runHubModuleAction = runHubModuleAction;
window.setSelectedModuleCard = setSelectedModuleCard;
window.toggleHubFamilyCard = toggleHubFamilyCard;
window.openHubFamily = openHubFamily;
window.closeHubFamily = closeHubFamily;
window.openHubPower = openHubPower;
window.launchHubFamilyModule = launchHubFamilyModule;
window.retryHubFamilyModule = retryHubFamilyModule;

var hubRosterTip = null;
var hubRosterHome = null;

function restoreHubFamilyRoster() {
  var tip = hubRosterTip;
  var home = hubRosterHome;
  hubRosterTip = null;
  hubRosterHome = null;
  if (!tip) return;
  tip.classList.remove("is-placed");
  tip.style.position = "";
  tip.style.left = "";
  tip.style.top = "";
  tip.style.right = "";
  tip.style.bottom = "";
  tip.style.maxWidth = "";
  tip.style.zIndex = "";
  if (home && home.isConnected) home.appendChild(tip);
  else tip.remove();
}

function placeHubFamilyRoster(card) {
  if (!card || card.classList.contains("is-open")) {
    restoreHubFamilyRoster();
    return;
  }
  var tip = card.querySelector(".hub-family-roster");
  if (!tip && hubRosterHome && hubRosterHome.closest && hubRosterHome.closest(".hub-family-card") === card) {
    tip = hubRosterTip;
  }
  var head = card.querySelector(".hub-family-card-head");
  if (!tip || !head) return;
  if (hubRosterTip && hubRosterTip !== tip) restoreHubFamilyRoster();
  if (tip.parentElement !== document.body) {
    hubRosterHome = tip.parentElement;
    document.body.appendChild(tip);
  }
  hubRosterTip = tip;
  var rect = head.getBoundingClientRect();
  tip.style.position = "fixed";
  tip.style.left = Math.round(rect.left + 28) + "px";
  tip.style.bottom = Math.round(window.innerHeight - rect.top + 6) + "px";
  tip.style.top = "auto";
  tip.style.right = "auto";
  tip.style.maxWidth = Math.round(Math.max(128, rect.width - 40)) + "px";
  tip.style.zIndex = "80";
  tip.classList.add("is-placed");
}

document.addEventListener("mouseover", function (e) {
  var card = e.target && e.target.closest && e.target.closest(".hub-family-card");
  if (card) placeHubFamilyRoster(card);
  else restoreHubFamilyRoster();
});
document.addEventListener("focusin", function (e) {
  var card = e.target && e.target.closest && e.target.closest(".hub-family-card");
  if (card) placeHubFamilyRoster(card);
  else restoreHubFamilyRoster();
});
var hubRosterScroll = document.getElementById("hubScrollBody");
if (hubRosterScroll) {
  hubRosterScroll.addEventListener("scroll", function () {
    var card = document.querySelector(".hub-family-card:hover, .hub-family-card:focus-within");
    if (!card && hubRosterHome && hubRosterHome.closest) card = hubRosterHome.closest(".hub-family-card");
    if (card) placeHubFamilyRoster(card);
  }, { passive: true });
}

document.addEventListener("click", function (e) {
  var toolsWrap = document.getElementById("hubNavToolsWrap");
  if (toolsWrap && isHubToolsMenuOpen() && !toolsWrap.contains(e.target)) closeHubToolsMenu();
  var analyticsWrap = document.getElementById("hubNavAnalyticsWrap");
  if (analyticsWrap && isHubAnalyticsMenuOpen() && !analyticsWrap.contains(e.target)) closeHubAnalyticsMenu();
});
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") {
    closePopup();
    closeHubToolsMenu();
    closeHubAnalyticsMenu();
    closeHubEarlyAccess();
  }
});

function licenseBannerText() {
  if (HUB_LICENSE && (HUB_LICENSE.plan !== "EARLY_ACCESS" || HUB_LICENSE.source !== "campaign")) return "";
  return "Full Statistico functionality is currently available during our Early Access period. We welcome your feedback.";
}

function syncHubLicenseBanner() {
  var host = document.getElementById("hubBrandBanner");
  var banner = document.getElementById("hubLicenseBanner");
  var text = licenseBannerText();
  if (!text || !host) {
    if (banner) banner.hidden = true;
    return;
  }
  if (!banner) {
    banner = document.createElement("div");
    banner.id = "hubLicenseBanner";
    banner.className = "hub-license-banner";
  }
  if (banner.parentElement !== host) host.appendChild(banner);
  if (!banner.querySelector(".hub-license-info")) {
    banner.innerHTML =
      '<span class="hub-license-badge">Early Access</span>' +
      '<button type="button" class="hub-license-info" aria-label="About Early Access">i</button>';
  }
  var info = banner.querySelector(".hub-license-info");
  if (info) info.setAttribute("data-st-tip", text);
  if (window.StatisticoTooltip && typeof window.StatisticoTooltip.refresh === "function") {
    window.StatisticoTooltip.refresh(banner);
  }
  banner.hidden = false;
}

function ensureHubEarlyAccessPanel() {
  var overlay = document.getElementById("hubEarlyOverlay");
  if (overlay) return overlay;
  overlay = document.createElement("div");
  overlay.id = "hubEarlyOverlay";
  overlay.className = "hub-early-overlay";
  overlay.setAttribute("aria-hidden", "true");
  overlay.innerHTML =
    '<div class="hub-early-card" role="dialog" aria-labelledby="hubEarlyTitle">' +
    '<div id="hubEarlyRequest">' +
    '<h2 id="hubEarlyTitle">Send feedback</h2>' +
    '<p>Tell us what is working and what is not. Your email is optional.</p>' +
    '<form id="hubEarlyForm">' +
    '<textarea id="hubEarlyMessage" rows="4" placeholder="Your feedback" required></textarea>' +
    '<input id="hubEarlyEmail" type="email" autocomplete="email" placeholder="Email (optional)" />' +
    '<div class="hub-early-actions">' +
    '<button type="button" class="hub-early-cancel" id="hubEarlyCancel">Not now</button>' +
    '<button type="submit" class="hub-early-submit" id="hubEarlySubmit">Send feedback</button>' +
    "</div>" +
    '<p class="hub-early-status" id="hubEarlyStatus" role="status"></p>' +
    "</form></div>" +
    '<div id="hubEarlySuccess" hidden>' +
    '<h2>Early Access activated</h2>' +
    '<p>You now have full access to Statistico.</p>' +
    '<div class="hub-early-actions">' +
    '<button type="button" class="hub-early-submit" id="hubEarlyDone">Continue</button>' +
    "</div></div></div>";
  document.body.appendChild(overlay);
  overlay.addEventListener("click", function (e) {
    if (e.target === overlay) closeHubEarlyAccess();
  });
  document.getElementById("hubEarlyCancel").addEventListener("click", closeHubEarlyAccess);
  document.getElementById("hubEarlyDone").addEventListener("click", closeHubEarlyAccess);
  document.getElementById("hubEarlyForm").addEventListener("submit", submitHubEarlyAccess);
  return overlay;
}

function showHubEarlyRequest() {
  var request = document.getElementById("hubEarlyRequest");
  var success = document.getElementById("hubEarlySuccess");
  var submit = document.getElementById("hubEarlySubmit");
  if (request) request.hidden = false;
  if (success) success.hidden = true;
  if (submit) submit.disabled = false;
}

function showHubEarlySuccess() {
  var request = document.getElementById("hubEarlyRequest");
  var success = document.getElementById("hubEarlySuccess");
  if (request) request.hidden = true;
  if (success) success.hidden = false;
}

function showHubEarlyAccess() {
  if (!HUB_LICENSE) return;
  var overlay = ensureHubEarlyAccessPanel();
  var status = document.getElementById("hubEarlyStatus");
  var email = document.getElementById("hubEarlyEmail");
  showHubEarlyRequest();
  if (status) status.textContent = "";
  if (email && HUB_LICENSE.email && !email.value) email.value = HUB_LICENSE.email;
  overlay.classList.add("open");
  overlay.setAttribute("aria-hidden", "false");
  if (email) email.focus();
}

function closeHubEarlyAccess() {
  var overlay = document.getElementById("hubEarlyOverlay");
  if (!overlay) return;
  overlay.classList.remove("open");
  overlay.setAttribute("aria-hidden", "true");
}

function applyEarlyAccessResponse(body) {
  var api = window.StatisticoHubEntitlement;
  var channel = {
    channel: HUB_LICENSE.channel || "appsource",
    scope: HUB_LICENSE.scope || "",
    defaultPlan: HUB_LICENSE.defaultPlan || "FREE",
    procedureAdvisor: HUB_LICENSE.procedureAdvisor !== false,
    licenseApi: HUB_LICENSE.licenseApi || ""
  };
  var resolved = api.resolveEntitlement({
    defaultPlan: channel.defaultPlan,
    apiResult: body,
    apiAttempted: true,
    cache: null,
    now: Date.now()
  });
  if (resolved.cacheRecord) api.writeStoredEntitlement(resolved.cacheRecord);
  installResolvedLicense(resolved, channel);
  syncClusterHeader();
  var input = document.getElementById("hubSearch");
  renderCategoryTiles(input ? input.value : "");
  syncHubLicenseBanner();
  return resolved;
}

function submitHubEarlyAccess(event) {
  if (event && event.preventDefault) event.preventDefault();
  var status = document.getElementById("hubEarlyStatus");
  var emailInput = document.getElementById("hubEarlyEmail");
  var submit = document.getElementById("hubEarlySubmit");
  var api = window.StatisticoHubEntitlement;
  var messageInput = document.getElementById("hubEarlyMessage");
  var message = String(messageInput && messageInput.value || "").trim();
  var email = api && typeof api.normalizeEmail === "function"
    ? api.normalizeEmail(emailInput ? emailInput.value : "")
    : String(emailInput && emailInput.value || "").trim().toLowerCase();
  if (!message) {
    if (status) status.textContent = "Enter your feedback.";
    return;
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    if (status) status.textContent = "That email does not look valid. You can leave it blank.";
    return;
  }
  if (status) status.textContent = "Sending…";
  if (submit) submit.disabled = true;
  var endpoint = (HUB_LICENSE && HUB_LICENSE.licenseApi) || "https://statistico-license.statistico-interactive.workers.dev/";
  function markSent() {
    if (messageInput) messageInput.value = "";
    if (emailInput) emailInput.value = "";
    if (status) status.textContent = "Sent.";
    if (submit) submit.disabled = false;
  }
  function showFeedbackStatus(text) {
    if (status) status.textContent = text;
    if (submit) submit.disabled = false;
  }
  fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "application/json" },
    body: JSON.stringify({ action: "feedback", message: message, email: email })
  })
    .then(function (res) { return res.json(); })
    .catch(function () { return {}; })
    .then(function (body) {
      if (body && body.ok === true) {
        markSent();
        return;
      }
      showFeedbackStatus("Feedback could not be sent. Please try again.");
    })
    .catch(function () {
      showFeedbackStatus("Feedback could not be sent. Please try again.");
    });
}

if (window.StatisticoHubEntitlement) {
  window.StatisticoHubEntitlement.openEarlyAccess = showHubEarlyAccess;
}

if (!HUB_USE_LEGACY_STRUCTURE && window.StatisticoHubFamily && document.getElementById("categoryTiles")) {
  document.documentElement.setAttribute("data-hub-nav", "family");
  restoreHubFamilyFromNavigation();
  renderCategoryTiles("");
}

Office.onReady(function(info) {
  if (info.host !== Office.HostType.Excel) {
    showError("This add-in is designed for Excel only.");
    return;
  }
  loadHubScopeConfigIfAny().then(function () {
    ACTIVE_ANALYTICS_SECTION = loadStoredAnalyticsSection();
    var available = getAvailableAnalyticsSections();
    if (ACTIVE_ANALYTICS_SECTION !== "all" && available.indexOf(ACTIVE_ANALYTICS_SECTION) < 0) {
      ACTIVE_ANALYTICS_SECTION = available[0] || "all";
    }
    restoreHubFamilyFromNavigation();
    syncClusterHeader();
    renderCategoryTiles("");
    syncHubLicenseBanner();
    if (window.StatisticoTooltip && typeof window.StatisticoTooltip.init === "function") {
      window.StatisticoTooltip.init();
      window.StatisticoTooltip.refresh();
    }
    loadModulesConfig()
      .then(function(list) {
        MODULES = ensureClusterModule(list);
      })
      .catch(function(err) {
        console.error("Hub config load failed:", err);
      });
  });
  window.addEventListener("blur", dismissHubButtonTooltips);
  document.addEventListener("pointermove", releaseHubButtonTooltips, true);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) dismissHubButtonTooltips();
  });
});
