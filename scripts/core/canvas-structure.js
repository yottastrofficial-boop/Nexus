/**
 * Ordered Canvas structure.
 *
 * Groups and components remain independent records, while this module builds
 * one mixed tree for the hierarchy panel. Persisted childOrder/rootOrder are
 * optional; layouts without them retain the legacy deterministic order.
 */

const asId = value => String(value ?? "").trim();
const refKey = ref => `${ref.type}:${ref.id}`;
const isValidRef = ref => ref && (ref.type === "group" || ref.type === "component") && asId(ref.id);

function applyOrder(preferred, fallback, allowed, diagnostics, owner) {
  const result = [], seen = new Set();
  for (const raw of Array.isArray(preferred) ? preferred : []) {
    if (!isValidRef(raw)) {
      diagnostics.push({ code: "invalid-order-reference", owner });
      continue;
    }
    const ref = { type: raw.type, id: asId(raw.id) };
    const key = refKey(ref);
    if (!allowed.has(key)) {
      diagnostics.push({ code: "stale-order-reference", owner, node: ref });
      continue;
    }
    if (seen.has(key)) {
      diagnostics.push({ code: "duplicate-order-reference", owner, node: ref });
      continue;
    }
    seen.add(key);
    result.push(ref);
  }
  for (const ref of fallback) {
    const key = refKey(ref);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(ref);
  }
  return result;
}

/**
 * Creates a read-only structural view from persisted group/component records.
 *
 * New layouts can persist:
 * - layout.rootOrder: [{type:"group"|"component", id}]
 * - group.childOrder: [{type:"group"|"component", id}]
 *
 * Legacy parentGroupId/componentIds remain accepted as the ownership source.
 */
