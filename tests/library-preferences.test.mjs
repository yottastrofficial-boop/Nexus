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
  moveLibraryShortcut,
  moveLibraryEntryToRoot,
  renameLibraryShortcut,
  duplicateLibraryFolderTree,
  updateLibraryFolderAppearance,
  resetLibraryFolderAppearance,
  setLibraryFolderCollapsed,
  removeLibraryResourceReferences,
  getLibraryFolderIdByPath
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

test("estrutura inicial contém Campanha e Sistema; Sistema + não é uma pasta padrão", () => {
  const seeded = ensureLibraryDefaultFolders(createEmptyLibraryPreferences());
  assert.equal(seeded.baseFoldersInitialized, true);
  assert.equal(seeded.baseTaxonomyVersion, 5);
  const byId = new Map(seeded.folders.map(folder => [folder.id, folder]));
  const roots = seeded.folders.filter(folder => !folder.parentId).map(folder => folder.name).sort();
  assert.deepEqual(roots, ["Campanha", "Sistema"]);
  assert.equal(byId.get("nexus-base-atores").parentId, "nexus-base-campanha");
  assert.ok(byId.has("nexus-base-atores-player-characters"));
  assert.ok(byId.has("nexus-base-atores-non-player-characters"));
  assert.ok(byId.has("nexus-base-itens-itens"));
  assert.ok(byId.has("nexus-base-itens-acessorios"));
  assert.ok(byId.has("nexus-base-itens-arquetipos"));
  assert.ok(byId.has("nexus-base-itens-ancestralidades"));
  assert.ok(byId.has("nexus-base-documentos-missoes"));
  assert.ok(byId.has("nexus-base-assets-animacoes"));
  assert.ok(byId.has("nexus-base-assets-efeitos"));
  assert.equal(byId.get("nexus-base-nexus-temas").parentId, "nexus-base-nexus-appearance");
  assert.equal(byId.get("nexus-base-assets-fontes").parentId, "nexus-base-nexus-appearance");
  assert.equal(byId.get("nexus-base-nexus-appearance").parentId, "nexus-base-sistema");
  assert.equal(byId.get("nexus-base-audio-playlists").parentId, "nexus-base-assets-audio");
  assert.equal(byId.get("nexus-base-macros").parentId, "nexus-base-outros");
  assert.ok(byId.has("nexus-base-macros-automacoes"));
  assert.ok(byId.has("nexus-base-macros-codigos"));
  assert.equal(byId.has("nexus-base-sistema-mais"), false);
  assert.equal(byId.has("nexus-base-sistema-mais-modulos"), false);
  assert.equal(byId.has("nexus-base-atores-recursos-visuais"), false);
  const expandable = new Set(seeded.folders.map(folder => folder.parentId).filter(Boolean));
  assert.ok([...expandable].every(id => seeded.collapsedFolders.includes(id)), "All expandable folders start collapsed.");
  assert.ok(seeded.folders.every(folder => !folder.parentId || byId.has(folder.parentId)));
  assert.equal(ensureLibraryDefaultFolders(seeded).folders.length, seeded.folders.length);
});

