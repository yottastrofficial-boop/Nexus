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


test("serializes concurrent opens and shares one Application instance", async () => {
  const workspace = createWorkspaceManager();
  workspace.createTab({ title: "Biblioteca" });
  let creates = 0;
  let releaseRender;
  const renderGate = new Promise(resolve => { releaseRender = resolve; });
  const coordinator = createWorkspaceWindowCoordinator({
    workspace,
    createApplication: async id => {
      creates += 1;
      const app = new FakeApplication(id);
      app.render = () => renderGate;
      return app;
    }
  });

  const first = coordinator.openWindow({ windowId: "window-1" });
  const second = coordinator.openWindow({ windowId: "window-1" });
  await Promise.resolve();
  assert.equal(creates, 1);
  releaseRender();
  const [a, b] = await Promise.all([first, second]);
  assert.equal(a, b);
  assert.equal(coordinator.getApplications().length, 1);
});

test("rejects a second live application for the same logical window", () => {
  const { coordinator } = setup();
  const first = new FakeApplication("window-1");
  const second = new FakeApplication("window-1");
  coordinator.registerWindow("window-1", first);
  assert.throws(() => coordinator.registerWindow("window-1", second), /aplicação ativa/);
  assert.equal(coordinator.getApplication("window-1"), first);
});

test("a delayed close event from an old application cannot unregister its replacement", async () => {
  const { workspace, coordinator } = setup();
  workspace.createTab({ title: "A" });
  const oldApplication = await coordinator.openWindow({ windowId: "window-1" });
  await coordinator.closeWindow("window-1", { discardTabs: true });

  workspace.createWindow({ id: "window-1", title: "Biblioteca" });
  const replacement = new FakeApplication("window-1");
  coordinator.registerWindow("window-1", replacement);
  oldApplication.listeners.get("close")?.forEach(listener => listener());

  assert.equal(coordinator.getApplication("window-1"), replacement);
  assert.equal(workspace.getWindows().some(window => window.id === "window-1"), true);
});

test("failed application rendering rolls back the partial registration", async () => {
  const workspace = createWorkspaceManager();
  const coordinator = createWorkspaceWindowCoordinator({
    workspace,
    createApplication: async id => {
      const app = new FakeApplication(id);
      app.render = async () => { throw new Error("render failed"); };
      return app;
    }
  });
  await assert.rejects(coordinator.openWindow({ windowId: "window-1" }), /render failed/);
  assert.equal(coordinator.getApplication("window-1"), null);
  assert.equal(workspace.getWindows().some(window => window.id === "window-1"), false);
});


test("closing a window waits for its in-flight application creation", async () => {
  const workspace = createWorkspaceManager();
  workspace.createTab({ title: "Biblioteca" });
  let releaseRender;
  const renderGate = new Promise(resolve => { releaseRender = resolve; });
  const coordinator = createWorkspaceWindowCoordinator({
    workspace,
    createApplication: async id => {
      const app = new FakeApplication(id);
      app.render = () => renderGate;
      return app;
    }
  });

  const opening = coordinator.openWindow({ windowId: "window-1" });
  await Promise.resolve();
  const closing = coordinator.closeWindow("window-1", { discardTabs: true });
  releaseRender();
  await opening;
  assert.equal(await closing, true);
  assert.equal(coordinator.getApplication("window-1"), null);
  assert.equal(workspace.getWindows().length, 0);
});


test("tab transfer waits for a pending target render before refreshing that window", async () => {
  const workspace = createWorkspaceManager();
  const movingTab = workspace.createTab({ title: "A" });
  const target = workspace.createWindow({ title: "Destino" });
  workspace.createTab({ windowId: target.id, title: "B" });
  let releaseRender;
  const renderGate = new Promise(resolve => { releaseRender = resolve; });
  let targetRenderCount = 0;
  let overlappingRender = false;
  const coordinator = createWorkspaceWindowCoordinator({
    workspace,
    createApplication: async id => {
      const app = new FakeApplication(id);
      if (id === target.id) {
        app.render = async () => {
          targetRenderCount += 1;
          if (targetRenderCount === 1) return renderGate;
          if (targetRenderCount > 1 && targetRenderCount === 2 && !released) overlappingRender = true;
          return app;
        };
      }
      return app;
    }
  });
  let released = false;
  await coordinator.openWindow({ windowId: "window-1" });
  const targetOpening = coordinator.openWindow({ windowId: target.id });
  await Promise.resolve();
  const moving = coordinator.moveTab(movingTab.id, target.id);
  released = true;
  releaseRender();
  await targetOpening;
  assert.equal(await moving, true);
  assert.equal(targetRenderCount, 2);
  assert.equal(overlappingRender, false);
});


