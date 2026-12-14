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

  // Layouts predating mixed rootOrder/childOrder relied on numeric z and
  // stackOrder. Preserve that visual order during their first structural read
  // instead of placing every group before every loose component.
  const numericOrder = value => {
    if (value === null || value === undefined || value === "") return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  };
  // The previous flat renderer treated absent component z/stackOrder as zero.
  // Keep that default for components while allowing groups without their own
  // numeric order to inherit the earliest order from their descendants.
  const legacyComponentOrder = value => numericOrder(value) ?? 0;
  const groupOrderCache = new Map();
  const groupStackCache = new Map();
  const getGroupLegacyOrder = (groupId, visiting = new Set()) => {
    if (groupOrderCache.has(groupId)) return groupOrderCache.get(groupId);
    if (visiting.has(groupId)) return null;
    const group = groupById.get(groupId);
    if (!group) return null;
    const nextVisiting = new Set(visiting).add(groupId);
    const ownOrder = numericOrder(group.z);
    const descendantOrders = [
      ...(directComponents.get(groupId) ?? []).map(id => legacyComponentOrder(componentById.get(id)?.z)),
      ...(childGroups.get(groupId) ?? []).map(id => getGroupLegacyOrder(id, nextVisiting))
    ].filter(value => value !== null);
    const resolved = ownOrder ?? (descendantOrders.length ? Math.min(...descendantOrders) : 0);
    groupOrderCache.set(groupId, resolved);
    return resolved;
  };
  const getGroupLegacyStack = (groupId, visiting = new Set()) => {
    if (groupStackCache.has(groupId)) return groupStackCache.get(groupId);
    if (visiting.has(groupId)) return null;
    const group = groupById.get(groupId);
    if (!group) return null;
    const nextVisiting = new Set(visiting).add(groupId);
    const ownStack = numericOrder(group.stackOrder);
    const descendantStacks = [
      ...(directComponents.get(groupId) ?? []).map(id => legacyComponentOrder(componentById.get(id)?.stackOrder)),
      ...(childGroups.get(groupId) ?? []).map(id => getGroupLegacyStack(id, nextVisiting))
    ].filter(value => value !== null);
    const resolved = ownStack ?? (descendantStacks.length ? Math.min(...descendantStacks) : 0);
    groupStackCache.set(groupId, resolved);
    return resolved;
  };
  const getLegacyOrder = ref => ref.type === "component"
    ? legacyComponentOrder(componentById.get(ref.id)?.z)
    : getGroupLegacyOrder(ref.id);
  const getLegacyStack = ref => ref.type === "component"
    ? legacyComponentOrder(componentById.get(ref.id)?.stackOrder)
    : getGroupLegacyStack(ref.id);
  const sortLegacyOrder = refs => refs
    .map((ref, index) => ({ ref, index, order: getLegacyOrder(ref), stack: getLegacyStack(ref) }))
    .sort((a, b) =>
      (a.order ?? Number.POSITIVE_INFINITY) - (b.order ?? Number.POSITIVE_INFINITY) ||
      (a.stack ?? Number.POSITIVE_INFINITY) - (b.stack ?? Number.POSITIVE_INFINITY) ||
      a.index - b.index
    )
    .map(entry => entry.ref);

  const children = new Map();
  for (const [groupId, group] of groupById) {
    const fallback = sortLegacyOrder([
      ...directComponents.get(groupId).map(id => ({ type: "component", id })),
      ...childGroups.get(groupId).map(id => ({ type: "group", id }))
    ]);
    const allowed = new Set(fallback.map(refKey));
    children.set(groupId, applyOrder(group.childOrder, fallback, allowed, diagnostics, `group:${groupId}`));
  }

  const looseComponents = [...componentById.keys()]
    .filter(id => !componentOwner.has(id))
    .map(id => ({ type: "component", id }));
  const rootFallback = sortLegacyOrder([
    ...rootGroups.map(id => ({ type: "group", id })),
    ...looseComponents
  ]);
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
  if (structure.diagnostics.some(item =>
    ["duplicate-group-id", "duplicate-component-id", "duplicate-component-owner", "group-cycle"].includes(item.code)
  )) {
    return { ok: false, reason: "ambiguous-identities", groups, layout };
  }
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

