import { normalizeExplorerTree, moveExplorerTreeNode } from "./explorer-tree-model.js";
/**
 * User-local organization metadata for the NEXUS Library.
 * Kept separate from reusable definitions so folders/favorites never mutate assets.
 */
const MAX_FOLDERS = 250;
const MAX_RECENT = 30;
const MAX_FAVORITES = 500;
const MAX_COLLECTIONS = 100;
const MAX_COLLECTION_RESOURCES = 1000;
const cleanText = (value, limit = 80) => String(value ?? "").trim().slice(0, limit);
const referenceKey = (collection, entryId) => `${String(collection ?? "")}:${String(entryId ?? "")}`;

const preferenceWriteQueues = new WeakMap();

function enqueueLibraryPreferencesWrite(user, operation) {
  const previous = preferenceWriteQueues.get(user) ?? Promise.resolve();
  const pending = previous.catch(() => {}).then(operation);
  preferenceWriteQueues.set(user, pending);
  return pending.finally(() => {
    if (preferenceWriteQueues.get(user) === pending) preferenceWriteQueues.delete(user);
  });
}

/**
 * Applies a read-modify-write update against the latest user preference snapshot.
 * Concurrent operations for the same user are serialized to prevent stale snapshots
 * from overwriting unrelated folders, favorites, recents or collections.
 */
export function updateLibraryPreferences(user, updater) {
  if (!user || (typeof user !== "object" && typeof user !== "function")) {
    throw new Error("Não foi possível identificar o usuário da Biblioteca.");
  }
  if (typeof user.setFlag !== "function") {
    throw new Error("Não foi possível salvar as preferências da Biblioteca.");
  }
  if (typeof updater !== "function") {
    throw new TypeError("A atualização das preferências precisa ser uma função.");
  }
  return enqueueLibraryPreferencesWrite(user, async () => {
    const current = normalizeLibraryPreferences(user.getFlag?.("nexus", "libraryPreferences"));
    const result = await updater(current);
    const saved = normalizeLibraryPreferences(result ?? current);
    await user.setFlag("nexus", "libraryPreferences", saved);
    return saved;
  });
}

const LIBRARY_FOLDER_ICON_KEYS = new Set([
  "folder", "actors", "dragon", "equipment", "map", "book", "dice", "cards",
  "music", "image", "landscape", "palette", "font", "puzzle", "layers",
  "scroll", "sparkles", "archive", "star"
]);
const LIBRARY_FOLDER_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

function normalizeLibraryFolderAppearance(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const color = typeof raw.color === "string" && LIBRARY_FOLDER_COLOR.test(raw.color.trim()) ? raw.color.trim().toLowerCase() : "";
  const icon = LIBRARY_FOLDER_ICON_KEYS.has(String(raw.icon ?? "")) ? String(raw.icon) : "";
  return color || icon ? { ...(color ? { color } : {}), ...(icon ? { icon } : {}) } : null;
}

export function createEmptyLibraryPreferences() {
  return { schemaVersion: 5, baseTaxonomyVersion: 0, baseFoldersInitialized: false, folders: [], assignments: {}, favorites: [], recent: [], collections: [], shortcuts: [], collapsedFolders: [], hiddenResourceKeys: [], rootEntries: [] };
}

