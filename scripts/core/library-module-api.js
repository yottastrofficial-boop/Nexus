import {
  createLibraryFolder,
  ensureLibraryDefaultFolders,
  normalizeLibraryPreferences,
  updateLibraryPreferences
} from "./library-preferences.js";

const MODULE_ID_PATTERN = /^[a-z][a-z0-9-]{1,35}$/;
const cleanText = (value, limit = 80) => String(value ?? "").trim().slice(0, limit);

function normalizeModuleId(value) {
  const id = String(value ?? "").trim().toLowerCase();
  if (id.length > 36 || !MODULE_ID_PATTERN.test(id)) {
    throw new TypeError("O módulo precisa de um ID estável em formato kebab-case (2–36 caracteres).");
  }
  return id;
}

function namespacedAdapterId(moduleId, adapter) {
  const adapterId = cleanText(adapter?.id, 12).toLowerCase();
  if (!/^[a-z][a-z0-9._-]{1,11}$/i.test(adapterId)) {
    throw new TypeError("Cada adaptador do módulo precisa de um ID curto e estável (2–12 caracteres).");
  }
  return "module." + moduleId + "." + adapterId;
}

function normalizeFolderPath(value) {
  const parts = (Array.isArray(value) ? value : String(value ?? "").split(/[\\/›>]/))
    .map(part => cleanText(part, 64))
    .filter(Boolean);
  if (parts.length > 5 || parts.some(part => part === "." || part === "..")) {
    throw new Error("O caminho de pasta do módulo é inválido.");
  }
  return parts;
}

function folderIdForPath(moduleId, path) {
  const value = path.join("/").toLocaleLowerCase("pt-BR");
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = (hash >>> 0).toString(36);
  return ("nexus-module-" + moduleId + "-" + suffix).slice(0, 64);
}

/**
 * Shared registration contract for optional NEXUS modules.
 *
 * A module contributes one provider to the universal Library, a stable module
 * folder, optional subfolders and optional trusted transfer adapters. The
 * Library remains the owner of navigation, persistence and presentation.
 */