test("migração da taxonomia preserva pastas pessoais e redireciona recursos legados", () => {
  const legacy = {
    schemaVersion: 5,
    baseFoldersInitialized: true,
    baseTaxonomyVersion: 4,
    folders: [
      { id: "nexus-base-audio", name: "Áudio", isDefault: true },
      { id: "nexus-base-audio-musica", name: "Música", parentId: "nexus-base-audio", isDefault: true },
      { id: "nexus-base-audio-playlists", name: "Playlists", parentId: "nexus-base-audio", isDefault: true },
      { id: "nexus-base-assets-globais", name: "Assets globais", isDefault: true },
      { id: "nexus-base-assets-fontes", name: "Fontes", parentId: "nexus-base-assets-globais", isDefault: true },
      { id: "nexus-base-nexus", name: "NEXUS", isDefault: true },
      { id: "nexus-base-nexus-appearance", name: "Aparência", parentId: "nexus-base-nexus", isDefault: true },
      { id: "nexus-base-nexus-temas", name: "Temas", parentId: "nexus-base-nexus-appearance", isDefault: true },
      { id: "nexus-base-cenas", name: "Cenas", isDefault: true },
      { id: "nexus-base-cenas-placeables", name: "Elementos de cena", parentId: "nexus-base-cenas", isDefault: true },
      { id: "nexus-base-atores", name: "Atores", isDefault: true },
      { id: "nexus-base-atores-recursos-visuais", name: "Recursos visuais", parentId: "nexus-base-atores", isDefault: true },
      { id: "nexus-base-sistema-mais", name: "Sistema +", isDefault: true },
      { id: "nexus-base-sistema-mais-modulos", name: "Módulos", parentId: "nexus-base-sistema-mais", isDefault: true },
      { id: "module-personal-folder", name: "Extras do módulo", parentId: "nexus-base-sistema-mais-modulos" },
      { id: "campaign-music", name: "Trilha da campanha", parentId: "nexus-base-audio-musica" },
      { id: "campaign-subfolder", name: "Sessão 01", parentId: "campaign-music" }
    ],
    assignments: {
      "media:legacy-track": "nexus-base-audio-musica",
      "media:campaign-track": "campaign-music",
      "media:font": "nexus-base-assets-fontes",
      "design:theme": "nexus-base-nexus-temas",
      "actor:portrait": "nexus-base-atores-recursos-visuais",
      "module:legacy": "nexus-base-sistema-mais-modulos"
    },
    favorites: ["media:legacy-track"],
    recent: ["media:campaign-track"],
    collections: [{ id: "set-1", name: "Masmorra", description: "", resources: ["media:campaign-track"] }],
    shortcuts: [],
    collapsedFolders: []
  };
  const migrated = ensureLibraryDefaultFolders(legacy);
  const folders = new Map(migrated.folders.map(folder => [folder.id, folder]));
  assert.equal(migrated.baseTaxonomyVersion, 5);
  assert.equal(folders.get("nexus-base-audio-playlists").parentId, "nexus-base-assets-audio");
  assert.equal(folders.get("nexus-base-assets-fontes").parentId, "nexus-base-nexus-appearance");
  assert.equal(folders.get("nexus-base-nexus-temas").parentId, "nexus-base-nexus-appearance");
  assert.equal(folders.get("nexus-base-nexus-appearance").parentId, "nexus-base-sistema");
  assert.equal(folders.get("campaign-music").parentId, "nexus-base-assets-audio");
  assert.equal(folders.get("campaign-subfolder").parentId, "campaign-music");
  assert.equal(folders.has("nexus-base-sistema-mais"), false);
  assert.equal(folders.has("nexus-base-sistema-mais-modulos"), false);
  assert.equal(folders.has("nexus-base-atores-recursos-visuais"), false);
  assert.equal(folders.get("module-personal-folder").parentId, "nexus-base-sistema");
  assert.equal(migrated.assignments["media:legacy-track"], "nexus-base-assets-audio");
  assert.equal(migrated.assignments["media:campaign-track"], "campaign-music");
  assert.equal(migrated.assignments["media:font"], "nexus-base-assets-fontes");
  assert.equal(migrated.assignments["design:theme"], "nexus-base-nexus-temas");
  assert.equal(migrated.assignments["actor:portrait"], "nexus-base-atores");
  assert.equal(migrated.assignments["module:legacy"], "nexus-base-sistema");
  assert.deepEqual(migrated.favorites, ["media:legacy-track"]);
  assert.deepEqual(migrated.recent, ["media:campaign-track"]);
  assert.deepEqual(migrated.collections[0].resources, ["media:campaign-track"]);
  assert.equal(ensureLibraryDefaultFolders(migrated).folders.length, migrated.folders.length);
});

