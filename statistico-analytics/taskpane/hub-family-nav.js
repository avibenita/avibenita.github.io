/* global globalThis */
/**
 * Family-first task-pane home.
 *
 * The previous cluster accordion (Statistical Methods, Interactive Calculators,
 * Specialized Tools) stays in hub-app-apps.js. Set HUB_USE_LEGACY_STRUCTURE
 * there to show it again. This file only decides which catalog modules appear
 * in the family home and how those rows are marked up.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.StatisticoHubFamily = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var RETURN_FAMILY_KEY = "statistico.hub.returnFamily";

  var HOME_FAMILIES = [
    {
      id: "explore",
      code: 100,
      label: "Explore & summarize",
      tagline: "See what’s in your data.",
      help: "Start with Univariate for one variable or Correlations for associations.",
      icon: "fa-chart-bar",
      accent: "explore",
      modules: [
        { id: "univariate", label: "Univariate", code: 101 },
        { id: "correlations", label: "Correlations", code: 102 }
      ]
    },
    {
      id: "multivariate",
      code: 200,
      label: "Multivariate exploration",
      tagline: "Find dimensions and groups across many variables.",
      help: "Use PCA or Factor Analysis to study patterns across variables, and clustering to group similar observations.",
      icon: "fa-circle-nodes",
      accent: "multivariate",
      modules: [
        { divider: "Components & factors" },
        { id: "pca", label: "PCA", code: 103 },
        { id: "factor", label: "Factor Analysis", code: 104 },
        { divider: "Clustering" },
        { id: "hierarchical", label: "Hierarchical Clustering", code: 105 },
        { id: "kmeans", label: "K-means", code: 106 }
      ]
    },
    {
      id: "compare",
      code: 300,
      label: "Compare groups & conditions",
      tagline: "Check whether groups or measurements differ.",
      help: "Use independent groups for different people or units, and paired or repeated measures for the same subjects. Use contingency tables for categorical counts. Those compare groups or conditions within a study. Meta-analysis combines effect estimates across studies.",
      icon: "fa-scale-balanced",
      accent: "compare",
      modules: [
        { id: "independent", label: "Independent Groups", code: 107 },
        { id: "dependent", label: "Paired / Repeated Measures", code: 108 },
        { id: "anova", label: "ANOVA", code: 109 },
        { id: "contingency", label: "Contingency Tables", code: 110 },
        { divider: "Across studies" },
        { id: "meta-analysis", label: "Meta-analysis", code: 111, description: "Combine effect estimates across studies." }
      ]
    },
    {
      id: "model",
      code: 400,
      label: "Model outcomes",
      tagline: "Estimate effects and make predictions.",
      help: "Choose linear regression for a numeric outcome and logistic regression for a binary outcome. Choose a mixed model when numeric observations are grouped or repeated.",
      icon: "fa-chart-line",
      accent: "model",
      modules: [
        { id: "regression", label: "Linear Regression", code: 112 },
        { id: "logistic", label: "Logistic Regression", code: 113 },
        { id: "mixed", label: "Mixed Models", code: 114 }
      ]
    }
  ];

  var MORE_TOOLS = [
    {
      id: "planning",
      code: 500,
      label: "Calculators & study planning",
      tagline: "Plan a study or calculate from assumptions.",
      help: "Power, precision, and probability calculators start from assumptions rather than a worksheet range. The CPk calculator estimates capability from specification limits, the mean, and the standard deviation.",
      icon: "fa-calculator",
      accent: "planning",
      modules: [
        { id: "calc-power", label: "Power & Sample Size", code: 201 },
        { id: "calc-precision", label: "Precision Planning", code: 202 },
        { id: "calc-distribution-hub", label: "Probability Distributions", code: 203 },
        { id: "calc-cpk", label: "CPk Calculator", code: 204, description: "Cp and Cpk from limits, mean, and standard deviation." }
      ]
    },
    {
      id: "staffing",
      code: 700,
      label: "Call center staffing",
      tagline: "Estimate how many agents a service level needs.",
      help: "Use the Erlang C model for a steady-state staffing estimate. Use Simulations when handle time or abandonment should be simulated.",
      icon: "fa-headset",
      accent: "staffing",
      modules: [
        { id: "calc-erlang", label: "Erlang C model", code: 401 },
        { id: "calc-erlang-sim", label: "Simulations", code: 402 }
      ]
    },
    {
      id: "quality",
      code: 600,
      label: "Quality & process improvement",
      tagline: "Prioritize problems and assess process performance.",
      help: "Start with Pareto to identify the largest contributors. Use Gage R&R to assess the measurement system, capability to compare a process with specifications, and optimization to compare candidate settings. Pareto is a proprietary innovation.",
      icon: "fa-sliders",
      accent: "quality",
      modules: [
        { id: "pareto2080", label: "Pareto Analysis", code: 301, mark: true },
        { id: "process-settings", label: "Process Optimization", code: 302 },
        { id: "gage-rr", label: "Gage R&R", code: 303 },
        { id: "capability-range", label: "Process Capability", code: 304 }
      ]
    },
    {
      id: "survey",
      code: 800,
      label: "Survey analysis",
      tagline: "Read open-ended comments, see what separates groups, and check multi-item scales.",
      help: "Use Survey Text Explorer for one open-ended question. Use Split Index to see which factors differentiate two respondent groups. Use scale reliability to assess consistency among items intended to measure the same construct. Split Index is a proprietary innovation.",
      icon: "fa-list-check",
      accent: "survey",
      modules: [
        { id: "survey-text", label: "Survey Text Explorer", code: 501 },
        { id: "split-index", label: "Split Index", code: 502, mark: true },
        { id: "reliability", label: "Scale Reliability", code: 503 }
      ]
    },
    {
      id: "reporting",
      code: 600,
      label: "Data & reporting",
      tagline: "Prepare data and share results.",
      help: "Use Prepare Data before analysis, and Data Sampling to draw a reproducible subset. Use Publication Tables to share outputs.",
      icon: "fa-table",
      accent: "reporting",
      modules: [
        { id: "prepare-data", label: "Prepare Data", code: 601 },
        { id: "data-sampling", label: "Data Sampling", code: 602 },
        { id: "publication-tables", label: "Publication Tables", code: 603 }
      ]
    },
    {
      id: "utilities",
      code: 700,
      label: "Utilities",
      tagline: "View and move results.",
      help: "Taylor Diagram compares each series with a reference and keeps the full correlation matrix beside it. Use Map Charts for state and country maps. Geographic Analysis summarizes records by US state or world country. Bubble Charts and EzPaste are utilities for viewing and moving results. EzPaste is a proprietary innovation.",
      icon: "fa-wrench",
      accent: "utilities",
      modules: [
        { id: "taylor", label: "Taylor Diagram", code: 701, description: "Compare each series with a reference using correlation, spread, and centered RMSE." },
        { id: "multivariable", label: "Bubble Charts", code: 702 },
        { id: "ezpaste-open", label: "EzPaste", code: 703, mark: true },
        { id: "map-charts", label: "Map Charts", code: 704 },
        { id: "geographic-analysis", label: "Geographic Analysis", code: 705 }
      ]
    }
  ];

  var LAUNCHER_SECTIONS = [
    { id: "analysis", label: "Core statistical analysis", familyIds: ["explore", "multivariate", "compare", "model", "reporting"] },
    { id: "planning", label: "Calculators & study planning", familyIds: ["planning", "staffing"] },
    { id: "applications", label: "Specialized applications", familyIds: ["quality", "survey", "utilities"] }
  ];

  function indexedName(code, label) {
    var name = String(label == null ? "" : label);
    if (code == null || code === "") return name;
    return String(code) + "-" + name;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function jsId(value) {
    return String(value || "").replace(/[^a-zA-Z0-9_-]/g, "");
  }

  function allFamilySpecs() {
    return HOME_FAMILIES.concat(MORE_TOOLS);
  }

  function getFamilySpec(id) {
    var all = allFamilySpecs();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id) return all[i];
    }
    return null;
  }

  function specModules(spec) {
    return (spec.modules || []).map(function (entry) {
      if (entry && entry.divider) return { divider: entry.divider };
      if (typeof entry === "string") return { id: entry, label: entry };
      return { id: entry.id, label: entry.label || entry.id, code: entry.code, description: entry.description || "", mark: !!entry.mark };
    });
  }

  function visibleModules(spec, catalog) {
    var modules = [];
    var pendingDivider = null;
    specModules(spec).forEach(function (entry) {
      if (entry.divider) {
        pendingDivider = entry;
        return;
      }
      var row = catalog && catalog[entry.id];
      if (!row || row.hidden) return;
      if (pendingDivider) {
        modules.push({ divider: pendingDivider.divider });
        pendingDivider = null;
      }
      modules.push({
        id: entry.id,
        label: entry.label,
        code: entry.code,
        description: entry.description || row.description || "",
        mark: !!entry.mark,
        locked: !!row.locked,
        comingSoon: !!row.comingSoon
      });
    });
    return modules;
  }

  function packFamily(spec, catalog) {
    var modules = visibleModules(spec, catalog);
    return {
      id: spec.id,
      code: spec.code,
      label: spec.label,
      description: spec.tagline || "",
      subtitle: spec.subtitle || "",
      tagline: spec.tagline || "",
      help: spec.help || "",
      icon: spec.icon,
      accent: spec.accent || spec.id,
      direct: !!spec.direct,
      moduleIds: modules.filter(function (mod) { return mod.id; }).map(function (mod) { return mod.id; }),
      modules: modules
    };
  }

  function buildNavigationModel(catalog) {
    var packed = {};
    allFamilySpecs().forEach(function (spec) {
      var family = packFamily(spec, catalog);
      if (family.moduleIds.length) packed[family.id] = family;
    });
    var sections = LAUNCHER_SECTIONS.map(function (section) {
      return {
        id: section.id,
        label: section.label,
        families: section.familyIds.map(function (id) { return packed[id]; }).filter(Boolean)
      };
    }).filter(function (section) { return section.families.length > 0; });
    return {
      sections: sections,
      families: HOME_FAMILIES.map(function (spec) { return packed[spec.id]; }).filter(Boolean),
      more: MORE_TOOLS.map(function (spec) { return packed[spec.id]; }).filter(Boolean)
    };
  }

  function shouldApplyLaunchResult(launchEpoch, currentEpoch) {
    return launchEpoch === currentEpoch;
  }

  function iconHtml(icon, iconSvg) {
    if (iconSvg) return iconSvg;
    return '<i class="fa-solid ' + escapeHtml(icon || "fa-table-cells") + '" aria-hidden="true"></i>';
  }

  function rowHtml(opts) {
    var badges = "";
    if (opts.comingSoon) badges += ' <span class="soon-badge">Soon</span>';
    if (opts.locked) badges += ' <span class="plan-badge">Professional</span>';
    var desc = opts.description
      ? '<span class="hub-family-desc">' + escapeHtml(opts.description) + "</span>"
      : "";
    var familyAttr = opts.familyId
      ? ' data-family-id="' + escapeHtml(opts.familyId) + '"'
      : "";
    var moduleAttr = opts.moduleId
      ? ' data-module-id="' + escapeHtml(opts.moduleId) + '"'
      : "";
    return (
      '<button type="button" class="hub-family-row' + (opts.locked ? " hub-family-row--locked" : "") + '"' +
      familyAttr + moduleAttr + ' onclick="' + opts.onclick + '">' +
      '<span class="hub-family-icon">' + iconHtml(opts.icon, opts.iconSvg) + "</span>" +
      '<span class="hub-family-copy">' +
      '<span class="hub-family-title">' + escapeHtml(opts.label) + badges + "</span>" +
      desc +
      "</span>" +
      '<i class="fa-solid fa-chevron-right hub-family-chevron" aria-hidden="true"></i>' +
      "</button>"
    );
  }

  function errorHtml(error) {
    if (!error || !error.label) return "";
    var id = jsId(error.moduleId);
    return (
      '<div class="hub-family-error" role="alert">' +
      "<span>" + escapeHtml(error.label) + " could not be opened.</span>" +
      '<button type="button" onclick="retryHubFamilyModule(\'' + id + '\')">Retry</button>' +
      "</div>"
    );
  }

  function moduleRosterHtml(family) {
    var names = (family.modules || []).filter(function (mod) {
      return mod && mod.id && mod.label;
    });
    if (!names.length) return "";
    var html = '<span class="hub-family-roster" aria-hidden="true">';
    html += '<span class="hub-family-roster-label">Included modules</span>';
    names.forEach(function (mod) {
      html += "<span>" + escapeHtml(mod.label) + (mod.mark ? "<sup>TM</sup>" : "") + "</span>";
    });
    html += "</span>";
    return html;
  }

  function cardHtml(family, opts) {
    var options = opts || {};
    var headless = !!options.headless;
    var id = jsId(family.id);
    var bodyId = "hub-family-body-" + id;
    var html = '<section class="hub-family-card' + (headless ? " is-open" : "") + '" data-family="' + escapeHtml(family.accent || family.id) + '"' + (headless ? " data-family-static" : "") + ">";
    if (!headless) {
      html += '<div class="hub-family-card-head">';
      html += '<button type="button" class="hub-family-toggle" aria-expanded="false" aria-controls="' + bodyId + '" onclick="toggleHubFamilyCard(\'' + id + '\')">';
      html += '<span class="hub-family-icon">' + iconHtml(family.icon) + "</span>";
      html += '<span class="hub-family-copy"><span class="hub-family-title">' + escapeHtml(family.label) + "</span>";
      html += moduleRosterHtml(family);
      html += "</span>";
      html += '<i class="fa-solid fa-chevron-down hub-family-caret" aria-hidden="true"></i>';
      html += "</button>";
      html += "</div>";
    }
    html += '<div class="hub-family-body" id="' + bodyId + '"' + (headless ? "" : " hidden") + ">";
    html += '<div class="hub-family-body-clip">';
    html += '<div class="hub-family-modules">';
    var groupIndex = 0;
    var groupOpen = false;
    function closeGroup() {
      if (!groupOpen) return;
      html += "</div>";
      groupOpen = false;
    }
    function openGroup(label) {
      closeGroup();
      html += '<div class="hub-family-group" style="--group-i:' + groupIndex + '">';
      groupIndex += 1;
      groupOpen = true;
      if (label) html += '<p class="hub-family-divider"><span>' + escapeHtml(label) + "</span></p>";
    }
    (family.modules || []).forEach(function (mod) {
      if (mod.divider) {
        openGroup(mod.divider);
        return;
      }
      if (!groupOpen) openGroup("");
      var badges = "";
      if (mod.comingSoon) badges += ' <span class="soon-badge">Soon</span>';
      if (mod.locked) badges += ' <span class="plan-badge">Professional</span>';
      var detail = mod.description && mod.description !== mod.label ? mod.description : "";
      var purposeAttr = detail ? ' data-purpose="' + escapeHtml(detail) + '"' : "";
      html += '<div class="hub-family-module-wrap">';
      html += '<button type="button" class="hub-family-module' + (mod.locked ? " hub-family-module--locked" : "") + '" data-module-id="' + escapeHtml(mod.id) + '"' + purposeAttr + ' onclick="launchHubFamilyModule(\'' + jsId(mod.id) + '\')">';
      html += "<span>" + escapeHtml(indexedName(mod.code, mod.label)) + (mod.mark ? "<sup>TM</sup>" : "") + badges + "</span>";
      if (detail) html += '<span class="hub-family-note-gap" aria-hidden="true"></span>';
      html += '<i class="fa-solid fa-chevron-right" aria-hidden="true"></i>';
      html += "</button>";
      if (detail) html += '<button type="button" class="hub-family-note" aria-label="' + escapeHtml(detail) + '" onclick="event.preventDefault();event.stopPropagation();">i<span class="hub-family-tip" role="tooltip">' + escapeHtml(detail) + "</span></button>";
      html += "</div>";
    });
    closeGroup();
    html += "</div></div></div></section>";
    return html;
  }

  function renderHomeHtml(model, error) {
    var sections = (model && model.sections) || [];
    var html = errorHtml(error);
    sections.forEach(function (section) {
      html += '<h3 class="hub-launcher-section" data-section="' + escapeHtml(section.id) + '">' + escapeHtml(section.label) + "</h3>";
      html += '<div class="hub-launcher-stack" data-section="' + escapeHtml(section.id) + '">';
      (section.families || []).forEach(function (family) {
        html += cardHtml(family);
      });
      html += "</div>";
    });
    return html;
  }

  function renderFamilyHtml(spec, modules, error) {
    var meta = spec || { id: "", label: "Analysis", description: "" };
    var list = modules || [];
    var html =
      '<button type="button" class="hub-family-back" id="hubFamilyBack" onclick="closeHubFamily()">← All families</button>' +
      '<h2 class="hub-family-heading" id="hubFamilyHeading">' + escapeHtml(meta.label) + "</h2>" +
      ((meta.tagline || meta.description) ? '<p class="hub-family-lead">' + escapeHtml(meta.tagline || meta.description) + "</p>" : "") +
      errorHtml(error);
    if (!list.length) {
      html += '<p class="hub-family-empty">No modules are available in this family</p>';
      return html;
    }
    var codes = {};
    (meta.modules || []).forEach(function (entry) {
      if (entry && entry.id && entry.code != null) codes[entry.id] = entry.code;
    });
    html += '<div class="hub-family-list">';
    list.forEach(function (mod) {
      html += rowHtml({
        moduleId: mod.id,
        label: indexedName(mod.code != null ? mod.code : codes[mod.id], mod.label || mod.id),
        description: mod.description || "",
        icon: mod.icon,
        iconSvg: mod.iconSvg,
        locked: !!mod.locked,
        comingSoon: !!mod.comingSoon,
        onclick: "launchHubFamilyModule('" + jsId(mod.id) + "')"
      });
    });
    html += "</div>";
    return html;
  }

  function dismissLaunchTooltips(doc, now) {
    var rootDoc = doc || (typeof document !== "undefined" ? document : null);
    if (!rootDoc || !rootDoc.documentElement) return;
    var clock = typeof now === "number" ? now : Date.now();
    var el = rootDoc.documentElement;
    el.classList.add("hub-tips-dismissed");
    el.setAttribute("data-hub-tip-hold", String(clock + 800));
    if (rootDoc.querySelectorAll) {
      Array.prototype.forEach.call(rootDoc.querySelectorAll(".category-module-btn, .hub-family-note, .hub-family-module"), function (btn) {
        if (typeof btn.blur === "function") btn.blur();
      });
      Array.prototype.forEach.call(rootDoc.querySelectorAll(".hub-family-roster"), function (tip) {
        tip.classList.remove("is-placed");
      });
    }
    var active = rootDoc.activeElement;
    if (active && active !== rootDoc.body && typeof active.blur === "function") active.blur();
    var view = rootDoc.defaultView;
    if (view && view.StatisticoTooltip && typeof view.StatisticoTooltip.hide === "function") view.StatisticoTooltip.hide();
  }

  function releaseLaunchTooltips(doc, now) {
    var rootDoc = doc || (typeof document !== "undefined" ? document : null);
    if (!rootDoc || !rootDoc.documentElement) return false;
    var el = rootDoc.documentElement;
    if (!el.classList.contains("hub-tips-dismissed")) return false;
    var until = Number(el.getAttribute("data-hub-tip-hold") || 0);
    var clock = typeof now === "number" ? now : Date.now();
    if (clock < until) return false;
    if (typeof rootDoc.hasFocus === "function" && !rootDoc.hasFocus()) return false;
    el.classList.remove("hub-tips-dismissed");
    el.removeAttribute("data-hub-tip-hold");
    return true;
  }

  return {
    RETURN_FAMILY_KEY: RETURN_FAMILY_KEY,
    HOME_FAMILIES: HOME_FAMILIES,
    MORE_TOOLS: MORE_TOOLS,
    getFamilySpec: getFamilySpec,
    buildNavigationModel: buildNavigationModel,
    shouldApplyLaunchResult: shouldApplyLaunchResult,
    renderHomeHtml: renderHomeHtml,
    renderFamilyHtml: renderFamilyHtml,
    dismissLaunchTooltips: dismissLaunchTooltips,
    releaseLaunchTooltips: releaseLaunchTooltips
  };
});
