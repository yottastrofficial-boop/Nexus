import assert from "node:assert/strict";
import { resizeGroupFrame } from "../scripts/core/group-geometry.js";

const groups = [
  { id: "outer", componentIds: ["card-a"], geometryMode: "content" },
  { id: "inner", parentGroupId: "outer", componentIds: ["card-b"], geometryMode: "fixed", frame: { x: 20, y: 30, w: 160, h: 120 } }
];
const components = [
  { id: "card-a", x: 10, y: 15, w: 80, h: 50 },
  { id: "card-b", x: 40, y: 50, w: 60, h: 40 }
];
const beforeComponents = structuredClone(components);
const resized = resizeGroupFrame(groups, "outer", { x: 5, y: 8, w: 360, h: 240 });

assert.equal(resized.ok, true);
assert.equal(resized.groups[0].geometryMode, "fixed");
assert.deepEqual(resized.groups[0].frame, { x: 5, y: 8, w: 360, h: 240 });
assert.deepEqual(components, beforeComponents,
  "resizing a group frame must not scale or reposition its components");
assert.deepEqual(resized.groups[1], groups[1],
  "resizing a parent frame must not alter nested group geometry");

assert.equal(resizeGroupFrame(groups, "missing", { x: 0, y: 0, w: 100, h: 100 }).ok, false);
assert.equal(resizeGroupFrame(groups, "outer", { x: 0, y: 0, w: 19, h: 100 }).ok, false);

console.log("NEXUS group resize contract regressions passed.");
