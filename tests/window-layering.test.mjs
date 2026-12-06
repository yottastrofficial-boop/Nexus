import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveNexusFloatingLayer } from "../scripts/core/window-layering.js";

const sheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const listeners = readFileSync(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");
const template = readFileSync(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
const styles = readFileSync(new URL("../styles/nexus-design-system.css", import.meta.url), "utf8");
const legacyStyles = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");

assert.match(sheet, /_mountFloatingUI/);
assert.match(sheet, /NexusPanelWindow/);
assert.match(sheet, /_nexusFloatingCleanup/);
assert.match(listeners, /sheet\._mountFloatingUI\(html\)/);
assert.match(template, /class="nexus-panel-source" hidden aria-hidden="true"/,
  "The hidden source panel container must remain available to be portaled into floating windows.");
assert.doesNotMatch(template, /nexus-sidebar-left|nexus-sidebar-right/,
  "The rebuilt sheet must not render either legacy sidebar.");
assert.doesNotMatch(template, /class="nexus-sidebar nexus-sidebar-right"/,
  "Layout navigation must not remain inside a sidebar panel.");
assert.match(template, /class="nexus-layout-tabs-source" hidden/,
  "The source layout tabs remain available for the floating portal without rendering as a panel.");
assert.match(template, /class="nexus-layout-tabs"/,
  "The layout navigation content must remain available to the floating portal.");
assert.match(styles, /\.nexus-sheet \.nexus-workspace[\s\S]*?display:\s*grid/);
assert.match(legacyStyles, /\.nexus-floating-ui \.nexus-floating-tools\s*\{/);
assert.match(legacyStyles, /\.nexus-floating-right/);
assert.doesNotMatch(legacyStyles, /\.nexus-floating-left(?:-rail)?\b|\.nexus-appearance-rail\b|\.nexus-sidebar-(?:left|right)\b|\.nexus-nav-tools\b/);
assert.doesNotMatch(styles, /\.nexus-sidebar-(?:left|right)\b/);
assert.match(legacyStyles, /\.nexus-workspace\.nexus-workspace-clean[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/);
assert.doesNotMatch(styles, /\.nexus-appearance-rail|\.nexus-appearance-drawer/);


const sheetFocused = resolveNexusFloatingLayer({ sheetZIndex: 100, sheetFocused: true });
assert.equal(sheetFocused.railZ, 102, "When the sheet is focused, the floating rail sits just above it.");
const focusedPanel = resolveNexusFloatingLayer({ sheetZIndex: 100, sheetFocused: false, activePanelZIndex: 150 });
assert.equal(focusedPanel.railZ, 149, "Only the focused panel constrains the floating rail.");
const inactivePanelsIgnored = resolveNexusFloatingLayer({ sheetZIndex: 100, sheetFocused: true, activePanelZIndex: null });
assert.equal(inactivePanelsIgnored.railZ, 102, "Inactive open panels must not affect the rail layer.");

console.log("NEXUS floating sheet-window contract: OK");
