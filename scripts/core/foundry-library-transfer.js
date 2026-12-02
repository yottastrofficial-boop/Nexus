import { createLibraryShortcut, normalizeLibraryPreferences } from "./library-preferences.js";
import { buildFoundryLibraryImportPreview, ensureLibraryFolderPath, getFoundryFolderPath } from "./library-import-planning.js";

const SOURCE_ID = "foundry-library-source";
const DESTINATION_ID = "nexus-library-content";
const DOCUMENT_COLLECTIONS = Object.freeze({
  Actor: "actors",
  Item: "items",
  Scene: "scenes",
  JournalEntry: "journal",
  Macro: "macros",
  Playlist: "playlists",
  RollTable: "tables",
  Cards: "cards"
});
const SUPPORTED_DOCUMENTS = new Set(Object.keys(DOCUMENT_COLLECTIONS));
const MAX_IMPORT_ITEMS = 2000;
const clean = (value, limit = 160) => String(value ?? "").trim().slice(0, limit);
const valuesOf = collection => {
  if (Array.isArray(collection)) return collection;
  if (typeof collection?.values === "function") return [...collection.values()];
  if (Array.isArray(collection?.contents)) return collection.contents;
  return [];
};
const getId = document => String(document?.id ?? document?._id ?? "");
const getFolderId = document => String(document?.folder?.id ?? document?.folder ?? "");

function canViewPack(pack, user) {
  if (!pack || pack.visible === false) return false;
  if (user?.isGM === true) return true;
  const observer = globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OBSERVER ?? 2;
  try { return pack.testUserPermission?.(user, observer) === true; }
  catch { return false; }
}

function getFolderTree(folderId, folders) {
  const all = valuesOf(folders);
  const ids = new Set([String(folderId)]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const folder of all) {
      const id = getId(folder);
      const parentId = String(folder?.folder?.id ?? folder?.folder ?? folder?.parentId ?? "");
      if (parentId && ids.has(parentId) && !ids.has(id)) {
        ids.add(id);
        changed = true;
      }
    }
  }
  return ids;
}

function getWorldFolderDocuments(folder, gameRef) {
  const documentName = String(folder?.type ?? "");
  const collectionName = DOCUMENT_COLLECTIONS[documentName];
  if (!collectionName) throw new Error("Esta pasta não pertence a um tipo de documento compatível com a Biblioteca.");
  const folders = valuesOf(gameRef.folders);
  const folderIds = getFolderTree(getId(folder), folders);
  return valuesOf(gameRef[collectionName]).filter(document => folderIds.has(getFolderId(document)));
}

function getPackDocumentsMetadata(pack) {
  if (typeof pack?.getIndex !== "function") throw new Error("O compêndio não oferece um índice de documentos.");
  return pack.getIndex({ fields: ["type", "folder", "img"] }).then(index => valuesOf(index));
}

function buildTransferItem(document, { folderPath = [], packId = "" } = {}) {
  const documentName = String(document.documentName ?? "");
  const documentType = String(document.type ?? "");
  if (!SUPPORTED_DOCUMENTS.has(documentName)) return null;
  const uuid = String(document.uuid ?? "");
  if (!uuid) return null;
  return {
    id: uuid,
    sourceId: uuid,
    type: documentName,
    name: String(document.name ?? "Sem nome").slice(0, 160),
    data: {
      uuid,
      documentName,
      documentType,
      folderPath: Array.isArray(folderPath) ? folderPath : [],
      packId
    }
  };
}

