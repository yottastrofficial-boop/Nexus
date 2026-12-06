/**
 * Presentation metadata for the sheet's rebuilt floating tool navigation.
 * Panel lifecycle and dimensions remain owned by sheet-tool-registry.js.
 */
const items = [
  { key: "settings", label: "Configurações", title: "Configurações do editor", icon: "fa-solid fa-gear", panelKey: "settings" },
  { key: "style", label: "Aparência", title: "Aparência global", icon: "fa-solid fa-palette", panelKey: "style" },
  { key: "component", label: "Propriedades", title: "Propriedades", icon: "fa-solid fa-sliders", panelKey: "component" },
  { key: "library", label: "Biblioteca", title: "Biblioteca Universal", icon: "fa-solid fa-book-open", action: "library" },
  { key: "layers", label: "Camadas", title: "Organização", icon: "fa-solid fa-layer-group", panelKey: "layers" },
  { key: "aliases", label: "Dados", title: "Estrutura de dados", icon: "fa-solid fa-diagram-project", panelKey: "aliases" },
  **
 * Presentation metadata for the sheet's rebuilt floating tool navigation.
 * Panel lifecycle and dimensions remain owned by sheet-tool-registry.js.
 */
const items = [
  { key: "settings", label: "Configurações", title: "Configurações do editor", icon: "fa-solid fa-gear", panelKey: "settings" },
  { key: "style", label: "Aparência", title: "Aparência global", icon: "fa-solid fa-palette", panelKey: "style" },
  { key: "component", label: "Propriedades", title: "Propriedades", icon: "fa-solid fa-sliders", panelKey: "component" },
  { key: "library", label: "Biblioteca", title: "Biblioteca Universal", icon: "fa-solid fa-book-open", action: "library" },
  { key: "layers", label: "Camadas", title: "Organização", icon: "fa-solid fa-layer-group", panelKey: "layers" },
  { key: "aliases", label: "Dados", title: "Estrutura de dados", icon: "fa-solid fa-diagram-project", panelKey: "aliases" },
  { key: "behavior", label: "Comportamento", title: "Comportamento", icon: "fa-solid fa-bolt", panelKey: "behavior" }
];

export const SHEET_TOOL_NAVIGATION = Object.freeze(items.map(item => Object.freeze({ ...item })));
