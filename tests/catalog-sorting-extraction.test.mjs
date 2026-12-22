import test from "node:test";
import assert from "node:assert/strict";
import { filterLibraryVisibleResources, createLibraryResourceComparator, getLibraryFolderEntries } from "../scripts/library/catalog-sorting.js";
import { sortLibraryRecentResources } from "../scripts/library/catalog-explorer.js";

// Oráculo: bloco LITERAL de `render` (catalog-explorer.js) antes da extração, embrulhado numa função.
// As funções puras devem reproduzir exatamente: recursos visíveis, ordem e pastas, para todos os modos de ordenação.
const resourceKey = resource => String(resource.key ?? resource.id);
const legacy = ({ currentResources, currentSmartView, currentSortMode, currentFolder, currentKind, currentType, currentQuery, preferences, smartKeys }) => {
  let visible = currentResources.filter(resource => {
    const key = resourceKey(resource);
    if (currentSmartView === "favorites" && !preferences.favorites.includes(key)) return false;
    if (currentSmartView === "recent" && !preferences.recent.includes(key)) return false;
    if (smartKeys && !smartKeys.includes(key)) return false;
    return true;
  });
  const preserveRecentOrder = currentSmartView === "recent" && currentSortMode === "name-asc";
  if (preserveRecentOrder) visible = sortLibraryRecentResources(visible, preferences.recent);
  const compareText = (left, right) => String(left ?? "").localeCompare(String(right ?? ""), "pt-BR", { sensitivity: "base", numeric: true });
  if (!preserveRecentOrder) visible.sort((left, right) => {
    if (currentSortMode === "name-desc") return compareText(right.name ?? right.title ?? right.label, left.name ?? left.title ?? left.label);
    if (currentSortMode === "type-asc" || currentSortMode === "type-desc") {
      const categoryLabel = resource => resource.kind === "theme" ? "Conjunto visual"
        : resource.reference?.builtin === "font" ? "Fonte"
          : resource.documentType ?? resource.kind ?? resource.type;
      const order = compareText(categoryLabel(left), categoryLabel(right));
      return (currentSortMode === "type-desc" ? -order : order) || compareText(left.name ?? left.title, right.name ?? right.title);
    }
    if (currentSortMode === "source-asc" || currentSortMode === "source-desc") {
      const order = compareText(left.origin ?? left.source ?? left.providerId, right.origin ?? right.source ?? right.providerId);
      return (currentSortMode === "source-desc" ? -order : order) || compareText(left.name ?? left.title, right.name ?? right.title);
    }
    if (currentSortMode === "size-desc" || currentSortMode === "size-asc") {
      const order = (Number(left.sizeBytes) || 0) - (Number(right.sizeBytes) || 0);
      return (currentSortMode === "size-desc" ? -order : order) || compareText(left.name, right.name);
    }
    if (currentSortMode === "modified-desc" || currentSortMode === "modified-asc") {
      const order = (Date.parse(left.modifiedAt ?? "") || 0) - (Date.parse(right.modifiedAt ?? "") || 0);
      return (currentSortMode === "modified-desc" ? -order : order) || compareText(left.name, right.name);
    }
    if (currentSortMode === "tag-asc" || currentSortMode === "tag-desc") {
      const order = compareText((left.tags ?? []).join(", "), (right.tags ?? []).join(", "));
      return (currentSortMode === "tag-desc" ? -order : order) || compareText(left.name, right.name);
    }
    return compareText(left.name ?? left.title ?? left.label, right.name ?? right.title ?? right.label);
  });

  const folderEntries = currentSmartView === "all" &&
    (Boolean(currentFolder) || (currentKind === "all" && currentType === "all"))
    ? preferences.folders
      .filter(folder => (folder.parentId || "") === currentFolder)
      .filter(folder => !currentQuery || folder.name.toLocaleLowerCase("pt-BR").includes(currentQuery.toLocaleLowerCase("pt-BR")))
      .sort((left, right) => currentSortMode === "name-desc"
        ? compareText(right.name, left.name)
        : compareText(left.name, right.name))
    : [];


  return { visible, folderEntries };
};

const modes = ["name-asc", "name-desc", "type-asc", "type-desc", "source-asc", "source-desc", "size-desc", "size-asc", "modified-desc", "modified-asc", "tag-asc", "tag-desc", "desconhecido"];
let seed = 7;
const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
const names = ["Árvore", "arvore", "Zebra", "casa 10", "casa 2", "Éden", "ábaco", undefined];
const makeResources = count => Array.from({ length: count }, (_, i) => ({
  id: `r${i}`, key: `k${i}`, name: names[rnd(names.length)], title: names[rnd(names.length)],
  kind: ["component", "theme", "asset", "layout"][rnd(4)], type: ["font", "theme", undefined][rnd(3)], documentType: [undefined, "Ficha", "Nota"][rnd(3)],
  reference: rnd(5) === 0 ? { builtin: "font" } : undefined, origin: ["world", "system", undefined][rnd(3)], providerId: ["p1", "p2"][rnd(2)],
  sizeBytes: [0, 10, 5000, undefined, "12"][rnd(5)], modifiedAt: ["2026-01-01T00:00:00Z", "2025-05-05", "", undefined, "x"][rnd(5)],
  tags: rnd(3) ? [["b", "a"], ["z"], []][rnd(3)] : undefined
}));
const makeFolders = () => Array.from({ length: 8 }, (_, i) => ({ id: `f${i}`, name: ["Pasta", "pasta 2", "Árvores", "Zeta", "alfa"][rnd(5)] + i, parentId: ["", "", "f0", undefined][rnd(4)] }));

