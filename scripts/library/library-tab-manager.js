const clone = value => {
  if (typeof globalThis.structuredClone === "function") {
    try { return globalThis.structuredClone(value); } catch {}
  }
  return JSON.parse(JSON.stringify(value ?? {}));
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

export function createLibraryTabManager(initialState = {}, { createId } = {}) {
  const makeId = createId ?? (() => "tab-" + Math.random().toString(36).slice(2, 10));
  let sequence = 0;
  const nextId = () => {
    sequence += 1;
    return String(makeId(sequence));
  };
  const makeTab = (state, title = "Biblioteca") => {
    const snapshot = clone(state);
    const location = normalizeLocation(snapshot);
    return {
      id: nextId(),
      title: String(title || "Biblioteca"),
      groupId: null,
      state: snapshot,
      history: [location],
      historyIndex: 0
    };
  };
  let tabs = [makeTab(initialState)];
  let activeTabId = tabs[0].id;

  const active = () => tabs.find(tab => tab.id === activeTabId) ?? tabs[0];
  const list = () => tabs.map(tab => ({
    id: tab.id,
    title: tab.title,
    groupId: tab.groupId ?? null,
    active: tab.id === activeTabId,
    historyIndex: tab.historyIndex,
    historyLength: tab.history.length
  }));

  return {
    getActive: active,
    getTabs: list,
    getActiveState: () => active()?.state ?? {},
    getTabState: id => tabs.find(tab => tab.id === id)?.state ?? null,
    setActiveState: state => { active().state = state; },
    activate(id) {
      if (!tabs.some(tab => tab.id === id)) return null;
      activeTabId = id;
      return active();
    },
    create(state = active().state, title = "Nova aba") {
      const tab = makeTab(state, title);
      tabs.push(tab);
      activeTabId = tab.id;
      return tab;
    },
    close(id = activeTabId) {
      const index = tabs.findIndex(tab => tab.id === id);
      if (index < 0) return active();
      const wasActive = tabs[index].id === activeTabId;
      tabs.splice(index, 1);
      if (!tabs.length) {
        const tab = makeTab(initialState, "Biblioteca");
        tabs.push(tab);
        activeTabId = tab.id;
      } else if (wasActive) {
        activeTabId = tabs[Math.max(0, index - 1)].id;
      }
      const remainingGroupId = tabs[index]?.groupId ?? null;
      if (remainingGroupId && tabs.filter(tab => tab.groupId === remainingGroupId).length < 2) {
        for (const tab of tabs) if (tab.groupId === remainingGroupId) tab.groupId = null;
      }
      return active();
    },
    groupTabs(tabId, targetTabId) {
      const source = tabs.find(tab => tab.id === tabId);
      const target = tabs.find(tab => tab.id === targetTabId);
      if (!source || !target || source.id === target.id) return null;
      const groupId = target.groupId || source.groupId || "tab-group-" + nextId();
      const previousGroupIds = new Set([source.groupId, target.groupId].filter(Boolean));
      for (const tab of tabs) if (previousGroupIds.has(tab.groupId) || tab.id === source.id || tab.id === target.id) tab.groupId = groupId;
      return groupId;
    },
    ungroupTab(tabId) {
      const tab = tabs.find(item => item.id === tabId);
      if (!tab) return false;
      const groupId = tab.groupId;
      tab.groupId = null;
      if (groupId && tabs.filter(item => item.groupId === groupId).length < 2) {
        for (const item of tabs) if (item.groupId === groupId) item.groupId = null;
      }
      return true;
    },
    move(tabId, targetIndex) {
      const index = tabs.findIndex(tab => tab.id === tabId);
      if (index < 0) return false;
      const [tab] = tabs.splice(index, 1);
      const destination = Math.max(0, Math.min(tabs.length, Math.trunc(Number(targetIndex) || 0)));
      tabs.splice(destination, 0, tab);
      return true;
    },
    renameActive(title) {
      active().title = String(title || "Biblioteca");
    },
    recordNavigation(location) {
      const tab = active();
      const next = normalizeLocation(location);
      const current = tab.history[tab.historyIndex];
      if (locationKey(current) === locationKey(next)) return false;
      tab.history = tab.history.slice(0, tab.historyIndex + 1);
      tab.history.push(next);
      if (tab.history.length > 100) tab.history.shift();
      tab.historyIndex = tab.history.length - 1;
      return true;
    },
    canBack: () => active().historyIndex > 0,
    canForward: () => active().historyIndex < active().history.length - 1,
    back() {
      const tab = active();
      if (tab.historyIndex <= 0) return null;
      tab.historyIndex -= 1;
      return clone(tab.history[tab.historyIndex]);
    },
    forward() {
      const tab = active();
      if (tab.historyIndex >= tab.history.length - 1) return null;
      tab.historyIndex += 1;
      return clone(tab.history[tab.historyIndex]);
    },
    clearFolderReferences(folderIds = []) {
      const removed = new Set([...folderIds].map(String));
      if (!removed.size) return;
      for (const tab of tabs) {
        if (removed.has(String(tab.state?.folder ?? ""))) {
          tab.state = { ...tab.state, folder: "", smartView: "all", collectionId: "" };
        }
        const history = [];
        let nextIndex = 0;
        for (let index = 0; index < tab.history.length; index += 1) {
          const entry = tab.history[index];
          const next = removed.has(String(entry.folder ?? ""))
            ? { smartView: "all", folder: "", collectionId: "" }
            : normalizeLocation(entry);
          if (!history.length || locationKey(history[history.length - 1]) !== locationKey(next)) history.push(next);
          if (index === tab.historyIndex) nextIndex = history.length - 1;
        }
        tab.history = history.length ? history : [normalizeLocation(tab.state)];
        tab.historyIndex = Math.min(nextIndex, tab.history.length - 1);
      }
    },
    resetHistory(location) {
      const tab = active();
      tab.history = [normalizeLocation(location)];
      tab.historyIndex = 0;
    }
  };
}
