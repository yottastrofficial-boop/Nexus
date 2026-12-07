import { buildGroupHierarchy } from "./group-hierarchy.js";

/**
 * Resolve a group's frame without changing the member geometry.
 *
 * Legacy groups remain content-sized. A frame becomes independent only after
 * an explicit resize sets boundsMode to "manual" and persists x/y/w/h.
 */
export function resolveGroupFrameRect(group = {}, memberRects = []) {
  const manual = group.boundsMode === "manual";
  if (manual) {
    const x = Number(group.x), y = Number(group.y);
    const w = Number(group.w), h = Number(group.h);
    if ([x, y, w, h].every(Number.isFinite) && w > 0 && h > 0) {
      return { x, y, w, h };
    }
  }

  const rects = (memberRects ?? []).filter(rect =>
    rect && [rect.x, rect.y, rect.w, rect.h].every(value => Number.isFinite(Number(value)))
      && Number(rect.w) >= 0 && Number(rect.h) >= 0
  );
  if (!rects.length) return null;

  const bounds = rects.reduce((result, rect) => ({
    left: Math.min(result.left, Number(rect.x)),
    top: Math.min(result.top, Number(rect.y)),
    right: Math.max(result.right, Number(rect.x) + Number(rect.w)),
    bottom: Math.max(result.bottom, Number(rect.y) + Number(rect.h))
  }), { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
  return { x: bounds.left, y: bounds.top, w: bounds.right - bounds.left, h: bounds.bottom - bounds.top };
}

/** Mark and store an independently resized group frame. */
export function setManualGroupFrame(group, rect) {
  if (!group || !rect) return false;
  const values = [rect.x, rect.y, rect.w, rect.h].map(Number);
  if (!values.every(Number.isFinite) || values[2] <= 0 || values[3] <= 0) return false;
  group.boundsMode = "manual";
  [group.x, group.y, group.w, group.h] = values;
  return true;
}
/**
 * Resolve every visible group frame from the bottom of the hierarchy upward.
 * A parent includes a child's independent manual frame, not only its components.
 */
export function resolveGroupFrameMap(groups = [], componentRects = [], hierarchy = null) {
  const validGroups = Array.isArray(groups) ? groups : [];
  const validRects = Array.isArray(componentRects) ? componentRects : [];
  const tree = hierarchy ?? buildGroupHierarchy(
    validGroups,
    validRects.map(rect => ({ id: rect.id }))
  );
  const rectsById = new Map(
    validRects
      .filter(rect => rect?.id != null)
      .map(rect => [String(rect.id), rect])
  );
  const frames = new Map();
  const orderedGroups = [...validGroups].sort((a, b) =>
    (tree.depthById.get(String(b.id)) ?? 0) - (tree.depthById.get(String(a.id)) ?? 0)
  );

  for (const group of orderedGroups) {
    const id = String(group.id);
    const members = (tree.descendants.get(id) ?? [])
      .map(memberId => rectsById.get(String(memberId)))
      .filter(Boolean);
    if (!members.length) continue;

    const childFrames = (tree.children.get(id) ?? [])
      .map(childId => frames.get(String(childId)))
      .filter(Boolean);
    const frame = resolveGroupFrameRect(group, [...members, ...childFrames]);
    if (frame) frames.set(id, frame);
  }

  return frames;
}
