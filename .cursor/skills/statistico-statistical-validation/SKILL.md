---
name: statistico-statistical-validation
description: >-
  Validates Statistico statistical formulas, algorithms, and numerical results,
  including assumptions, degrees of freedom, confidence intervals, effect sizes,
  and p-values, against the module's existing reference. Use when changing or
  checking a statistic, test, power calculation, interval, effect size, or
  missing-data behavior. Does not silently replace an established method.
---

# Statistico statistical validation

Keep full internal precision. Round only the value that is displayed. `statistico-standards.mdc` states that rule; do not restate a different rounding policy here.

- Validate statistical formulas, algorithms and numerical results.
- Verify assumptions, degrees of freedom, confidence intervals, effect sizes and p-values.
- Compare results against trusted statistical reference implementations when applicable.
- Test edge cases and missing values.
- Clearly distinguish exact calculations from approximations.
- Never silently change an established statistical methodology.

## Method

Do not change an estimator, test, degrees-of-freedom formula, interval, or effect-size definition unless the task explicitly says so. When it does, name the old method, the new method, and why in the completion report. A layout, rounding, or refactor edit is not permission to change the method.

Client distributions go through jStat. Power for the noncentral F is the series in `statistico-analytics/dialogs/views/shared-power-analysis.js`. Keep its existing labels: exact noncentral F (including the G*Power one-way and fixed-regression forms) stays labeled exact; rank-based planning that maps ε² to Cohen's f, and any finite-series cutoff, stays labeled an approximation. Say which one a result is.

Percentiles in `dialogs/views/univariate/Ressources/hypothesis-testing-engine.js` follow Excel `PERCENTILE.INC` / R quantile type 7. Do not switch the quantile type.

Compare against the reference that module already names (G*Power, Excel, R). If it names none, use R or the published formula, record which one, and record the numeric tolerance. Where a client path and a `cloud-functions/` path compute the same statistic, compare both. Do not change only one of them and leave the other as the published number.

Run the module's existing `*.test.js` or `*.test.cjs` from `statistico-analytics` with `npx jest` on that file. Extend the suite for the change. Do not replace it with a single happy-path check.

Include empty input, all values missing, n too small for the model, degrees of freedom at or below zero, zero variance, ties, complete separation, and a single group when the procedure can encounter them. Keep the module's current rule for omitting missing values.

An exact closed form or the module's exact noncentral F is exact. A series cutoff, a normal or Welch approximation, a mapped effect size, or a planning curve marked approximate in the code is an approximation. Report it as such, with the reference and the tolerance.
