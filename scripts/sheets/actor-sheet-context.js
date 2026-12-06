import { isSheetLayerGroupSelected } from "./sheet-focus-controller.js";

/**
 * Pure view-model projections used while preparing the Actor Sheet context.
 * These helpers only derive presentation data; they never persist Actor state.
 */

export function buildActorSheetAliasViewModels({
  actor,
  definitions = [],
  customAliasData = {},
  getCustomAliasValue,
  resolveBinding
} = {}) {
  return definitions.map(alias => {
    const stored = getCustomAliasValue(customAliasData, alias);
    const external = alias.targetPath ? resolveBinding(actor, alias.targetPath).value : undefined;
    const sourceValue = alias.targetPath ? external : stored;
    const current = sourceValue && typeof sourceValue === "object"
      ? { ...(stored && typeof stored === "object" ? stored : {}), ...sourceValue }
      : { ...(stored && typeof stored === "object" ? stored : {}), value: sourceValue };

    if (current && typeof current === "object" && Object.hasOwn(current, "value")) {
      current.name ??= alias.label;
      current.exibicao ??= alias.label;
    }

    const currentValue = current && typeof current === "object" && Object.hasOwn(current, "value")
      ? current.value
      : sourceValue;
    const max = Number(current.max);
    const amount = Number(current.value);

    return {
      ...alias,
      shortKey: alias.key.split(".").at(-1),
      value: current,
      scalarValue: alias.calculationMode === "formula"
        ? (resolveBinding(actor, alias.key).value ?? "")
        : (sourceValue && typeof sourceValue === "object" ? "" : sourceValue ?? ""),
      isAttribute: alias.category === "attributes" || alias.key.startsWith("attributes."),
      isResource: alias.category === "resources" || alias.key.startsWith("resources."),
      editorMode: typeof currentValue === "number" ? "numeric" : typeof currentValue === "boolean" ? "toggle" : "text",
      isNumeric: typeof currentValue === "number" && Number.isFinite(currentValue),
      percentage: Number.isFinite(max) && max > 0 && Number.isFinite(amount)
        ? Math.round(amount / max * 100)
        : 0
    };
  });
}

export function buildActorSheetNativePropertyViewModels({
  actor,
  definitions = [],
  customAliasData = {},
  getPath
} = {}) {
  return definitions.map(item => {
    const raw = item.targetPath === "name" ? actor.name : getPath(actor.system ?? {}, item.targetPath);
    const currentValue = raw && typeof raw === "object" && Object.hasOwn(raw, "value")
      ? raw.value
      : raw ?? "";
    const parentPath = item.targetPath.split(".").slice(0, -1).join(".");
    const parent = getPath(actor.system ?? {}, parentPath);
    const maxValue = parent && typeof parent === "object" && Object.hasOwn(parent, "max")
      ? parent.max
      : raw && typeof raw === "object" && Object.hasOwn(raw, "max") ? raw.max : "";

    return {
      ...item,
      shortKey: item.key.split(".").at(-1),
      currentValue,
      maxValue,
      hasMaxValue: maxValue !== "",
      isResource: item.category === "resources" && item.targetPath.endsWith(".value") && maxValue !== "",
      editorMode: typeof currentValue === "number" ? "numeric" : typeof currentValue === "boolean" ? "toggle" : "text",
      isAttribute: item.category === "attributes",
      checkbonus: getPath(customAliasData, `${item.key}.checkbonus`) ?? "",
      roll: getPath(customAliasData, `${item.key}.roll`) ?? ""
    };
  });
}


/**
 * Derive the visibility of flattened layer rows from every collapsed group.
 * Hidden descendants remain in the DOM so expansion preserves nested state and focus.
 */
