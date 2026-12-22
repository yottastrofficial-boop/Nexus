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
 * Ajusta (arredonda e limita) uma caixa ao tamanho do layout. Mantém o contrato anterior: devolve a MESMA caixa,
 * alterada no lugar. `layout` = { width, height }.
 */
export function clampCanvasBox(box, layout) {
  const bound = (value, min, max) => Math.min(max, Math.max(min, value));
  box.x = Math.round(box.x); box.y = Math.round(box.y);
  box.w = Math.round(Math.max(20, Math.min(box.w, layout.width - box.x)));
  box.h = Math.round(Math.max(20, Math.min(box.h, layout.height - box.y)));
  box.x = Math.round(bound(box.x, 0, layout.width - box.w));
  box.y = Math.round(bound(box.y, 0, layout.height - box.h));
  return box;
}

/** Alinhamento inteligente de um movimento: devolve o deslocamento corrigido e as guias a desenhar. */
export function computeMoveAlignment(starts, dx, dy, targets, tolerance = 7) {
  const moved = starts.map(s => ({ x: s.x + dx, y: s.y + dy, w: s.w, h: s.h }));
  const mx = findBestAlignmentMatch(moved, targets, "x", tolerance), my = findBestAlignmentMatch(moved, targets, "y", tolerance);
  const lines = [];
  if (mx) { dx += mx.delta; lines.push({ axis: "v", pos: mx.pos, distance: mx.distance, labelAt: mx.labelAt }); }
  if (my) { dy += my.delta; lines.push({ axis: "h", pos: my.pos, distance: my.distance, labelAt: my.labelAt }); }
  return { dx, dy, lines };
}

/** Alinhamento inteligente de um redimensionamento (`direction` ex.: "se"). Não altera a caixa recebida. */
export function computeResizeAlignment(box, targets, direction, tolerance = 7) {
  const next = { ...box }, lines = [];
  const sides = typeof direction === "string" ? direction : "";
  for (const axis of ["x", "y"]) {
    const edge = axis === "x" ? (sides.includes("w") ? "w" : sides.includes("e") ? "e" : null)
      : (sides.includes("n") ? "n" : sides.includes("s") ? "s" : null);
    if (!edge) continue;
    const start = axis === "x" ? next.x : next.y, size = axis === "x" ? next.w : next.h;
    // O ponto fixo do lado oposto permanece parado; a borda e o centro móvel podem encaixar nos três pontos-alvo.
    const candidates = edge === "e" || edge === "s" ? [{ v: start + size, factor: 1 }, { v: start + size / 2, factor: 0.5 }]
      : [{ v: start, factor: 1 }, { v: start + size / 2, factor: 0.5 }];
    let best = null;
    for (const own of candidates) for (const target of targets) for (const other of getAxisAnchors(target, axis)) {
      const delta = other - own.v;
      if (Math.abs(delta) <= tolerance && (!best || Math.abs(delta) < Math.abs(best.delta))) best = { delta, pos: other, factor: own.factor };
    }
    if (best) {
      const amount = best.delta / best.factor;
      if (axis === "x") { if (edge === "w") { next.x += amount; next.w -= amount; } else next.w += amount; }
      else if (edge === "n") { next.y += amount; next.h -= amount; } else next.h += amount;
      lines.push({ axis: axis === "x" ? "v" : "h", pos: best.pos });
    }
  }
  return { box: next, lines };
}

/** Borda/canto de redimensionamento ("n","se",...) sob o ponto (offsetX, offsetY) dentro de `rect`; null no miolo. */
export function getResizeEdge(rect, offsetX, offsetY, threshold = 7) {
  const north = offsetY <= threshold, south = offsetY >= rect.height - threshold;
  const west = offsetX <= threshold, east = offsetX >= rect.width - threshold;
  return `${north ? "n" : south ? "s" : ""}${west ? "w" : east ? "e" : ""}` || null;
}

/** Retângulo que envolve todos os retângulos dados; null se a lista for vazia. */
export function getRectsUnion(rects) {
  if (!rects?.length) return null;
  const x = Math.min(...rects.map(rect => rect.x)), y = Math.min(...rects.map(rect => rect.y));
  const right = Math.max(...rects.map(rect => rect.x + rect.w)), bottom = Math.max(...rects.map(rect => rect.y + rect.h));
  return { x, y, w: right - x, h: bottom - y };
}
