import assert from "node:assert/strict";
import { applyGroupLayouts, normalizeGroupPresentation } from "../scripts/core/group-composition.js";

const sourceComponents = [
  { id: "a", x: 20, y: 20, w: 80, h: 40 },
  { id: "b", x: 130, y: 20, w: 60, h: 30 },
  { id: "c", x: 130, y: 70, w: 60, h: 50 }
];
const sourceGroups = [
  { id: "outer", componentIds: ["a"], layoutMode: "horizontal", gap: 12, padding: 10 },
  { id: "inner", parentGroupId: "outer", componentIds: ["b", "c"], layoutMode: "vertical", gap: 8, padding: 6 }
];

const first = applyGroupLayouts(sourceGroups, sourceComponents);
const second = applyGroupLayouts(first.groups, first.components);
assert.deepEqual(second.components, first.components, "normalizing the same nested composition twice must not move components again");
assert.deepEqual(second.groups, first.groups, "layout origins and normalized group settings must remain stable");

const originalSizes = new Map(sourceComponents.map(component => [component.id, [component.w, component.h]]));
for (const component of first.components) {
  assert.deepEqual([component.w, component.h], originalSizes.get(component.id), "group composition must never scale component dimensions");
}

const grid = applyGroupLayouts(
  first.groups.map(group => group.id === "inner" ? { ...group, layoutMode: "grid", columns: 2 } : group),
  first.components
);
const gridAgain = applyGroupLayouts(grid.groups, grid.components);
assert.deepEqual(gridAgain.components, grid.components, "grid composition must be idempotent");
for (const component of grid.components) {
  assert.deepEqual([component.w, component.h], originalSizes.get(component.id), "changing group layout mode must preserve component dimensions");
}

const normalized = normalizeGroupPresentation({
  id: "g",
  kind: "section",
  layoutMode: "unknown",
  surfaceInsets: { left: 12, top: 6 }
});
assert.equal(normalized.kind, "section");
assert.equal(normalized.layoutMode, "free");
assert.deepEqual(normalized.surfaceInsets, { left: 12, top: 6 }, "presentation normalization must preserve additive group geometry metadata");

console.log("NEXUS group composition: tests passed.");
