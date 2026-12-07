import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
test("saved layouts normalize to the shared logical Canvas size", () => {
  const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
  assert.match(sheet, /_normalizeLayout\(layout\)[\s\S]*?layout\.width = 800;\s*layout\.height = 800;/);
});
test("the legacy editor exposes grid, snap and guide controls", () => {
  const template = read("../templates/actors/actor-sheet.hbs");
  assert.match(template, /data-layout-setting="gridSize"/);
  assert.match(template, /data-layout-setting="gridEnabled"/);
  assert.match(template, /data-layout-setting="snapEnabled"/);
  assert.match(template, /data-layout-setting="guidesEnabled"/);
});
test("Canvas template declares the shared logical dimensions", () => {
  const template = read("../templates/actors/actor-sheet.hbs");
  assert.match(template, /data-layout-width="800" data-layout-height="800"/);
});
console.log("Legacy sheet layout settings: OK");