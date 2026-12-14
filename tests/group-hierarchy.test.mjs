import assert from "node:assert/strict";
import { buildCanvasStructure, moveCanvasNode, moveCanvasNodes, reorderCanvasNodes } from "../scripts/core/canvas-structure.js";
import {
  buildGroupHierarchy,
  normalizeGroupSelection,
  getUniqueGroupDefinitions,
  getGroupDescendantComponentIds,
  getEffectiveGroupState,
  getEffectiveGroupFlags,
  getGroupTreeSnapshot,
  getGroupsForUngroup,
  moveComponentToGroup,
  reparentGroup,
  reparentGroups,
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

const selectionGroups = [
  { id: "selection-a", componentIds: ["sa", "sb"] },
  { id: "selection-b", componentIds: ["sc", "sd"] },
  { id: "selection-outer", componentIds: ["se"], parentGroupId: "" },
  { id: "selection-inner", componentIds: ["sf", "sg"], parentGroupId: "selection-outer" },
  { id: "selection-empty", componentIds: [] }
];
const selectionComponents = ["sa", "sb", "sc", "sd", "se", "sf", "sg", "loose"].map(id => ({ id }));
const completeSiblingSelection = normalizeGroupSelection(
  selectionGroups, selectionComponents, [], ["sa", "sb", "sc", "sd"]
);
assert.deepEqual(completeSiblingSelection.selectedGroups.map(group => group.id), ["selection-a", "selection-b"],
  "selecting all descendants of two independent groups must select both groups as structural nodes");
assert.deepEqual(completeSiblingSelection.directComponentIds, [],
  "components covered by inferred groups must not also be sent as direct component nodes");
const partialSelection = normalizeGroupSelection(
  selectionGroups, selectionComponents, [], ["sa", "sb", "sc"]
);
assert.deepEqual(partialSelection.selectedGroups.map(group => group.id), ["selection-a"],
  "a fully selected group is inferred while a partially selected sibling remains component-level");
assert.deepEqual(partialSelection.directComponentIds, ["sc"]);
const nestedCompleteSelection = normalizeGroupSelection(
  selectionGroups, selectionComponents, [], ["se", "sf", "sg"]
);
assert.deepEqual(nestedCompleteSelection.selectedGroups.map(group => group.id), ["selection-outer"],
  "when all descendants of an ancestor and its child are selected, only the outer group is emitted");
const explicitEmptySelection = normalizeGroupSelection(
  selectionGroups, selectionComponents, ["selection-empty"], ["loose"]
);
assert.deepEqual(explicitEmptySelection.selectedGroups.map(group => group.id), ["selection-empty"],
  "empty groups must remain selectable through explicit group selection");
assert.deepEqual(explicitEmptySelection.directComponentIds, ["loose"]);
const explicitlySelectedParent = normalizeGroupSelection(
  selectionGroups, selectionComponents, ["selection-outer", "selection-inner"], ["se", "sf", "sg"]
);
assert.deepEqual(explicitlySelectedParent.selectedGroups.map(group => group.id), ["selection-outer"],
  "explicit ancestor and descendant selections must collapse to the highest structural node");

const effectiveStateGroups = [
  { id: "state-root", componentIds: ["root-member"], locked: true },
  { id: "state-child", parentGroupId: "state-root", componentIds: [], hidden: true },
  { id: "state-grandchild", parentGroupId: "state-child", componentIds: ["deep-member"] },
  { id: "visible-root", componentIds: ["visible-member"] }
];
const effectiveStateHierarchy = buildGroupHierarchy(effectiveStateGroups, [
  { id: "root-member" }, { id: "deep-member" }, { id: "visible-member" }, { id: "loose-member" }
]);
assert.deepEqual(getEffectiveGroupState("deep-member", effectiveStateHierarchy),
  { hidden: true, locked: true, groupId: "state-grandchild" },
  "component state must inherit both hidden and locked flags through every nested ancestor");
assert.deepEqual(getEffectiveGroupState("root-member", effectiveStateHierarchy),
  { hidden: false, locked: true, groupId: "state-root" },
  "direct group members must inherit their owner's state");
assert.deepEqual(getEffectiveGroupState("visible-member", effectiveStateHierarchy),
  { hidden: false, locked: false, groupId: "visible-root" },
  "unrestricted groups must not inherit unrelated group states");
assert.deepEqual(getEffectiveGroupState("loose-member", effectiveStateHierarchy),
  { hidden: false, locked: false, groupId: "" },
  "loose components must remain unaffected by group states");
assert.deepEqual(getEffectiveGroupFlags("state-grandchild", effectiveStateHierarchy), {
  hidden: true,
  locked: true,
  ownHidden: false,
  ownLocked: false,
  inheritedHidden: true,
  inheritedLocked: true
}, "nested groups must expose effective and inherited state separately");
assert.deepEqual(getEffectiveGroupFlags("state-root", effectiveStateHierarchy), {
  hidden: false,
  locked: true,
  ownHidden: false,
  ownLocked: true,
  inheritedHidden: false,
  inheritedLocked: false
}, "root group state must distinguish its own lock from inherited state");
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


// Batch reparenting must preserve selected nested groups as a single subtree.
const batchGroups = [
  { id: "destination", componentIds: [] },
  { id: "source-parent", parentGroupId: "", componentIds: ["outer"] },
  { id: "source-child", parentGroupId: "source-parent", componentIds: ["inner"] },
  { id: "source-grandchild", parentGroupId: "source-child", componentIds: ["deep"] },
  { id: "source-sibling", parentGroupId: "", componentIds: ["sibling"] }
];
const batchComponents = [{ id: "outer" }, { id: "inner" }, { id: "deep" }, { id: "sibling" }];
const batchInputSnapshot = structuredClone(batchGroups);
const batchMove = reparentGroups(batchGroups, ["source-parent", "source-child", "source-grandchild"], "destination");
assert.equal(batchMove.ok, true);
assert.deepEqual(batchMove.movedGroupIds, ["source-parent"],
  "selecting a parent and its descendants must move only the highest selected group");
assert.equal(batchMove.groups.find(group => group.id === "source-parent").parentGroupId, "destination");
assert.equal(batchMove.groups.find(group => group.id === "source-child").parentGroupId, "source-parent");
assert.equal(batchMove.groups.find(group => group.id === "source-grandchild").parentGroupId, "source-child");
assert.deepEqual(batchGroups, batchInputSnapshot, "batch reparenting must not mutate its input");
assert.deepEqual(buildGroupHierarchy(batchMove.groups, batchComponents).descendants.get("source-parent"), ["outer", "inner", "deep"]);

const siblingMove = reparentGroups(batchGroups, ["source-parent", "source-sibling"], "destination");
assert.deepEqual(siblingMove.movedGroupIds, ["source-parent", "source-sibling"],
  "independent selected groups must be reparented together");
assert.equal(siblingMove.groups.find(group => group.id === "source-sibling").parentGroupId, "destination");
assert.equal(reparentGroups(batchGroups, ["source-parent"], "source-grandchild").reason, "invalid-parent",
  "a selected group cannot be moved into its own descendant");
assert.equal(reparentGroups(batchGroups, ["missing"], "destination").reason, "missing-group");
assert.equal(reparentGroups(batchGroups, ["source-parent"], "missing").reason, "invalid-parent");
assert.equal(reparentGroups(batchGroups, ["source-parent"], "").changed, false,
  "reparenting a root to the root must be recognized as a no-op");
assert.equal(reparentGroups([
  { id: "dup", componentIds: [] }, { id: "dup", componentIds: [] }
], ["dup"], "destination").reason, "duplicate-group-id");

console.log("NEXUS batch group reparenting: regressions passed.");


// Layer ordering follows the mixed hierarchy and is scoped to sibling contexts.
const layerGroups = [
  { id: "layer-group-a", parentGroupId: "", componentIds: ["layer-a1", "layer-a2"], childOrder: [
    { type: "component", id: "layer-a1" }, { type: "component", id: "layer-a2" }
  ] },
  { id: "layer-group-b", parentGroupId: "", componentIds: ["layer-b1"], childOrder: [
    { type: "component", id: "layer-b1" }
  ] }
];
const layerComponents = [
  { id: "layer-a1", z: 1, stackOrder: 0 }, { id: "layer-a2", z: 2, stackOrder: 1 },
  { id: "layer-b1", z: 3, stackOrder: 2 }, { id: "layer-loose", z: 4, stackOrder: 3 }
];
const layerLayout = { rootOrder: [
  { type: "group", id: "layer-group-a" },
  { type: "group", id: "layer-group-b" },
  { type: "component", id: "layer-loose" }
] };
const reorderedInnerLayer = reorderCanvasNodes(
  layerGroups, layerComponents, layerLayout,
  [{ type: "component", id: "layer-a1" }], "front"
);
assert.equal(reorderedInnerLayer.ok, true);
assert.deepEqual(
  reorderedInnerLayer.groups.find(group => group.id === "layer-group-a").childOrder,
  [{ type: "component", id: "layer-a2" }, { type: "component", id: "layer-a1" }],
  "a component must reorder only among siblings in its owning group"
);
assert.deepEqual(reorderedInnerLayer.layout.rootOrder, layerLayout.rootOrder,
  "internal component ordering must not reorder root-level groups");
assert.equal(layerComponents[0].z, 1,
  "hierarchical reordering must not mutate legacy numeric stacking fields");

const reorderedRootLayer = reorderCanvasNodes(
  layerGroups, layerComponents, layerLayout,
  [{ type: "group", id: "layer-group-a" }], "front"
);
assert.deepEqual(
  reorderedRootLayer.layout.rootOrder,
  [
    { type: "group", id: "layer-group-b" },
    { type: "component", id: "layer-loose" },
    { type: "group", id: "layer-group-a" }
  ],
  "bringing a group forward must move its entire subtree as one root sibling"
);
assert.deepEqual(
  buildCanvasStructure(reorderedRootLayer.groups, layerComponents, reorderedRootLayer.layout).descendants.get("layer-group-a"),
  ["layer-a1", "layer-a2"],
  "moving a group must preserve its complete descendant structure"
);

const mixedParentLayer = reorderCanvasNodes(
  layerGroups, layerComponents, layerLayout,
  [
    { type: "component", id: "layer-a1" },
    { type: "component", id: "layer-b1" }
  ], "forward"
);
assert.equal(mixedParentLayer.ok, false);
assert.equal(mixedParentLayer.reason, "mixed-parent-selection",
  "a layer action must not compare siblings from different hierarchy contexts");

console.log("NEXUS hierarchical layer ordering: regressions passed.");


// Legacy layouts without explicit mixed order retain their old numeric stack.
const legacyOrderStructure = buildCanvasStructure(
  [
    { id: "legacy-root", componentIds: ["legacy-late"], z: undefined },
    { id: "legacy-child", parentGroupId: "legacy-root", componentIds: ["legacy-early"] }
  ],
  [
    { id: "legacy-early", z: 1, stackOrder: 0 },
    { id: "legacy-loose", z: 2, stackOrder: 1 },
    { id: "legacy-late", z: 4, stackOrder: 3 }
  ],
  {}
);
assert.deepEqual(
  legacyOrderStructure.roots,
  [
    { type: "group", id: "legacy-root" },
    { type: "component", id: "legacy-loose" }
  ],
  "a legacy group must be positioned using its earliest descendant rather than forced after or before all loose components"
);
assert.deepEqual(
  legacyOrderStructure.children.get("legacy-root"),
  [
    { type: "group", id: "legacy-child" },
    { type: "component", id: "legacy-late" }
  ],
  "legacy child groups and direct components must follow their prior numeric stack order"
);


// Drag-and-drop moves must update ownership and mixed sibling order atomically.
const moveGroups = [
  {
    id: "move-destination",
    componentIds: ["move-inside"],
    childOrder: [{ type: "component", id: "move-inside" }]
  },
  {
    id: "move-source",
    componentIds: ["move-nested"],
    childOrder: [{ type: "component", id: "move-nested" }]
  }
];
const moveComponents = [
  { id: "move-inside" },
  { id: "move-nested" },
  { id: "move-loose" }
];
const moveLayout = {
  rootOrder: [
    { type: "group", id: "move-destination" },
    { type: "group", id: "move-source" },
    { type: "component", id: "move-loose" }
  ]
};
const movedLooseIntoGroup = moveCanvasNode(
  moveGroups, moveComponents, moveLayout,
  { type: "component", id: "move-loose" }, "move-destination", 0
);
assert.equal(movedLooseIntoGroup.ok, true);
assert.deepEqual(
  movedLooseIntoGroup.groups.find(group => group.id === "move-destination").childOrder,
  [
    { type: "component", id: "move-loose" },
    { type: "component", id: "move-inside" }
  ],
  "dropping a loose component before the first child must persist its exact sibling position"
);
assert.deepEqual(
  movedLooseIntoGroup.layout.rootOrder,
  [
    { type: "group", id: "move-destination" },
    { type: "group", id: "move-source" }
  ],
  "moving a component into a group must remove it from the root order"
);
assert.deepEqual(
  moveGroups[0].componentIds,
  ["move-inside"],
  "a structural move must not mutate its source group records"
);

const movedGroupIntoGroup = moveCanvasNode(
  moveGroups, moveComponents, moveLayout,
  { type: "group", id: "move-source" }, "move-destination", 1
);
assert.equal(movedGroupIntoGroup.ok, true);
assert.equal(
  movedGroupIntoGroup.groups.find(group => group.id === "move-source").parentGroupId,
  "move-destination",
  "dropping a group inside another group must update structural ownership"
);
assert.deepEqual(
  movedGroupIntoGroup.groups.find(group => group.id === "move-destination").childOrder,
  [
    { type: "component", id: "move-inside" },
    { type: "group", id: "move-source" }
  ],
  "the destination group must persist the dropped group at the requested index"
);
assert.equal(
  moveCanvasNode(
    movedGroupIntoGroup.groups, moveComponents, movedGroupIntoGroup.layout,
    { type: "group", id: "move-destination" }, "move-source", 0
  ).reason,
  "cycle",
  "a group cannot be dropped inside its own descendant"
);


// Single-node drag moves preserve sibling ordering and reject ambiguous ownership.
const sameParentGroups = [{
  id: "same-parent",
  componentIds: ["same-a", "same-b", "same-c"],
  childOrder: [
    { type: "component", id: "same-a" },
    { type: "component", id: "same-b" },
    { type: "component", id: "same-c" }
  ]
}];
const sameParentComponents = [{ id: "same-a" }, { id: "same-b" }, { id: "same-c" }];
const sameParentMove = moveCanvasNode(
  sameParentGroups, sameParentComponents,
  { rootOrder: [{ type: "group", id: "same-parent" }] },
  { type: "component", id: "same-a" }, "same-parent", 2
);
assert.equal(sameParentMove.ok, true);
assert.deepEqual(
  sameParentMove.groups[0].childOrder,
  [
    { type: "component", id: "same-b" },
    { type: "component", id: "same-c" },
    { type: "component", id: "same-a" }
  ],
  "dragging a component within its current group must reorder it at the requested post-removal index"
);

const ambiguousOwnerGroups = [
  { id: "ambiguous-owner-a", componentIds: ["ambiguous-component"] },
  { id: "ambiguous-owner-b", componentIds: ["ambiguous-component"] }
];
const ambiguousOwnerComponents = [{ id: "ambiguous-component" }];
const ambiguousOwnerMove = moveCanvasNode(
  ambiguousOwnerGroups, ambiguousOwnerComponents, {},
  { type: "component", id: "ambiguous-component" }, "ambiguous-owner-b"
);
assert.equal(ambiguousOwnerMove.ok, false);
assert.equal(
  ambiguousOwnerMove.reason,
  "ambiguous-identities",
  "a drag transaction must refuse to mutate a component with duplicate group ownership"
);
assert.deepEqual(
  ambiguousOwnerGroups.map(group => group.componentIds),
  [["ambiguous-component"], ["ambiguous-component"]],
  "refusing an ambiguous move must leave the source records untouched"
);
assert.equal(
  moveCanvasNodes(
    ambiguousOwnerGroups, ambiguousOwnerComponents, {},
    [{ type: "component", id: "ambiguous-component" }], "ambiguous-owner-b"
  ).reason,
  "ambiguous-identities",
  "bulk moves must reject duplicate component ownership"
);
assert.equal(
  reorderCanvasNodes(
    ambiguousOwnerGroups, ambiguousOwnerComponents, {},
    [{ type: "component", id: "ambiguous-component" }], "front"
  ).reason,
  "ambiguous-identities",
  "layer reordering must reject duplicate component ownership"
);


const missingLegacyOrderStructure = buildCanvasStructure(
  [{ id: "legacy-default-group", componentIds: ["legacy-default-component"] }],
  [
    { id: "legacy-default-component" },
    { id: "legacy-positive-component", z: 1, stackOrder: 1 }
  ],
  {}
);
assert.deepEqual(
  missingLegacyOrderStructure.roots,
  [
    { type: "group", id: "legacy-default-group" },
    { type: "component", id: "legacy-positive-component" }
  ],
  "legacy components without z/stackOrder must retain the previous zero defaults when deriving group order"
);
