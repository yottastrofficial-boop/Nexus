/**
 * Desktop behavior adapter for the NEXUS floating editor windows.
 *
 * The existing Workspace model owns window/tab identity and the existing
 * Foundry session adapter persists its snapshot. This module only adapts those
 * contracts to the already-created ApplicationV2 panel windows.
 */
const PANEL_KEYS = Object.freeze([
  "style", "component", "layers", "library", "aliases", "settings", "behavior"
]);

const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));
const clone = value => value && typeof value === "object" ? { ...value } : {};

export function createNexusDesktopWindowController({
  workspace,
  session,
  documentRef = globalThis.document,
  windowRef = globalThis.window,
  getProfile = () => "plasma",
  panelTitles = {}
} = {}) {
  if (!workspace || typeof workspace.getWindows !== "function" ||
      typeof workspace.createWindow !== "function" ||
      typeof workspace.createTab !== "function" ||
      typeof workspace.getActiveTab !== "function" ||
      typeof workspace.setTabState !== "function") {
    throw new TypeError("O ambiente desktop exige o Workspace do NEXUS.");
  }
  if (!session || typeof session.restore !== "function" || typeof session.save !== "function") {
    throw new TypeError("O ambiente desktop exige o gerenciador de sessão do Foundry.");
  }
  if (!documentRef?.createElement || !windowRef) {
    throw new TypeError("O ambiente desktop exige um documento e uma janela válidos.");
  }

  const attached = new Map();
  const minimized = new Map();
  let taskbar = null;
  let readyPromise = null;

  const windowIdFor = key => "panel-" + String(key);
  const getTab = key => workspace.getActiveTab(windowIdFor(key));
  const getState = key => clone(getTab(key)?.state);
  const writeState = (key, patch) => {
    const tab = getTab(key);
    if (!tab) return false;
    return workspace.setTabState(tab.id, { ...clone(tab.state), ...clone(patch) });
  };
  const persist = async () => {
    try { await session.save(); }
    catch (error) { globalThis.console?.warn?.("NEXUS | Não foi possível salvar a sessão do ambiente desktop.", error); }
  };
  const ensurePanelRecord = key => {
    const id = windowIdFor(key);
    let record = workspace.getWindows().find(item => item.id === id);
    if (!record) record = workspace.createWindow({ id, title: panelTitles[key] ?? "Ferramenta NEXUS" });
    if (!record.tabIds.length) {
      workspace.createTab({
        windowId: id,
        type: "editor-panel",
        title: panelTitles[key] ?? "Ferramenta NEXUS",
        state: { panelKey: key, open: false, minimized: false, geometry: null, restoreGeometry: null }
      });
    }
    return workspace.getActiveTab(id);
  };
  const ready = () => {
    if (!readyPromise) {
      readyPromise = (async () => {
        try { await session.restore(); }
        catch (error) { globalThis.console?.warn?.("NEXUS | A sessão anterior do ambiente desktop não pôde ser restaurada.", error); }
        for (const key of PANEL_KEYS) ensurePanelRecord(key);
        return true;
      })();
    }
    return readyPromise;
  };
  const readGeometry = instance => {
    const rect = instance?.element?.getBoundingClientRect?.();
    if (!rect || !Number.isFinite(rect.width) || rect.width <= 0) return null;
    return {
      left: Math.round(rect.left),
      top: Math.round(rect.top),
      width: Math.round(rect.width),
      height: Math.round(rect.height)
    };
  };
  const applyGeometry = (instance, geometry) => {
    if (!instance || !geometry) return false;
    const width = clamp(geometry.width, 260, Math.max(260, windowRef.innerWidth - 16));
    const height = clamp(geometry.height, 180, Math.max(180, windowRef.innerHeight - 16));
    const position = {
      left: clamp(geometry.left, 0, Math.max(0, windowRef.innerWidth - width)),
      top: clamp(geometry.top, 0, Math.max(0, windowRef.innerHeight - height)),
      width,
      height
    };
    if (typeof instance.setPosition === "function") instance.setPosition(position);
    else if (instance.element) Object.assign(instance.element.style, {
      left: position.left + "px",
      top: position.top + "px",
      width: position.width + "px",
      height: position.height + "px"
    });
    return true;
  };
  const saveGeometry = async (key, instance, patch = {}) => {
    const geometry = readGeometry(instance) ?? getState(key).geometry;
    writeState(key, { geometry, ...patch });
    await persist();
  };
  const focus = instance => {
    if (!instance || instance.element?.hidden) return;
    documentRef.querySelectorAll?.(".nexus-window-active").forEach(element => {
      element.classList.remove("nexus-window-active");
    });
    instance.element?.classList?.add("nexus-window-active");
    instance.bringToFront?.();
    instance.element?.focus?.({ preventScroll: true });
  };
  const renderTaskbar = () => {
    if (!taskbar) return;
    taskbar.replaceChildren();
    for (const [key, instance] of minimized) {
      const button = documentRef.createElement("button");
      button.type = "button";
      button.className = "nexus-desktop-taskbar-item";
      button.dataset.desktopRestore = key;
      button.textContent = panelTitles[key] ?? key;
      button.title = "Restaurar " + (panelTitles[key] ?? key);
      button.addEventListener("click", () => void restore(key, instance));
      taskbar.append(button);
    }
    taskbar.hidden = minimized.size === 0;
  };
  const ensureTaskbar = () => {
    if (!taskbar) {
      taskbar = documentRef.createElement("nav");
      taskbar.className = "nexus-desktop-taskbar";
      taskbar.setAttribute("aria-label", "Janelas minimizadas");
    }
    return taskbar;
  };
  const minimize = async (key, instance) => {
    if (!instance?.element) return;
    await saveGeometry(key, instance, { open: true, minimized: true });
    instance.element.hidden = true;
    instance.element.dataset.nexusMinimized = "true";
    minimized.set(key, instance);
    renderTaskbar();
  };
  const restore = async (key, instance) => {
    if (!instance?.element) return;
    instance.element.hidden = false;
    delete instance.element.dataset.nexusMinimized;
    minimized.delete(key);
    renderTaskbar();
    const state = getState(key);
    if (state.maximized) applyGeometry(instance, { left: 8, top: 8, width: windowRef.innerWidth - 16, height: windowRef.innerHeight - 16 });
    else applyGeometry(instance, state.geometry);
    focus(instance);
    workspace.activateWindow?.(windowIdFor(key));
    await saveGeometry(key, instance, { open: true, minimized: false });
  };
  const toggleMaximize = async (key, instance, maximizeButton) => {
    const state = getState(key);
    if (state.maximized) {
      applyGeometry(instance, state.restoreGeometry ?? state.geometry);
      writeState(key, { maximized: false, restoreGeometry: null });
      if (maximizeButton) maximizeButton.setAttribute("aria-label", "Maximizar janela");
    } else {
      const geometry = readGeometry(instance);
      if (!geometry) return false;
      writeState(key, { geometry, restoreGeometry: geometry, maximized: true });
      applyGeometry(instance, {
        left: 8, top: 8,
        width: windowRef.innerWidth - 16,
        height: windowRef.innerHeight - 16
      });
      if (maximizeButton) maximizeButton.setAttribute("aria-label", "Restaurar tamanho da janela");
    }
    await saveGeometry(key, instance, { maximized: !state.maximized });
  };
  const snapToZone = async (key, instance, x, y) => {
    if (String(getProfile()) !== "tiling") return false;
    const edge = 22;
    const width = windowRef.innerWidth;
    const height = windowRef.innerHeight;
    let geometry = null;
    if (x <= edge && y <= edge) geometry = { left: 8, top: 8, width: width / 2 - 12, height: height / 2 - 12 };
    else if (x >= width - edge && y <= edge) geometry = { left: width / 2 + 4, top: 8, width: width / 2 - 12, height: height / 2 - 12 };
    else if (x <= edge && y >= height - edge) geometry = { left: 8, top: height / 2 + 4, width: width / 2 - 12, height: height / 2 - 12 };
    else if (x >= width - edge && y >= height - edge) geometry = { left: width / 2 + 4, top: height / 2 + 4, width: width / 2 - 12, height: height / 2 - 12 };
    else if (x <= edge) geometry = { left: 8, top: 8, width: width / 2 - 12, height: height - 16 };
    else if (x >= width - edge) geometry = { left: width / 2 + 4, top: 8, width: width / 2 - 12, height: height - 16 };
    else if (y <= edge) geometry = { left: 8, top: 8, width: width - 16, height: height - 16 };
    if (!geometry) return;
    applyGeometry(instance, geometry);
    await saveGeometry(key, instance, { maximized: false, restoreGeometry: null });
    return true;
  };

  const api = {
    ready,
    setPortal(portal) {
      const bar = ensureTaskbar();
      if (bar.parentElement !== documentRef.body) documentRef.body?.append(bar);
      renderTaskbar();
    },
    getGeometry(key) {
      const state = getState(key);
      return state.maximized
        ? { left: 8, top: 8, width: windowRef.innerWidth - 16, height: windowRef.innerHeight - 16 }
        : state.geometry;
    },
    getOpenPanelKeys() {
      return PANEL_KEYS.filter(key => {
        const state = getState(key);
        return state.open === true;
      });
    },
    async attach(key, instance) {
      await ready();
      ensurePanelRecord(key);
      if (!instance?.element) return false;
      const previous = attached.get(key);
      if (previous?.element === instance.element) return true;
      previous?.controller?.abort();
      const controller = new AbortController();
      attached.set(key, { element: instance.element, controller });
      const signal = controller.signal;
      const header = instance.element.querySelector(".window-header");
      if (!instance.element.querySelector(".nexus-desktop-resize-handles")) {
        const resizeLayer = documentRef.createElement("div");
        resizeLayer.className = "nexus-desktop-resize-handles";
        for (const direction of ["n", "s", "e", "w", "ne", "nw", "se", "sw"]) {
          const handle = documentRef.createElement("button");
          handle.type = "button";
          handle.className = "nexus-desktop-resize-handle " + direction;
          handle.dataset.desktopResize = direction;
          handle.setAttribute("aria-label", "Redimensionar janela " + direction);
          handle.addEventListener("pointerdown", event => {
            event.preventDefault();
            event.stopPropagation();
            const geometry = readGeometry(instance);
            if (!geometry) return;
            resizeState = { direction, startX: event.clientX, startY: event.clientY, geometry };
            instance.bringToFront?.();
          }, { signal });
          resizeLayer.append(handle);
        }
        instance.element.append(resizeLayer);
      }
      if (header && !header.querySelector(".nexus-desktop-window-controls")) {
        const controls = documentRef.createElement("div");
        controls.className = "nexus-desktop-window-controls";
        const minimizeButton = documentRef.createElement("button");
        minimizeButton.type = "button";
        minimizeButton.className = "nexus-desktop-window-control";
        minimizeButton.dataset.desktopAction = "minimize";
        minimizeButton.setAttribute("aria-label", "Minimizar janela");
        minimizeButton.title = "Minimizar";
        minimizeButton.textContent = "—";
        const maximizeButton = documentRef.createElement("button");
        maximizeButton.type = "button";
        maximizeButton.className = "nexus-desktop-window-control";
        maximizeButton.dataset.desktopAction = "maximize";
        maximizeButton.setAttribute("aria-label", "Maximizar janela");
        maximizeButton.title = "Maximizar";
        maximizeButton.textContent = "□";
        minimizeButton.addEventListener("click", event => {
          event.preventDefault();
          event.stopPropagation();
          void minimize(key, instance);
        }, { signal });
        maximizeButton.addEventListener("click", event => {
          event.preventDefault();
          event.stopPropagation();
          void toggleMaximize(key, instance, maximizeButton);
        }, { signal });
        controls.append(minimizeButton);
        controls.append(maximizeButton);
        const nativeControls = header.querySelector(".window-controls, .window-header-controls");
        if (nativeControls) header.insertBefore(controls, nativeControls);
        else header.append(controls);
      }
      let pointer = null;
      let resizeState = null;
      documentRef.addEventListener("pointermove", event => {
        if (!resizeState) return;
        const { direction, startX, startY, geometry } = resizeState;
        const dx = event.clientX - startX;
        const dy = event.clientY - startY;
        let { left, top, width, height } = geometry;
        if (direction.includes("e")) width = clamp(geometry.width + dx, 260, Math.max(260, windowRef.innerWidth - geometry.left - 8));
        if (direction.includes("s")) height = clamp(geometry.height + dy, 180, Math.max(180, windowRef.innerHeight - geometry.top - 8));
        if (direction.includes("w")) {
          width = clamp(geometry.width - dx, 260, Math.max(260, geometry.left + geometry.width - 8));
          left = geometry.left + geometry.width - width;
        }
        if (direction.includes("n")) {
          height = clamp(geometry.height - dy, 180, Math.max(180, geometry.top + geometry.height - 8));
          top = geometry.top + geometry.height - height;
        }
        applyGeometry(instance, { left, top, width, height });
      }, { signal, capture: true });
      header?.addEventListener("pointerdown", event => {
        if (event.target?.closest?.("button, input, select, a")) return;
        pointer = { x: event.clientX, y: event.clientY };
      }, { signal });
      documentRef.addEventListener("pointerup", event => {
        if (resizeState) {
          resizeState = null;
          void saveGeometry(key, instance, { open: true, minimized: false, maximized: false, restoreGeometry: null });
          return;
        }
        if (!pointer) return;
        const moved = Math.abs(event.clientX - pointer.x) + Math.abs(event.clientY - pointer.y) > 4;
        pointer = null;
        // Wait until Foundry's own drag handler has committed the final window
        // position; the capture phase would otherwise persist the old bounds.
        queueMicrotask(() => {
          if (attached.get(key)?.element !== instance.element) return;
          if (moved && String(getProfile()) === "tiling") {
            void snapToZone(key, instance, event.clientX, event.clientY).then(snapped => {
              if (!snapped) return saveGeometry(key, instance, {
                open: true, minimized: false, maximized: false, restoreGeometry: null
              });
            });
          } else void saveGeometry(key, instance, {
          open: true, minimized: false,
          ...(moved ? { maximized: false, restoreGeometry: null } : {})
        });
        });
      }, { signal, capture: true });
      instance.element.addEventListener("pointerdown", () => {
        workspace.activateWindow?.(windowIdFor(key));
        focus(instance);
      }, { signal });
      const state = getState(key);
      const maximizeButton = header?.querySelector(".nexus-desktop-window-controls")?.children?.[1];
      if (state.maximized) maximizeButton?.setAttribute("aria-label", "Restaurar tamanho da janela");
      if (state.geometry) applyGeometry(instance, this.getGeometry(key));
      if (state.minimized) {
        instance.element.hidden = true;
        instance.element.dataset.nexusMinimized = "true";
        minimized.set(key, instance);
        renderTaskbar();
      } else {
        instance.element.hidden = false;
        delete instance.element.dataset.nexusMinimized;
      }
      writeState(key, { open: true });
      await persist();
      return true;
    },
    async restorePanel(key, instance) { return restore(key, instance); },
    async onClose(key, instance) {
      await saveGeometry(key, instance, { open: false, minimized: false });
      const entry = attached.get(key);
      if (entry?.element === instance?.element) {
        entry.controller.abort();
        attached.delete(key);
      }
      minimized.delete(key);
      renderTaskbar();
      writeState(key, { open: false, minimized: false });
      await persist();
    },
    async saveAll() {
      for (const [key, entry] of attached) {
        const instance = entry.element?.hidden ? null : entry.element;
        if (instance) writeState(key, { geometry: readGeometry({ element: instance }), open: true });
      }
      await persist();
    },
    dispose() {
      for (const entry of attached.values()) entry.controller.abort();
      attached.clear();
      minimized.clear();
      taskbar?.remove();
      taskbar = null;
    }
  };

  return api;
}
