import assert from "node:assert/strict";
import { computeGroupFrames, normalizeGroupFrame, resizeGroupFrame } from "../scripts/core/group-geometry.js";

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
