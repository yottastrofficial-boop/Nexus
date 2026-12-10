/**
 * Shared contact geometry for Canvas components.
 * Corner rounding is derived from actual rectangle contacts, not whole touching sides.
 */
const cornerNames = ["tl", "tr", "br", "bl"];
const sideNames = ["top", "right", "bottom", "left"];
const observerByCanvas = new WeakMap();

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
const createContactCuts = () => ({ top: [], right: [], bottom: [], left: [] });
const addContactCut = (cuts, side, start, end) => {
  if (end > start) cuts[side].push([start, end]);
};
const mergeContactCuts = intervals => {
  const sorted = intervals.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const interval of sorted) {
    const previous = merged.at(-1);
    if (previous && interval[0] <= previous[1]) previous[1] = Math.max(previous[1], interval[1]);
    else merged.push([...interval]);
  }
  return merged;
};
const contactGradient = (intervals, length, axis, color) => {
  const merged = mergeContactCuts(intervals);
  const stops = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) stops.push(`${color} ${cursor}px`, `${color} ${start}px`);
    stops.push(`transparent ${start}px`, `transparent ${end}px`);
    cursor = end;
  }
  if (cursor < length) stops.push(`${color} ${cursor}px`, `${color} ${length}px`);
  if (!stops.length) return "";
  return `linear-gradient(${axis === "horizontal" ? "to right" : "to bottom"}, ${stops.join(", ")})`;
};

/**
 * Returns per-component corner classes and exact shared-edge intervals.
 * Both rectangles are evaluated symmetrically; unrelated corners remain untouched.
 */
export function getCanvasCornerContactClasses(rectangles = [], tolerance = 2.5, candidatePairs = null) {
  const classes = rectangles.map(() => new Set());
  const cuts = rectangles.map(createContactCuts);
  let contacts = 0;

  const pairs = candidatePairs ?? iterateCanvasContactPairs(rectangles, tolerance);
  for (const [i, j] of pairs) {
    const a = rectangles[i], b = rectangles[j];
    const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    let touching = false;

    if (overlapY > tolerance && Math.abs(a.right - b.left) <= tolerance) {
      const start = Math.max(a.top, b.top) - b.top;
      const end = Math.min(a.bottom, b.bottom) - b.top;
      if (start <= tolerance && end >= (b.height ?? b.bottom - b.top) - tolerance) classes[j].add("touching-left");
      else { classes[j].add("contact-cut-left"); addContactCut(cuts[j], "left", start, end); }
      touching = true;
    } else if (overlapY > tolerance && Math.abs(a.left - b.right) <= tolerance) {
      const start = Math.max(a.top, b.top) - a.top;
      const end = Math.min(a.bottom, b.bottom) - a.top;
      if (start <= tolerance && end >= (a.height ?? a.bottom - a.top) - tolerance) classes[i].add("touching-right");
      else { classes[i].add("contact-cut-right"); addContactCut(cuts[i], "right", start, end); }
      touching = true;
    } else if (overlapX > tolerance && Math.abs(a.bottom - b.top) <= tolerance) {
      const start = Math.max(a.left, b.left) - b.left;
      const end = Math.min(a.right, b.right) - b.left;
      if (start <= tolerance && end >= (b.width ?? b.right - b.left) - tolerance) classes[j].add("touching-top");
      else { classes[j].add("contact-cut-top"); addContactCut(cuts[j], "top", start, end); }
      touching = true;
    } else if (overlapX > tolerance && Math.abs(a.top - b.bottom) <= tolerance) {
      const start = Math.max(a.left, b.left) - a.left;
      const end = Math.min(a.right, b.right) - a.left;
      if (start <= tolerance && end >= (a.width ?? a.right - a.left) - tolerance) classes[i].add("touching-bottom");
      else { classes[i].add("contact-cut-bottom"); addContactCut(cuts[i], "bottom", start, end); }
      touching = true;
    }

    // Evaluate every corner independently on both rectangles. A contact
    // involving one corner must never flatten unrelated corners, and pair
    // ordering must not decide which component receives the corner adjustment.
    const cornersA = [
      { name: "tl", x: a.left, y: a.top },
      { name: "tr", x: a.right, y: a.top },
      { name: "br", x: a.right, y: a.bottom },
      { name: "bl", x: a.left, y: a.bottom }
    ];
    const cornersB = [
      { name: "tl", x: b.left, y: b.top },
      { name: "tr", x: b.right, y: b.top },
      { name: "br", x: b.right, y: b.bottom },
      { name: "bl", x: b.left, y: b.bottom }
    ];
    for (const corner of cornersA) {
      if (!pointTouchesBorder(corner, b, tolerance)) continue;
      classes[i].add("corner-square-" + corner.name);
      touching = true;
    }
    for (const corner of cornersB) {
      if (!pointTouchesBorder(corner, a, tolerance)) continue;
      classes[j].add("corner-square-" + corner.name);
      touching = true;
    }

    if (touching) contacts++;
  }

  return { classes, cuts: cuts.map(item => Object.fromEntries(
    Object.entries(item).map(([side, intervals]) => [side, mergeContactCuts(intervals)])
  )), contacts };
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

  // Group members are internal content, not external surfaces. Their edges
  // must never participate in the shared-border calculation for their group.
  const participants = visible.filter(item =>
    !item.component || !item.node.classList.contains("is-group-member")
  );

  // Parent/child group frames overlap by design. Treating them as neighbors
  // would incorrectly flatten the outer frame using its own nested contents.
  const groupParentById = new Map(groups.map(group => [
    String(group.dataset?.groupId ?? ""),
    String(group.dataset?.parentGroupId ?? "")
  ]));
  const isAncestorPair = (a, b) => {
    if (!a || !b || a === b) return false;
    const contains = (ancestor, descendant) => {
      const visited = new Set();
      let parent = groupParentById.get(descendant) ?? "";
      while (parent && !visited.has(parent)) {
        if (parent === ancestor) return true;
        visited.add(parent);
        parent = groupParentById.get(parent) ?? "";
      }
      return false;
    };
    return contains(a, b) || contains(b, a);
  };

  const rectangles = participants.map(item => item.rect);
  const candidatePairs = [...iterateCanvasContactPairs(rectangles, tolerance)].filter(([i, j]) => {
    const a = participants[i], b = participants[j];
    return !( !a.component && !b.component &&
      isAncestorPair(String(a.node.dataset?.groupId ?? ""), String(b.node.dataset?.groupId ?? "")) );
  });
  const result = getCanvasCornerContactClasses(rectangles, tolerance, candidatePairs);

  participants.forEach((item, index) => {
    for (const className of result.classes[index]) {
      item.node.classList.add(item.prefix + className);
    }
    const color = item.component
      ? "var(--nexus-component-border, var(--nexus-accent-color, #52647b))"
      : "var(--nexus-group-border, #53677f)";
    for (const side of sideNames) {
      const intervals = result.cuts[index]?.[side] ?? [];
      if (!intervals.length) continue;
      const dimension = side === "top" || side === "bottom" ? "horizontal" : "vertical";
      const length = dimension === "horizontal" ? item.rect.width : item.rect.height;
      const gradient = contactGradient(intervals, length, dimension, color);
      if (!gradient) continue;
      item.node.classList.add(item.prefix + "contact-cut-" + side);
      item.node.style?.setProperty?.("--nexus-contact-cut-" + side, gradient);
    }
  });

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
    const mutationObserver = typeof MutationObserver === "function" ? new MutationObserver(schedule) : null;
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
