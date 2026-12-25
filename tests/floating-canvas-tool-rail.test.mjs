import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const template = read("../templates/actors/actor-sheet.hbs");
const panelRegistry = read("../scripts/sheets/sheet-editor-panels.js");
const css = read("../styles/nexus-v1.0.0.css");

const railStart = sheet.indexOf('<div class="nexus-floating-left"');
const railEnd = sheet.indexOf('<div class="nexus-floating-right"', railStart);
assert.ok(railStart >= 0 && railEnd > railStart, "The lateral tool rail must be mounted in the floating portal.");
const rail = sheet.slice(railStart, railEnd);

for (const key of ["settings", "style", "component", "layers", "aliases", "behavior", "library"]) {
  assert.match(panelRegistry, new RegExp(`key: "\${key}"`), `The ${key} destination must remain in the shared panel registry.`);
}
assert.match(sheet, /getSheetEditorRailPanels\(\)\.map/);
assert.match(sheet, /\$\{railButtons\}/,
  "The panel registry must be rendered into the left rail.");
assert.doesNotMatch(rail, /nexus-floating-tool-group|nexus-floating-rail-divider/, "The rail must not use decorative groups or dividers.");
assert.match(rail, /role="toolbar"/);
assert.match(sheet, /aria-pressed="false"/);
assert.match(sheet, /button\.setAttribute\("aria-pressed", String\(active\)\)/,
  "The active tool state must be exposed to assistive technology.");
assert.match(sheet, /<nav class="nexus-floating-tabs" aria-label="Páginas da ficha"><\/nav>/,
  "Page navigation must remain a separate right-side rail.");
assert.doesNotMatch(template, /data-floating-panel|nexus-floating-ui/,
  "Floating navigation belongs to the editor shell, not inside the Canvas template.");
assert.match(css, /\.nexus-floating-ui \.nexus-floating-left-rail button\[data-floating-panel\]/);
assert.match(css, /\.nexus-universal-context-menu/);
assert.match(css, /nexus-universal-context-separator \{[\s\S]*?display:block/);
assert.doesNotMatch(css, /\.nexus-group-resize-handle/);
assert.match(css, /button\[data-floating-panel\]\[aria-pressed="true"\]/);
assert.match(css, /prefers-reduced-motion:reduce/);

console.log("NEXUS lateral Canvas tool rail contract: OK");

assert.doesNotMatch(read("../scripts/sheets/canvas-group-rendering.js"), /nexus-group-resize-handle/, "Groups must not render resize handles.");
assert.doesNotMatch(read("../scripts/sheets/canvas-interactions.js"), /group-resize|nexus-group-resize-handle|resizeGroupFrame/, "Group resizing must not be available by pointer or keyboard.");
