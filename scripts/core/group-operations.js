import { buildGroupHierarchy } from "./group-hierarchy.js";

const asId = value => String(value ?? "").trim();
const cloneDefault = value => structuredClone(value);

export function getTopLevelSelectedGroups(groups, hierarchy, selectedIds) {
  const candidates = (groups ?? []).filter(group => {
    const descendants = hierarchy.descendants.get(asId(group.id)) ?? [];
    return descendants.length > 0 && descendants.every(id => selectedIds.has(asId(id)));
  });
  const candidateIds = new Set(candidates.map(group => asId(group.id)));
  return candidates.filter(group => {
    let parentId = hierarchy.parentById.get(asId(group.id)) ?? "";
    const visited = new Set();
    while (parentId && !visited.has(parentId)) {
      if (candidateIds.has(parentId)) return false;
      visited.add(parentId);
      parentId = hierarchy.parentById.get(parentId) ?? "";
    }
    return true;
  });
}

/**
 * Creates a new group around the selected components and complete selected
 * subgroups. The source layout is never mutated.
 */
export function createGroupFromSelection({
  groups = [],
  components = [],
  selectedIds = [],
  groupId = "",
  name = ""
} = {}) {
  const validComponentIds = new Set((components ?? []).map(component => asId(component?.id)).filter(Boolean));
  const selection = new Set(Array.from(selectedIds instanceof Set ? selectedIds : selectedIds ?? [], asId)
    .filter(id => id && validComponentIds.has(id)));
  if (selection.size < 2) return { ok: false, reason: "too-few", groups: [...groups] };
  const id = asId(groupId);
  if (!id) return { ok: false, reason: "missing-id", groups: [...groups] };
  if ((groups ?? []).some(group => asId(group.id) === id)) {
    return { ok: false, reason: "duplicate-id", groups: [...groups] };
  }

  const hierarchy = buildGroupHierarchy(groups, components);
  const selectedGroups = getTopLevelSelectedGroups(groups, hierarchy, selection);
  const coveredComponents = new Set(selectedGroups.flatMap(group =>
    hierarchy.descendants.get(asId(group.id)) ?? []
  ).map(asId));
  const directIds = [...selection].filter(componentId => !coveredComponents.has(componentId));
  const childCount = selectedGroups.length + directIds.length;
  if (childCount < 2) return { ok: false, reason: "already-grouped", groups: [...groups] };

  // Empty parent IDs are meaningful: mixing root-level and nested children
  // must create a new root group, not accidentally inherit one child's parent.
  const childParents = [
    ...selectedGroups.map(group => hierarchy.parentById.get(asId(group.id)) ?? ""),
    ...directIds.map(componentId => hierarchy.componentOwner.get(componentId) ?? "")
  ];
  const commonParent = childParents.length > 0 && childParents.every(parent => parent === childParents[0])
    ? childParents[0]
    : "";

  const nextGroups = (groups ?? []).map(group => ({
    ...group,
    componentIds: [...(group.componentIds ?? [])]
  }));
  const nextById = new Map(nextGroups.map(group => [asId(group.id), group]));
  for (const childGroup of selectedGroups) {
    const target = nextById.get(asId(childGroup.id));
    if (target) target.parentGroupId = id;
  }
  for (const componentId of directIds) {
    for (const group of nextGroups) {
      group.componentIds = (group.componentIds ?? []).filter(memberId => asId(memberId) !== componentId);
    }
  }

  const componentById = new Map((components ?? []).map(component => [asId(component.id), component]));
  const group = {
    id,
    name: String(name || `Grupo ${nextGroups.length + 1}`).slice(0, 48),
    parentGroupId: commonParent,
    componentIds: directIds,
    kind: "container",
    layoutMode: "free",
    z: [...selection].reduce((min, componentId) => Math.min(min, Number(componentById.get(componentId)?.z) || 0), Infinity)
  };
  nextGroups.push(group);

  const nextHierarchy = buildGroupHierarchy(nextGroups, components);
  const memberIds = nextHierarchy.descendants.get(id) ?? [];
  if (memberIds.length < 2 || memberIds.some(memberId => !selection.has(asId(memberId)))) {
    return { ok: false, reason: "invalid-composition", groups: [...groups] };
  }
  const members = memberIds.map(memberId => componentById.get(asId(memberId))).filter(Boolean);
  if (members.length) {
    const bounds = members.reduce((result, item) => ({
      left: Math.min(result.left, Number(item.x) || 0),
      top: Math.min(result.top, Number(item.y) || 0),
      right: Math.max(result.right, (Number(item.x) || 0) + (Number(item.w) || 0)),
      bottom: Math.max(result.bottom, (Number(item.y) || 0) + (Number(item.h) || 0))
    }), { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
    Object.assign(group, { x: bounds.left, y: bounds.top, w: bounds.right - bounds.left, h: bounds.bottom - bounds.top });
  }

  return {
    ok: true,
    groups: nextGroups,
    group,
    selectedIds: memberIds.map(asId),
    selectedGroupId: id
  };
}

/**
 * Captures only complete selected group subtrees. Components and groups are
 * copied as data; references are remapped when the snapshot is pasted.
 */
export function createGroupSelectionSnapshot({
  groups = [],
  components = [],
  links = [],
  selectedIds = [],
  cloneValue = cloneDefault
} = {}) {
  const validComponentIds = new Set((components ?? []).map(component => asId(component?.id)).filter(Boolean));
  const selection = new Set(Array.from(selectedIds instanceof Set ? selectedIds : selectedIds ?? [], asId)
    .filter(id => id && validComponentIds.has(id)));
  const hierarchy = buildGroupHierarchy(groups, components);
  const roots = getTopLevelSelectedGroups(groups, hierarchy, selection);
  const copiedGroupIds = new Set();
  for (const root of roots) {
    for (const group of groups ?? []) {
      let cursor = asId(group.id);
      const visited = new Set();
      while (cursor && !visited.has(cursor)) {
        if (cursor === asId(root.id)) {
          copiedGroupIds.add(asId(group.id));
          break;
        }
        visited.add(cursor);
        cursor = hierarchy.parentById.get(cursor) ?? "";
      }
    }
  }
  const copiedGroups = (groups ?? []).filter(group => copiedGroupIds.has(asId(group.id))).map(group => {
    const copy = cloneValue(group);
    copy.parentGroupId = copiedGroupIds.has(hierarchy.parentById.get(asId(group.id)) ?? "")
      ? hierarchy.parentById.get(asId(group.id))
      : "";
    copy.componentIds = (copy.componentIds ?? []).map(asId).filter(id => selection.has(id));
    return copy;
  });
  const copiedComponents = (components ?? []).filter(component => selection.has(asId(component.id))).map(cloneValue);
  // A link is part of a copied composition only when every endpoint is included.
  // Partial links would silently change the original relationship's meaning.
  const copiedLinks = (links ?? []).filter(link => {
    const memberIds = [...new Set((link?.members ?? []).map(asId).filter(Boolean))];
    return memberIds.length >= 2 && memberIds.every(id => selection.has(id));
  }).map(cloneValue);
  return {
    components: copiedComponents,
    groups: copiedGroups,
    links: copiedLinks,
    rootGroupIds: roots.map(group => asId(group.id))
  };
}

/** Clone a clipboard/duplicate snapshot with fresh component and group IDs. */
export function remapGroupSelectionSnapshot(snapshot = {}, {
  createId = () => crypto.randomUUID(),
  cloneValue = cloneDefault,
  offset = 0,
  width = 800,
  height = 800,
  firstStackOrder = 0,
  clampValue = (value, min, max) => Math.min(max, Math.max(min, value)),
  nameSuffix = ""
} = {}) {
  const sourceComponents = Array.isArray(snapshot.components) ? snapshot.components : [];
  const sourceGroups = Array.isArray(snapshot.groups) ? snapshot.groups : [];
  const sourceLinks = Array.isArray(snapshot.links) ? snapshot.links : [];
  const componentIdMap = new Map(sourceComponents.map(component => [asId(component.id), `cmp-${createId()}`]));
  const groupIdMap = new Map(sourceGroups.map(group => [asId(group.id), `grp-${createId()}`]));
  const linkIdMap = new Map(sourceLinks.map(link => [asId(link.id), `lnk-${createId()}`]));
  const components = sourceComponents.map((source, index) => {
    const component = cloneValue(source);
    const w = Math.max(1, Number(component.w) || 1);
    const h = Math.max(1, Number(component.h) || 1);
    return {
      ...component,
      id: componentIdMap.get(asId(source.id)),
      x: clampValue((Number(source.x) || 0) + offset, 0, Math.max(0, width - w)),
      y: clampValue((Number(source.y) || 0) + offset, 0, Math.max(0, height - h)),
      z: Number(source.z) || 0,
      stackOrder: firstStackOrder + index
    };
  });
  const groups = sourceGroups.map(source => {
    const group = cloneValue(source);
    const parentId = asId(source.parentGroupId);
    const frameWidth = Math.min(Math.max(1, Number(source.w) || 1), Math.max(1, Number(width) || 800));
    const frameHeight = Math.min(Math.max(1, Number(source.h) || 1), Math.max(1, Number(height) || 800));
    const hasManualFrame = source.boundsMode === "manual"
      && [source.x, source.y, source.w, source.h].every(value => Number.isFinite(Number(value)))
      && Number(source.w) > 0 && Number(source.h) > 0;
    return {
      ...group,
      id: groupIdMap.get(asId(source.id)),
      name: nameSuffix && !parentId ? `${String(group.name ?? "Grupo")}${nameSuffix}` : group.name,
      parentGroupId: groupIdMap.get(parentId) ?? "",
      componentIds: (source.componentIds ?? []).map(id => componentIdMap.get(asId(id))).filter(Boolean),
      ...(hasManualFrame ? {
        x: clampValue((Number(source.x) || 0) + offset, 0, Math.max(0, width - frameWidth)),
        y: clampValue((Number(source.y) || 0) + offset, 0, Math.max(0, height - frameHeight)),
        w: frameWidth,
        h: frameHeight
      } : {}),
      ...(source.layoutOrigin
        && Number.isFinite(Number(source.layoutOrigin.x))
        && Number.isFinite(Number(source.layoutOrigin.y))
        ? {
            layoutOrigin: {
              x: clampValue(Number(source.layoutOrigin.x) + offset, 0, Math.max(0, width)),
              y: clampValue(Number(source.layoutOrigin.y) + offset, 0, Math.max(0, height))
            }
          }
        : {})
    };
  });
  const links = sourceLinks.map(source => ({
    ...cloneValue(source),
    id: linkIdMap.get(asId(source.id)),
    members: (source.members ?? []).map(id => componentIdMap.get(asId(id))).filter(Boolean)
  })).filter(link => link.members.length >= 2);
  const rootGroupIds = sourceGroups
    .filter(group => !groupIdMap.has(asId(group.parentGroupId)))
    .map(group => groupIdMap.get(asId(group.id)));
  return { components, groups, links, rootGroupIds, componentIdMap, groupIdMap, linkIdMap };
}
