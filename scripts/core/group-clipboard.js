import { buildGroupHierarchy } from "./group-hierarchy.js";

const cloneRecord = value => structuredClone(value);

/**
 * Creates a self-contained clipboard snapshot for selected components/groups.
 * Explicit group selection includes its complete nested subtree, including
 * empty fixed groups. Component-only selection includes a group only when all
 * of that group's descendant components are selected.
 */
export function createGroupClipboardPayload({
  groups = [],
  components = [],
  selectedComponentIds = [],
  selectedGroupIds = []
} = {}) {
  const safeGroups = Array.isArray(groups) ? groups : [];
  const safeComponents = Array.isArray(components) ? components : [];
  const hierarchy = buildGroupHierarchy(safeGroups, safeComponents);
  const selectedComponents = new Set(Array.from(selectedComponentIds ?? [], id => String(id)));
  const explicitGroups = new Set(Array.from(selectedGroupIds ?? [], id => String(id))
    .filter(id => hierarchy.groupById.has(id)));

  const candidateRoots = new Set(explicitGroups);
  const isAncestorOfExplicitSelection = groupId => {
    for (const explicitId of explicitGroups) {
      let parentId = hierarchy.parentById.get(explicitId) ?? "";
      const visited = new Set();
      while (parentId && !visited.has(parentId)) {
        if (parentId === groupId) return true;
        visited.add(parentId);
        parentId = hierarchy.parentById.get(parentId) ?? "";
      }
    }
    return false;
  };
  for (const [groupId, descendants] of hierarchy.descendants) {
    if (explicitGroups.size && isAncestorOfExplicitSelection(String(groupId))) continue;
    if (descendants.length && descendants.every(id => selectedComponents.has(String(id)))) {
      candidateRoots.add(String(groupId));
    }
  }

  const rootIds = [...candidateRoots].filter(id => {
    let parentId = hierarchy.parentById.get(id) ?? "";
    const visited = new Set();
    while (parentId && !visited.has(parentId)) {
      if (candidateRoots.has(parentId)) return false;
      visited.add(parentId);
      parentId = hierarchy.parentById.get(parentId) ?? "";
    }
    return true;
  });

  const groupIds = new Set();
  const stack = [...rootIds];
  while (stack.length) {
    const id = stack.pop();
    if (groupIds.has(id)) continue;
    groupIds.add(id);
    for (const childId of hierarchy.children.get(id) ?? []) stack.push(String(childId));
  }

  const componentIds = new Set(selectedComponents);
  for (const id of rootIds) {
    for (const componentId of hierarchy.descendants.get(id) ?? []) componentIds.add(String(componentId));
  }
  const componentCopies = [];
  const copiedComponentIds = new Set();
  for (const component of safeComponents) {
    const id = String(component?.id ?? "");
    if (!id || !componentIds.has(id) || copiedComponentIds.has(id)) continue;
    copiedComponentIds.add(id);
    componentCopies.push(cloneRecord(component));
  }

  const groupCopies = safeGroups
    .filter(group => {
      const id = String(group?.id ?? "");
      return groupIds.has(id) && hierarchy.groupById.get(id) === group;
    })
    .map(group => {
      const id = String(group.id);
      const parentId = hierarchy.parentById.get(id) ?? "";
      const copy = {
        ...cloneRecord(group),
        parentGroupId: groupIds.has(parentId) ? parentId : "",
        componentIds: [...new Set((group.componentIds ?? [])
          .map(String).filter(componentId => copiedComponentIds.has(componentId)))]
      };
      if (Array.isArray(group.childOrder)) {
        copy.childOrder = group.childOrder.filter(ref => {
          if (ref?.type === "component") return copiedComponentIds.has(String(ref.id));
          if (ref?.type === "group") return groupIds.has(String(ref.id));
          return false;
        }).map(ref => ({ ...ref }));
      }
      return copy;
    });

  return { components: componentCopies, groups: groupCopies };
}

/** Remaps all component/group references when pasting a clipboard snapshot. */
export function remapGroupClipboardPayload(payload, createId) {
  const sourceComponents = Array.isArray(payload?.components) ? payload.components : [];
  const sourceGroups = Array.isArray(payload?.groups) ? payload.groups : [];
  if (typeof createId !== "function") throw new TypeError("createId must be a function");
  const uniqueById = records => {
    const seen = new Set();
    return records.filter(record => {
      const id = String(record?.id ?? "");
      if (!id || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  };
  const components = uniqueById(sourceComponents);
  const groups = uniqueById(sourceGroups);
  const componentIdMap = new Map(components.map(component => [String(component.id), createId("component")]));
  const groupIdMap = new Map(groups.map(group => [String(group.id), createId("group")]));

  const componentCopies = components.map(component => ({
    ...cloneRecord(component),
    id: componentIdMap.get(String(component.id))
  }));
  const groupCopies = groups.map(group => {
    const parentId = String(group.parentGroupId ?? "");
    const copy = {
      ...cloneRecord(group),
      id: groupIdMap.get(String(group.id)),
      parentGroupId: groupIdMap.get(parentId) ?? "",
      componentIds: (group.componentIds ?? [])
        .map(id => componentIdMap.get(String(id))).filter(Boolean)
    };
    if (Array.isArray(group.childOrder)) {
      copy.childOrder = group.childOrder.map(ref => {
        const id = ref?.type === "component"
          ? componentIdMap.get(String(ref.id))
          : ref?.type === "group" ? groupIdMap.get(String(ref.id)) : null;
        return id ? { ...ref, id } : null;
      }).filter(Boolean);
    }
    return { ...copy };
  });
  return { components: componentCopies, groups: groupCopies, componentIdMap, groupIdMap };
}
