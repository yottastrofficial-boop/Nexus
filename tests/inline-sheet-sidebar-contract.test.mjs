import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
const canvas = read("../scripts/sheets/canvas-interactions.js");
const template = read("../templates/actors/actor-sheet.hbs");
const designSystem = read("../styles/nexus-design-system.css");
const legacyStyles = read("../styles/nexus-v1.0.0.css");
const universalStyles = read("../styles/nexus-universal-library.css");
const system = JSON.parse(read("../system.json"));

test("the old tool rails and ApplicationV2 editor windows are absent", () => {
  for (const token of ["nexus-floating-tools", "nexus-floating-ui", "nexus-floating-right", "nexus-panel-window", "NexusPanelWindow", "data-tool-panel"]) {
    assert.equal(sheet.includes(token) || listeners.includes(token) || template.includes(token), false, `Unexpected legacy UI reference: ${token}`);
  }
  assert.doesNotMatch(legacyStyles, /\.nexus-floating|\.nexus-panel-window|\.nexus-tool-panel|\.nexus-layout-tabs/);
  assert.doesNotMatch(designSystem, /\.nexus-floating|\.nexus-panel-window|\.nexus-tool-panel/);
  assert.equal(system.styles.includes("styles/nexus-floating-panels.css"), false);
  assert.doesNotMatch(canvas, /contextmenu|showUniversalContextMenu|_openFloatingPanel/);
});

test("the Canvas remains a single-column, fixed-size surface", () => {
  assert.match(template, /class="nexus-workspace nexus-workspace-clean"/);
  assert.match(template, /data-layout-width="800" data-layout-height="800"/);
  assert.match(template, /style="width:800px;height:800px;/);
  assert.match(designSystem, /\.nexus-sheet \.nexus-workspace[\s\S]*?display: grid !important/);
  assert.match(designSystem, /grid-template-columns: minmax\(0, 1fr\) !important/);
  assert.match(legacyStyles, /\.nexus-group-surface \{ min-width:0; min-height:0;/);
});

test("native Foundry chrome and the independent Universal Library remain styled", () => {
  assert.match(designSystem, /#sidebar-tabs menu > li > button\[role="tab"\]/);
  assert.doesNotMatch(designSystem, /#sidebar-tabs > \.sidebar-tab/);
  assert.doesNotMatch(designSystem, /#sidebar\s*\{[^}]*display:\s*flex/s);
  assert.match(universalStyles, /nexus-library-application/);
});

console.log("Canvas-only sheet/sidebar contract: OK");
