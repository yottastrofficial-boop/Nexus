const SAFE_PATH = /^[a-zA-Z][a-zA-Z0-9_-]*(?:\\.[a-zA-Z][a-zA-Z0-9_-]*)*$/;
const FORBIDDEN_SEGMENTS = new Set(["__proto__", "prototype", "constructor"]);

function normalizeResolution(result, canonicalPath, fallbackOrigin) {
  if (!result || result.matched !== true) return null;
  const value = result.value;
  return {
    found: value !== undefined,
    value,
    canonicalPath,
    sourcePath: String(result.sourcePath ?? canonicalPath),
    origin: String(result.origin ?? fallbackOrigin),
    valueType: value === null ? "null" : Array.isArray(value) ? "array" : typeof value,
    readOnly: result.readOnly === true,
    virtual: result.virtual === true,
    ambiguous: false
  };
}

/**
 * Read an own-property path without invoking inherited properties or accepting
 * prototype-related segments. Undefined means absent; falsey values are valid.
 */
export function readOwnPropertyPath(root, path) {
  const source = String(path ?? "").trim();
  if (!SAFE_PATH.test(source) || source.split(".").some(part => FORBIDDEN_SEGMENTS.has(part))) return undefined;
  let current = root;
  for (const part of source.split(".")) {
    if (current === null || (typeof current !== "object" && typeof current !== "function") ||
        !Object.hasOwn(current, part)) return undefined;
    current = current[part];
  }
  return current;
}

/**
 * Compose property-source adapters behind one read-only resolution contract.
 * Adapters run in the supplied order and must explicitly return matched:true.
 * An ambiguous adapter result is terminal: later sources must not mask it.
 *
 * This layer deliberately does not evaluate formulas, mutate Actors, migrate
 * data, or choose a precedence policy on behalf of its caller.
 */
export function createActorPropertyResolver({
  normalizePath = value => String(value ?? "").trim(),
  adapters = [],
  readSystemPath = (actor, path) => readOwnPropertyPath(actor?.system, path)
} = {}) {
  const sources = Array.isArray(adapters) ? adapters.filter(adapter => typeof adapter?.resolve === "function") : [];

  return Object.freeze({
    resolve(actor, rawPath, context) {
      const canonicalPath = String(normalizePath(rawPath) ?? "");
      if (!canonicalPath || !SAFE_PATH.test(canonicalPath) ||
          canonicalPath.split(".").some(part => FORBIDDEN_SEGMENTS.has(part))) {
        return { found: false, value: undefined, canonicalPath: "", sourcePath: "", origin: "invalid", valueType: "undefined", readOnly: true, virtual: false, ambiguous: false };
      }

      for (const adapter of sources) {
        const result = adapter.resolve({ actor, path: canonicalPath, context });
        if (result?.ambiguous === true) {
          return { found: false, value: undefined, canonicalPath, sourcePath: "", origin: String(adapter.origin ?? "unknown"), valueType: "undefined", readOnly: true, virtual: false, ambiguous: true };
        }
        const normalized = normalizeResolution(result, canonicalPath, adapter.origin ?? "adapter");
        if (normalized) return normalized;
      }

      const value = readSystemPath(actor, canonicalPath, context);
      if (value !== undefined) {
        return {
          found: true, value, canonicalPath, sourcePath: canonicalPath,
          origin: "actor-system",
          valueType: value === null ? "null" : Array.isArray(value) ? "array" : typeof value,
          readOnly: false, virtual: false, ambiguous: false
        };
      }
      return {
        found: false, value: undefined, canonicalPath, sourcePath: "",
        origin: "missing", valueType: "undefined",
        readOnly: true, virtual: false, ambiguous: false
      };
    }
  });
}
