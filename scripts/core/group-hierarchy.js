/**
 * Canonical hierarchy helpers for Canvas groups.
 * Groups own direct componentIds and may contain child groups through parentGroupId.
 */
export function buildGroupHierarchy(groups = [], components = []) {
  // Keep the first occurrence of each ID as the canonical record. Persisted
  // data is repaired by normalizeGroupHierarchyData(), but callers that build
  // a hierarchy before normalization must never let a later duplicate replace
  // the original group or redirect its existing children.
  const validGroups = [];
  const groupById = new Map();
  for (const group of Array.isArray(groups) ? groups : []) {
    if (!group || !group.id) continue;
    const id = String(group.id);
    if (groupById.has(id)) continue;
    validGroups.push(group);
    groupById.set(id, group);
  }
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
  const effectiveHiddenById = new Map();
  const effectiveLockedById = new Map();
  const stateStack = roots.slice().reverse().map(id => ({ id, hidden: false, locked: false }));
  while (stateStack.length) {
    const state = stateStack.pop();
    const group = groupById.get(state.id);
    if (!group) continue;
    const hidden = state.hidden || group.hidden === true;
    const locked = state.locked || group.locked === true;
    effectiveHiddenById.set(state.id, hidden);
    effectiveLockedById.set(state.id, locked);
    const childIds = children.get(state.id) ?? [];
    for (let index = childIds.length - 1; index >= 0; index--) {
      stateStack.push({ id: childIds[index], hidden, locked });
    }
  }
  const componentHiddenByGroup = new Map();
  const componentLockedByGroup = new Map();
  for (const [componentId, ownerId] of componentOwner) {
    componentHiddenByGroup.set(componentId, effectiveHiddenById.get(ownerId) === true);
    componentLockedByGroup.set(componentId, effectiveLockedById.get(ownerId) === true);
  }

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

  return {
    groupById, parentById, directComponents, children, descendants, roots, rows, componentOwner, depthById,
    effectiveHiddenById, effectiveLockedById, componentHiddenByGroup, componentLockedByGroup
  };
}

/**
 * Returns the roots of a copied/created group composition in input order.
 * A group is a root when its parent is not part of the supplied composition;
 * never assume the first array entry is the root.
 */
export function getGroupRootIds(groups = []) {
  const ids = new Set((groups ?? []).filter(group => group?.id).map(group => String(group.id)));
  return (groups ?? [])
    .filter(group => group?.id && !ids.has(String(group.parentGroupId ?? "")))
    .map(group => String(group.id));
}

/**
 * Resolves a mixed selection into independent structural units.
 * Selected descendant groups are folded into their selected ancestor, and
 * components already covered by a selected group are not moved twice.
 */
export function resolveStructuralSelection(groups = [], components = [], selectedComponentIds = [], selectedGroupIds = []) {
  const hierarchy = buildGroupHierarchy(groups, components);
  const requestedGroups = new Set([...selectedGroupIds].map(String));
  const selectedGroups = (groups ?? []).filter(group => {
    const id = String(group?.id ?? "");
    return id && requestedGroups.has(id) && (hierarchy.descendants.get(id) ?? []).length > 0;
  });
  const roots = selectedGroups.filter(group => {
    let parentId = hierarchy.parentById.get(String(group.id)) ?? "";
    const visited = new Set();
    while (parentId && !visited.has(parentId)) {
      if (requestedGroups.has(parentId)) return false;
      visited.add(parentId);
      parentId = hierarchy.parentById.get(parentId) ?? "";
    }
    return true;
  });
  const covered = new Set(roots.flatMap(group => hierarchy.descendants.get(String(group.id)) ?? []).map(String));
  const standaloneComponentIds = [...new Set([...selectedComponentIds].map(String))]
    .filter(id => !covered.has(id));
  return {
    groupIds: roots.map(group => String(group.id)),
    componentIds: standaloneComponentIds,
    ids: [...roots.map(group => String(group.id)), ...standaloneComponentIds],
    coveredComponentIds: [...covered]
  };
}

