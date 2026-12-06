import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const styles = read("../styles/nexus-v1.0.0.css");

test("Canvas-only presentation hides editor and page navigation without deleting their source data", () => {
  assert.match(sheet, /const SHEET_CANVAS_ONLY_MODE = true/);
  assert.match(sheet, /portal\.className = SHEET_CANVAS_ONLY_MODE \? "nexus-floating-ui is-canvas-only"/);
  assert.match(sheet, /SHEET_CANVAS_ONLY_MODE \? "" : SHEET_TOOL_NAVIGATION\.map/);
  assert.match(sheet, /SHEET_CANVAS_ONLY_MODE \? "" : `<button type="button" class="nexus-floating-add"/);
  assert.match(sheet, /if \(SHEET_CANVAS_ONLY_MODE\) \{[\s\S]*?this\._nexusPanelWindows\.clear\(\);[\s\S]*?this\._openAppearancePanels\.clear\(\);/);
  assert.match(sheet, /if \(SHEET_CANVAS_ONLY_MODE\) return null;/);
  assert.match(styles, /\.nexus-floating-ui\.is-canvas-only\s*\{\s*display:\s*none !important;/);
});

test("active layout resolution and layout persistence remain intact", () => {
  assert.match(sheet, /async _switchLayout\(id\)/);
  assert.match(sheet, /const layouts = await this\._readLayouts\(\)/);
  assert.match(sheet, /await this\.actor\.setFlag\("nexus", "activeLayout", id\)/);
  assert.match(sheet, /async _newLayout\(\)/);
  assert.match(sheet, /this\._writeLayouts\(/);
});

test("layout tab DOM remains a hidden presentation source and is not deleted from stored layouts", () => {
  assert.match(sheet, /const tabs = root\.querySelector\("\.nexus-layout-tabs"\)/);
  assert.match(sheet, /floatingTabs\?\.append\(tabs\)/);
  assert.match(sheet, /root\.querySelector\("\.nexus-layout-tabs-source"\)\?\.remove\(\)/);
  assert.match(sheet, /data-floating-new-layout/);
  assert.match(sheet, /this\._newLayout\(\)/);
});
