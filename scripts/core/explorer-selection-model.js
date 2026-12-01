/**
 * DOM-independent selection state for Explorer-style resource lists.
 * Keys are stable provider/resource references, not display indexes.
 */
export function createExplorerSelectionModel() {
  const selected = new Set();
  let anchorKey = "";

  const api = {
    get size() { return selected.size; },
    has(key) { return selected.has(String(key ?? "")); },
    getKeys() { return [...selected]; },
    getAnchor() { return anchorKey; },
    clear() {
      selected.clear();
      anchorKey = "";
      return 0;
    },
    add(key, { anchor = true } = {}) {
      const value = String(key ?? "");
      if (!value) return selected.size;
      selected.add(value);
      if (anchor) anchorKey = value;
      return selected.size;
    },
    delete(key) {
      const value = String(key ?? "");
      selected.delete(value);
      if (anchorKey === value) anchorKey = [...selected].at(-1) ?? "";
      return selected.size;
    },
    toggle(key) {
      const value = String(key ?? "");
      if (!value) return false;
      if (selected.has(value)) selected.delete(value);
      else selected.add(value);
      anchorKey = value;
      return selected.has(value);
    },
    select(keys, { additive = false, anchor = "" } = {}) {
      if (!additive) selected.clear();
      for (const key of Array.isArray(keys) ? keys : []) {
        const value = String(key ?? "");
        if (value) selected.add(value);
      }
      const requestedAnchor = String(anchor ?? "");
      anchorKey = selected.has(requestedAnchor) ? requestedAnchor : [...selected].at(-1) ?? "";
      return selected.size;
    },
    selectRange(visibleKeys, startKey, endKey) {
      const visible = (Array.isArray(visibleKeys) ? visibleKeys : []).map(String);
      const start = visible.indexOf(String(startKey ?? ""));
      const end = visible.indexOf(String(endKey ?? ""));
      if (start < 0 || end < 0) return selected.size;
      return api.select(visible.slice(Math.min(start, end), Math.max(start, end) + 1), { anchor: endKey });
    },
    selectAll(keys) {
      return api.select(keys, { anchor: (Array.isArray(keys) ? keys : []).at(-1) ?? "" });
    },
    retainVisible(visibleKeys) {
      const visible = new Set((Array.isArray(visibleKeys) ? visibleKeys : []).map(String));
      for (const key of [...selected]) if (!visible.has(key)) selected.delete(key);
      if (!selected.has(anchorKey)) anchorKey = [...selected].at(-1) ?? "";
      return api.getKeys();
    }
  };
  return Object.freeze(api);
}
