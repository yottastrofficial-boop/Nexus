import { createNexusLibraryProvider } from "./library-nexus-provider.js";
import { createFoundryLibraryProvider } from "./library-foundry-provider.js";
import { compareLibraryResources, normalizeLibrarySortMode } from "./library-resource-order.js";
import {
  PROVIDER_ID,
  MAX_PAGE_SIZE,
  cleanText,
  safeLimit,
  safeOffset,
  isPlainObject,
  cloneReference,
  normalizeResource,
  matchesText
} from "./library-resource-utils.js";

export { createNexusLibraryProvider, createFoundryLibraryProvider };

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
      supportsStableSort: provider.supportsStableSort === true,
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
    libraryFolderId = "",
    sortMode = "name-asc"
  } = {}) => {
    const search = cleanText(query, 240);
    const requestedLibraryFolderId = cleanText(libraryFolderId, 64);
    const requestedKind = cleanText(kind, 48) || "all";
    const requestedType = cleanText(type, 64) || "all";
    const requestedSortMode = normalizeLibrarySortMode(sortMode);
    const pageSize = safeLimit(limit);
    const cursors = isPlainObject(cursor) ? cursor : {};
    const normalizedTags = Array.isArray(tags) ? [...new Set(tags.map(value => cleanText(value, 48).toLocaleLowerCase()).filter(Boolean))].slice(0, 32) : [];
    const normalizedReferences = Array.isArray(references)
      ? references.filter(reference => reference && typeof reference === "object" && String(reference.providerId ?? "") && String(reference.id ?? "")).slice(0, 5000)
      : [];
    const selected = [...providers.values()].filter(provider =>
      (source === "all" || provider.id === source) &&
      (requestedLibraryFolderId || !normalizedReferences.length || normalizedReferences.some(reference => reference.providerId === provider.id))
    );
    const stableSort = selected.every(provider => provider.supportsStableSort);
    const results = await Promise.all(selected.map(async provider => {
      const incoming = cursors[provider.id];
      const wrapped = stableSort && incoming && typeof incoming === "object" && incoming.__nexusStableSortCursor === 1;
      let items = wrapped && Array.isArray(incoming.buffer) ? [...incoming.buffer] : [];
      let providerCursor = wrapped ? incoming.providerCursor ?? null : incoming ?? null;
      let providerHasMore = wrapped ? incoming.hasMore === true : true;
      let providerTotal = wrapped && Number.isFinite(Number(incoming.total)) ? Number(incoming.total) : null;
      let warnings = wrapped && Array.isArray(incoming.errors) ? [...incoming.errors] : [];
      let error = "";
      let pagesRead = 0;
      try {
        while ((!wrapped || (stableSort && items.length < pageSize && providerHasMore)) && pagesRead < 12) {
          const previousCursor = JSON.stringify(providerCursor);
          const page = await provider.list({
            query: search,
            kind: requestedKind,
            type: requestedType,
            limit: pageSize,
            cursor: providerCursor,
            compendiumIds: Array.isArray(compendiumIds) ? compendiumIds.slice(0, 32).map(String) : [],
            ids: normalizedReferences.filter(reference => reference.providerId === provider.id).map(reference => String(reference.id)),
            tags: normalizedTags,
            origin,
            libraryFolderId: requestedLibraryFolderId,
            sortMode: requestedSortMode
          });
          const rawItems = Array.isArray(page) ? page : page?.items;
          if (!Array.isArray(rawItems)) throw new Error("O provedor não retornou uma lista de recursos.");
          const normalized = rawItems.map(item => normalizeResource(item, provider.id, provider.origin)).filter(item =>
            (requestedKind === "all" || item.kind === requestedKind) &&
            (requestedType === "all" || item.type === requestedType) &&
            (!normalizedTags.length || normalizedTags.every(tag => item.tags.some(value => value.toLocaleLowerCase() === tag))) &&
            (origin === "all" || item.origin === origin) &&
            (!requestedLibraryFolderId || normalizedReferences.some(reference => reference.providerId === provider.id && reference.id === item.id) || item.libraryFolderId === requestedLibraryFolderId) &&
            matchesText(item, search)
          );
          if (stableSort) items.push(...normalized);
          else items = normalized;
          providerTotal = Math.max(items.length, Number(page?.total) || 0);
          providerHasMore = Boolean(page?.hasMore);
          providerCursor = page?.nextCursor === null || page?.nextCursor === undefined ? null : cloneReference(page.nextCursor);
          warnings.push(...(Array.isArray(page?.errors) ? page.errors : []));
          pagesRead++;
          if (!stableSort || items.length >= pageSize || !providerHasMore) break;
          if (JSON.stringify(providerCursor) === previousCursor && !normalized.length) {
            error = "O provedor não avançou o cursor durante a paginação.";
            providerHasMore = false;
            break;
          }
        }
      } catch (cause) {
        error = String(cause?.message ?? cause);
        providerHasMore = false;
      }
      if (stableSort) items.sort((left, right) => compareLibraryResources(left, right, requestedSortMode));
      return {
        providerId: provider.id,
        items,
        total: providerTotal ?? items.length,
        hasMore: providerHasMore,
        nextCursor: providerCursor,
        error,
        warnings
      };
    }));
    let items;
    let nextCursor;
    let total;
    let hasMore;
    if (stableSort) {
      const merged = results.flatMap(result => result.items).sort((left, right) =>
        compareLibraryResources(left, right, requestedSortMode)
      );
      items = merged.slice(0, pageSize);
      nextCursor = {};
      for (const result of results) {
        const consumed = items.filter(item => item.providerId === result.providerId).length;
        const remaining = result.items.slice(consumed);
        if (remaining.length || result.hasMore) {
          nextCursor[result.providerId] = {
            __nexusStableSortCursor: 1,
            providerCursor: result.nextCursor,
            buffer: remaining,
            hasMore: result.hasMore,
            total: result.total,
            errors: result.warnings
          };
        }
      }
      total = results.reduce((sum, result) => sum + result.total, 0);
      hasMore = Object.keys(nextCursor).length > 0;
    } else {
      items = results.flatMap(result => result.items).sort((left, right) =>
        compareLibraryResources(left, right, requestedSortMode)
      );
      nextCursor = Object.fromEntries(results
        .filter(result => result.hasMore && result.nextCursor !== null && result.nextCursor !== undefined)
        .map(result => [result.providerId, result.nextCursor]));
      total = results.reduce((sum, result) => sum + result.total, 0);
      hasMore = results.some(result => result.hasMore);
    }
    const sortComplete = stableSort && results.every(result => !result.error && !result.warnings.length);
    return Object.freeze({
      items: Object.freeze(items),
      total,
      hasMore,
      sortComplete,
      cursor: Object.freeze(nextCursor),
      sources: Object.freeze(results.map(result => Object.freeze({
        providerId: result.providerId,
        count: items.filter(item => item.providerId === result.providerId).length,
        total: result.total,
        hasMore: stableSort ? Boolean(nextCursor[result.providerId]) : result.hasMore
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

export function createDefaultLibraryResourceRegistry({ getUser, getWorldFlows, documentBridge, catalog } = {}) {
  const registry = createLibraryResourceRegistry();
  registry.register(createNexusLibraryProvider({ getUser, getWorldFlows, catalog }));
  if (documentBridge) registry.register(createFoundryLibraryProvider({ documentBridge }));
  return registry;
}
