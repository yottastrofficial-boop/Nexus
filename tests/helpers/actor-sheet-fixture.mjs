// Carrega a NexusActorSheet real com stubs mínimos do Foundry e um DOM falso mínimo.
// Não é o Foundry: ApplicationV2, jQuery, Hooks e Actor são simulações.
import { installMiniDom } from "./mini-dom.mjs";

const STUBBED = ["foundry", "customElements", "HTMLElement", "Hooks", "$", "document", "ui", "requestAnimationFrame"];

class FakeAppV2 {
  static DEFAULT_OPTIONS = {};
  constructor(options) { this.options = options; }
  render() { return Promise.resolve(this); }
  async _onRender() {}
  _onClose() {}
  _getHeaderControls() { return []; }
  async _prepareContext() { return {}; }
}

const makeElement = (text = "") => ({ textContent: text, value: text, style: { width: "" }, matches: () => false, querySelector: () => null, classList: { toggle() {}, add() {} } });

export const createFakeResourceCard = (id, current, max) => {
  const parts = { current: makeElement(current), max: makeElement(max), fill: makeElement() };
  const card = {
    dataset: { id }, parts, classList: { toggle() {}, add() {} },
    querySelector(selector) {
      if (selector.includes(".nexus-resource-values > strong:first-child")) return parts.current;
      if (selector.includes(".nexus-resource-values > strong:last-child")) return parts.max;
      if (selector.includes(".nexus-resource-bar-fill")) return parts.fill;
      return null;
    }
  };
  return card;
};

// Opções: `miniDom` troca o `document` falso pelo mini-DOM real do repositório; `$` injeta o adaptador jQuery.
export const loadActorSheetFixture = async ({ miniDom = false, $: jquery = null } = {}) => {
  const previous = new Map(STUBBED.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const hooks = { callbacks: new Map(), nextId: 1, off: [] };
  const define = (key, value) => Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  define("foundry", {
    applications: { sheets: { ActorSheetV2: FakeAppV2 }, api: { ApplicationV2: FakeAppV2, HandlebarsApplicationMixin: Base => class extends Base {} } },
    utils: { mergeObject: (a, b) => ({ ...a, ...b }), deepClone: value => structuredClone(value), randomID: () => Math.random().toString(36).slice(2, 10) }
  });
  define("customElements", { get: () => null, define() {} });
  define("HTMLElement", class {});
  const dom = miniDom ? installMiniDom() : null;
  if (!dom) define("document", { activeElement: null, querySelectorAll: () => [], querySelector: () => null });
  define("$", jquery ?? (node => [node]));
  define("ui", { notifications: { warn: message => hooks.warnings.push(message) } });
  hooks.warnings = [];
  define("Hooks", {
    on: (name, callback) => { const id = hooks.nextId++; hooks.callbacks.set(id, { name, callback }); return id; },
    off: (name, id) => { hooks.off.push([name, id]); hooks.callbacks.delete(id); }
  });
  define("requestAnimationFrame", callback => callback());
  const { NexusActorSheet } = await import("../../scripts/sheets/actor-sheet-v1.0.0.js");
  const restore = () => {
    dom?.restore();
    for (const [key, descriptor] of previous) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; }
  };
  return { NexusActorSheet, hooks, restore, dom };
};

export const createSheetInstance = (NexusActorSheet, { actor, cards, layoutComponents }) => {
  const root = {
    querySelectorAll(selector) { return selector === ".nexus-component[data-id]" ? cards : []; },
    querySelector: () => null, closest: () => null
  };
  const element = { isConnected: true, querySelector: selector => (selector === ".nexus-sheet" ? root : null) };
  const sheet = Object.create(NexusActorSheet.prototype);
  Object.assign(sheet, { actor, element, _currentLayout: { components: layoutComponents } });
  // Etapas pesadas de _onRender (jQuery, canvas, mídia) ficam fora do escopo deste teste.
  Object.assign(sheet, {
    _migrateLegacyActorData: async () => false, _ensureNexusRulesData: async () => false,
    _syncScopedThemeSurfaces() {}, activateListeners() {}, _bindComponentQuickEdit() {},
    _renderRichMedia() {}, _activateCanvas() {}
  });
  return sheet;
};
