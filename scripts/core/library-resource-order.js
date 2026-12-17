const SORT_MODES = new Set([
  "name-asc", "name-desc", "type-asc", "type-desc", "source-asc", "source-desc",
  "size-desc", "size-asc", "modified-desc", "modified-asc", "tag-asc", "tag-desc"
]);

export function normalizeLibrarySortMode(value) {
  return SORT_MODES.has(value) ? value : "name-asc";
}

const compareText = (left, right) => String(left ?? "").localeCompare(String(right ?? ""), "pt-BR", { sensitivity: "base", numeric: true });
const resourceName = resource => resource?.name ?? resource?.title ?? resource?.label ?? "";

export function compareLibraryResources(left, right, sortMode = "name-asc") {
  const mode = normalizeLibrarySortMode(sortMode);
  const nameOrder = () => compareText(resourceName(left), resourceName(right));
  let order = 0;
  if (mode === "name-desc") order = -nameOrder();
  else if (mode === "type-asc" || mode === "type-desc") {
    const typeOf = resource => resource?.kind === "theme" ? "Conjunto visual"
      : resource?.reference?.builtin === "font" ? "Fonte"
        : resource?.documentType ?? resource?.kind ?? resource?.type;
    order = compareText(typeOf(left), typeOf(right));
    if (mode === "type-desc") order = -order;
  } else if (mode === "source-asc" || mode === "source-desc") {
    const sourceOf = resource => resource?.origin ?? resource?.source ?? (resource?.isCompendium === true ? "compendium" : resource?.isCompendium === false ? "world" : resource?.providerId);
    order = compareText(sourceOf(left), sourceOf(right));
    if (mode === "source-desc") order = -order;
  } else if (mode === "size-desc" || mode === "size-asc") {
    order = (Number(left?.sizeBytes) || 0) - (Number(right?.sizeBytes) || 0);
    if (mode === "size-desc") order = -order;
  } else if (mode === "modified-desc" || mode === "modified-asc") {
    order = (Date.parse(left?.modifiedAt ?? "") || 0) - (Date.parse(right?.modifiedAt ?? "") || 0);
    if (mode === "modified-desc") order = -order;
  } else if (mode === "tag-asc" || mode === "tag-desc") {
    const tagsOf = resource => Array.isArray(resource?.tags) ? resource.tags
      : [resource?.type, resource?.documentType, resource?.isCompendium === true ? "compendium" : resource?.isCompendium === false ? "world" : ""].filter(Boolean);
    order = compareText(tagsOf(left).join(", "), tagsOf(right).join(", "));
    if (mode === "tag-desc") order = -order;
  } else order = nameOrder();
  return order || nameOrder() || compareText(left?.providerId, right?.providerId) || compareText(left?.id, right?.id);
}
