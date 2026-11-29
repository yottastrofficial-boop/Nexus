import test from "node:test";
import assert from "node:assert/strict";
import {
  createEmptyLibraryPreferences,
  createLibraryFolder,
  moveLibraryFolder,
  renameLibraryFolder,
  removeLibraryFolder,
  assignLibraryEntryFolder,
  toggleLibraryFavorite,
  recordLibraryRecent,
  createLibraryCollection,
  renameLibraryCollection,
  toggleLibraryCollectionResource,
  removeLibraryCollection,
  normalizeLibraryPreferences,
  updateLibraryPreferences,
  ensureLibraryDefaultFolders,
  createLibraryShortcut,
  removeLibraryShortcut,
  duplicateLibraryFolderTree,
  updateLibraryFolderAppearance,
  resetLibraryFolderAppearance,
  setLibraryFolderCollapsed
} from "../scripts/core/library-preferences.js";

test("pastas universais podem ser criadas, renomeadas e removidas sem apagar recursos", () => {
  const initial = createEmptyLibraryPreferences();
  const created = createLibraryFolder(initial, { id: "folder-global", name: "Referências" });
  const assigned = assignLibraryEntryFolder(created.preferences, "foundry-documents", "Actor.abc", "folder-global");
  const renamed = renameLibraryFolder(assigned, "folder-global", "Documentos");
  assert.equal(renamed.folders[0].name, "Documentos");
  assert.equal(renamed.assignments["foundry-documents:Actor.abc"], "folder-global");

  const removed = removeLibraryFolder(renamed, "folder-global");
  assert.equal(removed.folders.length, 0);
  assert.equal(removed.assignments["foundry-documents:Actor.abc"], undefined);
});

test("pastas vinculadas a coleção preservam a restrição de escopo", () => {
  const created = createLibraryFolder(createEmptyLibraryPreferences(), {
    id: "folder-components",
    name: "Componentes",
    collection: "components"
  });
  assert.throws(
    () => assignLibraryEntryFolder(created.preferences, "foundry-documents", "Actor.abc", "folder-components"),
    /não pertence a esta coleção/
  );
});

test("favoritos e recentes aceitam identidades de provedores diferentes", () => {
  let preferences = createEmptyLibraryPreferences();
  preferences = toggleLibraryFavorite(preferences, "foundry-documents", "Actor.abc");
  preferences = recordLibraryRecent(preferences, "world-flows", "flow-1");
  assert.deepEqual(preferences.favorites, ["foundry-documents:Actor.abc"]);
  assert.deepEqual(preferences.recent, ["world-flows:flow-1"]);
});

test("coleções universais agrupam referências de provedores e tipos diferentes", () => {
  const legacy = { schemaVersion: 1, folders: [], assignments: {}, favorites: [], recent: [] };
  const migrated = normalizeLibraryPreferences(legacy);
  assert.equal(migrated.schemaVersion, 5);
  assert.deepEqual(migrated.collections, []);

  const created = createLibraryCollection(migrated, { id: "collection-session", name: "Sessão" });
  let preferences = toggleLibraryCollectionResource(created.preferences, "collection-session", "nexus-library:components:health");
  preferences = toggleLibraryCollectionResource(preferences, "collection-session", "foundry-documents:Actor.abc");
  preferences = toggleLibraryCollectionResource(preferences, "collection-session", "nexus-library:world-flows:flow-1");
  assert.equal(preferences.collections[0].resources.length, 3);

  preferences = renameLibraryCollection(preferences, "collection-session", "Preparação");
  assert.equal(preferences.collections[0].name, "Preparação");
  preferences = toggleLibraryCollectionResource(preferences, "collection-session", "foundry-documents:Actor.abc");
  assert.equal(preferences.collections[0].resources.length, 2);
  preferences = removeLibraryCollection(preferences, "collection-session");
  assert.equal(preferences.collections.length, 0);
});


