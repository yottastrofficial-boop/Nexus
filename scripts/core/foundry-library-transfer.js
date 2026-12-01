import { createLibraryShortcut, normalizeLibraryPreferences } from "./library-preferences.js";
import { buildFoundryLibraryImportPreview, ensureLibraryFolderPath, getFoundryFolderPath } from "./library-import-planning.js";
import { importManagedLibraryCopy, rollbackManagedLibraryCopy } from "./library-managed-compendia.js";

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
  const mode = String(input?.mode ?? "reference");
  if (!["copy", "reference"].includes(mode)) throw new Error("Modo de importação inválido.");
  if (mode === "copy" && gameRef.user?.isGM !== true) {
    throw new Error("Somente o Mestre pode criar cópias gerenciadas nos compêndios do mundo.");
  }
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
    records = index.map(entry => ({
      ...entry,
      id: String(entry._id ?? entry.id ?? ""),
      uuid: String(entry.uuid ?? pack.getUuid?.(String(entry._id ?? entry.id ?? "")) ?? ""),
      documentName: pack.documentName,
      pack: sourceId
    }));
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
  const preview = buildFoundryLibraryImportPreview({ documents, mode: metadata?.mode ?? "copy" });
  return {
    mode: preview.mode,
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

function makeShortcut(current, item, uuid, folderId, document) {
  const reference = {
    providerId: "foundry-documents",
    id: uuid,
    uuid,
    documentName: document.documentName,
    documentType: String(document.type ?? ""),
    pack: String(document.pack ?? "")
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

async function commitFoundryLibraryImport(preview, items, metadata, {
  gameRef,
  documentBridge,
  savePreferences
}) {
  const mode = String(metadata?.mode ?? preview?.mode ?? "reference");
  if (!["copy", "reference"].includes(mode)) throw new Error("Modo de importação inválido.");
  if (mode === "copy" && gameRef.user?.isGM !== true) {
    throw new Error("Somente o Mestre pode criar cópias gerenciadas nos compêndios do mundo.");
  }
  const previewById = new Map((preview?.items ?? []).map(item => [String(item.id), item]));
  const completed = [];
  const failures = [];
  const copiedBySource = new Map();
  const createdCopies = [];

  for (const item of items) {
    let pack = null;
    try {
      const destination = previewById.get(String(item.sourceId ?? item.id));
      if (!destination) throw new Error("O destino deste documento não consta na prévia.");
      const source = await documentBridge.resolve({ uuid: String(item?.data?.uuid ?? item?.sourceId ?? item?.id ?? "") });
      if (!source || source.documentName !== item.data.documentName) throw new Error("O documento de origem mudou, não existe ou não está acessível.");
      let target = source;
      let targetUuid = String(source.uuid ?? "");
      let targetPack = String(source.pack ?? "");

      if (mode === "copy") {
        const cached = copiedBySource.get(String(source.uuid));
        if (cached) {
          target = cached.document;
          pack = cached.pack;
          targetUuid = String(target.uuid ?? pack.getUuid?.(target.id) ?? "");
          targetPack = String(pack.collection);
        } else {
          const copied = await importManagedLibraryCopy(source, { gameRef });
          target = copied.document;
          pack = copied.pack;
          targetUuid = String(target.uuid ?? pack.getUuid?.(target.id) ?? "");
          targetPack = String(pack.collection);
          copiedBySource.set(String(source.uuid), { document: target, pack });
          if (!copied.reused) createdCopies.push({ document: target, pack });
        }
      } else {
        const reference = documentBridge.reference(source);
        targetUuid = String(reference?.uuid ?? source.uuid ?? "");
      }
      if (!targetUuid) throw new Error("O documento de destino não possui UUID estável.");
      completed.push({
        item,
        document: target,
        uuid: targetUuid,
        pack: targetPack,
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

  try {
    await savePreferences(current => {
      let next = normalizeLibraryPreferences(current);
      for (const result of completed) {
        const ensured = ensureLibraryFolderPath(next, result.destinationPath, {
          createId: () => globalThis.foundry?.utils?.randomID?.(10) ?? "library-folder-" + Date.now()
        });
        next = ensured.preferences;
        next = makeShortcut(next, result.item, result.uuid, ensured.folderId, {
          documentName: result.document.documentName,
          type: result.document.type,
          pack: result.pack
        });
      }
      return next;
    });
  } catch (error) {
    const rollbackFailures = [];
    for (const copy of createdCopies.reverse()) {
      try { await rollbackManagedLibraryCopy(copy.document, copy.pack, { gameRef }); }
      catch (rollbackError) {
        rollbackFailures.push(String(rollbackError?.message ?? rollbackError));
      }
    }
    const base = "Não foi possível salvar a organização da Biblioteca; as cópias recém-criadas foram removidas quando possível. " +
      String(error?.message ?? error);
    if (rollbackFailures.length) {
      throw new Error(base + " Falha ao remover " + rollbackFailures.length + " cópia(s): " + rollbackFailures.join(" · "));
    }
    throw new Error(base);
  }

  return Object.freeze({
    imported: completed.length,
    skipped: 0,
    failed: failures.length,
    mode,
    failures: Object.freeze(failures),
    message: failures.length
      ? completed.length + (mode === "copy" ? " cópia(s)" : " referência(s)") + " adicionada(s); " + failures.length + " falha(s) precisam de revisão."
      : completed.length + (mode === "copy" ? " cópia(s) independente(s)" : " referência(s)") + " adicionada(s) à Biblioteca."
  });
}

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
