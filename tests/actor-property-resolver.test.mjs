import test from "node:test";
import assert from "node:assert/strict";
import {
  createActorPropertyResolver,
  readOwnPropertyPath
} from "../scripts/core/actor-property-resolver.js";

test("own-property reader preserves zero, false, empty strings and null", () => {
  const source = { system: { zero: 0, disabled: false, empty: "", explicitNull: null } };
  assert.equal(readOwnPropertyPath(source.system, "zero"), 0);
  assert.equal(readOwnPropertyPath(source.system, "disabled"), false);
  assert.equal(readOwnPropertyPath(source.system, "empty"), "");
  assert.equal(readOwnPropertyPath(source.system, "explicitNull"), null);
  assert.equal(readOwnPropertyPath(source.system, "missing"), undefined);
});

test("own-property reader rejects inherited and prototype-related paths", () => {
  const inherited = Object.create({ value: 12 });
  inherited.own = 3;
  assert.equal(readOwnPropertyPath(inherited, "own"), 3);
  assert.equal(readOwnPropertyPath(inherited, "value"), undefined);
  assert.equal(readOwnPropertyPath({}, "__proto__.polluted"), undefined);
  assert.equal(readOwnPropertyPath({}, "constructor.prototype"), undefined);
});

test("resolver returns a stable structured result for a direct Actor system value", () => {
  const resolver = createActorPropertyResolver();
  const result = resolver.resolve({ system: { resources: { pv: { value: 0 } } } }, "resources.pv.value");
  assert.deepEqual(result, {
    found: true,
    value: 0,
    canonicalPath: "resources.pv.value",
    sourcePath: "resources.pv.value",
    origin: "actor-system",
    valueType: "number",
    readOnly: false,
    virtual: false,
    ambiguous: false
  });
});

test("resolver uses adapter precedence and preserves source metadata", () => {
  const resolver = createActorPropertyResolver({
    normalizePath: path => String(path).startsWith("system.") ? String(path).slice(7) : String(path),
    adapters: [
      { origin: "rulebook", resolve: ({ path }) => path === "identity.level"
        ? { matched: true, value: 0, sourcePath: "progression.level", readOnly: true }
        : { matched: false } }
    ]
  });
  const result = resolver.resolve({ system: { identity: { level: 9 } } }, "system.identity.level");
  assert.equal(result.value, 0);
  assert.equal(result.canonicalPath, "identity.level");
  assert.equal(result.sourcePath, "progression.level");
  assert.equal(result.origin, "rulebook");
  assert.equal(result.readOnly, true);
});

test("ambiguous adapter results stop resolution instead of falling through", () => {
  const resolver = createActorPropertyResolver({
    adapters: [
      { origin: "aliases", resolve: () => ({ ambiguous: true }) },
      { origin: "fallback", resolve: () => ({ matched: true, value: "wrong" }) }
    ]
  });
  const result = resolver.resolve({ system: { custom: { value: "stored" } } }, "custom.value");
  assert.equal(result.ambiguous, true);
  assert.equal(result.found, false);
  assert.equal(result.origin, "aliases");
});

test("resolver marks invalid paths and missing values distinctly", () => {
  const resolver = createActorPropertyResolver();
  const invalid = resolver.resolve({ system: {} }, "constructor.prototype");
  const missing = resolver.resolve({ system: {} }, "identity.level");
  assert.equal(invalid.origin, "invalid");
  assert.equal(invalid.found, false);
  assert.equal(missing.origin, "missing");
  assert.equal(missing.canonicalPath, "identity.level");
  assert.equal(missing.found, false);
});
