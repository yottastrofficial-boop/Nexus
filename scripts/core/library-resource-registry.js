import {
  PROVIDER_ID,
  cleanText,
  safeLimit,
  isPlainObject,
  cloneReference,
  normalizeResource,
  matchesText
} from "./library-resource-utils.js";
import { createNexusLibraryProvider } from "./library-nexus-provider.js";
import { createFoundryLibraryProvider } from "./library-foundry-provider.js";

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


export { createNexusLibraryProvider } from "./library-nexus-provider.js";
export { createFoundryLibraryProvider } from "./library-foundry-provider.js";

/** Creates the default unified catalog with NEXUS and Foundry sources connected. */
export function createDefaultLibraryResourceRegistry({ getUser, getWorldFlows, documentBridge, catalog } = {}) {
  const registry = createLibraryResourceRegistry();
  registry.register(createNexusLibraryProvider({ getUser, getWorldFlows, catalog }));
  if (documentBridge) registry.register(createFoundryLibraryProvider({ documentBridge }));
  return registry;
}
