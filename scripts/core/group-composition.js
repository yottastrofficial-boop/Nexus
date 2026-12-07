import { buildGroupHierarchy } from "./group-hierarchy.js";
import { resolveGroupFrameRect } from "./group-frame-geometry.js";
export const GROUP_LAYOUT_MODES = Object.freeze(["free","horizontal","vertical","grid"]);
export const GROUP_KINDS = Object.freeze(["folder","container","section"]);

export function normalizeGroupPresentation(group = {}) {
  const kind = GROUP_KINDS.includes(group.kind) ? group.kind : "container";
  return {
    ...group, kind,
    layoutMode: GROUP_LAYOUT_MODES.includes(group.layoutMode) ? group.layoutMode : "free",
    gap: group.gap === undefined ? 8 : Math.min(120,Math.max(0,Number(group.gap)||0)),
    padding: group.padding === undefined ? 8 : Math.min(120,Math.max(0,Number(group.padding)||0)),
    columns: Math.min(12,Math.max(1,Math.trunc(Number(group.columns)||2))),
    align: ["start","center","end"].includes(group.align) ? group.align : "start",
    showHeader: group.showHeader === undefined ? kind === "section" : group.showHeader === true,
    title: String(group.title ?? group.name ?? "Grupo").slice(0,48)
  };
}
const getBounds = (groupId, tree, componentMap, groupBounds) => {
  const id = String(groupId);
  const group = tree.groupById.get(id);
  if (!group) return null;

  const memberRects = (tree.descendants.get(id) ?? [])
    .map(memberId => componentMap.get(String(memberId)))
    .filter(Boolean)
    .map(component => ({
      x: Number(component.x) || 0,
      y: Number(component.y) || 0,
      w: Math.max(1, Number(component.w) || 1),
      h: Math.max(1, Number(component.h) || 1)
    }));
  const childFrames = (tree.children.get(id) ?? [])
    .map(childId => groupBounds.get(String(childId)))
    .filter(Boolean);

  return resolveGroupFrameRect(group, [...memberRects, ...childFrames]);
};
const shiftGroupSubtree=(groupId,dx,dy,tree)=>{
  const stack=[String(groupId)],visited=new Set();
  while(stack.length){
    const id=stack.pop();if(!id||visited.has(id))continue;visited.add(id);
    const group=tree.groupById.get(id);if(!group)continue;
    if(group.boundsMode==="manual"&&[group.x,group.y,group.w,group.h].every(v=>Number.isFinite(Number(v)))&&Number(group.w)>0&&Number(group.h)>0){
      group.x=Number(group.x)+dx;group.y=Number(group.y)+dy;
    }
    if(group.layoutOrigin&&Number.isFinite(Number(group.layoutOrigin.x))&&Number.isFinite(Number(group.layoutOrigin.y))){
      group.layoutOrigin={x:Number(group.layoutOrigin.x)+dx,y:Number(group.layoutOrigin.y)+dy};
    }
    for(const childId of tree.children.get(id)??[])stack.push(String(childId));
  }
};
export function applyGroupLayouts(groups = [], components = []) {
  const nextGroups = (Array.isArray(groups) ? groups : []).map(normalizeGroupPresentation);
  const nextComponents = (Array.isArray(components) ? components : []).map(component => ({ ...component }));
  const tree = buildGroupHierarchy(nextGroups, nextComponents);
  const componentMap = new Map(nextComponents.map(component => [String(component.id), component]));
  const groupBounds = new Map();
  const depth = id => tree.depthById.get(String(id)) ?? 0;
  const orderedGroups = [...nextGroups].sort((a, b) => depth(b.id) - depth(a.id));

  for (const group of orderedGroups) {
    const groupId = String(group.id);
    const directIds = tree.directComponents.get(groupId) ?? [];
    const childIds = tree.children.get(groupId) ?? [];

    if (group.layoutMode !== "free") {
      const items = [
        ...directIds.map(id => {
          const component = componentMap.get(String(id));
          return component ? {
            type: "component",
            id: String(id),
            bounds: {
              x: Number(component.x) || 0,
              y: Number(component.y) || 0,
              w: Math.max(1, Number(component.w) || 1),
              h: Math.max(1, Number(component.h) || 1)
            }
          } : null;
        }),
        ...childIds.map(id => ({
          type: "group",
          id: String(id),
          bounds: getBounds(id, tree, componentMap, groupBounds)
        }))
      ].filter(item => item?.bounds);

      if (items.length) {
        const gap = group.gap;
        const padding = group.padding;
        const header = group.showHeader ? 28 : 0;
        if (!group.layoutOrigin
          || !Number.isFinite(Number(group.layoutOrigin.x))
          || !Number.isFinite(Number(group.layoutOrigin.y))) {
          group.layoutOrigin = items.reduce((origin, item) => ({
            x: Math.min(origin.x, item.bounds.x),
            y: Math.min(origin.y, item.bounds.y)
          }), { x: Infinity, y: Infinity });
        }

        const startX = Number(group.layoutOrigin.x) + padding;
        const startY = Number(group.layoutOrigin.y) + padding + header;
        const move = (item, x, y) => {
          const dx = x - item.bounds.x;
          const dy = y - item.bounds.y;

          if (item.type === "component") {
            const component = componentMap.get(item.id);
            if (component) {
              component.x = Math.round((Number(component.x) || 0) + dx);
              component.y = Math.round((Number(component.y) || 0) + dy);
            }
          } else {
            for (const componentId of tree.descendants.get(item.id) ?? []) {
              const component = componentMap.get(String(componentId));
              if (component) {
                component.x = Math.round((Number(component.x) || 0) + dx);
                component.y = Math.round((Number(component.y) || 0) + dy);
              }
            }
            shiftGroupSubtree(item.id, dx, dy, tree);
          }

          item.bounds = { ...item.bounds, x, y };
          if (item.type === "group") groupBounds.set(item.id, { ...item.bounds });
        };

        if (group.layoutMode === "horizontal") {
          const maxHeight = items.reduce((max, item) => Math.max(max, item.bounds.h), 0);
          let x = startX;
          for (const item of items) {
            const offsetY = group.align === "center"
              ? (maxHeight - item.bounds.h) / 2
              : group.align === "end" ? maxHeight - item.bounds.h : 0;
            move(item, x, startY + offsetY);
            x += item.bounds.w + gap;
          }
        } else if (group.layoutMode === "vertical") {
          const maxWidth = items.reduce((max, item) => Math.max(max, item.bounds.w), 0);
          let y = startY;
          for (const item of items) {
            const offsetX = group.align === "center"
              ? (maxWidth - item.bounds.w) / 2
              : group.align === "end" ? maxWidth - item.bounds.w : 0;
            move(item, startX + offsetX, y);
            y += item.bounds.h + gap;
          }
        } else {
          const columns = Math.min(group.columns, items.length);
          const rows = Math.ceil(items.length / columns);
          const widths = Array.from({ length: columns }, (_, column) =>
            items.reduce((max, item, index) =>
              index % columns === column ? Math.max(max, item.bounds.w) : max, 0)
          );
          const heights = Array.from({ length: rows }, (_, row) =>
            items.slice(row * columns, (row + 1) * columns)
              .reduce((max, item) => Math.max(max, item.bounds.h), 0)
          );
          const xPositions = [];
          const yPositions = [];
          let x = startX;
          let y = startY;

          for (let column = 0; column < columns; column++) {
            xPositions[column] = x;
            x += widths[column] + gap;
          }
          for (let row = 0; row < rows; row++) {
            yPositions[row] = y;
            y += heights[row] + gap;
          }

          items.forEach((item, index) => {
            const column = index % columns;
            const row = Math.floor(index / columns);
            const offsetX = group.align === "center"
              ? (widths[column] - item.bounds.w) / 2
              : group.align === "end" ? widths[column] - item.bounds.w : 0;
            const offsetY = group.align === "center"
              ? (heights[row] - item.bounds.h) / 2
              : group.align === "end" ? heights[row] - item.bounds.h : 0;
            move(item, xPositions[column] + offsetX, yPositions[row] + offsetY);
          });
        }
      }
    }

    const frame = getBounds(groupId, tree, componentMap, groupBounds);
    if (frame) groupBounds.set(groupId, frame);
  }

  return { groups: nextGroups, components: nextComponents };
}