export function buildCanvasStructure(groups = [], components = [], layout = {}) {
  const sourceGroups = Array.isArray(groups) ? groups : [];
  const sourceComponents = Array.isArray(components) ? components : [];
  const groupById = new Map(), componentById = new Map(), diagnostics = [];

  for (const group of sourceGroups) {
    const id = asId(group?.id);
    if (!id) { diagnostics.push({ code: "missing-group-id" }); continue; }
    if (groupById.has(id)) { diagnostics.push({ code: "duplicate-group-id", id }); continue; }
    groupById.set(id, group);
  }
  for (const component of sourceComponents) {
    const id = asId(component?.id);
    if (!id) { diagnostics.push({ code: "missing-component-id" }); continue; }
    if (componentById.has(id)) { diagnostics.push({ code: "duplicate-component-id", id }); continue; }
    componentById.set(id, component);
  }

  const parentById = new Map();
  for (const [id, group] of groupById) {
    const requested = asId(group.parentGroupId);
    if (requested && groupById.has(requested) && requested !== id) parentById.set(id, requested);
    else {
      parentById.set(id, "");
      if (requested) diagnostics.push({ code: "invalid-group-parent", id, parentId: requested });
    }
  }

  // Break corrupt cycles deterministically without mutating persisted records.
  for (const id of groupById.keys()) {
    const path = new Set([id]);
    let cursor = parentById.get(id), cyclic = false;
    while (cursor) {
      if (path.has(cursor)) { cyclic = true; break; }
      path.add(cursor);
      cursor = parentById.get(cursor) ?? "";
    }
    if (cyclic) {
      parentById.set(id, "");
      diagnostics.push({ code: "group-cycle", id });
    }
  }

  const directComponents = new Map([...groupById.keys()].map(id => [id, []]));
  const componentOwner = new Map();
  for (const [groupId, group] of groupById) {
    for (const rawId of Array.isArray(group.componentIds) ? group.componentIds : []) {
      const id = asId(rawId);
      if (!componentById.has(id)) {
        diagnostics.push({ code: "missing-component-reference", groupId, componentId: id });
        continue;
      }
      if (componentOwner.has(id)) {
        diagnostics.push({ code: "duplicate-component-owner", componentId: id, ownerId: componentOwner.get(id), duplicateGroupId: groupId });
        continue;
      }
      componentOwner.set(id, groupId);
      directComponents.get(groupId).push(id);
    }
  }

  const childGroups = new Map([...groupById.keys()].map(id => [id, []]));
  const rootGroups = [];
  for (const [id] of groupById) {
    const parentId = parentById.get(id);
    if (parentId) childGroups.get(parentId).push(id);
    else rootGroups.push(id);
  }

  const children = new Map();
  for (const [groupId, group] of groupById) {
    const fallback = [
      ...directComponents.get(groupId).map(id => ({ type: "component", id })),
      ...childGroups.get(groupId).map(id => ({ type: "group", id }))
    ];
    const allowed = new Set(fallback.map(refKey));
    children.set(groupId, applyOrder(group.childOrder, fallback, allowed, diagnostics, `group:${groupId}`));
  }

  const looseComponents = [...componentById.keys()]
    .filter(id => !componentOwner.has(id))
    .map(id => ({ type: "component", id }));
  const rootFallback = [
    ...rootGroups.map(id => ({ type: "group", id })),
    ...looseComponents
  ];
  const rootAllowed = new Set(rootFallback.map(refKey));
  const roots = applyOrder(layout?.rootOrder, rootFallback, rootAllowed, diagnostics, "canvas-root");

  const rows = [], descendants = new Map(), depthById = new Map(), parentByNode = new Map();
  const stack = roots.slice().reverse().map(ref => ({ ref, depth: 0, parent: "" }));
  const visited = new Set();

  while (stack.length) {
    const entry = stack.pop(), { ref, depth, parent } = entry;
    const key = refKey(ref);
    if (visited.has(key)) continue;
    visited.add(key);
    parentByNode.set(key, parent);
    if (ref.type === "component") {
      rows.push({ id: ref.id, kind: "component", depth, parentId: parent || "" });
      continue;
    }

    depthById.set(ref.id, depth);
    const groupChildren = children.get(ref.id) ?? [];
    const directIds = directComponents.get(ref.id) ?? [];
    const descendantIds = [];
    rows.push({
      id: ref.id,
      kind: "group",
      depth,
      group: groupById.get(ref.id),
      componentIds: [],
      directComponentIds: [...directIds],
      childOrder: groupChildren
    });

    for (let index = groupChildren.length - 1; index >= 0; index--) {
      stack.push({ ref: groupChildren[index], depth: depth + 1, parent: key });
    }
    // The descendant list is filled from the final flat rows below.
    descendants.set(ref.id, descendantIds);
  }

  const groupRowById = new Map(rows.filter(row => row.kind === "group").map(row => [row.id, row]));
  for (const row of rows) {
    if (row.kind !== "component") continue;
    const ownerKey = parentByNode.get(`component:${row.id}`) ?? "";
    if (!ownerKey) continue;
    const ownerId = ownerKey.slice("group:".length);
    const ownerRow = groupRowById.get(ownerId);
    if (ownerRow) ownerRow.componentIds.push(row.id);
  }
  for (const row of rows) {
    if (row.kind !== "group") continue;
    row.componentIds = rows
      .filter(candidate => candidate.kind === "component" && isDescendantNode(`component:${candidate.id}`, `group:${row.id}`, parentByNode))
      .map(candidate => candidate.id);
  }

  return {
    groupById,
    componentById,
    parentById,
    parentByNode,
    directComponents,
    componentOwner,
    childGroups,
    children,
    roots,
    rows,
    descendants: new Map([...groupById.keys()].map(id => [
      id,
      rows.filter(row => row.kind === "component" && isDescendantNode(`component:${row.id}`, `group:${id}`, parentByNode)).map(row => row.id)
    ])),
    depthById,
    diagnostics
  };
}

function isDescendantNode(nodeKey, ancestorKey, parentByNode) {
  let cursor = parentByNode.get(nodeKey) ?? "";
  const seen = new Set();
  while (cursor && !seen.has(cursor)) {
    if (cursor === ancestorKey) return true;
    seen.add(cursor);
    cursor = parentByNode.get(cursor) ?? "";
  }
  return false;
}

/**
 * Moves or reorders one structural node as a single transaction.
 * Component ownership and group parenting remain in their legacy-compatible
 * fields; mixed sibling order is persisted through childOrder/rootOrder.
 */
