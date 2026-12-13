/**
 * Canonical hierarchy helpers for Canvas groups.
 * Groups own direct componentIds and may contain child groups through parentGroupId.
 */
export const getUniqueGroupDefinitions = groups => {
  const unique = [];
  const seen = new Set();
  for (const group of Array.isArray(groups) ? groups : []) {
    if (!group || !group.id) continue;
    const id = String(group.id);
    if (seen.has(id)) continue;
    seen.add(id);
    unique.push(group);
  }
  return unique;
};

/**
 * Normalizes a visual selection into structural Canvas nodes.
 * A group is inferred only when every component in its full subtree is selected.
 * Empty groups remain selectable only through an explicit group selection.
 */
export function normalizeGroupSelection(groups = [], components = [], selectedGroupIds = [], selectedComponentIds = [], hierarchy = buildGroupHierarchy(groups, components)) {
  const explicitGroupIds = new Set((selectedGroupIds ?? []).map(id => String(id)));
  const validComponentIds = new Set((components ?? []).map(component => String(component?.id ?? "")));
  const requestedComponentIds = new Set(
    (selectedComponentIds ?? [])
      .map(id => String(id))
      .filter(id => validComponentIds.has(id))
  );
  const candidateGroupIds = new Set([
    ...[...explicitGroupIds].filter(id => hierarchy.groupById.has(id)),
    ...[...hierarchy.groupById.values()]
      .filter(group => {
        const descendants = hierarchy.descendants.get(String(group.id)) ?? [];
        return descendants.length > 0 && descendants.every(id => requestedComponentIds.has(String(id)));
      })
      .map(group => String(group.id))
  ]);

  // Keep only the highest selected structural nodes. This prevents a selected
  // ancestor and its inferred/explicit descendants from being moved twice.
  const selectedGroups = [...candidateGroupIds]
    .filter(id => {
      let parentId = hierarchy.parentById.get(id) ?? "";
      const visited = new Set();
      while (parentId && !visited.has(parentId)) {
        if (candidateGroupIds.has(parentId)) return false;
        visited.add(parentId);
        parentId = hierarchy.parentById.get(parentId) ?? "";
      }
      return true;
    })
    .map(id => hierarchy.groupById.get(id))
    .filter(Boolean);
  const coveredComponentIds = new Set(
    selectedGroups.flatMap(group => hierarchy.descendants.get(String(group.id)) ?? [])
  );
  const directComponentIds = [...requestedComponentIds].filter(id => !coveredComponentIds.has(id));
  return {
    selectedGroups,
    directComponentIds,
    selectedComponentIds: new Set([...coveredComponentIds, ...directComponentIds])
  };
}

