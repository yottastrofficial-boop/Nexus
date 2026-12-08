import { updateCanvasConnectedCorners, observeCanvasConnectedCorners } from "./canvas-connected-corners.js";
import { buildGroupHierarchy } from "../core/group-hierarchy.js";
import { getGroupBoundsMap } from "../core/group-geometry.js";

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
  // Layouts antigos podem conter wrappers reais. Normalize-os para o modelo
  // atual (componentes como filhos diretos do Canvas) antes de desenhar superfícies.
  canvas.querySelectorAll(".nexus-group-container").forEach(container => {
    container.querySelectorAll(".nexus-component").forEach(component => canvas.append(component));
    container.remove();
  });
  canvas.querySelectorAll(".nexus-group-surface").forEach(surface => surface.remove());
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
    component.style.setProperty("--nexus-group-bg",owner.backgroundColor ?? "var(--nexus-component-containers-background,var(--nexus-panel-card,#273443))");
    component.style.setProperty("--nexus-group-border", owner.borderColor ?? "var(--nexus-component-containers-border,var(--nexus-panel-border,#52647b))");
    component.style.setProperty("--nexus-group-radius", `${Math.min(32,Math.max(0,Number(owner.borderRadius??8)||0))}px`);
  }
  sheet._groupHierarchy = hierarchy;
  const elementById = new Map(components.map(element => [String(element.dataset.id), element]));
  // Reuse the canonical depth index and resolve nested frames from leaves upward.
  const depthOf = id => hierarchy.depthById.get(String(id)) ?? 0;
  const maxDepth = groups.reduce((max, group) => Math.max(max, depthOf(group.id)), 0);
  const ordered = [...groups].sort((a, b) => depthOf(a.id) - depthOf(b.id));
  const geometryComponents = components.map(element => ({ id:element.dataset.id, ...getElementRect(element), hidden:element.hidden }));
  const boundsById = getGroupBoundsMap(groups, geometryComponents, hierarchy, { visibleOnly:true });
  const surfaces = new Map();
  const membersByGroupId = new Map(groups.map(group => [
    String(group.id),
    (hierarchy.descendants.get(String(group.id)) ?? []).map(id => elementById.get(String(id))).filter(Boolean)
  ]));
  for (const group of ordered) {
    const ids = hierarchy.descendants.get(String(group.id)) ?? [];
    const members = ids.map(id => elementById.get(String(id))).filter(element => element && !element.hidden);
    const bounds = boundsById.get(String(group.id));
    if (!members.length || !bounds) continue;
    Object.assign(group, bounds);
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
    surface.setAttribute("role", "group");
    surface.setAttribute("aria-label", `Grupo ${String(group.name ?? "sem nome").slice(0,48)}`);
    const selectedGroupIds = sheet._selectedGroupIds ?? new Set();
    if (String(sheet._selectedGroupId ?? "") === String(group.id) || selectedGroupIds.has(String(group.id))) {
      surface.classList.add("is-selected");
    }
    surface.hidden = !!group.hidden;
    const baseZ = members.reduce((min, element) => Math.min(min, readDimension(element.style.zIndex, 1)), Infinity);
    Object.assign(surface.style, {
      left: `${bounds.x}px`, top: `${bounds.y}px`, width: `${bounds.w}px`, height: `${bounds.h}px`,
      zIndex: String(Math.max(0, baseZ - 1))
    });
    const radius = Number(group.borderRadius);
    const safeRadius = Number.isFinite(radius) ? `${Math.min(32, Math.max(0, radius))}px` : "var(--nexus-component-containers-radius,var(--nexus-radius-panel,8px))";
    surface.style.setProperty("--nexus-group-bg", group.backgroundColor ?? "var(--nexus-component-containers-background,var(--nexus-panel-card,#273443))");
    surface.style.setProperty("--nexus-group-border", group.borderColor ?? "var(--nexus-component-containers-border,var(--nexus-panel-border,#52647b))");
    surface.style.setProperty("--nexus-group-radius", safeRadius);
    if(group.kind==="section"||group.showHeader===true){const heading=document.createElement("div");heading.className="nexus-group-heading";const title=document.createElement("span");title.textContent=String(group.title??group.name??"Grupo").slice(0,48);heading.append(title);surface.append(heading);}
    canvas.append(surface);
    surfaces.set(String(group.id), surface);
  }
  sheet._groupSurfaces = surfaces;
  updateCanvasConnectedCorners(canvas);
  observeCanvasConnectedCorners(canvas);
  return { rendered: surfaces.size, groups, hierarchy, membersByGroupId, surfaces };
}
