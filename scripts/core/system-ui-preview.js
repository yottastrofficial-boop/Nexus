/**
 * Catalog-driven preview renderer for the NEXUS System UI Appearance Studio.
 *
 * The catalog remains the source of truth for component identity, slots and
 * supported options. This module owns safe DOM construction only; it never
 * executes catalog content as HTML and never touches Actor-sheet components.
 */
const text = (value, fallback = "") => String(value ?? fallback);
const node = (documentRef, tag, className = "", value = null) => {
  const element = documentRef.createElement(tag);
  if (className) element.className = className;
  if (value !== null) element.textContent = text(value);
  return element;
};
const slot = (documentRef, tag, name, className = "", value = null) => {
  const element = node(documentRef, tag, className, value);
  element.dataset.nexusUiSlot = name;
  return element;
};
const control = (documentRef, type, name, label, options) => {
  const wrapper = node(documentRef, "label", "nexus-system-preview-choice");
  const input = slot(documentRef, "input", "control");
  input.type = type;
  input.name = name;
  input.disabled = options.disabled === true;
  if (type === "checkbox" || type === "radio") input.checked = options.checked === true;
  wrapper.append(input, slot(documentRef, "span", "label", "", label));
  return wrapper;
};

function buildComponent(documentRef, definition, options) {
  const id = definition.id;
  const category = definition.category;
  const variant = text(options.variant, definition.props.variant?.default ?? definition.variants[0] ?? "default");
  const size = text(options.size, definition.props.size?.default ?? "medium");
  const label = text(options.label, definition.props.label?.default ?? definition.label);
  let root;

  if (id === "button") {
    root = slot(documentRef, "button", "root", "nexus-system-preview-button", "Executar ação");
    root.type = "button";
    root.append(
      slot(documentRef, "span", "leading-icon", "nexus-system-preview-icon", options.startIcon),
      slot(documentRef, "span", "label", "", label || "Executar ação"),
      slot(documentRef, "span", "trailing-icon", "nexus-system-preview-icon", options.endIcon),
      slot(documentRef, "span", "loader", "nexus-system-preview-loader", "…")
    );
    root.disabled = options.disabled === true || options.loading === true;
  } else if (id === "icon-button") {
    root = slot(documentRef, "button", "root", "nexus-system-preview-icon-button", options.icon ?? "＋");
    root.type = "button";
    root.setAttribute("aria-label", text(options.ariaLabel, "Ação"));
    root.disabled = options.disabled === true;
    root.append(slot(documentRef, "span", "icon", "", options.icon ?? "＋"), slot(documentRef, "span", "tooltip", "", options.tooltip));
  } else if (id === "button-group") {
    root = slot(documentRef, "div", "root", "nexus-system-preview-group");
    ["Editar", "Duplicar", "Remover"].forEach((name, index) => {
      if (index) root.append(slot(documentRef, "span", "separator", "nexus-system-preview-separator", "·"));
      const button = slot(documentRef, "button", "item", "nexus-system-preview-button", name);
      button.type = "button";
      button.disabled = options.disabled === true;
      root.append(button);
    });
  } else if (id === "text-field") {
    root = slot(documentRef, "div", "root", "nexus-system-preview-field");
    root.append(slot(documentRef, "label", "label", "", label));
    const row = node(documentRef, "div", "nexus-system-preview-input-row");
    row.append(slot(documentRef, "span", "leading", "", "⌕"));
    const input = slot(documentRef, "input", "input", "nexus-system-preview-input");
    input.type = "text";
    input.placeholder = text(options.placeholder, "Digite um valor");
    input.disabled = options.disabled === true;
    input.setAttribute("aria-invalid", String(options.error === true));
    row.append(input, slot(documentRef, "span", "trailing", "", "⌄"));
    root.append(row, slot(documentRef, "small", "helper", "nexus-system-preview-helper", options.error ? "Valor inválido." : text(options.helperText, "Texto auxiliar")), slot(documentRef, "small", "error", "nexus-system-preview-error", "Verifique este valor."));
  } else if (id === "textarea") {
    root = slot(documentRef, "div", "root", "nexus-system-preview-field");
    root.append(slot(documentRef, "label", "label", "", label));
    const area = slot(documentRef, "textarea", "control", "nexus-system-preview-input");
    area.rows = Number(options.rows ?? 4);
    area.placeholder = text(options.placeholder, "Escreva uma descrição…");
    area.disabled = options.disabled === true;
    root.append(area, slot(documentRef, "small", "helper", "nexus-system-preview-helper", text(options.helperText, "Texto auxiliar")), slot(documentRef, "small", "counter", "nexus-system-preview-helper", "0 / 240"));
  } else if (id === "checkbox" || id === "radio") {
    root = slot(documentRef, "div", "root", "nexus-system-preview-selection");
    root.append(control(documentRef, id, "nexus-preview-" + id, label, options));
    root.append(slot(documentRef, "span", "indicator", "nexus-system-preview-indicator", options.checked ? "✓" : ""));
    if (options.helperText) root.append(slot(documentRef, "small", "helper", "nexus-system-preview-helper", options.helperText));
  } else if (id === "switch") {
    root = slot(documentRef, "label", "root", "nexus-system-preview-switch");
    const input = slot(documentRef, "input", "control");
    input.type = "checkbox";
    input.setAttribute("role", "switch");
    input.checked = options.checked === true;
    input.disabled = options.disabled === true;
    const track = slot(documentRef, "span", "track", "nexus-system-preview-switch-track");
    track.append(slot(documentRef, "span", "thumb", "nexus-system-preview-switch-thumb"));
    root.append(input, track, slot(documentRef, "span", "label", "", label));
  } else if (id === "select") {
    root = slot(documentRef, "div", "root", "nexus-system-preview-field");
    root.append(slot(documentRef, "label", "label", "", label));
    const select = slot(documentRef, "select", "trigger", "nexus-system-preview-input");
    select.disabled = options.disabled === true;
    const first = node(documentRef, "option", "", "Selecione uma opção");
    first.value = "";
    const second = node(documentRef, "option", "", "Opção de exemplo");
    second.value = "example";
    second.selected = true;
    select.append(first, second);
    root.append(select, slot(documentRef, "span", "value", "", "Opção de exemplo"), slot(documentRef, "span", "icon", "", "⌄"));
    const menu = slot(documentRef, "div", "menu", "nexus-system-preview-menu");
    menu.append(slot(documentRef, "span", "option", "", "Opção de exemplo"));
    root.append(menu);
  } else if (id === "panel" || id === "card" || id === "floating-panel" || id === "window") {
    root = slot(documentRef, "section", "root", "nexus-system-preview-surface");
    if (options.showHeader !== false) {
      const header = slot(documentRef, "header", "header", "nexus-system-preview-surface-header");
      header.append(slot(documentRef, "strong", "title", "", id === "window" ? "Janela NEXUS" : definition.label));
      if (options.showCloseButton !== false) header.append(slot(documentRef, "button", "close", "nexus-system-preview-close", "×"));
      root.append(header);
    }
    if (options.showMedia) root.append(slot(documentRef, "div", "media", "nexus-system-preview-media", "Prévia de mídia"));
    root.append(slot(documentRef, "div", "content", "nexus-system-preview-surface-content", "Conteúdo de exemplo para visualizar a superfície."));
    if (options.showActions !== false || options.showFooter) {
      const footer = slot(documentRef, "footer", "footer", "nexus-system-preview-surface-footer");
      footer.append(slot(documentRef, "button", "actions", "nexus-system-preview-button", "Ação"));
      root.append(footer);
    }
  } else if (id === "menu") {
    root = slot(documentRef, "nav", "root", "nexus-system-preview-menu");
    ["Visão geral", "Configurações", "Ajuda"].forEach((labelText, index) => {
      const item = slot(documentRef, "button", "item", "nexus-system-preview-menu-item", labelText);
      item.type = "button";
      if (index === 0) item.dataset.state = "selected";
      if (options.showIcons !== false) item.prepend(slot(documentRef, "span", "leading", "nexus-system-preview-icon", ["◈", "⚙", "?"][index]));
      root.append(item);
    });
    if (options.showDividers) root.append(slot(documentRef, "hr", "separator"));
  } else if (id === "tabs") {
    root = slot(documentRef, "div", "root", "nexus-system-preview-tabs");
    const list = slot(documentRef, "div", "list", "nexus-system-preview-tab-list");
    ["Geral", "Detalhes", "Histórico"].forEach((name, index) => {
      const tab = slot(documentRef, "button", "tab", "nexus-system-preview-tab", name);
      tab.type = "button";
      tab.setAttribute("role", "tab");
      tab.dataset.tabIndex = String(index);
      tab.setAttribute("aria-selected", String(index === Number(options.selectedIndex ?? 0)));
      list.append(tab);
    });
    root.append(list, slot(documentRef, "span", "indicator", "nexus-system-preview-tab-indicator"));
    root.append(slot(documentRef, "div", "panel", "nexus-system-preview-tab-panel", "Conteúdo da seção selecionada."));
  } else if (id === "dialog" || id === "popover" || id === "tooltip") {
    root = slot(documentRef, "div", "root", "nexus-system-preview-overlay");
    if (id === "dialog") {
      root.append(slot(documentRef, "strong", "title", "", "Confirmar alteração"), slot(documentRef, "p", "content", "", "Deseja continuar com esta operação?"));
      if (options.showCloseButton !== false) root.append(slot(documentRef, "button", "close", "nexus-system-preview-close", "×"));
      root.append(slot(documentRef, "button", "actions", "nexus-system-preview-button", "Confirmar"));
    } else if (id === "popover") {
      root.append(slot(documentRef, "button", "trigger", "nexus-system-preview-button", "Abrir opções"), slot(documentRef, "div", "content", "nexus-system-preview-overlay-content", "Conteúdo contextual"));
      if (options.showArrow !== false) root.append(slot(documentRef, "span", "arrow", "nexus-system-preview-arrow"));
    } else {
      root.append(slot(documentRef, "span", "trigger", "nexus-system-preview-button", "Passe o cursor aqui"), slot(documentRef, "span", "content", "nexus-system-preview-tooltip", text(options.label, "Dica contextual")));
    }
  } else if (id === "alert") {
    root = slot(documentRef, "div", "root", "nexus-system-preview-alert");
    if (options.showIcon !== false) root.append(slot(documentRef, "span", "icon", "nexus-system-preview-icon", "ⓘ"));
    root.append(slot(documentRef, "div", "content", "", text(options.label, "Operação concluída")), slot(documentRef, "span", "action", "", "Ver detalhes"));
    if (options.showClose !== false) root.append(slot(documentRef, "button", "close", "nexus-system-preview-close", "×"));
  } else if (id === "badge") {
    root = slot(documentRef, "span", "root", "nexus-system-preview-badge", text(options.label, "Novo"));
    if (options.showDot) root.prepend(slot(documentRef, "span", "dot", "nexus-system-preview-dot"));
  } else if (id === "progress") {
    root = slot(documentRef, "div", "root", "nexus-system-preview-progress");
    const value = Math.max(0, Math.min(100, Number(options.value ?? 68)));
    const bar = slot(documentRef, "span", "bar", "nexus-system-preview-progress-bar");
    bar.style.width = options.indeterminate ? "38%" : value + "%";
    root.append(bar);
    if (options.showLabel !== false) root.append(slot(documentRef, "small", "label", "nexus-system-preview-helper", options.indeterminate ? "Processando…" : value + "%"));
  } else if (id === "divider") {
    root = slot(documentRef, "div", "root", "nexus-system-preview-divider");
    root.setAttribute("role", "separator");
  } else {
    root = slot(documentRef, "div", "root", "nexus-system-preview-surface");
    root.append(slot(documentRef, "strong", "title", "", definition.label), slot(documentRef, "div", "content", "", definition.description));
  }

  root.dataset.nexusSystemUi = id;
  root.dataset.nexusSystemUiPreview = "true";
  root.dataset.variant = variant;
  root.dataset.size = size;
  root.dataset.color = text(options.color, "primary");
  root.dataset.state = options.loading ? "loading" : options.error ? "error" : options.disabled ? "disabled" : options.checked ? "checked" : "default";
  root.classList.add("nexus-ui-component");
  const missing = definition.slots.filter(name => name !== "root" && !root.querySelector('[data-nexus-ui-slot="' + name + '"]'));
  for (const name of missing) {
    const placeholder = slot(documentRef, "span", name, "nexus-system-preview-slot");
    placeholder.hidden = true;
    root.append(placeholder);
  }
  return root;
}

