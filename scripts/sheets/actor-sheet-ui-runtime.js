import { SHEET_UI_COMPONENT_RUNTIME_TYPES, getSheetUIComponent, normalizeSheetUIComponent } from "../core/sheet-ui-components.js";
import { buildSheetUIInstanceCss } from "../core/design-custom-css.js";
import { buildSheetUIComponentCustomViewElement } from "../core/sheet-ui-custom-view-editor.js";

export const SHEET_UI_RUNTIME_TYPES = new Set(SHEET_UI_COMPONENT_RUNTIME_TYPES);
const RUNTIME_TYPES = SHEET_UI_RUNTIME_TYPES;
const RESERVED_PATH_PARTS = new Set(["__proto__", "prototype", "constructor"]);
const CUSTOM_VIEW_DOM_EVENTS = Object.freeze([
  ["click", "click"],
  ["dblclick", "doubleClick"],
  ["contextmenu", "rightClick"],
  ["auxclick", "middleClick"],
  ["pointerdown", "pointerDown"],
  ["pointerup", "pointerUp"],
  ["pointerover", "hover"],
  ["focusin", "focus"],
  ["focusout", "blur"],
  ["keydown", "keyDown"],
  ["keyup", "keyUp"]
]);

export function normalizeSheetUIBoundPath(value) {
  const path = String(value ?? "").trim().replace(/^system\./, "");
  if (!path || !/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(path)) return "";
  if (path.split(".").some(part => RESERVED_PATH_PARTS.has(part))) return "";
  return path;
}

function getComponent(sheet, id) {
  return (sheet?._currentLayout?.components ?? []).find(item => String(item.id) === String(id)) ?? null;
}

function getBoundValue(sheet, component) {
  const definition = getSheetUIComponent(component?.type);
  if (!component?.dataPath || !definition?.supportsBinding || definition.valueKind === "multi") return component?.ui?.value;
  const context = sheet?._componentContext?.(component);
  return context?.value ?? component?.ui?.value;
}

async function persistComponentField(sheet, id, field, value) {
  const layouts = await sheet._readLayouts();
  const active = sheet._activeLayoutId();
  const layout = layouts?.[active];
  const component = layout?.components?.find(item => String(item.id) === String(id));
  if (!component || !RUNTIME_TYPES.has(component.type)) return false;

  const definition = getSheetUIComponent(component.type);
  if (field === "value" && component.dataPath && definition?.supportsBinding && definition.valueKind !== "multi") {
    const path = normalizeSheetUIBoundPath(component.dataPath);
    if (!path) {
      globalThis.ui?.notifications?.warn?.("O vínculo deste controle não é um caminho válido de dados do Actor.");
      return false;
    }
    if (typeof sheet._writeSheetUIBoundValue !== "function") {
      throw new Error("O serviço de propriedades do Actor não está disponível para este controle.");
    }
    const kind = definition.valueKind === "boolean" ? "boolean" : definition.valueKind === "number" ? "number" : "string";
    await sheet._writeSheetUIBoundValue(component.dataPath, value, kind);
    return true;
  }

  const normalized = normalizeSheetUIComponent(component.type, component.ui ?? {});
  if (field === "value") normalized.value = value;
  else if (field === "expanded" && component.type === "accordion") normalized.expanded = value === true;
  else return false;

  component.ui = normalized;
  sheet._currentLayout = layout;
  const history = sheet._captureHistory();
  await sheet._writeLayouts(layouts, active, { render: false, history });
  return true;
}

function applySlot(node, name, ui, state = "idle") {
  if (!node) return;
  node.dataset.nexusUiSlot = name;
  if (ui.appearance.variant !== "inherit") node.dataset.variant = ui.appearance.variant;
  if (ui.appearance.size !== "inherit") node.dataset.size = ui.appearance.size;
  node.dataset.state = state;
}

function createLabel(documentRef, text) {
  const label = documentRef.createElement("span");
  label.className = "nexus-sheet-ui-label";
  label.textContent = String(text ?? "");
  return label;
}


function createUiNode(doc, tag, className = "", text = null) {
  const element = doc.createElement(tag);
  if (className) element.className = className;
  if (text !== null) element.textContent = String(text);
  return element;
}

