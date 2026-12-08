import { buildGroupHierarchy, getEffectiveGroupState } from "./group-hierarchy.js";

const finite = value => Number.isFinite(Number(value)) ? Number(value) : null;

/** Returns the smallest rectangle containing all valid rectangles. */
export function unionGroupBounds(...rectangles) {
  const stack = rectangles.slice();
  let x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity, count = 0;
  while (stack.length) {
    const rect = stack.pop();
    if (Array.isArray(rect)) {
      for (const nested of rect) stack.push(nested);
      continue;
    }
    if (!rect || typeof rect !== "object") continue;
    const left = finite(rect.x), top = finite(rect.y), width = finite(rect.w), height = finite(rect.h);
    if (left === null || top === null || width === null || height === null || width < 0 || height < 0) continue;
    x = Math.min(x, left);
    y = Math.min(y, top);
    right = Math.max(right, left + width);
    bottom = Math.max(bottom, top + height);
    count++;
  }
  return count ? { x, y, w: right - x, h: bottom - y } : null;
}

/** Validates a persisted group frame without changing its source object. */
export function normalizeGroupBounds(bounds, limits = null) {
  const normalized = unionGroupBounds(bounds);
  if (!normalized) return null;
  if (limits) {
    const width = Math.max(1, finite(limits.width) ?? 1);
    const height = Math.max(1, finite(limits.height) ?? 1);
    normalized.w = Math.max(1, Math.min(normalized.w, width));
    normalized.h = Math.max(1, Math.min(normalized.h, height));
    normalized.x = Math.max(0, Math.min(normalized.x, width - normalized.w));
    normalized.y = Math.max(0, Math.min(normalized.y, height - normalized.h));
  }
  return normalized;
}

/**
 * Group bounds are the union of visible content and an optional explicit frame.
 * Legacy x/y/w/h remain derived fields; manualBounds is the additive user frame.
 */
export function resolveGroupBounds(group = {}, contentBounds = null) {
  return unionGroupBounds(contentBounds, group.manualBounds);
}

/**
 * Calculates nested group frames from the leaves upward. Child group frames are
 * included so a parent always contains an expanded child surface, even when its
 * visible component bounds are smaller.
 */
export function getGroupBoundsMap(groups = [], components = [], hierarchy = null, { visibleOnly = false } = {}) {
  const tree = hierarchy ?? buildGroupHierarchy(groups, components);
  const componentById = new Map((components ?? []).map(component => [String(component.id), component]));
  const boundsById = new Map();
  const ordered = [...(groups ?? [])].sort((a, b) =>
    (tree.depthById.get(String(b.id)) ?? 0) - (tree.depthById.get(String(a.id)) ?? 0)
  );

  const stateCache = new Map();
  const groupState = id => {
    const key = String(id);
    if (!stateCache.has(key)) stateCache.set(key, getEffectiveGroupState(tree, key));
    return stateCache.get(key);
  };
  for (const group of ordered) {
    const groupId = String(group.id);
    if (visibleOnly && groupState(groupId).hidden) continue;
    const rectangles = [];
    for (const id of tree.directComponents.get(groupId) ?? []) {
      const component = componentById.get(String(id));
      if (!component) continue;
      const ownerId = tree.componentOwner.get(String(id)) ?? "";
      if (visibleOnly && (component.hidden || groupState(ownerId).hidden)) continue;
      rectangles.push(component.bounds ?? component);
    }
    for (const childId of tree.children.get(groupId) ?? []) {
      if (visibleOnly && groupState(childId).hidden) continue;
      const childBounds = boundsById.get(String(childId));
      if (childBounds) rectangles.push(childBounds);
    }
    if (visibleOnly && !rectangles.length) continue;
    const contentBounds = unionGroupBounds(rectangles);
    const bounds = resolveGroupBounds(group, contentBounds);
    if (bounds) boundsById.set(groupId, bounds);
  }
  return boundsById;
}

