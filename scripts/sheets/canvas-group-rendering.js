import { updateCanvasConnectedCorners, observeCanvasConnectedCorners } from "./canvas-connected-corners.js";
import { buildGroupHierarchy } from "../core/group-hierarchy.js";
import { getCanvasRelativeBounds, getGroupBoundsMap } from "../core/group-geometry.js";

const readDimension = (value, fallback = 0) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const getElementRect = (element, canvas) => getCanvasRelativeBounds(element, canvas);

/**
 * Reorders reused surfaces on every render. DOM insertion history is not a
 * reliable hierarchy: a newly created parent may otherwise paint over older
 * child surfaces when their z-index values are equal.
 */
export function orderGroupSurfaces(canvas, groups = [], hierarchy, surfaces = new Map()) {
  const depthOf = id => hierarchy?.depthById?.get(String(id)) ?? 0;
  const ordered = [...groups]
    .map((group, index) => ({ group, index }))
    .sort((a, b) => depthOf(a.group.id) - depthOf(b.group.id) || a.index - b.index)
    .map(entry => entry.group);
  const entries = ordered
    .map(group => ({ id: String(group.id), surface: surfaces.get(String(group.id)) }))
    .filter(entry => entry.surface);
  const desiredSurfaces = entries.map(entry => entry.surface);
  const desiredSet = new Set(desiredSurfaces);
  const currentSurfaces = [...(canvas?.children ?? [])]
    .filter(surface => desiredSet.has(surface));
  const alreadyOrdered = currentSurfaces.length === desiredSurfaces.length
    && currentSurfaces.every((surface, index) => surface === desiredSurfaces[index])
    && desiredSurfaces.every(surface => surface.parentElement === canvas);

  // Moving an already-correct node still emits childList mutations. Avoid
  // touching the DOM unless the active surfaces are missing or out of order.
  if (!alreadyOrdered) {
    for (const surface of desiredSurfaces) canvas?.append?.(surface);
  }
  return entries.map(entry => entry.id);
}

/**
 * Draws independent group surfaces. Components remain direct Canvas children:
 * nested groups therefore never reparent, resize, or consume layout spacing.
 */
export function cleanupCanvasGroupGeometry(sheet) {
  if (!sheet) return;
  const cleanup = sheet._groupGeometryCleanup;
  try {
    if (typeof cleanup === "function") cleanup.call(sheet);
    else sheet._groupGeometryObserver?.disconnect?.();
  } finally {
    sheet._groupGeometryCleanup = null;
    sheet._groupGeometryObserver = null;
  }
}

