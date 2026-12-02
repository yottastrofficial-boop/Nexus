import { THEME_PALETTES } from "./theme.js";
import { DESIGN_THEME_CHOICES } from "./design-constants.js";
import { matchesLibrarySearchQuery } from "./library-search-query.js";
import { buildFoundryDocumentSearchRecord } from "./foundry-document-bridge.js";
import { DESIGN_PROFILE_SCHEMA_VERSION } from "./design-profile.js";
import { createActorFromLibraryTemplate } from "./actor-library-template.js";
import {
  NEXUS_LIBRARY_COLLECTIONS,
  getLegacyNexusLibraryFlags,
  readNexusLibraryStore,
  updateNexusLibraryStore,
  resetNexusThemeAndFontResources
} from "./library-store.js";
/**
 * NEXUS Universal Library Resource Registry.
 *
 * A single catalog contract for native Foundry documents, NEXUS definitions,
 * logic assets and resources contributed by optional modules. Providers expose
 * lightweight metadata first; full objects are resolved only on demand.
 */

const PROVIDER_ID = /^[a-z][a-z0-9._-]{1,63}$/i;
const MAX_PAGE_SIZE = 50;
const LOGIC_TYPE_BY_COLLECTION = Object.freeze({ properties: "property", rules: "rule", behaviors: "behavior", flows: "flow", functions: "function" });
const COLLECTION_TYPES = Object.freeze({
  components: "component",
  groups: "group",
  compositions: "composition",
  layouts: "layout",
  templates: "template",
  assets: "asset",
  media: "media",
  themes: "theme",
  styles: "style",
  properties: "property",
  rules: "rule",
  behaviors: "behavior",
  flows: "flow",
  functions: "function"
});
const THEME_LABELS = DESIGN_THEME_CHOICES;

// Canonical default destinations for resources that are intrinsically part of
// the NEXUS catalog. User folder assignments still override these locations.
function getDefaultLibraryFolderId(collection, entry = {}) {
  if (collection === "themes") return "nexus-base-nexus-temas";
  if (collection === "groups") return "nexus-base-nexus-componentes";
  if (collection === "compositions") return "nexus-base-nexus-composicoes";
  if (collection === "styles") {
    return String(entry.type ?? entry.kind ?? "").toLowerCase() === "font"
      ? "nexus-base-assets-fontes"
      : "nexus-base-nexus-estilos-visuais";
  }
  return "";
}

const COLLECTION_KINDS = Object.freeze({
  components: "component",
  groups: "group",
  compositions: "composition",
  layouts: "layout",
  templates: "template",
  assets: "asset",
  media: "media",
  themes: "theme",
  styles: "style",
  properties: "logic",
  rules: "logic",
  behaviors: "logic",
  flows: "logic",
  functions: "logic"
});

