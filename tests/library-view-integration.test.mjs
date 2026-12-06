import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = async path => readFile(new URL(path, import.meta.url), "utf8");

test("the sheet opens the shared Universal Library from its floating Library control", async () => {
  const template = await read("../templates/actors/actor-sheet.hbs");
  const sheet = await read("../scripts/sheets/actor-sheet-v1.0.0.js");
  const listeners = await read("../scripts/sheets/actor-sheet-listeners.js");
  const entry = await read("../scripts/nexus-v1.0.0.js");
  assert.match(sheet, /data-sheet-library/);
  assert.match(sheet, /_openUniversalLibrary/);
  assert.match(listeners, /sheet\._openUniversalLibrary\s*=\s*\(\)\s*=>/);
  assert.match(listeners, /library\?\.open/);
  assert.match(listeners, /createActorSheetLibraryContext/);
  assert.match(template, /class="nexus-canvas"/);
  assert.match(entry, /registerMenu\("nexus", "universalLibrary"/);
});

test("the Library remains separate from the sheet Canvas", async () => {
  const template = await read("../templates/actors/actor-sheet.hbs");
  const sheet = await read("../scripts/sheets/actor-sheet-v1.0.0.js");
  const library = await read("../scripts/library/library-application.js");
  assert.doesNotMatch(template, /nexus-library-panel|data-tool-panel="library"/);
  assert.doesNotMatch(sheet, /_mountLibrary\(/);
  assert.match(library, /id: "nexus-library"/);
});
