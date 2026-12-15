/**
 * Shared contact geometry for Canvas components and group surfaces.
 * Contacts are detected in rendered coordinates so fractional CSS positions
 * are handled consistently with the visible result.
 */
const cornerNames = ["tl", "tr", "br", "bl"];
const DEFAULT_CONTACT_TOLERANCE = 0.75;
const observerByCanvas = new WeakMap();

const normalizeTolerance = value => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : DEFAULT_CONTACT_TOLERANCE;
};

/**
 * Enumerate only surface pairs whose bounding boxes can touch.
 * A horizontal sweep avoids comparing every distant pair on large canvases.
 * Returned indices refer to the original rectangles array.
 */
export function* iterateCanvasContactPairs(rectangles = [], tolerance = DEFAULT_CONTACT_TOLERANCE) {
  const safeTolerance = normalizeTolerance(tolerance);
  const ordered = rectangles
    .map((rect, index) => ({ rect, index }))
    .sort((a, b) => a.rect.left - b.rect.left || a.index - b.index);

  for (let i = 0; i < ordered.length; i++) {
    const a = ordered[i];
    for (let j = i + 1; j < ordered.length; j++) {
      const b = ordered[j];
      if (b.rect.left > a.rect.right + safeTolerance) break;
      if (b.rect.top > a.rect.bottom + safeTolerance || b.rect.bottom < a.rect.top - safeTolerance) continue;
      yield [a.index, b.index];
    }
  }
}

const readFinite = value => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const getRect = node => {
  const rect = node.getBoundingClientRect?.() ?? {};
  const left = readFinite(rect.left) ?? readFinite(node.style?.left) ?? 0;
  const top = readFinite(rect.top) ?? readFinite(node.style?.top) ?? 0;
  const width = Math.max(0, readFinite(rect.width) ?? readFinite(node.style?.width) ?? readFinite(node.offsetWidth) ?? 0);
  const height = Math.max(0, readFinite(rect.height) ?? readFinite(node.style?.height) ?? readFinite(node.offsetHeight) ?? 0);
  return {
    left,
    top,
    right: readFinite(rect.right) ?? left + width,
    bottom: readFinite(rect.bottom) ?? top + height,
    width,
    height
  };
};


/**
 * Return the exact shared edge intervals between two rendered rectangles.
 * Corner-only contact is intentionally excluded: it is handled by corner radii.
 */
export function getCanvasContactSegments(a, b, tolerance = DEFAULT_CONTACT_TOLERANCE) {
  const safeTolerance = normalizeTolerance(tolerance);
  const segments = [];
  const overlapStartY = Math.max(a.top, b.top);
  const overlapEndY = Math.min(a.bottom, b.bottom);
  const overlapStartX = Math.max(a.left, b.left);
  const overlapEndX = Math.min(a.right, b.right);

  if (overlapEndY - overlapStartY > safeTolerance) {
    if (Math.abs(a.right - b.left) <= safeTolerance) {
      segments.push({
        sideA: "right", sideB: "left",
        startA: overlapStartY - a.top, endA: overlapEndY - a.top,
        startB: overlapStartY - b.top, endB: overlapEndY - b.top
      });
    }
    if (Math.abs(a.left - b.right) <= safeTolerance) {
      segments.push({
        sideA: "left", sideB: "right",
        startA: overlapStartY - a.top, endA: overlapEndY - a.top,
        startB: overlapStartY - b.top, endB: overlapEndY - b.top
      });
    }
  }

  if (overlapEndX - overlapStartX > safeTolerance) {
    if (Math.abs(a.bottom - b.top) <= safeTolerance) {
      segments.push({
        sideA: "bottom", sideB: "top",
        startA: overlapStartX - a.left, endA: overlapEndX - a.left,
        startB: overlapStartX - b.left, endB: overlapEndX - b.left
      });
    }
    if (Math.abs(a.top - b.bottom) <= safeTolerance) {
      segments.push({
        sideA: "top", sideB: "bottom",
        startA: overlapStartX - a.left, endA: overlapEndX - a.left,
        startB: overlapStartX - b.left, endB: overlapEndX - b.left
      });
    }
  }

  return segments;
}

/**
 * Return the portions of a child surface that touch the corresponding side
 * of its containing group frame. Unlike sibling contacts, these are same-side
 * boundaries (left-to-left, right-to-right, top-to-top, bottom-to-bottom).
 */