const cleanText = (value, max = 240) => String(value ?? "").trim().slice(0, max);
function normalizeThumbnailSource(value) {
  const source = cleanText(value, 2048);
  if (!source || source.includes(String.fromCharCode(92)) || /[\u0000-\u001f]/.test(source)) return "";
  if (/^https?:\/\//i.test(source)) {
    try {
      const url = new URL(source);
      return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
    } catch { return ""; }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(source) || source.startsWith("//")) return "";
  let segments;
  try { segments = source.split(/[?#]/, 1)[0].split("/").map(part => decodeURIComponent(part)); }
  catch { return ""; }
  if (segments.some(part => part === "." || part === ".." || part.includes("/"))) return "";
  return /^\/?[a-z0-9_.-]+(?:\/[a-z0-9_.-]+)*(?:[?#][^\s]*)?$/i.test(source) ? source : "";
}
const safeLimit = value => Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(Number(value) || 30)));
const safeOffset = value => Math.max(0, Math.floor(Number(value) || 0));
const isPlainObject = value => Boolean(value && typeof value === "object" && !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null));

function cloneReference(value, depth = 0) {
  if (depth > 8) throw new Error("A referência da Biblioteca é profunda demais.");
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("A referência contém um número inválido.");
    return value;
  }
  if (Array.isArray(value)) return value.slice(0, 64).map(item => cloneReference(item, depth + 1));
  if (!isPlainObject(value)) throw new Error("A referência precisa conter somente dados simples.");
  const result = {};
  for (const [key, child] of Object.entries(value)) {
    if (["__proto__", "prototype", "constructor"].includes(key)) continue;
    result[key] = cloneReference(child, depth + 1);
  }
  return result;
}

const THEME_PREVIEW_COMPONENTS = Object.freeze(["buttons", "panels", "containers", "highlights", "fields"]);
function normalizeThemePreview(raw) {
  if (!isPlainObject(raw)) return null;
  const source = isPlainObject(raw.profile) ? raw.profile : raw;
  const paletteSource = isPlainObject(source.palette) ? source.palette : {};
  const palette = {};
  for (const [key, value] of Object.entries(paletteSource)) {
    if (/^(panel|surface|input|border|text|muted|hover|scroll|windowHeader|windowContent|menu|placeholder|resourceButton|canvas|card|accent|highlight|button)$/.test(key) &&
        typeof value === "string" && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim())) palette[key] = value.trim();
  }
  const typography = isPlainObject(source.typography) ? source.typography : {};
  const family = cleanText(typography.family, 180);
  const safeFamily = family && /^[\w\s'",.-]+$/.test(family) ? family : "";
  const layoutSource = isPlainObject(source.layout) ? source.layout : {};
  const layout = {
    density: ["compact", "comfortable", "spacious"].includes(layoutSource.density) ? layoutSource.density : "comfortable",
    radius: ["sharp", "soft", "rounded"].includes(layoutSource.radius) ? layoutSource.radius : "rounded",
    spacing: Math.min(3, Math.max(0.5, Number(layoutSource.spacing) || 1)),
    controlHeight: Math.min(44, Math.max(28, Number(layoutSource.controlHeight) || 34))
  };
  const componentsSource = isPlainObject(source.components) ? source.components : {};
  const components = {};
  for (const key of THEME_PREVIEW_COMPONENTS) {
    const component = isPlainObject(componentsSource[key]) ? componentsSource[key] : {};
    const safeColor = value => typeof value === "string" && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim()) ? value.trim() : "";
    components[key] = {
      background: safeColor(component.background),
      text: safeColor(component.text),
      border: safeColor(component.border),
      borderStyle: ["solid", "dashed", "dotted", "none"].includes(component.borderStyle) ? component.borderStyle : "solid",
      borderWidth: Math.min(4, Math.max(0, Number(component.borderWidth) || 0)),
      radius: Math.min(18, Math.max(0, Number(component.radius) || 0))
    };
  }
  return Object.freeze({
    schemaVersion: Number(source.schemaVersion) || DESIGN_PROFILE_SCHEMA_VERSION,
    preset: cleanText(source.preset ?? source.id, 48),
    name: cleanText(source.name, 120),
    palette: Object.freeze(palette),
    typography: Object.freeze({ family: safeFamily, baseSize: Math.min(18, Math.max(10, Number(typography.baseSize) || 13)) }),
    layout: Object.freeze(layout),
    components: Object.freeze(Object.fromEntries(Object.entries(components).map(([key, value]) => [key, Object.freeze(value)])))
  });
}

