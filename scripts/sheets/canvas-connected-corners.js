/**
 * Shared contact geometry for Canvas components.
 * Corner rounding is derived from actual rectangle contacts, not whole touching sides.
 */
const cornerNames = ["tl", "tr", "br", "bl"];
const sideNames = ["top", "right", "bottom", "left"];
const observerByCanvas = new WeakMap();
const internalStyleMutations = new WeakSet();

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
  return {
    left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom,
    width: rect.width, height: rect.height
  };
};

const pointTouchesBorder = (point, rect, tolerance) => {
  const onHorizontal = (
    Math.abs(point.y - rect.top) <= tolerance || Math.abs(point.y - rect.bottom) <= tolerance
  ) && point.x >= rect.left - tolerance && point.x <= rect.right + tolerance;
  const onVertical = (
    Math.abs(point.x - rect.left) <= tolerance || Math.abs(point.x - rect.right) <= tolerance
  ) && point.y >= rect.top - tolerance && point.y <= rect.bottom + tolerance;
  return onHorizontal || onVertical;
};

/**
 * Returns the exact corners and sides involved in contacts between rectangles.
 * The returned classes array keeps the same indices as the input.
 */
/**
 * Returns per-component corner classes and exact shared-edge intervals.
 * Both rectangles are evaluated symmetrically; unrelated corners remain untouched.
 */
export function getCanvasCornerContactClasses(rectangles = [], tolerance = 2.5, candidatePairs = null) {
  const classes = rectangles.map(() => new Set());
  let contacts = 0;
  const pairs = candidatePairs ?? iterateCanvasContactPairs(rectangles, tolerance);
  for (const [i, j] of pairs) {
    const a = rectangles[i], b = rectangles[j];
    let touching = (
      ((Math.abs(a.right - b.left) <= tolerance || Math.abs(a.left - b.right) <= tolerance)
        && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > tolerance)
      || ((Math.abs(a.bottom - b.top) <= tolerance || Math.abs(a.top - b.bottom) <= tolerance)
        && Math.min(a.right, b.right) - Math.max(a.left, b.left) > tolerance)
    );
    const cornersA = [
      { name: "tl", x: a.left, y: a.top }, { name: "tr", x: a.right, y: a.top },
      { name: "br", x: a.right, y: a.bottom }, { name: "bl", x: a.left, y: a.bottom }
    ];
    const cornersB = [
      { name: "tl", x: b.left, y: b.top }, { name: "tr", x: b.right, y: b.top },
      { name: "br", x: b.right, y: b.bottom }, { name: "bl", x: b.left, y: b.bottom }
    ];
    for (const corner of cornersA) if (pointTouchesBorder(corner, b, tolerance)) {
      classes[i].add("corner-square-" + corner.name); touching = true;
    }
    for (const corner of cornersB) if (pointTouchesBorder(corner, a, tolerance)) {
      classes[j].add("corner-square-" + corner.name); touching = true;
    }
    if (touching) contacts++;
  }
  // Compatibility shape only: contacts never suppress or redraw border segments.
  return { classes, cuts: rectangles.map(() => ({ top: [], right: [], bottom: [], left: [] })), contacts };
}

