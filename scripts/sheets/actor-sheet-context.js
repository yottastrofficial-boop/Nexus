/**
 * Pure view-model projections used while preparing the Actor Sheet context.
 * These helpers only derive presentation data; they never persist Actor state.
 */

/**
 * Derive the Canvas layer tree and component render contexts from an already
 * validated group hierarchy. Ownership of hierarchy state remains with sheet.
 */
export function buildActorSheetCanvasViewModels({
  actor,
  components = [],
  hierarchy,
  componentDefinitions = {},
  getSkillRows = () => [],
  createComponentContext
} = {}) {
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

  return { rendered };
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
