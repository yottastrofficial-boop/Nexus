import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const template = read("../templates/actors/actor-sheet.hbs");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
const canvas = read("../scripts/sheets/canvas-interactions.js");
const skills = read("../scripts/sheets/actor-sheet-skill-listeners.js");
const resources = read("../scripts/sheets/actor-sheet-resource-listeners.js");
const workspaceNavigation = read("../scripts/sheets/actor-sheet-workspace-navigation.js");

test("no legacy tool, properties, layer or behavior menu entry points remain", () => {
  assert.doesNotMatch(template, /data-tool-panel|data-inspector-tab|data-layer-|data-layout-setting|data-global-typography|nexus-component-inspector|nexus-behavior-editor/);
  assert.doesNotMatch(sheet, /SHEET_TOOL_|NexusPanelWindow|_openFloatingPanel|_mountFloatingUI|renderSheetInspector/);
  assert.doesNotMatch(listeners, /showUniversalContextMenu|openSheetLibraryContextMenu|data-inspector-tab|data-layer-|data-component-setting|data-interaction-editor/);
  assert.doesNotMatch(canvas, /showUniversalContextMenu|openProperties|_openFloatingPanel/);
});

test("Canvas component controls and persistence listeners remain connected", () => {
  assert.match(listeners, /activateActorSheetSkillListeners\(sheet, html, dependencies\)/);
  assert.match(listeners, /activateActorSheetResourceListeners\(sheet, html, dependencies\)/);
  assert.match(listeners, /\[data-system-path\]/);
  assert.match(listeners, /\[data-component-local-value\]/);
  assert.match(listeners, /\[data-table-cell\]/);
  assert.match(skills, /\[data-skill-roll\]/);
  assert.match(resources, /\[data-resource-slider\]/);
  assert.match(sheet, /async _writeLayouts\(/);
  assert.match(sheet, /async _saveCanvas\(/);
});

test("Library integration and native document drag-and-drop remain available without the old context menu", () => {
  assert.match(listeners, /sheet\._openUniversalLibrary = \(\) =>/);
  assert.match(listeners, /createActorSheetLibraryContext\(sheet\)/);
  assert.match(listeners, /addEventListener\("drop"/);
  assert.doesNotMatch(listeners, /addEventListener\("contextmenu"/);
});


test("the new workspace keeps the Canvas clear and exposes lateral navigation", () => {
  assert.match(template, /class="nexus-left-rail"/);
  assert.match(template, /data-workspace-action="settings"/);
  assert.match(template, /class="nexus-layout-rail"/);
  assert.match(template, /data-layout-id="{{layout.id}}"/);
  assert.match(template, /data-layout-context-menu/);
  assert.match(template, /data-layout-menu-action="rename"/);
  assert.match(template, /data-layout-menu-action="icon"/);
  assert.match(template, /data-layout-menu-action="properties"/);
  assert.match(template, /data-layout-menu-action="duplicate"/);
  assert.match(template, /data-layout-menu-action="delete"/);
  assert.match(template, /data-layout-add/);
  assert.match(sheet, /activateActorSheetWorkspaceNavigation\(this, form\)/);
  assert.match(sheet, /layoutNavigation = Object\.entries\(layouts\)/);
  assert.match(workspaceNavigation, /addEventListener\("contextmenu"/);
  assert.match(workspaceNavigation, /async function saveLayoutProperties|const saveLayoutProperties = async/);
  assert.match(workspaceNavigation, /const duplicateLayout = async/);
  assert.match(sheet, /if \(!targetId \|\| targetId === "principal"\) return false/);
  assert.doesNotMatch(template, /data-appearance-panel|>Aparência</);
});
