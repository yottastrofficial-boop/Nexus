import { DEFAULT_LAYOUT, applyScopedTheme } from "../core/theme.js";

const ApplicationV2 = foundry.applications.api.ApplicationV2;
const NexusPanelWindowBase = foundry.applications.api.HandlebarsApplicationMixin(ApplicationV2);

export class NexusPanelWindow extends NexusPanelWindowBase {
  static DEFAULT_OPTIONS = foundry.utils.mergeObject(ApplicationV2.DEFAULT_OPTIONS, {
    classes: ["nexus", "nexus-panel-window"],
    position: { width: 400, height: 600, minWidth: 320, minHeight: 360 },
    window: { frame: true, positioned: true, resizable: true, minimizable: true }
  }, { inplace: false });

  static PARTS = { main: { template: "systems/nexus/templates/actors/panel-window.hbs" } };

  constructor({ sheet, key, panel, title, width, height, left, top }) {
    super({
      id: `nexus-${sheet.id}-${key}`,
      window: { title },
      position: { width, height, left, top }
    });
    this.sheet = sheet;
    this.panelKey = key;
    this.panel = panel;
  }

  async _prepareContext(options = {}) {
    return { panelTitle: this.options.window?.title ?? "NEXUS" };
  }

  close(options = {}) {
    // Fechamento imediato evita a espera longa da animação padrão do ApplicationV2.
    return super.close({ ...options, animate: options.animate ?? false });
  }

  _mountPanel() {
    const content = this.window?.content ?? this.element?.querySelector(".window-content, .application-content");
    if (!content || !this.panel) return;
    applyScopedTheme(this.element, this.sheet?._currentLayout ?? DEFAULT_LAYOUT, { colors: true, windowTokens: true });
    if (this.panel.parentElement !== content) content.replaceChildren(this.panel);
    this.panel.hidden = false;
    this.panel.classList.add("nexus-native-panel-content");
    if (["component", "behavior"].includes(this.panelKey)) {
      const root = this.sheet?.element;
      if (root && this.sheet?._setSelection) this.sheet._setSelection($(root), [...(this.sheet._selectedIds ?? [])]);
    }
  }

  setPanel(panel) {
    if (!panel) return;
    this.panel = panel;
    if (this.rendered) this._mountPanel();
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    // The panel is moved out of the Actor sheet DOM into this independent ApplicationV2 window.
    // Preserve its owning sheet identity so delegated sheet actions can recognize portaled controls.
    this.element?.setAttribute("data-nexus-floating-for", String(this.sheet?.id ?? ""));
    this._mountPanel();
    const content = this.window?.content ?? this.element?.querySelector(".window-content, .application-content");
    if (this._enterContent && this._enterHandler) this._enterContent.removeEventListener("keydown", this._enterHandler, true);
    if (this._escapeHandler && this._escapeWindow) this._escapeWindow.removeEventListener("keydown", this._escapeHandler, true);
    const windowRef = content?.ownerDocument?.defaultView ?? globalThis.window;
    const InputElement = windowRef?.HTMLInputElement ?? globalThis.HTMLInputElement;
    const SelectElement = windowRef?.HTMLSelectElement ?? globalThis.HTMLSelectElement;
    const EventConstructor = windowRef?.Event ?? globalThis.Event;
    this._enterContent = content;
    this._escapeWindow = windowRef;
    this._enterHandler = event => {
      const field = event.target;
      const isEditableField = (typeof InputElement === "function" && field instanceof InputElement)
        || (typeof SelectElement === "function" && field instanceof SelectElement);
      if (event.key !== "Enter" || !isEditableField ||
          !field.closest(".nexus-component-inspector, .nexus-behavior-editor")) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      if (typeof EventConstructor === "function") field.dispatchEvent(new EventConstructor("change", { bubbles: true }));
    };
    this._escapeHandler = event => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const path = event.composedPath?.() ?? [];
      if (!path.includes(this.element) && !this.element?.contains?.(event.target)) return;
      // Popovers e diálogos internos têm prioridade sobre o fechamento da janela.
      if (content?.querySelector(":popover-open, dialog[open]")) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      this.close({ animate: false });
    };
    content?.addEventListener("keydown", this._enterHandler, true);
    windowRef?.addEventListener("keydown", this._escapeHandler, true);
  }

  _onClose(options) {
    if (this._enterContent && this._enterHandler) this._enterContent.removeEventListener("keydown", this._enterHandler, true);
    if (this._escapeHandler && this._escapeWindow) this._escapeWindow.removeEventListener("keydown", this._escapeHandler, true);
    this._enterContent = null;
    this._enterHandler = null;
    this._escapeHandler = null;
    this._escapeWindow = null;
    this.sheet?._onPanelWindowClosed(this.panelKey, this);
    return super._onClose(options);
  }
}
