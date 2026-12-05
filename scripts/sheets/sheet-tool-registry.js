/**
 * Canonical metadata for the tools exposed by the Actor Sheet workspace rail.
 *
 * Keep panel identity/order separate from rail order: the Inspector's three
 * entry points share one ApplicationV2 window, while retaining their own tabs.
 */
const tools = [
  { key: "style", title: "Aparência global", width: 400, height: 600, railOrder: 1, iconClass: "fa-solid fa-palette" },
  { key: "component", title: "Propriedades", width: 400, height: 600, railOrder: 2, iconClass: "fa-solid fa-sliders" },
  { key: "layers", title: "Organização", width: 400, height: 600, railOrder: 4, iconClass: "fa-solid fa-layer-group" },
  { key: "library", title: "Biblioteca de elementos", width: 900, height: 600, railOrder: 3, iconClass: "fa-solid fa-book-open" },
  { key: "aliases", title: "Estrutura de dados", width: 400, height: 600, railOrder: 5, iconClass: "fa-solid fa-diagram-project" },
  { key: "settings", title: "Configurações do editor", width: 400, height: 600, railOrder: 0, iconClass: "fa-solid fa-gear" },
  { key: "behavior", title: "Comportamento", width: 900, height: 600, railOrder: 6, iconClass: "fa-solid fa-bolt" }
];

export const SHEET_TOOL_REGISTRY = Object.freeze(tools.map(tool => Object.freeze({ ...tool })));

export const SHEET_TOOL_PANEL_KEYS = Object.freeze(SHEET_TOOL_REGISTRY.map(tool => tool.key));

export const SHEET_TOOL_PANEL_TITLES = Object.freeze(Object.fromEntries(
  SHEET_TOOL_REGISTRY.map(tool => [tool.key, tool.title])
));

export const SHEET_TOOL_PANEL_SIZES = Object.freeze(Object.fromEntries(
  SHEET_TOOL_REGISTRY.map(tool => [tool.key, Object.freeze([tool.width, tool.height])])
));

export const SHEET_TOOL_RAIL_MARKUP = [...SHEET_TOOL_REGISTRY]
  .sort((left, right) => left.railOrder - right.railOrder)
  .map(tool => `<button type="button" data-floating-panel="${tool.key}" title="${tool.title}" aria-label="${tool.title}"><i class="${tool.iconClass}" aria-hidden="true"></i></button>`)
  .join("\n          ");
