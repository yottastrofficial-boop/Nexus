import { createLibraryCatalogExplorer, populateLibraryCompendiumSelect, getLibraryCatalogPreferenceReference, getLibraryCatalogResourceKey } from "./catalog-explorer.js";
import { createLogicAssetEditor } from "./logic-editors.js";
import { createLibraryThemeApplicationAdapter } from "./theme-inspector.js";
import { createLibraryFolder, normalizeLibraryPreferences, ensureLibraryDefaultFolders, getLibraryFolderIdByPath, renameLibraryFolder, removeLibraryFolder, moveLibraryFolder, duplicateLibraryFolderTree, assignLibraryEntryFolder, createLibraryCollection, renameLibraryCollection, removeLibraryCollection, createLibraryShortcut, removeLibraryShortcut, moveLibraryShortcut, renameLibraryShortcut, moveLibraryEntryToRoot, removeLibraryResourceReferences, updateLibraryFolderAppearance, resetLibraryFolderAppearance, setLibraryFolderCollapsed } from "../core/library-preferences.js";
import { updateNexusLibraryCollection } from "../core/library-store.js";
import { createLibraryTabManager } from "./library-tab-manager.js";
import { renderExplorerTree, handleExplorerTreeKeydown } from "./explorer-tree-renderer.js";
import { NEXUS_COMPONENTS } from "../core/component-types.js";
import { createLibraryDefinition } from "../core/library-models.js";
import { createNexusSharePackage, parseNexusSharePackage } from "../core/library-sharing.js";
import { createLibraryComposition } from "../core/library-compositions.js";
import { saveSheetResourceToLibrary } from "../core/library-sheet-save.js";
import { showUniversalContextMenu, getUniversalMenuFocusIndex } from "../core/context-menu.js";

const LIBRARY_FOLDER_ICON_CLASSES = Object.freeze({
  folder: "fa-solid fa-folder-open", actors: "fa-solid fa-users", dragon: "fa-solid fa-dragon",
  swords: "fa-solid fa-khanda", map: "fa-solid fa-map", book: "fa-solid fa-book",
  dice: "fa-solid fa-dice-d20", cards: "fa-solid fa-clone", music: "fa-solid fa-music",
  image: "fa-solid fa-image", landscape: "fa-solid fa-mountain-sun", palette: "fa-solid fa-palette",
  font: "fa-solid fa-font", puzzle: "fa-solid fa-puzzle-piece", layers: "fa-solid fa-layer-group",
  scroll: "fa-solid fa-scroll", sparkles: "fa-solid fa-wand-magic-sparkles",
  archive: "fa-solid fa-box-archive", star: "fa-solid fa-star"
});
const LIBRARY_FOLDER_ICON_LABELS = Object.freeze({
  folder: "Pasta", actors: "Atores", dragon: "Criatura", swords: "Armas", map: "Mapa",
  book: "Livro", dice: "Dado", cards: "Cartas", music: "Música", image: "Imagem",
  landscape: "Paisagem", palette: "Paleta", font: "Fonte", puzzle: "Componente",
  layers: "Camadas", scroll: "Pergaminho", sparkles: "Magia", archive: "Arquivo", star: "Favorito"
});

/**
 * Standalone ApplicationV2 shell for the same universal Library services used
 * by the sheet adapter. It owns window lifecycle and navigation, not providers
 * or persisted definitions.
 */
export function getLibraryMenuFocusIndex(key, currentIndex, count) {
  return getUniversalMenuFocusIndex(key, currentIndex, count);
}

let activeLibraryContextMenuCleanup = null;

const showLibraryContextMenu = (event, items) => {
  activeLibraryContextMenuCleanup?.();
  activeLibraryContextMenuCleanup = showUniversalContextMenu(event, items, {
    ariaLabel: "Ações contextuais da Biblioteca"
  });
  return activeLibraryContextMenuCleanup;
};

const promptLibraryValue = async (title, fields) => {
  const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
  if (typeof DialogV2?.input !== "function") throw new Error("O diálogo de entrada do Foundry não está disponível.");
  const content = fields.map(field => '<label class="nexus-library-dialog-field">' + field.label +
    '<input type="text" name="' + field.name + '" maxlength="' + (field.maxLength ?? 160) +
    '" autocomplete="off" value="' + String(field.value ?? "").replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;") + '"></label>').join("");
  return DialogV2.input({ window: { title }, content, ok: { label: "Confirmar" }, rejectClose: false });
};

const confirmLibraryAction = async (title, content) => {
  const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
  if (typeof DialogV2?.confirm !== "function") throw new Error("O diálogo de confirmação do Foundry não está disponível.");
  return DialogV2.confirm({ window: { title }, content, yes: { label: "Confirmar" }, no: { label: "Cancelar" }, rejectClose: false });
};
const escapeLibraryHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);


const getLibraryFolderPath = (preferences, folderId) => {
  const folders = normalizeLibraryPreferences(preferences).folders;
  const path = [];
  const visited = new Set();
  let folder = folders.find(item => item.id === String(folderId ?? ""));
  while (folder && !visited.has(folder.id) && path.length < 32) {
    visited.add(folder.id);
    path.unshift(folder.name);
    folder = folders.find(item => item.id === folder.parentId);
  }
  return path.join(" / ");
};

const getLibraryResourcePath = (preferences, resourceKey, name = "") => {
  const normalized = normalizeLibraryPreferences(preferences);
  const folderId = normalized.assignments[String(resourceKey ?? "")] ?? "";
  const folderPath = getLibraryFolderPath(normalized, folderId);
  return ["Biblioteca", folderPath, String(name ?? "").trim()].filter(Boolean).join(" / ");
};

const copyLibraryText = async (value) => {
  try {
    if (!globalThis.navigator?.clipboard?.writeText) throw new Error("A área de transferência não está disponível neste contexto.");
    await globalThis.navigator.clipboard.writeText(String(value ?? ""));
    globalThis.ui?.notifications?.info?.("Caminho copiado.");
    return true;
  } catch (error) {
    globalThis.ui?.notifications?.warn?.("Não foi possível copiar o caminho: " + String(error?.message ?? error));
    return false;
  }
};

const showLibraryProperties = async (title, rows) => {
  const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
  if (typeof DialogV2?.input !== "function") throw new Error("O diálogo de propriedades do Foundry não está disponível.");
  const content = rows.map(([label, value]) =>
    '<p class="nexus-library-property-row"><strong>' + escapeLibraryHtml(label) + ':</strong> ' +
    escapeLibraryHtml(value || "—") + '</p>').join("");
  await DialogV2.input({
    window: { title },
    content,
    ok: { label: "Fechar" },
    rejectClose: false
  });
};

