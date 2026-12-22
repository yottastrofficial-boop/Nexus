import test from "node:test";
import assert from "node:assert/strict";
import { loadActorSheetFixture } from "./helpers/actor-sheet-fixture.mjs";
import { createJQueryRecorder } from "./helpers/jquery-recorder.mjs";

// Executa os handlers REAIS de actor-sheet-listeners.js (config-component-text, group-setting, component-setting,
// component-setting-reset) e `_saveCanvas` com a ficha real, `_readLayouts/_writeLayouts/_captureHistory` reais e um
// ator em memória com falha injetável. Mini-DOM e jQuery simulados. NÃO é o Foundry 14.360.

const jquery = createJQueryRecorder();
const fixture = await loadActorSheetFixture({ miniDom: true, $: jquery.$ });
test.after(() => fixture.restore());
Object.defineProperty(globalThis, "_replace", { value: v => v, configurable: true, writable: true });
Object.defineProperty(globalThis, "CSS", { value: { escape: v => String(v) }, configurable: true, writable: true });
const { document } = fixture.dom;
const silence = async body => { const e = console.error; console.error = () => {}; try { return await body(); } finally { console.error = e; } };
const tick = () => new Promise(r => setTimeout(r, 0));

const setup = async () => {
  jquery.reset();
  document.body.childNodes.slice().forEach(n => document.body.removeChild(n));
  const form = document.createElement("div"); form.className = "nexus-sheet"; document.body.appendChild(form);
  const flags = { layouts: { principal: { id: "principal", width: 800, height: 800, components: [{ id: "a", type: "custom-card", x: 0, y: 0, w: 100, h: 60, z: 0, stackOrder: 0, text: "antes", w2: 1 }], groups: [{ id: "g1", name: "Grupo", parentGroupId: "", componentIds: ["a"], kind: "container" }] } }, activeLayout: "principal" };
  const control = { failNext: 0 };
  const actor = {
    id: "act", uuid: "Actor.act", name: "Ator", system: {},
    getFlag: (_s, key) => structuredClone(flags[key]),
    async update(data) { if (control.failNext > 0) { control.failNext--; throw new Error("falha simulada"); }
      if (data["flags.nexus.layouts"]) flags.layouts = structuredClone(data["flags.nexus.layouts"]);
      if (data["flags.nexus.activeLayout"]) flags.activeLayout = data["flags.nexus.activeLayout"]; }
  };
  const sheet = new fixture.NexusActorSheet({});
  Object.assign(sheet, { actor, id: `h-${Math.random()}`, rendered: true, element: form, _mode: "config", _nexusRenderGeneration: 1,
    _currentLayout: structuredClone(flags.layouts.principal), render: async () => {}, _mountFloatingUI() {}, _activateCanvas() {} });
  sheet._undoStack = []; sheet._redoStack = [];
  sheet.activateListeners(jquery.$(form));
  const input = (attrs, value = "") => { const el = document.createElement("input"); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); el.value = value; form.appendChild(el); return el; };
  const stacks = () => ({ undo: sheet._undoStack.length, redo: sheet._redoStack.length });
  return { sheet, flags, control, form, input, stacks };
};

test("config-component-text: sucesso = 1 passo com estado anterior; falha na gravação = 0 passo e dado intacto", async () => {
  await silence(async () => {
    const t = await setup();
    const el = t.input({ "data-config-component-text": "", "data-component-id": "a" }, "novo");
    t.control.failNext = 1;
    const before = JSON.stringify(t.flags.layouts);
    await jquery.trigger(el, "change").catch(() => {}); await tick();
    assert.deepEqual(t.stacks(), { undo: 0, redo: 0 }, "falha: sem entrada falsa");
    assert.equal(JSON.stringify(t.flags.layouts), before);
    await jquery.trigger(el, "change"); await tick();
    assert.deepEqual(t.stacks(), { undo: 1, redo: 0 });
    assert.equal(t.flags.layouts.principal.components[0].text, "novo");
    assert.equal(t.sheet._undoStack[0].layouts.principal.components[0].text, "antes");
  });
});

test("config-component-text: componente inexistente = nenhum passo", async () => {
  await silence(async () => {
    const t = await setup();
    const el = t.input({ "data-config-component-text": "", "data-component-id": "nao-existe" }, "x");
    await jquery.trigger(el, "change"); await tick();
    assert.deepEqual(t.stacks(), { undo: 0, redo: 0 });
  });
});

test("group-setting: sucesso = 1 passo; falha = 0 passo, refazer preservado", async () => {
  await silence(async () => {
    const t = await setup();
    t.sheet._selectedGroupId = "g1";
    t.sheet._redoStack = [{ layouts: {}, active: "principal" }];
    const el = t.input({ "data-group-setting": "name" }, "Renomeado");
    t.control.failNext = 1;
    await jquery.trigger(el, "change").catch(() => {}); await tick();
    assert.deepEqual(t.stacks(), { undo: 0, redo: 1 });
    assert.equal(t.flags.layouts.principal.groups[0].name, "Grupo");
    await jquery.trigger(el, "change"); await tick();
    assert.deepEqual(t.stacks(), { undo: 1, redo: 0 });
    assert.equal(t.flags.layouts.principal.groups[0].name, "Renomeado");
  });
});

test("group-setting sem grupo selecionado = nenhum passo", async () => {
  await silence(async () => {
    const t = await setup();
    await jquery.trigger(t.input({ "data-group-setting": "name" }, "x"), "change"); await tick();
    assert.deepEqual(t.stacks(), { undo: 0, redo: 0 });
  });
});

