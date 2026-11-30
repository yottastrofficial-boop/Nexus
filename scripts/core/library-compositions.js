const MAX_COMPOSITION_ITEMS = 1000;
const MAX_COMPOSITION_DEPTH = 12;
const cleanText = (value, limit = 160) => String(value ?? "").trim().slice(0, limit);
const cleanPath = value => (Array.isArray(value) ? value : [])
  .map(segment => cleanText(segment, 80).replace(/[\\/\\u0000-\\u001f]/g, " ").trim())
  .filter(Boolean).slice(0, MAX_COMPOSITION_DEPTH);

function cloneJson(value, depth = 0) {
  if (depth > 16) throw new Error("A composição contém uma estrutura profunda demais.");
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("A composição contém um número inválido.");
    return value;
  }
  if (Array.isArray(value)) return value.map(item => cloneJson(item, depth + 1));
  if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) {
    throw new Error("A composição aceita somente dados JSON simples.");
  }
  const result = {};
  for (const [key, child] of Object.entries(value)) {
    if (["__proto__", "prototype", "constructor"].includes(key)) continue;
    result[key] = cloneJson(child, depth + 1);
  }
  return result;
}

function normalizeCompositionEntry(raw, index) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Item inválido na composição: " + index + ".");
  const kind = raw.kind === "composition" ? "composition" : "resource";
  const reference = raw.reference && typeof raw.reference === "object" ? raw.reference : {};
  if (String(reference.documentName ?? raw.documentName ?? "") === "Item") throw new Error("Este tipo de documento não pode ser incluído em composições da Biblioteca.");
  const providerId = cleanText(reference.providerId, 64);
  const resourceId = cleanText(reference.id ?? reference.uuid ?? reference.key ?? raw.resourceId, 192);
  if (!providerId || !resourceId) throw new Error("Cada item precisa de uma referência estável.");
  const mode = ["copy", "reference"].includes(raw.mode) ? raw.mode : "reference";
  const compositionId = kind === "composition" ? cleanText(raw.compositionId ?? resourceId, 128) : "";
  if (kind === "composition" && !compositionId) throw new Error("A composição aninhada precisa de um identificador.");
  return {
    id: cleanText(raw.id, 64) || "entry-" + (index + 1),
    kind,
    ...(kind === "composition" ? { compositionId } : {}),
    name: cleanText(raw.name, 160) || "Recurso sem nome",
    mode,
    reference: { ...cloneJson(reference), providerId, id: resourceId },
    folderPath: cleanPath(raw.folderPath),
    ...(raw.documentName ? { documentName: cleanText(raw.documentName, 64) } : {}),
    ...(raw.description ? { description: cleanText(raw.description, 500) } : {})
  };
}

/** Creates a curated Library content bundle; it never resolves or executes referenced resources. */
export function createLibraryComposition({ id, name, description = "", entries = [], tags = [], version = 1, metadata = {} } = {}) {
  const compositionId = cleanText(id, 128);
  const compositionName = cleanText(name, 120);
  if (!compositionId || !compositionName) throw new Error("A composição precisa de identificador e nome.");
  if (!Array.isArray(entries) || entries.length > MAX_COMPOSITION_ITEMS) throw new Error("A composição excede o limite de 1.000 recursos.");
  const normalizedEntries = entries.map(normalizeCompositionEntry);
  const duplicateIds = new Set();
  for (const entry of normalizedEntries) {
    if (duplicateIds.has(entry.id)) throw new Error("A composição contém identificadores de item duplicados.");
    duplicateIds.add(entry.id);
  }
  return {
    id: compositionId,
    schemaVersion: 1,
    version: Math.max(1, Math.floor(Number(version) || 1)),
    kind: "content-composition",
    name: compositionName,
    description: cleanText(description, 1000),
    tags: [...new Set((Array.isArray(tags) ? tags : []).map(value => cleanText(value, 48)).filter(Boolean))].slice(0, 24),
    entries: normalizedEntries,
    metadata: cloneJson(metadata)
  };
}

/** Ensures nested compositions form a valid acyclic graph. */
export function validateLibraryCompositionGraph(compositions = []) {
  const records = new Map((Array.isArray(compositions) ? compositions : [])
    .filter(item => item && typeof item.id === "string")
    .map(item => [item.id, item]));
  const visiting = new Set();
  const visited = new Set();
  const visit = (id, depth = 0) => {
    if (depth > MAX_COMPOSITION_DEPTH) throw new Error("As composições aninhadas excedem a profundidade permitida.");
    if (visiting.has(id)) throw new Error("Foi detectada uma referência circular entre composições.");
    if (visited.has(id)) return;
    const composition = records.get(id);
    if (!composition) throw new Error("A composição aninhada não existe: " + id);
    visiting.add(id);
    for (const entry of Array.isArray(composition.entries) ? composition.entries : []) {
      if (entry.kind === "composition") visit(String(entry.compositionId ?? ""), depth + 1);
    }
    visiting.delete(id);
    visited.add(id);
  };
  for (const id of records.keys()) visit(id);
  return Object.freeze({ valid: true, count: records.size });
}

/** Reassigns the composition identity while preserving external resource references. */
export function duplicateLibraryComposition(composition, { id, createEntryId } = {}) {
  const normalized = createLibraryComposition(composition);
  const nextId = cleanText(id, 128);
  if (!nextId) throw new Error("Informe um novo identificador para a composição duplicada.");
  return createLibraryComposition({
    ...normalized,
    id: nextId,
    version: 1,
    entries: normalized.entries.map((entry, index) => ({
      ...entry,
      id: typeof createEntryId === "function" ? createEntryId(index) : "entry-" + (index + 1)
    })),
    metadata: { ...normalized.metadata, duplicatedFrom: normalized.id }
  });
}
