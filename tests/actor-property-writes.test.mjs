import test from "node:test";
import assert from "node:assert/strict";
import { serializeActorPropertyWrite, writePropertyExpression } from "../scripts/core/actor-property-writes.js";

test("concurrent expression writes preserve independent paths", async () => {
  globalThis.foundry = { utils: { deepClone: value => structuredClone(value) } };
  const flags = {};
  const actor = {
    getFlag: (_scope, key) => flags[key],
    async setFlag(_scope, key, value) {
      await new Promise(resolve => setTimeout(resolve, 2));
      flags[key] = structuredClone(value);
    }
  };
  await Promise.all([
    writePropertyExpression(actor, "attributes.for.value", "2"),
    writePropertyExpression(actor, "resources.pv.value", "max(1, 2)"),
    writePropertyExpression(actor, "combat.defense.value", "10")
  ]);
  assert.deepEqual(flags.propertyExpressions, {
    attributes: { for: { value: "2" } },
    resources: { pv: { value: "max(1, 2)" } },
    combat: { defense: { value: "10" } }
  });
});

test("expression paths reject prototype-polluting segments", async () => {
  const actor = { getFlag: () => ({}), setFlag: async () => assert.fail("invalid path must not write") };
  await assert.rejects(writePropertyExpression(actor, "attributes.__proto__.polluted", "true"), /identificador inválido/);
  await assert.rejects(writePropertyExpression(actor, "constructor.prototype", "true"), /identificador inválido/);
});

test("Actor write queue recovers after a rejected operation", async () => {
  const actor = {};
  let value = 0;
  await assert.rejects(serializeActorPropertyWrite(actor, async () => { throw new Error("expected failure"); }), /expected failure/);
  await serializeActorPropertyWrite(actor, async () => { value = 1; });
  assert.equal(value, 1);
});
