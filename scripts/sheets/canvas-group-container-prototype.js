import { buildGroupHierarchy, validateGroupHierarchy } from "../core/group-hierarchy.js";
import { computeGroupFrames } from "../core/group-geometry.js";
import { renderCanvasGroups } from "./canvas-group-rendering.js";

const read = (value, fallback = 0) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/**
 * Builds a DOM-independent render plan. Every valid component appears exactly
 * once, empty groups remain nodes, and the plan is rejected when ownership is corrupt.
 */
export function buildGroupContainerPlan(groups = [], components = []) {
  const safeGroups = Array.isArray(groups) ? groups : [];
  const safeComponents = Array.isArray(components) ? components : [];
  const validation = validateGroupHierarchy(safeGroups, safeComponents);
  if (!validation.valid) return { ok: false, errors: validation.errors, roots: [], groupsById: new Map() };

  const hierarchy = buildGroupHierarchy(safeGroups, safeComponents);
  const componentNodes = new Map(safeComponents.map(component => [String(component.id), {
    kind: "component", id: String(component.id), component, children: []
  }]));
  const groupNodes = new Map(safeGroups.map(group => [String(group.id), {
    kind: "group", id: String(group.id), group, children: []
  }]));
  const roots = [];

  // Build each group's children from the canonical hierarchy indexes.
  // This keeps direct components before child groups even when the persisted
  // group array happens to list a child before its parent.
  for (const group of safeGroups) {
    const id = String(group.id);
    const node = groupNodes.get(id);
    for (const componentId of hierarchy.directComponents.get(id) ?? []) {
      const componentNode = componentNodes.get(componentId);
      if (componentNode) node.children.push(componentNode);
    }
    for (const childId of hierarchy.children.get(id) ?? []) {
      const childNode = groupNodes.get(childId);
      if (childNode) node.children.push(childNode);
    }
  }

  for (const group of safeGroups) {
    const id = String(group.id);
    if (!(hierarchy.parentById.get(id) ?? "")) roots.push(groupNodes.get(id));
  }

  for (const component of safeComponents) {
    const id = String(component.id);
    if (!hierarchy.componentOwner.has(id)) roots.push(componentNodes.get(id));
  }

  return { ok: true, errors: [], roots, groupsById: groupNodes, hierarchy };
}

/** Resolves an HTMLElement before considering jQuery/array-like wrappers. */
export function resolveCanvasGroupRoot(value) {
  if (value?.nodeType === 1) return value;
  const first = value?.[0];
  if (first?.nodeType === 1) return first;
  return value ?? null;
}
const setFullCanvasPlane = wrapper => {
  Object.assign(wrapper.style, {
    position: "absolute",
    left: "0px",
    top: "0px",
    width: "100%",
    height: "100%",
    overflow: "visible",
    pointerEvents: "none",
    zIndex: "auto",
    transform: "none",
    filter: "none",
    contain: "none",
    isolation: "auto",
    opacity: "1"
  });
};

/**
 * Experimental DOM renderer. It is intentionally not called by the production
 * Actor Sheet; use only in an isolated test harness until Foundry browser tests pass.
 */
