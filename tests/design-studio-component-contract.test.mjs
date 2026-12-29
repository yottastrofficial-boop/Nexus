// Safety net for the Appearance Studio (system UI personalization, NOT sheet components).
//
// What this file proves, per component, for each of the 26 system UI components:
//   catalog identity/metadata -> Studio navigation -> preview markup -> property controls
//   -> profile option contract -> adapter (design-system.js) effect.
//
// What it does NOT prove (see tests/helpers/handlebars-subset.mjs): visual layout, CSS,
// focus/keyboard behaviour or anything inside Foundry V14.360. The template is evaluated by a
// small interpreter against a context, so these are checks on the emitted markup, not browser
// rendering. Real Foundry homologation remains manual.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compileHandlebarsSubset } from "./helpers/handlebars-subset.mjs";
import { createDesignStudioApplicationClass } from "../scripts/apps/design-studio.js";
import { SYSTEM_UI_COMPONENTS, SYSTEM_UI_COMPONENT_CATEGORIES, SYSTEM_UI_NAV_GROUPS, SYSTEM_UI_CASCADE_COMPONENT_IDS } from "../scripts/core/system-ui-components.js";
import { createDefaultDesignProfile, normalizeDesignProfile } from "../scripts/core/design-profile.js";
import { installNexusDesignSystem } from "../scripts/core/design-system.js";
import { THEME_TOKENS, applyThemeTokens } from "../scripts/core/theme.js";

const templateSource = readFileSync(new URL("../templates/apps/design-studio.hbs", import.meta.url), "utf8");

// Pinned on purpose: removing a component from the catalog must fail a test, and adding one
// must be a conscious update here (so it also gets a preview, controls and adapter coverage).
const EXPECTED_COMPONENT_IDS = Object.freeze([
  "button", "icon-button", "slider", "button-group",
  "text-field", "textarea", "avatar", "chip",
  "checkbox", "radio", "switch", "select",
  "panel", "accordion", "card",
  "menu", "tabs",
  "dialog", "popover", "tooltip",
  "alert", "badge", "progress",
  "divider",
  "window", "floating-panel"
]);

// ---------------------------------------------------------------------------------------
// Studio rendering harness (no DOM): the real ApplicationV2 class builds the context; the
// template subset interpreter renders it.
// ---------------------------------------------------------------------------------------
class FakeApplicationBase { async _prepareContext() { return {}; } }

function createStudioClass(profile, renderer = null) {
  const design = {
    getProfile: () => profile, saveProfile() {}, canEditScope: () => true,
    getEffectiveTheme: () => ({ profile }), getPolicy: () => ({}), getTargets: () => []
  };
  return createDesignStudioApplicationClass({
    ApplicationV2: FakeApplicationBase,
    HandlebarsApplicationMixin: Base => Base,
    design,
    renderTemplate: renderer ?? (async (path, context) => {
      const filename = path.split("/").at(-1);
      const source = readFileSync(new URL("../templates/apps/design-studio/previews/" + filename, import.meta.url), "utf8");
      return compileHandlebarsSubset(source)(context);
    })
  });
}

async function buildContext(id, mutateProfile = () => {}, selectedCustomization = "palette", renderer = null) {
  const profile = createDefaultDesignProfile();
  mutateProfile(profile);
  // Older test fixtures still write complete options; translate their visual keys to the
  // schema-8 source before rendering, leaving behavior keys in the behavior namespace.
  const definition = SYSTEM_UI_COMPONENTS[id];
  const options = profile.systemComponentOptions[id] ?? {};
  const visualProps = {};
  for (const [key, schema] of Object.entries(definition?.props ?? {})) {
    if (schema.role === "style" && Object.hasOwn(options, key)) {
      visualProps[key] = options[key];
      delete options[key];
    }
  }
  if (Object.keys(visualProps).length) {
    const current = profile.systemUI.components[id] ?? { props: {}, variants: {} };
    profile.systemUI.components[id] = { ...current, props: { ...current.props, ...visualProps } };
  }
  profile.systemComponentOptions[id] = options;
  const Studio = createStudioClass(profile, renderer);
  const app = Object.create(Studio.prototype);
  app._draft = normalizeDesignProfile(profile);
  app._target = "world";
  app._dirtyFlag = false;
  app._selectedComponentType = id;
  app._selectedCustomization = selectedCustomization;
  return Studio.prototype._prepareContext.call(app, {});
}

