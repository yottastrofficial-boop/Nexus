import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const canvas = read("../scripts/sheets/canvas-interactions.js");
const template = read("../templates/actors/actor-sheet.hbs");
const studio = read("../scripts/apps/design-studio.js");
const init = read("../scripts/nexus-v1.0.0.js");
const dsCss = read("../styles/nexus-design-system.css");
const sheetCss = read("../styles/nexus-v1.0.0.css");

assert.match(sheet, /position: \{ width: 1320, height: 874 \}/);
assert.match(sheet, /normalizeSheetSelection\(ids, components\)/);
assert.match(sheet, /createSheetInteractionState/);
assert.match(sheet, /get _selectedIds\(\)/);
assert.match(canvas, /beginGroupMove/);
assert.match(canvas, /beginGroupResize/);
assert.match(template, /class="nexus-canvas"/);
assert.doesNotMatch(sheet, /NexusPanelWindow|_mountFloatingUI|_nexusPanelWindows|_nexusFloatingCleanup|data-nexus-floating-for|nexus-floating-tabs|nexus-panel-window/);
assert.doesNotMatch(template, /data-tool-panel|data-inspector-tab|data-appearance-panel|nexus-panel-source|nexus-component-inspector|nexus-behavior-editor|nexus-layout-tabs|data-layout-tab/);

assert.match(studio, /design\.application = this/);
assert.match(studio, /if \(design\.application === this\) design\.application = null/);
assert.match(init, /registerStudio\(DesignStudioMenuApplication\)/);
assert.match(dsCss, /#sidebar-tabs menu > li > button\[role="tab"\]/);
assert.doesNotMatch(dsCss, /#sidebar-tabs > \.sidebar-tab/);
assert.doesNotMatch(dsCss, /#sidebar\s*\{[^}]*display:\s*flex/s);
assert.match(dsCss, /grid-template-columns: minmax\(0, 1fr\) !important/);
assert.match(sheetCss, /\.nexus-sheet\[data-mode="play"\] \.nexus-workspace/);
assert.match(sheetCss, /min-height:0 !important/);

console.log("NEXUS Canvas interface regression contracts passed");
