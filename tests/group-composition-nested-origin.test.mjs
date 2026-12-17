import test from "node:test";
import assert from "node:assert/strict";
import { applyGroupLayouts } from "../scripts/core/group-composition.js";

test("parent layout movement shifts nested layout origins and prevents snapback", () => {
  const groups = [
    {
      id: "root",
      componentIds: ["anchor"],
      layoutMode: "horizontal",
      layoutOrigin: { x: 200, y: 100 },
      gap: 10,
      padding: 8,
      showHeader: false
    },
    {
      id: "middle",
      parentGroupId: "root",
      componentIds: [],
      layoutMode: "horizontal",
      layoutOrigin: { x: 20, y: 20 },
      gap: 5,
      padding: 0,
      showHeader: false
    },
    {
      id: "inner",
      parentGroupId: "middle",
      componentIds: ["a", "b"],
      layoutMode: "horizontal",
      layoutOrigin: { x: 0, y: 0 },
      gap: 10,
      padding: 0,
      showHeader: false
    }
  ];
  const components = [
    { id: "a", x: 0, y: 0, w: 20, h: 20 },
    { id: "b", x: 30, y: 0, w: 20, h: 20 },
    { id: "anchor", x: 100, y: 0, w: 20, h: 20 }
  ];

  const composed = applyGroupLayouts(groups, components);
  const movedMiddle = composed.groups.find(group => group.id === "middle");
  const movedInner = composed.groups.find(group => group.id === "inner");
  assert.ok(movedMiddle.layoutOrigin.x > 20 || movedMiddle.layoutOrigin.y > 20,
    "The moved child group's own origin must follow its parent");
  assert.ok(movedInner.layoutOrigin.x > 0 || movedInner.layoutOrigin.y > 0,
    "All descendant group origins must follow the parent displacement");

  const positionsAfterParentMove = composed.components
    .filter(component => component.id === "a" || component.id === "b")
    .map(component => [component.id, component.x, component.y]);

  const parent = composed.groups.find(group => group.id === "root");
  parent.layoutMode = "free";
  const released = applyGroupLayouts(composed.groups, composed.components);
  assert.deepEqual(
    released.components
      .filter(component => component.id === "a" || component.id === "b")
      .map(component => [component.id, component.x, component.y]),
    positionsAfterParentMove,
    "Disabling the parent layout must not snap nested content back to stale origins"
  );
});

console.log("NEXUS nested group layout origins: testes aprovados.");
