import test from "node:test";
import assert from "node:assert/strict";
import {
  getCanvasInteractionOwnerId,
  isCanvasInteractionOwnedTarget
} from "../scripts/core/canvas-interaction-boundary.js";

const portal = ownerId => ({
  dataset: { nexusSheetNavigation: ownerId }
});
const groupActionTarget = ownerId => {
  const ownerPortal = portal(ownerId);
  const action = { closest: selector => selector === "[data-nexus-sheet-navigation]" ? ownerPortal : null };
  return { closest: selector => selector === "[data-canvas-group-action]" ? action : null };
};
const menuTarget = ownerId => {
  const menu = { dataset: { nexusContextOwner: ownerId } };
  return { closest: selector => selector === "[data-nexus-context-owner]" ? menu : null };
};
const externalTarget = { closest: () => null };

test("owner identity is shared by the sheet portal and Canvas controller", () => {
  const root = {
    closest: () => ({ id: "Application 42" }),
    parentElement: null
  };
  assert.equal(getCanvasInteractionOwnerId({ id: "ActorSheet 7" }, root), "ActorSheet7");
  assert.equal(getCanvasInteractionOwnerId({}, root), "Application42");
});

test("pointerdown on the owning sheet root preserves selection", () => {
  const root = { contains: target => target === root.target };
  root.target = {};
  assert.equal(isCanvasInteractionOwnedTarget(root.target, { root, ownerId: "sheet-1" }), true);
});

test("pointerdown on this sheet's floating group controls preserves selection", () => {
  assert.equal(isCanvasInteractionOwnedTarget(groupActionTarget("sheet-1"), {
    root: { contains: () => false },
    ownerId: "sheet-1"
  }), true);
});

test("pointerdown on this sheet's contextual menu preserves selection", () => {
  assert.equal(isCanvasInteractionOwnedTarget(menuTarget("sheet-1"), {
    root: { contains: () => false },
    ownerId: "sheet-1"
  }), true);
});

test("other sheets and unrelated portal controls remain outside the interaction boundary", () => {
  const root = { contains: () => false };
  assert.equal(isCanvasInteractionOwnedTarget(groupActionTarget("sheet-2"), { root, ownerId: "sheet-1" }), false);
  assert.equal(isCanvasInteractionOwnedTarget(menuTarget("sheet-2"), { root, ownerId: "sheet-1" }), false);
  const unrelatedPortal = {
    dataset: { nexusSheetNavigation: "sheet-1" }
  };
  const unrelatedButton = { closest: selector => selector === "[data-nexus-sheet-navigation]" ? unrelatedPortal : null };
  assert.equal(isCanvasInteractionOwnedTarget(unrelatedButton, { root, ownerId: "sheet-1" }), false);
  assert.equal(isCanvasInteractionOwnedTarget(externalTarget, { root, ownerId: "sheet-1" }), false);
});

test("selection-dependent actions retain their selected IDs until the action runs", () => {
  const root = { contains: () => false };
  const selectedIds = new Set(["component-a", "component-b"]);
  const target = groupActionTarget("sheet-1");
  if (!isCanvasInteractionOwnedTarget(target, { root, ownerId: "sheet-1" })) selectedIds.clear();
  assert.deepEqual([...selectedIds], ["component-a", "component-b"]);
  assert.equal(selectedIds.size >= 2, true);
});