function renderCatalogControl(sheet, component, content, doc, ui, props, value, disabled, label) {
  const type = component.type;
  const helper = String(props.helperText || props.description || "");
  const wrap = createUiNode(doc, "div", "nexus-sheet-ui-field");
  const heading = createLabel(doc, label);
  applySlot(heading, "label", ui);
  wrap.append(heading);
  if (helper) wrap.append(createUiNode(doc, "small", "nexus-sheet-ui-helper", helper));

  if (["textarea","number-field","slider","date-picker","time-picker","color-picker","rating","search-field","password-field","email-field","url-field","file-picker"].includes(type)) {
    const input = doc.createElement(type === "textarea" ? "textarea" : "input");
    input.dataset.sheetUiControl = "value";
    if (type !== "textarea") input.type = ({ "number-field": "number", slider: "range", "date-picker": "date", "time-picker": "time", "color-picker": "color", rating: "number", "password-field": "password", "email-field": "email", "url-field": "url", "search-field": "search" })[type] || "text";
    input.value = String(value ?? (type === "color-picker" ? "#78b7e8" : ""));
    if (type === "textarea") { input.rows = Number(props.rows || 4); input.maxLength = Number(props.maxLength || 2000); input.placeholder = String(props.placeholder || ""); }
    if (["number-field", "slider", "rating"].includes(type)) {
      input.min = String(props.min ?? 0); input.max = String(props.max ?? (type === "rating" ? 5 : 100));
      input.step = String(props.step ?? (type === "rating" && props.allowHalf ? .5 : 1));
    }
    input.disabled = disabled; input.required = props.required === true; input.readOnly = props.readOnly === true;
    applySlot(input, "control", ui, disabled ? "disabled" : "idle");
    input.addEventListener("pointerdown", event => event.stopPropagation());
    wrap.append(input);
    if (type === "file-picker") {
      const browse = createUiNode(doc, "button", "nexus-sheet-ui-button", "Procurar arquivo");
      browse.type = "button"; browse.disabled = disabled;
      browse.addEventListener("click", event => {
        event.stopPropagation();
        const Picker = globalThis.FilePicker;
        if (typeof Picker !== "function") return;
        new Picker({ type: "image", current: input.value, callback: path => {
          input.value = String(path || "");
          input.dispatchEvent(new Event("change", { bubbles: true }));
        } }).render(true);
      });
      wrap.append(browse);
    }
    if (type === "search-field" && props.clearable !== false) {
      const clear = createUiNode(doc, "button", "nexus-sheet-ui-button nexus-sheet-ui-clear", "Limpar");
      clear.type = "button"; clear.disabled = disabled;
      clear.addEventListener("click", event => {
        event.stopPropagation(); input.value = "";
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
      wrap.append(clear);
    }
    content.append(wrap); return true;
  }

  if (type === "date-range-picker") {
    const parts = String(value || "").split("|");
    const range = createUiNode(doc, "div", "nexus-sheet-ui-date-range");
    for (const [index, part] of ["start", "end"].entries()) {
      const input = doc.createElement("input"); input.type = "date"; input.dataset.sheetUiControl = "value";
      input.dataset.rangePart = part; input.value = parts[index] || ""; input.disabled = disabled;
      applySlot(input, "control", ui); range.append(input);
    }
    wrap.append(range); content.append(wrap); return true;
  }

  if (["select", "multi-select", "radio", "checkbox-group", "switch-group"].includes(type)) {
    const options = props.options || [];
    if (type === "radio" || type === "checkbox-group" || type === "switch-group") {
      const group = createUiNode(doc, "div", "nexus-sheet-ui-choice-group");
      group.setAttribute("role", type === "radio" ? "radiogroup" : "group");
      group.dataset.orientation = props.orientation || "vertical";
      for (const option of options) {
        const row = createUiNode(doc, "label", type === "switch-group" ? "nexus-sheet-ui-choice is-switch" : "nexus-sheet-ui-choice");
        const input = doc.createElement("input");
        input.type = type === "radio" ? "radio" : "checkbox";
        input.name = "nexus-ui-" + component.id; input.value = option.value;
        input.checked = type === "radio" ? String(value ?? "") === option.value : Array.isArray(value) && value.includes(option.value);
        input.disabled = disabled || option.disabled === true; input.dataset.sheetUiControl = "value";
        const definition = getSheetUIComponent(type);
        if (definition.slots.includes("item")) applySlot(row, "item", ui);
        if (definition.slots.includes("control")) applySlot(input, "control", ui, input.checked ? "checked" : "unchecked");
        if (type === "switch-group") {
          input.className = "nexus-sheet-ui-native-control";
          const track = createUiNode(doc, "span", "nexus-sheet-ui-switch-track");
          const thumb = createUiNode(doc, "span", "nexus-sheet-ui-switch-thumb");
          applySlot(track, "track", ui, input.checked ? "checked" : "unchecked");
          applySlot(thumb, "thumb", ui, input.checked ? "checked" : "unchecked");
          track.append(thumb); row.append(input, track);
        } else {
          const indicator = createUiNode(doc, "span", "nexus-sheet-ui-choice-indicator");
          if (definition.slots.includes("indicator")) applySlot(indicator, "indicator", ui, input.checked ? "checked" : "unchecked");
          row.append(input, indicator);
        }
        const text = createUiNode(doc, "span", "nexus-sheet-ui-label", option.label);
        if (definition.slots.includes("item-label")) applySlot(text, "item-label", ui);
        else if (definition.slots.includes("label")) applySlot(text, "label", ui);
        row.append(text); group.append(row);
      }
      wrap.append(group);
    } else {
      const select = doc.createElement("select");
      select.dataset.sheetUiControl = "value"; select.multiple = type === "multi-select";
      if (select.multiple) select.size = Math.min(6, Math.max(2, options.length));
      else { const empty = createUiNode(doc, "option", "", props.placeholder || "Selecione…"); empty.value = ""; empty.disabled = true; select.append(empty); }
      for (const option of options) {
        const item = createUiNode(doc, "option", "", option.label); item.value = option.value; item.disabled = option.disabled === true; select.append(item);
      }
      if (select.multiple) { const selected = new Set(Array.isArray(value) ? value.map(String) : []); [...select.options].forEach(option => { option.selected = selected.has(option.value); }); }
      else select.value = String(value ?? "");
      select.disabled = disabled; select.required = props.required === true;
      applySlot(select, "control", ui, disabled ? "disabled" : "idle");
      select.addEventListener("pointerdown", event => event.stopPropagation()); wrap.append(select);
    }
    content.append(wrap); return true;
  }

  if (["icon-button", "button-group", "segmented-control", "toolbar", "menu-bar"].includes(type)) {
    const group = createUiNode(doc, "div", "nexus-sheet-ui-button-group");
    group.dataset.orientation = props.orientation || "horizontal";
    if (type === "icon-button") {
      const button = createUiNode(doc, "button", "nexus-sheet-ui-button nexus-sheet-ui-icon-button", props.icon || label);
      button.type = "button"; button.disabled = disabled; button.setAttribute("aria-label", props.ariaLabel || label);
      applySlot(button, "icon", ui, disabled ? "disabled" : "idle");
      button.addEventListener("click", event => { event.stopPropagation(); if (!disabled) void sheet._runComponentAction?.(component.id, "click"); });
      group.append(button);
    } else for (const option of props.options || []) {
      const button = createUiNode(doc, "button", "nexus-sheet-ui-button", option.label);
      button.type = "button"; button.disabled = disabled || option.disabled === true;
      button.setAttribute("aria-pressed", String(String(value ?? "") === option.value));
      const definition = getSheetUIComponent(type);
      if (definition.slots.includes("item")) applySlot(button, "item", ui);
      button.addEventListener("click", event => {
        event.stopPropagation();
        if (button.disabled) return;
        if (["toolbar", "menu-bar"].includes(type)) void sheet._runComponentAction?.(component.id, "click");
        else void persistComponentField(sheet, component.id, "value", option.value);
      });
      group.append(button);
    }
    content.append(group); return true;
  }

  if (type === "toggle") {
    const row = createUiNode(doc, "label", "nexus-sheet-ui-inline is-switch");
    const input = doc.createElement("input"); input.type = "checkbox"; input.checked = value === true;
    input.disabled = disabled; input.dataset.sheetUiControl = "value"; input.setAttribute("role", "switch");
    const track = createUiNode(doc, "span", "nexus-sheet-ui-switch-track");
    track.append(createUiNode(doc, "span", "nexus-sheet-ui-switch-thumb"));
    const text = createLabel(doc, label); applySlot(text, "label", ui);
    row.append(input, track, text); content.append(row); return true;
  }

  if (type === "dialog" || type === "drawer") {
    const trigger = createUiNode(doc, "button", "nexus-sheet-ui-button", label);
    trigger.type = "button"; trigger.disabled = disabled; applySlot(trigger, "trigger", ui, disabled ? "disabled" : "idle");
    const dialog = createUiNode(doc, "dialog", type === "drawer" ? "nexus-sheet-ui-dialog is-drawer" : "nexus-sheet-ui-dialog");
    dialog.setAttribute("aria-label", label);
    const header = createUiNode(doc, "header", "nexus-sheet-ui-dialog-header");
    const title = createUiNode(doc, "strong", "", label); applySlot(header, "header", ui); applySlot(title, "title", ui); header.append(title);
    const close = createUiNode(doc, "button", "nexus-sheet-ui-button", "Fechar");
    close.type = "button"; applySlot(close, "close", ui); close.addEventListener("click", event => { event.stopPropagation(); dialog.close?.(); });
    header.append(close);
    const body = createUiNode(doc, "div", "nexus-sheet-ui-dialog-content", props.content || props.description || helper || "Conteúdo do diálogo.");
    applySlot(body, "content", ui); dialog.append(header, body);
    trigger.addEventListener("click", event => {
      event.stopPropagation();
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    });
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dialog.close?.();
    });
    content.append(trigger, dialog); return true;
  }

  if (["accordion", "collapsible", "popover", "dropdown-menu", "tooltip"].includes(type)) {
    const details = createUiNode(doc, "details", "nexus-sheet-ui-disclosure");
    details.open = Object.hasOwn(component.ui ?? {}, "expanded") ? component.ui.expanded === true : props.initiallyExpanded === true;
    const summary = createUiNode(doc, "summary", "", label);
    const panel = createUiNode(doc, "div", "nexus-sheet-ui-disclosure-content", props.content || helper || "Conteúdo da seção.");
    applySlot(details, "item", ui, details.open ? "expanded" : "collapsed");
    applySlot(summary, "trigger", ui, details.open ? "expanded" : "collapsed");
    applySlot(panel, "content", ui);
    details.append(summary, panel);
    details.addEventListener("toggle", () => {
      const state = details.open ? "expanded" : "collapsed";
      details.dataset.state = state; summary.dataset.state = state;
      void persistComponentField(sheet, component.id, "expanded", details.open);
    });
    content.append(details); return true;
  }

  if (["statistic", "metric", "empty-state", "callout", "timeline", "code-block", "key-value", "carousel", "command-menu", "calendar"].includes(type)) {
    if (type === "calendar") {
      const input = doc.createElement("input"); input.type = "date"; input.dataset.sheetUiControl = "value";
      input.value = String(value || ""); input.disabled = disabled; applySlot(input, "control", ui); content.append(input); return true;
    }
    if (type === "carousel") {
      const items = props.options || []; const index = Math.max(0, items.findIndex(item => item.value === String(value || items[0]?.value || "")));
      const wrap = createUiNode(doc, "div", "nexus-sheet-ui-carousel");
      wrap.append(createUiNode(doc, "div", "nexus-sheet-ui-carousel-item", items[index]?.label || "Sem itens"));
      const controls = createUiNode(doc, "div", "nexus-sheet-ui-button-group");
      for (const [caption, next] of [["‹", Math.max(0, index - 1)], ["›", Math.min(items.length - 1, index + 1)]]) {
        const button = createUiNode(doc, "button", "nexus-sheet-ui-button", caption); button.type = "button"; button.disabled = disabled || !items.length || next === index;
        button.addEventListener("click", event => { event.stopPropagation(); if (!button.disabled) void persistComponentField(sheet, component.id, "value", items[next].value); });
        controls.append(button);
      }
      wrap.append(controls); content.append(wrap); return true;
    }
    if (type === "key-value") {
      const dl = createUiNode(doc, "dl", "nexus-sheet-ui-key-value");
      for (const option of props.options || []) { dl.append(createUiNode(doc, "dt", "", option.label), createUiNode(doc, "dd", "", option.value)); }
      content.append(dl); return true;
    }
    if (type === "code-block") {
      const pre = createUiNode(doc, "pre", "nexus-sheet-ui-code");
      pre.append(createUiNode(doc, "code", "", props.text || component.text || "")); content.append(pre); return true;
    }
    if (type === "timeline" || type === "command-menu") {
      const list = createUiNode(doc, type === "command-menu" ? "div" : "ol", "nexus-sheet-ui-list");
      if (type === "command-menu") list.setAttribute("role", "menu");
      for (const option of props.options || []) {
        const item = createUiNode(doc, type === "command-menu" ? "button" : "div", "nexus-sheet-ui-list-item", option.label);
        if (type === "command-menu") {
          item.type = "button"; item.setAttribute("role", "menuitem");
          item.addEventListener("click", event => { event.stopPropagation(); void sheet._runComponentAction?.(component.id, "click"); });
        }
        if (option.description) item.append(createUiNode(doc, "small", "", option.description));
        list.append(item);
      }
      content.append(list); return true;
    }
    const panel = createUiNode(doc, "section", "nexus-sheet-ui-" + type);
    panel.append(createUiNode(doc, "strong", "", props.text || label));
    if (props.description || props.unit) panel.append(createUiNode(doc, "p", "", props.description || props.unit));
    if (type === "callout") panel.dataset.severity = props.severity || "info";
    if (type === "statistic" || type === "metric") panel.append(createUiNode(doc, "output", "nexus-sheet-ui-value", value ?? props.text ?? "0"));
    content.append(panel); return true;
  }

  if (type === "progress") {
    const progress = doc.createElement("progress");
    progress.max = Number(props.max || 100); progress.value = Math.max(Number(props.min || 0), Math.min(progress.max, Number(value || 0)));
    applySlot(progress, "track", ui); wrap.append(progress);
    if (props.showValue !== false) wrap.append(createUiNode(doc, "small", "nexus-sheet-ui-value", progress.value + " / " + progress.max));
    content.append(wrap); return true;
  }

  if (["badge", "chip", "alert", "divider", "typography", "spinner", "skeleton", "card", "avatar", "image"].includes(type)) {
    const tag = type === "alert" ? "section" : type === "card" ? "article" : type === "divider" ? "div" : type === "typography" ? (["p","span","h1","h2","h3","small"].includes(props.as) ? props.as : "p") : "span";
    const display = createUiNode(doc, tag, "nexus-sheet-ui-" + type, props.text || label);
    if (type === "alert") { display.setAttribute("role", "status"); display.dataset.severity = props.severity || "info"; if (helper) display.append(createUiNode(doc, "p", "", helper)); }
    if (type === "badge" || type === "chip") display.dataset.tone = props.color || "neutral";
    if (type === "divider") { display.setAttribute("role", "separator"); display.dataset.orientation = props.orientation || "horizontal"; }
    if (type === "spinner") { display.setAttribute("role", "status"); display.setAttribute("aria-label", props.label || "Carregando"); }
    if (type === "skeleton") { display.dataset.shape = props.shape || "text"; display.setAttribute("aria-hidden", "true"); }
    if (type === "card" && props.description) display.append(createUiNode(doc, "p", "", props.description));
    if ((type === "avatar" || type === "image") && props.src) {
      const img = doc.createElement("img"); img.src = String(props.src); img.alt = String(props.alt || label); img.loading = "lazy";
      img.style.objectFit = type === "image" ? (props.fit || "contain") : "cover"; display.replaceChildren(img);
    }
    const slotName = ({ badge: "label", chip: "label", alert: "description", divider: "label", typography: "text", spinner: "indicator", skeleton: "shape", card: "content", avatar: props.src ? "image" : "fallback", image: "image", statistic: "value", metric: "value", "empty-state": "description", callout: "content" })[type];
    if (slotName) applySlot(display, slotName, ui);
    content.append(display); return true;
  }

  if (type === "stepper") {
    const steps = createUiNode(doc, "ol", "nexus-sheet-ui-stepper");
    const current = Math.max(0, Number(value || 0));
    for (const [index, option] of (props.options || []).entries()) {
      const button = createUiNode(doc, "button", "nexus-sheet-ui-step", option.label);
      button.type = "button"; button.disabled = disabled || index === current;
      button.setAttribute("aria-current", index === current ? "step" : "false");
      applySlot(button, "step", ui, index === current ? "current" : "idle");
      button.addEventListener("click", event => { event.stopPropagation(); if (!button.disabled) void persistComponentField(sheet, component.id, "value", index); });
      const item = createUiNode(doc, "li"); item.append(button); steps.append(item);
    }
    content.append(steps); return true;
  }

  if (["list", "tree-view", "breadcrumb", "stepper"].includes(type)) {
    const list = createUiNode(doc, type === "breadcrumb" ? "nav" : "ul", "nexus-sheet-ui-list");
    if (type === "breadcrumb") list.setAttribute("aria-label", label);
    for (const option of props.options || []) {
      const item = createUiNode(doc, "li", "", "");
      if (type === "tree-view") {
        const details = createUiNode(doc, "details");
        const summary = createUiNode(doc, "summary", "", option.label);
        const body = createUiNode(doc, "div", "", option.description || "");
        details.append(summary, body);
        if (props.selectable !== false) {
          const choose = createUiNode(doc, "button", "nexus-sheet-ui-list-select", "Selecionar");
          choose.type = "button"; choose.setAttribute("aria-pressed", String(String(value ?? "") === option.value));
          choose.addEventListener("click", event => { event.stopPropagation(); void persistComponentField(sheet, component.id, "value", option.value); });
          details.append(choose);
        }
        item.append(details);
      } else if (type === "list" && props.selectable === true) {
        const choose = createUiNode(doc, "button", "nexus-sheet-ui-list-select", option.label);
        choose.type = "button"; choose.setAttribute("aria-pressed", String(String(value ?? "") === option.value));
        choose.addEventListener("click", event => { event.stopPropagation(); void persistComponentField(sheet, component.id, "value", option.value); });
        item.append(choose);
      } else item.textContent = option.label;
      list.append(item);
    }
    content.append(list); return true;
  }

  if (type === "pagination") {
    const nav = createUiNode(doc, "nav", "nexus-sheet-ui-pagination");
    nav.setAttribute("aria-label", label);
    const page = Math.max(1, Number(value || props.page || 1));
    const count = Math.max(1, Number(props.pageCount || 1));
    for (const [caption, next] of [["‹", Math.max(1, page - 1)], [String(page), page], ["›", Math.min(count, page + 1)]]) {
      const button = createUiNode(doc, "button", "nexus-sheet-ui-button", caption);
      button.type = "button"; button.disabled = disabled || next === page;
      button.addEventListener("click", event => { event.stopPropagation(); if (!button.disabled) void persistComponentField(sheet, component.id, "value", next); });
      nav.append(button);
    }
    content.append(nav); return true;
  }

  if (type === "tabs") {
    const tabs = createUiNode(doc, "div", "nexus-sheet-ui-tabs");
    const list = createUiNode(doc, "div", "nexus-sheet-ui-tab-list"); list.setAttribute("role", "tablist");
    const options = props.options || []; const selected = String(value || options[0]?.value || "");
    for (const option of options) {
      const button = createUiNode(doc, "button", "nexus-sheet-ui-tab", option.label); button.type = "button";
      button.setAttribute("role", "tab"); button.setAttribute("aria-selected", String(option.value === selected));
      button.addEventListener("click", event => { event.stopPropagation(); void persistComponentField(sheet, component.id, "value", option.value); }); list.append(button);
    }
    tabs.append(list, createUiNode(doc, "div", "nexus-sheet-ui-tab-panel", selected)); content.append(tabs); return true;
  }
  return false;
}

