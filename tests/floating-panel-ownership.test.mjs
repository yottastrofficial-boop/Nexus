import assert from "node:assert/strict";
import { isOwnedFloatingPanelTarget } from "../scripts/core/floating-panel-ownership.js";

const ownedRoot = { dataset: { nexusFloatingFor: "sheet-a" } };
const otherRoot = { dataset: { nexusFloatingFor: "sheet-b" } };
const targetInOwnedPanel = {
  nodeType: 1,
  closest(selector) {
    assert.equal(selector, "[data-nexus-floating-for]");
    return ownedRoot;
  }
};
const targetInOtherPanel = {
  nodeType: 1,
  closest() { return otherRoot; }
};
const targetOutsidePanels = {
  nodeType: 1,
  closest() { return null; }
};

assert.equal(isOwnedFloatingPanelTarget(targetInOwnedPanel, "sheet-a"), true,
  "a control inside this sheet's floating panel must be recognized as owned");
assert.equal(isOwnedFloatingPanelTarget(targetInOtherPanel, "sheet-a"), false,
  "a floating panel belonging to another sheet must not preserve this sheet's selection");
assert.equal(isOwnedFloatingPanelTarget(targetOutsidePanels, "sheet-a"), false,
  "ordinary external targets must not be treated as owned panels");
assert.equal(isOwnedFloatingPanelTarget(null, "sheet-a"), false,
  "missing event targets must safely resolve as external");

console.log("Floating panel ownership regressions passed.");
