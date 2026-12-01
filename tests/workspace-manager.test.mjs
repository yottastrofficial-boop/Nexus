import test from "node:test";
import assert from "node:assert/strict";
import { createWorkspaceManager } from "../scripts/core/workspace-manager.js";

const makeWorkspace = () => {
  let id = 0;
  return createWorkspaceManager({ createId: prefix => prefix + "-" + (++id) });
};

test("mantém estado independente e snapshots isolados por guia", () => {
  const workspace = makeWorkspace();
  const first = workspace.createTab({ title: "Biblioteca", state: { folder: "Sistema", filters: ["theme"] } });
  const second = workspace.createTab({ title: "Componentes", state: { folder: "Componentes" } });
  const leaked = workspace.getTabState(first.id);
  leaked.filters.push("mutação externa");
  assert.deepEqual(workspace.getTabState(first.id).filters, ["theme"]);
  workspace.setTabState(first.id, { folder: "Campanha" });
  assert.deepEqual(workspace.getTabState(second.id), { folder: "Componentes" });
});

test("reordena, duplica e transfere uma guia sem duplicar sua identidade", () => {
  const workspace = makeWorkspace();
  const a = workspace.createTab({ title: "A", state: { path: ["Sistema"] } });
  const b = workspace.createTab({ title: "B" });
  const c = workspace.createTab({ title: "C" });
  assert.equal(workspace.reorderTab(c.id, 0), true);
  assert.deepEqual(workspace.getWindows()[0].tabIds, [c.id, a.id, b.id]);
  const copy = workspace.duplicateTab(a.id);
  assert.notEqual(copy.id, a.id);
  assert.deepEqual(copy.state, a.state);
  const secondWindow = workspace.createWindow({ title: "Janela 2" });
  assert.equal(workspace.transferTab(a.id, secondWindow.id), true);
  assert.equal(workspace.getTab(a.id).windowId, secondWindow.id);
  assert.equal(workspace.getTabs().filter(tab => tab.id === a.id).length, 1);
});

test("destaca uma guia e reúne janelas preservando conteúdo e estado", () => {
  const workspace = makeWorkspace();
  const tab = workspace.createTab({ title: "Inspector", state: { selected: "resource-1" } });
  const detached = workspace.detachTab(tab.id);
  assert.ok(detached.windowId);
  assert.equal(workspace.getTab(tab.id).windowId, detached.windowId);
  assert.equal(workspace.getTabState(tab.id).selected, "resource-1");
  assert.equal(workspace.mergeWindows(detached.windowId, "window-1"), true);
  assert.equal(workspace.getWindows().length, 1);
  assert.equal(workspace.getTab(tab.id).windowId, "window-1");
});

test("impede fechar janela com guias sem definir o destino", () => {
  const workspace = makeWorkspace();
  workspace.createTab({ title: "A" });
  const other = workspace.createWindow();
  assert.equal(workspace.closeWindow("window-1"), false);
  assert.equal(workspace.closeWindow("window-1", { moveTabsTo: other.id }), true);
  assert.equal(workspace.getTabs(other.id).length, 1);
  assert.equal(workspace.getWindows().length, 1);
});

test("salva e restaura sessões com validação de referências", () => {
  const workspace = makeWorkspace();
  const tab = workspace.createTab({ title: "A", state: { query: "dragão", tree: { expanded: ["x"] } } });
  const other = workspace.createWindow({ title: "Pop-out" });
  workspace.createTab({ windowId: other.id, title: "B", state: { viewMode: "details" } });
  const session = workspace.serializeSession();
  const restored = makeWorkspace();
  restored.restoreSession(session);
  assert.deepEqual(restored.serializeSession(), session);
  assert.equal(restored.getTabState(tab.id).query, "dragão");
  assert.throws(() => restored.restoreSession({ schemaVersion: 99, windows: [], tabs: [] }), /incompatível/);
});

test("limpa grupos órfãos e preserva janelas vazias válidas", () => {
  const workspace = makeWorkspace();
  const a = workspace.createTab({ title: "A", groupId: "grupo" });
  const b = workspace.createTab({ title: "B", groupId: "grupo" });
  workspace.closeTab(b.id);
  assert.equal(workspace.getTab(a.id).groupId, null);
  workspace.closeTab(a.id);
  assert.equal(workspace.closeWindow("window-1"), true);
  assert.equal(workspace.getWindows().length, 0);
});
