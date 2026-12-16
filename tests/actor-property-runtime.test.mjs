import test from "node:test";
import assert from "node:assert/strict";
import { createNexusActorPropertyRuntime } from "../scripts/core/actor-property-runtime.js";
import { isSafeActorAliasKey, normalizeActorAliasDefinition } from "../scripts/core/actor-aliases.js";
import {
  NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
  getNexusRulebookPropertyValue
} from "../scripts/core/property-schema.js";
import { NEXUS_SKILLS, NEXUS_ATTRIBUTES } from "../scripts/core/skills.js";
import { normalizeNexusFormulaIdentifier, normalizeNexusPropertyPath } from "../scripts/core/property-paths.js";
import { evaluateNexusExpression, evaluateNexusFormula } from "../scripts/core/formula-engine.js";
import { buildPropertyPickerCatalog } from "../scripts/core/property-catalog.js";

const getPath = (root, path) => {
  const parts = String(path ?? "").split(".");
  if (!path || parts.some(part => ["__proto__", "prototype", "constructor"].includes(part))) return undefined;
  return parts.reduce((value, key) => value?.[key], root);
};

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

const createRuntime = () => createNexusActorPropertyRuntime({
  evaluateExpression: evaluateNexusExpression,
  evaluateFormula: evaluateNexusFormula,
  resolveFormulaIdentifier: normalizeNexusFormulaIdentifier,
  normalizePropertyPath: normalizeNexusPropertyPath,
  getDefaultTokenImage: actor => actor?.prototypeToken?.texture?.src ?? actor?.img ?? "default-token.webp",
  getRulebookPropertyValue: getNexusRulebookPropertyValue,
  rulebookDefinitions: NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
  skills: NEXUS_SKILLS,
  attributes: NEXUS_ATTRIBUTES,
  collectPropertyPaths,
  getPath,
  normalizeAliasDefinition: alias => normalizeActorAliasDefinition(alias, () => "generated-alias"),
  safeAliasKey: isSafeActorAliasKey
});

test("runtime compartilhado preserva a resolução contextual de propriedades", () => {
  const flags = {
    nativeProperties: [],
    aliases: [
      { id: "might", key: "attributes.might", label: "Poder", category: "attributes", type: "attribute", targetPath: "attributes.for" },
      { id: "focus", key: "custom.focus", label: "Foco", category: "custom", type: "attribute" }
    ],
    customData: { custom: { focus: { value: 0, max: 10 } } },
    propertyExpressions: { resources: { pv: { value: "{{ attributes.for.value + 2 }}" } } }
  };
  const actor = {
    system: {
      attributes: { for: { value: 5 } },
      resources: { pv: { value: 1, max: 12 } }
    },
    prototypeToken: { texture: { src: "token.webp" } },
    getFlag: (_scope, key) => flags[key]
  };
  const runtime = createRuntime();

  assert.equal(runtime.resolve(actor, "attributes.might.value").value, 5);
  assert.equal(runtime.resolveAliasPath(actor, "attributes.might.value").path, "attributes.for.value");
  assert.equal(runtime.resolve(actor, "custom.focus").value, 0);
  assert.equal(runtime.resolve(actor, "resources.pv.value").value, 7);
  assert.equal(runtime.resolve(actor, "identity.token.img").value, "token.webp");
});

test("runtime constrói read model e catálogo com a mesma resolução da ficha", () => {
  const flags = {
    nativeProperties: [],
    aliases: [{ id: "focus", key: "custom.focus", label: "Foco", category: "custom", type: "attribute" }],
    customData: { custom: { focus: { value: false } } }
  };
  const actor = {
    system: { custom: { enabled: false }, resources: { pv: { value: 0, max: 10 } } },
    getFlag: (_scope, key) => flags[key]
  };
  const runtime = createRuntime();
  const paths = [...collectPropertyPaths(actor), "custom.focus"];
  const model = runtime.createReadModel(actor, {
    externalPaths: paths,
    buildCatalog: buildPropertyPickerCatalog,
    rollAliases: []
  });

  assert.equal(model.getByPath("resources.pv.value").value, 0);
  assert.equal(model.getByPath("custom.enabled").value, false);
  assert.equal(model.getByPath("custom.focus").value, false);
  assert.deepEqual(model.getByPath("custom.focus").destination, {
    kind: "customData",
    path: "custom.focus.value"
  });
  assert.ok(model.catalog.entries.some(entry => entry.path === "custom.focus"));
});

test("runtime isola caches por Actor e invalida definições explicitamente", () => {
  const firstFlags = { nativeProperties: [], aliases: [], customData: {} };
  const secondFlags = { nativeProperties: [], aliases: [], customData: {} };
  const first = { system: { custom: { rating: 1 } }, getFlag: (_scope, key) => firstFlags[key] };
  const second = { system: { custom: { rating: 2 } }, getFlag: (_scope, key) => secondFlags[key] };
  const runtime = createRuntime();

  const firstDefinitions = runtime.getNativePropertyDefinitions(first);
  const secondDefinitions = runtime.getNativePropertyDefinitions(second);
  assert.notEqual(firstDefinitions, secondDefinitions);
  assert.equal(firstDefinitions.some(item => item.key === "custom.rating"), true);
  assert.equal(secondDefinitions.some(item => item.key === "custom.rating"), true);

  runtime.invalidateNativePropertyCache(first);
  assert.notEqual(runtime.getNativePropertyDefinitions(first), firstDefinitions);
  assert.equal(runtime.getNativePropertyDefinitions(second), secondDefinitions);
});

test("runtime protege aliases legados ambíguos e não retorna destino físico", () => {
  const flags = {
    nativeProperties: [],
    aliases: [
      { id: "first", key: "custom.first", legacyKeys: ["legacy.power"], label: "Primeiro", type: "number" },
      { id: "second", key: "custom.second", legacyKeys: ["legacy.power"], label: "Segundo", type: "number" }
    ],
    customData: { custom: { first: 1, second: 2 } }
  };
  const actor = { system: { legacy: { power: 99 } }, getFlag: (_scope, key) => flags[key] };
  const runtime = createRuntime();
  const result = runtime.resolve(actor, "legacy.power");
  const alias = runtime.resolveAliasPath(actor, "legacy.power");

  assert.equal(result.ambiguous, true);
  assert.equal(alias.ambiguous, true);
  assert.equal(alias.path, "");
});

test("runtime exige os adaptadores contextuais obrigatórios", () => {
  assert.throws(() => createNexusActorPropertyRuntime(), /evaluateExpression/);
});
