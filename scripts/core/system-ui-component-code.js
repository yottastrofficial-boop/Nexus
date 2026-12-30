/**
 * Generates HTML + CSS for ANY System UI component from what the Studio preview really shows.
 *
 * Single source of truth: the structure is the Studio's own preview markup (the partial the Studio already
 * rendered for this component), parsed into a small element tree. The real adapter
 * (`applySystemUIAppearance`, "preview" mode) is then run over that tree with the effective profile, so
 * visual values come from the resolver cascade (variant > component > family > global > catalog default) and
 * behavior values from `systemComponentOptions`, exactly as the preview paints them. Native controls keep their
 * own properties (type, value, checked, disabled, placeholder, min, max, step, rows, ...) because the tree
 * stores them as real attributes. No second description of each component's structure exists here.
 *
 * Button keeps a specialised, self-contained generator (system-ui-button-code.js); this dispatcher selects it.
 * The CSS lists only the declarations NEXUS applies; the component's base look still comes from the NEXUS
 * stylesheet, which is stated in `note`.
 */
import { getSystemUIComponent } from "./system-ui-components.js";
import { applySystemUIAppearance, getEffectiveSystemUIOptions } from "./system-ui-adapter.js";
import { compileSystemUIScopedCss, validateSystemUIComponentCss } from "./system-ui-custom-css.js";
import { generateSystemUIButtonCode } from "./system-ui-button-code.js";

