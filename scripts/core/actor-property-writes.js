const actorPropertyWriteQueues = new WeakMap();
const SAFE_PROPERTY_EXPRESSION_PATH = /^[a-zA-Z][a-zA-Z0-9_-]*(?:\.[a-zA-Z][a-zA-Z0-9_-]*)*$/;
const BLOCKED_PROPERTY_EXPRESSION_SEGMENTS = new Set(["__proto__", "prototype", "constructor"]);

function normalizePropertyExpressionPath(value) {
  const path = String(value ?? "").trim();
  const parts = path.split(".");
  if (!path || path.length > 300 || !SAFE_PROPERTY_EXPRESSION_PATH.test(path)
    || parts.some(part => BLOCKED_PROPERTY_EXPRESSION_SEGMENTS.has(part))) {
    throw new TypeError("Caminho de expressão de propriedade inválido.");
  }
  return { path, parts };
}

/**
 * Serialize property writes per Actor so concurrent UI changes cannot overwrite
 * each other with stale snapshots.
 */
export function serializeActorPropertyWrite(actor, operation) {
  const previous = actorPropertyWriteQueues.get(actor) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(operation);
  const tracked = next.catch(error => {
    console.error("NEXUS | Falha ao salvar uma propriedade do Actor.", error);
    globalThis.ui?.notifications?.error?.("Não foi possível concluir o salvamento da propriedade. Confira o valor antes de continuar.");
    throw error;
  });
  actorPropertyWriteQueues.set(actor, tracked);
  return tracked.finally(() => {
    if (actorPropertyWriteQueues.get(actor) === tracked) actorPropertyWriteQueues.delete(actor);
  });
}

export async function writePropertyExpression(actor, path, expression, options = {}) {
  if (!actor || typeof actor.setFlag !== "function") {
    throw new TypeError("Actor válido com suporte a setFlag é obrigatório.");
  }
  const { parts } = normalizePropertyExpressionPath(path);
  const source = actor.getFlag?.("nexus", "propertyExpressions")
    ?? actor.flags?.nexus?.propertyExpressions
    ?? {};
  const current = foundry.utils.deepClone(source);
  if (!current || typeof current !== "object" || Array.isArray(current)) {
    throw new TypeError("O armazenamento de expressões do Actor é inválido.");
  }

  let parent = current;
  for (const part of parts.slice(0, -1)) {
    const existing = Object.hasOwn(parent, part) ? parent[part] : undefined;
    if (existing === undefined || existing === null) {
      parent[part] = {};
    } else if (typeof existing !== "object" || Array.isArray(existing)) {
      throw new TypeError("O caminho da expressão conflita com um valor existente.");
    }
    parent = parent[part];
  }

  if (expression === null) delete parent[parts.at(-1)];
  else parent[parts.at(-1)] = String(expression).slice(0, 500);
  if (options && Object.keys(options).length) await actor.setFlag("nexus", "propertyExpressions", current, options);
  else await actor.setFlag("nexus", "propertyExpressions", current);
}
