/**
 * Generic, DOM-free workspace model for independent tabs and windows.
 * Rendering, browser pop-outs and Foundry ApplicationV2 adapters belong outside
 * this module. A tab has exactly one owning window at a time.
 */
const cloneValue = value => {
  if (typeof globalThis.structuredClone === "function") {
    try { return globalThis.structuredClone(value); } catch {}
  }
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value));
};
const clean = value => String(value ?? "").trim();
const clampIndex = (value, length) => Math.max(0, Math.min(length, Math.trunc(Number(value) || 0)));

export function createWorkspaceManager({
  createId,
  initialWindowId = "window-1",
  initialWindowTitle = "NEXUS",
  maxWindows = 32,
  maxTabs = 200
} = {}) {
  let sequence = 0;
  const makeId = prefix => {
    let candidate = "";
    do {
      sequence += 1;
      candidate = clean(createId?.(prefix, sequence)) || prefix + "-" + sequence;
    } while (windows.some(window => window.id === candidate) || tabs.some(tab => tab.id === candidate));
    return candidate;
  };
  const windows = [];
  const tabs = [];
  let activeWindowId = "";

  const getWindow = id => windows.find(window => window.id === clean(id)) ?? null;
  const getTab = id => tabs.find(tab => tab.id === clean(id)) ?? null;
  const tabsForWindow = id => tabs.filter(tab => tab.windowId === clean(id));
  const activeTab = windowId => {
    const window = getWindow(windowId);
    return window ? getTab(window.activeTabId) ?? tabsForWindow(window.id)[0] ?? null : null;
  };
  const snapshotTab = tab => tab ? { ...tab, state: cloneValue(tab.state) } : null;
  const ensureActive = window => {
    const owned = tabsForWindow(window.id);
    if (!owned.some(tab => tab.id === window.activeTabId)) window.activeTabId = owned[0]?.id ?? null;
  };
  const createWindowRecord = ({ id, title, activate = true } = {}) => {
    if (windows.length >= maxWindows) throw new Error("O Workspace atingiu o limite de janelas.");
    const windowId = clean(id) || makeId("window");
    if (getWindow(windowId) || getTab(windowId)) throw new Error("Já existe uma janela com este identificador.");
    const window = { id: windowId, title: clean(title) || initialWindowTitle, tabIds: [], activeTabId: null };
    windows.push(window);
    if (activate || !activeWindowId) activeWindowId = window.id;
    return window;
  };

  createWindowRecord({ id: initialWindowId, title: initialWindowTitle });

  const api = {
    getActiveWindowId: () => activeWindowId,
    getWindows: () => windows.map(window => ({
      id: window.id,
      title: window.title,
      tabIds: [...window.tabIds],
      activeTabId: window.activeTabId
    })),
    getTabs: (windowId = "") => (windowId ? [getWindow(windowId)].filter(Boolean) : windows)
      .flatMap(window => window.tabIds.map(id => getTab(id)).filter(Boolean))
      .map(tab => ({
        id: tab.id, type: tab.type, title: tab.title, windowId: tab.windowId,
        pinned: tab.pinned, groupId: tab.groupId, active: getWindow(tab.windowId)?.activeTabId === tab.id
      })),
    getTab: id => snapshotTab(getTab(id)),
    getTabState: id => {
      const tab = getTab(id);
      return tab ? cloneValue(tab.state) : null;
    },
    // Compatibility escape hatch for the Library adapter historical mutable state API.
    // New modules should use getTabState(), which returns an isolated clone.
    getTabStateReference: id => getTab(id)?.state ?? null,
    getActiveTab: (windowId = activeWindowId) => snapshotTab(activeTab(windowId)),
    getActiveState: (windowId = activeWindowId) => {
      const tab = activeTab(windowId);
      return tab ? cloneValue(tab.state) : null;
    },
    createWindow(options = {}) {
      return { ...createWindowRecord(options), tabIds: [] };
    },
    activateWindow(id) {
      const window = getWindow(id);
      if (!window) return false;
      activeWindowId = window.id;
      return true;
    },
    createTab({ windowId = activeWindowId, type = "content", title = "Nova guia", state = {}, pinned = false, groupId = null, activate = true } = {}) {
      const window = getWindow(windowId);
      if (!window) throw new Error("A janela de destino não existe.");
      if (tabs.length >= maxTabs) throw new Error("O Workspace atingiu o limite de guias.");
      const id = makeId("tab");
      const tab = {
        id, type: clean(type) || "content", title: clean(title) || "Nova guia",
        state: cloneValue(state), windowId: window.id,
        pinned: pinned === true, groupId: clean(groupId) || null
      };
      tabs.push(tab);
      const insertion = tab.pinned
        ? window.tabIds.findIndex(tabId => !getTab(tabId)?.pinned)
        : -1;
      if (insertion >= 0) window.tabIds.splice(insertion, 0, id);
      else window.tabIds.push(id);
      if (activate) {
        window.activeTabId = id;
        activeWindowId = window.id;
      } else ensureActive(window);
      return snapshotTab(tab);
    },
    setTabState(id, state) {
      const tab = getTab(id);
      if (!tab) return false;
      tab.state = cloneValue(state);
      return true;
    },
    setActiveState(state, windowId = activeWindowId) {
      const tab = activeTab(windowId);
      if (!tab) return false;
      tab.state = cloneValue(state);
      return true;
    },
    activateTab(id) {
      const tab = getTab(id);
      if (!tab) return null;
      const window = getWindow(tab.windowId);
      window.activeTabId = tab.id;
      activeWindowId = window.id;
      return snapshotTab(tab);
    },
    renameTab(id, title) {
      const tab = getTab(id);
      if (!tab) return false;
      tab.title = clean(title) || "Nova guia";
      return true;
    },
    setTabGroup(id, groupId) {
      const tab = getTab(id);
      if (!tab) return false;
      tab.groupId = clean(groupId) || null;
      return true;
    },
    moveTab(id, targetWindowId, targetIndex) {
      const tab = getTab(id);
      const target = getWindow(targetWindowId);
      if (!tab || !target) return false;
      const source = getWindow(tab.windowId);
      const sourceIndex = source.tabIds.indexOf(tab.id);
      if (sourceIndex < 0) return false;
      source.tabIds.splice(sourceIndex, 1);
      const wasActive = source.activeTabId === tab.id;
      if (wasActive) source.activeTabId = source.tabIds[Math.max(0, sourceIndex - 1)] ?? source.tabIds[0] ?? null;
      tab.windowId = target.id;
      const pinnedCount = target.tabIds.filter(tabId => getTab(tabId)?.pinned).length;
      let index = targetIndex === undefined ? target.tabIds.length : clampIndex(targetIndex, target.tabIds.length);
      index = tab.pinned ? Math.min(index, pinnedCount) : Math.max(index, pinnedCount);
      target.tabIds.splice(index, 0, tab.id);
      if (source === target) {
        if (wasActive) target.activeTabId = tab.id;
      } else if (!target.activeTabId || wasActive) {
        target.activeTabId = tab.id;
      }
      activeWindowId = target.id;
      ensureActive(source);
      ensureActive(target);
      return true;
    },
    transferTab(id, targetWindowId, targetIndex) {
      return api.moveTab(id, targetWindowId, targetIndex);
    },
    detachTab(id, options = {}) {
      const tab = getTab(id);
      if (!tab) return null;
      const window = createWindowRecord({ title: options.title ?? tab.title, activate: true });
      if (!api.moveTab(id, window.id, 0)) {
        windows.splice(windows.indexOf(window), 1);
        return null;
      }
      return { windowId: window.id, tab: snapshotTab(tab) };
    },
    duplicateTab(id, { windowId, title } = {}) {
      const source = getTab(id);
      if (!source) return null;
      return api.createTab({
        windowId: windowId ?? source.windowId,
        type: source.type,
        title: title ?? source.title + " (cópia)",
        state: source.state,
        pinned: source.pinned,
        groupId: source.groupId
      });
    },
    setTabPinned(id, pinned) {
      const tab = getTab(id);
      const window = tab && getWindow(tab.windowId);
      if (!tab || !window) return false;
      const currentIndex = window.tabIds.indexOf(tab.id);
      if (currentIndex < 0) return false;
      window.tabIds.splice(currentIndex, 1);
      tab.pinned = pinned === true;
      if (tab.pinned && tab.groupId) {
        const groupId = tab.groupId;
        tab.groupId = null;
        const remaining = window.tabIds.map(getTab).filter(item => item?.groupId === groupId);
        if (remaining.length < 2) remaining.forEach(item => { item.groupId = null; });
      }
      const pinnedCount = window.tabIds.filter(tabId => getTab(tabId)?.pinned).length;
      const insertionIndex = tab.pinned ? pinnedCount : window.tabIds.length;
      window.tabIds.splice(insertionIndex, 0, tab.id);
      return true;
    },
    reorderTab(id, targetIndex) {
      const tab = getTab(id);
      if (!tab) return false;
      const window = getWindow(tab.windowId);
      const current = window.tabIds.indexOf(tab.id);
      if (current < 0) return false;
      window.tabIds.splice(current, 1);
      const pinnedCount = window.tabIds.filter(tabId => getTab(tabId)?.pinned).length;
      let index = clampIndex(targetIndex, window.tabIds.length);
      index = tab.pinned ? Math.min(index, pinnedCount) : Math.max(index, pinnedCount);
      window.tabIds.splice(index, 0, tab.id);
      return true;
    },
    closeTab(id) {
      const tab = getTab(id);
      if (!tab) return null;
      const window = getWindow(tab.windowId);
      const index = window.tabIds.indexOf(tab.id);
      window.tabIds.splice(index, 1);
      tabs.splice(tabs.indexOf(tab), 1);
      if (window.activeTabId === tab.id) window.activeTabId = window.tabIds[Math.max(0, index - 1)] ?? window.tabIds[0] ?? null;
      if (tab.groupId) {
        const remaining = tabs.filter(item => item.groupId === tab.groupId);
        if (remaining.length < 2) for (const item of remaining) item.groupId = null;
      }
      ensureActive(window);
      return { closed: true, windowId: window.id, activeTab: snapshotTab(activeTab(window.id)) };
    },
    mergeWindows(sourceWindowId, targetWindowId, { activateMoved = false } = {}) {
      const source = getWindow(sourceWindowId);
      const target = getWindow(targetWindowId);
      if (!source || !target || source.id === target.id) return false;
      const moving = [...source.tabIds];
      const sourceActive = source.activeTabId;
      const targetActive = target.activeTabId;
      for (const tabId of moving) api.moveTab(tabId, target.id);
      if (activateMoved && sourceActive && getTab(sourceActive)) target.activeTabId = sourceActive;
      else if (targetActive && getTab(targetActive)) target.activeTabId = targetActive;
      ensureActive(target);
      windows.splice(windows.indexOf(source), 1);
      if (activeWindowId === source.id) activeWindowId = target.id;
      return true;
    },
    closeWindow(id, { moveTabsTo = "", discardTabs = false } = {}) {
      const window = getWindow(id);
      if (!window) return false;
      if (window.tabIds.length && moveTabsTo) {
        const target = getWindow(moveTabsTo);
        if (!target || target.id === window.id) return false;
        for (const tabId of [...window.tabIds]) api.moveTab(tabId, target.id);
      } else if (window.tabIds.length && discardTabs !== true) {
        return false;
      } else if (window.tabIds.length) {
        for (const tabId of [...window.tabIds]) api.closeTab(tabId);
      }
      windows.splice(windows.indexOf(window), 1);
      if (activeWindowId === window.id) activeWindowId = windows[0]?.id ?? "";
      return true;
    },
    serializeSession() {
      return {
        schemaVersion: 1,
        activeWindowId,
        windows: windows.map(window => ({
          id: window.id, title: window.title, tabIds: [...window.tabIds], activeTabId: window.activeTabId
        })),
        tabs: tabs.map(tab => snapshotTab(tab))
      };
    },
    restoreSession(snapshot) {
      if (!snapshot || typeof snapshot !== "object" || snapshot.schemaVersion !== 1 ||
          !Array.isArray(snapshot.windows) || !Array.isArray(snapshot.tabs)) {
        throw new Error("A sessão do Workspace possui formato inválido ou incompatível.");
      }
      if (snapshot.windows.length > maxWindows || snapshot.tabs.length > maxTabs) {
        throw new Error("A sessão do Workspace excede os limites permitidos.");
      }

      // Validate the complete ownership graph before changing live state. A
      // damaged session must fail atomically instead of silently dropping tabs.
      const nextWindows = [];
      const nextTabs = [];
      const windowIds = new Set();
      const tabIds = new Set();
      const declaredOwners = new Map();
      for (const raw of snapshot.windows) {
        if (!raw || typeof raw !== "object" || Array.isArray(raw) || !Array.isArray(raw.tabIds)) {
          throw new Error("A sessão do Workspace contém uma janela inválida.");
        }
        const id = clean(raw.id);
        if (!id || windowIds.has(id)) {
          throw new Error("A sessão do Workspace contém identificadores de janela inválidos ou duplicados.");
        }
        windowIds.add(id);
        nextWindows.push({
          id,
          title: clean(raw.title) || initialWindowTitle,
          tabIds: [],
          activeTabId: null
        });
        for (const rawTabId of raw.tabIds) {
          const tabId = clean(rawTabId);
          if (!tabId || declaredOwners.has(tabId)) {
            throw new Error("A sessão do Workspace contém uma guia sem identidade única.");
          }
          declaredOwners.set(tabId, id);
        }
      }
      if (!nextWindows.length) {
        if (snapshot.tabs.length) throw new Error("A sessão contém guias sem uma janela proprietária.");
        nextWindows.push({ id: initialWindowId, title: initialWindowTitle, tabIds: [], activeTabId: null });
      }
      const nextWindowById = new Map(nextWindows.map(window => [window.id, window]));
      for (const raw of snapshot.tabs) {
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
          throw new Error("A sessão do Workspace contém uma guia inválida.");
        }
        const id = clean(raw.id);
        const ownerId = clean(raw.windowId);
        const window = nextWindowById.get(ownerId);
        if (!id || windowIds.has(id) || tabIds.has(id) || !window || declaredOwners.get(id) !== ownerId) {
          throw new Error("A sessão do Workspace contém uma guia com referência de propriedade inválida.");
        }
        tabIds.add(id);
        nextTabs.push({
          id,
          type: clean(raw.type) || "content",
          title: clean(raw.title) || "Nova guia",
          state: cloneValue(raw.state),
          windowId: window.id,
          pinned: raw.pinned === true,
          groupId: clean(raw.groupId) || null
        });
      }
      if (declaredOwners.size !== tabIds.size) {
        throw new Error("A sessão do Workspace contém referências para guias ausentes.");
      }

      for (const window of nextWindows) {
        const rawWindow = snapshot.windows.find(item => clean(item?.id) === window.id);
        const owned = new Set(nextTabs.filter(tab => tab.windowId === window.id).map(tab => tab.id));
        const ordered = rawWindow.tabIds.map(clean);
        if (ordered.some(id => !owned.has(id)) || ordered.length !== owned.size ||
            new Set(ordered).size !== ordered.length) {
          throw new Error("A sessão do Workspace contém uma ordem de guias inconsistente.");
        }
        window.tabIds = ordered;
        const desiredActive = clean(rawWindow.activeTabId);
        if (desiredActive && !owned.has(desiredActive)) {
          throw new Error("A sessão do Workspace aponta para uma guia ativa que não pertence à janela.");
        }
        window.activeTabId = desiredActive || window.tabIds[0] || null;
      }
      const desiredWindow = clean(snapshot.activeWindowId);
      if (desiredWindow && !nextWindowById.has(desiredWindow)) {
        throw new Error("A sessão do Workspace aponta para uma janela ativa inexistente.");
      }

      windows.splice(0, windows.length, ...nextWindows);
      tabs.splice(0, tabs.length, ...nextTabs);
      activeWindowId = desiredWindow || nextWindows[0].id;
      return api.serializeSession();
    }
  };
  return api;
}
