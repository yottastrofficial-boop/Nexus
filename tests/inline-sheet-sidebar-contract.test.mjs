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
const libraryStyles = read("../styles/nexus-universal-library.css");
const manifest = JSON.parse(read("../system.json"));

test("the Actor Sheet contains Canvas and page navigation, not embedded editor sidebars", () => {
  for (const source of [sheet, listeners, canvas, template, designSystem, legacyStyles, libraryStyles]) {
    assert.doesNotMatch(source, /nexus-floating-tools|nexus-floating-tool\b|nexus-panel-window|NexusPanelWindow|data-tool-panel|data-sheet-tool-panel|_mountFloatingUI|_openFloatingPanel/);
  }
  assert.doesNotMatch(template, /nexus-sidebar-left|nexus-sidebar-right|nexus-panel-source|nexus-appearance-drawer|nexus-component-inspector|nexus-behavior-editor/);
  assert.doesNotMatch(legacyStyles, /\.nexus-sidebar-(?:left|right)\b|\.nexus-nav-tools\b|\.nexus-tool-panel\b/);
  assert.doesNotMatch(designSystem, /\.nexus-sidebar-(?:left|right)\b|\.nexus-tool-panel\b/);
  assert.equal(manifest.styles.includes("styles/nexus-floating-panels.css"), false);
  assert.match(template, /class="nexus-canvas"/);
  assert.match(sheet, /position: \{ width: 816, height: 874 \}/);
});

test("layout tabs remain available in an external page-navigation portal", () => {
  assert.match(sheet, /_mountLayoutNavigation/);
  assert.match(sheet, /document\.body\.appendChild\(portal\)/);
  assert.match(sheet, /floatingTabs\?\.append\(tabs\)/);
  assert.match(sheet, /data-floating-new-layout/);
  assert.match(sheet, /async _switchLayout\(id\)/);
  assert.match(sheet, /async _editLayoutTab\(id\)/);
  assert.match(template, /class="nexus-layout-tabs-source" hidden/);
  assert.match(legacyStyles, /\.nexus-floating-tabs/);
  assert.match(legacyStyles, /\.nexus-layout-dialog/);
  assert.doesNotMatch(sheet, /nexus-panel-window|Propriedades do layout/);
});

test("Canvas selection, group hierarchy and manual group frames remain independent of removed layer UI", () => {
  assert.match(sheet, /normalizeSheetSelection\(ids, components\)/);
  assert.match(sheet, /expandSheetLayerSelectionToOwningGroups\(requestedIds, hierarchy\)/);
  assert.match(sheet, /reorderSheetLayerComponents\(layout\.components, ids, direction\)/);
  assert.match(sheet, /setManualGroupFrame\(/);
  assert.match(sheet, /resolveSheetLayerMoveSelection\(/);
  assert.match(canvas, /resolveGroupFrameRect\(/);
  assert.match(canvas, /setManualGroupFrame\(/);
  assert.match(canvas, /data-group-resize-handle/);
  assert.doesNotMatch(listeners, /data-layer-select|data-layer-visibility|data-layer-lock|data-group-parent|data-group-setting/);
  assert.doesNotMatch(template, /nexus-layer-list|nexus-layer-row|data-layer-select|data-layer-visibility|data-layer-lock/);
});

test("Library remains an independent application and keeps its insertion/save workflows", () => {
  const library = read("../scripts/library/library-application.js");
  const libraryTemplate = read("../templates/library/library.hbs");
  assert.match(listeners, /_openUniversalLibrary/);
  assert.match(listeners, /openSheetLibraryContextMenu/);
  assert.match(library, /saveSheetResourceToLibrary/);
  assert.match(library, /createLibraryComposition/);
  assert.match(libraryTemplate, /data-library-search/);
  assert.doesNotMatch(library, /NexusPanelWindow|nexus-panel-window/);
  assert.doesNotMatch(libraryStyles, /nexus-panel-window/);
});

test("the Canvas and Library styles no longer depend on the removed panel window class", () => {
  for (const css of [designSystem, legacyStyles, libraryStyles]) {
    assert.doesNotMatch(css, /nexus-panel-window|nexus-tool-panel|nexus-component-inspector|nexus-behavior-editor|nexus-appearance-drawer/);
  }
  assert.match(legacyStyles, /\.nexus-library-application/);
  assert.match(libraryStyles, /\.nexus-library-application/);
});
