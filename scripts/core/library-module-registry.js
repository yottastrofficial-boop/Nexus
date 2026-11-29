const MODULE_ID = /^[a-z][a-z0-9._-]{1,63}$/i;
const CARD_TYPE_ID = /^[a-z][a-z0-9._-]{1,63}$/i;
const MAX_CARD_BYTES = 256 * 1024;
const MAX_DEPTH = 16;

const cleanText = (value, max = 120) => String(value ?? "").trim().slice(0, max);

function cloneJson(value, depth = 0, budget = { bytes: 0 }) {
  if (depth > MAX_DEPTH) throw new Error("O card excede a profundidade permitida.");
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("O card contém um número inválido.");
    return value;
  }
  if (typeof value === "string") {
    budget.bytes += value.length;
    if (budget.bytes > MAX_CARD_BYTES) throw new Error("O card excede o tamanho permitido.");
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > 5000) throw new Error("O card contém uma lista muito grande.");
    return value.map(item => cloneJson(item, depth + 1, budget));
  }
  if (!value || typeof value !== "object" || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    throw new Error("Cards aceitam somente dados JSON simples; funções e objetos executáveis são proibidos.");
  }
  const result = {};
  for (const [key, child] of Object.entries(value)) {
    if (["__proto__", "prototype", "constructor"].includes(key)) throw new Error("O card contém uma chave proibida.");
    budget.bytes += key.length;
    if (budget.bytes > MAX_CARD_BYTES) throw new Error("O card excede o tamanho permitido.");
    result[key] = cloneJson(child, depth + 1, budget);
  }
  return result;
}

function makeCardType(moduleId, raw) {
  const id = cleanText(raw?.id, 64);
  if (!CARD_TYPE_ID.test(id) || typeof raw?.validate !== "function") {
    throw new TypeError("Um tipo de card precisa de ID válido e validate(data).");
  }
  return Object.freeze({
    id: moduleId + ":" + id, moduleId, localId: id,
    label: cleanText(raw.label, 80) || id,
    version: Math.max(1, Math.floor(Number(raw.version) || 1)),
    icon: cleanText(raw.icon, 80),
    validate: raw.validate,
    serialize: typeof raw.serialize === "function" ? raw.serialize : value => value,
    deserialize: typeof raw.deserialize === "function" ? raw.deserialize : value => value
  });
}

function assertValid(descriptor, data) {
  const result = descriptor.validate(data);
  if (result === false || result?.valid === false) {
    throw new Error(Array.isArray(result?.errors) ? result.errors.join(" ") : "Os dados não são válidos para este tipo de card.");
  }
}

