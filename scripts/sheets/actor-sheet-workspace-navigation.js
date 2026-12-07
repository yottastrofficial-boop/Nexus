import { applyScopedTheme } from "../core/theme.js";
import { getCanvasInteractionOwnerId } from "../core/canvas-interaction-boundary.js";

const getRoot = html => html?.[0] ?? html;

/** Restore nodes temporarily moved into the floating navigation portal. */
export function restoreWorkspaceNavigationNodes(snapshots = []) {
  // Reverse order preserves sibling order even when moved nodes were adjacent.
  for (const snapshot of [...snapshots].reverse()) {
    const { node, parent, nextSibling } = snapshot ?? {};
    if (!node || !parent) continue;
    if (nextSibling?.parentNode === parent) parent.insertBefore(node, nextSibling);
    else parent.append(node);
  }
}

export function activateActorSheetWorkspaceNavigation(sheet, html) {
  const root = getRoot(html);
  if (!root) return;
  const app = root.closest(".application, .window-app, .app")
    ?? sheet.element?.closest?.(".application, .window-app, .app")
    ?? root.parentElement
    ?? root;

  const key = getCanvasInteractionOwnerId(sheet, root, app);
  sheet._nexusWorkspaceNavigationCleanup?.();
  sheet._nexusWorkspaceNavigationCleanup = null;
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
  const layoutNodes = [...layoutSource.querySelectorAll("[data-layout-id], [data-layout-add]")];
  // Keep the original DOM positions so a later sheet render can rebuild the rails.
  const movedNodePositions = [libraryButton, ...layoutNodes, contextSource]
    .filter(Boolean)
    .map(node => ({ node, parent: node.parentNode, nextSibling: node.nextSibling }));
  if (libraryButton) {
    libraryButton.classList.add("nexus-rail-button");
    left.append(libraryButton);
  }

  // As ações de composição ficam no mesmo trilho flutuante das ferramentas da ficha.
  let groupButton = null;
  let ungroupButton = null;
  if (sheet._mode === "config") {
    const createCanvasAction = (action, label, icon) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "nexus-sheet-rail-button nexus-canvas-group-action";
      button.dataset.canvasGroupAction = action;
      button.title = label;
      button.setAttribute("aria-label", label);
      button.innerHTML = '<i class="' + icon + '" aria-hidden="true"></i><span>' + label + '</span>';
      return button;
    };
    groupButton = createCanvasAction("group", "Agrupar", "fa-solid fa-object-group");
    ungroupButton = createCanvasAction("ungroup", "Desagrupar", "fa-solid fa-object-ungroup");
    left.append(groupButton, ungroupButton);
  }
  right.append(...layoutNodes);
  const tabs = [...right.querySelectorAll("[data-layout-id]")];
  for (const tab of tabs) {
    tab.classList.add("nexus-sheet-rail-button", "nexus-layout-button");
    tab.setAttribute("aria-label", tab.title || tab.textContent.trim());
  }
  const add = right.querySelector("[data-layout-add]");
  if (add) add.classList.add("nexus-sheet-rail-button", "nexus-sheet-add-layout");
  portal.append(left, right, contextSource);
  // Mount the controls inside this Foundry application. A body-level portal can
  // be painted underneath ApplicationV2 top-layer windows despite a large z-index.
  const originalAppPosition = app.style.position;
  const appPosition = globalThis.getComputedStyle?.(app)?.position;
  const adjustedAppPosition = appPosition === "static";
  if (adjustedAppPosition) app.style.position = "relative";
  app.append(portal);
  left.hidden = false;
  right.hidden = false;
  contextSource.hidden = true;

  const hideMenu = () => { contextSource.hidden = true; };
  const canUngroupSelection = () => {
    if (sheet._selectedGroupId) return true;
    const selected = new Set([...(sheet._selectedIds ?? [])].map(String));
    return (sheet._activeGroups ?? []).some(group => {
      const descendants = sheet._groupHierarchy?.descendants?.get(String(group.id)) ?? [];
      return descendants.length >= 2 && descendants.every(id => selected.has(String(id)));
    });
  };
  const refreshCanvasActionState = () => {
    if (!groupButton || !ungroupButton) return;
    groupButton.disabled = (sheet._selectedIds?.size ?? 0) < 2;
    ungroupButton.disabled = !canUngroupSelection();
  };
  root.addEventListener("nexus:selection-change", refreshCanvasActionState);
  refreshCanvasActionState();
  const openLayoutEditor = async id => {
    if (typeof sheet._editLayoutTab === "function") await sheet._editLayoutTab(id);
  };

  portal.addEventListener("click", async event => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    if (!target) return;

    const canvasAction = target.closest("[data-canvas-group-action]");
    if (canvasAction && left.contains(canvasAction)) {
      event.preventDefault();
      event.stopPropagation();
      if (sheet._mode !== "config") return;
      try {
        if (canvasAction.dataset.canvasGroupAction === "group") {
          if ((sheet._selectedIds?.size ?? 0) < 2) {
            globalThis.ui?.notifications?.warn?.("Selecione pelo menos dois componentes para criar um grupo.");
            return;
          }
          await sheet._groupSelection(root);
        } else if (canvasAction.dataset.canvasGroupAction === "ungroup") {
          if (!canUngroupSelection()) {
            globalThis.ui?.notifications?.warn?.("Selecione um grupo completo para desagrupá-lo.");
            return;
          }
          await sheet._ungroupSelection(root);
        }
      } catch (error) {
        globalThis.ui?.notifications?.warn?.(String(error?.message ?? error));
      }
      refreshCanvasActionState();
      return;
    }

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
      if (sheet._nexusWorkspaceNavigationCleanup) sheet._nexusWorkspaceNavigationCleanup();
      else {
        contextSource.hidden = true;
        restoreWorkspaceNavigationNodes(movedNodePositions);
        portal.remove();
      }
      return;
    }
    const bounds = app.getBoundingClientRect();
    const computedZ = Number.parseInt(app.style.zIndex || globalThis.getComputedStyle?.(app)?.zIndex || "", 10);
    const width = app.clientWidth || bounds.width;
    const height = app.clientHeight || bounds.height;
    portal.style.position = "absolute";
    portal.style.inset = "0";
    portal.style.width = "100%";
    portal.style.height = "100%";
    portal.style.zIndex = String(Math.max(100000, Number.isFinite(computedZ) ? computedZ + 2 : 100000));
    const top = Math.max(8, Math.min(66, height - 90));
    const leftWidth = 48;
    const rightWidth = 64;
    const rightX = Math.max(8, width - rightWidth - 8);
    Object.assign(left.style, { position: "absolute", left: "8px", top: `${top}px`, width: `${leftWidth}px`, maxHeight: `${Math.max(120, height - top - 12)}px` });
    Object.assign(right.style, { position: "absolute", left: `${rightX}px`, top: `${top}px`, width: `${rightWidth}px`, maxHeight: `${Math.max(120, height - top - 12)}px` });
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
    root.removeEventListener("nexus:selection-change", refreshCanvasActionState);
    app.removeEventListener("pointerdown", refreshPosition, true);
    app.removeEventListener("focusin", refreshPosition, true);
    window.removeEventListener("resize", position);
    window.removeEventListener("scroll", position, true);
    navigationAbort.abort();
    contextSource.hidden = true;
    restoreWorkspaceNavigationNodes(movedNodePositions);
    portal.remove();
    if (adjustedAppPosition && app.style.position === "relative") app.style.position = originalAppPosition;
  };

}
