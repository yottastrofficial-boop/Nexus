import { updateCanvasConnectedCorners, observeCanvasConnectedCorners } from "./canvas-connected-corners.js";
import { buildGroupHierarchy } from "../core/group-hierarchy.js";

export function getCollapsedGroupVisibility(groups = [], components = [], hierarchy = buildGroupHierarchy(groups, components)) {
  const collapsedGroupIds = new Set((groups ?? [])
    .filter(group => group?.kind === "section" && group.collapsed === true && group.showHeader !== false)
    .map(group => String(group.id)));
  const hiddenGroupIds = new Set();
  const hiddenComponentIds = new Set();
  for (const group of groups ?? []) {
    let cursor = hierarchy.parentById.get(String(group.id)) ?? "";
    const visited = new Set();
    while (cursor && !visited.has(cursor)) {
      if (collapsedGroupIds.has(cursor)) { hiddenGroupIds.add(String(group.id)); break; }
      visited.add(cursor);
      cursor = hierarchy.parentById.get(cursor) ?? "";
    }
  }
  for (const component of components ?? []) {
    let cursor = hierarchy.componentOwner.get(String(component.id)) ?? "";
    const visited = new Set();
    while (cursor && !visited.has(cursor)) {
      if (collapsedGroupIds.has(cursor)) { hiddenComponentIds.add(String(component.id)); break; }
      visited.add(cursor);
      cursor = hierarchy.parentById.get(cursor) ?? "";
    }
  }
  return { collapsedGroupIds, hiddenGroupIds, hiddenComponentIds };
}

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

/**
 * Draws independent group surfaces. Components remain direct Canvas children:
 * nested groups therefore never reparent, resize, or consume layout spacing.
 */