test("waits for external window cleanup before reopening the same logical window", async () => {
  const workspace = createWorkspaceManager();
  workspace.createTab({ title: "Main" });
  const secondary = workspace.createWindow({ title: "Destacada" });
  const tab = workspace.createTab({ windowId: secondary.id, title: "A" });
  let releaseRender;
  const renderGate = new Promise(resolve => { releaseRender = resolve; });
  const coordinator = createWorkspaceWindowCoordinator({
    workspace,
    ensureWindowTab: windowId => {
      if (!workspace.getTabs(windowId).length) workspace.createTab({ windowId, title: "Biblioteca" });
    },
    createApplication: async id => {
      const app = new FakeApplication(id);
      if (id === "window-1") {
        let renderCount = 0;
        app.render = () => ++renderCount === 1 ? app : renderGate;
      }
      return app;
    }
  });
  const mainApp = await coordinator.openWindow({ windowId: "window-1" });
  const secondaryApp = await coordinator.openWindow({ windowId: secondary.id });
  const closeEvent = secondaryApp.close();
  await Promise.resolve();
  const reopening = coordinator.openWindow({ windowId: secondary.id });
  releaseRender();
  await closeEvent;
  const replacement = await reopening;
  assert.notEqual(replacement, secondaryApp);
  assert.equal(workspace.getTab(tab.id).windowId, "window-1");
  assert.equal(workspace.getTabs(secondary.id).length, 1);
  assert.equal(coordinator.getApplication("window-1"), mainApp);
  assert.equal(coordinator.getApplication(secondary.id), replacement);
});


test("waits for an external close to finish before recreating the same logical window", async () => {
  const workspace = createWorkspaceManager();
  const sourceTab = workspace.createTab({ title: "Origem" });
  const fallback = workspace.createWindow({ title: "Destino" });
  workspace.createTab({ windowId: fallback.id, title: "Destino" });
  let creates = 0;
  let releaseRender;
  const renderGate = new Promise(resolve => { releaseRender = resolve; });
  const coordinator = createWorkspaceWindowCoordinator({
    workspace,
    createApplication: async id => {
      creates += 1;
      return new FakeApplication(id);
    }
  });
  const source = await coordinator.openWindow({ windowId: "window-1" });
  const target = await coordinator.openWindow({ windowId: fallback.id });
  target.render = () => renderGate;
  await source.close();
  const reopening = coordinator.openWindow({ windowId: "window-1" });
  releaseRender();
  const replacement = await reopening;
  assert.notEqual(replacement, source);
  assert.equal(coordinator.getApplication("window-1"), replacement);
  assert.equal(workspace.getWindows().some(window => window.id === "window-1"), true);
  assert.equal(workspace.getTab(sourceTab.id).windowId, fallback.id);
  assert.ok(target.renderCount > 0);
  assert.equal(creates, 3);
});

test("waits for the ApplicationV2 close promise as well as workspace cleanup", async () => {
  const { workspace, coordinator } = setup();
  workspace.createTab({ title: "A" });
  const application = await coordinator.openWindow({ windowId: "window-1" });
  let releaseClose;
  const closeGate = new Promise(resolve => { releaseClose = resolve; });
  application._nexusClosePromise = closeGate;
  await application.close();
  let settled = false;
  const waiting = coordinator.waitForWindowClose("window-1").then(() => { settled = true; });
  await Promise.resolve();
  assert.equal(settled, false, "The replacement must not race the host ApplicationV2 teardown.");
  releaseClose();
  await waiting;
  assert.equal(settled, true);
  const replacement = await coordinator.openWindow({ windowId: "window-1" });
  assert.notEqual(replacement, application);
});