/** Resizes one group frame without changing any component geometry. */
export function resizeGroupBounds(startBounds, direction, deltaX, deltaY, limits, options = {}) {
  const start = normalizeGroupBounds(startBounds, limits);
  if (!start) return null;
  const edge = String(direction ?? "");
  const minWidth = Math.max(1, finite(options.minWidth) ?? 100);
  const minHeight = Math.max(1, finite(options.minHeight) ?? 70);
  let box = { ...start };

  if (edge.includes("e")) box.w = Math.max(minWidth, start.w + deltaX);
  if (edge.includes("s")) box.h = Math.max(minHeight, start.h + deltaY);
  if (edge.includes("w")) {
    box.w = Math.max(minWidth, start.w - deltaX);
    box.x = start.x + start.w - box.w;
  }
  if (edge.includes("n")) {
    box.h = Math.max(minHeight, start.h - deltaY);
    box.y = start.y + start.h - box.h;
  }

  const grid = Math.max(0, finite(options.grid) ?? 0);
  if (grid > 0) {
    if (edge.includes("w")) {
      const right = start.x + start.w;
      box.x = Math.round(box.x / grid) * grid;
      box.w = right - box.x;
    } else if (edge.includes("e")) {
      box.w = Math.round((box.x + box.w) / grid) * grid - box.x;
    }
    if (edge.includes("n")) {
      const bottom = start.y + start.h;
      box.y = Math.round(box.y / grid) * grid;
      box.h = bottom - box.y;
    } else if (edge.includes("s")) {
      box.h = Math.round((box.y + box.h) / grid) * grid - box.y;
    }
  }

  box.w = Math.max(minWidth, box.w);
  box.h = Math.max(minHeight, box.h);
  return normalizeGroupBounds(box, limits);
}

/** Translates a manual group frame by the same delta as its contents. */
export function translateGroupBounds(bounds, deltaX, deltaY) {
  const normalized = normalizeGroupBounds(bounds);
  if (!normalized) return null;
  return {
    ...normalized,
    x: normalized.x + (finite(deltaX) ?? 0),
    y: normalized.y + (finite(deltaY) ?? 0)
  };
}

/** Returns a composition's placement bounds, including manually expanded groups. */
export function getGroupCompositionBounds(groups = [], components = []) {
  const componentBounds = (components ?? []).map(component => component.bounds ?? component);
  const manualFrames = (groups ?? []).map(group => group.manualBounds).filter(Boolean);
  return unionGroupBounds(componentBounds, manualFrames);
}


/** Calculates an automatic layout origin from content, padding and optional header. */
export function getGroupLayoutOrigin(rectangles = [], group = {}) {
  const bounds = unionGroupBounds(rectangles);
  if (!bounds) return null;
  const padding = Math.max(0, finite(group.padding) ?? 0);
  const header = group.showHeader === true ? 28 : 0;
  return { x: bounds.x - padding, y: bounds.y - padding - header };
}

/** Clears frames on every group containing one of the changed components. */
export function clearGroupManualBoundsForComponents(groups = [], components = [], componentIds = []) {
  const hierarchy = buildGroupHierarchy(groups, components);
  const changedIds = new Set((componentIds ?? []).map(id => String(id)));
  const cleared = [];
  for (const group of groups ?? []) {
    const descendants = hierarchy.descendants.get(String(group.id)) ?? [];
    if (descendants.some(id => changedIds.has(String(id))) && group.manualBounds) {
      delete group.manualBounds;
      cleared.push(String(group.id));
    }
  }
  return cleared;
}

/** Clears only ancestor frames, keeping the selected group's own frame intact. */
export function clearAncestorGroupManualBounds(groups = [], groupId) {
  const hierarchy = buildGroupHierarchy(groups, []);
  const cleared = [];
  let cursor = hierarchy.parentById.get(String(groupId)) ?? "";
  const visited = new Set();
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const group = hierarchy.groupById.get(cursor);
    if (group?.manualBounds) {
      delete group.manualBounds;
      cleared.push(cursor);
    }
    cursor = hierarchy.parentById.get(cursor) ?? "";
  }
  return cleared;
}

/** Clears a selected group and all of its ancestors. */
export function clearGroupAndAncestorManualBounds(groups = [], groupId) {
  const hierarchy = buildGroupHierarchy(groups, []);
  const cleared = [];
  let cursor = String(groupId ?? "");
  const visited = new Set();
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const group = hierarchy.groupById.get(cursor);
    if (group?.manualBounds) {
      delete group.manualBounds;
      cleared.push(cursor);
    }
    cursor = hierarchy.parentById.get(cursor) ?? "";
  }
  return cleared;
}
