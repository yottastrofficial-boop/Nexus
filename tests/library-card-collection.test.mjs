import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyNexusLibraryStore, normalizeNexusLibraryStore } from "../scripts/core/library-store.js";
import { createNexusLibraryProvider } from "../scripts/core/library-resource-registry.js";

test("cards are a canonical Library collection and survive store normalization", () => {
  const store = createEmptyNexusLibraryStore();
  store.collections.cards.push({
    id: "card-1", sourceId: "spell-1", moduleId: "nexus-magic",
    cardType: "spell", name: "Luz Arcana", data: { cost: 2 }, metadata: {}
  });
  const normalized = normalizeNexusLibraryStore(store);
  assert.equal(normalized.collections.cards.length, 1);
  assert.equal(normalized.collections.cards[0].moduleId, "nexus-magic");
});

test("module cards are searchable resources in the shared Library provider", async () => {
  const store = createEmptyNexusLibraryStore();
  store.collections.cards.push({
    id: "card-1", sourceId: "spell-1", moduleId: "nexus-magic",
    cardType: "spell", name: "Luz Arcana", data: { cost: 2 }, metadata: {},
    libraryFolderId: "nexus-module-nexus-magic"
  });
  const flags = new Map([["libraryStore", store]]);
  const user = {
    getFlag(scope, key) { return scope === "nexus" ? flags.get(key) : undefined; },
    async setFlag(scope, key, value) { if (scope === "nexus") flags.set(key, value); return value; }
  };
  const provider = createNexusLibraryProvider({ getUser: () => user, catalog: {} });
  const page = await provider.list({ query: "Luz", kind: "all", type: "all", limit: 30, cursor: null, ids: [], tags: [], origin: "all" });
  const card = page.items.find(item => item.id === "cards:card-1");
  assert.ok(card);
  assert.equal(card.kind, "card");
  assert.equal(card.type, "spell");
  assert.equal(card.moduleId, "nexus-magic");
  assert.equal(card.libraryFolderId, "nexus-module-nexus-magic");
  assert.equal((await provider.resolve({ collection: "cards", id: "card-1" })).data.cost, 2);
});