function renderControl(sheet, component, card, content, documentRef) {
  const definition = getSheetUIComponent(component.type);
  if (!definition) return;
  const ui = normalizeSheetUIComponent(component.type, component.ui ?? {});
  component.ui = { ...(component.ui ?? {}), ...ui };
  const props = ui.props;
  const labelText = String(component.customLabel || component.text || props.label || definition.label);
  const value = getBoundValue(sheet, component);
  const disabled = props.disabled === true;

  card.dataset.nexusUiType = component.type;
  if (ui.appearance.variant !== "inherit") {
    card.dataset.nexusInstanceVariant = ui.appearance.variant;
    card.dataset.variant = ui.appearance.variant;
  } else {
    delete card.dataset.nexusInstanceVariant;
    delete card.dataset.variant;
  }
  if (ui.appearance.size !== "inherit") {
    card.dataset.nexusInstanceSize = ui.appearance.size;
    card.dataset.size = ui.appearance.size;
  } else {
    delete card.dataset.nexusInstanceSize;
    delete card.dataset.size;
  }
  const initiallyExpanded = Object.hasOwn(component.ui ?? {}, "expanded")
    ? component.ui.expanded === true
    : props.initiallyExpanded === true;
  const initialState = disabled ? "disabled"
    : (component.type === "checkbox" || component.type === "switch") ? (value === true ? "checked" : "unchecked")
      : component.type === "combobox" ? (String(value ?? "") ? "selected" : "empty")
        : component.type === "accordion" ? (initiallyExpanded ? "expanded" : "collapsed")
          : "idle";
  card.dataset.state = initialState;
  card.classList.add("nexus-sheet-ui-runtime");
  content.replaceChildren();

  if (ui.customView?.enabled) {
    const customRoot = renderCustomViewWithDefaultControl(sheet, component, card, documentRef, ui.customView);
    if (customRoot) {
      content.append(customRoot);
      return;
    }
  }

  if (component.type === "button") {
    const button = documentRef.createElement("button");
    button.type = "button";
    button.className = "nexus-sheet-ui-button";
    button.dataset.sheetUiAction = "click";
    button.disabled = disabled;
    const buttonLabel = createLabel(documentRef, labelText);
    applySlot(buttonLabel, "label", ui, disabled ? "disabled" : "idle");
    button.append(buttonLabel);
    button.setAttribute("aria-label", labelText);
    button.addEventListener("pointerdown", event => event.stopPropagation());
    button.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      if (!button.disabled) void sheet._runComponentAction?.(component.id, "click");
    });
    content.append(button);
    return;
  }

  if (component.type === "checkbox" || component.type === "switch") {
    const label = documentRef.createElement("label");
    label.className = "nexus-sheet-ui-inline" + (component.type === "switch" ? " is-switch" : "");
    const input = documentRef.createElement("input");
    input.type = "checkbox";
    input.className = "nexus-sheet-ui-native-control";
    input.dataset.sheetUiControl = "value";
    input.checked = value === true;
    input.disabled = disabled;
    if (component.type === "switch") input.setAttribute("role", "switch");
    input.setAttribute("aria-label", labelText);
    input.addEventListener("pointerdown", event => event.stopPropagation());
    const indicator = documentRef.createElement("span");
    const state = disabled ? "disabled" : (input.checked ? "checked" : "unchecked");
    if (component.type === "switch") {
      const thumb = documentRef.createElement("span");
      indicator.className = "nexus-sheet-ui-switch-track";
      thumb.className = "nexus-sheet-ui-switch-thumb";
      applySlot(indicator, "track", ui, state);
      applySlot(thumb, "thumb", ui, state);
      indicator.append(thumb);
    } else {
      indicator.className = "nexus-sheet-ui-checkbox-indicator";
      applySlot(indicator, "indicator", ui, state);
    }
    const labelTextNode = createLabel(documentRef, labelText);
    applySlot(input, "control", ui, state);
    applySlot(labelTextNode, "label", ui);
    label.append(input, indicator, labelTextNode);
    content.append(label);
    return;
  }

  if (component.type === "combobox") {
    const label = documentRef.createElement("label");
    label.className = "nexus-sheet-ui-field";
    label.append(createLabel(documentRef, labelText));
    const select = documentRef.createElement("select");
    select.className = "nexus-sheet-ui-control";
    select.dataset.sheetUiControl = "value";
    applySlot(label.querySelector(".nexus-sheet-ui-label"), "label", ui);
    applySlot(select, "control", ui, disabled ? "disabled" : (value ? "selected" : "empty"));
    select.disabled = disabled;
    const placeholder = documentRef.createElement("option");
    placeholder.value = "";
    placeholder.textContent = String(props.placeholder || "Selecione…");
    placeholder.disabled = true;
    select.append(placeholder);
    for (const option of props.options) {
      const node = documentRef.createElement("option");
      node.value = option.value;
      node.textContent = option.label;
      node.disabled = option.disabled;
      applySlot(node, "option", ui, option.disabled ? "disabled" : "idle");
      select.append(node);
    }
    select.value = String(value ?? "");
    if (!select.value) placeholder.selected = true;
    select.setAttribute("aria-label", labelText);
    select.addEventListener("pointerdown", event => event.stopPropagation());
    label.append(select);
    content.append(label);
    return;
  }

  renderCatalogControl(sheet, component, content, documentRef, ui, props, value, disabled, labelText);
}

