import test from "node:test";
import assert from "node:assert/strict";
import { createLibraryModuleRegistry } from "../scripts/core/library-module-registry.js";
import { createEmptyLibraryPreferences } from "../scripts/core/library-preferences.js";
import { getOrCreateWeakPromise } from "../scripts/core/library-resource-utils.js";

function createHarness() {
  let preferences = createEmptyLibraryPreferences();
  const providers = new Map();
  const sources = new Map();
  const destinations = new Map();
  const libraryRegistry = {
    register(provider) {
      if (providers.has(provider.id)) throw new Error("duplicate provider");
      providers.set(provider.id, provider);
      return () => providers.delete(provider.id);
    }
  };
  const transferRegistry = {
    registerSource(adapter) {
      if (sources.has(adapter.id)) throw new Error("duplicate source");
      sources.set(adapter.id, adapter);
      return () => sources.delete(adapter.id);
    },
    registerDestination(adapter) {
      if (destinations.has(adapter.id)) throw new Error("duplicate destination");
      destinations.set(adapter.id, adapter);
      return () => destinations.delete(adapter.id);
    }
  };
  const registry = createLibraryModuleRegistry({
    libraryRegistry,
    transferRegistry,
    getUser: () => ({}),
    getPreferences: () => preferences,
    savePreferences: async updater => { preferences = updater(preferences); return preferences; },
    createId: () => "test-card-id"
  });
  return { registry, providers, sources, destinations, getPreferences: () => preferences };
}

test("module registers namespaced card types, provider and transfer adapters", () => {
  const harness = createHarness();
  const registration = harness.registry.registerModule({
    id: "spellcraft",
    label: "Magias",
    version: "1.2.0",
    provider: { label: "Cards de magia", list: () => ({ items: [], total: 0 }) },
    cardTypes: [{ id: "spell", label: "Magia", folderPath: ["Magias"], validate: data => typeof data.name === "string" }],
    sourceAdapters: [{ id: "json", label: "JSON", read: () => ({ format: "test", version: 1, items: [] }) }],
    destinationAdapters: [{ id: "library", label: "Biblioteca", supports: () => true, preview: () => ({}), commit: () => ({ imported: true }) }]
  });
  assert.equal(registration.providerId, "spellcraft.library");
  assert.equal(harness.providers.has("spellcraft.library"), true);
  assert.equal(harness.sources.has("spellcraft.json"), true);
  assert.equal(harness.destinations.has("spellcraft.library"), true);
  assert.equal(harness.registry.getCardType("spellcraft.spell").label, "Magia");
});

test("module folders are created under Sistema and card folder path is resolvable", async () => {
  const harness = createHarness();
  const registration = harness.registry.registerModule({
    id: "spellcraft",
    label: "Magias",
    folders: [["Rituais", "Componentes"]],
    cardTypes: [{ id: "spell", label: "Magia", folderPath: ["Magias"] }]
  });
  const folders = await registration.ensureFolders();
  const allFolders = harness.getPreferences().folders;
  const systemRoot = allFolders.find(folder => folder.id === "nexus-base-sistema");
  const moduleRoot = allFolders.find(folder => folder.id === folders[""]);
  assert.equal(moduleRoot.parentId, systemRoot.id);
  assert.equal(allFolders.find(folder => folder.id === registration.getFolderId(["Magias"])).parentId, moduleRoot.id);
  assert.ok(folders["Rituais/Componentes"]);
});

test("module cards are JSON-only, validated and namespaced", () => {
  const harness = createHarness();
  const registration = harness.registry.registerModule({
    id: "spellcraft",
    label: "Magias",
    cardTypes: [{ id: "spell", label: "Magia", validate: data => typeof data.name === "string" }]
  });
  const card = registration.createCard("spell", { name: "Brasa", rank: 1 }, { name: "Brasa" });
  assert.equal(card.kind, "module-card");
  assert.equal(card.cardTypeId, "spellcraft.spell");
  assert.equal(card.id, "test-card-id");
  assert.throws(() => registration.createCard("spell", { rank: 1 }), /validação/i);
  assert.throws(() => registration.createCard("spell", { payload: { constructor: "bad" } }), /chave proibida/i);
});

test("disposing a module unregisters its provider and card types", () => {
  const harness = createHarness();
  const registration = harness.registry.registerModule({
    id: "spellcraft",
    label: "Magias",
    provider: { list: () => ({ items: [], total: 0 }) },
    cardTypes: [{ id: "spell", label: "Magia" }]
  });
  assert.equal(registration.dispose(), true);
  assert.equal(harness.registry.getModule("spellcraft"), null);
  assert.equal(harness.registry.getCardType("spellcraft.spell"), null);
  assert.equal(harness.providers.size, 0);
});


test("duplicate card type IDs in one module are rejected without partial registration", () => {
  const harness = createHarness();
  assert.throws(() => harness.registry.registerModule({
    id: "spellcraft",
    label: "Magias",
    provider: { list: () => ({ items: [], total: 0 }) },
    cardTypes: [
      { id: "spell", label: "Magia" },
      { id: "spell", label: "Magia duplicada" }
    ]
  }), /Tipo de card já registrado/);
  assert.equal(harness.registry.getModule("spellcraft"), null);
  assert.equal(harness.registry.getCardType("spellcraft.spell"), null);
  assert.equal(harness.providers.size, 0);
});

test("metadata cache shares in-flight builds and evicts rejected builds", async () => {
  const cache = new WeakMap();
  const key = {};
  let calls = 0;
  let resolveBuild;
  const factory = () => {
    calls++;
    return new Promise(resolve => { resolveBuild = resolve; });
  };
  const first = getOrCreateWeakPromise(cache, key, factory);
  const second = getOrCreateWeakPromise(cache, key, factory);
  await Promise.resolve();
  assert.equal(calls, 1);
  assert.strictEqual(first, second);
  resolveBuild(["metadata"]);
  assert.deepEqual(await first, ["metadata"]);

  const failedKey = {};
  await assert.rejects(
    getOrCreateWeakPromise(cache, failedKey, () => Promise.reject(new Error("build failed"))),
    /build failed/
  );
  await Promise.resolve();
  assert.equal(cache.has(failedKey), false);
});

test("invalidating a pending metadata build prevents it from replacing the new cache entry", async () => {
  const cache = new WeakMap();
  const key = {};
  let resolveOld;
  const oldBuild = getOrCreateWeakPromise(cache, key, () => new Promise(resolve => { resolveOld = resolve; }));
  await Promise.resolve();
  cache.delete(key);
  const newBuild = getOrCreateWeakPromise(cache, key, async () => ["fresh"]);
  assert.notStrictEqual(oldBuild, newBuild);
  resolveOld(["stale"]);
  assert.deepEqual(await oldBuild, ["stale"]);
  assert.deepEqual(await newBuild, ["fresh"]);
  assert.strictEqual(cache.get(key), newBuild);
});