export function normalizeLibraryPreferences(raw = {}) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return createEmptyLibraryPreferences();
  if (Number.isFinite(Number(raw.schemaVersion)) && Number(raw.schemaVersion) > 5) {
    throw new Error("Estas preferências da Biblioteca foram criadas por uma versão mais nova do NEXUS.");
  }
  const source = [1, 2, 3, 4, 5].includes(raw.schemaVersion) ? raw : {};
  const rawFolders = Array.isArray(source.folders) ? source.folders : [];
  const assignments = source.assignments && typeof source.assignments === "object" && !Array.isArray(source.assignments) ? source.assignments : {};
  const favorites = Array.isArray(source.favorites) ? source.favorites : [];
  const recent = Array.isArray(source.recent) ? source.recent : [];
  const collections = Array.isArray(source.collections) ? source.collections : [];
  const shortcuts = Array.isArray(source.shortcuts) ? source.shortcuts : [];
  const hiddenResourceKeys = Array.isArray(source.hiddenResourceKeys) ? source.hiddenResourceKeys : [];
  const rootEntries = Array.isArray(source.rootEntries) ? source.rootEntries : [];
  const folders = normalizeExplorerTree([...new Map(rawFolders.map(folder => {
    const id = cleanText(folder?.id, 64);
    return [id, id ? {
      id,
      name: cleanText(folder?.name) || "Pasta sem nome",
      collection: cleanText(folder?.collection, 32),
      parentId: cleanText(folder?.parentId, 64),
      isDefault: folder?.isDefault === true,
      ...(normalizeLibraryFolderAppearance(folder?.appearance) ? { appearance: normalizeLibraryFolderAppearance(folder?.appearance) } : {})
    } : null];
  }).filter(([id, value]) => id && value)).values()], { maxNodes: MAX_FOLDERS });
  const validFolderIds = new Set(folders.map(folder => folder.id));
  return {
    schemaVersion: 5,
    baseTaxonomyVersion: Math.max(0, Math.floor(Number(source.baseTaxonomyVersion) || 0)),
    baseFoldersInitialized: source.baseFoldersInitialized === true,
    folders,
    assignments: Object.fromEntries(Object.entries(assignments)
      .filter(([key, value]) => key.length <= 160 && typeof value === "string" && validFolderIds.has(value))
      .map(([key, value]) => [key, cleanText(value, 64)])),
    favorites: [...new Set(favorites.filter(value => typeof value === "string" && value.length <= 160))].slice(0, MAX_FAVORITES),
    recent: [...new Set(recent.filter(value => typeof value === "string" && value.length <= 160))].slice(0, MAX_RECENT),
    hiddenResourceKeys: [...new Set(hiddenResourceKeys.filter(value => typeof value === "string" && value.length > 0 && value.length <= 160))].slice(0, 1000),
    rootEntries: [...new Set(rootEntries.filter(value => typeof value === "string" && value.length > 0 && value.length <= 160))].slice(0, 1000),
    collections: [...new Map(collections.map(collection => {
      const id = cleanText(collection?.id, 64);
      if (!id) return [null, null];
      const resources = Array.isArray(collection?.resources)
        ? [...new Set(collection.resources.filter(value => typeof value === "string" && value.length <= 160))].slice(0, MAX_COLLECTION_RESOURCES)
        : [];
      return [id, {
        id,
        name: cleanText(collection?.name) || "Coleção sem nome",
        description: cleanText(collection?.description, 240),
        resources
      }];
    }).filter(([id, value]) => id && value)).values()].slice(0, MAX_COLLECTIONS),
    collapsedFolders: [...new Set((Array.isArray(source.collapsedFolders) ? source.collapsedFolders : []).filter(value => typeof value === "string" && value.length <= 64 && validFolderIds.has(value)))],
    shortcuts: [...new Map(shortcuts.map(shortcut => {
      const id = cleanText(shortcut?.id, 64);
      const resourceKey = cleanText(shortcut?.resourceKey, 160);
      const providerId = cleanText(shortcut?.reference?.providerId, 64);
      const referenceId = cleanText(shortcut?.reference?.id ?? shortcut?.reference?.uuid, 160);
      if (!id || !resourceKey || !providerId || !referenceId) return [null, null];
      return [id, {
        id,
        name: cleanText(shortcut?.name) || "Atalho sem nome",
        resourceKey,
        reference: {
          providerId,
          id: referenceId,
          ...(cleanText(shortcut?.reference?.originUuid, 256) ? { originUuid: cleanText(shortcut.reference.originUuid, 256) } : {}),
          ...(cleanText(shortcut?.reference?.documentName, 64) ? { documentName: cleanText(shortcut.reference.documentName, 64) } : {}),
          ...(cleanText(shortcut?.reference?.documentType, 64) ? { documentType: cleanText(shortcut.reference.documentType, 64) } : {}),
          ...(cleanText(shortcut?.reference?.pack, 160) ? { pack: cleanText(shortcut.reference.pack, 160) } : {}),
          ...(cleanText(shortcut?.reference?.definitionId, 256) ? { definitionId: cleanText(shortcut.reference.definitionId, 256) } : {}),
          ...(Number.isInteger(Number(shortcut?.reference?.definitionVersion)) && Number(shortcut.reference.definitionVersion) > 0
            ? { definitionVersion: Number(shortcut.reference.definitionVersion) } : {}),
          ...( ["base", "shared", "copy", "reference"].includes(shortcut?.reference?.resourceMode)
            ? { resourceMode: shortcut.reference.resourceMode === "copy" ? "base" : shortcut.reference.resourceMode }
            : { resourceMode: "reference" })
        },
        folderId: validFolderIds.has(cleanText(shortcut?.folderId, 64)) ? cleanText(shortcut?.folderId, 64) : ""
      }];
    }).filter(([id, value]) => id && value)).values()].slice(0, 100)
  };
}

export function createLibraryFolder(raw, { id, name, collection = "", parentId = "" } = {}) {
  const preferences = normalizeLibraryPreferences(raw);
  const cleanName = cleanText(name);
  const cleanCollection = cleanText(collection, 32);
  const cleanParentId = cleanText(parentId, 64);
  if (!cleanName) throw new Error("Informe um nome para a pasta.");
  const parent = cleanParentId ? preferences.folders.find(folder => folder.id === cleanParentId) : null;
  if (cleanParentId && (!parent || parent.collection !== cleanCollection)) {
    throw new Error("A pasta superior não pertence a esta coleção.");
  }
  if (preferences.folders.some(folder =>
    folder.name.toLocaleLowerCase("pt-BR") === cleanName.toLocaleLowerCase("pt-BR") &&
    folder.collection === cleanCollection && folder.parentId === cleanParentId
  )) throw new Error("Já existe uma pasta com esse nome neste local.");
  if (preferences.folders.length >= MAX_FOLDERS) throw new Error("A Biblioteca atingiu o limite de pastas.");
  const folderId = cleanText(id, 64) || `folder-${preferences.folders.length + 1}`;
  if (preferences.folders.some(folder => folder.id === folderId)) throw new Error("Já existe uma pasta com este identificador.");
  const folder = { id: folderId, name: cleanName, collection: cleanCollection, parentId: cleanParentId };
  preferences.folders.push(folder);
  return { preferences, folder };
}

