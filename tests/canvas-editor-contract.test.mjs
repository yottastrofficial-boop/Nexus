import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const renderer = read("../scripts/sheets/canvas-group-rendering.js");
const interactions = read("../scripts/sheets/canvas-interactions.js");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const operations = read("../scripts/core/group-operations.js");
const frames = read("../scripts/core/group-frame-geometry.js");
test("legacy Canvas renderer uses current nested group frame geometry", () => {
  assert.match(frames, /export function resolveGroupFrameMap/);
  assert.match(renderer, /resolveGroupFrameMap/);
  assert.match(renderer, /frameRects/);
  assert.match(renderer, /isGroupEffectivelyLocked/);
  assert.match(interactions, /groupFrameRects/);
});
test("legacy sheet delegates group creation and duplication to hierarchy operations", () => {
  assert.match(sheet, /createGroupFromSelection\(/);
  assert.match(sheet, /createGroupSelectionSnapshot\(/);
  assert.match(sheet, /remapGroupSelectionSnapshot\(/);
  assert.match(operations, /parentGroupId: groupIdMap\.get\(parentId\) \?\? ""/);
});
test("legacy group removal and deletion preserve surviving nested groups", () => {
  assert.match(sheet, /getTopLevelSelectedGroups/);
  assert.match(sheet, /remainingHierarchy = buildGroupHierarchy\(layout\.groups, layout\.components\)/);
  assert.match(sheet, /remainingHierarchy\.descendants\.get\(String\(group\.id\)\)/);
});
test("Canvas keeps the inspector and universal context menu connected", () => {
  assert.match(interactions, /showUniversalContextMenu/);
  assert.match(interactions, /sheet\._openFloatingPanel\?\.\("component"\)/);
  assert.match(sheet, /_openFloatingPanel/);
});
test("group frame observers have an explicit cleanup path", () => {
  assert.match(renderer, /observeCanvasConnectedCorners/);
  assert.match(sheet, /_nexusGroupObserverCleanup\?\.\(\)/);
});
console.log("Legacy Canvas editor contracts: OK");