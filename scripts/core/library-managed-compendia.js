const MANAGED_PACK_PREFIX = "nexus-library-";
const SOURCE_FLAG = "librarySourceUuid";
const DOCUMENT_PACK_SUFFIX = Object.freeze({
  Actor: "actors",
  Item: "items",
  Scene: "scenes",
  JournalEntry: "journal",
  Macro: "macros",
  Playlist: "playlists",
  RollTable: "tables",
  Cards: "cards"
});

const valuesOf = collection => {
  if (Array.isArray(collection)) return collection;
  if (typeof collection?.values === "function") return [...collection.values()];
  if (Array.isArray(collection?.contents)) return collection.contents;
  return [];
};

export const getManagedLibraryPackName = documentName => {
  const type = String(documentName ?? "");
  const suffix = DOCUMENT_PACK_SUFFIX[type] ??
    type.toLowerCase().replace(/[^a-z0-9-]/g, "-");
  return MANAGED_PACK_PREFIX + suffix;
};

export async function getManagedLibraryPack(documentName, {
  gameRef = globalThis.game,
  compendiumClass = globalThis.foundry?.documents?.collections?.CompendiumCollection ?? globalThis.CompendiumCollection
} = {}) {
  if (gameRef?.user?.isGM !== true) {
    throw new Error("A criação e gravação de cópias gerenciadas exige permissão de Mestre.");
  }
  const name = getManagedLibraryPackName(documentName);
  const collectionId = "world." + name;
  const existing = gameRef.packs?.get?.(collectionId);
  if (existing) {
    if (String(existing.documentName) !== String(documentName)) {
      throw new Error("O compêndio gerenciado existente tem tipo incompatível.");
    }
    return existing;
  }
  if (typeof compendiumClass?.createCompendium !== "function") {
    throw new Error("Esta instalação do Foundry não oferece a API pública para criar compêndios do mundo.");
  }
  const pack = await compendiumClass.createCompendium({
    name,
    label: "NEXUS · Biblioteca · " + String(documentName),
    type: String(documentName),
    package: "world",
    system: gameRef.system?.id ?? "nexus",
    ownership: {
      PLAYER: "NONE",
      TRUSTED: "NONE",
      ASSISTANT: "NONE",
      GAMEMASTER: "OWNER"
    }
  });
  if (!pack || String(pack.documentName) !== String(documentName)) {
    throw new Error("O Foundry não confirmou a criação do compêndio gerenciado.");
  }
  return pack;
}

export async function findManagedLibraryCopy(pack, sourceUuid) {
  if (!pack || typeof pack.getIndex !== "function") {
    throw new Error("O compêndio gerenciado não oferece índice para deduplicação segura.");
  }
  const index = await pack.getIndex({ fields: ["flags.nexus." + SOURCE_FLAG] });
  const entry = valuesOf(index).find(document =>
    String(document?.flags?.nexus?.[SOURCE_FLAG] ?? "") === String(sourceUuid)
  );
  if (!entry) return null;
  const id = String(entry._id ?? entry.id ?? "");
  if (!id || typeof pack.getDocument !== "function") {
    throw new Error("O índice encontrou uma cópia, mas não foi possível resolvê-la.");
  }
  const document = await pack.getDocument(id);
  if (!document) throw new Error("A cópia gerenciada registrada não está mais disponível.");
  return document;
}

/**
 * Copy a Foundry Document through Foundry's public CompendiumCollection APIs.
 * The original is never updated; the imported document receives a new ID.
 */
export async function importManagedLibraryCopy(source, {
  gameRef = globalThis.game,
  compendiumClass = globalThis.foundry?.documents?.collections?.CompendiumCollection ?? globalThis.CompendiumCollection,
  pack: suppliedPack = null
} = {}) {
  if (!source?.uuid || !source?.documentName) throw new TypeError("Documento Foundry de origem inválido.");
  if (gameRef?.user?.isGM !== true) throw new Error("Somente o Mestre pode criar cópias gerenciadas.");
  const pack = suppliedPack ?? await getManagedLibraryPack(source.documentName, { gameRef, compendiumClass });
  if (String(pack.documentName) !== String(source.documentName)) throw new Error("O tipo do compêndio não corresponde ao documento.");
  const existing = await findManagedLibraryCopy(pack, source.uuid);
  if (existing) return Object.freeze({ document: existing, pack, reused: true });

  const wasLocked = pack.locked === true;
  let imported = null;
  try {
    if (wasLocked) await pack.configure({ locked: false });
    imported = await pack.importDocument(source, {
      keepId: false,
      clearSource: true,
      clearFolder: true,
      clearOwnership: true,
      clearState: true
    });
    if (!imported) throw new Error("O Foundry não confirmou a gravação da cópia.");
    if (typeof imported.update !== "function") throw new Error("A cópia não permite registrar a origem para deduplicação.");
    await imported.update({ ["flags.nexus." + SOURCE_FLAG]: String(source.uuid) });
    const uuid = String(imported.uuid ?? pack.getUuid?.(imported.id) ?? "");
    if (!uuid || uuid === String(source.uuid)) throw new Error("A cópia não recebeu um UUID independente.");
    return Object.freeze({ document: imported, pack, reused: false });
  } catch (error) {
    if (imported) {
      try { await imported.delete(); } catch { /* Best-effort rollback. */ }
    }
    throw error;
  } finally {
    if (wasLocked) await pack.configure({ locked: true });
  }
}

/** Best-effort rollback for a copy created by a transfer whose Library save failed. */
export async function rollbackManagedLibraryCopy(document, pack, { gameRef = globalThis.game } = {}) {
  if (gameRef?.user?.isGM !== true) throw new Error("Somente o Mestre pode remover uma cópia gerenciada.");
  if (!document || !pack || typeof document.delete !== "function") {
    throw new TypeError("Documento e compêndio gerenciado são necessários para rollback.");
  }
  const wasLocked = pack.locked === true;
  try {
    if (wasLocked) await pack.configure({ locked: false });
    await document.delete();
  } finally {
    if (wasLocked) await pack.configure({ locked: true });
  }
}
