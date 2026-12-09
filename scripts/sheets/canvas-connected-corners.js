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
export function getCanvasCornerContactClasses(rectangles = [], tolerance = 2.5, candidatePairs = null) {
  const classes = rectangles.map(() => new Set());
  let contacts = 0;

  const pairs = candidatePairs ?? iterateCanvasContactPairs(rectangles, tolerance);
  for (const [i, j] of pairs) {
    const a = rectangles[i], b = rectangles[j];
    const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    let touching = false;
    let receiverIndex = -1;
    let receiverRect = null;
    let anchorRect = null;

    // The component entering an existing edge owns the corner adjustment.
    // Keep the anchor's outside radius and square only the receiving component.
    if (overlapY > tolerance && Math.abs(a.right - b.left) <= tolerance) {
      receiverIndex = j; receiverRect = b; anchorRect = a;
      if (Math.abs(a.top - b.top) <= tolerance && Math.abs(a.bottom - b.bottom) <= tolerance) {
        classes[j].add("touching-left");
      }
      touching = true;
    } else if (overlapY > tolerance && Math.abs(a.left - b.right) <= tolerance) {
      receiverIndex = i; receiverRect = a; anchorRect = b;
      if (Math.abs(a.top - b.top) <= tolerance && Math.abs(a.bottom - b.bottom) <= tolerance) {
        classes[i].add("touching-right");
      }
      touching = true;
    } else if (overlapX > tolerance && Math.abs(a.bottom - b.top) <= tolerance) {
      receiverIndex = j; receiverRect = b; anchorRect = a;
      if (Math.abs(a.left - b.left) <= tolerance && Math.abs(a.right - b.right) <= tolerance) {
        classes[j].add("touching-top");
      }
      touching = true;
    } else if (overlapX > tolerance && Math.abs(a.top - b.bottom) <= tolerance) {
      receiverIndex = i; receiverRect = a; anchorRect = b;
      if (Math.abs(a.left - b.left) <= tolerance && Math.abs(a.right - b.right) <= tolerance) {
        classes[i].add("touching-bottom");
      }
      touching = true;
    }

    // Corner-only contacts have no overlapping edge. Resolve one receiver
    // deterministically instead of flattening the radii on both components.
    if (receiverIndex < 0) {
      const cornersB = [
        { name: "tl", x: b.left, y: b.top },
        { name: "tr", x: b.right, y: b.top },
        { name: "br", x: b.right, y: b.bottom },
        { name: "bl", x: b.left, y: b.bottom }
      ];
      const receivingCorners = cornersB.filter(corner => pointTouchesBorder(corner, a, tolerance));
      if (receivingCorners.length) {
        receiverIndex = j; receiverRect = b; anchorRect = a;
        for (const corner of receivingCorners) classes[j].add("corner-square-" + corner.name);
        touching = true;
      } else {
        const cornersA = [
          { name: "tl", x: a.left, y: a.top },
          { name: "tr", x: a.right, y: a.top },
          { name: "br", x: a.right, y: a.bottom },
          { name: "bl", x: a.left, y: a.bottom }
        ];
        const receivingCornersA = cornersA.filter(corner => pointTouchesBorder(corner, b, tolerance));
        if (receivingCornersA.length) {
          receiverIndex = i; receiverRect = a; anchorRect = b;
          for (const corner of receivingCornersA) classes[i].add("corner-square-" + corner.name);
          touching = true;
        }
      }
    }

    if (receiverIndex >= 0 && receiverRect && anchorRect) {
      const receivingCorners = [
        { name: "tl", x: receiverRect.left, y: receiverRect.top },
        { name: "tr", x: receiverRect.right, y: receiverRect.top },
        { name: "br", x: receiverRect.right, y: receiverRect.bottom },
        { name: "bl", x: receiverRect.left, y: receiverRect.bottom }
      ];
      for (const corner of receivingCorners) {
        if (pointTouchesBorder(corner, anchorRect, tolerance)) {
          classes[receiverIndex].add("corner-square-" + corner.name);
          touching = true;
        }
      }
    }

    if (touching) contacts++;
  }

  return { classes, contacts };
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

  const rectangles = visible.map(item => item.rect);
  const candidatePairs = [...iterateCanvasContactPairs(rectangles, tolerance)];
  const result = getCanvasCornerContactClasses(rectangles, tolerance, candidatePairs);

  visible.forEach((item, index) => {
    for (const className of result.classes[index]) {
      item.node.classList.add(item.prefix + className);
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
