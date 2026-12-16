import test from "node:test";
import assert from "node:assert/strict";
import { createActorSheetLibraryContext } from "../scripts/sheets/actor-sheet-library-context.js";

function createSheet(overrides = {}) {
  const calls = [];
  const sheet = {
    rendered: true,
    actor: { uuid: "Actor.nexus-test" },
    _getLibraryBackupService() { calls.push(["backup"]); },
    _addSavedLibraryComponent(id) { calls.push(["component", id]); return true; },
    _addSavedGroupToCanvas(id) { calls.push(["group", id]); return true; },
    _addSavedLayoutToActor(id) { calls.push(["layout", id]); return true; },
    _applyLibraryCustomTheme(id) { calls.push(["theme", id]); return true; },
    _applyThemePreset(id) { calls.push(["preset", id]); return true; },
    _addComponent(...args) { calls.push(["add", ...args]); return true; },
    ...overrides
  };
  return { sheet, calls };
}

test("cria o contexto de destino com identidade da ficha e inicializa o serviço de backup", () => {
  const { sheet, calls } = createSheet();
  const context = createActorSheetLibraryContext(sheet);
  assert.equal(context.source, "actor-sheet");
  assert.equal(context.actorUuid, "Actor.nexus-test");
  assert.equal(typeof context.canApplyResource, "function");
  assert.equal(typeof context.applyResource, "function");
  assert.deepEqual(calls, [["backup"]]);
});

test("canApplyResource respeita estado da ficha, provedor e famílias aplicáveis", () => {
  const { sheet } = createSheet();
  const context = createActorSheetLibraryContext(sheet);
  const resource = collection => ({ reference: { providerId: "nexus-library", collection } });
  assert.equal(context.canApplyResource(resource("components")), true);
  assert.equal(context.canApplyResource(resource("groups")), true);
  assert.equal(context.canApplyResource(resource("layouts")), true);
  assert.equal(context.canApplyResource(resource("themes")), true);
  assert.equal(context.canApplyResource(resource("assets")), true);
  assert.equal(context.canApplyResource(resource("unknown")), false);
  assert.equal(context.canApplyResource({ reference: { providerId: "other", collection: "components" } }), false);
  sheet.rendered = false;
  assert.equal(context.canApplyResource(resource("components")), false);
});

test("mídia só é aplicável quando a origem resolvida é uma imagem segura", () => {
  const { sheet } = createSheet();
  const context = createActorSheetLibraryContext(sheet);
  const resource = { kind: "media", reference: { providerId: "nexus-library", collection: "media" } };
  assert.equal(context.canApplyResource(resource, { path: "maps/region.webp", mimeType: "image/webp" }), true);
  assert.equal(context.canApplyResource(resource, { path: "maps/region.svg", mimeType: "image/svg+xml" }), false);
  assert.equal(context.canApplyResource(resource, { path: "javascript:alert(1)", mimeType: "image/png" }), false);
});

test("encaminha a aplicação de recursos para operações da ficha sem persistência paralela", async () => {
  const { sheet, calls } = createSheet();
  const context = createActorSheetLibraryContext(sheet);
  assert.equal(await context.applyResource({ reference: { providerId: "nexus-library", collection: "components", id: "component-1" } }), true);
  assert.equal(await context.applyResource({ reference: { providerId: "nexus-library", collection: "groups", id: "group-1" } }), true);
  assert.equal(await context.applyResource({ reference: { providerId: "nexus-library", collection: "layouts", id: "layout-1" } }), true);
  assert.equal(await context.applyResource({ reference: { providerId: "nexus-library", collection: "themes", id: "theme-1" } }), true);
  assert.equal(await context.applyResource({ reference: { providerId: "nexus-library", builtin: "theme" } }, { id: "preset-1" }), true);
  assert.equal(await context.applyResource({
    kind: "media",
    reference: { providerId: "nexus-library", collection: "media", id: "media-1" }
  }, { path: "maps/region.webp", mimeType: "image/webp" }), true);
  assert.deepEqual(calls.slice(1), [
    ["component", "component-1"],
    ["group", "group-1"],
    ["layout", "layout-1"],
    ["theme", "theme-1"],
    ["preset", "preset-1"],
    ["add", "asset-image", { template: { dataPath: "maps/region.webp" } }]
  ]);
});