export function renderCanvasGroups(sheet, root) {
  const canvas = root?.querySelector?.(".nexus-canvas");
  if (!canvas) return { rendered: 0, groups: [] };
  canvas.querySelectorAll(".nexus-group-surface").forEach(surface => surface.remove());
  const components = [...canvas.querySelectorAll(".nexus-component")];
  const groups = Array.isArray(sheet?._currentLayout?.groups) ? sheet._currentLayout.groups : [];
  sheet._activeGroups = groups;
  const hierarchy = buildGroupHierarchy(groups, components.map(element => ({ id: element.dataset.id })));
  const collapsedVisibility = getCollapsedGroupVisibility(groups, components.map(element => ({ id: element.dataset.id })), hierarchy);
  for (const component of components) {
    component.classList.remove("is-group-member", "is-group-inspecting", "is-group-related", "is-group-collapsed-member");
    delete component.dataset.groupId;
    component.style.removeProperty("--nexus-group-bg");
    component.style.removeProperty("--nexus-group-border");
    component.style.removeProperty("--nexus-group-radius");
    const ownerId = hierarchy.componentOwner.get(String(component.dataset.id));
    const owner = ownerId ? hierarchy.groupById.get(ownerId) : null;
    if (!owner) continue;
    if (collapsedVisibility.hiddenComponentIds.has(String(component.dataset.id))) component.classList.add("is-group-collapsed-member");
    component.dataset.groupId = ownerId;
    component.classList.add("is-group-member");
    component.style.setProperty("--nexus-group-bg",sheet._currentLayout?.cardColor??"#273443");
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
  for (const group of ordered) {
    if (collapsedVisibility.hiddenGroupIds.has(String(group.id))) continue;
    const ids = hierarchy.descendants.get(String(group.id)) ?? [];
    const members = ids.map(id => elementById.get(String(id))).filter(element => element && !element.hidden);
    if (!members.length) continue;
    const rects = members.map(getElementRect);
    const x = Math.min(...rects.map(rect => rect.x));
    const y = Math.min(...rects.map(rect => rect.y));
    const right = Math.max(...rects.map(rect => rect.x + rect.w));
    const bottom = Math.max(...rects.map(rect => rect.y + rect.h));
    const autoLayout = group.layoutMode && group.layoutMode !== "free";
    const padding = autoLayout ? Math.min(120, Math.max(0, Number(group.padding) || 0)) : 0;
    const hasHeader = group.showHeader === true;
    const originX = autoLayout && group.layoutOrigin ? Number(group.layoutOrigin.x) || 0 : x - padding;
    const originY = autoLayout && group.layoutOrigin ? Number(group.layoutOrigin.y) || 0 : y - padding - (hasHeader ? 28 : 0);
    const surfaceRight = right + padding;
    const surfaceBottom = bottom + padding;
    const collapsed = collapsedVisibility.collapsedGroupIds.has(String(group.id));
    Object.assign(group, { x: originX, y: originY, w: surfaceRight - originX, h: collapsed ? 28 + padding * 2 : surfaceBottom - originY });
    const surface = document.createElement("div");
    surface.className = "nexus-group-surface";
    surface.classList.add("is-" + (["folder","container","section"].includes(group.kind) ? group.kind : "container"));
    if (group.hidden) surface.classList.add("is-layer-hidden");
    if (group.locked) surface.classList.add("is-locked");
    if (sheet._mode !== "appearance") surface.classList.add("is-static");
    surface.dataset.groupId = String(group.id);
    surface.dataset.groupDepth = String(depthOf(group.id));
    if (depthOf(group.id) > 0) surface.classList.add("is-nested");
    surface.style.setProperty("--nexus-group-outline-offset", `${(maxDepth-depthOf(group.id))*2}px`);
    surface.setAttribute("aria-hidden", hasHeader ? "false" : "true");
    if (hasHeader) surface.setAttribute("aria-label", String(group.title ?? group.name ?? "Seção"));
    surface.hidden = !!group.hidden;
    if (collapsed) surface.classList.add("is-collapsed");
    const baseZ = Math.min(...members.map(element => readDimension(element.style.zIndex, 1)));
    Object.assign(surface.style, {
      left: `${originX}px`, top: `${originY}px`, width: `${surfaceRight - originX}px`, height: `${collapsed ? 28 + padding * 2 : surfaceBottom - originY}px`,
      zIndex: String(Math.max(0, baseZ - 1))
    });
    const radius = Number(group.borderRadius ?? 8);
    const safeRadius = Number.isFinite(radius) ? Math.min(32, Math.max(0, radius)) : 8;
    const groupBackground = typeof group.backgroundColor === "string" && group.backgroundColor.trim()
      ? group.backgroundColor.trim()
      : (sheet._currentLayout?.cardColor ?? "#273443");
    const groupBorder = typeof group.borderColor === "string" && group.borderColor.trim()
      ? group.borderColor.trim()
      : "#52647b";
    const groupBorderWidth = Number.isFinite(Number(group.borderWidth))
      ? Math.min(4, Math.max(0, Number(group.borderWidth)))
      : 1;
    surface.style.setProperty("--nexus-group-bg", groupBackground);
    surface.style.setProperty("--nexus-group-border", groupBorder);
    surface.style.setProperty("--nexus-group-radius", `${safeRadius}px`);
    surface.style.borderWidth = `${groupBorderWidth}px`;
    if (hasHeader) {
      const heading = document.createElement("div");
      heading.className = "nexus-group-heading";
      if (group.kind === "section" && sheet._mode === "appearance") {
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "nexus-group-collapse-toggle";
        toggle.dataset.groupCollapse = String(group.id);
        toggle.setAttribute("aria-expanded", String(!collapsed));
        toggle.setAttribute("aria-label", collapsed ? "Expandir seção" : "Recolher seção");
        toggle.title = collapsed ? "Expandir seção" : "Recolher seção";
        toggle.textContent = collapsed ? "▸" : "▾";
        heading.append(toggle);
      }
      const title = document.createElement("span");
      title.className = "nexus-group-heading-title";
      title.textContent = String(group.title ?? group.name ?? "Grupo").slice(0, 48);
      heading.append(title);
      surface.append(heading);
    }
    canvas.append(surface);
    surfaces.set(String(group.id), surface);
  }
  const membersByGroupId = new Map(groups.map(group => [
    String(group.id),
    (hierarchy.descendants.get(String(group.id)) ?? [])
      .map(id => elementById.get(String(id)))
      .filter(Boolean)
  ]));
  sheet._groupSurfaces = surfaces;
  updateCanvasConnectedCorners(canvas);
  observeCanvasConnectedCorners(canvas);
  return {
    rendered: surfaces.size,
    groups,
    hierarchy,
    groupSurfacesById: surfaces,
    membersByGroupId
  };
}
