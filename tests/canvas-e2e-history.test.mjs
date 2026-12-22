import test from "node:test";
import assert from "node:assert/strict";
import { fire } from "./helpers/mini-dom.mjs";
import { mountCanvasGestureFixture } from "./helpers/canvas-gesture-fixture.mjs";

// PONTA A PONTA (em Node): activateCanvasInteractions REAL → gesto real (pointerdown/move/up) → `finish` →
// `NexusActorSheet._saveCanvas` REAL → `_writeLayouts` REAL (fila, merge, normalização) → ator em memória.
// Também reais: `_captureHistory`, `_discardHistory`, `_readLayouts`, `_setSelection`, `_restoreHistory`.
// AINDA SIMULADOS: mini-DOM (sem layout/estilo reais), jQuery (adaptador só com find().each), rAF síncrono,
// `render` da ficha, `_replace` (identidade), `CSS.escape`, `ui.notifications`, e o `Actor.update` do Foundry
// (ator em memória com falha injetável). NÃO é o Foundry 14.360.

const makeLayout = () => ({ id: "main", name: "Principal", width: 800, height: 800, snapEnabled: false, gridSize: 20,
  components: [{ id: "a", type: "custom-card", x: 100, y: 100, w: 100, h: 60, stackOrder: 0 }, { id: "b", type: "custom-card", x: 400, y: 100, w: 100, h: 60, stackOrder: 1 }], groups: [] });
const mount = () => mountCanvasGestureFixture({ layout: makeLayout(), realSheet: true });
const el = (fx, id) => fx.canvas.querySelector(`.nexus-component[data-id="${id}"]`);
const down = (fx, id, x, y) => fire(el(fx, id), "pointerdown", { pointerId: 1, clientX: x, clientY: y });
const move = (fx, x, y) => fire(fx.canvas, "pointermove", { pointerId: 1, clientX: x, clientY: y });
const settle = () => new Promise(resolve => setTimeout(resolve, 5));
const up = async (fx, x, y) => { fire(fx.canvas, "pointerup", { pointerId: 1, clientX: x, clientY: y }); await settle(); };
const persisted = (fx, id) => fx.real.flags.layouts.main.components.find(component => component.id === id);
const silence = async body => { const e = console.error; console.error = () => {}; try { return await body(); } finally { console.error = e; } };

test("arrastar: UMA captura, gravação real correta, estado anterior no desfazer, desfazer/refazer restauram", async () => {
  const fx = await mount();
  try {
    down(fx, "a", 150, 130); move(fx, 190, 130); await up(fx, 190, 130);
    assert.deepEqual(fx.real.calls, { captures: 1, saves: 1, writes: 1, discards: 0 });
    assert.equal(persisted(fx, "a").x, 140, "gravado");
    assert.equal(persisted(fx, "b").x, 400, "outros componentes intactos");
    assert.deepEqual(fx.real.stacks(), { undo: 1, redo: 0 });
    assert.equal(fx.sheet._undoStack[0].layouts.main.components.find(c => c.id === "a").x, 100, "estado anterior disponível");
    assert.equal(fx.notifications.length, 0);
    assert.equal(await fx.sheet._restoreHistory(fx.sheet._undoStack, fx.sheet._redoStack), true);
    assert.equal(persisted(fx, "a").x, 100, "desfazer devolve a posição original");
    assert.deepEqual(fx.real.stacks(), { undo: 0, redo: 1 });
    assert.equal(await fx.sheet._restoreHistory(fx.sheet._redoStack, fx.sheet._undoStack), true);
    assert.equal(persisted(fx, "a").x, 140, "refazer reaplica");
  } finally { fx.restore(); }
});

