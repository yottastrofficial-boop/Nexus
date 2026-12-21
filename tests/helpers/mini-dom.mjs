/**
 * DOM mínimo para testes da interface do NEXUS (sem dependências, sem rede).
 *
 * Objetivo: executar o código REAL da Biblioteca (explorer, janelas) montando elementos,
 * disparando eventos com bubbling e consultando por seletores. Não é um navegador:
 * não há layout, CSS, foco real nem parsing HTML completo. O que não é modelado deve
 * falhar de forma visível (ex.: seletor não suportado lança erro), nunca passar em silêncio.
 */
const VOID = new Set(["img", "input", "br", "hr", "meta", "link", "source"]);
const kebab = key => key.replace(/[A-Z]/g, c => "-" + c.toLowerCase());
const camel = name => name.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

export class MiniEvent {
  constructor(type, init = {}) {
    Object.assign(this, { bubbles: false, cancelable: false, detail: undefined }, init);
    this.type = type;
    this.defaultPrevented = false;
    this._stopped = false;
    this._stoppedImmediate = false;
    this.target = null;
    this.currentTarget = null;
  }
  preventDefault() { if (this.cancelable || true) this.defaultPrevented = true; }
  stopPropagation() { this._stopped = true; }
  stopImmediatePropagation() { this._stopped = true; this._stoppedImmediate = true; }
}

class Listeners {
  constructor() { this.map = new Map(); }
  add(type, fn, options) {
    const opts = typeof options === "boolean" ? { capture: options } : options ?? {};
    if (opts.signal?.aborted) return;
    const list = this.map.get(type) ?? [];
    if (list.some(l => l.fn === fn && l.capture === !!opts.capture)) return;
    const entry = { fn, capture: !!opts.capture, once: !!opts.once };
    list.push(entry);
    this.map.set(type, list);
    opts.signal?.addEventListener?.("abort", () => this.remove(type, fn, entry.capture), { once: true });
  }
  remove(type, fn, capture = false) {
    const cap = typeof capture === "object" ? !!capture?.capture : !!capture;
    const list = this.map.get(type);
    if (!list) return;
    this.map.set(type, list.filter(l => !(l.fn === fn && l.capture === cap)));
  }
  get(type) { return [...(this.map.get(type) ?? [])]; }
  count(type) { return type ? (this.map.get(type)?.length ?? 0) : [...this.map.values()].reduce((n, l) => n + l.length, 0); }
}

const dispatch = (target, source) => {
  const event = source instanceof MiniEvent ? source : new MiniEvent(source.type, {
    bubbles: source.bubbles, cancelable: source.cancelable, detail: source.detail
  });
  event.target = target;
  const path = [];
  for (let node = target; node; node = node.parentNode ?? (node.nodeType === 9 ? null : node.ownerDocument?.nodeType === 9 && node !== node.ownerDocument && !node.parentNode && node.isConnectedToDocument ? node.ownerDocument : null)) path.push(node);
  if (target.nodeType === 1 && path.at(-1)?.nodeType === 9) { /* já inclui o documento */ }
  else if (target.isConnected && target.ownerDocument) path.push(target.ownerDocument);
  const run = (node, capture) => {
    event.currentTarget = node;
    for (const entry of node._listeners?.get(event.type) ?? []) {
      if (entry.capture !== capture && node !== target) continue;
      if (entry.once) node._listeners.remove(event.type, entry.fn, entry.capture);
      entry.fn.call(node, event);
      if (event._stoppedImmediate) return;
    }
  };
  for (const node of [...path].reverse()) { if (node === target) break; run(node, true); if (event._stopped) return !event.defaultPrevented; }
  run(target, false);
  if (event.bubbles) for (const node of path.slice(1)) { if (event._stopped) break; run(node, false); }
  event.currentTarget = null;
  return !event.defaultPrevented;
};

