import { normalizeSheetUIComponentCustomView } from "./sheet-ui-document.js";
/**
 * NEXUS Sheet UI component catalog.
 *
 * This registry describes functional controls independently from their
 * rendering and visual theme. It is deliberately data-only: no HTML,
 * executable callbacks, CSS strings, or Foundry documents are stored here.
 */
const freezeDefinition = definition => Object.freeze({
  ...definition,
  slots: Object.freeze([...new Set(definition.slots.filter(slot => slot !== "root"))]),
  props: Object.freeze({ ...definition.props }),
  defaults: Object.freeze({ ...definition.defaults })
});

const common = {
  disabled: { type: "boolean", default: false },
  required: { type: "boolean", default: false },
  label: { type: "string", default: "" },
  description: { type: "string", default: "" },
  helperText: { type: "string", default: "" }
};

const size = { type: "enum", values: ["small", "medium", "large"], default: "medium" };
const variant = { type: "enum", values: ["standard", "outlined", "filled", "soft", "ghost"], default: "standard" };
const options = { type: "options", default: [] };

const define = (id, label, category, behavior, slots, extra = {}) => freezeDefinition({
  id, label, category, behavior,
  renderer: extra.renderer ?? "catalog",
  valueKind: extra.valueKind ?? "none",
  supportsBinding: extra.supportsBinding ?? false,
  supportsLocalState: extra.supportsLocalState ?? false,
  slots,
  props: { ...common, size, variant, ...(extra.props ?? {}) },
  defaults: { ...extra.defaults },
  legacyContract: extra.legacyContract ? Object.freeze({
    ...extra.legacyContract,
    inspectorFields: Object.freeze([...(extra.legacyContract.inspectorFields ?? [])])
  }) : null,
  description: extra.description ?? ""
});

