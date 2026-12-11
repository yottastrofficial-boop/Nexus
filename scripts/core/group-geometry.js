import { buildGroupHierarchy } from "./group-hierarchy.js";

const finite = value => Number.isFinite(Number(value)) ? Number(value) : null;

/**
 * Measures an element in the Canvas' own coordinate space.
 * This uses the browser's laid-out rectangle rather than parsing inline CSS,
 * and compensates for a scaled Canvas viewport.
 */
export function getCanvasRelativeBounds(element, canvas) {
  if (!element || !canvas) return null;
  const elementRect = element.getBoundingClientRect?.();
  const canvasRect = canvas.getBoundingClientRect?.();
  const canvasWidth = finite(canvas.offsetWidth) ?? finite(canvas.clientWidth);
  const canvasHeight = finite(canvas.offsetHeight) ?? finite(canvas.clientHeight);
  const scaleX = canvasRect?.width > 0 && canvasWidth > 0 ? canvasRect.width / canvasWidth : 1;
  const scaleY = canvasRect?.height > 0 && canvasHeight > 0 ? canvasRect.height / canvasHeight : 1;
  const parseCss = value => {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
  };
  const style = element.style ?? {};
  const hasCanvasRect = Boolean(elementRect && canvasRect && canvasRect.width > 0 && canvasRect.height > 0);
  const x = hasCanvasRect
    ? (elementRect.left - canvasRect.left) / scaleX
    : finite(element.offsetLeft) ?? parseCss(style.left);
  const y = hasCanvasRect
    ? (elementRect.top - canvasRect.top) / scaleY
    : finite(element.offsetTop) ?? parseCss(style.top);
  const w = elementRect?.width > 0
    ? elementRect.width / scaleX
    : finite(element.offsetWidth) ?? parseCss(style.width);
  const h = elementRect?.height > 0
    ? elementRect.height / scaleY
    : finite(element.offsetHeight) ?? parseCss(style.height);
  return x === null || y === null || w === null || h === null || w < 0 || h < 0
    ? null
    : { x, y, w, h };
}

/** Returns the smallest rectangle containing all valid rectangles. */
export function unionGroupBounds(...rectangles) {
  const valid = rectangles.flat().filter(Boolean).map(rect => {
    const x = finite(rect.x), y = finite(rect.y), w = finite(rect.w), h = finite(rect.h);
    return x === null || y === null || w === null || h === null || w < 0 || h < 0
      ? null
      : { x, y, w, h };
  }).filter(Boolean);
  if (!valid.length) return null;
  const bounds = valid.reduce((current, rect) => {
    current.x = Math.min(current.x, rect.x);
    current.y = Math.min(current.y, rect.y);
    current.right = Math.max(current.right, rect.x + rect.w);
    current.bottom = Math.max(current.bottom, rect.y + rect.h);
    return current;
  }, {
    x: Infinity,
    y: Infinity,
    right: -Infinity,
    bottom: -Infinity
  });
  return { x: bounds.x, y: bounds.y, w: bounds.right - bounds.x, h: bounds.bottom - bounds.y };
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

  for (const group of ordered) {
    if (visibleOnly && tree.effectiveHiddenById?.get(String(group.id)) === true) continue;
    const rectangles = [];
    for (const id of tree.directComponents.get(String(group.id)) ?? []) {
      const component = componentById.get(String(id));
      const inheritedHidden = tree.componentHiddenByGroup?.get(String(id)) === true;
      if (!component || (visibleOnly && (component.hidden === true || inheritedHidden))) continue;
      const rect = component.bounds ?? component;
      rectangles.push(rect);
    }
    for (const childId of tree.children.get(String(group.id)) ?? []) {
      if (visibleOnly && tree.effectiveHiddenById?.get(String(childId)) === true) continue;
      const childBounds = boundsById.get(String(childId));
      if (childBounds) rectangles.push(childBounds);
    }
    const contentBounds = unionGroupBounds(rectangles);
    const bounds = resolveGroupBounds(group, contentBounds);
    if (bounds) boundsById.set(String(group.id), bounds);
  }
  return boundsById;
}

/**
 * Returns a group's content envelope without including that group's own
 * manual frame. Direct components and resolved child-group frames participate,
 * so nested manual frames are never lost when a parent is moved or resized.
 */
