import test from "node:test";
import assert from "node:assert/strict";
import { createActorPropertyDefinitionProvider } from "../scripts/core/actor-property-definitions.js";
import { normalizeActorAliasDefinition } from "../scripts/core/actor-aliases.js";

const safeAliasKey = value => {
  const key = String(value ?? "").trim().replace(/^(?:actor\.|system\.)+/, "");
  return /^[a-zA-Z][a-zA-Z0-9_-]*(?:\.[a-zA-Z][a-zA-Z0-9_-]*)*$/.test(key)
    && !key.split(".").some(part => ["__proto__", "prototype", "constructor"].includes(part))
    ? key : "";
};
const getPath = (root, path) => String(path ?? "").split(".").reduce((value, key) => value?.[key], root);
const collectPropertyPaths = actor => new Set([
  "attributes.for.value",
  "custom.rating",
  "custom.enabled",
  "custom.title",
  "custom.nested.value",
  "custom.object",
  "custom.list",
  "custom.null"
].filter(path => getPath(actor.system, path) !== undefined));
const createProvider = () => createActorPropertyDefinitionProvider({
  rulebookDefinitions: [
    { path: "attributes.for.value", label: "Força", type: "number", category: "attributes" },
    { path: "resources.pe.value", label: "Pontos de Esforço", type: "number", category: "resources" },
    { path: "metadata.list", label: "Lista", type: "array", category: "metadata" }
  ],
  rulebookPaths: ["attributes.for.value", "resources.pe.value"],
  skills: [{ key: "athletics", legacyKey: "athletic" }],
  attributes: [{ key: "for" }],
  collectPropertyPaths,
  getPath,
  normalizeAliasDefinition: raw => normalizeActorAliasDefinition(raw, () => "generated-id"),
  safeAliasKey
});
const actorWithFlags = flags => ({
  system: {},
  _stats: { modifiedTime: 1 },
  getFlag: (scope, key) => flags[key]
});

test("provider compõe schema Core e propriedades escalares externas do Actor", () => {
  const provider = createProvider();
  const actor = actorWithFlags({ nativeProperties: [] });
  actor.system = {
    attributes: { for: { value: 4 } },
    custom: {
      rating: 3,
      enabled: false,
      title: "Veterano",
      nested: { value: 8 },
      object: { internal: "omitido" },
      list: ["a", 2, false],
      null: null
    }
  };
  const definitions = provider.getNativePropertyDefinitions(actor);
  assert.equal(definitions.find(item => item.id === "core.rulebook.attributes-for-value").label, "Força");
  assert.equal(definitions.some(item => item.id === "system.custom.rating" && !("type" in item)), true);
  assert.equal(definitions.find(item => item.id === "system.custom.rating").origin, "native");
  assert.equal(definitions.find(item => item.id === "system.custom.rating").category, "external");
  assert.equal(definitions.some(item => item.id === "system.custom.enabled" && !("type" in item)), true);
  assert.equal(definitions.some(item => item.id === "system.custom.title" && !("type" in item)), true);
  assert.equal(definitions.some(item => item.id === "system.custom.nested.value"), true);
  assert.equal(definitions.some(item => item.id === "system.custom.object"), false);
  assert.equal(definitions.some(item => item.id === "system.custom.list"), true);
  assert.equal(definitions.some(item => item.id === "system.custom.null"), true);
  assert.equal(definitions.some(item => item.id === "system.attributes.for.value"), false);
  assert.equal(definitions.some(item => item.id === "system.metadata.list"), false);
});

test("provider aplica overrides nativos sem permitir alterar o destino Core", () => {
  const provider = createProvider();
  const base = provider.getNativePropertyDefinitions(null);
  const coreId = base[0].id;
  const actor = actorWithFlags({
    nativeProperties: [{ id: coreId, key: "custom.alias", targetPath: "custom.changed", label: "Força ajustada" }]
  });
  actor.system = { custom: { alias: 7 } };
  const definition = provider.getNativePropertyDefinitions(actor)[0];
  assert.equal(definition.key, "custom.alias");
  assert.equal(definition.targetPath, "attributes.for.value");
  assert.equal(definition.label, "Força ajustada");
  assert.equal(definition.origin, "native");
});

