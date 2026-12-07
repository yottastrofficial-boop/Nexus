/** Shared Canvas selection and group-operation helpers for the NEXUS Actor Sheet. */
const toId = value => String(value ?? "").trim();
export function normalizeSheetSelection(ids, components = []) {
  const valid = new Set((components ?? []).map(component => toId(component?.id)).filter(Boolean));
  const source = ids instanceof Set ? [...ids] : Array.isArray(ids) ? ids : ids == null ? [] : [ids];
  return [...new Set(source.map(toId).filter(id => id && valid.has(id)))];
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
  const groupDescendants = groupIds.flatMap(id => hierarchy?.descendants?.get(id) ?? []);
  const selectedIds = [...groupDescendants, ...Array.from(movingComponentIds ?? [], toId)];
  return {
    selectedGroupId,
    selectedIds: [...new Set(selectedIds.map(toId).filter(Boolean))]
  };
}

export function getSheetLayerGroupParentId(group, hierarchy = {}) {
  const id = toId(group?.id);
  if (!id) return "";
  if (hierarchy?.parentById?.has(id)) return toId(hierarchy.parentById.get(id));
  return toId(group?.parentGroupId);
}

export function reorderSheetLayerComponents(components = [], selectedIds = [], direction = "") {
  const selected = new Set(selectedIds instanceof Set
    ? [...selectedIds].map(toId).filter(Boolean)
    : Array.from(selectedIds ?? [], toId).filter(Boolean));
  const ordered = (components ?? [])
    .map((component, index) => ({ component, index }))
    .sort((a, b) =>
      (Number(a.component?.z) || 0) - (Number(b.component?.z) || 0) ||
      (Number(a.component?.stackOrder) || 0) - (Number(b.component?.stackOrder) || 0) ||
      a.index - b.index
    )
    .map(entry => entry.component);
  if (!selected.size || !ordered.some(component => selected.has(toId(component?.id)))) return ordered;
  const moving = ordered.filter(component => selected.has(toId(component?.id)));
  const rest = ordered.filter(component => !selected.has(toId(component?.id)));
  if (direction === "front") ordered.splice(0, ordered.length, ...rest, ...moving);
  else if (direction === "back") ordered.splice(0, ordered.length, ...moving, ...rest);
  else if (direction === "forward") {
    for (let index = ordered.length - 2; index >= 0; index--) {
      if (selected.has(toId(ordered[index]?.id)) && !selected.has(toId(ordered[index + 1]?.id))) {
        [ordered[index], ordered[index + 1]] = [ordered[index + 1], ordered[index]];
      }
    }
  } else if (direction === "backward") {
    for (let index = 1; index < ordered.length; index++) {
      if (selected.has(toId(ordered[index]?.id)) && !selected.has(toId(ordered[index - 1]?.id))) {
        [ordered[index], ordered[index - 1]] = [ordered[index - 1], ordered[index]];
      }
    }
  }
  return ordered.map((component, index) => ({ ...component, z: index + 1 }));
}