const LIBRARY_BASE_TREE = [
  ["campanha", "Campanha", [
    ["atores", "Atores", [
      ["atores-player-characters", "Player Characters", []],
      ["atores-non-player-characters", "Non-Player Characters", []]
    ]],
    ["cenas", "Cenas", []],
    ["itens", "Itens", [
      ["itens-itens", "Itens", [
        ["itens-acessorios", "Acessórios", []],
        ["itens-armas", "Armas", []],
        ["itens-consumiveis", "Consumíveis", []],
        ["itens-equipamentos", "Equipamentos", []],
        ["itens-recipientes", "Recipientes", []],
        ["itens-utilitarios", "Utilitários", []],
        ["itens-missao", "Missão", []],
        ["itens-especiais", "Especiais", []]
      ]],
      ["itens-caracteristicas", "Características", [
        ["itens-classes", "Classes", [
          ["itens-arquetipos", "Arquétipos", []]
        ]],
        ["itens-origens", "Origens", [
          ["itens-ancestralidades", "Ancestralidades", []],
          ["itens-legados", "Legados", []],
          ["itens-talentos", "Talentos", []]
        ]]
      ]]
    ]],
    ["documentos", "Registros", [
      ["documentos-diarios", "Diários", []],
      ["documentos-missoes", "Missões", []],
      ["documentos-lojas", "Lojas", []]
    ]],
    ["assets-globais", "Mídias", [
      ["assets-textos", "Textos", []],
      ["assets-imagens", "Imagens", []],
      ["assets-audio", "Áudios", [
        ["audio-playlists", "Playlists", []]
      ]],
      ["assets-videos", "Vídeos", []],
      ["assets-animacoes", "Animações", []],
      ["assets-efeitos", "Efeitos", []]
    ]],
    ["outros", "Outros", [
      ["outros-encontros", "Encontros", []],
      ["compendios", "Compêndios", []],
      ["baralhos", "Baralhos", []],
      ["tabelas-rolagem", "Tabelas de Rolagem", []],
      ["macros", "Macros", [
        ["macros-automacoes", "Automações", []],
        ["macros-codigos", "Códigos", []]
      ]]
    ]]
  ]],
  ["sistema", "Sistema", [
    ["nexus-appearance", "Aparência", [
      ["nexus-temas", "Temas", []],
      ["assets-fontes", "Fontes", []],
      ["nexus-estilos-visuais", "Estilos visuais", []]
    ]],
    ["nexus-componentes", "Componentes", []],
    ["nexus-composicoes", "Composições", []],
    ["nexus-layouts", "Layouts", []],
    ["nexus-templates", "Modelos", []],
    ["nexus-logica", "Lógica", [
      ["nexus-propriedades", "Propriedades", []],
      ["nexus-regras", "Regras", []],
      ["nexus-comportamentos", "Comportamentos", []],
      ["nexus-fluxos", "Fluxos", []],
      ["nexus-funcoes", "Funções", []]
    ]]
  ]],
];