function normalizeResource(raw, providerId, defaultOrigin = providerId) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new TypeError("O provedor retornou um recurso inválido.");
  }
  const id = cleanText(raw.id, 192);
  const kind = cleanText(raw.kind, 48);
  const type = cleanText(raw.type, 64);
  const name = cleanText(raw.name, 160);
  if (!id || !kind || !type || !name) {
    throw new Error("Cada recurso precisa de id, kind, type e name.");
  }
  const tags = Array.isArray(raw.tags)
    ? [...new Set(raw.tags.map(tag => cleanText(tag, 48)).filter(Boolean))].slice(0, 32)
    : [];
  const capabilities = Array.isArray(raw.capabilities)
    ? [...new Set(raw.capabilities.map(value => cleanText(value, 48)).filter(Boolean))].slice(0, 24)
    : [];
  return Object.freeze({
    id,
    providerId,
    kind,
    type,
    name,
    version: Math.max(1, Number(raw.version) || 1),
    description: cleanText(raw.description, 1000),
    tags: Object.freeze(tags),
    thumbnail: normalizeThumbnailSource(raw.thumbnail),
    documentType: cleanText(raw.documentType, 64),
    packLabel: cleanText(raw.packLabel, 120),
    previewColors: Object.freeze((Array.isArray(raw.previewColors) ? raw.previewColors : []).slice(0, 8).map(item => ({ label: cleanText(item?.label, 32), value: typeof item?.value === "string" && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(item.value) ? item.value : "" })).filter(item => item.label && item.value)),
    fontFamily: cleanText(raw.fontFamily, 180),
    themePreview: normalizeThemePreview(raw.themePreview),
    folder: cleanText(raw.folder, 160),
    libraryFolderId: cleanText(raw.libraryFolderId ?? raw.defaultFolderId, 64),
    sizeBytes: Number.isFinite(Number(raw.sizeBytes ?? raw.size)) && Number(raw.sizeBytes ?? raw.size) >= 0 ? Number(raw.sizeBytes ?? raw.size) : null,
    modifiedAt: cleanText(raw.modifiedAt ?? raw.updatedAt ?? raw.lastModified, 40),
    origin: cleanText(raw.origin, 48) || defaultOrigin,
    reference: Object.freeze(cloneReference(raw.reference ?? {})),
    capabilities: Object.freeze(capabilities),
    isExternal: Boolean(raw.isExternal),
    isCompendium: Boolean(raw.isCompendium)
  });
}

function matchesText(resource, query) {
  if (!query || resource.providerId === "foundry-documents") return true;
  const searchText = [
    resource.name, resource.description, resource.type, resource.folder,
    ...(Array.isArray(resource.tags) ? resource.tags : [])
  ].join(" ");
  return matchesLibrarySearchQuery({ ...resource, searchText }, query);
}

/**
 * Providers are deliberately small adapters. They never own the UI and never
 * create another button or window; optional modules contribute to this registry.
 */
