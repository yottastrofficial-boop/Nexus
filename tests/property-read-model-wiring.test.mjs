import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("a ficha usa o runtime compartilhado e preserva a fachada de resolução", () => {
  const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
  assert.match(sheet, /import \{ createNexusActorPropertyRuntime \} from ["']\.\.\/core\/actor-property-runtime\.js["']/);
  assert.match(sheet, /const actorPropertyRuntime\s*=\s*createNexusActorPropertyRuntime\(/);
  assert.match(sheet, /resolveNexusBinding\s*=\s*actorPropertyRuntime\.resolve/);
  assert.match(sheet, /activateActorSheetListeners\(this, html, \{[^}]*actorPropertyRuntime/);
});

test("listeners encaminham o runtime compartilhado ao picker", () => {
  const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
  assert.match(listeners, /actorPropertyRuntime/);
  assert.match(listeners, /activateActorPropertyPickerListeners\(sheet, inspectorNamespace, \{[^}]*actorPropertyRuntime/);
});

test("picker compõe snapshots pelo runtime e reutiliza o catálogo", () => {
  const picker = read("../scripts/sheets/actor-property-picker-listeners.js");
  assert.match(picker, /readModel=actorPropertyRuntime\.createReadModel\(/);
  assert.match(picker, /list\._nexusReadModel=readModel/);
  assert.match(picker, /list\._nexusCatalog=readModel\.catalog/);
  assert.match(picker, /const readModelIsCurrent=/);
  assert.match(picker, /list\._nexusReadModelRevision=actorRevision/);
  assert.match(picker, /buildCatalog:options=>cachedCatalog\?\?buildPropertyPickerCatalog\(options\)/);
});
