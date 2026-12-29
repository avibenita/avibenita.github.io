#!/usr/bin/env bash
# Recreate the public URL paths from the organized source tree.
# GitHub Pages and Excel still request /statistico-calculators and
# /statistico-analytics/dialogs/views/<tool>. Those directories are not
# stored in git; this script rebuilds them before deploy.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

rm -rf statistico-calculators
mkdir -p statistico-calculators
cp -a specialized-tools/calculators/. statistico-calculators/

materialize_tool() {
  local name="$1"
  local src="specialized-tools/${name}"
  if [ -d "${src}/dialogs" ]; then
    rm -rf "statistico-analytics/dialogs/views/${name}"
    mkdir -p "statistico-analytics/dialogs/views/${name}"
    cp -a "${src}/dialogs/." "statistico-analytics/dialogs/views/${name}/"
    # Source files sit in specialized-tools/<tool>/dialogs (3 deep).
    # The public copy sits in statistico-analytics/dialogs/views/<tool> (4 deep).
    # Rewrite the shared-asset paths so the published page can load them.
    find "statistico-analytics/dialogs/views/${name}" -type f \( -name '*.html' -o -name '*.js' -o -name '*.css' \) -print0 |
      while IFS= read -r -d '' file; do
        sed -i \
          -e 's#\.\./\.\./\.\./statistico-analytics/dialogs/views/#../#g' \
          -e 's#\.\./\.\./\.\./statistico-analytics/dialogs/shared/#../../shared/#g' \
          -e 's#\.\./\.\./\.\./statistico-analytics/src/#../../../src/#g' \
          -e 's#\.\./\.\./map-charts/dialogs/#../map-charts/#g' \
          "$file"
      done
  fi
  if [ -d "${src}/taskpane" ]; then
    rm -rf "statistico-analytics/taskpane/${name}"
    mkdir -p "statistico-analytics/taskpane/${name}"
    cp -a "${src}/taskpane/." "statistico-analytics/taskpane/${name}/"
  fi
}

for name in pareto prepare publication-tables multivariable segmentation process-settings gage-rr map-charts geographic-analysis; do
  materialize_tool "$name"
done

test -f statistico-calculators/power-sample-size-calculator/PowerCalculator.html
test -f statistico-analytics/dialogs/views/pareto/pareto-input.html
grep -q 'href="../shared-config.css' statistico-analytics/dialogs/views/pareto/pareto-input.html
grep -q 'src="../../shared/column-type.js' statistico-analytics/dialogs/views/pareto/pareto-input.html
if grep -q '\.\./\.\./\.\./statistico-analytics/' statistico-analytics/dialogs/views/pareto/pareto-input.html; then
  echo "Pareto input still uses the source-tree asset path" >&2
  exit 1
fi
test -f statistico-analytics/dialogs/views/process-settings/process-settings-input.html
grep -q 'src="../../../src/shared/js/core/regression-compute.js"' statistico-analytics/dialogs/views/process-settings/process-settings-input.html
if grep -q 'statistico-analytics/src/' statistico-analytics/dialogs/views/process-settings/process-settings-input.html; then
  echo "Process Settings input still points regression-compute at the source-tree path" >&2
  exit 1
fi
test -f statistico-analytics/dialogs/views/process-settings/process-settings.html
test -f statistico-analytics/dialogs/views/process-settings/process-settings-engine.js
test -f statistico-analytics/dialogs/views/gage-rr/gage-rr.html
test -f statistico-analytics/dialogs/views/gage-rr/gage-rr-engine.js
test -f statistico-analytics/dialogs/views/map-charts/map-charts.html
test -f statistico-analytics/dialogs/views/map-charts/map-charts-engine.js
test -f statistico-analytics/dialogs/views/geographic-analysis/geographic-analysis.html
test -f statistico-analytics/dialogs/views/geographic-analysis/geographic-analysis-input.html
test -f statistico-analytics/dialogs/views/geographic-analysis/geographic-analysis-engine.js
test -f statistico-analytics/taskpane/prepare/prepare-intent.js