const LIBRARY_LEGACY_FOLDER_TARGETS = Object.freeze({
  "nexus-base-atores-recursos-visuais": "nexus-base-atores",
  "nexus-base-atores-assets": "nexus-base-atores",
  "nexus-base-atores-retratos": "nexus-base-atores-recursos-visuais",
  "nexus-base-atores-tokens": "nexus-base-atores-recursos-visuais",
  "nexus-base-atores-icones": "nexus-base-atores-recursos-visuais",
  "nexus-base-atores-assets-outros": "nexus-base-atores-recursos-visuais",
  "nexus-base-atores-layouts": "nexus-base-atores",
  "nexus-base-atores-modelos-ficha": "nexus-base-atores",
  "nexus-base-atores-relacionados": "nexus-base-atores",
  "nexus-base-itens-personagem": "nexus-base-itens-caracteristicas",
  "nexus-base-itens-classes": "nexus-base-itens-classes",
  "nexus-base-itens-origens": "nexus-base-itens-origens",
  "nexus-base-itens-legados": "nexus-base-itens-legados",
  "nexus-base-itens-acoes": "nexus-base-itens-itens",
  "nexus-base-itens-conteudo": "nexus-base-itens-itens",
  "nexus-base-itens-equipamentos": "nexus-base-itens-equipamentos",
  "nexus-base-itens-armas": "nexus-base-itens-armas",
  "nexus-base-itens-armaduras": "nexus-base-itens-equipamentos",
  "nexus-base-itens-consumiveis": "nexus-base-itens-consumiveis",
  "nexus-base-itens-conteineres": "nexus-base-itens-recipientes",
  "nexus-base-itens-equipamentos-outros": "nexus-base-itens-itens",
  "nexus-base-itens-assets": "nexus-base-itens-itens",
  "nexus-base-itens-layouts": "nexus-base-itens",
  "nexus-base-itens-modelos": "nexus-base-itens",
  "nexus-base-itens-relacionados": "nexus-base-itens",
  "nexus-base-cenas-conteudo": "nexus-base-cenas",
  "nexus-base-cenas-mapas": "nexus-base-cenas",
  "nexus-base-cenas-elementos": "nexus-base-cenas",
  "nexus-base-cenas-placeables": "nexus-base-cenas",
  "nexus-base-cenas-tokens": "nexus-base-cenas",
  "nexus-base-cenas-tiles": "nexus-base-cenas",
  "nexus-base-cenas-desenhos": "nexus-base-cenas",
  "nexus-base-cenas-paredes": "nexus-base-cenas",
  "nexus-base-cenas-luzes": "nexus-base-cenas",
  "nexus-base-cenas-sons": "nexus-base-cenas",
  "nexus-base-cenas-notas": "nexus-base-cenas",
  "nexus-base-cenas-modelos-medidos": "nexus-base-cenas",
  "nexus-base-cenas-regioes": "nexus-base-cenas",
  "nexus-base-cenas-comportamentos-regiao": "nexus-base-cenas",
  "nexus-base-cenas-assets": "nexus-base-cenas",
  "nexus-base-cenas-modelos": "nexus-base-cenas",
  "nexus-base-documentos-regras": "nexus-base-documentos",
  "nexus-base-documentos-lore": "nexus-base-documentos",
  "nexus-base-documentos-aventuras": "nexus-base-documentos",
  "nexus-base-documentos-missoes": "nexus-base-documentos-missoes",
  "nexus-base-documentos-personagens": "nexus-base-documentos",
  "nexus-base-documentos-locais": "nexus-base-documentos",
  "nexus-base-documentos-referencias": "nexus-base-documentos",
  "nexus-base-baralhos-cartas": "nexus-base-baralhos",
  "nexus-base-baralhos-assets": "nexus-base-baralhos",
  "nexus-base-baralhos-modelos": "nexus-base-baralhos",
  "nexus-base-tabelas-conteudo": "nexus-base-tabelas-rolagem",
  "nexus-base-tabelas-modelos": "nexus-base-tabelas-rolagem",
  "nexus-base-audio": "nexus-base-assets-audio",
  "nexus-base-audio-playlists": "nexus-base-audio-playlists",
  "nexus-base-audio-musica": "nexus-base-assets-audio",
  "nexus-base-audio-ambientes": "nexus-base-assets-audio",
  "nexus-base-audio-efeitos": "nexus-base-assets-audio",
  "nexus-base-audio-assets": "nexus-base-assets-audio",
  "nexus-base-compendios-nexus": "nexus-base-compendios",
  "nexus-base-compendios-mundo": "nexus-base-compendios",
  "nexus-base-compendios-referencias": "nexus-base-compendios",
  "nexus-base-assets-imagens": "nexus-base-assets-imagens",
  "nexus-base-assets-icones": "nexus-base-assets-imagens",
  "nexus-base-assets-texturas": "nexus-base-assets-imagens",
  "nexus-base-assets-fontes": "nexus-base-assets-fontes",
  "nexus-base-assets-outros": "nexus-base-assets-globais",
  "nexus-base-nexus": "nexus-base-sistema",
  "nexus-base-nexus-layouts": "nexus-base-nexus-layouts",
  "nexus-base-nexus-componentes": "nexus-base-nexus-componentes",
  "nexus-base-nexus-temas": "nexus-base-nexus-temas",
  "nexus-base-nexus-templates": "nexus-base-nexus-templates",
  "nexus-base-nexus-regras": "nexus-base-nexus-regras",
  "nexus-base-nexus-comportamentos": "nexus-base-nexus-comportamentos",
  "nexus-base-nexus-extensoes": "nexus-base-sistema",
  "nexus-base-sistema-mais": "nexus-base-sistema",
  "nexus-base-sistema-mais-modulos": "nexus-base-sistema"
});
const flattenLibraryBaseTree = (nodes, parentId = "") => nodes.flatMap(([key, name, children]) => {
  const id = "nexus-base-" + key;
  return [{ id, name, parentId }, ...flattenLibraryBaseTree(children, id)];
});

