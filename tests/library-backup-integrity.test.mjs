import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyNexusLibraryStore, readNexusLibraryStore } from "../scripts/core/library-store.js";
import { createLibraryBackupService } from "../scripts/library/library-backup-service.js";

const makeUser = (store = createEmptyNexusLibraryStore()) => {
  const flags = new Map([["libraryStore", store]]);
  return {
    getFlag: (scope, key) => (scope === "nexus" ? flags.get(key) : undefined),
    async setFlag(scope, key, value) { if (scope === "nexus") flags.set(key, value); return value; },
    flags
  };
};
const makeService = user => createLibraryBackupService({ getUser: () => user, getComponentTypes: () => ["token"] });
const snapshot = user => JSON.stringify([...user.flags.entries()]);
const withComponent = id => {
  const store = createEmptyNexusLibraryStore();
  store.collections.components.push({ id, label: "Original " + id, type: "token", settings: { w: 100, h: 100 } });
  return store;
};

test("código inválido (vazio, texto, JSON de outro tipo, versão futura) falha sem alterar nenhum dado", async () => {
  const user = makeUser(withComponent("c1"));
  const service = makeService(user);
  const before = snapshot(user);
  for (const source of ["", "   ", "não é json", "[]", "null", '{"format":"outro"}', '{"nexusLibraryBackup":999}']) {
    await assert.rejects(() => service.importCode(source), undefined, JSON.stringify(source));
    assert.equal(snapshot(user), before, "dados intactos após: " + JSON.stringify(source));
  }
});

test("importar o próprio backup duas vezes não duplica nem sobrescreve itens existentes", async () => {
  const user = makeUser(withComponent("c1"));
  const service = makeService(user);
  const code = service.exportCode();
  const first = await service.importCode(code);
  const afterFirst = readNexusLibraryStore(user, {}).store.collections.components;
  const second = await service.importCode(code);
  const afterSecond = readNexusLibraryStore(user, {}).store.collections.components;
  assert.equal(afterSecond.length, afterFirst.length, "a segunda importação não adiciona nada novo");
  assert.ok(afterSecond.some(entry => entry.id === "c1" && entry.label === "Original c1"), "o item original é preservado");
  assert.equal(Object.values(second.report.added).reduce((sum, count) => sum + Number(count || 0), 0), 0);
  assert.ok(first.report);
});

test("importar em uma Biblioteca vazia preserva o conteúdo e a prévia não grava nada", async () => {
  const source = makeService(makeUser(withComponent("c9")));
  const code = source.exportCode();
  const target = makeUser();
  const service = makeService(target);
  const before = snapshot(target);
  const plan = service.prepareImport(code);
  assert.equal(snapshot(target), before, "prepareImport não altera a Biblioteca");
  assert.equal(plan.report.added.components, 1);
  await service.commitImport(plan);
  const components = readNexusLibraryStore(target, {}).store.collections.components;
  assert.equal(components.length, 1);
  assert.equal(components[0].label, "Original c9");
  assert.notEqual(components[0].id, "c9", "a identidade é remapeada para não colidir");
});

test("commitImport recusa plano nulo ou incompleto sem gravar", async () => {
  const user = makeUser(withComponent("c1"));
  const service = makeService(user);
  const before = snapshot(user);
  for (const plan of [null, undefined, {}, { incoming: {} }]) await assert.rejects(() => service.commitImport(plan));
  assert.equal(snapshot(user), before);
});

test("falha ao espelhar as flags antigas não perde a importação e vira aviso", async () => {
  const source = makeService(makeUser(withComponent("c5")));
  const code = source.exportCode();
  const target = makeUser();
  const original = target.setFlag.bind(target);
  target.setFlag = async (scope, key, value) => {
    if (key === "libraryComponents") throw new Error("falha simulada");
    return original(scope, key, value);
  };
  const result = await makeService(target).importCode(code);
  assert.ok(result.warnings.some(text => /compatibilidade antiga de components/.test(text)));
  assert.equal(readNexusLibraryStore(target, {}).store.collections.components.length, 1, "a Biblioteca nova foi gravada");
});
