const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const dir = __dirname;
const ids = new Map();

class ClassList {
  constructor(el) { this.el = el; this.set = new Set(); }
  _sync(value) {
    this.set = new Set(String(value || "").split(/\s+/).filter(Boolean));
  }
  add() { for (const name of arguments) this.set.add(name); this.el.attrs.class = [...this.set].join(" "); }
  remove() { for (const name of arguments) this.set.delete(name); this.el.attrs.class = [...this.set].join(" "); }
  toggle(name, force) {
    const on = force == null ? !this.set.has(name) : !!force;
    if (on) this.add(name); else this.remove(name);
    return on;
  }
  contains(name) { return this.set.has(name); }
}

class El {
  constructor(tag) {
    this.tagName = String(tag || "div").toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this.classList = new ClassList(this);
    const data = {};
    this.dataset = new Proxy(data, {
      set: function (obj, prop, value) {
        obj[prop] = String(value);
        const attr = "data-" + String(prop).replace(/[A-Z]/g, function (letter) { return "-" + letter.toLowerCase(); });
        this.attrs[attr] = String(value);
        return true;
      }.bind(this),
      get: function (obj, prop) { return obj[prop]; }
    });
    this.style = {};
    this.hidden = false;
    this.listeners = {};
    this._text = "";
    this.value = "";
    this.checked = false;
    this.disabled = false;
    this.open = false;
  }
  get parentElement() { return this.parentNode; }
  get id() { return this.attrs.id || ""; }
  set id(value) { this.setAttribute("id", value); }
  get className() { return this.attrs.class || ""; }
  set className(value) { this.setAttribute("class", value); }
  get textContent() {
    if (this.children.length) return this.children.map(function (child) { return child.textContent; }).join("");
    return this._text;
  }
  set textContent(value) {
    this._text = value == null ? "" : String(value);
    this.children = [];
  }
  get innerHTML() { return this._html == null ? this._text : this._html; }
  set innerHTML(value) {
    this._html = String(value == null ? "" : value);
    this.children = [];
    parseHTML(this._html, this);
    this._text = this.children.map(function (child) { return child.textContent; }).join("");
  }
  setAttribute(name, value) {
    this.attrs[name] = String(value);
    if (name === "id") ids.set(String(value), this);
    if (name === "class") this.classList._sync(value);
    if (name.startsWith("data-")) this.dataset[name.slice(5).replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); })] = String(value);
  }
  getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null; }
  removeAttribute(name) { delete this.attrs[name]; }
  appendChild(child) { return this.insertBefore(child, null); }
  insertBefore(child, ref) {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    const at = ref ? this.children.indexOf(ref) : -1;
    if (at >= 0) this.children.splice(at, 0, child);
    else this.children.push(child);
    if (child.id) ids.set(child.id, child);
    return child;
  }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  removeChild(child) {
    const at = this.children.indexOf(child);
    if (at >= 0) this.children.splice(at, 1);
    child.parentNode = null;
    return child;
  }
  replaceChild(next, prev) {
    const at = this.children.indexOf(prev);
    if (prev.parentNode === this) prev.parentNode = null;
    next.parentNode = this;
    if (at >= 0) this.children.splice(at, 1, next);
    else this.children.push(next);
    if (next.id) ids.set(next.id, next);
    return prev;
  }
  cloneNode(deep) {
    const copy = new El(this.tagName);
    Object.keys(this.attrs).forEach(function (name) { copy.setAttribute(name, this.attrs[name]); }, this);
    copy.value = this.value;
    copy._text = this._text;
    if (deep) this.children.forEach(function (child) { copy.appendChild(child.cloneNode(true)); });
    return copy;
  }
  addEventListener(type, fn) {
    (this.listeners[type] || (this.listeners[type] = [])).push(fn);
  }
  removeEventListener() {}
  dispatchEvent(ev) {
    (this.listeners[ev.type] || []).forEach(function (fn) { fn(ev); });
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  querySelectorAll(sel) {
    const out = [];
    walk(this, function (el) { if (el !== this && matches(el, sel)) out.push(el); }.bind(this));
    return out;
  }
  closest(sel) {
    let node = this;
    while (node) {
      if (matches(node, sel)) return node;
      node = node.parentNode;
    }
    return null;
  }
}

