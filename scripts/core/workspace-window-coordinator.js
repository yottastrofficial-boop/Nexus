/**
 * Coordinates generic Workspace windows with host Application instances.
 * The host adapter is responsible for rendering and detaching/reattaching.
 */
export function createWorkspaceWindowCoordinator({
  workspace,
  createApplication,
  mainWindowId = "window-1",
  ensureWindowTab = null,
  onWorkspaceChange = null
} = {}) {
  if (!workspace || typeof workspace.getWindows !== "function" ||
      typeof workspace.getTab !== "function" || typeof workspace.moveTab !== "function") {
    throw new TypeError("O coordenador exige um Workspace válido.");
  }
  if (typeof createApplication !== "function") {
    throw new TypeError("O coordenador exige uma fábrica de aplicações.");
  }

  const applications = new Map();
  const closing = new Set();
  const notify = async () => { await onWorkspaceChange?.(workspace.serializeSession?.()); };
  const getWindow = id => workspace.getWindows().find(window => window.id === String(id)) ?? null;
  const renderWindow = async id => {
    const app = applications.get(String(id));
    if (app && typeof app.render === "function") await app.render({ force: true });
    return app ?? null;
  };

  const handleExternalClose = async windowId => {
    if (closing.has(windowId)) return;
    const window = getWindow(windowId);
    if (!window) return;
    const fallback = workspace.getWindows().find(item => item.id !== windowId)?.id ?? "";
    if (fallback) {
      for (const tabId of [...window.tabIds]) workspace.moveTab(tabId, fallback);
      await api.ensureWindowApplications();
      await renderWindow(fallback);
    } else {
      // Keep the last logical window and its tabs alive so reopening the host
      // application can reconnect to the same in-memory workspace.
      applications.delete(windowId);
      await notify();
      return;
    }
    workspace.closeWindow(windowId, { discardTabs: true });
    applications.delete(windowId);
    await notify();
  };

  const api = {
    getApplication: id => applications.get(String(id)) ?? null,
    getApplications: () => [...applications.entries()].map(([windowId, application]) => ({ windowId, application })),
    registerWindow(windowId, application) {
      const id = String(windowId ?? "").trim();
      if (!id || !getWindow(id) || !application) throw new Error("A janela ou a aplicação não é válida.");
      if (applications.get(id) === application) return application;
      applications.set(id, application);
      application.addEventListener?.("close", () => { void handleExternalClose(id); }, { once: true });
      return application;
    },
    async openWindow({ windowId = "", title = "NEXUS", detach = false } = {}) {
      let id = String(windowId ?? "").trim();
      if (!id) id = workspace.createWindow({ title }).id;
      else if (!getWindow(id)) workspace.createWindow({ id, title });
      if (applications.has(id)) {
        const existing = applications.get(id);
        if (detach && typeof existing.detachWindow === "function") await existing.detachWindow();
        return existing;
      }
      let application;
      try { application = await createApplication(id); }
      catch (error) {
        const current = getWindow(id);
        if (current && !current.tabIds.length) workspace.closeWindow(id, { discardTabs: true });
        throw error;
      }
      if (!application) throw new Error("A fábrica não criou a aplicação da janela.");
      api.registerWindow(id, application);
      try {
        await application.render?.({ force: true });
        if (detach) {
          if (typeof application.detachWindow !== "function") throw new Error("A aplicação não oferece detachWindow().");
          await application.detachWindow();
        }
      } catch (error) {
        closing.add(id);
        try { await application.close?.(); } catch {}
        closing.delete(id);
        applications.delete(id);
        const current = getWindow(id);
        if (current && !current.tabIds.length) workspace.closeWindow(id, { discardTabs: true });
        throw error;
      }
      await notify();
      return application;
    },
    async ensureWindowApplications() {
      const opened = [];
      for (const window of workspace.getWindows()) {
        if (!applications.has(window.id) && window.tabIds.length) {
          opened.push(await api.openWindow({ windowId: window.id, title: window.title }));
        }
      }
      return opened;
    },
    async moveTab(tabId, targetWindowId, targetIndex) {
      const tab = workspace.getTab(tabId);
      if (!tab || !getWindow(targetWindowId)) return false;
      const sourceWindowId = tab.windowId;
      if (!workspace.moveTab(tabId, targetWindowId, targetIndex)) return false;
      const source = getWindow(sourceWindowId);
      if (source && !source.tabIds.length && sourceWindowId !== targetWindowId) {
        if (sourceWindowId === mainWindowId && typeof ensureWindowTab === "function") {
          await ensureWindowTab(sourceWindowId);
        } else if (sourceWindowId !== mainWindowId) {
          await api.closeWindow(sourceWindowId, { discardTabs: true });
        }
      }
      await api.ensureWindowApplications();
      workspace.activateWindow(targetWindowId);
      await Promise.all([renderWindow(sourceWindowId), renderWindow(targetWindowId)]);
      await notify();
      return true;
    },
    async detachTab(tabId, { title = "", detach = true } = {}) {
      const tab = workspace.getTab(tabId);
      if (!tab) return null;
      const sourceWindowId = tab.windowId;
      const result = workspace.detachTab(tabId, { title: title || tab.title });
      try {
        const application = await api.openWindow({ windowId: result.windowId, title: title || tab.title, detach });
        const source = getWindow(sourceWindowId);
        if (source && !source.tabIds.length) {
          if (sourceWindowId === mainWindowId && typeof ensureWindowTab === "function") {
            await ensureWindowTab(sourceWindowId);
          } else if (sourceWindowId !== mainWindowId) {
            await api.closeWindow(sourceWindowId, { discardTabs: true });
          }
        }
        workspace.activateWindow(result.windowId);
        await renderWindow(sourceWindowId);
        await notify();
        return { ...result, application };
      } catch (error) {
        workspace.moveTab(tabId, sourceWindowId);
        const failedWindow = getWindow(result.windowId);
        if (failedWindow) workspace.closeWindow(result.windowId, { discardTabs: true });
        await renderWindow(sourceWindowId);
        await notify();
        throw error;
      }
    },
    async attachWindow(windowId) {
      const application = applications.get(String(windowId));
      if (!application || typeof application.attachWindow !== "function") return false;
      await application.attachWindow();
      await notify();
      return true;
    },
    async mergeWindows(sourceWindowId, targetWindowId, { activateMoved = false } = {}) {
      const sourceId = String(sourceWindowId);
      const targetId = String(targetWindowId);
      if (!workspace.mergeWindows(sourceId, targetId, { activateMoved })) return false;
      const sourceApp = applications.get(sourceId);
      applications.delete(sourceId);
      if (sourceApp) {
        closing.add(sourceId);
        try { await sourceApp.close?.(); } finally { closing.delete(sourceId); }
      }
      await api.ensureWindowApplications();
      await renderWindow(targetId);
      await notify();
      return true;
    },
    async closeWindow(windowId, { moveTabsTo = mainWindowId, discardTabs = false } = {}) {
      const id = String(windowId);
      const window = getWindow(id);
      if (!window) return false;
      if (window.tabIds.length && moveTabsTo && moveTabsTo !== id && getWindow(moveTabsTo)) {
        for (const tabId of [...window.tabIds]) workspace.moveTab(tabId, moveTabsTo);
        await api.ensureWindowApplications();
        await renderWindow(moveTabsTo);
      } else if (window.tabIds.length && discardTabs !== true) {
        return false;
      }
      const application = applications.get(id);
      applications.delete(id);
      if (application) {
        closing.add(id);
        try { await application.close?.(); } finally { closing.delete(id); }
      }
      const closed = workspace.closeWindow(id, { discardTabs: true });
      await notify();
      return closed;
    }
  };
  return api;
}
