import test from "node:test";
import assert from "node:assert/strict";
import {
  createGroupFromSelection,
  createGroupSelectionSnapshot,
  remapGroupSelectionSnapshot,
  getTopLevelSelectedGroups
} from "../scripts/core/group-operations.js";
import { buildGroupHierarchy } from "../scripts/core/group-hierarchy.js";

const components = [
  { id: "a", x: 10, y: 20, w: 100, h: 50, z: 2 },
  { id: "b", x: 140, y: 20, w: 100, h: 50, z: 1 },
  { id: "c", x: 270, y: 20, w: 100, h: 50, z: 0 },
  { id: "d", x: 400, y: 20, w: 100, h: 50, z: 0 }
];

test("creates a root group from two independent components without mutating the source", () => {
  const result = createGroupFromSelection({
    groups: [], components, selectedIds: ["a", "b"], groupId: "g1"
  });
  assert.equal(result.ok, true);
  assert.equal(result.group.parentGroupId, "");
  assert.deepEqual(result.group.componentIds, ["a", "b"]);
  assert.deepEqual(result.selectedIds, ["a", "b"]);
  assert.deepEqual(result.group, {
    id: "g1", name: "Grupo 1", parentGroupId: "", componentIds: ["a", "b"],
    kind: "container", layoutMode: "free", z: 1, x: 10, y: 20, w: 230, h: 50
  });
  assert.deepEqual(result.groups[0].componentIds, ["a", "b"]);
});