function renderCustomViewWithDefaultControl(sheet, component, card, documentRef, customView, { preview = false } = {}) {
  if (!customView?.enabled || !getSheetUIComponent(component.type)?.slots.includes("control")) return null;
  const root = buildSheetUIComponentCustomViewElement({
    component: { type: component.type, customView },
    actor: sheet?.actor,
    documentRef
  });
  const controlSlot = root?.querySelector?.('[data-nexus-ui-slot="control"]');
  if (!root || !controlSlot) return null;

  const normalized = normalizeSheetUIComponent(component.type, component.ui ?? {});
  const fallbackContent = documentRef.createElement("div");
  const fallbackComponent = {
    ...component,
    ui: {
      ...(component.ui ?? {}),
      ...normalized,
      props: preview ? { ...normalized.props, disabled: true } : normalized.props,
      customView: { schemaVersion: 1, enabled: false, markup: customView.markup }
    }
  };
  renderControl(sheet, fallbackComponent, card, fallbackContent, documentRef);
  controlSlot.replaceChildren(...fallbackContent.childNodes);

  if (preview) {
    root.dataset.nexusCustomViewPreview = "true";
    root.inert = true;
  }
  return root;
}

let sheetUiPreviewScopeSequence = 0;

export function renderSheetUIComponentCustomViewPreview(sheet, component, documentRef = globalThis.document) {
  if (!component?.type || !documentRef?.createElement) return null;
  const normalized = normalizeSheetUIComponent(component.type, component.ui ?? {
    customView: component.customView
  });
  const customView = component.customView ?? normalized.customView;
  if (!customView?.enabled) return null;
  const previewComponent = {
    ...component,
    ui: { ...(component.ui ?? {}), ...normalized, customView }
  };
  const scope = "nexus-preview-" + (++sheetUiPreviewScopeSequence);
  const previewRoot = documentRef.createElement("div");
  previewRoot.dataset.nexusSheetUiScope = scope;
  const previewCard = documentRef.createElement("article");
  previewCard.className = "nexus-component nexus-ui-component";
  previewCard.dataset.id = String(component.id ?? "custom-preview");
  previewCard.dataset.nexusUiType = component.type;
  const customRoot = renderCustomViewWithDefaultControl(
    sheet, previewComponent, previewCard, documentRef, customView, { preview: true }
  );
  if (!customRoot) return null;
  previewCard.append(customRoot);
  previewRoot.append(previewCard);
  const css = buildSheetUIInstanceCss([previewComponent], scope);
  if (css) {
    const style = documentRef.createElement("style");
    style.textContent = css;
    previewRoot.append(style);
  }
  return previewRoot;
}

