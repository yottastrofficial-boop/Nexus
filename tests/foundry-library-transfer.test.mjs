import test from "node:test";
import assert from "node:assert/strict";
import {
  getFoundryLibraryImportSources,
  registerFoundryLibraryTransferAdapters
} from "../scripts/core/foundry-library-transfer.js";

function createRegistry() {
  const adapters = {};
  return {
    adapters,
    registerSource(adapter) { adapters.source = adapter; return () => delete adapters.source; },
    registerDestination(adapter) { adapters.destination = adapter; return () => delete adapters.destination; }
  };
}

function createWorld() {
  const actorFolder = { id: "folder-npc", name: "NPCs", type: "Actor", folder: null };
  const actor = {
    id: "actor-1", uuid: "Actor.actor-1", documentName: "Actor", type: "npc",
    name: "Guarda da Vila", folder: actorFolder
  };
  const created = {
    id: "copy-1", uuid: "Compendium.world.nexus-library-actors.Actor.copy-1",
    documentName: "Actor", type: "npc", name: actor.name, pack: "world.nexus-library-actors",
    update: async data => { created.flags = data; return created; }
  };
  const pack = {
    collection: "world.nexus-library-actors",
    documentName: "Actor",
    title: "NEXUS · Biblioteca · Actor",
    locked: false,
    testUserPermission: () => true,
    getIndex: async () => [],
    importDocument: async () => created,
    getDocument: async () => created,
    configure: async () => {}
  };
  const gameRef = {
    user: { isGM: false },
    system: { id: "nexus" },
    folders: new Map([[actorFolder.id, actorFolder]]),
    actors: new Map([[actor.id, actor]]),
    packs: new Map([[pack.collection, pack]])
  };
  const documentBridge = {
    reference: document => ({ uuid: document.uuid }),
    resolve: async ({ uuid }) => uuid === actor.uuid ? actor : null
  };
  return { gameRef, documentBridge, actor, created };
}

test("lista pastas do mundo e compêndios acessíveis como origens", () => {
  const { gameRef } = createWorld();
  gameRef.packs.set("module.sample.actors", {
    collection: "module.sample.actors", documentName: "Actor", visible: true,
    title: "Atores de exemplo", metadata: { label: "Atores de exemplo" },
    testUserPermission: () => true
  });
  const sources = getFoundryLibraryImportSources({ gameRef });
  assert.equal(sources.length, 3);
  assert.ok(sources.some(source => source.sourceType === "world-folder" && source.sourceId === "folder-npc"));
  assert.ok(sources.some(source => source.sourceType === "compendium" && source.sourceId === "module.sample.actors"));
});

test("origem de pasta gera pacote tipado sem copiar documentos na prévia", async () => {
  const { gameRef, documentBridge, actor } = createWorld();
  const registry = createRegistry();
  registerFoundryLibraryTransferAdapters({
    transferRegistry: registry,
    gameRef,
    documentBridge,
    savePreferences: async updater => updater({})
  });
  const transfer = await registry.adapters.source.read({
    sourceType: "world-folder",
    sourceId: "folder-npc",
    mode: "reference"
  });
  assert.equal(transfer.items.length, 1);
  assert.equal(transfer.items[0].data.uuid, actor.uuid);
  assert.deepEqual(transfer.items[0].data.folderPath, ["NPCs"]);
  assert.equal(transfer.metadata.mode, "reference");
});

test("documento individual arrastado é lido como referência", async () => {
  const { gameRef, documentBridge, actor } = createWorld();
  const registry = createRegistry();
  registerFoundryLibraryTransferAdapters({
    transferRegistry: registry, gameRef, documentBridge,
    savePreferences: async updater => updater({})
  });
  const transfer = await registry.adapters.source.read({
    sourceType: "document", sourceId: actor.uuid, mode: "reference"
  });
  assert.equal(transfer.items.length, 1);
  assert.equal(transfer.items[0].data.uuid, actor.uuid);
  assert.equal(transfer.metadata.mode, "reference");
});

