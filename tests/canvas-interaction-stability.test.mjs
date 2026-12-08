import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const groupRenderer = read("../scripts/sheets/canvas-group-rendering.js");
const corners = read("../scripts/sheets/canvas-connected-corners.js");
const interactions = read("../scripts/sheets/canvas-interactions.js");
const rendering = read("../scripts/sheets/actor-sheet-rendering.js");
const media = read("../scripts/sheets/actor-sheet-media.js");
const actorSheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const styles = read("../styles/nexus-v1.0.0.css");

// Group surfaces are reconciled and reused; a refresh must not destroy every surface.
assert.match(groupRenderer, /existingSurfaces\s*=\s*new Map/);
assert.match(groupRenderer, /existingSurfaces\.get\(String\(group\.id\)\)/);
assert.doesNotMatch(groupRenderer, /querySelectorAll\("\.nexus-group-surface"\)\.forEach\(surface\s*=>\s*surface\.remove\(\)\)/);

// Hidden and locked state propagates from ancestors to descendants.
assert.match(groupRenderer, /componentHiddenByGroup\.get\(componentId\)/);
assert.match(groupRenderer, /componentLockedByGroup\.get\(componentId\)/);
assert.match(groupRenderer, /effectiveHiddenById\.get\(String\(group\.id\)\)/);
assert.match(interactions, /is-group-locked/);
assert.match(styles, /\.nexus-component\.is-group-hidden\s*\{[\s\S]*?display:\s*none/);

// Components inside groups participate in contact/corner calculations.
assert.match(corners, /const components = allComponents;/);
assert.doesNotMatch(corners, /allComponents\.filter\(node\s*=>\s*!node\.classList\.contains\("is-group-member"\)\)/);

// A card remains selectable even when an overlay receives the pointer event.
assert.match(interactions, /directComponent\s*\?\?\s*elements\(\)\.map/);
assert.match(interactions, /el\.getBoundingClientRect\(\)/);

// Repeated refreshes preserve unchanged rich-expression and resource-preview nodes.
assert.match(rendering, /nexusRenderedSignature/);
assert.match(rendering, /if \(node\.dataset\.nexusRenderedSignature === signature\) return/);
assert.match(media, /nexusPreviewContent === content/);
assert.match(actorSheet, /if \(element\.textContent !== next\) element\.textContent = next/);

// Group members reserve and display their own border in appearance mode.
assert.match(styles, /\.nexus-sheet \.nexus-canvas \.nexus-component\.is-group-member\s*\{[\s\S]*?border-color: transparent !important/);\nassert.match(interactions, /selectionBox = document\.createElement\("div"\)/);\nassert.match(interactions, /clickGroup: group/);\nassert.match(interactions, /event\.altKey/);\nassert.match(styles, /\.nexus-component\.nexus-component-corner-square-tl/);

console.log("NEXUS Canvas interaction stability contract: OK");
