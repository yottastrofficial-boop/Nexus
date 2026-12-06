import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const template = read("../templates/actors/actor-sheet.hbs");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
const skills = read("../scripts/sheets/actor-sheet-skill-listeners.js");
const resources = read("../scripts/sheets/actor-sheet-resource-listeners.js");
const library = read("../scripts/library/library-application.js");
const libraryTemplate = read("../templates/library/library.hbs");
const backup = read("../scripts/library/library-backup-service.js");

test("the Actor Sheet template contains only the Canvas surface", () => {
  assert.match(template, /class="nexus-canvas"/);
  assert.doesNotMatch(template, /data-tool-panel|nexus-floating|nexus-layout-tabs|nexus-panel-source|data-inspector-tab|data-layer-select|data-alias-create/);
  assert.doesNotMatch(sheet, /_getHeaderControls|_mountFloatingUI|NexusPanelWindow|_openFloatingPanel/);
  assert.doesNotMatch(listeners, /data-tool-panel|data-inspector-tab|data-layer-command|data-alias-create|data-layout-setting/);
});

test("Canvas content interactions remain connected to their focused listeners", () => {
  assert.match(template, /data-skill-roll=/);
  assert.match(template, /data-resource-slider/);
  assert.match(template, /data-system-path/);
  assert.match(template, /data-component-local-value/);
  assert.match(template, /data-table-cell/);
  assert.match(listeners, /activateActorSheetSkillListeners/);
  assert.match(listeners, /activateActorSheetResourceListeners/);
  assert.match(skills, /\[data-skill-roll\]/);
  assert.match(resources, /\[data-resource-slider\]/);
  assert.match(listeners, /\[data-system-path\]/);
  assert.match(listeners, /\[data-component-local-value\]/);
  assert.match(listeners, /\[data-table-cell\]/);
});

test("the Universal Library remains independent and can transfer resources to the Canvas", () => {
  assert.match(listeners, /sheet\._openUniversalLibrary = \(\) =>/);
  assert.match(listeners, /createActorSheetLibraryContext/);
  assert.match(listeners, /getLibraryMediaInsertionSource/);
  assert.match(listeners, /createUniversalCardModel/);
  assert.match(library, /export function createLibraryApplicationClass/);
  assert.match(library, /createLibraryCatalogExplorer/);
  assert.match(libraryTemplate, /data-library-search/);
  assert.match(libraryTemplate, /data-library-generic-items/);
  assert.match(backup, /const exportCode/);
  assert.match(backup, /const importCode/);
});
