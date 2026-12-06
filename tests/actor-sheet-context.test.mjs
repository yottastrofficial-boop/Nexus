import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildActorSheetAliasViewModels,
  buildActorSheetNativePropertyViewModels
} from "../scripts/sheets/actor-sheet-context.js";

const getPath = (object, path) => String(path ?? "").split(".").filter(Boolean)
  .reduce((value, key) => value == null ? undefined : value[key], object);

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const manifest = JSON.parse(read("../manifest.json"));
const bootstrap = read("../scripts/nexus-v1.0.0.js");
const sheetModule = read("../scripts/sheets/actor-sheet-v1.0.0.js");
assert.ok(manifest.esmodules.includes("scripts/nexus-v1.0.0.js"));
assert.match(bootstrap, /from "\.\/sheets\/actor-sheet-v1\.0\.0\.js"/);
assert.match(sheetModule, /from "\.\/actor-sheet-context\.js"/);

const storedResource = { value: 20, max: 40, custom: "preservado" };
const externalResource = { value: 30, max: 60 };
const actor = {
  name: "Explorador",
  system: {
    resources: { pv: { value: 30, max: 60 }, pe: { value: 8, max: 12 } },
    attributes: { agi: 3, for: 2 },
    enabled: true
  }
};
const customAliasData = {
  resources: { pv: { value: { checkbonus: "+2", roll: "1d20" } } },
  attributes: { agi: { checkbonus: "+1", roll: "1d20+1" } }
};

const aliases = buildActorSheetAliasViewModels({
  actor,
  definitions: [
    { id: "pv", key: "resources.pv", label: "Pontos de Vida", category: "resources", targetPath: "resources.pv", calculationMode: "direct" },
    { id: "agi", key: "attributes.agi", label: "Agilidade", category: "attributes", calculationMode: "direct" },
    { id: "formula", key: "combat.mb", label: "Modificador Base", category: "combat", calculationMode: "formula" },
    { id: "toggle", key: "enabled", label: "Ativo", category: "other", calculationMode: "direct" }
  ],
  customAliasData,
  getCustomAliasValue: (_data, alias) => alias.id === "pv" ? storedResource : alias.id === "agi" ? 3 : alias.id === "toggle" ? true : undefined,
  resolveBinding: (_actor, path) => ({
    value: path === "resources.pv" ? externalResource : path === "combat.mb" ? 4 : undefined
  })
});

assert.equal(aliases[0].shortKey, "pv");
assert.equal(aliases[0].isResource, true);
assert.equal(aliases[0].isAttribute, false);
assert.equal(aliases[0].editorMode, "numeric");
assert.equal(aliases[0].isNumeric, true);
assert.equal(aliases[0].percentage, 50);
assert.deepEqual(aliases[0].value, {
  value: 30, max: 60, custom: "preservado", name: "Pontos de Vida", exibicao: "Pontos de Vida"
});
assert.equal(aliases[0].scalarValue, "");
assert.equal(aliases[1].isAttribute, true);
assert.equal(aliases[1].value.value, 3);
assert.equal(aliases[1].percentage, 0);
assert.equal(aliases[2].scalarValue, 4);
assert.equal(aliases[3].editorMode, "toggle");
assert.equal(aliases[3].isNumeric, false);

// Projections must not mutate the Actor values or custom alias payloads.
assert.deepEqual(storedResource, { value: 20, max: 40, custom: "preservado" });
assert.deepEqual(externalResource, { value: 30, max: 60 });

const nativeProperties = buildActorSheetNativePropertyViewModels({
  actor,
  definitions: [
    { id: "name", key: "name", targetPath: "name", category: "identity" },
    { id: "pv", key: "resources.pv.value", targetPath: "resources.pv.value", category: "resources" },
    { id: "agi", key: "attributes.agi", targetPath: "attributes.agi", category: "attributes" },
    { id: "enabled", key: "enabled", targetPath: "enabled", category: "other" }
  ],
  customAliasData,
  getPath
});

assert.equal(nativeProperties[0].currentValue, "Explorador");
assert.equal(nativeProperties[0].editorMode, "text");
assert.equal(nativeProperties[1].currentValue, 30);
assert.equal(nativeProperties[1].maxValue, 60);
assert.equal(nativeProperties[1].hasMaxValue, true);
assert.equal(nativeProperties[1].isResource, true);
assert.equal(nativeProperties[1].checkbonus, "+2");
assert.equal(nativeProperties[1].roll, "1d20");
assert.equal(nativeProperties[2].currentValue, 3);
assert.equal(nativeProperties[2].isAttribute, true);
assert.equal(nativeProperties[2].checkbonus, "+1");
assert.equal(nativeProperties[3].currentValue, true);
assert.equal(nativeProperties[3].editorMode, "toggle");
assert.equal(nativeProperties[3].hasMaxValue, false);

console.log("Actor Sheet context projections: pure aliases and native-property view models passed.");
