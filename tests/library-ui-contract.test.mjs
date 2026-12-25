import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createLibraryResourceComparator } from "../scripts/library/catalog-sorting.js";

const manifest = JSON.parse(readFileSync(new URL("../system.json", import.meta.url), "utf8"));
const styles = readFileSync(new URL("../styles/nexus-universal-library.css", import.meta.url), "utf8");
const libraryFinalStyles = readFileSync(new URL("../styles/nexus-library-final-overrides.css", import.meta.url), "utf8");
const designSystem = readFileSync(new URL("../styles/nexus-design-system.css", import.meta.url), "utf8");
const floatingPanels = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
const libraryUiContract = designSystem + floatingPanels;
const libraryTemplate = readFileSync(new URL("../templates/library/library.hbs", import.meta.url), "utf8");
const libraryApplication = readFileSync(new URL("../scripts/library/library-application.js", import.meta.url), "utf8");
const libraryNavigationController = readFileSync(new URL("../scripts/library/library-navigation-controller.js", import.meta.url), "utf8");
const explorerTreeRenderer = readFileSync(new URL("../scripts/library/explorer-tree-renderer.js", import.meta.url), "utf8");
const tabManager = readFileSync(new URL("../scripts/library/library-tab-manager.js", import.meta.url), "utf8");
const libraryPreferences = readFileSync(new URL("../scripts/core/library-preferences.js", import.meta.url), "utf8");
const resourceRegistry = readFileSync(new URL("../scripts/core/library-resource-registry.js", import.meta.url), "utf8");
const resourceUtils = readFileSync(new URL("../scripts/core/library-resource-utils.js", import.meta.url), "utf8");
const nexusProvider = readFileSync(new URL("../scripts/core/library-nexus-provider.js", import.meta.url), "utf8");
const catalogExplorer = readFileSync(new URL("../scripts/library/catalog-explorer.js", import.meta.url), "utf8");
const themeInspector = readFileSync(new URL("../scripts/library/theme-inspector.js", import.meta.url), "utf8");
const previewRenderer = readFileSync(new URL("../scripts/library/preview-renderer.js", import.meta.url), "utf8");
const legacyStyles = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");

const actorSheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const actorListeners = readFileSync(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");
const documentBridge = readFileSync(new URL("../scripts/core/foundry-document-bridge.js", import.meta.url), "utf8");
const canvasInteractions = readFileSync(new URL("../scripts/sheets/canvas-interactions.js", import.meta.url), "utf8");
const universalContextMenu = readFileSync(new URL("../scripts/core/context-menu.js", import.meta.url), "utf8");


assert.ok(manifest.styles.indexOf("styles/nexus-design-system.css") < manifest.styles.indexOf("styles/nexus-floating-panels.css"),
  "The Design System tokens must load before the specialized floating-window contract.");
assert.ok(manifest.styles.indexOf("styles/nexus-design-system.css") < manifest.styles.indexOf("styles/nexus-floating-panels.css"),
  "The specialized floating-window layer must load after the Design System.");
assert.ok(manifest.styles.indexOf("styles/nexus-library-final-overrides.css") >= 0 &&
  manifest.styles.indexOf("styles/nexus-actor-sheet-quality.css") === manifest.styles.length - 1 &&
  manifest.styles.indexOf("styles/nexus-library-final-overrides.css") < manifest.styles.indexOf("styles/nexus-actor-sheet-quality.css"),
  "The Library cascade must follow shared/floating styles while actor-sheet quality remains last.");
assert.ok(manifest.styles.includes("styles/nexus-universal-library.css"),
  "A camada complementar deve ser carregada depois do stylesheet legado.");
assert.match(libraryFinalStyles, /\.nexus-library-application \.nexus-library-workspace[\s\S]*?grid-template-columns: minmax\(0, 1fr\) 6px var\(--nexus-library-inspector-width(?:,\s*200px)?\)/,
  "A Biblioteca independente deve manter o Inspector lateral em desktop.");
assert.match(libraryFinalStyles, /\.nexus-library-application \.nexus-library-details[\s\S]*?overflow: auto/,
  "O Inspector deve ter rolagem independente e não ser recortado.");
assert.match(libraryFinalStyles, /@media \(max-width: 760px\)[\s\S]*?\.nexus-library-details/,
  "Em telas estreitas, o Inspector deve continuar acessível em painel responsivo.");
assert.match(designSystem, /#sidebar \.tab\.sidebar-tab\.nexus-themed-application\.active/,
  "Abas especializadas do Foundry devem receber estado ativo explícito.");
assert.doesNotMatch(styles, /#sidebar \.tab\.sidebar-tab\.nexus-themed-application/,
  "A Biblioteca Universal não deve estilizar o sidebar do Foundry.");
assert.doesNotMatch(styles, /#ui-left|#ui-top|#controls/,
  "A camada da Biblioteca não deve impor botões flutuantes aos controles nativos do Foundry.");
assert.match(catalogExplorer, /\["tables", "Tabelas"\]/,
  "O filtro de tipo deve sugerir a chave canônica tables usada pelo Foundry Document Bridge.");
assert.doesNotMatch(catalogExplorer, /rolltables/,
  "A chave legada rolltables não deve substituir a chave canônica tables.");
assert.match(designSystem, /:focus-visible/,
  "Os controles devem preservar foco visível para navegação por teclado.");

assert.doesNotMatch(libraryTemplate, /data-library-folders-expand-all|data-library-folders-collapse-all/,
  "The folder tree must not expose global expand/collapse controls.");
assert.ok(libraryApplication.includes("baseTaxonomyVersion < 5"),
  "Initialized users must receive versioned folder taxonomy migrations.");
assert.ok(catalogExplorer.includes("cloneLibraryPageForFiltering(page)"),
  "Frozen registry snapshots must be copied before folder filters mutate their item list.");
assert.ok(catalogExplorer.includes("folderId === currentFolder"),
  "Folder contents must use direct assignment, not recursive ancestor aggregation.");
assert.ok(catalogExplorer.includes("rootShortcutKeys") && catalogExplorer.includes("currentQuery ? null : rootShortcutKeys"),
  "The Library root must show only its folders and root shortcuts unless a global search is active.");
assert.ok(catalogExplorer.includes("libraryFolderId: currentFolder") && resourceRegistry.includes("libraryFolderId: requestedLibraryFolderId"),
  "Module resources must be able to target a canonical Library folder by stable ID.");
assert.ok(!libraryPreferences.includes('["sistema-mais", "Sistema +", [') && !libraryPreferences.includes('["atores-recursos-visuais", "Recursos visuais", []]'),
  "Sistema + and Actor visual assets must not be seeded as default folders.");
assert.doesNotMatch(libraryPreferences, /if \(folder\.isDefault && !allowDefault\) throw new Error/,
  "Default folders can be deleted through normal Library actions.");
assert.ok(libraryPreferences.includes("restoreMissing = false") && libraryPreferences.includes("ensureNodes(LIBRARY_BASE_TREE)"),
  "The explicit restore action recreates missing standard folders without replacing personal entries.");
assert.ok(libraryPreferences.includes("removeLibraryResourceReferences"),
  "Resource deletion must clean all Library references.");
assert.ok(catalogExplorer.includes("nexus-library-shortcut-badge") &&
  catalogExplorer.includes('fa-solid fa-arrow-up-right-from-square') &&
  !libraryTemplate.includes("data-library-app-shortcuts") &&
  !libraryTemplate.includes(">Atalhos</div>") &&
  !catalogExplorer.includes("nexus-library-shortcut-remove") &&
  libraryApplication.includes('label: "Excluir"') &&
  libraryApplication.includes("removeLibraryShortcut"),
  "Shortcuts must appear as ordinary root/folder cards with a compact arrow and remain removable without deleting their source.");
assert.ok(catalogExplorer.includes("getSelectedResources") && libraryApplication.includes("getSelectedResourceEntries") &&
  libraryApplication.includes("pasteClipboardInto") && libraryApplication.includes("selectAllVisible") &&
  libraryApplication.includes('event.key === "Delete"'),
  "Explorer commands must operate on multi-selection and expose keyboard shortcuts.");
assert.ok(catalogExplorer.includes("createLibraryResourceDragPayload"),
  "A selected multi-item drag must carry all selected resources.");
assert.match(libraryTemplate, /data-library-clear-search/,
  "The search field must provide an explicit accessible clear action.");
assert.match(libraryTemplate, /Buscar por nome, descrição ou etiqueta/,
  "The search hint must explain the searchable resource fields.");
assert.ok(libraryTemplate.includes('<details class="nexus-library-actions-menu">') &&
  libraryTemplate.includes('data-library-backup-export') &&
  libraryTemplate.includes('data-library-backup-import-file'),
  "Backup and restore actions must live in a compact overflow menu.");
assert.doesNotMatch(libraryTemplate, /nexus-library-header-actions" role="group" aria-label="Backup da Biblioteca"/,
  "Backup actions must no longer occupy the primary toolbar row.");
assert.ok(libraryApplication.includes('root.querySelector("[data-library-clear-search]")') &&
  libraryApplication.includes('searchClear?.addEventListener("click", clearSearch)'),
  "The search clear control must be wired to the library query state.");
assert.ok(libraryApplication.includes('event.key !== "Escape"') &&
  libraryApplication.includes('syncSearchClear();'),
  "Escape must clear an active search and keep the clear control synchronized.");

assert.ok(libraryApplication.includes("event.stopPropagation();\n        clearSearch();"),
  "Escape that clears the search must not also dismiss the window.");
assert.ok(libraryApplication.includes('root.querySelector(".nexus-library-actions-menu")') &&
  libraryApplication.includes('actionsMenu.addEventListener("focusout"') &&
  libraryApplication.includes('actionsMenu.querySelector("summary")?.focus()'),
  "The backup menu must close after an action, with Escape and when focus leaves it.");

console.log("NEXUS universal library UI contract: OK");

assert.ok(libraryApplication.includes("return DialogV2.input(withNexusDialogClasses(options))"),
  "DialogV2 input helpers must preserve their static receiver while attaching NEXUS window classes.");
assert.ok(libraryApplication.includes("return DialogV2.confirm(withNexusDialogClasses(options))"),
  "DialogV2 confirmation helpers must preserve their static receiver while attaching NEXUS window classes.");
assert.ok(libraryApplication.includes("openNexusInputDialog(") && libraryApplication.includes("openNexusConfirmDialog("),
  "Library dialog call sites must use the scoped NEXUS wrappers.");
assert.ok(!libraryApplication.includes("const input = globalThis.foundry?.applications?.api?.DialogV2?.input") &&
  !libraryApplication.includes("const prompt = globalThis.foundry?.applications?.api?.DialogV2?.input") &&
  !libraryApplication.includes("const confirm = globalThis.foundry?.applications?.api?.DialogV2?.confirm"),
  "DialogV2 static helpers must not be detached from their class.");
assert.ok(catalogExplorer.includes("thumbnailInput"),
  "Saved Library resources must expose a custom thumbnail metadata field.");
assert.ok(styles.includes(".nexus-library-commandbar > .nexus-library-search-wrap") &&
  designSystem.includes("grid-template-columns:18px minmax(0,1fr) 22px"),
  "The commandbar search must use one icon/input/clear control grid.");
assert.doesNotMatch(styles, /nexus-library-navigation-search/, "The legacy navigation search container must not remain after moving search to the commandbar.");
assert.match(styles, /nexus-library-commandbar > \.nexus-library-search-wrap/, "The universal stylesheet must style the search in its new commandbar location.");
assert.match(designSystem, /nexus-library-commandbar \.nexus-library-search-wrap/, "The Design System must contain the commandbar search control.");
assert.match(designSystem, /input\.nexus-library-search[\s\S]*?border:0!important[\s\S]*?background:transparent!important/, "The input must remain borderless and transparent; only the wrapper owns the panel.");


assert.match(libraryTemplate, /aria-describedby="nexus-library-search-help"/,
  "The advanced search syntax must be discoverable to assistive technology.");
assert.match(catalogExplorer, /application\/x-nexus-library-resource/,
  "Library cards must preserve the NEXUS transfer payload.");
assert.match(catalogExplorer, /setData\("text\/plain", nativeData\)/,
  "Native Foundry documents must use the standard UUID drag contract.");
assert.match(actorListeners, /_addSavedLibraryComponent\(entry\.entryId, \{\}, position\)/,
  "Saved components must be insertable by dropping directly onto the Canvas.");
assert.match(actorListeners, /_addSavedGroupToCanvas\(entry\.entryId, \{\}, position\)/,
  "Saved groups must be insertable by dropping directly onto the Canvas.");
assert.match(actorListeners, /nexusLibraryCanvasDropBound/,
  "Canvas drop listeners must be bound once per rendered sheet root.");
assert.ok(actorListeners.includes("createSheetLibraryDragPayload") &&
  actorListeners.includes("nexusSheetLibraryContextMenuBound") &&
  !actorListeners.includes("data-nexus-library-save-button") &&
  actorListeners.includes("saveSheetResource") &&
  libraryApplication.includes("NEXUS-SHEET-RESOURCE") &&
  libraryApplication.includes("saveSheetResourceToLibrary") &&
  styles.includes("nexus-universal-context-menu"),
  "Cards and groups must save through a context menu and destination picker, without a persistent bookmark button.");
assert.ok(libraryPreferences.includes("hiddenResourceKeys") &&
  catalogExplorer.includes("hiddenResourceKeys") &&
  libraryApplication.includes("restoreHiddenAll") &&
  libraryApplication.includes("Itens externos apenas voltarão a aparecer na Biblioteca"),
  "Default, module and Foundry resources must be removable from the Library without deleting their originals, and recoverable via integrity check.");
assert.ok(catalogExplorer.includes("nexus-library-resource-preview-thumbnail") &&
  catalogExplorer.includes("safeMediaSource(resource.thumbnail)") &&
  catalogExplorer.includes('image.addEventListener("error"'),
  "Resource thumbnails must render as images with a safe fallback rather than exposing their path as the visual.");
assert.ok(libraryApplication.includes("Copiar como caminho") &&
  libraryApplication.includes("Enviar para…") &&
  libraryApplication.includes("Propriedades") &&
  libraryApplication.includes("Verificar integridade") &&
  libraryApplication.includes("openOperation"),
  "The Library context menu must expose standard file actions and integrity recovery.");
assert.match(actorSheet, /position: \{ width: 816, height: 874 \}/,
  "The sheet window accounts for the fixed Canvas, gutter and header.");
assert.match(actorSheet, /window: \{ resizable: false \}/,
  "The character sheet window must remain fixed-size.");
assert.match(documentBridge, /matchesLibrarySearchQuery/,
  "The Foundry bridge must use the structured search query engine.");
assert.match(documentBridge, /documentType: String\(entry\.type \?\? ""\)/,
  "Compendium index subtype must be retained for precise filtering.");
console.log("NEXUS library import/search contracts: OK");

assert.match(libraryApplication, /ensureLibraryDefaultFolders/,
  "The Library should initialize the user-editable base folder taxonomy once.");
assert.match(libraryTemplate, /data-library-create-new-toggle/,
  "The Library should expose a universal New action instead of a folder-only button.");
assert.match(libraryTemplate, /data-library-new-action="asset"/,
  "The New menu should provide asset import.");
assert.match(libraryTemplate, /data-library-new-action="shortcut"/,
  "The New menu should provide shortcuts.");
assert.match(libraryApplication, /FilePicker\.upload\("data", "nexus\/library"/,
  "Asset creation must use the Foundry upload service rather than a dead UI action.");
assert.match(libraryApplication, /showLibraryContextMenu/,
  "Folder and resource context menus should use an actual compact context menu.");
assert.match(libraryApplication, /duplicateLibraryFolderTree/,
  "Copying a folder should duplicate only its organization tree.");
assert.match(styles, /data-view-mode="list"[\s\S]*?\.nexus-library-generic-item\.is-selected[\s\S]*?border: 0 !important[\s\S]*?outline: 0 !important/,
  "List rows must not use border or outline highlights; selection uses a restrained surface tint.");
assert.match(styles, /nexus-library-list-name-header > \.nexus-library-list-sort[\s\S]*?width: 100% !important[\s\S]*?min-height: 34px/);
assert.match(styles, /nexus-library-list-filter > button\[data-library-open-list-filter\][\s\S]*?flex: 1 1 auto[\s\S]*?width: 100% !important/);
assert.match(styles, /nexus-library-inspector-tabs[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
assert.match(libraryUiContract, /nexus-library-inspector-tab-button\[aria-selected="true"\]/);
assert.match(styles, /nexus-library-generic-preview[\s\S]*?aspect-ratio: 1 \/ 1/,
  "Resource previews should use a consistent square aspect ratio.");
assert.match(libraryTemplate, /nexus-library-folder-root-label/);
assert.ok(libraryTemplate.includes("<span>Todas as pastas</span>"));
assert.doesNotMatch(libraryTemplate, /data-library-folder-clear/, "The all-folders root is a heading, not a pseudo-folder item.");
assert.match(libraryTemplate, /data-library-list-header[\s\S]*?Nome[\s\S]*?Categoria[\s\S]*?Tipo/, "List view exposes the compact Name, Category and Type columns.");
assert.doesNotMatch(libraryTemplate, /data-library-list-column="(?:size|modified|tags)"/, "Size, modification date and tags are not list columns.");
assert.doesNotMatch(libraryTemplate, /data-library-create-collection/, "Empty collections must not be advertised as a permanent sidebar destination.");
assert.doesNotMatch(libraryTemplate, /data-library-tag|nexus-library-tag-options/, "Tags are not exposed as a dedicated filter; they remain searchable through the global query.");
assert.doesNotMatch(libraryApplication, /source\.tag|fallback\.tag|data-library-tag|this\._state\.tag/,
  "A removed tag control must not leave a persisted, invisible filter in Library view state.");
assert.doesNotMatch(catalogExplorer, /currentTag|tags:\s*currentTag|nexus-library-tag-options/,
  "Tags must be searched through the global query rather than a second inaccessible provider filter.");
const pointerDrag = readFileSync(new URL("../scripts/library/pointer-drag.js", import.meta.url), "utf8");
const resizers = readFileSync(new URL("../scripts/library/library-resizers.js", import.meta.url), "utf8");
assert.match(resizers, /data-library-resize[\s\S]*?pointerdown[\s\S]*?startPointerDrag\(/, "Sidebar and Inspector resize hit areas must work with pointer input.");
assert.match(libraryApplication, /bindLibraryPanelResizers\(\{ root, appRoot/, "A janela deve ligar os redimensionadores de painel.");
assert.match(pointerDrag, /setPointerCapture/, "O arrasto compartilhado deve capturar o ponteiro.");
assert.doesNotMatch(libraryApplication, /defaultFolderFilters/, "Folders must not be hard-filtered by resource type; personal assignment controls location.");
assert.ok(resourceUtils.includes("getDefaultLibraryFolderId") && nexusProvider.includes("libraryFolderId: entry.libraryFolderId ?? getDefaultLibraryFolderId(collection, entry)"), "Personal themes and styles must receive canonical default folder IDs.");
assert.match(resourceUtils, /nexus-base-nexus-temas/);
assert.match(resourceUtils, /nexus-base-assets-fontes/);
assert.match(libraryApplication, /folderFilter: null/);
assert.ok(libraryApplication.includes("if (entry.shortcutId) return moveLibraryShortcut(next, entry.shortcutId, targetFolderId);"));
assert.ok(libraryApplication.includes("if (!targetFolderId) return moveLibraryEntryToRoot(next, {"),
  "Dropping a resource on the Library root must preserve a visible root shortcut.");

assert.match(libraryApplication, /Compactar seleção[\s\S]*?selectedKeys\.slice\(0, 500\)/, "Right-clicking a multi-selection creates a Conjunto of the selected resource references.");
assert.match(catalogExplorer, /selection\.selectRange[\s\S]*?selection\.toggle\(key\)[\s\S]*?nexus-library-multi-selection-context/, "The selection model supports Ctrl/Shift multi-selection and context actions.");
{
  // Comportamento: tamanho, data de modificação e tags ordenam em ambos os sentidos (lógica em catalog-sorting.js).
  const order = (mode, items) => items.map(item => ({ ...item })).sort(createLibraryResourceComparator(mode)).map(item => item.name);
  const items = [{ name: "b", sizeBytes: 5, modifiedAt: "2026-02-01", tags: ["z"] }, { name: "a", sizeBytes: 50, modifiedAt: "2025-01-01", tags: ["a"] }, { name: "c", sizeBytes: 1, modifiedAt: "2026-06-01", tags: ["m"] }];
  assert.deepEqual(order("size-desc", items), ["a", "b", "c"]); assert.deepEqual(order("size-asc", items), ["c", "b", "a"]);
  assert.deepEqual(order("modified-desc", items), ["c", "b", "a"]); assert.deepEqual(order("modified-asc", items), ["a", "b", "c"]);
  assert.deepEqual(order("tag-asc", items), ["a", "c", "b"]); assert.deepEqual(order("tag-desc", items), ["b", "c", "a"]);
  assert.match(catalogExplorer, /createLibraryResourceComparator\(currentSortMode\)/, "Explorer sorting uses the shared comparator");
}
assert.match(styles, /nexus-library-generic-items\[data-view-mode="list"\][\s\S]*?grid-template-columns[\s\S]*?nexus-library-list-type/, "List view uses compact Category and Type metadata columns with adaptive icons.");
assert.match(styles, /nexus-library-panel-resizer:hover::after[\s\S]*?nexus-accent/, "Resize separators remain visually quiet until hover/focus.");
assert.match(designSystem, /nexus-library-application \.nexus-library-custom-folders\s*\{[^}]*flex: 0 0 auto !important[^}]*min-height: max-content/,
  "Folder collections must not compress vertically while the sidebar scrolls (current tree markup).");
assert.match(catalogExplorer, /\["font", "Fonte"\]/, "Built-in fonts can be filtered through the searchable type suggestions.");
assert.match(libraryApplication, /showUniversalContextMenu/, "A Biblioteca deve usar o renderizador contextual compartilhado.");
assert.match(actorListeners, /showUniversalContextMenu/, "Os componentes da ficha devem usar o mesmo renderizador contextual.");
assert.match(canvasInteractions, /showUniversalContextMenu/, "O Canvas deve usar o mesmo renderizador contextual.");
assert.match(universalContextMenu, /nexus-universal-context-submenu[\s\S]*?ArrowRight[\s\S]*?ArrowLeft/, "O menu compartilhado deve suportar submenus e navegação por teclado.");
assert.match(styles, /\.nexus-universal-context-menu/, "Todos os contextos devem compartilhar a mesma apresentação visual.");
assert.match(libraryApplication, /selectResourceKeys\?\.\(\[clickedKey\]\)/, "O clique direito deve selecionar o recurso antes de executar ações.");
assert.match(catalogExplorer, /selectResourceKeys: \(keys/, "O Explorer deve expor seleção programática para menus contextuais.");
assert.match(actorListeners, /reference\.builtin === "asset"[\s\S]*?sheet\._addComponent/, "Assets nativos como a barra de recurso devem ser inseridos como componentes reais.");
assert.match(actorListeners, /new Set\(\["Actor", "Item"/, "Items compatíveis devem poder ser arrastados para a ficha.");
assert.match(actorSheet, /component\.currentPath \|\|[\s\S]*?resources\.pv\.value/, "Campos de recurso vazios devem usar o vínculo padrão de PV.");
assert.match(actorSheet, /sheetResourceLabel, sheetResourceIcon/, "A ficha deve resolver rótulos e ícones dinâmicos da barra de recurso.");
console.log("NEXUS Library taxonomy and context actions contracts: OK");

assert.match(libraryTemplate, /data-library-tabs/,
  "The independent Library window should provide a browser-like tab strip.");
assert.match(libraryTemplate, /data-library-breadcrumbs/,
  "The Library should show a navigable Windows-style path.");
assert.ok(["data-library-history-back", "data-library-history-forward", "data-library-history-up"].every(attribute => libraryTemplate.includes(attribute)),
  "The path bar should expose back, forward and parent navigation.");
assert.doesNotMatch(libraryTemplate, /data-library-resize-sidebar|data-library-resize-inspector/,
  "The redesigned Explorer must not expose visible pane-resizer controls.");
assert.doesNotMatch(libraryTemplate, /nexus-tool-panel/,
  "The standalone Library must not be wrapped in an additional nested tool panel.");
assert.match(libraryApplication, /this\.window\?\.header[\s\S]*?nativeHeader\.prepend\(tabStrip\)/,
  "Browser tabs must be mounted in the native Foundry window header.");
assert.match(libraryApplication, /title: ""/,
  "The native window header must not repeat the Library title beside its tabs.");
assert.match(libraryTemplate, /data-library-sort/,
  "The command row must expose functional sorting.");
assert.match(catalogExplorer, /visible\.sort\(createLibraryResourceComparator\(currentSortMode\)\)/,
  "The catalog must apply the selected sorting mode (comparator tested by behavior in catalog-sorting-extraction.test.mjs).");
assert.match(libraryTemplate, /data-library-create-new-toggle[\s\S]*?data-library-create-new-menu/,
  "The New menu must be anchored in the command bar.");
assert.doesNotMatch(libraryTemplate, /<span>(Recortar|Copiar|Colar|Renomear|Excluir|Atualizar)<\/span>/,
  "Primary file commands must use compact icon-only controls.");
assert.match(libraryApplication, /createLibraryTabManager/,
  "The application should use a dedicated, testable tab/history manager.");
assert.match(styles, /--nexus-library-navigation-width/,
  "The folder navigation width should be controlled by a user-adjustable CSS variable.");
assert.match(styles, /--nexus-library-inspector-width/,
  "The Inspector width should be controlled by a user-adjustable CSS variable.");
assert.match(styles, /--nexus-library-navigation-width: 200px/);
assert.match(styles, /--nexus-library-inspector-width: 200px/);
{
  const { normalizeLibraryPanelSizes, LIBRARY_PANEL_LIMITS } = await import("../scripts/library/library-resizers.js");
  assert.match(libraryApplication, /normalizeLibraryPanelSizes\(this\._libraryPanelSizes\)/, "A janela deve normalizar os tamanhos preservados dos painéis.");
  assert.deepEqual(normalizeLibraryPanelSizes(undefined), { navigation: 200, inspector: 200 });
  assert.deepEqual(normalizeLibraryPanelSizes({ navigation: 9999, inspector: 9999 }), { navigation: 360, inspector: 460 });
  assert.deepEqual(normalizeLibraryPanelSizes({ navigation: 1, inspector: 1 }), { navigation: 200, inspector: 200 });
  assert.deepEqual([LIBRARY_PANEL_LIMITS.navigation.min, LIBRARY_PANEL_LIMITS.navigation.max, LIBRARY_PANEL_LIMITS.inspector.min, LIBRARY_PANEL_LIMITS.inspector.max], [200, 360, 200, 460]);
}
assert.match(resizers, /setProperty\("--nexus-library-sidebar-width", navigationWidth\)/,
  "The historical sidebar token must stay synchronized with the navigation width.");
assert.ok(libraryApplication.includes("openOperation(options = {})"));
assert.ok(libraryApplication.includes("data-library-operation-footer") &&
  libraryTemplate.includes("data-library-operation-footer") &&
  libraryApplication.includes("this._renderLibraryOperation()"),
  "Destination/save controls must be attached to the original Library workspace, not a duplicate browser.");
assert.ok(libraryApplication.includes("nexus-library-folder-context") &&
  catalogExplorer.includes("nexus-library-folder-context") &&
  libraryApplication.includes("allowDefault: true"),
  "Grid/List folder context menus must expose deletion for standard and personal folders.");
assert.ok(libraryApplication.includes("groupTabs(sourceId, tab.id)") &&
  libraryApplication.includes("application/x-nexus-library-tab") &&
  tabManager.includes("groupTabs(tabId, targetTabId)"),
  "Library tabs can be grouped by dragging one tab onto another.");
assert.doesNotMatch(libraryApplication, /chooseLibraryFolderDestination/);
console.log("NEXUS browser-style Library shell contract: OK");

assert.doesNotMatch(libraryApplication, /bindPanelResizer|_panelSizes/,
  "The redesigned Library must not retain unused resize-handle logic.");
assert.match(explorerTreeRenderer, /setAttribute\("aria-controls", childrenId\)/,
  "Folder disclosure buttons must identify the nested tree region they control.");
assert.doesNotMatch(styles, /\.nexus-library-custom-folder::(before|after)/,
  "Folder labels must not show a second decorative arrow beside the functional disclosure control.");
console.log("NEXUS Library accessibility and folder density contracts: OK");

assert.ok(libraryTemplate.includes('data-library-command="cut"') &&
  libraryTemplate.includes('data-library-command="copy"') &&
  libraryTemplate.includes('data-library-command="paste"') &&
  libraryTemplate.includes('data-library-command="rename"') &&
  libraryTemplate.includes('data-library-command="delete"'),
  "The editing toolbar must expose the requested common file operations.");
assert.ok(libraryApplication.includes('data-library-command="paste"') &&
  libraryApplication.includes("pasteClipboard") &&
  libraryApplication.includes("setClipboard"),
  "Cut, copy and paste controls must execute Library operations rather than remain decorative.");
assert.match(libraryTemplate, /class="nexus-library-commandbar" role="group" aria-label="Comandos da Biblioteca"/,
  "The command row uses a labeled group because its controls retain normal Tab navigation rather than implementing composite toolbar arrow-key behavior.");
assert.doesNotMatch(libraryTemplate, /class="nexus-library-commandbar" role="toolbar"/,
  "Do not expose the ARIA toolbar pattern without its required arrow-key and roving-focus behavior.");
console.log("NEXUS Library command bar contracts: OK");


assert.ok(libraryApplication.includes("type-desc") && libraryApplication.includes("size-asc") && libraryApplication.includes("tag-desc"),
  "The sort control must accept all ascending and descending options, not silently reset them.");
assert.ok(libraryTemplate.includes('data-library-column-resize="name"') &&
  libraryTemplate.includes('data-library-column-resize="category"') &&
  libraryTemplate.includes('data-library-column-resize="type"'),
  "The compact Name/Category/Type list headers must expose adjustable column separators.");
assert.ok(libraryApplication.includes("bindLibraryListColumnResizers(") && resizers.includes("--nexus-library-list-columns") && resizers.includes("startPointerDrag(handle, event"),
  "Column resizing must respond to pointer input and apply shared grid widths.");
assert.ok(libraryTemplate.includes('data-library-open-list-filter="category"') &&
  libraryTemplate.includes('data-library-open-list-filter="type"') &&
  libraryTemplate.includes('data-library-kind list="nexus-library-category-options"') &&
  libraryTemplate.includes('data-library-type list="nexus-library-type-options"') &&
  !libraryTemplate.includes("data-library-tag"),
  "Category and type filters must be searchable from list headers; tags remain searchable only through global search.");
assert.ok(catalogExplorer.includes("nexus-library-theme-window-preview") &&
  catalogExplorer.includes("getLibraryThemePreviewTokens"),
  "Theme cards must use the shared, token-driven mini-interface preview.");
assert.ok(libraryUiContract.includes("input.nexus-library-search:focus") && libraryUiContract.includes("border:0!important"),
  "The search input must not draw a second border inside its single wrapper.");
assert.ok(libraryUiContract.includes("width:100%!important; min-width:0!important; max-width:none!important; height:32px!important"),
  "The search input must occupy the available grid track instead of collapsing to zero width.");
assert.ok(libraryNavigationController.includes("button.append(textNode)") &&
  !libraryNavigationController.includes("button.append(icon, textNode)") &&
  libraryNavigationController.includes('separator.textContent = "/"') &&
  libraryApplication.includes('icon: "fa-solid fa-folder-open"'),
  "Breadcrumbs must show only the path while the native window header owns the Library icon.");
console.log("NEXUS Library 1.0.0.132 visual refinement contracts: OK");


assert.ok(catalogExplorer.includes("data-library-open-folder") &&
  catalogExplorer.includes("data-library-folder-select") &&
  catalogExplorer.includes('eventScope.listen(container, "dblclick"') &&
  catalogExplorer.includes("renderFolderCard") && catalogExplorer.includes("folderEntries"),
  "Folder single click selects and double click opens the selected folder.");
assert.ok(libraryApplication.includes('"assets-globais": { kind: "asset" }') === false &&
  libraryApplication.includes("folder: this._state.folder"),
  "Assets global must behave as a parent directory instead of a file-type filter that hides child folders.");
assert.ok(catalogExplorer.includes("nexus-library-font-specimen") &&
  catalogExplorer.includes("resolveLibraryFontFamily(resource)") &&
  catalogExplorer.includes("resolveLibraryFontFamily(resource, resolved)") &&
  catalogExplorer.includes("Aa Bb Cc Dd Ee Ff") &&
  catalogExplorer.includes("createLibraryPreviewFrame") &&
  !catalogExplorer.includes("nexus-library-resource-preview-facts"),
  "Grid and Inspector use the same resolved font family while preserving specimen typography.");
assert.ok(catalogExplorer.includes("nexus-library-design-preview") &&
  catalogExplorer.includes("nexus-library-theme-preview") &&
  catalogExplorer.includes("nexus-library-theme-window-preview") &&
  catalogExplorer.includes("getLibraryThemePreviewTokens") &&
  catalogExplorer.includes("getLibraryResourceBarCardPreviewModel") &&
  libraryUiContract.includes("nexus-library-theme-swatches"),
  "Theme cards use an abstract token-driven window and resource-meter cards retain their preview.");
assert.ok(styles.includes("nexus-library-folder-card") &&
  styles.includes("nexus-library-folder-preview") &&
  styles.includes("--nexus-library-preview-size: 64px") &&
  styles.includes("-webkit-line-clamp: 3") &&
  styles.includes("nexus-library-inspector-tabs"),
  "Grid uses a true 64px preview, up to three title lines, and a separate Inspector Details tab.");
assert.ok(actorSheet.includes("position: { width: 816, height: 874 }") &&
  actorSheet.includes("window: { resizable: false }"),
  "The character sheet must preserve the fixed 800px Canvas and separately accounted header.");
console.log("NEXUS 1.0.0.130 folder, preview and canvas contracts: OK");

 
assert.match(catalogExplorer, /const preferences = getPreferences\(\);[\s\S]*?preferences\.folders\.filter/);
assert.match(catalogExplorer, /createLibraryPreviewFrame/);
assert.match(catalogExplorer, /getLibraryPreviewRenderer/);
assert.match(catalogExplorer, /nexus-library-theme-window-preview/);
assert.doesNotMatch(catalogExplorer, /nexus-library-theme-live-header[\s\S]*?Exemplo de interface/);


assert.ok(catalogExplorer.includes('preview.dataset.previewKind = "raster"') &&
  catalogExplorer.includes('preview.dataset.previewKind = "icon"'),
  "Raster and icon cards must expose renderer-specific preview kinds.");
assert.ok(catalogExplorer.includes("preview.append(specimen)") &&
  !catalogExplorer.includes("createLibraryPreviewFrame(createLibraryFontSpecimen"),
  "Font glyphs must render directly in the available card area, not be scaled as a large HTML stage.");
assert.ok(styles.includes('generic-preview[data-preview-kind="font"] .nexus-library-font-specimen-aa') &&
  styles.includes('generic-preview[data-preview-kind="icon"] > i') &&
  styles.includes("calc(var(--nexus-library-preview-size) * .86)"),
  "Font and icon previews must adapt to the selected card size.");
console.log("NEXUS adaptive Library preview contracts: OK");


assert.match(previewRenderer, /\["component", "composition", "layout", "template", "style", "logic", "document"\]\.includes\(resource\?\.kind\)/,
  "Typed resources must keep their semantic renderer classification.");
assert.match(catalogExplorer, /previewRenderer === "typed"[\s\S]*?createLibraryTypedCardPreview\(resource\)/,
  "Typed resources must render their semantic preview in catalog cards.");
assert.match(catalogExplorer, /function bindLibraryRasterFallback[\s\S]*?preview\.replaceChildren\(fallback\)/,
  "Raster previews must provide an independent fallback handler.");
assert.match(catalogExplorer, /const listImage = listPreview\.querySelector\("img"\)[\s\S]*?bindLibraryRasterFallback\(listImage, listPreview, resource\)/,
  "Cloned list thumbnails must receive their own image-error fallback handler.");
assert.match(catalogExplorer, /FontConfig[\s\S]*?getAvailableFonts[\s\S]*?fontLoadState/,
  "Font specimens must consult the public Foundry font registry and record asynchronous load state.");
assert.ok(styles.includes('data-view-mode="list"] .nexus-library-list-name-cell > .nexus-library-generic-preview > i') &&
  styles.includes("font-size: 22px !important;"),
  "List-mode icons must use the readable 22px glyph rule inside the 32px preview.");
console.log("NEXUS 1.0.0.153 preview regressions: OK");


assert.ok(previewRenderer.includes('stage.className = "nexus-library-scaled-preview-stage"'),
  "Scaled theme previews must use a class isolated from the legacy preview contract.");
assert.ok(styles.includes(".nexus-library-scaled-preview-stage") &&
  !legacyStyles.includes(".nexus-library-scaled-preview-stage"),
  "Only the universal Library stylesheet may own the scaled preview stage.");
assert.match(designSystem, /:not\(\.nexus-library-font-specimen\):not\(\.nexus-library-font-specimen \*\)/,
  "Global profile typography must not override font specimen descendants.");
assert.match(designSystem, /:not\(\.nexus-library-theme-window-preview\):not\(\.nexus-library-theme-window-preview \*\)/,
  "Global profile typography must not override theme-specific preview typography.");
assert.match(catalogExplorer, /function resolveLibraryFontFamily\(resource = \{\}, resolved = \{\}\)/,
  "Grid and Inspector must share a single font-family resolver.");
assert.match(catalogExplorer, /resolveLibraryFontFamily\(resource, resolved\)/,
  "The Inspector must use the shared font-family resolver.");
assert.match(catalogExplorer, /resolveLibraryFontFamily\(resource\)/,
  "The Grid must use the shared font-family resolver.");
assert.match(catalogExplorer, /fontUsedFamily = "not-exposed"/,
  "The renderer must not claim that CSSOM reveals the concrete font used per glyph.");
assert.match(catalogExplorer, /fontRegistered/);
assert.match(catalogExplorer, /fontFoundryLoaded/);
assert.match(catalogExplorer, /fontFallbackState/);
assert.match(catalogExplorer, /matchingFaceLoaded/);
assert.doesNotMatch(catalogExplorer, /faces\.length \? "css-loaded"/,
  "A non-empty FontFaceSet result alone must not be reported as a successful requested-family match.");
console.log("NEXUS 1.0.0.154 preview isolation contracts: OK");

assert.match(catalogExplorer, /if \(currentViewMode === "list"\) card\.append\(favorite\)/, "Grid cards must not show favorite badges; list view keeps its favorite action.");
assert.match(catalogExplorer, /nexus-library-theme-css-details/, "Theme Inspector exposes a compact CSS sample.");
assert.match(catalogExplorer, /Amostra de CSS/, "Theme CSS sample is discoverable in the Inspector.");
assert.match(themeInspector, /cssExample:/, "Theme preview model provides a palette-derived CSS sample.");


assert.match(designSystem, /\.nexus-library-section-tabs[\s\S]*?overflow-y: auto !important/);
assert.match(designSystem, /\.nexus-library-section-tabs > button[\s\S]*?flex: 0 0 auto !important/,
  "Library navigation entries must keep their natural height instead of shrinking into one another.");
console.log("NEXUS Library vertical navigation overflow contract: OK");


assert.match(explorerTreeRenderer, /const scrollTop = container\.scrollTop/);
assert.match(explorerTreeRenderer, /const focusedRow = focused\?\.closest\?\.\("\[data-library-folder-item\]"\)/,
  "A previously focused descendant must resolve to its owning treeitem before the DOM is rebuilt.");
assert.match(explorerTreeRenderer, /target\.tabIndex = 0;\s*target\.focus\(\{ preventScroll: true \}\)/,
  "Tree focus restoration must focus the treeitem and preserve the roving tab stop.");
assert.match(explorerTreeRenderer, /target\.focus\(\{ preventScroll: true \}\)/);
assert.match(explorerTreeRenderer, /container\.scrollTop = scrollTop/,
  "Refreshing the folder tree must preserve its scroll position and restore focus to the same folder control.");
console.log("NEXUS Library tree navigation continuity contract: OK");


assert.match(libraryApplication, /const listenOnRoot = \(type, handler, options = \{\}\) =>\s*root\.addEventListener\(type, handler, \{ \.\.\.options, signal: uiController\.signal \}\)/,
  "All persistent Library root listeners must be scoped to the current render lifecycle.");
assert.equal((libraryApplication.match(/root\.addEventListener\(/g) ?? []).length, 1,
  "Root listeners must use the lifecycle-scoped helper instead of accumulating on every ApplicationV2 render.");
console.log("NEXUS Library root listener lifecycle contract: OK");


assert.match(designSystem, /\.window-header :is\(\.header-control, \.window-control, button\):not\(\.nexus-library-tab-select\):not\(\.nexus-library-tab-close\):not\(\.nexus-library-tab-add\)/,
  "The global circular window-control style must not turn Library tab controls into ellipses.");
assert.match(styles, /\.nexus-library-tab-select \{[\s\S]*?border-radius: 0;/,
  "Library tab labels must keep their own flat geometry inside the native window header.");
console.log("NEXUS Library tab header geometry contract: OK");


assert.match(libraryApplication, /tabStrip\?\.addEventListener\("keydown", async event => \{[\s\S]*?\}, \{ signal: uiController\.signal \}\);/,
  "The persistent native-header tab strip must remove its keyboard listener when the Library re-renders.");
assert.ok(libraryApplication.includes('["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)'),
  "Library tabs must support the standard horizontal tab-list keyboard navigation.");
console.log("NEXUS Library tab keyboard and lifecycle contract: OK");


assert.match(libraryApplication, /this\._tabManager\.move\(sourceId, destination\)/,
  "Dragging a tab to either edge of another tab must invoke the existing reorder operation.");
assert.match(libraryApplication, /this\._tabManager\.groupTabs\(sourceId, tab\.id\)/,
  "Dropping in the center of another tab must retain the existing grouping interaction.");
assert.match(libraryApplication, /item\.addEventListener\("pointerdown", event => \{[\s\S]*?event\.stopPropagation\(\)/,
  "Pointer input on a tab must not initiate native ApplicationV2 header dragging.");
assert.match(libraryApplication, /item\.addEventListener\("dragend", event => \{[\s\S]*?item\.classList\.remove\("is-dragging"\)/,
  "The tab drag visual state must always be cleared when the native drag ends.");
assert.ok(styles.includes(".nexus-library-tab.is-drop-before::before") &&
  styles.includes(".nexus-library-tab.is-drop-after::after"),
  "Tab reordering must expose clear before/after drop indicators.");
console.log("NEXUS Library tab reorder interaction contract: OK");


assert.match(libraryApplication, /const uiController = new AbortController\(\);[\s\S]*?this\._libraryUiController = uiController;/,
  "Each Library mount must retain its own AbortController rather than reading a controller that a newer render may replace.");
assert.match(libraryApplication, /signal: uiController\.signal/);
assert.match(libraryApplication, /if \(uiController\.signal\.aborted \|\| this\._libraryUiController !== uiController\) return;/,
  "A superseded asynchronous Library mount must stop before attaching handlers to a newer render.");
console.log("NEXUS Library stale render cancellation contract: OK");

assert.match(libraryApplication, /nexus-library-tab-select/, "The full tab selection surface must be a dedicated button.");
assert.doesNotMatch(libraryApplication, /nexus-library-tab-label/, "The old text-only tab click target must be removed.");
assert.match(libraryApplication, /item\.append\(selectTab, close\)/, "The tab selector and close control must be independent siblings.");
assert.match(libraryApplication, /selectTab\.addEventListener\("click"/, "The full tab selector must activate its tab.");
assert.match(styles, /nexus-library-tab-select:focus-visible/, "Keyboard focus must be indicated on the actual tab selector.");
assert.doesNotMatch(styles, /nexus-library-tab:focus-within/, "The wrapper must not draw a second, misaligned focus outline.");
assert.match(styles, /nexus-library-tab-close[\s\S]*?border-radius:\s*50%/, "The close target must be circular.");
assert.match(libraryApplication, /item\.addEventListener\("click", event => \{[\s\S]*?closest\?\.\("\.nexus-library-tab-select, \.nexus-library-tab-close"\)[\s\S]*?selectTab\.click\(\);/,
  "The full Library tab surface must activate the tab while preserving the independent label and close buttons.");
assert.match(designSystem, /\.nexus-design-surface :is\(button\.is-selected[\s\S]*?\[role="option"\]\[aria-selected="true"\]\)/,
  "Generic selected styling must be limited to interactive controls, not arbitrary active or selected containers.");
assert.match(floatingPanels, /nexus-inspector-tabs, \.nexus-data-mode/, "The Properties tabs must use the floating editor navigation layer.");
assert.match(floatingPanels, /nexus-interaction-add-flow[\s\S]*?cursor: pointer/, "The behavior add-flow action must have a stable visual hit area in its owning layer.");

assert.ok(
  libraryApplication.includes("const catalogOwnsSelection = target instanceof Element &&") &&
  libraryApplication.includes('Boolean(target.closest("[data-library-generic-items]"));') &&
  libraryApplication.includes("if (!catalogOwnsSelection) this._explorer?.selectAllVisible?.();"),
  "Ctrl+A in the catalog must be handled by the Explorer once; the application listener only synchronizes command state."
);

assert.doesNotMatch(libraryTemplate, /data-library-list-heading/, "Atributo legado sem consumidor removido em 2026-12-18.");
