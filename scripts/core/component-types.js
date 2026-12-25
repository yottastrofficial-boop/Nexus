export const NEXUS_COMPONENT_GRID_UNIT = 10;

export function normalizeNexusComponentDimension(value, fallback = NEXUS_COMPONENT_GRID_UNIT) {
  const numeric = Number(value);
  const safeValue = Number.isFinite(numeric) && numeric > 0 ? numeric : Number(fallback);
  const base = Number.isFinite(safeValue) && safeValue > 0 ? safeValue : NEXUS_COMPONENT_GRID_UNIT;
  return Math.max(NEXUS_COMPONENT_GRID_UNIT, Math.round(base / NEXUS_COMPONENT_GRID_UNIT) * NEXUS_COMPONENT_GRID_UNIT);
}

/**
 * Canonical component type definitions shared by the sheet adapter and
 * Library transfer validation. Keep this registry data-only.
 */
export const NEXUS_COMPONENTS = Object.freeze({
  token: { label: "Token", namespace: "core.identity.token", w: 100, h: 100, path: "identity.token.img", kind: "token" },
  pv: { label: "PV · Clássico", namespace: "core.resources.health", w: 190, h: 110, path: "resources.pv", kind: "resource" },
  "resource-meter": { label: "Medidor", namespace: "nexus.asset.meter", w: 100, h: 100, path: "", kind: "resource-meter" },
  "text-field": { label: "Campo de texto", namespace: "nexus.asset.text-field", w: 100, h: 100, path: "", kind: "text-field" },
  "button": { label: "Botão", namespace: "nexus.ui.button", w: 140, h: 40, path: "", kind: "sheet-ui" },
  "checkbox": { label: "Caixa de seleção", namespace: "nexus.ui.checkbox", w: 180, h: 40, path: "", kind: "sheet-ui" },
  "switch": { label: "Interruptor", namespace: "nexus.ui.switch", w: 180, h: 40, path: "", kind: "sheet-ui" },
  "combobox": { label: "Combobox", namespace: "nexus.ui.combobox", w: 200, h: 50, path: "", kind: "sheet-ui" },
  "accordion": { label: "Acordeão", namespace: "nexus.ui.accordion", w: 220, h: 120, path: "", kind: "sheet-ui" },
  "icon-button": { label: "Botão de ícone", namespace: "nexus.ui.icon-button", w: 70, h: 40, path: "", kind: "sheet-ui" },
  "button-group": { label: "Grupo de botões", namespace: "nexus.ui.button-group", w: 240, h: 40, path: "", kind: "sheet-ui" },
  "toggle": { label: "Alternador", namespace: "nexus.ui.toggle", w: 180, h: 40, path: "", kind: "sheet-ui" },
  "textarea": { label: "Área de texto", namespace: "nexus.ui.textarea", w: 240, h: 120, path: "", kind: "sheet-ui" },
  "number-field": { label: "Campo numérico", namespace: "nexus.ui.number-field", w: 180, h: 70, path: "", kind: "sheet-ui" },
  "checkbox-group": { label: "Grupo de caixas", namespace: "nexus.ui.checkbox-group", w: 220, h: 120, path: "", kind: "sheet-ui" },
  "radio": { label: "Botão de opção", namespace: "nexus.ui.radio", w: 220, h: 110, path: "", kind: "sheet-ui" },
  "select": { label: "Seletor", namespace: "nexus.ui.select", w: 200, h: 60, path: "", kind: "sheet-ui" },
  "multi-select": { label: "Seleção múltipla", namespace: "nexus.ui.multi-select", w: 220, h: 80, path: "", kind: "sheet-ui" },
  "slider": { label: "Controle deslizante", namespace: "nexus.ui.slider", w: 220, h: 70, path: "", kind: "sheet-ui" },
  "date-picker": { label: "Seletor de data", namespace: "nexus.ui.date-picker", w: 190, h: 60, path: "", kind: "sheet-ui" },
  "time-picker": { label: "Seletor de horário", namespace: "nexus.ui.time-picker", w: 190, h: 60, path: "", kind: "sheet-ui" },
  "color-picker": { label: "Seletor de cor", namespace: "nexus.ui.color-picker", w: 180, h: 60, path: "", kind: "sheet-ui" },
  "file-picker": { label: "Seletor de arquivo", namespace: "nexus.ui.file-picker", w: 240, h: 90, path: "", kind: "sheet-ui" },
  "rating": { label: "Avaliação", namespace: "nexus.ui.rating", w: 180, h: 50, path: "", kind: "sheet-ui" },
  "collapsible": { label: "Seção recolhível", namespace: "nexus.ui.collapsible", w: 240, h: 100, path: "", kind: "sheet-ui" },
  "tabs": { label: "Abas", namespace: "nexus.ui.tabs", w: 280, h: 140, path: "", kind: "sheet-ui" },
  "card": { label: "Cartão", namespace: "nexus.ui.card", w: 240, h: 150, path: "", kind: "sheet-ui" },
  "divider": { label: "Divisor", namespace: "nexus.ui.divider", w: 240, h: 20, path: "", kind: "sheet-ui" },
  "list": { label: "Lista", namespace: "nexus.ui.list", w: 240, h: 150, path: "", kind: "sheet-ui" },
  "tree-view": { label: "Árvore hierárquica", namespace: "nexus.ui.tree-view", w: 240, h: 170, path: "", kind: "sheet-ui" },
  "alert": { label: "Alerta", namespace: "nexus.ui.alert", w: 260, h: 90, path: "", kind: "sheet-ui" },
  "badge": { label: "Indicador", namespace: "nexus.ui.badge", w: 110, h: 40, path: "", kind: "sheet-ui" },
  "chip": { label: "Etiqueta", namespace: "nexus.ui.chip", w: 120, h: 40, path: "", kind: "sheet-ui" },
  "progress": { label: "Barra de progresso", namespace: "nexus.ui.progress", w: 220, h: 50, path: "", kind: "sheet-ui" },
  "spinner": { label: "Carregamento", namespace: "nexus.ui.spinner", w: 140, h: 60, path: "", kind: "sheet-ui" },
  "skeleton": { label: "Esqueleto", namespace: "nexus.ui.skeleton", w: 220, h: 90, path: "", kind: "sheet-ui" },
  "tooltip": { label: "Dica flutuante", namespace: "nexus.ui.tooltip", w: 160, h: 50, path: "", kind: "sheet-ui" },
  "popover": { label: "Popover", namespace: "nexus.ui.popover", w: 200, h: 80, path: "", kind: "sheet-ui" },
  "dropdown-menu": { label: "Menu suspenso", namespace: "nexus.ui.dropdown-menu", w: 180, h: 50, path: "", kind: "sheet-ui" },
  "dialog": { label: "Diálogo", namespace: "nexus.ui.dialog", w: 280, h: 160, path: "", kind: "sheet-ui" },
  "drawer": { label: "Painel lateral", namespace: "nexus.ui.drawer", w: 260, h: 180, path: "", kind: "sheet-ui" },
  "breadcrumb": { label: "Trilha de navegação", namespace: "nexus.ui.breadcrumb", w: 280, h: 40, path: "", kind: "sheet-ui" },
  "pagination": { label: "Paginação", namespace: "nexus.ui.pagination", w: 240, h: 40, path: "", kind: "sheet-ui" },
  "stepper": { label: "Etapas", namespace: "nexus.ui.stepper", w: 280, h: 100, path: "", kind: "sheet-ui" },
  "avatar": { label: "Avatar", namespace: "nexus.ui.avatar", w: 80, h: 80, path: "", kind: "sheet-ui" },
  "image": { label: "Imagem", namespace: "nexus.ui.image", w: 180, h: 140, path: "", kind: "sheet-ui" },
  "typography": { label: "Texto", namespace: "nexus.ui.typography", w: 240, h: 80, path: "", kind: "sheet-ui" },
  "search-field": { label: "Campo de busca", namespace: "nexus.ui.search-field", w: 220, h: 60, path: "", kind: "sheet-ui" },
  "password-field": { label: "Campo de senha", namespace: "nexus.ui.password-field", w: 200, h: 60, path: "", kind: "sheet-ui" },
  "email-field": { label: "Campo de e-mail", namespace: "nexus.ui.email-field", w: 220, h: 60, path: "", kind: "sheet-ui" },
  "url-field": { label: "Campo de endereço web", namespace: "nexus.ui.url-field", w: 240, h: 60, path: "", kind: "sheet-ui" },
  "segmented-control": { label: "Controle segmentado", namespace: "nexus.ui.segmented-control", w: 240, h: 50, path: "", kind: "sheet-ui" },
  "switch-group": { label: "Grupo de interruptores", namespace: "nexus.ui.switch-group", w: 220, h: 130, path: "", kind: "sheet-ui" },
  "date-range-picker": { label: "Seletor de período", namespace: "nexus.ui.date-range-picker", w: 260, h: 60, path: "", kind: "sheet-ui" },
  "calendar": { label: "Calendário", namespace: "nexus.ui.calendar", w: 260, h: 250, path: "", kind: "sheet-ui" },
  "timeline": { label: "Linha do tempo", namespace: "nexus.ui.timeline", w: 240, h: 180, path: "", kind: "sheet-ui" },
  "statistic": { label: "Estatística", namespace: "nexus.ui.statistic", w: 160, h: 90, path: "", kind: "sheet-ui" },
  "metric": { label: "Métrica", namespace: "nexus.ui.metric", w: 160, h: 90, path: "", kind: "sheet-ui" },
  "empty-state": { label: "Estado vazio", namespace: "nexus.ui.empty-state", w: 240, h: 140, path: "", kind: "sheet-ui" },
  "callout": { label: "Destaque informativo", namespace: "nexus.ui.callout", w: 260, h: 100, path: "", kind: "sheet-ui" },
  "toolbar": { label: "Barra de ferramentas", namespace: "nexus.ui.toolbar", w: 260, h: 50, path: "", kind: "sheet-ui" },
  "menu-bar": { label: "Barra de menus", namespace: "nexus.ui.menu-bar", w: 280, h: 50, path: "", kind: "sheet-ui" },
  "carousel": { label: "Carrossel", namespace: "nexus.ui.carousel", w: 280, h: 180, path: "", kind: "sheet-ui" },
  "code-block": { label: "Bloco de código", namespace: "nexus.ui.code-block", w: 280, h: 140, path: "", kind: "sheet-ui" },
  "key-value": { label: "Pares de propriedades", namespace: "nexus.ui.key-value", w: 240, h: 140, path: "", kind: "sheet-ui" },
  "command-menu": { label: "Menu de comandos", namespace: "nexus.ui.command-menu", w: 240, h: 120, path: "", kind: "sheet-ui" },
  "table": { label: "Tabela", namespace: "nexus.asset.table", w: 100, h: 100, path: "", kind: "table" },
  "asset-text": { label: "Texto", namespace: "nexus.asset.text", w: 180, h: 60, path: "", kind: "asset-text" },
  "asset-value": { label: "Valor", namespace: "nexus.asset.value", w: 120, h: 80, path: "", kind: "asset-value" },
  "asset-field": { label: "Campo", namespace: "nexus.asset.field", w: 180, h: 80, path: "", kind: "asset-field" },
  "asset-meter": { label: "Indicador", namespace: "nexus.asset.meter.generic", w: 220, h: 80, path: "", kind: "asset-meter" },
  "asset-table": { label: "Tabela", namespace: "nexus.asset.table.generic", w: 260, h: 180, path: "", kind: "asset-table" },
  "asset-notes": { label: "Anotações", namespace: "nexus.asset.notes", w: 240, h: 160, path: "", kind: "asset-notes" },
  "asset-image": { label: "Imagem", namespace: "nexus.asset.image", w: 120, h: 120, path: "", kind: "asset-image" },
  "asset-link": { label: "Link", namespace: "nexus.asset.link", w: 180, h: 50, path: "", kind: "asset-link" },
  "universal-card": { label: "Cartão universal", namespace: "nexus.library.card.universal", w: 220, h: 120, path: "", kind: "universal-card" },
  "sheet-name": { label: "Nome do personagem", namespace: "nexus.sheet.identity.name", w: 300, h: 70, path: "name", kind: "sheet-element", variant: "name" },
  "sheet-level": { label: "Nível", namespace: "nexus.sheet.progression.level", w: 100, h: 70, path: "identity.level", kind: "sheet-element", variant: "level" },
  "sheet-lineage": { label: "Linhagem", namespace: "nexus.sheet.identity.lineage", w: 180, h: 70, path: "identity.lineage", kind: "sheet-element", variant: "lineage" },
  "sheet-physiognomy": { label: "Fisionomia", namespace: "nexus.sheet.identity.physiognomy", w: 180, h: 70, path: "", kind: "sheet-element", variant: "physiognomy" },
  "sheet-legacy": { label: "Legado", namespace: "nexus.sheet.identity.legacy", w: 180, h: 70, path: "identity.legacy", kind: "sheet-element", variant: "legacy" },
  "sheet-resource": { label: "Indicador – Barra", namespace: "nexus.sheet.resource.bar", w: 220, h: 60, path: "", kind: "sheet-element", variant: "resource" },
  "sheet-derived": { label: "Indicador compacto", namespace: "nexus.sheet.derived", w: 110, h: 50, path: "", kind: "sheet-element", variant: "derived" },
  "sheet-attribute": { label: "Card de atributo", namespace: "nexus.sheet.attribute", w: 100, h: 90, path: "", kind: "sheet-element", variant: "attribute" },
  "sheet-skill": { label: "Linha de perícia", namespace: "nexus.sheet.skill.row", w: 250, h: 40, path: "", kind: "sheet-element", variant: "skill" },
  "sheet-skill-group": { label: "Grupo de perícias", namespace: "nexus.sheet.skill.group", w: 260, h: 180, path: "", kind: "sheet-element", variant: "skill-group" },
  "sheet-proficiency": { label: "Marcador de proficiência", namespace: "nexus.sheet.skill.proficiency", w: 40, h: 40, path: "", kind: "sheet-element", variant: "proficiency" },
  "sheet-action-attack": { label: "Espaço de ataque", namespace: "nexus.sheet.action.attack", w: 220, h: 110, path: "", kind: "sheet-element", variant: "action-attack" },
  "sheet-action-general": { label: "Espaço de ação", namespace: "nexus.sheet.action.general", w: 220, h: 110, path: "", kind: "sheet-element", variant: "action-general" },
  "sheet-action-reaction": { label: "Espaço de reação", namespace: "nexus.sheet.action.reaction", w: 220, h: 110, path: "", kind: "sheet-element", variant: "action-reaction" },
  "sheet-section": { label: "Cabeçalho de seção", namespace: "nexus.sheet.section.heading", w: 280, h: 40, path: "", kind: "sheet-element", variant: "section" },
  "pv-bar": { label: "PV · Barra", namespace: "core.resources.health", w: 250, h: 80, path: "resources.pv", kind: "resource-bar" },
  "pv-ring": { label: "PV · Circular", namespace: "core.resources.health", w: 130, h: 130, path: "resources.pv", kind: "resource-ring" },
  pm: { label: "PM · Clássico", namespace: "core.resources.mana", w: 150, h: 100, path: "resources.pm", kind: "resource" },
  "pm-bar": { label: "PM · Barra", namespace: "core.resources.mana", w: 250, h: 80, path: "resources.pm", kind: "resource-bar" },
  pe: { label: "PE · Clássico", namespace: "core.resources.energy", w: 150, h: 100, path: "resources.pe", kind: "resource" },
  "pe-bar": { label: "PE · Barra", namespace: "core.resources.energy", w: 250, h: 80, path: "resources.pe", kind: "resource-bar" },
  defense: { label: "Defesa", namespace: "core.combat.defense", w: 150, h: 90, path: "combat.defense.value", kind: "number" },
  movement: { label: "Movimento", namespace: "core.combat.movement", w: 150, h: 90, path: "combat.movement.value", kind: "number" },
  desl: { label: "DESL", namespace: "core.combat.desl", w: 120, h: 90, path: "combat.movement.value", kind: "number" },
  ddr: { label: "DdR", namespace: "core.combat.ddr", w: 120, h: 90, path: "recovery.count.value", kind: "number" },
  mb: { label: "MB", namespace: "core.combat.mb", w: 120, h: 90, path: "progression.mb.value", kind: "number" },
  // Deprecated scalar nucleus components remain registered only for old saved layouts.
  body: { label: "Corpo (legado)", namespace: "core.attributes.body", w: 130, h: 90, path: "attributes.body", kind: "number", deprecated: true },
  mind: { label: "Mente (legado)", namespace: "core.attributes.mind", w: 130, h: 90, path: "attributes.mind", kind: "number", deprecated: true },
  soul: { label: "Alma (legado)", namespace: "core.attributes.soul", w: 130, h: 90, path: "attributes.soul", kind: "number", deprecated: true },
  name: { label: "Nome", namespace: "core.identity.name", w: 210, h: 80, path: "name", kind: "name" },
  level: { label: "Nível", namespace: "core.progression.level", w: 110, h: 80, path: "identity.level", kind: "number" },
  lineage: { label: "Linhagem", namespace: "core.identity.lineage", w: 170, h: 80, path: "identity.lineage", kind: "text" },
  legacy: { label: "Legado", namespace: "core.identity.legacy", w: 170, h: 80, path: "identity.legacy", kind: "text" },
  notes: { label: "Anotações", namespace: "core.notes", w: 260, h: 150, path: "notes", kind: "text" },
  "custom-card": { label: "Card personalizado", namespace: "nexus.custom.card", w: 220, h: 120, kind: "custom" }
});


/**
 * Saved component dimensions use whole CSS pixels. The placement grid must
 * never quantize a component's width or height during save/load normalization.
 */
export function normalizeNexusComponentPixelDimension(value, fallback = 100) {
  const numeric = Number(value);
  const safeValue = Number.isFinite(numeric) && numeric > 0 ? numeric : Number(fallback);
  const base = Number.isFinite(safeValue) && safeValue > 0 ? safeValue : 100;
  return Math.max(1, Math.round(base));
}
