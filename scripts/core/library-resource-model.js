/**
 * Canonical identity model for NEXUS Library resources.
 *
 * Definitions own content. Instances point to definitions. References resolve
 * definitions by stable ID without copying their content.
 */
export const LIBRARY_RESOURCE_SCHEMA_VERSION = 1;
export const LIBRARY_RESOURCE_MODES = Object.freeze(["base", "shared"]);
const MAX_DEPTH = 32;
const MAX_ID_LENGTH = 160;
const MAX_NAME_LENGTH = 160;

function clean(value, max = MAX_NAME_LENGTH) {
  return String(value ?? "").trim().slice(0, max);
}

function cloneData(value, depth = 0, seen = new WeakSet()) {
  if (depth > MAX_DEPTH) throw new Error("O conteúdo do recurso excede a profundidade permitida.");
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("O conteúdo contém um número inválido.");
    return value;
  }
  if (typeof value !== "object") throw new Error("O conteúdo precisa conter somente dados serializáveis.");
  if (seen.has(value)) throw new Error("O conteúdo contém uma referência circular.");
  seen.add(value);
  let result;
  if (Array.isArray(value)) {
    result = value.map(item => cloneData(item, depth + 1, seen));
  } else {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new Error("O conteúdo precisa usar objetos simples.");
    }
    result = {};
    for (const [key, child] of Object.entries(value)) {
      if (["__proto__", "prototype", "constructor"].includes(key)) continue;
      result[key] = cloneData(child, depth + 1, seen);
    }
  }
  seen.delete(value);
  return result;
}

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) deepFreeze(child);
  return Object.freeze(value);
}

function requireIdentity(id, label = "identificador") {
  const value = clean(id, MAX_ID_LENGTH);
  if (!value) throw new Error("O recurso precisa de um " + label + ".");
  return value;
}

function normalizeProvenance(provenance) {
  if (!provenance || typeof provenance !== "object" || Array.isArray(provenance)) return null;
  const sourceId = clean(provenance.sourceId, MAX_ID_LENGTH);
  const sourceVersion = Number(provenance.sourceVersion);
  if (!sourceId) return null;
  return {
    sourceId,
    ...(Number.isInteger(sourceVersion) && sourceVersion > 0 ? { sourceVersion } : {})
  };
}

/**
 * Creates an isolated base definition or a shared definition with its own ID.
 * Shared instances synchronize because they resolve this same definition ID.
 */
export function createLibraryResourceDefinition({
  id, mode = "base", kind, type, name, content = {}, version = 1, provenance = null
} = {}) {
  if (!LIBRARY_RESOURCE_MODES.includes(mode)) throw new Error("Tipo de definição da Biblioteca inválido.");
  const safeKind = clean(kind, 64);
  const safeType = clean(type, 64);
  const safeName = clean(name);
  if (!safeKind || !safeType || !safeName) {
    throw new Error("A definição precisa de kind, type e name.");
  }
  const safeVersion = Number(version);
  if (!Number.isInteger(safeVersion) || safeVersion < 1) throw new Error("A versão do recurso precisa ser um inteiro positivo.");
  const safeProvenance = normalizeProvenance(provenance);
  return Object.freeze({
    schemaVersion: LIBRARY_RESOURCE_SCHEMA_VERSION,
    id: requireIdentity(id),
    mode,
    kind: safeKind,
    type: safeType,
    name: safeName,
    version: safeVersion,
    content: deepFreeze(cloneData(content)),
    ...(safeProvenance ? { provenance: deepFreeze(safeProvenance) } : {})
  });
}

/** Creates a new definition from the current content, with no live inheritance. */
export function deriveIndependentLibraryResource(source, { id, name } = {}) {
  if (!source || !LIBRARY_RESOURCE_MODES.includes(source.mode)) {
    throw new Error("A origem precisa ser uma definição válida da Biblioteca.");
  }
  return createLibraryResourceDefinition({
    id,
    mode: "base",
    kind: source.kind,
    type: source.type,
    name: clean(name) || source.name + " (derivado)",
    content: source.content,
    provenance: { sourceId: source.id, sourceVersion: source.version }
  });
}

/** A reference stores only a stable target identity and local presentation data. */
export function createLibraryResourceReference({ id, targetId, display = {} } = {}) {
  return Object.freeze({
    schemaVersion: LIBRARY_RESOURCE_SCHEMA_VERSION,
    id: requireIdentity(id),
    targetId: requireIdentity(targetId, "destino"),
    display: deepFreeze(cloneData(display))
  });
}

/** A view instance is not a copy; it points to one definition identity. */
export function createLibraryResourceInstance({ id, definitionId, display = {} } = {}) {
  return Object.freeze({
    schemaVersion: LIBRARY_RESOURCE_SCHEMA_VERSION,
    id: requireIdentity(id),
    definitionId: requireIdentity(definitionId, "definição"),
    display: deepFreeze(cloneData(display))
  });
}

/** Resolves a reference at read time so it always sees the target's latest version. */
export function resolveLibraryResourceReference(reference, getDefinition) {
  if (!reference || typeof getDefinition !== "function") {
    throw new TypeError("Referência e resolvedor de definições são obrigatórios.");
  }
  const target = getDefinition(reference.targetId);
  if (!target) return Object.freeze({ status: "unavailable", targetId: reference.targetId, display: reference.display ?? {} });
  return Object.freeze({ status: "resolved", target, display: reference.display ?? {} });
}

/**
 * Replaces only the selected definition. Persist under the same ID so all
 * instances/references resolve the updated definition on their next read.
 */
export function updateLibraryResourceDefinition(definition, content) {
  if (!definition || !LIBRARY_RESOURCE_MODES.includes(definition.mode)) {
    throw new Error("A definição da Biblioteca é inválida.");
  }
  return createLibraryResourceDefinition({
    ...definition,
    version: definition.version + 1,
    content,
    provenance: definition.provenance
  });
}
