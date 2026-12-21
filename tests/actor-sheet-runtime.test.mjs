import test from "node:test";
import assert from "node:assert/strict";
import { loadActorSheetFixture, createSheetInstance, createFakeResourceCard } from "./helpers/actor-sheet-fixture.mjs";
import { createActorSheetResourceValueEditor } from "../scripts/sheets/actor-sheet-resource-value-editor.js";

// Carrega a NexusActorSheet REAL (actor-sheet-v1.0.0.js) com ApplicationV2, Hooks, jQuery e DOM simulados.
// Não valida o Foundry 14.360: valida a lógica da classe (hook, atualização incremental, prévia, rollback, limpeza).
// A fiação do editor de recursos de actor-sheet-listeners.js é REPLICADA aqui (o arquivo tem ~1300 linhas de jQuery
// e não roda sem Foundry); o teste usa o editor real e os métodos reais da ficha.

const fixture = await loadActorSheetFixture();
test.after(() => fixture.restore());

const COMPONENT = { id: "c1", type: "pv", dataPath: "resources.pv" };
const setup = async () => {
  const actor = { id: "a1", name: "Ator", system: { resources: { pv: { value: 10, max: 20 } } }, flags: {}, getFlag: () => undefined,
    async update(data) { for (const [key, value] of Object.entries(data)) { const parts = key.split("."); const last = parts.pop(); parts.reduce((o, p) => o[p], actor)[last] = value; } } };
  const card = createFakeResourceCard("c1", "0", "0");
  const sheet = createSheetInstance(fixture.NexusActorSheet, { actor, cards: [card], layoutComponents: [COMPONENT] });
  fixture.hooks.callbacks.clear(); fixture.hooks.off.length = 0; fixture.hooks.warnings.length = 0;
  await sheet._onRender({}, {});
  const updateHook = () => [...fixture.hooks.callbacks.values()].find(hook => hook.name === "updateActor")?.callback;
  return { actor, card, sheet, updateHook };
};
const silenceErrors = async body => { const original = console.error; console.error = () => {}; try { return await body(); } finally { console.error = original; } };

test("_onRender real renderiza os valores e registra o hook updateActor", async () => {
  const { card, updateHook } = await setup();
  assert.equal(card.parts.current.textContent, "10");
  assert.equal(card.parts.max.textContent, "20");
  assert.equal(typeof updateHook(), "function");
});

test("P1: o hook updateActor executa sem ReferenceError e atualiza o componente vinculado", async () => {
  const { actor, card, updateHook } = await setup();
  actor.system.resources.pv.value = 15;
  assert.doesNotThrow(() => updateHook()(actor, { system: { resources: { pv: { value: 15 } } } }));
  assert.equal(card.parts.current.textContent, "15");
  assert.equal(card.parts.max.textContent, "20");
});

test("P1: o hook ignora outro ator, ficha desconectada e mudanças sem relação com o componente", async () => {
  const { actor, card, sheet, updateHook } = await setup();
  actor.system.resources.pv.value = 99;
  updateHook()({ id: "outro" }, { system: { resources: { pv: { value: 99 } } } });
  assert.equal(card.parts.current.textContent, "10", "outro ator não atualiza esta ficha");
  updateHook()(actor, { system: { biography: "x" } });
  assert.equal(card.parts.current.textContent, "10", "atualização incremental filtra caminhos não relacionados");
  sheet.element.isConnected = false;
  updateHook()(actor, { system: { resources: { pv: { value: 99 } } } });
  assert.equal(card.parts.current.textContent, "10", "ficha desconectada é ignorada");
});

test("P2: _refreshBoundComponentsSafely repassa a prévia; o valor do ator não é alterado", async () => {
  const { actor, card, sheet } = await setup();
  assert.equal(sheet._refreshBoundComponentsSafely(null, { "resources.pv.value": 3 }), true);
  assert.equal(card.parts.current.textContent, "3");
  assert.equal(actor.system.resources.pv.value, 10, "prévia não persiste");
  assert.equal(card.parts.fill.style.width, "15%", "a barra acompanha a prévia (3/20)");
  assert.equal(sheet._refreshBoundComponentsSafely(), true);
  assert.equal(card.parts.current.textContent, "10", "sem prévia, volta ao valor persistido");
  assert.equal(card.parts.fill.style.width, "50%");
});

test("P2: prévia do máximo também é repassada", async () => {
  const { card, sheet } = await setup();
  sheet._refreshBoundComponentsSafely(null, { "resources.pv.max": 40 });
  assert.equal(card.parts.max.textContent, "40");
});

test("P2: falha na atualização visual devolve false, avisa e não lança", async () => {
  const { sheet } = await setup();
  sheet._componentContext = () => { throw new Error("falha visual"); };
  const result = await silenceErrors(() => sheet._refreshBoundComponentsSafely(null, { "resources.pv.value": 3 }));
  assert.equal(result, false);
  assert.equal(fixture.hooks.warnings.length, 1);
});