let sheetUiStyleScopeSequence = 0;

export function refreshSheetUIInstanceStyles(sheet, root) {
  if (!root?.querySelector || !root?.dataset || !root?.ownerDocument) return;
  let scope = root.dataset.nexusSheetUiScope;
  if (!scope) {
    scope = "nexus-sheet-" + (++sheetUiStyleScopeSequence);
    root.dataset.nexusSheetUiScope = scope;
  }
  const css = buildSheetUIInstanceCss(sheet?._currentLayout?.components ?? [], scope);
  let style = root.querySelector("style[data-nexus-sheet-ui-instance-styles]");
  if (!css) {
    style?.remove?.();
    return;
  }
  if (!style) {
    style = root.ownerDocument.createElement("style");
    style.dataset.nexusSheetUiInstanceStyles = "true";
    root.append(style);
  }
  style.textContent = css;
}

export function renderSheetUIComponents(sheet, root) {
  if (!root?.querySelectorAll) return;
  const components = new Map((sheet?._currentLayout?.components ?? []).map(item => [String(item.id), item]));
  root.querySelectorAll(".nexus-component[data-id]").forEach(card => {
    const component = components.get(String(card.dataset.id));
    if (!component || !RUNTIME_TYPES.has(component.type)) return;
    const content = card.querySelector(".nexus-component-content");
    if (content) renderControl(sheet, component, card, content, root.ownerDocument ?? document);
  });
  refreshSheetUIInstanceStyles(sheet, root);

  if (!root.dataset || typeof root.addEventListener !== "function") return;
  if (root.dataset.nexusSheetUiRuntimeBound === "true") return;
  root.dataset.nexusSheetUiRuntimeBound = "true";
  root.addEventListener("change", event => {
    const control = event.target?.closest?.("[data-sheet-ui-control='value']");
    if (!control) return;
    event.stopPropagation();
    const card = control.closest(".nexus-component[data-id]");
    const component = getComponent(sheet, card?.dataset.id);
    if (!component) return;
    let value;
    if (component.type === "date-range-picker") {
      const start = card.querySelector('[data-range-part="start"]')?.value ?? "";
      const end = card.querySelector('[data-range-part="end"]')?.value ?? "";
      value = start + "|" + end;
    } else if (component.type === "checkbox-group" || component.type === "switch-group") {
      value = [...card.querySelectorAll("input[type='checkbox'][data-sheet-ui-control='value']:checked")].map(input => input.value);
    } else if (control.type === "checkbox") value = control.checked;
    else if (control.multiple) value = [...control.selectedOptions].map(option => option.value);
    else if (control.type === "number" || control.type === "range") value = Number(control.value);
    else value = String(control.value ?? "");
    const state = control.disabled ? "disabled" : control.type === "checkbox" ? (value ? "checked" : "unchecked") : (String(control.value ?? "") ? "selected" : "empty");
    card.dataset.state = state;
    card.querySelectorAll("[data-nexus-ui-slot]").forEach(slot => { slot.dataset.state = state; });
    void persistComponentField(sheet, component.id, "value", value).catch(error => {
      console.error("NEXUS | Não foi possível salvar o valor do componente.", error);
      globalThis.ui?.notifications?.error?.("Não foi possível salvar o valor deste componente.");
    });
  });

  for (const [domEvent, interactionEvent] of CUSTOM_VIEW_DOM_EVENTS) {
    root.addEventListener(domEvent, event => {
      const button = event.target?.closest?.(".nexus-sheet-ui-custom-view button[data-nexus-event]");
      if (!button || !root.contains(button) || button.dataset.nexusEvent !== interactionEvent) return;
      if (interactionEvent === "middleClick" && event.button !== 1) return;
      if (interactionEvent === "hover" && button.contains(event.relatedTarget)) return;
      if (sheet?._mode !== "play" || button.disabled || button.closest("[inert]")) return;
      const card = button.closest(".nexus-component[data-id]");
      const component = getComponent(sheet, card?.dataset.id);
      if (!component) return;
      event.stopPropagation();
      if (interactionEvent === "rightClick" || interactionEvent === "middleClick") event.preventDefault();
      const modifiers = [
        event.ctrlKey ? "ctrl" : "",
        event.shiftKey ? "shift" : "",
        event.altKey ? "alt" : "",
        event.metaKey ? "meta" : ""
      ].filter(Boolean);
      const interactionId = String(button.dataset.nexusInteraction ?? "").trim();
      const flows = Array.isArray(component.interactions) ? component.interactions : [];
      if (interactionId && !flows.some(flow => String(flow?.id ?? "") === interactionId && flow?.enabled !== false)) {
        globalThis.ui?.notifications?.warn?.("O comportamento associado a este botão não existe ou está desativado.");
        return;
      }
      void sheet._runComponentAction?.(component.id, interactionEvent, {
        key: String(event.key ?? ""),
        modifiers,
        ...(interactionId ? { interactionId } : {})
      });
    });
  }
}

