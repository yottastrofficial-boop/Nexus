import test from "node:test";
import assert from "node:assert/strict";
import {
  createActorPropertyDefinitionProvider
} from "../scripts/core/actor-property-definitions.js";
import {
  createActorPropertyReadModel
} from "../scripts/core/property-read-model.js";
import {
  getActorAliasCustomValue,
  normalizeActorAliasDefinition,
  resolveActorAliasPath
} from "../scripts/core/actor-aliases.js";
import { createNexusPropertyResolver } from "../scripts/core/property-resolver.js";
import {
  NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
  getNexusRulebookPropertyValue
} from "../scripts/core/property-schema.js";
import {
  isSafeActorAliasKey
} from "../scripts/core/actor-aliases.js";
import {
  normalizeNexusFormulaIdentifier,
  normalizeNexusPropertyPath
} from "../scripts/core/property-paths.js";

const getPath = (root, path) =>
  String(path ?? "").split(".").reduce((value, key) => value?.[key], root);

const collectPropertyPaths = actor => {
  const paths = new Set();
  const visit = (value, prefix = "") => {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      if (prefix) paths.add(prefix);
      return;
    }
    for (const [key, child] of Object.entries(value)) {
      visit(child, prefix ? `${prefix}.${key}` : key);
    }
  };
  visit(actor?.system ?? {});
  return paths;
};

const createIntegratedReadModel = actor => {
  const provider = createActorPropertyDefinitionProvider({
    rulebookDefinitions: NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
    collectPropertyPaths,
    getPath,
    normalizeAliasDefinition: alias =>
      normalizeActorAliasDefinition(alias, () => `generated-${alias.key}`),
    safeAliasKey: isSafeActorAliasKey
  });

  const getAliases = owner => [
    ...provider.getNativePropertyDefinitions(owner),
    ...provider.getAliasDefinitions(owner)
  ];
  const resolveAlias = (owner, path) => resolveActorAliasPath(owner, path, {
    aliases: getAliases(owner),
    normalizePropertyPath: normalizeNexusPropertyPath,
    getPath
  });
  const resolver = createNexusPropertyResolver({
    evaluateExpression: () => null,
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
  const externalPaths = [...collectPropertyPaths(actor)];
  const catalogInputs = [];
  const model = createActorPropertyReadModel({
    actor,
    coreDefinitions: NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
    nativeDefinitions,
    customDefinitions,
    externalPaths,
    rollAliases: [],
    buildCatalog: options => {
      catalogInputs.push(options);
      return Object.freeze({ entries: options.paths });
    },
    resolveValue: path => resolver.resolve(actor, path),
    resolveAliasPath: path => resolveAlias(actor, path),
    getAliasRawValue: (owner, alias) => alias?.targetPath
      ? getPath(owner?.system ?? {}, alias.targetPath)
      : getActorAliasCustomValue(provider.getCustomAliasData(owner), alias)
  });

  return { model, catalogInputs, provider };
};

const createActor = () => {
  const flags = {
    nativeProperties: [],
    aliases: [
      {
        id: "native-power",
        category: "attributes",
        key: "attributes.power",
        label: "Poder",
        targetPath: "attributes.for"
      },
      {
        id: "native-energy",
        category: "resources",
        key: "resources.energy",
        label: "Energia",
        targetPath: "resources.pe"
      },
      {
        id: "custom-focus",
        category: "custom",
        key: "custom.focus",
        legacyKeys: ["custom.old_focus"],
        label: "Foco"
      }
    ],
    customData: {
      custom: {
        old_focus: { value: 0, max: 10 }
      }
    }
  };

  return {
    name: "Personagem de integração",
    system: {
      attributes: { for: { value: 7, checkbonus: 2 } },
      resources: { pe: { value: 12, max: 20 } },
      custom: {
        enabled: false,
        score: 0,
        title: "",
        nullable: null
      }
    },
    flags: { nexus: flags },
    _stats: { modifiedTime: 1 },
    getFlag: (scope, key) => scope === "nexus" ? flags[key] : undefined
  };
};

test("integra definições, aliases, resolver e read model sem duplicar ownership", () => {
  const actor = createActor();
  const { model, catalogInputs } = createIntegratedReadModel(actor);

  const power = model.getByPath("attributes.power");
  assert.equal(power.value, 7);
  assert.deepEqual(power.destination, {
    kind: "actorSystem",
    path: "attributes.for.value"
  });

  const energy = model.getByPath("resources.energy");
  assert.equal(energy.value, 12);
  assert.deepEqual(energy.destination, {
    kind: "actorSystem",
    path: "resources.pe.value"
  });

  const focus = model.getByPath("custom.focus");
  assert.equal(focus.value, 0);
  assert.equal(focus.hasValue, true);
  assert.deepEqual(focus.destination, {
    kind: "customData",
    path: "custom.focus.value"
  });

  assert.equal(catalogInputs.length, 1);
  assert.equal(catalogInputs[0].nativeProperties.length > 0, true);
  assert.equal(catalogInputs[0].aliases.length, 3);
});

test("preserva valores externos false, zero, texto vazio e null no contrato integrado", () => {
  const { model } = createIntegratedReadModel(createActor());

  for (const [path, expected] of [
    ["custom.enabled", false],
    ["custom.score", 0],
    ["custom.title", ""],
    ["custom.nullable", null]
  ]) {
    const entry = model.getByPath(path);
    assert.ok(entry, `A propriedade ${path} deve estar registrada.`);
    assert.equal(entry.value, expected);
    assert.equal(entry.hasValue, true);
    assert.deepEqual(entry.destination, {
      kind: "actorSystem",
      path
    });
  }
});

test("mantém a identidade do Actor e os dados de leitura sem persistir alterações", () => {
  const actor = createActor();
  const before = structuredClone(actor.system);
  const { model } = createIntegratedReadModel(actor);

  assert.equal(model.actor, actor);
  assert.equal(model.registry.getByPath("attributes.power")?.id, "native-power");
  assert.deepEqual(actor.system, before);
  assert.equal(Object.isFrozen(model), true);
  assert.equal(Object.isFrozen(model.list), true);
});