test("pastas suportam hierarquia, movimentação e remoção recursiva sem ciclos", () => {
  const root = createLibraryFolder(createEmptyLibraryPreferences(), {
    id: "folder-root", name: "Assets"
  });
  const child = createLibraryFolder(root.preferences, {
    id: "folder-child", name: "Imagens", parentId: "folder-root"
  });
  const grandchild = createLibraryFolder(child.preferences, {
    id: "folder-grandchild", name: "Mapas", parentId: "folder-child"
  });
  assert.equal(grandchild.preferences.schemaVersion, 5);
  assert.equal(grandchild.folder.parentId, "folder-child");
  assert.throws(
    () => moveLibraryFolder(grandchild.preferences, "folder-root", "folder-grandchild"),
    /própria hierarquia/
  );
  const moved = moveLibraryFolder(grandchild.preferences, "folder-grandchild", "");
  assert.equal(moved.folders.find(folder => folder.id === "folder-grandchild").parentId, "");
  const assigned = assignLibraryEntryFolder(moved, "foundry-documents", "Actor.abc", "folder-child");
  const withShortcut = createLibraryShortcut(assigned, { id: "folder-shortcut", name: "Atalho", resourceKey: "foundry-documents:Actor.abc", reference: { providerId: "foundry-documents", id: "Actor.abc" }, folderId: "folder-child" });
  const removed = removeLibraryFolder(withShortcut.preferences, "folder-root");
  assert.deepEqual(removed.folders.map(folder => folder.id), ["folder-grandchild"]);
  assert.equal(removed.shortcuts[0].folderId, "");
  assert.equal(removed.assignments["foundry-documents:Actor.abc"], undefined);
});

test("normalização preserva pastas legadas como raiz e repara hierarquia inválida", () => {
  const migrated = normalizeLibraryPreferences({
    schemaVersion: 2,
    folders: [
      { id: "legacy", name: "Legada" },
      { id: "a", name: "A", parentId: "b" },
      { id: "b", name: "B", parentId: "a" },
      { id: "orphan", name: "Órfã", parentId: "missing" }
    ],
    assignments: {}
  });
  assert.equal(migrated.folders.find(folder => folder.id === "legacy").parentId, "");
  assert.equal(migrated.folders.find(folder => folder.id === "orphan").parentId, "");
  assert.equal(migrated.folders.filter(folder => folder.parentId === "").length, 3);
});

test("estrutura inicial da Biblioteca é completa, localizada e aplicada uma única vez", () => {
  const seeded = ensureLibraryDefaultFolders(createEmptyLibraryPreferences());
  assert.equal(seeded.baseFoldersInitialized, true);
  assert.equal(seeded.baseTaxonomyVersion, 3);
  const byId = new Map(seeded.folders.map(folder => [folder.id, folder]));
  for (const id of [
    "nexus-base-atores", "nexus-base-itens", "nexus-base-cenas", "nexus-base-documentos",
    "nexus-base-baralhos", "nexus-base-tabelas-rolagem", "nexus-base-audio-playlists",
    "nexus-base-compendios", "nexus-base-macros", "nexus-base-assets-globais", "nexus-base-nexus"
  ]) assert.ok(byId.has(id), id);
  assert.equal(byId.get("nexus-base-documentos").name, "Diários");
  assert.equal(byId.get("nexus-base-assets-globais").name, "Assets globais");
  assert.equal(byId.get("nexus-base-audio-playlists").parentId, "");
  assert.ok(byId.has("nexus-base-itens-personagem"));
  assert.ok(byId.has("nexus-base-nexus-appearance"));
  assert.ok(byId.has("nexus-base-nexus-logica"));
  assert.equal(byId.get("nexus-base-assets-fontes").parentId, "nexus-base-assets-globais");
  assert.equal(byId.get("nexus-base-nexus-temas").parentId, "nexus-base-nexus-appearance");
  assert.ok(byId.has("nexus-base-macros-automacoes"));
  assert.ok(byId.has("nexus-base-macros-codigos"));
  const expandable = new Set(seeded.folders.map(folder => folder.parentId).filter(Boolean));
  assert.ok([...expandable].every(id => seeded.collapsedFolders.includes(id)), "All expandable folders start collapsed.");
  assert.ok(!byId.has("nexus-base-audio"));
  assert.ok(!byId.has("nexus-base-cenas-placeables"));
  assert.ok(!seeded.folders.some(folder => /Música de combate|Música de exploração|placeables/i.test(folder.name)));
  assert.ok(seeded.folders.every(folder => !folder.parentId || byId.has(folder.parentId)));
  assert.ok(seeded.collapsedFolders.length > 0);
  assert.equal(ensureLibraryDefaultFolders(seeded).folders.length, seeded.folders.length);
});

