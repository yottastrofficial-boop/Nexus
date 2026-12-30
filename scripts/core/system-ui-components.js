/**
 * NEXUS System UI component catalog.
 *
 * This catalog is intentionally separate from sheet-ui-components.js:
 * it describes the Foundry/NEXUS application interface, not actor-sheet
 * widgets or RPG data. Definitions are declarative and contain no executable
 * markup, callbacks, CSS, or Foundry documents.
 */

const freeze = value => {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const child of Object.values(value)) freeze(child);
  return value;
};

const option = (values, defaultValue) => ({ type: "enum", values, default: defaultValue });
const bool = defaultValue => ({ type: "boolean", default: defaultValue });
const text = defaultValue => ({ type: "string", default: defaultValue });
const color = defaultValue => ({ type: "color", default: defaultValue });
const number = (min, max, defaultValue) => ({ type: "number", min, max, default: defaultValue });


/**
 * Classification of every catalog prop (schema 7).
 *
 * role "style"    -> visual value that takes part in the inheritance cascade
 *                    (variant > component > family > global > catalog default).
 * role "behavior" -> content, state, structure or capability. It never enters the
 *                    visual cascade; it keeps living in component-level options only.
 * group           -> tool group of the Studio (colors, dimensions, spacing, borders,
 *                    effects, content, structure, state, behavior).
 * global          -> optional global token a style prop may inherit from. Props without
 *                    it skip the global level (no artificial inheritance).
 *
 * The classification is by real purpose, not by name; `reason` records why.
 * `variant` is a behavior prop on purpose: it chooses which variant scope a
 * presentation uses, so making it cascade would be circular.
 */
export const SYSTEM_UI_PROP_CLASSIFICATION = Object.freeze({
  color: { role: "style", group: "colors", reason: "Semantic color slot applied to the component surface." },
  customColor: { role: "style", group: "colors", reason: "Concrete color used when color is custom." },
  size: { role: "style", group: "dimensions", reason: "Visual scale default; a variant may override it." },
  borderRadius: { role: "style", group: "borders", global: "layout.radius", reason: "Corner shape; follows the global radius token." },
  cornerRadius: { role: "style", group: "borders", reason: "Corner shape specific to this component; does not inherit the global radius token." },
  shape: { role: "style", group: "borders", reason: "Avatar silhouette: circular, rounded or square." },
  thickness: { role: "style", group: "borders", reason: "Stroke thickness of progress, divider and slider track." },
  padding: { role: "style", group: "spacing", scale: "layout.density", reason: "Inner spacing of surfaces; follows the global density." },
  spacing: { role: "style", group: "spacing", reason: "Gap between grouped items." },
  minWidth: { role: "style", group: "dimensions", reason: "Minimum visual width." },
  minHeight: { role: "style", group: "dimensions", reason: "Minimum visual height." },
  maxWidth: { role: "style", group: "dimensions", reason: "Maximum visual width." },
  width: { role: "style", group: "dimensions", reason: "Visual width (preset or pixels)." },
  height: { role: "style", group: "dimensions", reason: "Visual height." },
  itemHeight: { role: "style", group: "dimensions", reason: "Row height of menu items." },
  fullWidth: { role: "style", group: "dimensions", reason: "Stretches the component to the container width." },
  resize: { role: "style", group: "dimensions", reason: "Resize handle of the text area (CSS resize)." },
  container: { role: "style", group: "structure", reason: "Fill container behind the control; auto follows the variant, so structure needs no variant." },
  border: { role: "style", group: "structure", reason: "Outline around the control; auto follows the variant." },
  tabStyle: { role: "style", group: "structure", reason: "Visual structure of tabs: underline, pill, box or plain text." },
  elevation: { role: "style", group: "effects", reason: "Shadow depth." },
  disableElevation: { role: "style", group: "effects", reason: "Removes the shadow." },
  disableRipple: { role: "style", group: "effects", reason: "Turns the press feedback effect off." },
  variant: { role: "behavior", group: "behavior", reason: "Selects the variant scope; it is the cascade selector, not a cascaded value." },
  orientation: { role: "behavior", group: "structure", reason: "Changes the structure/layout mode of the component." },
  placement: { role: "behavior", group: "structure", reason: "Positioning logic of floating elements." },
  attached: { role: "behavior", group: "structure", reason: "Structural grouping mode of button-group." },
  rows: { role: "behavior", group: "structure", reason: "Number of text lines (content structure)." },
  resizable: { role: "behavior", group: "behavior", reason: "Capability granted to the user." },
  clearable: { role: "behavior", group: "behavior", reason: "Capability of the field." },
  clickable: { role: "behavior", group: "behavior", reason: "Interaction capability." },
  selectable: { role: "behavior", group: "behavior", reason: "Allows the chip to toggle its selected state." },
  removable: { role: "behavior", group: "behavior", reason: "Allows the chip to be dismissed from its preview collection." },
  selected: { role: "behavior", group: "state", reason: "Initial selected state of the chip." },
  allowMultiple: { role: "behavior", group: "behavior", reason: "Defines whether multiple accordion sections may remain expanded." },
  defaultExpanded: { role: "behavior", group: "state", reason: "Initial expanded state of the first preview section." },
  delay: { role: "behavior", group: "behavior", reason: "Timing of the tooltip, not a visual value." },
  disabled: { role: "behavior", group: "state", reason: "Runtime state." },
  loading: { role: "behavior", group: "state", reason: "Runtime state." },
  checked: { role: "behavior", group: "state", reason: "Runtime state." },
  error: { role: "behavior", group: "state", reason: "Runtime state." },
  indeterminate: { role: "behavior", group: "state", reason: "Runtime state." },
  selectedIndex: { role: "behavior", group: "state", reason: "UI state persisted in the profile." },
  value: { role: "behavior", group: "state", reason: "Runtime numeric value of progress or slider." },
  severity: { role: "behavior", group: "state", reason: "Semantic status of the alert." },
  label: { role: "behavior", group: "content", reason: "Text content." },
  src: { role: "behavior", group: "content", reason: "Image source content; validated before being assigned to the preview." },
  alt: { role: "behavior", group: "content", reason: "Accessible description of the represented person or entity." },
  initials: { role: "behavior", group: "content", reason: "Text fallback shown when no valid image is available." },
  min: { role: "behavior", group: "behavior", reason: "Minimum numeric value of the slider range." },
  max: { role: "behavior", group: "behavior", reason: "Maximum numeric value of the slider range." },
  step: { role: "behavior", group: "behavior", reason: "Increment between selectable slider values." },
  showValue: { role: "behavior", group: "structure", reason: "Controls whether the current numeric value is displayed." },
  helperText: { role: "behavior", group: "content", reason: "Text content." },
  placeholder: { role: "behavior", group: "content", reason: "Text content." },
  startIcon: { role: "behavior", group: "content", reason: "Icon content." },
  endIcon: { role: "behavior", group: "content", reason: "Icon content." },
  icon: { role: "behavior", group: "content", reason: "Icon content." },
  tooltip: { role: "behavior", group: "content", reason: "Text content." },
  ariaLabel: { role: "behavior", group: "content", reason: "Accessible name (content)." },
  showAction: { role: "behavior", group: "structure", reason: "Structure toggle." },
  showActions: { role: "behavior", group: "structure", reason: "Structure toggle." },
  showArrow: { role: "behavior", group: "structure", reason: "Structure toggle." },
  showBackdrop: { role: "behavior", group: "structure", reason: "Structure toggle." },
  showClose: { role: "behavior", group: "structure", reason: "Structure toggle." },
  showCloseButton: { role: "behavior", group: "structure", reason: "Structure toggle." },
  showControls: { role: "behavior", group: "structure", reason: "Structure toggle." },
  showDividers: { role: "behavior", group: "structure", reason: "Structure toggle." },
  showFooter: { role: "behavior", group: "structure", reason: "Structure toggle." },
  showHeader: { role: "behavior", group: "structure", reason: "Structure toggle." },
  showIcon: { role: "behavior", group: "structure", reason: "Structure toggle." },
  showIcons: { role: "behavior", group: "structure", reason: "Structure toggle." },
  showIndicator: { role: "behavior", group: "structure", reason: "Structure toggle." },
  showLabel: { role: "behavior", group: "structure", reason: "Structure toggle." },
  showMedia: { role: "behavior", group: "structure", reason: "Structure toggle." }
});