// ---------- seletores ----------
const tokenize = selector => {
  const groups = []; let depth = 0; let current = "";
  for (const ch of selector) {
    if (ch === "(" || ch === "[") depth += 1;
    if (ch === ")" || ch === "]") depth -= 1;
    if (ch === "," && depth === 0) { groups.push(current.trim()); current = ""; } else current += ch;
  }
  groups.push(current.trim());
  return groups.filter(Boolean);
};
const parseCompound = source => {
  const out = { tag: null, id: null, classes: [], attrs: [], nots: [], pseudos: [] };
  let i = 0;
  const readName = () => { const m = /^[\w-]+/.exec(source.slice(i)); if (!m) throw new Error(`Seletor não suportado: ${source}`); i += m[0].length; return m[0]; };
  if (source[i] === "*") i += 1; else if (/[a-zA-Z]/.test(source[i] ?? "")) out.tag = readName().toLowerCase();
  while (i < source.length) {
    const ch = source[i];
    if (ch === ".") { i += 1; out.classes.push(readName()); }
    else if (ch === "#") { i += 1; out.id = readName(); }
    else if (ch === "[") {
      const end = source.indexOf("]", i);
      const body = source.slice(i + 1, end);
      const m = /^([\w-]+)\s*(?:([~^$*|]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]*)))?\s*(?:\s[iI])?$/.exec(body);
      if (!m) throw new Error(`Atributo não suportado: [${body}]`);
      out.attrs.push({ name: m[1], op: m[2] ?? null, value: m[3] ?? m[4] ?? m[5] ?? "" });
      i = end + 1;
    } else if (ch === ":") {
      i += 1;
      const name = readName();
      if (source[i] === "(") {
        let depth = 1; let j = i + 1;
        while (depth && j < source.length) { if (source[j] === "(") depth += 1; if (source[j] === ")") depth -= 1; j += 1; }
        const inner = source.slice(i + 1, j - 1); i = j;
        if (name === "not") out.nots.push(parseSelectorList(inner));
        else if (name === "is" || name === "where") out.pseudos.push({ name: "is", list: parseSelectorList(inner) });
        else throw new Error(`Pseudo-classe não suportada: :${name}()`);
      } else if (["first-child", "last-child", "first-of-type", "last-of-type", "disabled", "enabled", "checked", "empty", "scope"].includes(name)) out.pseudos.push({ name });
      else throw new Error(`Pseudo-classe não suportada: :${name}`);
    } else throw new Error(`Seletor não suportado: ${source}`);
  }
  return out;
};
const parseComplex = selector => {
  const parts = []; let i = 0; let combinator = " ";
  const s = selector.trim();
  let buf = ""; let depth = 0;
  const flush = () => { if (buf) { parts.push({ combinator, compound: parseCompound(buf) }); buf = ""; } };
  for (i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === "(" || ch === "[") depth += 1;
    if (ch === ")" || ch === "]") depth -= 1;
    if (depth === 0 && (ch === ">" || ch === "+" || ch === "~")) { flush(); combinator = ch; while (s[i + 1] === " ") i += 1; continue; }
    if (depth === 0 && ch === " ") { if (buf) { flush(); combinator = " "; } while (s[i + 1] === " ") i += 1; continue; }
    buf += ch;
  }
  flush();
  return parts;
};
const parseSelectorList = source => tokenize(source).map(parseComplex);
const cache = new Map();
const compile = selector => { if (!cache.has(selector)) cache.set(selector, parseSelectorList(selector)); return cache.get(selector); };

const matchCompound = (el, c) => {
  if (el.nodeType !== 1) return false;
  if (c.tag && el.localName !== c.tag) return false;
  if (c.id && el.id !== c.id) return false;
  for (const cls of c.classes) if (!el.classList.contains(cls)) return false;
  for (const a of c.attrs) {
    if (!el.hasAttribute(a.name)) return false;
    const v = el.getAttribute(a.name);
    if (a.op === "=" && v !== a.value) return false;
    if (a.op === "^=" && !v.startsWith(a.value)) return false;
    if (a.op === "$=" && !v.endsWith(a.value)) return false;
    if (a.op === "*=" && !v.includes(a.value)) return false;
    if (a.op === "~=" && !v.split(/\s+/).includes(a.value)) return false;
  }
  for (const list of c.nots) if (list.some(complex => matchComplex(el, complex))) return false;
  for (const p of c.pseudos) {
    if (p.name === "is" && !p.list.some(complex => matchComplex(el, complex))) return false;
    if (p.name === "first-child" && el.parentNode?.children?.[0] !== el) return false;
    if (p.name === "last-child" && el.parentNode?.children?.at(-1) !== el) return false;
    if (p.name === "first-of-type" && el.parentNode?.children?.find(child => child.localName === el.localName) !== el) return false;
    if (p.name === "last-of-type" && el.parentNode?.children?.findLast(child => child.localName === el.localName) !== el) return false;
    if (p.name === "disabled" && !el.disabled) return false;
    if (p.name === "enabled" && el.disabled) return false;
    if (p.name === "checked" && !el.checked) return false;
    if (p.name === "empty" && el.childNodes.length) return false;
    if (p.name === "scope" && el !== scopeRoot) return false;
  }
  return true;
};
const matchComplex = (el, parts, index = parts.length - 1) => {
  const part = parts[index];
  if (!matchCompound(el, part.compound)) return false;
  if (index === 0) return true;
  const { combinator } = part;
  if (combinator === ">") return el.parentNode?.nodeType === 1 && matchComplex(el.parentNode, parts, index - 1);
  if (combinator === " ") { for (let p = el.parentNode; p; p = p.parentNode) if (p.nodeType === 1 && matchComplex(p, parts, index - 1)) return true; return false; }
  if (combinator === "+") { const prev = el.previousElementSibling; return !!prev && matchComplex(prev, parts, index - 1); }
  if (combinator === "~") { for (let p = el.previousElementSibling; p; p = p.previousElementSibling) if (matchComplex(p, parts, index - 1)) return true; return false; }
  return false;
};

