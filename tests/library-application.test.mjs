import test from "node:test";
import assert from "node:assert/strict";
import { createLibraryApplicationClass, getLibraryMenuFocusIndex, normalizeLibraryResourceDropPayload, shouldDetachLibraryTabAfterDrag } from "../scripts/library/library-application.js";

test("a Biblioteca pode ser construída sem dependência da ficha", () => {
  class FakeApplicationV2 {
    constructor(options = {}) { this.options = options; }
    async _prepareContext() { return {}; }
    async _onRender() {}
    async close() { return this; }
  }
  const FakeMixin = Base => class extends Base {};
  const registry = { list: async () => ({ items: [], total: 0, hasMore: false, cursor: {} }) };
  const getPreferences = () => ({ schemaVersion: 1, folders: [], assignments: {}, favorites: [], recent: [] });
  const savePreferences = async value => value;

  const LibraryApplication = createLibraryApplicationClass({
    ApplicationV2: FakeApplicationV2,
    HandlebarsApplicationMixin: FakeMixin,
    registry,
    getPreferences,
    savePreferences
  });
  const application = new LibraryApplication();

  assert.ok(application instanceof FakeApplicationV2);
  assert.equal(LibraryApplication.PARTS.main.template, "systems/nexus/templates/library/library.hbs");
  assert.ok(LibraryApplication.DEFAULT_OPTIONS.classes.includes("nexus-library-application"));
  assert.equal(LibraryApplication.DEFAULT_OPTIONS.position.width, 900);
  assert.equal(LibraryApplication.DEFAULT_OPTIONS.position.height, 600);
  assert.strictEqual(application._registry, registry);
  const context = { canApplyResource: () => true, applyResource: async () => true };
  assert.strictEqual(application.setContext(context), application);
  assert.strictEqual(application._context, context);
});

test("a criação da aplicação rejeita contratos incompletos", () => {
  assert.throws(() => createLibraryApplicationClass({}), /ApplicationV2/);
  assert.throws(() => createLibraryApplicationClass({
    ApplicationV2: class {},
    HandlebarsApplicationMixin: Base => Base,
    registry: {},
    getPreferences: () => ({}),
    savePreferences: async () => {}
  }), /catálogo universal/);
});


test("menus de contexto permitem navegação circular por teclado", () => {
  assert.equal(getLibraryMenuFocusIndex("ArrowDown", 0, 3), 1);
  assert.equal(getLibraryMenuFocusIndex("ArrowDown", 2, 3), 0);
  assert.equal(getLibraryMenuFocusIndex("ArrowUp", 0, 3), 2);
  assert.equal(getLibraryMenuFocusIndex("ArrowUp", -1, 3), 2);
  assert.equal(getLibraryMenuFocusIndex("Home", 2, 3), 0);
  assert.equal(getLibraryMenuFocusIndex("End", 0, 3), 2);
  assert.equal(getLibraryMenuFocusIndex("Escape", 0, 3), -1);
});


test("Biblioteca pode abrir uma janela destacada com estado de aba independente", () => {
  class FakeApplicationV2 {
    constructor(options = {}) { this.options = options; }
    async _prepareContext() { return {}; }
    async _onRender() {}
    async close() { return this; }
  }
  const LibraryApplication = createLibraryApplicationClass({
    ApplicationV2: FakeApplicationV2,
    HandlebarsApplicationMixin: Base => class extends Base {},
    registry: { list: async () => ({ items: [], total: 0, hasMore: false, cursor: {} }) },
    getPreferences: () => ({ schemaVersion: 1, folders: [], assignments: {}, favorites: [], recent: [] }),
    savePreferences: async value => value
  });
  const detached = new LibraryApplication({ libraryInitialState: { folder: "items/npcs", query: "dragon" }, libraryInitialTitle: "NPCs" });
  assert.equal(detached._tabManager.getActiveState().folder, "items/npcs");
  assert.equal(detached._tabManager.getActiveState().query, "dragon");
  assert.equal(detached._tabManager.getTabs()[0].title, "NPCs");
  assert.equal(Object.hasOwn(detached.options, "libraryInitialState"), false);
});

test("payload de recurso da Biblioteca valida itens simples e múltiplos", () => {
  assert.deepEqual(normalizeLibraryResourceDropPayload({ collection: "nexus-library", entryId: "resource-1" }), [
    { collection: "nexus-library", entryId: "resource-1" }
  ]);
  assert.deepEqual(normalizeLibraryResourceDropPayload({ resources: [
    { collection: "nexus-library", entryId: "resource-1" },
    { shortcutId: "shortcut-2" }
  ] }), [
    { collection: "nexus-library", entryId: "resource-1" },
    { shortcutId: "shortcut-2" }
  ]);
  assert.throws(() => normalizeLibraryResourceDropPayload({ collection: "", entryId: "" }), /referência/);
  assert.throws(() => normalizeLibraryResourceDropPayload({ resources: Array(21).fill({ collection: "c", entryId: "e" }) }), /1 a 20/);
});

test("drag cancel at the browser sentinel does not detach a tab", () => {
  const bounds = { left: 100, top: 100, right: 800, bottom: 600 };
  assert.equal(shouldDetachLibraryTabAfterDrag({ clientX: 0, clientY: 0, dropEffect: "none", bounds }), false);
  assert.equal(shouldDetachLibraryTabAfterDrag({ clientX: 200, clientY: 200, dropEffect: "none", bounds }), false);
  assert.equal(shouldDetachLibraryTabAfterDrag({ clientX: 900, clientY: 200, dropEffect: "move", bounds }), true);
  assert.equal(shouldDetachLibraryTabAfterDrag({ clientX: NaN, clientY: 200, dropEffect: "move", bounds }), false);
});
