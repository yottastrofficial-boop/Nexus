import test from "node:test";
import assert from "node:assert/strict";
import { evaluateNexusSkillFormula, getNexusSkillRows, getNexusSkillModifier } from "../scripts/core/skills.js";
import { createNexusActorPropertyRuntime } from "../scripts/core/actor-property-runtime.js";
import { isSafeActorAliasKey, normalizeActorAliasDefinition } from "../scripts/core/actor-aliases.js";
import {
  NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
  getNexusRulebookPropertyValue
} from "../scripts/core/property-schema.js";
import { NEXUS_SKILLS, NEXUS_ATTRIBUTES } from "../scripts/core/skills.js";
import { normalizeNexusFormulaIdentifier, normalizeNexusPropertyPath } from "../scripts/core/property-paths.js";
import { evaluateNexusExpression, evaluateNexusFormula } from "../scripts/core/formula-engine.js";

const getPath = (root, path) => String(path ?? "").split(".").reduce((value, key) => value?.[key], root);
const propertyRuntime = createNexusActorPropertyRuntime({
  evaluateExpression: evaluateNexusExpression,
  evaluateFormula: evaluateNexusFormula,
  resolveFormulaIdentifier: normalizeNexusFormulaIdentifier,
  normalizePropertyPath: normalizeNexusPropertyPath,
  getDefaultTokenImage: () => "default-token.webp",
  getRulebookPropertyValue: getNexusRulebookPropertyValue,
  rulebookDefinitions: NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
  skills: NEXUS_SKILLS,
  attributes: NEXUS_ATTRIBUTES,
  getPath,
  normalizeAliasDefinition: alias => normalizeActorAliasDefinition(alias, () => "generated-alias"),
  safeAliasKey: isSafeActorAliasKey
});
const resolveProperty = (path, actor) => propertyRuntime.resolve(actor, path).value;
const createActor = () => {
  const flags = {
    nativeProperties: [],
    aliases: [{ id: "focus", key: "custom.focus", label: "Foco", category: "custom", type: "number" }],
    customData: { custom: { focus: 3 } }
  };
  return {
    system: {
      attributes: { for: { value: 4 }, des: { value: 7 } },
      skills: { athletics: { proficientLevel: 1, formula: "for + custom.focus" } }
    },
    getFlag: (_scope, key) => flags[key]
  };
};

test("perícia preserva aliases contextuais e resolve propriedades personalizadas pelo runtime", () => {
  const actor = createActor();

  const athletics = evaluateNexusSkillFormula(actor, "athletics", "for + custom.focus + proficiencia", {
    resolveProperty
  });
  const acrobatics = evaluateNexusSkillFormula(actor, "acrobatics", "for + custom.focus", {
    resolveProperty
  });

  assert.equal(athletics, 8);
  assert.equal(acrobatics, 10);
});

test("getNexusSkillRows e getNexusSkillModifier propagam o resolvedor sem alterar a fórmula contextual", () => {
  const actor = createActor();
  const rows = getNexusSkillRows(actor, { resolveProperty });
  const athletics = rows.find(row => row.key === "athletics");
  const modifier = getNexusSkillModifier(actor, "athletics", { resolveProperty });

  assert.equal(athletics.modifier, 7);
  assert.equal(modifier.modifier, 7);
  assert.equal(modifier.proficientLevel, 1);
});

test("chamadas antigas continuam funcionando sem injeção do runtime", () => {
  const actor = createActor();
  assert.equal(evaluateNexusSkillFormula(actor, "athletics", "for + proficiencia"), 5);
});
