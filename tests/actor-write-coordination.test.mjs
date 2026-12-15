import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { migrateLegacyActorData } from "../scripts/core/migration-manager.js";
import { serializeActorPropertyWrite } from "../scripts/core/actor-property-writes.js";
import { NEXUS_SKILLS } from "../scripts/core/skills.js";
import { readFileSync as readSource } from "node:fs";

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


test("rule-data initialization joins the same Actor property transaction queue", () => {
  const sheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
  const start = sheet.indexOf("async _ensureNexusRulesData() {");
  const end = sheet.indexOf("  _scheduleNexusRefresh()", start);
  assert.ok(start >= 0 && end > start, "rule initialization must remain an identifiable method");
  const method = sheet.slice(start, end);
  assert.match(method, /serializeActorPropertyWrite\(actor, async \(\) => \{/,
    "initialization writes must be serialized with interactive property writes");
});


test("resource adjustments read and write inside the shared Actor queue", () => {
  const sheet = readSource(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
  const start = sheet.indexOf("  async _adjustResource(path, delta) {");
  const end = sheet.indexOf("  async _readLayouts() {", start);
  assert.ok(start >= 0 && end > start, "resource adjustment must remain an identifiable method");
  const method = sheet.slice(start, end);
  assert.match(method, /return serializeActorPropertyWrite\(this\.actor, async \(\) => \{/);
  assert.ok(method.indexOf("const current =") > method.indexOf("serializeActorPropertyWrite"),
    "the current value must be read after the operation enters the queue");
  assert.match(method, /await this\.actor\.update\(/);
});

test("remaining direct sheet writes use the shared Actor queue", () => {
  const sheet = readSource(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
  const listeners = readSource(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");
  assert.match(sheet, /await serializeActorPropertyWrite\(this\.actor, \(\) => this\.actor\.update\(\{ img: image \}\)\)/,
    "portrait synchronization must join the Actor queue");
  const calculateStart = sheet.indexOf('if (action?.type === "calculate")');
  const calculateEnd = sheet.indexOf('if (action?.type === "open")', calculateStart);
  const calculate = sheet.slice(calculateStart, calculateEnd);
  assert.match(calculate, /await serializeActorPropertyWrite\(this\.actor, async \(\) => \{/,
    "calculated property writes must join the Actor queue");
  const actorNameStart = listeners.indexOf('if (key === "actorName")');
  const actorNameEnd = listeners.indexOf('if (key === "updateSource")', actorNameStart);
  assert.match(listeners.slice(actorNameStart, actorNameEnd), /serializeActorPropertyWrite\(sheet\.actor/,
    "component editor name writes must join the Actor queue");
});


test("layout switching shares the serialized layout write path", () => {
  const sheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
  const start = sheet.indexOf("  async _switchLayout(id) {");
  const end = sheet.indexOf("  async _updateLayoutName(name)", start);
  assert.ok(start >= 0 && end > start, "layout switch must remain an identifiable method");
  const method = sheet.slice(start, end);
  assert.match(method, /await this\._writeLayouts\(layouts, id, \{ render: false \}\)/,
    "active layout changes must share the layout queue and snapshot merge");
  assert.doesNotMatch(method, /actor\.setFlag\(["']nexus["'],\s*["']activeLayout["']/,
    "layout switching must not bypass the serialized layout writer");
});
