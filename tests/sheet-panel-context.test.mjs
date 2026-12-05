import assert from "node:assert/strict";
import { hasOpenSheetEditorPanel, isTargetInsideSheetPanel } from "../scripts/sheets/sheet-panel-context.js";

const target = {};
const outside = {};
const panel = { contains: node => node === target };
const sheet = {
  _openAppearancePanels: new Set(),
  _nexusPanelWindows: new Map()
};

assert.equal(hasOpenSheetEditorPanel(sheet), false);
assert.equal(isTargetInsideSheetPanel(sheet, target), false);

sheet._openAppearancePanels.add("component");
assert.equal(hasOpenSheetEditorPanel(sheet), true, "The canonical Inspector key must count as open");
sheet._openAppearancePanels.clear();

sheet._openAppearancePanels.add("behavior");
assert.equal(hasOpenSheetEditorPanel(sheet), true, "Legacy behavior-panel state must remain recognized");
sheet._openAppearancePanels.clear();

sheet._nexusPanelWindows.set("component", { element: panel });
assert.equal(hasOpenSheetEditorPanel(sheet), true, "The live ApplicationV2 registry is authoritative");
assert.equal(isTargetInsideSheetPanel(sheet, target), true, "Targets inside this sheet's floating panel must be recognized");
assert.equal(isTargetInsideSheetPanel(sheet, outside), false, "Other windows must not be treated as this sheet's panels");
assert.equal(isTargetInsideSheetPanel(sheet, null), false);

sheet._nexusPanelWindows.clear();
assert.equal(hasOpenSheetEditorPanel(sheet), false, "Closing the last editor window must release the editor-open state");

const legacySheet = { _openAppearancePanels: new Set(["behavior"]) };
assert.equal(hasOpenSheetEditorPanel(legacySheet), true, "The helper must tolerate sheets without a window Map");
console.log("Sheet floating-panel context tests passed.");
