import { readFileSync } from "node:fs";
import { createLibraryApplicationClass } from "../../scripts/library/library-application.js";
import { createEmptyLibraryPreferences, normalizeLibraryPreferences } from "../../scripts/core/library-preferences.js";

const TEMPLATE = readFileSync(new URL("../../templates/library/library.hbs", import.meta.url), "utf8");

/**
 * Monta a janela REAL da Biblioteca. Substitui apenas o que o Foundry fornece:
 * ApplicationV2 (ciclo de vida/`element`) e o registro de provedores (dados).
 * O template é HTML estático (sem expressões Handlebars), então é usado como está.
 */
export const mountLibraryWindow = async ({ document, resources = [], preferences = {}, registryOverrides = {}, beforeRender = null } = {}) => {
  let prefs = normalizeLibraryPreferences({ ...createEmptyLibraryPreferences(), ...preferences });
  const saves = [];
  const calls = { list: [], resolve: [] };
  const registry = {
    async list(args) {
      calls.list.push(args);
      let items = resources;
      if (Array.isArray(args.references) && args.references.length) {
        const wanted = new Set(args.references.map(r => String(r.id).split(":").at(-1)));
        items = resources.filter(item => wanted.has(item.id));
      }
      return { items, total: items.length, hasMore: false, cursor: {}, errors: [] };
    },
    async resolve(reference, resource) { calls.resolve.push(reference.id); return { id: reference.id, name: resource?.name ?? reference.id, data: {} }; },
    ...registryOverrides
  };
  class FakeApplicationV2 {
    constructor(options = {}) { this.options = options; }
    async _prepareContext() { return {}; }
    async _onRender() {}
    async close() { this.closed = true; return this; }
  }
  const Application = createLibraryApplicationClass({
    ApplicationV2: FakeApplicationV2,
    HandlebarsApplicationMixin: Base => class extends Base {},
    registry,
    getPreferences: () => prefs,
    savePreferences: async update => { prefs = normalizeLibraryPreferences(await update(prefs)); saves.push(prefs); return prefs; }
  });
  const application = new Application();
  beforeRender?.(application);
  const render = async () => {
    const root = document.createElement("div");
    root.className = "window-app nexus-library-application";
    root.innerHTML = TEMPLATE;
    document.body.append(root);
    Object.defineProperty(application, "element", { value: root, configurable: true });
    await application._onRender({}, {});
    return root;
  };
  const root = await render();
  return { application, root, render, calls, saves, getPrefs: () => prefs };
};
