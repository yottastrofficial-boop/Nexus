import {
  createLibraryFolder,
  ensureLibraryDefaultFolders,
  normalizeLibraryPreferences
} from "./library-preferences.js";

const MODULE_ID_PATTERN = /^[a-z][a-z0-9._-]{1,47}$/i;
const CARD_TYPE_PATTERN = /^[a-z][a-z0-9._-]{1,47}$/i;
const MAX_FOLDER_DEPTH = 6;
const MAX_CARD_BYTES = 1024 * 1024;

const cleanText = (value, limit = 120) => String(value ?? "").trim().slice(0, limit);
const isPlainObject = value => Boolean(value && typeof value === "object" && !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null));

function cloneJson(value) {
  const encoded = JSON.stringify(value ?? {});
  if (typeof encoded !== "string" || encoded.length > MAX_CARD_BYTES) {
    throw new Error("O card excede o limite de dados permitido.");
  }
  const parsed = JSON.parse(encoded);
  const inspect = (node, depth = 0) => {
    if (depth > 20) throw new Error("Os dados do card excedem a profundidade permitida.");
    if (!node || typeof node !== "object") return;
    for (const key of Object.keys(node)) {
      if (["__proto__", "prototype", "constructor"].includes(key)) throw new Error("Os dados do card contêm uma chave proibida.");
      inspect(node[key], depth + 1);
    }
  };
  inspect(parsed);
  return parsed;
}

function normalizeFolderPath(path) {
  const parts = (Array.isArray(path) ? path : String(path ?? "").split(/[\/\\›>]/))
    .map(value => cleanText(value, 48)).filter(Boolean);
  if (parts.length > MAX_FOLDER_DEPTH) throw new Error("A estrutura de pastas do módulo é profunda demais.");
  if (parts.some(part => /[\u0000-\u001f]/.test(part))) throw new Error("Nome de pasta inválido.");
  return parts;
}

function folderId(moduleId, path) {
  const suffix = path.map(part => part.toLocaleLowerCase("pt-BR")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "folder").join("-");
  return ("nexus-module-" + moduleId.replace(/[^a-z0-9-]/gi, "-") + (suffix ? "-" + suffix : "")).slice(0, 64);
}

/**
 * Extensible module contract for the universal card-based Library.
 *
 * Module code is trusted executable code; card payloads remain inert JSON.
 * Providers and transfer adapters are registered through existing shared
 * registries, so modules do not create their own Library windows.
 */
