import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const legacy = read("../styles/nexus-v1.0.0.css");
const template = read("../templates/actors/actor-sheet.hbs");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const designSystem = read("../styles/nexus-design-system.css");

assert.doesNotMatch(template, /nexus-layout-tabs-source|nexus-sidebar|data-tool-panel|nexus-floating|nexus-panel-source/);
assert.doesNotMatch(sheet, /nexus-open-library|libraryButton|floatingLibrary|_getHeaderControls|NexusPanelWindow/);
assert.doesNotMatch(legacy, /\.nexus-floating|\.nexus-panel-window|\.nexus-tool-panel/);
assert.match(designSystem, /#sidebar-tabs menu > li > button\[role="tab"\]/);
assert.doesNotMatch(designSystem, /#sidebar-tabs > \.sidebar-tab/);
assert.doesNotMatch(designSystem, /#sidebar\s*\{[^}]*display:\s*flex/s);
assert.match(designSystem, /grid-template-columns: minmax\(0, 1fr\) !important/);
assert.match(legacy, /html\.nexus-design-system #hotbar #action-bar,[\s\S]*?background:transparent !important/);
assert.match(legacy, /html\.nexus-design-system #hotbar \.macro:hover/);
assert.match(legacy, /html\.nexus-design-system #players,[\s\S]*?background:transparent !important/);
assert.match(legacy, /html\.nexus-design-system #players \.player \{/);

console.log("NEXUS clean Foundry chrome and Canvas-only sheet contract: OK");
