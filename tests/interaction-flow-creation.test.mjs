import test from "node:test";
import assert from "node:assert/strict";
import { applyInteractionEditorChange, applyInteractionEditorCommand, getComponentInteractions, getInteractionFlowIssues, getInteractionFlowSummary, getInteractionFlowShortcutConflicts, getInteractionFlowIntegrity, executeTriggeredActions } from "../scripts/core/interactions.js";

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

test("a busca do editor de comportamentos possui estilo na camada de painéis flutuantes", async () => {
  const { readFileSync } = await import("node:fs");
  const styles = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
  assert.match(styles, /\.nexus-interaction-search-wrap/);
  assert.match(styles, /\.nexus-interaction-flow\[hidden\][\s\S]*?display:\s*none\s*!important/);
});

 
test("identifica configurações incompletas sem tratar zero como ausência", () => {
  const issues = getInteractionFlowIssues({
    triggers: [],
    conditions: [
      { path: "resources.pv.value", operator: "greaterThan", value: "" },
      { path: "resources.pm.value", operator: "greaterThan", value: "0" }
    ],
    actions: [
      { type: "update", enabled: true, config: { path: "", operation: "set", value: "0" } },
      { type: "roll", enabled: false, config: { formula: "" } }
    ]
  });
  assert.ok(issues.some(issue => issue.includes("gatilho")));
  assert.ok(issues.some(issue => issue.includes("Ação 1") && issue.includes("propriedade")));
  assert.ok(issues.some(issue => issue.includes("Regra 1")));
  assert.ok(!issues.some(issue => issue.includes("Ação 2")));
  assert.ok(!issues.some(issue => issue.includes("Regra 2")));
});

test("reconhece requisitos de gatilhos e tipos de ação", () => {
  const issues = getInteractionFlowIssues({
    triggers: [{ event: "keyDown", key: "" }],
    conditions: [],
    actions: [
      { type: "open", enabled: true, config: {} },
      { type: "execute", enabled: true, config: { operation: "notify", message: "" } },
      { type: "calculate", enabled: true, config: { formula: " " } }
    ]
  });
  assert.ok(issues.some(issue => issue.includes("tecla")));
  assert.ok(issues.some(issue => issue.includes("UUID")));
  assert.ok(issues.some(issue => issue.includes("mensagem")));
  assert.ok(issues.some(issue => issue.includes("fórmula do cálculo")));
});

test("o editor apresenta pendências de configuração no cartão", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../scripts/core/interactions.js", import.meta.url), "utf8");
  const renderer = source.slice(source.indexOf("export function renderInteractionEditor"), source.indexOf("export function renderInteractionMediaPreview"));
  assert.match(renderer, /getInteractionFlowIntegrity\(components,componentId,flow\)/);
  assert.match(renderer, /const flowIssues=integrity\.issues/);
  assert.match(renderer, /nexus-interaction-flow-issues/);
  assert.match(renderer, /Configuração incompleta/);
  assert.match(renderer, /setAttribute\("role","status"\)/);
});


test("o editor apresenta as ações como sequência ordenada e agrupa seus parâmetros", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../scripts/core/interactions.js", import.meta.url), "utf8");
  const renderer = source.slice(source.indexOf("export function renderInteractionEditor"), source.indexOf("export function renderInteractionMediaPreview"));
  assert.match(renderer, /el\("ol","nexus-interaction-action-sequence"\)/);
  assert.match(renderer, /setAttribute\("aria-label","Sequência de ações"\)/);
  assert.match(renderer, /Etapa \"\+String\(index\+1\)/);
  assert.match(renderer, /de cima para baixo/);
  assert.match(renderer, /el\("fieldset","nexus-interaction-action-config"\)/);
  assert.match(renderer, /el\("legend","","Parâmetros da ação"\)/);
  assert.match(renderer, /direction:-1/);
  assert.match(renderer, /direction:1/);
});

test("a sequência de ações possui apresentação no CSS-base", async () => {
  const { readFileSync } = await import("node:fs");
  const styles = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
  assert.match(styles, /\.nexus-interaction-action-sequence/);
  assert.match(styles, /\.nexus-interaction-action-config legend/);
});


