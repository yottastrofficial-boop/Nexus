import assert from "node:assert/strict";
import {
  buildGroupHierarchy,
  getUniqueGroupDefinitions,
  getGroupDescendantComponentIds,
  getGroupTreeSnapshot,
  getGroupsForUngroup,
  moveComponentToGroup,
  reparentGroup,
  validateGroupParent
} from "../scripts/core/group-hierarchy.js";

const groups = [
  { id: "root", name: "Raiz", componentIds: ["a", "a", "missing"] },
  { id: "child", name: "Filho", parentGroupId: "root", componentIds: ["b", "a"] },
  { id: "orphan", name: "Órfão", parentGroupId: "missing-group", componentIds: [] }
];
const components = [
  { id: "a", type: "resource", definition: { internal: true }, settings: { label: "PV" } },
  { id: "b", type: "attribute", settings: { label: "FOR" } },
  { id: "c", type: "text" }
];

const hierarchy = buildGroupHierarchy(groups, components);
assert.deepEqual(hierarchy.roots, ["root", "orphan"]);
assert.equal(hierarchy.parentById.get("orphan"), "", "missing parents must be normalized to roots");
assert.deepEqual(hierarchy.directComponents.get("root"), ["a"]);
assert.deepEqual(hierarchy.directComponents.get("child"), ["b"]);
assert.equal(hierarchy.componentOwner.get("a"), "root", "the first valid group keeps ownership of a duplicated component");
assert.deepEqual(getGroupDescendantComponentIds("root", hierarchy), ["a", "b"]);
assert.deepEqual(getGroupDescendantComponentIds("unknown", hierarchy), []);
assert.deepEqual(
  hierarchy.rows.map(row => [row.id, row.kind, row.depth]),
  [
    ["root", "group", 0],
    ["a", "component", 1],
    ["child", "group", 1],
    ["b", "component", 2],
    ["orphan", "group", 0],
    ["c", "component", 0]
  ]
);

const duplicateGroups = [
  { id: "duplicate", name: "Primeira definição", componentIds: ["first"] },
  { id: "child-of-duplicate", name: "Filho", parentGroupId: "duplicate", componentIds: ["second"] },
  { id: "duplicate", name: "Definição repetida", parentGroupId: "child-of-duplicate", componentIds: ["third"] }
];
const uniqueGroupDefinitions = getUniqueGroupDefinitions(duplicateGroups);
assert.deepEqual(uniqueGroupDefinitions.map(group => group.name),
  ["Primeira definição", "Filho"],
  "layout normalization must retain the first valid definition of each group ID");
const duplicateHierarchy = buildGroupHierarchy(duplicateGroups, [
  { id: "first" }, { id: "second" }, { id: "third" }
]);
assert.equal(duplicateHierarchy.groupById.get("duplicate").name, "Primeira definição");
assert.deepEqual(duplicateHierarchy.roots, ["duplicate"]);
assert.equal(duplicateHierarchy.parentById.get("duplicate"), "");
assert.equal(duplicateHierarchy.parentById.get("child-of-duplicate"), "duplicate");
assert.deepEqual(duplicateHierarchy.directComponents.get("duplicate"), ["first"]);
assert.deepEqual(duplicateHierarchy.directComponents.get("child-of-duplicate"), ["second"]);
assert.deepEqual(duplicateHierarchy.rows.map(row => row.id),
  ["duplicate", "first", "child-of-duplicate", "second", "third"],
  "duplicate definitions must not create duplicate hierarchy nodes or steal children; components from the discarded duplicate remain loose");
assert.equal(duplicateHierarchy.componentOwner.has("third"), false,
  "components referenced only by a discarded duplicate group definition must remain available as loose components");
assert.equal(reparentGroup(duplicateGroups, "child-of-duplicate", "duplicate").reason, "duplicate-group-id",
  "structural writes must reject ambiguous duplicate group IDs instead of modifying every matching record");
assert.equal(moveComponentToGroup(duplicateGroups, "first", "child-of-duplicate").reason, "duplicate-group-id",
  "component ownership writes must reject ambiguous group collections");
assert.equal(validateGroupParent(duplicateGroups, "child-of-duplicate", "duplicate"), true,
  "parent validation must use the same first-definition rule");

