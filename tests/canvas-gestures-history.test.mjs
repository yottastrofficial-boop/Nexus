import test from "node:test";
import assert from "node:assert/strict";
import { fire } from "./helpers/mini-dom.mjs";
import { mountCanvasGestureFixture } from "./helpers/canvas-gesture-fixture.mjs";

// Executa o código REAL de activateCanvasInteractions (ponteiro, teclado, soltar, Ctrl+Z) sobre o mini-DOM.
// Simulados: a ficha (registrador mínimo com `_saveCanvas`/`_writeLayouts`/histórico falsos que seguem o contrato
// "falha ⇒ descarta o token" já testado na ficha real em sheet-history-*.test.mjs), rAF síncrono e geometria do
// elemento. Valida a FIAÇÃO do canvas: quando captura, o que repassa à gravação e o que faz em cancelamento/falha.
// NÃO é o Foundry 14.360.

const makeLayout = () => ({ id: "main", width: 800, height: 800, snapEnabled: false, gridSize: 20,
  components: [{ id: "a", type: "custom-card", x: 100, y: 100, w: 100, h: 60, stackOrder: 0 }, { id: "b", type: "custom-card", x: 400, y: 100, w: 100, h: 60, stackOrder: 1 }], groups: [] });
const mount = async options => mountCanvasGestureFixture({ layout: makeLayout(), ...options });
const el = (fx, id) => fx.canvas.querySelector(`.nexus-component[data-id="${id}"]`);
const down = (fx, id, x, y, extra = {}) => fire(el(fx, id), "pointerdown", { pointerId: 1, clientX: x, clientY: y, ...extra });
const move = (fx, x, y) => fire(fx.canvas, "pointermove", { pointerId: 1, clientX: x, clientY: y });
const up = async (fx, x, y) => { const event = fire(fx.canvas, "pointerup", { pointerId: 1, clientX: x, clientY: y }); await new Promise(r => setTimeout(r, 0)); return event; };
// Rejeições de listeners assíncronos (comportamento do navegador: erro não tratado) são coletadas em vez de derrubar o teste.
const collectRejections = async body => {
  const seen = [];
  const handler = reason => seen.push(reason);
  const previous = process.listeners("unhandledRejection");
  process.removeAllListeners("unhandledRejection");
  process.on("unhandledRejection", handler);
  try { await body(); await new Promise(r => setTimeout(r, 5)); } finally {
    process.off("unhandledRejection", handler);
    for (const listener of previous) process.on("unhandledRejection", listener);
  }
  return seen;
};
const silence = async body => { const e = console.error; console.error = () => {}; try { return await body(); } finally { console.error = e; } };

test("arrastar componente: UMA captura, token repassado a _saveCanvas, posição visual atualizada", async () => {
  const fx = await mount();
  try {
    down(fx, "a", 150, 130); move(fx, 190, 130); await up(fx, 190, 130);
    assert.equal(fx.history.length, 1);
    assert.equal(fx.saves.length, 1);
    assert.deepEqual(fx.saves[0].touched, ["a"]);
    assert.equal(fx.saves[0].history.entry, fx.history[0], "o token da captura vai para a gravação");
    assert.equal(el(fx, "a").style.left, "140px");
  } finally { fx.restore(); }
});

test("clique sem mover e gesto cancelado: nenhuma captura, nenhuma gravação", async () => {
  const fx = await mount();
  try {
    down(fx, "a", 150, 130); await up(fx, 150, 130);
    assert.equal(fx.history.length, 0); assert.equal(fx.saves.length, 0);
    down(fx, "a", 150, 130); move(fx, 220, 130);
    fire(fx.canvas, "pointercancel", { pointerId: 1 });
    await new Promise(r => setTimeout(r, 0));
    assert.equal(fx.history.length, 0, "cancelar não deixa passo");
    assert.equal(fx.saves.length, 0);
  } finally { fx.restore(); }
});

