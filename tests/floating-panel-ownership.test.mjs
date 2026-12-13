import assert from "node:assert/strict";
import { isOwnedSheetInteractionTarget } from "../scripts/core/floating-panel-ownership.js";

const ownedRoot = { dataset: { nexusFloatingFor: "sheet-a" } };
const otherRoot = { dataset: { nexusFloatingFor: "sheet-b" } };
const ownedContextMenu = { dataset: { nexusSheetInteractionOwner: "sheet-a" } };
const targetInOwnedPanel = {
  nodeType: 1,
  closest(selector) {
    assert.equal(selector, "[data-nexus-floating-for], [data-nexus-sheet-interaction-owner]");
    return ownedRoot;
  }
};
const targetInOwnedContextMenu = {
  nodeType: 1,
  closest() { return ownedContextMenu; }
};
const targetInOtherPanel = {
  nodeType: 1,
  closest() { return otherRoot; }
};
const targetOutsidePanels = {
  nodeType: 1,
  closest() { return null; }
};

assert.equal(isOwnedSheetInteractionTarget(targetInOwnedPanel, "sheet-a"), true,
  "a control inside this sheet's floating panel must be recognized as owned");
assert.equal(isOwnedSheetInteractionTarget(targetInOwnedContextMenu, "sheet-a"), true,
  "a context menu explicitly owned by this sheet must preserve its Canvas selection");
assert.equal(isOwnedSheetInteractionTarget(targetInOtherPanel, "sheet-a"), false,
  "a floating panel belonging to another sheet must not preserve this sheet's selection");
assert.equal(isOwnedSheetInteractionTarget(targetOutsidePanels, "sheet-a"), false,
  "ordinary external targets must not be treated as owned panels");
assert.equal(isOwnedSheetInteractionTarget(null, "sheet-a"), false,
  "missing event targets must safely resolve as external");

console.log("Floating panel ownership regressions passed.");
