import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  normalizeSheetCanvasDimensions,
  normalizeSheetCanvasLayoutDimensions,
  getSheetWindowDimensions
} from "../scripts/sheets/sheet-layout-settings.js";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("Canvas width preserves the historical 800–1000 range", () => {
  assert.deepEqual(normalizeSheetCanvasDimensions({ width: 900, height: 700 }, "width", 950), {
    width: 950, height: 700
  });
  assert.deepEqual(normalizeSheetCanvasDimensions({ width: 900, height: 700 }, "width", 200), {
    width: 800, height: 700
  });
  assert.deepEqual(normalizeSheetCanvasDimensions({ width: 900, height: 700 }, "width", 5000), {
    width: 1000, height: 700
  });
});

test("Canvas height preserves the historical 300–3000 range", () => {
  assert.deepEqual(normalizeSheetCanvasDimensions({ width: 900, height: 700 }, "height", 1200), {
    width: 900, height: 1200
  });
  assert.deepEqual(normalizeSheetCanvasDimensions({ width: 900, height: 700 }, "height", 100), {
    width: 900, height: 300
  });
  assert.deepEqual(normalizeSheetCanvasDimensions({ width: 900, height: 700 }, "height", 5000), {
    width: 900, height: 3000
  });
});

test("stored Canvas dimensions survive layout normalization", () => {
  assert.deepEqual(normalizeSheetCanvasLayoutDimensions({ width: 950, height: 1400 }), {
    width: 950, height: 1400
  });
  assert.deepEqual(normalizeSheetCanvasLayoutDimensions({ width: 700, height: 4000 }), {
    width: 800, height: 3000
  });
  assert.deepEqual(normalizeSheetCanvasLayoutDimensions({ width: 1000, height: 300 }), {
    width: 1000, height: 300
  });
});

test("invalid dimension input falls back safely without mutating the layout", () => {
  const layout = { width: 920, height: 1100, custom: true };
  assert.deepEqual(normalizeSheetCanvasDimensions(layout, "width", ""), { width: 800, height: 1100 });
  assert.deepEqual(layout, { width: 920, height: 1100, custom: true });
});

test("outer sheet window fits the viewport without changing Canvas dimensions", () => {
  assert.deepEqual(getSheetWindowDimensions({
    width: 1000, height: 1200, viewportWidth: 1600, viewportHeight: 1000
  }), { width: 1040, height: 976 });
  assert.deepEqual(getSheetWindowDimensions({
    width: 1000, height: 3000, viewportWidth: 900, viewportHeight: 650
  }), { width: 876, height: 626 });
  assert.deepEqual(getSheetWindowDimensions({
    width: Number.NaN, height: Number.NaN, viewportWidth: 1280, viewportHeight: 800
  }), { width: 840, height: 776 });
});

test("Actor Sheet settings expose and persist the historical Canvas dimensions", () => {
  const template = read("../templates/actors/actor-sheet.hbs");
  const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
  assert.match(template, /data-layout-setting="width"/);
  assert.match(template, /data-layout-setting="height"/);
  assert.match(sheet, /normalizeSheetCanvasDimensions\(layout, key, input\.value\)/);
  assert.match(sheet, /normalizeSheetCanvasLayoutDimensions\(layout\)/);
  assert.doesNotMatch(sheet, /layout\.width\s*=\s*800;\s*layout\.height\s*=\s*800;/);
  assert.match(sheet, /getSheetWindowDimensions\(/);
  assert.match(sheet, /this\.setPosition\(windowDimensions\)/);
});
