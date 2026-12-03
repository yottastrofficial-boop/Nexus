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
  const opening = new Map();
  const closing = new Set();
  const closePromises = new Map();
  const notify = async () => { await onWorkspaceChange?.(workspace.serializeSession?.()); };
  const getWindow = id => workspace.getWindows().find(window => window.id === String(id)) ?? null;
  const renderWindow = async id => {
    const key = String(id);
    const pending = opening.get(key);
    if (pending) await pending;
    const app = applications.get(key);
    if (app && typeof app.render === "function") await app.render({ force: true });
    return app ?? null;
  };

  const handleExternalClose = async (windowId, closedApplication) => {
    // A delayed close event from an obsolete ApplicationV2 must never remove
    // or relocate the tabs owned by a newer application for the same window.
    if (closedApplication && applications.get(windowId) !== closedApplication) return;
    if (closing.has(windowId)) return;
    closing.add(windowId);
    try {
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
        if (!closedApplication || applications.get(windowId) === closedApplication) applications.delete(windowId);
        await notify();
        return;
      }
      workspace.closeWindow(windowId, { discardTabs: true });
      if (!closedApplication || applications.get(windowId) === closedApplication) applications.delete(windowId);
      await notify();
    } finally {
      closing.delete(windowId);
    }
  };

  const api = {
    getApplication: id => applications.get(String(id)) ?? null,
    getApplications: () => [...applications.entries()].map(([windowId, application]) => ({ windowId, application })),
    registerWindow(windowId, application) {
      const id = String(windowId ?? "").trim();
      if (!id || !getWindow(id) || !application) throw new Error("A janela ou a aplicação não é válida.");
      const current = applications.get(id);
      if (current === application) return application;
      if (current && current !== application) {
        throw new Error("Já existe uma aplicação ativa para esta janela do Workspace.");
      }
      applications.set(id, application);
      application.addEventListener?.("close", () => {
        if (closePromises.has(id)) return;
        const externalCleanup = handleExternalClose(id, application);
        const applicationClose = application?._nexusClosePromise;
        const pending = Promise.all([externalCleanup, applicationClose].filter(Boolean)).then(() => undefined);
        closePromises.set(id, pending);
        const cleanup = () => { if (closePromises.get(id) === pending) closePromises.delete(id); };
        void pending.then(cleanup, cleanup);
      }, { once: true });
      return application;
    },
    async openWindow({ windowId = "", title = "NEXUS", detach = false } = {}) {
      let id = String(windowId ?? "").trim();
      if (!id) id = workspace.createWindow({ title }).id;
      const pendingClose = closePromises.get(id);
      if (pendingClose) await pendingClose;
      if (closing.has(id)) throw new Error("A janela está sendo encerrada; tente novamente.");
      if (!getWindow(id)) workspace.createWindow({ id, title });
      if (!getWindow(id)?.tabIds.length) ensureWindowTab?.(id);

      // Check the in-flight operation before the registry: the factory may
      // register its ApplicationV2 in the constructor before its first render ends.
      const pending = opening.get(id);
      if (pending) {
        const application = await pending;
        if (detach && typeof application?.detachWindow === "function") await application.detachWindow();
        return application;
      }
      const existing = applications.get(id);
      if (existing) {
        if (detach && typeof existing.detachWindow === "function") await existing.detachWindow();
        return existing;
      }
      // ApplicationV2 creation is asynchronous. Share one in-flight promise per
      // logical window so concurrent render hooks cannot create duplicate apps.

      const creation = (async () => {
        let application;
        try { application = await createApplication(id); }
        catch (error) {
          const current = getWindow(id);
          if (current && !current.tabIds.length) workspace.closeWindow(id, { discardTabs: true });
          throw error;
        }
        if (!application) throw new Error("A fábrica não criou a aplicação da janela.");
        try {
          api.registerWindow(id, application);
          await application.render?.({ force: true });
          if (detach) {
            if (typeof application.detachWindow !== "function") throw new Error("A aplicação não oferece detachWindow().");
            await application.detachWindow();
          }
          await notify();
          return application;
        } catch (error) {
          closing.add(id);
          try { await application.close?.(); } catch {}
          closing.delete(id);
          if (applications.get(id) === application) applications.delete(id);
          const current = getWindow(id);
          if (current && !current.tabIds.length) workspace.closeWindow(id, { discardTabs: true });
          throw error;
        }
      })();
      opening.set(id, creation);
      try { return await creation; }
      finally { if (opening.get(id) === creation) opening.delete(id); }
    },
    async ensureWindowApplications() {
      const opened = [];
      for (const window of workspace.getWindows()) {
        if (!window.tabIds.length && !closing.has(window.id)) ensureWindowTab?.(window.id);
        const current = getWindow(window.id);
        if (!current) continue;
        const registered = applications.get(current.id);
        const closedState = registered?.constructor?.RENDER_STATES?.CLOSED;
        if (registered && closedState !== undefined && registered.state === closedState) applications.delete(current.id);
        if (!applications.has(current.id) && current.tabIds.length) {
          opened.push(await api.openWindow({ windowId: current.id, title: current.title }));
        }
      }
      return opened;
    },
    async waitForWindowClose(windowId) {
      const id = String(windowId);
      const pending = closePromises.get(id);
      if (pending) await pending;
      return !closing.has(id);
    },
    async moveTab(tabId, targetWindowId, targetIndex) {
      const tab = workspace.getTab(tabId);
      if (!tab || !getWindow(targetWindowId)) return false;
      const sourceWindowId = tab.windowId;
      if (!workspace.moveTab(tabId, targetWindowId, targetIndex)) return false;
      const source = getWindow(sourceWindowId);
      if (source && !source.tabIds.length && sourceWindowId !== targetWindowId) {
        // Mover a última guia encerra a janela de origem; não ressuscita uma
        // Biblioteca vazia que pareça uma segunda instância.
        await api.closeWindow(sourceWindowId, { discardTabs: true });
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
          // Destacar a última guia transfere a Biblioteca para a nova janela;
          // a janela de origem é encerrada em vez de receber uma guia duplicada.
          await api.closeWindow(sourceWindowId, { discardTabs: true });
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
      const id = String(windowId);
      const pending = opening.get(id);
      if (pending) await pending;
      const application = applications.get(id);
      if (!application || typeof application.attachWindow !== "function") return false;
      await application.attachWindow();
      await notify();
      return true;
    },
    async mergeWindows(sourceWindowId, targetWindowId, { activateMoved = false } = {}) {
      const sourceId = String(sourceWindowId);
      const targetId = String(targetWindowId);
      for (const id of [sourceId, targetId]) {
        const pending = opening.get(id);
        if (pending) {
          try { await pending; } catch {}
        }
      }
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
      const pendingOpen = opening.get(id);
      if (pendingOpen) {
        try { await pendingOpen; } catch {}
      }
      const pendingClose = closePromises.get(id);
      if (pendingClose) {
        await pendingClose;
        return !getWindow(id);
      }
      const operation = (async () => {
        closing.add(id);
        try {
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
          if (application) await application.close?.();
          const closed = workspace.closeWindow(id, { discardTabs: true });
          await notify();
          return closed;
        } finally {
          closing.delete(id);
        }
      })();
      closePromises.set(id, operation);
      try { return await operation; }
      finally { if (closePromises.get(id) === operation) closePromises.delete(id); }
    }
  };
  return api;
}
