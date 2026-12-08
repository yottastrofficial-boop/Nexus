/**
 * Shared contact geometry for Canvas surfaces.
 * Runs in every sheet mode, not only while the Appearance editor is active.
 */
const cornerNames = ["tl", "tr", "br", "bl"];
const sideNames = ["top", "right", "bottom", "left"];
const observerByCanvas = new WeakMap();
/**
 * Enumerate only surface pairs whose bounding boxes can touch.
 * A horizontal sweep avoids comparing every distant pair on large canvases.
 * Returned indices refer to the original rectangles array.
 */
export function* iterateCanvasContactPairs(rectangles = [], tolerance = 2.5) {
  const ordered = rectangles
    .map((rect, index) => ({ rect, index }))
    .sort((a, b) => a.rect.left - b.rect.left || a.index - b.index);

  for (let i = 0; i < ordered.length; i++) {
    const a = ordered[i];
    for (let j = i + 1; j < ordered.length; j++) {
      const b = ordered[j];
      if (b.rect.left > a.rect.right + tolerance) break;
      if (b.rect.top > a.rect.bottom + tolerance || b.rect.bottom < a.rect.top - tolerance) continue;
      yield [a.index, b.index];
    }
  }
}

const getRect = node => {
  const rect = node.getBoundingClientRect();
  return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height };
};

/**
 * Resolves which corners and sides are actually in contact.
 * Components are compared only inside the same ownership scope:
 * loose components with loose components, and direct members of the same group.
 * Group surfaces use their own shared scope.
 */
export function getCanvasContactAssignments(entries = [], tolerance = 2.5) {
  const assignments = entries.map(() => ({ corners: new Set(), sides: new Set() }));
  const scopes = new Map();
  entries.forEach((entry, index) => {
    const scope = String(entry.scope ?? "default");
    if (!scopes.has(scope)) scopes.set(scope, []);
    scopes.get(scope).push({ ...entry, index });
  });

  const pointTouchesBorder = (point, rect) => {
    const horizontal = (Math.abs(point.y - rect.top) <= tolerance || Math.abs(point.y - rect.bottom) <= tolerance)
      && point.x >= rect.left - tolerance && point.x <= rect.right + tolerance;
    const vertical = (Math.abs(point.x - rect.left) <= tolerance || Math.abs(point.x - rect.right) <= tolerance)
      && point.y >= rect.top - tolerance && point.y <= rect.bottom + tolerance;
    return horizontal || vertical;
  };
  const cornersOf = rect => [
    { name: "tl", x: rect.left, y: rect.top },
    { name: "tr", x: rect.right, y: rect.top },
    { name: "br", x: rect.right, y: rect.bottom },
    { name: "bl", x: rect.left, y: rect.bottom }
  ];

  let contacts = 0;
  for (const scopedEntries of scopes.values()) {
    const rectangles = scopedEntries.map(entry => entry.rect);
    for (const [i, j] of iterateCanvasContactPairs(rectangles, tolerance)) {
      const a = scopedEntries[i], b = scopedEntries[j];
      const aResult = assignments[a.index], bResult = assignments[b.index];
      const overlapX = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
      const overlapY = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
      let touching = false;

      if (overlapX > tolerance) {
        if (Math.abs(a.rect.bottom - b.rect.top) <= tolerance) {
          aResult.sides.add("bottom"); bResult.sides.add("top"); touching = true;
        }
        if (Math.abs(a.rect.top - b.rect.bottom) <= tolerance) {
          aResult.sides.add("top"); bResult.sides.add("bottom"); touching = true;
        }
      }
      if (overlapY > tolerance) {
        if (Math.abs(a.rect.right - b.rect.left) <= tolerance) {
          aResult.sides.add("right"); bResult.sides.add("left"); touching = true;
        }
        if (Math.abs(a.rect.left - b.rect.right) <= tolerance) {
          aResult.sides.add("left"); bResult.sides.add("right"); touching = true;
        }
      }

      for (const corner of cornersOf(a.rect)) {
        if (pointTouchesBorder(corner, b.rect)) {
          aResult.corners.add(corner.name);
          touching = true;
        }
      }
      for (const corner of cornersOf(b.rect)) {
        if (pointTouchesBorder(corner, a.rect)) {
          bResult.corners.add(corner.name);
          touching = true;
        }
      }
      if (touching) contacts++;
    }
  }
  return { assignments, contacts };
}