export function refreshSheetUIComponents(sheet, root) {
  if (!root?.querySelectorAll) return;
  root.querySelectorAll(".nexus-component[data-id].nexus-sheet-ui-runtime").forEach(card => {
    const component = getComponent(sheet, card.dataset.id);
    if (!component) return;
    const control = card.querySelector("[data-sheet-ui-control='value']");
    if (!control || card.contains(root.ownerDocument?.activeElement)) return;
    const value = getBoundValue(sheet, component);
    if (component.type === "date-range-picker") {
      const parts = String(value || "").split("|");
      const start = card.querySelector('[data-range-part="start"]');
      const end = card.querySelector('[data-range-part="end"]');
      if (start) start.value = parts[0] || "";
      if (end) end.value = parts[1] || "";
    } else if (component.type === "checkbox-group" || component.type === "switch-group") {
      const selected = new Set(Array.isArray(value) ? value.map(String) : []);
      card.querySelectorAll("input[type='checkbox'][data-sheet-ui-control='value']").forEach(input => { input.checked = selected.has(input.value); });
    } else if (control.type === "checkbox") control.checked = value === true;
    else if (control.multiple) {
      const selected = new Set(Array.isArray(value) ? value.map(String) : []);
      [...control.options].forEach(option => { option.selected = selected.has(option.value); });
    } else control.value = String(value ?? "");
    const state = control.disabled ? "disabled" : control.type === "checkbox" ? (control.checked ? "checked" : "unchecked") : (control.value ? "selected" : "empty");
    card.dataset.state = state;
    card.querySelectorAll("[data-nexus-ui-slot]").forEach(slot => { slot.dataset.state = state; });
  });
}