test("módulos podem localizar pastas canônicas por caminho estável", () => {
  const seeded = ensureLibraryDefaultFolders(createEmptyLibraryPreferences());
  assert.equal(
    getLibraryFolderIdByPath(seeded, "Biblioteca/Campanha/Itens/Características/Classes"),
    "nexus-base-itens-classes"
  );
  assert.equal(
    getLibraryFolderIdByPath(seeded, ["Sistema", "Aparência", "Temas"]),
    "nexus-base-nexus-temas"
  );
  assert.equal(getLibraryFolderIdByPath(seeded, "Sistema +/Módulos"), "");
});

test("pastas padrão podem ser excluídas com confirmação explícita sem apagar pastas pessoais", () => {
  const seeded = ensureLibraryDefaultFolders(createEmptyLibraryPreferences());
  assert.throws(() => renameLibraryFolder(seeded, "nexus-base-campanha", "Minha campanha"), /não podem ser renomeadas/);
  assert.throws(() => moveLibraryFolder(seeded, "nexus-base-campanha", ""), /não podem ser movidas/);
  assert.doesNotThrow(() => removeLibraryFolder(seeded, "nexus-base-campanha"), "pastas padrão podem ser excluídas pela operação normal");

  const personal = createLibraryFolder(seeded, { id: "my-folder", name: "Minhas notas", parentId: "nexus-base-campanha" });
  const removed = removeLibraryFolder(personal.preferences, "nexus-base-campanha", { allowDefault: true });
  assert.equal(removed.folders.some(item => item.id === "nexus-base-campanha"), false);
  assert.equal(removed.folders.find(item => item.id === "my-folder")?.parentId, "");
  assert.equal(removed.folders.some(item => item.id === "nexus-base-campanha-atores"), false);
  assert.equal(removeLibraryFolder(personal.preferences, "my-folder").folders.some(item => item.id === "my-folder"), false);
});

test("restaurar pastas padrão recria apenas as ausentes e preserva pastas pessoais", () => {
  const seeded = ensureLibraryDefaultFolders(createEmptyLibraryPreferences());
  const personal = createLibraryFolder(seeded, { id: "restore-personal", name: "Pessoal", parentId: "nexus-base-campanha" }).preferences;
  const withoutDefault = removeLibraryFolder(personal, "nexus-base-campanha", { allowDefault: true });
  const restored = ensureLibraryDefaultFolders(withoutDefault, { restoreMissing: true });
  assert.ok(restored.folders.some(folder => folder.id === "nexus-base-campanha"));
  assert.ok(restored.folders.some(folder => folder.id === "restore-personal"));
  assert.equal(restored.folders.find(folder => folder.id === "restore-personal")?.parentId, "", "personal folders are not silently re-parented when defaults return");
  assert.equal(ensureLibraryDefaultFolders(restored, { restoreMissing: true }).folders.length, restored.folders.length);
});