export const SHEET_UI_COMPONENTS = Object.freeze({
  button: define("button", "Botão", "actions", "press", ["root", "icon", "label", "loader"], {
    props: { type: { type: "enum", values: ["button", "submit", "reset"], default: "button" } },
    defaults: { size: "medium", variant: "standard" },
    description: "Ação clicável com estados de foco, pressão, desativação e carregamento."
  }),
  "icon-button": define("icon-button", "Botão de ícone", "actions", "press", ["root", "icon", "tooltip"], {
    props: { icon: { type: "string", default: "" }, ariaLabel: { type: "string", default: "" } },
    defaults: { size: "medium", variant: "standard" }
  }),
  "button-group": define("button-group", "Grupo de botões", "actions", "press-group", ["root", "item", "icon", "label"], {
    valueKind: "single", supportsLocalState: true,
    props: { orientation: { type: "enum", values: ["horizontal", "vertical"], default: "horizontal" } }
  }),
  toggle: define("toggle", "Alternador", "actions", "boolean", ["root", "indicator", "icon", "label"], {
    valueKind: "boolean", supportsLocalState: true, supportsBinding: true,
    defaults: { value: false, size: "medium" }
  }),
  "text-field": define("text-field", "Campo de texto", "inputs", "text", ["root", "label", "control", "leading-icon", "trailing-icon", "helper", "error"], {
    renderer: "legacy",
    valueKind: "text", supportsLocalState: true, supportsBinding: true,
    legacyContract: {
      kind: "native-control",
      slot: "control",
      valueSource: "actor-binding-or-local",
      inspectorFields: ["placeholder", "maxLength", "readOnly"],
      customView: "requires-native-control-adapter"
    },
    props: { placeholder: { type: "string", default: "" }, maxLength: { type: "number", min: 1, max: 5000, default: 256 }, readOnly: { type: "boolean", default: false } }
  }),
  textarea: define("textarea", "Área de texto", "inputs", "text", ["root", "label", "control", "helper", "error", "counter"], {
    valueKind: "text", supportsLocalState: true, supportsBinding: true,
    props: { placeholder: { type: "string", default: "" }, rows: { type: "number", min: 2, max: 30, default: 4 }, maxLength: { type: "number", min: 1, max: 5000, default: 2000 } }
  }),
  "number-field": define("number-field", "Campo numérico", "inputs", "number", ["root", "label", "control", "increment", "decrement", "helper", "error"], {
    valueKind: "number", supportsLocalState: true, supportsBinding: true,
    props: { min: { type: "number", default: -999999 }, max: { type: "number", default: 999999 }, step: { type: "number", min: 0.001, max: 100000, default: 1 } }
  }),
  checkbox: define("checkbox", "Caixa de seleção", "selection", "boolean", ["root", "control", "indicator", "label", "description", "helper"], {
    valueKind: "boolean", supportsLocalState: true, supportsBinding: true,
    defaults: { value: false, size: "medium" }
  }),
  "checkbox-group": define("checkbox-group", "Grupo de caixas", "selection", "multi-select", ["root", "label", "item", "control", "indicator", "item-label", "helper"], {
    valueKind: "multi", supportsLocalState: true,
    props: { options, orientation: { type: "enum", values: ["vertical", "horizontal"], default: "vertical" } }
  }),
  radio: define("radio", "Botão de opção", "selection", "single-select", ["root", "control", "indicator", "label", "description"], {
    valueKind: "single", supportsLocalState: true, supportsBinding: true,
    props: { options }
  }),
  switch: define("switch", "Interruptor", "selection", "boolean", ["root", "track", "thumb", "label", "description"], {
    valueKind: "boolean", supportsLocalState: true, supportsBinding: true,
    defaults: { value: false, size: "medium" }
  }),
  select: define("select", "Seletor", "selection", "single-select", ["root", "label", "trigger", "value", "icon", "popover", "option", "option-indicator", "helper"], {
    valueKind: "single", supportsLocalState: true, supportsBinding: true,
    props: { options, placeholder: { type: "string", default: "Selecione…" } }
  }),
  combobox: define("combobox", "Combobox", "selection", "combobox", ["root", "label", "control", "input", "trigger", "popover", "option", "option-label", "empty", "helper"], {
    valueKind: "single", supportsLocalState: true, supportsBinding: true,
    props: { options, placeholder: { type: "string", default: "Buscar ou selecionar…" }, allowCustomValue: { type: "boolean", default: false }, clearable: { type: "boolean", default: true } }
  }),
  "multi-select": define("multi-select", "Seleção múltipla", "selection", "multi-select", ["root", "label", "control", "value", "tag", "tag-remove", "popover", "option", "helper"], {
    valueKind: "multi", supportsLocalState: true,
    props: { options, placeholder: { type: "string", default: "Selecionar opções…" }, maxSelected: { type: "number", min: 1, max: 100, default: 100 } }
  }),
  slider: define("slider", "Controle deslizante", "inputs", "number", ["root", "label", "track", "range", "thumb", "value", "helper"], {
    valueKind: "number", supportsLocalState: true, supportsBinding: true,
    props: { min: { type: "number", default: 0 }, max: { type: "number", default: 100 }, step: { type: "number", min: 0.001, max: 100000, default: 1 } }
  }),
  "date-picker": define("date-picker", "Seletor de data", "inputs", "date", ["root", "label", "control", "trigger", "calendar", "day", "month", "year", "helper"], {
    valueKind: "text", supportsLocalState: true, supportsBinding: true
  }),
  "time-picker": define("time-picker", "Seletor de horário", "inputs", "time", ["root", "label", "control", "trigger", "popover", "option", "helper"], {
    valueKind: "text", supportsLocalState: true, supportsBinding: true
  }),
  "color-picker": define("color-picker", "Seletor de cor", "inputs", "color", ["root", "label", "swatch", "popover", "spectrum", "hue", "alpha", "value"], {
    valueKind: "text", supportsLocalState: true, supportsBinding: true
  }),
  "file-picker": define("file-picker", "Seletor de arquivo", "inputs", "file", ["root", "label", "dropzone", "icon", "filename", "remove", "helper"], {
    valueKind: "text", supportsLocalState: true, supportsBinding: false
  }),
  rating: define("rating", "Avaliação", "inputs", "number", ["root", "label", "item", "icon", "value", "helper"], {
    valueKind: "number", supportsLocalState: true, supportsBinding: true,
    props: { max: { type: "number", min: 1, max: 10, default: 5 }, allowHalf: { type: "boolean", default: false } }
  }),
  accordion: define("accordion", "Acordeão", "containers", "disclosure", ["root", "item", "trigger", "title", "icon", "content"], {
    props: { multiple: { type: "boolean", default: false }, initiallyExpanded: { type: "boolean", default: false } },
    defaults: { multiple: false, initiallyExpanded: false }
  }),
  collapsible: define("collapsible", "Seção recolhível", "containers", "disclosure", ["root", "trigger", "title", "icon", "content"], {
    props: { initiallyExpanded: { type: "boolean", default: false } }
  }),
  tabs: define("tabs", "Abas", "navigation", "tabs", ["root", "list", "tab", "tab-indicator", "panel"], {
    valueKind: "single", supportsLocalState: true,
    props: { orientation: { type: "enum", values: ["horizontal", "vertical"], default: "horizontal" } }
  }),
  card: define("card", "Cartão", "containers", "container", ["root", "header", "title", "description", "content", "footer", "media"], {
    props: { clickable: { type: "boolean", default: false } }
  }),
  divider: define("divider", "Divisor", "containers", "static", ["root", "label"], {
    props: { orientation: { type: "enum", values: ["horizontal", "vertical"], default: "horizontal" }, label: { type: "string", default: "" } }
  }),
  list: define("list", "Lista", "data", "collection", ["root", "item", "icon", "title", "description", "meta"], {
    valueKind: "single", supportsLocalState: true, supportsBinding: true,
    props: { options, selectable: { type: "boolean", default: false } }
  }),
  table: define("table", "Tabela de dados", "data", "collection", ["root", "table", "header", "row", "cell", "caption", "empty"], {
    renderer: "legacy",
    legacyContract: {
      kind: "static-table",
      slot: "table",
      valueSource: "fixed-placeholder",
      inspectorFields: [],
      customView: "unsupported-without-row-cell-schema"
    },
    props: { options, striped: { type: "boolean", default: false }, compact: { type: "boolean", default: false } }
  }),
  "tree-view": define("tree-view", "Árvore hierárquica", "data", "tree", ["root", "item", "branch", "label", "icon", "expander", "children"], {
    valueKind: "single", supportsLocalState: true, supportsBinding: true,
    props: { options, selectable: { type: "boolean", default: true } }
  }),
  alert: define("alert", "Alerta", "feedback", "static", ["root", "icon", "title", "description", "action"], {
    props: { severity: { type: "enum", values: ["info", "success", "warning", "danger"], default: "info" } }
  }),
  badge: define("badge", "Indicador", "display", "static", ["root", "icon", "label"], {
    props: { color: { type: "enum", values: ["neutral", "primary", "success", "warning", "danger"], default: "neutral" } }
  }),
  chip: define("chip", "Etiqueta", "display", "static", ["root", "icon", "label", "remove"], {
    props: { removable: { type: "boolean", default: false } }
  }),
  progress: define("progress", "Barra de progresso", "feedback", "progress", ["root", "track", "fill", "label", "value"], {
    valueKind: "number", supportsBinding: true, supportsLocalState: true,
    props: { min: { type: "number", default: 0 }, max: { type: "number", min: 0.001, default: 100 }, showValue: { type: "boolean", default: true } }
  }),
  spinner: define("spinner", "Carregamento", "feedback", "status", ["root", "indicator", "label"], {
    props: { label: { type: "string", default: "Carregando…" } }
  }),
  skeleton: define("skeleton", "Esqueleto", "feedback", "static", ["root", "shape", "line"], {
    props: { shape: { type: "enum", values: ["text", "rectangle", "circle"], default: "text" }, lines: { type: "number", min: 1, max: 8, default: 2 } }
  }),
  tooltip: define("tooltip", "Dica flutuante", "overlays", "tooltip", ["root", "trigger", "content", "arrow"], {
    props: { placement: { type: "enum", values: ["top", "right", "bottom", "left"], default: "top" }, content: { type: "string", default: "" } }
  }),
  popover: define("popover", "Popover", "overlays", "popover", ["root", "trigger", "panel", "header", "content", "footer", "arrow"], {
    props: { placement: { type: "enum", values: ["top", "right", "bottom", "left"], default: "bottom" } }
  }),
  "dropdown-menu": define("dropdown-menu", "Menu suspenso", "overlays", "menu", ["root", "trigger", "panel", "item", "item-icon", "separator"], {
    props: { options }
  }),
  dialog: define("dialog", "Diálogo", "overlays", "dialog", ["root", "backdrop", "panel", "header", "title", "content", "footer", "close"], {
    props: { modal: { type: "boolean", default: true } }
  }),
  drawer: define("drawer", "Painel lateral", "overlays", "dialog", ["root", "backdrop", "panel", "header", "title", "content", "footer", "close"], {
    props: { placement: { type: "enum", values: ["left", "right", "top", "bottom"], default: "right" } }
  }),
  breadcrumb: define("breadcrumb", "Trilha de navegação", "navigation", "navigation", ["root", "item", "link", "separator", "current"], {
    props: { options }
  }),
  pagination: define("pagination", "Paginação", "navigation", "navigation", ["root", "item", "previous", "next", "ellipsis"], {
    valueKind: "number", supportsLocalState: true,
    props: { page: { type: "number", min: 1, default: 1 }, pageCount: { type: "number", min: 1, max: 1000, default: 1 } }
  }),
  stepper: define("stepper", "Etapas", "navigation", "navigation", ["root", "step", "indicator", "title", "description", "connector"], {
    valueKind: "number", supportsLocalState: true,
    props: { options, orientation: { type: "enum", values: ["horizontal", "vertical"], default: "horizontal" } }
  }),
  avatar: define("avatar", "Avatar", "display", "static", ["root", "image", "fallback", "status"], {
    props: { src: { type: "string", default: "" }, alt: { type: "string", default: "" }, fallback: { type: "string", default: "" } }
  }),
  image: define("image", "Imagem", "display", "static", ["root", "image", "caption"], {
    props: { src: { type: "string", default: "" }, alt: { type: "string", default: "" }, fit: { type: "enum", values: ["contain", "cover", "fill"], default: "contain" } }
  }),
  typography: define("typography", "Texto", "display", "static", ["root", "text", "emphasis", "meta"], {
    props: { text: { type: "string", default: "" }, as: { type: "enum", values: ["p", "span", "h1", "h2", "h3", "small"], default: "p" } }
  }),
  "search-field": define("search-field", "Campo de busca", "inputs", "text", ["root", "label", "control", "icon", "clear", "results"], {
    valueKind: "text", supportsLocalState: true, supportsBinding: true,
    props: { placeholder: { type: "string", default: "Buscar…" }, clearable: { type: "boolean", default: true } }
  }),
  "password-field": define("password-field", "Campo de senha", "inputs", "text", ["root", "label", "control", "visibility", "helper"], {
    valueKind: "text", supportsLocalState: true, supportsBinding: true,
    props: { placeholder: { type: "string", default: "" }, maxLength: { type: "number", min: 1, max: 5000, default: 256 } }
  }),
  "email-field": define("email-field", "Campo de e-mail", "inputs", "text", ["root", "label", "control", "helper", "error"], {
    valueKind: "text", supportsLocalState: true, supportsBinding: true,
    props: { placeholder: { type: "string", default: "nome@exemplo.com" } }
  }),
  "url-field": define("url-field", "Campo de endereço web", "inputs", "text", ["root", "label", "control", "helper", "error"], {
    valueKind: "text", supportsLocalState: true, supportsBinding: true,
    props: { placeholder: { type: "string", default: "https://" } }
  }),
  "segmented-control": define("segmented-control", "Controle segmentado", "selection", "single-select", ["root", "item", "indicator", "label"], {
    valueKind: "single", supportsLocalState: true, supportsBinding: true, props: { options }
  }),
  "switch-group": define("switch-group", "Grupo de interruptores", "selection", "multi-select", ["root", "item", "track", "thumb", "label"], {
    valueKind: "multi", supportsLocalState: true, props: { options, orientation: { type: "enum", values: ["vertical", "horizontal"], default: "vertical" } }
  }),
  "date-range-picker": define("date-range-picker", "Seletor de período", "inputs", "date-range", ["root", "label", "start", "end", "calendar", "helper"], {
    valueKind: "text", supportsLocalState: true, props: { placeholder: { type: "string", default: "Período" } }
  }),
  calendar: define("calendar", "Calendário", "data", "calendar", ["root", "header", "month", "weekday", "day", "selected"], {
    valueKind: "date", supportsLocalState: true, props: { showWeekNumbers: { type: "boolean", default: false } }
  }),
  timeline: define("timeline", "Linha do tempo", "data", "collection", ["root", "item", "marker", "title", "description", "time"], { props: { options } }),
  statistic: define("statistic", "Estatística", "display", "static", ["root", "label", "value", "trend", "description"], {
    valueKind: "number", supportsLocalState: true, supportsBinding: true,
    props: { text: { type: "string", default: "0" }, trend: { type: "enum", values: ["none", "up", "down"], default: "none" } }
  }),
  metric: define("metric", "Métrica", "display", "static", ["root", "label", "value", "unit", "trend"], {
    valueKind: "number", supportsLocalState: true, supportsBinding: true,
    props: { text: { type: "string", default: "0" }, unit: { type: "string", default: "" } }
  }),
  "empty-state": define("empty-state", "Estado vazio", "feedback", "static", ["root", "icon", "title", "description", "action"], {
    props: { text: { type: "string", default: "Nada por aqui" } }
  }),
  callout: define("callout", "Destaque informativo", "feedback", "static", ["root", "icon", "title", "content"], {
    props: { severity: { type: "enum", values: ["info", "success", "warning", "danger"], default: "info" } }
  }),
  toolbar: define("toolbar", "Barra de ferramentas", "navigation", "press-group", ["root", "item", "separator", "icon", "label"], {
    props: { options, orientation: { type: "enum", values: ["horizontal", "vertical"], default: "horizontal" } }
  }),
  "menu-bar": define("menu-bar", "Barra de menus", "navigation", "menu", ["root", "trigger", "panel", "item", "separator"], { props: { options } }),
  carousel: define("carousel", "Carrossel", "containers", "collection", ["root", "viewport", "item", "previous", "next", "indicator"], { valueKind: "single", supportsLocalState: true, props: { options } }),
  "code-block": define("code-block", "Bloco de código", "display", "static", ["root", "code", "language", "copy"], {
    props: { text: { type: "string", default: "" }, language: { type: "string", default: "text" } }
  }),
  "key-value": define("key-value", "Pares de propriedades", "data", "collection", ["root", "row", "key", "value"], { props: { options } }),
  "command-menu": define("command-menu", "Menu de comandos", "overlays", "menu", ["root", "trigger", "panel", "item", "search"], { props: { options } })

});

