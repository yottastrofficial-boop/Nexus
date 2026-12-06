import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("sheet panel window layering is no longer part of the Actor Sheet", () => {
  const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
  const canvas = read("../scripts/sheets/canvas-interactions.js");
  assert.doesNotMatch(sheet, /resolveNexusFloatingLayer|NexusPanelWindow|_nexusPanelWindows/);
  assert.doesNotMatch(canvas, /nexus-window-active|_nexusPanelWindows/);
});