test("migração da taxonomia preserva pastas pessoais, atribuições e referências antigas", () => {
  const legacy = {
    schemaVersion: 4,
    baseFoldersInitialized: true,
    folders: [
      { id: "nexus-base-audio", name: "Áudio", isDefault: true },
      { id: "nexus-base-audio-musica", name: "Música", parentId: "nexus-base-audio", isDefault: true },
      { id: "nexus-base-audio-playlists", name: "Playlists", parentId: "nexus-base-audio", isDefault: true },
      { id: "nexus-base-assets-globais", name: "Assets globais", isDefault: true },
      { id: "nexus-base-assets-fontes", name: "Fontes", parentId: "nexus-base-assets-globais", isDefault: true },
      { id: "nexus-base-cenas", name: "Cenas", isDefault: true },
      { id: "nexus-base-cenas-placeables", name: "Elementos de cena", parentId: "nexus-base-cenas", isDefault: true },
      { id: "campaign-music", name: "Trilha da campanha", parentId: "nexus-base-audio-musica" },
      { id: "campaign-subfolder", name: "Sessão 01", parentId: "campaign-music" }
    ],
    assignments: {
      "media:legacy-track": "nexus-base-audio-musica",
      "media:campaign-track": "campaign-music",
      "media:font": "nexus-base-assets-fontes"
    },
    favorites: ["media:legacy-track"],
    recent: ["media:campaign-track"],
    collections: [{ id: "set-1", name: "Masmorra", description: "", resources: ["media:campaign-track"] }],
    shortcuts: [],
    collapsedFolders: []
  };
  const migrated = ensureLibraryDefaultFolders(legacy);
  const folders = new Map(migrated.folders.map(folder => [folder.id, folder]));
  assert.equal(folders.get("nexus-base-audio-playlists").parentId, "");
  assert.equal(folders.get("nexus-base-assets-fontes").parentId, "nexus-base-assets-globais");
  assert.equal(folders.get("campaign-music").parentId, "nexus-base-assets-audio");
  assert.equal(folders.get("campaign-subfolder").parentId, "campaign-music");
  assert.equal(migrated.assignments["media:legacy-track"], "nexus-base-assets-audio");
  assert.equal(migrated.assignments["media:campaign-track"], "campaign-music");
  assert.equal(migrated.assignments["media:font"], "nexus-base-assets-fontes");
  assert.deepEqual(migrated.favorites, ["media:legacy-track"]);
  assert.deepEqual(migrated.recent, ["media:campaign-track"]);
  assert.deepEqual(migrated.collections[0].resources, ["media:campaign-track"]);
  assert.equal(ensureLibraryDefaultFolders(migrated).folders.length, migrated.folders.length);
});

test("taxonomia v3 migra preferências já inicializadas na v2", () => {
  const v2 = ensureLibraryDefaultFolders(createEmptyLibraryPreferences());
  v2.baseTaxonomyVersion = 2;
  v2.baseFoldersInitialized = true;
  v2.folders = v2.folders.filter(folder => !["nexus-base-macros-automacoes", "nexus-base-macros-codigos"].includes(folder.id));
  v2.folders.find(folder => folder.id === "nexus-base-assets-fontes").parentId = "nexus-base-nexus-appearance";
  v2.folders.find(folder => folder.id === "nexus-base-assets-globais").name = "Mídia";
  v2.collapsedFolders = [];
  const migrated = ensureLibraryDefaultFolders(v2);
  const byId = new Map(migrated.folders.map(folder => [folder.id, folder]));
  assert.equal(migrated.baseTaxonomyVersion, 3);
  assert.equal(byId.get("nexus-base-assets-globais").name, "Assets globais");
  assert.equal(byId.get("nexus-base-assets-fontes").parentId, "nexus-base-assets-globais");
  assert.ok(byId.has("nexus-base-nexus-temas"));
  assert.ok(byId.has("nexus-base-macros-automacoes"));
  assert.ok(byId.has("nexus-base-macros-codigos"));
  assert.ok(migrated.collapsedFolders.includes("nexus-base-assets-globais"));
});