export function getSheetLayerCollapseState(rows = [], collapsedGroupIds = new Set()) {
  const collapsedIds = collapsedGroupIds instanceof Set
    ? collapsedGroupIds
    : new Set(collapsedGroupIds ?? []);
  const collapsedDepths = [];
  return (rows ?? []).map(row => {
    const depth = Math.max(0, Number(row?.depth) || 0);
    while (collapsedDepths.length && collapsedDepths.at(-1) >= depth) collapsedDepths.pop();
    const hiddenByAncestor = collapsedDepths.length > 0;
    const id = String(row?.id ?? "");
    const collapsed = row?.kind === "group" && collapsedIds.has(id);
    if (!hiddenByAncestor && collapsed) collapsedDepths.push(depth);
    return { id, hiddenByAncestor, collapsed };
  });
}

/**
 * Derive the Canvas layer tree and component render contexts from an already
 * validated group hierarchy. Ownership of hierarchy state remains with sheet.
 */
export function buildActorSheetCanvasViewModels({
  actor,
  components = [],
  hierarchy,
  collapsedGroupIds = new Set(),
  selectedIds = [],
  selectedGroupId = null,
  componentDefinitions = {},
  isImageSource = () => false,
  getSkillRows = () => [],
  createComponentContext
} = {}) {
  const componentById = new Map(components.map(component => [component.id, component]));
  const selectedComponentIds = new Set(selectedIds instanceof Set
    ? [...selectedIds].map(id => String(id))
    : Array.from(selectedIds ?? [], id => String(id)));
  const groupStateCache = new Map();
  const getGroupState = startId => {
    const rootId = String(startId ?? "");
    if (groupStateCache.has(rootId)) return groupStateCache.get(rootId);
    let cursor = rootId, hidden = false, locked = false;
    const visited = new Set();
    while (cursor && !visited.has(cursor)) {
      visited.add(cursor);
      const group = hierarchy.groupById.get(cursor);
      if (!group) break;
      hidden ||= !!group.hidden;
      locked ||= !!group.locked;
      cursor = hierarchy.parentById.get(cursor) ?? "";
    }
    const state = { hidden, locked, groupId: rootId };
    groupStateCache.set(rootId, state);
    return state;
  };
  const effectiveGroupState = component => getGroupState(hierarchy.componentOwner.get(String(component.id)) ?? "");
  const inheritedGroupState = group => getGroupState(hierarchy.parentById.get(String(group.id)) ?? "");
  const componentLayerById = new Map(components.map(component => {
    const inherited = effectiveGroupState(component);
    return [component.id, {
      id: component.id,
      label: component.customLabel || componentDefinitions[component.type]?.label || component.type,
      icon: String(component.layerIcon ?? ""),
      image: isImageSource(component.layerImage) ? component.layerImage : "",
      z: Number(component.z) || 0,
      stackOrder: Number(component.stackOrder) || 0,
      kind: "component",
      selected: selectedComponentIds.has(String(component.id)),
      hidden: !!component.hidden,
      locked: !!component.locked,
      inheritedHidden: !component.hidden && inherited.hidden,
      inheritedLocked: !component.locked && inherited.locked
    }];
  }));

  const collapseState = new Map(getSheetLayerCollapseState(hierarchy.rows, collapsedGroupIds)
    .map(state => [state.id, state]));
  const layers = hierarchy.rows.map(row => {
    const visibility = collapseState.get(String(row.id)) ?? { hiddenByAncestor: false, collapsed: false };
    if (row.kind === "component") {
      const component = componentLayerById.get(row.id);
      return component ? {
        ...component, depth: row.depth, hiddenByAncestor: visibility.hiddenByAncestor,
        hidden: component.hidden, locked: component.locked
      } : null;
    }
    const group = row.group;
    const children = hierarchy.children.get(row.id) ?? [];
    const members = row.componentIds.map(id => componentById.get(id)).filter(Boolean);
    const inherited = inheritedGroupState(group);
    return {
      id: row.id,
      icon: String(group.layerIcon ?? ""),
      image: isImageSource(group.layerImage) ? group.layerImage : "",
      collapsed: visibility.collapsed,
      hiddenByAncestor: visibility.hiddenByAncestor,
      label: group.name ?? "Grupo",
      z: members.length ? Math.min(...members.map(item => Number(item.z) || 0)) : 0,
      stackOrder: members.length ? Math.min(...members.map(item => Number(item.stackOrder) || 0)) : 0,
      kind: "group",
      selected: isSheetLayerGroupSelected({
        groupId: row.id,
        selectedGroupId,
        descendantIds: hierarchy.descendants.get(String(row.id)) ?? row.componentIds,
        selectedIds: selectedComponentIds
      }),
      hidden: !!group.hidden,
      locked: !!group.locked,
      inheritedHidden: !group.hidden && inherited.hidden,
      inheritedLocked: !group.locked && inherited.locked,
      componentIds: row.componentIds,
      directComponentIds: row.directComponentIds,
      childGroupIds: children,
      depth: row.depth
    };
  }).filter(Boolean);

  const skillGroupRows = components.some(component =>
    componentDefinitions[component.type]?.variant === "skill-group"
  ) ? getSkillRows(actor) : [];

  const rendered = components.map(component => {
    const state = effectiveGroupState(component);
    return createComponentContext?.({
      ...component,
      hidden: !!component.hidden || state.hidden,
      locked: !!component.locked || state.locked,
      groupId: state.groupId
    }, skillGroupRows);
  }).filter(Boolean);

  return { layers, rendered };
}


