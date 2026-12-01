import test from "node:test";
import assert from "node:assert/strict";
import { createWorkspaceManager } from "../scripts/core/workspace-manager.js";
import { createLibraryTabManager } from "../scripts/library/library-tab-manager.js";

test("Library adapters share one Workspace while keeping tab navigation scoped per window", () => {
  const workspace = createWorkspaceManager();
  const histories = new Map();
  const first = createLibraryTabManager({ query: "actors" }, {
    workspaceManager: workspace, windowId: "window-1", sharedHistories: histories
  });
  const secondWindow = workspace.createWindow({ title: "Segunda janela" });
  const second = createLibraryTabManager({ query: "items" }, {
    workspaceManager: workspace, windowId: secondWindow.id, sharedHistories: histories
  });
  const firstTab = first.getActive();
  const secondTab = second.getActive();
  assert.equal(first.getTabs().length, 1);
  assert.equal(second.getTabs().length, 1);
  assert.equal(first.activate(secondTab.id), null);
  assert.equal(first.close(secondTab.id).id, firstTab.id);
  assert.equal(first.getWorkspaceManager(), second.getWorkspaceManager());
  assert.equal(first.getWorkspaceManager().getTabs().length, 2);
  const snapshot = first.serializeSession();
  const replacement = createLibraryTabManager({}, {
    workspaceManager: workspace, windowId: "window-1", sharedHistories: histories
  });
  replacement.restoreSession(snapshot);
  assert.equal(replacement.getTabs().length, 1);
  assert.equal(second.getTabs().length, 1);
});

test("restaura uma guia padrão se a sessão não contiver a janela solicitada", () => {
  const sourceWorkspace = createWorkspaceManager();
  const source = createLibraryTabManager({ query: "salvo" }, {
    workspaceManager: sourceWorkspace, windowId: "window-1", sharedHistories: new Map()
  });
  const snapshot = source.serializeSession();

  const targetWorkspace = createWorkspaceManager();
  const target = createLibraryTabManager({ query: "fallback" }, {
    workspaceManager: targetWorkspace, windowId: "window-2", sharedHistories: new Map()
  });
  target.restoreSession(snapshot);
  assert.equal(target.getTabs().length, 1);
  assert.equal(target.getActiveState().query, "fallback");
  assert.ok(targetWorkspace.getWindows().some(window => window.id === "window-1"));
  assert.ok(targetWorkspace.getWindows().some(window => window.id === "window-2"));
});
