import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
const canvas = read("../scripts/sheets/canvas-interactions.js");
const template = read("../templates/actors/actor-sheet.hbs");
const styles = read("../styles/nexus-v1.0.0.css");

test("the Actor Sheet no longer creates floating editor menus or ApplicationV2 panel windows", () => {
  assert.match(sheet, /_mountLayoutNavigation/);
  assert.doesNotMatch(sheet, /NexusPanelWindow|_nexusPanelWindows|_mountFloatingUI|_openFloatingPanel|_onPanelWindowClosed/);
  assert.doesNotMatch(listeners, /_mountFloatingUI|_openFloatingPanel/);
  assert.doesNotMatch(canvas, /_openFloatingPanel|_nexusPanelWindows|hasOpenSheetEditorPanel/);
  assert.doesNotMatch(template, /nexus-panel-source|data-tool-panel|nexus-appearance-drawer/);
  assert.doesNotMatch(styles, /nexus-floating-tools|nexus-floating-tool-label|nexus-has-workspace-toolbar/);
});

test("page navigation and the fixed Canvas remain available", () => {
  assert.match(template, /class="nexus-layout-tabs-source" hidden/);
  assert.match(template, /class="nexus-layout-tabs"/);
  assert.match(template, /data-layout-width="800" data-layout-height="800"/);
  assert.match(sheet, /data-floating-new-layout/);
  assert.match(sheet, /_switchLayout\(tab\.dataset\.layoutId\)/);
  assert.match(sheet, /_editLayoutTab\(tab\.dataset\.layoutId\)/);
  assert.match(template, /class="nexus-canvas"/);
});
