import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = path => readFileSync(join(root, path), "utf8");
const exists = path => existsSync(join(root, path));
const walk = (directory, output = []) => {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) walk(path, output);
    else if (entry.isFile()) output.push(path);
  }
  return output;
};

const system = JSON.parse(read("system.json"));
const stableManifest = JSON.parse(read("manifest.json"));
const readme = read("README.md");
const changelog = read("CHANGELOG.md");

assert.equal(system.id, "nexus", "The Foundry system ID must remain stable.");
assert.equal(stableManifest.id, system.id, "The stable manifest must target the NEXUS system.");
const compareVersions = (left, right) => {
  const a = String(left).split(".").map(Number);
  const b = String(right).split(".").map(Number);
  for (let index = 0; index < Math.max(a.length, b.length); index++) {
    const delta = (a[index] ?? 0) - (b[index] ?? 0);
    if (delta) return Math.sign(delta);
  }
  return 0;
};
assert.ok(compareVersions(stableManifest.version, system.version) <= 0,
  "The stable manifest cannot point to a version newer than the package candidate.");
assert.match(system.version, /^\d+\.\d+\.\d+\.\d+$/, "NEXUS versions must use four numeric segments.");
assert.equal(system.compatibility.minimum, "14", "The minimum Foundry version must remain V14.");
assert.equal(system.compatibility.verified, "14.360", "The verified Foundry build must remain explicit.");
assert.deepEqual(stableManifest.styles, system.styles, "The stable manifest and package must load the same styles.");
assert.deepEqual(system.styles, [
  "styles/nexus-v1.0.0.css",
  "styles/nexus-universal-library.css",
  "styles/nexus-design-system.css"
], "Only the active sheet, Universal Library and Design System stylesheets should be packaged.");
assert.ok(!system.styles.includes("styles/nexus-floating-panels.css"), "The retired floating-panel stylesheet must not be loaded.");
for (const path of [...system.styles, ...system.esmodules, ...system.languages.map(language => language.path)]) {
  assert.ok(exists(path), "Manifest resource must exist: " + path);
}
assert.ok(stableManifest.download.includes("/releases/download/v" + stableManifest.version + "/nexus.zip"),
  "The stable manifest download URL must match its own stable version.");
assert.ok(system.download.includes("/releases/download/v" + system.version + "/nexus.zip"),
  "The package download URL must match the candidate package version.");
assert.ok(readme.includes("Versão " + system.version), "README must identify the current package version.");
assert.ok(changelog.includes("## " + system.version + " —"), "CHANGELOG must document the current package version.");

const sheet = read("scripts/sheets/actor-sheet-v1.0.0.js");
const template = read("templates/actors/actor-sheet.hbs");
const listeners = read("scripts/sheets/actor-sheet-listeners.js");
const canvas = read("scripts/sheets/canvas-interactions.js");
const groupRenderer = read("scripts/sheets/canvas-group-rendering.js");
const play = read("scripts/sheets/canvas-play-interactions.js");
const skills = read("scripts/sheets/actor-sheet-skill-listeners.js");
const resources = read("scripts/sheets/actor-sheet-resource-listeners.js");
const bootstrap = read("scripts/nexus-v1.0.0.js");
const propertyService = read("scripts/core/actor-property-service.js");
const propertyWrites = read("scripts/core/actor-property-writes.js");
const libraryApplication = read("scripts/library/library-application.js");
const libraryTemplate = read("templates/library/library.hbs");

assert.doesNotMatch(template, /data-tool-panel|data-inspector-tab|data-appearance-panel|nexus-component-inspector|nexus-behavior-editor|nexus-appearance-drawer/,
  "The Actor sheet template must not retain retired menu or panel entry points.");
assert.doesNotMatch(sheet, /SHEET_TOOL_|SHEET_CANVAS_ONLY_MODE|SHEET_TOOL_NAVIGATION|NexusPanelWindow|_mountFloatingUI|_openFloatingPanel|renderSheetInspector/,
  "The Actor sheet controller must not retain the old panel lifecycle.");
assert.doesNotMatch(listeners, /data-tool-panel|data-inspector-tab|data-layer-|showUniversalContextMenu|_openFloatingPanel|_mountFloatingUI/,
  "Sheet listeners must not retain old panel or context-menu routes.");
assert.doesNotMatch(canvas, /Propriedades|openProperties|sheet-panel-context|_openFloatingPanel|_nexusPanelWindows/,
  "Canvas interactions must not reopen the retired Properties or panel workflows.");
