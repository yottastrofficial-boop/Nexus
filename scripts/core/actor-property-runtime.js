import { createActorPropertyDefinitionProvider, collectActorPropertyPaths } from "./actor-property-definitions.js";
import { createActorPropertyReadModel } from "./property-read-model.js";
import {
  getActorAliasCustomValue,
  resolveActorAliasPath
} from "./actor-aliases.js";
import { createNexusPropertyResolver } from "./property-resolver.js";

const defaultGetPath = (object, path) => {
  const parts = String(path ?? "").split(".");
  if (!path || parts.some(part => !part || ["__proto__", "prototype", "constructor"].includes(part))) {
    return undefined;
  }
  return parts.reduce((value, key) => value?.[key], object);
};

/**
 * Compose the NEXUS Actor property runtime once and keep Actor-scoped
 * definition caches in a WeakMap. Sheet and non-UI consumers share the same
 * contextual resolver, alias destinations and read-model construction.
 */
export function createNexusActorPropertyRuntime({
  evaluateExpression,
  evaluateFormula,
  resolveFormulaIdentifier,
  normalizePropertyPath,
  getDefaultTokenImage,
  getRulebookPropertyValue,
  rulebookDefinitions = [],
  skills = [],
  attributes = [],
  collectPropertyPaths,
  getPath = defaultGetPath,
  normalizeAliasDefinition,
  safeAliasKey
} = {}) {
  const required = {
    evaluateExpression,
    evaluateFormula,
    resolveFormulaIdentifier,
    normalizePropertyPath,
    getDefaultTokenImage,
    getRulebookPropertyValue,
    normalizeAliasDefinition,
    safeAliasKey
  };
  for (const [name, dependency] of Object.entries(required)) {
    if (typeof dependency !== "function") {
      throw new TypeError("Dependência obrigatória do runtime de propriedades: " + name);
    }
  }

  const collectPaths = typeof collectPropertyPaths === "function"
    ? collectPropertyPaths
    : actor => collectActorPropertyPaths(actor, {
      rulebookPaths: rulebookDefinitions.map(definition => definition.path),
      virtualPaths: ["identity.portrait.img", "identity.token.img", "identity.token.border"]
    });

  const providers = new WeakMap();
  const getProvider = actor => {
    if (!actor || (typeof actor !== "object" && typeof actor !== "function")) {
      throw new TypeError("Actor válido é obrigatório para consultar propriedades.");
    }
    let provider = providers.get(actor);
    if (!provider) {
      provider = createActorPropertyDefinitionProvider({
        rulebookDefinitions,
        skills,
        attributes,
        collectPropertyPaths: collectPaths,
        getPath,
        normalizeAliasDefinition,
        safeAliasKey
      });
      providers.set(actor, provider);
    }
    return provider;
  };

  const getNativePropertyDefinitions = actor => getProvider(actor).getNativePropertyDefinitions(actor);
  const getAliasDefinitions = actor => getProvider(actor).getAliasDefinitions(actor);
  const getCustomAliasData = actor => getProvider(actor).getCustomAliasData(actor);
  const invalidateNativePropertyCache = actor => providers.get(actor)?.invalidateNativePropertyCache(actor);
  const invalidateAliasDefinitionCache = actor => providers.get(actor)?.invalidateAliasDefinitionCache(actor);

  const resolveAliasPath = (actor, path) => {
    const provider = getProvider(actor);
    const nativeAliases = provider.getNativePropertyDefinitions(actor)
      // Auto-discovered external paths are ordinary source paths, not alias
      // declarations; they must not mask an ambiguous legacy alias claim.
      .filter(definition => !(definition.category === "external" && definition.key === definition.targetPath));
    const aliases = [...nativeAliases, ...provider.getAliasDefinitions(actor)];
    const lookupPath = normalizePropertyPath(path);
    const match = resolveActorAliasPath(aliases, lookupPath, normalizePropertyPath);
    if (match.ambiguous) return { path: "", alias: null, suffix: "", ambiguous: true };
    const alias = match.alias;
    if (!alias) return { path, alias: null, suffix: "", ambiguous: false };

    const suffix = match.suffix;
    let targetPath = alias.targetPath
      ? [alias.targetPath, suffix].filter(Boolean).join(".")
      : "";

    if (alias.targetPath && alias.type === "attribute") {
      if (suffix === "value") {
        const target = getPath(actor?.system ?? {}, alias.targetPath);
        targetPath = target && typeof target === "object" && Object.hasOwn(target, "value")
          ? alias.targetPath + ".value"
          : alias.targetPath;
      } else if (["name", "exib", "exibicao", "checkbonus", "roll"].includes(suffix)) {
        targetPath = "";
      }
    }

    if (alias.targetPath && alias.type === "resource") {
      if (["value", "max"].includes(suffix)) {
        const target = getPath(actor?.system ?? {}, alias.targetPath);
        targetPath = target && typeof target === "object" && Object.hasOwn(target, suffix)
          ? alias.targetPath + "." + suffix
          : (suffix === "value" ? alias.targetPath : "");
      } else if (suffix === "percentage") {
        targetPath = alias.targetPath;
      } else if (["name", "exib", "exibicao"].includes(suffix)) {
        targetPath = "";
      }
    }

    return { path: targetPath, alias, suffix, ambiguous: false };
  };

  let resolver;
  const evaluateAliasExpression = (actor, expression, depth = 0) => {
    if (depth > 8) return null;
    return evaluateFormula(expression, identifier =>
      resolver.resolve(actor, resolveFormulaIdentifier(identifier), depth + 1).value
    );
  };

  resolver = createNexusPropertyResolver({
    evaluateExpression,
    resolveFormulaIdentifier,
    normalizePropertyPath,
    getDefaultTokenImage,
    getPath,
    getRulebookPropertyValue,
    resolveAliasPath,
    getCustomAliasValue: (actor, alias) =>
      getActorAliasCustomValue(getCustomAliasData(actor), alias),
    evaluateAliasExpression
  });

  const createReadModel = (actor, {
    buildCatalog,
    rollAliases = [],
    externalPaths
  } = {}) => {
    const provider = getProvider(actor);
    const nativeDefinitions = provider.getNativePropertyDefinitions(actor);
    const customDefinitions = provider.getAliasDefinitions(actor);
    const paths = Array.isArray(externalPaths)
      ? externalPaths
      : [...collectPaths(actor)];
    const getAliasRawValue = (owner, alias) => {
      if (alias?.targetPath) {
        const path = String(alias.targetPath).replace(/^system\./, "");
        const root = path === "name" || path === "img" || path.startsWith("prototypeToken.")
          ? owner
          : owner?.system;
        return getPath(root, path);
      }
      return getActorAliasCustomValue(provider.getCustomAliasData(owner), alias);
    };

    return createActorPropertyReadModel({
      actor,
      coreDefinitions: rulebookDefinitions,
      nativeDefinitions,
      customDefinitions,
      externalPaths: paths,
      rollAliases,
      buildCatalog,
      resolveValue: path => resolver.resolve(actor, path),
      resolveAliasPath: path => resolveAliasPath(actor, path),
      getAliasRawValue
    });
  };

  return Object.freeze({
    getNativePropertyDefinitions,
    getAliasDefinitions,
    getCustomAliasData,
    invalidateNativePropertyCache,
    invalidateAliasDefinitionCache,
    resolveAliasPath,
    evaluateAliasExpression,
    resolve: resolver.resolve,
    normalizePropertyPath,
    collectPropertyPaths: collectPaths,
    createReadModel
  });
}