export function getCanvasFrameContactSegments(child, frame, tolerance = DEFAULT_CONTACT_TOLERANCE) {
  const safeTolerance = normalizeTolerance(tolerance);
  const segments = [];
  const overlapStartY = Math.max(child.top, frame.top);
  const overlapEndY = Math.min(child.bottom, frame.bottom);
  const overlapStartX = Math.max(child.left, frame.left);
  const overlapEndX = Math.min(child.right, frame.right);

  if (overlapEndY - overlapStartY > safeTolerance) {
    if (Math.abs(child.left - frame.left) <= safeTolerance) {
      segments.push({ side: "left", start: overlapStartY - child.top, end: overlapEndY - child.top });
    }
    if (Math.abs(child.right - frame.right) <= safeTolerance) {
      segments.push({ side: "right", start: overlapStartY - child.top, end: overlapEndY - child.top });
    }
  }
  if (overlapEndX - overlapStartX > safeTolerance) {
    if (Math.abs(child.top - frame.top) <= safeTolerance) {
      segments.push({ side: "top", start: overlapStartX - child.left, end: overlapEndX - child.left });
    }
    if (Math.abs(child.bottom - frame.bottom) <= safeTolerance) {
      segments.push({ side: "bottom", start: overlapStartX - child.left, end: overlapEndX - child.left });
    }
  }
  return segments;
}

const getSurfaceBackground = surface => {
  const inlineGroupBackground = surface.node.style?.getPropertyValue?.("--nexus-group-bg");
  if (inlineGroupBackground) return inlineGroupBackground;
  const inlineBackground = surface.node.style?.backgroundColor;
  if (inlineBackground && inlineBackground !== "transparent") return inlineBackground;
  if (typeof getComputedStyle === "function") {
    const background = getComputedStyle(surface.node).backgroundColor;
    if (background && background !== "transparent" && background !== "rgba(0, 0, 0, 0)") return background;
  }
  return surface.ownerGroupId || surface.kind === "group"
    ? "var(--nexus-group-bg, var(--nexus-card-color, #273443))"
    : "var(--nexus-card-color, #273443)";
};

const clearContactMasks = node => {
  for (const property of [
    "--nexus-contact-mask-image",
    "--nexus-contact-mask-size",
    "--nexus-contact-mask-position",
    "--nexus-contact-mask-border",
    "--nexus-contact-mask-inset"
  ]) node.style?.removeProperty?.(property);
};

const isSelectedSurface = surface => surface.node.classList?.contains("is-selected")
  || surface.node.classList?.contains("is-selection-highlight")
  || surface.node.classList?.contains("is-group-inspecting");

const applyContactMasks = surface => {
  const layers = [];
  const sizes = [];
  const positions = [];
  const rect = surface.rect;

  for (const [side, segments] of Object.entries(surface.contactSegments ?? {})) {
    const vertical = side === "left" || side === "right";
    const dimension = vertical ? rect.height : rect.width;
    if (!(dimension > 0)) continue;
    const computed = typeof getComputedStyle === "function" ? getComputedStyle(surface.node) : null;
    const borderProperty = vertical
      ? (side === "left" ? "borderLeftWidth" : "borderRightWidth")
      : (side === "top" ? "borderTopWidth" : "borderBottomWidth");
    const borderWidth = Math.max(1, readFinite(computed?.[borderProperty]) ?? 1);
    const maskWidth = borderWidth + 1;
    for (const segment of segments) {
      const start = Math.max(0, Math.min(dimension, segment.start));
      const end = Math.max(start, Math.min(dimension, segment.end));
      if (end - start <= 0) continue;
      const startPercent = (start / dimension) * 100;
      const endPercent = (end / dimension) * 100;
      const gradientDirection = vertical ? "to bottom" : "to right";
      const color = segment.color || "var(--nexus-card-color, #273443)";
      const gradient = "linear-gradient(" + gradientDirection + ", transparent 0%, transparent "
        + startPercent + "%, " + color + " " + startPercent + "%, " + color + " "
        + endPercent + "%, transparent " + endPercent + "%, transparent 100%)";
      layers.push(gradient);
      sizes.push(vertical ? maskWidth + "px 100%" : "100% " + maskWidth + "px");
      positions.push(side === "right" ? "right 0 top 0"
        : side === "bottom" ? "left 0 bottom 0"
        : side === "left" ? "left 0 top 0"
        : "left 0 top 0");
      surface.maskBorderWidth = Math.max(surface.maskBorderWidth ?? 0, borderWidth);
    }
  }

  if (!layers.length) return;
  const style = surface.node.style;
  style.setProperty("--nexus-contact-mask-image", layers.join(", "));
  style.setProperty("--nexus-contact-mask-size", sizes.join(", "));
  style.setProperty("--nexus-contact-mask-position", positions.join(", "));
  const width = surface.maskBorderWidth ?? 1;
  style.setProperty("--nexus-contact-mask-border", (width + 1) + "px");
  style.setProperty("--nexus-contact-mask-inset", "-" + width + "px");
};