test("o resumo do comportamento conta gatilhos, condições preenchidas e ações", () => {
  const summary = getInteractionFlowSummary({
    triggers: [{ event: "click" }, { event: "hover" }],
    conditions: [
      { path: "resources.pv.value", operator: "greaterThan", value: "0" },
      { expression: " " },
      { expression: "@identity.level >= 2" },
      { path: "", value: "" }
    ],
    actions: [{ type: "roll" }, { type: "update", enabled: false }]
  });
  assert.deepEqual(summary, { triggerCount: 2, conditionCount: 2, actionCount: 2 });
});

test("o resumo do comportamento tolera estruturas ausentes sem mutar o fluxo", () => {
  const flow = {};
  assert.deepEqual(getInteractionFlowSummary(flow), { triggerCount: 0, conditionCount: 0, actionCount: 0 });
  assert.deepEqual(flow, {});
});


test("resume conflitos de atalhos entre comportamentos efetivamente ativos", () => {
  const components = [
    { id: "source", customLabel: "Origem", interactions: [{
      id: "flow-source", name: "Atalho principal", enabled: true,
      triggers: [{ id: "trigger-source", event: "keyDown", key: "K", modifiers: ["ctrl"] }],
      actions: [{ id: "action-source", type: "roll", enabled: true, config: { formula: "1d20" } }]
    }] },
    { id: "target", customLabel: "Destino", interactions: [{
      id: "flow-target", name: "Atalho secundário", enabled: true,
      triggers: [{ id: "trigger-target", event: "keyDown", key: "k", modifiers: ["ctrl"] }],
      actions: [{ id: "action-target", type: "roll", enabled: true, config: { formula: "1d20" } }]
    }] }
  ];
  const sourceFlow = getComponentInteractions(components[0])[0];
  const conflicts = getInteractionFlowShortcutConflicts(components, "source", sourceFlow);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].triggerId, "trigger-source");
  assert.equal(conflicts[0].conflicts[0].componentLabel, "Destino");
  assert.equal(conflicts[0].conflicts[0].flowName, "Atalho secundário");
});

test("ignora colisões que não podem executar e mantém keyDown e keyUp distintos", () => {
  const makeComponent = (id, event, enabled = true, actionEnabled = true) => ({
    id,
    interactions: [{ id: "flow-" + id, enabled, triggers: [{ id: "trigger-" + id, event, key: "K", modifiers: [] }],
      actions: [{ id: "action-" + id, type: "roll", enabled: actionEnabled, config: { formula: "1d20" } }] }]
  });
  const source = makeComponent("source", "keyDown");
  const sourceFlow = getComponentInteractions(source)[0];
  const disabledFlow = makeComponent("disabled", "keyDown", false, true);
  const noActionFlow = makeComponent("no-action", "keyDown", true, false);
  const keyUpFlow = makeComponent("key-up", "keyUp", true, true);
  assert.deepEqual(getInteractionFlowShortcutConflicts([source, disabledFlow, noActionFlow, keyUpFlow], "source", sourceFlow), []);
  const disabledSource = { ...sourceFlow, enabled: false };
  assert.deepEqual(getInteractionFlowShortcutConflicts([source, makeComponent("active", "keyDown")], "source", disabledSource), []);
});

test("cartões e busca identificam conflitos de atalhos sem abrir o comportamento", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../scripts/core/interactions.js", import.meta.url), "utf8");
  const renderer = source.slice(source.indexOf("export function renderInteractionEditor"), source.indexOf("export function renderInteractionMediaPreview"));
  assert.match(renderer, /getInteractionFlowIntegrity\(components,componentId,flow\)/);
  assert.match(renderer, /nexus-interaction-flow-state/);
  assert.match(renderer, /integrity\.issueCount/);
  assert.match(renderer, /integrity\.shortcutConflictCount/);
  assert.match(renderer, /aria-label",integrityLabel/);
  assert.match(renderer, /shortcutConflictsByFlow/);
  const styles = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
  assert.match(styles, /\.nexus-interaction-shortcut-summary/);
});


