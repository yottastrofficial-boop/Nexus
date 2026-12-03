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

test("closing the last tab leaves the Library window without tabs", () => {
  const manager = createLibraryTabManager({ folder: "old" });
  manager.close();
  assert.equal(manager.getTabs().length, 0);
  assert.equal(manager.getActive(), null);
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


test("tab groups are cleared when ungrouping or closing leaves a singleton", () => {
  let id = 0;
  const manager = createLibraryTabManager({}, { createId: () => "tab-" + (++id) });
  const first = manager.getActive();
  const second = manager.create({}, "Segunda");
  manager.groupTabs(first.id, second.id);
  manager.ungroupTab(second.id);
  assert.equal(manager.getTabs().find(tab => tab.id === first.id).groupId, null);
  assert.equal(manager.getTabs().find(tab => tab.id === second.id).groupId, null);

  const third = manager.create({}, "Terceira");
  manager.groupTabs(first.id, third.id);
  manager.close(third.id);
  assert.equal(manager.getTabs().find(tab => tab.id === first.id).groupId, null);
});

test("history restores complete per-tab state while retaining the legacy location API", () => {
  const manager = createLibraryTabManager({ folder: "", query: "" });
  manager.recordNavigation({ folder: "actors" }, { folder: "actors", query: "orc", filters: { kind: "npc" } });
  manager.recordNavigation({ folder: "items" }, { folder: "items", query: "sword", filters: { rarity: "rare" } });
  assert.deepEqual(manager.back(), { smartView: "all", folder: "actors", collectionId: "" });
  assert.deepEqual(manager.getHistoryState(), { folder: "actors", query: "orc", filters: { kind: "npc" } });
  manager.recordNavigation({ folder: "actors" }, { folder: "actors", query: "goblin", filters: { kind: "monster" } });
  assert.equal(manager.canForward(), true);
  assert.deepEqual(manager.getHistoryState(), { folder: "actors", query: "goblin", filters: { kind: "monster" } });
  assert.deepEqual(manager.forward(), { smartView: "all", folder: "items", collectionId: "" });
  assert.equal(manager.getHistoryState().query, "sword");
});

test("collapsed folder state remains independent between Library tabs", () => {
  const manager = createLibraryTabManager({ folder: "", collapsedFolderIds: ["system"] });
  const first = manager.getActive();
  const second = manager.create({ folder: "", collapsedFolderIds: ["campaign"] }, "Outra");
  manager.setActiveState(second.state);
  manager.activate(first.id);
  assert.deepEqual(manager.getActiveState().collapsedFolderIds, ["system"]);
  manager.activate(second.id);
  assert.deepEqual(manager.getActiveState().collapsedFolderIds, ["campaign"]);
});

test("duplicar uma guia preserva histórico sem compartilhar o estado mutável", () => {
  const manager = createLibraryTabManager({ folder: "actors", query: "orc" });
  manager.setActiveState({ folder: "items", query: "sword" });
  assert.equal(manager.getActiveState().query, "sword");
  manager.recordNavigation({ folder: "items" }, { folder: "items", query: "sword" });
  const source = manager.getActive();
  const duplicate = manager.duplicate(source.id);
  assert.notEqual(duplicate.id, source.id);
  assert.deepEqual(duplicate.state, source.state);
  assert.deepEqual(manager.getTabs().map(tab => tab.id), [source.id, duplicate.id]);
  assert.deepEqual(manager.getHistoryState(), { folder: "items", query: "sword" });
  manager.setActiveState({ ...duplicate.state, query: "changed" });
  manager.activate(source.id);
  assert.equal(manager.getActiveState().query, "sword");
});


test("reopening after closing the last tab recreates one usable initial tab", () => {
  const manager = createLibraryTabManager({ folder: "initial" });
  const original = manager.getActive();
  manager.close(original.id);
  assert.equal(manager.getTabs().length, 0);
  const reopened = manager.ensureInitialTab({ folder: "reopened" });
  assert.ok(reopened?.id);
  assert.equal(manager.getTabs().length, 1);
  assert.equal(manager.getActiveState().folder, "reopened");
  assert.equal(manager.ensureInitialTab({ folder: "ignored" }).id, reopened.id);
  assert.equal(manager.getTabs().length, 1);
});

test("restoring a session discards empty detached windows and repairs the main tab", () => {
  const manager = createLibraryTabManager({ folder: "main" });
  const workspace = manager.getWorkspaceManager();
  workspace.createWindow({ id: "empty-detached", title: "Janela vazia" });
  const snapshot = manager.serializeSession();
  manager.restoreSession(snapshot);
  assert.equal(workspace.getWindows().some(window => window.id === "empty-detached"), false);
  assert.ok(manager.getTabs().length >= 1);
  assert.ok(workspace.getWindows().every(window => window.tabIds.length > 0));
});