export function buildGroupHierarchy(groups = [], components = []) {
  // Match layout normalization: the first valid definition of an ID wins.
  const validGroups = getUniqueGroupDefinitions(groups);
  const groupById = new Map(validGroups.map(group => [String(group.id), group]));
  const componentIds = new Set((components ?? []).map(component => String(component.id)));
  const parentById = new Map();

  for (const group of validGroups) {
    const id = String(group.id);
    const parentId = String(group.parentGroupId ?? "");
    parentById.set(id, parentId && parentId !== id && groupById.has(parentId) ? parentId : "");
  }

  // Detect and break corrupt cycles iteratively to avoid call-stack growth on deep trees.
  const processed = new Set();
  for (const group of validGroups) {
    const startId = String(group.id);
    if (processed.has(startId)) continue;
    const path = [];
    const indexById = new Map();
    let cursor = startId;

    while (cursor && groupById.has(cursor) && !processed.has(cursor) && !indexById.has(cursor)) {
      indexById.set(cursor, path.length);
      path.push(cursor);
      cursor = parentById.get(cursor) ?? "";
    }

    if (cursor && indexById.has(cursor)) {
      // Root the first node in the detected cycle while preserving its descendants.
      parentById.set(path[indexById.get(cursor)], "");
    }
    for (const id of path) processed.add(id);
  }

  const directComponents = new Map(validGroups.map(group => [String(group.id), []]));
  const componentOwner = new Map();
  for (const group of validGroups) {
    const id = String(group.id);
    for (const componentId of [...new Set(group.componentIds ?? [])].map(String)) {
      if (!componentIds.has(componentId) || componentOwner.has(componentId)) continue;
      componentOwner.set(componentId, id);
      directComponents.get(id).push(componentId);
    }
  }

  const children = new Map(validGroups.map(group => [String(group.id), []]));
  for (const group of validGroups) {
    const id = String(group.id);
    const parentId = parentById.get(id);
    if (parentId) children.get(parentId)?.push(id);
  }

  const roots = validGroups.filter(group => !parentById.get(String(group.id))).map(group => String(group.id));
  const postorder = [];
  const traversal = roots.slice().reverse().map(id => ({ id, expanded: false }));
  while (traversal.length) {
    const entry = traversal.pop();
    if (entry.expanded) {
      postorder.push(entry.id);
      continue;
    }
    traversal.push({ id: entry.id, expanded: true });
    const childIds = children.get(entry.id) ?? [];
    for (let index = childIds.length - 1; index >= 0; index--) {
      traversal.push({ id: childIds[index], expanded: false });
    }
  }

  const descendants = new Map();
  for (const id of postorder) {
    const ids = [];
    const seen = new Set();
    for (const componentId of directComponents.get(id) ?? []) {
      if (seen.has(componentId)) continue;
      seen.add(componentId);
      ids.push(componentId);
    }
    for (const childId of children.get(id) ?? []) {
      for (const componentId of descendants.get(childId) ?? []) {
        if (seen.has(componentId)) continue;
        seen.add(componentId);
        ids.push(componentId);
      }
    }
    descendants.set(id, ids);
  }

  const rows = [];
  const depthById = new Map();
  const flattenStack = roots.slice().reverse().map(id => ({ id, depth: 0 }));
  while (flattenStack.length) {
    const { id, depth } = flattenStack.pop();
    const group = groupById.get(id);
    if (!group) continue;
    depthById.set(id, depth);
    rows.push({
      id, kind: "group", depth, group,
      componentIds: descendants.get(id) ?? [],
      directComponentIds: directComponents.get(id) ?? [],
      children: children.get(id) ?? []
    });
    for (const componentId of directComponents.get(id) ?? []) {
      rows.push({ id: componentId, kind: "component", depth: depth + 1 });
    }
    const childIds = children.get(id) ?? [];
    for (let index = childIds.length - 1; index >= 0; index--) {
      flattenStack.push({ id: childIds[index], depth: depth + 1 });
    }
  }

  for (const component of components ?? []) {
    const id = String(component.id);
    if (!componentOwner.has(id)) rows.push({ id, kind: "component", depth: 0 });
  }

  return { groupById, parentById, directComponents, children, descendants, roots, rows, componentOwner, depthById };
}

export function getGroupDescendantComponentIds(groupId, hierarchy) {
  return [...(hierarchy?.descendants?.get(String(groupId)) ?? [])];
}

/**
 * Resolves inherited visibility and lock state for a component through its
 * nearest owning group and every structural ancestor.
 */
export function getEffectiveGroupState(componentId, hierarchy) {
  const ownerId = hierarchy?.componentOwner?.get(String(componentId ?? "")) ?? "";
  let cursor = ownerId, hidden = false, locked = false;
  const visited = new Set();
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const group = hierarchy?.groupById?.get(cursor);
    if (!group) break;
    hidden ||= !!group.hidden;
    locked ||= !!group.locked;
    cursor = hierarchy?.parentById?.get(cursor) ?? "";
  }
  return { hidden, locked, groupId: ownerId };
}

/**
 * Resolves a group's own and inherited visibility/lock state for layer-tree
 * presentation and group-surface interaction. Own flags remain available so
 * controls can still toggle the group's local setting independently.
 */
export function getEffectiveGroupFlags(groupId, hierarchy) {
  const id = String(groupId ?? "");
  let cursor = id, hidden = false, locked = false, inheritedHidden = false, inheritedLocked = false;
  const visited = new Set();
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const group = hierarchy?.groupById?.get(cursor);
    if (!group) break;
    const isAncestor = cursor !== id;
    hidden ||= !!group.hidden;
    locked ||= !!group.locked;
    if (isAncestor) {
      inheritedHidden ||= !!group.hidden;
      inheritedLocked ||= !!group.locked;
    }
    cursor = hierarchy?.parentById?.get(cursor) ?? "";
  }
  const group = hierarchy?.groupById?.get(id);
  return {
    hidden,
    locked,
    ownHidden: !!group?.hidden,
    ownLocked: !!group?.locked,
    inheritedHidden,
    inheritedLocked
  };
}
/**
 * Expands selected components to the complete subtree of each component's
 * nearest owning group. Loose components remain individually selected.
 */
