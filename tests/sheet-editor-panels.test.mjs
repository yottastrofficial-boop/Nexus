import assert from "node:assert/strict";
import {
  SHEET_EDITOR_PANEL_DEFINITIONS,
  getSheetEditorPanelDefinition,
  getSheetEditorPanelKeys,
  getSheetEditorRailPanels,
  resolveSheetEditorPanelGeometry
} from "../scripts/sheets/sheet-editor-panels.js";

assert.deepEqual(getSheetEditorPanelKeys(), [
  "style", "component", "layers", "library", "aliases", "settings", "behavior"
], "The registry must preserve the actor sheet's existing panel lifecycle order.");

assert.deepEqual(getSheetEditorRailPanels().map(panel => panel.key), [
  "settings", "style", "component", "layers", "aliases", "behavior", "library"
], "The floating toolbar must preserve its established visual order.");

assert.equal(SHEET_EDITOR_PANEL_DEFINITIONS.length, 7);
assert.equal(getSheetEditorPanelDefinition("component")?.title, "Propriedades");
assert.equal(getSheetEditorPanelDefinition("missing"), null);
assert.equal(Object.isFrozen(SHEET_EDITOR_PANEL_DEFINITIONS), true);
assert.equal(Object.isFrozen(getSheetEditorPanelDefinition("component")), true);

const standard = resolveSheetEditorPanelGeometry("component", { width: 1440, height: 900 }, 2);
assert.deepEqual(standard, { width: 400, height: 600, left: 576, top: 206 },
  "Standard menus must retain the 400 × 600 contract and the established cascading offset.");

const narrow = resolveSheetEditorPanelGeometry("settings", { width: 320, height: 240 }, 20);
assert.deepEqual(narrow, { width: 288, height: 192, left: 24, top: 40 },
  "Menus must stay within narrow viewports even when their cascade offset is large.");

assert.equal(resolveSheetEditorPanelGeometry("library", { width: 1440, height: 900 }), null,
  "The Library keeps its independent large-window contract.");
assert.equal(resolveSheetEditorPanelGeometry("missing", { width: 1440, height: 900 }), null);

console.log("NEXUS sheet editor panel registry and geometry: OK");