async function renderStudio(id, mutateProfile, source = templateSource, selectedCustomization = "palette", renderer = null) {
  const context = await buildContext(id, mutateProfile, selectedCustomization, renderer);
  return { context, html: compileHandlebarsSubset(source)(context) };
}

// Slots a component can render: the union over the default state and a "fully populated" state
// (every boolean on, every string filled), because several slots are conditional on options.
async function renderedSlots(id) {
  const definition = SYSTEM_UI_COMPONENTS[id];
  const populated = profile => {
    const options = { ...profile.systemComponentOptions[id] };
    for (const [key, schema] of Object.entries(definition.props)) {
      if (schema.type === "boolean" && !["disabled", "loading", "error", "indeterminate"].includes(key)) options[key] = true;
      if (schema.type === "string") options[key] = "Texto";
    }
    profile.systemComponentOptions[id] = options;
  };
  const slots = new Set();
  for (const mutate of [undefined, populated]) {
    const { html } = await renderStudio(id, mutate);
    for (const match of html.matchAll(/data-nexus-ui-slot="([^"]+)"/g)) slots.add(match[1]);
  }
  return slots;
}

const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const tagsWithAttribute = (html, attribute) =>
  [...html.matchAll(new RegExp("<(input|select|textarea)\\b[^>]*" + escapeRegExp(attribute) + "[^>]*>", "g"))].map(match => match[0]);

// ---------------------------------------------------------------------------------------
// Contract checks return a list of problems so the same check can be run against the real
// template and against a deliberately broken copy (to prove the net catches regressions).
// ---------------------------------------------------------------------------------------
function visibleProperties(definition, options) {
  return Object.keys(definition.props).filter(key => key !== "customColor" || options.color === "custom");
}

function checkPreview(id, html) {
  const problems = [];
  const preview = [...html.matchAll(/<[^>]*data-nexus-system-ui="([^"]+)"[^>]*>/g)]
    .filter(match => match[0].includes('data-nexus-system-ui-preview="true"') && match[1] === id);
  if (preview.length !== 1) problems.push("expected exactly 1 live preview node for " + id + ", found " + preview.length);
  if (html.includes("ainda não possui um renderer de demonstração específico")) problems.push("generic fallback preview was rendered instead of a specific preview");
  return problems;
}

function checkControls(id, definition, options, html) {
  const problems = [];
  for (const key of visibleProperties(definition, options)) {
    const schema = definition.props[key];
    const cascaded = SYSTEM_UI_CASCADE_COMPONENT_IDS.includes(id) && schema.role === "style";
    const attribute = cascaded ? 'data-design-system-ui-property="' + key + '"' : 'data-design-system-component-option="' + id + ":" + key + '"';
    const tags = tagsWithAttribute(html, attribute);
    if (tags.length !== 1) { problems.push(key + ": expected 1 control, found " + tags.length); continue; }
    const tag = tags[0];
    if (schema.type === "boolean" && !/type="checkbox"/.test(tag)) problems.push(key + ": boolean needs a checkbox");
    else if (schema.type === "number" && !(/type="number"/.test(tag) && tag.includes('min="' + schema.min + '"') && tag.includes('max="' + schema.max + '"'))) problems.push(key + ": number needs type=number with catalog min/max");
    else if (schema.type === "color" && !/type="color"/.test(tag)) problems.push(key + ": color needs type=color");
    else if (schema.type === "string" && !/type="text"/.test(tag)) problems.push(key + ": string needs a text input");
    else if (schema.type === "enum") {
      if (!tag.startsWith("<select")) { problems.push(key + ": enum needs a select"); continue; }
      const block = html.slice(html.indexOf(tag), html.indexOf("</select>", html.indexOf(tag)));
      for (const value of schema.values) if (!block.includes('value="' + value + '"')) problems.push(key + ": select is missing option " + value);
    }
  }
  const emittedLegacy = [...html.matchAll(new RegExp('data-design-system-component-option="' + escapeRegExp(id) + ':([^"]+)"', "g"))].map(match => match[1]);
  const emittedCascade = SYSTEM_UI_CASCADE_COMPONENT_IDS.includes(id) ? [...html.matchAll(/data-design-system-ui-property="([^"]+)"/g)].map(match => match[1]) : [];
  for (const key of [...emittedLegacy, ...emittedCascade]) if (!(key in definition.props)) problems.push(key + ": control has no catalog property");
  if (!html.includes('data-design-system-component-css="' + id + '"')) problems.push("component CSS editor is missing");
  if (!html.includes('data-design-system-component-css-error="' + id + '"')) problems.push("component CSS error region is missing");
  return problems;
}

