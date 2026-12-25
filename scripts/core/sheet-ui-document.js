/**
 * Safe custom-view document contract for NEXUS sheet UI components.
 *
 * This module validates a deliberately small HTML subset. It does not execute
 * scripts, inline event handlers, styles, URLs, forms, or arbitrary browser features.
 * Rendering may only consume the canonical markup returned by this validator.
 */
export const SHEET_UI_CUSTOM_VIEW_SCHEMA_VERSION = 1;
import { INTERACTION_EVENTS } from "./logic-events.js";

const CUSTOM_VIEW_EVENTS = new Set([
  "click", "doubleClick", "rightClick", "middleClick", "pointerDown", "pointerUp",
  "hover", "focus", "blur", "keyDown", "keyUp"
].filter(event => INTERACTION_EVENTS.includes(event)));

export const SHEET_UI_CUSTOM_VIEW_LIMITS = Object.freeze({
  maxMarkupLength: 24000,
  maxNodes: 600,
  maxDepth: 12,
  maxBindings: 50,
  maxAttributesPerElement: 8
});

const ALLOWED_TAGS = new Set([
  "article", "aside", "blockquote", "caption", "code", "dd", "details", "div",
  "dl", "dt", "em", "figcaption", "figure", "footer", "h1", "h2", "h3", "h4",
  "h5", "h6", "header", "hr", "i", "li", "main", "ol", "p", "pre", "section",
  "small", "span", "strong", "summary", "table", "tbody", "td", "th", "thead",
  "tr", "ul", "b", "br", "button"
]);
const VOID_TAGS = new Set(["br", "hr"]);
const ALLOWED_ROLES = new Set([
  "article", "cell", "columnheader", "definition", "group", "list", "listitem",
  "note", "presentation", "row", "rowgroup", "rowheader", "status", "term"
]);
const RESERVED_PATH_PARTS = new Set(["__proto__", "prototype", "constructor"]);
const ATTRIBUTE_NAMES = new Set([
  "class", "title", "aria-label", "role", "type", "data-nexus-ui-slot",
  "data-nexus-bind", "data-nexus-event", "data-nexus-interaction", "colspan", "rowspan", "scope"
]);

const invalid = error => ({ valid: false, markup: "", error });

function normalizeBindingPath(value) {
  const path = String(value ?? "").trim().replace(/^system\./, "");
  if (!path || path.length > 180 || !/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(path)) return "";
  if (path.split(".").some(part => RESERVED_PATH_PARTS.has(part))) return "";
  return path;
}

