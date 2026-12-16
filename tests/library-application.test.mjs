import test from "node:test";
import assert from "node:assert/strict";
import { createLibraryApplicationClass, getLibraryMenuFocusIndex } from "../scripts/library/library-application.js";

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

test("render aguarda a restauração da sessão antes de montar o Explorer", async () => {
  const calls = [];
  let restore;
  class FakeApplicationV2 {
    constructor() {}
    async _prepareContext() { return {}; }
    async _onRender() { calls.push("application-render"); }
    async close() { return "closed"; }
  }
  const LibraryApplication = createLibraryApplicationClass({
    ApplicationV2: FakeApplicationV2,
    HandlebarsApplicationMixin: Base => class extends Base {},
    registry: { list: async () => ({ items: [], total: 0, hasMore: false, cursor: {} }) },
    getPreferences: () => ({ schemaVersion: 1, folders: [], assignments: {}, favorites: [], recent: [] }),
    savePreferences: async value => value
  });
  const application = new LibraryApplication();
  application._workspaceSessionRestorePromise = new Promise(resolve => { restore = resolve; });
  application._mountExplorer = async () => { calls.push("explorer-mount"); };

  const rendering = application._onRender({}, {});
  await Promise.resolve();
  assert.deepEqual(calls, [], "Nem o hook de renderização base nem a montagem do Explorer podem ocorrer antes da restauração da sessão.");

  restore(false);
  await rendering;
  assert.deepEqual(calls, ["application-render", "explorer-mount"]);
});

test("fechar a Biblioteca resolve a operação pendente e descarta recursos uma única vez", async () => {
  let baseCloseCalls = 0;
  let disposeCalls = 0;
  let menuCloseCalls = 0;
  class FakeApplicationV2 {
    constructor() {}
    async _prepareContext() { return {}; }
    async _onRender() {}
    async close() { baseCloseCalls += 1; return "closed"; }
  }
  const LibraryApplication = createLibraryApplicationClass({
    ApplicationV2: FakeApplicationV2,
    HandlebarsApplicationMixin: Base => class extends Base {},
    registry: { list: async () => ({ items: [], total: 0, hasMore: false, cursor: {} }) },
    getPreferences: () => ({ schemaVersion: 1, folders: [], assignments: {}, favorites: [], recent: [] }),
    savePreferences: async value => value
  });
  const application = new LibraryApplication();
  application.render = async () => application;
  application._explorer = { dispose() { disposeCalls += 1; } };
  application._closeLibraryContextMenu = () => { menuCloseCalls += 1; };

  const operation = application.openOperation({ type: "move" });
  const firstClose = application.close();
  const secondClose = application.close();

  assert.strictEqual(secondClose, firstClose, "Solicitações de fechamento simultâneas devem compartilhar a mesma promessa de limpeza.");
  assert.equal(await operation, null, "Fechar a janela deve cancelar e resolver uma operação pendente.");
  assert.equal(await firstClose, "closed");
  assert.equal(baseCloseCalls, 1, "O hook de fechamento da ApplicationV2 deve executar uma vez.");
  assert.equal(disposeCalls, 1, "Os recursos do Explorer devem ser descartados uma vez.");
  assert.equal(menuCloseCalls, 1, "O menu de contexto ativo deve ser fechado uma vez.");
  assert.equal(application._explorer, null);
  assert.equal(application._libraryOperation, null);
});


test("a Biblioteca clona profundamente os padrões congelados de ApplicationV2", () => {
  const deepFreeze = value => {
    if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
    for (const nested of Object.values(value)) deepFreeze(nested);
    return Object.freeze(value);
  };
  class FrozenApplicationV2 {
    static DEFAULT_OPTIONS = deepFreeze({
      classes: ["application"],
      position: { width: 640, height: 480 },
      window: { title: "Foundry" }
    });
    constructor(options = {}) { this.options = options; }
  }
  const mergeObject = (target, source, options = {}) => {
    assert.equal(options.inplace, true, "A mesclagem deve ocorrer somente no clone mutável.");
    assert.equal(Object.isFrozen(target), false);
    assert.equal(Object.isFrozen(target.position), false);
    assert.equal(Object.isFrozen(target.window), false);
    const merge = (destination, incoming) => {
      for (const [key, value] of Object.entries(incoming)) {
        if (value && typeof value === "object" && !Array.isArray(value) &&
            destination[key] && typeof destination[key] === "object" && !Array.isArray(destination[key])) {
          merge(destination[key], value);
        } else destination[key] = value;
      }
    };
    merge(target, source);
    return target;
  };
  const clone = value => {
    if (Array.isArray(value)) return value.map(clone);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, clone(item)]));
    return value;
  };
  const previousFoundry = globalThis.foundry;
  globalThis.foundry = { utils: { deepClone: clone, mergeObject } };
  try {
    const LibraryApplication = createLibraryApplicationClass({
      ApplicationV2: FrozenApplicationV2,
      HandlebarsApplicationMixin: Base => class extends Base {},
      registry: { list: async () => ({ items: [], total: 0, hasMore: false, cursor: {} }) },
      getPreferences: () => ({ schemaVersion: 1, folders: [], assignments: {}, favorites: [], recent: [] }),
      savePreferences: async value => value
    });
    assert.equal(Object.isFrozen(LibraryApplication.DEFAULT_OPTIONS.position), false);
    assert.equal(Object.isFrozen(LibraryApplication.DEFAULT_OPTIONS.window), false);
    assert.equal(LibraryApplication.DEFAULT_OPTIONS.position.width, 900);
    assert.equal(LibraryApplication.DEFAULT_OPTIONS.position.height, 600);
    assert.equal(FrozenApplicationV2.DEFAULT_OPTIONS.position.width, 640,
      "The Foundry defaults must remain immutable and unchanged.");
  } finally {
    if (previousFoundry === undefined) delete globalThis.foundry;
    else globalThis.foundry = previousFoundry;
  }
});
