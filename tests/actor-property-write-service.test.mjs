import test from "node:test";
import assert from "node:assert/strict";
import { createNexusActorPropertyRuntime } from "../scripts/core/actor-property-runtime.js";
import { createActorPropertyWriteService, ActorPropertyWriteError } from "../scripts/core/actor-property-write-service.js";
import { isSafeActorAliasKey, normalizeActorAliasDefinition } from "../scripts/core/actor-aliases.js";
import {
  NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
  getNexusRulebookPropertyValue
} from "../scripts/core/property-schema.js";
import { NEXUS_SKILLS, NEXUS_ATTRIBUTES, evaluateNexusSkillFormula } from "../scripts/core/skills.js";
import { normalizeNexusFormulaIdentifier, normalizeNexusPropertyPath } from "../scripts/core/property-paths.js";
import { evaluateNexusExpression, evaluateNexusFormula } from "../scripts/core/formula-engine.js";

const getPath = (root, path) => String(path ?? "").split(".").reduce((value, key) => value?.[key], root);
const setPath = (target, path, value) => {
  const parts = String(path).split(".");
  let current = target;
  for (const part of parts.slice(0, -1)) current = current[part] ??= {};
  current[parts.at(-1)] = value;
};
const clone = value => structuredClone(value);

const createHarness = (initial = {}) => {
  const flags = {
    nativeProperties: [],
    aliases: [],
    customData: {},
    propertyExpressions: {},
    ...(initial.flags ?? {})
  };
  const actor = {
    id: "actor-write-test",
    documentName: "Actor",
    name: "Writer test",
    img: "portrait.webp",
    system: {
      attributes: { for: { value: 4 }, des: { value: 6 } },
      resources: { pv: { value: 2, max: 10 } },
      skills: { athletics: { proficientLevel: 1, formula: "" } },
      ...(initial.system ?? {})
    },
    prototypeToken: { texture: { src: "token.webp" }, ...(initial.prototypeToken ?? {}) },
    _stats: { modifiedTime: 1 },
    canUserModify: () => initial.canModify !== false,
    getFlag: (_scope, key) => flags[key],
    async setFlag(_scope, key, value) {
      flags[key] = clone(value);
      this._stats.modifiedTime++;
      return value;
    },
    async update(changes) {
      for (const [path, value] of Object.entries(changes)) {
        if (path.startsWith("system.")) setPath(this, path, value);
        else setPath(this, path, value);
      }
      this._stats.modifiedTime++;
      return this;
    }
  };

  const runtime = createNexusActorPropertyRuntime({
    evaluateExpression: evaluateNexusExpression,
    evaluateFormula: evaluateNexusFormula,
    resolveFormulaIdentifier: normalizeNexusFormulaIdentifier,
    normalizePropertyPath: normalizeNexusPropertyPath,
    getDefaultTokenImage: owner => owner?.prototypeToken?.texture?.src ?? owner?.img ?? "default-token.webp",
    getRulebookPropertyValue: getNexusRulebookPropertyValue,
    rulebookDefinitions: NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
    skills: NEXUS_SKILLS,
    attributes: NEXUS_ATTRIBUTES,
    getPath,
    normalizeAliasDefinition: alias => normalizeActorAliasDefinition(alias, () => "generated-alias"),
    safeAliasKey: isSafeActorAliasKey
  });
  const evaluateSkill = (owner, key, formula) => evaluateNexusSkillFormula(owner, key, formula, {
    resolveProperty: (path, actorOrSystem) => runtime.resolve(actorOrSystem, path).value
  });
  const writer = createActorPropertyWriteService({
    runtime,
    evaluateExpression: evaluateNexusExpression,
    evaluateSkillFormula: evaluateSkill,
    resolveFormulaIdentifier: normalizeNexusFormulaIdentifier,
    isMediaSource: value => /\.(?:png|jpe?g|webp|gif|svg)(?:[?#].*)?$/i.test(value) || /^https?:\/\//i.test(value),
    defaultTokenImage: "icons/svg/mystery-man.svg",
    getDefaultTokenImage: () => "token.webp",
    getPath,
    clone,
    setPath
  });
  return { actor, flags, runtime, writer };
};

test("grava valores escalares sem perder zero e false", async () => {
  const { actor, writer } = createHarness({ system: { custom: { rating: 4, enabled: true } } });
  await writer.write(actor, "custom.rating", "0", "number");
  await writer.write(actor, "custom.enabled", "false", "boolean");

  assert.equal(actor.system.custom.rating, 0);
  assert.equal(actor.system.custom.enabled, false);
});

test("grava aliases personalizados em customData e aliases físicos no destino canônico", async () => {
  const { actor, flags, writer } = createHarness({
    flags: {
      aliases: [
        { id: "focus", key: "custom.focus", label: "Foco", type: "number", category: "custom" },
        { id: "might", key: "attributes.might", label: "Poder", type: "attribute", category: "attributes", targetPath: "attributes.for" }
      ],
      customData: { custom: { focus: 1 } }
    }
  });

  await writer.write(actor, "custom.focus", "8", "number");
  await writer.write(actor, "attributes.might.value", "9", "number");

  assert.equal(flags.customData.custom.focus, 8);
  assert.equal(actor.system.attributes.for.value, 9);
});

test("grava e remove expressões sem perder o valor armazenado", async () => {
  const { actor, flags, runtime, writer } = createHarness();
  await writer.write(actor, "resources.pv.value", "{{ attributes.for.value + 3 }}", "number");

  assert.equal(flags.propertyExpressions.resources.pv.value, "{{ attributes.for.value + 3 }}");
  assert.equal(runtime.resolve(actor, "resources.pv.value").value, 7);

  await writer.write(actor, "resources.pv.value", "5", "number");
  assert.equal(actor.system.resources.pv.value, 5);
  assert.equal(flags.propertyExpressions.resources?.pv?.value, undefined);
});

test("valida fórmulas de perícia com aliases contextuais", async () => {
  const { actor, flags, writer } = createHarness({
    flags: {
      aliases: [{ id: "focus", key: "custom.focus", label: "Foco", type: "number", category: "custom" }],
      customData: { custom: { focus: 3 } }
    }
  });
  await writer.write(actor, "skills.athletics.formula", "{{ for + custom.focus + proficiencia }}", "number");

  assert.equal(actor.system.skills.athletics.formula, "{{ for + custom.focus + proficiencia }}");
  assert.equal(flags.propertyExpressions.skills, undefined);
});

test("rejeita alias ambíguo, propriedade somente de leitura e permissão negada", async () => {
  const ambiguous = createHarness({
    system: { legacy: { power: 99 } },
    flags: {
      aliases: [
        { id: "first", key: "custom.first", legacyKeys: ["legacy.power"], label: "Primeiro", type: "number" },
        { id: "second", key: "custom.second", legacyKeys: ["legacy.power"], label: "Segundo", type: "number" }
      ],
      customData: { custom: { first: 1, second: 2 } }
    }
  });
  await assert.rejects(
    ambiguous.writer.write(ambiguous.actor, "legacy.power", "3", "number"),
    error => error instanceof ActorPropertyWriteError && error.code === "ambiguous-alias"
  );

  const readonly = createHarness();
  await assert.rejects(
    readonly.writer.write(readonly.actor, "attributes.for.name", "5", "string"),
    error => error instanceof ActorPropertyWriteError && error.code === "read-only"
  );

  const denied = createHarness({ canModify: false });
  await assert.rejects(
    denied.writer.write(denied.actor, "resources.pv.value", "5", "number"),
    error => error instanceof ActorPropertyWriteError && error.code === "permission-denied"
  );
});

test("valida mídia e cores sem persistir valores inválidos", async () => {
  const { actor, writer } = createHarness();
  await assert.rejects(
    writer.write(actor, "identity.token.img", "not-an-image", "string"),
    error => error instanceof ActorPropertyWriteError && error.code === "invalid-media" && error.fallbackValue === "token.webp"
  );
  await assert.rejects(
    writer.write(actor, "prototypeToken.ring.colors.ring", "red", "string"),
    error => error instanceof ActorPropertyWriteError && error.code === "invalid-color"
  );
  assert.equal(actor.prototypeToken.texture.src, "token.webp");
});

test("escritas concorrentes permanecem serializadas por Actor", async () => {
  const { actor, writer } = createHarness();
  const originalUpdate = actor.update.bind(actor);
  actor.update = async changes => {
    await new Promise(resolve => setTimeout(resolve, 2));
    return originalUpdate(changes);
  };
  await Promise.all([
    writer.write(actor, "resources.pv.value", "3", "number"),
    writer.write(actor, "custom.rating", "0", "number"),
    writer.write(actor, "custom.enabled", "false", "boolean")
  ]);

  assert.equal(actor.system.resources.pv.value, 3);
  assert.equal(actor.system.custom.rating, 0);
  assert.equal(actor.system.custom.enabled, false);
});
test("grava níveis assinados de proficiência pelo mesmo serviço", async () => {
  const { actor, writer } = createHarness();
  await writer.write(actor, "skills.athletics.proficientLevel", -2, "number");
  assert.equal(actor.system.skills.athletics.proficientLevel, -2);
});
