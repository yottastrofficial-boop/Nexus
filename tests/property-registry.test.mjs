import test from "node:test";
import assert from "node:assert/strict";
import { createPropertyRegistry } from "../scripts/core/property-registry.js";

test("índice por ID acompanha a definição vencedora quando uma origem substitui outra", () => {
  const registry = createPropertyRegistry({
    native: [{ key: "custom.energy", label: "Energia nativa", type: "number" }],
    custom: [{ key: "custom.energy", label: "Energia personalizada", type: "number" }]
  });

  const byPath = registry.getByPath("custom.energy");
  const byCurrentId = registry.getById("nexus.custom.custom-energy");

  assert.equal(byPath.label, "Energia personalizada");
  assert.equal(byCurrentId, byPath);
  assert.equal(registry.getById("nexus.native.custom-energy"), null);
  assert.equal(registry.resolve("custom.energy"), byPath);
});

test("definições Core preservam identidade e metadados diante de origens posteriores", () => {
  const registry = createPropertyRegistry({
    core: [{ id: "nexus.core.energy", path: "resources.energy.value", label: "Energia", type: "number", readOnly: true }],
    native: [{ id: "native.energy", key: "resources.energy.value", label: "Energia local", type: "string", readOnly: false }],
    custom: [{ id: "custom.energy", key: "resources.energy.value", label: "Energia personalizada", type: "string", readOnly: false }]
  });

  const definition = registry.getByPath("resources.energy.value");
  assert.equal(definition.id, "nexus.core.energy");
  assert.equal(definition.origin, "core");
  assert.equal("type" in definition, false);
  assert.equal(definition.readOnly, true);
  assert.equal(registry.getById("nexus.core.energy"), definition);
  assert.equal(registry.getById("native.energy"), null);
  assert.equal(registry.getById("custom.energy"), null);
});

test("resolução mantém normalização de caminhos e aliases legados", () => {
  const registry = createPropertyRegistry({
    core: [{ path: "resources.energy.value", label: "Energia", legacyKeys: ["resources.energy"] }]
  });

  assert.equal(registry.resolve("system.resources.energy.value").path, "resources.energy.value");
  assert.equal(registry.resolve("resources.energy").path, "resources.energy.value");
  assert.equal(registry.resolve("resources.__proto__.value"), null);
});
