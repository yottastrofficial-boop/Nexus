import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const template = read("../templates/actors/actor-sheet.hbs");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
const canvas = read("../scripts/sheets/canvas-interactions.js");
const system = JSON.parse(read("../system.json"));

test("embedded editor menus and their navigation are removed from the Actor Sheet", () => {
  for (const source of [template, sheet, listeners, canvas]) {
    assert.doesNotMatch(source, /nexus-floating-tools|data-floating-tool|data-sheet-tool-panel|data-tool-panel|NexusPanelWindow|_nexusPanelWindows|_mountFloatingUI|_openFloatingPanel/);
  }
  assert.doesNotMatch(template, /nexus-panel-source|nexus-appearance-drawer|nexus-component-inspector/);
  assert.match(sheet, /_mountLayoutNavigation/);
  assert.match(template, /class="nexus-layout-tabs-source" hidden/);
  assert.match(template, /class="nexus-canvas"/);
});

test("the Universal Library remains an independent application", () => {
  const library = read("../scripts/library/library-application.js");
  const libraryTemplate = read("../templates/library/library.hbs");
  assert.match(sheet, /_openUniversalLibrary/);
  assert.match(library, /saveSheetResourceToLibrary/);
  assert.match(library, /createLibraryComposition/);
  assert.match(libraryTemplate, /data-library-search/);
  assert.doesNotMatch(template, /data-tool-panel="library"/);
});

test("the panel-only stylesheet is no longer loaded", () => {
  assert.equal(system.styles.includes("styles/nexus-floating-panels.css"), false);
});