/**
 * Creates one structural group from selected Canvas nodes.
 * Selection is normalized to top-level nodes, and affected sibling orders
 * are rewritten atomically so no stale root/child order references remain.
 */
export function groupCanvasNodes(groups = [], components = [], layout = {}, nodeRefs = [], groupDefinition = {}) {
  const structure = buildCanvasStructure(groups, components, layout);
  if (structure.diagnostics.some(item =>
    ["duplicate-group-id", "duplicate-component-id", "duplicate-component-owner", "group-cycle"].includes(item.code)
  )) {
    return { ok: false, reason: "ambiguous-identities", groups, layout };
  }
  const requested = [], seen = new Set();
  for (const raw of Array.isArray(nodeRefs) ? nodeRefs : []) {
    const ref = { type: raw?.type, id: asId(raw?.id) };
    if (!isValidRef(ref)) continue;
    const key = refKey(ref);
    if (seen.has(key)) continue;
    const exists = ref.type === "group" ? structure.groupById.has(ref.id) : structure.componentById.has(ref.id);
    if (!exists) return { ok: false, reason: "missing-node", groups, layout };
    seen.add(key); requested.push(ref);
  }
  const requestedGroupIds = new Set(requested.filter(ref => ref.type === "group").map(ref => ref.id));
  const topGroups = requested.filter(ref => {
    if (ref.type !== "group") return false;
    let parent = structure.parentById.get(ref.id) ?? ""; const visited = new Set();
    while (parent && !visited.has(parent)) {
      if (requestedGroupIds.has(parent)) return false;
      visited.add(parent); parent = structure.parentById.get(parent) ?? "";
    }
    return true;
  });
  const coveredComponents = new Set(topGroups.flatMap(ref => structure.descendants.get(ref.id) ?? []));
  const directComponents = requested.filter(ref => ref.type === "component" && !coveredComponents.has(ref.id)).map(ref => ref.id);
  const selectedRefs = [...topGroups, ...directComponents.map(id => ({ type: "component", id }))];
  if (selectedRefs.length < 2) return { ok: false, reason: "insufficient-selection", groups, layout };
  const selectedKeys = new Set(selectedRefs.map(refKey));
  const parentIds = selectedRefs.map(ref => {
    const parentKey = structure.parentByNode.get(refKey(ref)) ?? "";
    return parentKey.startsWith("group:") ? parentKey.slice("group:".length) : "";
  });
  const commonParent = parentIds.every(id => id === parentIds[0]) ? parentIds[0] : "";
  const orderIndex = new Map(structure.rows.map((row, index) => [row.kind + ":" + row.id, index]));
  selectedRefs.sort((a, b) => (orderIndex.get(refKey(a)) ?? Number.MAX_SAFE_INTEGER) - (orderIndex.get(refKey(b)) ?? Number.MAX_SAFE_INTEGER));
  const groupId = asId(groupDefinition.id);
  if (!groupId || structure.groupById.has(groupId)) return { ok: false, reason: "invalid-group-id", groups, layout };
  const nextGroups = groups.map(group => {
    const id = asId(group?.id), children = structure.children.get(id) ?? [];
    let nextChildren = children.filter(ref => !selectedKeys.has(refKey(ref)));
    if (id === commonParent) {
      const positions = children.map((ref, index) => selectedKeys.has(refKey(ref)) ? index : -1).filter(index => index >= 0);
      const insertion = positions.length ? Math.min(...positions) : nextChildren.length;
      nextChildren = [...nextChildren.slice(0, insertion), { type: "group", id: groupId }, ...nextChildren.slice(insertion)];
    }
    return {
      ...group,
      ...(topGroups.some(ref => ref.id === id) ? { parentGroupId: groupId } : {}),
      componentIds: (Array.isArray(group.componentIds) ? group.componentIds : []).filter(id => !directComponents.includes(asId(id))),
      childOrder: nextChildren.map(ref => ({ ...ref }))
    };
  });
  const newGroup = { ...groupDefinition, id: groupId, parentGroupId: commonParent, componentIds: [...directComponents], childOrder: selectedRefs.map(ref => ({ ...ref })) };
  nextGroups.push(newGroup);
  let rootOrder = (structure.roots ?? []).filter(ref => !selectedKeys.has(refKey(ref)));
  if (!commonParent) {
    const positions = (structure.roots ?? []).map((ref, index) => selectedKeys.has(refKey(ref)) ? index : -1).filter(index => index >= 0);
    const insertion = positions.length ? Math.min(...positions) : rootOrder.length;
    rootOrder = [...rootOrder.slice(0, insertion), { type: "group", id: groupId }, ...rootOrder.slice(insertion)];
  }
  const nextLayout = { ...layout, rootOrder: rootOrder.map(ref => ({ ...ref })) };
  const nextStructure = buildCanvasStructure(nextGroups, components, nextLayout);
  return { ok: true, changed: true, group: newGroup, groups: nextGroups, layout: nextLayout, structure: nextStructure, selectedComponentIds: [...(nextStructure.descendants.get(groupId) ?? [])] };
}