export function getFoundryLibraryImportSources({ gameRef = globalThis.game } = {}) {
  if (!gameRef) return [];
  const sources = [];
  for (const folder of valuesOf(gameRef.folders)) {
    const documentName = String(folder?.type ?? "");
    if (!SUPPORTED_DOCUMENTS.has(documentName)) continue;
    sources.push({
      id: "folder:" + getId(folder),
      sourceType: "world-folder",
      sourceId: getId(folder),
      documentName,
      label: "Mundo · " + String(folder.name ?? "Pasta") + " (" + documentName + ")"
    });
  }
  for (const pack of valuesOf(gameRef.packs)) {
    if (!SUPPORTED_DOCUMENTS.has(String(pack?.documentName ?? "")) || !canViewPack(pack, gameRef.user)) continue;
    sources.push({
      id: "pack:" + String(pack.collection),
      sourceType: "compendium",
      sourceId: String(pack.collection),
      documentName: String(pack.documentName),
      label: "Compêndio · " + String(pack.metadata?.label ?? pack.title ?? pack.collection)
    });
  }
  return sources.sort((a, b) => a.label.localeCompare(b.label, "pt-BR", { sensitivity: "base" }));
}

async function readFoundrySource(input, { gameRef, documentBridge }) {
  const sourceType = String(input?.sourceType ?? "");
  const sourceId = clean(input?.sourceId, 192);
  const requestedMode = String(input?.mode ?? "reference");
  if (!["base", "shared", "copy", "reference"].includes(requestedMode)) throw new Error("Modo de importação inválido.");
  const mode = requestedMode === "copy" ? "base" : requestedMode;
  if (!sourceId) throw new Error("Selecione uma origem para importar.");
  let records = [];
  let folders = [];

  if (sourceType === "world-folder") {
    const folder = gameRef.folders?.get?.(sourceId);
    if (!folder) throw new Error("A pasta de origem não está mais disponível.");
    records = getWorldFolderDocuments(folder, gameRef);
    folders = valuesOf(gameRef.folders);
    records = records.filter(document => {
      try { documentBridge.reference(document); return true; }
      catch { return false; }
    });
  } else if (sourceType === "document") {
    const document = await documentBridge.resolve({ uuid: sourceId });
    if (!document || !SUPPORTED_DOCUMENTS.has(String(document.documentName ?? ""))) {
      throw new Error("O documento arrastado não é compatível ou não está acessível.");
    }
    records = [document];
    folders = valuesOf(gameRef.folders);
  } else if (sourceType === "compendium") {
    const pack = gameRef.packs?.get?.(sourceId);
    if (!canViewPack(pack, gameRef.user)) throw new Error("Compêndio indisponível ou sem permissão.");
    const index = await getPackDocumentsMetadata(pack);
    const packFolders = valuesOf(pack.folders);
    records = index.map(entry => {
      const id = String(entry._id ?? entry.id ?? "");
      const uuid = String(entry.uuid ?? pack.getUuid?.(id) ?? (id ? "Compendium." + sourceId + "." + id : ""));
      return {
        ...entry,
        id,
        uuid,
        documentName: pack.documentName,
        pack: sourceId
      };
    });
    folders = packFolders;
  } else {
    throw new Error("Tipo de origem desconhecido.");
  }

  const items = [];
  for (const record of records) {
    const documentName = String(record.documentName ?? "");
    const folderId = String(record.folder?.id ?? record.folder ?? "");
    const folder = folders.find(item => getId(item) === folderId) ?? (typeof record.folder === "object" ? record.folder : null);
    const folderPath = getFoundryFolderPath(folder, folders);
    const item = buildTransferItem(record, { folderPath, packId: record.pack ?? "" });
    if (item) items.push(item);
  }
  if (!items.length) throw new Error("A origem não contém documentos compatíveis e acessíveis.");
  if (items.length > MAX_IMPORT_ITEMS) throw new Error("A origem excede o limite de 2.000 documentos por importação.");
  return {
    format: "NEXUS-FOUNDRY-LIBRARY",
    version: 1,
    metadata: { sourceType, sourceId, mode, totalFound: records.length },
    items
  };
}

