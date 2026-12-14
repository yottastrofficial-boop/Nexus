import assert from "node:assert/strict";
import { normalizeGroupFrame, translateGroupFrame } from "../scripts/core/group-geometry.js";

const shiftedExplicit = translateGroupFrame({
  id: "fixed-explicit",
  geometryMode: "fixed",
  frame: { x: 100, y: 120, w: 240, h: 160 },
  x: 100, y: 120, w: 240, h: 160,
  layoutOrigin: { x: 104, y: 126 }
}, 20, 20);
assert.deepEqual(shiftedExplicit.frame, { x: 120, y: 140, w: 240, h: 160 });
assert.deepEqual(
  { x: shiftedExplicit.x, y: shiftedExplicit.y, w: shiftedExplicit.w, h: shiftedExplicit.h },
  { x: 120, y: 140, w: 240, h: 160 },
  "legacy bounds must remain aligned when an explicit fixed frame is shifted"
);
assert.deepEqual(shiftedExplicit.layoutOrigin, { x: 124, y: 146 });

const shiftedLegacy = translateGroupFrame({
  id: "fixed-legacy", geometryMode: "fixed", x: 30, y: 40, w: 100, h: 90
}, 12, -8);
assert.deepEqual(
  { x: shiftedLegacy.x, y: shiftedLegacy.y, w: shiftedLegacy.w, h: shiftedLegacy.h },
  { x: 42, y: 32, w: 100, h: 90 },
  "fixed groups that only have legacy bounds must also shift"
);
assert.deepEqual(normalizeGroupFrame(shiftedLegacy), { x: 42, y: 32, w: 100, h: 90 });

console.log("NEXUS group duplication geometry regressions passed.");
