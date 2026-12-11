import { updateCanvasConnectedCorners, observeCanvasConnectedCorners } from "./canvas-connected-corners.js";
import { buildGroupHierarchy, getGroupContainerPlan } from "../core/group-hierarchy.js";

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
 * Reconciles the Canvas DOM with the persisted group tree.
 * Group wrappers contain direct members and nested group wrappers. All wrappers
 * share the Canvas coordinate plane to preserve legacy persisted x/y/w/h values.
 */
export function renderCanvasGroups(sheet, root) {
  const canvas = root?.querySelector?.(".nexus-canvas");
  if (!canvas) return {
    rendered: 0, groups: [], hierarchy: null,
    membersByGroupId: new Map(), groupSurfacesById: new Map(), groupContainersById: new Map()
  };

  // Keep existing card nodes, listeners and field state while rebuilding the tree.
  const components = [...canvas.querySelectorAll(".nexus-component")];
  for (const component of components) canvas.append(component);
  const previousContainers = [...canvas.querySelectorAll(".nexus-group-container")];
  for (const container of previousContainers) container.remove();
  canvas.querySelectorAll(".nexus-group-surface").forEach(surface => surface.remove());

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
    component.style.setProperty("--nexus-group-radius", `${Math.min(32, Math.max(0, Number(owner.borderRadius ?? 8) || 0))}px`);
  }

  sheet._groupHierarchy = hierarchy;
  const plan = getGroupContainerPlan(hierarchy);
  const groupContainersById = new Map();
  const groupSurfacesById = new Map();
  const depthOf = id => hierarchy.depthById.get(String(id)) ?? 0;
  const maxDepth = groups.reduce((max, group) => Math.max(max, depthOf(group.id)), 0);

  for (const entry of plan) {
    const id = entry.id;
    const group = hierarchy.groupById.get(id);
    if (!group) continue;

    const container = document.createElement("div");
    container.className = "nexus-group-container";
    container.classList.add("is-" + (["folder", "container", "section"].includes(group.kind) ? group.kind : "container"));
    container.dataset.groupId = id;
    container.dataset.groupParentId = entry.parentGroupId;
    container.dataset.groupDepth = String(entry.depth);
    container.setAttribute("role", "group");
    container.setAttribute("aria-label", String(group.name ?? group.title ?? "Grupo"));
    container.hidden = !!group.hidden;
    if (group.locked) container.classList.add("is-locked");

    const descendantIds = hierarchy.descendants.get(String(group.id)) ?? [];
    const members = descendantIds.map(componentId => elementById.get(String(componentId))).filter(element => element && !element.hidden);
    if (members.length) {
      const rects = members.map(getElementRect);
      const bounds = rects.reduce((result, rect) => ({
        left: Math.min(result.left, rect.x),
        top: Math.min(result.top, rect.y),
        right: Math.max(result.right, rect.x + rect.w),
        bottom: Math.max(result.bottom, rect.y + rect.h)
      }), { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
      const { left: x, top: y, right, bottom } = bounds;

      const surface = document.createElement("div");
      surface.className = "nexus-group-surface";
      surface.classList.add("is-" + (["folder", "container", "section"].includes(group.kind) ? group.kind : "container"));
      if (group.hidden) surface.classList.add("is-layer-hidden");
      if (group.locked) surface.classList.add("is-locked");
      if (sheet._mode !== "edit") surface.classList.add("is-static");
      if (depthOf(group.id) > 0) surface.classList.add("is-nested");
      surface.dataset.groupId = id;
      surface.dataset.groupDepth = String(entry.depth);
      surface.style.setProperty("--nexus-group-outline-offset", `${(maxDepth - entry.depth) * 2}px`);
      surface.setAttribute("aria-hidden", "true");
      surface.hidden = !!group.hidden;

      const baseZ = members.reduce((minimum, element) =>
        Math.min(minimum, readDimension(element.style.zIndex, 1)), Infinity);
      Object.assign(surface.style, {
        left: `${x}px`, top: `${y}px`,
        width: `${right - x}px`, height: `${bottom - y}px`,
        zIndex: String(Math.max(0, baseZ - 1))
      });

      const radius = Number(group.borderRadius ?? 8);
      const safeRadius = Number.isFinite(radius) ? Math.min(32, Math.max(0, radius)) : 8;
      surface.style.setProperty("--nexus-group-bg", group.backgroundColor ?? sheet._currentLayout?.cardColor ?? "#273443");
      surface.style.setProperty("--nexus-group-border", group.borderColor ?? "#52647b");
      surface.style.setProperty("--nexus-group-radius", `${safeRadius}px`);
      if (group.kind === "section" || group.showHeader === true) {
        const heading = document.createElement("div");
        heading.className = "nexus-group-heading";
        const title = document.createElement("span");
        title.textContent = String(group.title ?? group.name ?? "Grupo").slice(0, 48);
        heading.append(title);
        surface.append(heading);
      }
      container.append(surface);
      groupSurfacesById.set(id, surface);
    }

    const parentContainer = groupContainersById.get(entry.parentGroupId);
    (parentContainer ?? canvas).append(container);
    groupContainersById.set(id, container);

    for (const componentId of entry.componentIds) {
      const component = elementById.get(String(componentId));
      if (component) container.append(component);
    }
  }

  sheet._groupContainers = groupContainersById;
  sheet._groupSurfaces = groupSurfacesById;
  updateCanvasConnectedCorners(canvas);
  observeCanvasConnectedCorners(canvas);
  return { rendered: groupSurfacesById.size, groups, hierarchy, membersByGroupId, groupSurfacesById, groupContainersById };
}
