import assert from "node:assert/strict";
import { buildCanvasStructure, moveCanvasNode, serializeCanvasStructureOrder, groupCanvasNodes } from "../scripts/core/canvas-structure.js";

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



// Group creation is a structural transaction: empty groups are valid members,
// and mixed component/group order must survive the new parent relationship.
const groupedEmpty = groupCanvasNodes(
  [
    { id: "empty-a", parentGroupId: "", componentIds: [] },
    { id: "empty-b", parentGroupId: "", componentIds: [] }
  ],
  [],
  {},
  [{ type: "group", id: "empty-a" }, { type: "group", id: "empty-b" }],
  "combined",
  "Combinado"
);
assert.equal(groupedEmpty.ok, true, "two empty groups must be groupable without component descendants");
assert.equal(groupedEmpty.groups.find(group => group.id === "empty-a").parentGroupId, "combined");
assert.equal(groupedEmpty.groups.find(group => group.id === "empty-b").parentGroupId, "combined");
assert.deepEqual(groupedEmpty.groups.find(group => group.id === "combined").childOrder, [
  { type: "group", id: "empty-a" },
  { type: "group", id: "empty-b" }
]);
assert.deepEqual(groupedEmpty.layout.rootOrder, [{ type: "group", id: "combined" }]);

const groupedMixed = groupCanvasNodes(
  [
    { id: "parent", parentGroupId: "", componentIds: ["first"], childOrder: [
      { type: "component", id: "first" },
      { type: "group", id: "nested" },
      { type: "component", id: "last" }
    ] },
    { id: "nested", parentGroupId: "parent", componentIds: ["inside"] }
  ],
  [{ id: "first" }, { id: "inside" }, { id: "last" }],
  { rootOrder: [{ type: "group", id: "parent" }] },
  [{ type: "group", id: "nested" }, { type: "component", id: "first" }],
  "new-parent",
  "Novo grupo"
);
assert.equal(groupedMixed.ok, true);
assert.equal(groupedMixed.groups.find(group => group.id === "new-parent").parentGroupId, "parent");
assert.deepEqual(groupedMixed.groups.find(group => group.id === "new-parent").childOrder, [
  { type: "component", id: "first" },
  { type: "group", id: "nested" }
], "new groups must preserve the selected mixed-node order");
assert.deepEqual(groupedMixed.groups.find(group => group.id === "parent").childOrder, [
  { type: "group", id: "new-parent" },
  { type: "component", id: "last" }
], "the parent order must replace selected siblings with the new group at their original position");
assert.deepEqual(groupedMixed.structure.descendants.get("new-parent"), ["first", "inside"]);

const insufficientGroup = groupCanvasNodes(
  [{ id: "only", parentGroupId: "", componentIds: [] }],
  [],
  {},
  [{ type: "group", id: "only" }],
  "not-enough"
);
assert.equal(insufficientGroup.reason, "insufficient-selection");

console.log("NEXUS canvas-structure: testes aprovados.");
