import { applyScopedTheme } from "../core/theme.js";

const getRoot = html => html?.[0] ?? html;

export function activateActorSheetWorkspaceNavigation(sheet, html) {
  const root = getRoot(html);
  if (!root) return;
  const app = root.closest(".application, .window-app, .app");
  if (!app) return;

  const key = String(sheet.id ?? app.id ?? "sheet").replace(/[^a-zA-Z0-9_-]/g, "");
  sheet._nexusWorkspaceNavigationCleanup?.();
  document.querySelector(`[data-nexus-sheet-navigation="${key}"]`)?.remove();

  const librarySource = root.querySelector(".nexus-sheet-library-source");
  const layoutSource = root.querySelector(".nexus-layout-rail");
  const contextSource = root.querySelector("[data-layout-context-menu]");
  if (!librarySource || !layoutSource || !contextSource) return;

  const portal = document.createElement("div");
  portal.className = "nexus-sheet-navigation-portal";
  portal.dataset.nexusSheetNavigation = key;
  applyScopedTheme(portal, sheet._currentLayout ?? {});
  const left = document.createElement("nav");
  left.className = "nexus-sheet-rail nexus-sheet-rail-left";
  left.setAttribute("aria-label", "Ferramentas da ficha");
  const right = document.createElement("nav");
  right.className = "nexus-sheet-rail nexus-sheet-rail-right";
  right.setAttribute("aria-label", "Layouts da ficha");

  const libraryButton = librarySource.querySelector("[data-sheet-library]");
  if (libraryButton) {
    libraryButton.classList.add("nexus-rail-button");
    left.append(libraryButton);
  }
  right.append(...layoutSource.querySelectorAll("[data-layout-id], [data-layout-add]"));
  const tabs = [...right.querySelectorAll("[data-layout-id]")];
  for (const tab of tabs) {
    tab.classList.add("nexus-sheet-rail-button", "nexus-layout-button");
    tab.setAttribute("aria-label", tab.title || tab.textContent.trim());
  }
  const add = right.querySelector("[data-layout-add]");
  if (add) add.classList.add("nexus-sheet-rail-button", "nexus-sheet-add-layout");
  portal.append(left, right, contextSource);
  document.body.append(portal);
  left.hidden = false;
  right.hidden = false;
  contextSource.hidden = true;

  const hideMenu = () => { contextSource.hidden = true; };
  const openLayoutEditor = async id => {
    if (typeof sheet._editLayoutTab === "function") await sheet._editLayoutTab(id);
  };

  portal.addEventListener("click", async event => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    if (!target) return;

    const menuAction = target.closest("[data-layout-menu-action]");
    if (menuAction) {
      event.preventDefault();
      event.stopPropagation();
      const action = menuAction.dataset.layoutMenuAction;
      const targetId = String(contextSource.dataset.layoutTarget ?? "");
      hideMenu();
      if (!targetId) return;
      if (action === "rename" || action === "icon" || action === "properties" || action === "edit") await openLayoutEditor(targetId);
      else if (action === "duplicate") await sheet._duplicateLayout?.(targetId);
      else if (action === "delete") await sheet._removeLayout?.(targetId);
      return;
    }

    if (target.closest("[data-sheet-library]")) {
      event.preventDefault();
      try { await sheet._openUniversalLibrary?.(); }
      catch (error) { globalThis.ui?.notifications?.warn?.(String(error?.message ?? error)); }
      return;
    }

    if (target.closest("[data-layout-add]")) {
      event.preventDefault();
      if (sheet._mode === "config") await sheet._newLayout?.();
      return;
    }

    const tab = target.closest("[data-layout-id]");
    if (tab && right.contains(tab)) {
      event.preventDefault();
      hideMenu();
      await sheet._switchLayout?.(tab.dataset.layoutId);
      return;
    }

    if (!target.closest("[data-layout-context-menu]")) hideMenu();
  });

  portal.addEventListener("contextmenu", event => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const tab = target?.closest?.("[data-layout-id]");
    if (!tab || !right.contains(tab)) return;
    event.preventDefault();
    event.stopPropagation();
    contextSource.dataset.layoutTarget = String(tab.dataset.layoutId ?? "");
    const remove = contextSource.querySelector('[data-layout-menu-action="delete"]');
    if (remove) {
      const protectedLayout = contextSource.dataset.layoutTarget === "principal";
      remove.disabled = protectedLayout;
      remove.title = protectedLayout ? "O layout Principal não pode ser excluído" : "Excluir layout";
    }
    contextSource.hidden = false;
    const width = 228;
    const height = 190;
    contextSource.style.left = `${Math.max(8, Math.min(event.clientX, window.innerWidth - width - 8))}px`;
    contextSource.style.top = `${Math.max(8, Math.min(event.clientY, window.innerHeight - height - 8))}px`;
  });

  portal.addEventListener("keydown", event => {
    if (event.key === "Escape") hideMenu();
  });
  const navigationAbort = new AbortController();
  document.addEventListener("pointerdown", event => {
    if (!portal.contains(event.target)) hideMenu();
  }, { signal: navigationAbort.signal });

  const position = () => {
    if (!app.isConnected || !portal.isConnected) {
      portal.remove();
      return;
    }
    const bounds = app.getBoundingClientRect();
    const computedZ = Number.parseInt(app.style.zIndex || globalThis.getComputedStyle?.(app)?.zIndex || "", 10);
    portal.style.zIndex = String(Math.max(100000, Number.isFinite(computedZ) ? computedZ + 2 : 100000));
    const top = Math.max(8, Math.min(bounds.top + 66, window.innerHeight - 90));
    const leftWidth = 48;
    const rightWidth = 64;
    const leftX = Math.max(6, Math.min(bounds.left - leftWidth - 8, window.innerWidth - leftWidth - 6));
    const rightX = Math.max(6, Math.min(bounds.right + 8, window.innerWidth - rightWidth - 6));
    Object.assign(left.style, { position: "fixed", left: `${leftX}px`, top: `${top}px`, width: `${leftWidth}px`, maxHeight: `${Math.max(120, window.innerHeight - top - 12)}px` });
    Object.assign(right.style, { position: "fixed", left: `${rightX}px`, top: `${top}px`, width: `${rightWidth}px`, maxHeight: `${Math.max(120, window.innerHeight - top - 12)}px` });
  };
  position();
  const refreshPosition = () => requestAnimationFrame(position);
  app.addEventListener("pointerdown", refreshPosition, true);
  app.addEventListener("focusin", refreshPosition, true);
  portal.addEventListener("pointerdown", () => {
    sheet.bringToFront?.();
    refreshPosition();
  }, true);
  window.addEventListener("resize", position);
  window.addEventListener("scroll", position, true);
  sheet._nexusWorkspaceNavigationCleanup = () => {
    app.removeEventListener("pointerdown", refreshPosition, true);
    app.removeEventListener("focusin", refreshPosition, true);
    window.removeEventListener("resize", position);
    window.removeEventListener("scroll", position, true);
    navigationAbort.abort();
    portal.remove();
  };

}