test("excluir recurso pessoal limpa atribuição, favoritos, recentes, conjuntos e atalhos", () => {
  let preferences = createLibraryFolder(createEmptyLibraryPreferences(), { id: "folder", name: "Pessoal" }).preferences;
  preferences = assignLibraryEntryFolder(preferences, "components", "component-1", "folder");
  preferences = toggleLibraryFavorite(preferences, "components", "component-1");
  preferences = recordLibraryRecent(preferences, "components", "component-1");
  const created = createLibraryCollection(preferences, { id: "set", name: "Conjunto" });
  preferences = toggleLibraryCollectionResource(created.preferences, "set", "components:component-1");
  preferences = createLibraryShortcut(preferences, { id: "shortcut", name: "Atalho", resourceKey: "components:component-1", reference: { providerId: "nexus-library", id: "components:component-1" } }).preferences;
  const cleaned = removeLibraryResourceReferences(preferences, ["components:component-1"]);
  assert.equal(cleaned.assignments["components:component-1"], undefined);
  assert.deepEqual(cleaned.favorites, []);
  assert.deepEqual(cleaned.recent, []);
  assert.deepEqual(cleaned.collections[0].resources, []);
  assert.equal(cleaned.shortcuts.length, 0);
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

test("mover um recurso para a raiz realiza movimento real sem criar atalho", () => {
  const seeded = ensureLibraryDefaultFolders(createEmptyLibraryPreferences());
  const folder = createLibraryFolder(seeded, { id: "personal-folder", name: "Minha pasta" });
  const assigned = assignLibraryEntryFolder(folder.preferences, "foundry-documents", "Actor.abc", "personal-folder");
  const moved = moveLibraryEntryToRoot(assigned, {
    name: "Ator de teste",
    resourceKey: "foundry-documents:Actor.abc",
    reference: { providerId: "foundry-documents", id: "Actor.abc" }
  });
  assert.equal(moved.assignments["foundry-documents:Actor.abc"], undefined);
  assert.deepEqual(moved.rootEntries, ["foundry-documents:Actor.abc"]);
  assert.equal(moved.shortcuts.length, 0, "A operação mover não deve criar atalho.");
  const repeated = moveLibraryEntryToRoot(moved, {
    name: "Ator de teste",
    resourceKey: "foundry-documents:Actor.abc"
  });
  assert.deepEqual(repeated.rootEntries, ["foundry-documents:Actor.abc"], "Mover novamente não deve duplicar entradas.");
});

test("atalhos podem ser renomeados, movidos e removidos sem alterar o recurso original", () => {
  const root = createLibraryFolder(createEmptyLibraryPreferences(), { id: "root", name: "Raiz" });
  const target = createLibraryFolder(root.preferences, { id: "target", name: "Destino" });
  const created = createLibraryShortcut(target.preferences, {
    id: "shortcut",
    name: "Atalho original",
    resourceKey: "foundry-documents:Actor.abc",
    reference: { providerId: "foundry-documents", id: "Actor.abc" },
    folderId: "root"
  });
  const renamed = renameLibraryShortcut(created.preferences, "shortcut", "Ator principal");
  assert.equal(renamed.shortcuts[0].name, "Ator principal");
  const moved = moveLibraryShortcut(renamed, "shortcut", "target");
  assert.equal(moved.shortcuts[0].folderId, "target");
  assert.throws(() => moveLibraryShortcut(moved, "shortcut", "missing"), /não existe/);
  assert.equal(removeLibraryShortcut(moved, "shortcut").shortcuts.length, 0);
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


test("itens ocultos da Biblioteca são normalizados, limitados e preservados", () => {
  const normalized = normalizeLibraryPreferences({
    ...createEmptyLibraryPreferences(),
    hiddenResourceKeys: ["foundry-documents:Actor.a", "foundry-documents:Actor.a", "", 7, "module-provider:asset-1"]
  });
  assert.deepEqual(normalized.hiddenResourceKeys, ["foundry-documents:Actor.a", "module-provider:asset-1"]);
  assert.equal(normalizeLibraryPreferences({ ...normalized, hiddenResourceKeys: ["x".repeat(161)] }).hiddenResourceKeys.length, 0);
});


test("preferências de versão futura são recusadas sem serem convertidas em preferências vazias", () => {
  const future = {
    ...createEmptyLibraryPreferences(),
    schemaVersion: 6,
    folders: [{ id: "future-folder", name: "Preservar" }],
    favorites: ["foundry-documents:Actor.future"]
  };
  assert.throws(
    () => normalizeLibraryPreferences(future),
    /versão mais nova do NEXUS/
  );
});

test("atalhos preservam identidade e modo de Modelos Base e Compartilhados", () => {
  const initial = createEmptyLibraryPreferences();
  const base = createLibraryShortcut(initial, {
    id: "base-shortcut",
    name: "Modelo Base",
    resourceKey: "foundry-documents:Compendium.world.nexus-library-actors.Actor.base",
    reference: {
      providerId: "foundry-documents",
      id: "Compendium.world.nexus-library-actors.Actor.base",
      originUuid: "Actor.original",
      definitionId: "Compendium.world.nexus-library-actors.Actor.base",
      definitionVersion: 1,
      resourceMode: "base"
    }
  });
  const shared = createLibraryShortcut(base.preferences, {
    id: "shared-shortcut",
    name: "Modelo Compartilhado",
    resourceKey: "foundry-documents:Compendium.world.nexus-library-actors.Actor.shared",
    reference: {
      providerId: "foundry-documents",
      id: "Compendium.world.nexus-library-actors.Actor.shared",
      definitionId: "Compendium.world.nexus-library-actors.Actor.shared",
      definitionVersion: 3,
      resourceMode: "shared"
    }
  });
  const normalized = normalizeLibraryPreferences(shared.preferences);
  assert.equal(normalized.shortcuts.find(item => item.id === "base-shortcut").reference.resourceMode, "base");
  assert.equal(normalized.shortcuts.find(item => item.id === "base-shortcut").reference.definitionId,
    "Compendium.world.nexus-library-actors.Actor.base");
  assert.equal(normalized.shortcuts.find(item => item.id === "shared-shortcut").reference.resourceMode, "shared");
  assert.equal(normalized.shortcuts.find(item => item.id === "shared-shortcut").reference.definitionVersion, 3);
});

import { toggleLibraryFavoriteKey, pushLibraryRecentKey, LIBRARY_RECENT_LIMIT, LIBRARY_FAVORITES_LIMIT } from "../scripts/core/library-preferences.js";

test("favoritos: alternar adiciona no topo, remove sem mutar e respeita o limite", () => {
  const base = ["a", "b"];
  const added = toggleLibraryFavoriteKey(base, "c");
  assert.deepEqual(added, { active: false, favorites: ["c", "a", "b"] });
  assert.deepEqual(base, ["a", "b"], "a lista original não pode ser mutada");
  assert.deepEqual(toggleLibraryFavoriteKey(added.favorites, "a"), { active: true, favorites: ["c", "b"] });
  const full = Array.from({ length: LIBRARY_FAVORITES_LIMIT }, (_, i) => `k${i}`);
  const overflow = toggleLibraryFavoriteKey(full, "novo").favorites;
  assert.equal(overflow.length, LIBRARY_FAVORITES_LIMIT);
  assert.equal(overflow[0], "novo");
  assert.deepEqual(toggleLibraryFavoriteKey(undefined, "x").favorites, ["x"]);
});

test("recentes: move para o topo sem duplicar e respeita o limite", () => {
  assert.deepEqual(pushLibraryRecentKey(["a", "b", "c"], "b"), ["b", "a", "c"]);
  const full = Array.from({ length: LIBRARY_RECENT_LIMIT }, (_, i) => `k${i}`);
  const next = pushLibraryRecentKey(full, "novo");
  assert.equal(next.length, LIBRARY_RECENT_LIMIT);
  assert.deepEqual([next[0], next.at(-1)], ["novo", `k${LIBRARY_RECENT_LIMIT - 2}`]);
});

test("as funções de preferências e as da interface compartilham a mesma regra", () => {
  const prefs = createEmptyLibraryPreferences();
  const fav = toggleLibraryFavorite(prefs, "components", "x");
  assert.equal(fav.favorites.length, 1);
  assert.equal(toggleLibraryFavorite(fav, "components", "x").favorites.length, 0);
  assert.equal(recordLibraryRecent(prefs, "components", "x").recent.length, 1);
});

test("copiar pasta para a própria hierarquia é recusado e não altera as preferências", () => {
  let preferences = createLibraryFolder({}, { id: "pai", name: "Pai" }).preferences;
  preferences = createLibraryFolder(preferences, { id: "filha", name: "Filha", parentId: "pai" }).preferences;
  const before = JSON.stringify(preferences);
  for (const destination of ["pai", "filha"]) {
    assert.throws(() => duplicateLibraryFolderTree(preferences, "pai", { parentId: destination }), /própria hierarquia/);
  }
  assert.equal(JSON.stringify(preferences), before);
  const copied = duplicateLibraryFolderTree(preferences, "filha", { parentId: "" }).preferences.folders;
  assert.equal(copied.filter(folder => /^Filha/.test(folder.name)).length, 2, "copiar para fora da hierarquia continua permitido");
});
