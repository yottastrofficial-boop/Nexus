import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { reportActorPropertyWriteError } from "../scripts/sheets/actor-property-value-listeners.js";

test("falhas ao salvar propriedades são registradas e comunicadas ao usuário", () => {
  const previousUi = globalThis.ui;
  const previousError = console.error;
  const notifications = [];
  const logs = [];
  const error = new Error("falha simulada de persistência");
  globalThis.ui = { notifications: { error: message => notifications.push(message) } };
  console.error = (...args) => logs.push(args);

  try {
    reportActorPropertyWriteError(error);
    assert.deepEqual(notifications, ["Não foi possível salvar a alteração: falha simulada de persistência"]);
    assert.equal(logs.length, 1);
    assert.equal(logs[0][0], "NEXUS | Falha ao salvar propriedade do Actor:");
    assert.equal(logs[0][1], error);
  } finally {
    console.error = previousError;
    if (previousUi === undefined) delete globalThis.ui;
    else globalThis.ui = previousUi;
  }
});

test("o tratamento de falha permanece seguro quando a interface de notificações não está disponível", () => {
  const previousUi = globalThis.ui;
  const previousError = console.error;
  globalThis.ui = undefined;
  console.error = () => {};
  try {
    assert.doesNotThrow(() => reportActorPropertyWriteError(new Error("sem interface")));
  } finally {
    console.error = previousError;
    if (previousUi === undefined) delete globalThis.ui;
    else globalThis.ui = previousUi;
  }
});

test("o listener encaminha falhas da fila de gravação ao tratador visível", () => {
  const source = readFileSync(new URL("../scripts/sheets/actor-property-value-listeners.js", import.meta.url), "utf8");
  assert.match(source, /\}\)\.catch\(reportActorPropertyWriteError\);/);
  assert.doesNotMatch(source, /\}\.catch\(\(\)\s*=>\s*\{\}\);/);
});
