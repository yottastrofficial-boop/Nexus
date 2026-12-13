import assert from "node:assert/strict";
import { buildCanvasStructure, moveCanvasNode, groupCanvasNodes, moveCanvasNodes, ungroupCanvasNodes, serializeCanvasStructureOrder } from "../scripts/core/canvas-structure.js";

const groups = [
  { id: "stats", name: "Atributos", componentIds: ["str", "dex"], parentGroupId: "" },
  { id: "physical", name: "Físicos", parentGroupId: "stats", componentIds: ["str"] },
  { id: "mental", name: "Mentais", parentGroupId: "stats", componentIds: ["int"] },
  { id: "combat", name: "Combate", componentIds: ["def"], parentGroupId: "" },
  { id: "empty", name: "Grupo vazio", componentIds: [], parentGroupId: "" }
];
const components = [
  { id: "str" }, { id: "dex" }, { id: "int" }, { id: "def" }, { id: "loose" }
];

const structure = buildCanvasStructure(groups, components);
assert.deepEqual(
  structure.rows.map(row => [row.kind, row.id, row.depth]),
  [
    ["group", "stats", 0],
    ["component", "str", 1],
    ["component", "dex", 1],
    ["group", "physical", 1],
    ["group", "mental", 1],
    ["component", "int", 2],
    ["group", "combat", 0],
    ["component", "def", 1],
    ["group", "empty", 0],
    ["component", "loose", 0]
  ],
  "legacy layouts must retain a deterministic tree, including empty groups and loose components"
);
assert.deepEqual(structure.descendants.get("stats"), ["str", "dex", "int"]);
assert.deepEqual(structure.children.get("stats"), [
  { type: "component", id: "str" },
  { type: "component", id: "dex" },
  { type: "group", id: "physical" },
  { type: "group", id: "mental" }
]);

const orderedGroups = [
  {
    id: "root",
    parentGroupId: "",
    componentIds: ["a", "b"],
    childOrder: [
      { type: "group", id: "nested" },
      { type: "component", id: "b" },
      { type: "component", id: "a" }
    ]
  },
  { id: "nested", parentGroupId: "root", componentIds: ["c"] },
  { id: "sibling", parentGroupId: "", componentIds: [] }
];
const orderedComponents = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "loose" }];
const ordered = buildCanvasStructure(orderedGroups, orderedComponents, {
  rootOrder: [
    { type: "component", id: "loose" },
    { type: "group", id: "sibling" },
    { type: "group", id: "root" }
  ]
});
assert.deepEqual(
  ordered.rows.map(row => row.id),
  ["loose", "sibling", "root", "nested", "c", "b", "a"],
  "mixed child order and root order must interleave groups and components deterministically"
);
assert.deepEqual(ordered.descendants.get("root"), ["c", "b", "a"]);
assert.deepEqual(serializeCanvasStructureOrder(ordered).rootOrder, [
  { type: "component", id: "loose" },
  { type: "group", id: "sibling" },
  { type: "group", id: "root" }
]);
assert.deepEqual(serializeCanvasStructureOrder(ordered).groupChildOrders.get("root"), [
  { type: "group", id: "nested" },
  { type: "component", id: "b" },
  { type: "component", id: "a" }
]);

const diagnostics = buildCanvasStructure(
  [
    { id: "dup", componentIds: ["x"] },
    { id: "dup", componentIds: ["y"] },
    { id: "bad-parent", parentGroupId: "missing", componentIds: [] },
    { id: "cycle-a", parentGroupId: "cycle-b", componentIds: [] },
    { id: "cycle-b", parentGroupId: "cycle-a", componentIds: [] },
    { id: "owner-a", componentIds: ["x"] },
    { id: "owner-b", componentIds: ["x"] }
  ],
  [{ id: "x" }, { id: "y" }]
);
assert.ok(diagnostics.diagnostics.some(item => item.code === "duplicate-group-id"));
assert.ok(diagnostics.diagnostics.some(item => item.code === "invalid-group-parent"));
assert.ok(diagnostics.diagnostics.some(item => item.code === "group-cycle"));
assert.ok(diagnostics.diagnostics.some(item => item.code === "duplicate-component-owner"));
assert.equal(diagnostics.componentOwner.get("x"), "dup", "first valid ownership remains deterministic");
assert.equal(diagnostics.groupById.get("dup").name, undefined);
assert.ok(diagnostics.rows.some(row => row.id === "y"), "unowned components must remain visible at the Canvas root");


