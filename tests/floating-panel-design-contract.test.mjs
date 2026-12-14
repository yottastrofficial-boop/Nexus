import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const windowClass = read("../scripts/sheets/panel-window.js");
const styles = read("../styles/nexus-floating-panels.css");
const manifest = JSON.parse(read("../manifest.json"));
const template = read("../templates/actors/actor-sheet.hbs");

assert.match(sheet, /const panelSizes = Object\.fromEntries\(panelKeys\.map\(key => \[key, \[400, 600\]\]\)\)/,
  "Every floating tool destination must use the same 400 × 600 base dimensions.");
assert.match(windowClass, /position: \{ width: 400, height: 600 \}/,
  "ApplicationV2 panel defaults must use the shared 400 × 600 dimensions.");
assert.match(styles, /box-sizing:\s*border-box/);
assert.match(styles, /width:\s*400px/);
assert.match(styles, /height:\s*600px/);
assert.match(styles, /max-width:\s*calc\(100vw - 16px\)/);
assert.match(styles, /max-height:\s*calc\(100vh - 16px\)/);
assert.match(styles, /\.nexus-panel-window \.window-header/);
assert.match(styles, /\.nexus-native-panel-content/);
assert.match(styles, /\.nexus-inspector-tabs/);
assert.match(styles, /\.nexus-data-mode/);
assert.match(styles, /\.nexus-settings-rail/);
assert.match(styles, /\.nexus-library-tabs/);
assert.match(styles, /box-shadow:\s*inset 0 -2px var\(--nexus-highlight-color/,
  "Selected tabs must use a restrained underline instead of bordered button cards.");
assert.match(styles, /\.nexus-native-panel-content > h3/);
assert.doesNotMatch(template, /Adicionar elemento à ficha|Buscar componentes/i,
  "The shared shell must not introduce prototype-only copy into the real menus.");
assert.ok(manifest.styles.indexOf("styles/nexus-design-system.css") < manifest.styles.indexOf("styles/nexus-floating-panels.css"));
assert.equal(manifest.styles.at(-1), "styles/nexus-floating-panels.css",
  "Floating panel rules must be the final presentation layer.");

console.log("NEXUS unified floating menu design contract: OK");
