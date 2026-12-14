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
  for (const [i, j] of iterateCanvasContactPairs(visible.map(item => item.rect), safeTolerance)) {
    const a = visible[i], b = visible[j];

    // Nested group frames contain their descendants by design; they are not
    // adjacent surfaces and must not lose their rounded outer corners.
    if (a.kind === "group" && b.kind === "group"
      && (isAncestorGroup(a.id, b.id) || isAncestorGroup(b.id, a.id))) continue;

    let touching = false;
    if (a.kind === "component" && b.kind === "group" && componentBelongsToGroup(a, b.id)) {
      // The containing group owns its frame. Only the member's corners are
      // squared where its own edge actually meets that frame.
      touching = markCorners(a, b);
    } else if (b.kind === "component" && a.kind === "group" && componentBelongsToGroup(b, a.id)) {
      touching = markCorners(b, a);
    } else {
      const aTouches = markCorners(a, b);
      const bTouches = markCorners(b, a);
      touching = aTouches || bTouches;
    }
    if (touching) contacts++;
  }

  return { surfaces: visible.length, contacts };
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
    const mutationObserver = typeof MutationObserver === "function" ? new MutationObserver(schedule) : null;
    mutationObserver?.observe(canvas, { subtree: true, childList: true, attributes: true, attributeFilter: ["style"] });
    record = { observer, mutationObserver, observed: new Set(), schedule };
    observerByCanvas.set(canvas, record);
  }
  const current = new Set([...canvas.querySelectorAll(".nexus-component"), ...canvas.querySelectorAll(".nexus-group-surface")]);
  for (const node of record.observed) if (!current.has(node)) { record.observer?.unobserve(node); record.observed.delete(node); }
  for (const node of current) if (!record.observed.has(node)) { record.observer?.observe(node); record.observed.add(node); }
  record.schedule();
}
