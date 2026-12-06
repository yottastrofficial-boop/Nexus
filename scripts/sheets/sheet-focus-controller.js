/** Shared selection and inspector target resolution for the NEXUS Actor Sheet. */
const toId = value => String(value ?? "").trim();
export function normalizeSheetSelection(ids, components = []) {
  const valid = new Set((components ?? []).map(component => toId(component?.id)).filter(Boolean));
  const source = ids instanceof Set ? [...ids] : Array.isArray(ids) ? ids : ids == null ? [] : [ids];
  return [...new Set(source.map(toId).filter(id => id && valid.has(id)))];
}
export function resolveSheetFocusTarget({ selectedIds = [], focusTargetId = null, components = [], selectedGroup = null } = {}) {
  // An explicit group selection takes precedence even when it contains one component.
  if (selectedGroup) return null;
  const byId = new Map((components ?? []).map(component => [toId(component?.id), component]).filter(([id]) => id));
  const selected = selectedIds instanceof Set ? [...selectedIds] : Array.from(selectedIds ?? []);
  if (selected.length === 1) return byId.get(toId(selected[0])) ?? null;
  if (selected.length > 1) return null;
  return byId.get(toId(focusTargetId)) ?? null;
}

export function resolveSheetGroupTarget({
  selectedIds = [],
  explicitGroupId = null,
  groups = [],
  descendants = new Map()
} = {}) {
  const selected = new Set(selectedIds instanceof Set ? [...selectedIds].map(toId) : Array.from(selectedIds ?? [], toId));
  const matches = group => {
    const ids = descendants.get(toId(group?.id)) ?? group?.componentIds ?? [];
    return ids.length === selected.size && ids.every(id => selected.has(toId(id)));
  };
  const explicit = explicitGroupId == null
    ? null
    : groups.find(group => toId(group?.id) === toId(explicitGroupId));
  if (explicit && matches(explicit)) return explicit;
  // A single selected component is not enough to infer that its containing
  // one-member group was selected; that requires an explicit group action.
  if (selected.size <= 1) return null;
  return groups.find(matches) ?? null;
}

export function isSheetLayerGroupSelected({
  groupId,
  selectedGroupId = null,
  descendantIds = [],
  selectedIds = []
} = {}) {
  const id = toId(groupId);
  if (!id) return false;
  const explicitGroupId = toId(selectedGroupId);
  if (explicitGroupId) return explicitGroupId === id;
  const descendants = [...new Set(Array.from(descendantIds ?? [], toId).filter(Boolean))];
  if (descendants.length <= 1) return false;
  const selected = new Set(selectedIds instanceof Set
    ? [...selectedIds].map(toId)
    : Array.from(selectedIds ?? [], toId));
  return descendants.length === selected.size && descendants.every(componentId => selected.has(componentId));
}

export function expandSheetLayerSelectionToOwningGroups(selectedIds = [], hierarchy = {}) {
  const selected = new Set(selectedIds instanceof Set
    ? [...selectedIds].map(toId)
    : Array.from(selectedIds ?? [], toId).filter(Boolean));
  for (const componentId of [...selected]) {
    const ownerId = toId(hierarchy?.componentOwner?.get(componentId));
    if (!ownerId) continue;
    for (const descendantId of hierarchy?.descendants?.get(ownerId) ?? []) {
      const id = toId(descendantId);
      if (id) selected.add(id);
    }
  }
  return [...selected];
}

export function resolveSheetLayerMoveSelection({
  movingGroupIds = [],
  movingComponentIds = [],
  hierarchy = {}
} = {}) {
  const groupIds = [...new Set(Array.from(movingGroupIds ?? [], toId).filter(Boolean))];
  const selectedGroupId = groupIds.length === 1 && hierarchy?.groupById?.has(groupIds[0])
    ? groupIds[0]
    : null;
  const selectedIds = selectedGroupId
    ? hierarchy?.descendants?.get(selectedGroupId) ?? []
    : movingComponentIds;
  return {
    selectedGroupId,
    selectedIds: [...new Set(Array.from(selectedIds ?? [], toId).filter(Boolean))]
  };
}

export function getSheetLayerGroupParentId(group, hierarchy = {}) {
  const id = toId(group?.id);
  if (!id) return "";
  if (hierarchy?.parentById?.has(id)) return toId(hierarchy.parentById.get(id));
  return toId(group?.parentGroupId);
}
