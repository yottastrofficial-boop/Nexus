import assert from "node:assert/strict";
import { normalizeSheetSelection, resolveSheetGroupTarget, expandSheetLayerSelectionToOwningGroups, resolveSheetLayerMoveSelection, getSheetLayerGroupParentId, reorderSheetLayerComponents } from "../scripts/sheets/sheet-focus-controller.js";
const components = [{ id: "a", type: "text" }, { id: "b", type: "resource" }];
assert.deepEqual(normalizeSheetSelection(["a","a","missing","","b"],components),["a","b"]);
assert.deepEqual(normalizeSheetSelection(new Set(["b","a"]),components),["b","a"]);
assert.deepEqual(normalizeSheetSelection(["old"],components),[]);
console.log("sheet-focus-controller: Canvas selection normalization passed");

const singleGroup = { id: "single" };
const multiGroup = { id: "multi" };
const emptyGroup = { id: "empty" };
const groups = [singleGroup, multiGroup, emptyGroup];
const descendants = new Map([
  ["single", ["a"]],
  ["multi", ["a", "b"]],
  ["empty", []]
]);
assert.equal(resolveSheetGroupTarget({ selectedIds: ["a"], groups, descendants }), null,
  "selecting a single component must not implicitly select its one-member group");
assert.equal(resolveSheetGroupTarget({ selectedIds: ["a"], explicitGroupId: "single", groups, descendants }), singleGroup,
  "clicking a group row must explicitly select its one-member group");
assert.equal(resolveSheetGroupTarget({ selectedIds: ["a", "b"], groups, descendants }), multiGroup,
  "a multi-selection matching a group's descendants may resolve to that group");
assert.equal(resolveSheetGroupTarget({ selectedIds: [], explicitGroupId: "empty", groups, descendants }), emptyGroup,
  "an explicitly selected empty group must remain addressable");


const nestedLayerHierarchy = {
  componentOwner: new Map([["root-member", "root"], ["nested-member", "nested"], ["loose", ""]]),
  descendants: new Map([["root", ["root-member", "nested-member"]], ["nested", ["nested-member"]]])
};
assert.deepEqual(expandSheetLayerSelectionToOwningGroups(["root-member"], nestedLayerHierarchy),
  ["root-member", "nested-member"],
  "ordering a direct member moves its owning group's full nested composition");
assert.deepEqual(expandSheetLayerSelectionToOwningGroups(["nested-member"], nestedLayerHierarchy),
  ["nested-member"],
  "ordering a nested member moves its immediate owning subgroup without pulling its parent");
assert.deepEqual(expandSheetLayerSelectionToOwningGroups(["loose"], nestedLayerHierarchy), ["loose"],
  "ungrouped components remain independent during layer ordering");
assert.deepEqual(expandSheetLayerSelectionToOwningGroups(["loose", "nested-member"], nestedLayerHierarchy),
  ["loose", "nested-member"],
  "multi-selection expands each selected member only to its immediate owning group");

const movedGroupSelection = resolveSheetLayerMoveSelection({
  movingGroupIds: ["moving-group"],
  movingComponentIds: [],
  hierarchy: {
    groupById: new Map([["moving-group", { id: "moving-group" }]]),
    descendants: new Map([["moving-group", ["a", "b"]]])
  }
});
assert.deepEqual(movedGroupSelection, { selectedGroupId: "moving-group", selectedIds: ["a", "b"] },
  "moving a group must retain the group selection and all of its descendant components");
const movedMultipleGroupsSelection=resolveSheetLayerMoveSelection({
  movingGroupIds:["group-a","group-b"],movingComponentIds:["loose"],
  hierarchy:{groupById:new Map([["group-a",{id:"group-a"}],["group-b",{id:"group-b"}]]),descendants:new Map([["group-a",["a","b"]],["group-b",["c","d"]]])}
});
assert.deepEqual(movedMultipleGroupsSelection,{selectedGroupId:null,selectedIds:["a","b","c","d","loose"]},
  "moving multiple groups must preserve every moved subtree and independent component selection");

const movedComponentSelection = resolveSheetLayerMoveSelection({
  movingGroupIds: [],
  movingComponentIds: ["loose"],
  hierarchy: { groupById: new Map(), descendants: new Map() }
});
assert.deepEqual(movedComponentSelection, { selectedGroupId: null, selectedIds: ["loose"] },
  "moving components must preserve their component selection without inventing a group");

const repairedParentHierarchy = {
  parentById: new Map([["root", ""], ["orphan", ""], ["child", "root"]])
};
assert.equal(getSheetLayerGroupParentId({ id: "orphan", parentGroupId: "missing-parent" }, repairedParentHierarchy), "",
  "destination trees must follow the repaired root position of orphaned groups");
assert.equal(getSheetLayerGroupParentId({ id: "child", parentGroupId: "root" }, repairedParentHierarchy), "root",
  "destination trees must follow the canonical parent for nested groups");
assert.equal(getSheetLayerGroupParentId({ id: "legacy", parentGroupId: "old-parent" }, {}), "old-parent",
  "legacy groups must retain their stored parent when no hierarchy projection is available");

const zOrderSample = [
  { id: "a", z: 1 }, { id: "b", z: 2 }, { id: "c", z: 3 }, { id: "d", z: 4 }
];
assert.deepEqual(reorderSheetLayerComponents(zOrderSample, ["a", "c"], "front").map(item => item.id),
  ["b", "d", "a", "c"], "front must move the selected composition to the top without reordering its members");
assert.deepEqual(reorderSheetLayerComponents(zOrderSample, ["a", "c"], "back").map(item => item.id),
  ["a", "c", "b", "d"], "back must move the selected composition to the bottom without reordering its members");
assert.deepEqual(reorderSheetLayerComponents(zOrderSample, ["a", "c"], "forward").map(item => item.id),
  ["b", "a", "d", "c"], "forward must move each selected layer one position while preserving relative order");
assert.deepEqual(reorderSheetLayerComponents(zOrderSample, ["a", "c"], "backward").map(item => item.id),
  ["a", "c", "b", "d"], "backward must move each selected layer one position while preserving relative order");
assert.deepEqual(reorderSheetLayerComponents(zOrderSample, ["a", "c"], "front").map(item => item.z),
  [1, 2, 3, 4], "reordered layers must receive a normalized, unique z sequence");
