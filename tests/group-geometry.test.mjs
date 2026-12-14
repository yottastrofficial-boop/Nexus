import assert from "node:assert/strict";
import { computeGroupFrames, normalizeGroupFrame, resizeGroupFrame, translateGroupContents } from "../scripts/core/group-geometry.js";

const components = [
  { id: "visible", x: 10, y: 20, w: 30, h: 40 },
  { id: "hidden", x: 500, y: 500, w: 25, h: 25, hidden: true }
];

// Legacy/content groups continue to derive their bounds from visible members.
const legacy = computeGroupFrames(
  [{ id: "legacy", componentIds: ["visible", "hidden"] }],
  components
);
assert.deepEqual(legacy.frames.get("legacy"), { x: 10, y: 20, w: 30, h: 40 });

// A fixed group keeps its explicit frame even when it has no members.
const emptyFixed = computeGroupFrames(
  [{ id: "empty", geometryMode: "fixed", frame: { x: 100, y: 120, w: 240, h: 160 }, componentIds: [] }],
  []
);
assert.deepEqual(emptyFixed.frames.get("empty"), { x: 100, y: 120, w: 240, h: 160 });

// A content parent includes the full frame of a nested fixed group,
// even when that child group has no components of its own.
const nested = computeGroupFrames(
  [
    { id: "parent", componentIds: ["visible"] },
    { id: "fixed-child", parentGroupId: "parent", geometryMode: "fixed", frame: { x: 80, y: 90, w: 200, h: 100 }, componentIds: [] }
  ],
  components
);
assert.deepEqual(nested.frames.get("fixed-child"), { x: 80, y: 90, w: 200, h: 100 });
assert.deepEqual(nested.frames.get("parent"), { x: 10, y: 20, w: 270, h: 170 });

// A hidden nested group does not contribute to its content parent's bounds.
const hiddenNested = computeGroupFrames(
  [
    { id: "parent", componentIds: ["visible"] },
    { id: "hidden-child", parentGroupId: "parent", hidden: true, geometryMode: "fixed", frame: { x: 900, y: 900, w: 200, h: 100 }, componentIds: [] }
  ],
  components
);
assert.deepEqual(hiddenNested.frames.get("parent"), { x: 10, y: 20, w: 30, h: 40 });

assert.deepEqual(normalizeGroupFrame({ x: 0, y: 0, w: 19, h: 100 }), null);
const resized = resizeGroupFrame([{ id: "g", componentIds: ["visible"] }], "g", { x: 1, y: 2, w: 300, h: 200 });
assert.equal(resized.ok, true);
assert.equal(resized.groups[0].geometryMode, "fixed");
assert.deepEqual(resized.groups[0].frame, { x: 1, y: 2, w: 300, h: 200 });

console.log("NEXUS group geometry: testes aprovados.");

const translated = translateGroupContents(
  [
    { id: "outer", geometryMode: "fixed", frame: { x: 10, y: 20, w: 400, h: 300 }, componentIds: [], layoutOrigin: { x: 12, y: 24 } },
    { id: "inner", parentGroupId: "outer", geometryMode: "fixed", x: 80, y: 90, w: 120, h: 100, componentIds: [] }
  ],
  [],
  "outer",
  15,
  -5
);
assert.equal(translated.ok, true);
assert.deepEqual(translated.groups[0].frame, { x: 25, y: 15, w: 400, h: 300 },
  "moving a group must translate its explicit fixed frame");
assert.deepEqual(translated.groups[0].layoutOrigin, { x: 27, y: 19 },
  "moving a group must keep automatic layout origin aligned");
assert.deepEqual(
  { x: translated.groups[1].x, y: translated.groups[1].y, w: translated.groups[1].w, h: translated.groups[1].h },
  { x: 95, y: 85, w: 120, h: 100 },
  "moving a parent must translate nested fixed groups that use legacy frame fields"
);

const cachedFrames = computeGroupFrames(
  [{ id: "legacy", componentIds: ["visible", "hidden"] }],
  components,
  legacy.hierarchy
);
assert.deepEqual(cachedFrames.frames.get("legacy"), { x: 10, y: 20, w: 30, h: 40 },
  "gesture-time frame calculation must accept the already-built hierarchy");
const cachedTranslation = translateGroupContents(
  [
    { id: "parent", componentIds: ["visible"] },
    { id: "fixed-child", parentGroupId: "parent", geometryMode: "fixed", frame: { x: 80, y: 90, w: 200, h: 100 }, componentIds: [] }
  ],
  components,
  "parent",
  3,
  4,
  nested.hierarchy
);
assert.equal(cachedTranslation.ok, true,
  "group movement may reuse the cached structural hierarchy without rebuilding it");

const dualFrameGroup = {
  id: "dual-frame",
  geometryMode: "fixed",
  frame: { x: 10, y: 20, w: 200, h: 140 },
  x: 10, y: 20, w: 200, h: 140,
  componentIds: []
};
const resizedDualFrame = resizeGroupFrame(
  [dualFrameGroup], "dual-frame", { x: 30, y: 40, w: 260, h: 180 }
);
assert.deepEqual(
  { x: resizedDualFrame.groups[0].x, y: resizedDualFrame.groups[0].y, w: resizedDualFrame.groups[0].w, h: resizedDualFrame.groups[0].h },
  { x: 30, y: 40, w: 260, h: 180 },
  "resizing an explicit fixed frame must keep legacy bounds synchronized"
);
const translatedDualFrame = translateGroupContents(
  [dualFrameGroup], [], "dual-frame", 7, -3
);
assert.deepEqual(
  { x: translatedDualFrame.groups[0].x, y: translatedDualFrame.groups[0].y, w: translatedDualFrame.groups[0].w, h: translatedDualFrame.groups[0].h },
  { x: 17, y: 17, w: 200, h: 140 },
  "moving an explicit fixed frame must keep legacy bounds synchronized"
);
