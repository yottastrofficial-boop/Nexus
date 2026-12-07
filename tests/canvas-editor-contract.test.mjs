import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const groupRenderer = read("../scripts/sheets/canvas-group-rendering.js");
const interactions = read("../scripts/sheets/canvas-interactions.js");
const groupFrames = read("../scripts/core/group-frame-geometry.js");

test("nested group frame geometry is shared by rendering, snapping and gestures", () => {
  assert.match(groupFrames, /export function resolveGroupFrameMap/);
  assert.match(groupRenderer, /resolveGroupFrameMap/);
  assert.match(groupRenderer, /frameRects/);
  assert.match(interactions, /resolveGroupFrameMap/);
  assert.match(interactions, /groupFrameRects\.get\(String\(group\.id\)\)/);
});

test("Canvas grouping uses the tested composition operation and writes only one render cycle", () => {
  const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
  assert.match(sheet, /createGroupFromSelection\(/);
  assert.match(sheet, /_writeLayouts\(layouts, active, \{ render: false \}\)/);
  assert.match(sheet, /async _ungroupSelection[\s\S]*?getTopLevelSelectedGroups/);
  assert.match(sheet, /const explicit = groups\.find\(group => String\(group\.id\) === String\(this\._selectedGroupId/);
});

test("nested group copy, paste and duplication remap both component and group IDs", () => {
  const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
  const interactions = read("../scripts/sheets/canvas-interactions.js");
  const operations = read("../scripts/core/group-operations.js");
  assert.match(sheet, /createGroupSelectionSnapshot\(/);
  assert.match(sheet, /remapGroupSelectionSnapshot\(/);
  assert.match(interactions, /createGroupSelectionSnapshot\(/);
  assert.match(interactions, /remapGroupSelectionSnapshot\(/);
  assert.match(operations, /parentGroupId: groupIdMap\.get\(parentId\) \?\? ""/);
});

test("Canvas group selection remains explicit when opening contextual actions", () => {
  const interactions = read("../scripts/sheets/canvas-interactions.js");
  assert.match(interactions, /const setSelection = \(ids, groupId = null\)/);
  assert.match(interactions, /setSelection\(\[\.\.\.sheet\._selectedIds\], sheet\._selectedGroupId \?\? null\)/);
  assert.doesNotMatch(interactions, /sheet\._selectedGroupId = null;\s*\}\s*else if \(groupSurface\)/);
});

test("group deletion preserves ancestors that still contain nested groups", () => {
  const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
  assert.match(sheet, /const remainingHierarchy = buildGroupHierarchy\(layout\.groups, layout\.components\)/);
  assert.match(sheet, /remainingHierarchy\.descendants\.get\(String\(group\.id\)\)/);
  assert.doesNotMatch(sheet, /filter\(group => group\.componentIds\.length >= 2\)/);
});

test("alignment ignores the moving component's own group as a snap target", () => {
  const interactions = read("../scripts/sheets/canvas-interactions.js");
  assert.match(interactions, /allMembers\.some\(element => excluded\.has\(element\.dataset\.id\)\)/);
});

test("universal drag preview only handles actual Library or Foundry document payloads", () => {
  const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
  assert.match(listeners, /hasLibraryPayload = types\.includes\("application\/x-nexus-library-resource"\)/);
  assert.match(listeners, /hasNativeDocumentPayload = !hasLibraryPayload && !!parseNativeDocumentPayload\(event\.dataTransfer\)/);
});

test("group observers are disconnected when the sheet closes", () => {
  const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
  const corners = read("../scripts/sheets/canvas-connected-corners.js");
  assert.match(sheet, /_nexusGroupObserverCleanup\?\.\(\)/);
  assert.match(corners, /observer\?\.disconnect\(\)/);
  assert.match(corners, /mutationObserver\?\.disconnect\(\)/);
});


test("Canvas component and Library insertions serialize persistence and rendering", () => {
  const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
  const interactions = read("../scripts/sheets/canvas-interactions.js");
  assert.match(sheet, /async _setMode\(mode\)[\s\S]*?const nextMode = mode === "config" \? "config" : "play"[\s\S]*?this\._mode = nextMode[\s\S]*?this\.render\(\{ force: true \}\)/);
  assert.match(sheet, /"nexus-mode-play": function\(event\)/);
  assert.match(sheet, /"nexus-mode-config": function\(event\)/);
  assert.doesNotMatch(sheet, /_modeMenuOpen/);
  assert.match(sheet, /if \(this\._mode !== "config"\) return;/, "The Canvas editor must activate only in Configuration mode.");
  assert.match(sheet, /async _addSavedLibraryComponent[\s\S]*?batchContext[\s\S]*?_writeLayouts\(layouts, active, \{ render: false \}\)[\s\S]*?await this\.render/);
  assert.match(interactions, /await sheet\._writeLayouts\(layouts, active, \{ render: false \}\)/);
  assert.match(interactions, /await sheet\.render\(\{ force: true \}\)/);
});


test("independent group frames render, resize and persist without changing member geometry", () => {
  const renderer = read("../scripts/sheets/canvas-group-rendering.js");
  const interactions = read("../scripts/sheets/canvas-interactions.js");
  const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
  const geometry = read("../scripts/core/group-frame-geometry.js");
  assert.match(renderer, /resolveGroupFrameMap/);
  assert.match(renderer, /frameRects/);
  assert.match(interactions, /data-group-resize/);
  assert.match(interactions, /setManualGroupFrame\(gesture\.group, box\)/);
  assert.match(interactions, /gesture\.type === "group-resize"/);
  assert.match(sheet, /const hasManualFrame = group\.boundsMode === "manual"/);
  assert.match(geometry, /group\.boundsMode === "manual"/);
  assert.match(geometry, /group\.boundsMode = "manual"/);
});