function buildDestinationPreview(items, metadata) {
  const documents = items.map(item => ({
    uuid: item.data.uuid,
    documentName: item.data.documentName,
    type: item.data.documentType,
    name: item.name,
    folderPath: item.data.folderPath
  }));
  const requestedMode = metadata?.mode === "copy" ? "base" : metadata?.mode;
  const preview = buildFoundryLibraryImportPreview({ documents, mode: requestedMode === "reference" ? "reference" : "copy" });
  return {
    mode: ["base", "shared", "reference"].includes(requestedMode) ? requestedMode : "base",
    total: preview.total,
    items: preview.items.map(item => ({
      id: item.sourceUuid,
      name: item.name,
      documentName: item.documentName,
      destinationPath: item.destinationPath,
      destinationLabel: item.destinationLabel
    })),
    destinations: preview.destinations
  };
}

function makeShortcut(current, item, uuid, folderId, document, { originUuid = "", resourceMode = "reference" } = {}) {
  const normalizedMode = resourceMode === "copy" ? "base" : resourceMode;
  const reference = {
    providerId: "foundry-documents",
    id: uuid,
    uuid,
    documentName: document.documentName,
    documentType: String(document.type ?? ""),
    pack: String(document.pack ?? ""),
    ...(originUuid ? { originUuid: String(originUuid) } : {}),
    resourceMode: ["base", "shared", "reference"].includes(normalizedMode) ? normalizedMode : "reference",
    ...(normalizedMode === "base" || normalizedMode === "shared"
      ? { definitionId: uuid, definitionVersion: 1 }
      : {})
  };
  const resourceKey = "foundry-documents:" + uuid;
  const exists = normalizeLibraryPreferences(current).shortcuts.some(shortcut =>
    shortcut.resourceKey === resourceKey && shortcut.folderId === folderId
  );
  if (exists) return current;
  return createLibraryShortcut(current, {
    name: item.name,
    resourceKey,
    reference,
    folderId
  }).preferences;
}

const MANAGED_PACK_PREFIX = "nexus-library-";

async function getManagedPack(documentName, gameRef) {
  if (gameRef?.user?.isGM !== true) throw new Error("Criar cópias originais exige permissão de Mestre.");
  const packName = MANAGED_PACK_PREFIX + documentName.toLowerCase().replace(/[^a-z0-9-]/g, "-");
  const collection = "world." + packName;
  let pack = gameRef.packs?.get?.(collection);
  if (!pack) {
    const create = globalThis.CompendiumCollection?.createCompendium;
    if (typeof create !== "function") throw new Error("A API pública de criação de compêndios do Foundry não está disponível.");
    pack = await create({
      label: "NEXUS · Biblioteca · " + documentName,
      name: packName,
      type: documentName,
      package: "world"
    });
  }
  if (!pack || typeof pack.importDocument !== "function") throw new Error("O compêndio gerenciado não oferece importação de documentos.");
  return pack;
}