const getCorners = rect => [
  { name: "tl", x: rect.left, y: rect.top },
  { name: "tr", x: rect.right, y: rect.top },
  { name: "br", x: rect.right, y: rect.bottom },
  { name: "bl", x: rect.left, y: rect.bottom }
];

const pointTouchesBorder = (point, rect, tolerance) => {
  const horizontal = (Math.abs(point.y - rect.top) <= tolerance || Math.abs(point.y - rect.bottom) <= tolerance)
    && point.x >= rect.left - tolerance && point.x <= rect.right + tolerance;
  const vertical = (Math.abs(point.x - rect.left) <= tolerance || Math.abs(point.x - rect.right) <= tolerance)
    && point.y >= rect.top - tolerance && point.y <= rect.bottom + tolerance;
  return horizontal || vertical;
};

const isVisibleSurface = (node, rect) => !node.hidden
  && !node.classList?.contains("is-layer-hidden")
  && rect.width > 0
  && rect.height > 0;

export function updateCanvasConnectedCorners(canvas, tolerance = DEFAULT_CONTACT_TOLERANCE) {
  if (!canvas?.querySelectorAll) return { surfaces: 0, contacts: 0 };
  const safeTolerance = normalizeTolerance(tolerance);
  const components = [...canvas.querySelectorAll(".nexus-component")];
  const groupSurfaces = [...canvas.querySelectorAll(".nexus-group-surface")];

  for (const node of components) {
    const rect = getRect(node);
    const width = Number.parseFloat(node.style?.width) || node.offsetWidth || rect.width;
    const height = Number.parseFloat(node.style?.height) || node.offsetHeight || rect.height;
    if (width < 100 || height < 100) node.classList.add("is-compact");
    else node.classList.remove("is-compact");
  }

  const surfaces = [
    ...components.map(node => ({ node, kind: "component", prefix: "nexus-component", id: String(node.dataset?.id ?? ""), ownerGroupId: String(node.dataset?.groupId ?? "") })),
    ...groupSurfaces.map(node => ({ node, kind: "group", prefix: "nexus-group", id: String(node.dataset?.groupId ?? ""), parentGroupId: String(node.dataset?.parentGroupId ?? "") }))
  ];

  for (const surface of surfaces) {
    surface.node.classList.remove(...cornerNames.map(name => `${surface.prefix}-corner-square-${name}`));
    clearContactMasks(surface.node);
    surface.contactSegments = { top: [], right: [], bottom: [], left: [] };
    surface.rect = getRect(surface.node);
  }
  const visible = surfaces.filter(surface => isVisibleSurface(surface.node, surface.rect));

  const parentByGroupId = new Map(groupSurfaces.map(node => [
    String(node.dataset?.groupId ?? ""),
    String(node.dataset?.parentGroupId ?? "")
  ]).filter(([id]) => id));

  const isAncestorGroup = (ancestorId, descendantId) => {
    let current = String(descendantId ?? "");
    const visited = new Set();
    while (current && !visited.has(current)) {
      visited.add(current);
      current = parentByGroupId.get(current) ?? "";
      if (current === String(ancestorId)) return true;
    }
    return false;
  };

  const componentBelongsToGroup = (component, groupId) => {
    const ownerId = component.ownerGroupId;
    return Boolean(ownerId && (ownerId === groupId || isAncestorGroup(groupId, ownerId)));
  };

  const markCorners = (source, target) => {
    let found = false;
    for (const corner of getCorners(source.rect)) {
      if (!pointTouchesBorder(corner, target.rect, safeTolerance)) continue;
      source.node.classList.add(`${source.prefix}-corner-square-${corner.name}`);
      found = true;
    }
    return found;
  };

  let contacts = 0;
  let segments = 0;
  for (const [i, j] of iterateCanvasContactPairs(visible.map(item => item.rect), safeTolerance)) {
    const a = visible[i], b = visible[j];

    // Nested group frames contain their descendants by design; they are not
    // adjacent surfaces and must not lose their rounded outer corners.
    if (a.kind === "group" && b.kind === "group"
      && (isAncestorGroup(a.id, b.id) || isAncestorGroup(b.id, a.id))) continue;

    const selectedPair = isSelectedSurface(a) || isSelectedSurface(b);
    const segmentCountBefore = segments;
    let touching = false;

    if (a.kind === "component" && b.kind === "group" && componentBelongsToGroup(a, b.id)) {
      // The group owns the outer frame; only the member edge is masked.
      touching = markCorners(a, b);
      if (!selectedPair) {
        for (const segment of getCanvasFrameContactSegments(a.rect, b.rect, safeTolerance)) {
          a.contactSegments[segment.side].push({
            start: segment.start, end: segment.end, color: getSurfaceBackground(b)
          });
          segments++;
        }
      }
    } else if (b.kind === "component" && a.kind === "group" && componentBelongsToGroup(b, a.id)) {
      touching = markCorners(b, a);
      if (!selectedPair) {
        for (const segment of getCanvasFrameContactSegments(b.rect, a.rect, safeTolerance)) {
          b.contactSegments[segment.side].push({
            start: segment.start, end: segment.end, color: getSurfaceBackground(a)
          });
          segments++;
        }
      }
    } else {
      const aTouches = markCorners(a, b);
      const bTouches = markCorners(b, a);
      touching = aTouches || bTouches;
      if (!selectedPair) {
        const sharedSegments = getCanvasContactSegments(a.rect, b.rect, safeTolerance);
        for (const segment of sharedSegments) {
          a.contactSegments[segment.sideA].push({
            start: segment.startA, end: segment.endA, color: getSurfaceBackground(b)
          });
          b.contactSegments[segment.sideB].push({
            start: segment.startB, end: segment.endB, color: getSurfaceBackground(a)
          });
        }
        segments += sharedSegments.length;
      }
    }
    if (touching || segments > segmentCountBefore) contacts++;
  }

  for (const surface of visible) applyContactMasks(surface);
  return { surfaces: visible.length, contacts, segments };
}

