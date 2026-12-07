# Factor Analysis enhancement plan

Master plan for the Factor Analysis module. Source specification: `Cursor100.html` (Factor Structure Explorer). Standards: `.cursor/rules/statistico-standards.mdc`.

Do not add a seventh main tab. Reuse `factor-live.js` and the six existing views. Do not change the original Excel data during exploration. Do not change statistical algorithms unless a task below is explicitly marked **Needs validation**.

## Resume here

**Last completed:** Four-view layout (2026-12-06). Residual cells, the pair count, and RMSR share the engine reproduced matrix. Variance, score scaling, omega, Heywood, and the fit index are labeled as what the engine already computes. Interpretation, diagnostics, and factor scores use the card and two-panel layouts. Live script token: `factor-live.js?v=20261207name`.

**Next task:** Phase 2.3 — variable exclusion impact. Pattern versus structure matrices stay unchanged until that split is validated.

## Audit summary

| Area | Status |
|---|---|
| Six tabs: Suitability, Extraction, Structure and Rotation, Interpretation, Diagnostics, Factor Scores | Done |
| Live session in `factor-live.js` (`k`, method, rotation, dropped variables, dropped cases) shared by the views it repaints | Done |
| Draggable scree cutoff and bar click refit loadings, communalities, cross-loadings, factor correlations, residuals, interpretation, and scores | Done |
| Kaiser line and Horn parallel-analysis curve on the scree plot; Kaiser is not the only retention control | Done |
| Rotation switch (Varimax, Promax, Oblimin, unrotated) refits the current solution | Done |
| MSA checkboxes exclude a variable and restore it; the source data is unchanged | Done |
| Loading cutoff slider highlights the matrix and classifies assignments. Communality flags at 0.20 and 0.30 stay separate | Done |
| Fixed −1 to +1 correlation scale; MSA sorted weakest first; MSA and anti-image close each other | Done |
| Data Summary above Precheck Metrics, one row when it fits | Done |
| Residual heatmap, communality chart, Heywood flag, score scatter, ellipse, 3D toggle, case refit, score export | Residual display uses the same matrix as RMSR. Score scaling reports the estimated scale. Ellipse is labeled Hotelling |
| Active Solution Bar on every tab, with reset | Done in Phase 1 |
| Threshold counters and category filter | Done in Phase 1 |
| Factor Structure Map (responsive factor cards, or the rotated loadings matrix) | Done |
| Side-by-side factor-count comparison | Done. Two, three, and four factors, with Use to activate |
| One rotation control | Done. The Structure and Rotation toolbar holds the only rotation select |
| Side-by-side rotation comparison | Done. Collapsed on Structure and Rotation. Factors are aligned to the active rotation |
| Variable-impact before/after card | Not started |
| Compact interpretation cards and collapsed AI prompt tools | Done. Undefined factors are not given a construct name |
| Linked score selection, case profile, by-group centroids | Not started |
| Bootstrap stability | Not started. **Needs validation** before any implementation |
| Principal axis factoring as the default extraction method | Not changed. **Needs validation** |

## Phase 1 — Foundation

- [x] Audit existing functionality
- [x] Centralized active solution state (`factor-live.js` session, including a stored baseline)
- [x] Persistent solution indicator on all six tabs (method, rotation, factor count, active/original variables, active/original observations, baseline or exploratory, reset)
- [x] Remove the extra KMO / Bartlett strip above the scree so the plot keeps the space
- [x] Interactive factor retention (already in the scree; still refits the active solution)
- [x] Loading threshold counters: clearly assigned, cross-loading, unassigned, defining variables per factor
- [x] Threshold category filter for the loading matrix and the structure map
- [x] Threshold changes do not re-estimate the model
- [x] Factor Structure Map: factor nodes, variable nodes, thickness from absolute loading, dashed negative loadings, click to isolate, Matrix / Structure map modes
- [ ] Physical check on the Lenovo 14-inch display and the Xiaomi ultrawide (sticky bar, map scroll, no new horizontal page scroll)

## Phase 2 — Analytical exploration

- [x] Compare two-, three-, and four-factor solutions and activate one of them
- [x] Align factor order and sign before comparing loadings
- [x] One rotation control (the Structure Overview dropdown; the duplicate button row is removed)
- [x] Optional side-by-side rotation comparison, including rotation-sensitive variables
- [ ] For oblique rotations, label Pattern, Structure, and Factor Correlation matrices separately. **Needs validation** if the current oblique output is only one loadings matrix
- [ ] Variable exclusion impact: KMO change, MSA, Bartlett, recommended factors, correlation structure, one-click restore of every variable
- [ ] Residual heatmap: fixed diverging scale, adjustable threshold, count and percent of large residuals, cell detail (observed, reproduced, residual), link to the variable in Structure and Rotation
- [ ] Reproduced correlations for common-factor models use loadings and factor correlations. **Needs validation** before changing the current residual formula
- [ ] Communality bars stacked with uniqueness, sort, low-communality threshold, link to the loading profile, exclude from the bar
- [ ] Do not clip Heywood cases into a valid range
- [ ] Compact interpretation cards; edited factor names stay consistent
- [ ] No substantive automatic name when a factor has too few defining variables
- [ ] AI payload is the active solution; prompt tools sit in a collapsed section; stale AI output is cleared after a refit

## Phase 3 — Advanced exploration

- [ ] Rectangle, bin, and multi-case selection synced across scatter, histogram, and the score table
- [ ] Export the selected cases
- [ ] Case factor profile: scores, relative position, original values, scoring method
- [ ] By-group colour, centroids, and distributions on one estimated model
- [ ] Separate group-specific factor structures only with alignment. **Needs validation**
- [ ] Observation impact: refit without selected cases and compare loadings, communalities, correlations, and retention advice
- [ ] Bootstrap factor stability. **Needs validation**. Do not start until the resampling path exists and is checked

## Statistical guardrails

Leave these alone unless a checked task says to change them:

- PCA versus common factor analysis (do not switch the default to principal axis factoring until that estimator is validated)
- Communalities under oblique rotation
- Reproduced correlations
- Do not add rotated variances across correlated factors and call the sum “variance explained”
- Missing-data counts and the active sample size
- Reliability formulas
- Factor-score method labels

## Specification

### Objective

Turn Factor Analysis into a Factor Structure Explorer. Keep the six tabs. Apply Statistico visual standards. Exploratory edits never write back to the Excel sheet.

### Active solution

The bar shows extraction, rotation, retained factors, active/original variables, active/original observations, and baseline versus exploratory. Reset restores the ingested solution. Compare solutions is Phase 2. Model changes refit every dependent view. Threshold and map focus do not refit.

### Suitability

Compact Data Summary and Precheck Metrics. Sort MSA and highlight weak variables. Optional hierarchical reorder of the correlation matrix is still open. Heatmap scale is −1 to +1. MSA and anti-image are collapsible. Variable impact comparison is Phase 2; exclusion itself already refits.

### Extraction

Scree retention stays. Changing the factor count updates variance, loadings, communalities, cross-loadings, factor correlations, residuals, interpretation, and scores. Show Kaiser, parallel analysis, and the user cutoff without treating Kaiser as proof of the number of factors. Side-by-side count comparison is Phase 2.

### Structure and Rotation

Matrix and Structure Map are modes of this tab, not a new tab. The map updates with threshold, rotation, and factor count. Positive loadings are solid; negative loadings are dashed. Cross-loadings are lighter secondary lines. Rotation comparison and “compare without this variable” are Phase 2.

### Interpretation, diagnostics, scores

See the Phase 2 and Phase 3 lists. Bootstrap stability stays out until it can be validated.
