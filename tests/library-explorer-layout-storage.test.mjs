import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizeNexusLibraryStore } from "../scripts/core/library-store.js";
import { createLibraryResourceComparator } from "../scripts/library/catalog-sorting.js";
import { createFoundryMediaStorageAdapter } from "../scripts/core/media-storage.js";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const application = read("../scripts/library/library-application.js");
const explorer = read("../scripts/library/catalog-explorer.js");
const template = read("../templates/library/library.hbs");
const styles = read("../styles/nexus-universal-library.css");
const libraryArchitecture = read("../docs/LIBRARY_ARCHITECTURE.md");
const mediaSpec = read("../docs/MEDIA_COMPATIBILITY_SPEC.md");

test("Library Name header toggles alphabetical direction", () => {
  assert.match(template, /data-library-sort-name/);
  assert.match(application, /nameSortControl\?\.addEventListener\("click"/);
  assert.match(application, /this\._state\.sortMode === "name-asc" \? "name-desc" : "name-asc"/);
  // Comportamento (a lógica de ordenação foi extraída para catalog-sorting.js): "name-desc" inverte "name-asc".
  const compare = createLibraryResourceComparator("name-desc"), up = createLibraryResourceComparator("name-asc");
  const sorted = names => names.map(name => ({ name })).sort(compare).map(item => item.name);
  assert.deepEqual(sorted(["b", "a", "c"]), ["c", "b", "a"]);
  assert.deepEqual(["b", "a", "c"].map(name => ({ name })).sort(up).map(item => item.name), ["a", "b", "c"]);
  assert.match(explorer, /createLibraryResourceComparator\(currentSortMode\)/, "o explorador usa o comparador compartilhado");
});

test("list rows use exactly Name, Category and Type, including folders", () => {
  assert.match(template, /data-library-list-column="name"[\s\S]*?data-library-list-column="category"[\s\S]*?data-library-list-column="type"/);
  assert.match(explorer, /if \(currentViewMode === "list"\)[\s\S]*?nexus-library-list-name-cell[\s\S]*?nexus-library-list-category[\s\S]*?nexus-library-list-type/);
  assert.match(styles, /grid-template-columns: var\(--nexus-library-list-columns/);
  assert.match(styles, /grid-template-columns: var\(--nexus-library-list-columns/);
});

test("font and theme cards stay compact in grid while Inspector retains the full preview", () => {
  assert.match(explorer, /previewRenderer === "scaled-dom" && builtin === "font"/);
  assert.match(explorer, /nexus-library-font-specimen/);
  assert.match(explorer, /resolveLibraryFontFamily\(resource\)/);
  assert.match(explorer, /fa-solid fa-palette/);
  assert.doesNotMatch(explorer, /nexus-library-font-preview-samples|nexus-library-resource-preview-facts/);
  assert.match(explorer, /nexus-library-theme-window-preview/);
  assert.match(explorer, /nexus-library-resource-meter-card-preview/);
  assert.match(explorer, /nexus-library-inspector-tabs/);
  assert.match(explorer, /nexus-library-design-preview/);
});

test("Inspector starts on Padrão, places identity in Padrão and technical metadata in Detalhes", () => {
  assert.match(explorer, /makeElement\("button", "nexus-library-inspector-tab-button", "Padrão"\)/);
  assert.match(explorer, /makeElement\("button", "nexus-library-inspector-tab-button", "Detalhes"\)/);
  assert.match(explorer, /previewContent\.filter\(Boolean\)/);
  assert.match(explorer, /detail\.replaceChildren\(inspector\.root\)/);
  assert.match(explorer, /\[heading, meta, \...\(fontPreview \? \[fontPreview\] : \[\]\), themePreview/);
  assert.match(explorer, /\[description, resourceSummary, facts, folderLabel, collectionSection/);
  assert.match(explorer, /\["Etiquetas", resource\.tags\.join\(", "\) \|\| "—"\]/);
  assert.match(explorer, /nexus-library-resource-preview-summary/);
  assert.doesNotMatch(explorer, /nexus-library-resource-preview-title/);
  assert.match(explorer, /function renderLibraryFontPreview/);
  assert.match(explorer, /nexus-library-font-specimen/);
  assert.match(explorer, /nexus-library-font-specimen-aa/);
  assert.match(explorer, /nexus-library-font-specimen-glyphs/);
  assert.match(explorer, /themeModel\?\.palette/);
  assert.match(explorer, /nexus-library-theme-window-preview/);
  assert.match(explorer, /currentInspectorTab = "preview"/);
  assert.match(explorer, /await renderDetails\(resource\)/);
});

test("small configuration records stay structured in the canonical Library store", () => {
  const store = normalizeNexusLibraryStore({
    schemaVersion: 2,
    collections: {
      assets: [{ id: "compact-preset", kind: "config", name: "Preset", payload: { density: "compact", accent: "#78b7e8" } }]
    }
  });
  assert.deepEqual(store.collections.assets[0].payload, { density: "compact", accent: "#78b7e8" });
  assert.match(libraryArchitecture, /Configurações pequenas não devem gerar um arquivo físico por ajuste/);
  assert.match(libraryArchitecture, /libraryStore/);
});

test("Foundry storage does not claim a physical move operation that its public adapter lacks", () => {
  const adapter = createFoundryMediaStorageAdapter({
    FilePicker: { upload: async () => ({ path: "audio/song.ogg" }) },
    extensions: ["ogg"]
  });
  assert.equal(adapter.supports({ name: "song.ogg" }), true);
  assert.equal(typeof adapter.move, "undefined");
  assert.match(mediaSpec, /não documenta uma operação pública de mover ou excluir arquivos/);
  assert.match(libraryArchitecture, /pasta lógica de organização/);
});


test("folder appearance is rendered as a validated icon accent and universal groups are labeled Conjuntos", () => {
  assert.match(explorer, /folder\.appearance\?\.icon/);
  assert.match(explorer, /folder\.appearance\?\.color/);
  assert.match(application, /Personalizar aparência/);
  assert.match(application, /setLibraryFolderCollapsed/);
  assert.doesNotMatch(application, /data-library-folders-expand-all|data-library-folders-collapse-all/);
  assert.doesNotMatch(template, /data-library-folders-expand-all|data-library-folders-collapse-all/);
  assert.match(application, /baseTaxonomyVersion < 5/);
  assert.match(application, /this\._state\.collapsedFolderIds/);
  assert.match(application, /new Set\(this\._state\.collapsedFolderIds\)/);
  assert.match(application, /syncCollapsedFolderState/);
  assert.match(template, /Conjuntos/);
  assert.match(explorer, /Conjuntos/);
  assert.match(libraryArchitecture, /baseTaxonomyVersion: 5/);
  assert.match(libraryArchitecture, /nenhum recurso é ativado ou inserido automaticamente/i);
});

console.log("NEXUS Library Explorer layout/storage contracts: OK");