test("provider filtra caminhos legados e estruturais já cobertos pelo Core", () => {
  const provider = createProvider();
  const actor = actorWithFlags({ nativeProperties: [] });
  actor.system = { custom: { rating: 2 } };
  const original = collectPropertyPaths;
  const paths = new Set([
    "attributes.for.value", "skills.athletic", "skills.athletic.value",
    "attributes.body", "combat.defense", "encumbrance.current", "identity.name",
    "identity.token.img", "custom.rating"
  ]);
  const customProvider = createActorPropertyDefinitionProvider({
    rulebookDefinitions: [{ path: "attributes.for.value", label: "Força", type: "number" }],
    skills: [{ key: "athletics", legacyKey: "athletic" }],
    attributes: [{ key: "for" }],
    collectPropertyPaths: () => paths,
    getPath,
    normalizeAliasDefinition: raw => raw,
    safeAliasKey
  });
  const ids = customProvider.getNativePropertyDefinitions(actor).map(item => item.id);
  assert.deepEqual(ids, ["core.rulebook.attributes-for-value", "system.custom.rating"]);
  assert.equal(original(actor).has("custom.rating"), true);
});

test("provider normaliza aliases, remove chaves duplicadas e prioriza caminhos mais específicos", () => {
  const provider = createProvider();
  const aliases = [
    { id: "parent", category: "custom", key: "custom.energy", type: "number", label: "Energia" },
    { id: "child", category: "custom", key: "custom.energy.bonus", type: "number", label: "Bônus" },
    { id: "duplicate", category: "custom", key: "custom.energy", type: "number", label: "Duplicado" },
    { id: "unsafe", category: "custom", key: "custom.__proto__.value", type: "number" }
  ];
  const actor = actorWithFlags({ aliases });
  const result = provider.getAliasDefinitions(actor);
  assert.deepEqual(result.map(item => item.id), ["child", "parent"]);
  assert.deepEqual(result[1].legacyKeys, []);
});

test("provider mantém cache por Actor e invalida apenas a fonte solicitada", () => {
  const provider = createProvider();
  const aliases = [{ id: "a", category: "custom", key: "custom.energy", type: "number" }];
  const actor = actorWithFlags({ aliases, nativeProperties: [] });
  actor.system = { custom: { rating: 1 } };
  const firstAliases = provider.getAliasDefinitions(actor);
  const firstNative = provider.getNativePropertyDefinitions(actor);
  assert.equal(provider.getAliasDefinitions(actor), firstAliases);
  assert.equal(provider.getNativePropertyDefinitions(actor), firstNative);
  provider.invalidateAliasDefinitionCache(actor);
  assert.notEqual(provider.getAliasDefinitions(actor), firstAliases);
  assert.equal(provider.getNativePropertyDefinitions(actor), firstNative);
  provider.invalidateNativePropertyCache(actor);
  assert.notEqual(provider.getNativePropertyDefinitions(actor), firstNative);
});

test("provider atualiza a definição nativa quando a revisão ou o flag muda", () => {
  const provider = createProvider();
  const coreId = provider.getNativePropertyDefinitions(null)[0].id;
  const flags = { nativeProperties: [] };
  const actor = {
    system: { custom: { rating: 1 } },
    _stats: { modifiedTime: 1 },
    getFlag: (_scope, key) => flags[key]
  };
  const first = provider.getNativePropertyDefinitions(actor);
  assert.equal(first.some(item => item.id === "system.custom.rating"), true);

  actor.system.custom.title = "Explorador";
  actor._stats.modifiedTime = 2;
  const second = provider.getNativePropertyDefinitions(actor);
  assert.notEqual(second, first);
  assert.equal(second.some(item => item.id === "system.custom.title"), true);

  flags.nativeProperties = [{ id: coreId, key: "custom.might" }];
  actor._stats.modifiedTime = 3;
  const third = provider.getNativePropertyDefinitions(actor);
  assert.equal(third[0].key, "custom.might");
  assert.notEqual(third, second);
});

test("provider lê os flags existentes sem inventar armazenamento alternativo", () => {
  const provider = createProvider();
  const customData = { custom: { energy: 0 } };
  const actor = actorWithFlags({ customData });
  assert.equal(provider.getCustomAliasData(actor), customData);
  assert.deepEqual(provider.getCustomAliasData(null), {});
});

test("provider exige as dependências de domínio necessárias", () => {
  assert.throws(() => createActorPropertyDefinitionProvider(), /Dependência obrigatória/);
});