const moveSourceGroups = [
  { id: "parent", parentGroupId: "", componentIds: ["one"] },
  { id: "child", parentGroupId: "parent", componentIds: ["two"] },
  { id: "destination", parentGroupId: "", componentIds: [] }
];
const moveSourceComponents = [{ id: "one" }, { id: "two" }, { id: "three" }];
const movedComponent = moveCanvasNode(
  moveSourceGroups,
  moveSourceComponents,
  {},
  { type: "component", id: "three" },
  "child",
  0
);
assert.equal(movedComponent.ok, true);
assert.deepEqual(
  movedComponent.groups.find(group => group.id === "child").componentIds,
  ["two", "three"],
  "moving a component into a group must update direct ownership"
);
assert.deepEqual(
  movedComponent.groups.find(group => group.id === "child").childOrder,
  [{ type: "component", id: "three" }, { type: "component", id: "two" }],
  "mixed child order must preserve the requested insertion position"
);
assert.deepEqual(movedComponent.layout.rootOrder, [
  { type: "group", id: "parent" },
  { type: "group", id: "destination" }
]);

const movedGroup = moveCanvasNode(
  moveSourceGroups,
  moveSourceComponents,
  {},
  { type: "group", id: "child" },
  "destination"
);
assert.equal(movedGroup.ok, true);
assert.equal(movedGroup.groups.find(group => group.id === "child").parentGroupId, "destination");
assert.deepEqual(movedGroup.structure.descendants.get("destination"), ["two"]);
assert.equal(moveCanvasNode(
  moveSourceGroups,
  moveSourceComponents,
  {},
  { type: "group", id: "parent" },
  "child"
).reason, "cycle", "a group cannot be moved into its own descendant");


const rootReordered = moveCanvasNode(
  orderedGroups,
  orderedComponents,
  {
    rootOrder: [
      { type: "component", id: "loose" },
      { type: "group", id: "sibling" },
      { type: "group", id: "root" }
    ]
  },
  { type: "group", id: "root" },
  "",
  0
);
assert.equal(rootReordered.ok, true);
assert.deepEqual(rootReordered.layout.rootOrder, [
  { type: "group", id: "root" },
  { type: "component", id: "loose" },
  { type: "group", id: "sibling" }
], "root-level groups and components must be reorderable as siblings");

const movedNestedToRoot = moveCanvasNode(
  orderedGroups,
  orderedComponents,
  {},
  { type: "group", id: "nested" },
  ""
);
assert.equal(movedNestedToRoot.ok, true);
assert.equal(movedNestedToRoot.groups.find(group => group.id === "nested").parentGroupId, "");
assert.deepEqual(movedNestedToRoot.layout.rootOrder.at(-1), { type: "group", id: "nested" });
assert.deepEqual(
  movedNestedToRoot.groups.find(group => group.id === "root").childOrder,
  [{ type: "component", id: "b" }, { type: "component", id: "a" }],
  "moving a nested group to the root must remove it from its former parent's child order"
);
assert.equal(orderedGroups[1].parentGroupId, "root",
  "structural move operations must not mutate their input records");

