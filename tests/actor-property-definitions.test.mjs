import test from "node:test";
import assert from "node:assert/strict";
import { createActorPropertyDefinitionProvider } from "../scripts/core/actor-property-definitions.js";

const getPath = (root, path) => String(path ?? "").split(".").reduce((value, key) => value?.[key], root);
const safeAliasKey = value => {
  const key = String(value ?? "").trim().replace(/^(?:actor\.|system\.)+/, "");
  return key && key.split(".").every(part => /^[a-zA-Z][a-zA-Z0-9_-]*$/.test(part)
    && !["__proto__", "prototype", "constructor"].includes(part)) ? key : "";
};

const createProvider = (overrides = {}) => createActorPropertyDefinitionProvider({
  rulebookDefinitions: [
    { path: "resources.pv.value", label: "PV", type: "number", category: "resources" },
    { path: "conditions", label: "Condições", type: "array", category: "conditions" }
  ],
  skills: [{ key: "athletics", legacyKey: "athletism" }],
  attributes: [{ key: "for" }],
  collectPropertyPaths: actor => Object.keys(actor.system ?? {}),
  getPath,
  normalizeAliasDefinition: alias => { const key = safeAliasKey(alias?.key); return key ? { ...alias, key } : null; },
  safeAliasKey,
  ...overrides
});

test("mantém as definições nativas canônicas e exclui campos do tipo array do editor", () => {
  const provider = createProvider();
  const actor = { system: {}, getFlag: () => [] };
  const definitions = provider.getNativePropertyDefinitions(actor);

  assert.equal(definitions.length, 1);
  assert.equal(definitions[0].id, "core.rulebook.resources-pv-value");
  assert.equal(definitions[0].key, "resources.pv.value");
  assert.equal(definitions[0].targetPath, "resources.pv.value");
  assert.equal(definitions[0].origin, "native");
});

test("descobre valores externos escalares sem perder zero e false", () => {
  const provider = createProvider({
    collectPropertyPaths: () => ["moduleData.zero", "moduleData.enabled", "moduleData.nullValue", "moduleData.object"],
  });
  const actor = {
    system: { moduleData: { zero: 0, enabled: false, nullValue: null, object: { nested: 1 } } },
    getFlag: () => []
  };
  const definitions = provider.getNativePropertyDefinitions(actor);

  assert.equal(definitions.find(item => item.key === "moduleData.zero")?.type, "number");
  assert.equal(definitions.find(item => item.key === "moduleData.enabled")?.type, "boolean");
  assert.equal(definitions.some(item => item.key === "moduleData.nullValue"), false);
  assert.equal(definitions.some(item => item.key === "moduleData.object"), false);
});

test("não duplica caminhos centrais, campos derivados ou caminhos legados de perícia", () => {
  const provider = createProvider({
    collectPropertyPaths: () => [
      "resources.pv.value",
      "skills.athletism.value",
      "skills.athletics.proficientLevel",
      "attributes.for",
      "combat.defense",
      "custom.rating"
    ]
  });
  const actor = { system: { custom: { rating: 1 } }, getFlag: () => [] };
  const keys = provider.getNativePropertyDefinitions(actor).map(item => item.key);

  assert.equal(keys.filter(key => key === "resources.pv.value").length, 1);
  assert.equal(keys.includes("skills.athletism.value"), false);
  assert.equal(keys.includes("skills.athletics.proficientLevel"), false);
  assert.equal(keys.includes("attributes.for"), false);
  assert.equal(keys.includes("combat.defense"), false);
  assert.equal(keys.includes("custom.rating"), true);
});

test("normaliza aliases, remove duplicatas e mantém o prefixo mais específico primeiro", () => {
  const provider = createProvider();
  const aliases = [
    { id: "short", key: "custom" },
    { id: "nested", key: "custom.focus" },
    { id: "duplicate", key: "custom.focus" },
    { id: "unsafe", key: "custom.constructor" }
  ];
  const actor = { getFlag: (_scope, key) => key === "aliases" ? aliases : [] };
  const result = provider.getAliasDefinitions(actor);

  assert.deepEqual(result.map(item => item.id), ["nested", "short"]);
  assert.equal(result[0].key, "custom.focus");
});

test("permite invalidar caches após atualização de flags do Actor", () => {
  const provider = createProvider();
  const aliases = [{ id: "first", key: "custom.first" }];
  const nativeProperties = [];
  const actor = {
    system: { custom: { score: 1 } },
    getFlag: (_scope, key) => key === "aliases" ? aliases : nativeProperties
  };
  const firstNative = provider.getNativePropertyDefinitions(actor);
  const firstAliases = provider.getAliasDefinitions(actor);

  aliases[0] = { id: "second", key: "custom.second" };
  assert.equal(provider.getAliasDefinitions(actor), firstAliases);
  provider.invalidateAliasDefinitionCache(actor);
  assert.equal(provider.getAliasDefinitions(actor)[0].id, "second");

  actor.system.custom.score = 2;
  assert.equal(provider.getNativePropertyDefinitions(actor), firstNative);
  provider.invalidateNativePropertyCache(actor);
  assert.notEqual(provider.getNativePropertyDefinitions(actor), firstNative);
});

test("exige as dependências de leitura para impedir provider parcialmente configurado", () => {
  assert.throws(() => createActorPropertyDefinitionProvider(), /collectPropertyPaths/);
});