/**
 * Moves a set of selected structural nodes as one transaction.
 * Selected groups carry their descendants; direct component selections that
 * are already covered by those groups are not detached a second time.
 */
/**
 * Reorders selected structural nodes inside their existing sibling context.
 * The mixed rootOrder/childOrder tree is authoritative; legacy z fields are
 * deliberately left untouched and are not used to determine visual order.
 */
export function reorderCanvasNodes(groups = [], components = [], layout = {}, nodeRefs = [], direction = "forward") {
  const structure = buildCanvasStructure(groups, components, layout);
  if (structure.diagnostics.some(item =>
    ["duplicate-group-id", "duplicate-component-id", "duplicate-component-owner", "group-cycle"].includes(item.code)
  )) {
    return { ok: false, reason: "ambiguous-identities", groups, layout };
  }
  if (!["front", "forward", "backward", "back"].includes(direction)) {
    return { ok: false, reason: "invalid-direction", groups, layout };
  }

  const requested = [], seen = new Set();
  for (const raw of Array.isArray(nodeRefs) ? nodeRefs : []) {
    const ref = { type: raw?.type, id: asId(raw?.id) };
    if (!isValidRef(ref)) continue;
    const key = refKey(ref);
    if (seen.has(key)) continue;
    const exists = ref.type === "group" ? structure.groupById.has(ref.id) : structure.componentById.has(ref.id);
    if (!exists) return { ok: false, reason: "missing-node", groups, layout };
    seen.add(key);
    requested.push(ref);
  }

  const selectedGroupIds = new Set(requested.filter(ref => ref.type === "group").map(ref => ref.id));
  const topGroups = requested.filter(ref => {
    if (ref.type !== "group") return false;
    let parent = structure.parentById.get(ref.id) ?? "";
    const visited = new Set();
    while (parent && !visited.has(parent)) {
      if (selectedGroupIds.has(parent)) return false;
      visited.add(parent);
      parent = structure.parentById.get(parent) ?? "";
    }
    return true;
  });
  const coveredComponents = new Set(topGroups.flatMap(ref => structure.descendants.get(ref.id) ?? []));
  const directComponents = requested
    .filter(ref => ref.type === "component" && !coveredComponents.has(ref.id))
    .map(ref => ref.id);
  const selectedRefs = [...topGroups, ...directComponents.map(id => ({ type: "component", id }))];
  if (!selectedRefs.length) return { ok: false, reason: "missing-node", groups, layout };

  const parentIds = selectedRefs.map(ref => {
    const parentKey = structure.parentByNode.get(refKey(ref)) ?? "";
    return parentKey.startsWith("group:") ? parentKey.slice("group:".length) : "";
  });
  const parentId = parentIds[0] ?? "";
  if (!parentIds.every(id => id === parentId)) {
    return { ok: false, reason: "mixed-parent-selection", groups, layout };
  }

  const siblings = parentId ? (structure.children.get(parentId) ?? []) : structure.roots;
  const selectedKeys = new Set(selectedRefs.map(refKey));
  const ordered = siblings.map(ref => ({ ...ref }));
  if (direction === "front") {
    ordered.splice(0, ordered.length, ...ordered.filter(ref => !selectedKeys.has(refKey(ref))), ...ordered.filter(ref => selectedKeys.has(refKey(ref))));
  } else if (direction === "back") {
    ordered.splice(0, ordered.length, ...ordered.filter(ref => selectedKeys.has(refKey(ref))), ...ordered.filter(ref => !selectedKeys.has(refKey(ref))));
  } else if (direction === "forward") {
    for (let index = ordered.length - 2; index >= 0; index--) {
      if (selectedKeys.has(refKey(ordered[index])) && !selectedKeys.has(refKey(ordered[index + 1]))) {
        [ordered[index], ordered[index + 1]] = [ordered[index + 1], ordered[index]];
      }
    }
  } else {
    for (let index = 1; index < ordered.length; index++) {
      if (selectedKeys.has(refKey(ordered[index])) && !selectedKeys.has(refKey(ordered[index - 1]))) {
        [ordered[index], ordered[index - 1]] = [ordered[index - 1], ordered[index]];
      }
    }
  }

  if (ordered.every((ref, index) => refKey(ref) === refKey(siblings[index]))) {
    return { ok: true, changed: false, reason: "unchanged", groups, layout, structure };
  }

  const nextGroups = groups.map(group => {
    if (parentId && asId(group.id) === parentId) {
      return {
        ...group,
        childOrder: ordered.map(ref => ({ ...ref })),
        componentIds: ordered.filter(ref => ref.type === "component").map(ref => ref.id)
      };
    }
    return group;
  });
  const nextLayout = {
    ...layout,
    rootOrder: parentId
      ? (structure.roots ?? []).map(ref => ({ ...ref }))
      : ordered.map(ref => ({ ...ref }))
  };
  const nextStructure = buildCanvasStructure(nextGroups, components, nextLayout);
  const selectedComponentIds = new Set(directComponents);
  for (const group of topGroups) {
    for (const id of nextStructure.descendants.get(group.id) ?? []) selectedComponentIds.add(id);
  }
  return {
    ok: true,
    changed: true,
    reason: "",
    groups: nextGroups,
    layout: nextLayout,
    structure: nextStructure,
    selectedComponentIds: [...selectedComponentIds],
    movedGroupIds: topGroups.map(ref => ref.id),
    movedComponentIds: directComponents
  };
}

