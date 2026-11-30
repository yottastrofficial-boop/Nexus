import test from "node:test";
import assert from "node:assert/strict";
import {
  assertFoundrySidebarCompatibility,
  importFoundryDocumentToWorld,
  parseFoundryLibraryDrag
} from "../scripts/core/foundry-sidebar-transfer.js";
import { createUniversalCardModel } from "../scripts/core/universal-card-model.js";

const itemResource = (uuid = "Item.source-item", documentType = "equipment") => ({
  providerId: "foundry-documents",
  name: "Equipamento de teste",
  reference: {
    providerId: "foundry-documents",
    uuid,
    documentName: "Item",
    documentType
  }
});
const dragPayload = resource => JSON.stringify(resource);

test("Actor and Item references become distinct typed universal cards", () => {
  const actor = createUniversalCardModel({
    kind: "document", type: "actors", name: "Personagem",
    reference: { providerId: "foundry-documents", uuid: "Actor.actor-1", documentName: "Actor" },
    capabilities: ["open", "resolve"]
  });
  const item = createUniversalCardModel({
    kind: "document", type: "items", name: "Equipamento",
    reference: { providerId: "foundry-documents", uuid: "Item.item-1", documentName: "Item", documentType: "equipment" },
    capabilities: ["open", "resolve"]
  });
  assert.equal(actor.reference.documentName, "Actor");
  assert.equal(item.reference.documentName, "Item");
  assert.equal(item.reference.documentType, "equipment");
  assert.notEqual(actor.reference.uuid, item.reference.uuid);
});

test("imports a world Item as a new Item and preserves its system data", async () => {
  const source = {
    documentName: "Item",
    id: "item-source",
    type: "equipment",
    toObject: () => ({
      _id: "item-source",
      name: "Equipamento de teste",
      type: "equipment",
      system: { description: { value: "Descrição preservada" }, weight: 2 },
      img: "icons/svg/item-bag.svg",
      folder: "old-folder",
      _stats: { modifiedTime: 123 }
    })
  };
  let createdData = null;
  const imported = { id: "item-copy", name: "Equipamento de teste" };
  const result = await importFoundryDocumentToWorld({
    uuid: "Item.item-source",
    documentName: "Item",
    documentBridge: { resolve: async () => source },
    gameRef: {
      items: {
        documentClass: {
          create: async data => { createdData = data; return imported; }
        }
      }
    }
  });
  assert.equal(result, imported);
  assert.deepEqual(createdData, {
    name: "Equipamento de teste",
    type: "equipment",
    system: { description: { value: "Descrição preservada" }, weight: 2 },
    img: "icons/svg/item-bag.svg",
    folder: null
  });
});

test("imports a compendium Item through the native Foundry collection API", async () => {
  const source = { documentName: "Item", id: "pack-item", type: "equipment", pack: "world.items" };
  const pack = { documentName: "Item" };
  const imported = { id: "world-item", name: "Item importado" };
  let args = null;
  const result = await importFoundryDocumentToWorld({
    uuid: "Compendium.world.items.Item.pack-item",
    documentName: "Item",
    documentBridge: { resolve: async () => source },
    gameRef: {
      packs: { get: id => id === "world.items" ? pack : null },
      items: { importFromCompendium: async (...values) => { args = values; return imported; } }
    }
  });
  assert.equal(result, imported);
  assert.deepEqual(args, [pack, "pack-item"]);
});

test("rejects mixed Actor and Item batches before any destination mutation", () => {
  const actor = {
    providerId: "foundry-documents",
    name: "Actor",
    reference: { providerId: "foundry-documents", uuid: "Actor.a1", documentName: "Actor" }
  };
  const item = itemResource();
  const entries = parseFoundryLibraryDrag(JSON.stringify({ resources: [actor, item] }));
  assert.throws(() => assertFoundrySidebarCompatibility(entries, "actors"), /aceita Actor.*Item.*Nenhum documento foi importado/i);
  assert.throws(() => assertFoundrySidebarCompatibility(entries, "items"), /aceita Item.*Actor.*Nenhum documento foi importado/i);
});

test("keeps Item document subtype metadata in the typed drag payload", () => {
  const [entry] = parseFoundryLibraryDrag(dragPayload(itemResource()));
  assert.equal(entry.documentName, "Item");
  assert.equal(entry.uuid, "Item.source-item");
});
