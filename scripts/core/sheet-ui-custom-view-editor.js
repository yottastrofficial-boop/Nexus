import { getSheetUIComponent } from "./sheet-ui-components.js";
import { validateSheetUIComponentMarkup } from "./sheet-ui-document.js";

/**
 * Local editing session for one sheet UI component.
 * Draft changes stay in memory until the caller explicitly commits them.
 */
export class SheetUIComponentEditorDraft {
  constructor(component, { historyLimit = 100 } = {}) {
    if (!component?.id || !component?.type) throw new TypeError("A component with id and type is required.");
    this.componentId = String(component.id);
    this.componentType = String(component.type);
    this.historyLimit = Math.max(2, Math.min(200, Number(historyLimit) || 100));
    this.original = normalizeDraftValue(component.ui?.customView ?? component.customView);
    this.current = { ...this.original };
    this.undoStack = [];
    this.redoStack = [];
    this.validation = { valid: true, markup: this.current.markup, error: "" };
  }

  get value() { return { ...this.current }; }
  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }
  get isDirty() {
    return this.current.enabled !== this.original.enabled || this.current.markup !== this.original.markup;
  }

  update(patch = {}) {
    const next = {
      enabled: patch.enabled === undefined ? this.current.enabled : patch.enabled === true,
      markup: patch.markup === undefined ? this.current.markup : String(patch.markup).slice(0, 24000)
    };
    if (next.enabled === this.current.enabled && next.markup === this.current.markup) return this.value;
    this.undoStack.push(this.current);
    if (this.undoStack.length > this.historyLimit) this.undoStack.shift();
    this.current = next;
    this.redoStack.length = 0;
    return this.value;
  }

  undo() {
    if (!this.canUndo) return this.value;
    this.redoStack.push(this.current);
    this.current = this.undoStack.pop();
    return this.value;
  }

  redo() {
    if (!this.canRedo) return this.value;
    this.undoStack.push(this.current);
    this.current = this.redoStack.pop();
    return this.value;
  }

  validate(definition = getSheetUIComponent(this.componentType)) {
    this.validation = validateSheetUIComponentMarkup(definition, this.current.markup);
    if (this.validation.valid && this.current.enabled && !this.validation.markup.trim()) {
      this.validation = { valid: false, markup: "", error: "Informe uma estrutura HTML antes de ativar a visualização personalizada." };
    }
    return { ...this.validation };
  }

  reset() {
    if (this.isDirty) {
      this.undoStack.push(this.current);
      if (this.undoStack.length > this.historyLimit) this.undoStack.shift();
    }
    this.current = { ...this.original };
    this.redoStack.length = 0;
    this.validation = { valid: true, markup: this.current.markup, error: "" };
    return this.value;
  }

  commit(definition = getSheetUIComponent(this.componentType)) {
    const result = this.validate(definition);
    if (!result.valid) return { saved: false, error: result.error, value: this.value };
    const value = {
      schemaVersion: 1,
      enabled: this.current.enabled,
      markup: result.markup
    };
    this.original = { ...value };
    this.current = { ...value };
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    return { saved: true, value: { ...value } };
  }
}

function normalizeDraftValue(raw) {
  return {
    enabled: raw?.enabled === true,
    markup: String(raw?.markup ?? "")
  };
}

const SAFE_ATTRIBUTES = new Set([
  "class", "title", "aria-label", "role", "data-nexus-ui-slot",
  "colspan", "rowspan", "scope"
]);

function readSafePath(source, path) {
  let value = source;
  for (const part of String(path ?? "").split(".")) {
    if (!part || ["__proto__", "prototype", "constructor"].includes(part)
      || value === null || typeof value !== "object" || !Object.hasOwn(value, part)) return "";
    value = value[part];
  }
  if (value === null || value === undefined || typeof value === "object") return "";
  return String(value);
}

/**
 * Build a detached preview tree from validated markup. No user string is
 * assigned to innerHTML, and data bindings are always rendered as text.
 */
export function buildSheetUIComponentCustomViewElement({
  component,
  actor,
  documentRef = globalThis.document
} = {}) {
  if (!documentRef?.createElement || !component?.customView?.enabled) return null;
  const definition = getSheetUIComponent(component.type);
  const validation = validateSheetUIComponentMarkup(definition, component.customView.markup);
  if (!validation.valid || !validation.markup) return null;

  const template = documentRef.createElement("template");
  template.innerHTML = validation.markup;
  const root = documentRef.createElement("div");
  root.className = "nexus-sheet-ui-custom-view";
  root.dataset.nexusCustomView = "true";

  const copyNode = sourceNode => {
    if (sourceNode.nodeType === 3) return documentRef.createTextNode(sourceNode.nodeValue ?? "");
    if (sourceNode.nodeType !== 1) return null;
    const tag = sourceNode.tagName.toLowerCase();
    const target = documentRef.createElement(tag);
    const binding = sourceNode.getAttribute("data-nexus-bind");
    for (const attribute of [...sourceNode.attributes]) {
      const name = attribute.name.toLowerCase();
      if (name === "data-nexus-bind" || !SAFE_ATTRIBUTES.has(name)) continue;
      target.setAttribute(name, attribute.value);
    }
    if (binding) {
      target.textContent = readSafePath(actor?.system ?? {}, binding);
      return target;
    }
    for (const child of [...sourceNode.childNodes]) {
      const copied = copyNode(child);
      if (copied) target.append(copied);
    }
    return target;
  };

  for (const child of [...template.content.childNodes]) {
    const copied = copyNode(child);
    if (copied) root.append(copied);
  }
  return root;
}

export function renderSheetUIComponentCustomViewPreview(options = {}) {
  const root = buildSheetUIComponentCustomViewElement(options);
  if (!root) return null;
  root.classList.add("nexus-sheet-ui-custom-preview");
  root.dataset.nexusCustomViewPreview = "true";
  return root;
}
