import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizeNexusPropertyPath } from "../scripts/core/property-paths.js";
import {
  copyActorAliasCustomData,
  getActorAliasCustomValue,
  resolveActorAliasPath
} from "../scripts/core/actor-aliases.js";


test("canonical alias keys take precedence over another alias legacy key", () => {
  const current = { id: "current", key: "custom.new_name", legacyKeys: [] };
  const old = { id: "old", key: "custom.other", legacyKeys: ["custom.new_name"] };
  const result = resolveActorAliasPath([old, current], "custom.new_name.value");

  assert.equal(result.alias, current);
  assert.equal(result.suffix, "value");
  assert.equal(result.ambiguous, false);
});

test("ambiguous legacy alias paths are rejected instead of choosing the first entry", () => {
  const first = { id: "first", key: "custom.first", legacyKeys: ["custom.old"] };
  const second = { id: "second", key: "custom.second", legacyKeys: ["custom.old"] };
  const result = resolveActorAliasPath([first, second], "custom.old.value");

  assert.equal(result.alias, null);
  assert.equal(result.ambiguous, true);
});

test("alias resolution prefers the longest canonical prefix", () => {
  const parent = { id: "parent", key: "custom.stats", legacyKeys: [] };
  const child = { id: "child", key: "custom.stats.power", legacyKeys: [] };
  const result = resolveActorAliasPath([parent, child], "custom.stats.power.value");

  assert.equal(result.alias, child);
  assert.equal(result.suffix, "value");
});


test("legacy alias paths use the same canonical normalization as runtime bindings", () => {
  const alias = { id: "legacy", key: "attributes.for.value", legacyKeys: ["attribute.for.value"] };
  const result = resolveActorAliasPath([alias], "attributes.for.value", normalizeNexusPropertyPath);

  assert.equal(result.alias, alias);
  assert.equal(result.suffix, "");
  assert.equal(result.ambiguous, false);
});

test("runtime binding refuses ambiguous alias matches instead of falling through to raw paths", () => {
  const source = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
  const resolverStart = source.indexOf("const resolveAliasPath");
  const resolverEnd = source.indexOf("const clamp =", resolverStart);
  const resolver = source.slice(resolverStart, resolverEnd);
  const propertyResolver = readFileSync(new URL("../scripts/core/property-resolver.js", import.meta.url), "utf8");

  assert.ok(resolver.includes("resolveActorAliasPath(aliases, lookupPath, normalizeNexusPropertyPath)"));
  assert.ok(resolver.includes("if (match.ambiguous)"));
  assert.ok(propertyResolver.includes("if (alias.ambiguous) return { value: \"\", path: \"\", ambiguous: true }"));
  assert.ok(source.includes("!aliasResolution.ambiguous"));
  assert.ok(source.includes("A propriedade possui referências antigas ambíguas"));

  const valueEditor = readFileSync(new URL("../scripts/sheets/actor-property-value-listeners.js", import.meta.url), "utf8");
  assert.ok(valueEditor.includes("if (resolvedPath.ambiguous)"));
  assert.ok(valueEditor.includes("não pode ser alterada com segurança"));
});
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
