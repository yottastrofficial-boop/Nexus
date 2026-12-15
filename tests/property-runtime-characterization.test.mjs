import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateNexusSkillFormula,
  getNexusAttributeValue
} from "../scripts/core/skills.js";
import { getNexusRulebookPropertyValue } from "../scripts/core/property-schema.js";
import { createPropertyRegistry } from "../scripts/core/property-registry.js";
import {
  normalizeNexusPropertyPath,
  normalizeNexusFormulaIdentifier
} from "../scripts/core/property-paths.js";

function createActor(overrides = {}) {
  return {
    name: "Personagem de teste",
    system: {
      identity: { level: 4 },
      attributes: {
        for: { value: 4 },
        des: { value: 9 },
        sab: { value: 0 },
        int: { value: -2 },
        car: { value: 3 },
        von: { value: 1 }
      },
      progression: { mb: { value: 2 } },
      resources: { pv: { value: 0, max: 20, temporary: 0 } },
      skills: {
        athletics: { proficientLevel: 2, value: 0 },
        acrobatics: { proficientLevel: -1, value: 0 }
      },
      encumbrance: { overloaded: { value: false } },
      ...overrides
    }
  };
}

test("canonical property reads preserve zero and false as existing values", () => {
  const actor = createActor();

  const pv = getNexusRulebookPropertyValue(actor, "resources.pv.value");
  const overloaded = getNexusRulebookPropertyValue(actor, "encumbrance.overloaded.value");

  assert.equal(pv.matched, true);
  assert.equal(pv.value, 0);
  assert.equal(overloaded.matched, true);
  assert.equal(overloaded.value, false);
});

test("rulebook property reads preserve legacy storage source metadata", () => {
  const actor = createActor({
    progression: {},
    combat: { mb: 3 }
  });

  const result = getNexusRulebookPropertyValue(actor, "progression.mb.value");

  assert.equal(result.matched, true);
  assert.equal(result.value, 3);
  assert.equal(result.sourcePath, "combat.mb");
});

test("legacy skill keys resolve to the canonical skill definition", () => {
  const actor = createActor({
    skills: {
      athletics: { value: 5, proficientLevel: 1 }
    }
  });

  const result = getNexusRulebookPropertyValue(actor, "skills.atletismo.value");

  assert.equal(result.matched, true);
  assert.equal(result.value, 5);
  assert.equal(result.sourcePath, "skills.athletics.value");
});

test("skill formula aliases remain contextual to the selected skill", () => {
  const actor = createActor();

  assert.equal(
    evaluateNexusSkillFormula(actor, "athletics", "for + mb * proficiencia"),
    6
  );
  assert.equal(
    evaluateNexusSkillFormula(actor, "acrobatics", "for + mb * proficiencia"),
    7
  );
});

test("skill formula proficiency keeps its sign while proficientLevel keeps its magnitude", () => {
  const actor = createActor();

  assert.equal(evaluateNexusSkillFormula(actor, "athletics", "proficiencia"), 1);
  assert.equal(evaluateNexusSkillFormula(actor, "athletics", "proficientLevel"), 2);
  assert.equal(evaluateNexusSkillFormula(actor, "acrobatics", "proficiencia"), -1);
  assert.equal(evaluateNexusSkillFormula(actor, "acrobatics", "proficientLevel"), -1);
});

test("formula and property path normalizers expose distinct scoped contracts", () => {
  assert.equal(normalizeNexusFormulaIdentifier("FOR"), "attributes.for.value");
  assert.equal(normalizeNexusPropertyPath("actor.system.skills.atletismo.value"), "skills.athletics.value");
  assert.equal(normalizeNexusPropertyPath("attributes.body.for.value"), "attributes.for.value");
});

test("property registry resolves canonical paths before legacy references and rejects ambiguity", () => {
  const registry = createPropertyRegistry({
    custom: [
      { id: "canonical", path: "attributes.dex.value" },
      { id: "legacy-one", path: "attributes.dexterity.value", legacyKeys: ["attributes.old-dex.value", "attributes.ambiguous.value"] },
      { id: "legacy-two", path: "attributes.agility.value", legacyKeys: ["attributes.ambiguous.value"] }
    ]
  });

  assert.equal(registry.resolve("attributes.dex.value").id, "canonical");
  assert.equal(registry.resolve("attributes.dexterity.value").id, "legacy-one");
  assert.equal(registry.resolve("attributes.agility.value").id, "legacy-two");
  assert.equal(registry.resolve("attributes.old-dex.value").id, "legacy-one");
  assert.equal(registry.resolve("attributes.ambiguous.value"), null);
  assert.equal(getNexusAttributeValue(createActor(), "for"), 4);
});
