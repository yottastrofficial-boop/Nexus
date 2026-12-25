import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
const sheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const panels = readFileSync(new URL("../scripts/sheets/sheet-editor-panels.js", import.meta.url), "utf8");
const block = css.match(/\/\* Actor sheet floating page rail:[\s\S]*?\.nexus-floating-add:focus-visible\s*\{[^}]*\}/)?.[0] ?? "";

assert.ok(block, "The floating page rail must have a deliberate visual contract.");
assert.match(block, /box-shadow:\s*none\s*!important/);
assert.match(block, /transition:\s*color \.14s ease, background-color \.14s ease, border-color \.14s ease/);
assert.match(block, /\.nexus-layout-tab\.active\s*\{[^}]*inset 0 0 0 1px/s);
assert.match(block, /outline:\s*2px solid var\(--nexus-highlight-color/);
assert.match(sheet, /getSheetEditorRailPanels\(\)\.map/);
assert.match(panels, /key: "settings"[^\n]*label: "Configurações do editor"/);
assert.match(sheet, /aria-pressed="false"/);
assert.match(sheet, /class="nexus-floating-tabs" aria-label="Páginas da ficha"/);
assert.doesNotMatch(block, /\.nexus-canvas|\.nexus-sheet-element/,
  "Navigation styling must not alter user-authored canvas components.");

console.log("NEXUS actor sheet floating navigation visual contract: OK");
