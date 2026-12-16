import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../scripts/nexus-v1.0.0.js", import.meta.url), "utf8");

test("publica game.nexus.properties como serviço lazy com escrita validada", () => {
  assert.match(source, /registerLazyService\("actor\.properties"[\s\S]*?game\.nexus, "properties"\)/);
  assert.match(source, /createActorPropertyWriteService\(\{/);
  assert.match(source, /writeService\s*\n\s*\}\)/);
  assert.match(source, /createActorPropertyReadService\(\{[\s\S]*?writeService[\s\S]*?\}\)/);
});

test("LogicRuntime recebe o serviço de propriedades como dependência e resolve pelo Actor", () => {
  assert.match(source, /"actor\.properties": properties/);
  assert.match(source, /properties\.get\(actor, path\)\?\.value/);
  assert.match(source, /dependencies: \["logic\.registry", "actor\.properties"\]/);
});
