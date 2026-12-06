---
name: statistico-ui-design
description: >-
  Keeps Statistico interfaces on the existing visual identity: dark navy/slate
  and light banking themes, shared type, cards, sidebar navigation, and
  Highcharts styling, including compact laptop and spacious ultrawide layouts.
  Use when changing layout, CSS, taskpane or dialog UI, charts, spacing,
  typography, or responsive behavior.
---

# Statistico UI design

Read the shared styles and change those tokens. Do not add a second palette, type scale, or navigation treatment.

- Preserve the existing Statistico visual identity.
- Maintain consistent colours, typography, cards, navigation and chart styling.
- Follow the established premium design conventions.
- Ensure responsive layouts for both laptop and ultrawide monitors.
- Avoid unnecessary scrolling, truncated panels and excessive explanatory text.
- Preserve existing functionality when improving layouts.

## Identity

Results dialogs take their theme from `statistico-analytics/dialogs/views/shared-header.css`.

- Dark: `--surface-0: #0E141B`, panels and plots `--surface-1` / `--surface-2` / `--surface-plot: #242C37`, modal `--surface-modal: #1A212B`, header band `--st-header-band: #18384B`, border `rgba(255, 255, 255, 0.14)`.
- Accents in `statistico-analytics/src/shared/css/main.css`: peach `rgb(255, 165, 120)`, sky `rgb(120, 200, 255)`, green `rgb(152, 195, 121)`.
- Light (`html[data-theme="light"]` in `shared-header.css` and `highcharts-theme.css`): canvas `#E8EEF4`, cards `#FFFFFF`, navy `#0D2137`, teal `#0E8A8A`. A dark-theme edit still has to leave the light theme readable.
- The Excel taskpane is a narrow column and keeps `src/shared/css/taskpane-light.css` and `taskpane-minimal.css` (orange `#f97316`). Do not restyle it as a results dialog, and do not restyle dialogs as the taskpane.

Typography and chart type use `dialogs/views/highcharts-theme.css`: system / Segoe UI stack, titles `1.2em`, labels `0.8em`, KPIs `1.5em`. Charts use that theme. Dark plot background stays `#242C37`.

Cards use the existing surface tokens, `--panel-radius: 10px`, and the shared header card classes. Sidebar navigation is `.sb-nav` on the header band.

## Laptop and ultrawide

The Lenovo laptop is the compact case. The Xiaomi ultrawide is the spacious case. Check both.

Where `shared-header.js` defines `_LAYOUT_DENSITY_LIMITS`, compact applies when the CSS viewport is under 1680px wide or 860px tall. Spacious is the large-monitor layout. Leaving compact uses 24px of hysteresis. Measure the CSS viewport, not the physical screen. `layout-density.css` only adjusts compact; spacious keeps the original layout. Both presentations use the same page, components, and state.

Where that density switch is absent, still check a laptop-height viewport and a wide viewport before finishing.

`dialogs/views/responsive-layout.css` fits the view without a page scrollbar. Prefer that fit. Scroll only inside a panel that already scrolls. Do not clip labels, shrink type below the shared scale, or add explanatory paragraphs. Controls and short statistical labels stay; tutorials do not.

A layout change keeps the same controls, state, and results. It does not change a calculation.

## Checks

Color or chrome edits must still satisfy:

- `statistico-analytics/dialogs/views/shared-dark-palette.test.js`
- `statistico-analytics/dialogs/views/light-contrast.test.js`

Run them from `statistico-analytics` with `npx jest` on those files. Do not weaken a test to make a new color pass.
