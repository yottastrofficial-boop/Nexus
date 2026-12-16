import { createLibraryDefinition } from "./library-models.js";
import { createNexusSharePackage, parseNexusSharePackage } from "./library-sharing.js";
import { updateNexusLibraryStore } from "./library-store.js";
import { assignLibraryEntryFolder, ensureLibraryDefaultFolders, getLibraryFolderIdByPath } from "./library-preferences.js";

const clean = (value, limit = 160) => String(value ?? "").trim().slice(0, limit);
function getComponentTypeList(componentTypes) {
  if (Array.isArray(componentTypes)) return componentTypes.map(String);
  if (componentTypes && typeof componentTypes === "object") return Object.keys(componentTypes);
  return [];
}

function normalizeSheetPayload(payload, componentTypes) {
  if (!payload || payload.format !== "NEXUS-SHEET-RESOURCE" || payload.version !== 1 ||
      !Array.isArray(payload.items) || !payload.items.length || payload.items.length > 50) {
    throw new Error("O conteúdo da ficha não possui um formato de transferência válido.");
  }
  const allowed = getComponentTypeList(componentTypes);
  if (!allowed.length) throw new Error("Não foi possível validar os componentes desta versão do NEXUS.");
  const normalized = [];
  for (const item of payload.items) {
    if (item?.kind === "component") {
      const parsed = parseNexusSharePackage(
        createNexusSharePackage("component", { name: item.name, type: item.type, settings: item.settings }, allowed),
        allowed
      );
      normalized.push({
        collection: "components",
        entry: createLibraryDefinition({
          id: globalThis.foundry?.utils?.randomID?.(10) ?? "component-" + Date.now(),
          version: 1,
          label: parsed.name,
          type: parsed.payload.type,
          settings: parsed.payload.settings,
          metadata: { createdAt: new Date().toISOString(), source: "sheet" }
        })
      });
    } else if (item?.kind === "group") {
      const parsed = parseNexusSharePackage(createNexusSharePackage("group", item, allowed), allowed);
      normalized.push({
        collection: "groups",
        entry: {
          id: "libgrp-" + (globalThis.foundry?.utils?.randomID?.(8) ?? Date.now()),
          kind: "group",
          createdAt: new Date().toISOString(),
          source: "sheet",
          name: parsed.name,
          groupSettings: parsed.payload.groupSettings,
          components: parsed.payload.components,
          groups: parsed.payload.groups
        }
      });
    } else {
      throw new Error("A ficha contém um tipo de recurso não compatível com a Biblioteca.");
    }
  }
  return normalized;
}

export function getLibraryFolderOptions(rawPreferences) {
  const preferences = ensureLibraryDefaultFolders(rawPreferences);
  const byParent = new Map();
  for (const folder of preferences.folders.filter(item => !item.collection)) {
    const parentId = folder.parentId || "";
    if (!byParent.has(parentId)) byParent.set(parentId, []);
    byParent.get(parentId).push(folder);
  }
  for (const children of byParent.values()) {
    children.sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }));
  }
  const options = [{ id: "", label: "Pasta padrão da Biblioteca" }];
  const walk = (parentId = "", prefix = [], depth = 0) => {
    if (depth > 12) return;
    for (const folder of byParent.get(parentId) ?? []) {
      const path = [...prefix, folder.name];
      options.push({ id: folder.id, label: path.join(" / ") });
      walk(folder.id, path, depth + 1);
    }
  };
  walk();
  return options;
}

/** Saves one or more sheet components/groups with a single canonical store write. */
export async function saveSheetResourceToLibrary(payload, {
  user,
  componentTypes,
  folderId = "",
  name = "",
  savePreferences
} = {}) {
  if (!user?.setFlag) throw new Error("Não foi possível identificar o usuário da Biblioteca.");
  const normalized = normalizeSheetPayload(payload, componentTypes);
  if (name && normalized.length === 1) {
    const target = normalized[0].entry;
    if (normalized[0].collection === "components") target.label = clean(name, 80) || target.label;
    else target.name = clean(name, 48) || target.name;
  }
  const mirrorWarnings = [];
  const mirrorCollections = [...new Set(normalized.map(item => item.collection))];
  const saved = await updateNexusLibraryStore(user, store => {
    for (const item of normalized) {
      const collection = store.collections[item.collection];
      if (collection.some(entry => String(entry.id) === String(item.entry.id))) {
        throw new Error("Já existe um recurso com este identificador na Biblioteca.");
      }
      collection.push(item.entry);
    }
    return store;
  }, {
    mirrorCollections,
    onMirrorError: (_collection, error) => {
      mirrorWarnings.push("Compatibilidade antiga não atualizada: " + String(error?.message ?? error));
    }
  });
  if (folderId && typeof savePreferences === "function") {
    try {
      await savePreferences(current => {
        let next = ensureLibraryDefaultFolders(current);
        for (const item of normalized) {
          next = assignLibraryEntryFolder(next, item.collection, item.entry.id, folderId);
        }
        return next;
      });
    } catch (error) {
      // The canonical resource is already committed. Folder assignment is
      // secondary metadata, so report a partial result instead of implying
      // that the resource save failed and inviting a duplicate retry.
      mirrorWarnings.push(
        "Recurso salvo, mas não foi possível confirmar sua atribuição à pasta: " +
        String(error?.message ?? error)
      );
    }
  }
  return Object.freeze({
    saved: normalized.length,
    items: Object.freeze(normalized.map(item => Object.freeze({
      collection: item.collection,
      id: item.entry.id,
      name: item.entry.label ?? item.entry.name
    }))),
    warnings: Object.freeze(mirrorWarnings)
  });
}

/** Presents a destination/name preview before committing a sheet-to-Library save. */
/** Opens the Library and presents the save workflow inside its own window. */
export async function promptSaveSheetResource(payload, { gameRef = globalThis.game, componentTypes, getPreferences } = {}) {
  const items = normalizeSheetPayload(payload, componentTypes);
  const preferences = ensureLibraryDefaultFolders(getPreferences?.() ?? gameRef?.user?.getFlag?.("nexus", "libraryPreferences"));
  const initialFolderId = getLibraryFolderIdByPath(preferences, ["Sistema", "Componentes"]);
  const initialName = items.length === 1 ? String(items[0].entry.label ?? items[0].entry.name ?? "") : "Seleção da ficha";
  const library = gameRef?.nexus?.library;
  if (typeof library?.open !== "function") throw new Error("A janela da Biblioteca não está disponível para salvar este recurso.");
  const application = await library.open();
  if (typeof application?.openOperation !== "function") throw new Error("A Biblioteca não oferece o fluxo visual de salvamento nesta versão.");
  const result = await application.openOperation({ type: "save", payload, componentTypes, initialFolderId, initialName });
  if (!result) return null;
  await application.render?.({ force: true });
  return result;
}