// ---------------------------------------------------------------------------------------
// 0. Inventory
// ---------------------------------------------------------------------------------------
test("the system UI catalog contains exactly the 26 expected components", () => {
  assert.deepEqual(Object.keys(SYSTEM_UI_COMPONENTS), [...EXPECTED_COMPONENT_IDS]);
  assert.equal(new Set(EXPECTED_COMPONENT_IDS).size, 26);
});

test("catalog categories are the ones the Studio navigation is built from", () => {
  assert.deepEqual(Object.keys(SYSTEM_UI_COMPONENT_CATEGORIES), ["actions", "inputs", "selection", "surfaces", "navigation", "overlays", "feedback", "structure"]);
  for (const category of Object.values(SYSTEM_UI_COMPONENT_CATEGORIES)) assert.ok(category.label && category.description);
});

// Known metadata inconsistencies found by the audit. They are pinned so that fixing one makes
// this test fail until the list is updated (and it documents the gap rather than hiding it).
const KNOWN_METADATA_GAPS = Object.freeze([
  "badge: sizes metadata lists small,medium,large but the size property only accepts small,medium",
  "progress: states metadata has no default state",
  "select: sizes metadata lists small,medium,large but the size property only accepts small,medium",
  "text-field: sizes metadata lists small,medium,large but the size property only accepts small,medium",
  "textarea: sizes metadata lists small,medium,large but the size property only accepts small,medium"
]);

function metadataProblems(id, definition) {
  const problems = [];
  if (definition.id !== id) problems.push("id does not match its catalog key");
  if (!definition.label || !definition.description) problems.push("label and description are required");
  if (!Object.hasOwn(SYSTEM_UI_COMPONENT_CATEGORIES, definition.category)) problems.push("unknown category " + definition.category);
  if (!definition.slots.includes("root")) problems.push("slots must include root");
  if (new Set(definition.slots).size !== definition.slots.length) problems.push("duplicate slots");
  if (!definition.variants.length || !definition.examples.length) problems.push("variants and examples are required");
  for (const key of Object.keys(definition.defaults)) {
    if (!(key in definition.props)) problems.push("default without property: " + key);
    else if (definition.defaults[key] !== definition.props[key].default) problems.push("defaults." + key + " disagrees with the property default");
  }
  for (const [key, schema] of Object.entries(definition.props)) {
    if (schema.type === "enum" && !schema.values.includes(schema.default)) problems.push(key + ": default outside enum values");
    if (schema.type === "number" && !(schema.default >= schema.min && schema.default <= schema.max)) problems.push(key + ": default outside min/max");
    if (!["enum", "boolean", "number", "string", "color"].includes(schema.type)) problems.push(key + ": unsupported property type " + schema.type);
  }
  if (definition.props.variant && definition.props.variant.values.join() !== definition.variants.join()) problems.push("variant property differs from variants metadata");
  if (definition.props.size && definition.props.size.values.join() !== definition.sizes.join()) problems.push("sizes metadata lists " + definition.sizes + " but the size property only accepts " + definition.props.size.values);
  if (!definition.states.includes("default")) problems.push("states metadata has no default state");
  return problems;
}

test("catalog metadata is consistent for every component, except the documented known gaps", () => {
  const found = [];
  for (const id of EXPECTED_COMPONENT_IDS) {
    for (const problem of metadataProblems(id, SYSTEM_UI_COMPONENTS[id])) {
      found.push(id + ": " + problem);
    }
  }
  assert.deepEqual(found.sort(), [...KNOWN_METADATA_GAPS].sort());
});

