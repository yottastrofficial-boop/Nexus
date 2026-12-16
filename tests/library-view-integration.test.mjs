import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const sheetTemplate = await readFile(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
const systemEntry = await readFile(new URL("../scripts/nexus-v1.0.0.js", import.meta.url), "utf8");
const sheetListeners = await readFile(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");
const sheetLibraryContext = await readFile(new URL("../scripts/sheets/actor-sheet-library-context.js", import.meta.url), "utf8");
const sheetController = await readFile(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const libraryApplication = await readFile(new URL("../scripts/library/library-application.js", import.meta.url), "utf8");

test("character sheet opens the shared Universal Library", () => {
  assert.doesNotMatch(sheetTemplate, /data-open-nexus-library|nexus-open-library/);
  assert.match(sheetListeners, /game\.nexus\?\.library\?\.open/);
  assert.match(sheetLibraryContext, /source: "actor-sheet"/);
  assert.match(sheetListeners, /createActorSheetLibraryContext/);
  assert.match(sheetLibraryContext, /canApplyResource/);
  assert.match(sheetLibraryContext, /applyResource/);
  assert.match(sheetLibraryContext, /getUpdateInfo/);
  assert.match(sheetLibraryContext, /updateDefinition/);
  assert.match(sheetLibraryContext, /updateInstances/);
  assert.match(sheetLibraryContext, /getLibraryMediaInsertionSource/);
  assert.match(libraryApplication, /id: "nexus-library"/);
  assert.match(systemEntry, /registerMenu\("nexus", "universalLibrary"/);
  assert.match(systemEntry, /class extends LibraryApplication/);
  assert.match(systemEntry, /game\.nexus\.library\.application/);
  assert.match(systemEntry, /type: LibraryMenuApplication/);
});

test("character sheet no longer mounts the legacy embedded library", () => {
  assert.doesNotMatch(sheetTemplate, /nexus-library-panel|data-tool-panel="library"/);
  assert.doesNotMatch(sheetListeners, /mountLibraryView|nexus-library-panel/);
  assert.doesNotMatch(sheetController, /_mountLibrary\(/);
});