export const SHEET_UI_COMPONENT_CATEGORIES = Object.freeze({
  actions: "Ações",
  inputs: "Campos",
  selection: "Seleção",
  containers: "Estrutura",
  navigation: "Navegação",
  data: "Dados",
  feedback: "Feedback",
  overlays: "Sobreposições",
  display: "Exibição"
});

const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);

function normalizeProp(value, schema) {
  if (schema.type === "boolean") return value === undefined ? schema.default : value === true;
  if (schema.type === "string") return String(value ?? schema.default ?? "").slice(0, 5000);
  if (schema.type === "number") {
    const candidate = Number(value ?? schema.default);
    const safe = Number.isFinite(candidate) ? candidate : schema.default;
    return Math.max(schema.min ?? -1000000, Math.min(schema.max ?? 1000000, safe));
  }
  if (schema.type === "enum") return schema.values.includes(value) ? value : schema.default;
  if (schema.type === "options") {
    if (!Array.isArray(value)) return [];
    return value.slice(0, 100).map((option, index) => {
      if (typeof option === "string") return { id: String(index), label: option.slice(0, 120), value: option.slice(0, 120), disabled: false };
      if (!isRecord(option)) return null;
      const label = String(option.label ?? option.name ?? "").trim().slice(0, 120);
      const optionValue = String(option.value ?? label).slice(0, 120);
      return label && optionValue ? { id: String(option.id ?? index).slice(0, 80), label, value: optionValue, disabled: option.disabled === true } : null;
    }).filter(Boolean);
  }
  return schema.default;
}