// ---------- nós ----------
class MiniNode {
  constructor(ownerDocument) {
    this.ownerDocument = ownerDocument; this.parentNode = null; this.childNodes = [];
    this._listeners = new Listeners();
  }
  // Evita que falhas de asserção tentem imprimir a árvore inteira (referências circulares gigantes).
  [Symbol.for("nodejs.util.inspect.custom")]() { return this.nodeType === 1 ? `<${this.localName}${this.className ? "." + this.className.split(/\s+/).join(".") : ""}>` : `[nó ${this.nodeType}]`; }
  get parentElement() { return this.parentNode?.nodeType === 1 ? this.parentNode : null; }
  get firstChild() { return this.childNodes[0] ?? null; }
  get lastChild() { return this.childNodes.at(-1) ?? null; }
  get children() { return this.childNodes.filter(n => n.nodeType === 1); }
  get firstElementChild() { return this.children[0] ?? null; }
  get lastElementChild() { return this.children.at(-1) ?? null; }
  get childElementCount() { return this.children.length; }
  get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n.nodeType === 9; }
  get nextSibling() { const s = this.parentNode?.childNodes; return s?.[s.indexOf(this) + 1] ?? null; }
  get previousSibling() { const s = this.parentNode?.childNodes; return s?.[s.indexOf(this) - 1] ?? null; }
  get nextElementSibling() { let n = this.nextSibling; while (n && n.nodeType !== 1) n = n.nextSibling; return n; }
  get previousElementSibling() { let n = this.previousSibling; while (n && n.nodeType !== 1) n = n.previousSibling; return n; }
  _adopt(node) {
    if (node.nodeType === 11) { const kids = [...node.childNodes]; node.childNodes = []; kids.forEach(k => { k.parentNode = null; }); return kids; }
    if (typeof node === "string" || typeof node === "number") return [this.ownerDocument.createTextNode(String(node))];
    node.parentNode?.removeChild(node);
    return [node];
  }
  insertBefore(node, ref) {
    const nodes = this._adopt(node);
    const at = ref ? this.childNodes.indexOf(ref) : this.childNodes.length;
    if (ref && at < 0) throw new Error("insertBefore: referência não é filho");
    nodes.forEach(n => { n.parentNode = this; });
    this.childNodes.splice(at, 0, ...nodes);
    return node;
  }
  appendChild(node) { return this.insertBefore(node, null); }
  append(...nodes) { nodes.forEach(n => this.insertBefore(n, null)); }
  prepend(...nodes) { const first = this.childNodes[0] ?? null; nodes.forEach(n => this.insertBefore(n, first)); }
  removeChild(node) {
    const i = this.childNodes.indexOf(node);
    if (i < 0) throw new Error("removeChild: nó não é filho");
    this.childNodes.splice(i, 1); node.parentNode = null; return node;
  }
  remove() { this.parentNode?.removeChild(this); }
  replaceChildren(...nodes) {
    [...this.childNodes].forEach(n => { n.parentNode = null; });
    this.childNodes = [];
    nodes.forEach(n => this.insertBefore(n, null));
  }
  replaceWith(...nodes) { const parent = this.parentNode; if (!parent) return; const ref = this.nextSibling; parent.removeChild(this); nodes.forEach(n => parent.insertBefore(n, ref)); }
  before(...nodes) { nodes.forEach(n => this.parentNode?.insertBefore(n, this)); }
  after(...nodes) { const ref = this.nextSibling; nodes.forEach(n => this.parentNode?.insertBefore(n, ref)); }
  contains(node) { for (let n = node; n; n = n.parentNode) if (n === this) return true; return false; }
  addEventListener(type, fn, options) { this._listeners.add(type, fn, options); }
  removeEventListener(type, fn, options) { this._listeners.remove(type, fn, options); }
  dispatchEvent(event) { return dispatch(this, event); }
  /** Quantidade de listeners registrados neste nó (para testes de limpeza). */
  listenerCount(type) { return this._listeners.count(type); }
}

