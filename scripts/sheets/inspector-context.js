/**
 * Resolves the user-facing editing context without creating a second selection state.
 * The sheet remains the source of truth; this helper only describes its current state.
 */
export function resolveInspectorContext({
  target = null,
  selectedIds = [],
  selectedGroup = null,
  selectedGroupIds = []
} = {}) {
  const componentIds = [...new Set(Array.from(selectedIds ?? [], id => String(id ?? "")).filter(Boolean))];
  const groupIds = [...new Set(Array.from(selectedGroupIds ?? [], id => String(id ?? "")).filter(Boolean))];

  if (selectedGroup) {
    return {
      kind: "group",
      count: 1,
      targetId: String(selectedGroup.id ?? ""),
      label: String(selectedGroup.name ?? "Grupo")
    };
  }

  if (groupIds.length > 1) {
    return { kind: "multiple-groups", count: groupIds.length, targetId: null, label: `${groupIds.length} grupos selecionados` };
  }

  if (target?.id) {
    return {
      kind: "component",
      count: 1,
      targetId: String(target.id),
      label: String(target.customLabel ?? target.name ?? target.type ?? "Componente")
    };
  }

  if (componentIds.length > 1) {
    return {
      kind: "multiple-components",
      count: componentIds.length,
      targetId: null,
      label: `${componentIds.length} componentes selecionados`
    };
  }

  if (groupIds.length === 1) {
    return { kind: "group", count: 1, targetId: groupIds[0], label: "Grupo" };
  }

  return {
    kind: "empty",
    count: 0,
    targetId: null,
    label: "Selecione um componente ou grupo no Canvas para editar suas propriedades."
  };
}
