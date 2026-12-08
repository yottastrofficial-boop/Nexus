/**
 * Canonical hierarchy helpers for Canvas groups.
 * Groups own direct componentIds and may contain child groups through parentGroupId.
 */
export function buildGroupHierarchy(groups = [], components = []) {
  const validGroups = Array.isArray(groups) ? groups.filter(group => group && group.id) : [];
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
 * Removes groups that no longer contain any descendant components.
 * Groups with a single direct component or nested child groups remain valid.
 */
export function pruneEmptyGroups(groups = [], components = []) {
  const hierarchy = buildGroupHierarchy(groups, components);
  return (groups ?? []).filter(group =>
    (hierarchy.descendants.get(String(group?.id ?? "")) ?? []).length > 0
  );
}

export function getGroupDescendantComponentIds(groupId, hierarchy) {
  return [...(hierarchy?.descendants?.get(String(groupId)) ?? [])];
}

export function getGroupSubtreeIds(groupId, hierarchy) {
  const rootId = String(groupId ?? "");
  if (!rootId || !hierarchy?.groupById?.has(rootId)) return [];
  const ids = [], seen = new Set(), stack = [rootId];
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
    for (const childId of hierarchy.children.get(id) ?? []) stack.push(childId);
  }
  return ids;
}


export function validateGroupParent(groups = [], groupId, parentGroupId = "") {
  const id = String(groupId ?? ""), parent = String(parentGroupId ?? "");
  if (!id || id === parent) return false;
  const map = new Map((groups ?? []).map(group => [String(group.id), group]));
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
        !["id", "parentGroupId", "componentIds", "x", "y", "w", "h", "z", "stackOrder", "layoutOrigin"].includes(key)
      )),
      componentIds: componentSnapshots,
      groups: childIds.map(childId => snapshots.get(childId)).filter(Boolean)
    });
  }

  return snapshots.get(rootId) ?? null;
}


/** Resolve visibility and lock state through the complete group ancestry. */
export function getEffectiveGroupState(hierarchy, groupId) {
  const state = { hidden: false, locked: false, groupId: String(groupId ?? "") };
  let cursor = state.groupId;
  const visited = new Set();
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const group = hierarchy?.groupById?.get(cursor);
    if (!group) break;
    const enabled = value => value === true || value === 1 || String(value ?? "").trim().toLowerCase() === "true";
    state.hidden ||= enabled(group.hidden);
    state.locked ||= enabled(group.locked);
    cursor = hierarchy?.parentById?.get(cursor) ?? "";
  }
  return state;
}


/** Reorders a complete group subtree relative to another group without splitting descendants. */
export function reorderGroupSubtree(groups = [], hierarchy, sourceGroupId, targetGroupId, placement = "before") {
  const sourceId = String(sourceGroupId ?? ""), targetId = String(targetGroupId ?? "");
  if (!sourceId || !targetId || sourceId === targetId || !hierarchy?.groupById?.has(sourceId) || !hierarchy.groupById.has(targetId)) return groups;
  const sourceIds = new Set(getGroupSubtreeIds(sourceId, hierarchy));
  if (sourceIds.has(targetId)) return groups;
  const targetIds = new Set(getGroupSubtreeIds(targetId, hierarchy));
  const sourceBlock = (groups ?? []).filter(group => sourceIds.has(String(group?.id ?? "")));
  const remaining = (groups ?? []).filter(group => !sourceIds.has(String(group?.id ?? "")));
  const targetIndexes = remaining
    .map((group, index) => targetIds.has(String(group?.id ?? "")) ? index : -1)
    .filter(index => index >= 0);
  if (!sourceBlock.length || !targetIndexes.length) return groups;
  const firstTargetIndex = targetIndexes.reduce((minimum, index) => Math.min(minimum, index), Infinity);
  const lastTargetIndex = targetIndexes.reduce((maximum, index) => Math.max(maximum, index), -Infinity);
  const insertAt = placement === "before" ? firstTargetIndex : lastTargetIndex + 1;
  return remaining.slice(0, insertAt).concat(sourceBlock, remaining.slice(insertAt));
}
