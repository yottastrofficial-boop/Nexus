import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("a ficha injeta o modelo de leitura sem alterar a fachada pública", () => {
  const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
  assert.match(sheet, /import \{ createActorPropertyReadModel \} from ["']\.\.\/core\/property-read-model\.js["']/);
  assert.match(sheet, /activateActorSheetListeners\(this, html, \{[^}]*createActorPropertyReadModel/);
  assert.match(sheet, /resolveNexusBinding,/);
  assert.match(sheet, /resolveAliasPath,/);
});

test("listeners encaminham dependências de leitura ao picker", () => {
  const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
  assert.match(listeners, /createActorPropertyReadModel/);
  assert.match(listeners, /getActorAliasCustomValue/);
  assert.match(listeners, /resolveAliasPath/);
  assert.match(listeners, /NEXUS_RULEBOOK_PROPERTY_DEFINITIONS/);
});

test("picker compõe e armazena snapshot do read model e reutiliza apenas o catálogo", () => {
  const picker = read("../scripts/sheets/actor-property-picker-listeners.js");
  assert.match(picker, /const readModel=createActorPropertyReadModel\(/);
  assert.match(picker, /list\._nexusReadModel=readModel/);
  assert.match(picker, /list\._nexusCatalog=readModel\.catalog/);
  assert.match(picker, /const readModelIsCurrent=/);
  assert.match(picker, /list\._nexusReadModelRevision=actorRevision/);
  assert.match(picker, /buildCatalog:options=>cachedCatalog\?\?buildPropertyPickerCatalog\(options\)/);
  assert.doesNotMatch(picker, /list\._nexusCatalog=buildPropertyPickerCatalog\(/);
});
