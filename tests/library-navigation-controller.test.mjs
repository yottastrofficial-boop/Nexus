import assert from "node:assert/strict";
import { createLibraryNavigationController } from "../scripts/library/library-navigation-controller.js";

const makeButton = () => ({
  disabled: false,
  handlers: new Map(),
  addEventListener(type, callback) { this.handlers.set(type, callback); }
});
const buttons = {
  "[data-library-history-back]": makeButton(),
  "[data-library-history-forward]": makeButton(),
  "[data-library-history-up]": makeButton()
};
const root = { querySelector: selector => buttons[selector] ?? null };
let state = { smartView: "all", folder: "child", collectionId: "", query: "dragão" };
const preferences = {
  schemaVersion: 5,
  baseTaxonomyVersion: 5,
  folders: [
    { id: "root", name: "Raiz", parentId: "" },
    { id: "child", name: "Criaturas", parentId: "root" }
  ],
  collections: [],
  shortcuts: []
};
const counters = { sync: 0, folders: 0, collections: 0, shortcuts: 0, render: 0, operation: 0 };
const historyState = { smartView: "recent", folder: "", collectionId: "", query: "" };
const tabManager = {
  canBack: () => true,
  canForward: () => false,
  setActiveState() {},
  back: () => ({ smartView: "recent", folder: "", collectionId: "" }),
  forward: () => ({ smartView: "all", folder: "root", collectionId: "" }),
  getHistoryState: () => historyState,
  renameActive() {}
};

const controller = createLibraryNavigationController({
  root,
  getState: () => state,
  setState: next => { state = next; },
  getPreferences: () => preferences,
  tabManager,
  normalizeState: (raw, fallback) => ({ ...fallback, ...raw }),
  getOperation: () => null,
  refreshFolders: () => counters.folders++,
  refreshCollections: () => counters.collections++,
  refreshShortcuts: () => counters.shortcuts++,
  syncControlsFromState: () => counters.sync++,
  render: async () => counters.render++,
  renderOperation: () => counters.operation++
});

assert.deepEqual(controller.currentLocation(), {
  smartView: "all",
  folder: "child",
  collectionId: ""
});
assert.equal(controller.getTabTitle(), "Criaturas");
assert.equal(controller.getTabTitle({ smartView: "favorites", folder: "", collectionId: "" }), "Favoritos");
controller.syncNavigationButtons();
assert.equal(buttons["[data-library-history-back]"].disabled, false);
assert.equal(buttons["[data-library-history-forward]"].disabled, true);
assert.equal(buttons["[data-library-history-up]"].disabled, false);

controller.bindHistoryControls();
await buttons["[data-library-history-back]"].handlers.get("click")?.();
assert.equal(state.smartView, "recent");
assert.equal(state.folder, "");
assert.equal(counters.sync, 1);
assert.equal(counters.folders, 1);
assert.equal(counters.collections, 1);
assert.equal(counters.shortcuts, 1);
assert.equal(counters.render, 1);

state = { ...state, smartView: "all", folder: "child", collectionId: "collection" };
const upButton = buttons["[data-library-history-up]"];
await buttons["[data-library-history-up]"].handlers.get("click")?.();
assert.equal(state.folder, "root");
assert.equal(state.smartView, "all");
assert.equal(state.collectionId, "");
assert.equal(counters.render, 2);

console.log("NEXUS library navigation controller: OK");
