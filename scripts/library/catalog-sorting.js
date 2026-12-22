/**
 * Filtragem e ordenação puras do catálogo da Biblioteca (extraídas de `render` em catalog-explorer.js, sem mudança
 * de comportamento). Sem DOM, sem Foundry: testáveis em Node.
 */

export const compareLibraryText = (left, right) =>
  String(left ?? "").localeCompare(String(right ?? ""), "pt-BR", { sensitivity: "base", numeric: true });

/** Recursos visíveis na visão atual (favoritos/recentes/chaves da visão inteligente). `resourceKey` mapeia recurso -> chave. */
export function filterLibraryVisibleResources(resources, { smartView, smartKeys = null, favorites = [], recent = [], resourceKey }) {
  return resources.filter(resource => {
    const key = resourceKey(resource);
    if (smartView === "favorites" && !favorites.includes(key)) return false;
    if (smartView === "recent" && !recent.includes(key)) return false;
    if (smartKeys && !smartKeys.includes(key)) return false;
    return true;
  });
}

/** Comparador de recursos para o modo de ordenação dado (modo desconhecido = nome crescente). */
export function createLibraryResourceComparator(sortMode) {
  const compareText = compareLibraryText;
  return (left, right) => {
    if (sortMode === "name-desc") return compareText(right.name ?? right.title ?? right.label, left.name ?? left.title ?? left.label);
    if (sortMode === "type-asc" || sortMode === "type-desc") {
      const categoryLabel = resource => resource.kind === "theme" ? "Conjunto visual"
        : resource.reference?.builtin === "font" ? "Fonte"
          : resource.documentType ?? resource.kind ?? resource.type;
      const order = compareText(categoryLabel(left), categoryLabel(right));
      return (sortMode === "type-desc" ? -order : order) || compareText(left.name ?? left.title, right.name ?? right.title);
    }
    if (sortMode === "source-asc" || sortMode === "source-desc") {
      const order = compareText(left.origin ?? left.source ?? left.providerId, right.origin ?? right.source ?? right.providerId);
      return (sortMode === "source-desc" ? -order : order) || compareText(left.name ?? left.title, right.name ?? right.title);
    }
    if (sortMode === "size-desc" || sortMode === "size-asc") {
      const order = (Number(left.sizeBytes) || 0) - (Number(right.sizeBytes) || 0);
      return (sortMode === "size-desc" ? -order : order) || compareText(left.name, right.name);
    }
    if (sortMode === "modified-desc" || sortMode === "modified-asc") {
      const order = (Date.parse(left.modifiedAt ?? "") || 0) - (Date.parse(right.modifiedAt ?? "") || 0);
      return (sortMode === "modified-desc" ? -order : order) || compareText(left.name, right.name);
    }
    if (sortMode === "tag-asc" || sortMode === "tag-desc") {
      const order = compareText((left.tags ?? []).join(", "), (right.tags ?? []).join(", "));
      return (sortMode === "tag-desc" ? -order : order) || compareText(left.name, right.name);
    }
    return compareText(left.name ?? left.title ?? left.label, right.name ?? right.title ?? right.label);
  };
}

/** Pastas exibidas na listagem atual (ordem por nome; "name-desc" inverte). Não altera `folders`. */
export function getLibraryFolderEntries(folders, { smartView, currentFolder = "", kind = "all", type = "all", query = "", sortMode }) {
  if (!Array.isArray(folders)) return [];
  if (!(smartView === "all" && (Boolean(currentFolder) || (kind === "all" && type === "all")))) return [];
  return folders
    .filter(folder => (folder.parentId || "") === currentFolder)
    .filter(folder => !query || folder.name.toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR")))
    .sort((left, right) => sortMode === "name-desc"
      ? compareLibraryText(right.name, left.name)
      : compareLibraryText(left.name, right.name));
}
