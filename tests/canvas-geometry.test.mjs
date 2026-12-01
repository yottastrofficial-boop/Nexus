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


test("Canvas pointer mapping accounts for border and display scaling", () => {
  const canvas = {
    offsetWidth: 402, offsetHeight: 202,
    clientWidth: 400, clientHeight: 200,
    clientLeft: 1, clientTop: 1,
    getBoundingClientRect: () => ({ left: 100, top: 50, width: 402, height: 202 })
  };
  assert.deepEqual(getCanvasPointerPosition({ clientX: 201, clientY: 101 }, canvas, 800, 400), { x: 200, y: 100 });
  assert.deepEqual(getCanvasPointerPosition({ clientX: 900, clientY: 900 }, canvas, 800, 400), { x: 800, y: 400 });
});

test("Canvas pointer mapping compensates for CSS zoom", () => {
  const canvas = {
    offsetWidth: 402, offsetHeight: 202,
    clientWidth: 400, clientHeight: 200,
    clientLeft: 1, clientTop: 1,
    getBoundingClientRect: () => ({ left: 100, top: 50, width: 201, height: 101 })
  };
  assert.deepEqual(getCanvasPointerPosition({ clientX: 150.5, clientY: 75.5 }, canvas, 800, 400), { x: 200, y: 100 });
});