test("arrastar com falha na gravação: nenhuma rejeição solta, UM aviso, sem passo falso, geometria e seleção preservadas", async () => {
  const fx = await mount({ saveFails: true });
  try {
    down(fx, "a", 150, 130); move(fx, 190, 130);
    assert.equal(el(fx, "a").style.left, "140px", "durante o gesto a tela acompanha o ponteiro");
    const rejections = await collectRejections(() => silence(async () => { await up(fx, 190, 130); }));
    assert.deepEqual(rejections, [], "nenhuma rejeição sem tratamento");
    assert.equal(fx.saves.length, 1, "tentou gravar");
    assert.equal(fx.notifications.length, 1);
    assert.match(fx.notifications[0], /Não foi possível salvar a alteração no Canvas/);
    assert.equal(fx.history.length, 0, "nenhuma entrada falsa em desfazer");
    assert.equal(el(fx, "a").style.left, "100px", "geometria anterior restaurada: a tela não sugere sucesso");
    assert.deepEqual([...fx.sheet._selectedIds], ["a"], "seleção preservada");
    assert.equal(fx.layout.components[0].x, 100, "dado do layout intacto");
  } finally { fx.restore(); }
});

test("arrastar com sucesso: nenhum aviso de erro e UMA captura", async () => {
  const ok = await mount();
  try {
    down(ok, "a", 150, 130); move(ok, 190, 130); await up(ok, 190, 130);
    assert.equal(ok.notifications.length, 0, "sucesso não notifica erro");
    assert.equal(ok.history.length, 1);
    assert.equal(el(ok, "a").style.left, "140px");
  } finally { ok.restore(); }
});

test("falha já comunicada por outra camada (erro marcado) não gera aviso duplicado", async () => {
  const fx = await mount({ saveFails: true });
  try {
    const original = fx.sheet._saveCanvas;
    fx.sheet._saveCanvas = async (...args) => { try { await original(...args); } catch (error) { error.nexusUserNotified = true; throw error; } };
    down(fx, "a", 150, 130); move(fx, 190, 130);
    await collectRejections(() => silence(async () => { await up(fx, 190, 130); }));
    assert.equal(fx.notifications.length, 0);
    assert.equal(el(fx, "a").style.left, "100px", "mesmo sem novo aviso, a tela volta ao estado persistido");
  } finally { fx.restore(); }
});

test("teclado: várias setas = UMA captura e UMA gravação ao soltar; sem movimento = sem passo", async () => {
  const fx = await mount();
  try {
    fx.sheet._selectedIds = new Set(["a"]);
    const press = key => { const e = new KeyboardEvent("keydown", { key }); e.target = fx.canvas; return Promise.all([...(fx.handlers.get("keydown") ?? [])].map(h => h(e))); };
    await press("ArrowRight"); await press("ArrowRight"); await press("ArrowDown");
    assert.equal(fx.history.length, 1, "uma captura para toda a sequência");
    assert.equal(fx.saves.length, 0, "ainda não gravou");
    for (const h of [...(fx.handlers.get("keyup") ?? [])]) await h(new KeyboardEvent("keyup", { key: "ArrowRight" }));
    await new Promise(r => setTimeout(r, 0));
    assert.equal(fx.saves.length, 1);
    assert.deepEqual(fx.saves[0].touched, ["a"]);
    assert.equal(fx.saves[0].history.entry, fx.history[0]);
    assert.equal(el(fx, "a").style.left, "120px");
  } finally { fx.restore(); }
});

test("teclado com seleção bloqueada: nenhuma captura", async () => {
  const fx = await mount();
  try {
    el(fx, "a").classList.add("is-locked");
    fx.sheet._selectedIds = new Set(["a"]);
    const e = new KeyboardEvent("keydown", { key: "ArrowLeft" }); e.target = fx.canvas;
    for (const h of [...(fx.handlers.get("keydown") ?? [])]) await h(e);
    assert.equal(fx.history.length, 0);
  } finally { fx.restore(); }
});

const drop = async (fx, { type = "custom-card", x = 300, y = 300 } = {}) => {
  fx.sheet._nexusDraggedComponentType = type;
  const event = fire(fx.canvas, "drop", { clientX: x, clientY: y });
  await new Promise(r => setTimeout(r, 0));
  return event;
};

