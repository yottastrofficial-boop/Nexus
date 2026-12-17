import { normalizeLibraryPreferences } from "../core/library-preferences.js";
import { getVisibleBreadcrumbIndices } from "./library-breadcrumb-layout.js";

/**
 * Navigation state and history controls for the Universal Library Explorer.
 * The application supplies persistence/render callbacks; this controller owns
 * only location semantics, breadcrumbs and navigation buttons.
 */
export function createLibraryNavigationController({
  root,
  breadcrumbs = root?.querySelector?.("[data-library-breadcrumbs]"),
  getState,
  setState,
  getPreferences,
  tabManager,
  normalizeState,
  getOperation = () => null,
  refreshFolders = () => {},
  refreshCollections = () => {},
  refreshShortcuts = () => {},
  syncControlsFromState = () => {},
  render,
  renderOperation = () => {}
} = {}) {
  if (!root || typeof getState !== "function" || typeof setState !== "function" ||
      typeof getPreferences !== "function" || !tabManager || typeof render !== "function") {
    throw new TypeError("O controlador de navegação exige estado, preferências, abas e renderização.");
  }

  const currentLocation = () => {
    const state = getState();
    return {
      smartView: state.smartView,
      folder: state.folder,
      collectionId: state.collectionId
    };
  };

  const getTabTitle = (state = getState()) => {
    const preferences = normalizeLibraryPreferences(getPreferences());
    if (state.folder) return preferences.folders.find(folder => folder.id === state.folder)?.name ?? "Pasta";
    if (state.smartView === "favorites") return "Favoritos";
    if (state.smartView === "recent") return "Recentes";
    if (state.smartView === "collection") return preferences.collections.find(item => item.id === state.collectionId)?.name ?? "Conjunto";
    if (state.smartView === "shortcut") return preferences.shortcuts.find(item => item.id === state.collectionId)?.name ?? "Atalho";
    return "Biblioteca";
  };

  const updateTabTitle = () => tabManager.renameActive(getTabTitle());

  let resizeObserver = null;
  let observedBreadcrumbs = null;
  let fitCurrentBreadcrumbs = () => {};

  const renderBreadcrumbs = () => {
    if (!breadcrumbs) return;
    const documentRef = breadcrumbs.ownerDocument ?? globalThis.document;
    if (!documentRef?.createElement) return;
    const state = getState();
    const preferences = normalizeLibraryPreferences(getPreferences());
    breadcrumbs.replaceChildren();
    const crumbNodes = [];

    const navigate = async location => {
      setState({ ...getState(), ...location });
      const operation = getOperation();
      if (operation) operation.selected = location.folder;
      refreshFolders();
      refreshCollections();
      refreshShortcuts();
      await render();
      renderOperation();
    };

    const addCrumb = (label, location, isLast = false, title = label) => {
      const separator = documentRef.createElement("span");
      separator.className = "nexus-library-breadcrumb-separator";
      separator.textContent = "/";
      separator.setAttribute("aria-hidden", "true");
      const button = documentRef.createElement("button");
      button.type = "button";
      button.className = "nexus-library-breadcrumb";
      const textNode = documentRef.createElement("span");
      textNode.textContent = label;
      button.append(textNode);
      button.dataset.libraryBreadcrumbType = location.folder ? "folder" : location.smartView || "library";
      button.title = title;
      button.disabled = isLast;
      button.addEventListener("click", () => navigate(location));
      if (crumbNodes.length) breadcrumbs.append(separator);
      breadcrumbs.append(button);
      crumbNodes.push({ separator, button, location, label });
    };

    const fitBreadcrumbs = () => {
      if (!breadcrumbs.isConnected || !crumbNodes.length) return;
      breadcrumbs.querySelector(".nexus-library-breadcrumb-ellipsis")?.remove();
      breadcrumbs.querySelector(".nexus-library-breadcrumb-overflow-separator")?.remove();
      crumbNodes.forEach((item, index) => {
        item.button.hidden = false;
        item.separator.hidden = index === 0;
      });

      const availableWidth = breadcrumbs.clientWidth || breadcrumbs.getBoundingClientRect?.().width || 0;
      if (!availableWidth) return;
      const widths = crumbNodes.map(item =>
        Math.max(24, item.button.scrollWidth || item.button.getBoundingClientRect?.().width || 24)
      );
      const visibleIndices = getVisibleBreadcrumbIndices(widths, availableWidth);
      if (visibleIndices.length === crumbNodes.length) return;

      const visible = new Set(visibleIndices);
      crumbNodes.forEach((item, index) => {
        item.button.hidden = !visible.has(index);
        item.separator.hidden = index === 0 || !visible.has(index);
      });

      const firstVisibleAfterRoot = visibleIndices.find(index => index > 0) ?? crumbNodes.length - 1;
      const hiddenIndex = Math.max(1, firstVisibleAfterRoot - 1);
      const hiddenCrumb = crumbNodes[hiddenIndex];
      const overflowSeparator = documentRef.createElement("span");
      overflowSeparator.className = "nexus-library-breadcrumb-separator nexus-library-breadcrumb-overflow-separator";
      overflowSeparator.textContent = "/";
      overflowSeparator.setAttribute("aria-hidden", "true");
      const ellipsis = documentRef.createElement("button");
      ellipsis.type = "button";
      ellipsis.className = "nexus-library-breadcrumb nexus-library-breadcrumb-ellipsis";
      ellipsis.textContent = "…";
      ellipsis.title = crumbNodes.filter((item, index) => !visible.has(index)).map(item => item.label).join(" / ");
      ellipsis.setAttribute("aria-label", "Acessar níveis intermediários do caminho até " + hiddenCrumb.label);
      ellipsis.addEventListener("click", () => navigate(hiddenCrumb.location));
      const rootButton = crumbNodes[0].button;
      breadcrumbs.insertBefore(overflowSeparator, rootButton.nextSibling);
      breadcrumbs.insertBefore(ellipsis, overflowSeparator.nextSibling);
    };

    const rootLocation = { smartView: "all", folder: "", collectionId: "" };
    const chain = [];
    let folder = preferences.folders.find(item => item.id === state.folder);
    const seen = new Set();
    while (folder && !seen.has(folder.id) && chain.length < 64) {
      seen.add(folder.id);
      chain.unshift(folder);
      folder = folder.parentId ? preferences.folders.find(item => item.id === folder.parentId) : null;
    }
    const fullPath = ["Biblioteca", ...chain.map(item => item.name)].join(" / ");
    addCrumb("Biblioteca", rootLocation, !state.folder && state.smartView === "all", fullPath);
    if (state.smartView !== "all") {
      addCrumb(getTabTitle({ ...state, folder: "" }), {
        smartView: state.smartView,
        folder: "",
        collectionId: state.collectionId
      }, !state.folder, fullPath);
    }
    chain.forEach((item, index) =>
      addCrumb(item.name, { smartView: "all", folder: item.id, collectionId: "" }, index === chain.length - 1, fullPath)
    );

    fitCurrentBreadcrumbs = fitBreadcrumbs;
    fitBreadcrumbs();
    const ResizeObserverClass = documentRef.defaultView?.ResizeObserver ?? globalThis.ResizeObserver;
    if (typeof ResizeObserverClass === "function") {
      if (!resizeObserver) resizeObserver = new ResizeObserverClass(() => fitCurrentBreadcrumbs());
      if (observedBreadcrumbs !== breadcrumbs) {
        if (observedBreadcrumbs) resizeObserver.unobserve?.(observedBreadcrumbs);
        resizeObserver.observe(breadcrumbs);
        observedBreadcrumbs = breadcrumbs;
      }
    }
  };

  const syncNavigationButtons = () => {
    const back = root.querySelector("[data-library-history-back]");
    const forward = root.querySelector("[data-library-history-forward]");
    const up = root.querySelector("[data-library-history-up]");
    if (back) back.disabled = !tabManager.canBack();
    if (forward) forward.disabled = !tabManager.canForward();
    const currentFolder = normalizeLibraryPreferences(getPreferences()).folders.find(folder => folder.id === getState().folder);
    if (up) up.disabled = !currentFolder;
  };

  const applyHistoryLocation = async (location, state = null) => {
    if (!location) return;
    if (state && typeof state === "object") setState(normalizeState ? normalizeState(state, getState()) : state);
    else setState({ ...getState(), ...location });
    tabManager.setActiveState(getState());
    syncControlsFromState();
    refreshFolders();
    refreshCollections();
    refreshShortcuts();
    await render();
  };

  const bindHistoryControls = () => {
    root.querySelector("[data-library-history-back]")?.addEventListener("click", () =>
      applyHistoryLocation(tabManager.back(), tabManager.getHistoryState()));
    root.querySelector("[data-library-history-forward]")?.addEventListener("click", () =>
      applyHistoryLocation(tabManager.forward(), tabManager.getHistoryState()));
    root.querySelector("[data-library-history-up]")?.addEventListener("click", async () => {
      const preferences = normalizeLibraryPreferences(getPreferences());
      const folder = preferences.folders.find(item => item.id === getState().folder);
      if (!folder) return;
      setState({ ...getState(), folder: folder.parentId || "", smartView: "all", collectionId: "" });
      refreshFolders();
      refreshCollections();
      refreshShortcuts();
      await render();
    });
  };

  return Object.freeze({
    currentLocation,
    getTabTitle,
    updateTabTitle,
    renderBreadcrumbs,
    syncNavigationButtons,
    applyHistoryLocation,
    bindHistoryControls,
    dispose() {
      resizeObserver?.disconnect?.();
      resizeObserver = null;
      observedBreadcrumbs = null;
    }
  });
}
