import { createLibraryCatalogExplorer } from "../../scripts/library/catalog-explorer.js";
import { createEmptyLibraryPreferences, normalizeLibraryPreferences } from "../../scripts/core/library-preferences.js";

export const makeResource = (id, extra = {}) => ({
  providerId: "nexus-library", id, name: `Recurso ${id}`, kind: "component", type: "component", origin: "nexus",
  reference: { providerId: "nexus-library", collection: "components", id },
  tags: [], capabilities: [],
  ...extra
});
export const keyOf = resource => `${resource.reference.collection}:${resource.id}`;

/**
 * Monta o explorer REAL com DOM mínimo. Só o registro (provedores do Foundry) é substituído:
 * `list` aplica as referências recebidas (visões inteligentes) sobre `resources`.
 */
export const mountExplorer = async ({ document, resources, preferences = {}, smartView = "all", viewMode = "list", resolve } = {}) => {
  const container = document.createElement("div");
  const detail = document.createElement("div");
  document.body.append(container, detail);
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
      return { items: items.slice(0, args.limit ?? 200), total: items.length, hasMore: false, cursor: {}, errors: [] };
    },
    async resolve(reference, resource) {
      calls.resolve.push(reference.id);
      if (resolve) return resolve(reference, resource);
      return { id: reference.id, name: resource?.name ?? reference.id, data: {} };
    }
  };
  const selectionEvents = [];
  const explorer = createLibraryCatalogExplorer({
    registry, container, detail,
    getPreferences: () => prefs,
    savePreferences: async update => { prefs = normalizeLibraryPreferences(await update(prefs)); saves.push(prefs); return prefs; },
    onSelectionChange: keys => selectionEvents.push(keys)
  });
  await explorer.render({ smartView, viewMode });
  return { explorer, container, detail, registry, calls, saves, selectionEvents, getPrefs: () => prefs };
};
export const settle = async (n = 6) => { for (let i = 0; i < n; i += 1) await new Promise(resolve => setImmediate(resolve)); };
