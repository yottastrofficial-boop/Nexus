import { updateNexusLibraryStore } from "./library-store.js";
import { createLibraryFolder, updateLibraryPreferences } from "./library-preferences.js";

const MODULE_ID_PATTERN = /^[a-z][a-z0-9-]{1,31}$/i;
const CARD_TYPE_PATTERN = /^[a-z][a-z0-9-]{0,29}$/i;
const MODULE_CARD_TYPE_PATTERN = /^(?:spell|spells|magic|magia|magias|ability|abilities|habilidade|habilidades|rule|rules|regra|regras|trait|traits|feature|features|caracteristica|caracteristicas|effect|effects|efeito|efeitos|talent|talentos|condition|conditions|condicao|condicoes|resource|resources|recurso|recursos)(?:-[a-z0-9-]+)?$/i;
const CARD_FORMAT = "NEXUS-MODULE-CARD";
const CARD_FORMAT_VERSION = 1;
const MAX_CARD_BYTES = 512 * 1024;
const MAX_CARD_DEPTH = 14;

function cloneJson(value, depth = 0, budget = { bytes: 0 }) {
  if (depth > MAX_CARD_DEPTH) throw new Error("O card contém uma estrutura profunda demais.");
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("O card contém um número inválido.");
    return value;
  }
  if (typeof value === "string") {
    budget.bytes += value.length;
    if (budget.bytes > MAX_CARD_BYTES) throw new Error("O card excede o limite de tamanho.");
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > 2000) throw new Error("O card contém uma lista grande demais.");
    return value.map(item => cloneJson(item, depth + 1, budget));
  }
  if (!value || typeof value !== "object" || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    throw new Error("Cards aceitam somente dados JSON simples.");
  }
  const result = {};
  for (const [key, child] of Object.entries(value)) {
    if (["__proto__", "prototype", "constructor"].includes(key)) continue;
    budget.bytes += key.length;
    if (budget.bytes > MAX_CARD_BYTES) throw new Error("O card excede o limite de tamanho.");
    result[key] = cloneJson(child, depth + 1, budget);
  }
  return result;
}