test("ordenação/visibilidade/pastas == bloco anterior de render() em todos os modos (cenários pseudoaleatórios)", () => {
  let compared = 0;
  for (let round = 0; round < 120; round++) {
    const currentResources = makeResources(2 + rnd(12));
    const preferences = { favorites: currentResources.filter(() => rnd(2)).map(resourceKey), recent: currentResources.filter(() => rnd(2)).map(resourceKey).reverse(), folders: makeFolders() };
    for (const currentSortMode of modes) for (const currentSmartView of ["all", "favorites", "recent", "collection"]) {
      const smartKeys = currentSmartView === "collection" ? currentResources.filter(() => rnd(2)).map(resourceKey) : null;
      const scenario = { currentResources, currentSmartView, currentSortMode, currentFolder: ["", "f0"][rnd(2)], currentKind: ["all", "theme"][rnd(2)], currentType: "all", currentQuery: ["", "pasta", "ÁRV"][rnd(3)], preferences, smartKeys };
      const expected = legacy(structuredClone(scenario));
      let visible = filterLibraryVisibleResources(currentResources, { smartView: currentSmartView, smartKeys, favorites: preferences.favorites, recent: preferences.recent, resourceKey });
      const preserveRecentOrder = currentSmartView === "recent" && currentSortMode === "name-asc";
      if (preserveRecentOrder) visible = sortLibraryRecentResources(visible, preferences.recent);
      if (!preserveRecentOrder) visible.sort(createLibraryResourceComparator(currentSortMode));
      const folderEntries = getLibraryFolderEntries(preferences.folders, { smartView: currentSmartView, currentFolder: scenario.currentFolder, kind: scenario.currentKind, type: scenario.currentType, query: scenario.currentQuery, sortMode: currentSortMode });
      assert.deepEqual(visible.map(resourceKey), expected.visible.map(resourceKey), `${currentSmartView}/${currentSortMode}`);
      assert.deepEqual(folderEntries.map(f => f.id), expected.folderEntries.map(f => f.id), `pastas ${currentSmartView}/${currentSortMode}`);
      compared++;
    }
  }
  assert.ok(compared > 5000);
});

test("getLibraryFolderEntries não altera a lista de pastas recebida e respeita o filtro por texto sem acento sensível a caixa", () => {
  const folders = [{ id: "a", name: "Zeta", parentId: "" }, { id: "b", name: "Árvores", parentId: "" }, { id: "c", name: "Filha", parentId: "a" }];
  const snapshot = structuredClone(folders);
  assert.deepEqual(getLibraryFolderEntries(folders, { smartView: "all", currentFolder: "", sortMode: "name-asc" }).map(f => f.id), ["b", "a"]);
  assert.deepEqual(getLibraryFolderEntries(folders, { smartView: "all", currentFolder: "", sortMode: "name-desc" }).map(f => f.id), ["a", "b"]);
  assert.deepEqual(getLibraryFolderEntries(folders, { smartView: "all", currentFolder: "", query: "ZET", sortMode: "name-asc" }).map(f => f.id), ["a"]);
  assert.deepEqual(getLibraryFolderEntries(folders, { smartView: "favorites", currentFolder: "", sortMode: "name-asc" }), []);
  assert.deepEqual(getLibraryFolderEntries(folders, { smartView: "all", currentFolder: "", kind: "theme", sortMode: "name-asc" }), [], "filtro de categoria oculta pastas na raiz");
  assert.deepEqual(folders, snapshot);
});

test("entradas inválidas: pastas ausentes devolvem lista vazia; recursos sem nome ordenam sem lançar; modo desconhecido = nome crescente", () => {
  assert.deepEqual(getLibraryFolderEntries(undefined, { smartView: "all", sortMode: "name-asc" }), []);
  const resources = [{ id: 2, name: "b" }, { id: 1 }, { id: 3, name: "a" }];
  assert.doesNotThrow(() => [...resources].sort(createLibraryResourceComparator("modo-inexistente")));
  assert.deepEqual([...resources].sort(createLibraryResourceComparator("modo-inexistente")).map(r => r.id), [1, 3, 2]);
  assert.deepEqual(filterLibraryVisibleResources([], { smartView: "favorites", resourceKey }), []);
  assert.deepEqual(filterLibraryVisibleResources(resources, { smartView: "favorites", favorites: ["2"], resourceKey }).map(r => r.id), [2]);
});
