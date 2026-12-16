import test from "node:test";
import assert from "node:assert/strict";
import { createPropertyRegistry } from "../scripts/core/property-registry.js";

test("core definitions retain their canonical identity when sources enrich the same path", () => {
  const registry = createPropertyRegistry({
    core: [{ id:"core.attributes.for", path:"attributes.for.value", label:"Força", type:"number", readOnly:false }],
    native: [{ id:"native.for", key:"attributes.for.value", label:"Força atual", type:"number", targetPath:"attributes.for" }]
  });
  const property = registry.getByPath("attributes.for.value");
  assert.equal(property.id, "core.attributes.for");
  assert.equal(property.origin, "core");
  assert.equal(registry.getById(property.id).path, "attributes.for.value");
  assert.equal(registry.list.length, 1);
});

test("ID collisions across different paths are resolved deterministically", () => {
  const registry = createPropertyRegistry({
    custom: [
      { id:"shared-id", path:"attributes.for.value", label:"Força" },
      { id:"shared-id", path:"attributes.des.value", label:"Destreza" }
    ]
  });
  const strength = registry.getByPath("attributes.for.value");
  const dexterity = registry.getByPath("attributes.des.value");
  assert.notEqual(strength.id, dexterity.id);
  assert.equal(registry.getById(strength.id).path, strength.path);
  assert.equal(registry.getById(dexterity.id).path, dexterity.path);
});

test("replacing a non-core definition removes its stale ID mapping", () => {
  const registry = createPropertyRegistry({
    native: [{ id:"native-value", key:"resources.pv.value", type:"number" }],
    custom: [{ id:"custom-value", path:"resources.pv.value", type:"resource" }]
  });
  assert.equal(registry.getById("native-value"), null);
  assert.equal(registry.getById("custom-value").path, "resources.pv.value");
  assert.equal(registry.getByPath("resources.pv.value").id, "custom-value");
});

test("unsafe paths and inactive definitions are excluded", () => {
  const registry = createPropertyRegistry({
    custom: [
      { id:"unsafe", path:"attributes.__proto__.polluted" },
      { id:"inactive", path:"attributes.hidden.value", active:false }
    ]
  });
  assert.equal(registry.list.length, 0);
  assert.equal(registry.resolve("attributes.__proto__.polluted"), null);
});


test("canonical paths take precedence over another definition's legacy reference", () => {
  const registry = createPropertyRegistry({
    custom: [
      { id: "current", path: "attributes.dex.value" },
      { id: "legacy-owner", path: "attributes.agility.value", legacyKeys: ["attributes.dex.value"] }
    ]
  });

  assert.equal(registry.resolve("attributes.dex.value").id, "current");
});

test("a unique legacy path resolves to its canonical definition", () => {
  const registry = createPropertyRegistry({
    custom: [
      { id: "renamed", path: "attributes.dexterity.value", legacyKeys: ["attributes.dex.value"] }
    ]
  });

  assert.equal(registry.resolve("attributes.dex.value").id, "renamed");
});

test("ambiguous legacy paths do not resolve to an arbitrary definition", () => {
  const registry = createPropertyRegistry({
    custom: [
      { id: "first", path: "attributes.dexterity.value", legacyKeys: ["attributes.dex.value"] },
      { id: "second", path: "attributes.agility.value", legacyKeys: ["attributes.dex.value"] }
    ]
  });

  assert.equal(registry.resolve("attributes.dex.value"), null);
  assert.equal(registry.getByPath("attributes.dexterity.value").id, "first");
  assert.equal(registry.getByPath("attributes.agility.value").id, "second");
});