export function renderCanvasGroups(sheet, root) {
  // Always retire the previous observer before replacing its DOM references.
  // This also covers sheet teardown and renders where the Canvas disappeared.
  cleanupCanvasGroupGeometry(sheet);
  const canvas = root?.querySelector?.(".nexus-canvas");
  if (!canvas) return { rendered: 0, groups: [] };
  // Layouts antigos podem conter wrappers reais. Normalize-os para o modelo
  // atual (componentes como filhos diretos do Canvas) antes de desenhar superfícies.
  canvas.querySelectorAll(".nexus-group-container").forEach(container => {
    container.querySelectorAll(".nexus-component").forEach(component => canvas.append(component));
    container.remove();
  });
  const existingSurfaces = new Map([...canvas.querySelectorAll(".nexus-group-surface")].map(surface => [String(surface.dataset.groupId), surface]));
  const components = [...canvas.querySelectorAll(".nexus-component")];
  const groups = Array.isArray(sheet?._currentLayout?.groups) ? sheet._currentLayout.groups : [];
  const activeGroupIds = new Set(groups.map(group => String(group.id)));
  for (const [id, surface] of existingSurfaces) if (!activeGroupIds.has(id)) surface.remove();
  sheet._activeGroups = groups;
  const hierarchy = buildGroupHierarchy(groups, components.map(element => ({ id: element.dataset.id })));
  for (const component of components) {
    component.classList.remove("is-group-member", "is-group-inspecting", "is-group-related", "is-group-selection-member", "is-group-hidden", "is-group-locked");
    delete component.dataset.groupId;
    component.style.removeProperty("--nexus-group-bg");
    component.style.removeProperty("--nexus-group-border");
    component.style.removeProperty("--nexus-group-radius");
    const componentId = String(component.dataset.id);
    component.classList.toggle("is-group-hidden", hierarchy.componentHiddenByGroup.get(componentId) === true);
    component.classList.toggle("is-group-locked", hierarchy.componentLockedByGroup.get(componentId) === true);
    const ownerId = hierarchy.componentOwner.get(componentId);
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
  const geometryComponents = components.map(element => ({ id:element.dataset.id, ...getElementRect(element, canvas), hidden:element.hidden }));
  const boundsById = getGroupBoundsMap(groups, geometryComponents, hierarchy, { visibleOnly:true });
  const surfaces = new Map();
  const structuralMembersByGroupId = new Map(groups.map(group => [
    String(group.id),
    (hierarchy.descendants.get(String(group.id)) ?? []).map(id => elementById.get(String(id))).filter(Boolean)
  ]));
  const membersByGroupId = new Map(groups.map(group => [
    String(group.id),
    (structuralMembersByGroupId.get(String(group.id)) ?? []).filter(element => !element.hidden && !element.classList.contains("is-group-hidden"))
  ]));
  for (const group of ordered) {
    const ids = hierarchy.descendants.get(String(group.id)) ?? [];
    const members = ids.map(id => elementById.get(String(id))).filter(element => element && !element.hidden && !element.classList.contains("is-group-hidden"));
    const bounds = boundsById.get(String(group.id));
    if (!members.length || !bounds) continue;
    Object.assign(group, bounds);
    const surface = existingSurfaces.get(String(group.id)) ?? document.createElement("div");
    surface.classList.add("nexus-group-surface");
    const kindClass = ["folder","container","section"].includes(group.kind) ? group.kind : "container";
    for (const kind of ["folder","container","section"]) surface.classList.toggle("is-" + kind, kind === kindClass);
    surface.classList.toggle("is-layer-hidden", hierarchy.effectiveHiddenById.get(String(group.id)) === true);
    surface.classList.toggle("is-locked", hierarchy.effectiveLockedById.get(String(group.id)) === true);
    surface.classList.toggle("is-static", sheet._mode !== "edit");
    surface.dataset.groupId = String(group.id);
    surface.dataset.parentGroupId = String(hierarchy.parentById.get(String(group.id)) ?? "");
    surface.dataset.groupDepth = String(depthOf(group.id));
    if (depthOf(group.id) > 0) surface.classList.add("is-nested");
    else surface.classList.remove("is-nested");
    surface.style.setProperty("--nexus-group-outline-offset", `${(maxDepth-depthOf(group.id))*2}px`);
    surface.setAttribute("role", "group");
    surface.setAttribute("aria-label", `Grupo ${String(group.name ?? "sem nome").slice(0,48)}`);
    const selectedGroupIds = sheet._selectedGroupIds ?? new Set();
    surface.classList.toggle("is-selected", String(sheet._selectedGroupId ?? "") === String(group.id) || selectedGroupIds.has(String(group.id)));
    surface.hidden = hierarchy.effectiveHiddenById.get(String(group.id)) === true;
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
    const headingText = String(group.title ?? group.name ?? "Grupo").slice(0,48);
    let heading = surface.querySelector(".nexus-group-heading");
    if (group.kind === "section" || group.showHeader === true) {
      if (!heading) { heading = document.createElement("div"); heading.className = "nexus-group-heading"; surface.append(heading); }
      let title = heading.querySelector("span");
      if (!title) { title = document.createElement("span"); heading.append(title); }
      if (title.textContent !== headingText) title.textContent = headingText;
    } else heading?.remove();
    surfaces.set(String(group.id), surface);
  }
  // Enforce ancestor-before-descendant paint order even for reused DOM nodes.
  orderGroupSurfaces(canvas, groups, hierarchy, surfaces);
  for (const [id, surface] of existingSurfaces) if (!surfaces.has(id)) surface.remove();
  sheet._groupSurfaces = surfaces;

  // Recalculate frames whenever a component's actual rendered dimensions
  // change. This covers content updates, font loading and initial layout
  // finalization without requiring a manual move/resize gesture.
  const refreshGeometry = () => {
    const measured = components.map(element => ({
      id: element.dataset.id,
      ...getElementRect(element, canvas),
      hidden: element.hidden
    }));
    const nextBounds = getGroupBoundsMap(groups, measured, hierarchy, { visibleOnly: true });
    for (const group of groups) {
      const bounds = nextBounds.get(String(group.id));
      if (!bounds) continue;
      Object.assign(group, bounds);
      const surface = surfaces.get(String(group.id));
      if (surface) Object.assign(surface.style, {
        left: `${bounds.x}px`,
        top: `${bounds.y}px`,
        width: `${bounds.w}px`,
        height: `${bounds.h}px`
      });
    }
    updateCanvasConnectedCorners(canvas);
  };

  let geometryFrame = 0;
  const scheduleGeometryRefresh = () => {
    if (geometryFrame || typeof requestAnimationFrame !== "function") return;
    geometryFrame = requestAnimationFrame(() => {
      geometryFrame = 0;
      refreshGeometry();
    });
  };
  const geometryObserver = groups.length && components.length && typeof ResizeObserver === "function"
    ? new ResizeObserver(scheduleGeometryRefresh)
    : null;
  for (const component of components) geometryObserver?.observe(component);
  sheet._groupGeometryObserver = geometryObserver;
  const cleanupGeometry = () => {
    geometryObserver?.disconnect();
    if (geometryFrame && typeof cancelAnimationFrame === "function") cancelAnimationFrame(geometryFrame);
    geometryFrame = 0;
    if (sheet._groupGeometryObserver === geometryObserver) sheet._groupGeometryObserver = null;
    if (sheet._groupGeometryCleanup === cleanupGeometry) sheet._groupGeometryCleanup = null;
  };
  sheet._groupGeometryCleanup = cleanupGeometry;
  // The extra frame catches dimensions finalized immediately after the sheet
  // render, while keeping persistence out of the observer lifecycle.
  if (geometryObserver) scheduleGeometryRefresh();

  updateCanvasConnectedCorners(canvas);
  observeCanvasConnectedCorners(canvas);
  return { rendered: surfaces.size, groups, hierarchy, membersByGroupId, structuralMembersByGroupId, surfaces };
}