// ---------------------------------------------------------------------------------------
// 1. Per-component contract (catalog -> Studio -> preview -> controls -> options -> adapter)
// ---------------------------------------------------------------------------------------
for (const id of EXPECTED_COMPONENT_IDS) {
  const definition = SYSTEM_UI_COMPONENTS[id];

  test("[" + id + "] is listed once in the Studio navigation under its catalog category", async () => {
    const context = await buildContext(id);
    const owners = context.systemComponentGroups.filter(group => group.components.some(item => item.id === id));
    assert.equal(owners.length, 1);
    assert.equal(owners[0].id, SYSTEM_UI_NAV_GROUPS.find(group => group.components.includes(id)).id, "a navegação segue o agrupamento do Material UI");
    assert.equal(context.selectedSystemComponent.id, id);
    const selected = owners[0].components.filter(item => item.selected);
    assert.equal(selected.map(item => item.id).join(), id);
    assert.equal(selected[0].family.value, definition.category, "o escopo de família continua sendo a categoria do catálogo");
  });

  test("[" + id + "] renders a specific live preview and its title", async () => {
    const { html } = await renderStudio(id);
    assert.deepEqual(checkPreview(id, html), []);
    assert.ok(html.includes(definition.label), "preview heading should name the component");
  });

  test("[" + id + "] exposes one correctly typed control for each catalog property, and the CSS editor", async () => {
    const { context, html } = await renderStudio(id);
    assert.deepEqual(checkControls(id, definition, context.selectedSystemComponentOptions, html), []);
  });

  test("[" + id + "] reflects a changed option in its control (control <-> draft binding)", async () => {
    for (const [key, schema] of Object.entries(definition.props)) {
      if (key === "customColor") continue;
      const next = schema.type === "enum" ? schema.values.find(value => value !== schema.default)
        : schema.type === "boolean" ? !schema.default
        : schema.type === "number" ? (schema.default === schema.max ? schema.min : schema.max)
        : schema.type === "color" ? "#123456" : "Alterado";
      const { html } = await renderStudio(id, profile => { profile.systemComponentOptions[id] = { ...profile.systemComponentOptions[id], [key]: next }; });
      const attribute = SYSTEM_UI_CASCADE_COMPONENT_IDS.includes(id) && schema.role === "style"
        ? 'data-design-system-ui-property="' + key + '"'
        : 'data-design-system-component-option="' + id + ":" + key + '"';
      const tag = tagsWithAttribute(html, attribute)[0];
      assert.ok(tag, key + ": control missing");
      if (schema.type === "enum") {
        const start = html.indexOf(tag);
        const block = html.slice(start, html.indexOf("</select>", start));
        assert.match(block, new RegExp('value="' + escapeRegExp(next) + '"\\s+selected'), key + ": select should select " + next);
      } else if (schema.type === "boolean") {
        assert.equal(/\schecked\b/.test(tag), next, key + ": checkbox state");
      } else {
        assert.ok(tag.includes('value="' + next + '"'), key + ": input should carry " + next);
      }
    }
  });

  test("[" + id + "] default profile and normalization keep the option contract", () => {
    const profile = createDefaultDesignProfile();
    const defaults = Object.fromEntries(Object.entries(definition.props).filter(([, schema]) => schema.role === "behavior").map(([key, schema]) => [key, schema.default]));
    assert.deepEqual(profile.systemComponentOptions[id], defaults, "default options mirror catalog defaults and nothing else");

    const hostile = { ...defaults, notInCatalog: "x" };
    for (const [key, schema] of Object.entries(definition.props)) {
      if (schema.role !== "behavior") continue;
      if (schema.type === "enum") hostile[key] = "invalid-value";
      if (schema.type === "number") hostile[key] = schema.max + 1000;
      if (schema.type === "boolean") hostile[key] = "yes";
    }
    const normalized = normalizeDesignProfile({ ...profile, systemComponentOptions: { ...profile.systemComponentOptions, [id]: hostile } }).systemComponentOptions[id];
    assert.ok(!("notInCatalog" in normalized), "unknown option keys are dropped");
    for (const [key, schema] of Object.entries(definition.props)) {
      if (schema.role !== "behavior") assert.equal(Object.hasOwn(normalized, key), false, key + ": style must not remain in behavior options");
      else if (schema.type === "enum") assert.ok(schema.values.includes(normalized[key]), key + ": invalid enum must fall back to a catalog value");
      else if (schema.type === "number") assert.ok(normalized[key] >= schema.min && normalized[key] <= schema.max, key + ": number must be clamped");
      else if (schema.type === "boolean") assert.equal(typeof normalized[key], "boolean", key + ": boolean must be coerced");
    }
  });
}

// Slots are what `:slot(name)` CSS targets. The validator accepts only catalog slots, so a slot
// the template renders but the catalog omits cannot be styled, and a catalog slot the template
// never renders is accepted by the validator but matches nothing. Both lists are pinned.
const KNOWN_TEMPLATE_ONLY_SLOTS = Object.freeze(["floating-panel:close", "switch:control"]);
const KNOWN_CATALOG_ONLY_SLOTS = Object.freeze([
  "button:loader", "button-group:separator", "checkbox:indicator", "icon-button:tooltip",
  "radio:indicator", "select:icon", "select:menu", "select:option", "select:value", "tabs:indicator", "tabs:list",
  "tabs:tab", "text-field:error", "text-field:leading", "text-field:trailing", "textarea:counter"
]);

