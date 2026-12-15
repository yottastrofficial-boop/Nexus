/** Shared, side-effect-free matcher for the data editor's property lists. */
export function matchesAliasSearch(label, identifier, query) {
  const normalized = String(query ?? "").trim().toLocaleLowerCase("pt-BR");
  if (!normalized) return true;
  return [label, identifier].some(value =>
    String(value ?? "").toLocaleLowerCase("pt-BR").includes(normalized)
  );
}