export function createLibraryModuleRegistry({
  libraryRegistry,
  transferRegistry,
  getUser = () => globalThis.game?.user,
  getPreferences = () => getUser()?.getFlag?.("nexus", "libraryPreferences"),
  savePreferences,
  createId = () => globalThis.foundry?.utils?.randomID?.(16) ?? "card-" + Date.now().toString(36)
} = {}) {
  if (!libraryRegistry || typeof libraryRegistry.register !== "function") {
    throw new TypeError("O registro universal da Biblioteca é obrigatório.");
  }
  if (!transferRegistry || typeof transferRegistry.registerSource !== "function" ||
      typeof transferRegistry.registerDestination !== "function") {
    throw new TypeError("O registro de transferências da Biblioteca é obrigatório.");
  }
  if (typeof savePreferences !== "function") throw new TypeError("savePreferences() é obrigatório.");

  const modules = new Map();
  const cardTypes = new Map();

  const ensureFolders = async moduleId => {
    const module = modules.get(String(moduleId));
    if (!module) throw new Error("Módulo da Biblioteca não registrado.");
    let ids = {};
    await savePreferences(current => {
      let preferences = ensureLibraryDefaultFolders(current);
      const systemRoot = preferences.folders.find(folder => folder.id === "nexus-base-sistema");
      if (!systemRoot) throw new Error("A pasta raiz Sistema da Biblioteca não foi inicializada.");
      const paths = [[], ...module.folderPaths];
      for (const path of paths) {
        let parentId = systemRoot.id;
        const segments = [module.id, ...path];
        for (let index = 0; index < segments.length; index++) {
          const relativePath = segments.slice(1, index + 1);
          const id = folderId(module.id, relativePath);
          const name = index === 0 ? module.label : path[index - 1];
          let folder = preferences.folders.find(item => item.id === id);
          if (!folder) {
            const created = createLibraryFolder(preferences, {
              id, name, collection: "", parentId
            });
            preferences = created.preferences;
            folder = created.folder;
          }
          parentId = folder.id;
          ids[relativePath.join("/") || ""] = folder.id;
        }
      }
      return preferences;
    });
    module.folderIds = Object.freeze({ ...ids });
    return module.folderIds;
  };

  const registerModule = descriptor => {
    const id = cleanText(descriptor?.id, 48);
    const label = cleanText(descriptor?.label, 100);
    const version = cleanText(descriptor?.version ?? "1.0.0", 32);
    if (!MODULE_ID_PATTERN.test(id) || !label) throw new TypeError("Módulo precisa de id estável e nome.");
    if (modules.has(id)) throw new Error("Módulo da Biblioteca já registrado: " + id);
    if (!/^\d+\.\d+\.\d+(?:[-+][a-z0-9.-]+)?$/i.test(version)) throw new TypeError("Versão do módulo inválida.");

    const declaredFolderPaths = [...new Map((Array.isArray(descriptor.folders) ? descriptor.folders : [])
      .map(normalizeFolderPath).filter(path => path.length)
      .map(path => [path.join("/").toLocaleLowerCase("pt-BR"), path])).values()];
    const typeDescriptors = (Array.isArray(descriptor.cardTypes) ? descriptor.cardTypes : []).map(raw => {
      const typeId = cleanText(raw?.id, 48);
      const typeLabel = cleanText(raw?.label, 80);
      if (!CARD_TYPE_PATTERN.test(typeId) || !typeLabel) throw new TypeError("Tipo de card inválido no módulo " + id + ".");
      const fullId = id + "." + typeId;
      if (cardTypes.has(fullId)) throw new Error("Tipo de card já registrado: " + fullId);
      const path = normalizeFolderPath(raw.folderPath);
      return Object.freeze({
        id: fullId,
        moduleId: id,
        localId: typeId,
        label: typeLabel,
        version: Math.max(1, Number(raw.version) || 1),
        icon: cleanText(raw.icon, 64),
        folderPath: path,
        validate: typeof raw.validate === "function" ? raw.validate : null
      });
    });

    const folderPaths = [...new Map([...declaredFolderPaths, ...typeDescriptors.map(type => type.folderPath).filter(path => path.length)]
      .map(path => [path.join("/").toLocaleLowerCase("pt-BR"), path])).values()];
    const disposers = [];
    const module = {
      id, label, version, folderPaths, folderIds: Object.freeze({}),
      cardTypes: Object.freeze(typeDescriptors),
      providerId: "",
      disposers,
      ensureFolders: () => ensureFolders(id),
      getFolderId: path => module.folderIds[normalizeFolderPath(path).join("/")] ?? module.folderIds[""] ?? "",
      createCard: (typeId, rawData, options = {}) => {
        const fullTypeId = String(typeId).includes(".") ? String(typeId) : id + "." + String(typeId);
        const type = cardTypes.get(fullTypeId);
        if (!type || type.moduleId !== id) throw new Error("Tipo de card não registrado neste módulo.");
        const data = cloneJson(rawData);
        if (!isPlainObject(data)) throw new Error("O conteúdo do card precisa ser um objeto JSON.");
        if (type.validate) {
          const result = type.validate(data);
          if (result === false || result?.valid === false) {
            const errors = Array.isArray(result?.errors) ? result.errors.join(" ") : "";
            throw new Error(errors || "Os dados não passaram pela validação do tipo de card.");
          }
        }
        return Object.freeze({
          schemaVersion: 1,
          kind: "module-card",
          id: cleanText(options.id, 96) || String(createId()),
          moduleId: id,
          moduleVersion: version,
          cardTypeId: fullTypeId,
          cardTypeVersion: type.version,
          name: cleanText(options.name ?? type.label, 120) || type.label,
          data
        });
      },
      dispose: () => {
        if (modules.get(id) !== module) return false;
        for (const dispose of disposers.splice(0).reverse()) {
          try { dispose(); } catch {}
        }
        modules.delete(id);
        for (const type of typeDescriptors) cardTypes.delete(type.id);
        return true;
      }
    };

    try {
      if (descriptor.provider) {
        const providerId = id + ".library";
        module.providerId = providerId;
        disposers.push(libraryRegistry.register({ ...descriptor.provider, id: providerId, label: descriptor.provider.label ?? label }));
      }
      for (const adapter of Array.isArray(descriptor.sourceAdapters) ? descriptor.sourceAdapters : []) {
        const adapterId = id + "." + cleanText(adapter?.id, 48);
        disposers.push(transferRegistry.registerSource({ ...adapter, id: adapterId, label: adapter.label ?? label }));
      }
      for (const adapter of Array.isArray(descriptor.destinationAdapters) ? descriptor.destinationAdapters : []) {
        const adapterId = id + "." + cleanText(adapter?.id, 48);
        disposers.push(transferRegistry.registerDestination({ ...adapter, id: adapterId, label: adapter.label ?? label }));
      }
      modules.set(id, module);
      for (const type of typeDescriptors) cardTypes.set(type.id, type);
    } catch (error) {
      for (const dispose of disposers.reverse()) {
        try { dispose(); } catch {}
      }
      throw error;
    }

    if (globalThis.game?.ready === true && getUser()) {
      void ensureFolders(id).catch(error => globalThis.console?.warn?.("NEXUS | Não foi possível preparar as pastas do módulo " + id, error));
    }
    return Object.freeze({
      id,
      label,
      version,
      providerId: module.providerId,
      cardTypes: module.cardTypes,
      ensureFolders: module.ensureFolders,
      getFolderId: module.getFolderId,
      createCard: module.createCard,
      dispose: module.dispose
    });
  };

  return Object.freeze({
    registerModule,
    dispose: () => {
      const disposedModules = [];
      for (const module of [...modules.values()].reverse()) {
        if (module.dispose()) disposedModules.push(module.id);
      }
      return Object.freeze(disposedModules);
    },
    getModule: id => {
      const module = modules.get(String(id));
      return module ? Object.freeze({ id: module.id, label: module.label, version: module.version, providerId: module.providerId, cardTypes: module.cardTypes }) : null;
    },
    getModules: () => Object.freeze([...modules.values()].map(module => Object.freeze({
      id: module.id, label: module.label, version: module.version, providerId: module.providerId, cardTypes: module.cardTypes
    }))),
    getCardType: id => cardTypes.get(String(id)) ?? null,
    getCardTypes: () => Object.freeze([...cardTypes.values()]),
    ensureFolders: async () => {
      const result = {};
      for (const module of modules.values()) result[module.id] = await ensureFolders(module.id);
      return Object.freeze(result);
    }
  });
}