const cyclicGroups = [
  { id: "a", parentGroupId: "b", componentIds: [] },
  { id: "b", parentGroupId: "a", componentIds: [] },
  { id: "c", parentGroupId: "b", componentIds: [] }
];
const repaired = buildGroupHierarchy(cyclicGroups, []);
assert.deepEqual(repaired.roots, ["a"], "a corrupt cycle must be broken deterministically");
assert.equal(repaired.parentById.get("a"), "");
assert.equal(repaired.parentById.get("b"), "a");
assert.equal(repaired.depthById.get("c"), 2);
assert.equal(validateGroupParent(cyclicGroups, "b", "c"), false, "a descendant cannot become its ancestor");
assert.equal(validateGroupParent(cyclicGroups, "b", "a"), false, "a corrupt ancestor cycle must not be accepted as a new parent");
assert.equal(
  validateGroupParent([
    { id: "root", parentGroupId: "" },
    { id: "child", parentGroupId: "root" },
    { id: "sibling", parentGroupId: "root" }
  ], "child", "root"),
  true,
  "moving a group beneath its valid existing ancestor remains valid"
);
assert.equal(validateGroupParent(cyclicGroups, "b", "missing"), false);
assert.equal(validateGroupParent(cyclicGroups, "b", "b"), false);

const nestedUngroupGroups = [
  { id: "parent", componentIds: ["outer-component"] },
  { id: "child", parentGroupId: "parent", componentIds: ["inner-component"] },
  { id: "grandchild", parentGroupId: "child", componentIds: ["deep-component"] }
];
const nestedUngroupHierarchy = buildGroupHierarchy(nestedUngroupGroups, [
  { id: "outer-component" }, { id: "inner-component" }, { id: "deep-component" }
]);
assert.deepEqual(
  getGroupsForUngroup(nestedUngroupGroups, ["outer-component", "inner-component", "deep-component"], "parent", nestedUngroupHierarchy).map(group => group.id),
  ["parent"],
  "explicitly ungrouping a parent must preserve its nested groups"
);
assert.deepEqual(
  getGroupsForUngroup(nestedUngroupGroups, ["outer-component", "inner-component", "deep-component"], "child", nestedUngroupHierarchy).map(group => group.id),
  ["child"],
  "explicitly ungrouping a child must not remove its parent or grandchild"
);
assert.deepEqual(
  getGroupsForUngroup(nestedUngroupGroups, ["outer-component", "inner-component", "deep-component"], "", nestedUngroupHierarchy).map(group => group.id),
  ["parent", "child", "grandchild"],
  "component-only selection keeps the existing behavior for fully selected nested compositions"
);
assert.deepEqual(
  getGroupsForUngroup(nestedUngroupGroups, ["outer-component", "inner-component", "deep-component"]).map(group => group.id),
  ["parent", "child", "grandchild"],
  "the helper must derive a usable hierarchy when called without a prebuilt tree"
);
assert.deepEqual(
  getGroupsForUngroup(nestedUngroupGroups, [], "missing", nestedUngroupHierarchy),
  [],
  "a stale explicit group selection must not fall back to flattening descendants"
);

const snapshotGroups = [
  { id: "snapshot-root", name: "Composição", parentGroupId: "", componentIds: ["snapshot-component"], kind: "container", customMetadata: { keep: true } },
  { id: "snapshot-child", name: "Subgrupo", parentGroupId: "snapshot-root", componentIds: [] }
];
const snapshotComponents = [
  { id: "snapshot-component", type: "resource", definition: { private: true }, settings: { label: "PV" } }
];
const snapshot = getGroupTreeSnapshot("snapshot-root", snapshotGroups, snapshotComponents);
assert.equal(snapshot.name, "Composição");
assert.deepEqual(snapshot.customMetadata, { keep: true });
assert.equal("id" in snapshot, false);
assert.equal("parentGroupId" in snapshot, false);
assert.equal("x" in snapshot, false);
assert.equal(snapshot.componentIds[0].sourceId, "snapshot-component");
assert.equal("id" in snapshot.componentIds[0], false);
assert.equal("definition" in snapshot.componentIds[0], false);
assert.deepEqual(snapshot.groups.map(group => group.name), ["Subgrupo"]);
assert.equal(getGroupTreeSnapshot("missing", snapshotGroups, snapshotComponents), null);
assert.equal(snapshotComponents[0].id, "snapshot-component", "snapshot creation must not mutate source components");

console.log("NEXUS group-hierarchy: testes aprovados.");
