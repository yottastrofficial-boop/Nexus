import assert from "node:assert/strict";
import { updateCanvasConnectedCorners } from "../scripts/sheets/canvas-connected-corners.js";

function makeComponent(id, rect) {
  const classes = new Set();
  return {
    dataset: { id },
    hidden: false,
    classList: {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      contains: name => classes.has(name)
    },
    getBoundingClientRect: () => ({
      ...rect,
      right: rect.left + rect.width,
      bottom: rect.top + rect.height
    }),
    offsetWidth: rect.width,
    offsetHeight: rect.height,
    style: { width: `${rect.width}px`, height: `${rect.height}px` }
  };
}

const a = makeComponent("a", { left: 0, top: 0, width: 100, height: 100 });
const b = makeComponent("b", { left: 100, top: 0, width: 100, height: 100 });
const c = makeComponent("c", { left: 100, top: 100, width: 100, height: 100 });
const components = [a, b, c];
const canvas = { querySelectorAll: selector => selector === ".nexus-component" ? components : [] };

const result = updateCanvasConnectedCorners(canvas);
assert.equal(result.surfaces, 3);
assert.ok(result.contacts >= 2, "T-junction and corner-to-corner contacts must be detected");

// All three components meet at (100, 100). Their participating corners must be square.
assert.ok(a.classList.contains("nexus-component-corner-square-br"));
assert.ok(b.classList.contains("nexus-component-corner-square-bl"));
assert.ok(c.classList.contains("nexus-component-corner-square-tl"));

// Unrelated corners remain rounded.
assert.equal(a.classList.contains("nexus-component-corner-square-tl"), false);
assert.equal(b.classList.contains("nexus-component-corner-square-tr"), false);
assert.equal(c.classList.contains("nexus-component-corner-square-br"), false);

console.log("Canvas connected-corner regressions passed.");