export function updateCanvasConnectedCorners(canvas, tolerance = 2.5) {
  if (!canvas?.querySelectorAll) return { surfaces: 0, contacts: 0 };
  const allComponents = [...canvas.querySelectorAll(".nexus-component")];
  for (const node of allComponents) {
    const rect = getRect(node);
    const width = Number.parseFloat(node.style?.width) || node.offsetWidth || rect.width;
    const height = Number.parseFloat(node.style?.height) || node.offsetHeight || rect.height;
    if (width < 100 || height < 100) node.classList.add("is-compact");
    else node.classList.remove("is-compact");
  }

  const allGroupSurfaces = [...canvas.querySelectorAll(".nexus-group-surface")];
  const groupEntries = allGroupSurfaces.map(node => ({
    node,
    prefix: "nexus-group",
    scope: Number(node.dataset?.groupDepth) > 0
      ? "group-children:" + String(node.dataset?.parentGroupId ?? "")
      : "canvas-surfaces",
    rect: getRect(node)
  }));
  // Membros não desenham bordas próprias: a moldura do grupo é a superfície
  // visual única. Só componentes soltos e molduras de grupos entram no escopo
  // externo de contato; grupos aninhados comparam apenas molduras irmãs.
  const componentEntries = allComponents
    .filter(node => !node.classList.contains("is-group-member"))
    .map(node => ({ node, prefix: "nexus-component", scope: "canvas-surfaces", rect: getRect(node) }));
  const entries = [...componentEntries, ...groupEntries];
  const clearEntries = [
    ...allComponents.map(node => ({ node, prefix: "nexus-component" })),
    ...allGroupSurfaces.map(node => ({ node, prefix: "nexus-group" }))
  ];
  for (const entry of clearEntries) {
    entry.node.classList.remove(
      ...cornerNames.map(name => entry.prefix + "-corner-square-" + name),
      ...sideNames.map(side => entry.prefix + "-touching-" + side)
    );
  }
  const visible = entries.filter(entry =>
    !entry.node.hidden && entry.rect.width > 0 && entry.rect.height > 0
      && !entry.node.classList.contains("is-layer-hidden")
  );
  const { assignments, contacts } = getCanvasContactAssignments(visible, tolerance);
  visible.forEach((entry, index) => {
    const result = assignments[index];
    for (const name of result.corners) entry.node.classList.add(entry.prefix + "-corner-square-" + name);
    for (const side of result.sides) entry.node.classList.add(entry.prefix + "-touching-" + side);
  });
  return { surfaces: visible.length, contacts };
}

export function observeCanvasConnectedCorners(canvas) {
  if (!canvas?.querySelectorAll || (typeof ResizeObserver !== "function" && typeof MutationObserver !== "function")) return () => {};
  let record = observerByCanvas.get(canvas);
  if (!record) {
    let frame = 0;
    const schedule = () => {
      if (canvas.dataset?.nexusGestureActive === "true" || frame) return;
      frame = requestAnimationFrame(() => { frame = 0; updateCanvasConnectedCorners(canvas); });
    };
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    let record = null;
    const syncObserved = () => {
      if (!record) return;
      // MutationObserver keeps this set current when components are inserted,
      // removed, or replaced without rebuilding the whole sheet.
      const current = new Set([
        ...canvas.querySelectorAll(".nexus-component"),
        ...canvas.querySelectorAll(".nexus-group-surface")
      ]);
      for (const node of record.observed) {
        if (current.has(node)) continue;
        observer?.unobserve(node);
        record.observed.delete(node);
      }
      for (const node of current) {
        if (record.observed.has(node)) continue;
        observer?.observe(node);
        record.observed.add(node);
      }
    };
    const mutationObserver = typeof MutationObserver === "function"
      ? new MutationObserver(() => { syncObserved(); schedule(); })
      : null;
    const cleanup = () => {
      if (observerByCanvas.get(canvas) !== record) return;
      observer?.disconnect();
      mutationObserver?.disconnect();
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      record.observed.clear();
      observerByCanvas.delete(canvas);
    };
    record = { observer, mutationObserver, observed: new Set(), schedule, cleanup, syncObserved };
    observerByCanvas.set(canvas, record);
    mutationObserver?.observe(canvas, { subtree: true, childList: true, attributes: true, attributeFilter: ["style"] });
  }
  // Also reconcile immediately when the observer is first attached or reused.
  record.syncObserved();
  record.schedule();
  return record.cleanup;
}
