import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";
const root = new URL("../", import.meta.url);
const read = path => readFile(new URL(path, root), "utf8");
const [packageJson, ignore, auth, config, smoke, workspace, guide, sheet, template] = await Promise.all([
  read("tools/foundry-testing/package.json"), read("tools/foundry-testing/.gitignore"),
  read("tools/foundry-testing/auth/setup-session.mjs"), read("tools/foundry-testing/playwright.config.js"),
  read("tools/foundry-testing/tests/foundry-smoke.spec.js"), read("tools/foundry-testing/tests/sheet-workspace.spec.js"),
  read("tools/foundry-testing/README.md"), read("scripts/sheets/actor-sheet-v1.0.0.js"),
  read("templates/actors/actor-sheet.hbs")
]);
test("Foundry browser test files parse before the local harness is run", () => {
  for (const path of ["../tools/foundry-testing/playwright.config.js", "../tools/foundry-testing/tests/sheet-workspace.spec.js"]) {
    const file = fileURLToPath(new URL(path, import.meta.url));
    const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr || result.stdout);
  }
});
test("Foundry Testing Bridge is isolated and ignores local session artifacts", () => {
  const pkg = JSON.parse(packageJson);
  assert.equal(pkg.private, true);
  assert.equal(pkg.devDependencies["@playwright/test"], "1.56.1");
  assert.match(ignore, /^node_modules\/$/m);
  assert.match(ignore, /^\.auth\/$/m);
  assert.match(config, /storageState: authState/);
});
test("session preparation requires the exact disposable world and GM access", () => {
  assert.match(auth, /FOUNDRY_TEST_WORLD_ID/);
  assert.match(auth, /runtime\.worldId !== expectedWorldId/);
  assert.match(auth, /runtime\.isGM/);
  assert.match(auth, /context\.storageState\(\{ path: statePath \}\)/);
});
test("smoke test checks world identity and removes only its temporary Actor", () => {
  assert.match(smoke, /process\.env\.FOUNDRY_TEST_WORLD_ID/);
  assert.match(smoke, /Actor\.create\(\{ name, type: "player-character" \}\)/);
  assert.match(smoke, /finally[\s\S]*?if \(actorId\)[\s\S]*?actor\.delete\(\)/);
});
test("legacy Canvas browser coverage uses the appearance editor and independent inspector", () => {
  assert.match(workspace, /Propriedades, Camadas e Comportamento/);\nassert.match(workspace, /Canvas: histórico, undo\\/redo, camadas e vínculos preservam a composição/);\nassert.match(workspace, /_restoreHistory\\(sheet\\._undoStack, sheet\\._redoStack\\)/);\nassert.match(workspace, /lnk-history-test/);
  assert.match(workspace, /nexus-panel-window|data-floating-panel/);
  assert.match(sheet, /_mountFloatingUI/);
  assert.match(template, /data-tool-panel="component"/);
});
test("local guide warns that session state must not be shared", () => {
  assert.match(guide, /não compartilhe/i);
  assert.match(guide, /mundo descartável/i);
});
console.log("Foundry Testing Bridge legacy Canvas contract: OK");