import test from "node:test";
import assert from "node:assert/strict";
import { createNexusActorPropertyRuntime } from "../scripts/core/actor-property-runtime.js";
import { createActorPropertyReadService } from "../scripts/core/actor-property-read-service.js";
import { isSafeActorAliasKey, normalizeActorAliasDefinition } from "../scripts/core/actor-aliases.js";
import {
  NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
  getNexusRulebookPropertyValue
} from "../scripts/core/property-schema.js";
import { NEXUS_SKILLS, NEXUS_ATTRIBUTES } from "../scripts/core/skills.js";
import { normalizeNexusFormulaIdentifier, normalizeNexusPropertyPath } from "../scripts/core/property-paths.js";
import { evaluateNexusExpression, evaluateNexusFormula } from "../scripts/core/formula-engine.js";
import { buildPropertyPickerCatalog } from "../scripts/core/property-catalog.js";

const getPath = (root, path) => String(path ?? "").split(".").reduce((value, key) => value?.[key], root);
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
  getPath,
  normalizeAliasDefinition: alias => normalizeActorAliasDefinition(alias, () => "generated-alias"),
  safeAliasKey: isSafeActorAliasKey
});

function createHooks() {
  const listeners = new Map();
  let nextId = 0;
  return {
    listeners,
    on(event, callback) {
      const id = ++nextId;
      listeners.set(id, { event, callback });
      return id;
    },
    off(event, id) {
      const entry = listeners.get(id);
      if (entry?.event === event) listeners.delete(id);
    },
    emit(event, ...args) {
      for (const entry of listeners.values()) if (entry.event === event) entry.callback(...args);
    }
  };
}

const createActor = (id, value = 0) => {
  const flags = {
    nativeProperties: [],
    aliases: [{ id: "focus", key: "custom.focus", label: "Foco", category: "custom", type: "number" }],
    customData: { custom: { focus: value } }
  };
  return {
    id,
    system: { resources: { pv: { value, max: 10 } } },
    getFlag: (_scope, key) => flags[key]
  };
};

test("expõe leitura, consulta, descrição, listagem e catálogo sem expor escrita", () => {
  const actor = createActor("actor-a", 0);
  const service = createActorPropertyReadService({
    runtime: createRuntime(),
    buildCatalog: buildPropertyPickerCatalog,
    hooks: createHooks()
  });

  assert.equal(service.get(actor, "resources.pv.value").value, 0);
  assert.equal(service.describe(actor, "resources.pv.value").destination.path, "resources.pv.value");
  assert.equal(service.list(actor).some(entry => entry.path === "resources.pv.value"), true);
  assert.ok(service.catalog(actor).entries.some(entry => entry.path === "custom.focus"));
  assert.equal(service.read(actor).actor, actor);
  assert.equal("write" in service, false);
});

test("describe inclui caminho externo desconhecido sem persistir nem alterar o Actor", () => {
  const actor = createActor("actor-b", 4);
  actor.system.moduleData = { customValue: false };
  const before = JSON.stringify(actor.system);
  const service = createActorPropertyReadService({
    runtime: createRuntime(),
    buildCatalog: buildPropertyPickerCatalog,
    hooks: createHooks()
  });

  const entry = service.describe(actor, "moduleData.customValue");
  assert.equal(entry.value, false);
  assert.equal(entry.hasValue, true);
  assert.deepEqual(entry.destination, {
    kind: "actorSystem",
    path: "moduleData.customValue"
  });
  assert.equal(JSON.stringify(actor.system), before);
});

test("rejeita Actor e caminhos inválidos", () => {
  const service = createActorPropertyReadService({
    runtime: createRuntime(),
    buildCatalog: buildPropertyPickerCatalog,
    hooks: createHooks()
  });
  assert.throws(() => service.get(null, "resources.pv.value"), /Actor válido/);
  assert.throws(() => service.get(createActor("actor-c"), "resources.__proto__.value"), /Caminho de propriedade inválido/);
});

test("subscribe filtra o Actor e retorna cancelamento idempotente", () => {
  const hooks = createHooks();
  const actor = createActor("actor-d");
  const other = createActor("actor-other");
  const service = createActorPropertyReadService({
    runtime: createRuntime(),
    buildCatalog: buildPropertyPickerCatalog,
    hooks
  });
  const events = [];
  const unsubscribe = service.subscribe(actor, event => events.push(event));

  hooks.emit("updateActor", other, {}, {}, "user-other");
  hooks.emit("updateActor", actor, { system: { resources: { pv: { value: 2 } } } }, {}, "user-a");
  assert.equal(events.length, 1);
  assert.equal(events[0].actor, actor);
  assert.equal(events[0].source, "foundry");
  assert.equal(events[0].userId, "user-a");

  unsubscribe();
  unsubscribe();
  hooks.emit("updateActor", actor, {}, {}, "user-a");
  assert.equal(events.length, 1);
});

test("exige catálogo e runtime válidos", () => {
  assert.throws(() => createActorPropertyReadService(), /runtime de propriedades NEXUS válido/);
  assert.throws(() => createActorPropertyReadService({ runtime: createRuntime() }), /construtor do catálogo/);
});
test("expõe write somente quando um serviço de escrita validado é injetado", async () => {
  const actor = createActor("actor-write-api");
  const calls = [];
  const writeService = {
    async write(...args) {
      calls.push(args);
      return { path: args[1], value: args[2] };
    }
  };
  const service = createActorPropertyReadService({
    runtime: createRuntime(),
    buildCatalog: buildPropertyPickerCatalog,
    hooks: createHooks(),
    writeService
  });
  const result = await service.write(actor, "resources.pv.value", 4, "number");

  assert.deepEqual(result, { path: "resources.pv.value", value: 4 });
  assert.deepEqual(calls, [[actor, "resources.pv.value", 4, "number"]]);
});
test("invalida caches de aliases e propriedades após updateActor", () => {
  const hooks = createHooks();
  const actor = createActor("actor-cache");
  const aliases = [{ id: "first", key: "custom.first", label: "Primeiro", type: "number" }];
  actor.getFlag = (_scope, key) => key === "aliases" ? aliases : key === "nativeProperties" ? [] : { custom: { first: 1, second: 2 } };
  const service = createActorPropertyReadService({
    runtime: createRuntime(),
    buildCatalog: buildPropertyPickerCatalog,
    hooks
  });

  const before = service.catalog(actor);
  assert.equal(before.entries.some(entry => entry.path === "custom.first"), true);
  aliases[0] = { id: "second", key: "custom.second", label: "Segundo", type: "number" };
  assert.equal(service.catalog(actor).entries.some(entry => entry.path === "custom.second"), false);

  hooks.emit("updateActor", actor, { flags: { nexus: { aliases } } }, {}, "user-a");
  const after = service.catalog(actor);
  assert.equal(after.entries.some(entry => entry.path === "custom.second"), true);
  assert.equal(after.entries.some(entry => entry.path === "custom.first"), false);
});
