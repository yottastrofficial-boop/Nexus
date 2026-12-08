import assert from "node:assert/strict";
import { createPropertyRegistry } from "../scripts/core/property-registry.js";

const registry = createPropertyRegistry({
  core: [
    { id: "core.health", path: "resources.pv.value", label: "PV", type: "number", derived: false }
  ],
  native: [
    { id: "native.health", key: "resources.pv.value", label: "Vida", type: "string" },
    { id: "native.custom", key: "custom.energy", label: "Energia nativa", type: "number", legacyKeys: ["legacy.energy"] }
  ],
  custom: [
    { id: "custom.energy", path: "custom.energy", label: "Energia personalizada", type: "number" }
  ]
});

assert.equal(registry.list.length, 2, "each normalized path must have one canonical definition");
assert.equal(registry.getByPath("resources.pv.value")?.id, "core.health", "core identity remains authoritative");
assert.equal(registry.getById("core.health"), registry.getByPath("resources.pv.value"));
assert.equal(registry.getById("native.health"), null, "overridden native IDs must not remain as stale aliases");
assert.equal(registry.getByPath("custom.energy")?.id, "custom.energy");
assert.equal(registry.getById("native.custom"), null, "replaced custom-path definitions must not remain addressable by obsolete IDs");
assert.equal(registry.getById("custom.energy"), registry.getByPath("custom.energy"));
assert.equal(registry.resolve("legacy.energy"), registry.getByPath("custom.energy"), "legacy paths resolve to the final canonical definition");
assert.equal(registry.getByPath("system.resources.pv.value"), registry.getByPath("resources.pv.value"));

console.log("NEXUS property registry identity: tests passed.");
