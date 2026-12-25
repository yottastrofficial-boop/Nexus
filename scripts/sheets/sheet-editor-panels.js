const STANDARD_PANEL_SIZE = Object.freeze({ width: 400, height: 600 });
const PANEL_GUTTER = 8;
const VIEWPORT_WIDTH_GUTTER = 32;
const VIEWPORT_HEIGHT_GUTTER = 48;
const PANEL_OFFSET_STEP = 28;

export const SHEET_EDITOR_PANEL_DEFINITIONS = Object.freeze([
  { key: "style", title: "Aparência global", label: "Aparência global", tooltip: "Aparência global", icon: "fa-palette", railOrder: 1, kind: "window" },
  { key: "component", title: "Propriedades", label: "Propriedades", tooltip: "Propriedades do elemento selecionado", icon: "fa-sliders", railOrder: 2, kind: "window" },
  { key: "layers", title: "Organização", label: "Organização", tooltip: "Camadas e organização", icon: "fa-layer-group", railOrder: 3, kind: "window" },
  { key: "library", title: "Biblioteca de elementos", label: "Biblioteca de elementos", tooltip: "Biblioteca de elementos", icon: "fa-book-open", railOrder: 6, kind: "external" },
  { key: "aliases", title: "Estrutura de dados", label: "Estrutura de dados", tooltip: "Estrutura de dados", icon: "fa-diagram-project", railOrder: 4, kind: "window" },
  { key: "settings", title: "Configurações do editor", label: "Configurações do editor", tooltip: "Configurações do editor", icon: "fa-gear", railOrder: 0, kind: "window" },
  { key: "behavior", title: "Comportamento", label: "Comportamento", tooltip: "Comportamento e interações", icon: "fa-bolt", railOrder: 5, kind: "window" }
].map(definition => Object.freeze(definition)));

const PANEL_BY_KEY = new Map(SHEET_EDITOR_PANEL_DEFINITIONS.map(definition => [definition.key, definition]));

export function getSheetEditorPanelDefinition(key) {
  return PANEL_BY_KEY.get(String(key ?? "")) ?? null;
}

export function getSheetEditorPanelKeys() {
  return SHEET_EDITOR_PANEL_DEFINITIONS.map(definition => definition.key);
}

export function getSheetEditorRailPanels() {
  return SHEET_EDITOR_PANEL_DEFINITIONS
    .filter(definition => Number.isFinite(definition.railOrder))
    .sort((left, right) => left.railOrder - right.railOrder);
}

/**
 * Resolve a conventional floating menu position without exceeding the viewport.
 * The Library is intentionally external and keeps its own larger workspace.
 */
export function resolveSheetEditorPanelGeometry(key, viewport = {}, offsetIndex = 0) {
  const definition = getSheetEditorPanelDefinition(key);
  if (!definition || definition.kind !== "window") return null;

  const viewportWidth = Number.isFinite(Number(viewport.width)) && Number(viewport.width) > 0
    ? Number(viewport.width)
    : 1280;
  const viewportHeight = Number.isFinite(Number(viewport.height)) && Number(viewport.height) > 0
    ? Number(viewport.height)
    : 800;
  const width = Math.min(STANDARD_PANEL_SIZE.width, Math.max(1, viewportWidth - VIEWPORT_WIDTH_GUTTER));
  const height = Math.min(STANDARD_PANEL_SIZE.height, Math.max(1, viewportHeight - VIEWPORT_HEIGHT_GUTTER));
  const offset = Math.max(0, Number(offsetIndex) || 0) * PANEL_OFFSET_STEP;
  const maxLeft = Math.max(PANEL_GUTTER, viewportWidth - width - PANEL_GUTTER);
  const maxTop = Math.max(PANEL_GUTTER, viewportHeight - height - PANEL_GUTTER);
  const left = Math.min(maxLeft, Math.max(PANEL_GUTTER, Math.round((viewportWidth - width) / 2 + offset)));
  const top = Math.min(maxTop, Math.max(PANEL_GUTTER, Math.round((viewportHeight - height) / 2 + offset)));

  return { width, height, left, top };
}