export function ensureLibraryDefaultFolders(raw, { restoreMissing = false } = {}) {
  const preferences = normalizeLibraryPreferences(raw);
  if (preferences.baseFoldersInitialized && preferences.baseTaxonomyVersion >= 5 && !restoreMissing) return preferences;
  const desired = flattenLibraryBaseTree(LIBRARY_BASE_TREE);
  const desiredById = new Map(desired.map(folder => [folder.id, folder]));
  const desiredIds = new Set(desiredById.keys());
  const legacyDefaults = new Set(preferences.folders.filter(folder => folder.isDefault).map(folder => folder.id));
  const resolveLegacyTarget = folderId => {
    let current = String(folderId ?? "");
    const visited = new Set();
    while (current && !visited.has(current)) {
      visited.add(current);
      if (desiredIds.has(current)) return current;
      const mapped = LIBRARY_LEGACY_FOLDER_TARGETS[current];
      if (mapped && desiredIds.has(mapped)) return mapped;
      current = preferences.folders.find(folder => folder.id === current)?.parentId ?? "";
    }
    return "";
  };
  const migratedFolders = [];
  for (const folder of preferences.folders) {
    if (folder.isDefault) {
      if (!desiredIds.has(folder.id)) continue;
      const target = desiredById.get(folder.id);
      migratedFolders.push({ ...folder, name: target.name, collection: "", parentId: target.parentId, isDefault: true });
    } else {
      const parentId = folder.parentId && legacyDefaults.has(folder.parentId) && !desiredIds.has(folder.parentId)
        ? resolveLegacyTarget(folder.parentId) : folder.parentId;
      migratedFolders.push({ ...folder, parentId });
    }
  }
  preferences.folders = migratedFolders;
  const validAfterMigration = new Set([...desiredIds, ...preferences.folders.map(folder => folder.id)]);
  for (const [key, folderId] of Object.entries(preferences.assignments)) {
    if (!validAfterMigration.has(folderId) && legacyDefaults.has(folderId)) {
      const targetId = resolveLegacyTarget(folderId);
      if (targetId) preferences.assignments[key] = targetId;
      else delete preferences.assignments[key];
    }
  }
  preferences.shortcuts = preferences.shortcuts.map(shortcut => (
    !shortcut.folderId || validAfterMigration.has(shortcut.folderId)
      ? shortcut : { ...shortcut, folderId: resolveLegacyTarget(shortcut.folderId) }
  ));
  const ensureNodes = (nodes, parentId = "") => {
    for (const [key, name, children] of nodes) {
      const id = "nexus-base-" + key;
      let folder = preferences.folders.find(item => item.id === id);
      if (!folder) {
        if (preferences.folders.length >= MAX_FOLDERS) throw new Error("A Biblioteca não tem espaço para concluir a migração da taxonomia.");
        folder = { id, name, collection: "", parentId, isDefault: true };
        preferences.folders.push(folder);
      }
      folder.name = name;
      folder.collection = "";
      folder.parentId = parentId;
      folder.isDefault = true;
      ensureNodes(children, folder.id);
    }
  };
  ensureNodes(LIBRARY_BASE_TREE);
  const validFolderIds = new Set(preferences.folders.map(folder => folder.id));
  preferences.collapsedFolders = preferences.collapsedFolders.filter(id => validFolderIds.has(id));
  const parentIds = new Set(preferences.folders.map(folder => folder.parentId).filter(Boolean));
  // Taxonomy v5 defaults every expandable branch to collapsed while preserving
  // any existing collapsed state.
  preferences.collapsedFolders = [...new Set([
    ...preferences.collapsedFolders.filter(id => validFolderIds.has(id)),
    ...parentIds
  ])];
  preferences.baseFoldersInitialized = true;
  preferences.baseTaxonomyVersion = 5;
  return normalizeLibraryPreferences(preferences);
}

/** Creates a personal shortcut to a catalog resource; it never clones the source document. */
/** Resolves a canonical Library folder from a human-readable path. */
export function getLibraryFolderIdByPath(raw, path) {
  const preferences = ensureLibraryDefaultFolders(raw);
  const parts = (Array.isArray(path) ? path : String(path ?? "").split(/[\\/›>]/))
    .map(value => cleanText(value, 80)).filter(Boolean);
  if (parts[0]?.toLocaleLowerCase("pt-BR") === "biblioteca") parts.shift();
  let parentId = "";
  for (const part of parts) {
    const folder = preferences.folders.find(item =>
      (item.parentId || "") === parentId &&
      item.name.toLocaleLowerCase("pt-BR") === part.toLocaleLowerCase("pt-BR")
    );
    if (!folder) return "";
    parentId = folder.id;
  }
  return parentId;
}

export function createLibraryShortcut(raw, { id, name, resourceKey, reference, folderId = "" } = {}) {
  const preferences = normalizeLibraryPreferences(raw);
  const key = cleanText(resourceKey, 160);
  const providerId = cleanText(reference?.providerId, 64);
  const referenceId = cleanText(reference?.id ?? reference?.uuid, 160);
  const cleanNameValue = cleanText(name);
  if (!key || !providerId || !referenceId || !cleanNameValue) throw new Error("Informe um nome e uma referência válida para o atalho.");
  if (folderId && !preferences.folders.some(folder => folder.id === folderId)) throw new Error("A pasta do atalho não existe.");
  const shortcutId = cleanText(id, 64) || "shortcut-" + (globalThis.foundry?.utils?.randomID?.(8) ?? Math.random().toString(36).slice(2, 10));
  if (preferences.shortcuts.some(item => item.id === shortcutId)) throw new Error("Já existe um atalho com este identificador.");
  preferences.shortcuts.push({
    id: shortcutId,
    name: cleanNameValue,
    resourceKey: key,
    reference: {
      providerId,
      id: referenceId,
      ...(cleanText(reference?.originUuid, 256) ? { originUuid: cleanText(reference.originUuid, 256) } : {}),
      ...(cleanText(reference?.documentName, 64) ? { documentName: cleanText(reference.documentName, 64) } : {}),
      ...(cleanText(reference?.documentType, 64) ? { documentType: cleanText(reference.documentType, 64) } : {}),
      ...(cleanText(reference?.pack, 160) ? { pack: cleanText(reference.pack, 160) } : {}),
      ...(cleanText(reference?.definitionId, 256) ? { definitionId: cleanText(reference.definitionId, 256) } : {}),
      ...(Number.isInteger(Number(reference?.definitionVersion)) && Number(reference.definitionVersion) > 0
        ? { definitionVersion: Number(reference.definitionVersion) } : {}),
      resourceMode: ["base", "shared", "copy", "reference"].includes(reference?.resourceMode)
        ? reference.resourceMode === "copy" ? "base" : reference.resourceMode
        : "reference"
    },
    folderId
  });
  preferences.shortcuts = preferences.shortcuts.slice(-100);
  return { preferences, shortcut: preferences.shortcuts.at(-1) };
}