test("slots rendered by the Studio previews match the catalog slots, except the documented known gaps", async () => {
  const templateOnly = [];
  const catalogOnly = [];
  for (const id of EXPECTED_COMPONENT_IDS) {
    const rendered = await renderedSlots(id);
    for (const slot of rendered) if (slot !== "root" && !SYSTEM_UI_COMPONENTS[id].slots.includes(slot)) templateOnly.push(id + ":" + slot);
    for (const slot of SYSTEM_UI_COMPONENTS[id].slots) if (slot !== "root" && !rendered.has(slot)) catalogOnly.push(id + ":" + slot);
  }
  assert.deepEqual(templateOnly.sort(), [...KNOWN_TEMPLATE_ONLY_SLOTS].sort());
  assert.deepEqual(catalogOnly.sort(), [...KNOWN_CATALOG_ONLY_SLOTS].sort());
});

// ---------------------------------------------------------------------------------------
// 2. Adapter integration (design-system.js applies options to live previews / real controls)
// ---------------------------------------------------------------------------------------
function createFakeStyle() {
  const custom = new Map();
  return { custom, setProperty(key, value) { custom.set(key, String(value)); }, removeProperty(key) { custom.delete(key); }, getPropertyValue(key) { return custom.get(key) ?? ""; } };
}

// A node that records every write. Child lookups return stable fake slots; a textarea-like
// control (rows/placeholder/value members) is provided because the adapter feature-detects
// those members with `in`.
function createFakeNode(dataset = {}, slotNames = null) {
  const children = new Map();
  const node = {
    dataset: { ...dataset }, style: createFakeStyle(), attributes: {}, hidden: false, disabled: false,
    title: "", textContent: "", rows: 0, placeholder: "", value: "", checked: false,
    classList: { add() {}, remove() {}, toggle() {} },
    setAttribute(key, value) { node.attributes[key] = String(value); },
    removeAttribute(key) { delete node.attributes[key]; },
    matches() { return true; },
    // When slotNames is given, slot selectors only resolve to slots the rendered preview really
    // contains, so an adapter branch aimed at a slot the template never emits has no effect.
    querySelector(selector) {
      const wanted = /data-nexus-ui-slot="([^"]+)"/.exec(selector)?.[1];
      if (slotNames && wanted && !slotNames.has(wanted)) return null;
      if (!children.has(selector)) children.set(selector, createFakeNode({}, slotNames));
      return children.get(selector);
    },
    querySelectorAll(selector) { const found = node.querySelector(selector); return found ? [found] : []; },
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

function installAdapter() {
  const hooks = { once(name, callback) { this.ready = callback; }, on() { return "hook"; }, off() {} };
  const root = { style: createFakeStyle(), dataset: {}, classList: { add() {}, remove() {} } };
  const documentRef = {
    documentElement: root, body: { classList: { add() {}, remove() {} } },
    querySelector: () => null, querySelectorAll: () => [], createElement: () => createFakeNode(), addEventListener() {}
  };
  const gameRef = { user: { isGM: true }, settings: { settings: new Map(), register(ns, key, config) { this.settings.set(ns + "." + key, config); }, get(ns, key) { return this.settings.get(ns + "." + key)?.default; } } };
  const design = installNexusDesignSystem({ gameRef, documentRef, hooks, themeTokens: THEME_TOKENS, applyThemeTokens });
  hooks.ready();
  return design;
}

function applyOptions(design, id, options, dataset, slotNames = null) {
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
  design.preview(profile);
  const node = createFakeNode({ nexusSystemUi: id, ...dataset }, slotNames);
  design.applySystemUIOptionsTo({ matches: () => false, querySelectorAll: () => [node] });
  return node;
}

// Properties whose effect legitimately depends on another property being set first.
// Properties the Studio exposes whose change is NOT reflected live by the adapter. Empty today;
// an entry here would be a documented gap (the adapter probe pins it so it cannot grow silently).
const KNOWN_PROPERTIES_WITHOUT_ADAPTER_EFFECT = Object.freeze({});

const PROPERTY_PRECONDITIONS = Object.freeze({ "button-group.spacing": { attached: false } });