function walk(el, fn) {
  fn(el);
  el.children.forEach(function (child) { walk(child, fn); });
}
function matches(el, sel) {
  if (sel.indexOf(" ") >= 0) return false;
  let rest = sel;
  const tag = /^[a-zA-Z0-9]+/.exec(rest);
  if (tag) {
    if (el.tagName.toLowerCase() !== tag[0].toLowerCase()) return false;
    rest = rest.slice(tag[0].length);
  }
  while (rest.charAt(0) === ".") {
    const cls = /^[a-zA-Z0-9_-]+/.exec(rest.slice(1));
    if (!cls || !el.classList.contains(cls[0])) return false;
    rest = rest.slice(1 + cls[0].length);
  }
  while (rest.charAt(0) === "[") {
    const end = rest.indexOf("]");
    const body = rest.slice(1, end);
    const eq = body.indexOf("=");
    if (eq < 0) {
      if (el.getAttribute(body) == null) return false;
    } else {
      const name = body.slice(0, eq);
      const raw = body.slice(eq + 1).replace(/^['"]|['"]$/g, "");
      if (el.getAttribute(name) !== raw) return false;
    }
    rest = rest.slice(end + 1);
  }
  if (rest.charAt(0) === "#") return el.id === rest.slice(1);
  return rest === "";
}
function parseHTML(html, parent) {
  const re = /<\/?([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g;
  const stack = [parent];
  let match;
  while ((match = re.exec(html))) {
    if (match[3]) {
      stack[stack.length - 1]._text += match[3];
      continue;
    }
    const closing = html.slice(match.index, match.index + 2) === "</";
    const tag = match[1];
    if (closing) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const el = new El(tag);
    const attrs = match[2] || "";
    attrs.replace(/([:@a-zA-Z0-9_-]+)\s*=\s*("([^"]*)"|'([^']*)')/g, function (_, name, _q, dq, sq) {
      el.setAttribute(name, dq != null ? dq : sq);
      return _;
    });
    stack[stack.length - 1].appendChild(el);
    const self = /\/>$/.test(match[0]) || /^(input|br|img)$/i.test(tag);
    if (!self) stack.push(el);
  }
}

function byId(id) { return ids.get(id) || null; }
function fire(el, type) {
  el.dispatchEvent({ type: type, target: el });
}

const document = {
  head: new El("head"),
  body: new El("body"),
  createElement: function (tag) { return new El(tag); },
  createTextNode: function (text) {
    const el = new El("#text");
    el._text = String(text);
    return el;
  },
  getElementById: byId,
  querySelector: function (sel) { return document.body.querySelector(sel); },
  querySelectorAll: function (sel) {
    if (sel.indexOf(" ") > 0) {
      const bits = sel.split(/\s+/);
      const roots = document.body.querySelectorAll(bits[0]);
      const out = [];
      roots.forEach(function (root) {
        if (matches(root, bits[1])) out.push(root);
        root.querySelectorAll(bits[1]).forEach(function (el) { out.push(el); });
      });
      return out;
    }
    return document.body.querySelectorAll(sel);
  }
};
document.head.parentNode = document.body;

const context = {
  window: {},
  document: document,
  console: console,
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  requestAnimationFrame: function (fn) { return setTimeout(fn, 0); },
  factorPayloadForAI: {},
  renderScree: function () {},
  renderLoadingsTable: function () {},
  renderScoreScatter: function () {},
  renderSimpleTableHead: function () {},
  renderFactorGroups: function () {},
  renderInterpretation: function () {},
  renderResidualHeatmap: function () {},
  setMetricClass: function () {},
  populateFactorExtraction: function () {},
  populateFactorDiagnostics: function () {},
  populateFactorScores: function () {},
  setText: function (id, value) {
    const el = byId(id);
    if (el) el.textContent = value;
  }
};
context.window = context;
context.window.document = document;

function option(value, text) {
  const el = new El("option");
  el.setAttribute("value", value);
  el.value = value;
  el.textContent = text;
  return el;
}
function buildPage() {
  const body = document.body;
  const card = new El("div");
  card.className = "card-body";
  body.appendChild(card);
  const tab = new El("section");
  tab.id = "tab-rotation";
  const overview = new El("div");
  overview.className = "stats-container suit-metric-cards";
  const select = new El("select");
  select.id = "rotationApplySelect";
  ["Varimax", "Promax", "Oblimin", "None"].forEach(function (name) {
    select.appendChild(option(name, name));
  });
  select.value = "Varimax";
  const overviewBody = new El("div");
  overviewBody.className = "stat-panel-body";
  overviewBody.appendChild(select);
  ["simpleStructure", "crossLoadingCount", "loadingCutoff", "phiMax"].forEach(function (id) {
    const span = new El("span");
    span.id = id;
    overviewBody.appendChild(span);
  });
  overview.appendChild(overviewBody);
  tab.appendChild(overview);
  const panel = new El("div");
  panel.className = "stat-panel";
  const heading = new El("div");
  heading.className = "stat-panel-heading";
  const title = new El("span");
  const icon = new El("i");
  title.appendChild(icon);
  title.textContent = "";
  title.appendChild(icon);
  title._text = " Rotated Loadings Matrix";
  heading.appendChild(title);
  const badge = new El("span");
  badge.id = "rotationMethodBadge";
  heading.appendChild(badge);
  const sliderWrap = new El("div");
  const label = new El("span");
  const info = new El("button");
  info.className = "hl-info-btn";
  label.appendChild(info);
  sliderWrap.appendChild(label);
  const slider = new El("input");
  slider.id = "loadingSlider";
  slider.value = "40";
  sliderWrap.appendChild(slider);
  const shown = new El("span");
  shown.id = "loadingSliderVal";
  shown.textContent = "0.40";
  sliderWrap.appendChild(shown);
  heading.appendChild(sliderWrap);
  panel.appendChild(heading);
  const panelBody = new El("div");
  panelBody.className = "stat-panel-body";
  const tableWrap = new El("div");
  tableWrap.className = "table-container";
  const table = new El("table");
  const head = new El("thead");
  head.id = "loadingsHead";
  const bodyEl = new El("tbody");
  bodyEl.id = "loadingsBody";
  table.appendChild(head);
  table.appendChild(bodyEl);
  tableWrap.appendChild(table);
  panelBody.appendChild(tableWrap);
  panel.appendChild(panelBody);
  tab.appendChild(panel);
  const loads = new El("details");
  loads.className = "viz-card fa-loads-panel";
  const grid = new El("div");
  grid.id = "factorGroupGrid";
  loads.appendChild(grid);
  tab.appendChild(loads);
  body.appendChild(tab);
  const extraction = new El("section");
  extraction.id = "tab-extraction";
  body.appendChild(extraction);
  const interp = new El("section");
  interp.id = "tab-interpretation";
  const icards = new El("div");
  icards.id = "interpFactorCards";
  interp.appendChild(icards);
  const disclaimer = new El("div");
  disclaimer.id = "interpAiDisclaimer";
  const dspan = new El("span");
  dspan.textContent = "AI-suggested names.";
  disclaimer.appendChild(dspan);
  interp.insertBefore(disclaimer, icards);
  body.appendChild(interp);
  const diag = new El("section");
  diag.id = "tab-diagnostics";
  const barsCard = new El("div");
  barsCard.className = "viz-card";
  const bars = new El("div");
  bars.id = "communalityBars";
  barsCard.appendChild(bars);
  const heatCard = new El("div");
  heatCard.className = "viz-card";
  const heat = new El("div");
  heat.id = "residualHeatmap";
  const heatNote = new El("div");
  heatNote.className = "section-note";
  heatNote.textContent = "many of them suggests extracting more factors";
  heatCard.appendChild(heat);
  heatCard.appendChild(heatNote);
  diag.appendChild(barsCard);
  diag.appendChild(heatCard);
  const fit = new El("span");
  fit.id = "fitIndexValue";
  diag.appendChild(fit);
  const hey = new El("span");
  hey.id = "heywoodCount";
  diag.appendChild(hey);
  body.appendChild(diag);
  const scaling = new El("span");
  scaling.id = "scoreScaling";
  body.appendChild(scaling);
}

buildPage();
vm.runInNewContext(fs.readFileSync(path.join(dir, "factor-sandbox.js"), "utf8"), context);
let analyses = 0;
const realAnalyze = context.FactorSandbox.analyze;
context.FactorSandbox.analyze = function (input) {
  analyses += 1;
  return realAnalyze(input);
};

function rng(seed) {
  return function () {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function gauss(rand) {
  const u1 = Math.max(1e-12, rand());
  const u2 = rand();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}
const rand = rng(7);
const rows = [];
for (let i = 0; i < 80; i++) {
  const f1 = gauss(rand);
  const f2 = gauss(rand);
  const noise = function () { return gauss(rand) * 0.45; };
  rows.push([f1 + noise(), f1 * 0.9 + noise(), f1 * 0.8 + noise(), f2 + noise(), f2 * 0.85 + noise(), f2 * 0.7 + noise()]);
}
const labels = ["A1", "A2", "A3", "B1", "B2", "B3"];
const seed = realAnalyze({ labels: labels, rows: rows, k: 2, rotation: "Varimax", method: "PCA", scoreMethod: "Regression", nCases: 80 });

vm.runInNewContext(fs.readFileSync(path.join(dir, "factor-live.js"), "utf8"), context);
assert.ok(context.window.populateFactorBundle, "live script installed");
context.populateFactorBundle({
  suitability: { variableLabels: labels, correlationMatrix: seed.R, caseCount: 80 },
  extraction: { method: "PCA", retainedFactors: 3 },
  rotation: { rotationMethod: "Varimax" }
});

const map = byId("faStructureMap");
const cards = (map.innerHTML.match(/data-focus='factor'/g) || []).length;
assert.strictEqual(cards, 3, "every retained factor is shown");
assert.ok(map.innerHTML.indexOf("fa-factor-cards") >= 0);
assert.ok(map.innerHTML.indexOf("No defining variables") >= 0, "empty factor stays visible");
assert.ok(map.innerHTML.indexOf("Potential over-extraction") >= 0);
assert.ok(map.innerHTML.indexOf("data-fewer") >= 0);
assert.ok(byId("faVizTitle").textContent.indexOf("Factor Structure Map") >= 0);
assert.ok(document.body.querySelector(".suit-metric-cards").classList.contains("fa-hidden-overview"));
assert.strictEqual(byId("rotationApplySelect").parentNode.id, "faRotSlot");
const chips = byId("faThresholdBar").innerHTML;
assert.ok(chips.indexOf("Clearly assigned") >= 0);
assert.ok(chips.indexOf("Cross-loading") >= 0);
assert.ok(chips.indexOf("Unassigned") >= 0);
assert.ok(chips.indexOf("Factors with defining items") >= 0);
assert.ok(byId("faSecondaryBody").hidden);
assert.strictEqual(byId("faSecondary").querySelectorAll("button").length, 3);
assert.ok(byId("simpleStructure").textContent !== "Excellent");
assert.strictEqual(byId("faPhiMetric").textContent, "Orthogonal");
assert.ok(byId("interpFactorCards").innerHTML.indexOf("No defining items") >= 0);
assert.ok(byId("interpFactorCards").innerHTML.indexOf("data-interp=") >= 0 || byId("interpFactorCards").innerHTML.indexOf("data-interp='") >= 0);
assert.ok(byId("residualHeatmap").innerHTML.indexOf("unique pairs") >= 0);
assert.ok(byId("residualHeatmap").innerHTML.indexOf("extracting more") < 0);
assert.ok(byId("faFitDef").textContent.indexOf("1 − RMSR") >= 0 || byId("faFitDef").textContent.indexOf("1 - RMSR") >= 0);
assert.ok(byId("scoreScaling").textContent.indexOf("not forced to 1") >= 0);
assert.ok(byId("heywoodCount").textContent.indexOf("Heywood") < 0);
const fitted = analyses;

context.onLoadingSliderChange(55);
assert.strictEqual(analyses, fitted, "cutoff does not refit");
assert.ok(byId("faStructureMap").innerHTML.indexOf("No defining variables") >= 0);

const select = byId("rotationApplySelect");
select.value = "Promax";
fire(select, "change");
assert.ok(analyses > fitted, "rotation refits");
assert.strictEqual(byId("faSolRotation").textContent, "Promax");
assert.strictEqual(byId("faLoadingKind").textContent, "Pattern coefficients");
assert.ok(byId("faVizTitle").textContent.indexOf("Factor Structure Map") >= 0);

const factorButton = map.querySelector("[data-focus='factor']");
map.dispatchEvent({ type: "click", target: factorButton });
assert.ok(byId("faStructureMap").innerHTML.indexOf("Selected factor") >= 0);
assert.ok(byId("faStructureMap").innerHTML.indexOf("Mean absolute defining loading") >= 0);
const variable = byId("faStructureMap").querySelector("[data-focus='var']");
byId("faStructureMap").dispatchEvent({ type: "click", target: variable });
assert.ok(byId("faStructureMap").innerHTML.indexOf("Loading profile") >= 0);

const defined = byId("faThresholdBar").querySelector("[data-filter='defined']");
byId("faThresholdBar").dispatchEvent({ type: "click", target: defined });
const filtered = (byId("faStructureMap").innerHTML.match(/data-focus='factor'/g) || []).length;
assert.ok(filtered < 3, "defining-item filter hides factors with none");
defined.dispatchEvent({ type: "click", target: defined });

byId("faStructureMap").dispatchEvent({
  type: "click",
  target: byId("faStructureMap").querySelector("[data-fewer]")
});
assert.strictEqual(byId("faSolK").textContent, "2");
assert.ok((byId("faStructureMap").innerHTML.match(/data-focus='factor'/g) || []).length === 2);

const phi = byId("faSecondary").querySelector("[data-tool='phi']");
byId("faSecondary").dispatchEvent({ type: "click", target: phi });
assert.strictEqual(byId("faSecondaryBody").hidden, false);
assert.strictEqual(byId("faPhiDrawer").hidden, false);
assert.strictEqual(byId("faRotCompare").hidden, true);
byId("faSecondary").dispatchEvent({ type: "click", target: phi });
assert.strictEqual(byId("faSecondaryBody").hidden, true);

byId("faResetSolution").dispatchEvent({ type: "click", target: byId("faResetSolution") });
assert.strictEqual(byId("faSolRotation").textContent, "Varimax");
assert.strictEqual(byId("faSolK").textContent, "3");
assert.strictEqual(byId("faSolStatus").textContent, "Baseline");

const html = fs.readFileSync(path.join(dir, "factor-analysis.html"), "utf8");
const results = fs.readFileSync(path.join(dir, "factor-results-v3.html"), "utf8");
assert.ok(html.indexOf("factor-live.js?v=20261207ai") >= 0);
assert.ok(results.indexOf("factor-live.js?v=20261207ai") >= 0);
assert.ok(html.indexOf("requestFactorNamingAI(true)") >= 0);
assert.ok((html.match(/expandAiDetails\(false\)/g) || []).length >= 2);
assert.ok((results.match(/expandAiDetails\(false\)/g) || []).length >= 2);
assert.strictEqual((html.match(/AI-Suggested Dimension Names/g) || []).length, 2);
assert.ok(html.indexOf("> AI Details") < 0);
assert.ok(html.indexOf("no separate 0.20 highlight rule") >= 0);
assert.ok(results.indexOf("no separate 0.20 highlight rule") >= 0);

console.log("structure layout ok", { analyses: analyses, cards: cards });