/** Components whose Studio preview needs a dedicated renderer instead of the generic one (inference, E1b validates). */
const CUSTOM_RENDERER_IDS = new Set(["menu", "tabs", "dialog", "popover", "tooltip", "window", "floating-panel", "button-group", "slider"]);
const HTML_TAGS = {
  button: "button", "icon-button": "button", "button-group": "div", chip: "div", avatar: "div", slider: "input", "text-field": "input", textarea: "textarea",
  checkbox: "input", radio: "input", switch: "input", select: "select", panel: "section", card: "article",
  menu: "ul", tabs: "div", dialog: "dialog", popover: "div", tooltip: "div", alert: "div", badge: "span",
  progress: "progress", divider: "hr", window: "div", "floating-panel": "div"
};

/**
 * Value each global token resolves to for the default profile. A style prop only declares `global`
 * when its catalog default equals it: following the token must never change how the default profile
 * renders, and what the Studio reports as "inherited" must be what the adapter really paints.
 */
const GLOBAL_TOKEN_DEFAULTS = Object.freeze({ "layout.radius": 8 });

const classifyProps = props => Object.fromEntries(Object.entries(props).map(([name, schema]) => {
  const meta = SYSTEM_UI_PROP_CLASSIFICATION[name] ?? { role: "behavior", group: "behavior" };
  const classified = { ...schema, role: meta.role, group: meta.group };
  if (meta.global && schema.default === GLOBAL_TOKEN_DEFAULTS[meta.global]) classified.global = meta.global;
  // Scale token (density): the catalog default is multiplied by it; at scale 1 nothing changes.
  if (meta.scale) classified.globalScale = meta.scale;
  return [name, classified];
}));

const define = (id, label, category, description, config = {}) => freeze({
  id,
  label,
  category,
  description,
  slots: config.slots ?? ["root"],
  variants: config.variants ?? ["default"],
  sizes: config.sizes ?? ["small", "medium", "large"],
  states: config.states ?? ["default", "hover", "focus-visible", "active", "disabled"],
  props: classifyProps(config.props ?? {}),
  defaults: config.defaults ?? {},
  customization: config.customization ?? ["colors", "typography", "spacing", "borders", "effects", "css"],
  examples: config.examples ?? [],
  renderer: CUSTOM_RENDERER_IDS.has(id) ? "custom" : "generic",
  html: { tag: HTML_TAGS[id] ?? "div", root: `[data-nexus-system-ui="${id}"]` },
  demo: { variants: config.variants ?? ["default"], defaultVariant: config.props?.variant?.default ?? (config.variants ?? ["default"])[0] }
});

