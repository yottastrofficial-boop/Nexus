import { createLibraryFolder, ensureLibraryDefaultFolders, getLibraryFolderIdByPath, normalizeLibraryPreferences } from "./library-preferences.js";

const MAX_PATH_DEPTH = 12;
const MAX_IMPORT_ITEMS = 2000;
const cleanSegment = value => String(value ?? "").replace(/[\\/\\u0000-\\u001f]/g, " ").replace(/\\s+/g, " ").trim().slice(0, 80);

const DOCUMENT_DESTINATIONS = Object.freeze({
  Actor: Object.freeze(["Campanha", "Atores"]),
  Item: Object.freeze(["Campanha", "Itens", "Itens"]),
  Scene: Object.freeze(["Campanha", "Cenas"]),
  JournalEntry: Object.freeze(["Campanha", "Registros", "Diários"]),
  Macro: Object.freeze(["Campanha", "Outros", "Macros"]),
  Playlist: Object.freeze(["Campanha", "Mídias", "Áudios", "Playlists"]),
  RollTable: Object.freeze(["Campanha", "Outros", "Tabelas de Rolagem"]),
  Cards: Object.freeze(["Campanha", "Outros", "Baralhos"])
});

const ACTOR_SUBTYPE_DESTINATIONS = Object.freeze({
  npc: "Non-Player Characters",
  "player-character": "Player Characters",
  character: "Player Characters"
});
const SOURCE_FOLDER_ALIASES = Object.freeze({
  npcs: "Non-Player Characters",
  pnjs: "Non-Player Characters",
  "non player characters": "Non-Player Characters",
  personagens: "Player Characters",
  characters: "Player Characters",
  "player characters": "Player Characters",
  scenes: "Cenas",
  journals: "Diários",
  "journal entries": "Diários"
});


function getFolderRecord(folderId, folders) {
  if (!folderId) return null;
  if (typeof folders?.get === "function") return folders.get(String(folderId)) ?? null;
  return (Array.isArray(folders) ? folders : []).find(folder => String(folder.id ?? folder._id) === String(folderId)) ?? null;
}

export function getFoundryFolderPath(folder, folders = []) {
  if (!folder) return [];
  const path = [];
  const visited = new Set();
  let current = folder;
  while (current && path.length < MAX_PATH_DEPTH) {
    const id = String(current.id ?? current._id ?? "");
    if (id && visited.has(id)) break;
    if (id) visited.add(id);
    const name = cleanSegment(current.name);
    if (name) path.unshift(name);
    const parentId = String(current.folder?.id ?? current.folder ?? current.parentId ?? "");
    current = parentId ? getFolderRecord(parentId, folders) : null;
  }
  return path;
}

export function classifyFoundryLibraryDocument(document) {
  const documentName = String(document?.documentName ?? document?.constructor?.metadata?.name ?? "").trim();
  if (documentName === "Item" && String(document?.type ?? "").toLocaleLowerCase() === "weapon") {
    throw new Error("Este subtipo de documento não está disponível para importação na Biblioteca NEXUS.");
  }
  const base = DOCUMENT_DESTINATIONS[documentName];
  if (!base) {
    return Object.freeze({
      documentName,
      category: "other",
      destinationPath: Object.freeze(["Campanha", "Outros"])
    });
  }
  let destinationPath = [...base];
  if (documentName === "Actor") {
    const subtype = String(document?.type ?? "").toLocaleLowerCase();
    const actorBranch = ACTOR_SUBTYPE_DESTINATIONS[subtype];
    if (actorBranch) destinationPath.push(actorBranch);
  } else if (documentName === "Item" && String(document?.type ?? "").toLocaleLowerCase() === "feature") {
    destinationPath = ["Campanha", "Itens", "Características"];
  }
  const category = ({
    Actor: "actors", Item: "items", Scene: "scenes", JournalEntry: "journals",
    Macro: "macros", Playlist: "playlists", RollTable: "tables", Cards: "cards"
  })[documentName] ?? "other";
  return Object.freeze({ documentName, category, destinationPath: Object.freeze(destinationPath) });
}

function getPathOverlap(left, right) {
  const max = Math.min(left.length, right.length);
  for (let count = max; count > 0; count--) {
    const a = left.slice(-count).map(value => value.toLocaleLowerCase("pt-BR"));
    const b = right.slice(0, count).map(value => value.toLocaleLowerCase("pt-BR"));
    if (a.every((value, index) => value === b[index])) return count;
  }
  return 0;
}

