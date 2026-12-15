import test from "node:test";
import assert from "node:assert/strict";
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
