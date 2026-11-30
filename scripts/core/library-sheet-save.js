import { createLibraryDefinition } from "./library-models.js";
import { createNexusSharePackage, parseNexusSharePackage } from "./library-sharing.js";
import { updateNexusLibraryStore } from "./library-store.js";
import { assignLibraryEntryFolder, ensureLibraryDefaultFolders, getLibraryFolderIdByPath, normalizeLibraryPreferences } from "./library-preferences.js";

const clean = (value, limit = 160) => String(value ?? "").trim().slice(0, limit);
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);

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
  const saved = await updateNexusLibraryStore(user, store => {
    for (const item of normalized) {
      const collection = store.collections[item.collection];
      if (collection.some(entry => String(entry.id) === String(item.entry.id))) {
        throw new Error("Já existe um recurso com este identificador na Biblioteca.");
      }
      collection.push(item.entry);
    }
    return store;
  });
  const mirrorWarnings = [];
  for (const collection of new Set(normalized.map(item => item.collection))) {
    const legacyFlag = collection === "components" ? "libraryComponents" : "libraryGroups";
    try { await user.setFlag("nexus", legacyFlag, saved.collections[collection]); }
    catch (error) { mirrorWarnings.push("Compatibilidade antiga não atualizada: " + String(error?.message ?? error)); }
  }
  if (folderId && typeof savePreferences === "function") {
    await savePreferences(current => {
      let next = ensureLibraryDefaultFolders(current);
      for (const item of normalized) {
        next = assignLibraryEntryFolder(next, item.collection, item.entry.id, folderId);
      }
      return next;
    });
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
export async function promptSaveSheetResource(payload, {
  gameRef = globalThis.game,
  componentTypes,
  getPreferences,
  savePreferences
} = {}) {
  const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
  if (typeof DialogV2?.input !== "function" || typeof DialogV2?.confirm !== "function") {
    throw new Error("Os diálogos do Foundry não estão disponíveis para salvar na Biblioteca.");
  }
  const items = normalizeSheetPayload(payload, componentTypes);
  const preferences = ensureLibraryDefaultFolders(getPreferences?.() ?? gameRef?.user?.getFlag?.("nexus", "libraryPreferences"));
  const options = getLibraryFolderOptions(preferences);
  const defaultFolderId = getLibraryFolderIdByPath(preferences, ["Sistema", "Componentes"]);
  const defaultFolder = options.some(option => option.id === defaultFolderId) ? defaultFolderId : "";
  const initialName = items.length === 1 ? String(items[0].entry.label ?? items[0].entry.name ?? "") : "Seleção da ficha";
  const optionMarkup = options.map(option =>
    '<option value="' + escapeHtml(option.id) + '"' + (option.id === defaultFolder ? " selected" : "") + '>' +
    escapeHtml(option.label) + '</option>'
  ).join("");
  const selection = await DialogV2.input({
    window: { title: "Salvar na Biblioteca" },
    content:
      '<label class="nexus-library-dialog-field">Nome' +
      '<input type="text" name="name" maxlength="120" value="' + escapeHtml(initialName) + '"></label>' +
      '<label class="nexus-library-dialog-field">Pasta de destino' +
      '<select name="folderId">' + optionMarkup + '</select></label>',
    ok: { label: "Pré-visualizar" },
    rejectClose: false
  });
  if (!selection) return null;
  const targetName = clean(selection.name, 120) || initialName;
  const targetFolderId = clean(selection.folderId, 64);
  const folderLabel = options.find(option => option.id === targetFolderId)?.label ?? "Pasta padrão da Biblioteca";
  const summary = items.map(item =>
    '<li><strong>' + escapeHtml(item.entry.label ?? item.entry.name) + '</strong> — ' +
    (item.collection === "groups" ? "Grupo do Canvas" : "Componente reutilizável") + '</li>'
  ).join("");
  const accepted = await DialogV2.confirm({
    window: { title: "Confirmar salvamento" },
    content:
      '<p>O conteúdo será salvo como definição reutilizável. A instância atual da ficha não será alterada.</p>' +
      '<p><strong>Destino:</strong> ' + escapeHtml(folderLabel) + '</p>' +
      '<ul>' + summary + '</ul>',
    yes: { label: "Salvar na Biblioteca" },
    no: { label: "Cancelar" },
    rejectClose: false
  });
  if (!accepted) return null;
  const result = await saveSheetResourceToLibrary(payload, {
    user: gameRef?.user,
    componentTypes,
    folderId: targetFolderId,
    name: targetName,
    savePreferences
  });
  globalThis.ui?.notifications?.info?.(result.saved + " recurso(s) salvo(s) na Biblioteca.");
  for (const warning of result.warnings) globalThis.ui?.notifications?.warn?.(warning);
  return result;
}
