import assert from "node:assert/strict";
import { getGroupTreeSnapshot } from "../scripts/core/group-hierarchy.js";
import {
  clearAncestorGroupSurfaceInsets,
  clearGroupAndAncestorSurfaceInsets,
  clearGroupSurfaceInsetsForComponents,
  constrainGroupSurfaceBounds,
  getCanvasContentBounds,
  getGroupLayoutOrigin,
  getGroupSurfaceBounds,
  getGroupSurfaceInsets,
  normalizeGroupSurfaceInsets,
  setGroupSurfaceBounds
} from "../scripts/core/group-geometry.js";

const contentBounds = getCanvasContentBounds([
  { x: 40, y: 30, w: 80, h: 50 },
  { x: 150, y: 70, w: 30, h: 20 }
]);
assert.deepEqual(contentBounds, { x: 40, y: 30, w: 140, h: 60 });
assert.deepEqual(
  getGroupLayoutOrigin([{ x: 40, y: 30, w: 80, h: 50 }, { x: 10, y: 80, w: 20, h: 20 }], { padding: 8, showHeader: true }),
  { x: 2, y: -6 },
  "automatic group origins must be calculated from defined content bounds"
);
assert.equal(getGroupLayoutOrigin([], { padding: 8 }), null);
const largeBounds = getCanvasContentBounds(Array.from({ length: 140000 }, (_, index) => ({
  x: index, y: index % 7, w: 1, h: 2
})));
assert.deepEqual(largeBounds, { x: 0, y: 0, w: 140000, h: 8 }, "large groups must not rely on argument-spread limits");
assert.deepEqual(getGroupSurfaceBounds({}, [
  { x: 40, y: 30, w: 80, h: 50 },
  { x: 150, y: 70, w: 30, h: 20 }
]), contentBounds, "default group surfaces fit their content");

const insets = normalizeGroupSurfaceInsets({ top: 9.6, right: 14, bottom: -4, left: 6 });
assert.deepEqual(insets, { top: 10, right: 14, bottom: 0, left: 6 });
const expanded = getGroupSurfaceBounds({ surfaceInsets: insets }, [
  { x: 40, y: 30, w: 80, h: 50 },
  { x: 150, y: 70, w: 30, h: 20 }
]);
assert.deepEqual(expanded, { x: 34, y: 20, w: 160, h: 70 });
assert.deepEqual(getGroupSurfaceInsets(contentBounds, expanded), insets);
assert.deepEqual(
  getGroupSurfaceBounds({ surfaceInsets: { top: 999, right: 999, bottom: 999, left: 999 } }, [{ x: 10, y: 10, w: 50, h: 50 }], { width: 100, height: 100 }),
  { x: 0, y: 0, w: 100, h: 100 },
  "persisted expansion must be clamped to the Canvas"
);

const resizedGroup = { id: "g", surfaceInsets: { top: 8, right: 8, bottom: 8, left: 8 } };
assert.deepEqual(
  setGroupSurfaceBounds(resizedGroup, contentBounds, { x: 20, y: 10, w: 190, h: 90 }),
  { top: 20, right: 30, bottom: 10, left: 20 }
);
assert.deepEqual(resizedGroup.surfaceInsets, { top: 20, right: 30, bottom: 10, left: 20 });

const constrained = constrainGroupSurfaceBounds(
  contentBounds,
  { x: 90, y: 60, w: 5, h: 5 },
  { width: 800, height: 800 }
);
assert.deepEqual(constrained, { x: 40, y: 30, w: 140, h: 60 }, "surface cannot shrink inside or clip its members");
const atCanvasEdge = constrainGroupSurfaceBounds(
  { x: 760, y: 760, w: 40, h: 40 },
  { x: 700, y: 700, w: 200, h: 200 },
  { width: 800, height: 800 }
);
assert.deepEqual(atCanvasEdge, { x: 700, y: 700, w: 100, h: 100 }, "surface remains inside the Canvas while enclosing edge content");

const groups = [
  { id: "root", surfaceInsets: { left: 10 } },
  { id: "child", parentGroupId: "root", surfaceInsets: { right: 12 } },
  { id: "sibling", parentGroupId: "root", surfaceInsets: { top: 6 } },
  { id: "other", surfaceInsets: { bottom: 4 } }
];
const components = [
  { id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }
];
const membership = [
  { ...groups[0], componentIds: [] },
  { ...groups[1], componentIds: ["a"] },
  { ...groups[2], componentIds: ["b"] },
  { ...groups[3], componentIds: ["c", "d"] }
];
assert.deepEqual(
  clearGroupSurfaceInsetsForComponents(membership, components, ["a"]),
  ["child", "root"],
  "changing a nested component clears its group and ancestor expansions"
);
assert.equal(membership[1].surfaceInsets, undefined);
assert.equal(membership[0].surfaceInsets, undefined);

const librarySnapshot = getGroupTreeSnapshot(
  "library-group",
  [{ id: "library-group", componentIds: ["library-component"], layoutOrigin: { x: 500, y: 300 }, surfaceInsets: { top: 14, right: 8, bottom: 6, left: 8 } }],
  [{ id: "library-component", x: 20, y: 20, w: 50, h: 30 }]
);
assert.deepEqual(librarySnapshot.surfaceInsets, { top: 14, right: 8, bottom: 6, left: 8 }, "Library group snapshots must preserve manual surface geometry");
assert.equal(librarySnapshot.layoutOrigin, undefined, "Library group snapshots must not retain absolute Canvas coordinates");
assert.ok(membership[2].surfaceInsets, "unrelated sibling groups retain their expansion");

membership[0].surfaceInsets = { left: 10 };
membership[1].surfaceInsets = { right: 12 };
assert.deepEqual(clearAncestorGroupSurfaceInsets(membership, "child"), ["root"]);
assert.ok(membership[1].surfaceInsets, "moving a child group preserves its own surface");
assert.equal(membership[0].surfaceInsets, undefined);

membership[0].surfaceInsets = { left: 10 };
membership[1].surfaceInsets = { right: 12 };
assert.deepEqual(clearGroupAndAncestorSurfaceInsets(membership, "child"), ["child", "root"]);
assert.equal(membership[1].surfaceInsets, undefined);
assert.equal(membership[0].surfaceInsets, undefined);

console.log("NEXUS group geometry: tests passed.");
