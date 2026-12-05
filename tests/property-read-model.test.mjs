import test from "node:test";
import assert from "node:assert/strict";
import { createActorPropertyReadModel } from "../scripts/core/property-read-model.js";

const buildCatalog = options => ({ entries: options.paths, options });
const makeModel = ({ actor = { system: {} }, definitions = [], aliases = [], values = {} } = {}) =>
  createActorPropertyReadModel({
    actor,
    coreDefinitions: definitions,
    customDefinitions: aliases,
    externalPaths: [],
    buildCatalog,
    resolveAliasPath: path => { const alias = aliases.find(item => item.key === path) ?? null; return { path: alias ? (alias.targetPath ?? "") : path, alias, suffix: "" }; },
    getAliasRawValue: (_actor, alias) => values[`$alias:${alias.key}`] ?? null,
    resolveValue: path => values[path] ?? { path, value: actor.system?.[path] }
  });

test("compõe identidade, origem e destino sem declarar tipo para a propriedade", () => {
  const model = makeModel({
    definitions: [{
      id: "nexus.core.strength",
      path: "attributes.for.value",
      label: "Força",
      category: "attributes",
      type: "number"
    }],
    values: {
      "attributes.for.value": {
        path: "attributes.for.value",
        sourcePath: "attributes.for.value",
        value: 7
      }
    }
  });

  const strength = model.getByPath("attributes.for.value");
  assert.equal(strength.label, "Força");
  assert.equal(strength.value, 7);
  assert.equal(strength.hasValue, true);
  assert.equal("type" in strength, false);
  assert.deepEqual(strength.destination, {
    kind: "actorSystem",
    path: "attributes.for.value"
  });
});

test("preserva valores dinâmicos sem coerção, incluindo zero, false e texto", () => {
  const model = makeModel({
    definitions: [
      { id: "a", path: "custom.zero", label: "Zero" },
      { id: "b", path: "custom.enabled", label: "Ativo" },
      { id: "c", path: "custom.title", label: "Título" }
    ],
    values: {
      "custom.zero": { path: "custom.zero", value: 0 },
      "custom.enabled": { path: "custom.enabled", value: false },
      "custom.title": { path: "custom.title", value: "Veterano" }
    }
  });

  assert.equal(model.getByPath("custom.zero").value, 0);
  assert.equal(model.getByPath("custom.zero").hasValue, true);
  assert.equal(model.getByPath("custom.enabled").value, false);
  assert.equal(model.getByPath("custom.enabled").hasValue, true);
  assert.equal(model.getByPath("custom.title").value, "Veterano");
  assert.equal(model.list.every(entry => !("type" in entry)), true);
});

test("distingue propriedade sem valor de valores vazios válidos", () => {
  const model = makeModel({
    definitions: [
      { id: "empty", path: "custom.empty", label: "Vazio" },
      { id: "missing", path: "custom.missing", label: "Ausente" }
    ],
    values: {
      "custom.empty": { path: "custom.empty", value: "" },
      "custom.missing": { path: "custom.missing", value: undefined }
    }
  });

  assert.equal(model.getByPath("custom.empty").hasValue, true);
  assert.equal(model.getByPath("custom.empty").value, "");
  assert.equal(model.getByPath("custom.missing").hasValue, false);
});

test("identifica o destino de aliases personalizados sem destino físico", () => {
  const alias = { id: "custom.energy", key: "custom.energy", label: "Energia", category: "custom" };
  const model = makeModel({
    aliases: [alias],
    values: {
      "custom.energy": {
        path: "custom.energy",
        alias,
        suffix: "",
        value: 12
      },
      "$alias:custom.energy": { value: 12 }
    }
  });

  assert.deepEqual(model.getByPath("custom.energy").destination, {
    kind: "customData",
    path: "custom.energy.value"
  });
});

test("identifica valores virtuais sem inventar um destino físico", () => {
  const model = makeModel({
    definitions: [{ id: "token", path: "identity.token.img", label: "Imagem do token" }],
    values: {
      "identity.token.img": {
        path: "identity.token.img",
        value: "token.webp",
        virtual: true
      }
    }
  });

  assert.deepEqual(model.getByPath("identity.token.img").destination, {
    kind: "virtual",
    path: "identity.token.img"
  });
});

test("permite consulta por ID e caminho legado registrado", () => {
  const model = makeModel({
    definitions: [{
      id: "nexus.core.energy",
      path: "resources.energy.value",
      label: "Energia",
      legacyKeys: ["resources.energy"]
    }],
    values: {
      "resources.energy.value": { path: "resources.energy.value", value: 5 }
    }
  });

  assert.equal(model.getById("nexus.core.energy").value, 5);
  assert.equal(model.getByPath("resources.energy").value, 5);
});