export class MiniText extends MiniNode {
  constructor(doc, data) { super(doc); this.nodeType = 3; this.data = data; }
  get textContent() { return this.data; }
  set textContent(v) { this.data = String(v); }
  cloneNode() { return new MiniText(this.ownerDocument, this.data); }
}
export class MiniFragment extends MiniNode {
  constructor(doc) { super(doc); this.nodeType = 11; }
  querySelectorAll(selector) { return queryAll(this, selector); }
  querySelector(selector) { return queryAll(this, selector, true)[0] ?? null; }
  get textContent() { return this.childNodes.map(n => n.textContent).join(""); }
}

let scopeRoot = null;
const queryAll = (root, selector, first = false) => {
  const lists = compile(selector); const found = [];
  const previousScope = scopeRoot; scopeRoot = root;
  try {
  const walk = node => {
    for (const child of node.childNodes) {
      if (child.nodeType !== 1) continue;
      if (lists.some(complex => matchComplex(child, complex))) { found.push(child); if (first) return true; }
      if (walk(child)) return true;
    }
    return false;
  };
  walk(root);
  } finally { scopeRoot = previousScope; }
  return found;
};

const REFLECT = ["title", "type", "name", "placeholder", "href", "src", "alt", "htmlFor", "role", "draggable", "rel", "target", "min", "max", "step", "accept", "multiple"];
const BOOL = ["disabled", "hidden", "open", "required", "readOnly", "selected", "multiple"];