/** Shared extension contract for future NEXUS modules; imported card data remains inert JSON. */
export function createLibraryModuleRegistry({
  registerProvider = () => () => {},
  registerSourceAdapter = () => () => {},
  registerDestinationAdapter = () => () => {},
  ensureFolderPath = async () => ""
} = {}) {
  const modules = new Map();
  const cardTypes = new Map();

  const registerModule = descriptor => {
    const id = cleanText(descriptor?.id, 64);
    if (!MODULE_ID.test(id)) throw new TypeError("Um módulo da Biblioteca precisa de ID estável.");
    if (modules.has(id)) throw new Error("Módulo da Biblioteca já registrado: " + id);
    const label = cleanText(descriptor?.label, 80) || id;
    const folderPath = (Array.isArray(descriptor?.folderPath) ? descriptor.folderPath : ["Módulos", label])
      .map(value => cleanText(value, 80)).filter(Boolean).slice(0, 8);
    const record = { id, label, version: cleanText(descriptor?.version, 32), folderPath, cardTypeIds: [], disposers: [], providerId: "", exportCard: typeof descriptor?.exportCard === "function" ? descriptor.exportCard : null };
    modules.set(id, record);
    try {
      if (descriptor?.provider) {
        const source = descriptor.provider;
        if (typeof source.list !== "function") throw new TypeError("O provedor do módulo precisa de list().");
        const providerId = cleanText(source.id, 64) || id;
        record.providerId = providerId;
        record.disposers.push(registerProvider({
          ...source, id: providerId, label: source.label || label, origin: source.origin || "module",
          list: async options => {
            const page = await source.list(options);
            const folderId = await ensureFolderPath(folderPath, id, label);
            const items = Array.isArray(page) ? page : page?.items;
            if (!Array.isArray(items)) return page;
            const decorated = items.map(item => ({ ...item, libraryFolderId: item?.libraryFolderId || folderId }));
            return Array.isArray(page) ? decorated : { ...page, items: decorated };
          }
        }));
      }
      for (const rawType of Array.isArray(descriptor?.cardTypes) ? descriptor.cardTypes : []) {
        const type = makeCardType(id, rawType);
        if (cardTypes.has(type.id)) throw new Error("Tipo de card já registrado: " + type.id);
        cardTypes.set(type.id, type);
        record.cardTypeIds.push(type.id);
      }
      for (const adapter of Array.isArray(descriptor?.sources) ? descriptor.sources : []) {
        record.disposers.push(registerSourceAdapter({ ...adapter, id: id + "." + adapter.id }));
      }
      for (const adapter of Array.isArray(descriptor?.destinations) ? descriptor.destinations : []) {
        record.disposers.push(registerDestinationAdapter({ ...adapter, id: id + "." + adapter.id }));
      }
      record.folderReady = Promise.resolve(ensureFolderPath(folderPath, id, label));
    } catch (error) {
      for (const dispose of record.disposers.reverse()) { try { dispose?.(); } catch {} }
      for (const typeId of record.cardTypeIds) cardTypes.delete(typeId);
      modules.delete(id);
      throw error;
    }
    return () => {
      if (modules.get(id) !== record) return false;
      for (const dispose of record.disposers.reverse()) { try { dispose?.(); } catch {} }
      for (const typeId of record.cardTypeIds) cardTypes.delete(typeId);
      modules.delete(id);
      return true;
    };
  };

  const registerCardType = (moduleId, raw) => {
    const owner = modules.get(cleanText(moduleId, 64));
    if (!owner) throw new Error("Registre primeiro o módulo proprietário do tipo de card.");
    const type = makeCardType(owner.id, raw);
    if (cardTypes.has(type.id)) throw new Error("Tipo de card já registrado: " + type.id);
    cardTypes.set(type.id, type);
    owner.cardTypeIds.push(type.id);
    return () => {
      if (cardTypes.get(type.id) !== type) return false;
      cardTypes.delete(type.id);
      owner.cardTypeIds = owner.cardTypeIds.filter(id => id !== type.id);
      return true;
    };
  };

  const getModules = () => Object.freeze([...modules.values()].map(item => Object.freeze({
    id: item.id, label: item.label, version: item.version, providerId: item.providerId,
    canExportCard: Boolean(item.exportCard), folderPath: Object.freeze([...item.folderPath]), cardTypes: Object.freeze([...item.cardTypeIds])
  })));
  const getCardTypes = () => Object.freeze([...cardTypes.values()].map(item => Object.freeze({
    id: item.id, moduleId: item.moduleId, localId: item.localId, label: item.label, version: item.version, icon: item.icon
  })));
  const resolveCardType = id => cardTypes.get(cleanText(id, 128)) ?? null;
  const canExportResource = providerId => [...modules.values()].some(item => item.providerId === cleanText(providerId, 64) && Boolean(item.exportCard));
  const exportResourceCard = async (providerId, reference, resource) => {
    const owner = [...modules.values()].find(item => item.providerId === cleanText(providerId, 64) && item.exportCard);
    if (!owner) throw new Error("Este módulo não registrou exportação de cards.");
    const payload = await owner.exportCard(reference, resource);
    if (!payload || typeof payload !== "object") throw new Error("O módulo não retornou um card exportável.");
    return exportCard(payload);
  };
  const ensureFolders = () => Promise.all([...modules.values()].map(item => ensureFolderPath(item.folderPath, item.id, item.label)));

  const exportCard = ({ type, name, data, metadata = {} } = {}) => {
    const descriptor = resolveCardType(type);
    if (!descriptor) throw new Error("O tipo de card não está registrado nesta sessão.");
    const normalized = cloneJson(descriptor.serialize(cloneJson(data ?? {})));
    assertValid(descriptor, normalized);
    const payload = {
      format: "nexus-card", version: 1, moduleId: descriptor.moduleId, type: descriptor.id,
      typeVersion: descriptor.version, name: cleanText(name, 160) || descriptor.label,
      metadata: cloneJson(metadata), data: normalized
    };
    const json = JSON.stringify(payload, null, 2);
    if (new TextEncoder().encode(json).length > MAX_CARD_BYTES) throw new Error("O arquivo do card excede o tamanho permitido.");
    return "NEXUS-CARD/1\n" + json;
  };

  const parseCard = source => {
    const text = String(source ?? "").trim();
    if (!text || text.length > MAX_CARD_BYTES) throw new Error("O arquivo está vazio ou excede o tamanho permitido.");
    const body = text.startsWith("NEXUS-CARD/1") ? text.slice("NEXUS-CARD/1".length).trim() : text;
    let raw;
    try { raw = JSON.parse(body); } catch { throw new Error("O arquivo do card não contém JSON válido."); }
    if (raw?.format !== "nexus-card" || Number(raw.version) !== 1) throw new Error("Formato de card NEXUS não reconhecido.");
    const descriptor = resolveCardType(raw.type);
    if (!descriptor || descriptor.moduleId !== raw.moduleId) throw new Error("O módulo ou tipo de card necessário não está instalado.");
    const data = cloneJson(descriptor.deserialize(cloneJson(raw.data ?? {})));
    assertValid(descriptor, data);
    return Object.freeze({
      format: "nexus-card", version: 1, moduleId: descriptor.moduleId, type: descriptor.id,
      typeVersion: Math.max(1, Number(raw.typeVersion) || 1),
      name: cleanText(raw.name, 160) || descriptor.label,
      metadata: Object.freeze(cloneJson(raw.metadata ?? {})), data: Object.freeze(data)
    });
  };

  return Object.freeze({ registerModule, registerCardType, getModules, getCardTypes, resolveCardType, ensureFolders, canExportResource, exportResourceCard, exportCard, parseCard });
}