export function observeCanvasConnectedCorners(canvas) {
  if (!canvas?.querySelectorAll || (typeof ResizeObserver !== "function" && typeof MutationObserver !== "function")) return;
  let record = observerByCanvas.get(canvas);
  if (!record) {
    let frame = 0;
    const schedule = () => {
      if (canvas.dataset?.nexusGestureActive === "true" || frame) return;
      frame = requestAnimationFrame(() => { frame = 0; updateCanvasConnectedCorners(canvas); });
    };
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    const stripContactMaskStyles = value => String(value ?? "")
      .replace(/(?:^|;)\s*--nexus-contact-mask-[^;]*(?=;|$)/g, "")
      .replace(/;;+/g, ";")
      .trim();
    const mutationObserver = typeof MutationObserver === "function"
      ? new MutationObserver(records => {
        const relevant = records.some(record => {
          if (record.type !== "attributes" || record.attributeName !== "style") return true;
          const previous = stripContactMaskStyles(record.oldValue);
          const current = stripContactMaskStyles(record.target?.getAttribute?.("style"));
          return previous !== current;
        });
        if (relevant) schedule();
      })
      : null;
    mutationObserver?.observe(canvas, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ["style"], attributeOldValue: true
    });
    record = { observer, mutationObserver, observed: new Set(), schedule };
    observerByCanvas.set(canvas, record);
  }
  const current = new Set([...canvas.querySelectorAll(".nexus-component"), ...canvas.querySelectorAll(".nexus-group-surface")]);
  for (const node of record.observed) if (!current.has(node)) { record.observer?.unobserve(node); record.observed.delete(node); }
  for (const node of current) if (!record.observed.has(node)) { record.observer?.observe(node); record.observed.add(node); }
  record.schedule();
}