/**
 * Contextual fields exposed by the sheet Inspector for each catalog component.
 * Keep this map declarative so the sheet UI does not maintain parallel type lists.
 */
const SHEET_UI_COMPONENT_INSPECTOR_FIELDS = Object.freeze({
  options: Object.freeze(["combobox","select","multi-select","radio","checkbox-group","switch-group","button-group","segmented-control","list","tree-view","breadcrumb","stepper","tabs","timeline","toolbar","menu-bar","carousel","key-value","command-menu"]),
  placeholder: Object.freeze(["textarea","number-field","date-picker","time-picker","date-range-picker","select","combobox","multi-select","file-picker","search-field","password-field","email-field","url-field"]),
  description: Object.freeze(["accordion","collapsible","card","alert","dialog","drawer","popover","tooltip","empty-state","callout","statistic","metric","timeline","command-menu","tree-view"]),
  disabled: Object.freeze(["button","icon-button","button-group","toolbar","menu-bar","toggle","checkbox","checkbox-group","radio","switch","switch-group","select","combobox","multi-select","textarea","number-field","slider","date-picker","time-picker","date-range-picker","color-picker","file-picker","rating","search-field","password-field","email-field","url-field","segmented-control"]),
  helper: Object.freeze(["textarea","number-field","slider","date-picker","time-picker","date-range-picker","color-picker","file-picker","rating","select","combobox","multi-select","checkbox-group","switch-group","radio","search-field","password-field","email-field","url-field"]),
  text: Object.freeze(["typography","alert","card","badge","chip","divider","statistic","metric","empty-state","callout","code-block"]),
  range: Object.freeze(["number-field","slider","rating","progress"]),
  rows: Object.freeze(["textarea"]),
  media: Object.freeze(["avatar","image"]),
  required: Object.freeze(["textarea","number-field","date-picker","time-picker","date-range-picker","select","combobox","radio","checkbox-group","search-field","password-field","email-field","url-field"]),
  readOnly: Object.freeze(["textarea","number-field","date-picker","time-picker","color-picker","search-field","password-field","email-field","url-field","file-picker"]),
  selectable: Object.freeze(["list","tree-view"])
});

