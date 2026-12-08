import { buildGroupHierarchy } from "./group-hierarchy.js";
import { getGroupBoundsMap, translateGroupBounds } from "./group-geometry.js";

export const GROUP_LAYOUT_MODES = Object.freeze(["free", "horizontal", "vertical", "grid"]);
export const GROUP_KINDS = Object.freeze(["folder", "container", "section"]);

export function normalizeGroupPresentation(group = {}) {
  const kind = GROUP_KINDS.includes(group.kind) ? group.kind : "container";
  return {
    ...group,
    kind,
    layoutMode: GROUP_LAYOUT_MODES.includes(group.layoutMode) ? group.layoutMode : "free",
    gap: group.gap === undefined ? 8 : Math.min(120, Math.max(0, Number(group.gap) || 0)),
    padding: group.padding === undefined ? 8 : Math.min(120, Math.max(0, Number(group.padding) || 0)),
    columns: Math.min(12, Math.max(1, Math.trunc(Number(group.columns) || 2))),
    align: ["start", "center", "end"].includes(group.align) ? group.align : "start",
    showHeader: group.showHeader === undefined ? kind === "section" : group.showHeader === true,
    title: String(group.title ?? group.name ?? "Grupo").slice(0, 48)
  };
}

function translateNestedGroupFrames(groupId, deltaX, deltaY, hierarchy, groupById) {
  const stack = [String(groupId)];
  const visited = new Set();
  while (stack.length) {
    const id = stack.pop();
    if (visited.has(id)) continue;
    visited.add(id);
    const group = groupById.get(id);
    if (group?.manualBounds) group.manualBounds = translateGroupBounds(group.manualBounds, deltaX, deltaY);
    stack.push(...(hierarchy.children.get(id) ?? []));
  }
}

function alignedOffset(size, containerSize, align) {
  if (align === "center") return (containerSize - size) / 2;
  if (align === "end") return containerSize - size;
  return 0;
}

export function applyGroupLayouts(groups = [], components = []) {
  const nextGroups = (Array.isArray(groups) ? groups : []).map(normalizeGroupPresentation);
  const nextComponents = (Array.isArray(components) ? components : []).map(component => ({ ...component }));
  const hierarchy = buildGroupHierarchy(nextGroups, nextComponents);
  const componentById = new Map(nextComponents.map(component => [String(component.id), component]));
  const groupById = new Map(nextGroups.map(group => [String(group.id), group]));
  const depth = id => hierarchy.depthById.get(String(id)) ?? 0;

  // Children are laid out first; parent layouts then position each child as a
  // single item, including its independent manual surface and nested frames.
  for (const group of [...nextGroups].sort((a, b) => depth(b.id) - depth(a.id))) {
    if (group.layoutMode === "free") continue;

    const directComponents = hierarchy.directComponents.get(String(group.id)) ?? [];
    const childGroups = hierarchy.children.get(String(group.id)) ?? [];
    const currentBoundsById = getGroupBoundsMap(nextGroups, nextComponents, hierarchy);
    const items = [
      ...directComponents.map(id => ({
        type: "component",
        id: String(id),
        bounds: componentById.get(String(id)) ?? null
      })),
      ...childGroups.map(id => ({
        type: "group",
        id: String(id),
        bounds: currentBoundsById.get(String(id)) ?? null
      }))
    ].filter(item => item.bounds);

    if (!items.length) continue;

    const gap = group.gap;
    const padding = group.padding;
    const headerHeight = group.showHeader ? 28 : 0;
    const left = items.reduce((min, item) => Math.min(min, item.bounds.x), Infinity);
    const top = items.reduce((min, item) => Math.min(min, item.bounds.y), Infinity);
    group.layoutOrigin ??= { x: left, y: top };

    const startX = (Number(group.layoutOrigin.x) || 0) + padding;
    const startY = (Number(group.layoutOrigin.y) || 0) + padding + headerHeight;

    const move = (item, x, y) => {
      const deltaX = x - item.bounds.x;
      const deltaY = y - item.bounds.y;
      const ids = item.type === "component"
        ? [item.id]
        : (hierarchy.descendants.get(item.id) ?? []);

      for (const id of ids) {
        const component = componentById.get(String(id));
        if (!component) continue;
        component.x = Math.round((Number(component.x) || 0) + deltaX);
        component.y = Math.round((Number(component.y) || 0) + deltaY);
      }

      if (item.type === "group") {
        translateNestedGroupFrames(item.id, deltaX, deltaY, hierarchy, groupById);
      }
      item.bounds = { ...item.bounds, x, y };
    };

    if (group.layoutMode === "horizontal") {
      const maxHeight = items.reduce((max, item) => Math.max(max, item.bounds.h), 0);
      let x = startX;
      for (const item of items) {
        move(item, x, startY + alignedOffset(item.bounds.h, maxHeight, group.align));
        x += item.bounds.w + gap;
      }
    } else if (group.layoutMode === "vertical") {
      const maxWidth = items.reduce((max, item) => Math.max(max, item.bounds.w), 0);
      let y = startY;
      for (const item of items) {
        move(item, startX + alignedOffset(item.bounds.w, maxWidth, group.align), y);
        y += item.bounds.h + gap;
      }
    } else {
      const columns = Math.min(group.columns, items.length);
      const rows = Math.ceil(items.length / columns);
      const columnWidths = Array.from({ length: columns }, (_, column) =>
        items.reduce((max, item, index) => index % columns === column ? Math.max(max, item.bounds.w) : max, 0)
      );
      const rowHeights = Array.from({ length: rows }, (_, row) =>
        items.slice(row * columns, (row + 1) * columns).reduce((max, item) => Math.max(max, item.bounds.h), 0)
      );
      const columnX = [];
      const rowY = [];
      let x = startX, y = startY;
      for (let column = 0; column < columns; column++) {
        columnX[column] = x;
        x += columnWidths[column] + gap;
      }
      for (let row = 0; row < rows; row++) {
        rowY[row] = y;
        y += rowHeights[row] + gap;
      }
      items.forEach((item, index) => {
        const column = index % columns;
        const row = Math.floor(index / columns);
        move(
          item,
          columnX[column] + alignedOffset(item.bounds.w, columnWidths[column], group.align),
          rowY[row] + alignedOffset(item.bounds.h, rowHeights[row], group.align)
        );
      });
    }
  }

  return { groups: nextGroups, components: nextComponents };
}