test("_saveCanvas: sem layout ou com falha de gravação descarta o token; sucesso mantém", async () => {
  await silence(async () => {
    const t = await setup();
    const html = { find: () => ({ each() {} }) };
    // falha na gravação
    let history = t.sheet._captureHistory();
    t.control.failNext = 1;
    await assert.rejects(() => t.sheet._saveCanvas(html, [], { history }));
    assert.deepEqual(t.stacks(), { undo: 0, redo: 0 });
    // sucesso
    history = t.sheet._captureHistory();
    await t.sheet._saveCanvas(html, [], { history });
    assert.deepEqual(t.stacks(), { undo: 1, redo: 0 });
    // sem layout ativo
    t.sheet._activeLayoutId = () => "inexistente";
    history = t.sheet._captureHistory();
    assert.equal(t.stacks().undo, 2);
    await t.sheet._saveCanvas(html, [], { history });
    assert.equal(t.stacks().undo, 1, "sem gravação, o passo é descartado");
  });
});

// ---- component-setting (retornos antecipados) e persistInteractionEditor (editor de interações) ----
const inspectorInput = (t, attrs, value = "") => {
  const inspector = document.createElement("div"); inspector.className = "nexus-component-inspector"; t.form.appendChild(inspector);
  const el = document.createElement("input"); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); el.value = value; inspector.appendChild(el);
  return el;
};

test("component-setting: caminho inválido (retorno antecipado) NÃO cria passo; valor válido cria 1; falha descarta", async () => {
  await silence(async () => {
    const t = await setup();
    t.sheet._selectedIds = new Set(["a"]);
    const bad = inspectorInput(t, { "data-component-setting": "customBinding" }, "../../__proto__");
    await jquery.trigger(bad, "change"); await tick();
    assert.deepEqual(t.stacks(), { undo: 0, redo: 0 }, "retorno antecipado sem passo");
    assert.equal(t.control.failNext, 0);
    const missing = inspectorInput(t, { "data-component-setting": "width" }, "150");
    t.sheet._currentLayout = { components: [{ id: "fantasma" }] }; t.sheet._selectedIds = new Set(["fantasma"]);
    await jquery.trigger(missing, "change"); await tick();
    assert.deepEqual(t.stacks(), { undo: 0, redo: 0 }, "componente fora do dado persistido: sem passo");
    t.sheet._currentLayout = structuredClone(t.flags.layouts.principal); t.sheet._selectedIds = new Set(["a"]);
    const good = inspectorInput(t, { "data-component-setting": "width" }, "150");
    t.control.failNext = 1;
    const before = JSON.stringify(t.flags.layouts);
    await jquery.trigger(good, "change").catch(() => {}); await tick();
    assert.deepEqual(t.stacks(), { undo: 0, redo: 0 }, "falha na gravação: sem passo");
    assert.equal(JSON.stringify(t.flags.layouts), before);
    await jquery.trigger(good, "change"); await tick();
    assert.deepEqual(t.stacks(), { undo: 1, redo: 0 });
    assert.equal(t.flags.layouts.principal.components[0].w, 150);
  });
});

const editorButton = (t, action, attrs = {}) => {
  const editor = document.createElement("div"); editor.className = "nexus-behavior-editor"; editor.dataset.interactionEditor = ""; editor.dataset.componentId = "a"; t.form.appendChild(editor);
  const button = document.createElement("button"); button.setAttribute("data-interaction-action", action); button.dataset.interactionAction = action; button.dataset.componentId = "a";
  for (const [k, v] of Object.entries(attrs)) button.dataset[k] = v;
  editor.appendChild(button); return button;
};

test("persistInteractionEditor: add-flow = 1 passo; falha = 0; comando recusado/sem fluxo/sem template = 0 e sem gravação", async () => {
  await silence(async () => {
    const t = await setup();
    const warnings = []; globalThis.ui = { notifications: { warn: m => warnings.push(m), info: () => {}, error: () => {} } };
    const before = JSON.stringify(t.flags.layouts);
    t.control.failNext = 1;
    await jquery.trigger(editorButton(t, "add-flow"), "click"); await tick();
    assert.deepEqual(t.stacks(), { undo: 0, redo: 0 }, "falha na gravação: sem passo");
    assert.equal(JSON.stringify(t.flags.layouts), before);
    assert.ok(warnings.length >= 1, "o usuário é avisado da falha");
    await jquery.trigger(editorButton(t, "add-flow"), "click"); await tick();
    assert.deepEqual(t.stacks(), { undo: 1, redo: 0 });
    assert.ok((t.flags.layouts.principal.components[0].interactions ?? []).length >= 1, "fluxo gravado");
    const afterOk = JSON.stringify(t.flags.layouts);
    await jquery.trigger(editorButton(t, "remove-flow", { interactionId: "nao-existe" }), "click"); await tick();
    await jquery.trigger(editorButton(t, "save-flow", { interactionId: "nao-existe" }), "click"); await tick();
    await jquery.trigger(editorButton(t, "add-library-flow", { templateId: "nao-existe" }), "click"); await tick();
    assert.deepEqual(t.stacks(), { undo: 1, redo: 0 }, "nenhuma entrada extra por comandos sem gravação");
    assert.equal(JSON.stringify(t.flags.layouts), afterOk, "dado intacto");
    delete globalThis.ui;
  });
});