for (const id of EXPECTED_COMPONENT_IDS) {
  const definition = SYSTEM_UI_COMPONENTS[id];

  test("[" + id + "] every catalog property changes the live preview or the real control through the adapter", async () => {
    // Slots come from the markup the Studio really renders for this component.
    const slotNames = await renderedSlots(id);
    const design = installAdapter();
    try {
      const without = [];
      for (const [key, schema] of Object.entries(definition.props)) {
        const base = { ...(PROPERTY_PRECONDITIONS[id + "." + key] ?? {}), ...(key === "customColor" ? { color: "custom" } : {}) };
        const alternative = schema.type === "enum" ? schema.values.find(value => value !== schema.default)
          : schema.type === "boolean" ? !schema.default
          : schema.type === "number" ? (schema.default === schema.max ? schema.min : schema.max)
          : schema.type === "color" ? "#123456" : "Alterado";
        const observe = dataset => {
          const a = applyOptions(design, id, { ...base, [key]: schema.default }, dataset, slotNames).snapshot();
          const b = applyOptions(design, id, { ...base, [key]: alternative }, dataset, slotNames).snapshot();
          return a !== b;
        };
        const preview = observe({ nexusSystemUiPreview: "true" });
        const real = observe({});
        if (!preview && !real) without.push(key);
      }
      assert.deepEqual(without, KNOWN_PROPERTIES_WITHOUT_ADAPTER_EFFECT[id] ?? [], "properties exposed in the Studio with no adapter effect");
    } finally { design.uninstall(); }
  });

  test("[" + id + "] static comparison examples and real controls keep their own state", () => {
    const design = installAdapter();
    try {
      const options = { variant: definition.props.variant?.values.at(-1), size: definition.props.size?.values.at(-1), disabled: true, loading: true };
      const staticNode = applyOptions(design, id, options, { nexusSystemUiStatic: "true", variant: "keep", size: "keep" });
      assert.equal(staticNode.dataset.variant, "keep", "static examples must not take the profile variant");
      assert.equal(staticNode.dataset.size, "keep", "static examples must not take the profile size");
      const real = applyOptions(design, id, options, {});
      assert.equal(real.disabled, false, "a global appearance profile must never disable a real Foundry control");
    } finally { design.uninstall(); }
  });
}

// ---------------------------------------------------------------------------------------
// 3. The net must catch regressions (mutation checks against a broken copy of the template)
// ---------------------------------------------------------------------------------------
test("removing a component preview from its family partial is detected", async () => {
  const navigationSource = readFileSync(new URL("../templates/apps/design-studio/previews/navigation.hbs", import.meta.url), "utf8");
  const broken = navigationSource.replace('(eq selectedSystemComponent.id "tabs")', '(eq selectedSystemComponent.id "tabs-removed")');
  assert.notEqual(broken, navigationSource, "mutation must change the navigation partial");
  const context = await buildContext("tabs");
  const html = compileHandlebarsSubset(broken)(context);
  assert.notDeepEqual(checkPreview("tabs", html), [], "a missing preview branch must be reported");
});

test("removing a property control from the template is detected", async () => {
  const marker = 'data-design-system-ui-property="{{key}}"';
  assert.ok(templateSource.includes(marker));
  const broken = templateSource.split(marker).join('data-design-removed="{{key}}"');
  const { context, html } = await renderStudio("progress", undefined, broken);
  const problems = checkControls("progress", SYSTEM_UI_COMPONENTS.progress, context.selectedSystemComponentOptions, html);
  assert.ok(problems.some(problem => problem.includes("thickness") && problem.includes("found 0")), problems.join("; "));
});

test("an uncatalogued control and a mistyped control are detected", async () => {
  const { context, html } = await renderStudio("badge");
  const extra = html + '<input type="text" data-design-system-component-option="badge:ghost">';
  assert.ok(checkControls("badge", SYSTEM_UI_COMPONENTS.badge, context.selectedSystemComponentOptions, extra).some(problem => problem.includes("ghost")));
  const retyped = html.replace(/(data-design-system-component-option="badge:showDot"[^>]*)type="checkbox"/, "$1type=\"text\"");
  if (retyped !== html) assert.ok(checkControls("badge", SYSTEM_UI_COMPONENTS.badge, context.selectedSystemComponentOptions, retyped).length > 0);
});

