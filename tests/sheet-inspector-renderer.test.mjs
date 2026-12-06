import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const renderer = readFileSync(new URL("../scripts/sheets/sheet-inspector-renderer.js", import.meta.url), "utf8");

assert.ok(sheet.includes('import { renderSheetInspector } from "./sheet-inspector-renderer.js";'),
  "the actor sheet must import the dedicated Inspector renderer");
assert.ok(sheet.includes('import { normalizeSheetSelection, resolveSheetFocusTarget, resolveSheetGroupTarget } from "./sheet-focus-controller.js";'),
  "selection normalization and target resolution must remain explicit sheet dependencies");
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

assert.match(renderer, /dataSection = inspector\\.querySelector\\("\\[data-inspector-data\\]"\\);[\\s\\S]*?dataSection\\.hidden = !!selectedGroup/,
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
