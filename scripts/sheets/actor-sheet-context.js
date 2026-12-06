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
