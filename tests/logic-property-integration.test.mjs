import test from "node:test";
import assert from "node:assert/strict";
import { createLogicRegistry } from "../scripts/core/logic-registry.js";
import { createLogicRuntime } from "../scripts/core/logic-runtime.js";
import { createNexusLogicSchemas } from "../scripts/core/logic-schemas.js";
import { createNexusActorPropertyRuntime } from "../scripts/core/actor-property-runtime.js";
import { createActorPropertyReadService } from "../scripts/core/actor-property-read-service.js";
import { isSafeActorAliasKey, normalizeActorAliasDefinition } from "../scripts/core/actor-aliases.js";
import {
  NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
  getNexusRulebookPropertyValue
} from "../scripts/core/property-schema.js";
import { NEXUS_SKILLS, NEXUS_ATTRIBUTES } from "../scripts/core/skills.js";
import { normalizeNexusFormulaIdentifier, normalizeNexusPropertyPath } from "../scripts/core/property-paths.js";
import { evaluateNexusExpression, evaluateNexusFormula } from "../scripts/core/formula-engine.js";
import { buildPropertyPickerCatalog } from "../scripts/core/property-catalog.js";

const getPath = (root, path) => String(path ?? "").split(".").reduce((value, key) => value?.[key], root);
const runtime = createNexusActorPropertyRuntime({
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
const properties = createActorPropertyReadService({
  runtime,
  buildCatalog: buildPropertyPickerCatalog,
  hooks: { on: () => 1, off() {} }
});

test("LogicRuntime resolve condições por propriedades canônicas do Actor", async () => {
  const registry = createLogicRegistry({ schemas: createNexusLogicSchemas() });
  registry.register({
    id: "nexus.test.flow.property-check",
    type: "flow",
    payload: {
      conditions: [{ id: "pv-positive", expression: "@resources.pv.value > 0" }],
      actions: []
    }
  });
  const logic = createLogicRuntime({
    registry,
    resolveProperty: (path, context) => context.actor?.documentName === "Actor"
      ? properties.get(context.actor, path)?.value
      : undefined
  });
  const actor = {
    documentName: "Actor",
    system: { resources: { pv: { value: 3, max: 10 } } },
    getFlag: (_scope, key) => key === "nativeProperties" || key === "aliases" ? [] : {}
  };
  const asset = registry.resolve("nexus.test.flow.property-check", "flow");
  const result = await logic.runFlow(asset, { actor });

  assert.equal(result.status, "success");
  assert.deepEqual(result.conditionResults, [true]);
});

test("LogicRuntime recebe o valor atual do Actor, inclusive zero", async () => {
  const registry = createLogicRegistry({ schemas: createNexusLogicSchemas() });
  registry.register({
    id: "nexus.test.flow.zero-check",
    type: "flow",
    payload: {
      conditions: [{ id: "pv-zero", expression: "@resources.pv.value == 0" }],
      actions: []
    }
  });
  const logic = createLogicRuntime({
    registry,
    resolveProperty: (path, context) => context.actor?.documentName === "Actor"
      ? properties.get(context.actor, path)?.value
      : undefined
  });
  const actor = {
    documentName: "Actor",
    system: { resources: { pv: { value: 0, max: 10 } } },
    getFlag: (_scope, key) => key === "nativeProperties" || key === "aliases" ? [] : {}
  };
  const result = await logic.runFlow(registry.resolve("nexus.test.flow.zero-check", "flow"), { actor });

  assert.equal(result.status, "success");
  assert.deepEqual(result.conditionResults, [true]);
});

test("LogicRuntime preserva false e propriedades virtuais, mas não interpreta alias ambíguo como valor vazio", async () => {
  const registry = createLogicRegistry({ schemas: createNexusLogicSchemas() });
  registry.register({
    id: "nexus.test.flow.property-edge-cases",
    type: "flow",
    payload: {
      conditions: [
        { id: "false-value", expression: "@custom.enabled == false" },
        { id: "virtual-token", expression: '@identity.token.img == "default-token.webp"' },
        { id: "ambiguous-alias", expression: '@legacy.power == ""' }
      ],
      actions: []
    }
  });
  const logic = createLogicRuntime({
    registry,
    resolveProperty: (path, context) => {
      const actor = context.actor;
      if (actor?.documentName !== "Actor") return undefined;
      const binding = properties.get(actor, path);
      return binding?.ambiguous ? undefined : binding?.value;
    }
  });
  const flags = {
    nativeProperties: [],
    aliases: [
      { id: "first", key: "custom.first", legacyKeys: ["legacy.power"], label: "Primeiro", category: "custom", type: "number" },
      { id: "second", key: "custom.second", legacyKeys: ["legacy.power"], label: "Segundo", category: "custom", type: "number" }
    ],
    customData: { custom: { first: 1, second: 2 } }
  };
  const actor = {
    documentName: "Actor",
    system: { custom: { enabled: false }, legacy: { power: 99 } },
    getFlag: (_scope, key) => flags[key]
  };

  const result = await logic.runFlow(registry.resolve("nexus.test.flow.property-edge-cases", "flow"), { actor });

  assert.equal(result.status, "success");
  assert.deepEqual(result.conditionResults, [true, true, false]);
});