test("prévia apresenta taxonomia e subpastas preservadas", async () => {
  const { gameRef, documentBridge } = createWorld();
  const registry = createRegistry();
  registerFoundryLibraryTransferAdapters({
    transferRegistry: registry, gameRef, documentBridge,
    savePreferences: async updater => updater({})
  });
  const transfer = await registry.adapters.source.read({
    sourceType: "world-folder", sourceId: "folder-npc", mode: "reference"
  });
  const preview = await registry.adapters.destination.preview(transfer.items, {
    metadata: transfer.metadata
  });
  assert.equal(preview.total, 1);
  assert.equal(preview.items[0].destinationLabel,
    "Campanha / Atores / Non-Player Characters");
});

test("referência adiciona atalho UUID sem criar cópia no mundo", async () => {
  const { gameRef, documentBridge, actor } = createWorld();
  const registry = createRegistry();
  let preferences = {};
  registerFoundryLibraryTransferAdapters({
    transferRegistry: registry, gameRef, documentBridge,
    savePreferences: async updater => { preferences = updater(preferences); return preferences; }
  });
  const transfer = await registry.adapters.source.read({
    sourceType: "world-folder", sourceId: "folder-npc", mode: "reference"
  });
  const preview = await registry.adapters.destination.preview(transfer.items, {
    metadata: transfer.metadata
  });
  const result = await registry.adapters.destination.commit(preview, transfer.items, {
    metadata: transfer.metadata
  });
  assert.equal(result.imported, 1);
  assert.equal(preferences.shortcuts.length, 1);
  assert.equal(preferences.shortcuts[0].reference.id, actor.uuid);
  assert.equal(actor.uuid, "Actor.actor-1");
});

test("modo referência nunca duplica o documento de origem", async () => {
  const { gameRef, documentBridge, actor } = createWorld();
  const registry = createRegistry();
  let preferences = {};
  let compendiumWrites = 0;
  const pack = gameRef.packs.get("world.nexus-library-actors");
  pack.importDocument = async () => { compendiumWrites++; throw new Error("não deveria gravar"); };
  registerFoundryLibraryTransferAdapters({
    transferRegistry: registry, gameRef, documentBridge,
    savePreferences: async updater => { preferences = updater(preferences); return preferences; }
  });
  const transfer = await registry.adapters.source.read({
    sourceType: "world-folder", sourceId: "folder-npc", mode: "reference"
  });
  const preview = await registry.adapters.destination.preview(transfer.items, {
    metadata: transfer.metadata
  });
  const result = await registry.adapters.destination.commit(preview, transfer.items, {
    metadata: transfer.metadata
  });
  assert.equal(result.mode, "reference");
  assert.equal(result.imported, 1);
  assert.equal(preferences.shortcuts[0].reference.id, actor.uuid);
  assert.equal(actor.uuid, "Actor.actor-1");
  assert.equal(compendiumWrites, 0);
});

test("Items compatíveis são reconhecidos e organizados por referência", async () => {
  const { gameRef, documentBridge } = createWorld();
  const item = {
    id: "item-1", uuid: "Item.item-1", documentName: "Item",
    type: "equipment", name: "Mochila", folder: null
  };
  gameRef.items = new Map([[item.id, item]]);
  const resolve = documentBridge.resolve;
  documentBridge.resolve = async ({ uuid }) => uuid === item.uuid ? item : resolve({ uuid });
  const registry = createRegistry();
  let preferences = {};
  registerFoundryLibraryTransferAdapters({
    transferRegistry: registry, gameRef, documentBridge,
    savePreferences: async updater => { preferences = updater(preferences); return preferences; }
  });
  const transfer = await registry.adapters.source.read({
    sourceType: "document", sourceId: item.uuid, mode: "reference"
  });
  const preview = await registry.adapters.destination.preview(transfer.items, {
    metadata: transfer.metadata
  });
  assert.equal(transfer.items[0].data.documentName, "Item");
  assert.equal(preview.items[0].destinationLabel, "Campanha / Itens");
  const result = await registry.adapters.destination.commit(preview, transfer.items, {
    metadata: transfer.metadata
  });
  assert.equal(result.imported, 1);
  assert.equal(preferences.shortcuts[0].reference.id, item.uuid);
});