test("a integridade consolida pendências e conflitos sem ocultar detalhes de fluxos desativados", () => {
  const regular = getInteractionFlowIntegrity([], "component", {
    enabled: true,
    triggers: [{ id: "click", event: "click" }],
    conditions: [],
    actions: [{ id: "roll", type: "roll", enabled: true, config: { formula: "1d20" } }]
  });
  assert.equal(regular.state, "Regular");
  assert.equal(regular.issueCount, 0);
  assert.equal(regular.shortcutConflictCount, 0);

  const source = { id: "source", interactions: [{
    id: "source-flow", enabled: true,
    triggers: [{ id: "source-key", event: "keyDown", key: "K", modifiers: ["ctrl"] }],
    actions: [{ id: "source-action", type: "roll", enabled: true, config: { formula: "1d20" } }]
  }] };
  const target = { id: "target", interactions: [{
    id: "target-flow", enabled: true,
    triggers: [{ id: "target-key", event: "keyDown", key: "k", modifiers: ["ctrl"] }],
    actions: [{ id: "target-action", type: "roll", enabled: true, config: { formula: "1d20" } }]
  }] };
  const conflict = getInteractionFlowIntegrity([source, target], "source", source.interactions[0]);
  assert.equal(conflict.state, "Revisar");
  assert.equal(conflict.shortcutConflictCount, 1);

  const review = getInteractionFlowIntegrity([], "component", {
    enabled: true, triggers: [], conditions: [], actions: []
  });
  assert.equal(review.state, "Revisar");
  assert.ok(review.issueCount > 0);

  const disabled = getInteractionFlowIntegrity([], "component", {
    enabled: false, triggers: [], conditions: [], actions: []
  });
  assert.equal(disabled.state, "Desativado");
  assert.ok(disabled.issueCount > 0);
  assert.equal(disabled.enabled, false);
});

test("o cartão apresenta um estado único de integridade com pendências acessíveis", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../scripts/core/interactions.js", import.meta.url), "utf8");
  const renderer = source.slice(source.indexOf("export function renderInteractionEditor"), source.indexOf("export function renderInteractionMediaPreview"));
  assert.match(renderer, /getInteractionFlowIntegrity\(components,componentId,flow\)/);
  assert.match(renderer, /summaryState\.setAttribute\("aria-label",integrityLabel\)/);
  assert.match(renderer, /integrity\.state/);
  const styles = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
  assert.match(styles, /\.nexus-interaction-flow-state\.is-regular/);
  assert.match(styles, /\.nexus-interaction-flow-state\.has-issues/);
});


test("um botão HTML pode executar somente o fluxo de comportamento associado", async () => {
  const component = {
    id: "component-custom-buttons",
    interactions: [
      { id: "flow-primary", name: "Ação principal", enabled: true, triggers: [{ event: "click" }], conditions: [], actions: [{ id: "action-primary", type: "execute", enabled: true, config: { operation: "notify", message: "principal" } }] },
      { id: "flow-secondary", name: "Ação secundária", enabled: true, triggers: [{ event: "click" }], conditions: [], actions: [{ id: "action-secondary", type: "execute", enabled: true, config: { operation: "notify", message: "secundária" } }] }
    ]
  };
  const selected = [];
  await executeTriggeredActions(component, "click", action => selected.push(action.id), {
    interactionId: "flow-secondary"
  });
  assert.deepEqual(selected, ["action-secondary"]);
});

test("eventos sem identificador individual preservam a execução dos fluxos compatíveis", async () => {
  const component = {
    id: "component-custom-buttons-legacy",
    interactions: [
      { id: "flow-one", enabled: true, triggers: [{ event: "click" }], conditions: [], actions: [{ id: "one", type: "execute", enabled: true, config: {} }] },
      { id: "flow-two", enabled: true, triggers: [{ event: "click" }], conditions: [], actions: [{ id: "two", type: "execute", enabled: true, config: {} }] }
    ]
  };
  const selected = [];
  await executeTriggeredActions(component, "click", action => selected.push(action.id));
  assert.deepEqual(selected, ["one", "two"]);
});
