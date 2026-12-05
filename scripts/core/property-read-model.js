import { createPropertyRegistry } from "./property-registry.js";

/**
 * Compose the Actor-scoped property read model.
 *
 * Definitions describe identity and destination only. Values are resolved
 * from the Actor at runtime and are never coerced to a declared primitive
 * type. The model is read-only and owns no persistence.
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
  if (!actor || typeof actor !== "object") {
    throw new TypeError("Actor válido é obrigatório para compor o read model.");
  }
  if (typeof buildCatalog !== "function") {
    throw new TypeError("A função buildCatalog é obrigatória para compor o read model.");
  }
  if (typeof resolveValue !== "function") {
    throw new TypeError("A função resolveValue é obrigatória para compor o read model.");
  }

  if (typeof resolveAliasPath !== "function") {
    throw new TypeError("A função resolveAliasPath é obrigatória para compor o read model.");
  }

  if (typeof getAliasRawValue !== "function") {
    throw new TypeError("A função getAliasRawValue é obrigatória para identificar o destino físico.");
  }

  const knownPaths = new Set(
    [...coreDefinitions, ...nativeDefinitions, ...customDefinitions]
      .map(definition => String(definition?.path ?? definition?.key ?? definition?.targetPath ?? "")
        .trim().replace(/^(?:actor\.|system\.)+/, ""))
      .filter(Boolean)
  );
  const externalDefinitions = [...new Set((Array.isArray(externalPaths) ? externalPaths : [])
    .map(path => String(path ?? "").trim().replace(/^(?:actor\.|system\.)+/, ""))
    .filter(path => path && !knownPaths.has(path)))]
    .map(path => ({ path, category: "external" }));

  const registry = createPropertyRegistry({
    core: coreDefinitions,
    native: nativeDefinitions,
    custom: customDefinitions,
    external: externalDefinitions
  });

  const catalog = buildCatalog({
    paths: externalPaths,
    nativeProperties: nativeDefinitions,
    aliases: customDefinitions,
    rollAliases
  });

  const entries = registry.list.map(definition => {
    const resolved = resolveValue(definition.path) ?? {};
    const aliasResolution = resolveAliasPath(definition.path) ?? {};
    const alias = resolved.alias ?? aliasResolution.alias ?? customDefinitions.find(item =>
      item?.key === definition.key || item?.legacyKeys?.includes(definition.path)
    ) ?? null;
    const aliasRawValue = alias ? getAliasRawValue(actor, alias) : undefined;
    const hasValueContainer = !!aliasRawValue && typeof aliasRawValue === "object" && !Array.isArray(aliasRawValue)
      && Object.hasOwn(aliasRawValue, "value");
    const value = resolved.value;
    const hasValue = value !== undefined;
    const resolvedPath = String(resolved.path ?? "");
    const sourcePath = String(resolved.sourcePath ?? "");
    const aliasTargetBase = String(aliasResolution.path ?? alias?.targetPath ?? "");
    const aliasTarget = aliasTargetBase && hasValueContainer && !aliasResolution.suffix && !aliasTargetBase.endsWith(".value")
      ? `${aliasTargetBase}.value`
      : aliasTargetBase;
    const destinationPath = sourcePath || aliasTarget || definition.targetPath || resolvedPath || definition.path;

    let destination;
    if (resolved.virtual === true && !sourcePath) {
      destination = { kind: "virtual", path: resolvedPath || definition.path };
    } else if (alias && !aliasTarget) {
      const suffix = String(resolved.suffix || aliasResolution.suffix || (hasValueContainer ? "value" : ""));
      destination = {
        kind: "customData",
        path: [alias.key, suffix].filter(Boolean).join(".")
      };
    } else {
      const path = destinationPath.replace(/^system\./, "");
      const kind = path.startsWith("prototypeToken.")
        ? "actorData"
        : ["name", "img"].includes(path)
          ? "actorDocument"
          : "actorSystem";
      destination = { kind, path };
    }

    return Object.freeze({
      id: definition.id,
      key: definition.key,
      path: definition.path,
      label: definition.label,
      category: definition.category,
      origin: definition.origin,
      targetPath: definition.targetPath,
      legacyKeys: definition.legacyKeys,
      value,
      hasValue,
      sourcePath,
      destination: Object.freeze(destination),
      virtual: resolved.virtual === true,
      expression: resolved.expression === true,
      readOnly: resolved.readOnly ?? definition.readOnly,
      formula: resolved.formula ?? definition.formula ?? "",
      alias
    });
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
      const definition = registry.resolve(path);
      return definition ? byId.get(definition.id) ?? null : byPath.get(String(path ?? "")) ?? null;
    }
  });
}