test("falha de gravação real: sem passo falso, pilhas preservadas, dado intacto, aviso único, tela restaurada; depois funciona", async () => {
  const fx = await mount();
  try {
    // histórico prévio: uma operação bem-sucedida e um refazer pendente
    down(fx, "b", 450, 130); move(fx, 470, 130); await up(fx, 470, 130);
    await fx.sheet._restoreHistory(fx.sheet._undoStack, fx.sheet._redoStack);
    fx.sheet._undoStack.push({ layouts: { main: makeLayout() }, active: "main" });
    const before = { undo: [...fx.sheet._undoStack], redo: [...fx.sheet._redoStack], data: JSON.stringify(fx.real.flags.layouts) };
    const callsBefore = { ...fx.real.calls };
    fx.real.control.failNext = 1;
    down(fx, "a", 150, 130); move(fx, 190, 130); await silence(() => up(fx, 190, 130));
    assert.equal(fx.real.calls.captures - callsBefore.captures, 1);
    assert.equal(fx.real.calls.writes - callsBefore.writes, 1, "tentou gravar uma vez");
    assert.deepEqual(fx.sheet._undoStack, before.undo, "desfazer exatamente como antes");
    assert.deepEqual(fx.sheet._redoStack, before.redo, "refazer exatamente como antes");
    assert.equal(JSON.stringify(fx.real.flags.layouts), before.data, "dado persistido intacto");
    assert.equal(fx.notifications.length, 1);
    assert.equal(el(fx, "a").style.left, "100px", "tela restaurada");
    // o fluxo se recupera: novo gesto grava e registra UM passo (espera > 380 ms para não contar como duplo clique)
    await new Promise(resolve => setTimeout(resolve, 400));
    const undoBefore = fx.sheet._undoStack.length;
    down(fx, "a", 150, 130); move(fx, 190, 130); await up(fx, 190, 130);
    assert.equal(persisted(fx, "a").x, 140);
    assert.equal(fx.sheet._undoStack.length, undoBefore + 1);
    assert.equal(fx.notifications.length, 1, "sem novos avisos");
  } finally { fx.restore(); }
});

test("clique sem movimento e gesto cancelado: nenhuma captura, nenhuma gravação, nada no ator", async () => {
  const fx = await mount();
  try {
    down(fx, "a", 150, 130); await up(fx, 150, 130);
    down(fx, "a", 150, 130); move(fx, 220, 130); fire(fx.canvas, "pointercancel", { pointerId: 1 }); await settle();
    assert.deepEqual(fx.real.calls, { captures: 0, saves: 0, writes: 0, discards: 0 });
    assert.equal(fx.real.control.updates, 0, "nenhuma chamada a actor.update");
    assert.deepEqual(fx.real.stacks(), { undo: 0, redo: 0 });
    assert.equal(persisted(fx, "a").x, 100);
    assert.equal(el(fx, "a").style.left, "100px", "cancelar devolve a posição");
  } finally { fx.restore(); }
});

test("teclado ponta a ponta: várias setas = 1 captura e 1 gravação real; falha = sem passo e posição restaurada", async () => {
  const fx = await mount();
  try {
    fx.sheet._selectedIds = new Set(["a"]); fx.sheet._nexusCanvasKeyboardFocus = true;
    const press = key => { const e = new KeyboardEvent("keydown", { key }); e.target = fx.canvas; return Promise.all([...(fx.handlers.get("keydown") ?? [])].map(h => h(e))); };
    const release = async () => { for (const h of [...(fx.handlers.get("keyup") ?? [])]) await h(new KeyboardEvent("keyup", { key: "ArrowRight" })); await settle(); };
    await press("ArrowRight"); await press("ArrowRight"); await release();
    assert.deepEqual(fx.real.calls, { captures: 1, saves: 1, writes: 1, discards: 0 });
    assert.equal(persisted(fx, "a").x, 120);
    assert.deepEqual(fx.real.stacks(), { undo: 1, redo: 0 });
    fx.real.control.failNext = 1;
    await press("ArrowRight"); await silence(release);
    assert.equal(persisted(fx, "a").x, 120, "falha: dado intacto");
    assert.deepEqual(fx.real.stacks(), { undo: 1, redo: 0 }, "sem passo falso");
    assert.equal(el(fx, "a").style.left, "120px", "posição visual restaurada ao estado persistido");
    assert.equal(fx.notifications.length, 1);
  } finally { fx.restore(); }
});
