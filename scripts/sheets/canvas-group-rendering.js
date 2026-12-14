import { updateCanvasConnectedCorners, observeCanvasConnectedCorners } from "./canvas-connected-corners.js";
import { buildGroupHierarchy, getEffectiveGroupFlags } from "../core/group-hierarchy.js";
import { computeGroupFrames } from "../core/group-geometry.js";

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
  if (!canvas) return { rendered: 0, groups: [], hierarchy: null, membersByGroupId: new Map(), groupSurfacesById: new Map() };
  canvas.querySelectorAll(".nexus-group-surface").forEach(surface => surface.remove());
  const components = [...canvas.querySelectorAll(".nexus-component")];
  const groups = Array.isArray(sheet?._currentLayout?.groups) ? sheet._currentLayout.groups : [];
  sheet._activeGroups = groups;
  const hierarchy = buildGroupHierarchy(groups, components.map(element => ({ id: element.dataset.id })));
  const elementById = new Map(components.map(element => [String(element.dataset.id), element]));
  const membersByGroupId = new Map([...hierarchy.descendants].map(([id, ids]) => [
    String(id), ids.map(componentId => elementById.get(String(componentId))).filter(Boolean)
  ]));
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
    component.style.setProperty("--nexus-group-bg", owner.backgroundColor ?? sheet._currentLayout?.cardColor ?? "#273443");
    component.style.setProperty("--nexus-group-border", owner.borderColor ?? "#52647b");
    component.style.setProperty("--nexus-group-radius", `${Math.min(32,Math.max(0,Number(owner.borderRadius??8)||0))}px`);
  }
  sheet._groupHierarchy = hierarchy;
  // Reuse the canonical depth index built by buildGroupHierarchy. Walking
  // parent chains here for every group made deep layouts quadratic.
  // The renderer owns only DOM geometry; persisted group objects remain untouched.
  const depthOf = id => hierarchy.depthById.get(String(id)) ?? 0;
  const maxDepth = groups.reduce((max, group) => Math.max(max, depthOf(group.id)), 0);
  const ordered = [...groups].sort((a, b) => depthOf(a.id) - depthOf(b.id));
  const surfaces = new Map();
  const geometryComponents = components.map(element => ({
    id: String(element.dataset.id),
    ...getElementRect(element),
    hidden: !!element.hidden
  }));
  const { frames: groupFrames } = computeGroupFrames(groups, geometryComponents);
  for (const group of ordered) {
    const ids = hierarchy.descendants.get(String(group.id)) ?? [];
    const members = ids.map(id => elementById.get(String(id))).filter(element => element && !element.hidden);
    const frame = groupFrames.get(String(group.id));
    // Content groups without visible content have no surface. Fixed groups,
    // however, own a Canvas-space frame and must remain renderable when empty.
    if (!frame) continue;
    const { x, y, w, h } = frame;
    const surface = document.createElement("div");
    surface.className = "nexus-group-surface";
    surface.classList.add("is-" + (["folder","container","section"].includes(group.kind) ? group.kind : "container"));
    const effectiveState = getEffectiveGroupFlags(group.id, hierarchy);
    if (effectiveState.hidden) surface.classList.add("is-layer-hidden");
    if (effectiveState.locked) surface.classList.add("is-locked");
    if (sheet._mode !== "edit") surface.classList.add("is-static");
    surface.dataset.groupId = String(group.id);
    surface.dataset.groupDepth = String(depthOf(group.id));
    if (depthOf(group.id) > 0) surface.classList.add("is-nested");
    surface.style.setProperty("--nexus-group-outline-offset", `${(maxDepth-depthOf(group.id))*2}px`);
    surface.setAttribute("role", "group");
    surface.setAttribute("aria-label", String(group.title ?? group.name ?? "Grupo").slice(0, 48));
    surface.hidden = effectiveState.hidden;
    const memberBaseZ = members.reduce((minimum, element) =>
      Math.min(minimum, readDimension(element.style.zIndex, 1)), Infinity);
    const baseZ = Number.isFinite(memberBaseZ) ? memberBaseZ : readDimension(group.z, 1);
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
    if (sheet._mode === "edit") {
      const groupLabel = String(group.title ?? group.name ?? "Grupo").slice(0, 48);
      for (const direction of ["n", "ne", "e", "se", "s", "sw", "w", "nw"]) {
        const handle = document.createElement("button");
        handle.type = "button";
        handle.className = "nexus-group-resize-handle";
        handle.dataset.groupId = String(group.id);
        handle.dataset.direction = direction;
        handle.setAttribute("aria-label", `Redimensionar ${groupLabel}: ${direction}`);
        handle.setAttribute("title", `Redimensionar ${groupLabel}`);
        handle.disabled = !!effectiveState.locked;
        surface.append(handle);
      }
    }
    canvas.append(surface);
    surfaces.set(String(group.id), surface);
  }
  sheet._groupSurfaces = surfaces;
  updateCanvasConnectedCorners(canvas);
  observeCanvasConnectedCorners(canvas);
  return { rendered: surfaces.size, groups, hierarchy, membersByGroupId, groupSurfacesById: surfaces };
}
