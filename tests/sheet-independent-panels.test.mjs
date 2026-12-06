import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { THEME_TOKENS } from "../scripts/core/theme.js";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const template = read("../templates/actors/actor-sheet.hbs");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
const canvas = read("../scripts/sheets/canvas-interactions.js");
const context = read("../scripts/sheets/actor-sheet-context.js");
const css = read("../styles/nexus-v1.0.0.css");
const designSystem = read("../styles/nexus-design-system.css");
const system = JSON.parse(read("../system.json"));
const libraryCss = read("../styles/nexus-universal-library.css");

const relativeLuminance = hex => {
  const channels = hex.match(/[0-9a-f]{2}/gi).map(value => parseInt(value, 16) / 255);
  const linear = channels.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
};
const contrastRatio = (foreground, background) => {
  const a = relativeLuminance(foreground), b = relativeLuminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};
for (const [themeId, theme] of Object.entries(THEME_TOKENS)) {
  for (const surface of ["panel", "surface", "input"]) {
    assert.ok(contrastRatio(theme.text, theme[surface]) >= 4.5, `Theme ${themeId} must keep normal text readable on ${surface}.`);
  }
}

for (const legacy of [
  "nexus-floating-tools", "nexus-floating-ui", "nexus-floating-right", "nexus-panel-window",
  "NexusPanelWindow", "_mountFloatingUI", "_nexusPanelWindows", "data-tool-panel",
  "nexus-appearance-drawer", "SHEET_TOOL_NAVIGATION", "SHEET_TOOL_PANEL_KEYS"
]) {
  assert.equal(sheet.includes(legacy) || template.includes(legacy) || listeners.includes(legacy), false,
    `The active Actor Sheet must not retain legacy UI reference: ${legacy}`);
}
assert.match(template, /class="nexus-sheet"/);
assert.match(template, /class="nexus-workspace nexus-workspace-clean"/);
assert.match(template, /class="nexus-canvas-stage"/);
assert.match(template, /class="nexus-canvas-scroll"/);
assert.match(template, /class="nexus-canvas"/);
assert.match(template, /data-layout-width="800" data-layout-height="800"/);
assert.match(template, /style="width:800px;height:800px;/);
assert.doesNotMatch(template, /data-tool-panel|nexus-layout-tabs|nexus-floating|nexus-panel-source|data-inspector-tab|data-layer-select/);

assert.match(sheet, /this\._mode \?\?= "appearance"/);
assert.match(sheet, /activateCanvasViewport\(this, html\)/);
assert.match(sheet, /activateCanvasPlayInteractions\(this, html\)/);
assert.match(sheet, /activateCanvasInteractions\(this, html/);
assert.match(canvas, /gesture=\{type:"marquee"/);
assert.match(canvas, /gesture=\{type:edge\?\s*"/);
assert.match(canvas, /gesture=\{type:edge\?\s*"/);
assert.match(canvas, /ArrowUp|ArrowDown|ArrowLeft|ArrowRight/);
assert.match(canvas, /_duplicateComponents/);
assert.doesNotMatch(canvas, /contextmenu|showUniversalContextMenu|_openFloatingPanel|NexusPanelWindow/);

assert.match(listeners, /activateActorSheetSkillListeners/);
assert.match(listeners, /activateActorSheetResourceListeners/);
assert.match(listeners, /\[data-system-path\]/);
assert.match(listeners, /\[data-component-local-value\]/);
assert.match(listeners, /\[data-table-cell\]/);
assert.match(listeners, /createActorSheetLibraryContext/);
assert.match(context, /hidden: !!component\.hidden \|\| state\.hidden/);
assert.match(context, /locked: !!component\.locked \|\| state\.locked/);

assert.equal(system.styles.includes("styles/nexus-floating-panels.css"), false);
assert.equal(existsSync(new URL("../styles/nexus-floating-panels.css", import.meta.url)), false);
for (const path of [
  "../scripts/sheets/panel-window.js",
  "../scripts/sheets/sheet-tool-navigation.js",
  "../scripts/sheets/sheet-tool-registry.js",
  "../scripts/sheets/sheet-panel-context.js",
  "../scripts/sheets/sheet-inspector-renderer.js",
  "../templates/actors/panel-window.hbs"
]) assert.equal(existsSync(new URL(path, import.meta.url)), false, `Obsolete UI file must be deleted: ${path}`);

assert.doesNotMatch(css, /\.nexus-floating-ui|\.nexus-floating-tools|\.nexus-floating-right|\.nexus-panel-window|\.nexus-tool-panel/);
assert.doesNotMatch(designSystem, /\.nexus-panel-window|\.nexus-tool-panel|\.nexus-floating/);
assert.match(designSystem, /\.nexus-sheet \.nexus-workspace[\s\S]*?grid-template-columns: minmax\(0, 1fr\)/);
assert.match(libraryCss, /nexus-library-application/);

console.log("Canvas-only Actor Sheet contract: OK");