async function commitFoundryLibraryImport(preview, items, metadata, {
  gameRef,
  documentBridge,
  savePreferences
}) {
  const previewById = new Map((preview?.items ?? []).map(item => [String(item.id), item]));
  const completed = [];
  const failures = [];

  // Foundry documents stay in their native world/compendium. Resolve again at
  // commit time so existence and permissions are revalidated before saving
  // only a stable UUID reference in the user's Library preferences.
  for (const item of items) {
    try {
      const destination = previewById.get(String(item.sourceId ?? item.id));
      if (!destination) throw new Error("O destino deste documento não consta na prévia.");
      const source = await documentBridge.resolve({ uuid: item.data.uuid });
      if (!source || source.documentName !== item.data.documentName) throw new Error("O documento de origem mudou de tipo ou não está acessível.");
      let target = source;
      let originUuid = "";
      const requestedMode = metadata?.mode === "copy" ? "base" : metadata?.mode;
      const resourceMode = ["base", "shared"].includes(requestedMode) ? requestedMode : "reference";
      if (resourceMode === "base" || resourceMode === "shared") {
        const pack = await getManagedPack(source.documentName, gameRef);
        target = await pack.importDocument(source);
        if (!target?.uuid) throw new Error("O Foundry não retornou o documento criado no compêndio da Biblioteca.");
        originUuid = String(source.uuid);
      }
      const reference = documentBridge.reference(target);
      const uuid = String(reference?.uuid ?? target.uuid ?? "");
      if (!uuid) throw new Error("O documento não possui uma referência UUID estável.");
      completed.push({
        item,
        document: target,
        uuid,
        originUuid,
        resourceMode: ["base", "shared"].includes(metadata?.mode) ? metadata.mode : metadata?.mode === "copy" ? "base" : "reference",
        destinationPath: destination.destinationPath
      });
    } catch (error) {
      failures.push({ name: item.name, message: String(error?.message ?? error) });
    }
  }

  if (!completed.length) {
    throw new Error(failures.map(item => item.name + ": " + item.message).join(" ") || "Nenhum documento foi adicionado.");
  }
  if (typeof savePreferences !== "function") throw new Error("O salvamento das preferências da Biblioteca não está disponível.");

  await savePreferences(current => {
    let next = normalizeLibraryPreferences(current);
    for (const result of completed) {
      const ensured = ensureLibraryFolderPath(next, result.destinationPath, {
        createId: () => globalThis.foundry?.utils?.randomID?.(10) ?? "library-folder-" + Date.now()
      });
      next = ensured.preferences;
      next = makeShortcut(next, result.item, result.uuid, ensured.folderId, result.document, {
        originUuid: result.originUuid,
        resourceMode: result.resourceMode
      });
    }
    return next;
  });

  return Object.freeze({
    imported: completed.length,
    skipped: 0,
    failed: failures.length,
    mode: ["base", "shared"].includes(metadata?.mode) ? metadata.mode : metadata?.mode === "copy" ? "base" : "reference",
    failures: Object.freeze(failures),
    message: failures.length
      ? completed.length + (metadata?.mode === "shared" ? " modelo(s) compartilhado(s) criado(s)" : metadata?.mode === "reference" ? " referência(s) adicionada(s)" : " modelo(s) base criado(s)") + "; " + failures.length + " falha(s) precisam de revisão."
      : metadata?.mode === "shared" ? completed.length + " modelo(s) compartilhado(s) criado(s) na Biblioteca."
        : metadata?.mode === "reference" ? completed.length + " referência(s) adicionada(s) à Biblioteca."
          : completed.length + " Modelo(s) Base criado(s) na Biblioteca."
  });
}

/**
 * Registers the Foundry source and NEXUS Library destination through the shared
 * transfer registry. The UI only orchestrates source selection and confirmation.
 */
export function registerFoundryLibraryTransferAdapters({
  transferRegistry,
  gameRef = globalThis.game,
  documentBridge = gameRef?.nexus?.documents,
  getPreferences,
  savePreferences
} = {}) {
  if (!transferRegistry || typeof transferRegistry.registerSource !== "function" ||
      typeof transferRegistry.registerDestination !== "function") {
    throw new TypeError("O registro de transferências da Biblioteca é obrigatório.");
  }
  if (!gameRef || !documentBridge?.resolve || typeof savePreferences !== "function") {
    throw new TypeError("Os serviços Foundry e de preferências da Biblioteca são obrigatórios.");
  }
  const unregisterSource = transferRegistry.registerSource({
    id: SOURCE_ID,
    label: "Documentos do Foundry",
    read: (input, context) => readFoundrySource(input, { gameRef, documentBridge, context })
  });
  const unregisterDestination = transferRegistry.registerDestination({
    id: DESTINATION_ID,
    label: "Biblioteca NEXUS",
    supports: item => SUPPORTED_DOCUMENTS.has(item.type),
    preview: (items, { metadata }) => buildDestinationPreview(items, metadata),
    commit: (preview, items, { metadata }) => commitFoundryLibraryImport(preview, items, metadata, {
      gameRef, documentBridge, getPreferences, savePreferences
    })
  });
  return () => {
    unregisterDestination?.();
    unregisterSource?.();
  };
}

export const FOUNDRY_LIBRARY_TRANSFER_IDS = Object.freeze({
  source: SOURCE_ID,
  destination: DESTINATION_ID
});
