/**
 * Canonical metadata for the six editor panels hosted in independent
 * ApplicationV2 windows. The Universal Library is a separate application.
 */
const tools = [
  { key: "style", title: "Aparência global", width: 400, height: 600 },
  { key: "component", title: "Propriedades", width: 400, height: 600 },
  { key: "layers", title: "Organização", width: 400, height: 600 },
  { key: "aliases", title: "Estrutura de dados", width: 400, height: 600 },
  { key: "settings", title: "Configurações do editor", width: 400, height: 600 },
  { key: "behavior", title: "Comportamento", width: 400, height: 600 }
];

export const SHEET_TOOL_REGISTRY = Object.freeze(tools.map(tool => Object.freeze({ ...tool })));

export const SHEET_TOOL_PANEL_KEYS = Object.freeze(SHEET_TOOL_REGISTRY.map(tool => tool.key));

export const SHEET_TOOL_PANEL_TITLES = Object.freeze(Object.fromEntries(
  SHEET_TOOL_REGISTRY.map(tool => [tool.key, tool.title])
));

export const SHEET_TOOL_PANEL_SIZES = Object.freeze(Object.fromEntries(
  SHEET_TOOL_REGISTRY.map(tool => [tool.key, Object.freeze([tool.width, tool.height])])
));
