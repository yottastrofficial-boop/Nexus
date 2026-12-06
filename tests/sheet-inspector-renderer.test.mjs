import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const renderer = readFileSync(new URL("../scripts/sheets/sheet-inspector-renderer.js", import.meta.url), "utf8");
const context = readFileSync(new URL("../scripts/sheets/actor-sheet-context.js", import.meta.url), "utf8");

assert.ok(sheet.includes('import { renderSheetInspector } from "./sheet-inspector-renderer.js";'),
  "the actor sheet must import the dedicated Inspector renderer");
assert.ok(sheet.includes('import { normalizeSheetSelection, resolveSheetFocusTarget, resolveSheetGroupTarget, expandSheetLayerSelectionToOwningGroups, resolveSheetLayerMoveSelection, reorderSheetLayerComponents } from "./sheet-focus-controller.js";'));
assert.ok(context.includes('import { isSheetLayerGroupSelected } from "./sheet-focus-controller.js";'),
  "the extracted context module must own layer-selection projection");
assert.match(sheet, /_setSelection\(html, ids, \{ groupId = null \} = \{\}\)/,
  "group selection must be explicit so a one-member group does not steal a component selection");
assert.ok(sheet.includes("renderSheetInspector(this, {"),
  "the actor sheet must delegate the Inspector DOM projection");
assert.ok(renderer.includes("export function renderSheetInspector(sheet, dependencies)"),
  "the extracted module must expose the Inspector renderer");
assert.equal(renderer.includes("this."), false,
  "the extracted renderer must use its explicit sheet dependency rather than hidden class context");

for (const dependency of [
  "resolveSheetFocusTarget", "renderInteractionEditor", "getInteractionLibrary",
  "renderPropertyPresentationEditor", "COMPONENTS", "NEXUS_ATTRIBUTES", "getNexusRollAliasCandidates",
  "NEXUS_RULEBOOK_PROPERTY_DEFINITIONS", "resolveNexusBinding", "resolveAliasPath",
  "getCustomAliasData", "getPath", "getResourceValuePaths", "clamp",
  "isVideoSource", "isAudioSource", "isImageSource", "getTokenImageSource",
  "validateGroupParent"
]) {
  assert.ok(renderer.includes(dependency), `the Inspector renderer must retain ${dependency}`);
}

assert.match(renderer, /dataSection = inspector\.querySelector\("\[data-inspector-data\]"\);[\s\S]*?dataSection\.hidden = !!selectedGroup/,
  "component data controls must be hidden when the group Inspector is active");
assert.ok(renderer.includes("sheet._syncTextToolbar(inspector, one)"),
  "text toolbar synchronization must remain connected to the owning sheet");
assert.match(renderer, /const selectedGroup = groupsById\.get\(sheet\._selectedGroupId\);[\s\S]*?selectedGroup/,
  "the Inspector must resolve explicit group selection before choosing a component focus target");
assert.ok(renderer.includes("sheet._interactionState?.reconcile()"),
  "Inspector target reconciliation must continue using the canonical interaction state");
assert.match(renderer, /sheet\._nexusFloatingPanels\?\.get\("behavior"\)/,
  "The behavior editor must remain addressable after its DOM is detached from the sheet.");
assert.match(renderer, /sheet\._nexusFloatingPanels\?\.get\("component"\)/,
  "The properties editor must remain addressable while its window is closed.");

console.log("Sheet Inspector renderer extraction checks passed.");

const designSystemCss = readFileSync(new URL("../styles/nexus-design-system.css", import.meta.url), "utf8");
const floatingPanelsCss = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
const systemManifest = JSON.parse(readFileSync(new URL("../system.json", import.meta.url), "utf8"));
const inspectorStylesIndex = floatingPanelsCss.indexOf("/* NEXUS 1.0.0.193 — Inspector: fonte visual única e hierarquia consistente. */");
assert.ok(inspectorStylesIndex >= 0, "the floating panel stylesheet must own the canonical Inspector styles");
assert.ok(systemManifest.styles.indexOf("styles/nexus-floating-panels.css") > systemManifest.styles.indexOf("styles/nexus-design-system.css"),
  "the canonical Inspector stylesheet must load after the general Design System");
assert.equal(designSystemCss.includes("/* Properties Inspector: consistent sections and restrained segmented tabs. */"), false,
  "Inspector styles must not be duplicated in the general Design System");
for (const selector of [
  ".nexus-component-editor", ".nexus-component-inspector", ".nexus-inspector-tabs",
  ".nexus-inspector-tab-panel:not([hidden])", ".nexus-inspector-section",
  ".nexus-inspector-grid", ".nexus-inspector-field", "nexus-color-picker"
]) {
  assert.ok(floatingPanelsCss.indexOf(selector, inspectorStylesIndex) > inspectorStylesIndex,
    `the canonical Inspector stylesheet must define ${selector}`);
}
assert.match(floatingPanelsCss.slice(inspectorStylesIndex), /\.nexus-inspector-tabs button\.active[\s\S]*?background:[^;]+!important/,
  "active Inspector tabs must override legacy important rules");
assert.match(floatingPanelsCss.slice(inspectorStylesIndex), /\.nexus-inspector-tab-panel\[hidden\][\s\S]*?display:none !important/,
  "inactive Inspector tabs must remain hidden despite layout declarations");
assert.match(floatingPanelsCss.slice(inspectorStylesIndex), /:is\(\.nexus-inspector-empty,\.nexus-behavior-empty,\.nexus-interaction-empty-state\)[\s\S]*?min-height:120px !important/,
  "empty states outside the Inspector editor must retain their shared presentation");
assert.match(floatingPanelsCss.slice(inspectorStylesIndex), /\.nexus-inspector-section[\s\S]*?border:1px solid[^;]+!important/,
  "Inspector sections must use the canonical card hierarchy");
assert.match(floatingPanelsCss.slice(inspectorStylesIndex), /\.nexus-inspector-grid[\s\S]*?grid-template-columns:repeat\(auto-fit/,
  "Inspector fields must adapt to the available panel width");

const actorListeners = readFileSync(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");
const actorSheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const template = readFileSync(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
assert.match(template, /type="number" min="70" max="1000" data-component-setting="width"/, "Inspector width must match the Canvas minimum");
assert.match(template, /type="number" min="60" max="1000" data-component-setting="height"/, "Inspector height must match the Canvas minimum");
assert.match(actorListeners, /component\.w=clamp\(Number\(input\.value\)\|\|component\.w,70,layout\.width\)/);
assert.match(actorListeners, /component\.h=clamp\(Number\(input\.value\)\|\|component\.h,60,layout\.height\)/);
assert.match(actorSheet, /component\.x = clamp\(Number\(input\.value\) \|\| 0, 0, layout\.width - component\.w\)/,
  "Numeric position updates must keep components inside the Canvas");
