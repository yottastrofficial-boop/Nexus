import test from "node:test";
import assert from "node:assert/strict";
import { mountSheetHistoryFixture } from "./helpers/sheet-history-fixture.mjs";

// Operações reais da ficha (lote 2): sucesso grava 1 passo; no-op/falha antes da gravação NÃO cria passo;
// falha DURANTE a gravação descarta o passo. Código real de _readLayouts/_writeLayouts/_captureHistory.

const cmp = (id, x = 0) => ({ id, type: "custom-card", x, y: 0, w: 100, h: 60, z: 0, stackOrder: 0 });
const layouts = () => ({ principal: { id: "principal", width: 800, height: 800, gridSize: 20, components: [cmp("a"), cmp("b", 120)], groups: [] } });
const run = async body => {
  const fx = await mountSheetHistoryFixture({ layouts: layouts() });
  const err = console.error; console.error = () => {};
  try { return await body(fx); } finally { console.error = err; fx.restore(); }
};
const snapshotData = fx => JSON.stringify(fx.flags.layouts);

test("_updateLayoutSetting: sucesso cria 1 passo e grava o dado", async () => {
  await run(async fx => {
    await fx.sheet._updateLayoutSetting({ dataset: { layoutSetting: "gridSize" }, value: "40" });
    assert.deepEqual(fx.stacks(), { undo: 1, redo: 0 });
    assert.equal(fx.layout().gridSize, 40);
    assert.equal(fx.sheet._undoStack[0].layouts.principal.gridSize, 20);
  });
});

test("_updateLayoutSetting: width/height não grava e NÃO cria passo falso", async () => {
  await run(async fx => {
    fx.sheet._redoStack = [{ layouts: {}, active: "principal" }];
    const before = snapshotData(fx);
    await fx.sheet._updateLayoutSetting({ dataset: { layoutSetting: "width" }, value: "900" });
    assert.deepEqual(fx.stacks(), { undo: 0, redo: 1 });
    assert.equal(snapshotData(fx), before);
    assert.equal(fx.control.updates.length, 0);
  });
});

test("_updateLayoutSetting: falha na gravação descarta o passo, preserva refazer e dado", async () => {
  await run(async fx => {
    fx.sheet._redoStack = [{ layouts: {}, active: "principal" }];
    const before = snapshotData(fx);
    fx.control.failNext = 1;
    await assert.rejects(() => fx.sheet._updateLayoutSetting({ dataset: { layoutSetting: "gridSize" }, value: "40" }));
    assert.deepEqual(fx.stacks(), { undo: 0, redo: 1 });
    assert.equal(snapshotData(fx), before);
  });
});

test("_updateComponentSetting: sucesso = 1 passo; sem seleção/componente inexistente = nenhum passo", async () => {
  await run(async fx => {
    const input = { dataset: { componentSetting: "width" }, value: "150" };
    fx.sheet._selectedIds = new Set();
    await fx.sheet._updateComponentSetting(input);
    fx.sheet._selectedIds = new Set(["inexistente"]);
    await fx.sheet._updateComponentSetting(input);
    assert.deepEqual(fx.stacks(), { undo: 0, redo: 0 }, "retornos antecipados não deixam passo");
    fx.sheet._selectedIds = new Set(["a"]);
    await fx.sheet._updateComponentSetting(input);
    assert.deepEqual(fx.stacks(), { undo: 1, redo: 0 });
    assert.equal(fx.layout().components.find(c => c.id === "a").w, 150);
  });
});

test("_updateComponentSetting: falha na gravação descarta o passo", async () => {
  await run(async fx => {
    fx.sheet._selectedIds = new Set(["a"]);
    const before = snapshotData(fx);
    fx.control.failNext = 1;
    await assert.rejects(() => fx.sheet._updateComponentSetting({ dataset: { componentSetting: "width" }, value: "150" }));
    assert.deepEqual(fx.stacks(), { undo: 0, redo: 0 });
    assert.equal(snapshotData(fx), before);
  });
});

test("_addComponentsBatch: tipo inválido em todos = sem gravação e sem passo; sucesso = 1 passo; falha na gravação = 0 passo", async () => {
  await run(async fx => {
    const result = await fx.sheet._addComponentsBatch([{ type: "tipo-que-nao-existe" }]);
    assert.deepEqual(result.ids, []);
    assert.equal(result.failures.length, 1);
    assert.deepEqual(fx.stacks(), { undo: 0, redo: 0 }, "nenhuma entrada falsa");
    assert.equal(fx.control.updates.length, 0);

    fx.control.failNext = 1;
    const before = snapshotData(fx);
    await assert.rejects(() => fx.sheet._addComponentsBatch([{ type: "custom-card" }]));
    assert.deepEqual(fx.stacks(), { undo: 0, redo: 0 });
    assert.equal(snapshotData(fx), before);

    const ok = await fx.sheet._addComponentsBatch([{ type: "custom-card" }, { type: "custom-card" }]);
    assert.equal(ok.ids.length, 2);
    assert.deepEqual(fx.stacks(), { undo: 1, redo: 0 });
    assert.equal(fx.layout().components.length, 4);
    assert.equal(fx.sheet._undoStack[0].layouts.principal.components.length, 2);
  });
});

// Lote 3: operações simples (capturar → mutar → gravar uma vez) que adotaram o token de histórico.
const simpleOps = [
  ["_deleteComponents", fx => fx.sheet._deleteComponents(["a"]), fx => fx.layout().components.length === 1],
  ["_resetGlobalAppearance", fx => fx.sheet._resetGlobalAppearance("colors"), fx => fx.layout().accentColor === "#52647b"],
  ["_setProficiencyLevel", fx => { fx.layout().components[0].proficiencyLevel = 0; return fx.sheet._setProficiencyLevel("a", 2); }, null]
];
for (const [name, call, check] of simpleOps.filter(op => op[2])) {
  test(`${name}: sucesso = 1 passo; falha na gravação = 0 passo, dado e refazer intactos`, async () => {
    await run(async fx => {
      const before = snapshotData(fx);
      fx.sheet._redoStack = [{ layouts: {}, active: "principal" }];
      fx.control.failNext = 1;
      await assert.rejects(() => call(fx));
      assert.deepEqual(fx.stacks(), { undo: 0, redo: 1 }, "sem entrada falsa; refazer preservado");
      assert.equal(snapshotData(fx), before, "dado persistido intacto");
      await call(fx);
      assert.deepEqual(fx.stacks(), { undo: 1, redo: 0 });
      assert.ok(check(fx), "dado gravado");
      assert.equal(JSON.stringify(fx.sheet._undoStack[0].layouts), before, "o passo guarda o estado anterior exato");
    });
  });
}

test("_addComponent (avulso): sucesso = 1 passo; tipo inválido lança sem passo; falha na gravação = 0 passo", async () => {
  await run(async fx => {
    await assert.rejects(() => fx.sheet._addComponent("tipo-que-nao-existe"));
    assert.deepEqual(fx.stacks(), { undo: 0, redo: 0 });
    const before = snapshotData(fx);
    fx.control.failNext = 1;
    await assert.rejects(() => fx.sheet._addComponent("custom-card"));
    assert.deepEqual(fx.stacks(), { undo: 0, redo: 0 });
    assert.equal(snapshotData(fx), before);
    const id = await fx.sheet._addComponent("custom-card");
    assert.deepEqual(fx.stacks(), { undo: 1, redo: 0 });
    assert.ok(fx.layout().components.some(c => c.id === id));
  });
});
