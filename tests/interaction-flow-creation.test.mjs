import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyInteractionEditorCommand, getComponentInteractions } from "../scripts/core/interactions.js";

test("adiciona um fluxo novo a um componente sem interações anteriores", () => {
  const component = { id: "component-flow-test" };
  const applied = applyInteractionEditorCommand(component, "add-flow", { componentId: component.id });

  assert.equal(applied, true);
  assert.ok(Array.isArray(component.interactions));
  assert.equal(component.interactions.length, 1);
  assert.equal(component.interactions[0].name, "Novo fluxo");
  assert.ok(component.interactions[0].id);
  assert.equal(getComponentInteractions(component).length, 1);
});

test("adiciona fluxos sem substituir os fluxos já existentes", () => {
  const component = {
    id: "component-flow-existing",
    interactions: [{
      id: "existing-flow",
      name: "Fluxo existente",
      enabled: true,
      triggers: [],
      conditions: [],
      actions: []
    }]
  };

  assert.equal(applyInteractionEditorCommand(component, "add-flow"), true);
  assert.equal(component.interactions.length, 2);
  assert.equal(component.interactions[0].id, "existing-flow");
  assert.notEqual(component.interactions[1].id, "existing-flow");
});

test("o editor de fluxos legado continua disponível para o painel Comportamento", () => {
  const source = readFileSync(new URL("../scripts/core/interactions.js", import.meta.url), "utf8");
  assert.match(source, /export function renderInteractionEditor/);
  assert.match(source, /export function renderInteractionMediaPreview/);
  assert.match(source, /export function renderPropertyPresentationEditor/);
  assert.match(source, /nexus-interaction-guided/);
});
