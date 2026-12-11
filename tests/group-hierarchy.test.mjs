import assert from "node:assert/strict";
import {
  buildGroupHierarchy,
  getGroupRootIds,
  resolveGroupContextMenuSelection,
  getExplicitlySelectedGroups,
  getGroupsSelectedForUngroup,
  getGroupDescendantComponentIds,
  getGroupInspectionComponentIds,
  getGroupsFullyContainedInSelection,
  pruneEmptyGroups,
  getGroupTreeSnapshot,
  validateGroupParent,
  resolveStructuralSelection,
  normalizeGroupHierarchyData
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
  getGroupInspectionComponentIds("b", hierarchy),
  ["b"],
  "inspecting a card in a nested group exposes only its direct group members, not ancestor or descendant group cards"
);
assert.deepEqual(
  getGroupInspectionComponentIds("a", hierarchy),
  ["a"],
  "inspecting a root group's card does not expose cards belonging to its child groups"
);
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

// A malformed runtime snapshot must be deterministic even before persisted-data repair.
const duplicateRuntimeGroups = [
  { id: "duplicate-runtime", componentIds: ["first-card"] },
  { id: "duplicate-runtime", parentGroupId: "missing", componentIds: ["second-card"] },
  { id: "child-of-duplicate", parentGroupId: "duplicate-runtime", componentIds: ["child-card"] }
];
const duplicateRuntimeComponents = [
  { id: "first-card" }, { id: "second-card" }, { id: "child-card" }
];
const duplicateRuntimeHierarchy = buildGroupHierarchy(duplicateRuntimeGroups, duplicateRuntimeComponents);
assert.equal(
  duplicateRuntimeHierarchy.groupById.get("duplicate-runtime"),
  duplicateRuntimeGroups[0],
  "the first duplicate ID must remain canonical; a later record must not replace it"
);
assert.deepEqual(duplicateRuntimeHierarchy.roots, ["duplicate-runtime"]);
assert.deepEqual(duplicateRuntimeHierarchy.directComponents.get("duplicate-runtime"), ["first-card"]);
assert.equal(duplicateRuntimeHierarchy.componentOwner.has("second-card"), false);
assert.equal(
  duplicateRuntimeHierarchy.parentById.get("child-of-duplicate"),
  "duplicate-runtime",
  "existing children must continue to resolve to the first occurrence"
);
assert.equal(
  validateGroupParent(duplicateRuntimeGroups, "child-of-duplicate", "duplicate-runtime"),
  true,
  "parent validation must use the same first-occurrence identity rule"
);

const copiedGroupsOutOfOrder = [
  { id: "copied-child", parentGroupId: "copied-root" },
  { id: "copied-grandchild", parentGroupId: "copied-child" },
  { id: "copied-root", parentGroupId: "" },
  { id: "second-root", parentGroupId: "" }
];
assert.deepEqual(
  getGroupRootIds(copiedGroupsOutOfOrder),
  ["copied-root", "second-root"],
  "composition selection must resolve roots from parent relationships, not array position"
);

const inheritedState = buildGroupHierarchy(
  [
    { id: "outer", hidden: true, locked: true },
    { id: "inner", parentGroupId: "outer", componentIds: ["nested-card"] }
  ],
  [{ id: "nested-card" }]
);
assert.equal(inheritedState.effectiveHiddenById.get("inner"), true, "hidden state must cascade to nested groups");
assert.equal(inheritedState.effectiveLockedById.get("inner"), true, "locked state must cascade to nested groups");
assert.equal(inheritedState.componentHiddenByGroup.get("nested-card"), true, "hidden state must reach descendant components");
assert.equal(inheritedState.componentLockedByGroup.get("nested-card"), true, "locked state must reach descendant components");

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
assert.equal(validateGroupParent(cyclicGroups, "missing", "a"), false, "unknown groups cannot be reparented");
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

const structuralGroups = [
  { id: "outer", componentIds: ["a"] },
  { id: "inner", parentGroupId: "outer", componentIds: ["b"] },
  { id: "other", componentIds: ["c"] }
];
const structuralComponents = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "loose" }];
assert.deepEqual(
  resolveStructuralSelection(structuralGroups, structuralComponents, ["a", "b", "c", "loose"], ["outer", "inner", "other"]),
  {
    groupIds: ["outer", "other"],
    componentIds: ["loose"],
    ids: ["outer", "other", "loose"],
    coveredComponentIds: ["a", "b", "c"]
  },
  "a selected parent absorbs selected descendants, while standalone components remain independent"
);
assert.deepEqual(
  resolveStructuralSelection(structuralGroups, structuralComponents, ["b", "loose"], ["inner"]),
  {
    groupIds: ["inner"],
    componentIds: ["loose"],
    ids: ["inner", "loose"],
    coveredComponentIds: ["b"]
  },
  "a selected child remains an independent structural unit when its parent is not selected"
);