const button = define("button", "Button", "actions",
  "Controle de ação com variantes de ênfase, tamanhos, cores e estados interativos.", {
    slots: ["root", "label", "leading-icon", "trailing-icon", "loader"],
    variants: ["text", "contained", "outlined"],
    sizes: ["small", "medium", "large"],
    states: ["default", "hover", "focus-visible", "active", "disabled", "loading"],
    props: {
      color: option(["primary", "secondary", "success", "warning", "error", "inherit", "custom"], "primary"),
      customColor: color("#78b7e8"),
      size: option(["small", "medium", "large"], "medium"),
      variant: option(["text", "contained", "outlined"], "contained"),
      container: option(["auto", "none", "filled"], "auto"),
      border: option(["auto", "none", "solid"], "auto"),
      fullWidth: bool(false),
      disabled: bool(false),
      loading: bool(false),
      disableElevation: bool(false),
      disableRipple: bool(false),
      startIcon: text(""),
      endIcon: text(""),
      borderRadius: number(0, 32, 8),
      minWidth: number(0, 600, 0),
      minHeight: number(24, 96, 36)
    },
    defaults: { color: "primary", size: "medium", variant: "contained", fullWidth: false },
    customization: ["colors", "typography", "spacing", "dimensions", "borders", "effects", "states", "icons", "css"],
    examples: [
      { id: "basic", label: "Basic button", description: "Comparação das três variantes principais: text, contained e outlined." },
      { id: "text", label: "Text button", description: "Ação de baixa ênfase, sem superfície preenchida." },
      { id: "contained", label: "Contained button", description: "Ação de alta ênfase, com preenchimento e elevação configurável." },
      { id: "outlined", label: "Outlined button", description: "Ação de ênfase intermediária, delimitada por borda." },
      { id: "sizes", label: "Sizes", description: "Comparação dos tamanhos small, medium e large." },
      { id: "colors", label: "Colors", description: "Cores semânticas e cores personalizadas." },
      { id: "states", label: "States", description: "Estados default, hover, focus-visible, active, disabled e loading." },
      { id: "full-width", label: "Full width", description: "Botão que ocupa toda a largura disponível." },
      { id: "icons", label: "Buttons with icons", description: "Ícones iniciais e finais, sem obrigar seu uso." }
    ]
  });

/**
 * User-facing (pt-BR) labels owned by the catalog, so the Studio never keeps its own dictionaries.
 * Every prop name and every enum value of every component must have an entry (enforced by tests).
 */
export const SYSTEM_UI_PROP_LABELS = Object.freeze({
  color: "Cor", customColor: "Cor personalizada", size: "Tamanho", variant: "Variante", fullWidth: "Largura total",
  disabled: "Desativado", loading: "Carregando", disableElevation: "Sem elevação", disableRipple: "Sem efeito de clique",
  container: "Contêiner", border: "Borda", tabStyle: "Estilo das abas", startIcon: "Ícone inicial", endIcon: "Ícone final", borderRadius: "Raio da borda", cornerRadius: "Raio dos cantos",
  minWidth: "Largura mínima", minHeight: "Altura mínima", maxWidth: "Largura máxima", width: "Largura", height: "Altura",
  icon: "Ícone", ariaLabel: "Nome acessível", tooltip: "Dica de contexto", orientation: "Orientação",
  attached: "Botões conectados", spacing: "Espaçamento", thickness: "Espessura", padding: "Espaçamento interno",
  itemHeight: "Altura dos itens", elevation: "Elevação", resize: "Redimensionamento", resizable: "Redimensionável",
  placement: "Posicionamento", delay: "Atraso", clickable: "Cartão acionável", clearable: "Permitir limpar",
  checked: "Selecionado", indeterminate: "Indeterminado", error: "Estado de erro", severity: "Gravidade",
  placeholder: "Texto de exemplo", rows: "Linhas", label: "Rótulo", helperText: "Texto auxiliar", value: "Progresso",
  selectedIndex: "Índice selecionado", min: "Mínimo", max: "Máximo", step: "Passo", showValue: "Exibir valor",
  src: "Imagem (URL)", alt: "Texto alternativo", initials: "Iniciais", shape: "Forma", selectable: "Selecionável",
  removable: "Removível", selected: "Selecionado", allowMultiple: "Permitir vários abertos", defaultExpanded: "Aberto por padrão",
  showHeader: "Exibir cabeçalho", showFooter: "Exibir rodapé", showMedia: "Exibir mídia", showActions: "Exibir ações",
  showIcons: "Exibir ícones", showDividers: "Exibir divisórias", showIndicator: "Exibir indicador", showBackdrop: "Exibir fundo",
  showCloseButton: "Exibir botão fechar", showArrow: "Exibir seta", showIcon: "Exibir ícone", showAction: "Exibir ação",
  showClose: "Exibir fechamento", showLabel: "Exibir valor", showControls: "Exibir controles"
});

export const SYSTEM_UI_CHOICE_LABELS = Object.freeze({
  primary: "Primária", secondary: "Secundária", success: "Sucesso", warning: "Aviso", error: "Erro", inherit: "Herdar",
  custom: "Personalizada", text: "Texto", contained: "Preenchido", outlined: "Contornado", filled: "Preenchido",
  standard: "Padrão", small: "Pequeno", medium: "Médio", large: "Grande", horizontal: "Horizontal", vertical: "Vertical",
  flat: "Plano", elevated: "Elevado", auto: "Automático", solid: "Sólida", underline: "Sublinhado", pill: "Pílula", box: "Caixa", plain: "Só texto", none: "Nenhuma", low: "Baixa", high: "Alta", top: "Acima", right: "Direita",
  bottom: "Abaixo", left: "Esquerda", alert: "Alerta", menu: "Menu", dark: "Escuro", light: "Claro", full: "Total",
  info: "Informação", dot: "Ponto", "full-width": "Largura total", inset: "Recuado", middle: "Centralizado", free: "Livre",
  both: "Ambos", circle: "Círculo", rounded: "Arredondado", square: "Quadrado", separated: "Separado", compact: "Compacto",
  scrollable: "Rolável", linear: "Linear", circular: "Circular", default: "Padrão", horizontalAndVertical: "Ambos"
});

export const getSystemUIPropLabel = name => SYSTEM_UI_PROP_LABELS[name] ?? name;
export const getSystemUIChoiceLabel = value => SYSTEM_UI_CHOICE_LABELS[value] ?? value;

/**
 * Fill and outline of a button, independent of its variant. "auto" keeps what the variant means
 * (contained = filled + solid border, outlined = solid border, text/standard = neither).
 */
export function resolveSystemUIButtonStructure({ variant, container = "auto", border = "auto" } = {}) {
  const filled = container === "auto" ? variant === "contained" : container === "filled";
  const solid = border === "auto" ? variant === "contained" || variant === "outlined" : border === "solid";
  return Object.freeze({ filled, solid });
}

/** Family-wide structure controls shown by the Studio "Estrutura" tab: [familyId, prop]. They edit the family level. */
export const SYSTEM_UI_STRUCTURE_CONTROLS = Object.freeze([
  Object.freeze(["actions", "container"]), Object.freeze(["actions", "border"]), Object.freeze(["navigation", "tabStyle"])
]);

