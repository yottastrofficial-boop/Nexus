import test from "node:test";
import assert from "node:assert/strict";
import { createLibraryModuleFolderService } from "../scripts/core/library-module-folders.js";

function createUser() {
  let preferences = null;
  return {
    getFlag: (scope, key) => scope === "nexus" && key === "libraryPreferences" ? preferences : null,
    setFlag: async (scope, key, value) => { if (scope === "nexus" && key === "libraryPreferences") preferences = value; },
    get preferences() { return preferences; }
  };
}

test("creates a shared Modules root and isolated stable folders per module", async () => {
  const user = createUser();
  const service = createLibraryModuleFolderService({ getUser: () => user });
  const spells = await service.ensure(["Módulos", "Magias"], "nexus-spells", "Magias");
  const feats = await service.ensure(["Módulos", "Talentos"], "nexus-feats", "Talentos");
  const spellsAgain = await service.ensure(["Módulos", "Magias"], "nexus-spells", "Magias");
  assert.equal(spells, spellsAgain);
  assert.notEqual(spells, feats);
  const folders = user.preferences.folders;
  assert.equal(folders.filter(folder => folder.name === "Módulos" && !folder.parentId).length, 1);
  assert.equal(folders.find(folder => folder.id === spells).name, "Magias");
  assert.equal(folders.find(folder => folder.id === feats).name, "Talentos");
});

test("does not create folders when no user is available", async () => {
  const service = createLibraryModuleFolderService({ getUser: () => null });
  assert.equal(await service.ensure(["Módulos", "Magias"], "nexus-spells"), "");
});