/**
 * Repairs persisted group identifiers and parent references deterministically.
 * The first occurrence of a duplicate ID keeps its identity; later duplicates
 * receive stable suffixes. Invalid parents and cycles are rooted in the stored
 * data, not only in the derived hierarchy maps.
 */
export function normalizeGroupHierarchyData(groups = [], components = []) {
  const source = Array.isArray(groups) ? groups : [];
  const usedIds = new Set();
  const duplicateCounts = new Map();
  const diagnostics = [];
  const normalized = source.filter(group => group && typeof group === "object").map((group, index) => {
    const originalId = String(group.id ?? "").trim();
    const baseId = originalId || `grp-repaired-${index + 1}`;
    let id = baseId;
    if (usedIds.has(id)) {
      let suffix = (duplicateCounts.get(baseId) ?? 1) + 1;
      while (usedIds.has(`${baseId}~${suffix}`)) suffix++;
      duplicateCounts.set(baseId, suffix);
      id = `${baseId}~${suffix}`;
      diagnostics.push({ type: "duplicate-id", index, originalId: baseId, repairedId: id });
    } else if (!originalId) {
      diagnostics.push({ type: "missing-id", index, repairedId: id });
    }
    usedIds.add(id);
    return { ...group, id };
  });

  const validIds = new Set(normalized.map(group => String(group.id)));
  for (const group of normalized) {
    const id = String(group.id);
    const parentId = String(group.parentGroupId ?? "");
    if (parentId && (parentId === id || !validIds.has(parentId))) {
      group.parentGroupId = "";
      diagnostics.push({ type: "invalid-parent", groupId: id, originalParentId: parentId });
    }
  }

  const hierarchy = buildGroupHierarchy(normalized, components);
  for (const group of normalized) {
    const id = String(group.id);
    const storedParent = String(group.parentGroupId ?? "");
    const resolvedParent = hierarchy.parentById.get(id) ?? "";
    if (storedParent !== resolvedParent) {
      group.parentGroupId = resolvedParent;
      diagnostics.push({ type: "cycle-repaired", groupId: id, originalParentId: storedParent });
    }
  }
  return { groups: normalized, diagnostics };
}

/**
 * Returns the groups whose complete descendant composition is included in a selection.
 * Direct membership may contain a single component or none when the group owns child groups.
 * Callers remap IDs and detach a copied root when its original parent is not included.
 */
export function getGroupsFullyContainedInSelection(groups = [], components = [], selectedComponentIds = []) {
  const hierarchy = buildGroupHierarchy(groups, components);
  const selected = new Set([...selectedComponentIds].map(String));
  return (groups ?? []).filter(group => {
    const id = String(group?.id ?? "");
    const descendants = hierarchy.descendants.get(id) ?? [];
    return id !== "" && descendants.length > 0 && descendants.every(componentId => selected.has(String(componentId)));
  }).map(group => ({
    ...group,
    componentIds: [...(hierarchy.directComponents.get(String(group.id)) ?? [])]
  }));
}

/**
 * Returns only groups explicitly selected as groups, not every ancestor whose
 * descendants happen to be selected as individual components.
 */
export function getExplicitlySelectedGroups(groups = [], hierarchy, selectedComponentIds = [], selectedGroupIds = []) {
  // A group is a structural selection in its own right. Its identity must not
  // depend on the visual component selection being perfectly synchronized.
  const selectedGroups = new Set([...selectedGroupIds].map(String));
  return (groups ?? []).filter(group => {
    const id = String(group?.id ?? "");
    return id !== "" && selectedGroups.has(id)
      && (hierarchy?.descendants?.get(id) ?? []).length > 0;
  });
}

/**
 * Resolves a group-surface context-menu target without discarding an existing
 * multi-selection. Right-clicking an already selected group preserves the
 * explicit structural selection; a new target replaces it.
 */