export const SYSTEM_UI_CASCADE_COMPONENT_IDS = Object.freeze([
  "button", "tabs",
  // E6 — approved additions beyond the original 22 components.
  "accordion", "avatar", "slider",
  // E5b — simple renderers validated after the Tabs pilot.
  "icon-button", "panel", "card", "alert", "badge", "progress", "divider",
  // E5c — native input and selection controls.
  "text-field", "textarea", "checkbox", "radio", "switch", "select", "chip",
  // E5d — specialized renderers, following the Tabs pilot.
  "menu", "dialog", "popover", "tooltip", "window", "floating-panel", "button-group"
]);

export const SYSTEM_UI_COMPONENT_CATEGORIES = freeze({
  actions: { label: "Ações", description: "Controles que executam comandos e ações." },
  inputs: { label: "Campos", description: "Controles para entrada e edição de valores." },
  selection: { label: "Seleção", description: "Controles para escolher uma ou mais opções." },
  surfaces: { label: "Superfícies", description: "Painéis, cartões e contêineres da interface." },
  navigation: { label: "Navegação", description: "Menus, abas e navegação contextual." },
  overlays: { label: "Sobreposições", description: "Janelas, diálogos, popovers e dicas." },
  feedback: { label: "Feedback", description: "Alertas, indicadores e estados de operação." },
  structure: { label: "Estrutura", description: "Divisores e elementos de organização visual." }
});

// Agrupamento da árvore do Estúdio, na ordem da navegação do Material UI.
// É só apresentação: a família do cascade continua sendo `category` (chave dos overrides salvos).
export const SYSTEM_UI_NAV_GROUPS = freeze([
  { id: "inputs", label: "Entradas", components: ["button", "button-group", "icon-button", "checkbox", "radio", "select", "slider", "switch", "text-field", "textarea"] },
  { id: "data-display", label: "Exibição de dados", components: ["avatar", "badge", "chip", "divider", "tooltip"] },
  { id: "feedback", label: "Feedback", components: ["alert", "dialog", "progress"] },
  { id: "surfaces", label: "Superfícies", components: ["accordion", "card", "panel", "floating-panel"] },
  { id: "navigation", label: "Navegação", components: ["menu", "tabs"] },
  { id: "utils", label: "Utilitários", components: ["popover", "window"] }
]);

