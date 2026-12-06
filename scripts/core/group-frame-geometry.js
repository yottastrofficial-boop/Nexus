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

  const left = Math.min(...rects.map(rect => Number(rect.x)));
  const top = Math.min(...rects.map(rect => Number(rect.y)));
  const right = Math.max(...rects.map(rect => Number(rect.x) + Number(rect.w)));
  const bottom = Math.max(...rects.map(rect => Number(rect.y) + Number(rect.h)));
  return { x: left, y: top, w: right - left, h: bottom - top };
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
