import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { serializeActorPropertyWrite } from "../scripts/core/actor-property-writes.js";

test("a fila serializada registra e notifica falhas exatamente uma vez", async () => {
  const previousUi = globalThis.ui;
  const previousError = console.error;
  const notifications = [];
  const logs = [];
  const error = new Error("falha simulada de persistência");
  globalThis.ui = { notifications: { error: message => notifications.push(message) } };
  console.error = (...args) => logs.push(args);

  try {
    await assert.rejects(
      serializeActorPropertyWrite({}, async () => { throw error; }),
      error
    );
    assert.deepEqual(notifications, [
      "Não foi possível concluir o salvamento da propriedade. Confira o valor antes de continuar."
    ]);
    assert.equal(logs.length, 1);
    assert.equal(logs[0][0], "NEXUS | Falha ao salvar uma propriedade do Actor.");
    assert.equal(logs[0][1], error);
  } finally {
    console.error = previousError;
    if (previousUi === undefined) delete globalThis.ui;
    else globalThis.ui = previousUi;
  }
});

test("a fila serializada permanece segura quando a interface de notificações não está disponível", async () => {
  const previousUi = globalThis.ui;
  const previousError = console.error;
  globalThis.ui = undefined;
  console.error = () => {};
  try {
    await assert.rejects(
      serializeActorPropertyWrite({}, async () => { throw new Error("sem interface"); }),
      /sem interface/
    );
  } finally {
    console.error = previousError;
    if (previousUi === undefined) delete globalThis.ui;
    else globalThis.ui = previousUi;
  }
});

test("o listener consome a rejeição depois do tratamento central da fila", () => {
  const source = readFileSync(new URL("../scripts/sheets/actor-property-value-listeners.js", import.meta.url), "utf8");
  assert.ok(source.includes("serialized writer already logs/notifies before rethrowing"));
  assert.ok(source.includes("}).catch(() => {});"));
  assert.doesNotMatch(source, /reportActorPropertyWriteError/);
});

test("a ativação do Canvas ocorre uma única vez e somente após a preparação da renderização", () => {
  const listenerSource = readFileSync(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");
  const sheetSource = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
  assert.equal(listenerSource.includes("sheet._activateCanvas(html)"), false);
  assert.ok(listenerSource.includes("Canvas activation is owned by NexusActorSheet._onRender"));
  const mediaIndex = sheetSource.indexOf("this._renderRichMedia(form)");
  const refreshIndex = sheetSource.indexOf("this._refreshBoundComponents();", mediaIndex);
  const activationIndex = sheetSource.indexOf("this._activateCanvas($(form))", refreshIndex);
  assert.ok(mediaIndex >= 0 && refreshIndex > mediaIndex && activationIndex > refreshIndex,
    "Canvas deve ser ativado depois da mídia e dos componentes vinculados");
  assert.equal(sheetSource.split("this._activateCanvas($(form))").length - 1, 1);
});


test("the Inspector does not nest the public property service inside the same Actor write queue", () => {
  const source = readFileSync(new URL("../scripts/sheets/actor-property-value-listeners.js", import.meta.url), "utf8");
  assert.ok(source.includes("const persistChange = async () => {"));
  assert.ok(source.includes("? persistChange()"));
  assert.ok(source.includes(": serializeActorPropertyWrite(sheet.actor, persistChange)"));
  assert.doesNotMatch(
    source,
    /serializeActorPropertyWrite\(sheet\.actor, async[\s\S]*?propertyService\.write/,
    "A gravação pública já serializa internamente e não pode ficar aninhada na mesma fila"
  );
});
