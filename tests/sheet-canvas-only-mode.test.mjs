import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const template = read("../templates/actors/actor-sheet.hbs");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
const canvas = read("../scripts/sheets/canvas-interactions.js");
test("the restored sheet exposes its complete legacy editing workspace", () => {
  for (const panel of ["settings", "component", "behavior", "layers"]) assert.ok(template.includes('data-tool-panel="' + panel + '"'));
  assert.match(template, /data-inspector-tab/);
  assert.match(sheet, /NexusPanelWindow/);
  assert.match(sheet, /_mountFloatingUI/);
  assert.match(listeners, /sheet\._mountFloatingUI\(html\)/);
});
test("the Canvas remains editable in Appearance mode and preserves persisted layouts", () => {
  assert.match(template, /class="nexus-canvas"/);
  assert.match(sheet, /this\._mode \?\?= "play"/);
  assert.match(sheet, /async _readLayouts\(\)/);
  assert.match(sheet, /async _writeLayouts\(/);
  assert.match(sheet, /async _saveCanvas\(/);
  assert.match(sheet, /this\._mode !== "appearance"/);
  assert.match(canvas, /beginGroupResize/);
  assert.match(canvas, /beginGroupMove/);
});
console.log("Legacy Canvas workspace mode contract: OK");