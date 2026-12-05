import test from "node:test";
import assert from "node:assert/strict";
import { resolveActorAliasPath, normalizeActorAliasDefinition, createActorAliasDefaultValue } from "../scripts/core/actor-aliases.js";
import { normalizeNexusPropertyPath } from "../scripts/core/property-paths.js";

const getPath = (root, path) => String(path ?? "").split(".").reduce((value, key) => value?.[key], root);
const normalize = value => String(value ?? "").trim().replace(/^(?:actor\\.)?system\\./, "").replace(/^actor\\./, "");

test("resolve atributo nativo para o campo value sem substituir o objeto", () => {
  const alias = { key: "attributes.power", targetPath: "attributes.for" };
  const actor = { system: { attributes: { for: { value: 7, name: "Força" } } } };
  assert.deepEqual(resolveActorAliasPath(actor, "attributes.power.value", {
    aliases: [alias], normalizePropertyPath: normalize, getPath
  }), { path: "attributes.for.value", alias, suffix: "value" });
});

test("resolve atributo legado escalar para o próprio destino", () => {
  const alias = { key: "attributes.power", targetPath: "attributes.for" };
  const actor = { system: { attributes: { for: 7 } } };
  assert.equal(resolveActorAliasPath(actor, "attributes.power.value", {
    aliases: [alias], normalizePropertyPath: normalize, getPath
  }).path, "attributes.for");
});

test("mantém metadados de atributo como campos virtuais", () => {
  const alias = { key: "attributes.power", targetPath: "attributes.for" };
  const actor = { system: { attributes: { for: { value: 7 } } } };
  for (const suffix of ["name", "exib", "exibicao", "checkbonus", "roll"]) {
    const result = resolveActorAliasPath(actor, `attributes.power.${suffix}`, {
      aliases: [alias], normalizePropertyPath: normalize, getPath
    });
    assert.equal(result.path, "");
    assert.equal(result.suffix, suffix);
  }
});

test("resolve campos de recurso conforme a estrutura física disponível", () => {
  const alias = { key: "resources.energy", targetPath: "resources.pe" };
  const actor = { system: { resources: { pe: { value: 9, max: 12 } } } };
  const options = { aliases: [alias], normalizePropertyPath: normalize, getPath };
  assert.equal(resolveActorAliasPath(actor, "resources.energy.value", options).path, "resources.pe.value");
  assert.equal(resolveActorAliasPath(actor, "resources.energy.max", options).path, "resources.pe.max");
  assert.equal(resolveActorAliasPath(actor, "resources.energy.percentage", options).path, "resources.pe");
  for (const suffix of ["name", "exib", "exibicao"]) {
    assert.equal(resolveActorAliasPath(actor, `resources.energy.${suffix}`, options).path, "");
  }
});

test("resolve chaves legadas preservadas e retorna o sufixo correto", () => {
  const alias = { key: "attributes.power", legacyKeys: ["attribute.might"], targetPath: "attributes.for" };
  const result = resolveActorAliasPath({ system: { attributes: { for: { value: 5 } } } }, "attribute.might.value", {
    aliases: [alias], normalizePropertyPath: normalize, getPath
  });
  assert.equal(result.alias, alias);
  assert.equal(result.suffix, "value");
  assert.equal(result.path, "attributes.for.value");
});

test("aliases personalizados sem destino físico mantêm a resolução virtual", () => {
  const alias = { key: "custom.enabled", targetPath: "" };
  const result = resolveActorAliasPath({}, "custom.enabled", {
    aliases: [alias], normalizePropertyPath: normalize, getPath
  });
  assert.equal(result.path, "");
  assert.equal(result.alias, alias);
  assert.equal(result.suffix, "");
});

test("não encontra aliases quando o caminho não corresponde", () => {
  const result = resolveActorAliasPath({}, "resources.pm.value", {
    aliases: [{ key: "resources.pe" }],
    normalizePropertyPath: normalize, getPath
  });
  assert.deepEqual(result, { path: "resources.pm.value", alias: null, suffix: "" });
});

test("exige as dependências de resolução explicitamente", () => {
  assert.throws(() => resolveActorAliasPath({}, "x"), /Dependências obrigatórias/);
});


test("normaliza também chaves legadas singulares antes de comparar aliases", () => {
  const alias = {
    key: "attributes.power",
    legacyKeys: ["attribute.might"],
    targetPath: "attributes.for"
  };
  const result = resolveActorAliasPath(
    { system: { attributes: { for: { value: 6 } } } },
    "attribute.might.value",
    { aliases: [alias], normalizePropertyPath: normalizeNexusPropertyPath, getPath }
  );
  assert.equal(result.alias, alias);
  assert.equal(result.suffix, "value");
  assert.equal(result.path, "attributes.for.value");
});

test("alias não fixa tipo primitivo e aceita valores determinados em tempo de execução", () => {
  const alias = normalizeActorAliasDefinition({
    id: "dynamic",
    category: "custom",
    key: "custom.dynamic",
    label: "Dinâmica",
    type: "number"
  }, () => "generated");

  assert.equal("type" in alias, false);
  assert.equal(createActorAliasDefaultValue(alias), null);
  assert.equal(alias.category, "custom");
});

test("alias raiz aponta para value quando o destino recebe um objeto com value", () => {
  const alias = { key: "custom.power", targetPath: "attributes.for" };
  const actor = { system: { attributes: { for: { value: 8, name: "Força" } } } };
  assert.equal(resolveActorAliasPath(actor, "custom.power", {
    aliases: [alias], normalizePropertyPath: normalize, getPath
  }).path, "attributes.for.value");
});
