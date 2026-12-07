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
  assert.doesNotMatch(canvas, /openProperties|_openFloatingPanel/);
  assert.match(canvas, /showUniversalContextMenu/, "Canvas context actions use the shared universal menu.");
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


test("the sheet keeps mode selection in the header menu and exposes only floating Library/layout controls", () => {
  assert.match(template, /class="nexus-sheet-library-source"/);
  assert.match(template, /data-sheet-library/);
  assert.doesNotMatch(template, /data-workspace-action="layers"|data-workspace-action="settings"|class="nexus-workspace-panel"/);
  assert.match(template, /class="nexus-layout-rail"/);
  assert.match(template, /data-layout-id="{{layout.id}}"/);
  assert.match(template, /data-layout-context-menu/);
  assert.match(template, /data-layout-menu-action="rename"/);
  assert.match(template, /data-layout-menu-action="icon"/);
  assert.match(template, /data-layout-menu-action="duplicate"/);
  assert.match(template, /data-layout-menu-action="delete"/);
  assert.match(template, /data-layout-add/);
  assert.doesNotMatch(template, /data-sheet-mode|nexus-sheet-mode-menu/);
  assert.match(sheet, /action: "nexus-mode-play"/);
  assert.match(sheet, /action: "nexus-mode-config"/);
  assert.match(sheet, /label: "Padrão"/);
  assert.match(sheet, /label: "Configuração"/);
  assert.doesNotMatch(sheet, /nexus-sheet-options|_toggleModeMenu|_modeMenuOpen/);
  assert.match(sheet, /this\._mode = nextMode/);
  assert.match(sheet, /activateActorSheetWorkspaceNavigation\(this, form\)/);
  assert.match(sheet, /layoutNavigation = Object\.entries\(layouts\)/);
  assert.match(sheet, /async _duplicateLayout\(layoutId\)/);
  assert.match(sheet, /async _editLayoutTab\(id\)/);
  assert.match(workspaceNavigation, /nexus-sheet-navigation-portal/);
  assert.match(workspaceNavigation, /position: "absolute"/);
  assert.match(workspaceNavigation, /app\.append\(portal\)/);
  assert.doesNotMatch(workspaceNavigation, /document\.body\.append\(portal\)/);
  assert.match(workspaceNavigation, /addEventListener\("contextmenu"/);
  assert.match(sheet, /if \(!targetId \|\| targetId === "principal"\) return false/);
  assert.match(template, /data-layout-width="800" data-layout-height="800"/);
  assert.doesNotMatch(template, /data-appearance-panel|>Aparência</);
});