export function expandComponentSelectionToGroupSubtrees(componentIds = [], hierarchy = null) {
  const selected = new Set(Array.from(componentIds ?? []).map(id => String(id ?? "")).filter(Boolean));
  if (!hierarchy?.componentOwner || !hierarchy?.descendants) return selected;
  const ownerIds = new Set([...selected]
    .map(id => hierarchy.componentOwner.get(id))
    .filter(Boolean));
  for (const ownerId of ownerIds) {
    for (const descendantId of hierarchy.descendants.get(String(ownerId)) ?? []) {
      selected.add(String(descendantId));
    }
  }
  return selected;
}

/** Resolves the groups an ungroup command should remove without flattening an explicitly selected subtree. */
export function getGroupsForUngroup(groups = [], selectedComponentIds = [], selectedGroupId = "", hierarchy = null) {
  const componentIds = getUniqueGroupDefinitions(groups)
    .flatMap(group => Array.isArray(group.componentIds) ? group.componentIds : [])
    .map(id => ({ id: String(id) }));
  const tree = hierarchy ?? buildGroupHierarchy(groups, componentIds);
  if (selectedGroupId) {
    const selected = tree.groupById.get(String(selectedGroupId));
    return selected ? [selected] : [];
  }
  const selectedIds = new Set(Array.from(selectedComponentIds ?? []).map(String));
  return getUniqueGroupDefinitions(groups).filter(group => {
    const descendants = tree.descendants.get(String(group.id)) ?? [];
    return descendants.length > 0 && descendants.every(id => selectedIds.has(String(id)));
  });
}

export function validateGroupParent(groups = [], groupId, parentGroupId = "") {
  const id = String(groupId ?? ""), parent = String(parentGroupId ?? "");
  if (!id || id === parent) return false;
  const map = new Map(getUniqueGroupDefinitions(groups).map(group => [String(group.id), group]));
  if (!map.has(id) || (parent && !map.has(parent))) return false;
  let cursor = parent, visited = new Set();
  while (cursor) {
    if (cursor === id || visited.has(cursor)) return false;
    visited.add(cursor);
    cursor = String(map.get(cursor)?.parentGroupId ?? "");
  }
  return true;
}

export function getGroupTreeSnapshot(groupId, groups = [], components = []) {
  const hierarchy = buildGroupHierarchy(groups, components);
  const rootId = String(groupId);
  if (!hierarchy.groupById.has(rootId)) return null;

  const componentMap = new Map((components ?? []).map(component => [String(component.id), component]));
  const snapshots = new Map();
  const stack = [{ id: rootId, expanded: false }];

  while (stack.length) {
    const entry = stack.pop();
    const id = entry.id;
    const current = hierarchy.groupById.get(id);
    if (!current) continue;
    const childIds = hierarchy.children.get(id) ?? [];

    if (!entry.expanded) {
      stack.push({ id, expanded: true });
      for (let index = childIds.length - 1; index >= 0; index--) {
        stack.push({ id: childIds[index], expanded: false });
      }
      continue;
    }

    const componentSnapshots = (hierarchy.directComponents.get(id) ?? []).map(componentId => {
      const component = componentMap.get(componentId);
      if (!component) return null;
      const { id: _id, definition: _definition, ...data } = structuredClone(component);
      return { sourceId: componentId, ...data };
    }).filter(Boolean);

    snapshots.set(id, {
      ...Object.fromEntries(Object.entries(current).filter(([key]) =>
        !["id", "parentGroupId", "componentIds", "x", "y", "w", "h", "z", "stackOrder"].includes(key)
      )),
      componentIds: componentSnapshots,
      groups: childIds.map(childId => snapshots.get(childId)).filter(Boolean)
    });
  }

  return snapshots.get(rootId) ?? null;
}


/**
 * Reports hierarchy data problems without mutating or repairing the supplied layout.
 * buildGroupHierarchy remains tolerant so legacy layouts can still be displayed.
 */