export function resolveGroupContextMenuSelection({
  groupId,
  selectedComponentIds = [],
  selectedGroupIds = [],
  selectedGroupId = null,
  hierarchy
} = {}) {
  const targetId = String(groupId ?? "");
  if (!targetId || !hierarchy?.groupById?.has(targetId)) {
    return {
      componentIds: [...new Set([...selectedComponentIds].map(String))],
      groupIds: [...new Set([...selectedGroupIds].map(String))],
      selectedGroupId: selectedGroupId == null ? null : String(selectedGroupId)
    };
  }

  const currentGroupIds = new Set([...selectedGroupIds].map(String));
  if (selectedGroupId) currentGroupIds.add(String(selectedGroupId));
  const currentComponentIds = [...new Set([...selectedComponentIds].map(String))];

  if (currentGroupIds.has(targetId)) {
    const retainedGroupIds = [...currentGroupIds].filter(id => {
      const descendants = hierarchy.descendants?.get(id) ?? [];
      return hierarchy.groupById.has(id) && descendants.length > 0;
    });
    return {
      componentIds: currentComponentIds,
      groupIds: retainedGroupIds,
      selectedGroupId: selectedGroupId == null ? null : String(selectedGroupId)
    };
  }

  return {
    componentIds: [...(hierarchy.descendants?.get(targetId) ?? [])].map(String),
    groupIds: [targetId],
    selectedGroupId: targetId
  };
}

/**
 * Removes groups that no longer contain any descendant components.
 * Groups with a single direct component or nested child groups remain valid.
 */
/**
 * Resolves the group level to remove. An explicitly selected group takes
 * precedence; otherwise only the outermost fully selected groups are removed,
 * preserving nested groups as independent compositions.
 */
export function getGroupsSelectedForUngroup(groups = [], components = [], selectedComponentIds = [], selectedGroupIds = []) {
  const tree = buildGroupHierarchy(groups, components);
  const selectedComponents = new Set([...selectedComponentIds].map(String));
  const explicitIds = new Set([...selectedGroupIds].map(String));
  const explicitlySelected = (groups ?? []).filter(group => {
    const id = String(group?.id ?? "");
    return explicitIds.has(id) && (tree.descendants.get(id) ?? []).length > 0;
  });
  if (explicitlySelected.length) return explicitlySelected;

  const completeGroups = (groups ?? []).filter(group => {
    const descendants = tree.descendants.get(String(group?.id ?? "")) ?? [];
    return descendants.length > 0 && descendants.every(id => selectedComponents.has(String(id)));
  });

  const completeIds = new Set(completeGroups.map(group => String(group.id)));
  return completeGroups.filter(group => {
    let parentId = tree.parentById.get(String(group.id)) ?? "";
    const visited = new Set();
    while (parentId && !visited.has(parentId)) {
      if (completeIds.has(parentId)) return false;
      visited.add(parentId);
      parentId = tree.parentById.get(parentId) ?? "";
    }
    return true;
  });
}

export function pruneEmptyGroups(groups = [], components = []) {
  const hierarchy = buildGroupHierarchy(groups, components);
  return (groups ?? []).filter(group =>
    (hierarchy.descendants.get(String(group?.id ?? "")) ?? []).length > 0
  );
}

/** Returns only the direct component siblings of the selected component. */
export function getGroupInspectionComponentIds(componentId, hierarchy) {
  const ownerId = hierarchy?.componentOwner?.get(String(componentId ?? ""));
  return ownerId ? [...(hierarchy.directComponents?.get(String(ownerId)) ?? [])] : [];
}

export function getGroupDescendantComponentIds(groupId, hierarchy) {
  return [...(hierarchy?.descendants?.get(String(groupId)) ?? [])];
}

export function validateGroupParent(groups = [], groupId, parentGroupId = "") {
  const id = String(groupId ?? ""), parent = String(parentGroupId ?? "");
  const map = new Map();
  for (const group of groups ?? []) {
    const candidateId = String(group?.id ?? "");
    if (candidateId && !map.has(candidateId)) map.set(candidateId, group);
  }
  if (!id || id === parent || !map.has(id)) return false;
  if (parent && !map.has(parent)) return false;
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
