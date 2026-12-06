import assert from "node:assert/strict";
import { getAxisAnchors, findBestAlignmentMatch, roundCanvasRect, clampCanvasResizeRect } from "../scripts/core/canvas-geometry.js";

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


import { getCanvasComponentDimensions, getCanvasDropRect } from "../scripts/core/canvas-geometry.js";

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


assert.deepEqual(
  clampCanvasResizeRect({ x: -40, y: 20, w: 140, h: 100 }, { width: 800, height: 800 }),
  { x: 0, y: 20, w: 100, h: 100 },
  "west-edge resize must preserve the opposite edge at the Canvas boundary"
);
assert.deepEqual(
  clampCanvasResizeRect({ x: 740, y: 20, w: 140, h: 100 }, { width: 800, height: 800 }),
  { x: 740, y: 20, w: 60, h: 100 },
  "east-edge resize must stop at the Canvas boundary"
);
assert.deepEqual(
  clampCanvasResizeRect({ x: 20, y: -50, w: 100, h: 150 }, { width: 800, height: 800 }),
  { x: 20, y: 0, w: 100, h: 100 },
  "north-edge resize must preserve the opposite edge"
);
assert.deepEqual(
  clampCanvasResizeRect({ x: 20, y: 740, w: 100, h: 120 }, { width: 800, height: 800 }),
  { x: 20, y: 740, w: 100, h: 60 },
  "south-edge resize must stop at the Canvas boundary"
);
assert.deepEqual(
  clampCanvasResizeRect({ x: 400, y: 400, w: 1, h: 1 }, { width: 800, height: 800 }),
  { x: 400, y: 400, w: 20, h: 20 },
  "resize must preserve the minimum component size"
);
