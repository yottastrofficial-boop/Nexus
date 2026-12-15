import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  copyActorAliasCustomData,
  getActorAliasCustomValue
} from "../scripts/core/actor-aliases.js";

test("alias rename copies the payload and retains the legacy value for recovery", () => {
  const customData = { custom: { old_name: { value: 12, label: "Antigo" } } };
  const result = copyActorAliasCustomData(customData, "custom.old_name", "custom.new_name");

  assert.deepEqual(result, { status: "copied", changed: true });
  assert.deepEqual(customData.custom.old_name, { value: 12, label: "Antigo" });
  assert.deepEqual(customData.custom.new_name, { value: 12, label: "Antigo" });
});

test("renamed alias reads its legacy payload if the copy step did not complete", () => {
  const customData = { custom: { old_name: { value: 7 } } };
  const alias = { key: "custom.new_name", legacyKeys: ["custom.old_name"] };

  assert.deepEqual(getActorAliasCustomValue(customData, alias), { value: 7 });
});

test("renamed alias prefers the canonical payload after a successful copy", () => {
  const customData = { custom: { old_name: { value: 7 }, new_name: { value: 9 } } };
  const alias = { key: "custom.new_name", legacyKeys: ["custom.old_name"] };

  assert.deepEqual(getActorAliasCustomValue(customData, alias), { value: 9 });
});

test("copy refuses an occupied destination without changing either value", () => {
  const customData = { custom: { old_name: 7, new_name: 9 } };
  const before = structuredClone(customData);

  assert.deepEqual(
    copyActorAliasCustomData(customData, "custom.old_name", "custom.new_name"),
    { status: "conflict", changed: false }
  );
  assert.deepEqual(customData, before);
});

test("copy rejects unsafe paths and preserves the original data", () => {
  const customData = { custom: { old_name: 7 } };
  const before = structuredClone(customData);

  assert.equal(copyActorAliasCustomData(customData, "custom.old_name", "custom.__proto__.polluted").status, "invalid");
  assert.deepEqual(customData, before);
});


test("copy ignores inherited source properties instead of cloning prototype members", () => {
  const customData = { custom: {} };
  assert.deepEqual(
    copyActorAliasCustomData(customData, "custom.toString", "custom.new_name"),
    { status: "missing", changed: false }
  );
  assert.deepEqual(customData, { custom: {} });
});

test("copy refuses inherited destination segments without mutating the object", () => {
  const customData = { custom: { old_name: { value: 3 } } };
  const before = structuredClone(customData);
  assert.deepEqual(
    copyActorAliasCustomData(customData, "custom.old_name", "custom.toString.value"),
    { status: "conflict", changed: false }
  );
  assert.deepEqual(customData, before);
});

test("alias and native-property handlers publish recoverable definitions before dependent writes", () => {
  const source = readFileSync(new URL("../scripts/sheets/actor-alias-listeners.js", import.meta.url), "utf8");
  const nativeRenameStart = source.indexOf('if (field === "keySuffix")', source.indexOf('bindSerialized("[data-native-property-field]'));
  const nativeRename = source.slice(nativeRenameStart, source.indexOf('bindSerialized("[data-native-property-reset]'));
  const aliasRenameStart = source.indexOf('else if (field === "keySuffix")', source.indexOf('bindSerialized("[data-alias-field]'));
  const aliasRename = source.slice(aliasRenameStart, source.indexOf('bindSerialized("[data-alias-copy]'));
  const nativeReset = source.slice(source.indexOf('bindSerialized("[data-native-property-reset]'), source.indexOf('html.find("[data-alias-new-type]'));
  const aliasReset = source.slice(source.indexOf('bindSerialized("[data-alias-reset]'), source.indexOf('bindSerialized("[data-alias-delete]'));

  const assertOrdered = (source, before, after) => {
    const beforeIndex = source.indexOf(before);
    const afterIndex = source.indexOf(after);
    assert.notEqual(beforeIndex, -1, `Expected persistence step: ${before}`);
    assert.notEqual(afterIndex, -1, `Expected persistence step: ${after}`);
    assert.ok(beforeIndex < afterIndex, `Expected ${before} before ${after}`);
  };

  assertOrdered(nativeRename, 'setFlag("nexus", "nativeProperties"', 'setFlag("nexus", "customData"');
  assertOrdered(nativeRename, 'setFlag("nexus", "customData"', "sheet._writeLayouts");
  assertOrdered(aliasRename, 'setFlag("nexus", "aliases"', 'setFlag("nexus", "customData"');
  assertOrdered(aliasRename, 'setFlag("nexus", "customData"', "sheet._writeLayouts");
  assertOrdered(nativeReset, 'setFlag("nexus", "customData"', 'setFlag("nexus", "nativeProperties"');
  assertOrdered(nativeReset, 'setFlag("nexus", "nativeProperties"', "sheet._writeLayouts");
  assertOrdered(aliasReset, 'setFlag("nexus", "aliases"', 'setFlag("nexus", "customData"');
  assertOrdered(aliasReset, 'setFlag("nexus", "customData"', "sheet._writeLayouts");
});