test("Modelo Base cria documento independente em compêndio gerenciado e mantém UUID de origem", async () => {
  const { gameRef, documentBridge, actor, created } = createWorld();
  gameRef.user.isGM = true;
  const registry = createRegistry();
  let preferences = {};
  let imported = 0;
  const originalCollection = globalThis.CompendiumCollection;
  const managedPack = {
    importDocument: async source => {
      imported++;
      assert.equal(source.uuid, actor.uuid);
      return created;
    }
  };
  globalThis.CompendiumCollection = {
    createCompendium: async options => {
      assert.equal(options.type, "Actor");
      assert.equal(options.package, "world");
      return managedPack;
    }
  };
  try {
    registerFoundryLibraryTransferAdapters({
      transferRegistry: registry, gameRef, documentBridge,
      savePreferences: async updater => { preferences = updater(preferences); return preferences; }
    });
    const transfer = await registry.adapters.source.read({
      sourceType: "document", sourceId: actor.uuid, mode: "base"
    });
    assert.equal(transfer.metadata.mode, "base");
    const preview = await registry.adapters.destination.preview(transfer.items, { metadata: transfer.metadata });
    const result = await registry.adapters.destination.commit(preview, transfer.items, { metadata: transfer.metadata });
    assert.equal(result.mode, "base");
    assert.equal(imported, 1);
    assert.equal(preferences.shortcuts[0].reference.id, created.uuid);
    assert.equal(preferences.shortcuts[0].reference.originUuid, actor.uuid);
    assert.equal(preferences.shortcuts[0].reference.resourceMode, "base");
    assert.equal(preferences.shortcuts[0].reference.definitionId, created.uuid);
    assert.equal(preferences.shortcuts[0].reference.definitionVersion, 1);
  } finally {
    globalThis.CompendiumCollection = originalCollection;
  }
});



test("Modelo Compartilhado cria uma definição própria reutilizável por UUID", async () => {
  const { gameRef, documentBridge, actor, created } = createWorld();
  gameRef.user.isGM = true;
  const registry = createRegistry();
  let preferences = {};
  let imported = 0;
  const originalCollection = globalThis.CompendiumCollection;
  globalThis.CompendiumCollection = {
    createCompendium: async () => ({
      importDocument: async source => {
        imported++;
        assert.equal(source.uuid, actor.uuid);
        return created;
      }
    })
  };
  try {
    registerFoundryLibraryTransferAdapters({
      transferRegistry: registry, gameRef, documentBridge,
      savePreferences: async updater => { preferences = updater(preferences); return preferences; }
    });
    const transfer = await registry.adapters.source.read({
      sourceType: "document", sourceId: actor.uuid, mode: "shared"
    });
    assert.equal(transfer.metadata.mode, "shared");
    const preview = await registry.adapters.destination.preview(transfer.items, { metadata: transfer.metadata });
    const result = await registry.adapters.destination.commit(preview, transfer.items, { metadata: transfer.metadata });
    assert.equal(result.mode, "shared");
    assert.equal(imported, 1);
    assert.equal(preferences.shortcuts[0].reference.resourceMode, "shared");
    assert.equal(preferences.shortcuts[0].reference.definitionId, created.uuid);
    assert.equal(preferences.shortcuts[0].reference.originUuid, actor.uuid);
  } finally {
    globalThis.CompendiumCollection = originalCollection;
  }
});

test("índice de compêndio sem UUID explícito gera UUID Compendium válido", async () => {
  const { gameRef, documentBridge } = createWorld();
  const actorPack = {
    collection: "module.sample.actors",
    documentName: "Actor",
    title: "Atores de teste",
    visible: true,
    testUserPermission: () => true,
    getIndex: async () => [{ _id: "npc-77", name: "Sentinela", type: "npc", folder: null }],
    getDocument: async () => null
  };
  gameRef.packs.set(actorPack.collection, actorPack);
  const registry = createRegistry();
  registerFoundryLibraryTransferAdapters({
    transferRegistry: registry, gameRef, documentBridge,
    savePreferences: async updater => updater({})
  });
  const transfer = await registry.adapters.source.read({
    sourceType: "compendium", sourceId: actorPack.collection, mode: "reference"
  });
  assert.equal(transfer.items[0].data.uuid, "Compendium.module.sample.actors.npc-77");
});