export function renderCanvasGroupContainersPrototype(sheet, rootValue) {
  const root = resolveCanvasGroupRoot(rootValue);
  const canvas = root?.querySelector?.(".nexus-canvas");
  if (!canvas) return { ok: false, reason: "missing-canvas", rendered: 0 };

  flattenCanvasGroupContainersPrototype(root);
  const groups = Array.isArray(sheet?._currentLayout?.groups) ? sheet._currentLayout.groups : [];
  const components = [...canvas.querySelectorAll(".nexus-component")];
  const models = components.map((element, index) => ({
    id: String(element.dataset.id),
    x: read(element.style.left),
    y: read(element.style.top),
    w: read(element.style.width, element.offsetWidth),
    h: read(element.style.height, element.offsetHeight),
    z: read(element.style.zIndex, index),
    stackOrder: index,
    hidden: element.hidden
  }));
  const plan = buildGroupContainerPlan(groups, models);
  if (!plan.ok) {
    renderCanvasGroups(sheet, root);
    return { ok: false, reason: "invalid-hierarchy", errors: plan.errors, rendered: 0 };
  }

  const documentRef = canvas.ownerDocument ?? document;
  const originalOrder = new Map(components.map((element, index) => [element, index]));
  for (const element of components) element.dataset.nexusContainerOrder = String(originalOrder.get(element));

  try {
    const rendered = renderCanvasGroups(sheet, root);
    const surfaces = rendered.groupSurfacesById ?? new Map();
    const frames = computeGroupFrames(groups, models).frames;
    const wrappers = new Map();

    for (const group of groups) {
      const id = String(group.id);
      const wrapper = documentRef.createElement("div");
      wrapper.className = "nexus-group-dom-layer";
      wrapper.dataset.groupId = id;
      wrapper.dataset.groupDepth = String(rendered.hierarchy?.depthById?.get(id) ?? 0);
      wrapper.setAttribute("aria-label", String(group.name ?? group.title ?? "Grupo"));
      setFullCanvasPlane(wrapper);
      if (group.hidden) wrapper.hidden = true;
      wrappers.set(id, wrapper);
    }

    for (const group of groups) {
      const id = String(group.id);
      const wrapper = wrappers.get(id);
      let surface = surfaces.get(id) ?? null;
      const frame = frames.get(id) ?? null;
      if (!surface && frame) {
        surface = documentRef.createElement("div");
        surface.className = "nexus-group-surface";
        surface.dataset.groupId = id;
        surface.setAttribute("aria-hidden", "true");
      }
      if (surface) {
        surface.classList.add("is-" + (["folder", "container", "section"].includes(group.kind) ? group.kind : "container"));
        if (group.hidden) surface.hidden = true;
        if (group.locked) surface.classList.add("is-locked");
        if (sheet._mode !== "edit") surface.classList.add("is-static");
        if (frame) Object.assign(surface.style, {
          left: frame.x + "px", top: frame.y + "px",
          width: frame.w + "px", height: frame.h + "px"
        });
        if (group.kind === "section" || group.showHeader === true) {
          let heading = surface.querySelector(".nexus-group-heading");
          if (!heading) {
            heading = documentRef.createElement("div");
            heading.className = "nexus-group-heading";
            const title = documentRef.createElement("span");
            title.textContent = String(group.title ?? group.name ?? "Grupo").slice(0, 48);
            heading.append(title);
            surface.append(heading);
          }
        }
        wrapper.append(surface);
      }
    }

    const attachNode = (parent, node) => {
      if (node.kind === "component") {
        const element = components.find(item => String(item.dataset.id) === node.id);
        if (element) parent.append(element);
        return;
      }
      const wrapper = wrappers.get(node.id);
      if (!wrapper) return;
      for (const child of node.children) attachNode(wrapper, child);
      parent.append(wrapper);
    };

    for (const node of plan.roots) {
      if (node.kind === "group") attachNode(canvas, node);
      // Unowned components remain direct Canvas children in their original position.
    }

    const lockedAncestors = new Set();
    const stack = groups.filter(group => group.locked).map(group => String(group.id));
    while (stack.length) {
      const id = stack.pop();
      if (lockedAncestors.has(id)) continue;
      lockedAncestors.add(id);
      for (const childId of rendered.hierarchy?.children?.get(id) ?? []) stack.push(childId);
    }
    for (const [groupId, ids] of rendered.hierarchy?.descendants ?? []) {
      const ownerAndAncestors = new Set([groupId]);
      let parentId = rendered.hierarchy.parentById?.get(groupId) ?? "";
      while (parentId && !ownerAndAncestors.has(parentId)) {
        ownerAndAncestors.add(parentId);
        parentId = rendered.hierarchy.parentById?.get(parentId) ?? "";
      }
      if (![...ownerAndAncestors].some(id => lockedAncestors.has(id))) continue;
      for (const componentId of ids) {
        const element = components.find(item => String(item.dataset.id) === componentId);
        if (element && !element.classList.contains("is-locked")) {
          element.dataset.nexusGroupLocked = "true";
          element.classList.add("is-locked");
        }
      }
    }

    sheet._groupContainerPrototype = { wrappersByGroupId: wrappers, rendered: true };
    return { ok: true, reason: "", rendered: wrappers.size, plan, wrappersByGroupId: wrappers };
  } catch (error) {
    flattenCanvasGroupContainersPrototype(root);
    renderCanvasGroups(sheet, root);
    return { ok: false, reason: "render-failed", error, rendered: 0 };
  }
}

/** Restores components to the direct Canvas layer and removes experimental wrappers. */
export function flattenCanvasGroupContainersPrototype(rootValue) {
  const root = resolveCanvasGroupRoot(rootValue);
  const canvas = root?.querySelector?.(".nexus-canvas");
  if (!canvas) return false;
  const components = [...canvas.querySelectorAll(".nexus-component")];
  const ordered = components.sort((a, b) => read(a.dataset.nexusContainerOrder, Number.MAX_SAFE_INTEGER) -
    read(b.dataset.nexusContainerOrder, Number.MAX_SAFE_INTEGER));
  const wrappers = [...canvas.querySelectorAll(".nexus-group-dom-layer")];
  for (const wrapper of wrappers) wrapper.querySelectorAll(".nexus-group-surface").forEach(surface => surface.remove());
  for (const component of ordered) {
    component.classList.remove("is-group-member");
    if (component.dataset.nexusGroupLocked === "true") component.classList.remove("is-locked");
    delete component.dataset.nexusGroupLocked;
    delete component.dataset.nexusContainerOrder;
    delete component.dataset.groupId;
  }
  canvas.querySelectorAll(".nexus-group-dom-layer").forEach(wrapper => wrapper.remove());
  for (const component of ordered) canvas.append(component);
  return true;
}


/** Restores the stable flat renderer after an experimental prototype run. */
export function restoreCanvasGroupContainersPrototype(sheet, rootValue) {
  const root = resolveCanvasGroupRoot(rootValue);
  if (!flattenCanvasGroupContainersPrototype(root)) return false;
  renderCanvasGroups(sheet, root);
  return true;
}
