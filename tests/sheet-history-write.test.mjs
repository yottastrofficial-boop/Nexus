import test from "node:test";
import assert from "node:assert/strict";
import { mountSheetHistoryFixture } from "./helpers/sheet-history-fixture.mjs";

// Mecanismo central: `_writeLayouts(..., { history })` descarta a captura de histórico quando a gravação falha.
// Executa o código real de _readLayouts/_writeLayouts/_captureHistory/_discardHistory com ator em memória.

const component = (id, x = 0) => ({ id, type: "custom-card", x, y: 0, w: 100, h: 60, z: 0, stackOrder: 0 });
const baseLayouts = () => ({ principal: { id: "principal", width: 800, height: 800, components: [component("a"), component("b", 120)], groups: [] } });
const withFixture = async body => { const fx = await mountSheetHistoryFixture({ layouts: baseLayouts() }); try { return await body(fx); } finally { fx.restore(); } };
const silence = async body => { const original = console.error; console.error = () => {}; try { return await body(); } finally { console.error = original; } };

test("gravação bem-sucedida com histórico: uma entrada em desfazer com o estado ANTERIOR, refazer limpo", async () => {
  await withFixture(async fx => {
    fx.sheet._redoStack = [{ layouts: {}, active: "principal" }];
    const layouts = await fx.sheet._readLayouts();
    layouts.principal.components.push(component("c", 300));
    const history = fx.sheet._captureHistory();
    await fx.sheet._writeLayouts(layouts, "principal", { history });
    assert.deepEqual(fx.stacks(), { undo: 1, redo: 0 });
    assert.equal(fx.sheet._undoStack[0].layouts.principal.components.length, 2, "o desfazer guarda o estado anterior");
    assert.equal(fx.layout().components.length, 3, "dado gravado");
  });
});

test("falha DURANTE a gravação: sem entrada falsa, refazer preservado, dado intacto, erro propagado", async () => {
  await withFixture(async fx => {
    const redo = [{ layouts: { principal: {} }, active: "principal" }];
    fx.sheet._redoStack = redo;
    const layouts = await fx.sheet._readLayouts();
    layouts.principal.components.push(component("c", 300));
    const history = fx.sheet._captureHistory();
    fx.control.failNext = 1;
    await assert.rejects(() => fx.sheet._writeLayouts(layouts, "principal", { history }), /falha simulada/);
    assert.deepEqual(fx.stacks(), { undo: 0, redo: 1 });
    assert.equal(fx.sheet._redoStack, redo, "mesma pilha de refazer restaurada");
    assert.equal(fx.layout().components.length, 2, "nada foi persistido");
    assert.equal(fx.control.updates.length, 0);
  });
});

test("a fila de gravação continua funcional depois de uma falha (próxima gravação funciona e registra histórico)", async () => {
  await withFixture(async fx => {
    const failed = await fx.sheet._readLayouts();
    failed.principal.components.push(component("falha"));
    fx.control.failNext = 1;
    await assert.rejects(() => fx.sheet._writeLayouts(failed, "principal", { history: fx.sheet._captureHistory() }));
    const next = await fx.sheet._readLayouts();
    assert.equal(next.principal.components.length, 2, "a leitura seguinte não enxerga a gravação que falhou");
    next.principal.components.push(component("ok", 400));
    await fx.sheet._writeLayouts(next, "principal", { history: fx.sheet._captureHistory() });
    assert.deepEqual(fx.stacks(), { undo: 1, redo: 0 });
    assert.deepEqual(fx.layout().components.map(c => c.id), ["a", "b", "ok"]);
  });
});

test("gravação sem token de histórico não mexe nas pilhas (comportamento anterior preservado)", async () => {
  await withFixture(async fx => {
    fx.sheet._undoStack = [{ layouts: {}, active: "principal" }];
    const layouts = await fx.sheet._readLayouts();
    layouts.principal.components.push(component("c"));
    fx.control.failNext = 1;
    await assert.rejects(() => fx.sheet._writeLayouts(layouts, "principal"));
    assert.equal(fx.sheet._undoStack.length, 1, "sem token, nada é descartado");
  });
});

test("se outra captura ocorreu depois, a captura anterior NÃO descarta a mais nova", async () => {
  await withFixture(async fx => {
    const layouts = await fx.sheet._readLayouts();
    const first = fx.sheet._captureHistory();
    const second = fx.sheet._captureHistory();
    fx.control.failNext = 1;
    await assert.rejects(() => fx.sheet._writeLayouts(layouts, "principal", { history: first }));
    assert.equal(fx.sheet._undoStack.at(-1), second.entry, "o passo mais novo é preservado");
  });
});

