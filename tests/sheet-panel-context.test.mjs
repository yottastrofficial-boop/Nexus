import test from "node:test";
import assert from "node:assert/strict";
import { hasOpenSheetEditorPanel, isTargetInsideSheetFloatingUI } from "../scripts/sheets/sheet-panel-context.js";

test("only the Inspector editor panels count as active editing surfaces", () => {
  const sheet = { _openAppearancePanels: new Set(["layers"]), _nexusPanelWindows: new Map() };
  assert.equal(hasOpenSheetEditorPanel(sheet), false);
  sheet._openAppearancePanels.add("component");
  assert.equal(hasOpenSheetEditorPanel(sheet), true);
  sheet._openAppearancePanels.delete("component");
  sheet._nexusPanelWindows.set("behavior", {});
  assert.equal(hasOpenSheetEditorPanel(sheet), true);
});

test("floating portal and panel windows are recognized without querying detached sheet DOM", () => {
  const portalTarget = {};
  const panelTarget = {};
  const outsideTarget = {};
  const sheet = {
    _nexusFloatingPortal: { contains: target => target === portalTarget },
    _nexusPanelWindows: new Map([["component", { element: { contains: target => target === panelTarget } }]])
  };
  assert.equal(isTargetInsideSheetFloatingUI(sheet, portalTarget), true);
  assert.equal(isTargetInsideSheetFloatingUI(sheet, panelTarget), true);
  assert.equal(isTargetInsideSheetFloatingUI(sheet, outsideTarget), false);
  assert.equal(isTargetInsideSheetFloatingUI(sheet, null), false);
});