export function moveCanvasNode(groups = [], components = [], layout = {}, nodeRef, destinationGroupId = "", index = undefined) {
  const structure = buildCanvasStructure(groups, components, layout);
  const ref = { type: nodeRef?.type, id: asId(nodeRef?.id) };
  if (!isValidRef(ref)) return { ok: false, reason: "invalid-node", groups, layout };
  if (ref.type === "group" ? !structure.groupById.has(ref.id) : !structure.componentById.has(ref.id)) {
    return { ok: false, reason: "missing-node", groups, layout };
  }

  const destination = asId(destinationGroupId);
  if (destination && !structure.groupById.has(destination)) {
    return { ok: false, reason: "missing-destination", groups, layout };
  }
  if (ref.type === "group") {
    let cursor = destination;
    const visited = new Set();
    while (cursor && !visited.has(cursor)) {
      if (cursor === ref.id) return { ok: false, reason: "cycle", groups, layout };
      visited.add(cursor);
      cursor = structure.parentById.get(cursor) ?? "";
    }
  }

  const nodeKey = refKey(ref);
  const sourceParentKey = structure.parentByNode.get(nodeKey) ?? "";
  const sourceParent = sourceParentKey ? sourceParentKey.slice("group:".length) : "";
  const sourceList = sourceParent ? structure.children.get(sourceParent) ?? [] : structure.roots;
  const destinationList = destination ? structure.children.get(destination) ?? [] : structure.roots;
  const remaining = sourceList.filter(item => refKey(item) !== nodeKey);
  const targetBase = sourceParent === destination ? remaining : [...destinationList];
  const targetIndex = Number.isInteger(index) ? Math.max(0, Math.min(index, targetBase.length)) : targetBase.length;
  const target = [...targetBase.slice(0, targetIndex), ref, ...targetBase.slice(targetIndex)];

  if (sourceParent === destination && target.length === sourceList.length &&
      target.every((item, position) => refKey(item) === refKey(sourceList[position]))) {
    return { ok: true, changed: false, reason: "unchanged", groups, layout, structure };
  }

  const nextGroups = groups.map(group => {
    const next = { ...group };
    if (ref.type === "group" && String(group.id) === ref.id) next.parentGroupId = destination;
    if (ref.type === "component") {
      next.componentIds = (Array.isArray(group.componentIds) ? group.componentIds : [])
        .filter(id => String(id) !== ref.id);
      if (String(group.id) === destination) next.componentIds.push(ref.id);
    }
    if (String(group.id) === sourceParent || String(group.id) === destination) {
      const ordered = String(group.id) === destination ? target : remaining;
      next.childOrder = ordered.map(item => ({ ...item }));
    }
    return next;
  });

  const nextRootOrder = sourceParent === destination
    ? (sourceParent ? structure.roots : target)
    : sourceParent
      ? [...structure.roots.filter(item => refKey(item) !== nodeKey)]
      : remaining;
  const finalRootOrder = destination
    ? nextRootOrder
    : target;

  const nextLayout = { ...layout, rootOrder: finalRootOrder.map(item => ({ ...item })) };
  const nextStructure = buildCanvasStructure(nextGroups, components, nextLayout);
  return {
    ok: true,
    changed: true,
    reason: "",
    groups: nextGroups,
    layout: nextLayout,
    structure: nextStructure
  };
}

/** Returns the canonical mixed order for persistence without mutating records. */
export function serializeCanvasStructureOrder(structure) {
  if (!structure || !Array.isArray(structure.roots)) return { rootOrder: [], groupChildOrders: new Map() };
  return {
    rootOrder: structure.roots.map(ref => ({ ...ref })),
    groupChildOrders: new Map([...structure.children].map(([id, refs]) => [
      id,
      refs.map(ref => ({ ...ref }))
    ]))
  };
}


/**
 * Creates a structural group from explicitly selected groups and components.
 * Selection is interpreted as nodes, not as a flattened list of descendants.
 * Mixed sibling order is preserved in rootOrder/childOrder.
 */