/**
 * Normalize the shared typography and stacking fields for component views.
 * Domain values and Actor bindings stay in the sheet's component resolver.
 */
export function buildActorSheetComponentBasePresentation(component = {}, {
  layout = {},
  normalizeTextStyle = value => value,
  clampValue = (value, min, max) => Math.min(max, Math.max(min, value))
} = {}) {
  const z = Number(component.z) || 0;
  return {
    contentStyle: normalizeTextStyle(component.contentStyle),
    headingStyle: normalizeTextStyle(component.headingStyle),
    z,
    renderZ: z * 100000 + (Number(component.stackOrder) || 0) + 1,
    fontSize: clampValue(Number(component.fontSize ?? layout.fontSize ?? 13) || 13, 7, 48),
    fontFamily: component.fontFamily || layout.fontFamily || "Inter",
    labelPosition: component.labelPosition || "top-left"
  };
}

/**
 * Normalize display-only asset/table/preview fields for a component view.
 */
export function buildActorSheetComponentVisualPresentation(component = {}, {
  clampValue = (value, min, max) => Math.min(max, Math.max(min, value))
} = {}) {
  const rows = clampValue(Number(component.rows) || 3, 1, 20);
  const columns = clampValue(Number(component.columns) || 3, 1, 12);
  const previewCurrent = Number(component.previewCurrent ?? 32);
  const previewMax = Number(component.previewMax ?? 40);

  return {
    imageFit: ["contain", "cover"].includes(component.imageFit) ? component.imageFit : "contain",
    imagePosition: ["center", "top", "bottom", "left", "right"].includes(component.imagePosition)
      ? component.imagePosition
      : "center",
    imageOpacity: Number.isFinite(Number(component.imageOpacity ?? 100))
      ? clampValue(Number(component.imageOpacity ?? 100), 0, 100)
      : 100,
    hasBorderRadius: component.borderRadius !== undefined && component.borderRadius !== null,
    hasOpacity: component.opacity !== undefined && component.opacity !== null,
    rows,
    columns,
    tableCells: component.type === "asset-table"
      ? Array.from({ length: rows * columns }, (_, index) => ({ index, value: component.cells?.[index] ?? "" }))
      : [],
    tokenFrameWidth: clampValue(Number(component.tokenFrameWidth ?? 3), 0, 16),
    previewCurrent,
    previewMax,
    previewPercent: clampValue(previewCurrent / Math.max(1, previewMax) * 100, 0, 100)
  };
}
