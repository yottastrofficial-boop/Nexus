import test from "node:test";
import assert from "node:assert/strict";
import { loadActorSheetFixture } from "./helpers/actor-sheet-fixture.mjs";
import { createJQueryRecorder } from "./helpers/jquery-recorder.mjs";

// Executa o código de PRODUÇÃO de: NexusActorSheet.activateListeners → activateActorSheetListeners (1300+ linhas),
// activateActorSheetResourceListeners, createActorSheetResourceValueEditor, serializeActorPropertyWrite e os métodos
// _refreshBoundComponentsSafely/_refreshBoundComponents/_componentContext/_onClose da ficha.
// Simulados: mini-DOM, adaptador jQuery (registra/despacha `.on`, sem bubbling nativo), Hooks, ator (update em memória)
// e as etapas de canvas/painéis flutuantes da ficha. Isto NÃO é o Foundry 14.360.

const jquery = createJQueryRecorder();
const fixture = await loadActorSheetFixture({ miniDom: true, $: jquery.$ });
test.after(() => fixture.restore());
const { document } = fixture.dom;
const flushTimers = () => new Promise(resolve => setTimeout(resolve, 0));
const silenceErrors = async body => { const original = console.error; console.error = () => {}; try { return await body(); } finally { console.error = original; } };

let sequence = 0;
const make = (tag, props = {}, parent = null) => {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "class") element.className = value;
    else if (key === "data") Object.assign(element.dataset, value);
    else if (key === "attrs") for (const [name, attr] of Object.entries(value)) element.setAttribute(name, attr);
    else element[key] = value;
  }
  parent?.appendChild(element);
  return element;
};

const setup = async ({ updateImpl } = {}) => {
  jquery.reset();
  fixture.hooks.warnings.length = 0;
  document.body.childNodes.slice().forEach(node => document.body.removeChild(node));
  const form = make("div", { class: "nexus-sheet" }, document.body);
  const card = make("div", { class: "nexus-component", data: { id: "c1" } }, form);
  const values = make("div", { class: "nexus-resource-values" }, card);
  const current = make("strong", { textContent: "10" }, values);
  const max = make("strong", { textContent: "20" }, values);
  const input = make("input", { value: "10", attrs: { "data-config-current-value": "" } }, form);
  const sliderCard = make("div", { class: "nexus-component", data: { id: "c2", actionType: "resource-slider" } }, form);
  make("div", { class: "nexus-resource-bar" }, sliderCard);
  const sliderValues = make("div", { class: "nexus-resource-values" }, sliderCard);
  const sliderCurrent = make("strong", { textContent: "10" }, sliderValues);
  const slider = make("input", { value: "10", min: "0", max: "20", attrs: { "data-resource-slider": "" } }, sliderCard);

  const updates = [];
  const actor = {
    id: "a1", name: "Ator", flags: {}, getFlag: () => undefined,
    system: { resources: { pv: { value: 10, max: 20 } } },
    async update(data, options) {
      if (updateImpl) await updateImpl(data, options);
      updates.push({ data, options });
      for (const [key, value] of Object.entries(data)) { const parts = key.split("."); const last = parts.pop(); parts.reduce((o, p) => o[p], actor)[last] = value; }
    }
  };
  const component = { id: "c1", type: "pv", dataPath: "resources.pv" };
  const layouts = { main: { components: [component] } };
  const sheet = new fixture.NexusActorSheet({}); // construtor real: cria o estado de interação (_selectedIds etc.)
  Object.assign(sheet, {
    actor, id: `sheet-${++sequence}`, rendered: true, element: form, _mode: "config", _nexusRenderGeneration: 1,
    _currentLayout: { components: [component] },
    _readLayouts: async () => layouts, _activeLayoutId: () => "main",
    _mountFloatingUI() {}, _activateCanvas() {}
  });
  sheet.activateListeners(jquery.$(form));
  sheet._selectedIds = new Set(["c1"]); // o Inspetor edita o componente selecionado
  return { sheet, actor, updates, form, card, current, max, input, slider, sliderCurrent };
};
const typeValue = (input, value) => { input.value = String(value); return jquery.trigger(input, "input"); };

test("activateListeners real instala os handlers (delegados e diretos) sem lançar", async () => {
  const { sheet } = await setup();
  assert.ok(jquery.count() > 50, "dezenas de vínculos registrados pelo código real");
  assert.ok(jquery.count(sheet._nexusInspectorNamespace) > 10, "handlers delegados no namespace da ficha");
  assert.equal(typeof sheet._nexusPendingResourceValueSavesCleanup, "function");
});

test("digitar: prévia imediata na ficha, ator intacto, nada gravado antes do debounce", async () => {
  const { actor, updates, current, max, sheet } = await setup();
  await typeValue(sheet.element.querySelector("[data-config-current-value]"), 7);
  assert.equal(current.textContent, "7", "prévia síncrona via listener → editor → _refreshBoundComponentsSafely");
  assert.equal(max.textContent, "20");
  assert.equal(actor.system.resources.pv.value, 10);
  assert.equal(updates.length, 0);
  await sheet._nexusPendingResourceValueSavesCleanup(); // limpa o timer pendente do teste
});

