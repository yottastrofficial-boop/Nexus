import test from "node:test";
import assert from "node:assert/strict";
import { createNexusExpressionEngine } from "../scripts/core/nexus-expression-engine.js";

test("evaluates arithmetic, precedence, paths and approved functions", async () => {
  const engine = createNexusExpressionEngine();
  const context = { actor: { system: { resources: { pv: { value: 18, max: 24 } }, skills: { stealth: { value: 7 } } } } };
  assert.equal(await engine.evaluate("1 + 2 * 3"), 7);
  assert.equal(await engine.evaluate("actor.system.skills.stealth.value + 3", context), 10);
  assert.equal(await engine.evaluate("clamp(actor.system.resources.pv.value / actor.system.resources.pv.max * 100, 0, 100)", context), 75);
  assert.equal(await engine.evaluate("max(4, 9, 2)"), 9);
});

test("renders handlebars-style expressions and keeps ordinary text", async () => {
  const engine = createNexusExpressionEngine();
  const result = await engine.renderTemplate("PV: {{actor.system.resources.pv.value}}/{{actor.system.resources.pv.max}}", {
    actor: { system: { resources: { pv: { value: 12, max: 20 } } } }
  });
  assert.equal(result, "PV: 12/20");
});

test("delegates UUID and dice resolution to explicit adapters", async () => {
  const engine = createNexusExpressionEngine({
    resolveUuid: async (uuid, path) => ({ uuid, path }),
    roll: async formula => "roll:" + formula
  });
  assert.deepEqual(await engine.evaluate('uuid("Actor.ABC", "system.hp.value")'), {
    uuid: "Actor.ABC", path: "system.hp.value"
  });
  assert.equal(await engine.evaluate('roll("1d20 + 4")'), "roll:1d20 + 4");
});

test("rejects arbitrary JavaScript, blocked paths and malformed expressions", async () => {
  const engine = createNexusExpressionEngine();
  assert.throws(() => engine.compile("globalThis.alert(1)"), /Função não permitida/);
  assert.throws(() => engine.compile("actor.constructor"), /Acesso não permitido/);
  assert.throws(() => engine.compile("1 + )"), /Expressão incompleta/);
});
