import { normalizeLibraryPreferences, updateLibraryPreferences } from "./library-preferences.js";

function cleanText(value, max = 80) {
  return String(value ?? "").trim().slice(0, max);
}

function stableHash(value) {
  let hash = 2166136261;
  for (const character of String(value)) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function stableFolderId(moduleId, path) {
  const slug = String(moduleId).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 20) || "module";
  return ("nexus-mod-" + slug + "-" + stableHash(String(moduleId) + "/" + path.join("/").toLocaleLowerCase("pt-BR"))).slice(0, 64);
}

/** Creates stable, user-owned module folders without replacing personal organization. */
export function createLibraryModuleFolderService({ getUser } = {}) {
  const ensure = async (path, moduleId, moduleLabel = moduleId) => {
    const parts = (Array.isArray(path) ? path : ["Módulos", moduleLabel])
      .map(value => cleanText(value)).filter(Boolean).slice(0, 8);
    if (!parts.length) return "";
    const user = getUser?.();
    if (!user) return "";
    let finalId = "";
    await updateLibraryPreferences(user, current => {
      const preferences = normalizeLibraryPreferences(current);
      let parentId = "";
      const currentPath = [];
      for (let index = 0; index < parts.length; index++) {
        const part = parts[index];
        currentPath.push(part);
        const stableId = index === 0 && part.toLocaleLowerCase("pt-BR") === "módulos"
          ? "nexus-modules-root"
          : stableFolderId(moduleId, currentPath);
        let folder = preferences.folders.find(item => item.id === stableId && item.parentId === parentId);
        if (!folder && index === 0) {
          folder = preferences.folders.find(item => item.parentId === parentId &&
            item.name.toLocaleLowerCase("pt-BR") === part.toLocaleLowerCase("pt-BR"));
        }
        if (!folder) {
          if (preferences.folders.length >= 250) throw new Error("A Biblioteca atingiu o limite de pastas.");
          folder = { id: stableId, name: part, collection: "", parentId };
          preferences.folders.push(folder);
        }
        parentId = folder.id;
      }
      finalId = parentId;
      return preferences;
    });
    return finalId;
  };
  return Object.freeze({ ensure });
}
