import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const template = read("../templates/actors/actor-sheet.hbs");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
const canvas = read("../scripts/sheets/canvas-interactions.js");
const styles = read("../styles/nexus-v1.0.0.css");
const system = JSON.parse(read("../system.json"));

test("all embedded editor panels and the legacy tools rail are structurally absent", () => {
  for (const source of [template, sheet, listeners, canvas, styles]) {
    assert.doesNotMatch(source, /nexus-floating-tools|nexus-floating-tool\b|data-floating-tool|data-sheet-tool-panel|data-tool-panel|NexusPanelWindow|nexus-panel-window|_nexusPanelWindows|_mountFloatingUI|_openFloatingPanel|SHEET_CANVAS_ONLY_MODE/);
  }
  assert.doesNotMatch(template, /nexus-panel-source|nexus-appearance-drawer|nexus-component-inspector|nexus-behavior-editor/);
  assert.doesNotMatch(styles, /nexus-component-inspector|nexus-behavior-editor|nexus-appearance-drawer|nexus-tool-panel|nexus-settings-section|nexus-layer-row/);
  assert.match(sheet, /_mountLayoutNavigation/);
  assert.match(sheet, /data-layout-menu-action/);
  assert.match(sheet, /async _duplicateLayout\(layoutId\)/);
  assert.match(template, /class="nexus-layout-tabs-source" hidden/);
  assert.match(template, /class="nexus-canvas"/);
  assert.equal(system.styles.includes("styles/nexus-floating-panels.css"), false);
});

test("the component context menu no longer exposes Properties or any Inspector-opening gesture", () => {
  assert.match(canvas, /listen\(canvas,"contextmenu"/, "Canvas context actions remain available.");
  assert.match(canvas, /Salvar na Biblioteca/);
  assert.match(sheet, /action: "nexus-sheet-options"/);
  assert.match(sheet, /icon: "fa-solid fa-ellipsis-vertical"/);
  assert.doesNotMatch(sheet, /label: "Padrão"|label: "Configuração"|label: "Edição"/);
  assert.match(template, /data-sheet-mode="play"/);
  assert.match(template, /data-sheet-mode="config"/);
  assert.match(sheet, /_bindSheetModeMenu\(form\)/);
  assert.match(sheet, /_mountLayoutNavigation\(\$\(form\)\)/);
  assert.doesNotMatch(canvas, /Propriedades|openProperties|openComponentInspector|_openFloatingPanel|dblclick|suppressNativeDoubleClickUntil/);
  const interactions = read("../scripts/core/interactions.js");
  assert.doesNotMatch(interactions, /renderInteractionEditor|renderPropertyPresentationEditor|renderInteractionMediaPreview|nexus-interaction-/);
  assert.doesNotMatch(listeners, /_openFloatingPanel|nexus-component-inspector|nexus-behavior-editor|data-inspector-tab|global-colors-default|global-fonts-default|layer-front|save-layout|new-layout|switch-layout|select-all|clear-selection|group-selection|ungroup-selection|duplicate-selection|save-group-library|save-library-component|openSheetLibraryContextMenu|Personalizar aparência|nexusSheetLibraryContextMenuBound|showUniversalContextMenu|addEventListener\("contextmenu"/);
  assert.match(listeners, /data-action="resource-adjust"/);
});

test("page navigation and layout editing remain independent of the removed tool menus", () => {
  assert.match(sheet, /_mountLayoutNavigation/);
  assert.match(sheet, /async _switchLayout\(id\)/);
  assert.match(sheet, /async _newLayout\(\)/);
  assert.match(sheet, /async _editLayoutTab\(id\)/);
  assert.match(sheet, /class: \["nexus", "nexus-layout-dialog"\]/);
  assert.doesNotMatch(sheet, /nexus-panel-window|Propriedades do layout/);
  assert.match(template, /class="nexus-layout-tabs-source" hidden/);
});

test("the Universal Library remains a standalone application with its own workflow", () => {
  const library = read("../scripts/library/library-application.js");
  const libraryTemplate = read("../templates/library/library.hbs");
  assert.match(listeners, /_openUniversalLibrary/);
  assert.match(listeners, /sheet\._applyThemePreset\(reference\.themeId\)/);
  assert.match(sheet, /async _applyThemePreset\(themeId\)/);
  assert.match(library, /saveSheetResourceToLibrary/);
  assert.match(library, /createLibraryComposition/);
  assert.match(libraryTemplate, /data-library-search/);
  assert.doesNotMatch(template, /data-tool-panel="library"/);
  assert.doesNotMatch(library, /NexusPanelWindow|nexus-panel-window/);
});