function escapeAttribute(value) {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function parseAttributes(source, definition, tag) {
  const attributes = [];
  let bindingCount = 0;
  const seen = new Set();
  let remaining = source;
  while (remaining.length) {
    const whitespace = remaining.match(/^\s+/);
    if (whitespace) {
      remaining = remaining.slice(whitespace[0].length);
      if (!remaining.length) break;
    }
    const match = remaining.match(/^([a-z][a-z0-9-]*)(?:\s*=\s*"([^"]*)")?/i);
    if (!match) return { valid: false, error: "Atributo HTML inválido. Use atributos permitidos e valores entre aspas duplas." };
    remaining = remaining.slice(match[0].length);
    const name = match[1].toLowerCase();
    const value = match[2];
    if (value === undefined || !ATTRIBUTE_NAMES.has(name)) {
      return { valid: false, error: "Atributo não permitido: " + name + "." };
    }
    if (seen.has(name)) return { valid: false, error: "Atributo duplicado: " + name + "." };
    seen.add(name);

    let normalized = value;
    if (name === "class") {
      const tokens = value.trim().split(/\s+/).filter(Boolean);
      if (!tokens.length || tokens.length > 10 || tokens.some(token => !/^custom-[a-zA-Z0-9_-]{1,40}$/.test(token))) {
        return { valid: false, error: "Use até 10 classes com prefixo custom-, sem nomes reservados do Foundry ou do NEXUS." };
      }
      normalized = tokens.join(" ");
    } else if (name === "title" || name === "aria-label") {
      if (!value.trim() || value.length > 180 || /[\u0000-\u001f]/.test(value)) {
        return { valid: false, error: "Texto de atributo vazio ou acima do limite." };
      }
    } else if (name === "role") {
      if (!ALLOWED_ROLES.has(value)) return { valid: false, error: "Role semântica não permitida: " + value + "." };
    } else if (name === "type") {
      if (tag !== "button" || value !== "button") return { valid: false, error: "Botões personalizados devem usar type=\"button\"." };
    } else if (name === "data-nexus-event") {
      if (tag !== "button" || !CUSTOM_VIEW_EVENTS.has(value)) return { valid: false, error: "Evento declarativo não permitido: " + value + "." };
    } else if (name === "data-nexus-interaction") {
      if (tag !== "button" || !/^[a-zA-Z0-9_-]{1,120}$/.test(value)) return { valid: false, error: "Identificador de comportamento inválido." };
    } else if (name === "data-nexus-ui-slot") {
      if (!definition.slots.includes(value)) return { valid: false, error: "Slot não pertence a este componente: " + value + "." };
    } else if (name === "data-nexus-bind") {
      bindingCount += 1;
      normalized = normalizeBindingPath(value);
      if (!normalized) return { valid: false, error: "Vínculo inválido. Informe um caminho simples de propriedade do personagem." };
    } else if (name === "colspan" || name === "rowspan") {
      const number = Number(value);
      if (!Number.isInteger(number) || number < 1 || number > 20) return { valid: false, error: "Valor de " + name + " deve estar entre 1 e 20." };
      normalized = String(number);
    } else if (name === "scope") {
      if (!["row", "col", "rowgroup", "colgroup"].includes(value)) return { valid: false, error: "Valor de scope inválido." };
    }
    attributes.push(name + '="' + escapeAttribute(normalized) + '"');
  }
  if (attributes.length > SHEET_UI_CUSTOM_VIEW_LIMITS.maxAttributesPerElement) {
    return { valid: false, error: "Limite de atributos por elemento excedido." };
  }
  return { valid: true, attributes, bindingCount };
}

/**
 * Validate a component-specific HTML fragment and return canonical markup.
 * Arbitrary HTML, executable attributes, scripts, styles, URLs and form
 * controls are rejected instead of being stripped silently.
 */
export function validateSheetUIComponentMarkup(definition, source) {
  if (!definition || definition.renderer !== "catalog" || !definition.slots.includes("control")) {
    return invalid("Este componente não possui um slot de controle compatível com HTML personalizado.");
  }
  const markup = String(source ?? "");
  if (markup.length > SHEET_UI_CUSTOM_VIEW_LIMITS.maxMarkupLength) {
    return invalid("Limite de 24.000 caracteres para o HTML do componente.");
  }
  if (!markup.trim()) return { valid: true, markup: "", error: "" };

  const tokenPattern = /<\/?([a-z][a-z0-9-]*)\b([^<>]*)>|([^<]+)|</gi;
  const stack = [];
  const output = [];
  let cursor = 0;
  let nodes = 0;
  let bindings = 0;
  let controlSlots = 0;
  let controlSlotDepth = -1;
  let match;

  while ((match = tokenPattern.exec(markup))) {
    if (match.index !== cursor) return invalid("Estrutura HTML inválida.");
    cursor = tokenPattern.lastIndex;
    nodes += 1;
    if (nodes > SHEET_UI_CUSTOM_VIEW_LIMITS.maxNodes) return invalid("O HTML excede o limite de elementos.");

    if (match[3] !== undefined) {
      output.push(match[3]);
      continue;
    }
    if (match[0] === "<") return invalid("Foi encontrado um caractere '<' sem uma tag HTML válida.");

    const token = match[0];
    const tag = match[1].toLowerCase();
    const rawAttributes = match[2] ?? "";
    const closing = token.startsWith("</");
    const selfClosing = !closing && /\/\s*$/.test(rawAttributes);
    if (!ALLOWED_TAGS.has(tag)) return invalid("Elemento HTML não permitido: <" + tag + ">.");
    if (closing) {
      if (rawAttributes.trim() || stack.at(-1) !== tag) return invalid("Fechamento inválido para </" + tag + ">.");
      stack.pop();
      if (controlSlotDepth === stack.length + 1) controlSlotDepth = -1;
      output.push("</" + tag + ">");
      continue;
    }
    if (selfClosing && !VOID_TAGS.has(tag)) return invalid("Use elementos com abertura e fechamento explícitos.");
    const attributeSource = selfClosing ? rawAttributes.replace(/\/\s*$/, "") : rawAttributes;
    const parsed = parseAttributes(attributeSource, definition, tag);
    if (!parsed.valid) return invalid(parsed.error);
    if (tag === "button" && (
      !parsed.attributes.includes('type="button"')
      || !parsed.attributes.some(attribute => attribute.startsWith("data-nexus-event="))
      || !parsed.attributes.some(attribute => attribute.startsWith("aria-label="))
    )) return invalid("Botões personalizados exigem type=\"button\", aria-label e um data-nexus-event permitido.");
    const hasControlSlot = parsed.attributes.includes('data-nexus-ui-slot="control"');
    if (tag === "button" && (
      stack.includes("button")
      || (controlSlotDepth !== -1 && stack.length >= controlSlotDepth)
    )) return invalid("Botões personalizados não podem ser aninhados nem ficar dentro do slot control.");
    if (hasControlSlot && (
      tag === "button" || VOID_TAGS.has(tag) || stack.includes("button")
    )) return invalid("O slot control deve ser um contêiner não interativo fora de botões.");
    if (hasControlSlot) controlSlotDepth = stack.length + 1;
    bindings += parsed.bindingCount;
    if (hasControlSlot) controlSlots += 1;
    if (controlSlots > 1) return invalid("Use exatamente um slot control para preservar o controle funcional do componente.");
    if (bindings > SHEET_UI_CUSTOM_VIEW_LIMITS.maxBindings) return invalid("Limite de 50 vínculos de propriedade por componente excedido.");
    output.push("<" + tag + (parsed.attributes.length ? " " + parsed.attributes.join(" ") : "") + ">");
    if (!VOID_TAGS.has(tag)) {
      stack.push(tag);
      if (stack.length > SHEET_UI_CUSTOM_VIEW_LIMITS.maxDepth) return invalid("Profundidade máxima de 12 níveis excedida.");
    }
  }

  if (cursor !== markup.length) return invalid("Estrutura HTML incompleta.");
  if (stack.length) return invalid("Há elementos HTML sem fechamento: " + stack.slice(-3).join(", ") + ".");
  if (controlSlots !== 1) return invalid("Inclua exatamente um elemento data-nexus-ui-slot=\"control\" para preservar o controle funcional do componente.");
  return { valid: true, markup: output.join(""), error: "" };
}

/**
 * Normalize the persisted custom view. Invalid input is never made executable;
 * callers must validate edits before writing them to the Actor layout.
 */
export function normalizeSheetUIComponentCustomView(definition, raw = null) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const result = validateSheetUIComponentMarkup(definition, raw.markup);
  if (!result.valid || !result.markup) return null;
  return {
    schemaVersion: SHEET_UI_CUSTOM_VIEW_SCHEMA_VERSION,
    enabled: raw.enabled === true,
    markup: result.markup
  };
}
