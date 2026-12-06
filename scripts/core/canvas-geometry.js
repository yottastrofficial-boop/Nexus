/**
 * Geometry helpers shared by Canvas alignment and regression tests.
 * These functions operate on plain rectangles and have no Foundry dependencies.
 */
export function roundCanvasRect(rect = {}) {
  return {
    x: Math.round(Number(rect.x) || 0),
    y: Math.round(Number(rect.y) || 0),
    w: Math.max(1, Math.round(Number(rect.w) || 1)),
    h: Math.max(1, Math.round(Number(rect.h) || 1))
  };
}

export const getAxisAnchors = (rect, axis) => axis === "x"
  ? [rect.x, rect.x + rect.w / 2, rect.x + rect.w]
  : [rect.y, rect.y + rect.h / 2, rect.y + rect.h];

export function findBestAlignmentMatch(sources, targets, axis, tolerance = 7) {
  if (!sources?.length || !targets?.length) return null;
  const targetAnchors = [];
  for (let targetIndex = 0; targetIndex < targets.length; targetIndex++) {
    const target = targets[targetIndex], values = getAxisAnchors(target, axis);
    for (let anchorIndex = 0; anchorIndex < values.length; anchorIndex++) {
      targetAnchors.push({ value: values[anchorIndex], target, order: targetIndex * 3 + anchorIndex });
    }
  }
  targetAnchors.sort((a, b) => a.value - b.value || a.order - b.order);
  const lowerBound = value => {
    let low = 0, high = targetAnchors.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (targetAnchors[middle].value < value) low = middle + 1;
      else high = middle;
    }
    return low;
  };

  let best = null, bestDistance = Infinity;
  for (const source of sources) {
    for (const own of getAxisAnchors(source, axis)) {
      const insertion = lowerBound(own), left = targetAnchors[insertion - 1], right = targetAnchors[insertion];
      const leftDistance = left ? Math.abs(left.value - own) : Infinity;
      const rightDistance = right ? Math.abs(right.value - own) : Infinity;
      const nearestDistance = Math.min(leftDistance, rightDistance);
      if (nearestDistance > tolerance || nearestDistance >= bestDistance) continue;

      let nearest = null;
      const nearestValues = [];
      if (left && leftDistance === nearestDistance) nearestValues.push(left.value);
      if (right && rightDistance === nearestDistance && right.value !== left?.value) nearestValues.push(right.value);
      for (const value of nearestValues) {
        const first = targetAnchors[lowerBound(value)];
        if (first && (!nearest || first.order < nearest.order)) nearest = first;
      }
      if (!nearest) continue;

      const target = nearest.target, delta = nearest.value - own;
      const gapX = Math.max(0, target.x - (source.x + source.w), source.x - (target.x + target.w));
      const gapY = Math.max(0, target.y - (source.y + source.h), source.y - (target.y + target.h));
      const labelY = source.y + source.h <= target.y
        ? (source.y + source.h + target.y) / 2
        : target.y + target.h <= source.y
          ? (target.y + target.h + source.y) / 2
          : (Math.max(source.y, target.y) + Math.min(source.y + source.h, target.y + target.h)) / 2;
      const labelX = source.x + source.w <= target.x
        ? (source.x + source.w + target.x) / 2
        : target.x + target.w <= source.x
          ? (target.x + target.w + source.x) / 2
          : (Math.max(source.x, target.x) + Math.min(source.x + source.w, target.x + target.w)) / 2;
      best = { delta, pos: nearest.value, distance: axis === "x" ? gapY : gapX, labelAt: axis === "x" ? labelY : labelX };
      bestDistance = nearestDistance;
    }
  }
  return best;
}


/** Resolve canonical component dimensions with a safe legacy fallback. */
export function getCanvasComponentDimensions(type, componentTypes = {}) {
  const definition = componentTypes?.[String(type ?? "")] ?? {};
  const dimension = value => {
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric > 0 ? numeric : 100;
  };
  return { w: Math.max(70, dimension(definition.w)), h: Math.max(60, dimension(definition.h)) };
}