export function createLibraryResourceRegistry() {
  const providers = new Map();

  const register = provider => {
    const id = cleanText(provider?.id, 64);
    if (!PROVIDER_ID.test(id) || typeof provider?.list !== "function") {
      throw new TypeError("Um provedor precisa de ID estável e list().");
    }
    if (provider.resolve !== undefined && typeof provider.resolve !== "function") {
      throw new TypeError("resolve() precisa ser uma função.");
    }
    if (providers.has(id)) throw new Error("Provedor da Biblioteca já registrado: " + id);
    const record = Object.freeze({
      id,
      label: cleanText(provider.label, 80) || id,
      origin: cleanText(provider.origin, 48) || (id === "nexus-library" ? "personal" : id === "foundry-documents" ? "world" : "module"),
      kinds: Object.freeze(Array.isArray(provider.kinds)
        ? [...new Set(provider.kinds.map(value => cleanText(value, 48)).filter(Boolean))]
        : []),
      list: provider.list,
      resolve: provider.resolve ?? null,
      getActions: typeof provider.getActions === "function" ? provider.getActions : null,
      executeAction: typeof provider.executeAction === "function" ? provider.executeAction : null
    });
    providers.set(id, record);
    return () => providers.get(id) === record ? providers.delete(id) : false;
  };

  const list = async ({
    query = "",
    kind = "all",
    type = "all",
    source = "all",
    limit = 30,
    cursor = {},
    compendiumIds = [],
    references = [],
    tags = [],
    origin = "all",
    libraryFolderId = ""
  } = {}) => {
    const search = cleanText(query, 240);
    const requestedLibraryFolderId = cleanText(libraryFolderId, 64);
    const requestedKind = cleanText(kind, 48) || "all";
    const requestedType = cleanText(type, 64) || "all";
    const pageSize = safeLimit(limit);
    const cursors = isPlainObject(cursor) ? cursor : {};
    const normalizedTags = Array.isArray(tags) ? [...new Set(tags.map(value => cleanText(value, 48).toLocaleLowerCase()).filter(Boolean))].slice(0, 32) : [];
    const normalizedReferences = Array.isArray(references)
      ? references.filter(reference => reference && typeof reference === "object" && String(reference.providerId ?? "") && String(reference.id ?? "")).slice(0, 500)
      : [];
    const selected = [...providers.values()].filter(provider =>
      (source === "all" || provider.id === source) &&
      (requestedLibraryFolderId || !normalizedReferences.length || normalizedReferences.some(reference => reference.providerId === provider.id))
    );
    const results = await Promise.all(selected.map(async provider => {
      try {
        const page = await provider.list({
          query: search,
          kind: requestedKind,
          type: requestedType,
          limit: pageSize,
          cursor: cursors[provider.id] ?? null,
          compendiumIds: Array.isArray(compendiumIds) ? compendiumIds.slice(0, 32).map(String) : [],
          ids: normalizedReferences.filter(reference => reference.providerId === provider.id).map(reference => String(reference.id)),
          tags: normalizedTags,
          origin,
          libraryFolderId: requestedLibraryFolderId
        });
        const rawItems = Array.isArray(page) ? page : page?.items;
        if (!Array.isArray(rawItems)) throw new Error("O provedor não retornou uma lista de recursos.");
        const items = rawItems.map(item => normalizeResource(item, provider.id, provider.origin)).filter(item =>
          (requestedKind === "all" || item.kind === requestedKind) &&
          (requestedType === "all" || item.type === requestedType) &&
          (!normalizedTags.length || normalizedTags.every(tag => item.tags.some(value => value.toLocaleLowerCase() === tag))) &&
          (origin === "all" || item.origin === origin) &&
          (!requestedLibraryFolderId || normalizedReferences.some(reference => reference.providerId === provider.id && reference.id === item.id) || item.libraryFolderId === requestedLibraryFolderId) &&
          matchesText(item, search)
        );
        return {
          providerId: provider.id,
          items,
          total: Math.max(items.length, Number(page?.total) || 0),
          hasMore: Boolean(page?.hasMore),
          nextCursor: page?.nextCursor === null || page?.nextCursor === undefined ? null : cloneReference(page.nextCursor),
          error: "",
          warnings: Array.isArray(page?.errors) ? page.errors : []
        };
      } catch (error) {
        return {
          providerId: provider.id, items: [], total: 0, hasMore: false,
          nextCursor: null, error: String(error?.message ?? error), warnings: []
        };
      }
    }));

    const items = results.flatMap(result => result.items).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }) ||
      a.providerId.localeCompare(b.providerId) || a.id.localeCompare(b.id)
    );
    const nextCursor = Object.fromEntries(results
      .filter(result => result.hasMore && result.nextCursor !== null && result.nextCursor !== undefined)
      .map(result => [result.providerId, result.nextCursor]));
    return Object.freeze({
      items: Object.freeze(items),
      total: results.reduce((sum, result) => sum + result.total, 0),
      hasMore: results.some(result => result.hasMore),
      cursor: Object.freeze(nextCursor),
      sources: Object.freeze(results.map(result => Object.freeze({
        providerId: result.providerId,
        count: result.items.length,
        total: result.total,
        hasMore: result.hasMore
      }))),
      errors: Object.freeze([
        ...results.filter(result => result.error).map(result =>
          Object.freeze({ providerId: result.providerId, message: result.error })),
        ...results.flatMap(result => result.warnings.map(warning =>
          Object.freeze({ providerId: result.providerId, ...cloneReference(warning) })))
      ])
    });
  };

  const resolve = async (reference, resource = null) => {
    const providerId = cleanText(reference?.providerId ?? resource?.providerId, 64);
    const provider = providers.get(providerId);
    if (!provider?.resolve) throw new Error("Não existe resolvedor para este recurso: " + providerId);
    return provider.resolve(cloneReference(reference), resource);
  };

  const getActions = (reference, resource = null) => {
    const providerId = cleanText(reference?.providerId ?? resource?.providerId, 64);
    const provider = providers.get(providerId);
    if (typeof provider?.getActions !== "function") return Object.freeze([]);
    let actions;
    try { actions = provider.getActions(cloneReference(reference), resource); }
    catch { return Object.freeze([]); }
    if (!Array.isArray(actions)) return Object.freeze([]);
    return Object.freeze(actions.map(action => Object.freeze({
      id: cleanText(action?.id, 48),
      label: cleanText(action?.label, 80),
      description: cleanText(action?.description, 200),
      requiresConfirmation: action?.requiresConfirmation === true,
      destructive: action?.destructive === true
    })).filter(action => /^[a-z][a-z0-9-]{1,47}$/i.test(action.id) && action.label));
  };

  const executeAction = async (actionId, reference, resource = null, params = {}) => {
    const providerId = cleanText(reference?.providerId ?? resource?.providerId, 64);
    const provider = providers.get(providerId);
    if (typeof provider?.executeAction !== "function") throw new Error("Este provedor não oferece operações para o recurso.");
    const action = cleanText(actionId, 48);
    if (!getActions(reference, resource).some(item => item.id === action)) {
      throw new Error("A operação não está disponível para este recurso.");
    }
    return provider.executeAction(action, cloneReference(reference), resource, params);
  };

  const getProviders = () => Object.freeze([...providers.values()].map(provider => Object.freeze({
    id: provider.id, label: provider.label, origin: provider.origin, kinds: provider.kinds
  })));

  return Object.freeze({ register, list, resolve, getActions, executeAction, getProviders });
}

