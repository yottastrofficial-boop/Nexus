import { buildGroupHierarchy } from "./group-hierarchy.js";

function cloneData(value) {
  if (Array.isArray(value)) return value.map(cloneData);
  if (!value || typeof value !== "object") return value;
  const result = {};
  for (const [key, child] of Object.entries(value)) result[key] = cloneData(child);
  return result;
}

function normalizeSelectedIds(ids) {
  return new Set([...(ids ?? [])].filter(id => id !== null && id !== undefined && String(id) !== "").map(String));
}

/**
 * Returns only complete groups whose entire descendant component set is selected.
 * A partial selection never carries an incomplete group into a copy operation.
 */
export function getCompleteGroupsForSelection(groups = [], components = [], selectedComponentIds = [], { rootParentMode = "detach" } = {}) {
  const selected = normalizeSelectedIds(selectedComponentIds);
  const hierarchy = buildGroupHierarchy(groups, components);
  return (Array.isArray(groups) ? groups : []).filter(group => {
    const descendants = hierarchy.descendants.get(String(group?.id)) ?? [];
    return descendants.length > 0 && descendants.every(id => selected.has(String(id)));
  }).map(group => {
    const copy = cloneData(group);
    const parentId = String(hierarchy.parentById.get(String(group.id)) ?? "");
    const parentIsIncluded = parentId && (hierarchy.descendants.get(parentId) ?? []).length > 0 &&
      (hierarchy.descendants.get(parentId) ?? []).every(id => selected.has(String(id)));
    if (!parentIsIncluded) copy.parentGroupId = rootParentMode === "preserve" ? parentId : "";
    else copy.parentGroupId = parentId;
    copy.componentIds = [...(hierarchy.directComponents.get(String(group.id)) ?? [])];
    return copy;
  });
}

/**
 * Reorders one direct component or one child group without changing membership.
 * Child-group order is stored explicitly; legacy groups continue using array order.
 */
export function reorderGroupMember(groups = [], components = [], parentGroupId, memberKind, memberId, direction) {
  const nextGroups = cloneData(Array.isArray(groups) ? groups : []);
  const parentId = String(parentGroupId ?? "");
  const targetId = String(memberId ?? "");
  const delta = direction === "up" ? -1 : direction === "down" ? 1 : 0;
  if (!parentId || !targetId || !delta) return null;
  const hierarchy = buildGroupHierarchy(nextGroups, components);
  if (memberKind === "component") {
    if (hierarchy.componentOwner.get(targetId) !== parentId) return null;
    const parent = nextGroups.find(group => String(group.id) === parentId);
    const ids = [...(hierarchy.directComponents.get(parentId) ?? [])];
    const index = ids.indexOf(targetId), nextIndex = index + delta;
    if (index < 0 || nextIndex < 0 || nextIndex >= ids.length) return null;
    [ids[index], ids[nextIndex]] = [ids[nextIndex], ids[index]];
    parent.componentIds = ids;
    return nextGroups;
  }
  if (memberKind === "group") {
    if (hierarchy.parentById.get(targetId) !== parentId) return null;
    const siblings = [...(hierarchy.children.get(parentId) ?? [])];
    const index = siblings.indexOf(targetId), nextIndex = index + delta;
    if (index < 0 || nextIndex < 0 || nextIndex >= siblings.length) return null;
    [siblings[index], siblings[nextIndex]] = [siblings[nextIndex], siblings[index]];
    siblings.forEach((id, order) => {
      const group = nextGroups.find(item => String(item.id) === id);
      if (group) group.order = order;
    });
    return nextGroups;
  }
  return null;
}

/** Translates persisted layout origins while preserving all other group settings. */
export function shiftGroupLayoutOrigins(groups = [], dx = 0, dy = 0) {
  const offsetX = Number(dx) || 0;
  const offsetY = Number(dy) || 0;
  return (Array.isArray(groups) ? groups : []).map(group => {
    const copy = cloneData(group);
    if (copy.layoutOrigin && typeof copy.layoutOrigin === "object") {
      copy.layoutOrigin = {
        ...copy.layoutOrigin,
        x: (Number(copy.layoutOrigin.x) || 0) + offsetX,
        y: (Number(copy.layoutOrigin.y) || 0) + offsetY
      };
    }
    return copy;
  });
}

/**
 * Persists the canonical, cycle-free parent and direct-membership relations
 * produced by the hierarchy resolver.
 */
export function normalizeGroupHierarchy(groups = [], components = []) {
  const source = Array.isArray(groups) ? groups : [];
  const hierarchy = buildGroupHierarchy(source, components);
  return source.map(group => ({
    ...cloneData(group),
    parentGroupId: hierarchy.parentById.get(String(group.id)) ?? "",
    componentIds: [...(hierarchy.directComponents.get(String(group.id)) ?? [])]
  }));
}

