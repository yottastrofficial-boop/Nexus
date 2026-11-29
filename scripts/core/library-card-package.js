const CARD_FORMAT = "NEXUS-CARD";
const CARD_VERSION = 1;
const DEFAULT_LIMITS = Object.freeze({ maxBytes: 2 * 1024 * 1024, maxDepth: 24, maxNodes: 50000 });

function cloneInert(value, depth, budget, limits) {
  if (depth > limits.maxDepth) throw new Error("O card excede a profundidade permitida.");
  if (++budget.nodes > limits.maxNodes) throw new Error("O card contém dados demais.");
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "string") {
    budget.bytes += value.length;
    if (budget.bytes > limits.maxBytes) throw new Error("O card excede o limite de tamanho.");
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("O card contém um número inválido.");
    return value;
  }
  if (Array.isArray(value)) return value.map(child => cloneInert(child, depth + 1, budget, limits));
  if (!value || typeof value !== "object" || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    throw new Error("Cards aceitam somente dados JSON simples; funções e objetos especiais não são permitidos.");
  }
  const result = {};
  for (const [key, child] of Object.entries(value)) {
    if (["__proto__", "prototype", "constructor"].includes(key)) throw new Error("O card contém uma chave proibida.");
    budget.bytes += key.length;
    result[key] = cloneInert(child, depth + 1, budget, limits);
  }
  return result;
}

function cleanLimits(raw = {}) {
  return {
    maxBytes: Math.max(1024, Math.min(10 * 1024 * 1024, Number(raw.maxBytes) || DEFAULT_LIMITS.maxBytes)),
    maxDepth: Math.max(1, Math.min(64, Number(raw.maxDepth) || DEFAULT_LIMITS.maxDepth)),
    maxNodes: Math.max(100, Math.min(500000, Number(raw.maxNodes) || DEFAULT_LIMITS.maxNodes))
  };
}

/** Portable, inert envelope for one reusable NEXUS card from any module. */
export function createNexusCardPackage({ id, moduleId = "nexus", cardType, name, data, metadata = {} } = {}, limits = {}) {
  const cardId = String(id ?? "").trim();
  const namespace = String(moduleId ?? "").trim().toLowerCase();
  const type = String(cardType ?? "").trim().toLowerCase();
  const label = String(name ?? "").trim().slice(0, 160);
  if (!cardId || cardId.length > 192 || !/^[a-z][a-z0-9._-]{1,63}$/.test(namespace) ||
      !/^[a-z][a-z0-9._:-]{0,127}$/.test(type) || !label) {
    throw new TypeError("O card precisa de ID, módulo, tipo e nome válidos.");
  }
  const safeLimits = cleanLimits(limits);
  const budget = { nodes: 0, bytes: 0 };
  const cleanData = cloneInert(data ?? {}, 0, budget, safeLimits);
  const cleanMetadata = cloneInert(metadata, 0, budget, safeLimits);
  if (!cleanData || typeof cleanData !== "object" || Array.isArray(cleanData) ||
      !cleanMetadata || typeof cleanMetadata !== "object" || Array.isArray(cleanMetadata)) {
    throw new TypeError("Os dados e metadados do card precisam ser objetos.");
  }
  const result = {
    format: CARD_FORMAT,
    version: CARD_VERSION,
    card: { id: cardId, moduleId: namespace, type, name: label, data: cleanData, metadata: cleanMetadata }
  };
  const size = new TextEncoder().encode(JSON.stringify(result)).length;
  if (size > safeLimits.maxBytes) throw new Error("O arquivo do card excede o limite de tamanho.");
  return result;
}

export function parseNexusCardPackage(input, limits = {}) {
  let source = input;
  if (typeof source === "string") {
    const safeLimits = cleanLimits(limits);
    if (new TextEncoder().encode(source).length > safeLimits.maxBytes) throw new Error("O arquivo do card excede o limite de tamanho.");
    try { source = JSON.parse(source); } catch { throw new Error("O arquivo não contém JSON válido."); }
  }
  if (!source || typeof source !== "object" || source.format !== CARD_FORMAT ||
      Number(source.version) !== CARD_VERSION || !source.card) {
    throw new Error("Formato de card NEXUS desconhecido ou incompatível.");
  }
  return createNexusCardPackage({
    id: source.card.id,
    moduleId: source.card.moduleId,
    cardType: source.card.type,
    name: source.card.name,
    data: source.card.data,
    metadata: source.card.metadata
  }, limits);
}

export const NEXUS_CARD_FORMAT = CARD_FORMAT;
export const NEXUS_CARD_VERSION = CARD_VERSION;