export function createLibraryApplicationClass({
  ApplicationV2,
  HandlebarsApplicationMixin,
  registry,
  getPreferences,
  savePreferences
} = {}) {
  if (typeof ApplicationV2 !== "function" || typeof HandlebarsApplicationMixin !== "function") {
    throw new TypeError("ApplicationV2 e HandlebarsApplicationMixin são obrigatórios.");
  }
  if (!registry || typeof registry.list !== "function") throw new TypeError("O catálogo universal é obrigatório.");
  if (typeof getPreferences !== "function" || typeof savePreferences !== "function") {
    throw new TypeError("Callbacks de preferências são obrigatórios.");
  }

  const BaseApplication = HandlebarsApplicationMixin(ApplicationV2);
  const applicationOptions = {
    id: "nexus-library",
    classes: ["nexus", "nexus-library-application"],
    position: { width: 900, height: 600 },
    window: {
      title: "",
      icon: "fa-solid fa-folder-open",
      frame: true,
      positioned: true,
      resizable: true,
      minimizable: true
    }
  };
  const defaultOptions = globalThis.foundry?.utils?.mergeObject
    ? globalThis.foundry.utils.mergeObject(ApplicationV2.DEFAULT_OPTIONS ?? {}, applicationOptions, { inplace: false })
    : { ...(ApplicationV2.DEFAULT_OPTIONS ?? {}), ...applicationOptions };

  return class NexusLibraryApplication extends BaseApplication {
    static DEFAULT_OPTIONS = defaultOptions;

    static PARTS = {
      main: { template: "systems/nexus/templates/library/library.hbs" }
    };

    constructor(options = {}) {
      super({ id: "nexus-library", ...options });
      this._registry = registry;
      this._getPreferences = getPreferences;
      this._savePreferences = savePreferences;
      this._state = {
        query: "",
        smartView: "all",
        folder: "",
        collectionId: "",
        tag: "all",
        origin: "all",
        kind: "all",
        type: "all",
        compendiumIds: [],
        viewMode: "grid",
        cardSize: "medium",
        sortMode: "name-asc"
      };
      this._workspaceWindowId = String(options.workspaceWindowId ?? "library-window");
      const nexus = globalThis.game?.nexus;
      const workspaceApi = nexus?.workspace;
      const libraryNamespace = nexus?.library;
      let runtime = libraryNamespace?.workspaceRuntime ?? null;
      if (!runtime && typeof workspaceApi?.createManager === "function") {
        runtime = {
          defaultState: JSON.parse(JSON.stringify(this._state)),
          workspace: workspaceApi.createManager({
            initialWindowId: "library-window",
            initialWindowTitle: "Biblioteca",
            createId: () => globalThis.foundry?.utils?.randomID?.(10) ?? "workspace-" + Date.now()
          }),
          histories: new Map(),
          adapters: new Map(),
          applications: new Map(),
          handledTabDrags: new Set(),
          sessionManager: null,
          restorePromise: null,
          coordinator: null
        };
        if (libraryNamespace) libraryNamespace.workspaceRuntime = runtime;
      }
      if (runtime?.workspace) {
        runtime.defaultState ??= JSON.parse(JSON.stringify(this._state));
        runtime.handledTabDrags ??= new Set();
        if (!runtime.workspace.getWindows().some(window => window.id === this._workspaceWindowId)) {
          runtime.workspace.createWindow({ id: this._workspaceWindowId, title: "Biblioteca" });
        }
        this._tabManager = createLibraryTabManager(this._state, {
          workspaceManager: runtime.workspace,
          windowId: this._workspaceWindowId,
          sharedHistories: runtime.histories,
          createId: () => globalThis.foundry?.utils?.randomID?.(8) ?? "library-tab-" + Date.now()
        });
        runtime.adapters.set(this._workspaceWindowId, this._tabManager);
        if (!runtime.sessionManager && typeof workspaceApi?.createSessionManager === "function") {
          try {
            runtime.sessionManager = workspaceApi.createSessionManager(this._tabManager, { workspaceId: "library" });
          } catch (error) {
            globalThis.ui?.notifications?.warn?.("A persistência da sessão da Biblioteca não está disponível: " + String(error?.message ?? error));
          }
        }
        if (!runtime.restorePromise) {
          runtime.restorePromise = Promise.resolve(runtime.sessionManager?.restore?.())
            .then(restored => Boolean(restored))
            .catch(error => {
              globalThis.ui?.notifications?.warn?.("Não foi possível restaurar a sessão da Biblioteca: " + String(error?.message ?? error));
              return false;
            });
        }
        if (!runtime.coordinator && typeof workspaceApi?.createWindowCoordinator === "function") {
          runtime.coordinator = workspaceApi.createWindowCoordinator({
            workspace: runtime.workspace,
            mainWindowId: "library-window",
            createApplication: async windowId => new NexusLibraryApplication({
              workspaceWindowId: windowId,
              id: "nexus-library-" + windowId
            }),
            ensureWindowTab: windowId => {
              let adapter = runtime.adapters.get(windowId);
              if (!adapter) {
                adapter = createLibraryTabManager(runtime.defaultState ?? {}, {
                  workspaceManager: runtime.workspace,
                  windowId,
                  sharedHistories: runtime.histories,
                  createId: () => globalThis.foundry?.utils?.randomID?.(8) ?? "library-tab-" + Date.now()
                });
                runtime.adapters.set(windowId, adapter);
              }
              if (!adapter.getTabs().length) adapter.create(runtime.defaultState ?? {}, "Biblioteca");
            },
            onWorkspaceChange: async () => runtime.sessionManager?.save?.()
          });
        }
        runtime.applications.set(this._workspaceWindowId, this);
        runtime.coordinator?.registerWindow(this._workspaceWindowId, this);
        this._workspaceRuntime = runtime;
        this._workspaceSessionManager = runtime.sessionManager;
        this._workspaceSessionRestorePromise = runtime.restorePromise;
      } else {
        this._tabManager = createLibraryTabManager(this._state, {
          createId: () => globalThis.foundry?.utils?.randomID?.(8) ?? "library-tab-" + Date.now()
        });
        this._workspaceRuntime = null;
        this._workspaceSessionManager = null;
        this._workspaceSessionRestorePromise = Promise.resolve(false);
      }
      this._state = this._tabManager.getActiveState();
      this._workspaceSaveTimer = 0;
      this._activeExplorerTabId = "";
      this._explorer = null;
      this._context = {};
      this._searchTimer = 0;
      this._libraryClipboard = null;
      this._closeLibraryContextMenu = null;
      this._libraryOperation = null;
      this._operationFooterController = null;
      this._librarySelectedFolderId = "";
    }

    _scheduleWorkspaceSessionSave() {
      if (!this._workspaceSessionManager) return;
      if (this._workspaceSaveTimer) clearTimeout(this._workspaceSaveTimer);
      this._workspaceSaveTimer = setTimeout(async () => {
        this._workspaceSaveTimer = 0;
        try { await this._workspaceSessionManager.save(); }
        catch (error) {
          globalThis.ui?.notifications?.warn?.("Não foi possível salvar a sessão da Biblioteca: " + String(error?.message ?? error));
        }
      }, 500);
    }

    setContext(context = {}) {
      this._context = context && typeof context === "object" ? context : {};
      return this;
    }

    async _prepareContext(options = {}) {
      const context = await super._prepareContext(options);
      return { ...context, libraryTitle: "Biblioteca NEXUS" };
    }

    async _onRender(context, options) {
      await this._workspaceSessionRestorePromise;
      if (this._workspaceRuntime) {
        this._state = this._tabManager.getActiveState();
        await this._workspaceRuntime.coordinator?.ensureWindowApplications?.();
      }
      await super._onRender(context, options);
      await this._mountExplorer();
      if (this._libraryOperation) this._renderLibraryOperation();
    }


    async openOperation(options = {}) {
      if (this._libraryOperation) this._finishLibraryOperation(null);
      const prefs = normalizeLibraryPreferences(this._getPreferences());
      const ids = new Set(prefs.folders.filter(folder => !folder.collection).map(folder => folder.id));
      const initial = ids.has(String(options.initialFolderId ?? "")) ? String(options.initialFolderId) : "";
      this._state.smartView = "all";
      this._state.collectionId = "";
      this._state.folder = initial;
      this._librarySelectedFolderId = "";
      this.bringToFront?.();
      return new Promise((resolve, reject) => {
        this._libraryOperation = {
          type: options.type === "save" ? "save" : "move",
          payload: options.payload,
          componentTypes: options.componentTypes ?? NEXUS_COMPONENTS,
          name: String(options.initialName ?? ""),
          selected: initial,
          resolve,
          reject
        };
        Promise.resolve(this.render({ force: true })).then(() => this._renderLibraryOperation()).catch(error => {
          this._libraryOperation = null;
          reject(error);
        });
      });
    }
    _finishLibraryOperation(value) {
      const op = this._libraryOperation;
      if (!op) return;
      this._libraryOperation = null;
      this._operationFooterController?.abort();
      const footer = this.element?.querySelector("[data-library-operation-footer]");
      if (footer) footer.hidden = true;
      this.element?.classList.remove("has-library-operation");
      op.resolve(value ?? null);
    }
    _renderLibraryOperation() {
      const op = this._libraryOperation;
      const footer = this.element?.querySelector("[data-library-operation-footer]");
      if (!footer) return;
      this._operationFooterController?.abort();
      this._operationFooterController = new AbortController();
      const signal = this._operationFooterController.signal;
      footer.hidden = !op;
      this.element?.classList.toggle("has-library-operation", Boolean(op));
      if (!op) return;
      const preferences = normalizeLibraryPreferences(this._getPreferences());
      const folders = preferences.folders.filter(folder => !folder.collection);
      const validIds = new Set(folders.map(folder => folder.id));
      if (!validIds.has(op.selected)) op.selected = this._state.folder || "";
      const path = op.selected ? "Biblioteca / " + getLibraryFolderPath(preferences, op.selected) : "Biblioteca";
      const save = op.type === "save";
      const items = Array.isArray(op.payload?.items) ? op.payload.items : [];
      const kinds = [...new Set(items.map(item => item?.kind === "group" ? "Grupo" : "Componente"))];
      const nameWrap = footer.querySelector("[data-op-name-wrap]");
      if (nameWrap) nameWrap.hidden = !save;
      const nameInput = footer.querySelector("[data-operation-name]");
      if (nameInput) nameInput.value = op.name || (items.length === 1 ? String(items[0]?.entry?.label ?? items[0]?.entry?.name ?? "") : "Seleção da ficha");
      const pathNode = footer.querySelector("[data-op-selected-path]");
      if (pathNode) { pathNode.textContent = path; pathNode.title = path; }
      const typeNode = footer.querySelector("[data-op-type]");
      if (typeNode) typeNode.textContent = save ? (kinds.join(" + ") || "Recurso") + " · " + items.length + " recurso(s)" : "Destino da operação";
      const confirm = footer.querySelector("[data-op-confirm]");
      if (confirm) confirm.textContent = save ? "Salvar" : "Mover";
      nameInput?.addEventListener("input", () => { op.name = nameInput.value; }, { signal });
      footer.querySelector("[data-op-cancel]")?.addEventListener("click", () => this._finishLibraryOperation(null), { signal });
      confirm?.addEventListener("click", async () => {
        if (!save) { this._finishLibraryOperation(op.selected || ""); return; }
        const name = String(nameInput?.value ?? "").trim();
        if (!name) { nameInput?.focus(); return; }
        try {
          const result = await saveSheetResourceToLibrary(op.payload, {
            user: globalThis.game?.user, componentTypes: op.componentTypes, folderId: op.selected || "", name,
            savePreferences: updater => this._savePreferences(updater)
          });
          globalThis.ui?.notifications?.info?.(result.saved + " recurso(s) salvo(s) na Biblioteca.");
          this._finishLibraryOperation(result);
        } catch (error) { globalThis.ui?.notifications?.warn?.("Não foi possível salvar: " + String(error?.message ?? error)); }
      }, { signal });
      (save ? nameInput : confirm)?.focus?.();
    }

    async _mountExplorer() {

      this._state = this._tabManager.getActiveState();
      this._explorer?.dispose?.();
      this._explorer = null;
      this._activeExplorerTabId = "";
      this._libraryUiController?.abort?.();
      const uiController = new AbortController();
      this._libraryUiController = uiController;
      const root = this.element;
      const container = root?.querySelector("[data-library-generic-items]");
      const detail = root?.querySelector("[data-library-generic-details]");
      if (!container || !detail) return;
      const listenOnRoot = (type, handler, options = {}) =>
        root.addEventListener(type, handler, { ...options, signal: uiController.signal });

      const savePreferences = updater => {
        if (typeof updater !== "function") throw new TypeError("A Biblioteca exige atualizações funcionais de preferências.");
        return this._savePreferences(current => normalizeLibraryPreferences(updater(normalizeLibraryPreferences(current))));
      };
      const preferences = normalizeLibraryPreferences(this._getPreferences());
      if (!preferences.baseFoldersInitialized || preferences.baseTaxonomyVersion < 5) {
        try { await savePreferences(current => ensureLibraryDefaultFolders(current)); }
        catch (error) { globalThis.ui?.notifications?.warn?.("Não foi possível inicializar a estrutura da Biblioteca: " + error.message); }
      }
      if (uiController.signal.aborted || this._libraryUiController !== uiController) return;
      this._state.viewMode = this._state.viewMode === "list" ? "list" : "grid";
      this._explorer = createLibraryCatalogExplorer({
        registry: this._registry,
        ...createLibraryThemeApplicationAdapter(),
        container,
        detail,
        getPreferences: () => normalizeLibraryPreferences(this._getPreferences()),
        savePreferences,
        canApplyResource: (resource, resolved) => this._context.canApplyResource?.(resource, resolved) === true,
        onApplyResource: this._context.applyResource,
        getUpdateInfo: this._context.getUpdateInfo,
        onUpdateInstances: this._context.updateInstances,
        canUpdateDefinition: this._context.canUpdateDefinition,
        onUpdateDefinition: this._context.updateDefinition,
        applyLabel: this._context.applyLabel ?? "Aplicar ao contexto",
        onSelectionChange: keys => {
          this._state.selectedResourceKeys = Array.isArray(keys) ? [...keys] : [];
          this._tabManager.setActiveState(this._state);
          this._scheduleWorkspaceSessionSave();
        },
        renderSpecializedEditor: (resource, resolved) => {
          if (resource?.providerId !== "nexus-library" || resource?.kind !== "logic") return null;
          const logic = globalThis.game?.nexus?.logic;
          if (typeof logic?.save !== "function") return null;
          return createLogicAssetEditor({
            asset: resolved,
            runtime: logic.runtime,
            onSave: asset => logic.save(asset)
          });
        },
        onOpenFolder: async folderId => {
          this._state.smartView = "all";
          this._state.collectionId = "";
          this._state.folder = String(folderId ?? "");
          this._librarySelectedFolderId = "";
          if (this._libraryOperation) this._libraryOperation.selected = this._state.folder;
          syncControlsFromState();
          root.querySelectorAll("[data-library-smart-view]").forEach(item =>
            item.classList.toggle("active", item.dataset.librarySmartView === "all"));
          refreshFolders();
          refreshCollections();
          await render();
          this._renderLibraryOperation();
        }
      });

      container.addEventListener("nexus-library-folder-selected", event => {
        this._librarySelectedFolderId = String(event.detail?.folderId ?? "");
        if (this._libraryOperation) this._libraryOperation.selected = this._librarySelectedFolderId;
        this._renderLibraryOperation();
        updateCommandbar();
      }, { signal: uiController.signal });
      container.addEventListener("nexus-library-folder-context", async event => {
        const folderId = String(event.detail?.folderId ?? "");
        const contextEvent = event.detail?.event;
        const folder = normalizeLibraryPreferences(this._getPreferences()).folders.find(item => item.id === folderId);
        if (!folder || !contextEvent) return;
        this._librarySelectedFolderId = folderId;
        updateCommandbar();
        this._closeLibraryContextMenu?.();
        this._closeLibraryContextMenu = showLibraryContextMenu(contextEvent, [
          { label: "Abrir pasta", action: async () => {
            this._state.smartView = "all"; this._state.collectionId = ""; this._state.folder = folderId;
            this._librarySelectedFolderId = "";
            if (this._libraryOperation) this._libraryOperation.selected = folderId;
            refreshFolders(); refreshCollections(); refreshShortcuts();
            await render(); this._renderLibraryOperation();
          }},
          { label: "Copiar caminho", action: () => copyLibraryText(getLibraryFolderPath(this._getPreferences(), folderId)) },
          { separator: true },
          { label: "Excluir pasta", danger: true, action: async () => {
            const accepted = await confirmLibraryAction("Excluir pasta", "<p>Excluir a pasta e suas subpastas padrão? Recursos pessoais serão preservados e movidos para o nível superior disponível.</p>");
            if (!accepted) return;
            let descendants = new Set([folderId]);
            await savePreferences(current => {
              const latest = normalizeLibraryPreferences(current);
              descendants = new Set([folderId]);
              let changed = true;
              while (changed) {
                changed = false;
                for (const item of latest.folders) if (item.parentId && descendants.has(item.parentId) && !descendants.has(item.id)) { descendants.add(item.id); changed = true; }
              }
              return removeLibraryFolder(latest, folderId, { allowDefault: true });
            });
            if (descendants.has(this._state.folder)) this._state.folder = "";
            this._tabManager.clearFolderReferences(descendants);
            this._librarySelectedFolderId = "";
            refreshFolders(); refreshCollections(); refreshShortcuts();
            await render(); updateCommandbar();
          }},
          { label: "Propriedades", action: () => showLibraryProperties("Propriedades da pasta", [
            ["Nome", folder.name], ["Caminho", getLibraryFolderPath(this._getPreferences(), folderId)],
            ["Pasta padrão", folder.isDefault ? "Sim" : "Não"],
            ["Subpastas", normalizeLibraryPreferences(this._getPreferences()).folders.filter(item => item.parentId === folderId).length]
          ])}
        ]);
      }, { signal: uiController.signal });

      const search = root.querySelector("[data-library-search]");
      const searchClear = root.querySelector("[data-library-clear-search]");
      const filterToggle = root.querySelector("[data-library-toggle-filters]");
      const filterPanel = root.querySelector("[data-library-filter-panel]");
      filterToggle?.addEventListener("click", () => {
        if (!filterPanel) return;
        filterPanel.hidden = !filterPanel.hidden;
        filterToggle.setAttribute("aria-expanded", String(!filterPanel.hidden));
        filterToggle.setAttribute("aria-label", filterPanel.hidden ? "Mostrar filtros" : "Ocultar filtros");
        filterToggle.title = filterPanel.hidden ? "Mostrar filtros" : "Ocultar filtros";
        filterToggle.classList.toggle("active", !filterPanel.hidden);
      });
      const tag = root.querySelector("[data-library-tag]");
      const origin = root.querySelector("[data-library-origin]");
      const kind = root.querySelector("[data-library-kind]");
      const type = root.querySelector("[data-library-type]");
      const compendiums = root.querySelector("[data-library-compendiums]");
      const viewControls = [...root.querySelectorAll("[data-library-collection-view-mode]")];
      const cardSize = root.querySelector("[data-library-card-size]");
      const sortControl = root.querySelector("[data-library-sort]");
      const listHeader = root.querySelector("[data-library-list-header]");
      const nameSortControl = root.querySelector("[data-library-sort-name]");
      const listColumnHandles = [...root.querySelectorAll("[data-library-column-resize]")];
      const closeListFilterPopovers = () => root.querySelectorAll("[data-library-list-filter-popover]").forEach(popover => {
        popover.hidden = true;
        root.querySelector('[data-library-open-list-filter="' + popover.dataset.libraryListFilterPopover + '"]')?.setAttribute("aria-expanded", "false");
      });
      root.querySelectorAll("[data-library-open-list-filter]").forEach(button => {
        button.addEventListener("click", event => {
          event.preventDefault();
          event.stopPropagation();
          const name = button.dataset.libraryOpenListFilter;
          const popover = root.querySelector('[data-library-list-filter-popover="' + name + '"]');
          const shouldOpen = Boolean(popover?.hidden);
          closeListFilterPopovers();
          if (popover && shouldOpen) {
            popover.hidden = false;
            button.setAttribute("aria-expanded", "true");
            popover.querySelector("input")?.focus();
          }
        });
      });
      listenOnRoot("click", event => {
        if (!event.target.closest(".nexus-library-list-filter")) closeListFilterPopovers();
      }, { signal: uiController.signal });
      listenOnRoot("keydown", event => {
        if (event.key === "Escape") closeListFilterPopovers();
      }, { signal: uiController.signal });
      const applyListColumnWidths = () => {
        const widths = this._libraryListColumnWidths;
        if (!widths || widths.length < 3) return;
        const template = widths.slice(0, 3).map(width => Math.round(width) + "px").join(" ");
        listHeader?.style.setProperty("--nexus-library-list-columns", template);
        container.style.setProperty("--nexus-library-list-columns", template);
      };
      if (this._libraryListColumnWidths) applyListColumnWidths();
      listColumnHandles.forEach((handle, index) => {
        handle.addEventListener("pointerdown", event => {
          if (event.button !== 0) return;
          event.preventDefault();
          if (!this._libraryListColumnWidths) {
            this._libraryListColumnWidths = [...(listHeader?.querySelectorAll("[data-library-list-column]") ?? [])]
              .slice(0, 3).map((column, columnIndex) => Math.max([180, 100, 110][columnIndex], column.getBoundingClientRect().width));
          }
          const widths = this._libraryListColumnWidths;
          const startX = event.clientX;
          const startWidth = widths[index];
          const minWidth = [180, 100, 100][index];
          const move = moveEvent => {
            widths[index] = Math.max(minWidth, startWidth + moveEvent.clientX - startX);
            applyListColumnWidths();
          };
          const finish = () => {
            handle.removeEventListener("pointermove", move);
            handle.removeEventListener("pointerup", finish);
            handle.removeEventListener("pointercancel", finish);
            handle.removeEventListener("lostpointercapture", finish);
          };
          handle.addEventListener("pointermove", move);
          handle.addEventListener("pointerup", finish);
          handle.addEventListener("pointercancel", finish);
          handle.addEventListener("lostpointercapture", finish);
          try { handle.setPointerCapture(event.pointerId); } catch {}
        });
        handle.addEventListener("keydown", event => {
          if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
          event.preventDefault();
          if (!this._libraryListColumnWidths) {
            this._libraryListColumnWidths = [...(listHeader?.querySelectorAll("[data-library-list-column]") ?? [])]
              .slice(0, 3).map((column, columnIndex) => Math.max([180, 100, 110][columnIndex], column.getBoundingClientRect().width));
          }
          const direction = event.key === "ArrowRight" ? 1 : -1;
          this._libraryListColumnWidths[index] = Math.max([180, 100, 100][index], this._libraryListColumnWidths[index] + direction * (event.shiftKey ? 24 : 8));
          applyListColumnWidths();
        });
      });
      if (search) search.value = this._state.query;
      const syncSearchClear = () => {
        const hasQuery = Boolean(search?.value?.trim());
        if (searchClear) searchClear.hidden = !hasQuery;
      };
      syncSearchClear();
      if (tag) tag.value = this._state.tag;
      if (origin) origin.value = this._state.origin;
      if (kind) kind.value = this._state.kind;
      if (type) type.value = this._state.type;
      if (compendiums) populateLibraryCompendiumSelect(compendiums, this._state.compendiumIds);
      if (cardSize) cardSize.value = this._state.cardSize;
      if (sortControl) sortControl.value = this._state.sortMode || "name-asc";
      viewControls.forEach(button => {
        const active = button.dataset.libraryCollectionViewMode === this._state.viewMode;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
      });

      const initialLibraryPreferences = normalizeLibraryPreferences(this._getPreferences());
      if (!Array.isArray(this._state.collapsedFolderIds)) this._state.collapsedFolderIds = [...initialLibraryPreferences.collapsedFolders];
      this._collapsedLibraryFolders = new Set(this._state.collapsedFolderIds);
      this._tabManager.setActiveState(this._state);
      const syncCollapsedFolderState = () => {
        this._state.collapsedFolderIds = [...this._collapsedLibraryFolders];
        this._tabManager.setActiveState(this._state);
      };
      const refreshFolders = () => {
        const nav = root.querySelector("[data-library-app-folders]");
        if (!nav) return;
        const preferences = normalizeLibraryPreferences(this._getPreferences());
        renderExplorerTree({
          container: nav,
          nodes: preferences.folders,
          collapsedIds: this._collapsedLibraryFolders,
          selectedId: this._state.folder,
          iconClasses: LIBRARY_FOLDER_ICON_CLASSES,
          documentRef: root.ownerDocument ?? document
        });
      };
      refreshFolders();
      const refreshCollections = () => {
        const nav = root.querySelector("[data-library-app-collections]");
        if (!nav) return;
        nav.replaceChildren();
        const collections = normalizeLibraryPreferences(this._getPreferences()).collections;
        const section = root.querySelector("[data-library-collections-section]");
        if (section) section.hidden = collections.length === 0;
        for (const collection of collections) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "nexus-library-custom-folder";
          button.dataset.libraryCollection = collection.id;
          button.textContent = collection.name;
          button.classList.toggle("active", this._state.collectionId === collection.id);
          nav.append(button);
        }
      };
      const refreshShortcuts = () => {
        const nav = root.querySelector("[data-library-app-shortcuts]");
        if (!nav) return;
        nav.replaceChildren();
        for (const shortcut of normalizeLibraryPreferences(this._getPreferences()).shortcuts) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "nexus-library-custom-folder nexus-library-shortcut";
          button.dataset.libraryShortcut = shortcut.id;
          button.innerHTML = '<i class="fa-solid fa-link" aria-hidden="true"></i><span></span>';
          button.querySelector("span").textContent = shortcut.name;
          button.classList.toggle("active", this._state.smartView === "shortcut" && this._state.collectionId === shortcut.id);
          nav.append(button);
        }
      };
      refreshShortcuts();

      // Documentos nativos arrastados do Foundry entram como atalhos UUID;
      // o documento original nunca é copiado nem alterado.
      listenOnRoot("dragover", event => {
        const types = Array.from(event.dataTransfer?.types ?? []);
        if (types.includes("application/x-nexus-library-resource") || types.includes("application/x-nexus-sheet-resource")) return;
        if (!types.some(type => type === "text/plain" || type === "application/json")) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
        root.classList.add("is-sheet-resource-drop-target");
      });
      listenOnRoot("drop", async event => {
        const types = Array.from(event.dataTransfer?.types ?? []);
        if (types.includes("application/x-nexus-library-resource") || types.includes("application/x-nexus-sheet-resource")) return;
        if (!types.some(type => ["application/x-foundry-document", "text/plain", "application/json"].includes(type))) return;
        let nativePayload = null;
        for (const mime of ["application/x-foundry-document", "application/json", "text/plain"]) {
          const raw = event.dataTransfer?.getData?.(mime);
          if (!raw || raw.length > 16384) continue;
          try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object" &&
              (typeof parsed.uuid === "string" || typeof parsed.documentUuid === "string" || typeof parsed.id === "string") &&
              (typeof parsed.type === "string" || typeof parsed.documentName === "string" || typeof parsed.documentType === "string")) {
              nativePayload = parsed;
              break;
            }
          } catch {}
          const rawUuid = raw.trim();
          const uuidParts = rawUuid.split(".");
          if (uuidParts.length === 2 && ["Actor", "Item", "Scene", "JournalEntry", "Macro", "Playlist", "RollTable", "Cards", "Folder"].includes(uuidParts[0]) && uuidParts[1]) {
            return { type: uuidParts[0], uuid: rawUuid, id: uuidParts[1] };
          }
        }
        if (!nativePayload) return;
        const nativeType = String(nativePayload.documentName ?? nativePayload.documentType ?? nativePayload.type ?? "");
        const nativeUuid = String(nativePayload.uuid ?? nativePayload.documentUuid ?? (nativePayload.id && nativeType ? nativeType + "." + nativePayload.id : ""));
        const supportedDocumentNames = new Set(["Actor", "Item", "Scene", "JournalEntry", "Macro", "Playlist", "RollTable", "Cards"]);
        if (!nativeUuid || !supportedDocumentNames.has(nativeType)) {
          event.preventDefault();
          event.stopPropagation();
          notify("warn", "Este tipo de documento não é compatível com a Biblioteca.");
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        root.classList.remove("is-sheet-resource-drop-target");
        try {
          const bridge = globalThis.game?.nexus?.documents;
          const document = await bridge?.resolve?.({ uuid: nativeUuid });
          if (!document || document.documentName !== nativeType) throw new Error("O documento Foundry não corresponde ao UUID recebido.");
          const metadata = bridge.reference(document);
          const reference = {
            providerId: "foundry-documents", id: metadata.uuid, uuid: metadata.uuid,
            documentName: metadata.documentName, documentType: metadata.documentType, pack: metadata.pack
          };
          const resourceKey = "foundry-documents:" + metadata.uuid;
          const target = event.target instanceof Element ? event.target : event.target?.parentElement;
          const folderRow = target?.closest?.("[data-library-folder-drop]");
          const folderId = folderRow?.dataset.libraryFolderDrop ?? this._state.folder ?? "";
          const preferences = normalizeLibraryPreferences(this._getPreferences());
          if (preferences.shortcuts.some(shortcut => shortcut.resourceKey === resourceKey && shortcut.folderId === folderId)) {
            notify("info", "Este documento já possui um atalho nesta pasta.");
            return;
          }
          await savePreferences(current => createLibraryShortcut(current, {
            name: metadata.name, resourceKey, reference, folderId
          }).preferences);
          this._state.smartView = "all";
          this._state.collectionId = "";
          this._state.folder = folderId;
          refreshFolders();
          refreshShortcuts();
          await render();
          updateCommandbar();
          notify("info", "Referência do documento adicionada à Biblioteca; o original foi preservado.");
        } catch (error) {
          notify("warn", "Não foi possível adicionar o documento à Biblioteca: " + String(error?.message ?? error));
        }
      });
      listenOnRoot("keydown", event => {
        if (!(event.key === "ContextMenu" || (event.shiftKey && event.key === "F10"))) return;
        const target = event.target instanceof Element ? event.target : event.target?.parentElement;
        if (!target || target.closest("input,textarea,select,[contenteditable=true]")) return;
        event.preventDefault();
        const rect = target.getBoundingClientRect();
        target.dispatchEvent(new MouseEvent("contextmenu", {
          bubbles: true,
          cancelable: true,
          clientX: rect.left + Math.min(rect.width / 2, 120),
          clientY: rect.top + Math.min(rect.height / 2, 120)
        }));
      });
      resourceContainer?.addEventListener("contextmenu", event => {
        const target = event.target instanceof Element ? event.target : event.target?.parentElement;
        if (target?.closest("[data-library-folder-entry]")) return;
        const card = target?.closest("[data-library-resource-key]");
        if (!card) {
          this._closeLibraryContextMenu?.();
          const currentFolder = normalizeLibraryPreferences(this._getPreferences()).folders.find(item => item.id === this._state.folder);
          this._closeLibraryContextMenu = showLibraryContextMenu(event, [
            { label: "Novo", children: [
              { label: "Pasta", action: async () => root.querySelector("[data-library-create-folder]")?.click() },
              { label: "Card", action: async () => root.querySelector("[data-library-new-action='component']")?.click() }
            ]},
            { label: "Colar", disabled: !this._libraryClipboard, action: () => pasteClipboardInto(this._state.folder || "") },
            { separator: true },
            { label: "Verificar integridade", action: checkLibraryIntegrity },
            { label: "Propriedades", action: () => showLibraryProperties("Propriedades da pasta", [
              ["Nome", currentFolder?.name ?? "Biblioteca"],
              ["Caminho", currentFolder ? getLibraryFolderPath(this._getPreferences(), currentFolder.id) : "Biblioteca (raiz)"],
              ["Tipo", currentFolder?.collection || "Pasta da Biblioteca"],
              ["Subpastas", currentFolder ? normalizeLibraryPreferences(this._getPreferences()).folders.filter(item => item.parentId === currentFolder.id).length : normalizeLibraryPreferences(this._getPreferences()).folders.filter(item => !item.parentId).length]
            ])}
          ]);
          return;
        }
        const clickedKey = card.dataset.libraryResourceKey;
        const selectedBeforeContextMenu = this._explorer?.getSelectedResourceEntries?.() ?? [];
        if (!selectedBeforeContextMenu.some(item => getLibraryCatalogResourceKey(item.resource) === clickedKey)) {
          this._explorer?.selectResourceKeys?.([clickedKey]);
          updateCommandbar();
        }
        const selectedCards = [...resourceContainer.querySelectorAll(".nexus-library-generic-item.is-selected")]
          .map(button => button.closest("[data-library-resource-key]"))
          .filter(Boolean);
        if (selectedCards.length > 1) {
          event.preventDefault();
          const selectedKeys = [...new Set(selectedCards.map(item => item.dataset.libraryResourceKey).filter(Boolean))];
          this._closeLibraryContextMenu?.();
          this._closeLibraryContextMenu = showLibraryContextMenu(event, [
          { label: "Abrir", action: () => {
            selectedCards[0]?.querySelector(".nexus-library-generic-item")?.click();
            detail.focus?.();
          }},
          { label: "Adicionar aos favoritos", action: async () => {
            const entries = this._explorer?.getSelectedResourceEntries?.() ?? [];
            const keys = entries.map(item => getLibraryCatalogResourceKey(item.resource));
            await savePreferences(current => {
              const favorites = [...(current.favorites ?? [])];
              const allFavorite = keys.length > 0 && keys.every(key => favorites.includes(key));
              return { ...current, favorites: allFavorite ? favorites.filter(key => !keys.includes(key)) :
                [...new Set([...keys, ...favorites])].slice(0, 500) };
            });
            await render();
          }},
          { label: "Copiar como caminho", disabled: true },
          { label: "Enviar para…", action: async () => {
            const destinationId = await this.openOperation({type:"move",initialFolderId:this._state.folder||""});
            if (destinationId === null) return;
            setClipboard("move");
            await pasteClipboardInto(destinationId);
            refreshFolders(); refreshShortcuts(); await render(); updateCommandbar();
          }},
          { separator: true },
          {
            label: "Recortar seleção",
            action: () => setClipboard("move")
          },
          {
            label: "Copiar seleção",
            action: () => setClipboard("copy")
          },
          {
            label: "Colar",
            disabled: !this._libraryClipboard,
            action: () => pasteClipboardInto(this._state.folder || "")
          },
          {
            label: "Criar atalho",
            disabled: true,
            action: () => {}
          },
          {
            label: "Renomear",
            disabled: true,
            action: () => {}
          },
          {
            label: "Excluir",
            danger: true,
            action: () => root.querySelector('[data-library-command="delete"]')?.click()
          },
          {
            label: "Propriedades",
            action: () => showLibraryProperties("Propriedades da seleção", [
              ["Itens selecionados", selectedKeys.length],
              ["Tipo", "Seleção múltipla"],
              ["Destino atual", getLibraryFolderPath(this._getPreferences(), this._state.folder)]
            ])
          },
          { separator: true },
          {
            label: "Compactar seleção (" + selectedKeys.length + " recursos)",
            action: async () => {
              const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
              if (typeof DialogV2?.input !== "function") return;
              const result = await DialogV2.input({
                window: { title: "Criar conjunto dos recursos selecionados" },
                content: '<label>Nome do conjunto<input type="text" name="name" maxlength="80" autocomplete="off"></label>',
                ok: { label: "Criar conjunto" },
                rejectClose: false
              });
              const name = String(result?.name ?? "").trim();
              if (!name) return;
              try {
                let createdCollection;
                await savePreferences(current => {
                  const created = createLibraryCollection(current, {
                    id: globalThis.foundry?.utils?.randomID?.(10),
                    name
                  });
                  created.collection.resources = selectedKeys.slice(0, 500);
                  createdCollection = created.collection;
                  return created.preferences;
                });
                this._state.smartView = "collection";
                this._state.collectionId = createdCollection.id;
                this._state.folder = "";
                refreshCollections(); refreshFolders(); refreshShortcuts();
                await render();
                notify("info", "Conjunto criado com " + createdCollection.resources.length + " recursos.");
              } catch (error) { notify("warn", error.message); }
            }
          }]);
          return;
        }
        const resourceKey = card.dataset.libraryResourceKey;
        const selectedEntries = this._explorer?.getSelectedResourceEntries?.() ?? [];
        const entry = selectedEntries[0] ?? null;
        const resource = entry?.resource ?? null;
        const resourceName = resource?.name ?? card.querySelector(".nexus-library-generic-item strong")?.textContent ?? "Recurso";
        const currentPreferences = normalizeLibraryPreferences(this._getPreferences());
        const resourcePath = getLibraryResourcePath(currentPreferences, resourceKey, resourceName);
        const canDelete = Boolean(entry?.shortcutId || resource);
        const toggleFavorites = async () => {
          await savePreferences(current => {
            const favorites = [...(current.favorites ?? [])];
            const keys = selectedEntries.map(item => getLibraryCatalogResourceKey(item.resource));
            const allFavorite = keys.every(key => favorites.includes(key));
            const nextFavorites = allFavorite ? favorites.filter(key => !keys.includes(key)) :
              [...new Set([...keys, ...favorites])].slice(0, 500);
            return { ...current, favorites: nextFavorites };
          });
          await render();
        };
        const sendSelectedTo = async () => {
          const destinationId = await this.openOperation({type:"move",initialFolderId:this._state.folder||""});
          if (destinationId === null) return;
          setClipboard("move");
          await pasteClipboardInto(destinationId);
          refreshFolders(); refreshShortcuts(); await render(); updateCommandbar();
        };
        const deleteSelected = async () => {
          const deleteButton = root.querySelector('[data-library-command="delete"]');
          if (deleteButton && !deleteButton.disabled) await deleteButton.click();
          else notify("warn", "Este recurso não pode ser removido da Biblioteca.");
        };
        this._closeLibraryContextMenu?.();
        this._closeLibraryContextMenu = showLibraryContextMenu(event, [
          { label: "Abrir", action: async () => {
            card.querySelector(".nexus-library-generic-item")?.click();
            detail.querySelector('[data-library-action="open"]')?.click();
            detail.focus?.();
          }},
          { label: "Adicionar aos favoritos", action: toggleFavorites },
          { label: "Copiar como caminho", disabled: selectedEntries.length !== 1, action: () => copyLibraryText(resourcePath) },
          { label: "Enviar para…", action: sendSelectedTo },
          { separator: true },
          { label: "Recortar", action: () => setClipboard("move") },
          { label: "Copiar", action: () => setClipboard("copy") },
          { label: "Colar", disabled: !this._libraryClipboard, action: () => pasteClipboardInto(this._state.folder || "") },
          { label: "Criar atalho", disabled: selectedEntries.length !== 1 || Boolean(entry?.shortcutId) || !resource?.reference, action: async () => {
            const result = await promptLibraryValue("Criar atalho", [{ name: "name", label: "Nome do atalho", value: resourceName, maxLength: 80 }]);
            const name = String(result?.name ?? "").trim();
            const targetReference = resource?.reference;
            if (!name || !targetReference) return;
            await savePreferences(current => createLibraryShortcut(current, { name, resourceKey, reference: targetReference, folderId: this._state.folder }).preferences);
            refreshShortcuts(); notify("info", "Atalho criado.");
          }},
          { label: "Renomear", disabled: !(selectedEntries.length === 1 && (Boolean(entry?.shortcutId) || (resource?.providerId === "nexus-library" && Boolean(resource?.reference?.collection && resource?.reference?.id)))), action: () => root.querySelector('[data-library-command="rename"]')?.click() },
          { label: "Excluir", danger: true, disabled: !canDelete, action: deleteSelected },
          { label: "Propriedades", action: () => showLibraryProperties("Propriedades do recurso", [
            ["Nome", resourceName],
            ["Tipo", resource?.type ?? resource?.kind ?? "Recurso"],
            ["Origem", resource?.origin ?? resource?.providerId ?? "Biblioteca"],
            ["Caminho", resourcePath],
            ["Referência", resource?.reference?.uuid ?? resource?.reference?.id ?? resourceKey],
            ["Atalho", entry?.shortcutId ? "Sim — o original será preservado" : "Não"]
          ])}
        ]);
      });

      resourceContainer?.addEventListener("click", event => {
        if (!event.target?.closest?.("[data-library-folder-select]")) this._librarySelectedFolderId = "";
        updateCommandbar();
      });
      folderNav?.addEventListener("click", () => queueMicrotask(updateCommandbar));

      const selectedResourceCard = () => {
        const selected = resourceContainer?.querySelector(".nexus-library-generic-item.is-selected");
        return selected?.closest("[data-library-resource-key]") ?? null;
      };
      const setClipboard = mode => {
        const selectedEntries = this._explorer?.getSelectedResourceEntries?.() ?? [];
        if (selectedEntries.length) {
          const resources = selectedEntries.map(({ resource, shortcutId }) => {
            const resourceKey = getLibraryCatalogResourceKey(resource);
            return {
              resourceKey,
              providerId: resource.providerId,
              reference: resource.reference ?? {},
              shortcutReference: getLibraryCatalogPreferenceReference(resourceKey),
              name: resource.name,
              resource,
              shortcutId
            };
          });
          this._libraryClipboard = { type: "resource", resources, mode };
        } else if (this._state.folder) {
          const folder = normalizeLibraryPreferences(this._getPreferences()).folders.find(item => item.id === this._state.folder);
          if (!folder || folder.isDefault) {
            notify("warn", "Pastas padrão não podem ser recortadas ou copiadas.");
            return;
          }
          this._libraryClipboard = { type: "folder", folderId: this._state.folder, mode };
        } else return;
        notify("info", mode === "copy" ? "Seleção copiada. Colar duplica recursos pessoais e cria atalhos para referências externas." : "Seleção recortada. Escolha o destino e use Colar.");
        updateCommandbar();
      };
      const pasteClipboard = async () => pasteClipboardInto(this._state.folder || "");
      listenOnRoot("keydown", event => {
        const target = event.target;
        const editing = target instanceof HTMLElement && (
          target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
        );
        if (editing || !(event.ctrlKey || event.metaKey)) return;
        const key = String(event.key ?? "").toLowerCase();
        if (key === "a") {
          event.preventDefault();
          this._explorer?.selectAllVisible?.();
          updateCommandbar();
        } else if (key === "c" || key === "x") {
          event.preventDefault();
          setClipboard(key === "c" ? "copy" : "move");
        } else if (key === "v") {
          event.preventDefault();
          void pasteClipboard().catch(error => notify("warn", error.message));
        } else if (key === "n" && event.shiftKey) {
          event.preventDefault();
          root.querySelector("[data-library-create-folder]")?.click();
        }
      });
      listenOnRoot("keydown", event => {
        if (event.target instanceof HTMLElement && (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))) return;
        if (event.key === "Delete") {
          const button = root.querySelector('[data-library-command="delete"]');
          if (button && !button.disabled) { event.preventDefault(); button.click(); }
        } else if (event.key === "F2") {
          const button = root.querySelector('[data-library-command="rename"]');
          if (button && !button.disabled) { event.preventDefault(); button.click(); }
        }
      });
      root.querySelector('[data-library-command="cut"]')?.addEventListener("click", () => setClipboard("move"));
      root.querySelector('[data-library-command="copy"]')?.addEventListener("click", () => setClipboard("copy"));
      root.querySelector('[data-library-command="paste"]')?.addEventListener("click", async () => {
        try { await pasteClipboard(); }
        catch (error) { notify("warn", error.message); }
      });
      root.querySelector('[data-library-command="rename"]')?.addEventListener("click", async () => {
        try {
          if (this._state.folder && !selectedResourceCard()) {
            const current = normalizeLibraryPreferences(this._getPreferences());
            const folder = current.folders.find(item => item.id === this._state.folder);
            if (!folder) return;
            const result = await promptLibraryValue("Renomear pasta", [{ name: "name", label: "Novo nome", value: folder.name, maxLength: 80 }]);
            const name = String(result?.name ?? "").trim();
            if (!name) return;
            await savePreferences(latest => renameLibraryFolder(latest, folder.id, name));
            refreshFolders(); refreshBreadcrumbsAfterRename();
            await render();
          } else {
            const selectedEntries = this._explorer?.getSelectedResourceEntries?.() ?? [];
            if (selectedEntries.length === 1 && selectedEntries[0].shortcutId) {
              const shortcutId = selectedEntries[0].shortcutId;
              const current = normalizeLibraryPreferences(this._getPreferences());
              const shortcut = current.shortcuts.find(item => item.id === shortcutId);
              if (!shortcut) return;
              const result = await promptLibraryValue("Renomear atalho", [{ name: "name", label: "Novo nome", value: shortcut.name, maxLength: 80 }]);
              const name = String(result?.name ?? "").trim();
              if (!name) return;
              await savePreferences(latest => renameLibraryShortcut(latest, shortcutId, name));
              refreshShortcuts();
              await render();
            } else {
              const action = detail.querySelector('[data-library-action="edit-metadata"]');
              if (!action) { notify("warn", "Este recurso não oferece edição de metadados."); return; }
              action.click();
            }
          }
        } catch (error) { notify("warn", error.message); }
      });
      root.querySelector('[data-library-command="delete"]')?.addEventListener("click", async () => {
        try {
          const selectedEntries = this._explorer?.getSelectedResourceEntries?.() ?? [];
          if (selectedEntries.length) {
            const shortcutEntries = selectedEntries.filter(entry => entry.shortcutId);
            const resourceEntries = selectedEntries.filter(entry => !entry.shortcutId && entry.resource);
            const deletable = resourceEntries.filter(entry => entry.resource?.providerId === "nexus-library"
              && entry.resource?.reference?.collection && entry.resource?.reference?.id
              && this._registry.getActions?.(entry.resource.reference, entry.resource)?.some(action => action.id === "delete"));
            const removableFromLibrary = resourceEntries.filter(entry => !deletable.includes(entry));
            if (!shortcutEntries.length && !deletable.length && !removableFromLibrary.length) {
              notify("warn", "Não foi possível identificar itens selecionados para remover.");
              return;
            }
            const accepted = await confirmLibraryAction(
              "Excluir ou remover itens selecionados",
              "<p>Excluir definitivamente " + deletable.length + " recurso(s) pessoal(is) e remover " + (shortcutEntries.length + removableFromLibrary.length) + " item(ns) da organização da Biblioteca?</p>" +
                "<p>Itens padrão, de módulos e do Foundry serão apenas ocultados da Biblioteca. Os arquivos e documentos originais não serão apagados e poderão ser restaurados em Verificar integridade.</p>"
            );
            if (!accepted) return;
            const deletedKeys = [];
            const hiddenKeys = removableFromLibrary.map(entry => getLibraryCatalogResourceKey(entry.resource));
            const failed = [];
            for (const entry of deletable) {
              try {
                await this._registry.executeAction("delete", entry.resource.reference, entry.resource);
                deletedKeys.push(getLibraryCatalogResourceKey(entry.resource));
              } catch (error) { failed.push(error.message); }
            }
            await savePreferences(current => {
              let next = deletedKeys.length ? removeLibraryResourceReferences(current, deletedKeys) : normalizeLibraryPreferences(current);
              for (const entry of shortcutEntries) next = removeLibraryShortcut(next, entry.shortcutId);
              next.hiddenResourceKeys = [...new Set([...(next.hiddenResourceKeys ?? []), ...hiddenKeys])].slice(0, 1000);
              return normalizeLibraryPreferences(next);
            });
            const completed = shortcutEntries.length + deletedKeys.length + hiddenKeys.length;
            notify(failed.length ? "warn" : "info", completed + " item(ns) removido(s) da Biblioteca." + (failed.length ? " Falhas: " + failed.join("; ") : ""));
            refreshShortcuts();
            await render();
            updateCommandbar();
          } else if ((this._librarySelectedFolderId || this._state.folder) && !selectedResourceCard()) {
            const folderId = this._librarySelectedFolderId || this._state.folder;
            const currentFolder = normalizeLibraryPreferences(this._getPreferences()).folders.find(item => item.id === folderId);
            const accepted = await confirmLibraryAction("Excluir pasta", "<p>A pasta e suas subpastas serão removidas da organização. Os recursos continuarão na Biblioteca.</p>" + (currentFolder?.isDefault ? "<p><strong>Atenção:</strong> esta é uma pasta padrão importante do NEXUS. Ela poderá ser restaurada em Verificar integridade.</p>" : ""));
            if (!accepted) return;
            let descendants = new Set([folderId]);
            await savePreferences(current => {
              const latest = normalizeLibraryPreferences(current);
              descendants = new Set([folderId]);
              let changed = true;
              while (changed) {
                changed = false;
                for (const item of latest.folders) {
                  if (item.parentId && descendants.has(item.parentId) && !descendants.has(item.id)) {
                    descendants.add(item.id); changed = true;
                  }
                }
              }
              return removeLibraryFolder(latest, folderId, { allowDefault: true });
            });
            if (descendants.has(this._state.folder)) this._state.folder = "";
            this._librarySelectedFolderId = "";
            this._tabManager.setActiveState(this._state);
            this._tabManager.clearFolderReferences(descendants);
            refreshFolders(); refreshBreadcrumbsAfterRename();
            await render();
          } else {
            const action = detail.querySelector('[data-library-action="delete"]');
            if (!action) { notify("warn", "Este recurso não oferece exclusão pela Biblioteca."); return; }
            action.click();
          }
        } catch (error) { notify("warn", error.message); }
      });

      root.querySelector("[data-library-app-collections]")?.addEventListener("click", async event => {
        const target = event.target instanceof Element ? event.target : event.target?.parentElement;
        const button = target?.closest("[data-library-collection]");
        if (!button) return;
        this._state.smartView = "collection";
        this._state.folder = "";
        this._state.collectionId = button.dataset.libraryCollection;
        root.querySelectorAll("[data-library-smart-view]").forEach(item => item.classList.remove("active"));
        refreshFolders();
        refreshCollections();
        await render();
      });
      root.querySelector("[data-library-create-collection]")?.addEventListener("click", async () => {
        const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
        if (typeof DialogV2?.input !== "function") return;
        const result = await DialogV2.input({
          window: { title: "Nova conjunto universal" },
          content: '<label>Nome do conjunto<input type="text" name="name" maxlength="80" autocomplete="off"></label>',
          ok: { label: "Criar conjunto" },
          rejectClose: false
        });
        const name = String(result?.name ?? "").trim();
        if (!name) return;
        try {
          let createdCollection;
          await savePreferences(current => {
            const created = createLibraryCollection(current, {
              id: globalThis.foundry?.utils?.randomID?.(10),
              name
            });
            createdCollection = created.collection;
            return created.preferences;
          });
          this._state.smartView = "collection";
          this._state.collectionId = createdCollection.id;
          this._state.folder = "";
          refreshCollections();
          refreshFolders();
          await render();
        } catch (error) { notify("warn", error.message); }
      });
      root.querySelector("[data-library-app-collections]")?.addEventListener("contextmenu", async event => {
        const target = event.target instanceof Element ? event.target : event.target?.parentElement;
        const button = target?.closest("[data-library-collection]");
        if (!button) return;
        event.preventDefault();
        const collectionId = button.dataset.libraryCollection;
        const current = normalizeLibraryPreferences(this._getPreferences());
        const collection = current.collections.find(item => item.id === collectionId);
        if (!collection) return;
        const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
        if (typeof DialogV2?.input !== "function") return;
        try {
          const result = await DialogV2.input({
            window: { title: "Gerenciar conjunto" },
            content: '<label>Nome do conjunto<input type="text" name="name" maxlength="80" autocomplete="off"></label>',
            ok: { label: "Renomear" },
            buttons: [{
              action: "delete-collection",
              label: "Excluir conjunto",
              class: "nexus-library-delete-folder",
              callback: () => ({ action: "delete-collection" })
            }],
            rejectClose: false
          });
          if (result?.action === "delete-collection") {
            const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
            const accepted = typeof DialogV2?.confirm === "function" && await DialogV2.confirm({
              window: { title: "Excluir conjunto" },
              content: "<p>Os recursos não serão apagados; apenas a conjunto será removida.</p>",
              yes: { label: "Excluir" },
              no: { label: "Cancelar" },
              rejectClose: false
            });
            if (!accepted) return;
            await savePreferences(current => removeLibraryCollection(current, collectionId));
            if (this._state.collectionId === collectionId) { this._state.collectionId = ""; this._state.smartView = "all"; }
            root.querySelectorAll("[data-library-smart-view]").forEach(item => item.classList.toggle("active", item.dataset.librarySmartView === this._state.smartView));
          } else {
            const name = String(result?.name ?? "").trim();
            if (!name) return;
            await savePreferences(current => renameLibraryCollection(current, collectionId, name));
          }
          refreshCollections();
          await render();
        } catch (error) { notify("warn", error.message); }
      });
      const createMenu = root.querySelector("[data-library-create-new-menu]");
      const createToggle = root.querySelector("[data-library-create-new-toggle]");
      createToggle?.addEventListener("click", event => {
        event.preventDefault();
        if (!createMenu) return;
        createMenu.hidden = !createMenu.hidden;
        createToggle.setAttribute("aria-expanded", String(!createMenu.hidden));
      });
      root.querySelectorAll("[data-library-new-action]:not([data-library-new-action='folder'])").forEach(button => {
        button.addEventListener("click", async event => {
          event.preventDefault();
          if (createMenu) createMenu.hidden = true;
          createToggle?.setAttribute("aria-expanded", "false");
          const action = button.dataset.libraryNewAction;
          try {
            if (action === "foundry-import" || action === "asset") {
              this._tabManager.setActiveState(this._state);
              const tabState = { ...this._state, query: "" };
              const next = this._tabManager.create(tabState, action === "foundry-import" ? "Importação" : "Novo asset");
              this._state = next.state;
              syncControlsFromState();
              refreshFolders(); refreshCollections(); refreshShortcuts();
              await render();
              this._tabManager.renameActive(action === "foundry-import" ? "Importação" : "Novo asset");
              renderTabs();
            }
            if (action === "foundry-import") {
              const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
              if (typeof DialogV2?.input !== "function") throw new Error("O diálogo de importação do Foundry não está disponível.");
              const sources = globalThis.game?.nexus?.library?.getFoundryImportSources?.() ?? [];
              if (!sources.length) throw new Error("Não foram encontradas pastas ou compêndios compatíveis e acessíveis.");
              const sourceOptions = sources.map(source =>
                '<option value="' + escapeLibraryHtml(source.sourceType + "::" + source.sourceId) + '">' +
                escapeLibraryHtml(source.label) + '</option>'
              ).join("");
              const selection = await DialogV2.input({
                window: { title: "Importar conteúdo para a Biblioteca" },
                content:
                  '<label class="nexus-library-dialog-field">Origem' +
                  '<select name="source">' + sourceOptions + '</select></label>',
                ok: { label: "Analisar importação" },
                rejectClose: false
              });
              if (!selection?.source) return;
              const [sourceType, ...sourceParts] = String(selection.source).split("::");
              const sourceId = sourceParts.join("::");
              const mode = "reference";
              const prepared = await globalThis.game.nexus.library.prepareTransfer({
                sourceId: "foundry-library-source",
                destinationId: "nexus-library-content",
                input: { sourceType, sourceId, mode }
              });
              const destinationPreview = prepared.destinationPreview ?? {};
              const previewItems = Array.isArray(destinationPreview.items) ? destinationPreview.items : [];
              const visibleItems = previewItems.slice(0, 80).map(item =>
                '<li><strong>' + escapeLibraryHtml(item.name) + '</strong><span> — ' +
                escapeLibraryHtml(item.destinationLabel) + '</span></li>'
              ).join("");
              const remaining = Math.max(0, previewItems.length - 80);
              const previewContent =
                '<p><strong>' + Number(prepared.compatible ?? 0) + '</strong> documento(s) compatível(is) encontrados.</p>' +
                '<p>Serão criados vínculos com os documentos originais. Nenhum documento será duplicado, movido ou alterado.</p>' +
                '<p><strong>Organização híbrida:</strong> os documentos serão classificados por tipo e suas subpastas de origem serão preservadas quando aplicável.</p>' +
                '<ul class="nexus-library-import-preview-list">' + visibleItems + '</ul>' +
                (remaining ? '<p>Mais ' + remaining + ' documento(s) serão incluídos na operação.</p>' : '') +
                (prepared.unsupported?.length ? '<p>' + prepared.unsupported.length + ' item(ns) incompatíveis serão ignorados.</p>' : '');
              const accepted = await confirmLibraryAction("Prévia da importação", previewContent);
              if (!accepted) {
                globalThis.game.nexus.library.discardTransfer(prepared.planId);
                return;
              }
              const committed = await globalThis.game.nexus.library.commitTransfer(prepared.planId);
              refreshFolders();
              refreshShortcuts();
              await render();
              notify(committed.failed ? "warn" : "info", committed.message ?? "Importação concluída.");
              if (Array.isArray(committed.failures) && committed.failures.length) {
                const details = committed.failures.slice(0, 5).map(item => item.name + ": " + item.message).join(" · ");
                notify("warn", details);
              }
              return;
            }
            if (action === "composition") {
              const selectedEntries = this._explorer?.getSelectedResourceEntries?.() ?? [];
              const safeEntries = selectedEntries.filter(({ resource }) =>
                resource?.reference?.documentName !== "Item" && resource?.documentName !== "Item"
              );
              if (!safeEntries.length) throw new Error("Selecione recursos compatíveis na Biblioteca antes de criar uma composição.");
              const result = await promptLibraryValue("Nova composição", [
                { name: "name", label: "Nome da composição", maxLength: 120 }
              ]);
              const name = String(result?.name ?? "").trim();
              if (!name) return;
              const entries = safeEntries.map(({ resource }, index) => {
                const reference = resource.reference && typeof resource.reference === "object" ? resource.reference : {};
                const providerId = String(reference.providerId ?? resource.providerId ?? "").trim();
                const referenceId = String(reference.id ?? reference.uuid ?? reference.key ?? resource.id ?? "").trim();
                if (!providerId || !referenceId) return null;
                const isNestedComposition = reference.collection === "compositions";
                return {
                  id: globalThis.foundry?.utils?.randomID?.(8) ?? "entry-" + (index + 1),
                  kind: isNestedComposition ? "composition" : "resource",
                  ...(isNestedComposition ? { compositionId: referenceId } : {}),
                  name: String(resource.name ?? "Recurso").slice(0, 160),
                  mode: "reference",
                  reference: { ...reference, providerId, id: referenceId },
                  folderPath: []
                };
              }).filter(Boolean);
              if (!entries.length) throw new Error("Não foi possível obter referências válidas dos recursos selecionados.");
              const id = globalThis.foundry?.utils?.randomID?.(10) ?? "composition-" + Date.now();
              const composition = createLibraryComposition({ id, name, entries });
              await updateNexusLibraryCollection(globalThis.game?.user, "compositions", current => [...current, composition].slice(-250));
              if (this._state.folder) {
                await savePreferences(current => assignLibraryEntryFolder(current, "compositions", id, this._state.folder));
              }
              refreshFolders();
              await render();
              notify("info", "Composição criada com " + entries.length + " recurso(s).");
              return;
            }
            if (action === "asset") {
              const input = document.createElement("input");
              input.type = "file";
              input.accept = "image/png,image/jpeg,image/webp,image/gif,audio/*,video/*";
              input.hidden = true;
              root.append(input);
              input.addEventListener("change", async () => {
                const file = input.files?.[0];
                input.remove();
                if (!file) return;
                if (file.size > 100 * 1024 * 1024) { notify("warn", "O arquivo excede o limite de 100 MB."); return; }
                const FilePicker = globalThis.FilePicker;
                if (typeof FilePicker?.upload !== "function") { notify("warn", "O upload nativo do Foundry não está disponível."); return; }
                try {
                  const uploaded = await FilePicker.upload("data", "nexus/library", file, {});
                  const path = String(uploaded?.path ?? uploaded ?? "");
                  if (!path || /^(?:javascript|data):/i.test(path)) throw new Error("O Foundry não retornou um caminho de asset válido.");
                  const id = globalThis.foundry?.utils?.randomID?.(10) ?? "media-" + Date.now();
                  const entry = {
                    id, name: file.name.replace(/\.[^.]+$/, "") || file.name, description: "", tags: ["asset"],
                    path, mimeType: file.type || "", thumbnail: file.type.startsWith("image/") ? path : ""
                  };
                  await updateNexusLibraryCollection(globalThis.game?.user, "media", entries => [...entries, entry]);
                  if (this._state.folder) {
                    await savePreferences(current => assignLibraryEntryFolder(current, "media", id, this._state.folder));
                  }
                  refreshFolders(); await render();
                  notify("info", "Asset importado para a Biblioteca.");
                } catch (error) { notify("warn", "Não foi possível importar o asset: " + error.message); }
              }, { once: true });
              input.click();
              return;
            }
            if (action === "shortcut") {
              const result = await promptLibraryValue("Criar atalho", [
                { name: "name", label: "Nome", maxLength: 80 },
                { name: "reference", label: "UUID do Foundry ou chave de recurso", maxLength: 160 }
              ]);
              const name = String(result?.name ?? "").trim();
              const rawReference = String(result?.reference ?? "").trim();
              if (!name || !rawReference) return;
              let resourceKey = rawReference;
              let reference = getLibraryCatalogPreferenceReference(rawReference);
              if (/^(Actor|Item|Scene|JournalEntry|Macro|Playlist|RollTable|Cards|Compendium)\./.test(rawReference)) {
                resourceKey = "foundry-documents:" + rawReference;
                reference = { providerId: "foundry-documents", id: rawReference };
              }
              if (!reference) throw new Error("A referência deve ser um UUID do Foundry ou uma chave de recurso válida.");
              await savePreferences(current => createLibraryShortcut(current, {
                name, resourceKey, reference, folderId: this._state.folder
              }).preferences);
              refreshShortcuts(); notify("info", "Atalho criado na Biblioteca.");
              return;
            }
            if (action === "layout" || action === "component") {
              const result = await promptLibraryValue(action === "layout" ? "Novo layout" : "Novo componente", [
                { name: "name", label: "Nome", maxLength: 80 }
              ]);
              const name = String(result?.name ?? "").trim();
              if (!name) return;
              const collection = action === "layout" ? "layouts" : "components";
              const id = globalThis.foundry?.utils?.randomID?.(10) ?? collection + "-" + Date.now();
              const entry = action === "layout"
                ? { id, name, description: "", tags: ["layout"], width: 800, height: 800, components: [], groups: [] }
                : { id, name, description: "", tags: ["component"], type: "text", settings: { label: name, text: "", w: 160, h: 48 } };
              await updateNexusLibraryCollection(globalThis.game?.user, collection, entries => [...entries, entry]);
              if (this._state.folder) await savePreferences(current => assignLibraryEntryFolder(current, collection, id, this._state.folder));
              refreshFolders(); await render();
              notify("info", action === "layout" ? "Layout criado." : "Componente criado.");
            }
          } catch (error) { notify("warn", error.message); }
        });
      });

      root.querySelector("[data-library-create-folder]")?.addEventListener("click", async () => {
        if (createMenu) createMenu.hidden = true;
        createToggle?.setAttribute("aria-expanded", "false");
        const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
        if (typeof DialogV2?.input !== "function") return;
        const result = await DialogV2.input({
          window: { title: "Nova pasta da Biblioteca" },
          content: '<label>Nome da pasta<input type="text" name="name" maxlength="80" autocomplete="off"></label>',
          ok: { label: "Criar pasta" },
          rejectClose: false
        });
        const name = String(result?.name ?? "").trim();
        if (!name) return;
        try {
          const parentId = this._state.folder || "";
          let createdFolder;
          await savePreferences(current => {
            const latest = normalizeLibraryPreferences(current);
            const parent = parentId ? latest.folders.find(folder => folder.id === parentId) : null;
            const created = createLibraryFolder(latest, {
              id: globalThis.foundry?.utils?.randomID?.(10),
              name,
              collection: parent?.collection ?? "",
              parentId
            });
            createdFolder = created.folder;
            return created.preferences;
          });
          if (parentId) this._collapsedLibraryFolders.delete(parentId);
          syncCollapsedFolderState();
          this._state.folder = createdFolder.id;
          this._state.collectionId = "";
          this._state.smartView = "all";
          refreshFolders();
          await render();
        } catch (error) {
          globalThis.ui?.notifications?.warn?.(error.message);
        }
      });

      void render();
    }

    async close(options = {}) {
      if (this._workspaceSaveTimer) clearTimeout(this._workspaceSaveTimer);
      this._workspaceSaveTimer = 0;
      this._tabManager.setActiveState(this._state);
      try { await this._workspaceSessionManager?.save?.(); }
      catch (error) {
        globalThis.ui?.notifications?.warn?.("Não foi possível salvar a sessão da Biblioteca: " + String(error?.message ?? error));
      }
      this._finishLibraryOperation(null);
      this._closeLibraryContextMenu?.();
      this._closeLibraryContextMenu = null;
      this._breadcrumbResizeObserver?.disconnect?.();
      this._breadcrumbResizeObserver = null;
      this._breadcrumbObserved = false;
      this._breadcrumbFit = null;
      this._explorer?.dispose?.();
      this._explorer = null;
      this._libraryUiController?.abort?.();
      this._libraryUiController = null;
      if (this._searchTimer) clearTimeout(this._searchTimer);
      this._searchTimer = 0;
      const closed = await super.close(options);
      this._workspaceRuntime?.applications.delete(this._workspaceWindowId);
      return closed;
    }
  };
}