export const SHEET_UI_COMPONENT_INSPECTOR_GROUPS = Object.freeze({
  content: Object.freeze(["description","helper","text"]),
  options: Object.freeze(["placeholder","options"]),
  behavior: Object.freeze(["disabled","required","readOnly","selectable"]),
  constraints: Object.freeze(["range","rows"]),
  media: Object.freeze(["media"])
});

export function getSheetUIComponentInspectorFields(type) {
  const definition = getSheetUIComponent(type);
  if (!definition || definition.renderer !== "catalog") return Object.freeze([]);
  return Object.freeze(Object.entries(SHEET_UI_COMPONENT_INSPECTOR_FIELDS)
    .filter(([, types]) => types.includes(definition.id))
    .map(([field]) => field));
}

export function getSheetUIComponentInspectorGroups(type) {
  const fields = new Set(getSheetUIComponentInspectorFields(type));
  return Object.freeze(Object.entries(SHEET_UI_COMPONENT_INSPECTOR_GROUPS)
    .filter(([, groupFields]) => groupFields.some(field => fields.has(field)))
    .map(([group]) => group));
}

export function getSheetUIComponentLegacyContract(type) {
  const definition = getSheetUIComponent(type);
  return definition?.renderer === "legacy" ? definition.legacyContract : null;
}

