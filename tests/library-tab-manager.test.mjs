import test from "node:test";
import assert from "node:assert/strict";
import { createLibraryTabManager } from "../scripts/library/library-tab-manager.js";

test("tabs keep independent state and can be activated/closed", () => {
  let id = 0;
  const manager = createLibraryTabManager({ folder: "actors" }, { createId: () => "tab-" + (++id) });
  const first = manager.getActive();
  manager.create({ folder: "items" }, "Itens");
  const second = manager.getActive();
  assert.notEqual(first.id, second.id);
  assert.equal(manager.getActiveState().folder, "items");
  manager.activate(first.id);
  assert.equal(manager.getActiveState().folder, "actors");
  manager.close(first.id);
  assert.equal(manager.getActive().id, second.id);
});

test("history truncates forward entries after a new navigation", () => {
  const manager = createLibraryTabManager({ folder: "" });
  manager.recordNavigation({ folder: "actors" });
  manager.recordNavigation({ folder: "actors/npcs" });
  assert.equal(manager.canBack(), true);
  assert.deepEqual(manager.back(), { smartView: "all", folder: "actors", collectionId: "" });
  manager.recordNavigation({ folder: "items" });
  assert.equal(manager.canForward(), false);
  assert.deepEqual(manager.back(), { smartView: "all", folder: "actors", collectionId: "" });
});

test("closing the last tab creates a fresh usable tab", () => {
  const manager = createLibraryTabManager({ folder: "old" });
  manager.close();
  assert.equal(manager.getTabs().length, 1);
  assert.equal(manager.getActiveState().folder, "old");
});

test("tabs preserve independent filter state and nested arrays", () => {
  const manager = createLibraryTabManager({
    folder: "actors",
    query: "dragon",
    compendiumIds: ["world.actors"]
  });
  const first = manager.getActive();
  manager.create({ folder: "items", query: "sword", compendiumIds: ["world.items"] }, "Itens");
  const second = manager.getActive();
  assert.deepEqual(second.state.compendiumIds, ["world.items"]);
  manager.activate(first.id);
  assert.equal(manager.getActiveState().query, "dragon");
  assert.deepEqual(manager.getActiveState().compendiumIds, ["world.actors"]);
  manager.getActiveState().compendiumIds.push("world.npcs");
  manager.activate(second.id);
  assert.deepEqual(manager.getActiveState().compendiumIds, ["world.items"]);
});

test("tab snapshots can be reconciled after folder deletion", () => {
  const manager = createLibraryTabManager({ folder: "actors" });
  const first = manager.getActive();
  manager.create({ folder: "items" }, "Itens");
  assert.equal(manager.getTabState(first.id).folder, "actors");
  manager.getTabState(first.id).folder = "";
  manager.activate(first.id);
  assert.equal(manager.getActiveState().folder, "");
});

test("deleting a folder prunes stale history without moving the active entry", () => {
  const manager = createLibraryTabManager({ folder: "" });
  manager.recordNavigation({ folder: "actors" });
  manager.recordNavigation({ folder: "actors/npcs" });
  manager.recordNavigation({ folder: "items" });
  manager.back();
  manager.clearFolderReferences(["actors", "actors/npcs"]);
  assert.deepEqual(manager.getActiveState().folder, "");
  assert.equal(manager.canBack(), false);
  assert.equal(manager.canForward(), true);
  assert.deepEqual(manager.forward(), { smartView: "all", folder: "items", collectionId: "" });
});


test("tabs can be grouped, ungrouped and reordered without losing their state", () => {
  let id = 0;
  const manager = createLibraryTabManager({ folder: "root" }, { createId: () => "tab-" + (++id) });
  const first = manager.getActive();
  const second = manager.create({ folder: "actors" }, "Atores");
  const third = manager.create({ folder: "items" }, "Itens");
  const group = manager.groupTabs(first.id, second.id);
  assert.ok(group);
  assert.equal(manager.getTabs().find(tab => tab.id === first.id).groupId, group);
  assert.equal(manager.getTabs().find(tab => tab.id === second.id).groupId, group);
  assert.equal(manager.getTabs().find(tab => tab.id === third.id).groupId, null);
  manager.ungroupTab(second.id);
  assert.equal(manager.getTabs().find(tab => tab.id === second.id).groupId, null);
  manager.move(third.id, 0);
  assert.equal(manager.getTabs()[0].id, third.id);
  assert.equal(manager.getTabState(first.id).folder, "root");
});


test("tabs podem ser agrupadas e desagrupadas sem perder o estado individual", () => {
  let id = 0;
  const manager = createLibraryTabManager({ folder: "actors" }, { createId: () => "tab-" + (++id) });
  const first = manager.getActive();
  const second = manager.create({ folder: "items" }, "Itens");
  const third = manager.create({ folder: "media" }, "Mídia");
  const group = manager.groupTabs(first.id, second.id);
  assert.ok(group);
  manager.groupTabs(third.id, first.id);
  assert.ok(manager.getTabs().every(tab => tab.groupId === group));
  assert.equal(manager.ungroupTab(second.id), true);
  assert.equal(manager.getTabs().find(tab => tab.id === second.id).groupId, null);
  assert.equal(manager.getTabState(first.id).folder, "actors");
  assert.equal(manager.getTabState(third.id).folder, "media");
});
