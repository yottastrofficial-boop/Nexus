import assert from "node:assert/strict";
import { migrateLegacyActorData } from "../scripts/core/migration-manager.js";

const actor = {
  name: "Legacy skills",
  system: {
    skills: {
      athletics: { value: 9 },
      atletismo: { value: 5, description: "Descrição antiga", proficient: true },
      acrobatics: {},
      acrobacia: { value: 4, formula: "1d20 + @attributes.for.value" }
    }
  },
  flags: { nexus: {} },
  getFlag(scope, key) { return this.flags?.[scope]?.[key]; },
  async setFlag(scope, key, value) {
    this.flags[scope] ??= {};
    this.flags[scope][key] = structuredClone(value);
  },
  async update(updates) {
    for (const [path, value] of Object.entries(updates)) {
      if (path === "system.skills") this.system.skills = structuredClone(value);
      else if (path === "system.combat") this.system.combat = structuredClone(value);
      else if (path === "system.resources") this.system.resources = structuredClone(value);
      else if (path === "system.conditions") this.system.conditions = structuredClone(value);
    }
  }
};

await migrateLegacyActorData({
  actor,
  readLayouts: async () => ({ principal: {} }),
  getAliasDefinitions: () => [],
  getCustomAliasData: () => ({}),
  normalizeAliasDefinition: value => value,
  invalidateAliasDefinitionCache: () => {},
  clone: value => structuredClone(value)
});

assert.equal(actor.system.skills.athletics.value, 9, "canonical values must override legacy values");
assert.equal(actor.system.skills.athletics.description, "Descrição antiga", "missing canonical fields must be recovered from legacy records");
assert.equal(actor.system.skills.athletics.proficientLevel, 1, "legacy proficiency must survive canonical/legacy merging");
assert.equal(actor.system.skills.acrobatics.value, 4, "an empty canonical record must not erase a legacy scalar value");
assert.equal(actor.system.skills.acrobatics.formula, "1d20 + @attributes.for.value");
assert.equal(actor.system.skills.atletismo, undefined);
assert.equal(actor.system.skills.acrobacia, undefined);

console.log("NEXUS legacy skill migration: tests passed.");
