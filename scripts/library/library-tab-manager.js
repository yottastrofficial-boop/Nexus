import { createWorkspaceManager } from "../core/workspace-manager.js";

const clone = value => {
  if (typeof globalThis.structuredClone === "function") {
    try { return globalThis.structuredClone(value); } catch {}
  }
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value));
};

const normalizeLocation = location => ({
  smartView: String(location?.smartView ?? "all"),
  folder: String(location?.folder ?? ""),
  collectionId: String(location?.collectionId ?? "")
});

const locationKey = location => {
  const value = normalizeLocation(location);
  return value.smartView + "|" + value.folder + "|" + value.collectionId;
};

/**
 * Library-specific tab adapter over the generic Workspace Core.
 * The adapter retains Library navigation history while the Workspace owns
 * tab identity, state isolation, grouping, ordering and window ownership.
 */
export function createLibraryTabManager(initialState = {}, {
  createId,
  workspaceManager = null,
  windowId = "library-window",
  sharedHistories = null
} = {}) {
  let sequence = 0;
  const makeId = createId ?? (() => "library-tab-" + Math.random().toString(36).slice(2, 10));
  const workspace = workspaceManager ?? createWorkspaceManager({
    initialWindowId: windowId,
    initialWindowTitle: "Biblioteca",
    createId: () => String(makeId(++sequence))
  });
  if (!workspace.getWindows().some(window => window.id === windowId)) {
    workspace.createWindow({ id: windowId, title: "Biblioteca" });
  }
  const histories = sharedHistories ?? new Map();
  const ensureInitialTab = (state = initialState, title = "Biblioteca") => {
    const existing = workspace.getTabs(windowId);
    if (existing.length) {
      const current = workspace.getActiveTab(windowId);
      return current ?? workspace.activateTab(existing[0].id);
    }
    const initial = workspace.createTab({
      windowId,
      type: "library",
      title: String(title || "Biblioteca"),
      state: clone(state)
    });
    histories.set(initial.id, {
      entries: [{ location: normalizeLocation(state), state: clone(state) }],
      index: 0
    });
    return initial;
  };
  ensureInitialTab();
  for (const tab of workspace.getTabs()) {
    if (!histories.has(tab.id)) {
      const state = workspace.getTabState(tab.id) ?? {};
      histories.set(tab.id, {
        entries: [{ location: normalizeLocation(state), state: clone(state) }],
        index: 0
      });
    }
  }

  const active = () => workspace.getActiveTab(windowId);
  const historyFor = id => histories.get(id) ?? { entries: [], index: 0 };
  const list = () => {
    const summaries = new Map(workspace.getTabs(windowId).map(tab => [tab.id, tab]));
    const orderedIds = workspace.getWindows().find(window => window.id === windowId)?.tabIds ?? [];
    return orderedIds.map(id => summaries.get(id)).filter(Boolean).map(tab => {
    const history = historyFor(tab.id);
    return {
      id: tab.id,
      title: tab.title,
      groupId: tab.groupId ?? null,
      active: tab.active,
      historyIndex: history.index,
      historyLength: history.entries.length
    };
    });
  };
  const getTab = id => workspace.getTab(id);

  return {
    getWorkspaceManager: () => workspace,
    ensureInitialTab,
    getActive: active,
    getTabs: list,
    getActiveState: () => workspace.getActiveState(windowId) ?? {},
    getTabState: id => workspace.getTabStateReference(id),
    getHistoryState: () => {
      const tab = active();
      if (!tab) return null;
      const entry = historyFor(tab.id).entries[historyFor(tab.id).index];
      return entry?.state ? clone(entry.state) : null;
    },
    setActiveState: state => workspace.setActiveState(state, windowId),
    activate(id) {
      const current = workspace.getTab(id);
      if (!current || current.windowId !== windowId) return null;
      return workspace.activateTab(id);
    },
    duplicate(id = active()?.id, title = "") {
      const source = workspace.getTab(id);
      if (!source || source.windowId !== windowId) return null;
      const duplicate = workspace.duplicateTab(id, { windowId, title: title || source.title });
      if (!duplicate) return null;
      histories.set(duplicate.id, clone(historyFor(id)));
      return workspace.getTab(duplicate.id);
    },
    create(state = workspace.getActiveState(windowId) ?? {}, title = "Nova aba") {
      const tab = workspace.createTab({
        windowId,
        type: "library",
        state: clone(state),
        title
      });
      histories.set(tab.id, { entries: [{ location: normalizeLocation(state), state: clone(state) }], index: 0 });
      return tab;
    },
    close(id = active()?.id) {
      if (!id) return active();
      const tab = workspace.getTab(id);
      if (!tab || tab.windowId !== windowId) return active();
      histories.delete(id);
      workspace.closeTab(id);
      // A janela sem abas é encerrada pela ApplicationV2 que consome o adapter.
      // Não criar uma guia substituta: isso mantém a intenção de fechar a Biblioteca.
      return active();
    },
    groupTabs(tabId, targetTabId) {
      const source = getTab(tabId);
      const target = getTab(targetTabId);
      if (!source || !target || source.id === target.id ||
          source.windowId !== windowId || target.windowId !== windowId) return null;
      const groupId = target.groupId || source.groupId || "tab-group-" + String(makeId(++sequence));
      const previous = new Set([source.groupId, target.groupId].filter(Boolean));
      for (const tab of workspace.getTabs(windowId)) {
        if (previous.has(tab.groupId) || tab.id === source.id || tab.id === target.id) {
          workspace.setTabGroup(tab.id, groupId);
        }
      }
      return groupId;
    },
    ungroupTab(tabId) {
      const tab = getTab(tabId);
      if (!tab || tab.windowId !== windowId) return false;
      const groupId = tab.groupId;
      workspace.setTabGroup(tabId, null);
      if (groupId) {
        const remaining = workspace.getTabs(windowId).filter(item => item.groupId === groupId);
        if (remaining.length < 2) for (const item of remaining) workspace.setTabGroup(item.id, null);
      }
      return true;
    },
    setPinned(id, pinned) {
      const tab = workspace.getTab(id);
      if (!tab || tab.windowId !== windowId) return false;
      return workspace.setTabPinned(id, pinned);
    },
    move(tabId, targetIndex) {
      const tab = getTab(tabId);
      return tab?.windowId === windowId ? workspace.reorderTab(tabId, targetIndex) : false;
    },
    renameActive(title) {
      const tab = active();
      if (tab) workspace.renameTab(tab.id, title);
    },
    recordNavigation(location, state = {}) {
      const tab = active();
      if (!tab) return false;
      const history = historyFor(tab.id);
      if (!history.entries.length) {
        history.entries = [{ location: normalizeLocation(location), state: clone(state) }];
        history.index = 0;
        histories.set(tab.id, history);
        return true;
      }
      const next = normalizeLocation(location);
      if (locationKey(history.entries[history.index]?.location ?? history.entries[history.index]) === locationKey(next)) {
        history.entries[history.index] = { location: next, state: clone(state) };
        histories.set(tab.id, history);
        return false;
      }
      history.entries = history.entries.slice(0, history.index + 1);
      history.entries.push({ location: next, state: clone(state) });
      if (history.entries.length > 100) history.entries.shift();
      history.index = history.entries.length - 1;
      histories.set(tab.id, history);
      return true;
    },
    canBack: () => historyFor(active()?.id).index > 0,
    canForward: () => {
      const history = historyFor(active()?.id);
      return history.index < history.entries.length - 1;
    },
    back() {
      const tab = active();
      if (!tab) return null;
      const history = historyFor(tab.id);
      if (history.index <= 0) return null;
      history.index -= 1;
      histories.set(tab.id, history);
      return clone(history.entries[history.index]?.location ?? history.entries[history.index]);
    },
    forward() {
      const tab = active();
      if (!tab) return null;
      const history = historyFor(tab.id);
      if (history.index >= history.entries.length - 1) return null;
      history.index += 1;
      histories.set(tab.id, history);
      return clone(history.entries[history.index]?.location ?? history.entries[history.index]);
    },
    clearFolderReferences(folderIds = []) {
      const removed = new Set([...folderIds].map(String));
      if (!removed.size) return;
      for (const tab of workspace.getTabs()) {
        const current = workspace.getTab(tab.id);
        const currentState = current?.state ?? {};
        const nextCurrentState = {
          ...currentState,
          ...(removed.has(String(currentState.folder ?? "")) ? { folder: "", smartView: "all", collectionId: "" } : {}),
          ...(Array.isArray(currentState.collapsedFolderIds)
            ? { collapsedFolderIds: currentState.collapsedFolderIds.filter(id => !removed.has(String(id))) }
            : {})
        };
        workspace.setTabState(tab.id, nextCurrentState);
        const history = historyFor(tab.id);
        const nextEntries = [];
        let nextIndex = 0;
        for (let index = 0; index < history.entries.length; index += 1) {
          const rawEntry = history.entries[index];
          const location = rawEntry?.location ?? rawEntry;
          const state = rawEntry?.state && typeof rawEntry.state === "object" ? rawEntry.state : {};
          const folderRemoved = removed.has(String(location?.folder ?? ""));
          const nextLocation = folderRemoved
            ? { smartView: "all", folder: "", collectionId: "" }
            : normalizeLocation(location);
          const nextState = {
            ...state,
            ...(removed.has(String(state.folder ?? "")) ? { folder: "", smartView: "all", collectionId: "" } : {}),
            ...(Array.isArray(state.collapsedFolderIds)
              ? { collapsedFolderIds: state.collapsedFolderIds.filter(id => !removed.has(String(id))) }
              : {})
          };
          if (!nextEntries.length || locationKey(nextEntries[nextEntries.length - 1].location) !== locationKey(nextLocation)) {
            nextEntries.push({ location: nextLocation, state: clone(nextState) });
          } else {
            nextEntries[nextEntries.length - 1] = { location: nextLocation, state: clone(nextState) };
          }
          if (index === history.index) nextIndex = nextEntries.length - 1;
        }
        history.entries = nextEntries.length ? nextEntries : [{
          location: normalizeLocation(workspace.getTabState(tab.id)),
          state: clone(workspace.getTabState(tab.id))
        }];
        history.index = Math.min(nextIndex, history.entries.length - 1);
        histories.set(tab.id, history);
      }
    },
    serializeSession() {
      return {
        schemaVersion: 1,
        workspace: workspace.serializeSession(),
        histories: Object.fromEntries([...histories].map(([id, history]) => [id, {
          entries: clone(history.entries),
          index: history.index
        }]))
      };
    },
    restoreSession(snapshot) {
      if (!snapshot || snapshot.schemaVersion !== 1 || !snapshot.workspace ||
          !Array.isArray(snapshot.workspace.windows)) {
        throw new Error("A sessão da Biblioteca possui formato inválido ou incompatível.");
      }
      workspace.restoreSession(snapshot.workspace);
      // Empty detached windows are stale session records, not valid Library workspaces.
      for (const window of workspace.getWindows()) {
        if (window.id !== windowId && !window.tabIds.length) {
          workspace.closeWindow(window.id, { discardTabs: true });
        }
      }
      if (!workspace.getWindows().some(window => window.id === windowId)) {
        workspace.createWindow({ id: windowId, title: "Biblioteca" });
      }
      ensureInitialTab(initialState);
      workspace.activateWindow(windowId);
      histories.clear();
      const savedHistories = snapshot.histories && typeof snapshot.histories === "object" ? snapshot.histories : {};
      for (const tab of workspace.getTabs()) {
        const saved = savedHistories[tab.id];
        const entries = Array.isArray(saved?.entries) ? saved.entries.slice(-100).map(entry => ({
          location: normalizeLocation(entry?.location ?? entry),
          state: clone(entry?.state ?? workspace.getTabState(tab.id) ?? {})
        })) : [];
        histories.set(tab.id, entries.length ? {
          entries,
          index: Math.max(0, Math.min(entries.length - 1, Math.trunc(Number(saved?.index) || 0)))
        } : {
          entries: [{
            location: normalizeLocation(workspace.getTabState(tab.id)),
            state: clone(workspace.getTabState(tab.id) ?? {})
          }],
          index: 0
        });
      }
      return active();
    },
    resetHistory(location, state = {}) {
      const tab = active();
      if (!tab) return;
      histories.set(tab.id, { entries: [{ location: normalizeLocation(location), state: clone(state) }], index: 0 });
    }
  };
}
