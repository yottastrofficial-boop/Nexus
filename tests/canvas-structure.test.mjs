import assert from "node:assert/strict";
import { buildCanvasStructure, serializeCanvasStructureOrder } from "../scripts/core/canvas-structure.js";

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
    ["component", "int", 2],
    ["group", "mental", 1],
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

console.log("NEXUS canvas-structure: testes aprovados.");
