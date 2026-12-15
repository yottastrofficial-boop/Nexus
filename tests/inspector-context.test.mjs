import test from "node:test";
import assert from "node:assert/strict";
import { resolveInspectorContext } from "../scripts/sheets/inspector-context.js";

test("Inspector describes an empty Canvas without inventing an edit target", () => {
  assert.deepEqual(resolveInspectorContext(), {
    kind: "empty",
    count: 0,
    targetId: null,
    label: "Selecione um componente ou grupo no Canvas para editar suas propriedades."
  });
});

test("Inspector describes a single component using the resolved focus target", () => {
  assert.deepEqual(resolveInspectorContext({
    target: { id: "card-1", customLabel: "Ficha de personagem", type: "card" },
    selectedIds: []
  }), {
    kind: "component",
    count: 1,
    targetId: "card-1",
    label: "Ficha de personagem"
  });
});

test("Inspector gives group context priority over its descendant component selection", () => {
  assert.deepEqual(resolveInspectorContext({
    target: { id: "card-1", type: "card" },
    selectedIds: ["card-1", "card-2"],
    selectedGroup: { id: "group-1", name: "Atributos" }
  }), {
    kind: "group",
    count: 1,
    targetId: "group-1",
    label: "Atributos"
  });
});

test("Inspector explains multi-component and multi-group selections without choosing an arbitrary target", () => {
  assert.equal(resolveInspectorContext({ selectedIds: ["a", "b", "c"] }).kind, "multiple-components");
  assert.equal(resolveInspectorContext({ selectedIds: ["a", "b", "c"] }).count, 3);
  assert.equal(resolveInspectorContext({ selectedGroupIds: ["g1", "g2"] }).kind, "multiple-groups");
  assert.equal(resolveInspectorContext({ selectedGroupIds: ["g1", "g2"] }).count, 2);
});