export function getSheetUIComponent(type) {
  return Object.hasOwn(SHEET_UI_COMPONENTS, String(type)) ? SHEET_UI_COMPONENTS[String(type)] : null;
}

export const SHEET_UI_COMPONENT_RUNTIME_TYPES = Object.freeze(
  Object.values(SHEET_UI_COMPONENTS).filter(definition => definition.renderer === "catalog").map(definition => definition.id)
);

export function listSheetUIComponents({ category = "", query = "", runtimeOnly = false } = {}) {
  const normalizedQuery = String(query).trim().toLocaleLowerCase("pt-BR");
  return Object.values(SHEET_UI_COMPONENTS).filter(definition => {
    if (runtimeOnly && definition.renderer !== "catalog") return false;
    if (category && definition.category !== category) return false;
    if (!normalizedQuery) return true;
    return (definition.label + " " + definition.id + " " + definition.description).toLocaleLowerCase("pt-BR").includes(normalizedQuery);
  });
}

export function normalizeSheetUIAppearance(raw = {}) {
  const source = isRecord(raw) ? raw : {};
  const rawVersion = Number(source.schemaVersion ?? 1);
  const schemaVersion = Number.isInteger(rawVersion) && rawVersion >= 2 ? 2 : 1;
  const legacyDefaults = schemaVersion < 2;
  const rawVariant = ["inherit", "standard", "outlined", "filled", "soft", "ghost"].includes(source.variant)
    ? source.variant : "inherit";
  const rawSize = ["inherit", "small", "medium", "large"].includes(source.size)
    ? source.size : "inherit";
  return {
    schemaVersion: 2,
    theme: typeof source.theme === "string" ? source.theme.slice(0, 48) : "inherit",
    variant: legacyDefaults && rawVariant === "standard" ? "inherit" : rawVariant,
    size: legacyDefaults && rawSize === "medium" ? "inherit" : rawSize,
    customCss: typeof source.customCss === "string" ? source.customCss.slice(0, 12000) : ""
  };
}

export function normalizeSheetUIComponent(type, raw = {}) {
  const definition = getSheetUIComponent(type);
  if (!definition) throw new TypeError("Componente de interface NEXUS desconhecido: " + String(type));
  const source = isRecord(raw) ? raw : {};
  const props = {};
  for (const [key, schema] of Object.entries(definition.props)) {
    props[key] = normalizeProp(source.props?.[key], schema);
  }
  const valueKind = definition.valueKind;
  let value = source.value;
  if (valueKind === "boolean") value = value === true;
  else if (valueKind === "number") {
    const number = Number(value);
    value = Number.isFinite(number) ? number : 0;
  } else if (valueKind === "multi") value = Array.isArray(value) ? [...new Set(value.map(String))].slice(0, 100) : [];
  else if (valueKind === "single" || valueKind === "text" || valueKind === "date" || valueKind === "time" || valueKind === "color" || valueKind === "file") value = String(value ?? "");
  else value = null;
  const customView = normalizeSheetUIComponentCustomView(definition, source.customView);
  return {
    type: definition.id,
    props,
    value,
    appearance: normalizeSheetUIAppearance(source.appearance),
    ...(customView ? { customView } : {})
  };
}