export function updateCanvasConnectedCorners(canvas, tolerance = 2.5) {
  if (!canvas?.querySelectorAll) return { surfaces: 0, contacts: 0 };

  const components = [...canvas.querySelectorAll(".nexus-component")];
  const groups = [...canvas.querySelectorAll(".nexus-group-surface")];
  const items = [
    ...components.map(node => ({ node, prefix: "nexus-component-", component: true })),
    ...groups.map(node => ({ node, prefix: "nexus-group-", component: false }))
  ];

  for (const item of items) {
    const { node, prefix, component } = item;
    // Mark nodes before writing contact-only styles. The mutation observer
    // ignores this batch, preventing the geometry engine from observing itself.
    internalStyleMutations.add(node);
    for (const side of sideNames) {
      node.classList.remove(prefix + "contact-cut-" + side);
      node.style?.removeProperty?.("--nexus-contact-cut-" + side);
    }
    if (component) {
      const rect = getRect(node);
      const width = Number.parseFloat(node.style?.width) || node.offsetWidth || rect.width;
      const height = Number.parseFloat(node.style?.height) || node.offsetHeight || rect.height;
      if (width < 100 || height < 100) node.classList.add("is-compact");
      else node.classList.remove("is-compact");
    }

    node.classList.remove(
      ...cornerNames.map(name => prefix + "corner-square-" + name),
      ...sideNames.map(side => prefix + "touching-" + side)
    );
  }

  const visible = items
    .map(item => ({ ...item, rect: getRect(item.node) }))
    .filter(item => !item.node.hidden
      && !item.node.classList.contains("is-group-hidden")
      && !item.node.classList.contains("is-layer-hidden")
      && item.rect.width > 0
      && item.rect.height > 0);

  // Every visible component and group surface remains a participant.
  // Contacts are allowed only between siblings in the same hierarchy level:
  // - root cards contact root groups/cards;
  // - members contact other members of their direct group;
  // - a group frame never contacts its own members or ancestor/descendant frames.
  const participants = visible;
  const parentIdOf = item => item.component
    ? String(item.node.dataset?.groupId ?? "")
    : String(item.node.dataset?.parentGroupId ?? "");
  const rectangles = participants.map(item => item.rect);
  const candidatePairs = [...iterateCanvasContactPairs(rectangles, tolerance)].filter(([i, j]) =>
    parentIdOf(participants[i]) === parentIdOf(participants[j])
  );
  const result = getCanvasCornerContactClasses(rectangles, tolerance, candidatePairs);

  participants.forEach((item, index) => {
    for (const className of result.classes[index]) {
      item.node.classList.add(item.prefix + className);
    }

  });

  // Also clear marks for nodes that did not emit a style mutation in this
  // pass, so a later genuine user edit is never mistaken for an internal write.
  if (typeof queueMicrotask === "function") {
    queueMicrotask(() => items.forEach(item => internalStyleMutations.delete(item.node)));
  } else {
    items.forEach(item => internalStyleMutations.delete(item.node));
  }
  return { surfaces: visible.length, contacts: result.contacts };
}

export function observeCanvasConnectedCorners(canvas) {
  if (!canvas?.querySelectorAll || (typeof ResizeObserver !== "function" && typeof MutationObserver !== "function")) return;
  let record = observerByCanvas.get(canvas);
  if (!record) {
    let frame = 0;
    const schedule = () => {
      if (canvas.dataset?.nexusGestureActive === "true" || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        updateCanvasConnectedCorners(canvas);
      });
    };
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    const mutationObserver = typeof MutationObserver === "function" ? new MutationObserver(records => {
      let hasExternalMutation = false;
      for (const mutation of records) {
        if (internalStyleMutations.has(mutation.target)) continue;
        hasExternalMutation = true;
      }
      for (const mutation of records) internalStyleMutations.delete(mutation.target);
      if (hasExternalMutation) schedule();
    }) : null;
    mutationObserver?.observe(canvas, {
      subtree: true, childList: true, attributes: true, attributeFilter: ["style"]
    });
    record = { observer, mutationObserver, observed: new Set(), schedule };
    observerByCanvas.set(canvas, record);
  }

  const current = new Set([
    ...canvas.querySelectorAll(".nexus-component"),
    ...canvas.querySelectorAll(".nexus-group-surface")
  ]);
  for (const node of record.observed) {
    if (current.has(node)) continue;
    record.observer?.unobserve(node);
    record.observed.delete(node);
  }
  for (const node of current) {
    if (record.observed.has(node)) continue;
    record.observer?.observe(node);
    record.observed.add(node);
  }
  record.schedule();
}
