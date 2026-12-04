import test from "node:test";
import assert from "node:assert/strict";
import { serializeActorPropertyWrite, writePropertyExpression } from "../scripts/core/actor-property-writes.js";

test("gravações concorrentes do mesmo Actor são serializadas na ordem solicitada", async () => {
  const actor = {};
  const order = [];
  let releaseFirst, signalFirstStarted;
  const gate = new Promise(resolve => { releaseFirst = resolve; });
  const firstStarted = new Promise(resolve => { signalFirstStarted = resolve; });

  const first = serializeActorPropertyWrite(actor, async () => {
    order.push("first:start");
    signalFirstStarted();
    await gate;
    order.push("first:end");
    return 1;
  });
  const second = serializeActorPropertyWrite(actor, async () => {
    order.push("second:start");
    order.push("second:end");
    return 2;
  });

  await firstStarted;
  assert.deepEqual(order, ["first:start"]);
  releaseFirst();
  assert.deepEqual(await Promise.all([first, second]), [1, 2]);
  assert.deepEqual(order, ["first:start", "first:end", "second:start", "second:end"]);
});

test("gravações de Actors diferentes não compartilham a mesma fila", async () => {
  const actorA = {}, actorB = {};
  const started = [];
  let releaseA, releaseB, signalAStarted, signalBStarted;
  const gateA = new Promise(resolve => { releaseA = resolve; });
  const gateB = new Promise(resolve => { releaseB = resolve; });
  const aStarted = new Promise(resolve => { signalAStarted = resolve; });
  const bStarted = new Promise(resolve => { signalBStarted = resolve; });

  const writeA = serializeActorPropertyWrite(actorA, async () => { started.push("A"); signalAStarted(); await gateA; });
  const writeB = serializeActorPropertyWrite(actorB, async () => { started.push("B"); signalBStarted(); await gateB; });
  await Promise.all([aStarted, bStarted]);

  assert.deepEqual(started.sort(), ["A", "B"]);
  releaseA();
  releaseB();
  await Promise.all([writeA, writeB]);
});

test("falha de uma gravação não bloqueia a próxima operação do mesmo Actor", async () => {
  const actor = {};
  const originalError = console.error;
  const originalUi = globalThis.ui;
  console.error = () => {};
  globalThis.ui = { notifications: { error() {} } };
  try {
    const failed = serializeActorPropertyWrite(actor, async () => { throw new Error("falha simulada"); });
    const next = serializeActorPropertyWrite(actor, async () => "ok");
    await assert.rejects(failed, /falha simulada/);
    assert.equal(await next, "ok");
  } finally {
    console.error = originalError;
    if (originalUi === undefined) delete globalThis.ui;
    else globalThis.ui = originalUi;
  }
});

test("expressões são gravadas em clone e a remoção preserva os demais caminhos", async () => {
  const original = { nested: { keep: true, value: "old" }, other: "preservar" };
  const writes = [];
  const originalFoundry = globalThis.foundry;
  globalThis.foundry = { utils: { deepClone: value => structuredClone(value) } };
  const actor = {
    getFlag: () => original,
    async setFlag(scope, key, value) { writes.push({ scope, key, value }); }
  };

  try {
    await writePropertyExpression(actor, "nested.value", "{{ @resources.pv.value }}");
    assert.deepEqual(original, { nested: { keep: true, value: "old" }, other: "preservar" });
    assert.deepEqual(writes[0], {
      scope: "nexus",
      key: "propertyExpressions",
      value: { nested: { keep: true, value: "{{ @resources.pv.value }}" }, other: "preservar" }
    });

    await writePropertyExpression(actor, "nested.value", null);
    assert.deepEqual(writes[1].value, { nested: { keep: true }, other: "preservar" });
  } finally {
    if (originalFoundry === undefined) delete globalThis.foundry;
    else globalThis.foundry = originalFoundry;
  }
});


test("expressões rejeitam caminhos inseguros, vazios e excessivamente longos", async () => {
  const writes = [];
  const originalFoundry = globalThis.foundry;
  globalThis.foundry = { utils: { deepClone: value => structuredClone(value) } };
  const actor = {
    getFlag: () => ({}),
    async setFlag(...args) { writes.push(args); }
  };
  try {
    for (const path of ["", "   ", "__proto__.polluted", "nested.constructor.prototype", "nested.bad path", "a".repeat(301)]) {
      await assert.rejects(writePropertyExpression(actor, path, "x"), /Caminho de expressão/);
    }
    assert.equal(writes.length, 0);
  } finally {
    if (originalFoundry === undefined) delete globalThis.foundry;
    else globalThis.foundry = originalFoundry;
  }
});

test("expressões não substituem objetos intermediários por valores incompatíveis", async () => {
  const originalFoundry = globalThis.foundry;
  globalThis.foundry = { utils: { deepClone: value => structuredClone(value) } };
  const original = { nested: "preservar" };
  const writes = [];
  const actor = {
    getFlag: () => original,
    async setFlag(...args) { writes.push(args); }
  };
  try {
    await assert.rejects(writePropertyExpression(actor, "nested.value", "x"), /conflita/);
    assert.deepEqual(original, { nested: "preservar" });
    assert.equal(writes.length, 0);
  } finally {
    if (originalFoundry === undefined) delete globalThis.foundry;
    else globalThis.foundry = originalFoundry;
  }
});
