import assert from "node:assert/strict";
import {
  normalizeSheetSelection,
  resolveSheetGroupTarget,
  expandSheetLayerSelectionToOwningGroups,
  resolveSheetLayerMoveSelection,
  reorderSheetLayerComponents
} from "../scripts/sheets/sheet-focus-controller.js";

const components = [{ id: "a", type: "text" }, { id: "b", type: "resource" }];
assert.deepEqual(normalizeSheetSelection(["a", "a", "missing", "", "b"], components), ["a", "b"]);
assert.deepEqual(normalizeSheetSelection(new Set(["b", "a"]), components), ["b", "a"]);
assert.deepEqual(normalizeSheetSelection(["old"], components), []);

const singleGroup = { id: "single" };
const multiGroup = { id: "multi" };
const emptyGroup = { id: "empty" };
const groups = [singleGroup, multiGroup, emptyGroup];
const descendants = new Map([["single", ["a"]], ["multi", ["a", "b"]], ["empty", []]]);
assert.equal(resolveSheetGroupTarget({ selectedIds: ["a"], groups, descendants }), null);
assert.equal(resolveSheetGroupTarget({ selectedIds: ["a"], explicitGroupId: "single", groups, descendants }), singleGroup);
assert.equal(resolveSheetGroupTarget({ selectedIds: ["a", "b"], groups, descendants }), multiGroup);
assert.equal(resolveSheetGroupTarget({ selectedIds: [], explicitGroupId: "empty", groups, descendants }), emptyGroup);

const nestedHierarchy = {
  componentOwner: new Map([["root-member", "root"], ["nested-member", "nested"], ["loose", ""]]),
  descendants: new Map([["root", ["root-member", "nested-member"]], ["nested", ["nested-member"]]])
};
assert.deepEqual(expandSheetLayerSelectionToOwningGroups(["root-member"], nestedHierarchy), ["root-member", "nested-member"]);
assert.deepEqual(expandSheetLayerSelectionToOwningGroups(["nested-member"], nestedHierarchy), ["nested-member"]);
assert.deepEqual(expandSheetLayerSelectionToOwningGroups(["loose"], nestedHierarchy), ["loose"]);
assert.deepEqual(expandSheetLayerSelectionToOwningGroups(["loose", "nested-member"], nestedHierarchy), ["loose", "nested-member"]);

const movedGroupSelection = resolveSheetLayerMoveSelection({
  movingGroupIds: ["moving-group"],
  movingComponentIds: [],
  hierarchy: {
    groupById: new Map([["moving-group", { id: "moving-group" }]]),
    descendants: new Map([["moving-group", ["a", "b"]]])
  }
});
assert.deepEqual(movedGroupSelection, { selectedGroupId: "moving-group", selectedIds: ["a", "b"] });
const movedComponentSelection = resolveSheetLayerMoveSelection({
  movingGroupIds: [],
  movingComponentIds: ["loose"],
  hierarchy: { groupById: new Map(), descendants: new Map() }
});
assert.deepEqual(movedComponentSelection, { selectedGroupId: null, selectedIds: ["loose"] });

const ordered = reorderSheetLayerComponents([
  { id: "a", z: 1 }, { id: "b", z: 2 }, { id: "c", z: 3 }
], ["a"], "front");
assert.deepEqual(ordered.map(item => item.id), ["b", "c", "a"]);
assert.deepEqual(ordered.map(item => item.z), [1, 2, 3]);

console.log("sheet-focus-controller: Canvas selection and group operations passed");
