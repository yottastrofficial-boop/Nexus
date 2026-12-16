import test from "node:test";
import assert from "node:assert/strict";
import { createActorPropertyDefinitionProvider } from "../scripts/core/actor-property-definitions.js";
import { createActorPropertyReadModel } from "../scripts/core/property-read-model.js";
import {
  getActorAliasCustomValue,
  normalizeActorAliasDefinition,
  resolveActorAliasPath,
  isSafeActorAliasKey
} from "../scripts/core/actor-aliases.js";
import { createNexusPropertyResolver } from "../scripts/core/property-resolver.js";
import {
  NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
  getNexusRulebookPropertyValue
} from "../scripts/core/property-schema.js";
import {
  normalizeNexusFormulaIdentifier,
  normalizeNexusPropertyPath
} from "../scripts/core/property-paths.js";
import { evaluateNexusExpression } from "../scripts/core/formula-engine.js";
import { buildPropertyPickerCatalog } from "../scripts/core/property-catalog.js";

const getPath = (root, path) =>
  String(path ?? "").split(".").reduce((value, key) => value?.[key], root);

const collectPropertyPaths = actor => {
  const paths = new Set();
  const visit = (value, prefix = "", depth = 0) => {
    if (!value || typeof value !== "object" || Array.isArray(value) || depth > 8) return;
    for (const [key, child] of Object.entries(value)) {
      if (["__proto__", "prototype", "constructor", "_id", "id", "uuid", "flags"].includes(key)) continue;
      const path = prefix ? prefix + "." + key : key;
      if (child === null || ["string", "number", "boolean"].includes(typeof child) || Array.isArray(child)) paths.add(path);
      else visit(child, path, depth + 1);
    }
  };
  visit(actor?.system ?? {});
  for (const definition of NEXUS_RULEBOOK_PROPERTY_DEFINITIONS) paths.add(definition.path);
  for (const path of ["identity.portrait.img", "identity.token.img", "identity.token.border"]) paths.add(path);
  return paths;
};

function createIntegratedModel(actor) {
  const provider = createActorPropertyDefinitionProvider({
    rulebookDefinitions: NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
    collectPropertyPaths,
    getPath,
    normalizeAliasDefinition: alias => normalizeActorAliasDefinition(alias, () => "generated-alias"),
    safeAliasKey: isSafeActorAliasKey
  });

  const getAliases = owner => [
    ...provider.getNativePropertyDefinitions(owner),
    ...provider.getAliasDefinitions(owner)
  ];

  const resolveAlias = (owner, path) => {
    const normalized = normalizeNexusPropertyPath(path);
    const match = resolveActorAliasPath(getAliases(owner), normalized, normalizeNexusPropertyPath);
    if (match.ambiguous) return { path: "", alias: null, suffix: "", ambiguous: true };
    if (!match.alias) return { path: normalized, alias: null, suffix: "", ambiguous: false };
    const target = match.alias.targetPath
      ? [match.alias.targetPath, match.suffix].filter(Boolean).join(".")
      : "";
    return { path: target, alias: match.alias, suffix: match.suffix, ambiguous: false };
  };

  const resolver = createNexusPropertyResolver({
    evaluateExpression: evaluateNexusExpression,
    resolveFormulaIdentifier: normalizeNexusFormulaIdentifier,
    normalizePropertyPath: normalizeNexusPropertyPath,
    getDefaultTokenImage: () => "default-token.webp",
    getPath,
    getRulebookPropertyValue: getNexusRulebookPropertyValue,
    resolveAliasPath: resolveAlias,
    getCustomAliasValue: (owner, alias) =>
      getActorAliasCustomValue(provider.getCustomAliasData(owner), alias),
    evaluateAliasExpression: () => null
  });

  const nativeDefinitions = provider.getNativePropertyDefinitions(actor);
  const customDefinitions = provider.getAliasDefinitions(actor);
  const paths = [...collectPropertyPaths(actor)];
  const model = createActorPropertyReadModel({
    actor,
    coreDefinitions: NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
    nativeDefinitions,
    customDefinitions,
    externalPaths: paths,
    rollAliases: [],
    buildCatalog: buildPropertyPickerCatalog,
    resolveValue: path => resolver.resolve(actor, path),
    resolveAliasPath: path => resolveAlias(actor, path),
    getAliasRawValue: (owner, alias) => alias.targetPath
      ? getPath(owner?.system ?? {}, alias.targetPath)
      : getActorAliasCustomValue(provider.getCustomAliasData(owner), alias)
  });

  return { model, provider };
}

test("integra schema, definições do Actor, resolver e catálogo sem gravar dados", () => {
  const flags = {
    nativeProperties: [],
    aliases: [
      {
        id: "custom-focus",
        key: "custom.focus",
        label: "Foco",
        category: "custom",
        type: "attribute"
      }
    ],
    customData: {
      custom: { focus: { value: 0, max: 10 } }
    }
  };
  const actor = {
    name: "Personagem de teste",
    system: {
      attributes: { for: { value: 4 } },
      resources: { pv: { value: 0, max: 12 } },
      custom: { enabled: false, rating: 3 }
    },
    getFlag: (_scope, key) => flags[key]
  };
  const before = JSON.stringify({ system: actor.system, flags });
  const { model } = createIntegratedModel(actor);

  const pv = model.getByPath("resources.pv.value");
  const enabled = model.getByPath("custom.enabled");
  const focus = model.getByPath("custom.focus");
  const virtualToken = model.getByPath("identity.token.img");

  assert.equal(pv.value, 0);
  assert.equal(pv.hasValue, true);
  assert.equal(enabled.value, false);
  assert.equal(enabled.hasValue, true);
  assert.equal(focus.value, 0);
  assert.equal(focus.hasValue, true);
  assert.deepEqual(focus.destination, { kind: "customData", path: "custom.focus.value" });
  assert.equal(virtualToken.virtual, true);
  assert.deepEqual(virtualToken.destination, {
    kind: "actorData",
    path: "prototypeToken.texture.src"
  });
  assert.ok(model.catalog.entries.some(entry => entry.path === "custom.focus"));
  assert.equal(JSON.stringify({ system: actor.system, flags }), before);
});

test("mantém o destino de atributo nativo como valor interno, não como objeto inteiro", () => {
  const actor = {
    system: { attributes: { for: { value: 6 } } },
    getFlag: (_scope, key) => key === "nativeProperties" ? [] : []
  };
  const { model } = createIntegratedModel(actor);
  const strength = model.getByPath("attributes.for.value");

  assert.equal(strength.value, 6);
  assert.equal(strength.destination.kind, "actorSystem");
  assert.equal(strength.destination.path, "attributes.for.value");
});

test("a composição não expõe aliases legados ambíguos como destinos graváveis", () => {
  const flags = {
    nativeProperties: [],
    aliases: [
      { id: "first", key: "custom.first", legacyKeys: ["legacy.power"], label: "Primeiro", type: "number" },
      { id: "second", key: "custom.second", legacyKeys: ["legacy.power"], label: "Segundo", type: "number" }
    ],
    customData: { custom: { first: 1, second: 2 } }
  };
  const actor = {
    system: {},
    getFlag: (_scope, key) => flags[key]
  };
  const { model } = createIntegratedModel(actor);
  const first = model.getByPath("custom.first");
  const second = model.getByPath("custom.second");

  assert.equal(first.destination.kind, "customData");
  assert.equal(second.destination.kind, "customData");
  assert.equal(model.getByPath("legacy.power"), null);
});
