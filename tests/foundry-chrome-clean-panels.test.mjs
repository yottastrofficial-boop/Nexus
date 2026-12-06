import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const legacy = read("../styles/nexus-v1.0.0.css");
const template = read("../templates/actors/actor-sheet.hbs");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const designSystem = read("../styles/nexus-design-system.css");

assert.match(template, /class="nexus-layout-tabs-source" hidden/,
  "The tab source must not render as an attached sidebar panel.");
assert.doesNotMatch(template, /class="nexus-sidebar nexus-sidebar-right"/,
  "The actor sheet must not keep a permanent right sidebar for layout navigation.");
assert.match(sheet, /data-sheet-library/, "The new Library control must be mounted in the external left rail.");
assert.match(sheet, /nexus-sheet-navigation-portal/, "The Library control must live in the external navigation portal.");
assert.match(sheet, /libraryButton\.hidden = root\.dataset\.mode !== "config"/, "The Library launcher must only appear in Configuration mode.");
assert.doesNotMatch(template, /nexus-open-library|data-open-nexus-library/);
assert.ok(sheet.includes("floatingTabs?.append(tabs)"), "Layout buttons remain in the floating portal.");
const floatingRightRule = legacy.slice(legacy.indexOf("NEXUS 1.0.0.117 — rails independentes"));
assert.ok(floatingRightRule.includes(".nexus-floating-ui .nexus-floating-right {") &&
  floatingRightRule.includes("background:transparent !important; box-shadow:none !important; backdrop-filter:none !important;"),
  "The right rail container must be transparent while each button keeps its own surface.");
assert.match(legacy, /\.nexus-floating-tabs \.nexus-layout-tab,[\s\S]*?box-shadow:0 3px 10px #0005 !important;/,
  "Each layout button must retain its own floating surface.");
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
