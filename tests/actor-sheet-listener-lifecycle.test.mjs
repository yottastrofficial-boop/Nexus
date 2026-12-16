import test from "node:test";
import assert from "node:assert/strict";
import { disposeActorSheetListenerResources } from "../scripts/sheets/actor-sheet-listener-lifecycle.js";

test("descarta todos os recursos globais da ficha e zera seus registros", () => {
  const calls = [];
  const sheet = {
    _nexusSheetLibraryContextCleanup: () => calls.push("context-menu"),
    _nexusCreateGroupClickCleanup: () => calls.push("create-group"),
    _nexusPendingResourceValueSavesCleanup: () => calls.push("pending-saves"),
    _nexusPropertyPickerWindowCleanup: () => calls.push("property-picker-window")
  };

  assert.deepEqual(disposeActorSheetListenerResources(sheet), []);
  assert.deepEqual(calls, ["context-menu", "create-group", "pending-saves", "property-picker-window"]);
  assert.equal(sheet._nexusSheetLibraryContextCleanup, null);
  assert.equal(sheet._nexusCreateGroupClickCleanup, null);
  assert.equal(sheet._nexusPendingResourceValueSavesCleanup, null);
  assert.equal(sheet._nexusPropertyPickerWindowCleanup, null);
});

test("continua descartando os demais recursos quando uma rotina falha", () => {
  const calls = [];
  const failure = new Error("cleanup failure");
  const sheet = {
    _nexusSheetLibraryContextCleanup: () => { throw failure; },
    _nexusCreateGroupClickCleanup: () => calls.push("create-group"),
    _nexusPendingResourceValueSavesCleanup: () => calls.push("pending-saves")
  };

  const errors = disposeActorSheetListenerResources(sheet);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].key, "_nexusSheetLibraryContextCleanup");
  assert.equal(errors[0].error, failure);
  assert.deepEqual(calls, ["create-group", "pending-saves"]);
  assert.equal(sheet._nexusSheetLibraryContextCleanup, null);
});

test("é idempotente e aceita ausência de ficha", () => {
  const sheet = { _nexusCreateGroupClickCleanup: () => { throw new Error("must run once"); } };
  assert.equal(disposeActorSheetListenerResources(sheet).length, 1);
  assert.deepEqual(disposeActorSheetListenerResources(sheet), []);
  assert.deepEqual(disposeActorSheetListenerResources(null), []);
});
