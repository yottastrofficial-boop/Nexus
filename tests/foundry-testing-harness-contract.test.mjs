import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = path => readFile(new URL(path, root), "utf8");
const [packageJson, ignore, auth, config, smoke, workspace, guide] = await Promise.all([
  read("tools/foundry-testing/package.json"),
  read("tools/foundry-testing/.gitignore"),
  read("tools/foundry-testing/auth/setup-session.mjs"),
  read("tools/foundry-testing/playwright.config.js"),
  read("tools/foundry-testing/tests/foundry-smoke.spec.js"),
  read("tools/foundry-testing/tests/sheet-workspace.spec.js"),
  read("tools/foundry-testing/README.md")
]);

test("Foundry browser test files parse before the local harness is run", () => {
  for (const path of [
    "../tools/foundry-testing/playwright.config.js",
    "../tools/foundry-testing/tests/sheet-workspace.spec.js"
  ]) {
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
  assert.match(ignore, /^test-results\/$/m);
  assert.match(ignore, /^playwright-report\/$/m);
  assert.match(config, /storageState: authState/);
});

test("session preparation requires the exact disposable world and GM access", () => {
  assert.match(auth, /FOUNDRY_TEST_WORLD_ID/);
  assert.match(auth, /runtime\.worldId !== expectedWorldId/);
  assert.match(auth, /runtime\.isGM/);
  assert.match(auth, /context\.storageState\(\{ path: statePath \}\)/);
});

test("smoke test checks the world ID and removes only its own temporary Actor", () => {
  assert.match(smoke, /process\.env\.FOUNDRY_TEST_WORLD_ID/);
  assert.match(smoke, /runtime\.worldId\)\.toBe\(expectedWorldId\)/);
  assert.match(smoke, /Actor\.create\(\{ name, type: "player-character" \}\)/);
  assert.match(smoke, /finally[\s\S]*?if \(actorId\)[\s\S]*?actor\.delete\(\)/);
  assert.match(smoke, /form\.nexus-sheet/);
  assert.match(smoke, /nexus-canvas-stage/);
});

test("local guide warns that session state must not be shared", () => {
  assert.match(guide, /não compartilhe/i);
  assert.match(guide, /mundo descartável/i);
});


test("Canvas browser coverage exercises group, grid, resize, persistence and sheet isolation", () => {
  assert.ok(workspace.includes("Canvas: agrupar, mover com grid, duplicar, desagrupar, redimensionar e persistir"));
  assert.ok(workspace.includes('locator(".nexus-canvas")'));
  assert.ok(workspace.includes('_groupSelection($(actor.sheet.element))'));
  assert.ok(workspace.includes("_duplicateComponents([firstId, secondId])"));
  assert.ok(workspace.includes("_ungroupSelection($(sheet.element))"));
  assert.ok(workspace.includes("page.mouse.move"));
  assert.ok(workspace.includes('_setMode("config")'));
  assert.ok(!workspace.includes('_setMode("appearance")'));
  assert.ok(workspace.includes("boundsMode === \"manual\""));
  assert.ok(workspace.includes("group.w > width && group.h > height"));
  assert.ok(workspace.includes("Canvas: fichas diferentes mantêm canvases independentes"));
  assert.ok(workspace.includes("await expect(canvases).toHaveCount(2)"));
  assert.ok(workspace.includes("finally"));
});


test("Foundry Canvas harness covers locked members in group and multi-selection movement", () => {
  assert.ok(workspace.includes("Canvas: bloqueios impedem o movimento indireto"));
  assert.ok(workspace.includes("Canvas: subgrupos manuais acompanham o grupo superior"));
  assert.ok(workspace.includes("innerParentId"));
  assert.ok(workspace.includes("afterKeyboard.inner.x"));
  assert.ok(workspace.includes('_toggleLayerState("component", lockedId, "locked")'));
  assert.ok(workspace.includes('_toggleLayerState("group", groupId, "locked")'));
  assert.ok(workspace.includes('_toggleLayerState("group", groupId, "hidden")'));
  assert.ok(workspace.includes("ArrowRight"));
});

test("Foundry Canvas harness covers component drag-and-drop", () => {
  assert.ok(workspace.includes("Canvas: arraste da paleta insere componente"));
  assert.ok(workspace.includes("new DragEvent(\"dragover\""));
  assert.ok(workspace.includes("new DragEvent(\"drop\""));
  assert.ok(workspace.includes("nexus-library-drop-preview"));
});