const VOID_TAGS = new Set(["input", "hr", "img", "br", "source"]);
const BOOLEAN_ATTRIBUTES = new Set(["hidden", "disabled", "checked", "open", "selected", "readonly", "required", "multiple"]);
// Preview/runtime markers that are not part of the component's public markup.
const INTERNAL_ATTRIBUTES = new Set(["data-nexus-system-ui-preview", "data-nexus-system-ui-static", "data-nexus-system-ui-original-width"]);
const kebab = value => String(value).replace(/[A-Z]/g, letter => "-" + letter.toLowerCase());
const camel = value => String(value).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
const escapeText = value => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttribute = value => escapeText(value).replace(/"/g, "&quot;");
const unescapeHtml = value => String(value ?? "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

// ---------------------------------------------------------------------------------------------------
// Element tree: just enough DOM for the adapter (dataset, attributes, native-control properties, style, queries).
// ---------------------------------------------------------------------------------------------------
function createRecordingStyle() {
  const custom = new Map();
  return {
    setProperty(key, value) { custom.set(key, String(value)); },
    removeProperty(key) { custom.delete(key); },
    getPropertyValue(key) { return custom.get(key) ?? ""; },
    custom
  };
}

// Simple selectors only: "tag", "[attr]", "[attr=\"value\"]", comma separated. This is all the adapter queries with;
// anything else throws so an unsupported selector can never silently match nothing.
function selectorMatcher(selector) {
  const parts = String(selector).split(",").map(part => part.trim()).filter(Boolean).map(part => {
    const match = /^([a-z][a-z0-9-]*)?(?:\[([a-z0-9-]+)(?:="([^"]*)")?\])?$/i.exec(part);
    if (!match || (!match[1] && !match[2])) throw new Error(`Seletor não suportado pelo gerador de código: ${part}`);
    return { tag: match[1]?.toLowerCase(), attr: match[2], value: match[3] };
  });
  return element => parts.some(part => (!part.tag || element.tag === part.tag)
    && (!part.attr || (Object.hasOwn(element.attributes, part.attr) && (part.value === undefined || element.attributes[part.attr] === part.value))));
}

class CodeElement {
  constructor(tag, attributes = {}, parent = null) {
    this.tag = tag;
    this.attributes = { ...attributes };
    this.parent = parent;
    this.children = [];
    this.style = createRecordingStyle();
    this.classList = { add() {}, remove() {}, toggle() {} };
    this.dataset = new Proxy(this, {
      get: (element, key) => (typeof key === "string" ? element.attributes["data-" + kebab(key)] : undefined),
      set: (element, key, value) => { element.attributes["data-" + kebab(key)] = String(value); return true; },
      deleteProperty: (element, key) => { delete element.attributes["data-" + kebab(key)]; return true; },
      has: (element, key) => typeof key === "string" && Object.hasOwn(element.attributes, "data-" + kebab(key)),
      ownKeys: element => Object.keys(element.attributes).filter(name => name.startsWith("data-")).map(camel),
      getOwnPropertyDescriptor: (element, key) => (typeof key === "string" && Object.hasOwn(element.attributes, "data-" + kebab(key))
        ? { value: element.attributes["data-" + kebab(key)], writable: true, enumerable: true, configurable: true } : undefined)
    });
    // Only the properties a real element of this tag has, so `"checked" in control` behaves like the DOM.
    const flag = name => Object.defineProperty(this, name, { get: () => Object.hasOwn(this.attributes, name), set: on => { if (on) this.attributes[name] = ""; else delete this.attributes[name]; }, enumerable: true });
    const text = (name, attribute = name) => Object.defineProperty(this, name, { get: () => this.attributes[attribute] ?? "", set: value => { this.attributes[attribute] = String(value); }, enumerable: true });
    flag("hidden"); text("title");
    if (["input", "select", "textarea", "button"].includes(tag)) { flag("disabled"); text("value"); }
    if (tag === "input") { flag("checked"); for (const name of ["type", "placeholder", "min", "max", "step"]) text(name); }
    if (tag === "textarea") { text("rows"); text("placeholder"); }
  }
  get nodeType() { return 1; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return Object.hasOwn(this.attributes, name) ? this.attributes[name] : null; }
  hasAttribute(name) { return Object.hasOwn(this.attributes, name); }
  removeAttribute(name) { delete this.attributes[name]; }
  matches(selector) { return selectorMatcher(selector)(this); }
  querySelectorAll(selector) {
    const matcher = selectorMatcher(selector);
    const found = [];
    const visit = element => { for (const child of element.children) if (child instanceof CodeElement) { if (matcher(child)) found.push(child); visit(child); } };
    visit(this);
    return found;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  get textContent() { return this.children.map(child => (child instanceof CodeElement ? child.textContent : child)).join(""); }
  set textContent(value) { this.children = String(value ?? "") === "" ? [] : [String(value)]; }
}

/**
 * Parses the Studio's preview markup into a CodeElement forest. Strict: anything that is not well-formed throws
 * (unclosed tags, closings that do not match the open tag, stray closings, closings of void elements, stray "<",
 * unterminated attribute quotes, empty input) instead of being guessed at.
 */
export function parseSystemUIMarkup(html) {
  const source = String(html ?? "");
  const fail = (message, at) => { throw new Error(`Marcação inválida: ${message} (posição ${at}).`); };
  const root = new CodeElement("#root");
  const stack = [root];
  let cursor = 0;
  for (const token of source.matchAll(/<!--[\s\S]*?-->|<\/([a-z][a-z0-9-]*)\s*>|<([a-z][a-z0-9-]*)((?:[^<>"']|"[^"]*"|'[^']*')*)>|([^<]+)/gi)) {
    if (token.index !== cursor) fail("trecho malformado ou '<' sem tag válida", cursor);
    cursor = token.index + token[0].length;
    const top = stack.at(-1);
    if (token[1]) {
      const tag = token[1].toLowerCase();
      if (VOID_TAGS.has(tag)) fail(`fechamento inesperado de elemento void </${tag}>`, token.index);
      if (stack.length === 1) fail(`fechamento inesperado </${tag}> sem tag aberta`, token.index);
      if (top.tag !== tag) fail(`fechamento </${tag}> não corresponde à tag aberta <${top.tag}>`, token.index);
      stack.pop();
    } else if (token[2]) {
      const raw = token[3].trim();
      const selfClosing = raw.endsWith("/");
      const attributes = {};
      for (const match of (selfClosing ? raw.slice(0, -1) : raw).matchAll(/([^\s=\/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attributes[match[1].toLowerCase()] = unescapeHtml(match[2] ?? match[3] ?? match[4] ?? "");
      const element = new CodeElement(token[2].toLowerCase(), attributes, top);
      top.children.push(element);
      if (!VOID_TAGS.has(element.tag) && !selfClosing) stack.push(element);
    } else if (token[4] !== undefined) {
      const text = token[4];
      if (text.trim() !== "" || top.children.length) top.children.push(text.trim() === "" ? "" : text.replace(/\s+/g, " "));
    }
  }
  if (cursor !== source.length) fail("trecho malformado ou '<' sem tag válida", cursor);
  if (stack.length > 1) fail(`tag <${stack.at(-1).tag}> aberta e não fechada`, source.length);
  const elements = root.children.filter(child => child instanceof CodeElement);
  if (!elements.length) fail("nenhum elemento encontrado (marcação vazia)", 0);
  return elements;
}

function findPreviewRoot(elements, componentId) {
  for (const element of elements) {
    if (element.attributes["data-nexus-system-ui"] === componentId && element.attributes["data-nexus-system-ui-preview"] === "true") return element;
    const nested = findPreviewRoot(element.children.filter(child => child instanceof CodeElement), componentId);
    if (nested) return nested;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------
// Serialization
// ---------------------------------------------------------------------------------------------------
function attributeList(element) {
  const list = [];
  for (const [name, value] of Object.entries(element.attributes)) {
    if (INTERNAL_ATTRIBUTES.has(name)) continue;
    if (BOOLEAN_ATTRIBUTES.has(name)) { list.push(name); continue; }
    if (name.startsWith("data-") && value === "") continue; // unset preview placeholders, not real state
    list.push(`${name}="${escapeAttribute(value)}"`);
  }
  return list;
}

function serialize(element, depth = 0) {
  const pad = "  ".repeat(depth);
  const open = `<${[element.tag, ...attributeList(element)].join(" ")}>`;
  if (VOID_TAGS.has(element.tag)) return pad + open;
  const elementChildren = element.children.filter(child => child instanceof CodeElement);
  const text = element.children.filter(child => !(child instanceof CodeElement)).join("").trim();
  if (!elementChildren.length) return `${pad}${open}${escapeText(text)}</${element.tag}>`;
  const inner = element.children.flatMap(child => {
    if (child instanceof CodeElement) return [serialize(child, depth + 1)];
    return child.trim() ? ["  ".repeat(depth + 1) + escapeText(child.trim())] : [];
  });
  return [pad + open, ...inner, `${pad}</${element.tag}>`].join("\n");
}

function declarationsOf(element) {
  const own = Object.entries(element.style)
    .filter(([key, value]) => typeof value === "string" && value !== "")
    .map(([key, value]) => `${kebab(key)}: ${value};`);
  const custom = [...element.style.custom].map(([key, value]) => `${key}: ${value};`);
  return [...own, ...custom];
}

function selectorFor(element, rootSelector, root, { indexed }) {
  if (element === root) return rootSelector;
  const slot = element.attributes["data-nexus-ui-slot"];
  const base = slot ? `${rootSelector} [data-nexus-ui-slot="${slot}"]` : `${rootSelector} ${element.tag}`;
  if (!indexed) return base;
  const siblings = element.parent.children.filter(child => child instanceof CodeElement);
  return `${base}:nth-child(${siblings.indexOf(element) + 1})`;
}

/** CSS blocks for every node of the (already adapted) tree that received declarations. Pure: exported for tests. */
export function buildSystemUICssBlocks(root, rootSelector) {
  const groups = new Map(); // base selector -> [{ element, lines }]
  const visit = element => {
    const lines = declarationsOf(element);
    if (lines.length) {
      const key = selectorFor(element, rootSelector, root, { indexed: false });
      groups.set(key, [...(groups.get(key) ?? []), { element, lines }]);
    }
    for (const child of element.children) if (child instanceof CodeElement) visit(child);
  };
  visit(root);
  const blocks = [];
  for (const [selector, entries] of groups) {
    const identical = entries.every(entry => entry.lines.join("|") === entries[0].lines.join("|"));
    // Repeated slots (items, tabs, options) that differ must not leak declarations onto their siblings.
    const targets = identical ? [{ selector, lines: entries[0].lines }] : entries.map(entry => ({ selector: selectorFor(entry.element, rootSelector, root, { indexed: true }), lines: entry.lines }));
    for (const target of targets) blocks.push(`${target.selector} {\n${target.lines.map(line => "  " + line).join("\n")}\n}`);
  }
  return blocks;
}

/**
 * @param {object} profile design profile
 * @param {string} componentId catalog id
 * @param {{markup?: string}} [source] the Studio preview markup of this component (required for generic components)
 */
export function generateSystemUIGenericCode(profile, componentId, { markup } = {}) {
  const definition = getSystemUIComponent(componentId);
  if (!definition) throw new Error("O componente " + componentId + " não existe no catálogo NEXUS.");
  if (!getEffectiveSystemUIOptions(profile, componentId)) throw new Error("O perfil não tem opções para o componente " + componentId + ".");
  const root = findPreviewRoot(parseSystemUIMarkup(markup), componentId);
  if (!root) throw new Error("A prévia de " + componentId + " não está disponível para gerar o código.");

  // Run the REAL adapter on the parsed preview, in the same "preview" mode the Studio uses.
  applySystemUIAppearance({ matches: () => false, querySelectorAll: () => [root] }, profile);

  const rootSelector = definition.html.root;
  const blocks = buildSystemUICssBlocks(root, rootSelector);
  const custom = validateSystemUIComponentCss(componentId, profile?.systemComponentStyles?.[componentId] ?? "");
  if (custom.valid && custom.css) blocks.push(compileSystemUIScopedCss(custom.css, rootSelector));

  return Object.freeze({
    html: serialize(root),
    css: blocks.join("\n\n") || `/* Nenhum valor visual aplicado além do padrão da folha de estilos NEXUS. */`,
    note: "O HTML é a estrutura da prévia com os atributos públicos do componente NEXUS; o CSS lista os valores que o NEXUS aplica. A aparência-base vem da folha de estilos do sistema.",
    options: Object.freeze({ ...getEffectiveSystemUIOptions(profile, componentId) })
  });
}

/** Single entry point used by the Studio: specialised generator for Button, preview-driven for the rest. */
export function generateSystemUIComponentCode(profile, componentId, source = {}) {
  if (componentId === "button") return generateSystemUIButtonCode(profile);
  return generateSystemUIGenericCode(profile, componentId, source);
}
