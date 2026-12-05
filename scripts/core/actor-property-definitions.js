/**
 * Actor-scoped property definitions.
 *
 * This provider reads the existing Actor flags and system tree. It does not
 * own persistence, the canonical property schema, registry indexing or value
 * resolution; those remain with their current domain modules.
 */
export function createActorPropertyDefinitionProvider({
  rulebookDefinitions = [],
  skills = [],
  attributes = [],
  collectPropertyPaths,
  getPath,
  normalizeAliasDefinition,
  safeAliasKey
} = {}) {
  for (const [name, dependency] of Object.entries({
    collectPropertyPaths, getPath, normalizeAliasDefinition, safeAliasKey
  })) {
    if (typeof dependency !== "function") {
      throw new TypeError(`Dependência obrigatória do provedor de propriedades: ${name}`);
    }
  }

  const nativeBase = rulebookDefinitions
    .filter(definition => definition.type !== "array")
    .map(definition => ({
      id: "core.rulebook." + definition.path.replaceAll(".", "-"),
      label: definition.label,
      exib: definition.exib ?? "",
      category: definition.category ?? "general",
      type: definition.type === "number" ? "number" : definition.type === "boolean" ? "boolean" : "text",
      key: definition.path,
      targetPath: definition.path
    }));
  const legacySkillPaths = new Set(skills.map(skill => `skills.${skill.legacyKey}`));
  const nativeCache = new WeakMap();
  const aliasCache = new WeakMap();
  const emptyNativeProperties = Object.freeze([]);
  const emptyAliases = Object.freeze([]);

  const invalidateNativePropertyCache = actor => {
    if (actor && typeof actor === "object") nativeCache.delete(actor);
  };
  const invalidateAliasDefinitionCache = actor => {
    if (actor && typeof actor === "object") aliasCache.delete(actor);
  };

  const getNativePropertyDefinitions = actor => {
    if (!actor || typeof actor !== "object") {
      return nativeBase.map(base => ({
        ...base,
        defaultKey: base.key,
        defaultLabel: base.label,
        origin: "native",
        legacyKeys: []
      }));
    }

    const saved = actor.getFlag?.("nexus", "nativeProperties") ?? emptyNativeProperties;
    const revision = actor?._stats?.modifiedTime ?? actor?.system;
    const cached = nativeCache.get(actor);
    if (cached?.source === saved && cached?.revision === revision) return cached.value;

    const byId = new Map((Array.isArray(saved) ? saved : []).map(item => [item.id, item]));
    const value = nativeBase.map(base => {
      const override = byId.get(base.id) ?? {};
      return {
        ...base,
        ...override,
        id: base.id,
        defaultKey: base.key,
        defaultLabel: base.label,
        origin: "native",
        targetPath: base.targetPath,
        key: safeAliasKey(override.key ?? base.key) || base.key,
        label: String(override.label ?? base.label).slice(0, 48),
        legacyKeys: Array.isArray(override.legacyKeys)
          ? override.legacyKeys.filter(key => safeAliasKey(key))
          : []
      };
    });

    const coreIds = new Set(value.map(item => item.targetPath));
    for (const path of collectPropertyPaths(actor)) {
      if ([...coreIds].some(core => path === core || path.startsWith(`${core}.`))
        || [...legacySkillPaths].some(legacyPath => path === legacyPath || path.startsWith(`${legacyPath}.`))
        || ["attributes.body", "attributes.mind", "attributes.soul"].some(legacy => path === legacy || path.startsWith(legacy + "."))
        || skills.some(skill => path === `skills.${skill.key}.proficientLevel` || path === `skills.${skill.key}.opposed`)
        || attributes.some(attribute => path === `attributes.${attribute.key}`)
        || ["combat.defense", "combat.movement", "combat.desl", "combat.ddr", "combat.mb"].includes(path)
        || path === "encumbrance.current" || path === "token.img" || path === "token.border"
        || path === "identity.name" || path.startsWith("identity.portrait.") || path.startsWith("identity.token.")) continue;

      const raw = getPath(actor.system ?? {}, path);
      if (raw === undefined || raw === null || typeof raw === "object") continue;
      const id = `system.${path}`;
      const override = byId.get(id) ?? {};
      const type = typeof raw === "number" ? "number" : typeof raw === "boolean" ? "boolean" : "text";
      const label = path.split(".").map(part => part.replace(/[-_]/g, " ")).join(" · ");
      // Keep origin:"native" for compatibility with the existing registry
      // contract; category:"external" identifies paths discovered in Actor.system.
      value.push({
        id,
        label: String(override.label ?? label).slice(0, 48),
        category: "external",
        type,
        key: safeAliasKey(override.key ?? path) || path,
        targetPath: path,
        defaultKey: path,
        defaultLabel: label,
        origin: "native",
        legacyKeys: Array.isArray(override.legacyKeys)
          ? override.legacyKeys.filter(key => safeAliasKey(key))
          : []
      });
    }

    nativeCache.set(actor, { source: saved, revision, value });
    return value;
  };

  const getAliasDefinitions = actor => {
    if (!actor || typeof actor !== "object") return [];
    const stored = actor.getFlag?.("nexus", "aliases") ?? emptyAliases;
    const cached = aliasCache.get(actor);
    if (cached?.source === stored) return cached.value;

    const seen = new Set();
    const value = (Array.isArray(stored) ? stored : [])
      .map(normalizeAliasDefinition)
      .filter(alias => {
        if (!alias || seen.has(alias.key)) return false;
        seen.add(alias.key);
        return true;
      })
      .sort((a, b) => b.key.length - a.key.length);
    aliasCache.set(actor, { source: stored, value });
    return value;
  };

  const getCustomAliasData = actor => actor?.getFlag?.("nexus", "customData") ?? {};

  return Object.freeze({
    getNativePropertyDefinitions,
    getAliasDefinitions,
    getCustomAliasData,
    invalidateNativePropertyCache,
    invalidateAliasDefinitionCache
  });
}
