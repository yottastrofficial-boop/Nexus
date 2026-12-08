import test from "node:test";
import assert from "node:assert/strict";
import { buildGroupHierarchy } from "../scripts/core/group-hierarchy.js";
import {
  cloneGroupAwareSelection,
  getCompleteGroupsForSelection,
  normalizeGroupHierarchy,
  removeComponentsFromGroupHierarchy,
  reorderGroupMember,
  shiftGroupLayoutOrigins
} from "../scripts/core/group-operations.js";

const components = [
  { id: "a", x: 10, y: 20, w: 40, h: 30 },
  { id: "b", x: 60, y: 20, w: 40, h: 30 },
  { id: "c", x: 110, y: 20, w: 40, h: 30 }
];
const groups = [
  { id: "parent", parentGroupId: "", componentIds: ["a"], layoutMode: "horizontal", layoutOrigin: { x: 5, y: 10 } },
  { id: "child", parentGroupId: "parent", componentIds: ["b"], layoutMode: "vertical", layoutOrigin: { x: 55, y: 15 } },
  { id: "grandchild", parentGroupId: "child", componentIds: ["c"], layoutMode: "free" }
];

test("deleting members preserves one-member groups and nested groups with descendants", () => {
  const result = removeComponentsFromGroupHierarchy(groups, components, ["a"]);
  assert.deepEqual(result.components.map(item => item.id), ["b", "c"]);
  assert.deepEqual(result.groups.map(group => group.id), ["parent", "child", "grandchild"]);
  assert.deepEqual(result.groups[0].componentIds, []);
  assert.deepEqual(result.groups[1].componentIds, ["b"]);

  const emptied = removeComponentsFromGroupHierarchy(groups, components, ["a", "b", "c"]);
  assert.deepEqual(emptied.groups, []);
  assert.deepEqual(emptied.components, []);
});

test("selection snapshots include complete nested groups and detach the copied root", () => {
  const snapshot = getCompleteGroupsForSelection(groups, components, ["a", "b", "c"]);
  assert.deepEqual(snapshot.map(group => group.id), ["parent", "child", "grandchild"]);
  assert.equal(snapshot[0].parentGroupId, "");
  assert.equal(snapshot[1].parentGroupId, "parent");
  assert.equal(snapshot[2].parentGroupId, "child");

  const partial = getCompleteGroupsForSelection(groups, components, ["b", "c"]);
  assert.deepEqual(partial.map(group => group.id), ["child", "grandchild"]);
  assert.equal(partial[0].parentGroupId, "");
  assert.equal(partial[1].parentGroupId, "child");
});

test("duplicating a nested selection remaps every identity and preserves relative layout origins", () => {
  let componentSequence = 0, groupSequence = 0;
  const result = cloneGroupAwareSelection({
    groups,
    components,
    selectedComponentIds: ["a", "b", "c"],
    createComponentId: () => "copy-component-" + (++componentSequence),
    createGroupId: () => "copy-group-" + (++groupSequence),
    offsetX: 20,
    offsetY: 15,
    width: 800,
    height: 800,
    rootParentMode: "preserve"
  });
  assert.equal(result.components.length, 3);
  assert.equal(result.groups.length, 3);
  assert.deepEqual(result.groups.map(group => group.parentGroupId), ["", "copy-group-1", "copy-group-2"]);
  assert.deepEqual(result.groups[0].componentIds, ["copy-component-1"]);
  assert.deepEqual(result.groups[1].componentIds, ["copy-component-2"]);
  assert.deepEqual(result.groups[2].componentIds, ["copy-component-3"]);
  assert.deepEqual(result.groups[0].layoutOrigin, { x: 25, y: 25 });
  assert.deepEqual(result.groups[1].layoutOrigin, { x: 75, y: 30 });
  assert.deepEqual(result.components.map(item => [item.x, item.y]), [[30, 35], [80, 35], [130, 35]]);
  assert.equal(new Set(result.components.map(item => item.id)).size, 3);
  assert.equal(new Set(result.groups.map(item => item.id)).size, 3);
});

