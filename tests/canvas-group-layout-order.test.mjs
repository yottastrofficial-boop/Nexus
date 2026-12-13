import assert from "node:assert/strict";
import { applyGroupLayouts } from "../scripts/core/group-composition.js";

const result = applyGroupLayouts(
  [
    {
      id: "parent",
      parentGroupId: "",
      componentIds: ["a"],
      childOrder: [
        { type: "group", id: "nested" },
        { type: "component", id: "a" }
      ],
      layoutMode: "horizontal",
      padding: 0,
      gap: 10,
      showHeader: false
    },
    {
      id: "nested",
      parentGroupId: "parent",
      componentIds: ["b"],
      layoutMode: "free"
    }
  ],
  [
    { id: "a", x: 100, y: 0, w: 20, h: 20 },
    { id: "b", x: 0, y: 0, w: 20, h: 20 }
  ]
);
const positions = new Map(result.components.map(component => [component.id, component]));
assert.equal(positions.get("b").x, 0,
  "automatic group layout must position the nested group in the first mixed child-order slot");
assert.equal(positions.get("a").x, 30,
  "automatic group layout must place the direct component after the nested group");

const legacy = applyGroupLayouts(
  [{ id: "legacy", componentIds: ["first", "second"], layoutMode: "horizontal", padding: 0, gap: 5, showHeader: false }],
  [
    { id: "first", x: 0, y: 0, w: 10, h: 10 },
    { id: "second", x: 50, y: 0, w: 10, h: 10 }
  ]
);
const legacyPositions = new Map(legacy.components.map(component => [component.id, component]));
assert.equal(legacyPositions.get("first").x, 0);
assert.equal(legacyPositions.get("second").x, 15,
  "layouts without childOrder must retain their legacy deterministic ordering");

console.log("NEXUS group layout order: testes aprovados.");