export function createLibraryModuleApi({ library, getUser } = {}) {
  if (!library || typeof library.registerProvider !== "function" || typeof getUser !== "function") {
    throw new TypeError("A API de módulos precisa da Biblioteca e de getUser().");
  }
  const registrations = new Map();

  const ensureModuleFolders = async (moduleId, moduleName, relativePaths = []) => {
    const user = getUser();
    if (!user) throw new Error("A Biblioteca precisa estar pronta e possuir um usuário ativo para registrar pastas de módulo.");
    const paths = [...new Map([[], ...relativePaths.map(normalizeFolderPath)]
      .map(parts => [parts.join("/").toLocaleLowerCase("pt-BR"), parts])).values()];
    const preferences = await updateLibraryPreferences(user, current => {
      let next = ensureLibraryDefaultFolders(current);
      const findChild = (parentId, name) => next.folders.find(folder =>
        folder.parentId === parentId && folder.collection === "" &&
        folder.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR")
      );
      const ensureChild = (parentId, name, id) => {
        const existing = findChild(parentId, name);
        if (existing) return existing.id;
        const result = createLibraryFolder(next, { id, name, collection: "", parentId });
        next = result.preferences;
        return result.folder.id;
      };
      const systemId = next.folders.find(folder => folder.id === "nexus-base-sistema")?.id;
      if (!systemId) throw new Error("A pasta base Sistema da Biblioteca não está disponível.");
      const modulesId = ensureChild(systemId, "Módulos", "nexus-module-root");
      const moduleFolderId = ensureChild(modulesId, moduleName, "nexus-module-" + moduleId);
      const folderIds = new Map([["", moduleFolderId]]);
      for (const parts of paths) {
        let parentId = moduleFolderId;
        for (let index = 0; index < parts.length; index++) {
          const path = parts.slice(0, index + 1);
          const key = path.join("/");
          const id = folderIdForPath(moduleId, path);
          parentId = ensureChild(parentId, parts[index], id);
          folderIds.set(key.toLocaleLowerCase("pt-BR"), parentId);
        }
      }
      return next;
    });
    const normalized = normalizeLibraryPreferences(preferences);
    const systemFolder = normalized.folders.find(folder => folder.id === "nexus-base-sistema");
    const modulesFolder = normalized.folders.find(folder =>
      folder.parentId === systemFolder?.id && folder.collection === "" &&
      folder.name.toLocaleLowerCase("pt-BR") === "módulos"
    );
    const moduleFolder = normalized.folders.find(folder =>
      folder.parentId === modulesFolder?.id && folder.collection === "" &&
      folder.name.toLocaleLowerCase("pt-BR") === moduleName.toLocaleLowerCase("pt-BR")
    );
    const folderIds = new Map([["", moduleFolder?.id ?? ""]]);
    for (const parts of paths) {
      let parentId = moduleFolder?.id ?? "";
      for (let index = 0; index < parts.length; index++) {
        const folder = normalized.folders.find(item =>
          item.parentId === parentId && item.collection === "" &&
          item.name.toLocaleLowerCase("pt-BR") === parts[index].toLocaleLowerCase("pt-BR")
        );
        if (!folder) break;
        parentId = folder.id;
        folderIds.set(parts.slice(0, index + 1).join("/").toLocaleLowerCase("pt-BR"), folder.id);
      }
    }
    return { modulesFolderId: modulesFolder?.id ?? "", moduleFolderId: moduleFolder?.id ?? "", folderIds };
  };

  const register = async descriptor => {
    const moduleId = normalizeModuleId(descriptor?.id);
    const moduleName = cleanText(descriptor?.name, 80);
    const provider = descriptor?.provider;
    if (!moduleName || !provider || typeof provider.list !== "function") {
      throw new TypeError("O módulo precisa de id, name e provider.list().");
    }
    if (registrations.has(moduleId)) throw new Error("Este módulo já foi registrado na Biblioteca: " + moduleId);
    if (library.getProviders?.().some(provider => provider.id === "module-" + moduleId)) {
      throw new Error("Já existe um provedor com este ID na Biblioteca: module-" + moduleId);
    }
    const providerId = "module-" + moduleId;
    const folderPaths = Array.isArray(descriptor.folderPaths) ? descriptor.folderPaths.map(normalizeFolderPath) : [];
    const folders = await ensureModuleFolders(moduleId, moduleName, folderPaths);
    const folderMap = new Map(folders.folderIds);
    const registrationContext = Object.freeze({ moduleId, moduleName, version: cleanText(descriptor.version, 32) || "1" });
    const providerRegistration = library.registerProvider({
      ...provider,
      id: providerId,
      label: moduleName,
      origin: "module",
      list: async options => {
        const page = await provider.list({ ...options, module: registrationContext });
        const rawItems = Array.isArray(page) ? page : page?.items;
        if (!Array.isArray(rawItems)) return page;
        const dynamicPaths = [...new Map(rawItems.map(item => {
          const parts = normalizeFolderPath(item?.folderPath ?? item?.moduleFolderPath ?? "");
          return [parts.join("/").toLocaleLowerCase("pt-BR"), parts];
        })).values()];
        if (dynamicPaths.some(parts => parts.length && !folderMap.has(parts.join("/").toLocaleLowerCase("pt-BR")))) {
          const updated = await ensureModuleFolders(moduleId, moduleName, [...folderPaths, ...dynamicPaths]);
          for (const [key, value] of updated.folderIds) folderMap.set(key, value);
        }
        const items = rawItems.map(item => {
          const parts = normalizeFolderPath(item?.folderPath ?? item?.moduleFolderPath ?? "");
          const key = parts.join("/").toLocaleLowerCase("pt-BR");
          const { folderPath, moduleFolderPath, ...resource } = item ?? {};
          return {
            ...resource,
            origin: "module",
            libraryFolderId: resource.libraryFolderId || folderMap.get(key) || folders.moduleFolderId
          };
        });
        return Array.isArray(page) ? items : { ...page, items };
      },
      ...(typeof provider.resolve === "function" ? {
        resolve: (reference, resource) => provider.resolve(reference, resource, registrationContext)
      } : {}),
      ...(typeof provider.getActions === "function" ? {
        getActions: (reference, resource) => provider.getActions(reference, resource, registrationContext)
      } : {}),
      ...(typeof provider.executeAction === "function" ? {
        executeAction: (actionId, reference, resource, params) =>
          provider.executeAction(actionId, reference, resource, params, registrationContext)
      } : {})
    });
    const removers = [typeof providerRegistration === "function" ? providerRegistration : null].filter(Boolean);
    try {
      for (const adapter of Array.isArray(descriptor.sourceAdapters) ? descriptor.sourceAdapters : []) {
        const id = namespacedAdapterId(moduleId, adapter);
        const unregister = library.registerSourceAdapter?.({
          ...adapter,
          id,
          label: moduleName + " · " + cleanText(adapter?.label, 80),
          read: (input, context) => adapter.read(input, { ...context, module: registrationContext })
        });
        if (typeof unregister === "function") removers.push(unregister);
      }
      for (const adapter of Array.isArray(descriptor.destinationAdapters) ? descriptor.destinationAdapters : []) {
        const id = namespacedAdapterId(moduleId, adapter);
        const unregister = library.registerDestinationAdapter?.({
          ...adapter,
          id,
          label: moduleName + " · " + cleanText(adapter?.label, 80),
          supports: (item, context) => adapter.supports(item, { ...context, module: registrationContext }),
          preview: (items, context) => adapter.preview(items, { ...context, module: registrationContext }),
          commit: (preview, items, context) => adapter.commit(preview, items, { ...context, module: registrationContext })
        });
        if (typeof unregister === "function") removers.push(unregister);
      }
    } catch (error) {
      for (const remove of removers.reverse()) {
        try { remove(); } catch {}
      }
      throw error;
    }
    const registration = Object.freeze({
      id: moduleId,
      providerId,
      name: moduleName,
      version: registrationContext.version,
      folderId: folders.moduleFolderId,
      getFolderId: path => folderMap.get(normalizeFolderPath(path).join("/").toLocaleLowerCase("pt-BR")) || folders.moduleFolderId,
      unregister: () => {
        if (registrations.get(moduleId) !== registration) return false;
        registrations.delete(moduleId);
        for (const remove of [...removers].reverse()) {
          try { remove(); } catch {}
        }
        return true;
      }
    });
    registrations.set(moduleId, registration);
    return registration;
  };

  return Object.freeze({
    register,
    getRegistered: () => [...registrations.values()].map(({ id, providerId, name, version, folderId }) =>
      ({ id, providerId, name, version, folderId }))
  });
}
