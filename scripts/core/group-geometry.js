import { buildGroupHierarchy } from "./group-hierarchy.js";

const finitePixel = value => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.round(number) : 0;
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function getCanvasContentBounds(rectangles = []) {
  const rects = (rectangles ?? []).filter(rect => rect && typeof rect === "object")
    .map(rect => ({
      x: finitePixel(rect.x),
      y: finitePixel(rect.y),
      w: Math.max(0, finitePixel(rect.w)),
      h: Math.max(0, finitePixel(rect.h))
    }));
  if (!rects.length) return null;
  const x = Math.min(...rects.map(rect => rect.x));
  const y = Math.min(...rects.map(rect => rect.y));
  const right = Math.max(...rects.map(rect => rect.x + rect.w));
  const bottom = Math.max(...rects.map(rect => rect.y + rect.h));
  return { x, y, w: right - x, h: bottom - y };
}

export function normalizeGroupSurfaceInsets(value = {}) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const read = key => clamp(finitePixel(source[key]), 0, 1000);
  return { top: read("top"), right: read("right"), bottom: read("bottom"), left: read("left") };
}

export function getGroupSurfaceBounds(group = {}, rectangles = [], layout = {}) {
  const content = getCanvasContentBounds(rectangles);
  if (!content) return null;
  const insets = normalizeGroupSurfaceInsets(group?.surfaceInsets);
  const requested = {
    x: content.x - insets.left,
    y: content.y - insets.top,
    w: content.w + insets.left + insets.right,
    h: content.h + insets.top + insets.bottom
  };
  return constrainGroupSurfaceBounds(content, requested, layout);
}

export function getGroupSurfaceInsets(contentBounds, surfaceBounds) {
  if (!contentBounds || !surfaceBounds) return { top: 0, right: 0, bottom: 0, left: 0 };
  return {
    top: Math.max(0, finitePixel(contentBounds.y - surfaceBounds.y)),
    right: Math.max(0, finitePixel(surfaceBounds.x + surfaceBounds.w - contentBounds.x - contentBounds.w)),
    bottom: Math.max(0, finitePixel(surfaceBounds.y + surfaceBounds.h - contentBounds.y - contentBounds.h)),
    left: Math.max(0, finitePixel(contentBounds.x - surfaceBounds.x))
  };
}

/**
 * Keep the surface around its content and inside the logical Canvas.
 * Group resizing changes only the surface; component rectangles are untouched.
 */
export function constrainGroupSurfaceBounds(contentBounds, requestedBounds, layout = {}) {
  if (!contentBounds || !requestedBounds) return null;
  const width = Math.max(1, finitePixel(layout.width) || 800);
  const height = Math.max(1, finitePixel(layout.height) || 800);
  const contentRight = contentBounds.x + contentBounds.w;
  const contentBottom = contentBounds.y + contentBounds.h;
  const left = clamp(Math.min(finitePixel(requestedBounds.x), contentBounds.x), 0, contentBounds.x);
  const top = clamp(Math.min(finitePixel(requestedBounds.y), contentBounds.y), 0, contentBounds.y);
  const right = clamp(Math.max(finitePixel(requestedBounds.x + requestedBounds.w), contentRight), contentRight, width);
  const bottom = clamp(Math.max(finitePixel(requestedBounds.y + requestedBounds.h), contentBottom), contentBottom, height);
  return { x: left, y: top, w: Math.max(contentBounds.w, right - left), h: Math.max(contentBounds.h, bottom - top) };
}

export function setGroupSurfaceBounds(group, contentBounds, surfaceBounds) {
  if (!group || !contentBounds || !surfaceBounds) return null;
  const insets = getGroupSurfaceInsets(contentBounds, surfaceBounds);
  if (Object.values(insets).some(value => value > 0)) group.surfaceInsets = insets;
  else delete group.surfaceInsets;
  Object.assign(group, surfaceBounds);
  return insets;
}

/** Clear expanded surfaces when member geometry changes, including ancestors. */
export function clearGroupSurfaceInsetsForComponents(groups = [], components = [], componentIds = []) {
  const hierarchy = buildGroupHierarchy(groups, components);
  const changed = new Set();
  for (const componentId of componentIds ?? []) {
    let cursor = hierarchy.componentOwner.get(String(componentId)) ?? "";
    const visited = new Set();
    while (cursor && !visited.has(cursor)) {
      visited.add(cursor);
      const group = hierarchy.groupById.get(cursor);
      if (group?.surfaceInsets) {
        delete group.surfaceInsets;
        changed.add(cursor);
      }
      cursor = hierarchy.parentById.get(cursor) ?? "";
    }
  }
  return [...changed];
}

/** A moved child group keeps its own expansion; only its ancestors auto-fit again. */
export function clearAncestorGroupSurfaceInsets(groups = [], groupId) {
  const hierarchy = buildGroupHierarchy(groups, []);
  const changed = [];
  let cursor = hierarchy.parentById.get(String(groupId ?? "")) ?? "";
  const visited = new Set();
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const group = hierarchy.groupById.get(cursor);
    if (group?.surfaceInsets) {
      delete group.surfaceInsets;
      changed.push(cursor);
    }
    cursor = hierarchy.parentById.get(cursor) ?? "";
  }
  return changed;
}

/** A group-level organization change invalidates that group and its ancestors. */
export function clearGroupAndAncestorSurfaceInsets(groups = [], groupId) {
  const group = (groups ?? []).find(item => String(item?.id) === String(groupId ?? ""));
  if (!group) return [];
  const changed = [];
  if (group.surfaceInsets) {
    delete group.surfaceInsets;
    changed.push(String(group.id));
  }
  changed.push(...clearAncestorGroupSurfaceInsets(groups, groupId));
  return changed;
}


export function getGroupLayoutOrigin(rectangles = [], group = {}) {
  const bounds = getCanvasContentBounds(rectangles);
  if (!bounds) return null;
  const padding = clamp(finitePixel(group.padding), 0, 1000);
  const header = group.showHeader === true ? 28 : 0;
  return { x: bounds.x - padding, y: bounds.y - padding - header };
}