export class MiniElement extends MiniNode {
  constructor(doc, tag) {
    super(doc); this.nodeType = 1; this.localName = tag.toLowerCase(); this.tagName = tag.toUpperCase();
    this._attrs = new Map(); this._value = null; this._checked = false; this.scrollTop = 0; this.scrollLeft = 0;
    this._rect = { x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
    const style = new Map();
    this.style = new Proxy({
      setProperty: (k, v) => { style.set(k, String(v)); }, removeProperty: k => { style.delete(k); },
      getPropertyValue: k => style.get(k) ?? "", get cssText() { return [...style].map(([k, v]) => `${k}: ${v}`).join("; "); }
    }, {
      get: (t, k) => (k in t ? t[k] : style.get(kebab(String(k))) ?? ""),
      set: (t, k, v) => { if (v === "" || v == null) style.delete(kebab(String(k))); else style.set(kebab(String(k)), String(v)); return true; }
    });
    const self = this;
    this.classList = {
      _list: () => (self.getAttribute("class") ?? "").split(/\s+/).filter(Boolean),
      _set(list) { if (list.length) self._attrs.set("class", list.join(" ")); else self._attrs.delete("class"); },
      add(...c) { const l = this._list(); c.forEach(x => { if (!l.includes(x)) l.push(x); }); this._set(l); },
      remove(...c) { this._set(this._list().filter(x => !c.includes(x))); },
      contains(c) { return this._list().includes(c); },
      toggle(c, force) { const has = this.contains(c); const want = force === undefined ? !has : !!force; if (want) this.add(c); else this.remove(c); return want; },
      replace(a, b) { if (!this.contains(a)) return false; this._set(this._list().map(x => (x === a ? b : x))); return true; },
      get length() { return this._list().length; }, [Symbol.iterator]() { return this._list()[Symbol.iterator](); }
    };
    this.dataset = new Proxy({}, {
      get: (_, k) => (typeof k === "string" && this._attrs.has("data-" + kebab(k)) ? this._attrs.get("data-" + kebab(k)) : undefined),
      set: (_, k, v) => { this._attrs.set("data-" + kebab(String(k)), String(v)); return true; },
      deleteProperty: (_, k) => { this._attrs.delete("data-" + kebab(String(k))); return true; },
      has: (_, k) => this._attrs.has("data-" + kebab(String(k))),
      ownKeys: () => [...this._attrs.keys()].filter(k => k.startsWith("data-")).map(k => camel(k.slice(5))),
      getOwnPropertyDescriptor: (_, k) => (this._attrs.has("data-" + kebab(String(k))) ? { enumerable: true, configurable: true, value: this._attrs.get("data-" + kebab(String(k))) } : undefined)
    });
  }
  get id() { return this.getAttribute("id") ?? ""; } set id(v) { this.setAttribute("id", v); }
  get className() { return this.getAttribute("class") ?? ""; } set className(v) { this.setAttribute("class", v); }
  get tabIndex() { return Number(this.getAttribute("tabindex") ?? -1); } set tabIndex(v) { this.setAttribute("tabindex", v); }
  getAttribute(n) { return this._attrs.has(n) ? this._attrs.get(n) : null; }
  setAttribute(n, v) { this._attrs.set(String(n).toLowerCase(), String(v)); }
  removeAttribute(n) { this._attrs.delete(n); }
  hasAttribute(n) { return this._attrs.has(n); }
  toggleAttribute(n, force) { const want = force === undefined ? !this.hasAttribute(n) : !!force; if (want) this.setAttribute(n, ""); else this.removeAttribute(n); return want; }
  get textContent() { return this.childNodes.map(n => n.textContent).join(""); }
  set textContent(v) { this.replaceChildren(...(v === "" || v == null ? [] : [this.ownerDocument.createTextNode(String(v))])); }
  get innerHTML() { return this.childNodes.map(n => serialize(n)).join(""); }
  set innerHTML(html) { this.replaceChildren(...parseHtml(this.ownerDocument, String(html))); }
  get value() {
    if (this.localName === "select") { const opts = this.options; return (opts.find(o => o.selected) ?? opts[0])?.value ?? ""; }
    if (this.localName === "option") return this.getAttribute("value") ?? this.textContent;
    return this._value ?? this.getAttribute("value") ?? "";
  }
  set value(v) {
    if (this.localName === "select") { this.options.forEach(o => { o.selected = o.value === String(v); }); return; }
    this._value = String(v);
  }
  get options() { return this.localName === "select" ? queryAll(this, "option") : []; }
  get selectedIndex() { return this.options.findIndex(o => o.selected); }
  get checked() { return this._checked; } set checked(v) { this._checked = !!v; }
  get selected() { if (this._selected !== undefined) return this._selected; return this.hasAttribute("selected"); } set selected(v) { this._selected = !!v; }
  get form() { return null; }
  matches(selector) { return compile(selector).some(complex => matchComplex(this, complex)); }
  closest(selector) { for (let n = this; n && n.nodeType === 1; n = n.parentNode) if (n.matches(selector)) return n; return null; }
  querySelector(selector) { return queryAll(this, selector, true)[0] ?? null; }
  querySelectorAll(selector) { return queryAll(this, selector); }
  getElementsByTagName(tag) { return queryAll(this, tag); }
  cloneNode(deep = false) {
    const copy = new MiniElement(this.ownerDocument, this.localName);
    this._attrs.forEach((v, k) => copy._attrs.set(k, v));
    copy._value = this._value; copy._checked = this._checked;
    if (deep) this.childNodes.forEach(n => copy.appendChild(n.cloneNode(true)));
    return copy;
  }
  focus() {
    const doc = this.ownerDocument; const prev = doc.activeElement;
    if (prev === this || this.disabled) return;
    doc.activeElement = this;
    if (prev && prev !== doc.body) dispatch(prev, new MiniEvent("blur"));
    dispatch(this, new MiniEvent("focus"));
    dispatch(this, new MiniEvent("focusin", { bubbles: true }));
  }
  blur() { const doc = this.ownerDocument; if (doc.activeElement === this) { doc.activeElement = doc.body; dispatch(this, new MiniEvent("blur")); } }
  select() {} scrollIntoView() {} scrollTo() {} setPointerCapture(id) { this.capturedPointer = id; } releasePointerCapture() { this.capturedPointer = null; }
  click() { if (this.disabled) return; dispatch(this, new MiniEvent("click", { bubbles: true, cancelable: true, button: 0 })); }
  getBoundingClientRect() { return { ...this._rect }; }
  /** Define o retângulo devolvido por getBoundingClientRect (o harness não calcula layout). */
  setRect(rect) { const r = { left: 0, top: 0, width: 0, height: 0, ...rect }; r.right = r.left + r.width; r.bottom = r.top + r.height; r.x = r.left; r.y = r.top; this._rect = r; return this; }
  get offsetWidth() { return this._rect.width; } get offsetHeight() { return this._rect.height; }
  get clientWidth() { return this._rect.width; } get clientHeight() { return this._rect.height; }
}
for (const prop of REFLECT) Object.defineProperty(MiniElement.prototype, prop, { get() { return this.getAttribute(prop.toLowerCase()) ?? ""; }, set(v) { this.setAttribute(prop.toLowerCase(), v); }, configurable: true });
for (const prop of BOOL) Object.defineProperty(MiniElement.prototype, prop, { get() { return this.hasAttribute(prop.toLowerCase()); }, set(v) { if (v) this.setAttribute(prop.toLowerCase(), ""); else this.removeAttribute(prop.toLowerCase()); }, configurable: true });
// `selected` e `multiple` têm semântica própria acima/abaixo
Object.defineProperty(MiniElement.prototype, "selected", { get() { return this._selected !== undefined ? this._selected : this.hasAttribute("selected"); }, set(v) { this._selected = !!v; }, configurable: true });

const serialize = node => {
  if (node.nodeType === 3) return node.data.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const attrs = [...node._attrs].map(([k, v]) => ` ${k}="${v.replace(/"/g, "&quot;")}"`).join("");
  return VOID.has(node.localName) ? `<${node.localName}${attrs}>` : `<${node.localName}${attrs}>${node.childNodes.map(serialize).join("")}</${node.localName}>`;
};
const parseHtml = (doc, html) => {
  const root = new MiniFragment(doc); const stack = [root];
  const re = /<!--[\s\S]*?-->|<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[\w:-]+(?:=(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[1]) { if (stack.length > 1) stack.pop(); continue; }
    if (m[5] !== undefined) { stack.at(-1).appendChild(doc.createTextNode(m[5])); continue; }
    const el = doc.createElement(m[2]);
    for (const a of m[3].matchAll(/([\w:-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) el.setAttribute(a[1], a[2] ?? a[3] ?? a[4] ?? "");
    stack.at(-1).appendChild(el);
    if (!m[4] && !VOID.has(el.localName)) stack.push(el);
  }
  return [...root.childNodes];
};

export class MiniDocument extends MiniNode {
  constructor() {
    super(null); this.nodeType = 9; this.ownerDocument = this;
    this.documentElement = this.createElement("html"); this.appendChild(this.documentElement);
    this.body = this.createElement("body"); this.documentElement.appendChild(this.body);
    this.activeElement = this.body; this.defaultView = null;
  }
  createElement(tag) { return new MiniElement(this, tag); }
  createElementNS(_ns, tag) { return new MiniElement(this, tag); }
  createTextNode(data) { return new MiniText(this, data); }
  createDocumentFragment() { return new MiniFragment(this); }
  getElementById(id) { return queryAll(this, `#${id}`, true)[0] ?? null; }
  querySelector(selector) { return queryAll(this, selector, true)[0] ?? null; }
  querySelectorAll(selector) { return queryAll(this, selector); }
}

/** Dispara um evento de ponteiro/teclado/clique com bubbling no elemento. */
export const fire = (target, type, init = {}) => {
  const event = new MiniEvent(type, { bubbles: true, cancelable: true, ...init });
  dispatch(target, event);
  return event;
};

/**
 * Instala `document` e os construtores globais usados pelo código da Biblioteca.
 * Devolve `{ document, restore }`. `restore()` devolve o ambiente ao estado anterior.
 */
export const installMiniDom = () => {
  const document = new MiniDocument();
  const names = ["document", "window", "HTMLElement", "Element", "Node", "Event", "CustomEvent"];
  // MouseEvent/KeyboardEvent/PointerEvent são registrados abaixo e restaurados junto.
  const previous = new Map(names.map(n => [n, Object.getOwnPropertyDescriptor(globalThis, n)]));
  class CustomEvent extends MiniEvent { constructor(type, init = {}) { super(type, init); this.detail = init.detail ?? null; } }
  const define = (n, value) => Object.defineProperty(globalThis, n, { value, configurable: true, writable: true });
  define("document", document); define("window", globalThis);
  define("HTMLElement", MiniElement); define("Element", MiniElement); define("Node", MiniNode);
  define("Event", MiniEvent); define("CustomEvent", CustomEvent);
  for (const name of ["MouseEvent", "KeyboardEvent", "PointerEvent"]) { previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name)); define(name, class extends MiniEvent {}); }
  return {
    document,
    restore() { for (const [n, d] of [...previous]) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } }
  };
};
