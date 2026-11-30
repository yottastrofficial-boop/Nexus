import test from "node:test";
import assert from "node:assert/strict";
import {
  assertFoundrySidebarCompatibility,
  getFoundrySidebarDirectory,
  importFoundryDocumentToWorld,
  importFoundrySceneToWorld,
  installFoundrySidebarTransfer,
  parseFoundryLibraryDrag,
  parseFoundrySceneLibraryDrag,
  prepareFoundrySidebarImports
} from "../scripts/core/foundry-sidebar-transfer.js";

const resource = (documentName, uuid = documentName + ".source1") => ({
  providerId: "foundry-documents",
  name: "Documento de teste",
  reference: { providerId: "foundry-documents", uuid, documentName }
});
const payload = (...resources) => JSON.stringify(resources.length === 1 ? resources[0] : { resources });

test("accepts a typed Foundry Scene reference from the Library", () => {
  assert.deepEqual(parseFoundrySceneLibraryDrag(payload(resource("Scene"))), {
    uuid: "Scene.source1",
    documentName: "Scene",
    name: "Documento de teste"
  });
});

test("parses supported native document families without erasing their types", () => {
  const names = ["Actor", "Item", "Scene", "JournalEntry", "Macro", "Playlist", "RollTable", "Cards"];
  for (const name of names) {
    const parsed = parseFoundryLibraryDrag(payload(resource(name)));
    assert.equal(parsed[0].documentName, name);
    assert.equal(getFoundrySidebarDirectory(
      { Actor: "actors", Item: "items", Scene: "scenes", JournalEntry: "journal",
        Macro: "macros", Playlist: "playlists", RollTable: "tables", Cards: "cards" }[name]
    ).documentName, name);
  }
});

test("rejects a document dropped into a different native directory", () => {
  const actor = parseFoundryLibraryDrag(payload(resource("Actor")));
  assert.throws(() => assertFoundrySidebarCompatibility(actor, "scenes"), /aceita Scene.*Actor.*Nenhum documento foi importado/i);
  assert.throws(() => parseFoundrySceneLibraryDrag(payload(resource("Actor"))), /aceita cenas/i);
});

test("ignores resources that are not native Foundry documents", () => {
  assert.throws(() => parseFoundryLibraryDrag(payload({
    providerId: "nexus-library",
    reference: { providerId: "nexus-library", id: "media-1", collection: "media" }
  })), /documentos nativos do Foundry/i);
});

test("rejects multi-selection and malformed drag payloads", () => {
  assert.equal(parseFoundryLibraryDrag(payload(resource("Actor"), resource("Scene"))).length, 2);
  assert.throws(() => parseFoundryLibraryDrag("{"), /pacote NEXUS válido/i);
  assert.throws(() => parseFoundryLibraryDrag(payload(...Array.from({ length: 21 }, () => resource("Scene")))), /um a vinte/i);
});

test("imports a compendium Scene through the Foundry world collection API", async () => {
  const source = { documentName: "Scene", id: "source1", pack: "world.scenes" };
  const pack = { documentName: "Scene" };
  const imported = { id: "imported1", name: "Cena importada" };
  let args;
  const result = await importFoundrySceneToWorld({
    uuid: "Compendium.world.scenes.Scene.source1",
    documentBridge: { resolve: async () => source },
    gameRef: {
      packs: { get: id => id === "world.scenes" ? pack : null },
      scenes: { importFromCompendium: async (...values) => { args = values; return imported; } }
    }
  });
  assert.equal(result, imported);
  assert.deepEqual(args, [pack, "source1"]);
});

