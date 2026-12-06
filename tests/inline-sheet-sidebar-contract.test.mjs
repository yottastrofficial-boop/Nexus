import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
const canvas = read("../scripts/sheets/canvas-interactions.js");
const template = read("../templates/actors/actor-sheet.hbs");
const designSystem = read("../styles/nexus-design-system.css");
const legacyStyles = read("../styles/nexus-v1.0.0.css");
const manifest = JSON.parse(read("../system.json"));

test("the sheet uses the Canvas with external floating navigation, not embedded editor sidebars", () => {
  assert.match(template, /class="nexus-canvas"/);
  assert.match(template, /data-sheet-mode="play"/);
  assert.match(template, /data-sheet-mode="config"/);
  assert.match(sheet, /action: "nexus-sheet-options"/);
  assert.match(sheet, /data-sheet-library/);
  assert.match(sheet, /nexus-sheet-navigation-portal/);
  assert.match(designSystem, /nexus-sheet-navigation-portal/);
  assert.doesNotMatch(template, /nexus-panel-source|nexus-appearance-drawer|nexus-component-inspector|nexus-behavior-editor/);
  assert.doesNotMatch(sheet, /NexusPanelWindow|_nexusPanelWindows|_mountFloatingUI|_openFloatingPanel/);
  assert.equal(manifest.styles.includes("styles/nexus-floating-panels.css"), false);
  assert.match(sheet, /position: \{ width: 816, height: 874 \}/);
});

test("layout navigation remains visible in both modes and editing actions stay contextual", () => {
  assert.match(sheet, /_mountLayoutNavigation/);
  assert.match(sheet, /document\.body\.appendChild\(portal\)/);
  assert.match(sheet, /floatingTabs\?\.append\(tabs\)/);
  assert.match(sheet, /data-floating-new-layout/);
  assert.match(sheet, /root\.dataset\.mode === "config"/);
  assert.match(sheet, /libraryButton\.hidden = root\.dataset\.mode !== "config"/);
  assert.match(sheet, /contextmenu/);
  assert.match(sheet, /data-layout-menu-action="duplicate"/);
  assert.match(sheet, /async _switchLayout\(id\)/);
  assert.match(sheet, /async _editLayoutTab\(id\)/);
  assert.match(sheet, /async _duplicateLayout\(layoutId\)/);
  assert.match(sheet, /async _removeLayout\(/);
  assert.match(template, /class="nexus-layout-tabs-source" hidden/);
  assert.match(legacyStyles, /\.nexus-layout-dialog/);
});

test("Canvas selection and group operations remain independent of the navigation rebuild", () => {
  assert.match(sheet, /normalizeSheetSelection\(ids, components\)/);
  assert.match(sheet, /expandSheetLayerSelectionToOwningGroups\(requestedIds, hierarchy\)/);
  assert.match(sheet, /reorderSheetLayerComponents\(layout\.components, ids, direction\)/);
  assert.match(sheet, /resolveSheetLayerMoveSelection\(/);
  assert.match(canvas, /resolveGroupFrameRect\(/);
  assert.match(canvas, /setManualGroupFrame\(/);
});

test("the Universal Library remains an independent application", () => {
  assert.match(listeners, /_openUniversalLibrary/);
  assert.match(listeners, /library\?\.open/);
  const library = read("../scripts/library/library-application.js");
  const libraryTemplate = read("../templates/library/library.hbs");
  assert.match(library, /saveSheetResourceToLibrary/);
  assert.match(library, /createLibraryComposition/);
  assert.match(libraryTemplate, /data-library-search/);
  assert.doesNotMatch(library, /NexusPanelWindow|nexus-panel-window/);
});