export function moveCanvasNodes(groups = [], components = [], layout = {}, nodeRefs = [], destinationGroupId = "", index = undefined) {
  const structure = buildCanvasStructure(groups, components, layout);
  if (structure.diagnostics.some(item =>
    ["duplicate-group-id", "duplicate-component-id", "duplicate-component-owner", "group-cycle"].includes(item.code)
  )) {
    return { ok: false, reason: "ambiguous-identities", groups, layout };
  }
  const requested = [], seen = new Set();
  for (const raw of Array.isArray(nodeRefs) ? nodeRefs : []) {
    const ref = { type: raw?.type, id: asId(raw?.id) };
    if (!isValidRef(ref)) continue;
    const key = refKey(ref);
    if (seen.has(key)) continue;
    const exists = ref.type === "group" ? structure.groupById.has(ref.id) : structure.componentById.has(ref.id);
    if (!exists) return { ok: false, reason: "missing-node", groups, layout };
    seen.add(key);
    requested.push(ref);
  }

  const destination = asId(destinationGroupId);
  if (destination && !structure.groupById.has(destination)) {
    return { ok: false, reason: "missing-destination", groups, layout };
  }
  const requestedGroupIds = new Set(requested.filter(ref => ref.type === "group").map(ref => ref.id));
  const topGroups = requested.filter(ref => {
    if (ref.type !== "group") return false;
    let parent = structure.parentById.get(ref.id) ?? "";
    const visited = new Set();
    while (parent && !visited.has(parent)) {
      if (requestedGroupIds.has(parent)) return false;
      visited.add(parent);
      parent = structure.parentById.get(parent) ?? "";
    }
    return true;
  });
  for (const group of topGroups) {
    let cursor = destination;
    const visited = new Set();
    while (cursor && !visited.has(cursor)) {
      if (cursor === group.id) return { ok: false, reason: "cycle", groups, layout };
      visited.add(cursor);
      cursor = structure.parentById.get(cursor) ?? "";
    }
  }

  const coveredComponents = new Set(topGroups.flatMap(ref => structure.descendants.get(ref.id) ?? []));
  const directComponents = requested
    .filter(ref => ref.type === "component" && !coveredComponents.has(ref.id))
    .map(ref => ref.id);
  const selectedRefs = [...topGroups, ...directComponents.map(id => ({ type: "component", id }))];
  if (!selectedRefs.length) return { ok: false, reason: "insufficient-selection", groups, layout };
  const orderIndex = new Map(structure.rows.map((row, rowIndex) => [row.kind + ":" + row.id, rowIndex]));
  selectedRefs.sort((a, b) => (orderIndex.get(refKey(a)) ?? Number.MAX_SAFE_INTEGER) - (orderIndex.get(refKey(b)) ?? Number.MAX_SAFE_INTEGER));
  const selectedKeys = new Set(selectedRefs.map(refKey));
  const parentIds = selectedRefs.map(ref => {
    const parentKey = structure.parentByNode.get(refKey(ref)) ?? "";
    return parentKey.startsWith("group:") ? parentKey.slice("group:".length) : "";
  });
  if (parentIds.every(parentId => parentId === destination)) {
    return {
      ok: true, changed: false, reason: "unchanged", groups, layout, structure,
      movedGroupIds: topGroups.map(ref => ref.id),
      selectedComponentIds: [...new Set([...directComponents, ...topGroups.flatMap(ref => structure.descendants.get(ref.id) ?? [])])]
    };
  }

  const destinationSiblings = destination ? (structure.children.get(destination) ?? []) : structure.roots;
  const selectedDestinationIndexes = destinationSiblings
    .map((ref, siblingIndex) => selectedKeys.has(refKey(ref)) ? siblingIndex : -1)
    .filter(siblingIndex => siblingIndex >= 0);
  const insertionIndex = Number.isInteger(index)
    ? Math.max(0, Math.min(index, destinationSiblings.length))
    : selectedDestinationIndexes.length ? Math.min(...selectedDestinationIndexes) : destinationSiblings.length;
  const remainingDestination = destinationSiblings.filter(ref => !selectedKeys.has(refKey(ref)));
  const preceding = destinationSiblings.slice(0, insertionIndex)
    .filter(ref => !selectedKeys.has(refKey(ref))).length;
  const targetSiblings = [
    ...remainingDestination.slice(0, preceding),
    ...selectedRefs.map(ref => ({ ...ref })),
    ...remainingDestination.slice(preceding)
  ];
  const affectedParents = new Set([...parentIds, destination]);
  const nextGroups = groups.map(group => {
    const id = asId(group.id);
    let next = {
      ...group,
      componentIds: (Array.isArray(group.componentIds) ? group.componentIds : [])
        .filter(componentId => !directComponents.includes(asId(componentId)))
    };
    if (topGroups.some(ref => ref.id === id)) next.parentGroupId = destination;
    if (id === destination && directComponents.length) {
      next.componentIds = [...new Set([...next.componentIds, ...directComponents])];
    }
    if (affectedParents.has(id)) {
      const siblings = id === destination
        ? targetSiblings
        : (structure.children.get(id) ?? []).filter(ref => !selectedKeys.has(refKey(ref)));
      next.childOrder = siblings.map(ref => ({ ...ref }));
    }
    return next;
  });
  const rootOrder = destination
    ? structure.roots.filter(ref => !selectedKeys.has(refKey(ref)))
    : targetSiblings;
  const nextLayout = { ...layout, rootOrder: rootOrder.map(ref => ({ ...ref })) };
  const nextStructure = buildCanvasStructure(nextGroups, components, nextLayout);
  const selectedComponentIds = new Set(directComponents);
  for (const group of topGroups) {
    for (const id of nextStructure.descendants.get(group.id) ?? []) selectedComponentIds.add(id);
  }
  return {
    ok: true,
    changed: true,
    reason: "",
    groups: nextGroups,
    layout: nextLayout,
    structure: nextStructure,
    movedGroupIds: topGroups.map(ref => ref.id),
    movedComponentIds: [...directComponents],
    selectedComponentIds: [...selectedComponentIds]
  };
}