export const SYSTEM_UI_COMPONENTS = freeze({
  button,
  "icon-button": define("icon-button", "Botão de ícone", "actions", "Botão compacto para ações representadas por ícone, com nome acessível e dica opcional.", {
    slots: ["root", "icon", "tooltip"], variants: ["standard", "contained", "outlined", "text"],
    props: {
      color: option(["primary", "secondary", "success", "warning", "error", "custom"], "primary"),
      customColor: color("#78b7e8"),
      size: option(["small", "medium", "large"], "medium"),
      variant: option(["standard", "contained", "outlined", "text"], "standard"),
      container: option(["auto", "none", "filled"], "auto"),
      border: option(["auto", "none", "solid"], "auto"),
      icon: text("＋"),
      ariaLabel: text("Adicionar"),
      tooltip: text("Adicionar"),
      disabled: bool(false),
      borderRadius: number(0, 32, 8),
      minWidth: number(24, 96, 36),
      minHeight: number(24, 96, 36)
    },
    defaults: { color: "primary", size: "medium", variant: "standard", icon: "＋", ariaLabel: "Adicionar", tooltip: "Adicionar" },
    customization: ["colors", "dimensions", "borders", "effects", "states", "icons", "css"],
    examples: [
      { id: "variants", label: "Variantes", description: "Estilos standard, contained, outlined e text." },
      { id: "sizes", label: "Tamanhos", description: "Alvos compactos e confortáveis." },
      { id: "states", label: "Estados", description: "Estados padrão, foco e desativado." },
      { id: "accessibility", label: "Acessibilidade", description: "Nome acessível e dica contextual." }
    ]
  }),
  slider: define("slider", "Slider", "inputs", "Controle de valor numérico em um intervalo.", {
    slots: ["root", "label", "control", "value"],
    sizes: ["small", "medium", "large"],
    states: ["default", "focus-visible", "disabled"],
    props: {
      color: option(["primary", "secondary", "success", "warning", "error", "custom"], "primary"),
      customColor: color("#78b7e8"),
      size: option(["small", "medium", "large"], "medium"),
      thickness: number(1, 12, 4),
      min: number(0, 1000, 0),
      max: number(1, 1000, 100),
      step: number(1, 100, 1),
      value: number(0, 1000, 50),
      showValue: bool(true),
      disabled: bool(false),
      label: text("Valor")
    },
    defaults: { color: "primary", size: "medium", thickness: 4, min: 0, max: 100, step: 1, value: 50, showValue: true, disabled: false, label: "Valor" },
    customization: ["colors", "dimensions", "borders", "states", "css"],
    examples: [
      { id: "basic", label: "Controle numérico", description: "Controle horizontal com valor atual e limites definidos." },
      { id: "sizes", label: "Tamanhos", description: "Trilha e área de interação em três escalas." },
      { id: "states", label: "Estados", description: "Controle habilitado, focado e desabilitado." }
    ]
  }),
  "button-group": define("button-group", "Grupo de botões", "actions", "Agrupa ações relacionadas em uma única unidade visual.", {
    slots: ["root", "item", "separator"],
    variants: ["contained", "outlined", "text"],
    states: ["default", "hover", "focus-visible", "active", "disabled"],
    props: {
      orientation: option(["horizontal", "vertical"], "horizontal"),
      attached: bool(true),
      spacing: number(0, 24, 8),
      size: option(["small", "medium", "large"], "medium"),
      color: option(["primary", "secondary"], "primary"),
      disabled: bool(false),
      fullWidth: bool(false),
      borderRadius: number(0, 32, 8)
    },
    defaults: { orientation: "horizontal", attached: true, spacing: 8, size: "medium", color: "primary", disabled: false, fullWidth: false, borderRadius: 8 },
    customization: ["colors", "dimensions", "spacing", "borders", "effects", "states", "css"],
    examples: [
      { id: "attached", label: "Ações conectadas", description: "Botões unidos com divisórias compartilhadas." },
      { id: "spaced", label: "Ações separadas", description: "Botões independentes com espaçamento uniforme." },
      { id: "vertical", label: "Orientação vertical", description: "Grupo organizado em coluna." },
      { id: "sizes", label: "Tamanhos", description: "Grupos compactos, médios e grandes." }
    ]
  }),
  "text-field": define("text-field", "Text Field", "inputs", "Campo de entrada de texto com label, ajuda, erro e estados.", { slots: ["root", "label", "input", "leading", "trailing", "helper", "error"], variants: ["outlined", "filled", "standard"], states: ["default", "hover", "focus", "disabled", "error", "read-only"], props: { color: option(["primary", "secondary"], "primary"), variant: option(["outlined", "filled", "standard"], "outlined"), size: option(["small", "medium"], "medium"), fullWidth: bool(false), borderRadius: number(0, 32, 6), placeholder: text(""), disabled: bool(false), error: bool(false), label: text("Nome"), helperText: text("Texto auxiliar") },
    examples: [
      { id: "variants", label: "Variantes", description: "Comparação entre outlined, filled e standard." },
      { id: "states", label: "Estados", description: "Campo padrão, focado, desabilitado e com erro." },
      { id: "assist", label: "Ajuda e validação", description: "Label, placeholder, texto auxiliar e mensagem de erro." }
    ]
  }),
  textarea: define("textarea", "Text Area", "inputs", "Campo multilinha com redimensionamento e contador opcional.", { slots: ["root", "label", "control", "helper", "counter"], variants: ["outlined", "filled", "standard"], states: ["default", "hover", "focus", "disabled", "error"], props: { color: option(["primary", "secondary"], "primary"), variant: option(["outlined", "filled", "standard"], "outlined"), size: option(["small", "medium"], "medium"), fullWidth: bool(false), borderRadius: number(0, 32, 6), rows: number(2, 20, 4), resize: option(["none", "vertical", "both"], "vertical"), disabled: bool(false), error: bool(false), label: text("Descrição"), helperText: text("Texto auxiliar") },
    examples: [
      { id: "variants", label: "Variantes", description: "Campos multilinha outlined, filled e standard." },
      { id: "density", label: "Linhas e dimensões", description: "Altura inicial, largura e redimensionamento." },
      { id: "states", label: "Estados", description: "Campo editável, desabilitado e com erro." }
    ]
  }),
  avatar: define("avatar", "Avatar", "surfaces", "Representação visual de uma pessoa ou entidade por imagem ou iniciais.", {
    slots: ["root", "image", "fallback"],
    sizes: ["small", "medium", "large"],
    states: ["default", "image", "fallback"],
    props: {
      src: text(""),
      alt: text("Avatar"),
      initials: text("AN"),
      shape: option(["circle", "rounded", "square"], "circle"),
      size: option(["small", "medium", "large"], "medium"),
      color: option(["primary", "secondary", "success", "warning", "error", "custom"], "primary"),
      customColor: color("#78b7e8")
    },
    defaults: { src: "", alt: "Avatar", initials: "AN", shape: "circle", size: "medium", color: "primary", customColor: "#78b7e8" },
    customization: ["colors", "dimensions", "borders", "states", "css"],
    examples: [
      { id: "image", label: "Imagem", description: "Imagem de pessoa ou entidade com descrição acessível." },
      { id: "fallback", label: "Iniciais", description: "Fallback textual quando não há imagem disponível." },
      { id: "shapes", label: "Formas", description: "Silhuetas circular, arredondada e quadrada." },
      { id: "sizes", label: "Tamanhos", description: "Escalas pequena, média e grande." }
    ]
  }),
  chip: define("chip", "Chip", "selection", "Etiqueta compacta que pode representar uma categoria, uma seleção ou um filtro removível.", {
    slots: ["root", "control", "label", "remove"],
    variants: ["filled", "outlined"],
    sizes: ["small", "medium"],
    states: ["default", "selected", "focus-visible", "disabled"],
    props: {
      variant: option(["filled", "outlined"], "filled"),
      color: option(["primary", "secondary", "success", "warning", "error", "custom"], "primary"),
      customColor: color("#78b7e8"),
      size: option(["small", "medium"], "medium"),
      padding: number(0, 24, 8),
      borderRadius: number(0, 32, 16),
      selectable: bool(true),
      removable: bool(false),
      selected: bool(false),
      disabled: bool(false),
      label: text("Categoria")
    },
    defaults: { variant: "filled", color: "primary", size: "medium", padding: 8, borderRadius: 16, selectable: true, removable: false, selected: false, disabled: false, label: "Categoria" },
    customization: ["colors", "dimensions", "spacing", "borders", "states", "css"],
    examples: [
      { id: "selectable", label: "Selecionável", description: "Pode alternar entre selecionado e não selecionado." },
      { id: "removable", label: "Removível", description: "Pode ser removido da coleção de demonstração." },
      { id: "variants", label: "Variantes", description: "Superfície preenchida ou somente contornada." },
      { id: "states", label: "Estados", description: "Estados padrão, selecionado e desabilitado." }
    ]
  }),
  checkbox: define("checkbox", "Checkbox", "selection", "Controle para seleção independente ou em grupo.", { slots: ["root", "control", "indicator", "label", "helper"], variants: ["standard", "outlined"], states: ["default", "hover", "focus-visible", "checked", "indeterminate", "disabled"], props: { color: option(["primary", "secondary", "success", "error"], "primary"), variant: option(["standard", "outlined"], "standard"), size: option(["small", "medium", "large"], "medium"), checked: bool(false), disabled: bool(false), label: text("Aceito os termos"), helperText: text("") },
    examples: [
      { id: "states", label: "Estados", description: "Desmarcado, marcado, indeterminado e desabilitado." },
      { id: "sizes", label: "Tamanhos", description: "Comparação entre pequeno, médio e grande." },
      { id: "colors", label: "Cores e rótulos", description: "Cores semânticas, label e texto auxiliar." }
    ]
  }),
  radio: define("radio", "Radio", "selection", "Opção exclusiva dentro de um grupo.", { slots: ["root", "control", "indicator", "label"], states: ["default", "hover", "focus-visible", "checked", "disabled"], props: { color: option(["primary", "secondary"], "primary"), size: option(["small", "medium", "large"], "medium"), checked: bool(false), disabled: bool(false), label: text("Opção selecionada") },
    examples: [
      { id: "group", label: "Grupo exclusivo", description: "Opções mutuamente exclusivas com uma seleção ativa." },
      { id: "states", label: "Estados", description: "Opção selecionada, não selecionada e desabilitada." },
      { id: "sizes", label: "Tamanhos", description: "Variações de escala e cor do indicador." }
    ]
  }),
  switch: define("switch", "Switch", "selection", "Alternador binário com trilho e indicador.", { slots: ["root", "track", "thumb", "label"], states: ["default", "hover", "focus-visible", "checked", "disabled"], props: { color: option(["primary", "secondary", "success"], "primary"), size: option(["small", "medium", "large"], "medium"), checked: bool(false), disabled: bool(false), label: text("Ativar recurso") },
    examples: [
      { id: "states", label: "Estados", description: "Alternador desligado, ligado e desabilitado." },
      { id: "sizes", label: "Tamanhos", description: "Trilho e indicador em três escalas." },
      { id: "colors", label: "Cores", description: "Cores primária, secundária e de sucesso." }
    ]
  }),
  select: define("select", "Select", "selection", "Seletor de uma opção com menu suspenso.", { slots: ["root", "label", "trigger", "value", "icon", "menu", "option"], variants: ["outlined", "filled", "standard"], states: ["default", "hover", "focus", "open", "disabled", "error"], props: { color: option(["primary", "secondary"], "primary"), variant: option(["outlined", "filled", "standard"], "outlined"), size: option(["small", "medium"], "medium"), fullWidth: bool(false), borderRadius: number(0, 32, 6), clearable: bool(false), disabled: bool(false), error: bool(false), label: text("Categoria") },
    examples: [
      { id: "variants", label: "Variantes", description: "Seletor outlined, filled e standard." },
      { id: "states", label: "Estados", description: "Seletor fechado, desabilitado e com erro." },
      { id: "clearable", label: "Limpeza e largura", description: "Seleção removível e controle em largura total." }
    ]
  }),
  panel: define("panel", "Painel", "surfaces", "Superfície para agrupar conteúdo e controles relacionados.", {
    slots: ["root", "header", "title", "content", "footer"],
    variants: ["flat", "outlined", "elevated"],
    states: ["default", "hover", "selected", "disabled"],
    props: {
      variant: option(["flat", "outlined", "elevated"], "outlined"),
      padding: number(0, 48, 16),
      borderRadius: number(0, 32, 8),
      elevation: option(["none", "low", "medium", "high"], "none"),
      showHeader: bool(true),
      showFooter: bool(false),
      fullWidth: bool(false)
    },
    defaults: { variant: "outlined", padding: 16, borderRadius: 8, elevation: "none", showHeader: true, showFooter: false, fullWidth: false },
    customization: ["colors", "spacing", "dimensions", "borders", "effects", "states", "css"],
    examples: [
      { id: "variants", label: "Variantes", description: "Superfície plana, contornada e elevada." },
      { id: "spacing", label: "Espaçamento", description: "Controle de padding e raio dos cantos." },
      { id: "structure", label: "Estrutura", description: "Cabeçalho, conteúdo e rodapé opcionais." }
    ]
  }),
  accordion: define("accordion", "Acordeão", "surfaces", "Seções expansíveis para organizar conteúdo relacionado em uma única superfície.", {
    slots: ["root", "item", "trigger", "indicator", "content"],
    variants: ["standard", "separated"],
    states: ["default", "expanded", "focus-visible", "disabled"],
    props: {
      variant: option(["standard", "separated"], "standard"),
      padding: number(0, 32, 12),
      spacing: number(0, 24, 0),
      cornerRadius: number(0, 32, 8),
      allowMultiple: bool(true),
      defaultExpanded: bool(true)
    },
    defaults: { variant: "standard", padding: 12, spacing: 0, cornerRadius: 8, allowMultiple: true, defaultExpanded: true },
    customization: ["colors", "spacing", "dimensions", "borders", "states", "css"],
    examples: [
      { id: "standard", label: "Acordeão padrão", description: "Seções empilhadas em uma superfície contínua." },
      { id: "separated", label: "Seções separadas", description: "Itens com espaço visual entre si." },
      { id: "behavior", label: "Expansão", description: "Permite uma ou várias seções abertas ao mesmo tempo." }
    ]
  }),
  card: define("card", "Cartão", "surfaces", "Contêiner visual para apresentar conteúdo relacionado.", {
    slots: ["root", "media", "header", "content", "actions"],
    variants: ["outlined", "elevated", "filled"],
    states: ["default", "hover", "selected", "disabled"],
    props: {
      variant: option(["outlined", "elevated", "filled"], "outlined"),
      clickable: bool(false),
      elevation: option(["none", "low", "medium", "high"], "low"),
      padding: number(0, 48, 16),
      borderRadius: number(0, 32, 8),
      showMedia: bool(false),
      showActions: bool(true)
    },
    defaults: { variant: "outlined", clickable: false, elevation: "low", padding: 16, borderRadius: 8, showMedia: false, showActions: true },
    customization: ["colors", "spacing", "dimensions", "borders", "effects", "states", "css"],
    examples: [
      { id: "variants", label: "Variantes", description: "Cartão contornado, elevado e preenchido." },
      { id: "media", label: "Mídia", description: "Área de mídia opcional no topo." },
      { id: "actions", label: "Ações", description: "Rodapé com ações relacionadas." },
      { id: "clickable", label: "Interação", description: "Tratamento visual para cartões acionáveis." }
    ]
  }),
  menu: define("menu", "Menu", "navigation", "Lista de ações ou opções contextuais.", {
    slots: ["root", "item", "separator", "leading", "trailing"],
    variants: ["standard", "compact"],
    states: ["default", "open", "disabled"],
    props: {
      variant: option(["standard", "compact"], "standard"),
      minWidth: number(120, 600, 200),
      itemHeight: number(24, 64, 36),
      showIcons: bool(true),
      showDividers: bool(false)
    },
    defaults: { variant: "standard", minWidth: 200, itemHeight: 36, showIcons: true, showDividers: false },
    customization: ["colors", "typography", "spacing", "dimensions", "borders", "effects", "states", "icons", "css"],
    examples: [
      { id: "standard", label: "Menu padrão", description: "Lista de comandos com espaçamento regular." },
      { id: "compact", label: "Menu compacto", description: "Itens mais densos para listas extensas." },
      { id: "icons", label: "Ícones e divisores", description: "Ícones auxiliares e separação de grupos." }
    ]
  }),
  tabs: define("tabs", "Abas", "navigation", "Navegação entre seções irmãs com indicação clara da seção ativa.", {
    slots: ["root", "list", "tab", "indicator", "panel"],
    variants: ["standard", "scrollable", "full-width"],
    states: ["default", "hover", "focus-visible", "selected", "disabled"],
    props: {
      variant: option(["standard", "scrollable", "full-width"], "standard"),
      orientation: option(["horizontal", "vertical"], "horizontal"),
      selectedIndex: number(0, 3, 0),
      fullWidth: bool(false),
      tabStyle: option(["underline", "pill", "box", "plain"], "underline"),
      showIndicator: bool(true)
    },
    defaults: { variant: "standard", orientation: "horizontal", selectedIndex: 0, fullWidth: false, showIndicator: true },
    customization: ["colors", "typography", "spacing", "dimensions", "borders", "effects", "states", "css"],
    examples: [
      { id: "standard", label: "Abas padrão", description: "Navegação horizontal com indicador de seleção." },
      { id: "vertical", label: "Abas verticais", description: "Navegação lateral entre seções." },
      { id: "scrollable", label: "Abas roláveis", description: "Navegação que comporta mais itens." },
      { id: "full-width", label: "Largura total", description: "Distribuição uniforme das abas disponíveis." }
    ]
  }),
  dialog: define("dialog", "Diálogo", "overlays", "Superfície modal para uma tarefa, formulário ou confirmação.", {
    slots: ["root", "backdrop", "surface", "header", "content", "actions", "close"],
    variants: ["standard", "alert"],
    props: {
      variant: option(["standard", "alert"], "standard"),
      width: option(["small", "medium", "large", "full"], "medium"),
      elevation: option(["low", "medium", "high"], "high"),
      showBackdrop: bool(true),
      showCloseButton: bool(true),
      showActions: bool(true)
    },
    defaults: { variant: "standard", width: "medium", elevation: "high", showBackdrop: true, showCloseButton: true, showActions: true },
    customization: ["colors", "typography", "spacing", "dimensions", "borders", "effects", "states", "css"],
    examples: [
      { id: "standard", label: "Diálogo padrão", description: "Janela modal para uma tarefa ou formulário." },
      { id: "alert", label: "Confirmação", description: "Diálogo de alerta com ações explícitas." },
      { id: "sizes", label: "Larguras", description: "Variações compacta, média, ampla e total." }
    ]
  }),
  popover: define("popover", "Popover", "overlays", "Superfície flutuante ancorada a um elemento.", {
    slots: ["root", "trigger", "surface", "arrow", "content"],
    variants: ["standard", "menu"],
    props: {
      variant: option(["standard", "menu"], "standard"),
      placement: option(["top", "right", "bottom", "left"], "bottom"),
      elevation: option(["low", "medium", "high"], "medium"),
      borderRadius: number(0, 32, 8),
      showArrow: bool(true)
    },
    defaults: { variant: "standard", placement: "bottom", elevation: "medium", borderRadius: 8, showArrow: true },
    customization: ["colors", "typography", "spacing", "dimensions", "borders", "effects", "states", "css"],
    examples: [
      { id: "placement", label: "Posicionamento", description: "Superfície ancorada em diferentes lados do gatilho." },
      { id: "menu", label: "Menu contextual", description: "Popover com conteúdo organizado como menu." },
      { id: "arrow", label: "Indicador", description: "Seta opcional apontando para o elemento de origem." }
    ]
  }),
  tooltip: define("tooltip", "Tooltip", "overlays", "Texto auxiliar exibido em contexto.", {
    slots: ["root", "trigger", "arrow", "content"],
    variants: ["dark", "light"],
    props: {
      variant: option(["dark", "light"], "dark"),
      placement: option(["top", "right", "bottom", "left"], "top"),
      delay: number(0, 2000, 500),
      maxWidth: number(80, 500, 240),
      showArrow: bool(true)
    },
    defaults: { variant: "dark", placement: "top", delay: 500, maxWidth: 240, showArrow: true },
    customization: ["colors", "typography", "spacing", "dimensions", "borders", "effects", "states", "css"],
    examples: [
      { id: "variants", label: "Variantes", description: "Tooltip escuro e claro." },
      { id: "placement", label: "Posicionamento", description: "Dica acima, abaixo ou ao lado do gatilho." },
      { id: "width", label: "Largura", description: "Controle do comprimento máximo do texto." }
    ]
  }),
  alert: define("alert", "Alerta", "feedback", "Mensagem de status, sucesso, aviso ou erro.", {
    slots: ["root", "icon", "message", "action", "close"],
    variants: ["standard", "outlined", "filled"],
    props: {
      variant: option(["standard", "outlined", "filled"], "standard"),
      severity: option(["info", "success", "warning", "error"], "info"),
      showIcon: bool(true),
      showAction: bool(false),
      showClose: bool(false)
    },
    defaults: { variant: "standard", severity: "info", showIcon: true, showAction: false, showClose: false },
    customization: ["colors", "typography", "spacing", "dimensions", "borders", "effects", "states", "icons", "css"],
    examples: [
      { id: "severity", label: "Níveis", description: "Informação, sucesso, aviso e erro." },
      { id: "variants", label: "Variantes", description: "Superfície padrão, contornada e preenchida." },
      { id: "actions", label: "Ações", description: "Ação contextual e fechamento opcional." }
    ]
  }),
  badge: define("badge", "Badge", "feedback", "Indicador compacto de estado, categoria ou contagem.", {
    slots: ["root", "content"],
    variants: ["standard", "dot", "outlined"],
    props: {
      variant: option(["standard", "dot", "outlined"], "standard"),
      color: option(["default", "primary", "success", "warning", "error", "custom"], "primary"),
      customColor: color("#78b7e8"),
      size: option(["small", "medium"], "medium"),
      label: text("3")
    },
    defaults: { variant: "standard", color: "primary", size: "medium", label: "3" },
    customization: ["colors", "typography", "dimensions", "borders", "effects", "css"],
    examples: [
      { id: "colors", label: "Cores", description: "Cores semânticas e personalizadas." },
      { id: "variants", label: "Variantes", description: "Indicador preenchido, contornado e ponto." },
      { id: "sizes", label: "Tamanhos", description: "Indicadores pequenos e médios." }
    ]
  }),
  progress: define("progress", "Progress", "feedback", "Indicador de progresso determinado ou indeterminado.", {
    slots: ["root", "track", "bar", "label"],
    variants: ["linear", "circular"],
    states: ["determinate", "indeterminate"],
    props: {
      variant: option(["linear", "circular"], "linear"),
      thickness: number(1, 16, 4),
      color: option(["primary", "success", "warning", "error", "custom"], "primary"),
      customColor: color("#78b7e8"),
      value: number(0, 100, 64),
      indeterminate: bool(false),
      showLabel: bool(true)
    },
    defaults: { variant: "linear", thickness: 4, color: "primary", value: 64, indeterminate: false, showLabel: true },
    customization: ["colors", "typography", "dimensions", "effects", "states", "css"],
    examples: [
      { id: "linear", label: "Linear", description: "Progresso horizontal determinado ou indeterminado." },
      { id: "circular", label: "Circular", description: "Indicador de progresso radial." },
      { id: "colors", label: "Cores", description: "Cores semânticas e personalizadas." }
    ]
  }),
  divider: define("divider", "Divider", "structure", "Separador visual entre conteúdos.", {
    slots: ["root"],
    variants: ["full-width", "inset", "middle"],
    props: {
      variant: option(["full-width", "inset", "middle"], "full-width"),
      orientation: option(["horizontal", "vertical"], "horizontal"),
      thickness: number(1, 8, 1)
    },
    defaults: { variant: "full-width", orientation: "horizontal", thickness: 1 },
    customization: ["colors", "spacing", "dimensions", "css"],
    examples: [
      { id: "horizontal", label: "Horizontal", description: "Separação entre blocos empilhados." },
      { id: "vertical", label: "Vertical", description: "Separação entre itens lado a lado." },
      { id: "inset", label: "Recuos", description: "Separador com recuo total ou parcial." }
    ]
  }),
  window: define("window", "Janela", "overlays", "Janela de aplicação do Foundry/NEXUS, com cabeçalho, controles e conteúdo.", {
    slots: ["root", "header", "title", "controls", "content", "footer"],
    variants: ["standard", "compact"],
    props: {
      variant: option(["standard", "compact"], "standard"),
      width: number(320, 1200, 720),
      height: number(240, 900, 520),
      showHeader: bool(true),
      showControls: bool(true),
      showFooter: bool(false),
      resizable: bool(true),
      borderRadius: number(0, 32, 8)
    },
    defaults: { variant: "standard", width: 720, height: 520, showHeader: true, showControls: true, showFooter: false, resizable: true, borderRadius: 8 },
    customization: ["colors", "typography", "spacing", "dimensions", "borders", "effects", "states", "css"],
    examples: [
      { id: "standard", label: "Janela padrão", description: "Cabeçalho, controles e conteúdo de aplicação." },
      { id: "compact", label: "Janela compacta", description: "Densidade reduzida para ferramentas auxiliares." },
      { id: "dimensions", label: "Dimensões", description: "Largura e altura configuráveis." }
    ]
  }),
  "floating-panel": define("floating-panel", "Painel flutuante", "surfaces", "Painel independente para ferramentas e controles contextuais.", {
    slots: ["root", "header", "title", "content", "footer", "resize-handle"],
    variants: ["standard", "compact"],
    props: {
      variant: option(["standard", "compact"], "standard"),
      placement: option(["left", "right", "top", "bottom", "free"], "right"),
      width: number(200, 600, 320),
      height: number(160, 800, 420),
      elevation: option(["low", "medium", "high"], "medium"),
      showHeader: bool(true),
      showCloseButton: bool(true),
      resizable: bool(false),
      borderRadius: number(0, 32, 8)
    },
    defaults: { variant: "standard", placement: "right", width: 320, height: 420, elevation: "medium", showHeader: true, showCloseButton: true, resizable: false, borderRadius: 8 },
    customization: ["colors", "typography", "spacing", "dimensions", "borders", "effects", "states", "css"],
    examples: [
      { id: "placements", label: "Posicionamento", description: "Painel lateral, superior, inferior ou livre." },
      { id: "compact", label: "Densidade", description: "Variação compacta para ferramentas frequentes." },
      { id: "dimensions", label: "Dimensões", description: "Largura, altura e possibilidade de redimensionar." }
    ]
  })
});

export function getSystemUIComponent(id) {
  return SYSTEM_UI_COMPONENTS[String(id ?? "")] ?? null;
}

export function listSystemUIComponents({ category = null } = {}) {
  return Object.values(SYSTEM_UI_COMPONENTS)
    .filter(component => !category || component.category === category)
    .map(component => ({ ...component, slots: [...component.slots], variants: [...component.variants], sizes: [...component.sizes], states: [...component.states] }));
}
