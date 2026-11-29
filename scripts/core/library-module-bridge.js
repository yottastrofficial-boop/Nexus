import { createLibraryFolder, normalizeLibraryPreferences } from "./library-preferences.js";

/**
 * Lets future NEXUS modules contribute typed resources to the shared Library.
 * Module folders are user-owned organization nodes; unregistering a provider
 * never deletes saved resources or folders.
 */
export function createLibraryModuleBridge({
  getPreferences,
  savePreferences,
  registerProvider
} = {}) {
  if (typeof getPreferences !== "function" || typeof savePreferences !== "function" ||
      typeof registerProvider !== "function") {
    throw new TypeError("O bridge de módulos precisa de getPreferences(), savePreferences() e registerProvider().");
  }
  const modules = new Map();
  const cardHandlers = new Map();

  const cleanId = value => {
    const id = String(value ?? "").trim().toLowerCase();
    if (!/^[a-z][a-z0-9._-]{1,63}$/.test(id)) throw new TypeError("ID de módulo inválido.");
    return id;
  };
  const cleanName = value => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  const slug = value => String(value ?? "").normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 28) || "module";
  const normalizePath = path => (Array.isArray(path) ? path : String(path ?? "").split(/[\\/›>]/))
    .map(cleanName).filter(Boolean).slice(0, 8);

  async function ensureFolders(moduleId, moduleName, requestedPaths = []) {
    const rootPath = ["Módulos", moduleName];
    const paths = [[], ...requestedPaths.map(normalizePath)].filter(path => path.length <= 8);
    const uniquePaths = [...new Map(paths.map(path => [path.join("\u0000"), path])).values()];
    let moduleRootId = "";
    const folderIds = new Map();
    const preferences = await savePreferences(current => {
      let next = normalizeLibraryPreferences(current);
      const ensure = (name, parentId, id) => {
        const byId = next.folders.find(folder => folder.id === id);
        if (byId) {
          if (byId.name !== name || String(byId.parentId ?? "") !== String(parentId ?? "")) {
            throw new Error("O identificador de pasta do módulo já está em uso: " + id);
          }
          return byId;
        }
        const existing = next.folders.find(folder => folder.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR") &&
          String(folder.parentId ?? "") === String(parentId ?? "") && !folder.collection);
        if (existing) return existing;
        const created = createLibraryFolder(next, { id, name, collection: "", parentId });
        next = created.preferences;
        return created.folder;
      };
      const modulesRoot = ensure("Módulos", "", "nexus-modules-root");
      const rootId = "nexus-module-" + slug(moduleId).slice(0, 38);
      const moduleRoot = ensure(moduleName, modulesRoot.id, rootId);
      moduleRootId = moduleRoot.id;
      folderIds.clear();
      folderIds.set("", moduleRoot.id);
      for (const path of uniquePaths) {
        let parentId = moduleRoot.id;
        let cumulative = [];
        for (const part of path) {
          cumulative.push(part);
          const pathSlug = cumulative.map(slug).join("-").slice(0, 24);
          const folderId = "nexus-mod-" + slug(moduleId).slice(0, 20) + "-" + pathSlug;
          const folder = ensure(part, parentId, folderId);
          parentId = folder.id;
          folderIds.set(cumulative.join("/").toLocaleLowerCase("pt-BR"), parentId);
        }
      }
      return next;
    });
    return { rootPath, rootId: moduleRootId, folderIds };
  }

  const registerCardHandler = ({ moduleId, cardType, validate = null, apply = null, importCard = null } = {}) => {
    const namespace = cleanId(moduleId);
    const type = String(cardType ?? "").trim().toLowerCase();
    if (!/^[a-z][a-z0-9._:-]{0,127}$/.test(type) ||
        (validate !== null && typeof validate !== "function") ||
        (apply !== null && typeof apply !== "function") ||
        (importCard !== null && typeof importCard !== "function")) {
      throw new TypeError("O manipulador de card precisa de módulo, tipo e callbacks válidos.");
    }
    if (!modules.has(namespace)) throw new Error("Registre o módulo antes de registrar seus tipos de card.");
    const key = namespace + ":" + type;
    if (cardHandlers.has(key)) throw new Error("Tipo de card já registrado: " + key);
    const handler = Object.freeze({ moduleId: namespace, cardType: type, validate, apply, importCard });
    cardHandlers.set(key, handler);
    return () => cardHandlers.get(key) === handler ? cardHandlers.delete(key) : false;
  };

  const registerModule = async ({ id, name, provider = null, folders = [], folderMap = {} } = {}) => {
    const moduleId = cleanId(id);
    const moduleName = cleanName(name);
    if (!moduleName) throw new TypeError("O módulo precisa de um nome.");
    if (modules.has(moduleId)) throw new Error("Módulo já registrado na Biblioteca: " + moduleId);
    const declaredPaths = [...folders.map(normalizePath), ...Object.values(folderMap).map(normalizePath)];
    const folderState = await ensureFolders(moduleId, moduleName, declaredPaths);
    const folderIdFor = path => {
      const parts = normalizePath(path);
      return folderState.folderIds.get(parts.join("/").toLocaleLowerCase("pt-BR")) ?? folderState.rootId;
    };
    const providerDisposers = [];
    const addProvider = sourceProvider => {
      if (!sourceProvider || typeof sourceProvider.list !== "function") throw new TypeError("O provedor do módulo precisa de list().");
      const defaultPath = normalizePath(sourceProvider.folderPath ?? "");
      const wrapped = {
        ...sourceProvider,
        list: async options => {
          const page = await sourceProvider.list(options);
          if (!page || !Array.isArray(page.items)) return page;
          return {
            ...page,
            items: page.items.map(resource => {
              const itemPath = resource.folderPath ?? folderMap[resource.category] ?? defaultPath;
              return {
                ...resource,
                moduleId,
                libraryFolderId: resource.libraryFolderId || folderIdFor(itemPath)
              };
            })
          };
        }
      };
      const dispose = registerProvider(wrapped);
      providerDisposers.push(dispose);
      return dispose;
    };
    if (provider) addProvider(provider);
    const record = Object.freeze({
      id: moduleId,
      name: moduleName,
      folderId: folderState.rootId,
      folderIdFor,
      registerProvider: addProvider,
      registerCardHandler: handler => registerCardHandler({ ...handler, moduleId }),
      getFolders: () => [...folderState.folderIds.entries()].map(([path, folderId]) => ({ path, folderId }))
    });
    modules.set(moduleId, { record, providerDisposers });
    return record;
  };

  const unregisterModule = id => {
    const moduleId = String(id ?? "").trim().toLowerCase();
    const entry = modules.get(moduleId);
    if (!entry) return false;
    for (const key of [...cardHandlers.keys()]) if (key.startsWith(moduleId + ":")) cardHandlers.delete(key);
    for (const dispose of entry.providerDisposers.reverse()) {
      try { dispose?.(); } catch { /* provider cleanup must not remove user content */ }
    }
    modules.delete(moduleId);
    return true;
  };

  return Object.freeze({
    registerModule,
    unregisterModule,
    registerCardHandler,
    getCardHandler: (moduleId, cardType) => cardHandlers.get(String(moduleId ?? "").trim().toLowerCase() + ":" + String(cardType ?? "").trim().toLowerCase()) ?? null,
    getModules: () => [...modules.values()].map(({ record }) => ({
      id: record.id, name: record.name, folderId: record.folderId
    }))
  });
}