const wireEditor = (sheet, actor, { failPersist = false } = {}) => {
  const timers = [];
  const writes = [];
  const editor = createActorSheetResourceValueEditor({
    persist: async ({ path, value }) => {
      if (failPersist) throw new Error("falha ao gravar");
      await actor.update({ [`system.${path}`]: value });
      writes.push({ path, value });
      sheet._refreshBoundComponentsSafely({ [`system.${path}`]: value });
    },
    preview: ({ path, value }) => sheet._refreshBoundComponentsSafely(null, { [path]: value }),
    rollback: () => sheet._refreshBoundComponentsSafely(),
    setTimer: callback => timers.push(callback), clearTimer() {}
  });
  return { editor, timers, writes };
};

test("fluxo do editor → prévia → ficha: prévia imediata, gravação só ao confirmar", async () => {
  const { actor, card, sheet } = await setup();
  const { editor, timers, writes } = wireEditor(sheet, actor);
  const input = {};
  editor.schedule(input, { id: "c1", path: "resources.pv.value", value: 7 });
  assert.equal(card.parts.current.textContent, "7", "prévia síncrona");
  assert.equal(actor.system.resources.pv.value, 10, "nada gravado antes do debounce");
  assert.equal(writes.length, 0);
  await editor.flush(input);
  assert.deepEqual(writes, [{ path: "resources.pv.value", value: 7 }]);
  assert.equal(actor.system.resources.pv.value, 7);
  assert.equal(card.parts.current.textContent, "7");
  assert.equal(timers.length, 1);
});

test("fluxo do editor: falha ao gravar restaura o valor persistido na ficha", async () => {
  const { actor, card, sheet } = await setup();
  const { editor } = wireEditor(sheet, actor, { failPersist: true });
  const input = {};
  editor.schedule(input, { id: "c1", path: "resources.pv.value", value: 7 });
  assert.equal(card.parts.current.textContent, "7");
  assert.equal(await editor.flush(input), false);
  assert.equal(card.parts.current.textContent, "10", "rollback mostra o valor persistido");
  assert.equal(actor.system.resources.pv.value, 10);
});

test("fluxo do editor: falha na atualização visual não impede a gravação", async () => {
  const { actor, sheet } = await setup();
  const { editor, writes } = wireEditor(sheet, actor);
  const input = {};
  sheet._componentContext = () => { throw new Error("falha visual"); };
  await silenceErrors(async () => {
    editor.schedule(input, { id: "c1", path: "resources.pv.value", value: 7 });
    assert.equal(await editor.flush(input), true);
  });
  assert.equal(actor.system.resources.pv.value, 7, "valor persistido apesar da falha visual");
  assert.equal(writes.length, 1);
});

test("_onClose remove os hooks registrados e zera os ids", async () => {
  const { sheet } = await setup();
  const ids = { update: sheet._nexusActorUpdateHookId, design: sheet._nexusDesignHookId };
  assert.ok(ids.update && ids.design);
  sheet._onClose({});
  assert.deepEqual(fixture.hooks.off.sort(), [["nexusDesignApplied", ids.design], ["updateActor", ids.update]].sort());
  assert.equal(sheet._nexusActorUpdateHookId, null);
  assert.equal(fixture.hooks.callbacks.size, 0);
});

// ---- Histórico de desfazer (métodos reais _captureHistory/_discardHistory) ----
const historySheet = () => {
  const actor = { id: "h1", name: "H", flags: {}, getFlag: (scope, key) => (key === "layouts" ? { principal: { id: "principal", components: [] } } : "principal") };
  const sheet = new fixture.NexusActorSheet({});
  sheet.actor = actor;
  return sheet;
};

test("histórico: _discardHistory desfaz a captura e restaura a pilha de refazer", () => {
  const sheet = historySheet();
  sheet._undoStack = [{ layouts: {}, active: "principal" }];
  sheet._redoStack = [{ layouts: {}, active: "principal" }];
  const redoBefore = sheet._redoStack;
  const token = sheet._captureHistory();
  assert.equal(sheet._undoStack.length, 2);
  assert.equal(sheet._redoStack.length, 0, "capturar limpa o refazer");
  assert.equal(sheet._discardHistory(token), true);
  assert.equal(sheet._undoStack.length, 1);
  assert.equal(sheet._redoStack, redoBefore, "refazer restaurado");
});

test("histórico: no limite de 80 o item descartado volta ao fundo da pilha", () => {
  const sheet = historySheet();
  sheet._undoStack = Array.from({ length: 80 }, (_, index) => ({ layouts: {}, active: `a${index}` }));
  const first = sheet._undoStack[0];
  const token = sheet._captureHistory();
  assert.equal(sheet._undoStack.length, 80);
  assert.notEqual(sheet._undoStack[0], first, "o mais antigo saiu ao capturar");
  sheet._discardHistory(token);
  assert.equal(sheet._undoStack.length, 80);
  assert.equal(sheet._undoStack[0], first, "o mais antigo foi devolvido");
});

test("histórico: não descarta se outra captura aconteceu depois (evita remover o passo errado)", () => {
  const sheet = historySheet();
  const first = sheet._captureHistory();
  const second = sheet._captureHistory();
  assert.equal(sheet._discardHistory(first), false);
  assert.equal(sheet._undoStack.length, 2);
  assert.equal(sheet._discardHistory(second), true);
  assert.equal(sheet._discardHistory(null), false);
});