/**
 * Combines the NEXUS type taxonomy with the source folder hierarchy.
 * A matching boundary is collapsed so importing a source folder named "NPCs"
 * into the NPC destination does not create a redundant NPCs/NPCs branch.
 */
export function buildHybridLibraryDestinationPath(document, sourceFolderPath = []) {
  const classification = classifyFoundryLibraryDocument(document);
  const sourcePath = (Array.isArray(sourceFolderPath) ? sourceFolderPath : [])
    .map(cleanSegment).filter(Boolean).slice(-MAX_PATH_DEPTH)
    .map(segment => SOURCE_FOLDER_ALIASES[segment.toLocaleLowerCase("pt-BR")] ?? segment);
  if (sourcePath.length && sourcePath.at(-1).toLocaleLowerCase("pt-BR") === classification.destinationPath.at(-1).toLocaleLowerCase("pt-BR")) sourcePath.pop();
  const overlap = getPathOverlap(classification.destinationPath, sourcePath);
  const destinationPath = [...classification.destinationPath, ...sourcePath.slice(overlap)].slice(0, MAX_PATH_DEPTH);
  return Object.freeze({
    ...classification,
    sourceFolderPath: Object.freeze(sourcePath),
    destinationPath: Object.freeze(destinationPath)
  });
}

export function buildFoundryLibraryImportPreview({ documents = [], folders = [], mode = "copy" } = {}) {
  if (!Array.isArray(documents) || !documents.length) throw new Error("Selecione pelo menos um documento para importar.");
  if (documents.length > MAX_IMPORT_ITEMS) throw new Error("A importação excede o limite de 2.000 documentos por operação.");
  if (!["copy", "reference"].includes(mode)) throw new Error("Modo de importação inválido.");
  const folderCollection = Array.isArray(folders) ? folders : [];
  const items = documents.map((document, index) => {
    if (!document?.uuid || !document?.documentName) throw new Error("Documento sem UUID ou tipo válido na posição " + (index + 1) + ".");
    const sourceFolder = typeof document.folder === "object"
      ? document.folder
      : getFolderRecord(document.folder, folderCollection);
    const sourceFolderPath = Array.isArray(document.folderPath)
      ? document.folderPath.map(cleanSegment).filter(Boolean).slice(0, MAX_PATH_DEPTH)
      : getFoundryFolderPath(sourceFolder, folderCollection);
    const plan = buildHybridLibraryDestinationPath(document, sourceFolderPath);
    return Object.freeze({
      sourceUuid: String(document.uuid),
      sourceId: String(document.id ?? document._id ?? ""),
      name: String(document.name ?? "Sem nome").slice(0, 160),
      documentName: plan.documentName,
      category: plan.category,
      mode,
      sourceFolderPath: plan.sourceFolderPath,
      destinationPath: plan.destinationPath,
      destinationLabel: plan.destinationPath.join(" / ")
    });
  });
  const byPath = new Map();
  for (const item of items) {
    const key = item.destinationPath.map(part => part.toLocaleLowerCase("pt-BR")).join("/");
    byPath.set(key, (byPath.get(key) ?? 0) + 1);
  }
  return Object.freeze({
    mode,
    total: items.length,
    items: Object.freeze(items),
    destinations: Object.freeze([...byPath].map(([path, count]) => Object.freeze({ path, count })))
  });
}

/** Creates/reuses logical Library folders without changing any physical Foundry folder. */
export function ensureLibraryFolderPath(rawPreferences, path, { createId } = {}) {
  const preferences = ensureLibraryDefaultFolders(rawPreferences);
  const segments = (Array.isArray(path) ? path : String(path ?? "").split(/[\\/›>]/))
    .map(cleanSegment).filter(Boolean).slice(0, MAX_PATH_DEPTH);
  if (!segments.length) throw new Error("O destino da Biblioteca não possui um caminho válido.");
  let currentPath = [];
  let parentId = "";
  for (const segment of segments) {
    currentPath.push(segment);
    const existingId = getLibraryFolderIdByPath(preferences, currentPath);
    if (existingId) {
      parentId = existingId;
      continue;
    }
    const created = createLibraryFolder(preferences, {
      id: typeof createId === "function" ? createId() : undefined,
      name: segment,
      collection: "",
      parentId
    });
    preferences.folders = created.preferences.folders;
    parentId = created.folder.id;
  }
  return Object.freeze({ preferences, folderId: parentId, path: Object.freeze(segments) });
}