/** Center a component on the pointer, then apply the same snap/clamp rules for preview and drop. */
export function getCanvasDropRect(point = {}, layout = {}, definition = {}) {
  const dimension = value => {
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric > 0 ? numeric : 100;
  };
  const w = Math.max(70, dimension(definition.w)), h = Math.max(60, dimension(definition.h));
  const positive = (value, fallback) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric > 0 ? numeric : fallback;
  };
  const width = positive(layout.width, 800), height = positive(layout.height, 800);
  const gridSize = positive(layout.gridSize ?? layout.grid, 20);
  let x = (Number(point.x) || 0) - w / 2, y = (Number(point.y) || 0) - h / 2;
  if (layout.snapEnabled === true || layout.snap === true) {
    x = Math.round(x / gridSize) * gridSize;
    y = Math.round(y / gridSize) * gridSize;
  }
  return { x: Math.min(Math.max(0, x), Math.max(0, width - w)),
    y: Math.min(Math.max(0, y), Math.max(0, height - h)), w, h };
}


/** Returns a group's visible frame, preserving a saved frame while always containing its members. */
export function getCanvasGroupFrame(group = {}, memberRects = [], padding = 8) {
  const valid = (Array.isArray(memberRects) ? memberRects : []).filter(rect => rect && [rect.x, rect.y, rect.w, rect.h].every(value => Number.isFinite(Number(value))) && Number(rect.w) > 0 && Number(rect.h) > 0);
  if (!valid.length) return null;
  const content = valid.reduce((bounds, rect) => ({ left: Math.min(bounds.left, Number(rect.x)), top: Math.min(bounds.top, Number(rect.y)), right: Math.max(bounds.right, Number(rect.x) + Number(rect.w)), bottom: Math.max(bounds.bottom, Number(rect.y) + Number(rect.h)) }), { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
  const inset = Math.max(0, Number(padding) || 0), saved = group?.frame;
  const hasSavedFrame = saved && [saved.x, saved.y, saved.w, saved.h].every(value => Number.isFinite(Number(value))) && Number(saved.w) > 0 && Number(saved.h) > 0;
  const left = Math.min(hasSavedFrame ? Number(saved.x) : content.left - inset, content.left - inset);
  const top = Math.min(hasSavedFrame ? Number(saved.y) : content.top - inset, content.top - inset);
  const right = Math.max(hasSavedFrame ? Number(saved.x) + Number(saved.w) : content.right + inset, content.right + inset);
  const bottom = Math.max(hasSavedFrame ? Number(saved.y) + Number(saved.h) : content.bottom + inset, content.bottom + inset);
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** Keeps a resized group frame around its content and inside the logical Canvas. */
export function constrainCanvasGroupFrame(box = {}, start = {}, direction = "se", content = {}, layout = {}, padding = 8) {
  const width = Math.max(1, Number(layout.width) || 800), height = Math.max(1, Number(layout.height) || 800), inset = Math.max(0, Number(padding) || 0);
  const contentLeft = Number(content.x) || 0, contentTop = Number(content.y) || 0;
  const contentRight = contentLeft + Math.max(1, Number(content.w) || 1), contentBottom = contentTop + Math.max(1, Number(content.h) || 1);
  let left = Number(box.x) || 0, top = Number(box.y) || 0;
  let right = left + Math.max(1, Number(box.w) || 1), bottom = top + Math.max(1, Number(box.h) || 1);
  const startRight = (Number(start.x) || 0) + Math.max(1, Number(start.w) || 1), startBottom = (Number(start.y) || 0) + Math.max(1, Number(start.h) || 1);
  const minWidth = Math.min(width, Math.max(40, contentRight - contentLeft + inset * 2)), minHeight = Math.min(height, Math.max(40, contentBottom - contentTop + inset * 2));
  if (direction.includes("w")) right = startRight; else if (direction.includes("e")) left = Number(start.x) || 0;
  if (direction.includes("n")) bottom = startBottom; else if (direction.includes("s")) top = Number(start.y) || 0;
  left = Math.min(left, contentLeft - inset); top = Math.min(top, contentTop - inset);
  right = Math.max(right, contentRight + inset); bottom = Math.max(bottom, contentBottom + inset);
  if (right - left < minWidth) { if (direction.includes("w")) left = right - minWidth; else right = left + minWidth; }
  if (bottom - top < minHeight) { if (direction.includes("n")) top = bottom - minHeight; else bottom = top + minHeight; }
  if (left < 0) { if (direction.includes("w")) left = 0; else { right -= left; left = 0; } }
  if (top < 0) { if (direction.includes("n")) top = 0; else { bottom -= top; top = 0; } }
  if (right > width) { if (direction.includes("e")) right = width; else { left -= right - width; right = width; } }
  if (bottom > height) { if (direction.includes("s")) bottom = height; else { top -= bottom - height; bottom = height; } }
  return { x: Math.round(left), y: Math.round(top), w: Math.max(1, Math.round(right - left)), h: Math.max(1, Math.round(bottom - top)) };
}

/** Applies pointer delta and optional grid snapping to the edges being resized. */
export function resizeCanvasGroupFrame(start, direction, dx, dy, content, layout = {}, snap = false, padding = 8) {
  const grid = Math.max(1, Number(layout.grid) || 20);
  let left = Number(start.x) || 0, top = Number(start.y) || 0;
  let right = left + Math.max(1, Number(start.w) || 1), bottom = top + Math.max(1, Number(start.h) || 1);
  if (direction.includes("w")) left += dx; if (direction.includes("e")) right += dx;
  if (direction.includes("n")) top += dy; if (direction.includes("s")) bottom += dy;
  if (snap) { if (direction.includes("w")) left = Math.round(left / grid) * grid; if (direction.includes("e")) right = Math.round(right / grid) * grid; if (direction.includes("n")) top = Math.round(top / grid) * grid; if (direction.includes("s")) bottom = Math.round(bottom / grid) * grid; }
  return constrainCanvasGroupFrame({ x: left, y: top, w: right - left, h: bottom - top }, start, direction, content, layout, padding);
}

/** Component resize geometry mirrors the Canvas CSS minimum dimensions. */
export function constrainCanvasComponentRect(box = {}, start = {}, direction = "se", layout = {}, minWidth = 70, minHeight = 60) {
  const width = Math.max(1, Number(layout.width) || 800), height = Math.max(1, Number(layout.height) || 800);
  const startLeft = Number(start.x) || 0, startTop = Number(start.y) || 0;
  const startRight = startLeft + Math.max(1, Number(start.w) || minWidth);
  const startBottom = startTop + Math.max(1, Number(start.h) || minHeight);
  let left = Number(box.x) || 0, top = Number(box.y) || 0;
  let right = left + Math.max(1, Number(box.w) || minWidth), bottom = top + Math.max(1, Number(box.h) || minHeight);
  const minW = Math.min(width, Math.max(1, minWidth)), minH = Math.min(height, Math.max(1, minHeight));
  if (direction.includes("w")) right = startRight;
  else if (direction.includes("e")) left = startLeft;
  else { left = startLeft; right = startRight; }
  if (direction.includes("n")) bottom = startBottom;
  else if (direction.includes("s")) top = startTop;
  else { top = startTop; bottom = startBottom; }
  if (right - left < minW) { if (direction.includes("w")) left = right - minW; else right = left + minW; }
  if (bottom - top < minH) { if (direction.includes("n")) top = bottom - minH; else bottom = top + minH; }
  if (left < 0) left = 0;
  if (top < 0) top = 0;
  if (right > width) right = width;
  if (bottom > height) bottom = height;
  if (right - left < minW) { if (direction.includes("w")) left = Math.max(0, right - minW); else right = Math.min(width, left + minW); }
  if (bottom - top < minH) { if (direction.includes("n")) top = Math.max(0, bottom - minH); else bottom = Math.min(height, top + minH); }
  return { x: Math.round(left), y: Math.round(top), w: Math.max(1, Math.round(right - left)), h: Math.max(1, Math.round(bottom - top)) };
}

/** Applies grid snapping to only the moving edges, preserving the opposite anchor. */
export function resizeCanvasComponentRect(start, direction, dx, dy, layout = {}, snap = false, minWidth = 70, minHeight = 60) {
  const grid = Math.max(1, Number(layout.grid) || 20);
  let left = Number(start.x) || 0, top = Number(start.y) || 0;
  let right = left + Math.max(1, Number(start.w) || minWidth), bottom = top + Math.max(1, Number(start.h) || minHeight);
  if (direction.includes("w")) left += dx;
  if (direction.includes("e")) right += dx;
  if (direction.includes("n")) top += dy;
  if (direction.includes("s")) bottom += dy;
  if (snap) {
    if (direction.includes("w")) left = Math.round(left / grid) * grid;
    if (direction.includes("e")) right = Math.round(right / grid) * grid;
    if (direction.includes("n")) top = Math.round(top / grid) * grid;
    if (direction.includes("s")) bottom = Math.round(bottom / grid) * grid;
  }
  return constrainCanvasComponentRect({ x: left, y: top, w: right - left, h: bottom - top }, start, direction, layout, minWidth, minHeight);
}

export function getCanvasGroupPadding(group = {}) {
  return group.kind === "section" || group.showHeader === true ? 28 : 8;
}
