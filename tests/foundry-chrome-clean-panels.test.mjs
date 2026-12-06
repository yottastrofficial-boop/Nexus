import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const legacy = read("../styles/nexus-v1.0.0.css");
const template = read("../templates/actors/actor-sheet.hbs");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const designSystem = read("../styles/nexus-design-system.css");
const universalStyles = read("../styles/nexus-universal-library.css");

assert.doesNotMatch(template, /nexus-layout-tabs-source|nexus-panel-source|data-tool-panel|nexus-component-inspector/,
  "The actor sheet must not retain hidden legacy panel or page-navigation markup.");
assert.doesNotMatch(template, /class="nexus-sidebar nexus-sidebar-right"/,
  "The actor sheet must not keep a permanent right sidebar for layout navigation.");
assert.doesNotMatch(sheet, /nexus-open-library|libraryButton|floatingLibrary/, "The obsolete Library launcher must not be mounted in the sheet.");
assert.doesNotMatch(template, /nexus-open-library|data-open-nexus-library/);
assert.doesNotMatch(sheet, /floatingTabs|_mountFloatingUI|data-nexus-floating-for|NexusPanelWindow|nexus-panel-window/,
  "The legacy floating workspace must not be mounted or retained.");
assert.doesNotMatch(legacy, /\.nexus-floating-ui|\.nexus-floating-tools|\.nexus-floating-tabs|\.nexus-panel-window/,
  "Legacy floating workspace styles must be removed.");
assert.doesNotMatch(designSystem, /\.nexus-panel-window|\.nexus-tool-panel|\.nexus-layout-tabs|\.nexus-layout-tab/,
  "The Design System must not retain selectors for removed sheet panels or page tabs.");
assert.doesNotMatch(universalStyles, /\.nexus-panel-window/,
  "The Universal Library must no longer depend on the retired sheet panel window.");
assert.match(legacy, /html\.nexus-design-system #hotbar #action-bar,[\s\S]*?background:transparent !important/,
  "Only the action-bar backdrop behind the macro slots is made transparent.");
assert.match(legacy, /html\.nexus-design-system #hotbar \.macro:hover/,
  "Native macro slots and hover behavior remain available.");
assert.match(legacy, /html\.nexus-design-system #players,[\s\S]*?background:transparent !important/,
  "The player list's outer panel is transparent.");
assert.match(legacy, /html\.nexus-design-system #players \.player \{/,
  "Player entries are preserved rather than hidden or removed.");

console.log("NEXUS floating tabs and clean Foundry chrome contract: OK");

assert.match(designSystem, /NEXUS 1\.0\.0\.119 — preserve native V14 sidebar structure/);
assert.match(designSystem, /#sidebar-tabs menu > li > button\[role="tab"\]/);
assert.doesNotMatch(designSystem, /#sidebar-tabs > \.sidebar-tab/);
assert.match(designSystem, /grid-template-columns: minmax\(0, 1fr\) !important/);