test("groups a subset of a parent without losing the remaining direct members", () => {
  const groups = [{ id: "parent", name: "Pai", parentGroupId: "", componentIds: ["a", "b", "c"] }];
  const result = createGroupFromSelection({
    groups, components, selectedIds: ["a", "b"], groupId: "child"
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.groups.find(group => group.id === "parent").componentIds, ["c"]);
  const child = result.groups.find(group => group.id === "child");
  assert.equal(child.parentGroupId, "parent");
  assert.deepEqual(child.componentIds, ["a", "b"]);
  const hierarchy = buildGroupHierarchy(result.groups, components);
  assert.deepEqual(hierarchy.descendants.get("parent"), ["c", "a", "b"]);
});

test("mixing a nested group and a root component creates a root wrapper", () => {
  const groups = [
    { id: "parent", parentGroupId: "", componentIds: ["a", "b"] },
    { id: "child", parentGroupId: "parent", componentIds: ["c"] }
  ];
  const result = createGroupFromSelection({
    groups, components, selectedIds: ["c", "d"], groupId: "wrapper"
  });
  assert.equal(result.ok, true);
  assert.equal(result.group.parentGroupId, "");
  assert.equal(result.groups.find(group => group.id === "parent").parentGroupId, "");
  assert.equal(result.groups.find(group => group.id === "child").parentGroupId, "wrapper");
  assert.deepEqual(result.group.componentIds, ["d"]);
});

test("does not create a redundant wrapper around an already complete group", () => {
  const groups = [{ id: "existing", parentGroupId: "", componentIds: ["a", "b"] }];
  const result = createGroupFromSelection({
    groups, components, selectedIds: ["a", "b"], groupId: "duplicate"
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "already-grouped");
  assert.equal(groups.length, 1);
});

test("selects only the top-level selected group for one-level ungrouping", () => {
  const groups = [
    { id: "outer", parentGroupId: "", componentIds: ["c"] },
    { id: "inner", parentGroupId: "outer", componentIds: ["a", "b"] }
  ];
  const hierarchy = buildGroupHierarchy(groups, components);
  assert.deepEqual(getTopLevelSelectedGroups(groups, hierarchy, new Set(["a", "b", "c"])).map(group => group.id), ["outer"]);
  assert.deepEqual(getTopLevelSelectedGroups(groups, hierarchy, new Set(["a", "b"])).map(group => group.id), ["inner"]);
});

test("clipboard snapshots preserve nested group ownership and remap every reference", () => {
  const groups = [
    { id: "outer", parentGroupId: "", componentIds: ["c"] },
    { id: "inner", parentGroupId: "outer", componentIds: ["a", "b"] }
  ];
  const snapshot = createGroupSelectionSnapshot({ groups, components, selectedIds: ["a", "b", "c"] });
  assert.deepEqual(snapshot.rootGroupIds, ["outer"]);
  assert.equal(snapshot.groups.length, 2);
  assert.equal(snapshot.groups.find(group => group.id === "inner").parentGroupId, "outer");
  assert.deepEqual(snapshot.groups.find(group => group.id === "outer").componentIds, ["c"]);

  let id = 0;
  const copies = remapGroupSelectionSnapshot(snapshot, {
    createId: () => String(++id),
    offset: 20, width: 800, height: 800, firstStackOrder: 7,
    nameSuffix: " (cópia)"
  });
  assert.equal(copies.components.length, 3);
  assert.equal(copies.groups.length, 2);
  const outerCopyId = copies.groupIdMap.get("outer");
  const innerCopyId = copies.groupIdMap.get("inner");
  assert.equal(copies.groups.find(group => group.id === innerCopyId).parentGroupId, outerCopyId);
  assert.deepEqual(copies.groups.find(group => group.id === outerCopyId).componentIds, [copies.componentIdMap.get("c")]);
  assert.deepEqual(copies.groups.find(group => group.id === innerCopyId).componentIds, [copies.componentIdMap.get("a"), copies.componentIdMap.get("b")]);
  assert.deepEqual(copies.rootGroupIds, [outerCopyId]);
  assert.equal(copies.groups.find(group => group.id === outerCopyId).name, "Grupo (cópia)");
  assert.equal(copies.components[0].stackOrder, 7);
  assert.equal(copies.components[0].x, 30);
});

test("copying a complete nested child group detaches it from its unselected parent", () => {
  const groups = [
    { id: "outer", parentGroupId: "", componentIds: ["c"] },
    { id: "inner", parentGroupId: "outer", componentIds: ["a", "b"] }
  ];
  const snapshot = createGroupSelectionSnapshot({ groups, components, selectedIds: ["a", "b"] });
  assert.deepEqual(snapshot.rootGroupIds, ["inner"]);
  assert.equal(snapshot.groups.length, 1);
  assert.equal(snapshot.groups[0].parentGroupId, "");
});


test("duplicating a manual group offsets its independent frame with the copied members", () => {
  const groups = [{
    id: "manual",
    name: "Grupo manual",
    parentGroupId: "",
    componentIds: ["a", "b"],
    boundsMode: "manual",
    x: 5, y: 10, w: 360, h: 180,
    layoutOrigin: { x: 8, y: 14 }
  }];
  const snapshot = createGroupSelectionSnapshot({ groups, components, selectedIds: ["a", "b"] });
  let id = 0;
  const copies = remapGroupSelectionSnapshot(snapshot, {
    createId: () => String(++id),
    offset: 20, width: 800, height: 800, firstStackOrder: 4
  });
  const copied = copies.groups[0];
  assert.equal(copied.boundsMode, "manual");
  assert.deepEqual({ x: copied.x, y: copied.y, w: copied.w, h: copied.h },{ x: 25, y: 30, w: 360, h: 180 });
  assert.deepEqual(copied.layoutOrigin,{x:28,y:34});
  assert.equal(copies.components[0].x, 30);
  assert.equal(copies.components[0].y, 40);
});


test("composition snapshots preserve complete internal links and remap their endpoints", () => {
  const links = [
    { id: "link-ab", name: "Vínculo AB", type: "data", sourcePath: "system.test", members: ["a", "b"] },
    { id: "link-acd", name: "Vínculo ACD", type: "data", sourcePath: "system.other", members: ["a", "c", "d"] }
  ];
  const snapshot = createGroupSelectionSnapshot({
    groups: [], components, links, selectedIds: ["a", "b"]
  });
  assert.deepEqual(snapshot.links.map(link => link.id), ["link-ab"],
    "Only links whose complete membership is included should enter the snapshot.");

  let id = 0;
  const copies = remapGroupSelectionSnapshot(snapshot, {
    createId: () => String(++id), offset: 20, width: 800, height: 800
  });
  assert.equal(copies.links.length, 1);
  assert.notEqual(copies.links[0].id, "link-ab");
  assert.deepEqual(copies.links[0].members, [
    copies.componentIdMap.get("a"), copies.componentIdMap.get("b")
  ]);
  assert.ok(copies.links[0].members.every(memberId =>
    copies.components.some(component => component.id === memberId)
  ));
});
