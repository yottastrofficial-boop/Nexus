import test from "node:test";
import assert from "node:assert/strict";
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

test("the domain command remains available without the removed editor renderer", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../scripts/core/interactions.js", import.meta.url), "utf8");
  assert.match(source, /if\(command==="add-flow"\)/);
  assert.doesNotMatch(source, /renderInteractionEditor|nexus-interaction-add-flow|setAttribute\("aria-label","Adicionar fluxo"\)/);
});

test("the sheet no longer binds interaction editors to legacy panel roots", async () => {
  const { readFileSync } = await import("node:fs");
  const listeners = readFileSync(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");
  const interactions = readFileSync(new URL("../scripts/core/interactions.js", import.meta.url), "utf8");
  assert.doesNotMatch(listeners, /handleInteractionAction|handleInteractionFlowTab|nexus-behavior-editor|nexus-component-inspector|_nexusInteractionActionController/);
  assert.match(interactions, /export function applyInteractionEditorCommand/);
  assert.match(interactions, /export function getComponentInteractions/);
});
