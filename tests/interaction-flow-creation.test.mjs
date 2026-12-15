import test from "node:test";
import assert from "node:assert/strict";
import { applyInteractionEditorChange, applyInteractionEditorCommand, getComponentInteractions } from "../scripts/core/interactions.js";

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

test("the rendered add-flow action has an explicit accessible UI contract", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../scripts/core/interactions.js", import.meta.url), "utf8");
  assert.match(source, /classList\.add\("nexus-interaction-add-flow"\)/);
  assert.match(source, /setAttribute\("aria-label","Adicionar comportamento"\)/);
  assert.match(source, /btn\("Adicionar comportamento","add-flow"/);
  assert.match(source, /Criar primeiro comportamento/);
  assert.match(source, /classList\.add\("nexus-interaction-editor"\)/);
  assert.match(source, /Inserir salvo…/);
});


test("o editor apresenta comportamentos em cartões expansíveis na mesma lista", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../scripts/core/interactions.js", import.meta.url), "utf8");
  assert.match(source, /el\("details","nexus-interaction-flow"\)/);
  assert.match(source, /data\.dataset\.expandedInteractionIds|expandedInteractionIds/);
  assert.match(source, /nexus-interaction-flow-summary/);
  assert.doesNotMatch(source.slice(source.indexOf("export function renderInteractionEditor"), source.indexOf("export function renderInteractionMediaPreview")), /nexus-interaction-flow-tabs|data-interaction-flow-tab/);
});

test("novas regras usam propriedade, comparação e valor editáveis", () => {
  const component = { id: "component-condition-fields" };
  assert.equal(applyInteractionEditorCommand(component, "add-flow"), true);
  const flowId = component.interactions[0].id;
  assert.equal(applyInteractionEditorCommand(component, "add-condition", { interactionId: flowId }), true);
  let flow = getComponentInteractions(component)[0];
  assert.equal(flow.conditions.length, 1);
  assert.equal(flow.conditions[0].path, "");
  assert.equal(flow.conditions[0].operator, "equals");
  assert.equal(flow.conditions[0].value, "");
  assert.equal(applyInteractionEditorChange(component, { scope: "condition", interactionId: flowId, conditionIndex: 0, field: "path" }, "resources.pv.value"), true);
  assert.equal(applyInteractionEditorChange(component, { scope: "condition", interactionId: flowId, conditionIndex: 0, field: "operator" }, "greaterThan"), true);
  assert.equal(applyInteractionEditorChange(component, { scope: "condition", interactionId: flowId, conditionIndex: 0, field: "value" }, "0"), true);
  flow = getComponentInteractions(component)[0];
  assert.equal(flow.conditions[0].path, "resources.pv.value");
  assert.equal(flow.conditions[0].operator, "greaterThan");
  assert.equal(flow.conditions[0].value, "0");
  assert.equal(flow.conditions[0].expression, "@resources.pv.value > 0");
});


test("o estado recolhido de um cartão não é reaberto em toda atualização", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../scripts/core/interactions.js", import.meta.url), "utf8");
  const renderer = source.slice(source.indexOf("export function renderInteractionEditor"), source.indexOf("export function renderInteractionMediaPreview"));
  assert.ok(renderer.includes("sameComponent=container.dataset.componentId===componentId"));
  assert.ok(renderer.includes("previousExpanded.has(flow.id)"));
  assert.ok(renderer.includes('if((!sameComponent || container.dataset.hasExpandedInteractionState!=="true") && activeId)previousExpanded.add(activeId)'));
});


test("o editor oferece busca não destrutiva por nome, gatilho e ação", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../scripts/core/interactions.js", import.meta.url), "utf8");
  const renderer = source.slice(source.indexOf("export function renderInteractionEditor"), source.indexOf("export function renderInteractionMediaPreview"));
  assert.match(renderer, /nexus-interaction-search/);
  assert.match(renderer, /Buscar comportamentos por nome, gatilho ou ação/);
  assert.match(renderer, /container\.dataset\.interactionSearchQuery/);
  assert.match(renderer, /card\.hidden=!match/);
  assert.match(renderer, /event\.key==="Escape"/);
  assert.match(renderer, /toLocaleLowerCase\("pt-BR"\)/);
  assert.match(renderer, /matches\+" de "\+flows\.length\+" comportamentos encontrados/);
  assert.match(renderer, /flow\?\.name[\s\S]*?flow\?\.triggers[\s\S]*?flow\?\.actions/);
});

test("a busca do editor de comportamentos possui estilo no CSS-base", async () => {
  const { readFileSync } = await import("node:fs");
  const styles = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
  assert.match(styles, /\.nexus-interaction-search-wrap/);
  assert.match(styles, /\.nexus-interaction-flow\[hidden\][\s\S]*?display:none !important/);
});