const cleanText = (value, max) => String(value ?? "").trim().slice(0, max);
function normalizeThumbnailSource(value) {
  const source = cleanText(value, 2048);
  if (!source || source.includes(String.fromCharCode(92)) || /[\u0000-\u001f]/.test(source)) return "";
  if (!/^https?:\/\//i.test(source)) return "";
  try {
    const url = new URL(source);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}
const createDefaultId = () => globalThis.foundry?.utils?.randomID?.(12) ??
  globalThis.crypto?.randomUUID?.() ?? "card-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const folderId = value => ("nexus-module-" + String(value).toLowerCase().replace(/[^a-z0-9-]/g, "-")).replace(/-+/g, "-").slice(0, 64);

function normalizeCard(raw, moduleRecord, typeRecord, createId) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new TypeError("O card precisa ser um objeto.");
  const name = cleanText(raw.name ?? raw.label, 160);
  if (!name) throw new Error("O card precisa de um nome.");
  const tags = [...new Set((Array.isArray(raw.tags) ? raw.tags : [])
    .map(tag => cleanText(tag, 48)).filter(Boolean))].slice(0, 32);
  const data = cloneJson(raw.data ?? {});
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Os dados do card precisam ser um objeto.");
  return {
    id: cleanText(raw.id, 128) || createId(),
    schemaVersion: 1,
    kind: "module-card",
    moduleId: moduleRecord.id,
    moduleVersion: cleanText(moduleRecord.version, 32) || "1.0.0",
    cardType: typeRecord.id,
    type: moduleRecord.id + "." + typeRecord.id,
    name,
    description: cleanText(raw.description, 1000),
    tags,
    thumbnail: normalizeThumbnailSource(raw.thumbnail),
    folderId: cleanText(raw.folderId, 64) || typeRecord.folderId,
    data,
    createdAt: cleanText(raw.createdAt, 40) || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

export function createLibraryModuleRegistry({ getUser = () => globalThis.game?.user, createId = createDefaultId } = {}) {
  const modules = new Map();

  const getModule = id => modules.get(String(id ?? "").trim()) ?? null;
  const getCardType = (moduleId, typeId) => getModule(moduleId)?.cardTypes.get(String(typeId ?? "")) ?? null;

  const ensureModuleFolders = async moduleId => {
    const moduleRecord = getModule(moduleId);
    if (!moduleRecord) throw new Error("O módulo da Biblioteca não está registrado.");
    const user = getUser();
    if (!user) throw new Error("O usuário do Foundry ainda não está disponível.");
    await updateLibraryPreferences(user, current => {
      let next = current;
      const ensure = ({ id, name, parentId }) => {
        const existing = next.folders.find(folder => folder.id === id) ??
          next.folders.find(folder => folder.collection === "moduleCards" && folder.parentId === parentId &&
            folder.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"));
        if (existing) return existing.id;
        const created = createLibraryFolder(next, { id, name, collection: "moduleCards", parentId });
        next = created.preferences;
        return created.folder.id;
      };
      const rootId = ensure({ id: "nexus-module-cards-root", name: "Módulos", parentId: "" });
      const moduleFolder = ensure({ id: folderId(moduleRecord.id), name: moduleRecord.label, parentId: rootId });
      for (const type of moduleRecord.cardTypes.values()) {
        type.folderId = ensure({
          id: folderId(moduleRecord.id + "-" + type.id),
          name: type.label,
          parentId: moduleFolder
        });
      }
      moduleRecord.folderId = moduleFolder;
      return next;
    });
    return moduleRecord.folderId;
  };

  const registerModule = ({ id, label, version = "1.0.0", icon = "", cardTypes = [] } = {}) => {
    const moduleId = cleanText(id, 48);
    const moduleLabel = cleanText(label, 100);
    if (!MODULE_ID_PATTERN.test(moduleId) || !moduleLabel) throw new TypeError("O módulo precisa de ID estável e nome.");
    if (modules.has(moduleId)) throw new Error("O módulo já está registrado na Biblioteca: " + moduleId);
    if (!Array.isArray(cardTypes) || cardTypes.length > 100) throw new TypeError("cardTypes precisa ser uma lista válida.");
    const types = new Map();
    for (const rawType of cardTypes) {
      const typeId = cleanText(rawType?.id, 40);
      const typeLabel = cleanText(rawType?.label, 80);
      if (!CARD_TYPE_PATTERN.test(typeId) || !MODULE_CARD_TYPE_PATTERN.test(typeId) || !typeLabel || types.has(typeId)) {
        throw new TypeError("Cada tipo de card precisa de ID único, rótulo e uma categoria compatível com cards de magia, habilidade ou regra.");
      }
      if (rawType.insert !== undefined && typeof rawType.insert !== "function") {
        throw new TypeError("insert precisa ser uma função confiável do módulo.");
      }
      types.set(typeId, {
        id: typeId,
        label: typeLabel,
        description: cleanText(rawType.description, 300),
        kind: cleanText(rawType.kind, 48) || "module-card",
        insert: rawType.insert,
        folderId: folderId(moduleId + "-" + typeId)
      });
    }
    const record = {
      id: moduleId,
      label: moduleLabel,
      version: cleanText(version, 32) || "1.0.0",
      icon: cleanText(icon, 80),
      cardTypes: types,
      folderId: folderId(moduleId)
    };
    modules.set(moduleId, record);
    record.folderPromise = ensureModuleFolders(moduleId).catch(error => {
      globalThis.console?.warn?.("NEXUS | Não foi possível preparar as pastas do módulo " + moduleId + ".", error);
      return false;
    });
    return Object.freeze({
      id: record.id,
      label: record.label,
      version: record.version,
      folderId: record.folderId,
      ready: record.folderPromise
    });
  };

  const createCard = ({ moduleId, cardType, ...raw } = {}) => {
    const moduleRecord = getModule(moduleId);
    const typeRecord = getCardType(moduleId, cardType);
    if (!moduleRecord || !typeRecord) throw new Error("Módulo ou tipo de card não registrado.");
    return normalizeCard(raw, moduleRecord, typeRecord, createId);
  };

  const saveCard = async input => {
    const moduleRecord = getModule(input?.moduleId);
    if (!moduleRecord) throw new Error("Módulo não registrado.");
    await moduleRecord.folderPromise;
    await ensureModuleFolders(moduleRecord.id);
    const card = createCard(input);
    const user = getUser();
    if (!user) throw new Error("O usuário do Foundry ainda não está disponível.");
    await updateNexusLibraryStore(user, store => {
      if (store.collections.moduleCards.some(entry => String(entry.id) === card.id)) {
        throw new Error("Já existe um card com este identificador.");
      }
      store.collections.moduleCards.push(card);
      return store;
    });
    return card;
  };

  const listCards = async ({ moduleId = "", cardType = "", query = "", tags = [], ids = [], libraryFolderId = "", limit = 50, cursor = 0 } = {}) => {
    const user = getUser();
    if (!user) return { items: [], total: 0, hasMore: false, nextCursor: null };
    const canonical = user.getFlag?.("nexus", "libraryStore");
    const entries = Array.isArray(canonical?.collections?.moduleCards) ? canonical.collections.moduleCards : [];
    const search = cleanText(query, 240).toLocaleLowerCase("pt-BR");
    const tagSet = new Set((Array.isArray(tags) ? tags : []).map(value => cleanText(value, 48).toLocaleLowerCase("pt-BR")).filter(Boolean));
    const requestedIds = new Set((Array.isArray(ids) ? ids : []).map(String));
    const filtered = entries.filter(card =>
      (!requestedIds.size || requestedIds.has(String(card.id))) &&
      (!moduleId || card.moduleId === moduleId) &&
      (!cardType || card.cardType === cardType) &&
      (!libraryFolderId || card.folderId === libraryFolderId) &&
      [...tagSet].every(tag => (card.tags ?? []).some(value => String(value).toLocaleLowerCase("pt-BR") === tag)) &&
      (!search || [card.name, card.description, card.moduleId, card.cardType, ...(card.tags ?? [])].some(value => String(value ?? "").toLocaleLowerCase("pt-BR").includes(search)))
    );
    const offset = Math.max(0, Math.floor(Number(cursor) || 0));
    const pageSize = Math.max(1, Math.min(50, Math.floor(Number(limit) || 30)));
    return {
      items: filtered.slice(offset, offset + pageSize),
      total: filtered.length,
      hasMore: offset + pageSize < filtered.length,
      nextCursor: offset + pageSize < filtered.length ? offset + pageSize : null
    };
  };

  const getCard = async id => {
    const user = getUser();
    const entries = user?.getFlag?.("nexus", "libraryStore")?.collections?.moduleCards;
    return (Array.isArray(entries) ? entries : []).find(card => String(card.id) === String(id ?? "")) ?? null;
  };

  const deleteCard = async id => {
    const user = getUser();
    if (!user) throw new Error("O usuário do Foundry ainda não está disponível.");
    let removed = false;
    await updateNexusLibraryStore(user, store => {
      const before = store.collections.moduleCards.length;
      store.collections.moduleCards = store.collections.moduleCards.filter(card => String(card.id) !== String(id));
      removed = store.collections.moduleCards.length !== before;
      return store;
    });
    return removed;
  };

  const exportCard = async id => {
    const card = await getCard(id);
    if (!card) throw new Error("O card não existe mais na Biblioteca.");
    return JSON.stringify({ format: CARD_FORMAT, version: CARD_FORMAT_VERSION, card }, null, 2);
  };

  const prepareImport = async source => {
    let raw;
    try { raw = typeof source === "string" ? JSON.parse(source) : cloneJson(source); }
    catch { throw new Error("O arquivo não contém JSON válido."); }
    if (!raw || raw.format !== CARD_FORMAT || Number(raw.version) !== CARD_FORMAT_VERSION) {
      throw new Error("Formato de card NEXUS desconhecido ou incompatível.");
    }
    const moduleRecord = getModule(raw.card?.moduleId);
    const typeRecord = getCardType(raw.card?.moduleId, raw.card?.cardType);
    if (!moduleRecord || !typeRecord) throw new Error("O módulo ou tipo deste card não está instalado/registrado.");
    const card = normalizeCard({ ...raw.card, folderId: typeRecord.folderId }, moduleRecord, typeRecord, createId);
    const existing = await getCard(card.id);
    return Object.freeze({
      format: CARD_FORMAT,
      version: CARD_FORMAT_VERSION,
      card,
      conflict: Boolean(existing),
      existingName: existing?.name ?? ""
    });
  };

  const commitImport = async (preview, { conflictMode = "duplicate" } = {}) => {
    if (!preview?.card || preview.format !== CARD_FORMAT) throw new Error("Prévia de importação inválida.");
    const mode = ["duplicate", "replace", "skip"].includes(conflictMode) ? conflictMode : "duplicate";
    const existing = await getCard(preview.card.id);
    if (existing && mode === "skip") return { imported: false, skipped: true, card: existing };
    const card = { ...preview.card };
    if (existing && mode === "duplicate") card.id = createId();
    if (existing && mode === "replace") {
      card.createdAt = existing.createdAt;
      card.updatedAt = new Date().toISOString();
    }
    const user = getUser();
    await updateNexusLibraryStore(user, store => {
      const index = store.collections.moduleCards.findIndex(entry => String(entry.id) === card.id);
      if (index >= 0) {
        if (mode !== "replace" || card.id !== preview.card.id) throw new Error("O card já existe; escolha duplicar ou substituir.");
        store.collections.moduleCards[index] = card;
      } else store.collections.moduleCards.push(card);
      return store;
    });
    return { imported: true, skipped: false, card };
  };

  const canInsert = cardOrId => {
    const moduleId = typeof cardOrId === "object" ? cardOrId.moduleId : null;
    const cardType = typeof cardOrId === "object" ? cardOrId.cardType : null;
    if (moduleId && cardType) return typeof getCardType(moduleId, cardType)?.insert === "function";
    return [...modules.values()].some(moduleRecord => [...moduleRecord.cardTypes.values()].some(type => typeof type.insert === "function"));
  };

  const applyToSheet = async (cardOrId, sheet, context = {}) => {
    const card = typeof cardOrId === "object" ? cardOrId : await getCard(cardOrId);
    if (!card) throw new Error("O card não existe mais na Biblioteca.");
    const typeRecord = getCardType(card.moduleId, card.cardType);
    if (typeof typeRecord?.insert !== "function") throw new Error("Este tipo de card ainda não possui integração com a ficha.");
    return typeRecord.insert(card, sheet, context);
  };

  return Object.freeze({
    registerModule,
    ensureModuleFolders,
    createCard,
    saveCard,
    listCards,
    getCard,
    deleteCard,
    exportCard,
    prepareImport,
    commitImport,
    canInsert,
    applyToSheet,
    getModules: () => [...modules.values()].map(module => ({
      id: module.id, label: module.label, version: module.version, folderId: module.folderId,
      cardTypes: [...module.cardTypes.values()].map(type => ({ id: type.id, label: type.label, folderId: type.folderId }))
    }))
  });
}

export function createLibraryModuleCardsProvider({ modules } = {}) {
  if (!modules || typeof modules.listCards !== "function" || typeof modules.getCard !== "function") {
    throw new TypeError("LibraryModuleRegistry é obrigatório.");
  }
  return {
    id: "nexus-module-cards",
    label: "Cards de módulos",
    origin: "personal",
    kinds: Object.freeze(["module-card"]),
    list: async options => {
      const page = await modules.listCards({
        query: options.query,
        tags: options.tags,
        libraryFolderId: options.libraryFolderId,
        ids: options.ids,
        limit: options.limit,
        cursor: options.cursor
      });
      return {
        ...page,
        items: page.items.map(card => ({
          id: card.id,
          kind: "module-card",
          type: card.moduleId + "." + card.cardType,
          name: card.name,
          description: card.description,
          tags: card.tags,
          thumbnail: card.thumbnail,
          libraryFolderId: card.folderId,
          origin: "personal",
          reference: { providerId: "nexus-module-cards", id: card.id },
          capabilities: ["resolve"]
        }))
      };
    },
    resolve: reference => modules.getCard(reference.id),
    getActions: () => [{ id: "export-card", label: "Exportar card" }],
    executeAction: async (actionId, reference) => {
      if (actionId !== "export-card") throw new Error("Ação de card desconhecida.");
      const content = await modules.exportCard(reference.id);
      const card = await modules.getCard(reference.id);
      const blob = new Blob([content], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "nexus-card-" + String(card?.name ?? "recurso").toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 48) + ".json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return { exported: true };
    }
  };
}
