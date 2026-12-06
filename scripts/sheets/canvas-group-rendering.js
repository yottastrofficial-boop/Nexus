import { updateCanvasConnectedCorners, observeCanvasConnectedCorners } from "./canvas-connected-corners.js";
import { buildGroupHierarchy } from "../core/group-hierarchy.js";
import { getCanvasGroupFrame, getCanvasGroupPadding } from "../core/canvas-geometry.js";

const readDimension = (value, fallback = 0) => { const parsed = Number.parseFloat(value); return Number.isFinite(parsed) ? parsed : fallback; };
const getElementRect = element => ({ x: readDimension(element.style.left), y: readDimension(element.style.top), w: readDimension(element.style.width, element.offsetWidth), h: readDimension(element.style.height, element.offsetHeight) });
const resizeDirections = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];

/** Draws independent group frames. Components remain direct Canvas children. */
export function renderCanvasGroups(sheet, root) {
  const canvas = root?.querySelector?.(".nexus-canvas");
  if (!canvas) return { rendered: 0, groups: [] };
  canvas.querySelectorAll(".nexus-group-surface").forEach(surface => surface.remove());
  const components = [...canvas.querySelectorAll(".nexus-component")];
  const groups = Array.isArray(sheet?._currentLayout?.groups) ? sheet._currentLayout.groups : [];
  sheet._activeGroups = groups;
  const hierarchy = buildGroupHierarchy(groups, components.map(element => ({ id: element.dataset.id })));
  const elementById = new Map(components.map(element => [String(element.dataset.id), element]));
  for (const component of components) {
    component.classList.remove("is-group-member", "is-group-inspecting", "is-group-related");
    delete component.dataset.groupId;
    component.style.removeProperty("--nexus-group-bg"); component.style.removeProperty("--nexus-group-border"); component.style.removeProperty("--nexus-group-radius");
    const ownerId = hierarchy.componentOwner.get(String(component.dataset.id));
    const owner = ownerId ? hierarchy.groupById.get(ownerId) : null;
    if (!owner) continue;
    component.dataset.groupId = ownerId; component.classList.add("is-group-member");
    component.style.setProperty("--nexus-group-bg", owner.backgroundColor ?? sheet._currentLayout?.cardColor ?? "#273443");
    component.style.setProperty("--nexus-group-border", owner.borderColor ?? "#52647b");
    component.style.setProperty("--nexus-group-radius", `${Math.min(32, Math.max(0, Number(owner.borderRadius ?? 8) || 0))}px`);
  }
  sheet._groupHierarchy = hierarchy;
  const depthOf = id => hierarchy.depthById.get(String(id)) ?? 0;
  const hasLockedAncestor = id => { let parent = hierarchy.parentById.get(String(id)) ?? ""; const seen = new Set(); while (parent && !seen.has(parent)) { seen.add(parent); if (hierarchy.groupById.get(parent)?.locked) return true; parent = hierarchy.parentById.get(parent) ?? ""; } return false; };
  const hasLockedDescendant = id => { const pending = [...(hierarchy.children.get(String(id)) ?? [])], seen = new Set(); while (pending.length) { const childId = String(pending.pop()); if (seen.has(childId)) continue; seen.add(childId); const child = hierarchy.groupById.get(childId); if (child?.locked) return true; pending.push(...(hierarchy.children.get(childId) ?? [])); } return false; };
  let maxDepth = 0; for (const group of groups) maxDepth = Math.max(maxDepth, depthOf(group.id));
  const ordered = [...groups].sort((a, b) => depthOf(a.id) - depthOf(b.id)), surfaces = new Map();
  for (const group of ordered) {
    const ids = hierarchy.descendants.get(String(group.id)) ?? [];
    const members = ids.map(id => elementById.get(String(id))).filter(element => element && !element.hidden);
    if (!members.length) continue;
    const frame = getCanvasGroupFrame(group, members.map(getElementRect), getCanvasGroupPadding(group));
    if (!frame) continue;
    Object.assign(group, frame);
    const surface = document.createElement("div");
    surface.className = "nexus-group-surface";
    surface.classList.add("is-" + (["folder", "container", "section"].includes(group.kind) ? group.kind : "container"));
    if (group.hidden) surface.classList.add("is-layer-hidden");
    if (group.locked || hasLockedAncestor(group.id) || hasLockedDescendant(group.id) || members.some(element => element.classList.contains("is-locked"))) surface.classList.add("is-locked");
    if (sheet._mode !== "appearance") surface.classList.add("is-static");
    surface.dataset.groupId = String(group.id); surface.dataset.groupDepth = String(depthOf(group.id));
    if (sheet._mode === "appearance" && String(sheet._selectedGroupId ?? "") === String(group.id)) surface.classList.add("is-selected");
    if (depthOf(group.id) > 0) surface.classList.add("is-nested");
    surface.style.setProperty("--nexus-group-outline-offset", `${(maxDepth - depthOf(group.id)) * 2}px`);
    surface.setAttribute("aria-hidden", "true"); surface.hidden = !!group.hidden;
    const baseZ = members.reduce((min, element) => Math.min(min, readDimension(element.style.zIndex, 1)), Infinity);
    Object.assign(surface.style, { left: `${frame.x}px`, top: `${frame.y}px`, width: `${frame.w}px`, height: `${frame.h}px`, zIndex: String(Math.max(0, baseZ - 1)) });
    const radius = Number(group.borderRadius ?? 8), safeRadius = Number.isFinite(radius) ? Math.min(32, Math.max(0, radius)) : 8;
    surface.style.setProperty("--nexus-group-bg", group.backgroundColor ?? sheet._currentLayout?.cardColor ?? "#273443");
    surface.style.setProperty("--nexus-group-border", group.borderColor ?? "#52647b");
    surface.style.setProperty("--nexus-group-radius", `${safeRadius}px`);
    if (group.kind === "section" || group.showHeader === true) {
      const heading = document.createElement("div"); heading.className = "nexus-group-heading";
      const title = document.createElement("span"); title.textContent = String(group.title ?? group.name ?? "Grupo").slice(0, 48);
      heading.append(title); surface.append(heading);
    }
    if (sheet._mode === "appearance" && !surface.classList.contains("is-locked")) {
      for (const direction of resizeDirections) {
        const handle = document.createElement("i"); handle.className = `nexus-group-resize ${direction}`;
        handle.dataset.groupResize = direction; handle.setAttribute("aria-hidden", "true"); surface.append(handle);
      }
    }
    canvas.append(surface); surfaces.set(String(group.id), surface);
  }
  sheet._groupSurfaces = surfaces;
  updateCanvasConnectedCorners(canvas); observeCanvasConnectedCorners(canvas);
  return { rendered: surfaces.size, groups };
}