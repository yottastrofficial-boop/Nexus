import test from "node:test";
import assert from "node:assert/strict";
import { getNexusRulebookPropertyValue, NEXUS_RULEBOOK_PROPERTY_DEFINITIONS } from "../scripts/core/property-schema.js";

test("leitura preserva zero como valor numérico válido", () => {
  const result = getNexusRulebookPropertyValue({
    system: { resources: { pv: { value: 0 } } }
  }, "resources.pv.value");

  assert.equal(result.matched, true);
  assert.equal(result.value, 0);
  assert.equal(result.readOnly, false);
  assert.equal(result.sourcePath, "resources.pv.value");
});

test("leitura preserva false como valor booleano válido", () => {
  const result = getNexusRulebookPropertyValue({
    system: { encumbrance: { overloaded: { value: false } } }
  }, "encumbrance.overloaded.value");

  assert.equal(result.matched, true);
  assert.equal(result.value, false);
  assert.equal(result.readOnly, false);
});

test("leitura preserva string vazia e distingue propriedade ausente", () => {
  const actor = { system: { identity: { concept: "" } } };
  const empty = getNexusRulebookPropertyValue(actor, "identity.concept");
  const missing = getNexusRulebookPropertyValue(actor, "identity.unknown");

  assert.equal(empty.matched, true);
  assert.equal(empty.value, "");
  assert.equal(missing.matched, false);
});

test("definições Core não impõem tipos primitivos às propriedades", () => {
  assert.equal(NEXUS_RULEBOOK_PROPERTY_DEFINITIONS.every(definition => !("type" in definition)), true);
});
