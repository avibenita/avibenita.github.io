const family = require("./hub-family-nav.js");

function catalog(ids, extra) {
  var out = {};
  ids.forEach(function (id) {
    out[id] = Object.assign({ hidden: false }, (extra && extra[id]) || {});
  });
  return out;
}

const ALL = [
  "univariate", "correlations", "pca", "factor", "hierarchical", "kmeans",
  "independent", "dependent", "anova", "contingency",
  "regression", "logistic", "mixed",
  "calc-power", "calc-precision", "calc-distribution-hub", "calc-cpk",
  "calc-erlang", "calc-erlang-sim",
  "pareto2080", "process-settings", "gage-rr", "capability-range",
  "survey-text", "split-index", "reliability",
  "prepare-data", "data-sampling", "multivariable", "publication-tables", "taylor", "ezpaste-open", "map-charts", "geographic-analysis",
  "meta-analysis"
];

describe("family home catalog", () => {
  test("groups analysis, calculators, and specialized applications", () => {
    const model = family.buildNavigationModel(catalog(ALL));
    expect(model.sections.map(function (section) { return section.label; })).toEqual([
      "Core statistical analysis",
      "Calculators & study planning",
      "Specialized applications"
    ]);
    expect(model.sections[0].families.map(function (row) { return row.id; })).toEqual([
      "explore", "multivariate", "compare", "model", "reporting"
    ]);
    expect(model.sections[0].families[4].moduleIds).toEqual([
      "prepare-data", "data-sampling", "publication-tables"
    ]);
    expect(model.sections[1].families.map(function (row) { return row.id; })).toEqual(["planning", "staffing"]);
    expect(model.sections[1].families[0].moduleIds).toEqual([
      "calc-power", "calc-precision", "calc-distribution-hub", "calc-cpk"
    ]);
    expect(model.sections[1].families[1].moduleIds).toEqual(["calc-erlang", "calc-erlang-sim"]);
    expect(model.sections[2].families.map(function (row) { return row.id; })).toEqual([
      "quality", "survey", "utilities"
    ]);
    expect(model.sections[2].families[2].moduleIds).toEqual([
      "taylor", "multivariable", "ezpaste-open", "geographic-analysis"
    ]);
    expect(model.sections[0].families[0].moduleIds).toEqual([
      "univariate", "correlations"
    ]);
    expect(model.sections[0].families[1].moduleIds).toEqual([
      "pca", "factor", "hierarchical", "kmeans"
    ]);
    expect(model.sections[0].families[2].moduleIds).toEqual([
      "independent", "dependent", "anova", "contingency", "meta-analysis"
    ]);
    expect(model.sections[0].families[3].moduleIds).toEqual(["regression", "logistic", "mixed"]);
    expect(model.sections[2].families[0].moduleIds).toEqual([
      "pareto2080", "process-settings", "gage-rr", "capability-range"
    ]);
    expect(model.sections[2].families[1].moduleIds).toEqual(["survey-text", "split-index", "reliability"]);
  });

  test("omits a family that has no displayable modules", () => {
    const source = catalog(ALL);
    ["univariate", "correlations", "pca", "factor", "hierarchical", "kmeans"].forEach(function (id) {
      source[id].hidden = true;
    });
    const model = family.buildNavigationModel(source);
    expect(model.sections[0].families.map(function (row) { return row.id; })).toEqual(["compare", "model", "reporting"]);
  });

  test("keeps a locked module and drops Survey when none of its modules are in the catalog", () => {
    const source = catalog(["univariate", "independent", "regression", "calc-power"], {
      regression: { locked: true }
    });
    const model = family.buildNavigationModel(source);
    expect(model.sections[0].families.map(function (row) { return row.id; })).toEqual(["explore", "compare", "model"]);
    expect(model.sections[0].families[2].moduleIds).toEqual(["regression"]);
    expect(model.sections[0].families[2].modules[0].locked).toBe(true);
    expect(model.sections[1].families.map(function (row) { return row.id; })).toEqual(["planning"]);
  });

  test("Survey stays when only Split Index is available", () => {
    const model = family.buildNavigationModel(catalog(["univariate", "split-index"]));
    const tools = model.sections[1].families;
    expect(tools.map(function (row) { return row.id; })).toEqual(["survey"]);
    expect(tools[0].moduleIds).toEqual(["split-index"]);
    expect(tools[0].modules[0].label).toBe("Split Index");
  });

  test("a late launch result is ignored after navigation moves on", () => {
    expect(family.shouldApplyLaunchResult(3, 3)).toBe(true);
    expect(family.shouldApplyLaunchResult(3, 4)).toBe(false);
  });
});

