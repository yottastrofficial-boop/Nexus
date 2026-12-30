// Behavioural fixture for the System UI adapter (design-system.js applySystemUIOptions).
//
// It builds a deterministic matrix of cases (22 components x modes x option sets), applies each one
// through the REAL adapter on a recording fake node and returns a short hash of every resulting node
// state (dataset, inline style, custom properties, hidden/disabled/aria, slot children).
// The golden file tests/fixtures/system-ui-adapter-baseline.json was generated from the adapter
// BEFORE the E1b refactor; the refactor must reproduce it exactly.
// Limits: fake nodes, not a browser. It proves DOM writes, not painted layout (Foundry homologation is manual).
import { createHash } from "node:crypto";
import { SYSTEM_UI_COMPONENTS } from "../../scripts/core/system-ui-components.js";
import { createDefaultDesignProfile } from "../../scripts/core/design-profile.js";
import { installNexusDesignSystem } from "../../scripts/core/design-system.js";
import { THEME_TOKENS, applyThemeTokens } from "../../scripts/core/theme.js";

function createFakeStyle() {
  const custom = new Map();
  return { custom, setProperty(key, value) { custom.set(key, String(value)); }, removeProperty(key) { custom.delete(key); }, getPropertyValue(key) { return custom.get(key) ?? ""; } };
}

export function createFakeNode(dataset = {}) {
  const children = new Map();
  const node = {
    dataset: { ...dataset }, style: createFakeStyle(), attributes: {}, hidden: false, disabled: false,
    title: "", textContent: "", rows: 0, placeholder: "", value: "", checked: false,
    classList: { add() {}, remove() {}, toggle() {} },
    setAttribute(key, value) { node.attributes[key] = String(value); },
    removeAttribute(key) { delete node.attributes[key]; },
    matches() { return true; },
    querySelector(selector) {
      if (!children.has(selector)) children.set(selector, createFakeNode({}));
      return children.get(selector);
    },
    querySelectorAll(selector) { return [node.querySelector(selector)]; },
    snapshot() {
      return JSON.stringify([
        Object.entries(node).filter(([key, value]) => typeof value !== "function" && !["style", "classList"].includes(key)),
        [...node.style.custom.entries()],
        Object.entries(node.style).filter(([, value]) => typeof value === "string"),
        [...children.entries()].map(([selector, child]) => [selector, child.snapshot()])
      ]);
    }
  };
  return node;
}

export function installAdapter() {
  const hooks = { once(name, callback) { this.ready = callback; }, on() { return "hook"; }, off() {} };
  const root = { style: createFakeStyle(), dataset: {}, classList: { add() {}, remove() {} } };
  const documentRef = {
    documentElement: root, body: { classList: { add() {}, remove() {} } },
    querySelector: () => null, querySelectorAll: () => [], createElement: () => createFakeNode(), addEventListener() {}
  };
  const gameRef = { user: { isGM: true }, settings: { settings: new Map(), register(ns, key, config) { this.settings.set(ns + "." + key, config); }, values: new Map(), get(ns, key) { const k = ns + "." + key; return this.values.has(k) ? this.values.get(k) : this.settings.get(k)?.default; }, async set(ns, key, value) { this.values.set(ns + "." + key, structuredClone(value)); } } };
  const design = installNexusDesignSystem({ gameRef, documentRef, hooks, themeTokens: THEME_TOKENS, applyThemeTokens });
  hooks.ready();
  // Exposed so integration tests can read the document-level tokens the live preview writes.
  return Object.assign(design, { rootStyle: root.style });
}

const MODES = Object.freeze({
  live: {},
  preview: { nexusSystemUiPreview: "true" },
  static: { nexusSystemUiStatic: "true", variant: "keep", size: "keep" }
});

function valuesFor(schema) {
  if (schema.type === "enum") return [...schema.values];
  if (schema.type === "boolean") return [true, false];
  if (schema.type === "number") return [...new Set([schema.min, schema.max, schema.default, Math.round((schema.min + schema.max) / 2)])];
  if (schema.type === "color") return ["#123456", "#abcdef"];
  return ["Alterado", ""];
}

const STRUCTURE_PROPS = new Set(["container", "border", "tabStyle"]);

/** Option sets for one component: defaults, every value of every prop, variant x size, all booleans on/off. */
export function optionSets(id) {
  const definition = SYSTEM_UI_COMPONENTS[id];
  const sets = [["defaults", {}]];
  for (const [key, schema] of Object.entries(definition.props)) {
    if (STRUCTURE_PROPS.has(key)) continue; // added after the E1b golden baseline; covered by system-ui-structure.test.mjs
    const base = key === "customColor" ? { color: "custom" } : key === "spacing" ? { attached: false } : {};
    for (const value of valuesFor(schema)) sets.push([key + "=" + JSON.stringify(value), { ...base, [key]: value }]);
  }
  const variants = definition.props.variant?.values ?? [undefined];
  const sizes = definition.props.size?.values ?? [undefined];
  for (const variant of variants) for (const size of sizes) sets.push([`variant=${variant}|size=${size}`, { ...(variant ? { variant } : {}), ...(size ? { size } : {}) }]);
  const booleans = Object.entries(definition.props).filter(([, schema]) => schema.type === "boolean").map(([key]) => key);
  sets.push(["all-booleans-true", Object.fromEntries(booleans.map(key => [key, true]))]);
  sets.push(["all-booleans-false", Object.fromEntries(booleans.map(key => [key, false]))]);
  sets.push(["custom-color-all", { color: "custom", customColor: "#fedcba" }]);
  return sets;
}

/** Runs one case through the real adapter and returns the snapshot. `profileMutator` lets new tests set systemUI. */
export function runCase(design, id, mode, options, { profileMutator } = {}) {
  const profile = createDefaultDesignProfile();
  const definition = SYSTEM_UI_COMPONENTS[id];
  for (const [key, value] of Object.entries(options)) {
    const schema = definition.props[key];
    if (schema?.role === "style") {
      const current = profile.systemUI.components[id] ?? { props: {}, variants: {} };
      profile.systemUI.components[id] = { ...current, props: { ...current.props, [key]: value } };
    } else {
      profile.systemComponentOptions[id][key] = value;
    }
  }
  profileMutator?.(profile);
  design.preview(profile);
  const node = createFakeNode({ nexusSystemUi: id, ...MODES[mode] });
  if (id === "text-field" || id === "textarea" || id === "select") node.style.width = "240px";
  design.applySystemUIOptionsTo({ matches: () => false, querySelectorAll: () => [node] });
  return node;
}

const hash = text => createHash("sha1").update(text).digest("hex").slice(0, 10);

/** { "<component>/<mode>": ["<case>:<hash>", ...] } for the whole matrix. */
export function buildBaseline() {
  const design = installAdapter();
  const out = {};
  try {
    for (const id of Object.keys(SYSTEM_UI_COMPONENTS)) {
      for (const mode of Object.keys(MODES)) {
        out[id + "/" + mode] = optionSets(id).map(([name, options]) => name + ":" + hash(runCase(design, id, mode, options).snapshot()));
      }
    }
  } finally { design.uninstall(); }
  return out;
}
