const fs = require("fs");
const path = require("path");

function loadTooltip() {
  delete window.StatisticoTooltip;
  const code = fs.readFileSync(
    path.join(__dirname, "../src/shared/js/tooltip-template.js"),
    "utf8"
  );
  window.eval(code);
}

describe("tooltip when an input view opens", () => {
  beforeEach(() => {
    document.head.innerHTML = "";
    document.body.innerHTML = "";
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    delete window.StatisticoTooltip;
  });

  test("a control already under the pointer does not keep a tooltip open", () => {
    document.body.innerHTML = '<button id="save" data-st-tip="Save this configuration">Save</button>';
    loadTooltip();
    window.StatisticoTooltip.init();
    const button = document.getElementById("save");
    button.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    const tip = document.getElementById("statistico-shared-tooltip");
    expect(tip.getAttribute("data-visible")).toBe("0");

    jest.advanceTimersByTime(800);
    button.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    expect(tip.getAttribute("data-visible")).toBe("1");
    expect(tip.textContent).toBe("Save this configuration");
  });

  test("a family info mark shows its module note", () => {
    document.body.innerHTML = '<button class="hub-family-note" data-st-tip="Mixed-effects models for grouped data." data-st-tip-place="above" aria-label="Mixed-effects models for grouped data.">i<span class="hub-family-tip">Mixed-effects models for grouped data.</span></button>';
    loadTooltip();
    window.StatisticoTooltip.init();
    jest.advanceTimersByTime(800);
    const note = document.querySelector(".hub-family-note");
    note.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    const tip = document.getElementById("statistico-shared-tooltip");
    expect(tip.getAttribute("data-visible")).toBe("1");
    expect(tip.textContent).toBe("Mixed-effects models for grouped data.");
  });
});