export function validateGroupHierarchy(groups = [], components = []) {
  const errors = [];
  const groupList = Array.isArray(groups) ? groups.filter(group => group && typeof group === "object") : [];
  const componentList = Array.isArray(components) ? components.filter(component => component && typeof component === "object") : [];
  const groupCounts = new Map();
  const componentCounts = new Map();
  const ownerByComponent = new Map();
  const groupById = new Map();
  const componentIds = new Set();

  for (const group of groupList) {
    const id = String(group.id ?? "");
    if (!id) {
      errors.push({ code: "missing-group-id" });
      continue;
    }
    groupCounts.set(id, (groupCounts.get(id) ?? 0) + 1);
    if (!groupById.has(id)) groupById.set(id, group);
  }
  for (const [groupId, count] of groupCounts) {
    if (count > 1) errors.push({ code: "duplicate-group-id", groupId, count });
  }

  for (const component of componentList) {
    const id = String(component.id ?? "");
    if (!id) {
      errors.push({ code: "missing-component-id" });
      continue;
    }
    componentCounts.set(id, (componentCounts.get(id) ?? 0) + 1);
    componentIds.add(id);
  }
  for (const [componentId, count] of componentCounts) {
    if (count > 1) errors.push({ code: "duplicate-component-id", componentId, count });
  }

  for (const group of groupList) {
    const groupId = String(group.id ?? "");
    if (!groupId) continue;
    const parentId = String(group.parentGroupId ?? "");
    if (parentId === groupId) errors.push({ code: "self-parent", groupId });
    else if (parentId && !groupById.has(parentId)) errors.push({ code: "missing-parent", groupId, parentGroupId: parentId });

    const seenInGroup = new Set();
    for (const rawComponentId of Array.isArray(group.componentIds) ? group.componentIds : []) {
      const componentId = String(rawComponentId);
      if (seenInGroup.has(componentId)) {
        errors.push({ code: "duplicate-component-reference", groupId, componentId });
        continue;
      }
      seenInGroup.add(componentId);
      if (!componentIds.has(componentId)) {
        errors.push({ code: "missing-component", groupId, componentId });
        continue;
      }
      const previousOwner = ownerByComponent.get(componentId);
      if (previousOwner && previousOwner !== groupId) {
        errors.push({ code: "multiple-component-owners", componentId, groupIds: [previousOwner, groupId] });
      } else {
        ownerByComponent.set(componentId, groupId);
      }
    }
  }

  const reportedCycles = new Set();
  for (const groupId of groupById.keys()) {
    const path = [];
    const indexById = new Map();
    let cursor = groupId;
    while (cursor && groupById.has(cursor) && !indexById.has(cursor)) {
      indexById.set(cursor, path.length);
      path.push(cursor);
      cursor = String(groupById.get(cursor)?.parentGroupId ?? "");
    }
    if (cursor && indexById.has(cursor)) {
      const cycle = path.slice(indexById.get(cursor));
      const key = [...cycle].sort().join("|");
      if (!reportedCycles.has(key)) {
        reportedCycles.add(key);
        errors.push({ code: "parent-cycle", groupIds: cycle });
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

const invalidHierarchyResult = (reason, groups) => ({ ok: false, reason, groups: Array.isArray(groups) ? groups : [] });

const hasDuplicateGroupIds = groups =>
  getUniqueGroupDefinitions(groups).length < groups.filter(group => group && group.id).length;

/**
 * Reparents a selection of groups as one structural operation.
 * Selected descendants stay attached to selected ancestors; only the highest
 * selected nodes receive the new parent. The input collection is never mutated.
 */
export function reparentGroups(groups = [], groupIds = [], parentGroupId = "") {
  if (!Array.isArray(groups)) return { ...invalidHierarchyResult("invalid-groups", groups), movedGroupIds: [], changed: false };
  if (hasDuplicateGroupIds(groups)) return { ...invalidHierarchyResult("duplicate-group-id", groups), movedGroupIds: [], changed: false };
  const requestedIds = [...new Set(Array.from(groupIds ?? []).map(id => String(id ?? "")).filter(Boolean))];
  if (!requestedIds.length) return { ...invalidHierarchyResult("invalid-group", groups), movedGroupIds: [], changed: false };

  const hierarchy = buildGroupHierarchy(groups, []);
  if (requestedIds.some(id => !hierarchy.groupById.has(id))) {
    return { ...invalidHierarchyResult("missing-group", groups), movedGroupIds: [], changed: false };
  }
  const selected = new Set(requestedIds);
  const roots = requestedIds.filter(id => {
    let parentId = hierarchy.parentById.get(id) ?? "";
    const visited = new Set();
    while (parentId && !visited.has(parentId)) {
      if (selected.has(parentId)) return false;
      visited.add(parentId);
      parentId = hierarchy.parentById.get(parentId) ?? "";
    }
    return true;
  });
  const destinationId = String(parentGroupId ?? "");
  if (roots.some(id => !validateGroupParent(groups, id, destinationId))) {
    return { ...invalidHierarchyResult("invalid-parent", groups), movedGroupIds: [], changed: false };
  }

  const changed = roots.some(id => String(hierarchy.groupById.get(id)?.parentGroupId ?? "") !== destinationId);
  const rootSet = new Set(roots);
  const nextGroups = groups.map(group => rootSet.has(String(group?.id))
    ? { ...group, parentGroupId: destinationId }
    : { ...group });
  return { ok: true, reason: "", groups: nextGroups, movedGroupIds: roots, changed };
}

/** Returns a copied group collection with one safe parent change applied. */
export function reparentGroup(groups = [], groupId, parentGroupId = "") {
  if (!Array.isArray(groups)) return invalidHierarchyResult("invalid-groups", groups);
  if (hasDuplicateGroupIds(groups)) return invalidHierarchyResult("duplicate-group-id", groups);
  const id = String(groupId ?? ""), parentId = String(parentGroupId ?? "");
  if (!validateGroupParent(groups, id, parentId)) return invalidHierarchyResult("invalid-parent", groups);
  return {
    ok: true,
    reason: "",
    groups: groups.map(group => String(group?.id) === id ? { ...group, parentGroupId: parentId } : { ...group })
  };
}

/**
 * Reorders a group relative to a sibling, or appends it to another group's
 * children. Reparenting and sibling ordering are committed as one pure result.
 */
export function reorderGroup(groups = [], groupId, targetGroupId, placement = "before") {
  if (!Array.isArray(groups)) return { ...invalidHierarchyResult("invalid-groups", groups), changed: false };
  if (hasDuplicateGroupIds(groups)) return { ...invalidHierarchyResult("duplicate-group-id", groups), changed: false };
  const id = String(groupId ?? ""), targetId = String(targetGroupId ?? "");
  if (!id || !targetId || id === targetId) return { ...invalidHierarchyResult("invalid-group", groups), changed: false };
  if (!["before", "after", "inside"].includes(placement)) return { ...invalidHierarchyResult("invalid-placement", groups), changed: false };

  const hierarchy = buildGroupHierarchy(groups, []);
  if (!hierarchy.groupById.has(id) || !hierarchy.groupById.has(targetId)) {
    return { ...invalidHierarchyResult("missing-group", groups), changed: false };
  }
  const targetParentId = placement === "inside"
    ? targetId
    : (hierarchy.parentById.get(targetId) ?? "");
  const reparented = reparentGroup(groups, id, targetParentId);
  if (!reparented.ok) return { ...reparented, changed: false };

  const nextGroups = reparented.groups;
  const sourceIndex = nextGroups.findIndex(group => String(group?.id) === id);
  if (sourceIndex < 0) return { ...invalidHierarchyResult("missing-group", groups), changed: false };
  const [source] = nextGroups.splice(sourceIndex, 1);
  let insertAt = -1;
  if (placement === "inside") {
    const childIndexes = nextGroups
      .map((group, index) => String(group?.parentGroupId ?? "") === targetId ? index : -1)
      .filter(index => index >= 0);
    const targetIndex = nextGroups.findIndex(group => String(group?.id) === targetId);
    insertAt = childIndexes.length ? Math.max(...childIndexes) + 1 : targetIndex + 1;
  } else {
    const targetIndex = nextGroups.findIndex(group => String(group?.id) === targetId);
    insertAt = targetIndex + (placement === "after" ? 1 : 0);
  }
  if (insertAt < 0) return { ...invalidHierarchyResult("missing-target", groups), changed: false };
  nextGroups.splice(insertAt, 0, source);

  const changed = String(hierarchy.groupById.get(id)?.parentGroupId ?? "") !== targetParentId
    || groups.some((group, index) => String(group?.id ?? "") !== String(nextGroups[index]?.id ?? ""));
  return { ok: true, reason: "", groups: nextGroups, changed };
}

/** Returns a copied group collection with a component assigned to exactly one direct owner. */
export function moveComponentToGroup(groups = [], componentId, targetGroupId = "") {
  if (!Array.isArray(groups)) return invalidHierarchyResult("invalid-groups", groups);
  if (hasDuplicateGroupIds(groups)) return invalidHierarchyResult("duplicate-group-id", groups);
  const id = String(componentId ?? ""), targetId = String(targetGroupId ?? "");
  if (!id) return invalidHierarchyResult("invalid-component", groups);
  if (targetId && !groups.some(group => String(group?.id) === targetId)) return invalidHierarchyResult("missing-target", groups);
  const nextGroups = groups.map(group => ({
    ...group,
    componentIds: (Array.isArray(group?.componentIds) ? group.componentIds : []).filter(value => String(value) !== id)
  }));
  if (targetId) {
    const target = nextGroups.find(group => String(group.id) === targetId);
    target.componentIds = [...target.componentIds, id];
  }
  return { ok: true, reason: "", groups: nextGroups };
}
