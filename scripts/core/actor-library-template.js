import { serializeActorPropertyWrite } from "./actor-property-writes.js";
const SAFE_UPDATE_PATHS = Object.freeze([
  "name",
  "img",
  "system.details",
  "system.biography",
  "system.description"
]);
const BLOCKED_SEGMENTS = new Set(["__proto__", "prototype", "constructor", "_id", "id", "flags", "ownership", "items"]);
const clone = value => {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(clone);
  const result = {};
  for (const [key, child] of Object.entries(value)) {
    if (!BLOCKED_SEGMENTS.has(key)) result[key] = clone(child);
  }
  return result;
};
const getPath = (object, path) => path.split(".").reduce((value, key) => value?.[key], object);
const setPath = (object, path, value) => {
  const parts = path.split(".");
  let cursor = object;
  for (const part of parts.slice(0, -1)) cursor = cursor[part] ??= {};
  cursor[parts.at(-1)] = clone(value);
};
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const isAllowedPath = path => SAFE_UPDATE_PATHS.some(allowed => path === allowed || path.startsWith(allowed + "."));

function documentData(document) {
  if (typeof document?.toObject === "function") return document.toObject();
  if (document && typeof document === "object") return clone(document);
  throw new TypeError("O modelo de Actor não possui dados serializáveis.");
}

function removeEmbeddedIds(data) {
  if (Array.isArray(data.items)) {
    data.items = data.items.map(item => {
      const copy = clone(item);
      delete copy._id;
      delete copy.id;
      return copy;
    });
  }
  delete data._id;
  delete data.id;
  delete data.folder;
  delete data.sort;
  delete data._stats;
  return data;
}

function snapshotSafeFields(data) {
  const baseline = {};
  for (const path of SAFE_UPDATE_PATHS) {
    const value = getPath(data, path);
    if (value !== undefined) setPath(baseline, path, value);
  }
  return baseline;
}

/** Build safe Actor.create data from a model while ensuring a new world identity. */
export function buildActorFromLibraryTemplate(template, { name, folder = null } = {}) {
  if (!template || String(template.documentName ?? template.constructor?.metadata?.name ?? "") !== "Actor") {
    throw new TypeError("A origem precisa ser um Actor modelo.");
  }
  const source = removeEmbeddedIds(documentData(template));
  if (name !== undefined && String(name).trim()) source.name = String(name).trim().slice(0, 160);
  if (folder) source.folder = String(folder);
  source.flags ??= {};
  source.flags.nexus ??= {};
  const templateFlags = template.flags?.nexus?.libraryResource ?? {};
  const definitionVersion = Math.max(1, Number(templateFlags.definitionVersion ?? templateFlags.version) || 1);
  source.flags.nexus.libraryTemplate = {
    definitionId: String(templateFlags.definitionId ?? template.uuid ?? ""),
    definitionVersion,
    originUuid: String(template.uuid ?? ""),
    baseline: snapshotSafeFields(source),
    linkedAt: new Date().toISOString()
  };
  return source;
}

/**
 * Plans only descriptive, explicitly selected fields. Local overrides are
 * preserved by default when they differ from the previous template baseline.
 */
export function planActorLibraryTemplateUpdate(template, actor, {
  selectedPaths = [],
  overwriteLocal = false
} = {}) {
  if (!template || !actor) throw new TypeError("Modelo e Actor jogável são obrigatórios.");
  const templateData = documentData(template);
  const actorData = documentData(actor);
  const link = actor.flags?.nexus?.libraryTemplate;
  if (!link?.definitionId) throw new Error("Este Actor não possui vínculo com um Modelo Base.");
  const requested = [...new Set((Array.isArray(selectedPaths) ? selectedPaths : []).map(String))];
  const patch = {};
  const conflicts = [];
  const updated = [];
  const nextBaseline = clone(link.baseline ?? {});

  for (const path of requested) {
    if (!isAllowedPath(path) || path.split(".").some(part => BLOCKED_SEGMENTS.has(part))) {
      conflicts.push({ path, reason: "Campo não permitido para sincronização automática." });
      continue;
    }
    const incoming = getPath(templateData, path);
    if (incoming === undefined) {
      conflicts.push({ path, reason: "O modelo não possui este campo." });
      continue;
    }
    const previous = getPath(link.baseline ?? {}, path);
    const current = getPath(actorData, path);
    if (!overwriteLocal && previous !== undefined && !same(current, previous)) {
      conflicts.push({ path, reason: "O campo foi personalizado no personagem." });
      continue;
    }
    setPath(patch, path, incoming);
    setPath(nextBaseline, path, incoming);
    updated.push(path);
  }

  const templateFlags = template.flags?.nexus?.libraryResource ?? {};
  const nextVersion = Math.max(1, Number(templateFlags.definitionVersion ?? templateFlags.version) || link.definitionVersion || 1);
  patch["flags.nexus.libraryTemplate.definitionVersion"] = nextVersion;
  patch["flags.nexus.libraryTemplate.baseline"] = nextBaseline;
  return Object.freeze({
    patch: Object.freeze(patch),
    updated: Object.freeze(updated),
    conflicts: Object.freeze(conflicts),
    definitionVersion: nextVersion
  });
}

export async function createActorFromLibraryTemplate(template, {
  ActorClass = globalThis.Actor,
  user = globalThis.game?.user,
  name,
  folder = null
} = {}) {
  if (user?.isGM !== true) throw new Error("Criar um Actor jogável a partir de um modelo exige permissão de Mestre.");
  if (typeof ActorClass?.create !== "function") throw new Error("A API Actor.create do Foundry não está disponível.");
  const data = buildActorFromLibraryTemplate(template, { name, folder });
  const actor = await ActorClass.create(data);
  if (!actor) throw new Error("O Foundry não confirmou a criação do Actor jogável.");
  return actor;
}

export async function applyActorLibraryTemplateUpdate(template, actor, options = {}) {
  if (typeof actor?.update !== "function") throw new TypeError("O Actor jogável não oferece update().");
  return serializeActorPropertyWrite(actor, async () => {
    // Build the plan only after earlier queued Actor writes have completed,
    // so local overrides are compared against the latest document snapshot.
    const plan = planActorLibraryTemplateUpdate(template, actor, options);
    await actor.update(plan.patch);
    return plan;
  });
}
