import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("every saved Actor Sheet layout is normalized to the standard 800 × 800 Canvas", () => {
  const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
  assert.match(sheet, /_normalizeLayout\(layout\)\s*\{[\s\S]*?layout\.width = 800;\s*layout\.height = 800;/);
  assert.match(sheet, /canvas\.dataset\.layoutWidth = String\(layout\.width\); canvas\.dataset\.layoutHeight = String\(layout\.height\);/);
  assert.match(sheet, /canvas\.style\.width = `\$\{layout\.width\}px`; canvas\.style\.height = `\$\{layout\.height\}px`;/);
});

test("Canvas dimensions are not exposed as per-layout settings", () => {
  const template = read("../templates/actors/actor-sheet.hbs");
  const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
  assert.doesNotMatch(template, /data-layout-setting="(?:width|height)"/);
  assert.doesNotMatch(template, /Dimensões do Canvas/);
  assert.doesNotMatch(sheet, /normalizeSheetCanvasDimensions|getSheetWindowDimensions|sheet-layout-settings\.js/);
  assert.doesNotMatch(sheet, /key === "width" \|\| key === "height"/);
});

test("Canvas template declares the same fixed logical dimensions", () => {
  const template = read("../templates/actors/actor-sheet.hbs");
  assert.match(template, /data-layout-width="800" data-layout-height="800"/);
  assert.match(template, /style="width:800px;height:800px;/);
});
