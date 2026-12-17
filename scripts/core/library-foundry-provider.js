import { buildFoundryDocumentSearchRecord } from "./foundry-document-bridge.js";
import { compareLibraryResources, normalizeLibrarySortMode } from "./library-resource-order.js";
import { matchesLibrarySearchQuery } from "./library-search-query.js";
import { createActorFromLibraryTemplate } from "./actor-library-template.js";
import { safeLimit, safeOffset } from "./library-resource-utils.js";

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
    tags: [record.type, record.documentType, record.isCompendium ? "compendium" : "world"].filter(Boolean),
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
    libraryFolderId = "",
    sortMode = "name-asc"
  } = {}) => {
    if (kind !== "all" && kind !== "document") {
      return { items: [], total: 0, hasMore: false, nextCursor: null };
    }
    const validTypes = new Set(Object.keys(documentBridge.types ?? {}));
    const requestedType = type === "all" || !validTypes.has(type) ? "all" : type;
    const requestedIds = [...new Set(Array.isArray(ids) ? ids.map(String).filter(Boolean).slice(0, 5000) : [])];
    if (libraryFolderId && !requestedIds.length) return { items: [], total: 0, hasMore: false, nextCursor: null };

    if (requestedIds.length) {
      const requestedTags = Array.isArray(tags) ? tags.map(value => String(value).toLocaleLowerCase()) : [];
      if (typeof documentBridge.reference !== "function") {
        throw new Error("O bridge de documentos não oferece referências estáveis para esta consulta.");
      }
      const offset = safeOffset(cursor);
      const pageSize = safeLimit(limit);
      const records = [];
      // Resolve large folder/reference sets with bounded concurrency instead of
      // issuing thousands of simultaneous UUID lookups.
      for (let start = 0; start < requestedIds.length; start += 50) {
        const batch = await Promise.all(requestedIds.slice(start, start + 50).map(async uuid => {
          try {
            const document = await documentBridge.resolve({ uuid });
            return documentBridge.reference(document);
          } catch {
            return null;
          }
        }));
        records.push(...batch);
      }
      const ordered = records.filter(record =>
        record &&
        !(record.documentName === "Item" && String(record.documentType ?? "").toLocaleLowerCase() === "weapon") &&
        (requestedType === "all" || record.type === requestedType) &&
        matchesLibrarySearchQuery(buildFoundryDocumentSearchRecord(record), query)
      ).map(toResource).filter(resource =>
        (!requestedTags.length || requestedTags.every(tag => resource.tags.some(value => value.toLocaleLowerCase() === tag))) &&
        (origin === "all" || resource.origin === origin)
      ).sort((left, right) => compareLibraryResources(left, right, normalizeLibrarySortMode(sortMode)));
      const items = ordered.slice(offset, offset + pageSize);
      const hasMore = offset + items.length < ordered.length;
      return {
        items,
        total: ordered.length,
        hasMore,
        nextCursor: hasMore ? offset + items.length : null,
        errors: []
      };
    }

    const offset = safeOffset(cursor);
    const page = await documentBridge.list({
      type: requestedType,
      query,
      offset,
      limit: safeLimit(limit),
      compendiumIds,
      tags,
      origin,
      sortMode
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
    supportsStableSort: documentBridge.supportsStableSort === true,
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