/**
 * Removes components and prunes only groups that become truly empty.
 * Groups with one direct member or only nested members remain valid.
 */
export function removeComponentsFromGroupHierarchy(groups = [], components = [], removedComponentIds = []) {
  const removed = normalizeSelectedIds(removedComponentIds);
  const sourceGroups = Array.isArray(groups) ? groups : [];
  const sourceComponents = Array.isArray(components) ? components : [];
  const hierarchy = buildGroupHierarchy(sourceGroups, sourceComponents);
  const nextComponents = sourceComponents.filter(component => !removed.has(String(component?.id)));
  const nextGroups = sourceGroups.map(group => ({
    ...cloneData(group),
    componentIds: (hierarchy.directComponents.get(String(group.id)) ?? [])
      .filter(id => !removed.has(String(id)))
  }));
  const nextHierarchy = buildGroupHierarchy(nextGroups, nextComponents);
  return {
    components: nextComponents,
    groups: nextGroups.filter(group => (nextHierarchy.descendants.get(String(group.id)) ?? []).length > 0)
  };
}

/**
 * Creates fresh component/group identities while preserving complete nested group trees.
 * rootParentMode="preserve" keeps a copied subtree as a sibling of its source;
 * rootParentMode="detach" makes copied roots independent for clipboard paste.
 */
export function cloneGroupAwareSelection({
  groups = [],
  components = [],
  selectedComponentIds = [],
  createComponentId,
  createGroupId,
  offsetX = 0,
  offsetY = 0,
  width = Infinity,
  height = Infinity,
  rootParentMode = "detach"
} = {}) {
  if (typeof createComponentId !== "function" || typeof createGroupId !== "function") {
    throw new TypeError("Funções de criação de IDs são obrigatórias para duplicar a seleção.");
  }
  const selected = normalizeSelectedIds(selectedComponentIds);
  const sources = (Array.isArray(components) ? components : [])
    .filter(component => selected.has(String(component?.id)));
  if (!sources.length) return { components: [], groups: [], componentIdMap: new Map(), groupIdMap: new Map(), offset: { x: 0, y: 0 } };

  const minX = Math.min(...sources.map(item => Number(item.x) || 0));
  const minY = Math.min(...sources.map(item => Number(item.y) || 0));
  const maxX = Math.max(...sources.map(item => (Number(item.x) || 0) + (Number(item.w) || 0)));
  const maxY = Math.max(...sources.map(item => (Number(item.y) || 0) + (Number(item.h) || 0)));
  let dx = Number(offsetX) || 0;
  let dy = Number(offsetY) || 0;
  if (Number.isFinite(width)) dx = Math.min(Math.max(dx, -minX), Math.max(-minX, width - maxX));
  if (Number.isFinite(height)) dy = Math.min(Math.max(dy, -minY), Math.max(-minY, height - maxY));

  const componentIdMap = new Map(sources.map(source => [String(source.id), String(createComponentId(source))]));
  const completeGroups = getCompleteGroupsForSelection(groups, components, [...componentIdMap.keys()], { rootParentMode });
  const groupIdMap = new Map(completeGroups.map(group => [String(group.id), String(createGroupId(group))]));
  const copies = sources.map(source => ({
    ...cloneData(source),
    id: componentIdMap.get(String(source.id)),
    x: (Number(source.x) || 0) + dx,
    y: (Number(source.y) || 0) + dy
  }));
  const groupCopies = completeGroups.map(source => {
    const copy = cloneData(source);
    const oldParent = String(source.parentGroupId ?? "");
    copy.id = groupIdMap.get(String(source.id));
    copy.parentGroupId = groupIdMap.get(oldParent) ??
      (rootParentMode === "preserve" ? oldParent : "");
    copy.componentIds = (source.componentIds ?? [])
      .map(id => componentIdMap.get(String(id)))
      .filter(Boolean);
    if (copy.layoutOrigin && typeof copy.layoutOrigin === "object") {
      copy.layoutOrigin = {
        ...copy.layoutOrigin,
        x: (Number(copy.layoutOrigin.x) || 0) + dx,
        y: (Number(copy.layoutOrigin.y) || 0) + dy
      };
    }
    for (const key of ["x", "y"]) {
      if (Number.isFinite(Number(copy[key]))) copy[key] = Number(copy[key]) + (key === "x" ? dx : dy);
    }
    return copy;
  });
  return {
    components: copies,
    groups: groupCopies,
    componentIdMap,
    groupIdMap,
    offset: { x: dx, y: dy }
  };
}