/** Provider for personal NEXUS collections and the built-in component catalog. */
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

  const getMetadata = async () => {
    const user = getUser();
    if (!user || (typeof user !== "object" && typeof user !== "function")) return buildMetadata(user);
    let metadata = metadataCache.get(user);
    if (!metadata) {
      metadata = await buildMetadata(user);
      metadataCache.set(user, metadata);
    }
    return metadata;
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

  const list = async ({ query = "", kind = "all", type = "all", limit = 30, cursor = 0, ids = [], tags = [], origin = "all", libraryFolderId = "" } = {}) => {
    const requestedIds = new Set(Array.isArray(ids) ? ids.map(String).slice(0, 500) : []);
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
    const items = filtered.slice(offset, offset + pageSize);
    return {
      items,
      total: filtered.length,
      hasMore: offset + items.length < filtered.length,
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
    list,
    resolve,
    getActions,
    executeAction
  });
}

/** Provider for native Foundry documents. It stores only UUID references and metadata. */
export function createFoundryLibraryProvider({ documentBridge } = {}) {
  if (!documentBridge || typeof documentBridge.list !== "function" || typeof documentBridge.resolve !== "function") {
    throw new TypeError("O FoundryDocumentBridge é obrigatório.");
  }
  const toResource = record => ({
    id: record.uuid,
    kind: "document",
    type: record.type,
    documentType: record.documentType ?? "",
    packLabel: record.packLabel ?? "",
    name: record.name,
    modifiedAt: record.modifiedAt ?? "",
    description: "",
    tags: [record.type, record.isCompendium ? "compendium" : "world"],
    thumbnail: record.img,
    folder: record.folder,
    origin: record.isCompendium ? "compendium" : "world",
    reference: {
      providerId: "foundry-documents",
      uuid: record.uuid,
      ...(record.documentName ? { documentName: record.documentName } : {}),
      ...(record.documentType ? { documentType: record.documentType } : {}),
      ...(record.pack ? { pack: record.pack } : {})
    },
    capabilities: ["resolve"],
    isExternal: false,
    isCompendium: record.isCompendium
  });

  const list = async ({
    query = "",
    type = "all",
    kind = "all",
    limit = 30,
    cursor = 0,
    compendiumIds = [],
    ids = [],
    tags = [],
    origin = "all",
    libraryFolderId = ""
  } = {}) => {
    if (kind !== "all" && kind !== "document") {
      return { items: [], total: 0, hasMore: false, nextCursor: null };
    }
    const validTypes = new Set(Object.keys(documentBridge.types ?? {}));
    const requestedType = type === "all" || !validTypes.has(type) ? "all" : type;
    const requestedIds = [...new Set(Array.isArray(ids) ? ids.map(String).filter(Boolean).slice(0, 500) : [])];
    if (libraryFolderId && !requestedIds.length) return { items: [], total: 0, hasMore: false, nextCursor: null };

    if (requestedIds.length) {
      const requestedTags = Array.isArray(tags) ? tags.map(value => String(value).toLocaleLowerCase()) : [];
      if (typeof documentBridge.reference !== "function") {
        throw new Error("O bridge de documentos não oferece referências estáveis para esta consulta.");
      }
      const records = await Promise.all(requestedIds.map(async uuid => {
        try {
          const document = await documentBridge.resolve({ uuid });
          return documentBridge.reference(document);
        } catch {
          return null;
        }
      }));
      const items = records.filter(record =>
        record &&
        !(record.documentName === "Item" && String(record.documentType ?? "").toLocaleLowerCase() === "weapon") &&
        (requestedType === "all" || record.type === requestedType) &&
        matchesLibrarySearchQuery(buildFoundryDocumentSearchRecord(record), query)
      ).map(toResource).filter(resource =>
        (!requestedTags.length || requestedTags.every(tag => resource.tags.some(value => value.toLocaleLowerCase() === tag))) &&
        (origin === "all" || resource.origin === origin)
      );
      return { items, total: items.length, hasMore: false, nextCursor: null, errors: [] };
    }

    const offset = safeOffset(cursor);
    const page = await documentBridge.list({
      type: requestedType,
      query,
      offset,
      limit: safeLimit(limit),
      compendiumIds,
      tags,
      origin
    });
    return {
      items: page.items.map(toResource).filter(resource => origin === "all" || resource.origin === origin),
      total: page.total,
      hasMore: page.hasMore,
      nextCursor: page.hasMore ? offset + page.items.length : null,
      errors: page.errors ?? []
    };
  };

  return Object.freeze({
    id: "foundry-documents",
    label: "Documentos Foundry",
    kinds: Object.freeze(["document"]),
    list,
    resolve: reference => documentBridge.resolve(reference),
    getActions: reference => [
      { id: "open", label: "Abrir documento" },
      ...(reference?.documentName === "Actor" && globalThis.game?.user?.isGM === true
        ? [{ id: "create-character-from-template", label: "Criar personagem a partir deste modelo" }]
        : [])
    ],
    executeAction: async (actionId, reference) => {
      const document = await documentBridge.resolve(reference);
      if (actionId === "open") {
        if (typeof document?.sheet?.render !== "function") {
          throw new Error("Este documento não possui uma ficha que possa ser aberta.");
        }
        document.sheet.render(true);
        return { opened: true, uuid: reference.uuid };
      }
      if (actionId === "create-character-from-template") {
        if (document?.documentName !== "Actor") throw new Error("A origem não é um Actor modelo.");
        const actor = await createActorFromLibraryTemplate(document, {
          ActorClass: globalThis.Actor,
          user: globalThis.game?.user,
          name: String(document.name ?? "Personagem").slice(0, 160)
        });
        return { created: true, actorId: actor.id, actor };
      }
      throw new Error("Operação de documento Foundry não reconhecida.");
    }
  });
}

/** Creates the default unified catalog with NEXUS and Foundry sources connected. */
export function createDefaultLibraryResourceRegistry({ getUser, getWorldFlows, documentBridge, catalog } = {}) {
  const registry = createLibraryResourceRegistry();
  registry.register(createNexusLibraryProvider({ getUser, getWorldFlows, catalog }));
  if (documentBridge) registry.register(createFoundryLibraryProvider({ documentBridge }));
  return registry;
}
