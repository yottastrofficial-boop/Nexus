import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const template = read("../templates/actors/actor-sheet.hbs");
const css = read("../styles/nexus-v1.0.0.css");

const railStart = sheet.indexOf('<div class="nexus-floating-left"');
const railEnd = sheet.indexOf('<div class="nexus-floating-right"', railStart);
assert.ok(railStart >= 0 && railEnd > railStart, "The lateral tool rail must be mounted in the floating portal.");
const rail = sheet.slice(railStart, railEnd);

for (const key of ["settings", "style", "component", "layers", "aliases", "behavior", "library"]) {
  assert.ok(rail.includes(`data-floating-panel="${key}"`), `The ${key} destination must remain accessible from the left rail.`);
}
assert.equal((rail.match(/nexus-floating-tool-group/g) ?? []).length, 3,
  "Tools must be separated into three semantic groups.");
assert.equal((rail.match(/nexus-floating-rail-divider/g) ?? []).length, 2,
  "Visual dividers must separate the three tool groups.");
assert.match(rail, /role="toolbar"/);
assert.match(rail, /aria-label="Editor e aparência"/);
assert.match(rail, /aria-label="Estrutura e comportamento"/);
assert.match(rail, /aria-label="Biblioteca"/);
assert.match(rail, /aria-pressed="false"/);
assert.match(sheet, /button\.setAttribute\("aria-pressed", String\(active\)\)/,
  "The active tool state must be exposed to assistive technology.");
assert.match(sheet, /<nav class="nexus-floating-tabs" aria-label="Páginas da ficha"><\/nav>/,
  "Page navigation must remain a separate right-side rail.");
assert.doesNotMatch(template, /data-floating-panel|nexus-floating-ui/,
  "Floating navigation belongs to the editor shell, not inside the Canvas template.");
assert.match(css, /\.nexus-floating-ui \.nexus-floating-tool-group/);
assert.match(css, /\.nexus-floating-rail-divider/);
assert.match(css, /button\[data-floating-panel\]\[aria-pressed="true"\]/);
assert.match(css, /prefers-reduced-motion:reduce/);

console.log("NEXUS lateral Canvas tool rail contract: OK");
