const actorPropertyWriteQueues = new WeakMap();
const SAFE_PROPERTY_PATH = /^[a-zA-Z][a-zA-Z0-9_-]*(?:\.[a-zA-Z][a-zA-Z0-9_-]*)*$/;
const UNSAFE_PROPERTY_SEGMENTS = new Set(["__proto__", "prototype", "constructor"]);

function normalizeExpressionPath(value) {
  const path = String(value ?? "").trim().replace(/^(?:actor\.)?system\./, "").replace(/^actor\./, "");
  if (!SAFE_PROPERTY_PATH.test(path) || path.split(".").some(part => UNSAFE_PROPERTY_SEGMENTS.has(part))) {
    throw new Error("O caminho da expressão contém um identificador inválido.");
  }
  return path;
}

/**
 * Serialize property writes per Actor so concurrent UI changes cannot overwrite
 * each other with stale snapshots.
 */
export function serializeActorPropertyWrite(actor, operation) {
  if (!actor || (typeof actor !== "object" && typeof actor !== "function")) {
    throw new TypeError("A gravação precisa estar associada a um Actor válido.");
  }
  if (typeof operation !== "function") throw new TypeError("A operação de gravação precisa ser uma função.");
  const previous = actorPropertyWriteQueues.get(actor) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(operation);
  const tracked = next.catch(error => {
    if (!error?.suppressQueueNotification) {
      console.error("NEXUS | Falha ao salvar uma propriedade do Actor.", error);
      globalThis.ui?.notifications?.error?.("Não foi possível concluir o salvamento da propriedade. Confira o valor antes de continuar.");
    }
    throw error;
  });
  actorPropertyWriteQueues.set(actor, tracked);
  return tracked.finally(() => {
    if (actorPropertyWriteQueues.get(actor) === tracked) actorPropertyWriteQueues.delete(actor);
  });
}

/**
 * Updates one expression inside the latest Actor flag snapshot. It shares the
 * Actor write queue with ordinary property edits so simultaneous changes to
 * different expression paths cannot overwrite each other.
 */
async function writePropertyExpressionValue(actor, normalizedPath, expression) {
  const stored = actor.getFlag?.("nexus", "propertyExpressions") ?? actor.flags?.nexus?.propertyExpressions ?? {};
  const source = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  const clone = globalThis.foundry?.utils?.deepClone
    ? globalThis.foundry.utils.deepClone(source)
    : structuredClone(source);
  const parts = normalizedPath.split(".");
  let parent = clone;
  for (const part of parts.slice(0, -1)) {
    if (!parent[part] || typeof parent[part] !== "object" || Array.isArray(parent[part])) parent[part] = {};
    parent = parent[part];
  }
  if (expression === null) delete parent[parts.at(-1)];
  else parent[parts.at(-1)] = String(expression ?? "").slice(0, 500);
  await actor.setFlag("nexus", "propertyExpressions", clone);
  return clone;
}

/** Queued entry point for callers that are not already inside an Actor write. */
export function writePropertyExpression(actor, path, expression) {
  const normalizedPath = normalizeExpressionPath(path);
  return serializeActorPropertyWrite(actor, () => writePropertyExpressionValue(actor, normalizedPath, expression));
}

/** Use only from inside an existing serializeActorPropertyWrite callback. */
export function writePropertyExpressionInQueue(actor, path, expression) {
  const normalizedPath = normalizeExpressionPath(path);
  return writePropertyExpressionValue(actor, normalizedPath, expression);
}
