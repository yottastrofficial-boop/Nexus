import assert from "node:assert/strict";
import { getAxisAnchors, findBestAlignmentMatch, roundCanvasRect } from "../scripts/core/canvas-geometry.js";

const source = { x: 0, y: 0, w: 10, h: 10 };
const target = { x: 14, y: 14, w: 10, h: 10 };

assert.deepEqual(getAxisAnchors(source, "x"), [0, 5, 10]);
assert.deepEqual(getAxisAnchors(source, "y"), [0, 5, 10]);

assert.deepEqual(
  findBestAlignmentMatch([source], [target], "x"),
  { delta: 4, pos: 14, distance: 4, labelAt: 12 },
  "horizontal alignment should snap the nearest source edge to the target edge"
);

assert.deepEqual(
  findBestAlignmentMatch([source], [target], "y"),
  { delta: 4, pos: 14, distance: 4, labelAt: 12 },
  "vertical alignment should snap the nearest source edge to the target edge"
);

assert.equal(findBestAlignmentMatch([], [target], "x"), null);
assert.equal(findBestAlignmentMatch([source], [], "x"), null);
assert.equal(findBestAlignmentMatch([source], [{ x: 100, y: 0, w: 10, h: 10 }], "x"), null);
assert.equal(findBestAlignmentMatch([source], [target], "x", 3), null);

const closer = { x: 11, y: 0, w: 10, h: 10 };
assert.equal(
  findBestAlignmentMatch([source], [target, closer], "x")?.pos,
  11,
  "the closest eligible anchor should win regardless of target array order"
);

console.log("NEXUS canvas-geometry: testes aprovados.");

assert.deepEqual(roundCanvasRect({ x: 12.49, y: -2.6, w: 799.7, h: 800.4 }), { x: 12, y: -3, w: 800, h: 800 });
assert.deepEqual(roundCanvasRect({ x: 0, y: 0, w: 0, h: 0 }), { x: 0, y: 0, w: 1, h: 1 });


import { getCanvasComponentDimensions, getCanvasDropRect, getCanvasGroupFrame, resizeCanvasGroupFrame, constrainCanvasGroupFrame, resizeCanvasComponentRect, constrainCanvasComponentRect, getCanvasGroupPadding } from "../scripts/core/canvas-geometry.js";

assert.deepEqual(getCanvasComponentDimensions("pv-bar", { "pv-bar": { w: 250, h: 80 } }), { w: 250, h: 80 });
assert.deepEqual(getCanvasComponentDimensions("unknown", {}), { w: 100, h: 100 });
assert.deepEqual(
  getCanvasDropRect({ x: 200, y: 100 }, { width: 800, height: 600 }, { w: 250, h: 80 }),
  { x: 75, y: 60, w: 250, h: 80 }
);
assert.deepEqual(
  getCanvasDropRect({ x: 200, y: 100 }, { width: 800, height: 600, snap: true, grid: 20 }, { w: 250, h: 80 }),
  { x: 80, y: 60, w: 250, h: 80 }
);
assert.deepEqual(
  getCanvasDropRect({ x: 799, y: 599 }, { width: 800, height: 600 }, { w: 250, h: 80 }),
  { x: 550, y: 520, w: 250, h: 80 }
);

const members = [{ x: 20, y: 30, w: 100, h: 50 }, { x: 140, y: 40, w: 80, h: 60 }];
assert.deepEqual(getCanvasGroupFrame({}, members, 8), { x: 12, y: 22, w: 216, h: 86 });
assert.deepEqual(getCanvasGroupFrame({ frame: { x: 0, y: 0, w: 300, h: 160 } }, members, 8), { x: 0, y: 0, w: 300, h: 160 });
assert.deepEqual(getCanvasGroupFrame({ frame: { x: 40, y: 40, w: 40, h: 40 } }, members, 8), { x: 12, y: 22, w: 216, h: 86 });
const startFrame = { x: 12, y: 22, w: 216, h: 86 };
const resizedEast = resizeCanvasGroupFrame(startFrame, "e", 44, 0, { x: 20, y: 30, w: 200, h: 60 }, { width: 800, height: 800, grid: 20 }, true, 8);
assert.deepEqual(resizedEast, { x: 12, y: 22, w: 268, h: 86 }, "group resize changes the frame without scaling members");
const resizedWest = resizeCanvasGroupFrame(startFrame, "w", -32, 0, { x: 20, y: 30, w: 200, h: 60 }, { width: 800, height: 800, grid: 20 }, true, 8);
assert.equal(resizedWest.x + resizedWest.w, startFrame.x + startFrame.w, "west resize keeps the opposite edge anchored");
const constrained = constrainCanvasGroupFrame({ x: 50, y: 50, w: 10, h: 10 }, startFrame, "se", { x: 20, y: 30, w: 200, h: 60 }, { width: 800, height: 800 }, 8);
assert.ok(constrained.w >= 216 && constrained.h >= 76, "group frame cannot shrink below its content plus padding");

assert.deepEqual(getCanvasComponentDimensions("small", { small: { w: 40, h: 20 } }), { w: 70, h: 60 },
  "component defaults must respect the actual CSS minimum size");
assert.deepEqual(getCanvasDropRect({ x: 100, y: 100 }, { width: 800, height: 800 }, { w: 40, h: 20 }),
  { x: 65, y: 70, w: 70, h: 60 }, "drop preview and persisted component size must share the same minimum");
const componentStart = { x: 100, y: 100, w: 100, h: 80 };
const componentEast = resizeCanvasComponentRect(componentStart, "e", -80, 0, { width: 800, height: 800, grid: 20 }, false);
assert.deepEqual(componentEast, { x: 100, y: 100, w: 70, h: 80 },
  "east resize must stop at the minimum width without moving the west edge");
const componentWest = resizeCanvasComponentRect(componentStart, "w", 80, 0, { width: 800, height: 800, grid: 20 }, false);
assert.deepEqual(componentWest, { x: 130, y: 100, w: 70, h: 80 },
  "west resize must stop at the minimum width while preserving the east edge");
const componentWestSnapped = resizeCanvasComponentRect(componentStart, "w", 13, 0, { width: 800, height: 800, grid: 20 }, true);
assert.deepEqual(componentWestSnapped, { x: 120, y: 100, w: 80, h: 80 },
  "component resize must snap the moving edge while preserving the fixed edge");
assert.deepEqual(constrainCanvasComponentRect({ x: -20, y: 100, w: 50, h: 80 }, componentStart, "w", { width: 800, height: 800 }),
  { x: 0, y: 100, w: 200, h: 80 }, "component resize must remain inside the Canvas");
assert.equal(getCanvasGroupPadding({ kind: "section" }), 28);
assert.equal(getCanvasGroupPadding({ kind: "container" }), 8);
