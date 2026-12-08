import test from "node:test";
import assert from "node:assert/strict";
import { createActorPropertyService } from "../scripts/core/actor-property-service.js";

const getPath = (root, path) => String(path).split(".").reduce((value, key) => value?.[key], root);
const setPath = (root, path, value) => {
  const parts = path.split(".");
  let target = root;
  for (const part of parts.slice(0, -1)) target = target[part] ??= {};
  target[parts.at(-1)] = value;
};

function fixture() {
  const calls = [];
  const listeners = new Map();
  let hookId = 0;
  const hooks = {
    callAll: (...args) => { calls.push(args); for (const entry of listeners.values()) if (entry.name === args[0]) entry.callback(...args.slice(1)); },
    on: (name, callback) => { const id = ++hookId; listeners.set(id, { name, callback }); return id; },
    off: (_name, id) => listeners.delete(id)
  };
  const actor = {
    id: "actor-1",
    system: { attributes: { strength: 3 }, resources: { energy: { value: 8, max: 10 } } },
    flags: { nexus: { customData: { attributes: { focus: { value: 4, name: "Foco" } } } } },
    getFlag(scope, key) { return this.flags?.[scope]?.[key]; },
    async setFlag(scope, key, value, options = {}) {
      this.flags[scope] ??= {};
      this.flags[scope][key] = structuredClone(value);
      for (const entry of listeners.values()) if (entry.name === "updateActor") entry.callback(this, { flags: { [scope]: { [key]: value } } }, options);
    },
    async update(changes, options = {}) {
      for (const [path, value] of Object.entries(changes)) {
        const normalized = path.replace(/^system\./, "");
        setPath(path.startsWith("system.") ? this.system : this, normalized, value);
      }
      for (const entry of listeners.values()) if (entry.name === "updateActor") entry.callback(this, changes, options);
    }
  };
  const aliases = [
    { key: "attributes.focus", category: "attributes", targetPath: "" },
    { key: "resources.energy", category: "resources", targetPath: "resources.energy" }
  ];
  const resolveAlias = (_actor, path) => {
    const alias = aliases.find(item => path === item.key || path.startsWith(item.key + "."));
    if (!alias) return { path, alias: null, suffix: "" };
    const suffix = path.slice(alias.key.length).replace(/^\./, "");
    if (alias.targetPath) {
      const root = getPath(actor.system, alias.targetPath);
      if (suffix === "percentage") return { path: "", alias, suffix };
      if (suffix === "max") return { path: alias.targetPath + ".max", alias, suffix };
      if (suffix === "value" || !suffix) return { path: alias.targetPath + ".value", alias, suffix: suffix || "value" };
    }
    return { path: "", alias, suffix };
  };
  const resolve = (_actor, path) => {
    const alias = resolveAlias(_actor, path);
    if (path === "identity.portrait.img") return { path, sourcePath: "img", value: actor.img ?? "", virtual: true };
    if (alias.alias?.key === "resources.energy" && alias.suffix === "percentage") {
      return { path, value: 80, virtual: true, readOnly: true, alias: alias.alias };
    }
    if (alias.alias?.key === "attributes.focus") {
      return { path, value: getPath(actor.flags.nexus.customData, "attributes.focus.value"), alias: alias.alias };
    }
    const target = alias.path || path;
    return { path: target, value: getPath(actor.system, target), alias: alias.alias };
  };
  const service = createActorPropertyService({
    readModel: owner => ({
      actor: owner,
      list: [],
      catalog: [],
      getByPath: () => null
    }),
    resolve,
    resolveAlias,
    getCustomData: owner => owner.getFlag("nexus", "customData"),
    invalidate: owner => calls.push(["invalidate", owner.id]),
    hooks,
    clone: value => structuredClone(value)
  });
  return { actor, service, calls, listeners };
}

test("public service exposes live read, list, catalog and description operations", () => {
  const { actor, service } = fixture();
  assert.equal(service.get(actor, "attributes.strength").value, 3);
  assert.equal(service.describe(actor, "attributes.strength").path, "attributes.strength");
  assert.deepEqual(service.list(actor), []);
  assert.deepEqual(service.catalog(actor), []);
});

test("physical Actor properties are written through Actor.update and serialized", async () => {
  const { actor, service, calls } = fixture();
  await service.write(actor, "attributes.strength", 5);
  assert.equal(actor.system.attributes.strength, 5);
  assert.ok(calls.some(call => call[0] === "invalidate"));
  assert.ok(calls.some(call => call[0] === "nexusPropertyUpdated"));
});

