import { getOrCreateWeakPromise } from "./library-resource-cache.js";
import { compareLibraryResources, normalizeLibrarySortMode } from "./library-resource-order.js";
import { THEME_PALETTES } from "./theme.js";
import { DESIGN_THEME_CHOICES } from "./design-constants.js";
import { DESIGN_PROFILE_SCHEMA_VERSION } from "./design-profile.js";
import {
  NEXUS_LIBRARY_COLLECTIONS,
  getLegacyNexusLibraryFlags,
  readNexusLibraryStore,
  updateNexusLibraryStore,
  resetNexusThemeAndFontResources
} from "./library-store.js";
import {
  LOGIC_TYPE_BY_COLLECTION,
  COLLECTION_TYPES,
  getDefaultLibraryFolderId,
  COLLECTION_KINDS,
  cleanText,
  normalizeThumbnailSource,
  safeLimit,
  safeOffset,
  normalizeResource,
  matchesText,
  THEME_LABELS
} from "./library-resource-utils.js";

export function createNexusLibraryProvider({ getUser, getWorldFlows = () => [], catalog = {} } = {}) {
  if (typeof getUser !== "function") throw new TypeError("getUser() é obrigatório.");
  const metadataCache = new WeakMap();

  const getStore = async user => {
    if (!user) return { collections: {}, resourceDefinitions: [], resourceReferences: [], resourceInstances: [] };
    await resetNexusThemeAndFontResources(user);
    const { getLegacyNexusLibraryFlags, readNexusLibraryStore } = await import("./library-store.js");
    return readNexusLibraryStore(user, getLegacyNexusLibraryFlags(user)).store;
  };
  const getCollections = async user => (await getStore(user)).collections;

  const buildMetadata = async user => {
    const store = await getStore(user);
    const collections = store.collections;
    const resources = [];
    for (const [collection, entries] of Object.entries(collections)) {
      if (!Array.isArray(entries) || !COLLECTION_KINDS[collection]) continue;
      for (const entry of entries) {
        if (collection === "themes" && entry?.kind === "design-profile" && Number(entry.profile?.schemaVersion ?? 1) < DESIGN_PROFILE_SCHEMA_VERSION) continue;
        if (collection === "styles" && String(entry?.type ?? "").toLowerCase() === "font") continue;
        resources.push(normalizeResource({
          id: collection + ":" + String(entry.id),
          kind: COLLECTION_KINDS[collection],
          type: COLLECTION_TYPES[collection] === "component" ? String(entry.type ?? "component") : COLLECTION_TYPES[collection] ?? collection,
          name: entry.name ?? entry.label ?? entry.title ?? entry.id,
          description: entry.description ?? "",
          tags: entry.tags ?? [],
          thumbnail: entry.thumbnail ?? entry.img ?? entry.icon ?? "",
          previewColors: Object.entries(entry.profile?.palette ?? entry.palette ?? {}).filter(([, value]) => typeof value === "string" && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)).slice(0, 18).map(([label, value]) => ({ label, value })),
          themePreview: collection === "themes" ? (entry.profile ?? entry) : undefined,
          folder: entry.folder ?? "",
          libraryFolderId: entry.libraryFolderId ?? getDefaultLibraryFolderId(collection, entry),
          origin: entry.origin ?? "personal",
          reference: { providerId: "nexus-library", collection, id: String(entry.id) },
          capabilities: ["resolve"]
        }, "nexus-library"));
      }
    }
    for (const definition of store.resourceDefinitions ?? []) {
      resources.push(normalizeResource({
        id: "resource-definitions:" + String(definition.id),
        kind: definition.kind,
        type: definition.type,
        name: definition.name,
        description: "Modelo " + (definition.mode === "shared" ? "Compartilhado" : "Base"),
        tags: [definition.mode === "shared" ? "compartilhado" : "base", "modelo"],
        version: definition.version,
        origin: "personal",
        reference: { providerId: "nexus-library", collection: "resource-definitions", id: String(definition.id), resourceMode: definition.mode },
        capabilities: ["resolve"]
      }, "nexus-library"));
    }
    for (const reference of store.resourceReferences ?? []) {
      const target = (store.resourceDefinitions ?? []).find(item => item.id === reference.targetId);
      resources.push(normalizeResource({
        id: "resource-references:" + String(reference.id),
        kind: target?.kind ?? "resource",
        type: target?.type ?? "reference",
        name: target?.name ?? "Referência indisponível",
        description: "Referência · " + (target?.mode === "shared" ? "Modelo Compartilhado" : "Modelo Base"),
        tags: ["referência", target?.mode === "shared" ? "compartilhado" : "base"],
        version: target?.version ?? 1,
        origin: "personal",
        reference: { providerId: "nexus-library", collection: "resource-references", id: String(reference.id), targetId: reference.targetId },
        capabilities: ["resolve"]
      }, "nexus-library"));
    }

    let worldFlows = [];
    try { worldFlows = getWorldFlows() ?? []; } catch { worldFlows = []; }
    for (const entry of Array.isArray(worldFlows) ? worldFlows : []) {
      if (!entry || typeof entry !== "object" || !entry.id || !entry.flow) continue;
      resources.push(normalizeResource({
        id: "world-flows:" + String(entry.id),
        kind: "logic",
        type: "flow",
        name: entry.name ?? entry.flow.name ?? "Fluxo salvo",
        description: entry.flow.description ?? "",
        tags: entry.flow.tags ?? [],
        origin: "world",
        reference: { providerId: "nexus-library", collection: "world-flows", id: String(entry.id) },
        capabilities: ["resolve"]
      }, "nexus-library"));
    }

    for (const asset of Array.isArray(catalog.assets) ? catalog.assets : []) {
      resources.push(normalizeResource({
        id: "builtin:" + String(asset.key),
        kind: "component",
        type: String(asset.type ?? "asset"),
        name: asset.label ?? asset.key,
        description: asset.description ?? "",
        tags: asset.tags ?? [],
        thumbnail: asset.thumbnail ?? "",
        origin: "core",
        reference: { providerId: "nexus-library", builtin: "asset", key: String(asset.key) },
        capabilities: ["resolve"]
      }, "nexus-library"));
    }
    const builtInThemes = [
      ...Object.entries(THEME_PALETTES).filter(([id]) => Object.hasOwn(DESIGN_THEME_CHOICES, id)).map(([id, palette]) => ({ id, name: DESIGN_THEME_CHOICES[id], palette })),
      ...(Array.isArray(catalog.themes) ? catalog.themes : [])
    ];
    for (const theme of builtInThemes) {
      resources.push(normalizeResource({
        id: "builtin-theme:" + String(theme.id ?? theme.key),
        kind: "theme",
        type: "theme",
        folder: "nexus-temas",
        libraryFolderId: "nexus-base-nexus-temas",
        name: theme.name ?? theme.label ?? THEME_LABELS[theme.id] ?? theme.id,
        description: theme.description ?? "",
        tags: theme.tags ?? [],
        previewColors: Object.entries(theme.palette ?? {}).filter(([, value]) => typeof value === "string" && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)).slice(0, 18).map(([label, value]) => ({ label, value })),
        themePreview: theme.profile ?? theme,
        origin: "core",
        reference: { providerId: "nexus-library", builtin: "theme", key: String(theme.id ?? theme.key) },
        capabilities: ["resolve"]
      }, "nexus-library"));
    }
    const builtInFonts = [
      { id: "inter", name: "Inter", family: '"Inter", system-ui, sans-serif', description: "Tipografia padrão da interface NEXUS.", tags: ["fonte", "tipografia", "padrão", "ui"] },
      { id: "system-ui", name: "System UI", family: "system-ui, sans-serif", description: "Família nativa do sistema operacional e do navegador.", tags: ["fonte", "tipografia", "sistema"] },
      { id: "serif", name: "Serifada do sistema", family: "serif", description: "Família serifada genérica, resolvida pelo sistema.", tags: ["fonte", "tipografia", "serifada"] },
      { id: "monospace", name: "Monoespaçada do sistema", family: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", description: "Família monoespaçada nativa para dados e trechos técnicos.", tags: ["fonte", "tipografia", "monoespaçada", "código"] }
    ];
    for (const font of builtInFonts) {
      resources.push(normalizeResource({
        id: "builtin-font:" + font.id,
        kind: "style",
        type: "font",
        name: font.name,
        description: font.description,
        fontFamily: font.family,
        tags: font.tags,
        origin: "core",
        folder: "assets-fontes",
        libraryFolderId: "nexus-base-assets-fontes",
        reference: { providerId: "nexus-library", builtin: "font", key: font.id },
        capabilities: ["resolve"]
      }, "nexus-library"));
    }
    resources.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
    return Object.freeze(resources);
  };

  const getMetadata = () => {
    const user = getUser();
    if (!user || (typeof user !== "object" && typeof user !== "function")) return buildMetadata(user);
    return getOrCreateWeakPromise(metadataCache, user, () => buildMetadata(user));
  };

  // Canonical Library writes invalidate the metadata-only index; full payloads are never cached here.
  globalThis.Hooks?.on?.("nexusLibraryUpdated", user => {
    if (user && (typeof user === "object" || typeof user === "function")) metadataCache.delete(user);
  });
  globalThis.Hooks?.on?.("updateSetting", setting => {
    if (setting?.namespace === "nexus" && setting?.key === "interactionLibrary") {
      const user = getUser();
      if (user && (typeof user === "object" || typeof user === "function")) metadataCache.delete(user);
    }
  });

  const list = async ({ query = "", kind = "all", type = "all", limit = 30, cursor = 0, ids = [], tags = [], origin = "all", libraryFolderId = "", sortMode = "name-asc" } = {}) => {
    const requestedIds = new Set(Array.isArray(ids) ? ids.map(String).slice(0, 5000) : []);
    const resources = await getMetadata();
    const search = cleanText(query, 240);
    const requestedTags = Array.isArray(tags) ? tags.map(value => String(value).toLocaleLowerCase()) : [];
    const filtered = resources.filter(resource =>
      (!requestedIds.size || requestedIds.has(resource.id) || (libraryFolderId && resource.libraryFolderId === libraryFolderId)) &&
      (!requestedTags.length || requestedTags.every(tag => resource.tags.some(value => value.toLocaleLowerCase() === tag))) &&
      (origin === "all" || resource.origin === origin) &&
      // Explicit personal assignments/shortcuts override a resource's default
      // destination, so referenced items must still be returned from that folder.
      (!libraryFolderId || requestedIds.has(resource.id) || resource.libraryFolderId === libraryFolderId) &&
      (kind === "all" || resource.kind === kind) &&
      (type === "all" || resource.type === type) &&
      matchesText(resource, search)
    );
    const offset = safeOffset(cursor);
    const pageSize = safeLimit(limit);
    const ordered = [...filtered].sort((left, right) => compareLibraryResources(left, right, normalizeLibrarySortMode(sortMode)));
    const items = ordered.slice(offset, offset + pageSize);
    return {
      items,
      total: ordered.length,
      hasMore: offset + items.length < ordered.length,
      nextCursor: offset + items.length
    };
  };

  const getActions = reference => {
    const collection = String(reference?.collection ?? "");
    const id = String(reference?.id ?? "");
    if (collection === "resource-definitions" && id) return [
      { id: "create-shared", label: "Criar Modelo Compartilhado" },
      { id: "derive-independent", label: "Criar derivação independente" },
      { id: "create-reference", label: "Adicionar Referência" },
      { id: "delete-definition", label: "Excluir definição", requiresConfirmation: true, destructive: true }
    ];
    if (collection === "resource-references" && id) return [
      { id: "remove-reference", label: "Remover referência", requiresConfirmation: true, destructive: true }
    ];
    if (!NEXUS_LIBRARY_COLLECTIONS.includes(collection) || collection === "world-flows" || !id) return [];
    if (collection === "themes") {
      const canonical = getUser()?.getFlag?.("nexus", "libraryStore");
      const entry = canonical?.collections?.themes?.find(item => String(item.id) === id);
      if (entry?.kind === "design-profile" && Number(entry.profile?.schemaVersion ?? 1) > DESIGN_PROFILE_SCHEMA_VERSION) return [];
    }
    return [
      { id: "edit-metadata", label: "Editar metadados" },
      { id: "duplicate", label: "Duplicar" },
      { id: "delete", label: "Excluir", requiresConfirmation: true, destructive: true }
    ];
  };

  const executeAction = async (actionId, reference, resourceOrParams = {}, explicitParams = undefined) => {
    const params = explicitParams ?? resourceOrParams ?? {};
    const user = getUser();
    if (!user) throw new Error("Não foi possível identificar o usuário da Biblioteca.");
    const collection = String(reference?.collection ?? "");
    const id = String(reference?.id ?? "");
    const resourceRepository = globalThis.game?.nexus?.library?.resources;
    if (collection === "resource-definitions") {
      if (!resourceRepository) throw new Error("O repositório de recursos da Biblioteca não está disponível.");
      if (actionId === "create-shared") return { created: true, definition: await resourceRepository.createShared(id) };
      if (actionId === "derive-independent") return { created: true, definition: await resourceRepository.derive(id) };
      if (actionId === "create-reference") return { created: true, reference: await resourceRepository.addReference({ targetId: id }) };
      if (actionId === "delete-definition") return { deleted: await resourceRepository.removeDefinition(id), id };
      throw new Error("Operação de definição da Biblioteca não reconhecida.");
    }
    if (collection === "resource-references") {
      if (actionId !== "remove-reference" || !resourceRepository) throw new Error("Operação de referência da Biblioteca não reconhecida.");
      return { removed: await resourceRepository.removeReference(id), id };
    }
    if (!NEXUS_LIBRARY_COLLECTIONS.includes(collection) || collection === "world-flows" || !id) {
      throw new Error("Este recurso não pertence a uma coleção pessoal editável.");
    }
    const current = readNexusLibraryStore(user, getLegacyNexusLibraryFlags(user)).store;
    const original = current.collections[collection].find(entry => String(entry.id) === id);
    if (!original) throw new Error("O recurso não existe mais na Biblioteca.");
    if (collection === "themes" && original.kind === "design-profile" && Number(original.profile?.schemaVersion ?? 1) > DESIGN_PROFILE_SCHEMA_VERSION) {
      throw new Error("Este perfil foi criado por uma versão mais recente do NEXUS e não pode ser alterado nesta versão.");
    }
    const logicCollections = new Set(["properties", "rules", "behaviors", "flows", "functions"]);
    const legacyFlags = {
      components: "libraryComponents", groups: "libraryGroups", compositions: "libraryCompositions", layouts: "libraryLayouts",
      templates: "libraryTemplates", assets: "libraryAssets", media: "libraryMedia",
      themes: "libraryThemes", styles: "libraryStyles", properties: "libraryProperties",
      rules: "libraryRules", behaviors: "libraryBehaviors", flows: "interactionLibrary",
      functions: "libraryFunctions"
    };
    const mirrorLegacy = async saved => {
      const flag = legacyFlags[collection];
      if (flag) await user.setFlag("nexus", flag, saved.collections[collection]);
    };
    const updateLogicRegistry = asset => {
      if (logicCollections.has(collection) && asset) {
        try { globalThis.game?.nexus?.logic?.registry?.register?.(asset, { replace: true }); }
        catch (error) { globalThis.console?.warn?.("NEXUS | Não foi possível atualizar o registro lógico.", error); }
      }
    };

    if (actionId === "edit-metadata") {
      const name = String(params.name ?? "").trim().slice(0, 120);
      if (!name) throw new Error("O nome não pode ficar vazio.");
      const description = String(params.description ?? "").trim().slice(0, 1000);
      const tags = [...new Set((Array.isArray(params.tags) ? params.tags : String(params.tags ?? "").split(","))
        .map(tag => String(tag).trim().slice(0, 48)).filter(Boolean))].slice(0, 20);
      const requestedThumbnail = params.thumbnail === undefined ? undefined : normalizeThumbnailSource(params.thumbnail);
      if (params.thumbnail !== undefined && String(params.thumbnail ?? "").trim() && !requestedThumbnail) {
        throw new Error("A miniatura precisa ser uma URL HTTP(S) válida ou um caminho relativo seguro.");
      }
      const saved = await updateNexusLibraryStore(user, store => {
        const entry = store.collections[collection].find(item => String(item.id) === id);
        if (!entry) throw new Error("O recurso não existe mais na Biblioteca.");
        if ("name" in entry || !("label" in entry)) entry.name = name;
        else entry.label = name;
        if (collection === "themes" && entry.kind === "design-profile" && entry.profile &&
            Number(entry.profile.schemaVersion ?? 1) <= DESIGN_PROFILE_SCHEMA_VERSION) {
          entry.profile.id = entry.id;
          entry.profile.name = name;
        }
        if ("description" in entry || description) entry.description = description;
        entry.tags = tags;
        if (requestedThumbnail !== undefined) {
          if (requestedThumbnail) entry.thumbnail = requestedThumbnail;
          else delete entry.thumbnail;
        }
        return store;
      });
      await mirrorLegacy(saved);
      updateLogicRegistry(saved.collections[collection].find(entry => String(entry.id) === id));
      return { updated: true, entry: saved.collections[collection].find(entry => String(entry.id) === id) };
    }

    if (actionId === "duplicate") {
      const suffix = globalThis.foundry?.utils?.randomID?.(8)?.toLowerCase() ?? Math.random().toString(36).slice(2, 10);
      let copy = null;
      const saved = await updateNexusLibraryStore(user, store => {
        const latest = store.collections[collection].find(entry => String(entry.id) === id);
        if (!latest) throw new Error("O recurso não existe mais na Biblioteca.");
        if (collection === "themes" && latest.kind === "design-profile" &&
            Number(latest.profile?.schemaVersion ?? 1) > DESIGN_PROFILE_SCHEMA_VERSION) {
          throw new Error("Este perfil foi criado por uma versão mais recente do NEXUS e não pode ser alterado nesta versão.");
        }
        copy = structuredClone(latest);
        copy.id = logicCollections.has(collection) ? `nexus.personal.${LOGIC_TYPE_BY_COLLECTION[collection]}.copy-${suffix}` : suffix;
        if (copy.sourceId) copy.sourceId = String(copy.sourceId) + "-copy-" + suffix;
        if (collection === "assets" && copy.key) copy.key = String(copy.key) + "-copy-" + suffix;
        if ("name" in copy || !("label" in copy)) copy.name = String(latest.name ?? latest.label ?? "Item") + " (cópia)";
        else copy.label = String(latest.label) + " (cópia)";
        if (collection === "themes" && copy.kind === "design-profile" && copy.profile &&
            Number(copy.profile.schemaVersion ?? 1) <= DESIGN_PROFILE_SCHEMA_VERSION) {
          copy.profile.id = copy.id;
          copy.profile.name = String(copy.name ?? copy.label ?? "Aparência").slice(0, 64);
          copy.palette = structuredClone(copy.profile.palette ?? copy.palette);
          copy.updatedAt = new Date().toISOString();
        }
        store.collections[collection].push(copy);
        return store;
      });
      await mirrorLegacy(saved);
      updateLogicRegistry(copy);
      return { duplicated: true, entry: copy };
    }

    if (actionId === "delete") {
      const saved = await updateNexusLibraryStore(user, store => {
        const latest = store.collections[collection].find(entry => String(entry.id) === id);
        if (!latest) throw new Error("O recurso não existe mais na Biblioteca.");
        if (collection === "themes" && latest.kind === "design-profile" &&
            Number(latest.profile?.schemaVersion ?? 1) > DESIGN_PROFILE_SCHEMA_VERSION) {
          throw new Error("Este perfil foi criado por uma versão mais recente do NEXUS e não pode ser alterado nesta versão.");
        }
        const dependents = NEXUS_LIBRARY_COLLECTIONS.flatMap(name => store.collections[name]
          .filter(entry => String(entry.id) !== id)
          .filter(entry =>
            (Array.isArray(entry.dependencies) && entry.dependencies.some(dependency =>
              String(typeof dependency === "string" ? dependency : dependency?.id ?? "") === id)) ||
            (name === "compositions" && Array.isArray(entry.entries) && entry.entries.some(child =>
              child?.kind === "composition" && String(child.compositionId ?? "") === id))
          ));
        const logicDependents = logicCollections.has(collection)
          ? (globalThis.game?.nexus?.logic?.registry?.getDependents?.(id) ?? []) : [];
        if (dependents.length || logicDependents.length) {
          throw new Error("Este recurso possui dependências e não pode ser excluído agora.");
        }
        store.collections[collection] = store.collections[collection].filter(entry => String(entry.id) !== id);
        return store;
      });
      await mirrorLegacy(saved);
      if (logicCollections.has(collection)) globalThis.game?.nexus?.logic?.registry?.remove?.(id);
      return { deleted: true, id };
    }

    throw new Error("Operação da Biblioteca não reconhecida.");
  };

  const resolve = async reference => {
    if (reference?.collection === "resource-definitions") {
      const definition = globalThis.game?.nexus?.library?.resources?.getDefinition?.(reference.id);
      if (!definition) throw new Error("A definição da Biblioteca não está mais disponível.");
      return definition;
    }
    if (reference?.collection === "resource-references") {
      const resolved = globalThis.game?.nexus?.library?.resources?.resolveReference?.(reference.id);
      if (!resolved || resolved.status !== "resolved") throw new Error("A referência da Biblioteca está indisponível.");
      return resolved.target;
    }
    if (reference?.collection === "world-flows") {
      let entries = [];
      try { entries = getWorldFlows() ?? []; } catch { entries = []; }
      return (Array.isArray(entries) ? entries : []).find(entry => String(entry?.id ?? "") === String(reference.id ?? "")) ?? null;
    }
    if (reference?.builtin === "asset") {
      return (catalog.assets ?? []).find(item => String(item.key) === String(reference.key)) ?? null;
    }
    if (reference?.builtin === "theme") {
      return [...Object.entries(THEME_PALETTES).filter(([id]) => Object.hasOwn(DESIGN_THEME_CHOICES, id)).map(([id, palette]) => ({ id, name: DESIGN_THEME_CHOICES[id], palette })), ...(catalog.themes ?? [])].find(item => String(item.id ?? item.key) === String(reference.key)) ?? null;
    }
    if (reference?.builtin === "font") {
      const fonts = {
        inter: { name: "Inter", family: '"Inter", system-ui, sans-serif', category: "Padrão NEXUS" },
        "system-ui": { name: "System UI", family: "system-ui, sans-serif", category: "Sistema" },
        serif: { name: "Serifada do sistema", family: "serif", category: "Sistema" },
        monospace: { name: "Monoespaçada do sistema", family: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", category: "Sistema" }
      };
      return fonts[String(reference.key)] ?? null;
    }
    const collections = await getCollections(getUser());
    const collection = String(reference?.collection ?? "");
    const id = String(reference?.id ?? "");
    if (!Array.isArray(collections[collection])) throw new Error("Coleção NEXUS desconhecida: " + collection);
    return collections[collection].find(entry => String(entry.id) === id) ?? null;
  };

  return Object.freeze({
    id: "nexus-library",
    label: "Biblioteca NEXUS",
    kinds: Object.freeze(["component", "composition", "layout", "template", "asset", "media", "theme", "style", "logic"]),
    supportsStableSort: true,
    list,
    resolve,
    getActions,
    executeAction
  });
}

/** Provider for native Foundry documents. It stores only UUID references and metadata. */