test("exige Actor, catálogo e resolver explicitamente", () => {
  assert.throws(() => createActorPropertyReadModel(), /Actor válido/);
  assert.throws(() => createActorPropertyReadModel({ actor: {} }), /buildCatalog/);
  assert.throws(() => createActorPropertyReadModel({
    actor: {}, buildCatalog, resolveAliasPath: () => ({ path: "" }), getAliasRawValue: () => null
  }), /resolveValue/);
});

test("preserva valores nulos e coleções sem convertê-los", () => {
  const list = ["a", 2, false];
  const model = makeModel({
    definitions: [
      { id: "null-value", path: "custom.null", label: "Nulo" },
      { id: "list-value", path: "custom.list", label: "Lista" }
    ],
    values: {
      "custom.null": { path: "custom.null", value: null },
      "custom.list": { path: "custom.list", value: list }
    }
  });

  assert.equal(model.getByPath("custom.null").hasValue, true);
  assert.equal(model.getByPath("custom.null").value, null);
  assert.equal(model.getByPath("custom.list").value, list);
});


test("resolve o destino físico do alias raiz quando o Actor armazena um objeto com value", () => {
  const alias = {
    id: "native.attribute.power",
    key: "attributes.power",
    label: "Poder",
    category: "attributes",
    origin: "native",
    targetPath: "attributes.for"
  };
  const actor = { system: { attributes: { for: { value: 8, bonus: 2 } } } };
  const model = createActorPropertyReadModel({
    actor,
    nativeDefinitions: [alias],
    buildCatalog,
    resolveAliasPath: () => ({ path: "attributes.for", alias, suffix: "" }),
    getAliasRawValue: () => actor.system.attributes.for,
    resolveValue: () => ({
      path: "attributes.power",
      sourcePath: "",
      alias,
      value: 8
    })
  });

  assert.equal(model.getByPath("attributes.power").value, 8);
  assert.deepEqual(model.getByPath("attributes.power").destination, {
    kind: "actorSystem",
    path: "attributes.for.value"
  });
});

test("mantém o destino do alias escalar sem acrescentar um sufixo artificial", () => {
  const alias = {
    id: "native.external",
    key: "custom.rating",
    label: "Classificação",
    category: "custom",
    origin: "native",
    targetPath: "custom.rating"
  };
  const actor = { system: { custom: { rating: 4 } } };
  const model = createActorPropertyReadModel({
    actor,
    nativeDefinitions: [alias],
    buildCatalog,
    resolveAliasPath: () => ({ path: "custom.rating", alias, suffix: "" }),
    getAliasRawValue: () => 4,
    resolveValue: () => ({ path: "custom.rating", alias, value: 4 })
  });

  assert.deepEqual(model.getByPath("custom.rating").destination, {
    kind: "actorSystem",
    path: "custom.rating"
  });
});


test("inclui caminhos externos descobertos que ainda não possuem definição registrada", () => {
  const actor = { system: { moduleData: { rating: 4 } } };
  const model = createActorPropertyReadModel({
    actor,
    externalPaths: ["moduleData.rating", "system.moduleData.rating"],
    buildCatalog,
    resolveAliasPath: path => ({ path, alias: null, suffix: "" }),
    getAliasRawValue: () => undefined,
    resolveValue: path => ({ path, value: actor.system.moduleData.rating, sourcePath: path })
  });

  assert.equal(model.getByPath("moduleData.rating").value, 4);
  assert.equal(model.getByPath("moduleData.rating").origin, "external");
  assert.equal(model.list.filter(entry => entry.path === "moduleData.rating").length, 1);
});

test("preserva objeto dinâmico completo como valor de uma propriedade registrada", () => {
  const profile = { value: 12, label: "Veterano", flags: ["elite"] };
  const model = makeModel({
    definitions: [{ id: "profile", path: "custom.profile", label: "Perfil" }],
    values: { "custom.profile": { path: "custom.profile", value: profile } }
  });

  assert.equal(model.getByPath("custom.profile").value, profile);
  assert.deepEqual(model.getByPath("custom.profile").value, profile);
  assert.equal(model.getByPath("custom.profile").hasValue, true);
});


test("marca percentual derivado de alias como virtual e somente leitura", () => {
  const alias = {
    id: "custom.energy",
    key: "resources.energy",
    label: "Energia",
    category: "resources"
  };
  const model = createActorPropertyReadModel({
    actor: { system: {} },
    customDefinitions: [alias],
    externalPaths: ["resources.energy.percentage"],
    buildCatalog,
    resolveAliasPath: () => ({ path: "", alias, suffix: "percentage" }),
    getAliasRawValue: () => ({ value: 12, max: 20 }),
    resolveValue: () => ({
      path: "resources.energy.percentage",
      alias,
      value: 60,
      virtual: true,
      readOnly: true
    })
  });
  const percentage = model.getByPath("resources.energy.percentage");
  assert.equal(percentage.value, 60);
  assert.equal(percentage.readOnly, true);
  assert.deepEqual(percentage.destination, {
    kind: "virtual",
    path: "resources.energy.percentage"
  });
});