/**
 * Removes selected groups and promotes their direct children into the nearest
 * surviving parent, preserving their mixed order in rootOrder/childOrder.
 */
export function ungroupCanvasNodes(groups = [], components = [], layout = {}, groupIds = []) {
  const structure = buildCanvasStructure(groups, components, layout);
  if (structure.diagnostics.some(item =>
    ["duplicate-group-id", "duplicate-component-id", "duplicate-component-owner", "group-cycle"].includes(item.code)
  )) {
    return { ok: false, reason: "ambiguous-identities", groups, layout };
  }
  const removed = new Set((groupIds ?? []).map(asId).filter(id => id && structure.groupById.has(id)));
  if (!removed.size) return { ok: false, reason: "missing-group", groups, layout };

  // Expand selected groups only at their own level. Surviving intermediate
  // groups are kept intact, but their childOrder is rebuilt separately so a
  // selected descendant inside them is still ungrouped at the correct depth.
  const expandSelectedGroup = id => (structure.children.get(id) ?? []).flatMap(ref =>
    ref.type === "group" && removed.has(ref.id)
      ? expandSelectedGroup(ref.id)
      : [{ ...ref }]
  );
  const rebuildChildren = parentId => {
    const original = parentId ? (structure.children.get(parentId) ?? []) : structure.roots;
    return original.flatMap(ref =>
      ref.type === "group" && removed.has(ref.id)
        ? expandSelectedGroup(ref.id)
        : [{ ...ref }]
    );
  };

  const nextChildrenByParent = new Map();
  nextChildrenByParent.set("", rebuildChildren(""));
  for (const group of groups) {
    const id = asId(group.id);
    if (!removed.has(id)) nextChildrenByParent.set(id, rebuildChildren(id));
  }

  const newParentByGroup = new Map();
  for (const [parentId, children] of nextChildrenByParent) {
    for (const ref of children) {
      if (ref.type === "group") newParentByGroup.set(ref.id, parentId);
    }
  }
  const nextGroups = groups
    .filter(group => !removed.has(asId(group.id)))
    .map(group => {
      const id = asId(group.id);
      const children = nextChildrenByParent.get(id) ?? [];
      return {
        ...group,
        parentGroupId: newParentByGroup.get(id) ?? "",
        componentIds: children.filter(ref => ref.type === "component").map(ref => ref.id),
        childOrder: children.map(ref => ({ ...ref }))
      };
    });
  const rootOrder = nextChildrenByParent.get("") ?? [];
  const nextLayout = { ...layout, rootOrder: rootOrder.map(ref => ({ ...ref })) };
  const nextStructure = buildCanvasStructure(nextGroups, components, nextLayout);
  const selectedComponentIds = new Set();
  for (const id of removed) {
    for (const componentId of structure.descendants.get(id) ?? []) selectedComponentIds.add(componentId);
  }
  return {
    ok: true,
    changed: true,
    reason: "",
    groups: nextGroups,
    layout: nextLayout,
    structure: nextStructure,
    removedGroupIds: [...removed],
    selectedComponentIds: [...selectedComponentIds]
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
 * Removes components and every persisted structural reference to them.
 * The source layout is never mutated.
 */
export function removeCanvasComponentsFromLayout(layout = {}, componentIds = []) {
  const removed = new Set(Array.from(componentIds ?? []).map(asId).filter(Boolean));
  if (!removed.size) return layout && typeof layout === "object" ? layout : {};
  const filterOrder = order => Array.isArray(order)
    ? order.filter(ref => !(ref?.type === "component" && removed.has(asId(ref.id))))
    : order;
  const groups = (Array.isArray(layout.groups) ? layout.groups : []).map(group => {
    const next = {
      ...group,
      componentIds: (Array.isArray(group?.componentIds) ? group.componentIds : [])
        .filter(id => !removed.has(asId(id)))
    };
    if (Array.isArray(group?.childOrder)) next.childOrder = filterOrder(group.childOrder);
    return next;
  });
  const next = {
    ...layout,
    components: (Array.isArray(layout.components) ? layout.components : [])
      .filter(component => !removed.has(asId(component?.id))),
    groups,
    links: (Array.isArray(layout.links) ? layout.links : [])
      .map(link => ({
        ...link,
        members: (Array.isArray(link?.members) ? link.members : [])
          .filter(id => !removed.has(asId(id)))
      }))
      .filter(link => link.members.length >= 2)
  };
  if (Array.isArray(layout.rootOrder)) next.rootOrder = filterOrder(layout.rootOrder);
  return next;
}
