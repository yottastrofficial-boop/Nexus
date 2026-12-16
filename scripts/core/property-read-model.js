import { createPropertyRegistry } from "./property-registry.js";

const normalizePath = value => String(value ?? "")
  .trim()
  .replace(/^(?:actor\.|system\.)+/, "");

const isObjectRecord = value => !!value && typeof value === "object" && !Array.isArray(value);

export function snapshotActorPropertyValue(value, seen = new WeakMap(), depth = 0) {
  if (value === null || typeof value !== "object") return value;
  if (depth > 12) return null;
  if (seen.has(value)) return seen.get(value);
  if (Array.isArray(value)) {
    const copy = [];
    seen.set(value, copy);
    for (const item of value) copy.push(snapshotActorPropertyValue(item, seen, depth + 1));
    return Object.freeze(copy);
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;
  const copy = {};
  seen.set(value, copy);
  for (const [key, item] of Object.entries(value)) {
    if (["__proto__", "prototype", "constructor"].includes(key)) continue;
    copy[key] = snapshotActorPropertyValue(item, seen, depth + 1);
  }
  return Object.freeze(copy);
}

/**
 * Compose a read-only, Actor-scoped snapshot of property definitions and values.
 *
 * The registry owns definition precedence, the existing resolver owns runtime
 * value semantics, and the catalog builder owns picker presentation. This
 * module only joins those contracts and describes where a value originates.
 * It never mutates or persists Actor data.
 */
export function createActorPropertyReadModel({
  actor,
  coreDefinitions = [],
  nativeDefinitions = [],
  customDefinitions = [],
  externalPaths = [],
  rollAliases = [],
  buildCatalog,
  resolveValue,
  resolveAliasPath,
  getAliasRawValue
} = {}) {
  if (!isObjectRecord(actor)) {
    throw new TypeError("Actor válido é obrigatório para compor o modelo de leitura.");
  }

  for (const [name, dependency] of Object.entries({
    buildCatalog,
    resolveValue,
    resolveAliasPath,
    getAliasRawValue
  })) {
    if (typeof dependency !== "function") {
      throw new TypeError("Dependência obrigatória do modelo de leitura: " + name);
    }
  }

  const knownPaths = new Set(
    [...coreDefinitions, ...nativeDefinitions, ...customDefinitions]
      .map(definition => normalizePath(
        definition?.path ?? definition?.key ?? definition?.targetPath
      ))
      .filter(Boolean)
  );

  const normalizedExternalPaths = [...new Set(
    (Array.isArray(externalPaths) ? externalPaths : [])
      .map(normalizePath)
      .filter(Boolean)
  )];

  const externalDefinitions = normalizedExternalPaths
    .filter(path => !knownPaths.has(path))
    .map(path => ({ path, category: "external" }));

  const registry = createPropertyRegistry({
    core: coreDefinitions,
    native: nativeDefinitions,
    custom: customDefinitions,
    external: externalDefinitions
  });

  const catalog = buildCatalog({
    paths: normalizedExternalPaths,
    nativeProperties: nativeDefinitions,
    aliases: customDefinitions,
    rollAliases
  });

  const entries = registry.list.map(definition => {
    const resolved = resolveValue(definition.path) ?? {};
    const aliasResolution = resolveAliasPath(definition.path) ?? {};
    const alias = resolved.alias
      ?? aliasResolution.alias
      ?? customDefinitions.find(item =>
        item?.key === definition.key || item?.legacyKeys?.includes(definition.path)
      )
      ?? null;

    const aliasRawValue = alias ? getAliasRawValue(actor, alias) : undefined;
    const hasValueContainer = isObjectRecord(aliasRawValue)
      && Object.hasOwn(aliasRawValue, "value");

    const value = resolved.value;
    const hasValue = value !== undefined;
    const resolvedPath = String(resolved.path ?? "");
    const sourcePath = normalizePath(resolved.sourcePath ?? "");
    const aliasTargetBase = normalizePath(aliasResolution.path ?? alias?.targetPath ?? "");
    const aliasTarget = aliasTargetBase && hasValueContainer
      && !aliasResolution.suffix && !aliasTargetBase.endsWith(".value")
      ? aliasTargetBase + ".value"
      : aliasTargetBase;

    const ambiguous = resolved.ambiguous === true || aliasResolution.ambiguous === true;
    const destinationPath = sourcePath
      || aliasTarget
      || normalizePath(definition.targetPath)
      || normalizePath(resolvedPath)
      || definition.path;

    let destination;
    if (ambiguous) {
      destination = { kind: "ambiguous", path: definition.path };
    } else if (resolved.virtual === true && !sourcePath) {
      destination = { kind: "virtual", path: resolvedPath || definition.path };
    } else if (alias && !aliasTarget) {
      const suffix = String(
        resolved.suffix
        || aliasResolution.suffix
        || (hasValueContainer ? "value" : "")
      );
      destination = {
        kind: "customData",
        path: [alias.key, suffix].filter(Boolean).join(".")
      };
    } else {
      const path = destinationPath;
      const kind = path.startsWith("prototypeToken.")
        ? "actorData"
        : ["name", "img"].includes(path)
          ? "actorDocument"
          : "actorSystem";
      destination = { kind, path };
    }

    const aliasSnapshot = alias
      ? Object.freeze({
        ...alias,
        ...(Array.isArray(alias.legacyKeys) ? { legacyKeys: Object.freeze([...alias.legacyKeys]) } : {})
      })
      : null;
    const entry = {
      id: definition.id,
      key: definition.key,
      path: definition.path,
      label: definition.label,
      category: definition.category,
      origin: definition.origin,
      targetPath: definition.targetPath,
      legacyKeys: Array.isArray(definition.legacyKeys) ? Object.freeze([...definition.legacyKeys]) : definition.legacyKeys,
      value: snapshotActorPropertyValue(value),
      hasValue,
      sourcePath,
      destination: Object.freeze(destination),
      virtual: resolved.virtual === true,
      expression: resolved.expression === true,
      ambiguous,
      readOnly: ambiguous || resolved.readOnly === true || definition.readOnly === true,
      formula: resolved.formula ?? definition.formula ?? "",
      alias: aliasSnapshot
    };
    return Object.freeze(entry);
  });

  const byId = new Map(entries.map(entry => [entry.id, entry]));
  const byPath = new Map(entries.map(entry => [entry.path, entry]));
  const frozenEntries = Object.freeze(entries);

  return Object.freeze({
    actor,
    registry,
    catalog,
    list: frozenEntries,
    getById: id => byId.get(String(id ?? "")) ?? null,
    getByPath: path => {
      const definition = registry.resolve(normalizePath(path));
      return definition
        ? byId.get(definition.id) ?? null
        : byPath.get(normalizePath(path)) ?? null;
    }
  });
}
