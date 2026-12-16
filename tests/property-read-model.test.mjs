import test from "node:test";
import assert from "node:assert/strict";
import { createActorPropertyReadModel } from "../scripts/core/property-read-model.js";

const makeModel = ({
  actor = { system: {} },
  coreDefinitions = [],
  nativeDefinitions = [],
  customDefinitions = [],
  externalPaths = [],
  values = {},
  aliases = {},
  buildCatalog = options => ({ options }),
  resolveAliasPath = path => ({ path, alias: null, suffix: "", ambiguous: false })
} = {}) => createActorPropertyReadModel({
  actor,
  coreDefinitions,
  nativeDefinitions,
  customDefinitions,
  externalPaths,
  buildCatalog,
  resolveValue: path => values[path] ?? { path, value: actor.system?.[path] },
  resolveAliasPath,
  getAliasRawValue: (_owner, alias) => aliases[alias.key]
});

test("compõe definições e valores sem impor coerção de tipo", () => {
  const actor = { system: {} };
  const model = makeModel({
    actor,
    coreDefinitions: [
      { id: "core.zero", path: "custom.zero", label: "Zero", type: "number" },
      { id: "core.false", path: "custom.enabled", label: "Habilitado", type: "boolean" },
      { id: "core.empty", path: "custom.empty", label: "Vazio", type: "string" }
    ],
    values: {
      "custom.zero": { path: "custom.zero", value: 0 },
      "custom.enabled": { path: "custom.enabled", value: false },
      "custom.empty": { path: "custom.empty", value: "" }
    }
  });

  assert.equal(model.getByPath("custom.zero").value, 0);
  assert.equal(model.getByPath("custom.zero").hasValue, true);
  assert.equal(model.getByPath("custom.enabled").value, false);
  assert.equal(model.getByPath("custom.enabled").hasValue, true);
  assert.equal(model.getByPath("custom.empty").value, "");
  assert.equal(model.getByPath("custom.empty").hasValue, true);
  assert.equal("type" in model.getByPath("custom.zero"), false);
});

test("distingue ausência de valor de valor vazio", () => {
  const model = makeModel({
    coreDefinitions: [
      { id: "empty", path: "custom.empty" },
      { id: "missing", path: "custom.missing" }
    ],
    values: {
      "custom.empty": { path: "custom.empty", value: "" },
      "custom.missing": { path: "custom.missing", value: undefined }
    }
  });

  assert.equal(model.getByPath("custom.empty").hasValue, true);
  assert.equal(model.getByPath("custom.missing").hasValue, false);
});

test("descreve o destino de aliases personalizados e preserva o valor bruto", () => {
  const alias = { id: "custom.energy", key: "custom.energy", label: "Energia" };
  const model = makeModel({
    customDefinitions: [alias],
    aliases: { "custom.energy": { value: 12, max: 20 } },
    values: {
      "custom.energy": { path: "custom.energy", value: 12, alias, suffix: "" }
    },
    resolveAliasPath: () => ({ path: "", alias, suffix: "", ambiguous: false })
  });

  assert.deepEqual(model.getByPath("custom.energy").destination, {
    kind: "customData",
    path: "custom.energy.value"
  });
  assert.equal(model.getByPath("custom.energy").value, 12);
});

test("resolve o destino físico de alias ligado a recurso sem substituir o objeto", () => {
  const alias = {
    id: "energy",
    key: "resources.energy",
    label: "Energia",
    targetPath: "resources.energy",
    type: "resource"
  };
  const actor = { system: { resources: { energy: { value: 8, max: 16 } } } };
  const model = makeModel({
    actor,
    customDefinitions: [alias],
    aliases: { "resources.energy": actor.system.resources.energy },
    values: {
      "resources.energy": {
        path: "resources.energy",
        value: 8,
        alias,
        sourcePath: "resources.energy.value"
      }
    },
    resolveAliasPath: () => ({
      path: "resources.energy",
      alias,
      suffix: "",
      ambiguous: false
    })
  });

  assert.deepEqual(model.getByPath("resources.energy").destination, {
    kind: "actorSystem",
    path: "resources.energy.value"
  });
});