test("copies a world Scene with a fresh ID instead of replacing its source", async () => {
  const source = {
    documentName: "Scene",
    toObject: () => ({ _id: "source1", name: "Cena original", _stats: { modifiedTime: 1 }, folder: "folder1" })
  };
  let created;
  const imported = { id: "copy1", name: "Cena original" };
  const result = await importFoundrySceneToWorld({
    uuid: "Scene.source1",
    documentBridge: { resolve: async () => source },
    gameRef: {
      scenes: {
        documentClass: {
          create: async (data, options) => { created = { data, options }; return imported; }
        }
      }
    }
  });
  assert.equal(result, imported);
  assert.deepEqual(created, {
    data: { name: "Cena original", folder: null },
    options: { renderSheet: false }
  });
});

test("copies an Actor only into the Actors collection", async () => {
  const source = {
    documentName: "Actor",
    toObject: () => ({ _id: "actor-source", name: "Personagem", type: "npc", folder: "folder1" })
  };
  let created;
  const imported = { id: "actor-copy", name: "Personagem" };
  const result = await importFoundryDocumentToWorld({
    uuid: "Actor.actor-source",
    documentName: "Actor",
    documentBridge: { resolve: async () => source },
    gameRef: {
      actors: {
        documentClass: {
          create: async data => { created = data; return imported; }
        }
      }
    }
  });
  assert.equal(result, imported);
  assert.deepEqual(created, { name: "Personagem", type: "npc", folder: null });
});

test("rejects an Actor UUID when the import contract expects an Item", async () => {
  await assert.rejects(() => importFoundryDocumentToWorld({
    uuid: "Actor.actor-source",
    documentName: "Item",
    documentBridge: { resolve: async () => ({ documentName: "Actor" }) },
    gameRef: { items: { documentClass: { create: async () => ({}) } } }
  }), /não corresponde a um documento do tipo Item/i);
});


test("preflights every resolved UUID before importing any document in a batch", async () => {
  const actor = resource("Actor", "Actor.actor-1");
  const forgedActor = resource("Actor", "Compendium.world.items.Item.item-1");
  const entries = parseFoundryLibraryDrag(payload(actor, forgedActor));
  let createCalls = 0;
  await assert.rejects(() => prepareFoundrySidebarImports(entries, {
    tabId: "actors",
    gameRef: {
      actors: { documentClass: { create: async () => { createCalls++; return {}; } } }
    },
    documentBridge: {
      resolve: async ({ uuid }) => ({
        documentName: uuid === "Actor.actor-1" ? "Actor" : "Item",
        id: "resolved-" + uuid,
        toObject: () => ({ name: "Actor de teste" })
      })
    }
  }), /não corresponde a um documento do tipo Actor/i);
  assert.equal(createCalls, 0);
});

test("delegated drop listener imports an Actor only on the Actors directory", async () => {
  const listeners = new Map();
  const documentRef = {
    addEventListener: (type, handler) => listeners.set(type, handler),
    removeEventListener: type => listeners.delete(type)
  };
  const classes = new Set();
  const target = {
    classList: { add: value => classes.add(value), remove: value => classes.delete(value) },
    contains: () => false
  };
  const eventTarget = {
    closest: selector => selector.includes("#actors") ? target : null
  };
  let created = null;
  let prevented = false;
  let stopped = false;
  let rendered = false;
  const imported = { name: "Actor copiado" };
  const dispose = installFoundrySidebarTransfer({
    documentRef,
    gameRef: {
      actors: {
        documentClass: { create: async data => { created = data; return imported; } },
        render: () => { rendered = true; }
      }
    },
    documentBridge: {
      resolve: async () => ({
        documentName: "Actor",
        toObject: () => ({ _id: "source", name: "Actor copiado", folder: null })
      })
    }
  });
  await listeners.get("drop")({
    target: eventTarget,
    dataTransfer: {
      types: ["application/x-nexus-library-resource"],
      getData: () => payload(resource("Actor"))
    },
    preventDefault: () => { prevented = true; },
    stopPropagation: () => { stopped = true; }
  });
  assert.equal(prevented, true);
  assert.equal(stopped, true);
  assert.deepEqual(created, { name: "Actor copiado", folder: null });
  assert.equal(rendered, true);
  dispose();
  assert.equal(listeners.size, 0);
});
