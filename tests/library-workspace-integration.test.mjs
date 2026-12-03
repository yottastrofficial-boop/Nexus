import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const application = readFileSync(new URL("../scripts/library/library-application.js", import.meta.url), "utf8");
const coordinator = readFileSync(new URL("../scripts/core/workspace-window-coordinator.js", import.meta.url), "utf8");
const bootstrap = readFileSync(new URL("../scripts/nexus-v1.0.0.js", import.meta.url), "utf8");
const actorSheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");

test("Library Application uses a shared workspace runtime for independent windows", () => {
  assert.match(application, /libraryNamespace\.workspaceRuntime/);
  assert.match(application, /workspaceManager: runtime\.workspace/);
  assert.match(application, /ensureWindowApplications/);
  assert.match(application, /workspaceWindowId/);
});

test("Library exposes tab detach, transfer, merge and reattach interactions", () => {
  assert.match(application, /coordinator\.detachTab/);
  assert.match(application, /coordinator\.moveTab/);
  assert.match(application, /coordinator\.mergeWindows/);
  assert.match(application, /coordinator\.attachWindow/);
  assert.match(application, /application\/x-nexus-library-tab/);
});

test("Workspace coordinator delegates pop-out to public ApplicationV2 methods", () => {
  assert.match(coordinator, /application\.detachWindow\(\)/);
  assert.match(coordinator, /application\.attachWindow\(\)/);
  assert.match(coordinator, /addEventListener\?\.\("close"/);
  assert.match(bootstrap, /createWindowCoordinator/);
});

test("Actor Sheet reads personal collections through the canonical Library Store", () => {
  assert.match(actorSheet, /readNexusLibraryCollection/);
  assert.doesNotMatch(actorSheet, /game\.user\?\.getFlag\?\.\("nexus", "library/);
});

test("Explorer exposes keyboard shortcuts for selecting and clearing visible resources", () => {
  const catalog = readFileSync(new URL("../scripts/library/catalog-explorer.js", import.meta.url), "utf8");
  assert.match(catalog, /event\.ctrlKey \|\| event\.metaKey/);
  assert.match(catalog, /event\.key === "Escape"/);
  assert.match(catalog, /selection\.selectAll\(currentResources\.map\(resourceKey\)\)/);
});


test("Library repairs empty windows and serializes reopen after ApplicationV2 close", () => {
  assert.match(application, /ensureInitialTab/);
  assert.match(application, /ensureWindowApplications/);
  assert.match(coordinator, /waitForWindowClose/);
  assert.match(coordinator, /closePromises/);
  assert.match(bootstrap, /waitForWindowClose/);
});
