import { updateCanvasConnectedCorners, observeCanvasConnectedCorners } from "./canvas-connected-corners.js";
import { buildGroupHierarchy, getEffectiveGroupState } from "../core/group-hierarchy.js";
import { getGroupSurfaceBounds } from "../core/group-geometry.js";

const readDimension = (value, fallback = 0) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const getElementRect = element => ({
  x: readDimension(element.style.left),
  y: readDimension(element.style.top),
  w: readDimension(element.style.width, element.offsetWidth),
  h: readDimension(element.style.height, element.offsetHeight)
});

const RESIZE_DIRECTIONS = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];

export function positionGroupResizeHandles(handles = [], bounds) {
  if (!bounds) return;
  const { x, y, w, h } = bounds;
  const edge = 8, corner = 12, inset = 8;
  const positions = {
    n: { left: x + inset, top: y - edge / 2, width: Math.max(0, w - inset * 2), height: edge },
    s: { left: x + inset, top: y + h - edge / 2, width: Math.max(0, w - inset * 2), height: edge },
    e: { left: x + w - edge / 2, top: y + inset, width: edge, height: Math.max(0, h - inset * 2) },
    w: { left: x - edge / 2, top: y + inset, width: edge, height: Math.max(0, h - inset * 2) },
    ne: { left: x + w - corner / 2, top: y - corner / 2, width: corner, height: corner },
    nw: { left: x - corner / 2, top: y - corner / 2, width: corner, height: corner },
    se: { left: x + w - corner / 2, top: y + h - corner / 2, width: corner, height: corner },
    sw: { left: x - corner / 2, top: y + h - corner / 2, width: corner, height: corner }
  };
  for (const handle of handles) {
    const rect = positions[handle.dataset.direction];
    if (rect) Object.assign(handle.style, Object.fromEntries(
      Object.entries(rect).map(([key, value]) => [key, `${Math.round(value)}px`])
    ));
  }
}

/**
 * Draws independent group surfaces. Components remain direct Canvas children:
 * nested groups therefore never reparent, resize, or consume layout spacing.
 */