test("aparência de pastas aceita somente cores e ícones permitidos e pode ser restaurada", () => {
  const root = createLibraryFolder(createEmptyLibraryPreferences(), { id: "folder-style", name: "Criaturas" });
  const styled = updateLibraryFolderAppearance(root.preferences, "folder-style", { color: "#64748b", icon: "dragon" });
  assert.deepEqual(styled.folders[0].appearance, { color: "#64748b", icon: "dragon" });
  assert.throws(() => updateLibraryFolderAppearance(styled, "folder-style", { color: "red", icon: "dragon" }), /hexadecimal/);
  assert.throws(() => updateLibraryFolderAppearance(styled, "folder-style", { color: "#64748b", icon: "fa-arbitrary" }), /não é permitido/);
  const reset = resetLibraryFolderAppearance(styled, "folder-style");
  assert.equal(reset.folders[0].appearance, undefined);
});

test("estado de expansão é persistido por usuário e removido com a pasta", () => {
  const root = createLibraryFolder(createEmptyLibraryPreferences(), { id: "folder-expand", name: "NEXUS" });
  const collapsed = setLibraryFolderCollapsed(root.preferences, "folder-expand", true);
  assert.deepEqual(collapsed.collapsedFolders, ["folder-expand"]);
  const expanded = setLibraryFolderCollapsed(collapsed, "folder-expand", false);
  assert.deepEqual(expanded.collapsedFolders, []);
});

test("atalhos preservam a referência original e podem ser removidos", () => {
  const created = createLibraryShortcut(createEmptyLibraryPreferences(), {
    id: "shortcut-actor",
    name: "Meu personagem",
    resourceKey: "foundry-documents:Actor.abc",
    reference: { providerId: "foundry-documents", id: "Actor.abc" }
  });
  assert.equal(created.shortcut.reference.id, "Actor.abc");
  assert.equal(created.preferences.shortcuts.length, 1);
  const removed = removeLibraryShortcut(created.preferences, "shortcut-actor");
  assert.equal(removed.shortcuts.length, 0);
});

test("duplicar pasta copia apenas a hierarquia organizacional", () => {
  const root = createLibraryFolder(createEmptyLibraryPreferences(), { id: "source", name: "Assets" });
  const child = createLibraryFolder(root.preferences, { id: "source-child", name: "Tokens", parentId: "source" });
  const assigned = assignLibraryEntryFolder(child.preferences, "media", "image-1", "source-child");
  const copied = duplicateLibraryFolderTree(assigned, "source", { parentId: "", idPrefix: "test-copy" });
  const copiedRoot = copied.folder;
  const copiedChild = copied.preferences.folders.find(folder => folder.parentId === copiedRoot.id);
  assert.equal(copiedRoot.name, "Assets (cópia)");
  assert.equal(copiedChild.name, "Tokens");
  assert.equal(copied.preferences.assignments["media:image-1"], "source-child");
  assert.equal(copied.preferences.folders.length, 4);
});


test("gravações concorrentes de preferências aplicam atualizações sobre o snapshot mais recente", async () => {
  const user = {
    stored: createEmptyLibraryPreferences(),
    writes: 0,
    getFlag(scope, key) {
      assert.equal(scope, "nexus");
      assert.equal(key, "libraryPreferences");
      return this.stored;
    },
    async setFlag(scope, key, value) {
      this.writes++;
      await new Promise(resolve => setTimeout(resolve, this.writes === 1 ? 10 : 0));
      this.stored = value;
      return value;
    }
  };

  await Promise.all([
    updateLibraryPreferences(user, current => ({
      ...current,
      favorites: ["nexus-library:components:health"]
    })),
    updateLibraryPreferences(user, current => ({
      ...current,
      recent: ["foundry-documents:Actor.abc"]
    }))
  ]);

  assert.deepEqual(user.stored.favorites, ["nexus-library:components:health"]);
  assert.deepEqual(user.stored.recent, ["foundry-documents:Actor.abc"]);
  assert.equal(user.writes, 2);
});

test("uma falha de persistência não bloqueia atualizações posteriores de preferências", async () => {
  const user = {
    stored: createEmptyLibraryPreferences(),
    failNextWrite: true,
    getFlag() { return this.stored; },
    async setFlag(scope, key, value) {
      if (this.failNextWrite) {
        this.failNextWrite = false;
        throw new Error("falha simulada");
      }
      this.stored = value;
      return value;
    }
  };

  await assert.rejects(
    updateLibraryPreferences(user, current => ({ ...current, favorites: ["item:a"] })),
    /falha simulada/
  );
  await updateLibraryPreferences(user, current => ({ ...current, recent: ["item:b"] }));
  assert.deepEqual(user.stored.favorites, []);
  assert.deepEqual(user.stored.recent, ["item:b"]);
});
