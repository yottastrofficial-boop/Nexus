import assert from "node:assert/strict";
import { buildGroupHierarchy, getEffectiveGroupState } from "../scripts/core/group-hierarchy.js";

const groups = [
  { id: "root", hidden: true, locked: false, componentIds: [] },
  { id: "middle", parentGroupId: "root", hidden: false, locked: true, componentIds: [] },
  { id: "leaf", parentGroupId: "middle", hidden: false, locked: false, componentIds: ["a"] },
  { id: "independent", hidden: false, locked: false, componentIds: ["b"] }
];
const hierarchy = buildGroupHierarchy(groups, [{ id: "a" }, { id: "b" }]);

assert.deepEqual(getEffectiveGroupState(hierarchy, "leaf"), {
  hidden: true,
  locked: true,
  groupId: "leaf"
}, "hidden and locked state must propagate through every ancestor");
assert.deepEqual(getEffectiveGroupState(hierarchy, "middle"), {
  hidden: true,
  locked: true,
  groupId: "middle"
});
assert.deepEqual(getEffectiveGroupState(hierarchy, "independent"), {
  hidden: false,
  locked: false,
  groupId: "independent"
});
const legacyHierarchy = buildGroupHierarchy([
  { id: "legacy-root", hidden: "true", locked: "false", componentIds: [] },
  { id: "legacy-child", parentGroupId: "legacy-root", hidden: "false", locked: 1, componentIds: [] }
], []);
assert.deepEqual(getEffectiveGroupState(legacyHierarchy, "legacy-child"), {
  hidden: true,
  locked: true,
  groupId: "legacy-child"
}, "legacy string and numeric flags must normalize consistently");

assert.deepEqual(getEffectiveGroupState(hierarchy, "missing"), {
  hidden: false,
  locked: false,
  groupId: "missing"
});

console.log("NEXUS effective group state: tests passed.");
