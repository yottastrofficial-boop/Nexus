import test from "node:test";
import assert from "node:assert/strict";
import { importFoundrySceneToWorld, parseFoundrySceneLibraryDrag } from "../scripts/core/foundry-sidebar-transfer.js";

const scenePayload = overrides => JSON.stringify({
  providerId: "foundry-documents",
  name: "Cena de teste",
  reference: { providerId: "foundry-documents", uuid: "Scene.scene123", documentName: "Scene" },
  ...overrides
});

test("accepts one Foundry Scene reference from the Library", () => {
  assert.deepEqual(parseFoundrySceneLibraryDrag(scenePayload()), {
    uuid: "Scene.scene123",
    documentName: "Scene",
    name: "Cena de teste"
  });
});

test("ignores non-Foundry Library resources and rejects wrong sidebar document types", () => {
  assert.equal(parseFoundrySceneLibraryDrag(JSON.stringify({
    providerId: "nexus-library",
    reference: { providerId: "nexus-library", id: "component-1" }
  })), null);
  assert.throws(() => parseFoundrySceneLibraryDrag(scenePayload({
    reference: { providerId: "foundry-documents", uuid: "Actor.actor123", documentName: "Actor" }
  })), /aceita cenas/i);
});

test("rejects multi-selection and malformed drag payloads", () => {
  assert.throws(() => parseFoundrySceneLibraryDrag(JSON.stringify({
    resources: [{ providerId: "foundry-documents" }, { providerId: "foundry-documents" }]
  })), /uma cena por vez/i);
  assert.throws(() => parseFoundrySceneLibraryDrag("{"), /pacote NEXUS válido/i);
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