export function groupCanvasNodes(groups = [], components = [], layout = {}, selectedRefs = [], groupId, groupName = "Grupo") {
  const structure = buildCanvasStructure(groups, components, layout);
  const requested = new Map();
  for (const raw of Array.isArray(selectedRefs) ? selectedRefs : []) {
    const ref = { type: raw?.type, id: asId(raw?.id) };
    if (!isValidRef(ref)) continue;
    if (ref.type === "group" ? !structure.groupById.has(ref.id) : !structure.componentById.has(ref.id)) continue;
    requested.set(refKey(ref), ref);
  }

  // Selecting a parent group already includes its complete subtree. Do not
  // detach a nested group separately when an ancestor is also selected.
  const requestedGroupIds = new Set([...requested.values()].filter(ref => ref.type === "group").map(ref => ref.id));
  const selectedGroups = [...requestedGroupIds].filter(id => {
    let parent = structure.parentById.get(id) ?? "";
    const visited = new Set();
    while (parent && !visited.has(parent)) {
      if (requestedGroupIds.has(parent)) return false;
      visited.add(parent);
      parent = structure.parentById.get(parent) ?? "";
    }
    return true;
  });
  const coveredComponents = new Set(selectedGroups.flatMap(id => structure.descendants.get(id) ?? []));
  const directComponents = [...requested.values()]
    .filter(ref => ref.type === "component" && !coveredComponents.has(ref.id))
    .map(ref => ref.id);
  const refs = [
    ...selectedGroups.map(id => ({ type: "group", id })),
    ...directComponents.map(id => ({ type: "component", id }))
  ];
  const selectedKeys = new Set(refs.map(refKey));
  if (!asId(groupId) || refs.length < 2) {
    return { ok: false, reason: "insufficient-selection", groups, layout, structure };
  }

  // Use the existing mixed tree order, not array order, to retain the order
  // users see in the hierarchy panel.
  const orderedRefs = structure.rows
    .filter(row => selectedKeys.has(refKey({ type: row.kind, id: row.id })))
    .map(row => ({ type: row.kind, id: String(row.id) }));
  const parentByRef = new Map(orderedRefs.map(ref => [
    refKey(ref),
    structure.parentByNode.get(refKey(ref)) ?? ""
  ]));
  const parents = [...new Set(orderedRefs.map(ref => parentByRef.get(refKey(ref)) ?? ""))];
  const destinationParent = parents.length === 1 ? parents[0] : "";
  const originalSiblings = destinationParent
    ? (structure.children.get(destinationParent) ?? [])
    : structure.roots;
  const selectedSiblingIndexes = originalSiblings
    .map((ref, index) => selectedKeys.has(refKey(ref)) ? index : -1)
    .filter(index => index >= 0);
  const insertionIndex = selectedSiblingIndexes.length
    ? Math.min(...selectedSiblingIndexes)
    : originalSiblings.length;
  const remainingSiblings = originalSiblings.filter(ref => !selectedKeys.has(refKey(ref)));
  const precedingRemaining = originalSiblings
    .slice(0, insertionIndex)
    .filter(ref => !selectedKeys.has(refKey(ref))).length;
  const nextSiblings = [
    ...remainingSiblings.slice(0, precedingRemaining),
    { type: "group", id: asId(groupId) },
    ...remainingSiblings.slice(precedingRemaining)
  ];

  const affectedParents = new Set(parents);
  if (destinationParent) affectedParents.add(destinationParent);
  const nextGroups = (Array.isArray(groups) ? groups : []).map(group => {
    const next = { ...group };
    const id = asId(group.id);
    if (selectedGroups.includes(id)) next.parentGroupId = asId(groupId);
    if (directComponents.includes(id)) {
      // Component IDs are not group IDs; this branch intentionally does nothing.
    }
    if (directComponents.length) {
      next.componentIds = (Array.isArray(group.componentIds) ? group.componentIds : [])
        .filter(componentId => !directComponents.includes(asId(componentId)));
    }
    if (affectedParents.has(id)) {
      next.childOrder = (structure.children.get(id) ?? [])
        .filter(ref => !selectedKeys.has(refKey(ref)))
        .map(ref => ({ ...ref }));
      if (id === destinationParent) next.childOrder = nextSiblings.map(ref => ({ ...ref }));
    }
    return next;
  });

  const group = {
    id: asId(groupId),
    name: String(groupName ?? "Grupo").trim().slice(0, 48) || "Grupo",
    parentGroupId: destinationParent,
    componentIds: [...directComponents],
    childOrder: orderedRefs.map(ref => ({ ...ref })),
    kind: "container",
    layoutMode: "free"
  };
  nextGroups.push(group);

  const rootOrder = structure.roots
    .filter(ref => !selectedKeys.has(refKey(ref)))
    .map(ref => ({ ...ref }));
  if (!destinationParent) {
    rootOrder.splice(precedingRemaining, 0, { type: "group", id: group.id });
  }
  const nextLayout = { ...layout, rootOrder };
  const nextStructure = buildCanvasStructure(nextGroups, components, nextLayout);
  return {
    ok: true,
    groups: nextGroups,
    layout: nextLayout,
    structure: nextStructure,
    group
  };
}
