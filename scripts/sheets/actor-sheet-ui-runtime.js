import { getSheetUIComponent, normalizeSheetUIComponent } from "../core/sheet-ui-components.js";

const RUNTIME_TYPES = new Set(["button", "checkbox", "switch", "combobox", "accordion"]);
const RESERVED_PATH_PARTS = new Set(["__proto__", "prototype", "constructor"]);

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
  if (!component?.dataPath) return component?.ui?.value;
  const context = sheet?._componentContext?.(component);
  return context?.value ?? component?.ui?.value;
}

async function persistComponentField(sheet, id, field, value) {
  const layouts = await sheet._readLayouts();
  const active = sheet._activeLayoutId();
  const layout = layouts?.[active];
  const component = layout?.components?.find(item => String(item.id) === String(id));
  if (!component || !RUNTIME_TYPES.has(component.type)) return false;

  if (field === "value" && component.dataPath) {
    const path = normalizeSheetUIBoundPath(component.dataPath);
    if (!path) {
      globalThis.ui?.notifications?.warn?.("O vínculo deste controle não é um caminho válido de dados do Actor.");
      return false;
    }
    if (typeof sheet._writeSheetUIBoundValue !== "function") {
      throw new Error("O serviço de propriedades do Actor não está disponível para este controle.");
    }
    const kind = component.type === "checkbox" || component.type === "switch" ? "boolean" : "string";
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
  if (ui.appearance.variant !== "inherit") card.dataset.variant = ui.appearance.variant;
  if (ui.appearance.size !== "inherit") card.dataset.size = ui.appearance.size;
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

  if (component.type === "accordion") {
    const details = documentRef.createElement("details");
    details.className = "nexus-sheet-ui-accordion";
    details.open = initiallyExpanded;
    applySlot(details, "item", ui, details.open ? "expanded" : "collapsed");
    const summary = documentRef.createElement("summary");
    const title = createLabel(documentRef, labelText);
    applySlot(summary, "trigger", ui, details.open ? "expanded" : "collapsed");
    applySlot(title, "title", ui);
    summary.append(title);
    summary.addEventListener("pointerdown", event => event.stopPropagation());
    const panel = documentRef.createElement("div");
    panel.className = "nexus-sheet-ui-accordion-content";
    panel.textContent = String(props.description || props.helperText || "Conteúdo da seção.");
    applySlot(panel, "content", ui);
    details.append(summary, panel);
    details.addEventListener("toggle", () => {
      const state = details.open ? "expanded" : "collapsed";
      details.dataset.state = state;
      summary.dataset.state = state;
      void persistComponentField(sheet, component.id, "expanded", details.open);
    });
    content.append(details);
  }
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
    const value = control.type === "checkbox" ? control.checked : String(control.value ?? "");
    const state = control.disabled ? "disabled" : control.type === "checkbox" ? (value ? "checked" : "unchecked") : (value ? "selected" : "empty");
    card.dataset.state = state;
    card.querySelectorAll("[data-nexus-ui-slot]").forEach(slot => { slot.dataset.state = state; });
    void persistComponentField(sheet, component.id, "value", value).catch(error => {
      console.error("NEXUS | Não foi possível salvar o valor do componente.", error);
      globalThis.ui?.notifications?.error?.("Não foi possível salvar o valor deste componente.");
    });
  });
}

export function refreshSheetUIComponents(sheet, root) {
  if (!root?.querySelectorAll) return;
  root.querySelectorAll(".nexus-component[data-id].nexus-sheet-ui-runtime").forEach(card => {
    const component = getComponent(sheet, card.dataset.id);
    if (!component) return;
    const control = card.querySelector("[data-sheet-ui-control='value']");
    if (!control || control === root.ownerDocument?.activeElement) return;
    const value = getBoundValue(sheet, component);
    if (control.type === "checkbox") control.checked = value === true;
    else control.value = String(value ?? "");
    const state = control.disabled ? "disabled" : control.type === "checkbox" ? (control.checked ? "checked" : "unchecked") : (control.value ? "selected" : "empty");
    card.dataset.state = state;
    card.querySelectorAll("[data-nexus-ui-slot]").forEach(slot => { slot.dataset.state = state; });
  });
}