test("soltar componente: sucesso = 1 captura e gravação com token; tipo inválido = nada", async () => {
  const fx = await mount();
  try {
    await drop(fx, { type: "tipo-invalido" });
    assert.equal(fx.history.length, 0); assert.deepEqual(fx.events.filter(e => e === "write"), []);
    await drop(fx);
    assert.equal(fx.history.length, 1);
    assert.equal(fx.writes.length, 1);
    assert.equal(fx.writes[0].components.length, 3);
    assert.equal(fx.events.filter(e => e === "discard").length, 0);
  } finally { fx.restore(); }
});

test("soltar componente com falha na gravação: UM aviso, sem rejeição solta, sem passo falso, seleção e render preservados", async () => {
  const fx = await mount({ saveFails: true });
  try {
    fx.sheet._selectedIds = new Set(["b"]);
    let renders = 0; fx.sheet.render = () => { renders++; };
    const rejections = await collectRejections(() => silence(() => drop(fx)));
    assert.deepEqual(rejections, []);
    assert.equal(fx.notifications.length, 1);
    assert.match(fx.notifications[0], /Não foi possível adicionar o componente/);
    assert.equal(fx.history.length, 0);
    assert.deepEqual([...fx.sheet._selectedIds], ["b"], "seleção anterior preservada (o novo componente não foi criado)");
    assert.equal(renders, 0, "nenhum render de sucesso");
    assert.ok(fx.events.includes("write"));
  } finally { fx.restore(); }
});

test("soltar componente com sucesso: seleciona o novo componente, renderiza e não notifica erro", async () => {
  const fx = await mount();
  try {
    let renders = 0; fx.sheet.render = () => { renders++; };
    await drop(fx);
    assert.equal(fx.notifications.length, 0);
    assert.equal(renders, 1);
    assert.equal(fx.sheet._selectedIds.size, 1);
    assert.ok(![...fx.sheet._selectedIds].some(id => ["a", "b"].includes(id)));
  } finally { fx.restore(); }
});

test("teclado com falha na gravação: UM aviso, sem rejeição solta, posição restaurada, sem passo falso", async () => {
  const fx = await mount({ saveFails: true });
  try {
    fx.sheet._selectedIds = new Set(["a"]);
    const press = key => { const e = new KeyboardEvent("keydown", { key }); e.target = fx.canvas; return Promise.all([...(fx.handlers.get("keydown") ?? [])].map(h => h(e))); };
    const rejections = await collectRejections(() => silence(async () => {
      await press("ArrowRight");
      for (const h of [...(fx.handlers.get("keyup") ?? [])]) await h(new KeyboardEvent("keyup", { key: "ArrowRight" }));
    }));
    assert.deepEqual(rejections, []);
    assert.equal(fx.notifications.length, 1);
    assert.match(fx.notifications[0], /movimentação no Canvas/);
    assert.equal(el(fx, "a").style.left, "100px");
    assert.equal(fx.history.length, 0);
  } finally { fx.restore(); }
});

test("Ctrl+Z / Ctrl+Y: restauração que falha não escapa do atalho; avisa o usuário e devolve o foco", async () => {
  const fx = await mount();
  try {
    fx.sheet._restoreHistory = async () => { throw new Error("falha simulada"); };
    for (const [key, shiftKey] of [["z", false], ["z", true], ["y", false]]) {
      const e = new KeyboardEvent("keydown", { key, ctrlKey: true, shiftKey }); e.target = fx.canvas;
      await silence(async () => { for (const h of [...(fx.handlers.get("keydown") ?? [])]) await h(e); });
    }
    assert.equal(fx.notifications.length, 3);
    assert.match(fx.notifications[0], /histórico foi mantido/);
    let calls = 0;
    fx.sheet._restoreHistory = async (stack, other) => { calls++; assert.ok(stack === fx.sheet._undoStack && other === fx.sheet._redoStack); return true; };
    const e = new KeyboardEvent("keydown", { key: "z", ctrlKey: true }); e.target = fx.canvas;
    for (const h of [...(fx.handlers.get("keydown") ?? [])]) await h(e);
    assert.equal(calls, 1, "caminho feliz preservado: Ctrl+Z desfaz da pilha de desfazer para a de refazer");
  } finally { fx.restore(); }
});