export function getGroupContentBounds(groupId, groups = [], components = [], hierarchy = null, { visibleOnly = false } = {}) {
  const tree = hierarchy ?? buildGroupHierarchy(groups, components);
  const id = String(groupId ?? "");
  if (!tree.groupById?.has(id)) return null;
  const componentById = new Map((components ?? []).map(component => [String(component.id), component]));
  const childBounds = getGroupBoundsMap(groups, components, tree, { visibleOnly });
  const rectangles = [];

  for (const componentId of tree.directComponents.get(id) ?? []) {
    const component = componentById.get(String(componentId));
    const inheritedHidden = tree.componentHiddenByGroup?.get(String(componentId)) === true;
    if (!component || (visibleOnly && (component.hidden === true || inheritedHidden))) continue;
    rectangles.push(component.bounds ?? component);
  }

  for (const childId of tree.children.get(id) ?? []) {
    if (visibleOnly && tree.effectiveHiddenById?.get(String(childId)) === true) continue;
    const bounds = childBounds.get(String(childId));
    if (bounds) rectangles.push(bounds);
  }

  return unionGroupBounds(rectangles);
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
  const limitWidth = Math.max(1, finite(limits?.width) ?? 1);
  const limitHeight = Math.max(1, finite(limits?.height) ?? 1);
  if (edge.includes("w")) {
    const fixedRight = start.x + start.w;
    box.x = Math.max(0, Math.min(box.x, fixedRight - minWidth));
    box.w = fixedRight - box.x;
  } else {
    box.x = start.x;
    box.w = Math.min(box.w, limitWidth - box.x);
  }
  if (edge.includes("n")) {
    const fixedBottom = start.y + start.h;
    box.y = Math.max(0, Math.min(box.y, fixedBottom - minHeight));
    box.h = fixedBottom - box.y;
  } else {
    box.y = start.y;
    box.h = Math.min(box.h, limitHeight - box.y);
  }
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

/** Translates the saved origin used by automatic group layouts. */
export function translateGroupLayoutOrigin(origin, deltaX, deltaY) {
  if (!origin || typeof origin !== "object") return null;
  return {
    ...origin,
    x: (finite(origin.x) ?? 0) + (finite(deltaX) ?? 0),
    y: (finite(origin.y) ?? 0) + (finite(deltaY) ?? 0)
  };
}

/** Translates all persisted geometry that belongs to a group. */
export function translateGroupGeometry(group = {}, deltaX, deltaY) {
  const next = { ...group };
  if (group.manualBounds) next.manualBounds = translateGroupBounds(group.manualBounds, deltaX, deltaY);
  if (group.layoutOrigin) next.layoutOrigin = translateGroupLayoutOrigin(group.layoutOrigin, deltaX, deltaY);
  return next;
}

/** Keeps a moved group frame inside the Canvas, including its manual expansion. */
export function clampGroupMoveDelta(deltaX, deltaY, bounds, limits) {
  const frame = normalizeGroupBounds(bounds, limits);
  if (!frame) return { x: 0, y: 0 };
  const width = Math.max(1, finite(limits?.width) ?? frame.x + frame.w);
  const height = Math.max(1, finite(limits?.height) ?? frame.y + frame.h);
  return {
    x: Math.max(-frame.x, Math.min(finite(deltaX) ?? 0, width - (frame.x + frame.w))),
    y: Math.max(-frame.y, Math.min(finite(deltaY) ?? 0, height - (frame.y + frame.h)))
  };
}

/** Chooses one translation for every member, preserving composition geometry. */
export function getGroupCopyOffset(bounds, limits, preferredOffset = 20) {
  const normalized = normalizeGroupBounds(bounds);
  if (!normalized) return { x: 0, y: 0 };
  const choose = (start, size, limit) => {
    const minimum = -start;
    const maximum = limit - (start + size);
    if (minimum > maximum) return 0;
    const preferred = Math.abs(finite(preferredOffset) ?? 20);
    if (preferred >= minimum && preferred <= maximum) return preferred;
    const reverse = -preferred;
    if (reverse >= minimum && reverse <= maximum) return reverse;
    return Math.max(minimum, Math.min(maximum, preferred));
  };
  return {
    x: choose(normalized.x, normalized.w, finite(limits?.width) ?? normalized.x + normalized.w),
    y: choose(normalized.y, normalized.h, finite(limits?.height) ?? normalized.y + normalized.h)
  };
}

/** Returns a composition's placement bounds, including manually expanded groups. */
export function getGroupCompositionBounds(groups = [], components = []) {
  const componentBounds = (components ?? []).map(component => {
    const rect = component.bounds ?? component;
    return {
      x: finite(rect.x) ?? 0,
      y: finite(rect.y) ?? 0,
      w: Math.max(0, finite(rect.w) ?? 0),
      h: Math.max(0, finite(rect.h) ?? 0)
    };
  });
  const manualFrames = (groups ?? []).map(group => group.manualBounds).filter(Boolean);
  return unionGroupBounds(componentBounds, manualFrames);
}