test("desfazer e refazer continuam coerentes após operação com histórico", async () => {
  await withFixture(async fx => {
    const layouts = await fx.sheet._readLayouts();
    layouts.principal.components.push(component("c", 300));
    await fx.sheet._writeLayouts(layouts, "principal", { history: fx.sheet._captureHistory() });
    assert.equal(fx.layout().components.length, 3);
    assert.equal(await fx.sheet._restoreHistory(fx.sheet._undoStack, fx.sheet._redoStack), true);
    assert.equal(fx.layout().components.length, 2, "desfazer restaura");
    assert.deepEqual(fx.stacks(), { undo: 0, redo: 1 });
    assert.equal(await fx.sheet._restoreHistory(fx.sheet._redoStack, fx.sheet._undoStack), true);
    assert.equal(fx.layout().components.length, 3, "refazer reaplica");
  });
});

// Guarda estrutural (texto, não comportamento): toda captura precisa guardar o token para poder ser descartada.
// Complementa os testes comportamentais acima; não os substitui.
test("nenhuma chamada a _captureHistory() descarta o token retornado", async () => {
  const { readFile, readdir } = await import("node:fs/promises");
  const dir = new URL("../scripts/sheets/", import.meta.url);
  const offenders = [];
  for (const name of await readdir(dir)) {
    if (!name.endsWith(".js")) continue;
    const lines = (await readFile(new URL(name, dir), "utf8")).split("\n");
    lines.forEach((line, index) => {
      if (/_captureHistory\??\.?\(\)/.test(line) && !/(const|let)\s+\w+\s*=|\w+\s*=\s*sheet\._captureHistory|_captureHistory\(\)\s*\{|^\s*(\/\/|\*|\/\*\*)/.test(line)) offenders.push(`${name}:${index + 1}`);
    });
  }
  assert.deepEqual(offenders, [], "capturas sem token: " + offenders.join(", "));
});

// Falhas durante desfazer/refazer (`_restoreHistory` real + ator em memória com falha injetável).
test("_restoreHistory: falha de gravação mantém as DUAS pilhas e o dado; novo desfazer funciona depois", async () => {
  await withFixture(async fx => {
    const layouts = await fx.sheet._readLayouts();
    layouts.principal.components.push(component("c", 300));
    await fx.sheet._writeLayouts(layouts, "principal", { history: fx.sheet._captureHistory() });
    const undoBefore = [...fx.sheet._undoStack], redoBefore = [...fx.sheet._redoStack];
    const persisted = JSON.stringify(fx.flags.layouts);
    fx.control.failNext = 1;
    await assert.rejects(() => fx.sheet._restoreHistory(fx.sheet._undoStack, fx.sheet._redoStack), /falha simulada/);
    assert.deepEqual(fx.sheet._undoStack, undoBefore);
    assert.deepEqual(fx.sheet._redoStack, redoBefore);
    assert.equal(JSON.stringify(fx.flags.layouts), persisted, "dado persistido intacto");
    assert.equal(await fx.sheet._restoreHistory(fx.sheet._undoStack, fx.sheet._redoStack), true, "a fila não ficou travada");
    assert.equal(fx.layout().components.length, 2);
    assert.deepEqual(fx.stacks(), { undo: 0, redo: 1 });
  });
});

test("_restoreHistory: falha ao REFAZER mantém as pilhas; refazer depois da falha reaplica", async () => {
  await withFixture(async fx => {
    const layouts = await fx.sheet._readLayouts();
    layouts.principal.components.push(component("c", 300));
    await fx.sheet._writeLayouts(layouts, "principal", { history: fx.sheet._captureHistory() });
    await fx.sheet._restoreHistory(fx.sheet._undoStack, fx.sheet._redoStack);
    fx.control.failNext = 1;
    await assert.rejects(() => fx.sheet._restoreHistory(fx.sheet._redoStack, fx.sheet._undoStack));
    assert.deepEqual(fx.stacks(), { undo: 0, redo: 1 });
    assert.equal(fx.layout().components.length, 2);
    await fx.sheet._restoreHistory(fx.sheet._redoStack, fx.sheet._undoStack);
    assert.equal(fx.layout().components.length, 3);
    assert.deepEqual(fx.stacks(), { undo: 1, redo: 0 });
  });
});

test("_restoreHistory: duas restaurações simultâneas, a 1ª falha — a 2ª continua coerente (fila serializada)", async () => {
  await withFixture(async fx => {
    for (const x of [300, 400]) {
      const layouts = await fx.sheet._readLayouts();
      layouts.principal.components.push(component(`c${x}`, x));
      await fx.sheet._writeLayouts(layouts, "principal", { history: fx.sheet._captureHistory() });
    }
    fx.control.failNext = 1;
    const first = fx.sheet._restoreHistory(fx.sheet._undoStack, fx.sheet._redoStack);
    const second = fx.sheet._restoreHistory(fx.sheet._undoStack, fx.sheet._redoStack);
    await assert.rejects(() => first);
    assert.equal(await second, true);
    assert.equal(fx.layout().components.length, 3, "apenas um passo foi desfeito");
    assert.deepEqual(fx.stacks(), { undo: 1, redo: 1 });
  });
});
