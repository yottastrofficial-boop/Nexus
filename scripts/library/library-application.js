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
  folder: "fa-regular fa-folder", actors: "fa-solid fa-user-group", dragon: "fa-solid fa-dragon",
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

const normalizeLibraryViewState = (raw = {}, fallback = {}) => {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  return {
    query: String(source.query ?? fallback.query ?? ""),
    smartView: String(source.smartView ?? fallback.smartView ?? "all"),
    folder: String(source.folder ?? fallback.folder ?? ""),
    collectionId: String(source.collectionId ?? fallback.collectionId ?? ""),
    tag: String(source.tag ?? fallback.tag ?? "all"),
    origin: String(source.origin ?? fallback.origin ?? "all"),
    kind: String(source.kind ?? fallback.kind ?? "all"),
    type: String(source.type ?? fallback.type ?? "all"),
    compendiumIds: Array.isArray(source.compendiumIds) ? source.compendiumIds.filter(value => typeof value === "string") : [],
    viewMode: source.viewMode === "list" || (!Object.hasOwn(source, "viewMode") && fallback.viewMode === "list") ? "list" : "grid",
    cardSize: ["small", "medium", "large"].includes(source.cardSize) ? source.cardSize : "medium",
    sortMode: String(source.sortMode ?? fallback.sortMode ?? "name-asc"),
    collapsedFolderIds: Array.isArray(source.collapsedFolderIds) ? source.collapsedFolderIds.filter(value => typeof value === "string") : undefined,
    selectedResourceKeys: Array.isArray(source.selectedResourceKeys) ? source.selectedResourceKeys.filter(value => typeof value === "string") : []
  };
};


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
    position: { width: 400, height: 600 },
    window: {
      title: "",
      icon: "fa-solid fa-folder-open",
      frame: true,
      positioned: true,
      resizable: false,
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
        runtime.adapters ??= new Map();
        runtime.applications ??= new Map();
        runtime.histories ??= new Map();
        runtime.defaultState ??= JSON.parse(JSON.stringify(this._state));
        runtime.handledTabDrags ??= new Set();
        if (!runtime.workspace.getWindows().some(window => window.id === this._workspaceWindowId)) {
          runtime.workspace.createWindow({ id: this._workspaceWindowId, title: "Biblioteca" });
        }
        this._tabManager = runtime.adapters.get(this._workspaceWindowId) ?? createLibraryTabManager(this._state, {
          workspaceManager: runtime.workspace,
          windowId: this._workspaceWindowId,
          sharedHistories: runtime.histories,
          createId: () => globalThis.foundry?.utils?.randomID?.(8) ?? "library-tab-" + Date.now()
        });
        if (!runtime.adapters.has(this._workspaceWindowId)) {
          runtime.adapters.set(this._workspaceWindowId, this._tabManager);
        }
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
        const registeredApplication = runtime.applications.get(this._workspaceWindowId);
        if (registeredApplication && registeredApplication !== this) {
          throw new Error("Já existe uma aplicação ativa da Biblioteca para esta janela.");
        }
        runtime.coordinator?.registerWindow(this._workspaceWindowId, this);
        runtime.applications.set(this._workspaceWindowId, this);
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
      this._tabManager.ensureInitialTab?.(this._state);
      this._state = normalizeLibraryViewState(this._tabManager.getActiveState(), this._state);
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
      this._tabManager.ensureInitialTab?.(this._state);
      if (this._workspaceRuntime) {
        this._state = normalizeLibraryViewState(this._tabManager.getActiveState(), this._state);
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

      this._state = normalizeLibraryViewState(this._tabManager.getActiveState(), this._state);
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
          button.innerHTML = '<i class="fa-solid fa-link" aria-hidden="true"></i><span></span><small></small>';
          button.querySelector("span").textContent = shortcut.name;
          const modeLabels = { base: "BASE", shared: "COMPARTILHADO", reference: "REFERÊNCIA", copy: "BASE" };
          const mode = shortcut.reference?.resourceMode ?? "reference";
          button.querySelector("small").textContent = modeLabels[mode] ?? "REFERÊNCIA";
          button.title = shortcut.name + " · " + (modeLabels[mode] ?? "REFERÊNCIA");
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
        if (!types.some(type => type === "text/plain" || type === "application/json")) return;
        let nativePayload = null;
        for (const mime of ["text/plain", "application/json"]) {
          const raw = event.dataTransfer?.getData?.(mime);
          if (!raw || raw.length > 16384) continue;
          try {
            const parsed = JSON.parse(raw);
            if (typeof parsed?.uuid === "string" && typeof parsed?.type === "string") { nativePayload = parsed; break; }
          } catch {}
        }
        if (!nativePayload) return;
        const supportedDocumentNames = new Set(["Actor", "Item", "Scene", "JournalEntry", "Macro", "Playlist", "RollTable", "Cards"]);
        if (!supportedDocumentNames.has(nativePayload.type)) {
          event.preventDefault();
          globalThis.ui?.notifications?.warn?.("Este tipo de documento não é compatível com a Biblioteca.");
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        root.classList.remove("is-sheet-resource-drop-target");
        try {
          const document = await globalThis.game?.nexus?.documents?.resolve?.({ uuid: nativePayload.uuid });
          if (!document || document.documentName !== nativePayload.type) throw new Error("O documento Foundry não corresponde ao UUID recebido.");
          const metadata = globalThis.game.nexus.documents.reference(document);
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
            globalThis.ui?.notifications?.info?.("Este documento já possui um atalho nesta pasta.");
            return;
          }
          await savePreferences(current => createLibraryShortcut(current, {
            name: metadata.name, resourceKey, reference, folderId
          }).preferences);
          refreshFolders();
          refreshShortcuts();
          await render();
          updateCommandbar();
          globalThis.ui?.notifications?.info?.("Referência do documento adicionada à Biblioteca; o original foi preservado.");
        } catch (error) {
          globalThis.ui?.notifications?.warn?.("Não foi possível adicionar o documento à Biblioteca: " + String(error?.message ?? error));
        }
      });

      // Recebe snapshots de cards/grupos arrastados da ficha. O payload é
      // validado como pacote NEXUS antes de qualquer gravação.
      listenOnRoot("dragover", event => {
        const types = Array.from(event.dataTransfer?.types ?? []);
        if (!types.includes("application/x-nexus-sheet-resource")) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
        root.classList.add("is-sheet-resource-drop-target");
      });
      listenOnRoot("dragleave", event => {
        if (!root.contains(event.relatedTarget)) root.classList.remove("is-sheet-resource-drop-target");
      });
      listenOnRoot("drop", async event => {
        const types = Array.from(event.dataTransfer?.types ?? []);
        if (!types.includes("application/x-nexus-sheet-resource")) return;
        const raw = event.dataTransfer.getData("application/x-nexus-sheet-resource");
        if (!raw) return;
        event.preventDefault();
        event.stopPropagation();
        root.classList.remove("is-sheet-resource-drop-target");
        try {
          if (raw.length > 1048576) throw new Error("O arrasto excede o limite de 1 MB.");
          const payload = JSON.parse(raw);
          if (payload?.format !== "NEXUS-SHEET-RESOURCE" || payload.version !== 1 ||
              !Array.isArray(payload.items) || payload.items.length < 1 || payload.items.length > 50) {
            throw new Error("O formato de transferência da ficha não é compatível.");
          }
          const target = event.target instanceof Element ? event.target : event.target?.parentElement;
          const folderRow = target?.closest?.("[data-library-folder-drop]");
          const targetFolderId = folderRow?.dataset.libraryFolderDrop ?? this._state.folder ?? "";
          const saved = await this.openOperation({type:"save",payload,componentTypes:NEXUS_COMPONENTS,initialFolderId:targetFolderId,initialName:payload.items.length===1?String(payload.items[0]?.name??"Recurso"):"Seleção da ficha"});
          if (!saved) return;
          const savedCount = saved.saved;
          refreshFolders();
          refreshCollections();
          await render();
          updateCommandbar();
          globalThis.ui?.notifications?.info?.(savedCount + " card(s)/grupo(s) salvo(s) na Biblioteca.");
        } catch (error) {
          globalThis.ui?.notifications?.warn?.("Não foi possível salvar o arrasto na Biblioteca: " + error.message);
        }
      });

      const appRoot = root.closest(".nexus-library-application") ?? root;
      const nativeHeader = this.window?.header ?? appRoot.querySelector(".window-header");
      const tabStrip = root.querySelector("[data-library-tabs]");
      const ownerDocument = root.ownerDocument ?? globalThis.document;
      const isOutsideLibraryWindow = event => {
        const bounds = appRoot.getBoundingClientRect?.();
        return Boolean(bounds && (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom));
      };
      // Accept a deliberate tear-off drop on the document background. A cancelled
      // drag (Escape/pointer cancellation) does not produce this drop event.
      ownerDocument?.addEventListener("dragover", event => {
        if (!Array.from(event.dataTransfer?.types ?? []).includes("application/x-nexus-library-tab")) return;
        if (!isOutsideLibraryWindow(event) || event.target?.closest?.(".nexus-library-application")) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
      }, { signal: uiController.signal });
      ownerDocument?.addEventListener("drop", event => {
        const sourceId = event.dataTransfer?.getData("application/x-nexus-library-tab");
        const runtime = this._workspaceRuntime;
        const sourceTab = sourceId ? runtime?.workspace?.getTab(sourceId) : null;
        if (!sourceTab || sourceTab.windowId !== this._workspaceWindowId ||
            !isOutsideLibraryWindow(event) || event.target?.closest?.(".nexus-library-application")) return;
        event.preventDefault();
        event.stopPropagation();
        runtime.handledTabDrags?.add(sourceId);
        void runtime.coordinator?.detachTab(sourceId, { title: sourceTab.title, detach: false }).catch(error =>
          globalThis.ui?.notifications?.warn?.("Não foi possível abrir a guia em uma nova janela do Foundry: " + String(error?.message ?? error))
        );
      }, { signal: uiController.signal });
      if (nativeHeader && tabStrip && !nativeHeader.contains(tabStrip)) {
        nativeHeader.classList.add("nexus-library-native-header");
        tabStrip.classList.add("nexus-library-native-tabs");
        nativeHeader.prepend(tabStrip);
      }
      appRoot.classList.add("nexus-library-native-window");
      this._libraryPanelSizes ??= { navigation: 200, inspector: 200 };
      const applyLibraryPanelSizes = () => {
        appRoot.style.setProperty("--nexus-library-navigation-width", this._libraryPanelSizes.navigation + "px");
        appRoot.style.setProperty("--nexus-library-inspector-width", this._libraryPanelSizes.inspector + "px");
      };
      applyLibraryPanelSizes();
      root.querySelectorAll("[data-library-resize]").forEach(handle => {
        const type = handle.dataset.libraryResize;
        const isNavigation = type === "sidebar";
        const min = isNavigation ? 150 : 210;
        const max = isNavigation ? 360 : 460;
        handle.setAttribute("aria-valuemin", String(min));
        handle.setAttribute("aria-valuemax", String(max));
        handle.setAttribute("aria-valuenow", String(isNavigation ? this._libraryPanelSizes.navigation : this._libraryPanelSizes.inspector));
        const update = value => {
          const clamped = Math.max(min, Math.min(max, Math.round(value)));
          this._libraryPanelSizes[type === "sidebar" ? "navigation" : "inspector"] = clamped;
          handle.setAttribute("aria-valuenow", String(clamped));
          applyLibraryPanelSizes();
        };
        handle.addEventListener("pointerdown", event => {
          if (event.button !== 0) return;
          event.preventDefault();
          const startX = event.clientX;
          const startWidth = isNavigation ? this._libraryPanelSizes.navigation : this._libraryPanelSizes.inspector;
          handle.classList.add("is-resizing");
          const move = moveEvent => update(startWidth + (isNavigation ? 1 : -1) * (moveEvent.clientX - startX));
          const finish = () => {
            handle.classList.remove("is-resizing");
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
          const direction = (event.key === "ArrowRight" ? 1 : -1) * (isNavigation ? 1 : -1);
          update((isNavigation ? this._libraryPanelSizes.navigation : this._libraryPanelSizes.inspector) + direction * (event.shiftKey ? 25 : 10));
        });
      });
      const breadcrumbs = root.querySelector("[data-library-breadcrumbs]");
      const currentLocation = () => ({
        smartView: this._state.smartView,
        folder: this._state.folder,
        collectionId: this._state.collectionId
      });
      const getTabTitle = state => {
        const prefs = normalizeLibraryPreferences(this._getPreferences());
        if (state.folder) return prefs.folders.find(folder => folder.id === state.folder)?.name ?? "Pasta";
        if (state.smartView === "favorites") return "Favoritos";
        if (state.smartView === "recent") return "Recentes";
        if (state.smartView === "collection") return prefs.collections.find(item => item.id === state.collectionId)?.name ?? "Conjunto";
        if (state.smartView === "shortcut") return prefs.shortcuts.find(item => item.id === state.collectionId)?.name ?? "Atalho";
        return "Biblioteca";
      };
      const updateTabTitle = () => this._tabManager.renameActive(getTabTitle(this._state));
      const refreshBreadcrumbsAfterRename = () => renderBreadcrumbs();
      const renderBreadcrumbs = () => {
        if (!breadcrumbs) return;
        breadcrumbs.replaceChildren();
        const addCrumb = (label, location, isLast = false, title = label) => {
          if (breadcrumbs.childElementCount) {
            const separator = document.createElement("span");
            separator.className = "nexus-library-breadcrumb-separator";
            separator.textContent = "/";
            separator.setAttribute("aria-hidden", "true");
            breadcrumbs.append(separator);
          }
          const button = document.createElement("button");
          button.type = "button";
          button.className = "nexus-library-breadcrumb";
          const textNode = document.createElement("span");
          textNode.textContent = label;
          button.append(textNode);
          button.dataset.libraryBreadcrumbType = location.folder ? "folder" : location.smartView || "library";
          button.title = title;
          button.disabled = isLast;
          button.addEventListener("click", async () => {
            this._state.smartView = location.smartView;
            this._state.folder = location.folder;
            this._state.collectionId = location.collectionId;
            if (this._libraryOperation) this._libraryOperation.selected = location.folder;
            refreshFolders(); refreshCollections(); refreshShortcuts();
            await render();
            this._renderLibraryOperation();
          });
          breadcrumbs.append(button);
        };
        const rootLocation = { smartView: "all", folder: "", collectionId: "" };
        const prefs = normalizeLibraryPreferences(this._getPreferences());
        const chain = [];
        let folder = prefs.folders.find(item => item.id === this._state.folder);
        const seen = new Set();
        while (folder && !seen.has(folder.id) && chain.length < 64) {
          seen.add(folder.id);
          chain.unshift(folder);
          folder = folder.parentId ? prefs.folders.find(item => item.id === folder.parentId) : null;
        }
        const fullPath = ["Biblioteca", ...chain.map(item => item.name)].join(" / ");
        addCrumb("Biblioteca", rootLocation, !this._state.folder && this._state.smartView === "all", fullPath);
        if (this._state.smartView !== "all") {
          addCrumb(getTabTitle({ ...this._state, folder: "" }), { smartView: this._state.smartView, folder: "", collectionId: this._state.collectionId }, !this._state.folder, fullPath);
        }
        chain.forEach((item, index) =>
          addCrumb(item.name, { smartView: "all", folder: item.id, collectionId: "" }, index === chain.length - 1, fullPath)
        );
      };
      tabStrip?.addEventListener("dragover", event => {
        const types = Array.from(event.dataTransfer?.types ?? []);
        if (!types.includes("application/x-nexus-library-tab")) return;
        event.preventDefault();
      });
      tabStrip?.addEventListener("drop", async event => {
        if (event.target?.closest?.(".nexus-library-tab")) return;
        const sourceId = event.dataTransfer?.getData("application/x-nexus-library-tab");
        if (!sourceId) return;
        event.preventDefault();
        event.stopPropagation();
        const runtime = this._workspaceRuntime;
        runtime?.handledTabDrags?.add(sourceId);
        const sourceTab = runtime?.workspace?.getTab(sourceId);
        if (sourceTab && sourceTab.windowId !== this._workspaceWindowId) {
          await runtime.coordinator?.moveTab(sourceId, this._workspaceWindowId);
        } else {
          const tabs = this._tabManager.getTabs();
          this._tabManager.move(sourceId, Math.max(0, tabs.length - 1));
          renderTabs();
        }
      });
      const renderTabs = () => {
        if (!tabStrip) return;
        tabStrip.replaceChildren();
        for (const tab of this._tabManager.getTabs()) {
          const item = document.createElement("div");
          item.className = "nexus-library-tab";
          item.dataset.libraryTabId = tab.id;
          if (tab.groupId) item.dataset.libraryTabGroup = tab.groupId;
          item.draggable = true;
          item.setAttribute("role", "presentation");
          item.addEventListener("pointerdown", event => {
            // Não deixar o header nativo do ApplicationV2 iniciar o arraste da janela
            // quando o gesto começa sobre uma guia.
            event.stopPropagation();
          });
          item.addEventListener("dragstart", event => {
            event.stopPropagation();
            if (event.target?.closest?.(".nexus-library-tab-close, input, select, textarea, a")) { event.preventDefault(); return; }
            event.dataTransfer?.setData("application/x-nexus-library-tab", tab.id);
            if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
            item.classList.add("is-dragging");
          });
          item.addEventListener("dragend", event => {
            event.stopPropagation();
            item.classList.remove("is-dragging");
            // Detach is triggered only by the explicit document-level drop handler.
            // dragend alone also fires for Escape/cancel and must never create a window.
            this._workspaceRuntime?.handledTabDrags?.delete(tab.id);
          });
          item.addEventListener("dragover", event => {
            const types = Array.from(event.dataTransfer?.types ?? []);
            if (!types.includes("application/x-nexus-library-tab")) return;
            event.preventDefault();
            const bounds = item.getBoundingClientRect();
            const edgeSize = Math.min(18, bounds.width * 0.25);
            const before = event.clientX <= bounds.left + edgeSize;
            const after = event.clientX >= bounds.right - edgeSize;
            item.classList.toggle("is-drop-before", before);
            item.classList.toggle("is-drop-after", after);
            item.classList.toggle("is-drop-target", !before && !after);
          });
          item.addEventListener("dragleave", event => {
            if (item.contains(event.relatedTarget)) return;
            item.classList.remove("is-drop-before", "is-drop-after", "is-drop-target");
          });
          item.addEventListener("drop", async event => {
            const sourceId = event.dataTransfer?.getData("application/x-nexus-library-tab");
            if (!sourceId || sourceId === tab.id) return;
            event.preventDefault();
            event.stopPropagation();
            const runtime = this._workspaceRuntime;
            runtime?.handledTabDrags?.add(sourceId);
            const sourceTab = runtime?.workspace?.getTab(sourceId);
            const tabs = this._tabManager.getTabs();
            const targetIndex = tabs.findIndex(entry => entry.id === tab.id);
            const bounds = item.getBoundingClientRect();
            const edgeSize = Math.min(18, bounds.width * 0.25);
            const before = event.clientX <= bounds.left + edgeSize;
            const after = event.clientX >= bounds.right - edgeSize;
            if (sourceTab && sourceTab.windowId !== this._workspaceWindowId) {
              const insertionIndex = Math.max(0, targetIndex + (before ? 0 : 1));
              await runtime.coordinator?.moveTab(sourceId, this._workspaceWindowId, insertionIndex);
              return;
            }
            const sourceIndex = tabs.findIndex(entry => entry.id === sourceId);
            if ((before || after) && sourceIndex >= 0 && targetIndex >= 0) {
              const insertionIndex = targetIndex + (after ? 1 : 0);
              const destination = insertionIndex > sourceIndex ? insertionIndex - 1 : insertionIndex;
              this._tabManager.move(sourceId, destination);
            } else if (event.shiftKey) this._tabManager.ungroupTab(sourceId);
            else this._tabManager.groupTabs(sourceId, tab.id);
            renderTabs();
          });
          const selectTab = document.createElement("button");
          selectTab.type = "button";
          selectTab.className = "nexus-library-tab-select";
          selectTab.setAttribute("role", "tab");
          selectTab.setAttribute("aria-selected", String(tab.active));
          selectTab.tabIndex = tab.active ? 0 : -1;
          selectTab.title = tab.title;
          selectTab.textContent = tab.title;
          selectTab.addEventListener("click", async () => {
            this._tabManager.setActiveState(this._state);
            const next = this._tabManager.activate(tab.id);
            if (!next) return;
            this._state = normalizeLibraryViewState(next.state, this._state);
            syncControlsFromState();
            refreshFolders(); refreshCollections(); refreshShortcuts();
            await render();
            tabStrip.querySelector('[aria-selected="true"]')?.focus();
          });
          const close = document.createElement("button");
          close.type = "button";
          close.draggable = false;
          close.className = "nexus-library-tab-close";
          close.setAttribute("aria-label", "Fechar aba " + tab.title);
          close.title = "Fechar aba";
          close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
          close.addEventListener("click", async event => {
            event.stopPropagation();
            this._tabManager.setActiveState(this._state);
            const next = this._tabManager.close(tab.id);
            if (!next) {
              await this.close();
              return;
            }
            this._state = normalizeLibraryViewState(next.state, this._state);
            syncControlsFromState();
            refreshFolders(); refreshCollections(); refreshShortcuts();
            await render();
            tabStrip.querySelector('[aria-selected="true"]')?.focus();
          });
          item.append(selectTab, close);
          // The complete tab surface remains clickable, including the small
          // spacing around the label and close control. The two buttons keep
          // their own actions and must never trigger this fallback.
          item.addEventListener("click", event => {
            const target = event.target instanceof Element ? event.target : event.target?.parentElement;
            if (target?.closest?.(".nexus-library-tab-select, .nexus-library-tab-close")) return;
            selectTab.click();
          });
          item.addEventListener("contextmenu", event => {
            event.preventDefault();
            const runtime = this._workspaceRuntime;
            const actions = [{
              label: "Duplicar guia",
              action: async () => {
                this._tabManager.setActiveState(this._state);
                const duplicate = this._tabManager.duplicate(tab.id);
                if (duplicate) {
                  this._state = duplicate.state;
                  await render();
                }
              }
            }, {
              label: tab.pinned ? "Desafixar guia" : "Fixar guia",
              action: async () => {
                this._tabManager.setPinned(tab.id, !tab.pinned);
                renderTabs();
              }
            }];
            if (runtime?.coordinator) {
              actions.unshift({
                label: "Pop-Out",
                action: async () => {
                  await runtime.coordinator.detachTab(tab.id, { title: tab.title, detach: true });
                }
              });
            }
            if (runtime?.coordinator) {
              const otherWindows = runtime.workspace.getWindows().filter(window => window.id !== this._workspaceWindowId);
              for (const window of otherWindows) {
                actions.push({
                  label: "Mover para " + window.title,
                  action: async () => {
                    this._tabManager.setActiveState(this._state);
                    await runtime.coordinator.moveTab(tab.id, window.id);
                  }
                });
              }
              if (otherWindows.length) {
                actions.push({
                  label: "Reunir todas as janelas aqui",
                  action: async () => {
                    this._tabManager.setActiveState(this._state);
                    for (const window of otherWindows) {
                      await runtime.coordinator.mergeWindows(window.id, this._workspaceWindowId);
                    }
                  }
                });
              }
              if (this._workspaceWindowId !== "library-window") {
                actions.push({
                  label: "Mover para janela principal",
                  action: async () => {
                    this._tabManager.setActiveState(this._state);
                    await runtime.coordinator.moveTab(tab.id, "library-window");
                  }
                });
              }
              if (this.element?.ownerDocument && this.element.ownerDocument !== globalThis.document) {
                actions.push({
                  label: "Reanexar esta janela",
                  action: async () => runtime.coordinator.attachWindow(this._workspaceWindowId)
                });
              }
            }
            if (actions.length) {
              this._closeLibraryContextMenu?.();
              this._closeLibraryContextMenu = showLibraryContextMenu(event, actions);
            }
          });
          tabStrip.append(item);
        }
        const add = document.createElement("button");
        add.type = "button";
        add.className = "nexus-library-tab-add";
        add.setAttribute("aria-label", "Abrir nova aba");
        add.title = "Nova aba";
        add.innerHTML = '<i class="fa-solid fa-plus" aria-hidden="true"></i>';
        add.addEventListener("click", async () => {
          this._tabManager.setActiveState(this._state);
          const next = this._tabManager.create(this._state, getTabTitle(this._state));
          this._state = normalizeLibraryViewState(next.state, this._state);
          syncControlsFromState();
          refreshFolders(); refreshCollections(); refreshShortcuts();
          await render();
          tabStrip.querySelector('[aria-selected="true"]')?.focus();
        });
        tabStrip.append(add);

        const windowMenuButton = document.createElement("button");
        windowMenuButton.type = "button";
        windowMenuButton.className = "nexus-library-window-menu";
        windowMenuButton.setAttribute("aria-label", "Opções da janela");
        windowMenuButton.setAttribute("aria-haspopup", "menu");
        windowMenuButton.title = "Opções da janela";
        windowMenuButton.innerHTML = '<i class="fa-solid fa-ellipsis-vertical" aria-hidden="true"></i>';
        windowMenuButton.addEventListener("click", event => {
          event.preventDefault();
          event.stopPropagation();
          const actions = [];
          if (this.element?.ownerDocument && this.element.ownerDocument !== globalThis.document &&
              this._workspaceRuntime?.coordinator) {
            actions.push({
              label: "Reanexar janela",
              action: async () => this._workspaceRuntime.coordinator.attachWindow(this._workspaceWindowId)
            });
          }
          this._closeLibraryContextMenu?.();
          this._closeLibraryContextMenu = showLibraryContextMenu(event, actions);
        });
        if (this.element?.ownerDocument !== globalThis.document && this._workspaceRuntime?.coordinator) {
          tabStrip.append(windowMenuButton);
        }
      };
      const syncControlsFromState = () => {
        this._state = normalizeLibraryViewState(this._state, this._state);
        this._collapsedLibraryFolders = new Set(Array.isArray(this._state.collapsedFolderIds)
          ? this._state.collapsedFolderIds
          : normalizeLibraryPreferences(this._getPreferences()).collapsedFolders);
        const values = [
          ["[data-library-search]", this._state.query],
          ["[data-library-tag]", this._state.tag],
          ["[data-library-origin]", this._state.origin],
          ["[data-library-kind]", this._state.kind],
          ["[data-library-type]", this._state.type],
          ["[data-library-card-size]", this._state.cardSize],
          ["[data-library-sort]", this._state.sortMode || "name-asc"]
        ];
        for (const [selector, value] of values) {
          const control = root.querySelector(selector);
          if (control) control.value = value ?? "";
        }
        const searchClear = root.querySelector("[data-library-clear-search]");
        if (searchClear) searchClear.hidden = !String(this._state.query ?? "").trim();
        const compendiums = root.querySelector("[data-library-compendiums]");
        if (compendiums) [...compendiums.options].forEach(option => { option.selected = (Array.isArray(this._state.compendiumIds) ? this._state.compendiumIds : []).includes(option.value); });
        root.querySelectorAll("[data-library-collection-view-mode]").forEach(button => {
          const active = button.dataset.libraryCollectionViewMode === this._state.viewMode;
          button.classList.toggle("active", active);
          button.setAttribute("aria-pressed", String(active));
        });
        root.querySelectorAll("[data-library-smart-view]").forEach(button => button.classList.toggle("active", button.dataset.librarySmartView === this._state.smartView));
      };
      const syncNavigationButtons = () => {
        const back = root.querySelector("[data-library-history-back]");
        const forward = root.querySelector("[data-library-history-forward]");
        const up = root.querySelector("[data-library-history-up]");
        if (back) back.disabled = !this._tabManager.canBack();
        if (forward) forward.disabled = !this._tabManager.canForward();
        const currentFolder = normalizeLibraryPreferences(this._getPreferences()).folders.find(folder => folder.id === this._state.folder);
        if (up) up.disabled = !currentFolder;
      };
      const updateCommandbar = () => {
        const status = root.querySelector("[data-library-commandbar-status]");
        const selectedEntries = this._explorer?.getSelectedResourceEntries?.() ?? [];
        const selectedResources = selectedEntries.map(entry => entry.resource);
        const selectedName = selectedResources[0]?.name ?? "";
        const selectedResource = selectedEntries.length > 0;
        const currentPreferences = normalizeLibraryPreferences(this._getPreferences());
        const currentFolder = currentPreferences.folders.find(item => item.id === this._state.folder);
        const selectedFolderId = this._librarySelectedFolderId || currentFolder?.id || "";
        const selectedFolderRecord = currentPreferences.folders.find(item => item.id === selectedFolderId);
        const selectedFolder = !selectedResource && Boolean(selectedFolderRecord);
        const canEditFolder = Boolean(selectedFolder && !selectedFolderRecord.isDefault);
        const canDeleteFolder = Boolean(selectedFolder);
        const canRenameResource = selectedEntries.length === 1 && (Boolean(selectedEntries[0]?.shortcutId) ||
          (selectedResources[0]?.providerId === "nexus-library" && Boolean(selectedResources[0]?.reference?.collection && selectedResources[0]?.reference?.id)));
        const canDeleteResource = selectedEntries.some(entry => Boolean(entry.shortcutId || entry.resource));
        const selected = selectedResource || selectedFolder;
        const labels = {
          cut: selectedResource || canEditFolder,
          copy: selectedResource || canEditFolder,
          paste: Boolean(this._libraryClipboard),
          rename: canEditFolder || canRenameResource,
          delete: canDeleteFolder || canDeleteResource
        };
        for (const [command, enabled] of Object.entries(labels)) {
          const button = root.querySelector('[data-library-command="' + command + '"]');
          if (button) button.disabled = !enabled;
        }
        if (status) {
          status.textContent = selectedResource ? selectedResources.length + " recurso(s) selecionado(s)" + (selectedName ? ": " + selectedName : "")
            : selectedFolder ? "Pasta: " + (selectedFolderRecord?.name ?? "Pasta")
              : this._libraryClipboard ? "Item pronto para colar" : "Nenhum item selecionado";
        }
      };
      const syncNameSortControl = () => {
        if (!nameSortControl) return;
        const descending = this._state.sortMode === "name-desc";
        const isNameSort = this._state.sortMode === "name-asc" || descending;
        nameSortControl.dataset.sortDirection = isNameSort ? (descending ? "desc" : "asc") : "none";
        nameSortControl.setAttribute("aria-label", isNameSort
          ? (descending ? "Ordenado por nome, Z a A" : "Ordenado por nome, A a Z")
          : "Ordenar por nome, A a Z");
        nameSortControl.title = isNameSort
          ? (descending ? "Ordenado por nome Z–A; clique para A–Z" : "Ordenado por nome A–Z; clique para Z–A")
          : "Ordenar por nome A–Z";
        const icon = nameSortControl.querySelector("i");
        if (icon) icon.className = "fa-solid " + (descending ? "fa-arrow-down-z-a" : "fa-arrow-down-a-z");
      };
      const renderChrome = () => {
        updateTabTitle();
        renderTabs();
        renderBreadcrumbs();
        syncNavigationButtons();
        syncNameSortControl();
        updateCommandbar();
      };
      // Folder membership is controlled by personal assignments and provider
      // default destinations. Do not type-filter folders: users must be able to
      // move any supported resource into any personal or canonical folder.
      const render = async () => {
        this._tabManager.setActiveState(this._state);
        this._tabManager.recordNavigation(currentLocation(), this._state);
        renderChrome();
        const activeTabId = this._tabManager.getActive()?.id ?? "";
        const tabChanged = activeTabId !== this._activeExplorerTabId;
        const restoreSelection = Array.isArray(this._state.selectedResourceKeys)
          ? [...this._state.selectedResourceKeys] : [];
        if (tabChanged) this._explorer?.selectResourceKeys?.([]);
        const explorerState = {
          ...this._state,
          folder: this._state.folder,
          folderFilter: null
        };
        const result = await this._explorer?.render(explorerState);
        if (tabChanged) {
          this._explorer?.selectResourceKeys?.(restoreSelection);
          this._activeExplorerTabId = activeTabId;
        }
        this._scheduleWorkspaceSessionSave();
        updateCommandbar();
        return result;
      };
      const applyHistoryLocation = async (location, state = null) => {
        if (!location) return;
        if (state && typeof state === "object") this._state = normalizeLibraryViewState(state, this._state);
        else {
          this._state.smartView = location.smartView;
          this._state.folder = location.folder;
          this._state.collectionId = location.collectionId;
        }
        this._tabManager.setActiveState(this._state);
        syncControlsFromState();
        refreshFolders(); refreshCollections(); refreshShortcuts();
        await render();
      };
      root.querySelector("[data-library-history-back]")?.addEventListener("click", () =>
        applyHistoryLocation(this._tabManager.back(), this._tabManager.getHistoryState()));
      root.querySelector("[data-library-history-forward]")?.addEventListener("click", () =>
        applyHistoryLocation(this._tabManager.forward(), this._tabManager.getHistoryState()));
      root.querySelector("[data-library-history-up]")?.addEventListener("click", async () => {
        const prefs = normalizeLibraryPreferences(this._getPreferences());
        const folder = prefs.folders.find(item => item.id === this._state.folder);
        if (!folder) return;
        this._state.folder = folder.parentId || "";
        this._state.smartView = "all";
        this._state.collectionId = "";
        refreshFolders(); refreshCollections(); refreshShortcuts();
        await render();
      });
      root.querySelector("[data-library-refresh]")?.addEventListener("click", () => render());
      tabStrip?.addEventListener("keydown", async event => {
        const focusedTab = event.target instanceof Element ? event.target.closest('[role="tab"]') : null;
        if (focusedTab && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
          const tabButtons = [...tabStrip.querySelectorAll('[role="tab"]')];
          const currentIndex = tabButtons.indexOf(focusedTab);
          if (currentIndex < 0 || !tabButtons.length) return;
          const nextIndex = event.key === "Home" ? 0
            : event.key === "End" ? tabButtons.length - 1
              : (currentIndex + (event.key === "ArrowRight" ? 1 : -1) + tabButtons.length) % tabButtons.length;
          event.preventDefault();
          tabButtons.forEach((button, index) => { button.tabIndex = index === nextIndex ? 0 : -1; });
          tabButtons[nextIndex].focus();
          return;
        }
        if (!event.ctrlKey || !["Tab", "t", "T", "w", "W"].includes(event.key)) return;
        event.preventDefault();
        const tabs = this._tabManager.getTabs();
        const activeIndex = Math.max(0, tabs.findIndex(tab => tab.active));
        if (event.key === "Tab") {
          const offset = event.shiftKey ? -1 : 1;
          const next = tabs[(activeIndex + offset + tabs.length) % tabs.length];
          if (!next) return;
          this._tabManager.setActiveState(this._state);
          this._state = this._tabManager.activate(next.id).state;
          syncControlsFromState();
          refreshFolders(); refreshCollections(); refreshShortcuts();
          await render();
          tabStrip.querySelector('[aria-selected="true"]')?.focus();
        } else if (event.key.toLowerCase() === "t") {
          this._tabManager.setActiveState(this._state);
          const next = this._tabManager.create(this._state, getTabTitle(this._state));
          this._state = normalizeLibraryViewState(next.state, this._state);
          syncControlsFromState();
          refreshFolders(); refreshCollections(); refreshShortcuts();
          await render();
          tabStrip.querySelector('[aria-selected="true"]')?.focus();
        } else if (event.key.toLowerCase() === "w") {
          if (tabs.length <= 1) return;
          this._tabManager.setActiveState(this._state);
          this._state = this._tabManager.close().state;
          syncControlsFromState();
          refreshFolders(); refreshCollections(); refreshShortcuts();
          await render();
          tabStrip.querySelector('[aria-selected="true"]')?.focus();
        }
      }, { signal: uiController.signal });
      renderChrome();
      const notify = (method, message) => globalThis.ui?.notifications?.[method]?.(message);
      container.addEventListener("nexus-library-remove-shortcut", async event => {
        const shortcutId = String(event.detail?.shortcutId ?? "");
        if (!shortcutId) return;
        try {
          const accepted = await confirmLibraryAction(
            "Excluir atalho",
            "<p>Remover este atalho da Biblioteca? O recurso original será mantido.</p>"
          );
          if (!accepted) return;
          await savePreferences(current => removeLibraryShortcut(current, shortcutId));
          refreshShortcuts();
          await render();
          updateCommandbar();
          notify("info", "Atalho removido. O recurso original foi preservado.");
        } catch (error) {
          notify("warn", "Não foi possível remover o atalho: " + error.message);
        }
      }, { signal: uiController.signal });
      const getClipboardResources = clipboard => Array.isArray(clipboard?.resources)
        ? clipboard.resources
        : clipboard?.resourceKey ? [clipboard] : [];
      const pasteClipboardInto = async (targetFolderId = "") => {
        const clipboard = this._libraryClipboard;
        if (!clipboard) return;
        if (clipboard.type === "folder") {
          await savePreferences(current => clipboard.mode === "copy"
            ? duplicateLibraryFolderTree(current, clipboard.folderId, {
              parentId: targetFolderId,
              idPrefix: "copy-" + (globalThis.foundry?.utils?.randomID?.(5) ?? "nexus")
            }).preferences
            : moveLibraryFolder(current, clipboard.folderId, targetFolderId));
          if (clipboard.mode === "move") this._libraryClipboard = null;
        } else if (clipboard.type === "resource") {
          const entries = getClipboardResources(clipboard);
          if (!entries.length) throw new Error("A área de transferência não contém recursos válidos.");
          if (clipboard.mode === "move") {
            await savePreferences(current => entries.reduce((next, entry) => {
              if (entry.shortcutId) return moveLibraryShortcut(next, entry.shortcutId, targetFolderId);
              if (!targetFolderId) return moveLibraryEntryToRoot(next, {
                name: entry.name,
                resourceKey: entry.resourceKey,
                reference: entry.reference
              });
              const key = String(entry.resourceKey ?? "");
              const separator = key.indexOf(":");
              if (separator <= 0 || separator === key.length - 1) throw new Error("Referência copiada inválida.");
              return assignLibraryEntryFolder(next, key.slice(0, separator), key.slice(separator + 1), targetFolderId);
            }, normalizeLibraryPreferences(current)));
            this._libraryClipboard = null;
          } else {
            const duplicates = [];
            const shortcuts = [];
            for (const entry of entries) {
              const reference = entry.reference ?? {};
              const actions = !entry.shortcutId && reference.providerId === "nexus-library" && reference.collection && reference.id
                ? this._registry.getActions?.(reference, entry.resource) ?? [] : [];
              if (!entry.shortcutId && actions.some(action => action.id === "duplicate")) duplicates.push(entry);
              else shortcuts.push(entry);
            }
            const createdCopies = [];
            for (const entry of duplicates) {
              const result = await this._registry.executeAction("duplicate", entry.reference, entry.resource);
              if (!result?.entry?.id) throw new Error("O provedor não confirmou a duplicação de " + (entry.name || "um recurso") + ".");
              createdCopies.push({ collection: entry.reference.collection, id: result.entry.id, name: entry.name + " (cópia)" });
            }
            await savePreferences(current => {
              let next = normalizeLibraryPreferences(current);
              for (const copy of createdCopies) {
                const resourceKey = copy.collection + ":" + copy.id;
                next = targetFolderId
                  ? assignLibraryEntryFolder(next, copy.collection, copy.id, targetFolderId)
                  : moveLibraryEntryToRoot(next, { name: copy.name, resourceKey });
              }
              for (const entry of shortcuts) {
                const reference = entry.shortcutReference ?? getLibraryCatalogPreferenceReference(entry.resourceKey);
                if (!reference || !(reference.id || reference.uuid)) {
                  throw new Error("Este recurso não permite duplicação nem criação de atalho: " + (entry.name || entry.resourceKey));
                }
                next = createLibraryShortcut(next, {
                  name: (entry.name || "Recurso") + " (atalho)",
                  resourceKey: entry.resourceKey,
                  reference,
                  folderId: targetFolderId
                }).preferences;
              }
              return next;
            });
          }
        }
        refreshFolders(); refreshShortcuts();
        await render();
        updateCommandbar();
      };
      const backupService = () => globalThis.game?.nexus?.library?.backup;
      const makeImportPreview = async source => {
        const backup = backupService();
        if (!backup?.prepareImport || !backup?.commitImport) {
          throw new Error("O serviço de backup ainda não foi inicializado. Abra a Biblioteca pelo painel de uma ficha.");
        }
        const preview = backup.prepareImport(source, {
          createId: (collection, index) => collection + "-" + globalThis.foundry?.utils?.randomID?.(8) + "-" + index
        });
        const labels = {
          components: "componentes", groups: "grupos", layouts: "layouts", assets: "assets",
          themes: "temas", templates: "modelos", media: "mídias", styles: "estilos",
          properties: "propriedades", rules: "regras", behaviors: "comportamentos",
          flows: "fluxos pessoais", functions: "funções", worldFlows: "fluxos do mundo"
        };
        const additions = Object.entries(preview.report.added ?? {})
          .filter(([, count]) => Number(count) > 0)
          .map(([key, count]) => Number(count) + " " + (labels[key] ?? key));
        const skipped = Object.values(preview.report.skipped ?? {}).reduce((sum, count) => sum + Number(count || 0), 0);
        const content = (additions.length
          ? "<p>Serão adicionados: " + additions.join(", ") + ".</p>"
          : "<p>Nenhum item novo será adicionado.</p>") +
          (skipped ? "<p>" + skipped + " item(ns) em conflito serão preservados sem sobrescrita.</p>" : "<p>Nenhum conflito foi encontrado.</p>") +
          "<p>O conteúdo será validado e não será executado durante a importação.</p>";
        const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
        if (typeof DialogV2?.confirm !== "function") throw new Error("O diálogo de confirmação do Foundry não está disponível.");
        const accepted = await DialogV2.confirm({
          window: { title: "Prévia da importação da Biblioteca" },
          content,
          yes: { label: "Importar" },
          no: { label: "Cancelar" },
          rejectClose: false
        });
        if (!accepted) return { cancelled: true };
        const result = await backup.commitImport(preview);
        for (const warning of result.warnings ?? []) notify("warn", warning);
        notify("info", additions.length ? "Biblioteca importada: " + additions.join(", ") + "." : "Backup validado; nenhum item novo foi necessário.");
        refreshFolders();
        await render();
        return result;
      };

      root.querySelector("[data-library-backup-copy]")?.addEventListener("click", async () => {
        try {
          const code = backupService()?.exportCode?.();
          if (!code) throw new Error("O serviço de backup não está disponível.");
          let copied = false;
          try {
            if (globalThis.navigator?.clipboard?.writeText) {
              await globalThis.navigator.clipboard.writeText(code);
              copied = true;
            }
          } catch {}
          if (!copied) {
            const field = document.createElement("textarea");
            field.value = code;
            field.setAttribute("readonly", "");
            field.style.position = "fixed";
            field.style.opacity = "0";
            try {
              document.body.append(field);
              field.select();
              copied = document.execCommand?.("copy") === true;
            } finally {
              field.remove();
            }
          }
          if (!copied) throw new Error("Não foi possível copiar o backup.");
          notify("info", "Backup da Biblioteca copiado.");
        } catch (error) { notify("error", error.message); }
      });

      root.querySelector("[data-library-backup-export]")?.addEventListener("click", () => {
        try {
          const code = backupService()?.exportCode?.();
          if (!code) throw new Error("O serviço de backup não está disponível.");
          const blob = new Blob([code], { type: "application/json;charset=utf-8" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "nexus-library-" + new Date().toISOString().slice(0, 10) + ".json";
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          notify("info", "Backup da Biblioteca exportado.");
        } catch (error) { notify("error", error.message); }
      });

      root.querySelector("[data-library-backup-import-code]")?.addEventListener("click", async () => {
        const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
        if (typeof DialogV2?.input !== "function") return;
        try {
          const result = await DialogV2.input({
            window: { title: "Importar backup da Biblioteca" },
            content: '<label>Código JSON<textarea name="code" rows="10" spellcheck="false"></textarea></label>',
            ok: { label: "Validar backup" },
            rejectClose: false
          });
          const source = String(result?.code ?? "").trim();
          if (source) await makeImportPreview(source);
        } catch (error) { notify("error", "Não foi possível importar o backup: " + error.message); }
      });

      const backupFile = root.querySelector("[data-library-backup-file]");
      root.querySelector("[data-library-backup-import-file]")?.addEventListener("click", () => backupFile?.click());
      backupFile?.addEventListener("change", async () => {
        const file = backupFile.files?.[0];
        if (!file) return;
        try {
          if (file.size > 5 * 1024 * 1024) throw new Error("O arquivo excede o limite de 5 MB.");
          await makeImportPreview(await file.text());
        } catch (error) { notify("error", "Não foi possível importar o arquivo: " + error.message); }
        finally { backupFile.value = ""; }
      });
      const clearSearch = () => {
        if (!search) return;
        search.value = "";
        this._state.query = "";
        if (this._searchTimer) {
          clearTimeout(this._searchTimer);
          this._searchTimer = 0;
        }
        syncSearchClear();
        void render();
        search.focus();
      };
      searchClear?.addEventListener("click", clearSearch);
      search?.addEventListener("keydown", event => {
        if (event.key !== "Escape" || !search.value) return;
        // Escape clears the query first; stop it here so it does not also dismiss the window.
        event.preventDefault();
        event.stopPropagation();
        clearSearch();
      });

      // The backup menu is a native <details>: close it after an action, with Escape,
      // and when focus leaves it. The menu element is recreated on every render, so
      // these listeners need no separate cleanup.
      const actionsMenu = root.querySelector(".nexus-library-actions-menu");
      if (actionsMenu) {
        const closeActionsMenu = () => { actionsMenu.open = false; };
        actionsMenu.addEventListener("click", event => {
          if (event.target.closest?.(".nexus-library-actions-popover button")) closeActionsMenu();
        });
        actionsMenu.addEventListener("keydown", event => {
          if (event.key !== "Escape" || !actionsMenu.open) return;
          event.preventDefault();
          event.stopPropagation();
          closeActionsMenu();
          actionsMenu.querySelector("summary")?.focus();
        });
        actionsMenu.addEventListener("focusout", event => {
          if (actionsMenu.open && !actionsMenu.contains(event.relatedTarget)) closeActionsMenu();
        });
      }
      search?.addEventListener("input", () => {
        this._state.query = search.value;
        syncSearchClear();
        if (this._searchTimer) clearTimeout(this._searchTimer);
        this._searchTimer = setTimeout(() => {
          this._searchTimer = 0;
          void render();
        }, 160);
      });
      tag?.addEventListener("change", () => {
        this._state.tag = tag.value || "all";
        void render();
      });
      origin?.addEventListener("change", () => {
        this._state.origin = origin.value || "all";
        void render();
      });
      kind?.addEventListener("change", () => {
        this._state.kind = kind.value || "all";
        void render();
      });
      type?.addEventListener("change", () => {
        this._state.type = type.value || "all";
        void render();
      });
      compendiums?.addEventListener("change", () => {
        this._state.compendiumIds = [...compendiums.selectedOptions].map(option => option.value).filter(Boolean).slice(0, 32);
        void render();
      });
      cardSize?.addEventListener("change", () => {
        this._state.cardSize = ["small", "medium", "large"].includes(cardSize.value) ? cardSize.value : "medium";
        void render();
      });
      sortControl?.addEventListener("change", () => {
        const allowedSortModes = ["name-asc", "name-desc", "type-asc", "type-desc", "source-asc", "source-desc", "size-desc", "size-asc", "modified-desc", "modified-asc", "tag-asc", "tag-desc"];
        this._state.sortMode = allowedSortModes.includes(sortControl.value) ? sortControl.value : "name-asc";
        void render();
      });
      nameSortControl?.addEventListener("click", () => {
        this._state.sortMode = this._state.sortMode === "name-asc" ? "name-desc" : "name-asc";
        if (sortControl) sortControl.value = this._state.sortMode;
        void render();
      });
      viewControls.forEach(button => button.addEventListener("click", () => {
        this._state.viewMode = button.dataset.libraryCollectionViewMode === "list" ? "list" : "grid";
        viewControls.forEach(item => {
          const active = item === button;
          item.classList.toggle("active", active);
          item.setAttribute("aria-pressed", String(active));
        });
        void render();
      }));

      root.querySelectorAll("[data-library-smart-view]").forEach(button => button.addEventListener("click", () => {
        this._state.smartView = button.dataset.librarySmartView || "all";
        this._state.folder = "";
        this._state.collectionId = "";
        root.querySelectorAll("[data-library-smart-view]").forEach(item => item.classList.toggle("active", item === button));
        refreshFolders();
        refreshCollections();
        void render();
      }));
      const folderNav = root.querySelector("[data-library-app-folders]");
      folderNav?.addEventListener("keydown", event => {
        handleExplorerTreeKeydown(event, folderNav, {
          onSelect: id => [...folderNav.querySelectorAll("[data-library-folder]")].find(item => item.dataset.libraryFolder === id)?.click(),
          onToggle: (id, expanded) => {
            const toggle = [...folderNav.querySelectorAll("[data-library-folder-toggle]")].find(item => item.dataset.libraryFolderToggle === id);
            if (toggle && (toggle.getAttribute("aria-expanded") === "true") !== expanded) toggle.click();
          }
        });
      });
      folderNav?.addEventListener("click", async event => {
        const target = event.target instanceof Element ? event.target : event.target?.parentElement;
        const toggle = target?.closest("[data-library-folder-toggle]");
        if (toggle) {
          const id = toggle.dataset.libraryFolderToggle;
          const collapsed = !this._collapsedLibraryFolders.has(id);
          try { await savePreferences(current => setLibraryFolderCollapsed(current, id, collapsed)); }
          catch (error) { notify("warn", "Não foi possível salvar a navegação: " + error.message); return; }
          if (collapsed) this._collapsedLibraryFolders.add(id);
          else this._collapsedLibraryFolders.delete(id);
          syncCollapsedFolderState();
          refreshFolders();
          return;
        }
        const clear = target?.closest("[data-library-folder-clear]");
        const folderButton = target?.closest("[data-library-folder]");
        if (!clear && !folderButton) return;
        this._state.smartView = "all";
        this._state.collectionId = "";
        this._state.folder = clear ? "" : folderButton.dataset.libraryFolder;
        this._librarySelectedFolderId = "";
        if (this._libraryOperation) this._libraryOperation.selected = this._state.folder;
        root.querySelectorAll("[data-library-smart-view]").forEach(item => item.classList.toggle("active", item.dataset.librarySmartView === "all"));
        refreshFolders();
        refreshCollections();
        await render();
        this._renderLibraryOperation();
      });
      folderNav?.addEventListener("dragstart", event => {
        const row = event.target instanceof Element ? event.target.closest("[data-library-folder-drop]") : null;
        if (!row || !event.dataTransfer) return;
        event.dataTransfer.setData("application/x-nexus-library-folder", row.dataset.libraryFolderDrop);
        event.dataTransfer.effectAllowed = "move";
      });
      folderNav?.addEventListener("dragover", event => {
        const target = event.target instanceof Element ? event.target : event.target?.parentElement;
        if (!target?.closest("[data-library-folder-drop], [data-library-folder-clear]")) return;
        event.preventDefault();
        target.closest("[data-library-folder-drop], [data-library-folder-clear]")?.classList.add("is-drop-target");
      });
      folderNav?.addEventListener("dragleave", event => {
        const target = event.target instanceof Element ? event.target : event.target?.parentElement;
        target?.closest("[data-library-folder-drop], [data-library-folder-clear]")?.classList.remove("is-drop-target");
      });
      folderNav?.addEventListener("drop", async event => {
        const target = event.target instanceof Element ? event.target : event.target?.parentElement;
        const folderRow = target?.closest("[data-library-folder-drop]");
        const clear = target?.closest("[data-library-folder-clear]");
        const targetFolderId = clear ? "" : folderRow?.dataset.libraryFolderDrop ?? "";
        if (!folderRow && !clear) return;
        event.preventDefault();
        folderNav.querySelectorAll(".is-drop-target").forEach(item => item.classList.remove("is-drop-target"));
        try {
          const resourcePayload = event.dataTransfer?.getData("application/x-nexus-library-resource");
          const folderPayload = event.dataTransfer?.getData("application/x-nexus-library-folder");
          if (resourcePayload) {
            const payload = JSON.parse(resourcePayload);
            const entries = Array.isArray(payload.resources) && payload.resources.length
              ? payload.resources : [payload];
            const uniqueEntries = [...new Map(entries
              .filter(entry => entry && typeof entry.collection === "string" && typeof entry.entryId === "string")
              .map(entry => [entry.collection + ":" + entry.entryId, entry])).values()];
            if (!uniqueEntries.length) throw new Error("O arrasto não contém recursos válidos.");
            await savePreferences(current => uniqueEntries.reduce((next, entry) => {
              if (entry.shortcutId) return moveLibraryShortcut(next, entry.shortcutId, targetFolderId);
              if (!targetFolderId) return moveLibraryEntryToRoot(next, {
                name: entry.name,
                resourceKey: entry.collection + ":" + entry.entryId,
                reference: entry.reference
              });
              return assignLibraryEntryFolder(next, entry.collection, entry.entryId, targetFolderId);
            }, current));
          } else if (folderPayload) {
            await savePreferences(current => moveLibraryFolder(current, folderPayload, targetFolderId));
          } else return;
          refreshFolders();
          await render();
        } catch (error) { notify("warn", error.message); }
      });
      const checkLibraryIntegrity = async () => {
        try {
          const current = normalizeLibraryPreferences(this._getPreferences());
          const seed = normalizeLibraryPreferences({
            ...current,
            folders: current.folders.filter(folder => !folder.isDefault),
            baseFoldersInitialized: false,
            baseTaxonomyVersion: 0
          });
          const expected = ensureLibraryDefaultFolders(seed);
          const existing = new Set(current.folders.filter(folder => folder.isDefault).map(folder => folder.id));
          const missing = expected.folders.filter(folder => folder.isDefault && !existing.has(folder.id));
          const hiddenKeys = [...current.hiddenResourceKeys];
          let hiddenResources = [];
          if (hiddenKeys.length) {
            const references = hiddenKeys.map(getLibraryCatalogPreferenceReference).filter(Boolean);
            try {
              const page = await this._registry.list({ references, limit: Math.min(500, references.length) });
              const byKey = new Map((page.items ?? []).map(resource => [getLibraryCatalogResourceKey(resource), resource]));
              hiddenResources = hiddenKeys.map(key => ({ key, name: byKey.get(key)?.name ?? key }));
            } catch { hiddenResources = hiddenKeys.map(key => ({ key, name: key })); }
          }
          if (!missing.length && !hiddenKeys.length) {
            notify("info", "Integridade verificada: todas as pastas padrão do NEXUS estão presentes.");
            return;
          }
          const folderOptions = missing.map(folder => {
            const path = getLibraryFolderPath(expected, folder.id);
            return '<label class="nexus-library-integrity-option"><input type="checkbox" name="restoreFolder_' +
              escapeLibraryHtml(folder.id) + '" value="true" checked> ' + escapeLibraryHtml(path) + '</label>';
          }).join("");
          const hiddenOptions = hiddenResources.map((resource, index) =>
            '<label class="nexus-library-integrity-option"><input type="checkbox" name="restoreHidden_' + index +
            '" value="true" checked> ' + escapeLibraryHtml(resource.name) + '</label>'
          ).join("");
          const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
          if (typeof DialogV2?.input !== "function") throw new Error("O diálogo de integridade do Foundry não está disponível.");
          const selection = await DialogV2.input({
            window: { title: "Verificar integridade da Biblioteca" },
            content: '<p>Pastas padrão ausentes: ' + missing.length + '. Itens ocultos da Biblioteca: ' + hiddenKeys.length + '.</p>' +
              '<p>Pastas e recursos pessoais existentes serão preservados. Itens externos apenas voltarão a aparecer na Biblioteca; os arquivos originais não serão alterados.</p>' +
              '<label class="nexus-library-integrity-option"><input type="checkbox" name="restoreAll" value="true"> Restaurar todas as pastas padrão</label>' +
              '<div class="nexus-library-integrity-list">' + folderOptions + '</div>' +
              (hiddenResources.length ? '<strong>Itens removidos da Biblioteca</strong><label class="nexus-library-integrity-option"><input type="checkbox" name="restoreHiddenAll" value="true"> Restaurar todos os itens ocultos</label><div class="nexus-library-integrity-list">' + hiddenOptions + '</div>' : ''),
            ok: { label: "Restaurar selecionados" },
            rejectClose: false
          });
          if (!selection) return;
          const selected = selection.restoreAll === true || selection.restoreAll === "true"
            ? missing.map(folder => folder.id)
            : missing.filter(folder => selection["restoreFolder_" + folder.id] === true || selection["restoreFolder_" + folder.id] === "true")
              .map(folder => folder.id);
          const restoreHiddenAll = selection.restoreHiddenAll === true || selection.restoreHiddenAll === "true";
          const selectedHidden = restoreHiddenAll ? hiddenKeys : hiddenResources
            .filter((resource, index) => selection["restoreHidden_" + index] === true || selection["restoreHidden_" + index] === "true")
            .map(resource => resource.key);
          if (!selected.length && !selectedHidden.length) {
            notify("info", "Nenhum item foi selecionado para restauração.");
            return;
          }
          const restoreIds = new Set(selected);
          const byId = new Map(expected.folders.map(folder => [folder.id, folder]));
          for (const id of [...restoreIds]) {
            let parentId = byId.get(id)?.parentId ?? "";
            const visited = new Set();
            while (parentId && !visited.has(parentId)) {
              visited.add(parentId);
              restoreIds.add(parentId);
              parentId = byId.get(parentId)?.parentId ?? "";
            }
          }
          await savePreferences(raw => {
            const latest = normalizeLibraryPreferences(raw);
            const latestIds = new Set(latest.folders.map(folder => folder.id));
            const additions = expected.folders.filter(folder => folder.isDefault && restoreIds.has(folder.id) && !latestIds.has(folder.id));
            return normalizeLibraryPreferences({
              ...latest,
              folders: [...latest.folders, ...additions],
              hiddenResourceKeys: latest.hiddenResourceKeys.filter(key => !selectedHidden.includes(key)),
              baseFoldersInitialized: true,
              baseTaxonomyVersion: Math.max(latest.baseTaxonomyVersion, 5),
              collapsedFolders: [...new Set([...latest.collapsedFolders, ...additions.map(folder => folder.id)])]
            });
          });
          refreshFolders();
          await render();
          notify("info", selected.length + " pasta(s) padrão e " + selectedHidden.length + " item(ns) restaurado(s).");
        } catch (error) {
          notify("warn", "Não foi possível verificar/restaurar a Biblioteca: " + String(error?.message ?? error));
        }
      };
      root.querySelector("[data-library-integrity-check]")?.addEventListener("click", checkLibraryIntegrity);
      root.querySelector("[data-library-restore-default-folders]")?.addEventListener("click", async () => {
        try {
          const before = normalizeLibraryPreferences(this._getPreferences()).folders.filter(folder => folder.isDefault).length;
          await savePreferences(current => ensureLibraryDefaultFolders(current, { restoreMissing: true }));
          const after = normalizeLibraryPreferences(this._getPreferences()).folders.filter(folder => folder.isDefault).length;
          refreshFolders(); refreshCollections(); await render();
          notify("info", Math.max(0, after - before) + " pasta(s) padrão restaurada(s).");
        } catch (error) { notify("warn", "Não foi possível restaurar as pastas padrão: " + String(error?.message ?? error)); }
      });
      root.querySelector("[data-library-app-folders]")?.addEventListener("contextmenu", event => {
        const target = event.target instanceof Element ? event.target : event.target?.parentElement;
        const button = target?.closest("[data-library-folder]");
        if (!button) return;
        const folderId = button.dataset.libraryFolder;
        const folder = normalizeLibraryPreferences(this._getPreferences()).folders.find(item => item.id === folderId);
        if (!folder) return;
        const pasteInto = targetFolderId => pasteClipboardInto(targetFolderId);
        this._closeLibraryContextMenu?.();
        this._closeLibraryContextMenu = showLibraryContextMenu(event, [
          { label: "Abrir", action: () => button.click() },
          { label: "Copiar como caminho", action: () => copyLibraryText(getLibraryFolderPath(this._getPreferences(), folderId)) },
          { label: "Enviar para…", disabled: folder.isDefault, action: async () => {
            const destinationId = await this.openOperation({type:"move",initialFolderId:folder.parentId||""});
            if (destinationId === null) return;
            await savePreferences(current => moveLibraryFolder(current, folderId, destinationId));
            refreshFolders(); await render();
          }},
          { label: "Colar", disabled: !this._libraryClipboard, action: () => pasteInto(folderId) },
          { separator: true },
          { label: "Novo", children: [
            { label: "Pasta", action: async () => {
              const result = await promptLibraryValue("Nova subpasta", [{ name: "name", label: "Nome da pasta", maxLength: 80 }]);
              const name = String(result?.name ?? "").trim();
              if (!name) return;
              await savePreferences(current => createLibraryFolder(current, {
                id: globalThis.foundry?.utils?.randomID?.(10), name, collection: folder.collection, parentId: folderId
              }).preferences);
              this._collapsedLibraryFolders.delete(folderId);
              syncCollapsedFolderState();
              await savePreferences(current => setLibraryFolderCollapsed(current, folderId, false));
              refreshFolders(); await render();
            }},
            { label: "Card", action: async () => {
              this._state.smartView = "all";
              this._state.collectionId = "";
              this._state.folder = folderId;
              refreshFolders();
              await render();
              root.querySelector("[data-library-new-action='component']")?.click();
            }}
          ]},
          { label: "Renomear", disabled: folder.isDefault, action: async () => {
            const result = await promptLibraryValue("Renomear pasta", [{ name: "name", label: "Novo nome", value: folder.name, maxLength: 80 }]);
            const name = String(result?.name ?? "").trim();
            if (!name) return;
            await savePreferences(current => renameLibraryFolder(current, folderId, name));
            refreshFolders(); await render();
          }},
          { label: "Personalizar aparência", action: async () => {
            const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
            if (typeof DialogV2?.input !== "function") throw new Error("O diálogo de personalização do Foundry não está disponível.");
            const options = Object.entries(LIBRARY_FOLDER_ICON_LABELS).map(([value, label]) =>
              '<option value="' + value + '"' + (value === (folder.appearance?.icon ?? "folder") ? " selected" : "") + '>' + label + '</option>'
            ).join("");
            const result = await DialogV2.input({
              window: { title: "Personalizar pasta" },
              content: '<label class="nexus-library-dialog-field">Cor <input type="color" name="color" value="' + (folder.appearance?.color ?? "#64748b") + '"></label>' +
                '<label class="nexus-library-dialog-field">Ícone <select name="icon">' + options + '</select></label>',
              ok: { label: "Salvar" },
              rejectClose: false
            });
            if (!result) return;
            await savePreferences(current => updateLibraryFolderAppearance(current, folderId, result));
            refreshFolders();
          }},
          { label: "Restaurar aparência padrão", disabled: !folder.appearance, action: async () => {
            await savePreferences(current => resetLibraryFolderAppearance(current, folderId));
            refreshFolders();
          }},
          { label: "Recortar", disabled: folder.isDefault, action: async () => {
            this._libraryClipboard = { type: "folder", folderId, mode: "move" };
            notify("info", "Pasta recortada. Use Colar em uma pasta de destino.");
            updateCommandbar();
          }},
          { label: "Copiar", disabled: folder.isDefault, action: async () => {
            this._libraryClipboard = { type: "folder", folderId, mode: "copy" };
            notify("info", "Estrutura da pasta copiada. Os documentos originais não serão duplicados.");
            updateCommandbar();
          }},
          { label: "Colar dentro", disabled: !this._libraryClipboard, action: () => pasteInto(folderId) },
          { separator: true },
          { label: "Mover para raiz", disabled: folder.isDefault, action: async () => {
            await savePreferences(current => moveLibraryFolder(current, folderId, ""));
            refreshFolders(); await render();
          }},
          { label: "Excluir", danger: true, action: async () => {
            const accepted = await confirmLibraryAction("Excluir pasta", "<p>A pasta e suas subpastas serão removidas da organização. Os recursos continuarão na Biblioteca, sem serem apagados.</p>" + (folder.isDefault ? "<p><strong>Atenção:</strong> esta é uma pasta padrão importante do NEXUS. Ela poderá ser restaurada em Verificar integridade; confirme apenas se deseja removê-la agora.</p>" : ""));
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
            this._tabManager.setActiveState(this._state);
            this._tabManager.clearFolderReferences(descendants);
            for (const id of descendants) this._collapsedLibraryFolders.delete(id);
            refreshFolders(); await render();
          }},
          { label: "Propriedades", action: () => showLibraryProperties("Propriedades da pasta", [
            ["Nome", folder.name],
            ["Caminho", getLibraryFolderPath(this._getPreferences(), folderId)],
            ["Tipo", folder.collection || "Pasta da Biblioteca"],
            ["Pasta padrão", folder.isDefault ? "Sim — conteúdo protegido do NEXUS" : "Não"],
            ["Subpastas", normalizeLibraryPreferences(this._getPreferences()).folders.filter(item => item.parentId === folderId).length]
          ])}
        ]);
      });

      const resourceContainer = root.querySelector("[data-library-generic-items]");
      const libraryDropTarget = root.querySelector(".nexus-library-body") ?? resourceContainer;
      const parseFoundryDropPayload = dataTransfer => {
        for (const mime of ["application/x-foundry-document", "text/plain", "application/json"]) {
          const raw = dataTransfer?.getData?.(mime);
          if (!raw || raw.length > 16384) continue;
          try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object") return parsed;
          } catch {}
        }
        return null;
      };
      libraryDropTarget?.addEventListener("dragover", event => {
        const types = Array.from(event.dataTransfer?.types ?? []);
        if (!types.some(type => ["application/x-foundry-document", "text/plain", "application/json"].includes(type))) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
        libraryDropTarget.classList.add("nexus-library-foundry-drop-target");
      });
      libraryDropTarget?.addEventListener("dragleave", event => {
        if (!libraryDropTarget.contains(event.relatedTarget)) libraryDropTarget.classList.remove("nexus-library-foundry-drop-target");
      });
      libraryDropTarget?.addEventListener("drop", async event => {
        const payload = parseFoundryDropPayload(event.dataTransfer);
        if (!payload) return;
        const supportedDocuments = new Set(["Actor", "Item", "Scene", "JournalEntry", "Macro", "Playlist", "RollTable", "Cards"]);
        const rawType = String(payload.documentName ?? payload.type ?? "");
        const uuid = String(payload.uuid ?? "");
        let sourceType = "document";
        let sourceId = uuid;
        if (rawType === "Folder" || uuid.startsWith("Folder.")) {
          const folderId = String(payload.id ?? uuid.replace(/^Folder\./, ""));
          const folder = globalThis.game?.folders?.get?.(folderId);
          if (!folder || !supportedDocuments.has(String(folder.type ?? ""))) {
            event.preventDefault();
            event.stopPropagation();
            libraryDropTarget.classList.remove("nexus-library-foundry-drop-target");
            notify("warn", "A pasta arrastada não contém documentos compatíveis com a Biblioteca.");
            return;
          }
          sourceType = "world-folder";
          sourceId = folderId;
        } else if (!uuid || !supportedDocuments.has(rawType)) {
          event.preventDefault();
          event.stopPropagation();
          libraryDropTarget.classList.remove("nexus-library-foundry-drop-target");
          notify("warn", "Este tipo de documento do Foundry não pode ser copiado para a Biblioteca.");
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        libraryDropTarget.classList.remove("nexus-library-foundry-drop-target");
        try {
          const mode = globalThis.game?.user?.isGM ? "base" : "reference";
          const prepared = await globalThis.game?.nexus?.library?.prepareTransfer?.({
            sourceId: "foundry-library-source",
            destinationId: "nexus-library-content",
            input: { sourceType, sourceId, mode }
          });
          if (!prepared?.planId) throw new Error("O Foundry não conseguiu preparar a transferência.");
          const previewItems = Array.isArray(prepared.destinationPreview?.items) ? prepared.destinationPreview.items : [];
          const visibleItems = previewItems.slice(0, 40).map(item =>
            '<li><strong>' + escapeLibraryHtml(item.name) + '</strong> — ' + escapeLibraryHtml(item.destinationLabel) + '</li>'
          ).join("");
          const accepted = await confirmLibraryAction("Adicionar à Biblioteca", 
            (mode === "copy"
              ? '<p>Será criada uma cópia original no compêndio gerenciado da Biblioteca. O documento de origem permanecerá intacto.</p>'
              : '<p>Será criada uma referência ao documento original. Nenhum documento será duplicado, movido ou alterado.</p>') +
            '<p><strong>' + Number(prepared.compatible ?? 0) + '</strong> documento(s) compatível(is).</p>' +
            '<ul class="nexus-library-import-preview-list">' + visibleItems + '</ul>' +
            (previewItems.length > 40 ? '<p>Mais ' + (previewItems.length - 40) + ' documento(s) serão adicionados.</p>' : '') +
            (prepared.unsupported?.length ? '<p>' + prepared.unsupported.length + ' item(ns) incompatíveis serão ignorados.</p>' : ''));
          if (!accepted) {
            globalThis.game.nexus.library.discardTransfer?.(prepared.planId);
            return;
          }
          const committed = await globalThis.game.nexus.library.commitTransfer(prepared.planId);
          const first = previewItems[0];
          const destinationPath = first?.destinationPath ?? first?.destinationLabel ?? "";
          const destinationFolderId = destinationPath
            ? getLibraryFolderIdByPath(this._getPreferences(), destinationPath)
            : "";
          this._state.smartView = "all";
          this._state.collectionId = "";
          this._state.folder = destinationFolderId;
          syncControlsFromState();
          refreshFolders();
          refreshShortcuts();
          await render();
          notify(committed.failed ? "warn" : "info", committed.message ?? "Transferência adicionada à Biblioteca.");
          if (Array.isArray(committed.failures) && committed.failures.length) {
            notify("warn", committed.failures.slice(0, 5).map(item => item.name + ": " + item.message).join(" · "));
          }
        } catch (error) {
          notify("warn", "Não foi possível adicionar à Biblioteca: " + String(error?.message ?? error));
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
              this._state = normalizeLibraryViewState(next.state, this._state);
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
                  '<select name="source">' + sourceOptions + '</select></label>' +
                  '<label class="nexus-library-dialog-field">Como adicionar' +
                  '<select name="mode"><option value="base">Criar Modelo Base</option>' +
                  '<option value="shared">Criar Modelo Compartilhado</option>' +
                  '<option value="reference">Adicionar Referência</option></select></label>',
                ok: { label: "Analisar importação" },
                rejectClose: false
              });
              if (!selection?.source) return;
              const [sourceType, ...sourceParts] = String(selection.source).split("::");
              const sourceId = sourceParts.join("::");
              const mode = ["base", "shared", "reference"].includes(selection.mode) ? selection.mode : "base";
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
                (mode === "copy"
                  ? '<p>Serão criadas cópias originais nos compêndios gerenciados da Biblioteca. Os documentos de origem permanecerão intactos.</p>'
                  : '<p>Serão criados vínculos com os documentos originais. Nenhum documento será duplicado, movido ou alterado.</p>') +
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

    close(options = {}) {
      if (this._nexusClosePromise) return this._nexusClosePromise;
      const pending = Promise.resolve().then(async () => {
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
        this._explorer?.dispose?.();
        this._explorer = null;
        this._libraryUiController?.abort?.();
        this._libraryUiController = null;
        if (this._searchTimer) clearTimeout(this._searchTimer);
        this._searchTimer = 0;
        const closed = await super.close(options);
        // An obsolete instance must not unregister a replacement that now owns
        // the same logical window id.
        if (this._workspaceRuntime?.applications.get(this._workspaceWindowId) === this) {
          this._workspaceRuntime.applications.delete(this._workspaceWindowId);
        }
        if (globalThis.game?.nexus?.library?.application === this) {
          globalThis.game.nexus.library.application = null;
        }
        return closed;
      });
      this._nexusClosePromise = pending;
      const cleanup = () => { if (this._nexusClosePromise === pending) delete this._nexusClosePromise; };
      void pending.then(cleanup, cleanup);
      return pending;
    }
  };
}