const groupSourceGroups = [
  { id: "parent-a", parentGroupId: "", componentIds: ["a"], childOrder: [{ type: "component", id: "a" }, { type: "group", id: "empty-a" }, { type: "group", id: "nested-a" }] },
  { id: "empty-a", parentGroupId: "parent-a", componentIds: [], childOrder: [] },
  { id: "nested-a", parentGroupId: "parent-a", componentIds: ["b"], childOrder: [] },
  { id: "parent-b", parentGroupId: "", componentIds: ["c"], childOrder: [{ type: "component", id: "c" }] }
];
const groupSourceComponents = [{ id: "a", z: 1 }, { id: "b", z: 2 }, { id: "c", z: 3 }, { id: "loose" }];
const groupedMixed = groupCanvasNodes(groupSourceGroups, groupSourceComponents, { rootOrder: [{ type: "group", id: "parent-a" }, { type: "group", id: "parent-b" }, { type: "component", id: "loose" }] }, [{ type: "group", id: "empty-a" }, { type: "component", id: "loose" }], { id: "new-group", name: "Novo grupo" });
assert.equal(groupedMixed.ok, true, "an empty selected group and a loose component must form a valid group");
assert.equal(groupedMixed.group.parentGroupId, "", "mixed source parents must place the new group at the Canvas root");
assert.equal(groupedMixed.groups.find(group => group.id === "empty-a").parentGroupId, "new-group");
assert.deepEqual(groupedMixed.group.childOrder, [{ type: "group", id: "empty-a" }, { type: "component", id: "loose" }]);
assert.deepEqual(groupedMixed.layout.rootOrder, [{ type: "group", id: "parent-a" }, { type: "group", id: "parent-b" }, { type: "group", id: "new-group" }], "root order must remove selected loose nodes and insert the new group");
assert.deepEqual(groupedMixed.groups.find(group => group.id === "parent-a").childOrder, [{ type: "component", id: "a" }, { type: "group", id: "nested-a" }], "old parents must not retain stale child-order references");
assert.deepEqual(groupedMixed.groups.find(group => group.id === "parent-b").childOrder, [{ type: "component", id: "c" }], "unaffected sibling order must be preserved");
assert.deepEqual(groupedMixed.selectedComponentIds, ["loose"]);
assert.equal(groupSourceGroups.find(group => group.id === "empty-a").parentGroupId, "parent-a", "grouping must not mutate source records");
const groupedSameParent = groupCanvasNodes(groupSourceGroups, groupSourceComponents, { rootOrder: [{ type: "group", id: "parent-a" }, { type: "group", id: "parent-b" }, { type: "component", id: "loose" }] }, [{ type: "component", id: "a" }, { type: "group", id: "empty-a" }], { id: "same-parent-group", name: "Mesmo pai" });
assert.equal(groupedSameParent.group.parentGroupId, "parent-a");
assert.deepEqual(groupedSameParent.groups.find(group => group.id === "parent-a").childOrder, [{ type: "group", id: "same-parent-group" }, { type: "group", id: "nested-a" }], "the new group must occupy the earliest selected sibling position");
assert.deepEqual(groupedSameParent.group.childOrder, [{ type: "component", id: "a" }, { type: "group", id: "empty-a" }]);
assert.equal(groupedSameParent.groups.find(group => group.id === "empty-a").parentGroupId, "same-parent-group");
const groupedNestedSelection = groupCanvasNodes([{ id: "outer", parentGroupId: "", componentIds: ["outer-component"] }, { id: "inner", parentGroupId: "outer", componentIds: ["inner-component"] }], [{ id: "outer-component" }, { id: "inner-component" }], {}, [{ type: "group", id: "outer" }, { type: "group", id: "inner" }, { type: "component", id: "inner-component" }], { id: "outer-new", name: "Grupo externo" });
assert.equal(groupedNestedSelection.ok, false, "a parent and its descendant normalize to one selected node, not a redundant wrapper");


const transactionGroups = [
  { id: "destination", parentGroupId: "", componentIds: ["destination-component"], childOrder: [{ type: "component", id: "destination-component" }] },
  { id: "source", parentGroupId: "", componentIds: ["source-component"], childOrder: [{ type: "component", id: "source-component" }, { type: "group", id: "moving-group" }] },
  { id: "moving-group", parentGroupId: "source", componentIds: ["nested-component"], childOrder: [{ type: "component", id: "nested-component" }] }
];
const transactionComponents = [
  { id: "destination-component" }, { id: "source-component" },
  { id: "nested-component" }, { id: "loose-component" }
];
const movedTogether = moveCanvasNodes(
  transactionGroups,
  transactionComponents,
  { rootOrder: [{ type: "group", id: "source" }, { type: "group", id: "destination" }, { type: "component", id: "loose-component" }] },
  [{ type: "group", id: "moving-group" }, { type: "component", id: "loose-component" }],
  "destination"
);
assert.equal(movedTogether.ok, true);
assert.equal(movedTogether.changed, true);
assert.equal(movedTogether.groups.find(group => group.id === "moving-group").parentGroupId, "destination");
assert.deepEqual(movedTogether.groups.find(group => group.id === "source").childOrder, [
  { type: "component", id: "source-component" }
], "the old parent must not retain a stale group reference");
assert.deepEqual(movedTogether.groups.find(group => group.id === "destination").childOrder, [
  { type: "component", id: "destination-component" },
  { type: "group", id: "moving-group" },
  { type: "component", id: "loose-component" }
], "moving mixed nodes must update the destination's canonical child order");
assert.deepEqual(movedTogether.layout.rootOrder, [
  { type: "group", id: "source" },
  { type: "group", id: "destination" }
], "moving a loose component into a group must remove it from root order");
assert.deepEqual(new Set(movedTogether.selectedComponentIds), new Set(["nested-component", "loose-component"]));
const rejectedCycle = moveCanvasNodes(
  transactionGroups,
  transactionComponents,
  {},
  [{ type: "group", id: "source" }],
  "moving-group"
);
assert.equal(rejectedCycle.ok, false);
assert.equal(rejectedCycle.reason, "cycle", "multi-node movement must reject descendant destinations");

