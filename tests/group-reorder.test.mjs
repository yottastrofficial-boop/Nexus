import assert from "node:assert/strict";
import { buildGroupHierarchy, getGroupSubtreeIds, reorderGroupSubtree, validateGroupParent } from "../scripts/core/group-hierarchy.js";

const groups = [
  { id: "root", componentIds: [] },
  { id: "a", parentGroupId: "root", componentIds: [] },
  { id: "a-child", parentGroupId: "a", componentIds: [] },
  { id: "a-grandchild", parentGroupId: "a-child", componentIds: [] },
  { id: "b", parentGroupId: "root", componentIds: [] },
  { id: "b-child", parentGroupId: "b", componentIds: [] },
  { id: "c", parentGroupId: "root", componentIds: [] }
];
const hierarchy = buildGroupHierarchy(groups, []);
assert.deepEqual(new Set(getGroupSubtreeIds("a", hierarchy)), new Set(["a", "a-child", "a-grandchild"]));

const before = reorderGroupSubtree(groups, hierarchy, "b", "a", "before");
assert.deepEqual(before.map(group => group.id), [
  "root", "b", "b-child", "a", "a-child", "a-grandchild", "c"
], "moving a group before a sibling must keep its complete subtree together");

const after = reorderGroupSubtree(groups, hierarchy, "b", "a", "after");
assert.deepEqual(after.map(group => group.id), [
  "root", "a", "a-child", "a-grandchild", "b", "b-child", "c"
], "moving a group after a sibling must place it after the target subtree");

const inside = reorderGroupSubtree(groups, hierarchy, "c", "a", "inside");
assert.deepEqual(inside.map(group => group.id), [
  "root", "a", "a-child", "a-grandchild", "c", "b", "b-child"
], "inserting into a group must append after its existing child subtree");
inside.find(group => group.id === "c").parentGroupId = "a";
assert.deepEqual(buildGroupHierarchy(inside, []).children.get("a"), ["a-child", "c"]);

const invalid = reorderGroupSubtree(groups, hierarchy, "a", "a-child", "before");
assert.deepEqual(invalid, groups, "a group cannot be reordered relative to one of its own descendants");
assert.equal(validateGroupParent(groups, "a", "a-child"), false, "a parent group cannot be moved beneath one of its descendants");

console.log("NEXUS group subtree ordering: tests passed.");
