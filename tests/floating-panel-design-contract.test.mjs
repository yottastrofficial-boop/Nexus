import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const panelWindow = read("../scripts/sheets/panel-window.js");
const libraryApplication = read("../scripts/library/library-application.js");
const styles = read("../styles/nexus-floating-panels.css");
const system = JSON.parse(read("../system.json"));
const manifest = JSON.parse(read("../manifest.json"));
const template = read("../templates/actors/actor-sheet.hbs");
const libraryTemplate = read("../templates/library/library.hbs");

assert.deepEqual(system.styles, manifest.styles,
  "system.json and manifest.json must declare the same ordered style layers.");
assert.equal(system.styles.at(-1), "styles/nexus-floating-panels.css",
  "The specialized floating-window shell must load after the Design System.");

assert.match(sheet, /const panelSizes = Object\.fromEntries\(panelKeys\.map\(key => \[key, \[400, 600\]\]\)\)/,
  "All six native editor panels must use the same 400 × 600 base dimensions.");
assert.match(panelWindow, /position: \{ width: 400, height: 600 \}/);
assert.match(panelWindow, /resizable:\s*false/,
  "The native editor windows must keep the shared dimensions.");
assert.match(libraryApplication, /position: \{ width: 400, height: 600 \}/,
  "The standalone Library must use the same 400 × 600 base dimensions.");
assert.match(libraryApplication, /resizable:\s*false/);

assert.match(styles, /\.nexus-panel-window[\s\S]*?box-sizing:\s*border-box/);
assert.match(styles, /\.nexus-native-panel-content[\s\S]*?overflow-x:\s*hidden/);
assert.match(styles, /\.nexus-native-panel-content[\s\S]*?overflow-y:\s*auto/);
assert.match(styles, /\.nexus-tool-panel\[data-tool-panel="style"\] > h3:first-child/);
assert.doesNotMatch(styles, /\.nexus-native-panel-content > h3\s*,/,
  "Section headings must not be hidden by a generic direct-child selector.");
assert.match(styles, /\.nexus-settings-rail:has\(> button:only-child\)/,
  "A single non-switchable settings category must not reserve a tab row.");

assert.match(styles, /\.nexus-library-application[\s\S]*?width:\s*400px\s*!important/);
assert.match(styles, /\.nexus-library-application[\s\S]*?min-width:\s*0\s*!important/);
assert.match(styles, /\.nexus-library-section-tabs[\s\S]*?flex-direction:\s*row/);
assert.match(styles, /\.nexus-library-workspace[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)\s*!important/);
assert.match(styles, /\.nexus-library-details[\s\S]*?overflow:\s*auto/);
assert.match(styles, /\.nexus-library-sidebar-resizer[\s\S]*?display:\s*none\s*!important/);

assert.match(template, /data-tool-panel="style"/);
assert.match(template, /<h3>Tipografia<\/h3>/,
  "The typography section heading must remain present in the Appearance panel.");
assert.match(libraryTemplate, /data-library-search/,
  "The Library's actual resource search must remain available.");
assert.doesNotMatch(template + libraryTemplate, /Adicionar elemento à ficha|Buscar componentes/i,
  "Prototype-only component-picker copy must not be introduced into production menus.");

console.log("NEXUS unified floating menu design contract: OK");

assert.match(styles, /html\\.nexus-design-system \\.nexus-library-application \\.nexus-library-tabs\\s*\\{/,
  "Standalone Library workspace tabs must receive the shared minimalist tab treatment.");
assert.match(styles, /\\.nexus-library-application \\.nexus-library-tabs \\.nexus-library-tab:has\\(\\.nexus-library-tab-select\\[aria-selected="true"\\]\\)/,
  "The active standalone Library tab must be identified by the shared underline, not a filled panel.");
assert.match(styles, /\\.nexus-library-application \\.nexus-library-tabs :is\\([\\s\\S]*?focus-visible/,
  "Standalone Library tab controls must retain a visible keyboard-focus indicator.");