const ungroupSourceGroups = [
  { id: "outer", parentGroupId: "", componentIds: ["first", "last"], childOrder: [
    { type: "component", id: "first" },
    { type: "group", id: "inner" },
    { type: "component", id: "last" }
  ] },
  { id: "inner", parentGroupId: "outer", componentIds: ["middle"], childOrder: [
    { type: "component", id: "middle" }
  ] }
];
const ungroupSourceComponents = [{ id: "first" }, { id: "middle" }, { id: "last" }];
const ungroupOuter = ungroupCanvasNodes(
  ungroupSourceGroups,
  ungroupSourceComponents,
  { rootOrder: [{ type: "group", id: "outer" }] },
  ["outer"]
);
assert.equal(ungroupOuter.ok, true);
assert.deepEqual(ungroupOuter.layout.rootOrder, [
  { type: "component", id: "first" },
  { type: "group", id: "inner" },
  { type: "component", id: "last" }
], "ungrouping must promote mixed children in their original order");
assert.equal(ungroupOuter.groups.find(group => group.id === "inner").parentGroupId, "");
assert.deepEqual(new Set(ungroupOuter.selectedComponentIds), new Set(["first", "middle", "last"]));

const ungroupNested = ungroupCanvasNodes(
  ungroupSourceGroups,
  ungroupSourceComponents,
  { rootOrder: [{ type: "group", id: "outer" }] },
  ["outer", "inner"]
);
assert.deepEqual(ungroupNested.layout.rootOrder, [
  { type: "component", id: "first" },
  { type: "component", id: "middle" },
  { type: "component", id: "last" }
], "selecting a parent and nested group must flatten only the selected structural nodes in place");
assert.deepEqual(ungroupNested.groups, []);
assert.deepEqual(ungroupNested.selectedComponentIds, ["first", "middle", "last"]);



const ungroupIntermediateGroups = ungroupCanvasNodes(
  [
    { id: "outer-selected", parentGroupId: "", componentIds: ["outer-last"], childOrder: [
      { type: "group", id: "intermediate" },
      { type: "component", id: "outer-last" }
    ] },
    { id: "intermediate", parentGroupId: "outer-selected", componentIds: ["inter-first", "inter-last"], childOrder: [
      { type: "component", id: "inter-first" },
      { type: "group", id: "inner-selected" },
      { type: "component", id: "inter-last" }
    ] },
    { id: "inner-selected", parentGroupId: "intermediate", componentIds: ["inner-component"], childOrder: [
      { type: "component", id: "inner-component" }
    ] }
  ],
  [{ id: "outer-last" }, { id: "inter-first" }, { id: "inner-component" }, { id: "inter-last" }],
  { rootOrder: [{ type: "group", id: "outer-selected" }] },
  ["outer-selected", "inner-selected"]
);
assert.deepEqual(ungroupIntermediateGroups.layout.rootOrder, [
  { type: "group", id: "intermediate" },
  { type: "component", id: "outer-last" }
], "ungrouping a selected ancestor must retain an unselected intermediate group");
assert.deepEqual(
  ungroupIntermediateGroups.groups.find(group => group.id === "intermediate").childOrder,
  [
    { type: "component", id: "inter-first" },
    { type: "component", id: "inner-component" },
    { type: "component", id: "inter-last" }
  ],
  "a selected descendant inside an unselected intermediate group must be removed at its own depth"
);
assert.equal(ungroupIntermediateGroups.groups.some(group => group.id === "inner-selected"), false);

console.log("NEXUS canvas-structure: testes aprovados.");
