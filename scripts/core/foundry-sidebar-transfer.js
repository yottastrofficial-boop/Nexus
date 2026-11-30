const LIBRARY_RESOURCE_MIME = "application/x-nexus-library-resource";
const MAX_DRAG_BYTES = 1024 * 1024;
const MAX_DRAG_ITEMS = 20;

// A native directory accepts only the Foundry document family it represents.
// Media and NEXUS-specific cards intentionally do not masquerade as Actors/Items.
export const FOUNDRY_SIDEBAR_DIRECTORIES = Object.freeze({
  actors: Object.freeze({ documentName: "Actor", collection: "actors", label: "Atores" }),
  items: Object.freeze({ documentName: "Item", collection: "items", label: "Itens" }),
  scenes: Object.freeze({ documentName: "Scene", collection: "scenes", label: "Cenas" }),
  journal: Object.freeze({ documentName: "JournalEntry", collection: "journal", label: "Diários" }),
  macros: Object.freeze({ documentName: "Macro", collection: "macros", label: "Macros" }),
  playlists: Object.freeze({ documentName: "Playlist", collection: "playlists", label: "Playlists" }),
  tables: Object.freeze({ documentName: "RollTable", collection: "tables", label: "Tabelas" }),
  cards: Object.freeze({ documentName: "Cards", collection: "cards", label: "Cartas" })
});

const DIRECTORY_BY_DOCUMENT = Object.freeze(Object.fromEntries(
  Object.entries(FOUNDRY_SIDEBAR_DIRECTORIES).map(([tab, definition]) => [definition.documentName, tab])
));

function normalizeDraggedResource(resource) {
  if (!resource || typeof resource !== "object" || resource.providerId !== "foundry-documents") {
    throw new Error("Este destino aceita documentos nativos do Foundry, não mídia ou cards de outro provedor.");
  }
  const reference = resource.reference && typeof resource.reference === "object" ? resource.reference : {};
  const documentName = String(reference.documentName ?? resource.documentName ?? "").trim();
  if (!DIRECTORY_BY_DOCUMENT[documentName]) {
    throw new Error("O tipo de documento recebido não possui uma pasta nativa compatível no Foundry: " + (documentName || "desconhecido") + ".");
  }
  const rawUuid = reference.uuid ?? resource.uuid ?? reference.id ?? "";
  const uuid = String(rawUuid).trim();
  if (!uuid || uuid.length > 512 || (!uuid.startsWith(documentName + ".") && !uuid.startsWith("Compendium."))) {
    throw new Error("A referência UUID do documento é inválida.");
  }
  return Object.freeze({
    uuid,
    documentName,
    name: String(resource.name ?? "Documento").replace(/[\\u0000-\\u001f\\u007f]/g, " ").slice(0, 160)
  });
}

/** Parses the Library's typed resource payload without resolving or mutating documents. */
export function parseFoundryLibraryDrag(raw) {
  if (typeof raw !== "string" || !raw || raw.length > MAX_DRAG_BYTES) {
    throw new Error("O conteúdo arrastado está vazio ou excede o limite permitido.");
  }
  let payload;
  try { payload = JSON.parse(raw); }
  catch { throw new Error("O conteúdo arrastado não é um pacote NEXUS válido."); }

  const resources = Array.isArray(payload?.resources) ? payload.resources : [payload];
  if (!resources.length || resources.length > MAX_DRAG_ITEMS) {
    throw new Error("Arraste de um a vinte documentos por vez.");
  }
  return Object.freeze(resources.map(normalizeDraggedResource));
}

/** Compatibility wrapper retained for callers/tests from the scene-only draft. */
export function parseFoundrySceneLibraryDrag(raw) {
  const entries = parseFoundryLibraryDrag(raw);
  if (entries.length !== 1) throw new Error("Arraste uma cena por vez para a aba Cenas do Foundry.");
  if (entries[0].documentName !== "Scene") {
    throw new Error("Este destino aceita cenas. O tipo recebido foi: " + entries[0].documentName + ".");
  }
  return entries[0];
}

export function getFoundrySidebarDirectory(tabId) {
  return FOUNDRY_SIDEBAR_DIRECTORIES[String(tabId ?? "")] ?? null;
}

export function assertFoundrySidebarCompatibility(entries, tabId) {
  const directory = getFoundrySidebarDirectory(tabId);
  if (!directory) throw new Error("Esta aba não possui um adaptador de importação NEXUS.");
  if (!Array.isArray(entries) || !entries.length) throw new Error("Nenhum documento válido foi recebido.");
  const incompatible = entries.find(entry => entry.documentName !== directory.documentName);
  if (incompatible) {
    throw new Error("A aba " + directory.label + " aceita " + directory.documentName +
      ", mas o recurso recebido é " + incompatible.documentName + ". Nenhum documento foi importado.");
  }
  return directory;
}

