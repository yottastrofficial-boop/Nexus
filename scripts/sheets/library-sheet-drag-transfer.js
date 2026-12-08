import { getGroupCompositionBounds } from "../core/group-geometry.js";

const MAX_TRANSFER_BYTES = 1024 * 1024;

function cloneTransferData(value) {
  const json = JSON.stringify(value ?? {});
  if (typeof json !== "string" || json.length > MAX_TRANSFER_BYTES) throw new Error("O recurso excede o limite de transferência.");
  const copy = JSON.parse(json);
  const visit = (node, depth = 0) => {
    if (depth > 20) throw new Error("A composição excede a profundidade permitida.");
    if (!node || typeof node !== "object") return;
    for (const key of Object.keys(node)) {
      if (["__proto__", "prototype", "constructor"].includes(key)) throw new Error("A composição contém uma chave proibida.");
      visit(node[key], depth + 1);
    }
  };
  visit(copy);
  return copy;
}

const cleanTransferLabel = (value, fallback = "Componente") =>
  String(value ?? fallback).trim().slice(0, 48) || fallback;

function buildComponentTransfer(component, componentTypes) {
  if (!component || !componentTypes?.[component.type]) return null;
  const settings = cloneTransferData(component);
  for (const key of ["id", "definition", "x", "y", "z", "stackOrder"]) delete settings[key];
  return {
    kind: "component",
    name: cleanTransferLabel(component.customLabel ?? component.name, componentTypes[component.type].label),
    type: component.type,
    settings
  };
}

function buildGroupTransfer(layout, groupId, hierarchy, componentTypes) {
  const group = (layout.groups ?? []).find(item => String(item.id) === String(groupId));
  const descendants = hierarchy?.descendants?.get(String(groupId)) ?? [];
  if (!group || !descendants.length) return null;
  const memberSet = new Set(descendants.map(String));
  const members = (layout.components ?? []).filter(item => memberSet.has(String(item.id)) && componentTypes?.[item.type]);
  if (!members.length) return null;
  const parentById = hierarchy?.parentById ?? new Map();
  const subtree = (layout.groups ?? []).filter(item => {
    let cursor = String(item.id), visited = new Set();
    while (cursor && !visited.has(cursor)) {
      if (cursor === String(groupId)) return true;
      visited.add(cursor);
      cursor = parentById.get(cursor) ?? "";
    }
    return false;
  });
  const compositionBounds = getGroupCompositionBounds(subtree, members);
  if (!compositionBounds) return null;
  const left = compositionBounds.x;
  const top = compositionBounds.y;
  const groups = subtree.map(item => {
    const copy = cloneTransferData(item);
    const isRoot = String(item.id) === String(groupId);
    copy.parentGroupId = isRoot ? "" : String(item.parentGroupId ?? "");
    if (isRoot) copy.name = cleanTransferLabel(group.name, "Grupo");
    if (copy.manualBounds) copy.manualBounds = {
      ...copy.manualBounds,
      x: Number(copy.manualBounds.x) - left,
      y: Number(copy.manualBounds.y) - top
    };
    for (const key of ["x", "y", "w", "h", "z", "stackOrder"]) delete copy[key];
    return copy;
  });
  const components = members.map(item => {
    const copy = cloneTransferData(item);
    delete copy.id;
    delete copy.definition;
    copy.sourceId = String(item.id);
    copy.x = (Number(item.x) || 0) - left;
    copy.y = (Number(item.y) || 0) - top;
    return copy;
  });
  const groupSettings = cloneTransferData(group);
  if (groupSettings.manualBounds) groupSettings.manualBounds = {
    ...groupSettings.manualBounds,
    x: Number(groupSettings.manualBounds.x) - left,
    y: Number(groupSettings.manualBounds.y) - top
  };
  for (const key of ["id", "name", "parentGroupId", "componentIds", "x", "y", "w", "h", "z", "stackOrder"]) delete groupSettings[key];
  return {
    kind: "group",
    name: cleanTransferLabel(group.name, "Grupo"),
    groupSettings,
    components,
    groups
  };
}

/**
 * Builds a data-only drag payload from a Canvas card. If a selected group owns
 * the dragged card, the complete nested composition is exported instead.
 */
export function createSheetLibraryDragPayload({ layout, componentId, selectedGroupId = "", hierarchy, componentTypes } = {}) {
  const component = (layout?.components ?? []).find(item => String(item.id) === String(componentId));
  if (!component) return null;
  const descendants = hierarchy?.descendants?.get(String(selectedGroupId)) ?? [];
  const selectedGroup = selectedGroupId && descendants.map(String).includes(String(componentId));
  const item = selectedGroup
    ? buildGroupTransfer(layout, selectedGroupId, hierarchy, componentTypes)
    : buildComponentTransfer(component, componentTypes);
  if (!item) return null;
  const payload = { format: "NEXUS-SHEET-RESOURCE", version: 1, items: [item] };
  const json = JSON.stringify(payload);
  if (json.length > MAX_TRANSFER_BYTES) throw new Error("O arrasto excede o limite de transferência.");
  return payload;
}