describe("family home markup", () => {
  const model = family.buildNavigationModel(catalog(ALL));

  test("home shows family cards with module buttons and a header roster", () => {
    const html = family.renderHomeHtml(model, null);
    expect(html).not.toContain("Choose an analysis or tool");
    expect(html).toContain("Core statistical analysis");
    expect(html).toContain("Calculators &amp; study planning");
    expect(html).toContain("Specialized applications");
    expect(html).not.toContain("Planning, quality");
    expect(html).toContain("Explore &amp; summarize");
    expect(html).not.toContain("Descriptive &amp; relationship analysis");
    expect(html).toContain("Multivariate exploration");
    expect(html).not.toContain("Structure, dimensions &amp; patterns");
    expect(html).toContain('onclick="launchHubFamilyModule(\'univariate\')"');
    expect(html).toContain('onclick="launchHubFamilyModule(\'survey-text\')"');
    expect(html).toContain(">501-Survey Text Explorer<");
    expect(html).toContain('onclick="launchHubFamilyModule(\'split-index\')"');
    expect(html).toContain(">502-Split Index<sup>TM</sup>");
    expect(html).toContain(">301-Pareto Analysis<sup>TM</sup>");
    expect(html).toContain(">703-EzPaste<sup>TM</sup>");
    expect(html).not.toContain("hub-family-info");
    expect(html).not.toContain("hub-family-help");
    expect(html).not.toContain("fa-circle-info");
    expect(html).not.toContain("Survey Summaries");
    expect(html).toContain('class="hub-family-roster" aria-hidden="true"><span class="hub-family-roster-label">Included modules</span><span>Univariate</span><span>Correlations</span>');
    expect(html.indexOf(">Explore &amp; summarize<")).toBeLessThan(html.indexOf('class="hub-family-roster-label">Included modules</span><span>Univariate</span>'));
    expect(html.indexOf('class="hub-family-roster-label">Included modules</span><span>Univariate</span>')).toBeLessThan(html.indexOf(">101-Univariate<"));
    expect(html).toContain(">108-Paired / Repeated Measures<");
    expect(html).not.toContain('title="Paired / Repeated Measures"');
    expect(html).toContain(">Across studies<");
    expect(html).toContain(">111-Meta-analysis<");
    expect(html).toContain("Combine effect estimates across studies.");
    expect(html.indexOf(">110-Contingency Tables<")).toBeLessThan(html.indexOf(">Across studies<"));
    expect(html.indexOf(">Across studies<")).toBeLessThan(html.indexOf(">111-Meta-analysis<"));
    expect(html).not.toContain("Summaries &amp; relationships");
    expect(html).toContain('class="hub-family-divider"><span>Components &amp; factors</span>');
    expect(html).toContain('class="hub-family-divider"><span>Clustering</span>');
    expect(html).toContain(">Explore &amp; summarize<");
    expect(html).not.toContain("100-Explore");
    expect(html).not.toContain("200-Multivariate");
    expect(html.indexOf(">101-Univariate<")).toBeLessThan(html.indexOf(">102-Correlations<"));
    expect(html.indexOf(">102-Correlations<")).toBeLessThan(html.indexOf("Multivariate exploration"));
    expect(html.indexOf("Multivariate exploration")).toBeLessThan(html.indexOf("Components &amp; factors"));
    expect(html.indexOf("Components &amp; factors")).toBeLessThan(html.indexOf(">103-PCA<"));
    expect(html.indexOf(">104-Factor Analysis<")).toBeLessThan(html.indexOf(">Clustering<"));
    expect(html.indexOf(">Clustering<")).toBeLessThan(html.indexOf(">105-Hierarchical Clustering<"));
    expect(html.indexOf(">105-Hierarchical Clustering<")).toBeLessThan(html.indexOf(">106-K-means<"));
    expect(html.indexOf(">107-Independent Groups<")).toBeLessThan(html.indexOf(">108-Paired / Repeated Measures<"));
    expect(html.indexOf(">108-Paired / Repeated Measures<")).toBeLessThan(html.indexOf(">109-ANOVA<"));
    expect(html).toContain('aria-expanded="false" aria-controls="hub-family-body-explore"');
    expect(html).toContain('class="hub-family-body" id="hub-family-body-explore" hidden');
    expect(html).toContain('aria-expanded="false" aria-controls="hub-family-body-multivariate"');
    expect(html).toContain('class="hub-family-body" id="hub-family-body-multivariate" hidden');
    expect(html.indexOf("Explore &amp; summarize")).toBeLessThan(html.indexOf("Multivariate exploration"));
    expect(html.indexOf("Multivariate exploration")).toBeLessThan(html.indexOf("Compare groups"));
    expect(html.indexOf("Model outcomes")).toBeLessThan(html.indexOf("Data &amp; reporting"));
    expect(html.indexOf("Data &amp; reporting")).toBeLessThan(html.indexOf(">601-Prepare Data<"));
    expect(html.indexOf(">601-Prepare Data<")).toBeLessThan(html.indexOf(">602-Data Sampling<"));
    expect(html.indexOf(">602-Data Sampling<")).toBeLessThan(html.indexOf(">603-Publication Tables<"));
    expect(html.indexOf(">603-Publication Tables<")).toBeLessThan(html.indexOf("Calculators &amp; study planning"));
    expect(html).not.toContain("500-Calculators");
    expect(html.indexOf("Calculators &amp; study planning")).toBeLessThan(html.indexOf('Included modules</span><span>Power &amp; Sample Size</span><span>Precision Planning</span><span>Probability Distributions</span><span>CPk Calculator</span>'));
    expect(html.indexOf('Included modules</span><span>Power &amp; Sample Size</span>')).toBeLessThan(html.indexOf(">201-Power &amp; Sample Size<"));
    expect(html.indexOf(">201-Power &amp; Sample Size<")).toBeLessThan(html.indexOf(">204-CPk Calculator<"));
    expect(html.indexOf(">CPk Calculator<")).toBeLessThan(html.indexOf("Call center staffing"));
    expect(html.indexOf("Call center staffing")).toBeLessThan(html.indexOf("Specialized applications"));
    expect(html).toContain('class="hub-launcher-section" data-section="analysis"');
    expect(html).toContain('class="hub-launcher-stack" data-section="planning"');
    expect(html).toContain('class="hub-launcher-stack" data-section="applications"');
    expect(html).not.toContain("data-family-static");
    expect(html).toContain("toggleHubFamilyCard('planning')");
    expect(html).toContain('class="hub-family-body" id="hub-family-body-planning" hidden');
    expect(html).toContain(">401-Erlang C model<");
    expect(html).toContain(">402-Simulations<");
    expect(html.indexOf("Specialized applications")).toBeLessThan(html.indexOf("Quality &amp; process improvement"));
    expect(html.indexOf("Quality &amp; process improvement")).toBeLessThan(html.indexOf("Survey analysis"));
    expect(html.indexOf("Survey analysis")).toBeLessThan(html.indexOf(">Utilities<"));
    expect(html.indexOf(">Utilities<")).toBeLessThan(html.indexOf(">701-Taylor Diagram<"));
    expect(html.indexOf(">701-Taylor Diagram<")).toBeLessThan(html.indexOf(">702-Special Charts<"));
    expect(html.indexOf(">702-Special Charts<")).toBeLessThan(html.indexOf(">703-EzPaste<sup>TM</sup>"));
    expect(html.indexOf(">703-EzPaste<sup>TM</sup>")).toBeLessThan(html.indexOf(">704-Geographic Analysis<"));
    expect(html).not.toContain("Map Charts");
    expect(html).not.toContain("705-Geographic Analysis");
  });

  test("a module hover title adds the catalog purpose", () => {
    const source = catalog(ALL, {
      "prepare-data": { description: "Scan the Active Range, then recode, compute, filter, and reshape into a new worksheet." }
    });
    const html = family.renderHomeHtml(family.buildNavigationModel(source), null);
    expect(html).toContain('data-purpose="Scan the Active Range, then recode, compute, filter, and reshape into a new worksheet."');
    expect(html).toContain('</button><button type="button" class="hub-family-note"');
    expect(html).toContain('data-st-tip="Scan the Active Range, then recode, compute, filter, and reshape into a new worksheet."');
    expect(html).toContain('data-st-tip-place="above"');
    expect(html).toContain('<span class="hub-family-tip" role="tooltip">Scan the Active Range, then recode, compute, filter, and reshape into a new worksheet.</span>');
    expect(html).not.toContain('title="Scan the Active Range, then recode, compute, filter, and reshape into a new worksheet."');
    expect(html).toContain(">601-Prepare Data<");
  });

  test("a family page lists only that family's catalog rows and can return home", () => {
    const html = family.renderFamilyHtml(family.getFamilySpec("model"), [
      { id: "regression", label: "Linear Regression", description: "Coefficients and diagnostics" },
      { id: "logistic", label: "Logistic Regression", description: "Binary outcomes" },
      { id: "mixed", label: "Mixed-Effects Models", description: "Random effects" }
    ], null);
    expect(html).toContain("← All families");
    expect(html).toContain("Model outcomes");
    expect(html).toContain("Estimate effects and make predictions.");
    expect(html).toContain("Linear Regression");
    expect(html).toContain('onclick="launchHubFamilyModule(\'regression\')"');
    expect(html).not.toContain("Univariate");
  });

  test("an empty open family keeps All families and explains that nothing is available", () => {
    const html = family.renderFamilyHtml(family.getFamilySpec("quality"), [], null);
    expect(html).toContain("← All families");
    expect(html).toContain("No modules are available in this family");
    expect(html).not.toContain("launchHubFamilyModule");
  });

  test("a failed open stays on the family page with a retry", () => {
    const html = family.renderFamilyHtml(family.getFamilySpec("model"), [
      { id: "regression", label: "Linear Regression", description: "Coefficients" }
    ], { moduleId: "regression", label: "Linear Regression" });
    expect(html).toContain("Linear Regression could not be opened.");
    expect(html).toContain('onclick="retryHubFamilyModule(\'regression\')"');
    expect(html).toContain("← All families");
  });

  test("opening an input dismisses a visible family tooltip until the pointer moves again", () => {
    const fs = require("fs");
    const path = require("path");
    const html = document.createElement("html");
    const body = document.createElement("body");
    html.appendChild(body);
    body.innerHTML = '<button class="hub-family-note">i<span class="hub-family-tip">Compare paired measurements.</span></button><span class="hub-family-roster is-placed">Included modules</span>';
    const hide = jest.fn();
    const doc = {
      documentElement: html,
      body: body,
      activeElement: body,
      hasFocus: function () { return true; },
      querySelectorAll: function (sel) { return html.querySelectorAll(sel); },
      defaultView: { StatisticoTooltip: { hide: hide } }
    };
    family.dismissLaunchTooltips(doc, 1000);
    expect(html.classList.contains("hub-tips-dismissed")).toBe(true);
    expect(html.querySelector(".hub-family-roster").classList.contains("is-placed")).toBe(false);
    expect(hide).toHaveBeenCalled();
    expect(family.releaseLaunchTooltips(doc, 1500)).toBe(false);
    doc.hasFocus = function () { return false; };
    expect(family.releaseLaunchTooltips(doc, 2000)).toBe(true);
    expect(html.classList.contains("hub-tips-dismissed")).toBe(false);
    const source = fs.readFileSync(path.join(__dirname, "hub-app-apps.js"), "utf8");
    expect(source).toContain("html.hub-tips-dismissed .hub-family-note:hover .hub-family-tip");
    expect(source).toContain("dismissLaunchTooltips");
    expect(source).toContain(".hub-launcher-stack[data-section='analysis'] .hub-family-card{--hub-family-accent:#78c8ff;}");
    expect(source).toContain(".hub-launcher-stack[data-section='planning'] .hub-family-card{--hub-family-accent:#ffa578;}");
    expect(source).toContain(".hub-launcher-stack[data-section='applications'] .hub-family-card{--hub-family-accent:#98c379;}");
  });
});
