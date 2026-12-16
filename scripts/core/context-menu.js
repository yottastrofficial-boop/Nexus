const activeMenus = new WeakMap();

export function getUniversalMenuFocusIndex(key, currentIndex, count) {
  if (!Number.isInteger(count) || count <= 0) return -1;
  if (key === "ArrowDown") return currentIndex < 0 ? 0 : (currentIndex + 1) % count;
  if (key === "ArrowUp") return currentIndex < 0 ? count - 1 : (currentIndex - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return -1;
}

/**
 * Shared context-menu renderer for the Library, sheet Canvas and components.
 * Context adapters supply only the actions available for the clicked target.
 */
export function showUniversalContextMenu(event, items = [], {
  documentRef = event?.target?.ownerDocument ?? globalThis.document,
  windowRef = documentRef?.defaultView ?? globalThis.window,
  ariaLabel = "Ações",
  ownerId = null,
  onError = error => globalThis.ui?.notifications?.warn?.(String(error?.message ?? error))
} = {}) {
  if (!documentRef?.body || !event) throw new TypeError("O documento e o evento do menu contextual são obrigatórios.");
  event.preventDefault?.();
  event.stopPropagation?.();

  activeMenus.get(documentRef)?.();
  const previousFocus = documentRef.activeElement;
  const menu = documentRef.createElement("div");
  menu.className = "nexus-universal-context-menu";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", ariaLabel);
  if (ownerId != null) menu.dataset.nexusSheetInteractionOwner = String(ownerId);
  menu.tabIndex = -1;

  const focusableItems = surface => [...surface.querySelectorAll(":scope > .nexus-universal-context-entry > button:not(:disabled)")];
  const closeSubmenus = surface => {
    for (const submenu of surface.querySelectorAll(".nexus-universal-context-submenu")) {
      submenu.hidden = true;
      submenu.parentElement?.querySelector(":scope > button")?.setAttribute("aria-expanded", "false");
    }
  };
  const openSubmenu = button => {
    const submenu = button.parentElement?.querySelector(":scope > .nexus-universal-context-submenu");
    if (!submenu || button.disabled) return false;
    const parentMenu = button.closest('[role="menu"]');
    closeSubmenus(parentMenu);
    submenu.hidden = false;
    button.setAttribute("aria-expanded", "true");
    const rect = submenu.getBoundingClientRect();
    submenu.classList.toggle("opens-left", rect.right > (windowRef?.innerWidth ?? 0) - 8);
    return true;
  };

  const renderItems = (surface, entries) => {
    for (const item of Array.isArray(entries) ? entries : []) {
      if (item?.separator) {
        const separator = documentRef.createElement("div");
        separator.className = "nexus-universal-context-separator";
        separator.setAttribute("role", "separator");
        separator.setAttribute("aria-orientation", "horizontal");
        surface.append(separator);
        continue;
      }
      if (!item || typeof item.label !== "string") continue;
      const wrapper = documentRef.createElement("div");
      wrapper.className = "nexus-universal-context-entry";
      const button = documentRef.createElement("button");
      button.type = "button";
      button.setAttribute("role", "menuitem");
      button.tabIndex = -1;
      button.textContent = item.label;
      button.disabled = item.disabled === true;
      if (item.danger) button.classList.add("is-danger");
      if (Array.isArray(item.children) && item.children.length) {
        button.classList.add("has-submenu");
        button.setAttribute("aria-haspopup", "menu");
        button.setAttribute("aria-expanded", "false");
        const arrow = documentRef.createElement("span");
        arrow.className = "nexus-universal-context-arrow";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "›";
        button.append(arrow);
        const submenu = documentRef.createElement("div");
        submenu.className = "nexus-universal-context-menu nexus-universal-context-submenu";
        submenu.setAttribute("role", "menu");
        submenu.setAttribute("aria-label", item.label);
        submenu.hidden = true;
        wrapper.append(button, submenu);
        renderItems(submenu, item.children);
        button.addEventListener("pointerenter", () => openSubmenu(button));
        button.addEventListener("click", () => {
          if (submenu.hidden) {
            openSubmenu(button);
            focusableItems(submenu)[0]?.focus();
          } else {
            submenu.hidden = true;
            button.setAttribute("aria-expanded", "false");
          }
        });
      } else {
        wrapper.append(button);
        button.addEventListener("click", async () => {
          cleanup();
          try { await item.action?.(); }
          catch (error) { onError?.(error); }
        });
      }
      surface.append(wrapper);
    }
  };

  renderItems(menu, items);
  const padding = 8;
  const width = 236;
  const height = Math.min(520, Math.max(80, (windowRef?.innerHeight ?? 720) - padding * 2));
  menu.style.position = "fixed";
  menu.style.zIndex = "100000";
  menu.style.maxHeight = height + "px";
  menu.style.overflow = "visible";
  menu.style.left = Math.max(padding, Math.min(Number(event.clientX) || padding, (windowRef?.innerWidth ?? 1280) - width - padding)) + "px";
  menu.style.top = Math.max(padding, Math.min(Number(event.clientY) || padding, (windowRef?.innerHeight ?? 720) - height - padding)) + "px";
  documentRef.body.append(menu);

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    menu.remove();
    documentRef.removeEventListener("pointerdown", onPointerDown, true);
    documentRef.removeEventListener("keydown", onKeyDown, true);
    if (activeMenus.get(documentRef) === cleanup) activeMenus.delete(documentRef);
    if (previousFocus?.isConnected) previousFocus.focus();
  };
  const onPointerDown = nextEvent => {
    if (!menu.contains(nextEvent.target)) cleanup();
  };
  const onKeyDown = nextEvent => {
    if (nextEvent.key === "Escape") {
      nextEvent.preventDefault();
      cleanup();
      return;
    }
    if (nextEvent.key === "Tab") {
      cleanup();
      return;
    }
    const activeMenu = nextEvent.target?.closest?.('[role="menu"]');
    if (nextEvent.key === "ArrowRight") {
      const button = nextEvent.target?.closest?.("button.has-submenu");
      if (button && openSubmenu(button)) {
        nextEvent.preventDefault();
        const submenu = button.parentElement.querySelector(":scope > .nexus-universal-context-submenu");
        focusableItems(submenu)[0]?.focus();
      }
      return;
    }
    if (nextEvent.key === "ArrowLeft" && activeMenu && activeMenu !== menu) {
      nextEvent.preventDefault();
      activeMenu.hidden = true;
      const parent = activeMenu.parentElement?.querySelector(":scope > button");
      parent?.setAttribute("aria-expanded", "false");
      parent?.focus();
      return;
    }
    if (!activeMenu) return;
    const buttons = focusableItems(activeMenu);
    const nextIndex = getUniversalMenuFocusIndex(nextEvent.key, buttons.indexOf(documentRef.activeElement), buttons.length);
    if (nextIndex < 0) return;
    nextEvent.preventDefault();
    buttons[nextIndex]?.focus();
  };

  activeMenus.set(documentRef, cleanup);
  documentRef.addEventListener("pointerdown", onPointerDown, true);
  documentRef.addEventListener("keydown", onKeyDown, true);
  focusableItems(menu)[0]?.focus();
  return cleanup;
}