export async function importFoundryDocumentToWorld({ uuid, documentName, gameRef, documentBridge }) {
  if (!gameRef || !documentBridge?.resolve) {
    throw new Error("O serviço de documentos do Foundry não está disponível.");
  }
  const expectedTab = DIRECTORY_BY_DOCUMENT[String(documentName ?? "")];
  const directory = expectedTab ? FOUNDRY_SIDEBAR_DIRECTORIES[expectedTab] : null;
  if (!directory) throw new Error("Tipo de documento sem destino nativo compatível.");

  const source = await documentBridge.resolve({ uuid });
  if (source?.documentName !== directory.documentName) {
    throw new Error("O UUID não aponta para um documento do tipo " + directory.documentName + ".");
  }
  const collection = gameRef[directory.collection];
  if (!collection) throw new Error("A coleção nativa de " + directory.label + " não está disponível.");

  if (source.pack) {
    const pack = gameRef.packs?.get?.(String(source.pack));
    if (!pack || pack.documentName !== directory.documentName || typeof collection.importFromCompendium !== "function") {
      throw new Error("O compêndio de origem não está disponível para importar este tipo de documento.");
    }
    const imported = await collection.importFromCompendium(pack, source.id);
    if (!imported) throw new Error("O Foundry não concluiu a importação do documento.");
    return imported;
  }

  const DocumentClass = collection.documentClass ?? source.constructor;
  if (typeof DocumentClass?.create !== "function" || typeof source.toObject !== "function") {
    throw new Error("A API de criação de " + directory.label + " não está disponível.");
  }
  const data = source.toObject();
  delete data._id;
  delete data._stats;
  data.folder = null;
  const imported = await DocumentClass.create(data, { renderSheet: false });
  if (!imported) throw new Error("O Foundry não concluiu a cópia do documento.");
  return imported;
}

/** Compatibility wrapper retained for callers/tests from the scene-only draft. */
export async function importFoundrySceneToWorld({ uuid, gameRef, documentBridge }) {
  return importFoundryDocumentToWorld({ uuid, documentName: "Scene", gameRef, documentBridge });
}

/**
 * Installs delegated drop targets on native Foundry directories and navigation tabs.
 * A drag is accepted only when every resource matches the destination document type.
 */
export function installFoundrySidebarTransfer({
  documentRef = globalThis.document,
  gameRef = globalThis.game,
  documentBridge = gameRef?.nexus?.documents
} = {}) {
  if (!documentRef || typeof documentRef.addEventListener !== "function") {
    throw new TypeError("O documento do Foundry é obrigatório para instalar o destino de arrasto.");
  }
  let activeTarget = null;
  const getTarget = target => {
    if (typeof target?.closest !== "function") return null;
    for (const tabId of Object.keys(FOUNDRY_SIDEBAR_DIRECTORIES)) {
      const match = target.closest(
        "#" + tabId + ", #sidebar-tabs [data-tab='" + tabId + "'], #sidebar [data-tab='" + tabId + "']"
      );
      if (match) return { element: match, tabId };
    }
    return null;
  };
  const clearTarget = () => {
    activeTarget?.classList?.remove("nexus-library-import-drop-target");
    activeTarget = null;
  };

  const onDragOver = event => {
    if (!Array.from(event.dataTransfer?.types ?? []).includes(LIBRARY_RESOURCE_MIME)) return;
    const target = getTarget(event.target);
    if (!target) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    if (activeTarget && activeTarget !== target.element) activeTarget.classList?.remove("nexus-library-import-drop-target");
    activeTarget = target.element;
    target.element.classList?.add("nexus-library-import-drop-target");
  };

  const onDragLeave = event => {
    if (!activeTarget || activeTarget.contains?.(event.relatedTarget)) return;
    clearTarget();
  };

  const onDrop = async event => {
    if (!Array.from(event.dataTransfer?.types ?? []).includes(LIBRARY_RESOURCE_MIME)) return;
    const target = getTarget(event.target);
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    clearTarget();
    try {
      const raw = event.dataTransfer?.getData?.(LIBRARY_RESOURCE_MIME) ?? "";
      const entries = parseFoundryLibraryDrag(raw);
      const directory = assertFoundrySidebarCompatibility(entries, target.tabId);
      const imported = [];
      const failures = [];
      for (const entry of entries) {
        try {
          imported.push(await importFoundryDocumentToWorld({
            uuid: entry.uuid,
            documentName: entry.documentName,
            gameRef,
            documentBridge
          }));
        } catch (error) {
          failures.push(String(error?.message ?? error));
        }
      }
      gameRef?.[directory.collection]?.render?.();
      if (imported.length && !failures.length) {
        globalThis.ui?.notifications?.info?.(
          imported.length === 1
            ? directory.documentName + " importado para " + directory.label + ": " + String(imported[0].name ?? entries[0].name) + "."
            : imported.length + " documentos importados para " + directory.label + "."
        );
      } else if (imported.length) {
        globalThis.ui?.notifications?.warn?.(
          imported.length + " de " + entries.length + " documentos foram importados. Falhas: " + failures.join(" ")
        );
      } else {
        throw new Error(failures.join(" ") || "O Foundry não concluiu a importação.");
      }
    } catch (error) {
      globalThis.ui?.notifications?.warn?.("Não foi possível importar para a sidebar: " + String(error?.message ?? error));
    }
  };

  documentRef.addEventListener("dragover", onDragOver, true);
  documentRef.addEventListener("dragleave", onDragLeave, true);
  documentRef.addEventListener("drop", onDrop, true);
  return () => {
    documentRef.removeEventListener("dragover", onDragOver, true);
    documentRef.removeEventListener("dragleave", onDragLeave, true);
    documentRef.removeEventListener("drop", onDrop, true);
    clearTarget();
  };
}