test("confirmar (change): grava o valor correto com render:false e a ficha mostra o valor salvo", async () => {
  const { actor, updates, current, input } = await setup();
  await typeValue(input, 7);
  await jquery.trigger(input, "change");
  await flushTimers();
  assert.deepEqual(updates.map(item => item.data), [{ "system.resources.pv.value": 7 }]);
  assert.deepEqual(updates[0].options, { render: false });
  assert.equal(actor.system.resources.pv.value, 7);
  assert.equal(current.textContent, "7");
  assert.deepEqual(fixture.hooks.warnings, [], "fluxo normal sem nenhuma falha visual (o refresh completo roda no mini-DOM)");
});

test("perda de foco (focusout) também grava", async () => {
  const { updates, input } = await setup();
  await typeValue(input, 12);
  await jquery.trigger(input, "focusout");
  await flushTimers();
  assert.equal(updates.length, 1);
  assert.equal(updates[0].data["system.resources.pv.value"], 12);
});

test("valor não numérico é ignorado: sem prévia e sem gravação", async () => {
  const { updates, current, input } = await setup();
  await typeValue(input, "abc");
  await jquery.trigger(input, "change");
  await flushTimers();
  assert.equal(current.textContent, "10");
  assert.equal(updates.length, 0);
});

test("falha na persistência: rollback restaura o valor persistido na ficha", async () => {
  const { actor, current, input } = await setup({ updateImpl: async () => { throw new Error("falha ao gravar"); } });
  await silenceErrors(async () => {
    await typeValue(input, 7);
    assert.equal(current.textContent, "7");
    await jquery.trigger(input, "change");
    await flushTimers();
  });
  assert.equal(actor.system.resources.pv.value, 10);
  assert.equal(current.textContent, "10", "interface volta ao valor persistido, sem ficar em 7");
  assert.deepEqual(fixture.hooks.warnings, [], "o rollback em si não falha");
});

test("falha na atualização visual não bloqueia a gravação", async () => {
  const { sheet, actor, updates, input } = await setup();
  await typeValue(input, 7);
  sheet._componentContext = () => { throw new Error("falha visual"); };
  await silenceErrors(async () => { await jquery.trigger(input, "change"); await flushTimers(); });
  assert.equal(actor.system.resources.pv.value, 7);
  assert.equal(updates.length, 1);
  assert.equal(fixture.hooks.warnings.length, 2, "avisos: prévia do change e atualização pós-gravação; nenhum bloqueia a gravação");
});

test("nova renderização: o namespace é limpo antes de registrar de novo e a gravação ocorre uma única vez", async () => {
  const { sheet, updates, input, form } = await setup();
  const before = jquery.count(sheet._nexusInspectorNamespace);
  sheet.activateListeners(jquery.$(form));
  assert.equal(jquery.count(sheet._nexusInspectorNamespace), before, "sem handlers delegados duplicados");
  await typeValue(input, 9);
  await jquery.trigger(input, "change");
  await flushTimers();
  assert.equal(updates.length, 1);
});

test("fechar: grava a edição pendente, remove os handlers e eventos antigos não agem mais", async () => {
  const { sheet, actor, updates, current, input } = await setup();
  await typeValue(input, 7);
  assert.equal(updates.length, 0);
  sheet._onClose({});
  await flushTimers();
  assert.equal(updates.length, 1, "edição pendente não é perdida ao fechar (flush no cleanup)");
  assert.equal(actor.system.resources.pv.value, 7);
  assert.equal(jquery.count(sheet._nexusInspectorNamespace), 0, "$(document).off removeu os delegados");
  const shown = current.textContent;
  await typeValue(input, 15);
  await jquery.trigger(input, "change");
  await flushTimers();
  assert.equal(current.textContent, shown, "nenhuma prévia após o fechamento");
  assert.equal(updates.length, 1, "nenhuma gravação após o fechamento");
});

test("slider do modo de jogo: input atualiza a prévia no card sem gravar", async () => {
  const { sheet, updates, slider, sliderCurrent } = await setup();
  sheet._mode = "play";
  slider.value = "14";
  await jquery.trigger(slider, "input");
  assert.equal(sliderCurrent.textContent, "14");
  assert.equal(updates.length, 0, "a gravação do slider só ocorre no evento change");
});

test("gravação concluída depois de a ficha perder o elemento (fechada) não lança nem tenta atualizar a tela", async () => {
  const { sheet, actor, updates, input, current } = await setup();
  await typeValue(input, 7);
  sheet.element = null; // o ApplicationV2 descarta o elemento ao fechar
  await silenceErrors(async () => { sheet._onClose({}); await flushTimers(); });
  assert.equal(actor.system.resources.pv.value, 7, "a edição pendente ainda é gravada");
  assert.equal(updates.length, 1);
  assert.equal(current.textContent, "7", "o DOM antigo não é mexido após o fechamento");
  assert.deepEqual(fixture.hooks.warnings, [], "sem aviso falso de falha visual");
});
