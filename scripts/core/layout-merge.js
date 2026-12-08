const cloneValue = value => value === undefined ? undefined : structuredClone(value);
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const sameValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const mergeIdentifiedArray = (base, desired, latest, path) => {
  const byId = values => new Map(values.filter(item => item && typeof item.id === "string").map(item => [item.id, item]));
  const baseMap = byId(base), desiredMap = byId(desired), latestMap = byId(latest);
  const mergedById = new Map();
  const ids = [...new Set([...latest.map(item => item?.id), ...desired.map(item => item?.id), ...base.map(item => item?.id)].filter(id => typeof id === "string"))];
  for (const id of ids) {
    const b = baseMap.get(id), d = desiredMap.get(id), l = latestMap.get(id);
    if (b && !d) {
      if (l && !sameValue(l, b)) mergedById.set(id, cloneValue(l));
      continue;
    }
    if (!b && d) {
      mergedById.set(id, cloneValue(d));
      continue;
    }
    if (b && d && !l) {
      if (!sameValue(d, b)) mergedById.set(id, cloneValue(d));
      continue;
    }
    if (d && l) mergedById.set(id, mergeNode(b, d, l, path));
    else if (l) mergedById.set(id, cloneValue(l));
    else if (d) mergedById.set(id, cloneValue(d));
  }

  // Merge order independently from item content. A submitted reorder wins over
  // an older concurrent snapshot, while IDs added by the other writer survive.
  const order = values => values.map(item => item?.id).filter(id => typeof id === "string");
  const baseOrder = order(base);
  const desiredOrder = order(desired);
  const latestOrder = order(latest);
  const desiredBaseOrder = desiredOrder.filter(id => baseMap.has(id));
  const latestBaseOrder = latestOrder.filter(id => baseMap.has(id));
  const expectedDesiredBaseOrder = baseOrder.filter(id => desiredMap.has(id));
  const expectedLatestBaseOrder = baseOrder.filter(id => latestMap.has(id));
  const desiredReordered = !sameValue(desiredBaseOrder, expectedDesiredBaseOrder);
  const latestReordered = !sameValue(latestBaseOrder, expectedLatestBaseOrder);
  const preferredOrder = desiredReordered ? desiredOrder : latestOrder;
  const secondaryOrder = desiredReordered ? latestOrder : desiredOrder;
  const orderedIds = [...preferredOrder, ...secondaryOrder, ...baseOrder];
  const seen = new Set();
  return orderedIds
    .filter(id => mergedById.has(id) && !seen.has(id) && seen.add(id))
    .map(id => mergedById.get(id));
};

const mergeNode = (base, desired, latest, path = "") => {
  if (sameValue(desired, base)) return cloneValue(latest);
  if (sameValue(latest, base)) return cloneValue(desired);

  if (Array.isArray(base) && Array.isArray(desired) && Array.isArray(latest)) {
    const key = path.split(".").at(-1);
    if (["components", "groups", "links"].includes(key)) {
      return mergeIdentifiedArray(base, desired, latest, path);
    }
    return cloneValue(desired);
  }

  if (isRecord(base) && isRecord(desired) && isRecord(latest)) {
    const result = {};
    const keys = new Set([...Object.keys(base), ...Object.keys(desired), ...Object.keys(latest)]);
    for (const key of keys) {
      const b = Object.hasOwn(base, key), d = Object.hasOwn(desired, key), l = Object.hasOwn(latest, key);
      if (!d) {
        if (!b && l) result[key] = cloneValue(latest[key]);
        else if (b && l && !sameValue(latest[key], base[key])) result[key] = cloneValue(latest[key]);
      } else if (!b) {
        result[key] = cloneValue(desired[key]);
      } else if (!l) {
        if (!sameValue(desired[key], base[key])) result[key] = cloneValue(desired[key]);
      } else {
        result[key] = mergeNode(base[key], desired[key], latest[key], path ? `${path}.${key}` : key);
      }
    }
    return result;
  }

  return cloneValue(desired);
};

/**
 * Three-way merge for concurrently edited layout snapshots.
 * Changes on separate component IDs/properties are preserved; same-field
 * conflicts use the most recent submitted edit.
 */
export function mergeLayoutSnapshots(base, desired, latest) {
  return mergeNode(base, desired, latest);
}