test("[chip] selection and removal capabilities render as separate accessible controls", async () => {
  const { html } = await renderStudio("chip");
  assert.match(html, /data-nexus-system-ui="chip"/);
  assert.match(html, /data-nexus-ui-slot="control"[^>]*type="checkbox"/);
  assert.match(html, /data-nexus-ui-slot="remove"[^>]*aria-label="Remover/);
  const choice = html.match(/<label class="nexus-system-chip-choice"[^>]*>[\s\S]*?<\/label>/)?.[0] ?? "";
  assert.ok(choice);
  assert.doesNotMatch(choice, /<button/);
});

test("[chip] adapter applies selectable, removable, selected and disabled independently", () => {
  const design = installAdapter();
  try {
    const active = applyOptions(design, "chip", { selectable: true, removable: true, selected: true, disabled: false }, { nexusSystemUiPreview: "true" }, new Set(["control", "label", "remove"]));
    const control = active.querySelector('[data-nexus-ui-slot="control"]');
    const remove = active.querySelector('[data-nexus-ui-slot="remove"]');
    assert.equal(control.hidden, false);
    assert.equal(control.checked, true);
    assert.equal(control.disabled, false);
    assert.equal(remove.hidden, false);
    assert.equal(remove.disabled, false);
    const passive = applyOptions(design, "chip", { selectable: false, removable: false, selected: false, disabled: true }, { nexusSystemUiPreview: "true" }, new Set(["control", "label", "remove"]));
    assert.equal(passive.querySelector('[data-nexus-ui-slot="control"]').hidden, true);
    assert.equal(passive.querySelector('[data-nexus-ui-slot="remove"]').hidden, true);
    assert.equal(passive.querySelector('[data-nexus-ui-slot="control"]').disabled, true);
    assert.equal(passive.querySelector('[data-nexus-ui-slot="remove"]').disabled, true);
    assert.equal(passive.dataset.disabled, "true");
  } finally { design.uninstall(); }
});


test("[slider] preview uses a native accessible range input", async () => {
  const { html } = await renderStudio("slider");
  assert.match(html, /data-nexus-system-ui="slider"[^>]*data-nexus-system-ui-preview="true"/);
  assert.match(html, /data-nexus-slider-control="true" type="range"/);
  assert.match(html, /aria-label="Valor"/);
  assert.match(html, /data-nexus-ui-slot="value"/);
});

test("[slider] adapter applies range limits, step, value, disabled and live output", () => {
  const design = installAdapter();
  try {
    const node = applyOptions(design, "slider", {
      min: 20, max: 80, step: 5, value: 55, label: "Volume",
      showValue: true, disabled: false, thickness: 6, size: "large"
    }, { nexusSystemUiPreview: "true" }, new Set(["label", "control", "value"]));
    const control = node.querySelector('[data-nexus-ui-slot="control"]');
    const label = node.querySelector('[data-nexus-ui-slot="label"]');
    const output = node.querySelector('[data-nexus-ui-slot="value"]');
    assert.equal(control.min, "20");
    assert.equal(control.max, "80");
    assert.equal(control.step, "5");
    assert.equal(control.value, "55");
    assert.equal(control.disabled, false);
    assert.equal(control.attributes["aria-label"], "Volume");
    assert.equal(label.textContent, "Volume");
    assert.equal(output.textContent, "55");
    assert.equal(output.hidden, false);
    assert.equal(node.dataset.size, "large");
    assert.equal(node.style.custom.get("--nexus-system-ui-slider-thickness"), "6px");

    const bounded = applyOptions(design, "slider", {
      min: 900, max: 100, step: 0, value: 1200, showValue: false, disabled: true
    }, { nexusSystemUiPreview: "true" }, new Set(["label", "control", "value"]));
    const boundedControl = bounded.querySelector('[data-nexus-ui-slot="control"]');
    assert.equal(boundedControl.min, "900");
    assert.equal(boundedControl.max, "901");
    assert.equal(boundedControl.step, "1");
    assert.equal(boundedControl.value, "901");
    assert.equal(boundedControl.disabled, true);
    assert.equal(bounded.querySelector('[data-nexus-ui-slot="value"]').hidden, true);
  } finally { design.uninstall(); }
});

test("[accordion] native details behavior follows the behavior-only options", () => {
  const design = installAdapter();
  try {
    const multiple = applyOptions(design, "accordion", { allowMultiple: true, defaultExpanded: true }, { nexusSystemUiPreview: "true" });
    const single = applyOptions(design, "accordion", { allowMultiple: false, defaultExpanded: false }, { nexusSystemUiPreview: "true" });
    const multipleItem = multiple.querySelector("details");
    const singleItem = single.querySelector("details");
    assert.equal(multiple.dataset.allowMultiple, "true");
    assert.equal(multipleItem.attributes.name, undefined, "multiple mode does not group native details");
    assert.equal(multipleItem.open, true, "defaultExpanded opens the first section");
    assert.equal(single.dataset.allowMultiple, "false");
    assert.equal(singleItem.attributes.name, "nexus-system-ui-accordion-preview", "single mode uses native exclusive details grouping");
    assert.equal(singleItem.open, false);
  } finally { design.uninstall(); }
});

test("a property with no adapter effect would be reported (probe sanity check)", () => {
  const design = installAdapter();
  try {
    const a = applyOptions(design, "badge", {}, { nexusSystemUiPreview: "true" }).snapshot();
    const b = applyOptions(design, "badge", { variant: "outlined" }, { nexusSystemUiPreview: "true" }).snapshot();
    assert.notEqual(a, b, "the snapshot must be sensitive to a real option change");
    const c = applyOptions(design, "badge", {}, { nexusSystemUiPreview: "true" }).snapshot();
    assert.equal(a, c, "the snapshot must be stable when nothing changes");
  } finally { design.uninstall(); }
});

// ---------------------------------------------------------------------------------------
// 4. Template interpreter self-checks (so a limitation can never silently pass a test)
// ---------------------------------------------------------------------------------------
test("handlebars subset: control flow, parent paths and strictness", () => {
  const render = (source, context) => compileHandlebarsSubset(source)(context);
  assert.equal(render("{{#if a}}Y{{else if b}}B{{else}}N{{/if}}", { a: false, b: true }), "B");
  assert.equal(render("{{#unless a}}no{{/unless}}", { a: 0 }), "no");
  assert.equal(render("{{#each list}}{{../name}}:{{v}};{{/each}}", { name: "n", list: [{ v: 1 }, { v: 2 }] }), "n:1;n:2;");
  assert.equal(render("{{#if (eq x \"a\")}}A{{/if}}", { x: "a" }), "A");
  assert.equal(render("{{x}}", { x: "<b>" }), "&lt;b&gt;");
  assert.throws(() => render("{{#with a}}x{{/with}}", {}), /unsupported block/);
  assert.throws(() => render("{{> partial}}", {}), /unsupported construct/);
  assert.throws(() => render("{{#if (lookup a b)}}x{{/if}}", { a: 1 }), /unsupported helper/);
  assert.equal(render("{{{selectedSystemComponentPreview}}}", { selectedSystemComponentPreview: "<b>preview</b>" }), "<b>preview</b>");
  assert.throws(() => render("{{{raw}}}", {}), /trusted component preview/);
  assert.throws(() => render("{{#if a}}x", { a: 1 }), /unclosed/);
});

test("the root Studio template delegates component previews and contains no inline CSS", () => {
  assert.match(templateSource, /\{\{\{selectedSystemComponentPreview\}\}\}/);
  assert.match(templateSource, /\{\{#if selectedSystemUIEnabled\}\}[\s\S]*?nexus-design-system-ui-cascade[\s\S]*?\{\{\/if\}\}/);
  assert.doesNotMatch(templateSource, /\{\{#if \(eq selectedSystemComponent\.id/);
  assert.doesNotMatch(templateSource, /<style\b/i);
  assert.doesNotThrow(() => compileHandlebarsSubset(templateSource));
});


test("rendered category controls expose exactly one selected panel and valid relationships", async () => {
  const categories = ["palette", "styles", "typography", "layout", "accessibility", "advanced", "preferences"];
  for (const selected of categories) {
    const { html } = await renderStudio("button", undefined, templateSource, selected);
    for (const category of categories) {
      const button = html.match(new RegExp(`<button[^>]*data-design-customization="${category}"[^>]*>`))?.[0];
      const panel = html.match(new RegExp(`<section[^>]*id="nexus-design-${category}"[^>]*>`))?.[0];
      assert.ok(button, "missing category button: " + category);
      assert.ok(panel, "missing category panel: " + category);
      assert.match(button, new RegExp(`aria-controls="nexus-design-${category}"`));
      assert.match(button, new RegExp(`aria-pressed="${category === selected ? "true" : "false"}"`));
      if (category === selected) assert.equal(panel.includes(" hidden"), false);
      else assert.equal(panel.includes(" hidden"), true);
    }
  }
});
