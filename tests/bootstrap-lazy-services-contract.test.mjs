import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const bootstrap = readFileSync(root + "scripts/nexus-v1.0.0.js", "utf8");

test("bootstrap defers pure services while keeping init-critical services eager", () => {
  assert.match(bootstrap, /game\.nexus\.design = registerService\("design"/,
    "Design System installs its global hooks/styles during init and remains eager");
  assert.match(bootstrap, /game\.nexus\.library\.registry = registerService\("library\.registry"/,
    "Library registry remains ready for ApplicationV2 registration");
  for (const service of [
    "resources", "library.transfers", "library.backup",
    "media.formats", "media.capabilities", "media.pipeline", "media.storage", "media.cache", "system.diagnostics",
    "logic.registry", "logic.runtime"
  ]) {
    assert.ok(bootstrap.includes(`registerLazyService("${service}"`),
      `Service ${service} should resolve through the lazy public facade`);
  }
  assert.match(bootstrap, /services\.defineAccessor\(target, property, name\)/,
    "Lazy public properties must retain object-shaped service access");
  assert.match(bootstrap, /game\.nexus\.getDiagnostics = \(\) => game\.nexus\.diagnostics\.snapshot\(\)/,
    "Diagnostics must be available through a read-only public snapshot");
  assert.match(bootstrap, /registerLazyService\("media\.cache"/,
    "IndexedDB cache object must be created only when requested");
  assert.doesNotMatch(bootstrap, /game\.nexus\.media\.cache = createIndexedDbMediaCache\(\)/,
    "Bootstrap must not eagerly instantiate the media cache");
});

test("Foundry sidebar transfer is owned by the Library service lifecycle", () => {
  assert.match(bootstrap, /game\.nexus\.library\.sidebarTransfer = registerService\("library\.sidebarTransfer"/);
  assert.match(bootstrap, /registerService\("library\.sidebarTransfer", \(\{ documents \}\) => \{/,
    "Sidebar transfer must receive the document bridge through explicit dependency injection");
  assert.match(bootstrap, /return Object\.freeze\(\{ dispose \}\);/,
    "The service must expose the adapter cleanup to Service Registry disposal");
  assert.match(bootstrap, /\{ dependencies: \["documents"\] \}\);/,
    "The service graph must declare the Foundry document bridge dependency");
});


test("audio, expressões, chat e compositor integram o Service Registry com dependências explícitas", () => {
  assert.match(bootstrap, /registerLazyService\("audio",[\s\S]*?game\.nexus, "audio"\)/);
  assert.match(bootstrap, /registerLazyService\("expressions",[\s\S]*?game\.nexus, "expressions", \{ dispose: engine => engine\.clearCache\(\) \}\)/);
  assert.match(bootstrap, /registerLazyService\("chat", \(\{ expressions, documents, audio \}\) => createNexusChatService/);
  assert.match(bootstrap, /dependencies: \["expressions", "documents", "audio"\]/);
  assert.match(bootstrap, /registerLazyService\("chatComposer", \(\{ chat \}\) => createNexusChatComposer/);
  assert.match(bootstrap, /dependencies: \["chat"\]/);
  for (const property of ["audio", "expressions", "chat", "chatComposer"]) {
    assert.doesNotMatch(bootstrap, new RegExp("game\\.nexus\\." + property + "\\s*\\?\\?="),
      property + " must be created and owned by the service registry");
  }
  assert.match(bootstrap, /services\.publish\(name, existing\)/,
    "Pre-existing public overrides must be published instead of overwritten");
});