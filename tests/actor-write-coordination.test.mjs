import test from "node:test";
import assert from "node:assert/strict";
import { migrateLegacyActorData } from "../scripts/core/migration-manager.js";
import { serializeActorPropertyWrite } from "../scripts/core/actor-property-writes.js";
import { NEXUS_SKILLS } from "../scripts/core/skills.js";

function setPath(target, path, value) {
  const parts = path.split(".");
  let current = target;
  for (const part of parts.slice(0, -1)) {
    current[part] ??= {};
    current = current[part];
  }
  current[parts.at(-1)] = structuredClone(value);
}

function mergeObject(target, source) {
  for (const [key, value] of Object.entries(source ?? {})) {
    if (key.includes(".")) {
      setPath(target, key, value);
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      target[key] ??= {};
      mergeObject(target[key], value);
    } else {
      target[key] = structuredClone(value);
    }
  }
}

test("legacy migration and interactive property edits share one Actor transaction", async () => {
  const skillKey = NEXUS_SKILLS[0].key;
  let releaseMigrationUpdate;
  let migrationUpdateStarted;
  const migrationGate = new Promise(resolve => { releaseMigrationUpdate = resolve; });
  const migrationStarted = new Promise(resolve => { migrationUpdateStarted = resolve; });
  const flags = { propertySchemaVersion: 0, activeLayout: "principal", aliases: [] };
  const actor = {
    id: "actor-transaction-test",
    name: "Actor transaction test",
    system: { skills: {} },
    getFlag: (_scope, key) => flags[key],
    async setFlag(_scope, key, value) { flags[key] = structuredClone(value); },
    async update(changes) {
      if (changes["system.skills"]) {
        migrationUpdateStarted();
        await migrationGate;
      }
      mergeObject(this, changes);
      return this;
    }
  };

  const migration = migrateLegacyActorData({
    actor,
    readLayouts: async () => ({ principal: { id: "principal", components: [] } }),
    getAliasDefinitions: () => [],
    getCustomAliasData: () => ({}),
    normalizeAliasDefinition: () => null,
    invalidateAliasDefinitionCache: () => {},
    clone: value => structuredClone(value)
  });

  await migrationStarted;
  let propertyWriteStarted = false;
  const propertyWrite = serializeActorPropertyWrite(actor, async () => {
    propertyWriteStarted = true;
    await actor.update({ [`system.skills.${skillKey}.proficientLevel`]: 2 });
  });

  // The edit must remain queued while the migration is applying its snapshot.
  await Promise.resolve();
  assert.equal(propertyWriteStarted, false);
  releaseMigrationUpdate();

  await Promise.all([migration, propertyWrite]);
  assert.equal(actor.system.skills[skillKey].proficientLevel, 2,
    "the later interactive edit must win after the migration transaction completes");
});