export const SYSTEM_UI_PREVIEW_COMPONENT_IDS = Object.freeze(["button", "icon-button", "button-group", "text-field", "textarea", "checkbox", "radio", "switch", "select", "panel", "card", "menu", "tabs", "dialog", "popover", "tooltip", "alert", "badge", "progress", "divider", "window", "floating-panel"]);

export function createSystemUIPreviewModel(definition, options = {}) {
  if (!definition?.id || !definition?.category || !Array.isArray(definition.slots)) {
    throw new TypeError("Definição de componente inválida para prévia.");
  }
  if (!SYSTEM_UI_PREVIEW_COMPONENT_IDS.includes(definition.id)) throw new RangeError("Componente sem renderizador de prévia: " + definition.id);
  const normalizedOptions = { ...definition.defaults, ...options };
  return Object.freeze({
    id: definition.id,
    label: definition.label,
    category: definition.category,
    description: definition.description,
    variant: text(normalizedOptions.variant, definition.variants?.[0] ?? "default"),
    size: text(normalizedOptions.size, "medium"),
    state: normalizedOptions.loading ? "loading" : normalizedOptions.error ? "error" : normalizedOptions.disabled ? "disabled" : normalizedOptions.checked ? "checked" : "default",
    slots: Object.freeze([...definition.slots]),
    options: Object.freeze(normalizedOptions)
  });
}

export function renderSystemUIPreview(container, definition, options = {}, documentRef = globalThis.document) {
  if (!container || typeof container.replaceChildren !== "function") return false;
  if (!documentRef?.createElement || !definition) return false;
  const model = createSystemUIPreviewModel(definition, options);
  const stage = node(documentRef, "div", "nexus-system-preview-stage");
  const heading = node(documentRef, "div", "nexus-system-preview-heading");
  heading.append(node(documentRef, "strong", "", "Prévia ao vivo"), node(documentRef, "small", "", model.label));
  stage.append(heading, buildComponent(documentRef, definition, model.options));
  container.replaceChildren(stage);
  return true;
}
