import test from "node:test";
import assert from "node:assert/strict";
import { createLibraryModuleBridge } from "../scripts/core/library-module-bridge.js";

test("module resources share the Library and receive stable module folders", async () => {
  let preferences = {};
  const providers = new Map();
  const bridge = createLibraryModuleBridge({
    getPreferences: () => preferences,
    savePreferences: async updater => { preferences = await updater(preferences); return preferences; },
    registerProvider: provider => {
      providers.set(provider.id, provider);
      return () => providers.delete(provider.id);
    }
  });
  const module = await bridge.registerModule({
    id: "nexus-magic",
    name: "Magias",
    folders: [["Magias", "Feitiços"], ["Magias", "Rituais"]],
    provider: {
      id: "nexus-magic-content",
      label: "Biblioteca de Magias",
      list: async () => ({ items: [{ id: "spell-1", name: "Luz Arcana", type: "spell", folderPath: ["Magias", "Feitiços"] }], total: 1 })
    }
  });
  const provider = providers.get("nexus-magic-content");
  const page = await provider.list({});
  assert.equal(page.items[0].moduleId, "nexus-magic");
  assert.equal(page.items[0].libraryFolderId, module.folderIdFor(["Magias", "Feitiços"]));
  assert.notEqual(page.items[0].libraryFolderId, module.folderId);
  assert.ok(preferences.folders.some(folder => folder.id === module.folderId && folder.name === "Magias"));
  const disposeHandler = module.registerCardHandler({ cardType: "spell", validate: data => data?.cost >= 0, apply: () => true });
  assert.equal(bridge.getCardHandler("nexus-magic", "spell").apply(), true);
  assert.equal(bridge.getCardHandler("nexus-magic", "spell").validate({ cost: 1 }), true);
  assert.equal(disposeHandler(), true);
  assert.equal(bridge.getModules().length, 1);
  assert.equal(bridge.unregisterModule("nexus-magic"), true);
  assert.equal(providers.has("nexus-magic-content"), false);
  assert.ok(preferences.folders.some(folder => folder.id === module.folderId), "Unregister must not delete user folders.");
});

test("rejects duplicate modules and invalid IDs", async () => {
  const bridge = createLibraryModuleBridge({
    getPreferences: () => ({}), savePreferences: async updater => updater({}),
    registerProvider: () => () => {}
  });
  await assert.rejects(() => bridge.registerModule({ id: "bad id", name: "Bad" }), /ID de módulo/);
  await bridge.registerModule({ id: "nexus-example", name: "Exemplo" });
  await assert.rejects(() => bridge.registerModule({ id: "nexus-example", name: "Outro" }), /já registrado/);
});