/**
 * Moves a resource into the workspace root as a real Library entry.
 * It changes only the user's organization; it never creates a shortcut.
 */
export function moveLibraryEntryToRoot(raw, { name, resourceKey, reference } = {}) {
  const preferences = normalizeLibraryPreferences(raw);
  const key = cleanText(resourceKey, 160);
  if (!key) throw new Error("Referência de recurso inválida.");
  delete preferences.assignments[key];
  preferences.rootEntries = [...new Set([...preferences.rootEntries, key])].slice(-1000);
  return preferences;
}

export function renameLibraryShortcut(raw, shortcutId, name) {
  const preferences = normalizeLibraryPreferences(raw);
  const shortcut = preferences.shortcuts.find(item => item.id === shortcutId);
  if (!shortcut) throw new Error("O atalho selecionado não existe.");
  const cleanName = cleanText(name);
  if (!cleanName) throw new Error("Informe um nome para o atalho.");
  shortcut.name = cleanName;
  return preferences;
}

export function moveLibraryShortcut(raw, shortcutId, folderId = "") {
  const preferences = normalizeLibraryPreferences(raw);
  const shortcut = preferences.shortcuts.find(item => item.id === shortcutId);
  if (!shortcut) throw new Error("O atalho selecionado não existe.");
  const targetId = cleanText(folderId, 64);
  if (targetId && !preferences.folders.some(folder => folder.id === targetId)) {
    throw new Error("A pasta de destino do atalho não existe.");
  }
  shortcut.folderId = targetId;
  return preferences;
}

export function removeLibraryShortcut(raw, shortcutId) {
  const preferences = normalizeLibraryPreferences(raw);
  preferences.shortcuts = preferences.shortcuts.filter(item => item.id !== shortcutId);
  return preferences;
}