const repairedPersisted = normalizeGroupHierarchyData([
  { id: "duplicate", parentGroupId: "cycle-b", componentIds: ["a"] },
  { id: "duplicate", parentGroupId: "missing", componentIds: ["b"] },
  { id: "cycle-b", parentGroupId: "duplicate", componentIds: ["c"] }
], [{ id: "a" }, { id: "b" }, { id: "c" }]);
assert.deepEqual(repairedPersisted.groups.map(group => group.id), ["duplicate", "duplicate~2", "cycle-b"]);
assert.equal(repairedPersisted.groups[1].parentGroupId, "",
  "invalid persisted parents must be repaired instead of remaining corrupt");
assert.equal(repairedPersisted.groups[0].parentGroupId, "",
  "persisted cycles must be repaired in the source group data");
assert.ok(repairedPersisted.diagnostics.some(item => item.type === "duplicate-id"));
assert.ok(repairedPersisted.diagnostics.some(item => item.type === "invalid-parent"));
assert.ok(repairedPersisted.diagnostics.some(item => item.type === "cycle-repaired"));
assert.deepEqual(
  normalizeGroupHierarchyData(repairedPersisted.groups, [{ id: "a" }, { id: "b" }, { id: "c" }]).groups,
  repairedPersisted.groups,
  "hierarchy repair must be idempotent"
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


// Selection snapshots retain complete nested groups, including groups with
// one direct component and parent groups whose contents live in child groups.
const selectionGroups = [
  { id: "selection-root", name: "Raiz", componentIds: ["selection-a"] },
  { id: "selection-child", name: "Filho", parentGroupId: "selection-root", componentIds: ["selection-b"] },
  { id: "selection-nested", name: "Neto", parentGroupId: "selection-child", componentIds: ["selection-c"] },
  { id: "selection-sibling", name: "Irmão", parentGroupId: "selection-root", componentIds: ["selection-d"] }
];
const selectionComponents = ["a", "b", "c", "d"].map(id => ({ id: `selection-${id}` }));
const completeSelection = getGroupsFullyContainedInSelection(
  selectionGroups,
  selectionComponents,
  ["selection-a", "selection-b", "selection-c", "selection-d"]
);
assert.deepEqual(
  completeSelection.map(group => group.id),
  ["selection-root", "selection-child", "selection-nested", "selection-sibling"],
  "complete selection must preserve the entire nested group tree"
);
assert.deepEqual(
  getGroupsFullyContainedInSelection(selectionGroups, selectionComponents, ["selection-b", "selection-c"])
    .map(group => group.id),
  ["selection-child", "selection-nested"],
  "a complete nested branch can be copied without its partially selected ancestor"
);
const oneAndNestedGroups = [
  { id: "single-component", componentIds: ["selection-a"] },
  { id: "nested-parent", componentIds: [] },
  { id: "nested-child", parentGroupId: "nested-parent", componentIds: ["selection-b"] }
];
assert.deepEqual(
  getGroupsFullyContainedInSelection(oneAndNestedGroups, selectionComponents, ["selection-a", "selection-b"])
    .map(group => group.id),
  ["single-component", "nested-parent", "nested-child"],
  "one-component groups and parents with child-group contents remain eligible"
);
assert.equal(
  getGroupsFullyContainedInSelection(selectionGroups, selectionComponents, ["selection-a", "selection-c"])
    .some(group => group.id === "selection-root"),
  false,
  "a group with an unselected descendant must not be copied as a complete composition"
);

// Selecting components individually must not implicitly select their parent group.
const selectedAllComponents = ["selection-a", "selection-b", "selection-c", "selection-d"];
const selectionHierarchy = buildGroupHierarchy(selectionGroups, selectionComponents);
assert.deepEqual(
  getExplicitlySelectedGroups(selectionGroups, selectionHierarchy, selectedAllComponents, [])
    .map(group => group.id),
  [],
  "selecting all descendants individually must still allow creating a nested group"
);
assert.deepEqual(
  getExplicitlySelectedGroups(selectionGroups, selectionHierarchy, selectedAllComponents, ["selection-root"])
    .map(group => group.id),
  ["selection-root"],
  "an explicitly selected group remains available as one child of a new parent group"
);
assert.deepEqual(
  getExplicitlySelectedGroups(selectionGroups, selectionHierarchy, ["selection-b", "selection-c"], ["selection-child"])
    .map(group => group.id),
  ["selection-child"],
  "an explicitly selected nested group is preserved without promoting its ancestors"
);


// Pruning after deletion keeps one-component groups and nested containers,
// and removes only groups whose complete subtree became empty.
const afterDeleteGroups = [
  { id: "keep-single", componentIds: ["remaining-a"] },
  { id: "keep-parent", componentIds: [], parentGroupId: "" },
  { id: "keep-child", componentIds: ["remaining-b"], parentGroupId: "keep-parent" },
  { id: "remove-empty", componentIds: ["deleted-a"] },
  { id: "remove-empty-parent", componentIds: [], parentGroupId: "remove-empty" }
];
const prunedGroups = pruneEmptyGroups(afterDeleteGroups, [
  { id: "remaining-a" },
  { id: "remaining-b" }
]);
assert.deepEqual(
  prunedGroups.map(group => group.id),
  ["keep-single", "keep-parent", "keep-child"],
  "pruning must preserve valid single-member and nested groups while removing empty branches"
);


// Ungrouping removes the explicitly selected level, or only the outermost
// fully selected composition when the selection came from individual cards.
const ungroupGroups = [
  { id: "ungroup-root", parentGroupId: "", componentIds: ["ungroup-a"] },
  { id: "ungroup-child", parentGroupId: "ungroup-root", componentIds: ["ungroup-b"] },
  { id: "ungroup-sibling", parentGroupId: "ungroup-root", componentIds: ["ungroup-c"] }
];
const ungroupComponents = ["ungroup-a", "ungroup-b", "ungroup-c"].map(id => ({ id }));
assert.deepEqual(
  getGroupsSelectedForUngroup(ungroupGroups, ungroupComponents, ["ungroup-a", "ungroup-b", "ungroup-c"])
    .map(group => group.id),
  ["ungroup-root"],
  "ungrouping a fully selected composition must preserve its nested groups"
);
assert.deepEqual(
  getGroupsSelectedForUngroup(ungroupGroups, ungroupComponents, ["ungroup-b"], ["ungroup-child"])
    .map(group => group.id),
  ["ungroup-child"],
  "an explicitly selected nested group must be ungrouped without removing its parent"
);
assert.deepEqual(
  getGroupsSelectedForUngroup(ungroupGroups, ungroupComponents, ["ungroup-a", "ungroup-b", "ungroup-c"], ["ungroup-child"])
    .map(group => group.id),
  ["ungroup-child"],
  "explicit group selection must take precedence over complete ancestor compositions"
);
assert.deepEqual(
  getGroupsSelectedForUngroup(ungroupGroups, ungroupComponents, ["ungroup-b", "ungroup-c"])
    .map(group => group.id),
  ["ungroup-child", "ungroup-sibling"],
  "a partial parent selection must ungroup only the complete child groups"
);
assert.deepEqual(
  getGroupsSelectedForUngroup(ungroupGroups, ungroupComponents, ["ungroup-b"])
    .map(group => group.id),
  ["ungroup-child"],
  "a complete nested group may be ungrouped without selecting its parent composition"
);
assert.deepEqual(
  getGroupsSelectedForUngroup(ungroupGroups, ungroupComponents, [])
    .map(group => group.id),
  [],
  "an empty selection must not resolve any group for ungrouping"
);


// Selecting two complete sibling groups must expose both as independent
// children for a new parent composition, without double-counting their cards.
const siblingSelectionGroups = [
  { id: "sibling-parent", parentGroupId: "", componentIds: [] },
  { id: "sibling-a", parentGroupId: "sibling-parent", componentIds: ["sibling-card-a"] },
  { id: "sibling-b", parentGroupId: "sibling-parent", componentIds: ["sibling-card-b"] }
];
const siblingSelectionComponents = [
  { id: "sibling-card-a" },
  { id: "sibling-card-b" }
];
const siblingSelectionHierarchy = buildGroupHierarchy(siblingSelectionGroups, siblingSelectionComponents);
assert.deepEqual(
  getExplicitlySelectedGroups(
    siblingSelectionGroups,
    siblingSelectionHierarchy,
    ["sibling-card-a", "sibling-card-b"],
    ["sibling-a", "sibling-b"]
  ).map(group => group.id),
  ["sibling-a", "sibling-b"],
  "two complete selected groups remain separate groupable children"
);
assert.deepEqual(
  getGroupsSelectedForUngroup(
    siblingSelectionGroups,
    siblingSelectionComponents,
    ["sibling-card-a", "sibling-card-b"],
    ["sibling-a", "sibling-b"]
  ).map(group => group.id),
  ["sibling-a", "sibling-b"],
  "ungrouping two selected sibling groups removes only those selected levels"
);


// Context-menu selection must preserve a multi-group composition when the
// pointer opens the menu on one of the groups already selected.
const contextGroups = [
  { id: "context-parent", componentIds: ["context-a"] },
  { id: "context-child", parentGroupId: "context-parent", componentIds: ["context-b"] },
  { id: "context-sibling", componentIds: ["context-c"] }
];
const contextComponents = ["context-a", "context-b", "context-c", "context-loose"].map(id => ({ id }));
const contextHierarchy = buildGroupHierarchy(contextGroups, contextComponents);
const preservedContextSelection = resolveGroupContextMenuSelection({
  groupId: "context-child",
  selectedComponentIds: ["context-a", "context-b", "context-c", "context-loose"],
  selectedGroupIds: ["context-parent", "context-child", "context-sibling"],
  selectedGroupId: null,
  hierarchy: contextHierarchy
});
assert.deepEqual(preservedContextSelection.componentIds,
  ["context-a", "context-b", "context-c", "context-loose"],
  "right-clicking an already selected group must preserve all selected components, including standalone components");
assert.deepEqual(preservedContextSelection.groupIds,
  ["context-parent", "context-child", "context-sibling"],
  "right-clicking an already selected group must preserve all complete explicitly selected groups");
assert.equal(preservedContextSelection.selectedGroupId, null,
  "a multi-group selection must not acquire an arbitrary singular group identity");

const replacedContextSelection = resolveGroupContextMenuSelection({
  groupId: "context-sibling",
  selectedComponentIds: ["context-a", "context-b", "context-loose"],
  selectedGroupIds: ["context-parent", "context-child"],
  selectedGroupId: null,
  hierarchy: contextHierarchy
});
assert.deepEqual(replacedContextSelection.componentIds, ["context-c"],
  "right-clicking a group outside the current selection must replace the previous component selection");
assert.deepEqual(replacedContextSelection.groupIds, ["context-sibling"],
  "right-clicking an unselected group must replace the previous group selection");
assert.equal(replacedContextSelection.selectedGroupId, "context-sibling");

const incompleteContextSelection = resolveGroupContextMenuSelection({
  groupId: "context-parent",
  selectedComponentIds: ["context-a", "context-b"],
  selectedGroupIds: ["context-parent", "context-child", "context-sibling"],
  selectedGroupId: null,
  hierarchy: contextHierarchy
});
assert.deepEqual(incompleteContextSelection.groupIds, ["context-parent", "context-child", "context-sibling"],
  "right-clicking an already selected group must preserve all valid explicit group identities");

const invalidContextTarget = resolveGroupContextMenuSelection({
  groupId: "missing",
  selectedComponentIds: ["context-loose"],
  selectedGroupIds: [],
  hierarchy: contextHierarchy
});
assert.deepEqual(invalidContextTarget.componentIds, ["context-loose"],
  "an invalid context target must not destroy the current selection");

assert.deepEqual(
  getExplicitlySelectedGroups(siblingSelectionGroups, siblingSelectionHierarchy, [], ["sibling-a", "sibling-b"])
    .map(group => group.id),
  ["sibling-a", "sibling-b"],
  "explicit group selection must remain valid even when visual component selection is temporarily empty"
);
assert.deepEqual(
  getGroupsSelectedForUngroup(siblingSelectionGroups, siblingSelectionComponents, [], ["sibling-a"])
    .map(group => group.id),
  ["sibling-a"],
  "an explicitly selected group can be ungrouped without relying on descendant component selection"
);
assert.deepEqual(
  resolveStructuralSelection(siblingSelectionGroups, siblingSelectionComponents, [], ["sibling-a", "sibling-b"]),
  {
    groupIds: ["sibling-a", "sibling-b"],
    componentIds: [],
    ids: ["sibling-a", "sibling-b"],
    coveredComponentIds: ["sibling-card-a", "sibling-card-b"]
  },
  "selected groups remain groupable as structural units without selected child-card IDs"
);

console.log("NEXUS group-hierarchy: seleção de menu contextual aprovada.");