test("duplicating a complete nested group keeps it as a sibling when its parent is not copied", () => {
  let sequence = 0, groupSequence = 0;
  const result = cloneGroupAwareSelection({
    groups,
    components,
    selectedComponentIds: ["b", "c"],
    createComponentId: () => "component-" + (++sequence),
    createGroupId: () => "group-" + (++groupSequence),
    offsetX: 10,
    offsetY: 10,
    width: 800,
    height: 800,
    rootParentMode: "preserve"
  });
  assert.deepEqual(result.groups.map(group => group.id), ["group-1", "group-2"]);
  assert.equal(result.groups[0].parentGroupId, "parent");
  assert.equal(result.groups[1].parentGroupId, result.groups[0].id);
});

test("copy/paste snapshots do not retain external parent references", () => {
  let sequence = 0, groupSequence = 0;
  const snapshot = getCompleteGroupsForSelection(groups, components, ["b", "c"]);
  const pasted = cloneGroupAwareSelection({
    groups: snapshot,
    components: components.filter(item => ["b", "c"].includes(item.id)),
    selectedComponentIds: ["b", "c"],
    createComponentId: () => "paste-component-" + (++sequence),
    createGroupId: () => "paste-group-" + (++groupSequence),
    offsetX: 20,
    offsetY: 20,
    width: 800,
    height: 800,
    rootParentMode: "detach"
  });
  assert.equal(pasted.groups[0].parentGroupId, "");
  assert.equal(pasted.groups[1].parentGroupId, pasted.groups[0].id);
});

test("relative library origins can be translated to and from Canvas coordinates", () => {
  const relative = shiftGroupLayoutOrigins(groups, -10, -20);
  assert.deepEqual(relative.map(group => group.layoutOrigin), [
    { x: -5, y: -10 },
    { x: 45, y: -5 },
    undefined
  ]);
  const restored = shiftGroupLayoutOrigins(relative, 10, 20);
  assert.deepEqual(restored.map(group => group.layoutOrigin), groups.map(group => group.layoutOrigin));
});

test("normalization persists a cycle-free hierarchy and unique direct component ownership", () => {
  const corruptGroups = [
    { id: "first", parentGroupId: "second", componentIds: ["a", "b"] },
    { id: "second", parentGroupId: "first", componentIds: ["b", "missing"] },
    { id: "orphan", parentGroupId: "missing-parent", componentIds: ["c"] }
  ];
  const normalized = normalizeGroupHierarchy(corruptGroups, components);
  assert.equal(normalized[0].parentGroupId, "");
  assert.equal(normalized[1].parentGroupId, "first");
  assert.equal(normalized[2].parentGroupId, "");
  assert.deepEqual(normalized[0].componentIds, ["a", "b"]);
  assert.deepEqual(normalized[1].componentIds, []);
  assert.deepEqual(normalized[2].componentIds, ["c"]);
});

test("direct component order can be changed without changing membership", () => {
  const directGroups = [
    { id: "parent", parentGroupId: "", componentIds: ["a", "b"] },
    { id: "child", parentGroupId: "parent", componentIds: ["c"] }
  ];
  const result = reorderGroupMember(directGroups, components, "parent", "component", "a", "down");
  assert.deepEqual(result.find(group => group.id === "parent").componentIds, ["b", "a"]);
  assert.deepEqual(result.find(group => group.id === "child").componentIds, ["c"]);
  const componentGroups = [
    { id: "p", parentGroupId: "", componentIds: [] },
    { id: "c1", parentGroupId: "p", componentIds: ["a"] },
    { id: "c2", parentGroupId: "p", componentIds: ["b"] }
  ];
  const reordered = reorderGroupMember(componentGroups, components, "p", "group", "c2", "up");
  const rebuilt = buildGroupHierarchy(reordered, components);
  assert.deepEqual(rebuilt.children.get("p"), ["c2", "c1"]);
  assert.deepEqual(reordered.filter(group => group.parentGroupId === "p").map(group => group.order), [1, 0]);
});

test("partial legacy order metadata does not reorder sibling groups", () => {
  const legacy = [
    { id: "parent", parentGroupId: "", componentIds: [] },
    { id: "first", parentGroupId: "parent", componentIds: ["a"], order: 20 },
    { id: "second", parentGroupId: "parent", componentIds: ["b"] }
  ];
  assert.deepEqual(buildGroupHierarchy(legacy, components).children.get("parent"), ["first", "second"]);
});
