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
  return { w: dimension(definition.w), h: dimension(definition.h) };
}

/** Center a component on the pointer, then apply the same snap/clamp rules for preview and drop. */
export function getCanvasDropRect(point = {}, layout = {}, definition = {}) {
  const dimension = value => {
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric > 0 ? numeric : 100;
  };
  const w = dimension(definition.w), h = dimension(definition.h);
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


/**
 * Clamp a resize rectangle to the logical Canvas while preserving the
 * opposite edge when a west/north handle crosses the boundary.
 */
export function clampCanvasResizeRect(rect = {}, bounds = {}, minWidth = 20, minHeight = 20) {
  const width = Math.max(1, Math.round(Number(bounds.width) || 800));
  const height = Math.max(1, Math.round(Number(bounds.height) || 800));
  const minW = Math.min(width, Math.max(1, Math.round(Number(minWidth) || 20)));
  const minH = Math.min(height, Math.max(1, Math.round(Number(minHeight) || 20)));
  const rawX = Number.isFinite(Number(rect.x)) ? Math.round(Number(rect.x)) : 0;
  const rawY = Number.isFinite(Number(rect.y)) ? Math.round(Number(rect.y)) : 0;
  const rawRight = rawX + Math.max(minW, Number(rect.w) || minW);
  const rawBottom = rawY + Math.max(minH, Number(rect.h) || minH);
  const x = Math.min(Math.max(0, rawX), width - minW);
  const y = Math.min(Math.max(0, rawY), height - minH);
  const right = Math.min(width, Math.max(x + minW, rawRight));
  const bottom = Math.min(height, Math.max(y + minH, rawBottom));
  return { x, y, w: right - x, h: bottom - y };
}


assert.deepEqual(
  clampCanvasResizeRect({ x: -40, y: 20, w: 140, h: 100 }, { width: 800, height: 800 }),
  { x: 0, y: 20, w: 100, h: 100 },
  "west-edge resize must preserve the opposite edge at the Canvas boundary"
);
assert.deepEqual(
  clampCanvasResizeRect({ x: 740, y: 20, w: 140, h: 100 }, { width: 800, height: 800 }),
  { x: 740, y: 20, w: 60, h: 100 },
  "east-edge resize must stop at the Canvas boundary"
);
assert.deepEqual(
  clampCanvasResizeRect({ x: 20, y: -50, w: 100, h: 150 }, { width: 800, height: 800 }),
  { x: 20, y: 0, w: 100, h: 100 },
  "north-edge resize must preserve the opposite edge"
);
assert.deepEqual(
  clampCanvasResizeRect({ x: 20, y: 740, w: 100, h: 120 }, { width: 800, height: 800 }),
  { x: 20, y: 740, w: 100, h: 60 },
  "south-edge resize must stop at the Canvas boundary"
);
assert.deepEqual(
  clampCanvasResizeRect({ x: 400, y: 400, w: 1, h: 1 }, { width: 800, height: 800 }),
  { x: 400, y: 400, w: 20, h: 20 },
  "resize must preserve the minimum component size"
);