export function renderCanvasGroups(sheet, root) {
  const canvas = root?.querySelector?.(".nexus-canvas");
  if (!canvas) return { rendered: 0, groups: [] };
  canvas.querySelectorAll(".nexus-group-surface, .nexus-group-resize-handle").forEach(surface => surface.remove());
  const components = [...canvas.querySelectorAll(".nexus-component")];
  const groups = Array.isArray(sheet?._currentLayout?.groups) ? sheet._currentLayout.groups : [];
  sheet._activeGroups = groups;
  const hierarchy = buildGroupHierarchy(groups, components.map(element => ({ id: element.dataset.id })));
  for (const component of components) {
    component.classList.remove("is-group-member", "is-group-inspecting", "is-group-related");
    delete component.dataset.groupId;
    component.style.removeProperty("--nexus-group-bg");
    component.style.removeProperty("--nexus-group-border");
    component.style.removeProperty("--nexus-group-radius");
    const ownerId = hierarchy.componentOwner.get(String(component.dataset.id));
    const owner = ownerId ? hierarchy.groupById.get(ownerId) : null;
    if (!owner) continue;
    component.dataset.groupId = ownerId;
    component.classList.add("is-group-member");
    component.style.setProperty("--nexus-group-bg",owner.backgroundColor??sheet._currentLayout?.cardColor??"#273443");
    component.style.setProperty("--nexus-group-border", owner.borderColor ?? "#52647b");
    component.style.setProperty("--nexus-group-radius", `${Math.min(32,Math.max(0,Number(owner.borderRadius??8)||0))}px`);
  }
  sheet._groupHierarchy = hierarchy;
  const elementById = new Map(components.map(element => [String(element.dataset.id), element]));
  // Reuse the canonical depth index built by buildGroupHierarchy. Walking
  // parent chains here for every group made deep layouts quadratic and the
  // spread-based Math.max could exceed the argument limit on large layouts.
  const depthOf = id => hierarchy.depthById.get(String(id)) ?? 0;
  const maxDepth = groups.reduce((max, group) => Math.max(max, depthOf(group.id)), 0);
  const ordered = [...groups].sort((a, b) => depthOf(a.id) - depthOf(b.id));
  const surfaces = new Map();
  const resizeHandles = new Map();
  for (const group of ordered) {
    const ids = hierarchy.descendants.get(String(group.id)) ?? [];
    const groupState = getEffectiveGroupState(hierarchy, group.id);
    const members = ids.map(id => elementById.get(String(id)))
      .filter(element => element && !element.hidden && !element.classList.contains("is-layer-hidden"));
    if (!members.length) continue;
    const rects = members.map(getElementRect);
    const bounds = getGroupSurfaceBounds(group, rects, sheet._currentLayout ?? {});
    if (!bounds) continue;
    const { x, y, w, h } = bounds;
    Object.assign(group, bounds);
    const surface = document.createElement("div");
    surface.className = "nexus-group-surface";
    surface.classList.add("is-" + (["folder","container","section"].includes(group.kind) ? group.kind : "container"));
    if (groupState.hidden) surface.classList.add("is-layer-hidden");
    if (groupState.locked) surface.classList.add("is-locked");
    if (group.locked) surface.classList.add("is-locked");
    if (sheet._mode !== "appearance") surface.classList.add("is-static");
    surface.dataset.groupId = String(group.id);
    const selectedMember = members.some(element => sheet._selectedIds?.has(element.dataset.id));
    if (String(sheet._selectedGroupId ?? "") === String(group.id) || selectedMember) surface.classList.add("is-selected");
    surface.dataset.groupDepth = String(depthOf(group.id));
    if (depthOf(group.id) > 0) surface.classList.add("is-nested");
    surface.style.setProperty("--nexus-group-outline-offset", `${(maxDepth-depthOf(group.id))*2}px`);
    surface.setAttribute("aria-hidden", "true");
    surface.hidden = groupState.hidden;
    const baseZ = members.reduce((minimum, element) => Math.min(minimum, readDimension(element.style.zIndex, 1)), Infinity);
    Object.assign(surface.style, {
      left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`,
      zIndex: String(Math.max(0, baseZ - 1))
    });
    const radius = Number(group.borderRadius ?? 8);
    const safeRadius = Number.isFinite(radius) ? Math.min(32, Math.max(0, radius)) : 8;
    surface.style.setProperty("--nexus-group-bg", group.backgroundColor ?? sheet._currentLayout?.cardColor ?? "#273443");
    surface.style.setProperty("--nexus-group-border", group.borderColor ?? "#52647b");
    surface.style.setProperty("--nexus-group-radius", `${safeRadius}px`);
    if(group.kind==="section"||group.showHeader===true){const heading=document.createElement("div");heading.className="nexus-group-heading";const title=document.createElement("span");title.textContent=String(group.title??group.name??"Grupo").slice(0,48);heading.append(title);surface.append(heading);}
    canvas.append(surface);
    surfaces.set(String(group.id), surface);
    if (sheet._mode === "appearance" && !groupState.hidden && !groupState.locked) {
      const handles = RESIZE_DIRECTIONS.map(direction => {
        const handle = document.createElement("i");
        handle.className = "nexus-group-resize-handle";
        handle.dataset.groupId = String(group.id);
        handle.dataset.direction = direction;
        handle.setAttribute("aria-hidden", "true");
        handle.hidden = String(sheet._selectedGroupId ?? "") !== String(group.id);
        canvas.append(handle);
        return handle;
      });
      positionGroupResizeHandles(handles, bounds);
      resizeHandles.set(String(group.id), handles);
    }
  }
  sheet._groupSurfaces = surfaces;
  sheet._groupResizeHandles = resizeHandles;
  updateCanvasConnectedCorners(canvas);
  observeCanvasConnectedCorners(canvas);
  return { rendered: surfaces.size, groups };
}
