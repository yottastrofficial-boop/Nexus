import test from "node:test";
import assert from "node:assert/strict";
import { createLibraryModuleRegistry } from "../scripts/core/library-module-registry.js";

const makeRegistry = () => {
  const providers = new Map();
  const registry = createLibraryModuleRegistry({
    registerProvider: provider => {
      if (providers.has(provider.id)) throw new Error("duplicate provider");
      providers.set(provider.id, provider);
      return () => providers.delete(provider.id);
    },
    registerSourceAdapter: adapter => () => {},
    registerDestinationAdapter: adapter => () => {},
    ensureFolderPath: async path => "folder:" + path.join("/")
  });
  return { registry, providers };
};

test("registers a module card type and assigns provider resources to its module folder", async () => {
  const { registry, providers } = makeRegistry();
  registry.registerModule({
    id: "nexus-spells", label: "Magias", version: "0.1.0",
    provider: { list: async () => ({ items: [{ id: "spell-1", name: "Faísca", kind: "spell" }] }) },
    cardTypes: [{ id: "spell", label: "Magia", validate: data => Boolean(data?.name) }]
  });
  const page = await providers.get("nexus-spells").list({});
  assert.equal(page.items[0].libraryFolderId, "folder:Módulos/Magias");
  assert.equal(registry.getCardTypes()[0].id, "nexus-spells:spell");
  assert.equal(registry.getModules()[0].label, "Magias");
});

test("exports and imports a typed card as inert versioned JSON", () => {
  const { registry } = makeRegistry();
  registry.registerModule({ id: "nexus-spells", label: "Magias", cardTypes: [
    { id: "spell", label: "Magia", validate: data => ({ valid: typeof data.name === "string", errors: ["nome inválido"] }) }
  ] });
  const code = registry.exportCard({ type: "nexus-spells:spell", name: "Faísca", data: { name: "Faísca", cost: 2 } });
  assert.match(code, /^NEXUS-CARD\/1\n/);
  const imported = registry.parseCard(code);
  assert.equal(imported.data.name, "Faísca");
  assert.equal(imported.moduleId, "nexus-spells");
});

test("rejects executable payloads, missing module types and invalid card data", () => {
  const { registry } = makeRegistry();
  registry.registerModule({ id: "nexus-spells", label: "Magias", cardTypes: [
    { id: "spell", label: "Magia", validate: data => typeof data.name === "string" }
  ] });
  assert.throws(() => registry.exportCard({ type: "nexus-spells:spell", data: { run: () => {} } }), /JSON simples/);
  assert.throws(() => registry.parseCard(JSON.stringify({
    format: "nexus-card", version: 1, moduleId: "missing", type: "missing:spell", data: {}
  })), /não está instalado/);
  assert.throws(() => registry.exportCard({ type: "nexus-spells:spell", data: { cost: 1 } }), /não são válidos/);
});

test("module resources can export through their registered typed serializer", async () => {
  const { registry } = makeRegistry();
  registry.registerModule({
    id: "nexus-spells", label: "Magias",
    provider: { id: "spell-catalog", list: async () => [] },
    cardTypes: [{ id: "spell", label: "Magia", validate: data => typeof data.name === "string" }],
    exportCard: (reference, resource) => ({ type: "nexus-spells:spell", name: resource.name, data: resource.data })
  });
  assert.equal(registry.canExportResource("spell-catalog"), true);
  const code = await registry.exportResourceCard("spell-catalog", { id: "spell-1" }, { name: "Faísca", data: { name: "Faísca" } });
  assert.equal(registry.parseCard(code).name, "Faísca");
});

test("module disposal unregisters its provider and card types", () => {
  const { registry, providers } = makeRegistry();
  const dispose = registry.registerModule({
    id: "nexus-spells", label: "Magias", provider: { list: async () => [] },
    cardTypes: [{ id: "spell", label: "Magia", validate: () => true }]
  });
  assert.equal(providers.size, 1);
  assert.equal(dispose(), true);
  assert.equal(providers.size, 0);
  assert.equal(registry.getCardTypes().length, 0);
});
