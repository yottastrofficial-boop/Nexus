import test from "node:test";
import assert from "node:assert/strict";
import { createLibraryResourceRepository } from "../scripts/core/library-resource-repository.js";
import { createEmptyNexusLibraryStore, normalizeNexusLibraryStore, NEXUS_LIBRARY_SCHEMA_VERSION } from "../scripts/core/library-store.js";

function createUser(flags = {}) {
  const state = { ...flags };
  return {
    isGM: true,
    getFlag: (scope, key) => state[scope + "." + key],
    setFlag: async (scope, key, value) => { state[scope + "." + key] = structuredClone(value); return value; },
    state
  };
}

test("schema v4 migra stores anteriores sem perder coleções e cria registros de identidade vazios", () => {
  const legacy = {
    schemaVersion: 3,
    collections: { components: [{ id: "component-1", label: "Legado" }] }
  };
  const normalized = normalizeNexusLibraryStore(legacy);
  assert.equal(NEXUS_LIBRARY_SCHEMA_VERSION, 4);
  assert.equal(normalized.collections.components[0].id, "component-1");
  assert.deepEqual(normalized.resourceDefinitions, []);
  assert.deepEqual(normalized.resourceReferences, []);
  assert.deepEqual(normalized.resourceInstances, []);
});

test("Modelo Base, Compartilhado, Referência e Instâncias persistem com identidades separadas", async () => {
  const user = createUser();
  const repository = createLibraryResourceRepository({ getUser: () => user });
  const base = await repository.createBase({
    id: "base-one", kind: "document", type: "text", name: "Base",
    content: { text: "v1" }
  });
  const shared = await repository.createShared(base.id, { id: "shared-one" });
  const first = await repository.addInstance({ id: "view-one", definitionId: shared.id });
  const second = await repository.addInstance({ id: "view-two", definitionId: shared.id });
  const reference = await repository.addReference({ id: "reference-one", targetId: shared.id });

  assert.equal(base.mode, "base");
  assert.equal(shared.mode, "shared");
  assert.notEqual(base.id, shared.id);
  assert.equal(first.definitionId, second.definitionId);
  assert.equal(first.id === second.id, false);
  assert.equal(repository.resolveReference(reference.id).target.content.text, "v1");
  assert.equal(repository.resolveInstance(first.id).definition.content.text, "v1");
  assert.equal(repository.resolveInstance(second.id).definition.content.text, "v1");
  await repository.update(shared.id, { text: "v2" });
  assert.equal(repository.resolveInstance(first.id).definition.content.text, "v2");
  assert.equal(repository.resolveInstance(second.id).definition.content.text, "v2");
});

test("editar Modelo Compartilhado atualiza a resolução das referências sem alterar o Modelo Base", async () => {
  const user = createUser();
  const repository = createLibraryResourceRepository({ getUser: () => user });
  const base = await repository.createBase({
    id: "base-two", kind: "document", type: "text", name: "Base",
    content: { text: "original" }
  });
  const shared = await repository.createShared(base.id, { id: "shared-two" });
  const reference = await repository.addReference({ id: "reference-two", targetId: shared.id });

  const updated = await repository.update(shared.id, { text: "alterado" });
  assert.equal(updated.id, shared.id);
  assert.equal(updated.version, 2);
  assert.equal(repository.resolveReference(reference.id).target.content.text, "alterado");
  assert.equal(repository.getDefinition(base.id).content.text, "original");
});

test("derivação independente recebe conteúdo atual e não acompanha atualizações posteriores", async () => {
  const user = createUser();
  const repository = createLibraryResourceRepository({ getUser: () => user });
  const base = await repository.createBase({
    id: "base-three", kind: "document", type: "text", name: "Base",
    content: { text: "v1" }
  });
  const derived = await repository.derive(base.id, { id: "derived-three" });
  await repository.update(base.id, { text: "v2" });
  assert.equal(derived.content.text, "v1");
  assert.equal(repository.getDefinition(derived.id).content.text, "v1");
  assert.deepEqual(derived.provenance, { sourceId: base.id, sourceVersion: 1 });
});

test("destino inexistente é rejeitado e referências quebradas não geram cópias", async () => {
  const user = createUser();
  const repository = createLibraryResourceRepository({ getUser: () => user });
  await assert.rejects(repository.addReference({ id: "bad-ref", targetId: "missing" }), /não existe na Biblioteca/i);
  assert.equal(repository.resolveReference("missing-ref").status, "unavailable");
});

test("definição com dependências não pode ser removida silenciosamente", async () => {
  const user = createUser();
  const repository = createLibraryResourceRepository({ getUser: () => user });
  const base = await repository.createBase({
    id: "base-four", kind: "document", type: "text", name: "Base", content: {}
  });
  await repository.addReference({ id: "ref-four", targetId: base.id });
  await assert.rejects(repository.removeDefinition(base.id), /possui referências/);
  assert.equal(await repository.removeDefinition("unknown"), false);
});

test("store vazio inclui os novos registros sem alterar coleções legadas", () => {
  const empty = createEmptyNexusLibraryStore();
  assert.equal(empty.schemaVersion, 4);
  assert.equal(empty.collections.components.length, 0);
  assert.deepEqual(empty.resourceDefinitions, []);
});