test("custom aliases are written only to nexus.customData", async () => {
  const { actor, service } = fixture();
  await service.write(actor, "attributes.focus.value", 7);
  assert.equal(actor.flags.nexus.customData.attributes.focus.value, 7);
  assert.equal(actor.system.attributes?.focus, undefined);
});

test("virtual properties with a physical source path remain editable", async () => {
  const { actor, service } = fixture();
  await service.write(actor, "identity.portrait.img", "portraits/hero.webp");
  assert.equal(actor.img, "portraits/hero.webp");
});

test("alias root with a value container updates value without replacing metadata", async () => {
  const { actor, service } = fixture();
  await service.write(actor, "attributes.focus", 9);
  assert.deepEqual(actor.flags.nexus.customData.attributes.focus, { value: 9, name: "Foco" });
});

test("derived percentage and virtual properties reject direct writes", async () => {
  const { actor, service } = fixture();
  await assert.rejects(service.write(actor, "resources.energy.percentage", 10), /somente de leitura/);
});

test("expression writes use the existing property-expression flag and reject unsafe paths", async () => {
  const { actor, service } = fixture();
  const oldFoundry = globalThis.foundry;
  globalThis.foundry = { utils: { deepClone: value => structuredClone(value) } };
  try {
    await service.write(actor, "attributes.strength", "{{ @resources.energy.value }}", { expression: true });
    assert.equal(actor.flags.nexus.propertyExpressions.attributes.strength, "{{ @resources.energy.value }}");
    assert.throws(() => service.write(actor, "attributes.__proto__.polluted", 1), /Caminho de propriedade inválido/);
  } finally {
    if (oldFoundry === undefined) delete globalThis.foundry;
    else globalThis.foundry = oldFoundry;
  }
});

test("subscriptions recebem gravações do serviço sem duplicar o evento do Actor.update", async () => {
  const { actor, service } = fixture();
  const received = [];
  const dispose = service.subscribe(actor, event => received.push(event));
  await service.write(actor, "attributes.strength", 6);
  assert.equal(received.length, 1);
  assert.equal(received[0].source, "nexus");
  dispose();
});

test("customData writes emit one service event without duplicate document notifications", async () => {
  const { actor, service } = fixture();
  const received = [];
  const dispose = service.subscribe(actor, event => received.push(event));
  await service.write(actor, "attributes.focus.value", 11);
  assert.equal(received.length, 1);
  assert.equal(received[0].source, "nexus");
  dispose();
});

test("subscriptions observe external Foundry updates and can be disposed", async () => {
  const { actor, service, listeners } = fixture();
  const received = [];
  const dispose = service.subscribe(actor, event => received.push(event));
  await actor.update({ "system.attributes.strength": 9 });
  assert.equal(received.length, 1);
  assert.equal(received[0].source, "foundry");
  dispose();
  assert.equal(listeners.size, 0);
  await actor.update({ "system.attributes.strength": 10 });
  assert.equal(received.length, 1);
});


test("physical write clears a stored formula only after the replacement value is saved", async () => {
  const { actor, service } = fixture();
  const previousFoundry = globalThis.foundry;
  globalThis.foundry = { utils: { deepClone: value => structuredClone(value) } };
  actor.flags.nexus.propertyExpressions = { attributes: { strength: "{{ resources.energy.value }}" } };
  try {
    await service.write(actor, "attributes.strength", 12, { clearExpression: true });
    assert.equal(actor.system.attributes.strength, 12);
    assert.equal(actor.flags.nexus.propertyExpressions.attributes.strength, undefined);
  } finally {
    if (previousFoundry === undefined) delete globalThis.foundry;
    else globalThis.foundry = previousFoundry;
  }
});

test("a failed physical write preserves its previous formula", async () => {
  const { actor, service } = fixture();
  const previousFoundry = globalThis.foundry;
  const previousError = console.error;
  globalThis.foundry = { utils: { deepClone: value => structuredClone(value) } };
  console.error = () => {};
  actor.flags.nexus.propertyExpressions = { attributes: { strength: "{{ resources.energy.value }}" } };
  actor.update = async () => { throw new Error("write failed"); };
  try {
    await assert.rejects(
      service.write(actor, "attributes.strength", 12, { clearExpression: true }),
      /write failed/
    );
    assert.equal(actor.flags.nexus.propertyExpressions.attributes.strength, "{{ resources.energy.value }}");
  } finally {
    console.error = previousError;
    if (previousFoundry === undefined) delete globalThis.foundry;
    else globalThis.foundry = previousFoundry;
  }
});
