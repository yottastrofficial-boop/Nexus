import test from "node:test";
import assert from "node:assert/strict";
import { createWorkspaceManager } from "../scripts/core/workspace-manager.js";
import { createWorkspaceWindowCoordinator } from "../scripts/core/workspace-window-coordinator.js";

class FakeApplication {
  constructor(id) {
    this.id = id;
    this.renderCount = 0;
    this.detached = false;
    this.closed = false;
    this.listeners = new Map();
  }
  addEventListener(type, listener) {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }
  async render() { this.renderCount += 1; return this; }
  async detachWindow() { this.detached = true; }
  async attachWindow() { this.detached = false; }
  async close() {
    this.closed = true;
    for (const listener of this.listeners.get("close") ?? []) listener();
    return this;
  }
}

const setup = () => {
  let id = 0;
  const workspace = createWorkspaceManager({ createId: prefix => prefix + "-" + (++id) });
  const applications = new Map();
  const coordinator = createWorkspaceWindowCoordinator({
    workspace,
    createApplication: async windowId => {
      const app = new FakeApplication(windowId);
      applications.set(windowId, app);
      return app;
    }
  });
  return { workspace, applications, coordinator };
};

test("detaches a single tab into a new Application window without changing its identity", async () => {
  const { workspace, applications, coordinator } = setup();
  const tab = workspace.createTab({ title: "Componentes", state: { folder: "components" } });
  await coordinator.openWindow({ windowId: "window-1" });
  const detached = await coordinator.detachTab(tab.id, { detach: true });
  assert.equal(workspace.getTab(tab.id).windowId, detached.windowId);
  assert.equal(workspace.getTabState(tab.id).folder, "components");
  assert.equal(applications.get(detached.windowId).detached, true);
  assert.equal(workspace.getTabs().filter(item => item.id === tab.id).length, 1);
});

test("moves tabs between windows and re-renders both owners", async () => {
  const { workspace, applications, coordinator } = setup();
  const tab = workspace.createTab({ title: "A" });
  const target = workspace.createWindow({ title: "Destino" });
  await coordinator.openWindow({ windowId: "window-1" });
  await coordinator.openWindow({ windowId: target.id });
  const sourceApp = applications.get("window-1");
  const targetApp = applications.get(target.id);
  assert.equal(await coordinator.moveTab(tab.id, target.id), true);
  assert.equal(workspace.getTab(tab.id).windowId, target.id);
  assert.equal(sourceApp.closed, true, "Moving the last tab closes the now-empty source Library window.");
  assert.ok(targetApp.renderCount > 1);
  assert.equal(workspace.getWindows().some(window => window.id === "window-1"), false);
});

test("merges windows and closes only the source application", async () => {
  const { workspace, applications, coordinator } = setup();
  const source = workspace.createWindow({ title: "Origem" });
  const tab = workspace.createTab({ windowId: source.id, title: "A", state: { query: "orc" } });
  await coordinator.openWindow({ windowId: "window-1" });
  await coordinator.openWindow({ windowId: source.id });
  assert.equal(await coordinator.mergeWindows(source.id, "window-1"), true);
  assert.equal(workspace.getTab(tab.id).windowId, "window-1");
  assert.equal(workspace.getWindows().length, 1);
  assert.equal(applications.get(source.id).closed, true);
});

test("reattaches a detached window and safely rolls back failed detachment", async () => {
  const { workspace, applications, coordinator } = setup();
  const tab = workspace.createTab({ title: "A" });
  await coordinator.openWindow({ windowId: "window-1" });
  const detached = await coordinator.detachTab(tab.id);
  assert.equal(await coordinator.attachWindow(detached.windowId), true);
  assert.equal(applications.get(detached.windowId).detached, false);

  const sourceWindowId = workspace.getTab(tab.id).windowId;
  const failing = createWorkspaceWindowCoordinator({
    workspace,
    createApplication: async () => { throw new Error("render indisponível"); }
  });
  await assert.rejects(failing.detachTab(tab.id), /render indisponível/);
  assert.equal(workspace.getTab(tab.id).windowId, sourceWindowId);
  assert.equal(workspace.getWindows().length, 1);
  assert.equal(workspace.getTabs().length, 1);
});

test("ao fechar externamente uma janela, devolve suas guias a outra janela", async () => {
  const { workspace, applications, coordinator } = setup();
  const tab = workspace.createTab({ title: "A" });
  const other = workspace.createWindow({ title: "Destacada" });
  workspace.moveTab(tab.id, other.id);
  await coordinator.openWindow({ windowId: "window-1" });
  const app = await coordinator.openWindow({ windowId: other.id });
  await app.close();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(workspace.getTab(tab.id).windowId, "window-1");
  assert.equal(workspace.getWindows().length, 1);
  assert.equal(applications.get(other.id).closed, true);
});

test("preserves the final window and its tabs when its host is closed", async () => {
  const { workspace, coordinator } = setup();
  const tab = workspace.createTab({ title: "A", state: { query: "preservar" } });
  const app = await coordinator.openWindow({ windowId: "window-1" });
  await app.close();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(workspace.getWindows().length, 1);
  assert.equal(workspace.getTab(tab.id).windowId, "window-1");
  assert.equal(workspace.getTabState(tab.id).query, "preservar");
  const reopened = await coordinator.openWindow({ windowId: "window-1" });
  assert.ok(reopened);
});


test("drag-created internal window keeps the tab inside Foundry", async () => {
  const { workspace, applications, coordinator } = setup();
  const tab = workspace.createTab({ title: "Biblioteca · Criaturas", state: { folder: "creatures" } });
  await coordinator.openWindow({ windowId: "window-1" });
  const opened = await coordinator.detachTab(tab.id, { title: tab.title, detach: false });
  assert.equal(workspace.getTab(tab.id).windowId, opened.windowId);
  assert.equal(applications.get(opened.windowId).detached, false);
  assert.equal(workspace.getTabState(tab.id).folder, "creatures");
  assert.equal(workspace.getTabs().filter(item => item.id === tab.id).length, 1);
});
