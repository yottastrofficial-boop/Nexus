/**
 * Generates HTML + CSS for ANY System UI component from the real effective appearance.
 *
 * No static samples: the code is the DOM state the real adapter (`applySystemUIAppearance`) writes onto a
 * recording node built from the catalog (tag + slots), in the same "preview" mode the Studio uses. Visual values
 * therefore come from the resolver cascade (variant > component > family > global > catalog default) and
 * behavior values from `systemComponentOptions` — exactly what the preview paints.
 * Button keeps a specialised, self-contained generator (system-ui-button-code.js); this dispatcher selects it.
 *
 * The CSS lists only the declarations NEXUS applies to each node. The component's base look still comes from
 * the NEXUS stylesheet, which is stated in `note`.
 */
import { getSystemUIComponent } from "./system-ui-components.js";
import { applySystemUIAppearance, getEffectiveSystemUIOptions } from "./system-ui-adapter.js";
import { compileSystemUIScopedCss, validateSystemUIComponentCss } from "./system-ui-custom-css.js";
import { generateSystemUIButtonCode } from "./system-ui-button-code.js";

const VOID_TAGS = new Set(["input", "hr", "img"]);
const INTERNAL_DATA = new Set(["nexusSystemUiPreview", "nexusSystemUiStatic"]);
// Native element behind each slot, mirroring the preview partials (the adapter finds real controls by tag).
const SLOT_TAGS = Object.freeze({ control: "input", input: "input", remove: "button", action: "button", close: "button", trigger: "button" });
const SLOT_TAG_OVERRIDES = Object.freeze({ textarea: { control: "textarea" }, select: { trigger: "select" } });
const NATIVE_CONTROLS = new Set(["input", "select", "textarea", "button"]);
const slotTag = (componentId, slotName) => SLOT_TAG_OVERRIDES[componentId]?.[slotName] ?? SLOT_TAGS[slotName] ?? "span";
const kebab = value => String(value).replace(/[A-Z]/g, letter => "-" + letter.toLowerCase());
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

function createRecordingStyle() {
  const custom = new Map();
  return {
    setProperty(key, value) { custom.set(key, String(value)); },
    removeProperty(key) { custom.delete(key); },
    getPropertyValue(key) { return custom.get(key) ?? ""; },
    custom
  };
}

function createRecordingNode(dataset, slotNames, { tag = "div", componentId } = {}) {
  const slots = new Map();
  const node = {
    dataset: { ...dataset }, style: createRecordingStyle(), attributes: {}, hidden: false, disabled: false,
    textContent: "", title: "", value: "", checked: false, placeholder: "",
    classList: { add() {}, remove() {}, toggle() {} },
    setAttribute(key, value) { node.attributes[key] = String(value); },
    removeAttribute(key) { delete node.attributes[key]; },
    tag,
    rows: 0,
    matches(selector) { return String(selector).split(",").map(part => part.trim()).includes(tag); },
    querySelector(selector) { return slots.get(/data-nexus-ui-slot="([^"]+)"/.exec(selector)?.[1]) ?? null; },
    querySelectorAll(selector) {
      const wanted = String(selector).split(",").map(part => part.trim());
      return [...slots.values()].filter(slot => wanted.includes(slot.tag));
    }
  };
  for (const name of slotNames) {
    slots.set(name, Object.assign(createRecordingNode({ nexusUiSlot: name }, [], { tag: slotTag(componentId, name) }), { slotName: name }));
  }
  node.slots = slots;
  return node;
}

function declarationsOf(node) {
  const own = Object.entries(node.style)
    .filter(([key, value]) => typeof value === "string" && value !== "" && key !== "custom")
    .map(([key, value]) => `${kebab(key)}: ${value};`);
  const custom = [...node.style.custom].map(([key, value]) => `${key}: ${value};`);
  return [...own, ...custom];
}

function attributesOf(node) {
  const list = [];
  for (const [key, value] of Object.entries(node.dataset)) {
    if (!INTERNAL_DATA.has(key) && value !== undefined && value !== "") list.push(`data-${kebab(key)}="${escapeHtml(value)}"`);
  }
  for (const [key, value] of Object.entries(node.attributes)) list.push(`${key}="${escapeHtml(value)}"`);
  if (node.hidden) list.push("hidden");
  if (node.disabled) list.push("disabled");
  if (node.title) list.push(`title="${escapeHtml(node.title)}"`);
  if (node.placeholder) list.push(`placeholder="${escapeHtml(node.placeholder)}"`);
  return list;
}

function serializeSlot(slot) {
  const tag = slot.tag;
  const attributes = attributesOf(slot);
  if (slot.rows > 0) attributes.push(`rows="${slot.rows}"`);
  if (tag === "input") attributes.push(`type="checkbox"`, ...(slot.checked ? ["checked"] : []));
  return tag === "input" ? `  <input ${attributes.join(" ")}>` : `  <${tag} ${attributes.join(" ")}>${escapeHtml(slot.textContent)}</${tag}>`;
}

export function generateSystemUIGenericCode(profile, componentId) {
  const definition = getSystemUIComponent(componentId);
  if (!definition) throw new Error("O componente " + componentId + " não existe no catálogo NEXUS.");
  if (!getEffectiveSystemUIOptions(profile, componentId)) throw new Error("O perfil não tem opções para o componente " + componentId + ".");
  const slotNames = definition.slots.filter(name => name !== "root");
  const node = createRecordingNode({ nexusSystemUi: componentId, nexusSystemUiPreview: "true" }, slotNames, { tag: definition.html.tag, componentId });
  applySystemUIAppearance({ matches: () => false, querySelectorAll: () => [node] }, profile);

  const tag = definition.html.tag;
  const rootSelector = definition.html.root;
  const attributes = attributesOf(node);
  const html = VOID_TAGS.has(tag)
    ? `<${tag} ${attributes.join(" ")}>`
    : [`<${tag} ${attributes.join(" ")}>`, ...slotNames.map(name => node.slots.get(name)).map(serializeSlot), `</${tag}>`].join("\n");

  const blocks = [];
  const rootDeclarations = declarationsOf(node);
  if (rootDeclarations.length) blocks.push(`${rootSelector} {\n${rootDeclarations.map(line => "  " + line).join("\n")}\n}`);
  for (const name of slotNames) {
    const slotDeclarations = declarationsOf(node.slots.get(name));
    if (slotDeclarations.length) blocks.push(`${rootSelector} [data-nexus-ui-slot="${name}"] {\n${slotDeclarations.map(line => "  " + line).join("\n")}\n}`);
  }
  const custom = validateSystemUIComponentCss(componentId, profile?.systemComponentStyles?.[componentId] ?? "");
  if (custom.valid && custom.css) blocks.push(compileSystemUIScopedCss(custom.css, rootSelector));

  return Object.freeze({
    html,
    css: blocks.join("\n\n") || `/* Nenhum valor visual aplicado além do padrão da folha de estilos NEXUS. */`,
    note: "O HTML usa os atributos públicos do componente NEXUS; o CSS lista os valores que o NEXUS aplica ao componente. A aparência-base vem da folha de estilos do sistema.",
    options: Object.freeze({ ...getEffectiveSystemUIOptions(profile, componentId) })
  });
}

/** Single entry point used by the Studio: specialised generator for Button, catalog-driven for the rest. */
export function generateSystemUIComponentCode(profile, componentId) {
  if (componentId === "button") return generateSystemUIButtonCode(profile);
  return generateSystemUIGenericCode(profile, componentId);
}
