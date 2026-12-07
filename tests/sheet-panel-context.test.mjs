import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hasOpenSheetEditorPanel, isTargetInsideSheetFloatingUI } from "../scripts/sheets/sheet-panel-context.js";

const target = {};
const outside = {};
const railTarget = {};
const panel = { contains: node => node === target };
const sheet = {
  _openAppearancePanels: new Set(),
  _nexusPanelWindows: new Map(),
  _nexusFloatingPortal: { contains: node => node === railTarget }
};

assert.equal(hasOpenSheetEditorPanel(sheet), false);
assert.equal(isTargetInsideSheetFloatingUI(sheet, target), false);
assert.equal(isTargetInsideSheetFloatingUI(sheet, railTarget), true, "Floating rails must remain part of this sheet's interaction context");

sheet._openAppearancePanels.add("component");
assert.equal(hasOpenSheetEditorPanel(sheet), true, "The canonical Inspector key must count as open");
sheet._openAppearancePanels.clear();

sheet._openAppearancePanels.add("layers");
assert.equal(hasOpenSheetEditorPanel(sheet), true, "The independent layers panel must count as an open editor");
sheet._openAppearancePanels.clear();

sheet._openAppearancePanels.add("behavior");
assert.equal(hasOpenSheetEditorPanel(sheet), true, "The independent behavior panel must count as an open editor");
sheet._openAppearancePanels.clear();

sheet._nexusPanelWindows.set("component", { element: panel });
assert.equal(hasOpenSheetEditorPanel(sheet), true, "The live ApplicationV2 registry is authoritative");
assert.equal(isTargetInsideSheetFloatingUI(sheet, target), true, "Targets inside this sheet's floating panel must be recognized");
assert.equal(isTargetInsideSheetFloatingUI(sheet, outside), false, "Other windows must not be treated as this sheet's panels");
assert.equal(isTargetInsideSheetFloatingUI(sheet, null), false);

sheet._nexusPanelWindows.clear();
assert.equal(hasOpenSheetEditorPanel(sheet), false, "Closing the last editor window must release the editor-open state");

const legacySheet = { _openAppearancePanels: new Set(["behavior"]) };
assert.equal(hasOpenSheetEditorPanel(legacySheet), true, "The helper must tolerate sheets without a window Map");
console.log("Sheet floating-panel context tests passed.");

const canvasInteractions = readFileSync(new URL("../scripts/sheets/canvas-interactions.js", import.meta.url), "utf8");
assert.match(canvasInteractions, /hasOpenSheetEditorPanel\(sheet\)/,
  "Canvas keyboard and token-deletion guards must use the live floating-panel registry");
assert.match(canvasInteractions, /isTargetInsideSheetFloatingUI\(sheet, event\.target\)/,
  "Keyboard handling must recognize focus inside reparented ApplicationV2 panels");
assert.match(canvasInteractions, /const insidePanel = [^;]*isTargetInsideSheetFloatingUI\(sheet, event\.target\)/,
  "Pointer interactions inside floating panels must not be treated as clicks outside the sheet");
assert.doesNotMatch(canvasInteractions, /data-tool-panel="component"\.active, \[data-tool-panel="behavior"\]\.active/,
  "Panel state must not be inferred from the sheet DOM after content is reparented");