test("mantém destinos virtuais e destinos de dados do Actor distintos", () => {
  const model = makeModel({
    coreDefinitions: [
      { id: "virtual", path: "identity.virtual" },
      { id: "token", path: "identity.token.img" }
    ],
    values: {
      "identity.virtual": {
        path: "identity.virtual",
        value: "computed",
        virtual: true
      },
      "identity.token.img": {
        path: "identity.token.img",
        value: "token.webp",
        virtual: true,
        sourcePath: "prototypeToken.texture.src"
      }
    }
  });

  assert.deepEqual(model.getByPath("identity.virtual").destination, {
    kind: "virtual",
    path: "identity.virtual"
  });
  assert.deepEqual(model.getByPath("identity.token.img").destination, {
    kind: "actorData",
    path: "prototypeToken.texture.src"
  });
});

test("marca aliases ambíguos como somente leitura e não inventa destino", () => {
  const alias = { id: "legacy", key: "custom.value", label: "Valor" };
  const model = makeModel({
    customDefinitions: [alias],
    values: {
      "custom.value": {
        path: "",
        value: "",
        ambiguous: true
      }
    },
    resolveAliasPath: () => ({
      path: "",
      alias: null,
      suffix: "",
      ambiguous: true
    })
  });
  const entry = model.getByPath("custom.value");

  assert.equal(entry.ambiguous, true);
  assert.equal(entry.readOnly, true);
  assert.deepEqual(entry.destination, {
    kind: "ambiguous",
    path: "custom.value"
  });
});

test("o catálogo recebe paths normalizados e não duplica caminhos já definidos", () => {
  let received;
  const model = makeModel({
    coreDefinitions: [{ id: "core", path: "resources.pv.value" }],
    nativeDefinitions: [{ id: "native", key: "custom.native" }],
    customDefinitions: [{ id: "alias", key: "custom.alias" }],
    externalPaths: [
      "system.resources.pv.value",
      "actor.custom.native",
      "custom.alias",
      "custom.external",
      "custom.external"
    ],
    buildCatalog: options => {
      received = options;
      return { marker: "catalog" };
    }
  });

  assert.deepEqual(received.paths, [
    "resources.pv.value",
    "custom.native",
    "custom.alias",
    "custom.external"
  ]);
  assert.equal(model.catalog.marker, "catalog");
  assert.equal(model.registry.list.filter(item => item.path === "resources.pv.value").length, 1);
  assert.equal(model.registry.list.filter(item => item.path === "custom.native").length, 1);
  assert.equal(model.registry.list.filter(item => item.path === "custom.alias").length, 1);
});

test("índices por ID e caminho são imutáveis e resolvem chaves legadas sem ambiguidade", () => {
  const model = makeModel({
    coreDefinitions: [
      { id: "canonical", path: "attributes.power.value", legacyKeys: ["attribute.power"] }
    ],
    values: {
      "attributes.power.value": { path: "attributes.power.value", value: 5 }
    }
  });
  const entry = model.getById("canonical");

  assert.equal(model.getByPath("attribute.power"), entry);
  assert.equal(Object.isFrozen(model), true);
  assert.equal(Object.isFrozen(model.list), true);
  assert.equal(Object.isFrozen(entry), true);
  assert.equal(model.getById("unknown"), null);
  assert.equal(model.getByPath("unknown.path"), null);
});

test("exige Actor e dependências explícitas", () => {
  assert.throws(() => createActorPropertyReadModel(), /Actor válido/);
  assert.throws(() => createActorPropertyReadModel({ actor: {} }), /buildCatalog/);
});
test("snapshot clona e congela valores compostos sem congelar o Actor", () => {
  const source = { current: 2, nested: { enabled: false } };
  const model = makeModel({
    coreDefinitions: [{ id: "composite", path: "custom.composite" }],
    values: { "custom.composite": { path: "custom.composite", value: source } }
  });
  const value = model.getByPath("custom.composite").value;

  assert.notEqual(value, source);
  assert.notEqual(value.nested, source.nested);
  assert.equal(Object.isFrozen(value), true);
  assert.equal(Object.isFrozen(value.nested), true);
  assert.equal(Object.isFrozen(source), false);
  assert.equal(value.nested.enabled, false);
});
