/**
 * Computes which flat-rendered hierarchy rows remain visible for a layer search.
 * Ancestor groups are retained when any descendant matches.
 */
export function filterLayerEntries(entries = [], query = "") {
  const normalized = String(query ?? "").trim().toLocaleLowerCase();
  const visibleIds = new Set();
  const matchingIds = new Set();
  const ancestors = [];
  const rows = Array.isArray(entries) ? entries : [];

  if (!normalized) {
    for (const entry of rows) if (entry?.id != null) visibleIds.add(String(entry.id));
    return { visibleIds, matchingIds: new Set(visibleIds), matchingCount: rows.length, totalCount: rows.length };
  }

  for (const entry of rows) {
    const depth = Math.max(0, Number(entry?.depth) || 0);
    ancestors.length = Math.min(ancestors.length, depth);
    const id = String(entry?.id ?? "");
    const label = String(entry?.label ?? "").toLocaleLowerCase();
    if (id && label.includes(normalized)) {
      for (const ancestorId of ancestors) if (ancestorId) visibleIds.add(ancestorId);
      visibleIds.add(id);
      matchingIds.add(id);
    }
    if (entry?.kind === "group" && id) ancestors[depth] = id;
    else ancestors.length = Math.min(ancestors.length, depth);
  }

  return { visibleIds, matchingIds, matchingCount: matchingIds.size, totalCount: rows.length };
}
