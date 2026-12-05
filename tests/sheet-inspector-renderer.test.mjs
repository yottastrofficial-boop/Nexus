import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const renderer = readFileSync(new URL("../scripts/sheets/sheet-inspector-renderer.js", import.meta.url), "utf8");

assert.match(sheet, /import \\{ renderSheetInspector \\} from "\\.\\/sheet-inspector-renderer\\.js"/,
  "the actor sheet must import the dedicated Inspector renderer");
assert.match(sheet, /import \\{ normalizeSheetSelection \\} from "\\.\\/sheet-focus-controller\\.js"/,
  "selection normalization must remain owned by the sheet interaction boundary");
assert.match(sheet, /renderSheetInspector\\(this, \\{[\\s\\S]*?resolveSheetFocusTarget[\\s\\S]*?validateGroupParent[\\s\\S]*?\\}\\);/,
  "the sheet must pass the complete Inspector rendering contract to the extracted module");
assert.match(renderer, /export function renderSheetInspector\\(sheet, dependencies\\)/,
  "the extracted module must expose the Inspector renderer");
assert.equal(/\\bthis\\s*\\./.test(renderer), false,
  "the extracted renderer must use its explicit sheet dependency rather than hidden class context");

for (const dependency of [
  "resolveSheetFocusTarget", "renderInteractionEditor", "getInteractionLibrary",
  "renderPropertyPresentationEditor", "COMPONENTS", "getNexusRollAliasCandidates",
  "NEXUS_RULEBOOK_PROPERTY_DEFINITIONS", "resolveNexusBinding", "resolveAliasPath",
  "getCustomAliasData", "getPath", "getResourceValuePaths", "clamp",
  "isVideoSource", "isAudioSource", "isImageSource", "getTokenImageSource",
  "validateGroupParent"
]) {
  assert.match(renderer, new RegExp("\\b" + dependency + "\\b"),
    `the Inspector renderer must retain the ${dependency} integration`);
}

assert.match(renderer, /sheet\\._syncTextToolbar\\(inspector, one\\)/,
  "text toolbar synchronization must remain connected to the owning sheet");
assert.match(renderer, /sheet\\._interactionState\\?\\.reconcile\\(\\)/,
  "Inspector target reconciliation must continue using the canonical interaction state");

console.log("Sheet Inspector renderer extraction checks passed.");