/** Duplicates a folder tree as organization metadata only; resource documents are never copied. */
export function duplicateLibraryFolderTree(raw, folderId, { parentId = "", idPrefix = "copy" } = {}) {
  const preferences = normalizeLibraryPreferences(raw);
  const source = preferences.folders.find(folder => folder.id === folderId);
  if (!source) throw new Error("A pasta selecionada não existe.");
  // Copiar uma pasta para dentro de si mesma faria a cópia percorrer a própria cópia.
  for (let currentId = String(parentId ?? ""), guard = 0; currentId && guard <= preferences.folders.length; guard++) {
    if (currentId === folderId) throw new Error("Não é possível copiar uma pasta para dentro de sua própria hierarquia.");
    currentId = preferences.folders.find(folder => folder.id === currentId)?.parentId ?? "";
  }
  const childrenOf = parent => preferences.folders.filter(folder => folder.parentId === parent);
  const makeId = original => (idPrefix + "-" + original + "-" + (globalThis.foundry?.utils?.randomID?.(5) ?? Math.random().toString(36).slice(2, 7))).slice(0, 64);
  const copyNode = (node, destinationParent, root = false) => {
    const baseName = root ? node.name + " (cópia)" : node.name;
    let name = baseName;
    let suffix = 2;
    while (preferences.folders.some(folder => folder.collection === node.collection && folder.parentId === destinationParent && folder.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) {
      name = (root ? node.name + " (cópia " : node.name + " (") + suffix++ + ")";
    }
    const created = createLibraryFolder(preferences, { id: makeId(node.id), name, collection: node.collection, parentId: destinationParent });
    Object.assign(preferences, created.preferences);
    for (const child of childrenOf(node.id)) copyNode(child, created.folder.id, false);
    return created.folder;
  };
  const folder = copyNode(source, parentId, true);
  return { preferences, folder };
}

export function assignLibraryEntryFolder(raw, collection, entryId, folderId = "") {
  const preferences = normalizeLibraryPreferences(raw);
  const key = referenceKey(collection, entryId);
  if (!collection || !entryId) throw new Error("Referência de item inválida.");
  if (folderId && !preferences.folders.some(folder => folder.id === folderId && (!folder.collection || folder.collection === collection))) {
    throw new Error("A pasta selecionada não pertence a esta coleção.");
  }
  if (folderId) {
    preferences.assignments[key] = folderId;
    preferences.rootEntries = preferences.rootEntries.filter(item => item !== key);
  } else delete preferences.assignments[key];
  return preferences;
}

export const LIBRARY_RECENT_LIMIT = MAX_RECENT;
export const LIBRARY_FAVORITES_LIMIT = MAX_FAVORITES;

/** Alterna uma chave de favorito sem mutar a lista recebida. `active` informa o estado anterior. */
export function toggleLibraryFavoriteKey(favorites, key) {
  const list = Array.isArray(favorites) ? favorites : [];
  const active = list.includes(key);
  return {
    active,
    favorites: active ? list.filter(item => item !== key) : [key, ...list].slice(0, MAX_FAVORITES)
  };
}

/** Move a chave para o topo de Recentes, sem duplicatas e respeitando o limite. */
export function pushLibraryRecentKey(recent, key) {
  const list = Array.isArray(recent) ? recent : [];
  return [key, ...list.filter(item => item !== key)].slice(0, MAX_RECENT);
}

export function toggleLibraryFavorite(raw, collection, entryId) {
  const preferences = normalizeLibraryPreferences(raw);
  preferences.favorites = toggleLibraryFavoriteKey(preferences.favorites, referenceKey(collection, entryId)).favorites;
  return preferences;
}

export function recordLibraryRecent(raw, collection, entryId) {
  const preferences = normalizeLibraryPreferences(raw);
  preferences.recent = pushLibraryRecentKey(preferences.recent, referenceKey(collection, entryId));
  return preferences;
}

export function renameLibraryFolder(raw, folderId, name) {
  const preferences = normalizeLibraryPreferences(raw);
  const folder = preferences.folders.find(item => item.id === folderId);
  if (!folder) throw new Error("A pasta selecionada não existe.");
  if (folder.isDefault) throw new Error("Pastas padrão do NEXUS não podem ser renomeadas.");
  const cleanName = cleanText(name);
  if (!cleanName) throw new Error("Informe um nome para a pasta.");
  if (preferences.folders.some(item =>
    item.id !== folderId &&
    item.collection === folder.collection &&
    item.parentId === folder.parentId &&
    item.name.toLocaleLowerCase("pt-BR") === cleanName.toLocaleLowerCase("pt-BR")
  )) {
    throw new Error("Já existe uma pasta com esse nome nesta coleção.");
  }
  folder.name = cleanName;
  return preferences;
}

/** Applies a validated per-folder color and icon without changing its resources. */
export function updateLibraryFolderAppearance(raw, folderId, appearance = {}) {
  const preferences = normalizeLibraryPreferences(raw);
  const folder = preferences.folders.find(item => item.id === folderId);
  if (!folder) throw new Error("A pasta selecionada não existe.");
  const color = String(appearance?.color ?? "").trim();
  const icon = String(appearance?.icon ?? "").trim();
  if (color && !LIBRARY_FOLDER_COLOR.test(color)) throw new Error("A cor da pasta precisa estar em hexadecimal.");
  if (icon && !LIBRARY_FOLDER_ICON_KEYS.has(icon)) throw new Error("O ícone selecionado não é permitido.");
  const normalized = normalizeLibraryFolderAppearance({ color, icon });
  if (normalized) folder.appearance = normalized;
  else delete folder.appearance;
  return preferences;
}

/** Removes only the custom appearance; the folder and its organization remain intact. */
export function resetLibraryFolderAppearance(raw, folderId) {
  const preferences = normalizeLibraryPreferences(raw);
  const folder = preferences.folders.find(item => item.id === folderId);
  if (!folder) throw new Error("A pasta selecionada não existe.");
  delete folder.appearance;
  return preferences;
}

/** Persists expansion state per user, independently from folder/resource assignments. */
export function setLibraryFolderCollapsed(raw, folderId, collapsed) {
  const preferences = normalizeLibraryPreferences(raw);
  if (!preferences.folders.some(folder => folder.id === folderId)) throw new Error("A pasta selecionada não existe.");
  const next = new Set(preferences.collapsedFolders);
  if (collapsed === true) next.add(folderId);
  else next.delete(folderId);
  preferences.collapsedFolders = [...next];
  return preferences;
}

export function createLibraryCollection(raw, { id, name, description = "" } = {}) {
  const preferences = normalizeLibraryPreferences(raw);
  const cleanName = cleanText(name);
  if (!cleanName) throw new Error("Informe um nome para a coleção.");
  if (preferences.collections.some(collection => collection.name.toLocaleLowerCase("pt-BR") === cleanName.toLocaleLowerCase("pt-BR"))) {
    throw new Error("Já existe uma coleção com esse nome.");
  }
  if (preferences.collections.length >= MAX_COLLECTIONS) throw new Error("A Biblioteca atingiu o limite de coleções.");
  const collection = {
    id: cleanText(id, 64) || "collection-" + (preferences.collections.length + 1),
    name: cleanName,
    description: cleanText(description, 240),
    resources: []
  };
  preferences.collections.push(collection);
  return { preferences, collection };
}

export function renameLibraryCollection(raw, collectionId, name) {
  const preferences = normalizeLibraryPreferences(raw);
  const collection = preferences.collections.find(item => item.id === collectionId);
  if (!collection) throw new Error("A coleção selecionada não existe.");
  const cleanName = cleanText(name);
  if (!cleanName) throw new Error("Informe um nome para a coleção.");
  if (preferences.collections.some(item =>
    item.id !== collectionId && item.name.toLocaleLowerCase("pt-BR") === cleanName.toLocaleLowerCase("pt-BR")
  )) throw new Error("Já existe uma coleção com esse nome.");
  collection.name = cleanName;
  return preferences;
}

export function toggleLibraryCollectionResource(raw, collectionId, resourceKey) {
  const preferences = normalizeLibraryPreferences(raw);
  const collection = preferences.collections.find(item => item.id === collectionId);
  const key = cleanText(resourceKey, 160);
  if (!collection) throw new Error("A coleção selecionada não existe.");
  if (!key) throw new Error("Referência de recurso inválida.");
  const index = collection.resources.indexOf(key);
  if (index >= 0) collection.resources.splice(index, 1);
  else {
    if (collection.resources.length >= MAX_COLLECTION_RESOURCES) throw new Error("A coleção atingiu o limite de recursos.");
    collection.resources.push(key);
  }
  return preferences;
}

export function removeLibraryCollection(raw, collectionId) {
  const preferences = normalizeLibraryPreferences(raw);
  preferences.collections = preferences.collections.filter(collection => collection.id !== collectionId);
  return preferences;
}

export function moveLibraryFolder(raw, folderId, parentId = "") {
  const preferences = normalizeLibraryPreferences(raw);
  const folder = preferences.folders.find(item => item.id === folderId);
  if (!folder) throw new Error("A pasta selecionada não existe.");
  if (folder.isDefault) throw new Error("Pastas padrão do NEXUS não podem ser movidas.");
  const nextParentId = cleanText(parentId, 64);
  const result = moveExplorerTreeNode(preferences.folders, folderId, nextParentId);
  if (!result.moved) {
    const messages = {
      "missing-parent": "A pasta de destino não existe.",
      "scope-mismatch": "A pasta de destino não pertence à mesma coleção.",
      "self-parent": "Uma pasta não pode conter a si mesma.",
      "descendant-parent": "Não é possível mover uma pasta para dentro de sua própria hierarquia.",
      "duplicate-name": "Já existe uma pasta com esse nome no destino."
    };
    throw new Error(messages[result.reason] ?? "Não foi possível mover a pasta.");
  }
  preferences.folders = result.nodes;
  return preferences;
}

/** Removes stale personal references after a user-owned resource is deleted. */
export function removeLibraryResourceReferences(raw, resourceKeys = []) {
  const preferences = normalizeLibraryPreferences(raw);
  const keys = new Set((Array.isArray(resourceKeys) ? resourceKeys : [resourceKeys]).map(value => cleanText(value, 160)).filter(Boolean));
  if (!keys.size) return preferences;
  for (const key of keys) delete preferences.assignments[key];
  preferences.rootEntries = preferences.rootEntries.filter(key => !keys.has(key));
  preferences.favorites = preferences.favorites.filter(key => !keys.has(key));
  preferences.recent = preferences.recent.filter(key => !keys.has(key));
  preferences.collections = preferences.collections.map(collection => ({
    ...collection,
    resources: collection.resources.filter(key => !keys.has(key))
  }));
  preferences.shortcuts = preferences.shortcuts.filter(shortcut => !keys.has(shortcut.resourceKey));
  return preferences;
}

export function removeLibraryFolder(raw, folderId, { allowDefault = false } = {}) {
  const preferences = normalizeLibraryPreferences(raw);
  const folder = preferences.folders.find(item => item.id === folderId);
  if (!folder) throw new Error("A pasta selecionada não existe.");

  const byId = new Map(preferences.folders.map(item => [item.id, item]));
  const descendants = new Set([folderId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const item of preferences.folders) {
      if (item.parentId && descendants.has(item.parentId) && !descendants.has(item.id)) {
        descendants.add(item.id);
        changed = true;
      }
    }
  }

  const removedIds = new Set(folder.isDefault && allowDefault
    ? [...descendants].filter(id => byId.get(id)?.isDefault)
    : descendants);
  const survivingFolders = preferences.folders.filter(item => !removedIds.has(item.id));
  const nearestSurvivingParent = parentId => {
    let currentId = String(parentId ?? "");
    const visited = new Set();
    while (currentId && !visited.has(currentId) && removedIds.has(currentId)) {
      visited.add(currentId);
      currentId = byId.get(currentId)?.parentId ?? "";
    }
    return currentId && byId.has(currentId) && !removedIds.has(currentId) ? currentId : "";
  };

  for (const item of survivingFolders) {
    if (removedIds.has(item.parentId)) item.parentId = nearestSurvivingParent(item.parentId);
  }
  preferences.folders = survivingFolders;

  for (const [key, assignedFolderId] of Object.entries(preferences.assignments)) {
    if (removedIds.has(assignedFolderId)) {
      const fallback = nearestSurvivingParent(assignedFolderId);
      if (fallback) preferences.assignments[key] = fallback;
      else delete preferences.assignments[key];
    }
  }
  preferences.shortcuts = preferences.shortcuts.map(shortcut => removedIds.has(shortcut.folderId)
    ? { ...shortcut, folderId: nearestSurvivingParent(shortcut.folderId) }
    : shortcut);
  return preferences;
}