assert.match(canvas, /showUniversalContextMenu/);
assert.match(canvas, /listen\(canvas, "contextmenu"/,
  "The Canvas must expose the new universal context menu without restoring legacy panels.");
assert.doesNotMatch(read("styles/nexus-v1.0.0.css"), /nexus-floating-ui|nexus-floating-tools|nexus-floating-right|nexus-panel-window/,
  "The active sheet stylesheet must not retain retired floating-panel selectors.");

const retiredFiles = [
  "scripts/sheets/sheet-inspector-renderer.js",
  "scripts/sheets/property-picker-view.js",
  "scripts/sheets/panel-window.js",
  "scripts/sheets/actor-property-picker-listeners.js",
  "scripts/sheets/actor-property-value-listeners.js",
  "scripts/sheets/sheet-tool-navigation.js",
  "scripts/sheets/sheet-tool-registry.js",
  "scripts/sheets/sheet-panel-context.js",
  "styles/nexus-floating-panels.css",
  "templates/actors/panel-window.hbs"
];
for (const path of retiredFiles) {
  assert.equal(exists(path), false, "Retired interface module must be deleted: " + path);
}

assert.match(template, /class="nexus-canvas"/, "The Actor sheet must retain the Canvas as its main surface.");
assert.match(template, /data-id="{{component\.id}}"/, "Canvas instances must retain their stable component IDs.");
assert.match(sheet, /async _readLayouts\(\)/, "Existing layouts must remain readable.");
assert.match(sheet, /async _writeLayouts\(/, "Layout persistence must remain available.");
assert.match(sheet, /async _saveCanvas\(/, "Canvas changes must retain their save path.");
assert.match(sheet, /async _switchLayout\(id\)/, "Layout switching must remain available.");
assert.match(sheet, /createGroupFromSelection/, "The sheet must retain its group-creation operation.");
assert.match(canvas, /beginGroupResize/, "Group-frame resizing must remain connected to Canvas gestures.");
assert.match(canvas, /type:"marquee"/, "Canvas area selection must remain available.");
assert.match(canvas, /_duplicateComponents/, "Component duplication must remain available.");
assert.match(canvas, /_deleteComponents/, "Component deletion must remain available.");
assert.match(groupRenderer, /buildGroupHierarchy/, "Group rendering must continue to use the canonical hierarchy.");
assert.match(play, /getTriggeredActions/, "Configured component interactions must remain executable.");

assert.match(listeners, /activateActorSheetSkillListeners\(sheet, html, dependencies\)/,
  "Skill controls must remain connected to their dedicated listener.");
assert.match(listeners, /activateActorSheetResourceListeners\(sheet, html, dependencies\)/,
  "Resource controls must remain connected to their dedicated listener.");
assert.match(skills, /\[data-skill-roll\]/, "Skill rolls must remain available.");
assert.match(resources, /\[data-resource-slider\]/, "Resource sliders must remain available.");
assert.match(listeners, /createActorSheetLibraryContext/, "The sheet must retain its internal Library integration.");
assert.match(libraryApplication, /export function createLibraryApplicationClass/,
  "The Universal Library must remain an independent application.");
assert.match(libraryApplication, /createLibraryCatalogExplorer/,
  "The independent Library application must retain the shared catalog explorer.");
assert.match(libraryTemplate, /data-library-generic-items/,
  "The Universal Library template must retain its resource collection.");

assert.match(bootstrap, /registerLazyService\("actor\.properties"/,
  "The public Actor property service must remain registered.");
assert.match(sheet, /createNexusActorPropertyService/,
  "The Actor sheet must retain the canonical property-service composition.");
assert.match(propertyService, /serializeActorPropertyWrite/,
  "Property writes must continue through the serialized service.");
assert.match(propertyService, /nexusPropertyUpdated/,
  "Property changes must continue publishing the public update event.");
assert.match(propertyWrites, /serializeActorPropertyWrite/,
  "The shared Actor write queue must remain available.");

assert.doesNotMatch(listeners, /addEventListener\("contextmenu"/,
  "The retired sheet context-menu entry point must not return.");
assert.doesNotMatch(canvas, /Propriedades|openProperties|sheet-panel-context|_openFloatingPanel/,
  "Canvas interactions must not reopen the retired Properties or panel workflows.");
assert.match(canvas, /showUniversalContextMenu/);
assert.match(canvas, /listen\(canvas, "contextmenu"/);

console.log("NEXUS package and Canvas-only architecture contracts: OK");
