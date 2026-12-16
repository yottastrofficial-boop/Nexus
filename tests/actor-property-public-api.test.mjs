import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../scripts/nexus-v1.0.0.js", import.meta.url), "utf8");

test("publica game.nexus.properties como serviço lazy exclusivamente de leitura", () => {
  assert.match(source, /registerLazyService\("actor\.properties"[\s\S]*?game\.nexus, "properties"\)/);
  assert.match(source, /createActorPropertyReadService\(\{/);
  assert.doesNotMatch(source, /createActorPropertyWriteService|writeService/);
});

test("LogicRuntime recebe o serviço de propriedades como dependência e resolve pelo Actor", () => {
  assert.match(source, /"actor\.properties": properties/);
  assert.match(source, /const binding = properties\.get\(actor, path\)/);
  assert.match(source, /binding\?\.ambiguous \? undefined : binding\?\.value/);
  assert.match(source, /dependencies: \["logic\.registry", "actor\.properties"\]/);
});
