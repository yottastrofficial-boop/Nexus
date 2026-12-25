import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  SHEET_UI_COMPONENTS,
  SHEET_UI_COMPONENT_CATEGORIES,
  SHEET_UI_COMPONENT_RUNTIME_TYPES,
  getSheetUIComponent,
  listSheetUIComponents,
  normalizeSheetUIAppearance,
  normalizeSheetUIComponent
} from "../scripts/core/sheet-ui-components.js";
import {
  validateSheetUIComponentCss,
  buildSheetUIComponentCss,
  buildSheetUIInstanceCss
} from "../scripts/core/design-custom-css.js";
import { NEXUS_COMPONENTS } from "../scripts/core/component-types.js";
import { normalizeSheetUIBoundPath, SHEET_UI_RUNTIME_TYPES, refreshSheetUIInstanceStyles } from "../scripts/sheets/actor-sheet-ui-runtime.js";

assert.equal(Object.keys(SHEET_UI_COMPONENTS).length, 64, "The semantic catalog should retain all 64 definitions.");
assert.equal(SHEET_UI_COMPONENT_RUNTIME_TYPES.length, 62, "Only the 62 independently rendered components belong to the new runtime.");
assert.equal(getSheetUIComponent("text-field").renderer, "legacy");
assert.equal(getSheetUIComponent("table").renderer, "legacy");
assert.deepEqual(normalizeSheetUIAppearance({ variant: "standard", size: "medium" }), {
  schemaVersion: 2, theme: "inherit", variant: "inherit", size: "inherit", customCss: ""
});
assert.deepEqual(normalizeSheetUIAppearance({ schemaVersion: 2, variant: "standard", size: "medium" }), {
  schemaVersion: 2, theme: "inherit", variant: "standard", size: "medium", customCss: ""
});
assert.deepEqual(normalizeSheetUIAppearance({ variant: "outlined", size: "large" }), {
  schemaVersion: 2, theme: "inherit", variant: "outlined", size: "large", customCss: ""
});
assert.equal(normalizeSheetUIComponent("checkbox", { appearance: { variant: "standard", size: "medium" } }).appearance.variant, "inherit");
assert.equal(normalizeSheetUIComponent("checkbox", { appearance: { schemaVersion: 2, variant: "standard", size: "medium" } }).appearance.variant, "standard");

assert.equal(listSheetUIComponents({ runtimeOnly: true }).length, 62);
assert.equal(listSheetUIComponents({ runtimeOnly: true }).some(item => item.id === "text-field" || item.id === "table"), false);
assert.ok(Object.keys(SHEET_UI_COMPONENT_CATEGORIES).length >= 8);
for (const definition of Object.values(SHEET_UI_COMPONENTS)) {
  assert.equal(definition.id, definition.id.toLowerCase());
  assert.ok(definition.label);
  assert.ok(SHEET_UI_COMPONENT_CATEGORIES[definition.category], "Unknown category: " + definition.category);
  assert.ok(definition.slots.length > 0, "Missing style slots: " + definition.id);
  assert.ok(!definition.slots.includes("root"), "The root is styled through :scope, not an inner slot.");
  assert.ok(definition.props.size);
  assert.ok(definition.props.variant);
}

assert.equal(getSheetUIComponent("accordion").behavior, "disclosure");
assert.equal(getSheetUIComponent("checkbox").valueKind, "boolean");
assert.equal(getSheetUIComponent("combobox").behavior, "combobox");
assert.equal(getSheetUIComponent("statistic").supportsBinding, true);
assert.equal(getSheetUIComponent("metric").valueKind, "number");
assert.equal(getSheetUIComponent("list").supportsBinding, true);
assert.equal(getSheetUIComponent("tree-view").supportsLocalState, true);
assert.equal(getSheetUIComponent("checkbox-group").supportsBinding, false);
assert.equal(getSheetUIComponent("multi-select").supportsBinding, false);
assert.equal(getSheetUIComponent("not-a-component"), null);
assert.equal(normalizeSheetUIComponent("button").appearance.variant, "inherit");
assert.equal(normalizeSheetUIComponent("button").appearance.size, "inherit");
for (const [type, definition] of Object.entries(SHEET_UI_COMPONENTS)) {
  assert.ok(getSheetUIComponent(type), "UI definition exists: " + type);
  if (["text-field", "table"].includes(type)) continue;
  assert.ok(NEXUS_COMPONENTS[type], "Canvas type is registered: " + type);
  assert.equal(NEXUS_COMPONENTS[type].kind, "sheet-ui");
  assert.ok(SHEET_UI_RUNTIME_TYPES.has(type), "Runtime is registered: " + type);
  assert.doesNotThrow(() => normalizeSheetUIComponent(type), "Defaults normalize: " + type);
}
assert.equal(normalizeSheetUIBoundPath("system.resources.pv.value"), "resources.pv.value");
assert.equal(normalizeSheetUIBoundPath("resources.pv.value"), "resources.pv.value");
assert.equal(normalizeSheetUIBoundPath("system.__proto__.polluted"), "");
assert.equal(normalizeSheetUIBoundPath("resources[0].value"), "");
assert.equal(normalizeSheetUIBoundPath(""), "");

assert.equal(normalizeSheetUIComponent("tabs", { value: "inventory" }).value, "inventory");
assert.equal(normalizeSheetUIComponent("pagination", { value: 3 }).value, 3);
assert.deepEqual(normalizeSheetUIComponent("checkbox-group", { value: ["a", "b", "a"] }).value, ["a", "b"]);
assert.equal(normalizeSheetUIComponent("date-range-picker", { value: "2026-01-01|2026-01-31" }).value, "2026-01-01|2026-01-31");
assert.equal(normalizeSheetUIComponent("statistic", { value: 42 }).value, 42);
assert.equal(normalizeSheetUIComponent("metric", { value: 18 }).value, 18);
assert.equal(normalizeSheetUIComponent("list", { value: "entry-2", props: { selectable: true } }).value, "entry-2");

assert.ok(listSheetUIComponents({ category: "selection" }).some(item => item.id === "checkbox"));
assert.ok(listSheetUIComponents({ query: "acordeão" }).some(item => item.id === "accordion"));

const checkbox = normalizeSheetUIComponent("checkbox", {
  value: "true",
  props: { disabled: true, size: "invalid", label: "Ativar" },
  appearance: { variant: "outlined", size: "large", customCss: ":scope { color: #fff; }" }
});
assert.equal(checkbox.value, false);
assert.equal(checkbox.props.disabled, true);
assert.equal(checkbox.props.size, "medium");
assert.equal(checkbox.props.label, "Ativar");
assert.equal(checkbox.appearance.variant, "outlined");
assert.equal(checkbox.appearance.size, "large");

const combobox = normalizeSheetUIComponent("combobox", {
  value: "warrior",
  props: { options: ["Guerreiro", { label: "Mago", value: "mage" }, null] }
});
assert.equal(combobox.value, "warrior");
assert.deepEqual(combobox.props.options, [
  { id: "0", label: "Guerreiro", value: "Guerreiro", disabled: false },
  { id: "1", label: "Mago", value: "mage", disabled: false }
]);

assert.equal(validateSheetUIComponentCss("checkbox", ":scope { --nexus-user-accent: #ffffff; color: var(--nexus-user-accent); }").valid, true);
assert.equal(validateSheetUIComponentCss("checkbox", ":scope { --unscoped-variable: red; }").valid, false);

const valid = validateSheetUIComponentCss("checkbox", `:scope {
  background-color: #223344;
  border-radius: 8px;
}
:slot(control) {
  border: 1px solid #667788;
}
:slot(indicator):focus-visible {
  outline: 2px solid #ffffff;
}`);
assert.equal(valid.valid, true, valid.error);
assert.match(valid.css, /:slot\(control\)/);

assert.equal(validateSheetUIComponentCss("accordion", ":slot(control) { color: #fff; }").valid, false,
  "A component cannot style slots that do not belong to it.");
assert.equal(validateSheetUIComponentCss("checkbox", "body { color: red; }").valid, false);
assert.equal(validateSheetUIComponentCss("checkbox", ":scope { background: url(https://example.com/a); }").valid, false);
assert.equal(validateSheetUIComponentCss("checkbox", ":scope { position: fixed; }").valid, false);
assert.equal(validateSheetUIComponentCss("checkbox", ":scope { pointer-events: none; }").valid, false);
assert.equal(validateSheetUIComponentCss("checkbox", ":scope { color: #fff !important; }").valid, false);
assert.equal(validateSheetUIComponentCss("checkbox", ":slot(panel) { color: #fff; }").valid, false);
assert.equal(validateSheetUIComponentCss("checkbox", ":scope:state(execute) { color: #fff; }").valid, false);
assert.equal(validateSheetUIComponentCss("unknown", ":scope { color: #fff; }").valid, false);
assert.equal(validateSheetUIComponentCss("text-field", ":scope { color: #fff; }").valid, false);
assert.equal(validateSheetUIComponentCss("table", ":scope { color: #fff; }").valid, false);

const built = buildSheetUIComponentCss({
  checkbox: ":scope { background-color: #223344; } :slot(label) { color: #ffffff; }",
  combobox: ":slot(option) { background-color: #334455; }",
  "text-field": ":scope { color: #fff; }",
  table: ":scope { color: #fff; }",
  unknown: ":scope { color: red; }"
});
assert.match(built, /data-nexus-ui-type="checkbox"/);
assert.match(built, /data-nexus-ui-type="combobox"/);
assert.match(built, /data-nexus-ui-slot="label"/);
assert.match(built, /data-nexus-ui-slot="option"/);
assert.doesNotMatch(built, /unknown/);
assert.doesNotMatch(built, /data-nexus-ui-type="text-field"|data-nexus-ui-type="table"/, "Legacy renderers must not receive selectors from the new runtime.");
assert.doesNotMatch(built, /body\s*\{/);

const instanceComponents = [{
  id: "checkbox_1",
  type: "checkbox",
  ui: { appearance: { customCss: ":scope:variant(outlined) { border-radius: 8px; }\n:slot(indicator):state(checked) { color: #ffffff; }" } }
}];
const instanceCss = buildSheetUIInstanceCss(instanceComponents, "sheet-test");
assert.match(instanceCss, /data-nexus-sheet-ui-scope="sheet-test".*data-id="checkbox_1".*data-variant="outlined"/);
assert.match(instanceCss, /data-nexus-ui-slot="indicator".*data-state="checked"/);
assert.equal(buildSheetUIInstanceCss([{ id: "bad", type: "text-field", ui: { appearance: { customCss: ":scope { color: #fff; }" } } }], "sheet-test"), "");
assert.equal(buildSheetUIInstanceCss([{ id: "bad", type: "checkbox", ui: { appearance: { customCss: "body { color: red; }" } } }], "sheet-test"), "");

let injectedStyle = null;
const root = {
  dataset: {},
  ownerDocument: { createElement: () => ({ dataset: {}, textContent: "", remove() { injectedStyle = null; } }) },
  querySelector: () => injectedStyle,
  append: style => { injectedStyle = style; }
};
refreshSheetUIInstanceStyles({ _currentLayout: { components: instanceComponents } }, root);
assert.ok(injectedStyle);
assert.match(injectedStyle.textContent, /data-nexus-sheet-ui-scope="nexus-sheet-\d+"/);
assert.match(injectedStyle.textContent, /checkbox_1/);
refreshSheetUIInstanceStyles({ _currentLayout: { components: [] } }, root);
assert.equal(injectedStyle, null);

console.log("NEXUS sheet UI component catalog and scoped CSS contracts: OK");

const actorSheetSource = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const actorSheetTemplate = readFileSync(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
const actorSheetListeners = readFileSync(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");
assert.match(actorSheetSource, /getSheetUIComponentInspectorFields\(one\?\.type\)/);
assert.doesNotMatch(actorSheetSource, /SHEET_UI_COMPONENT_RUNTIME_TYPES/);
assert.match(actorSheetTemplate, /data-sheet-ui-appearance-row/);
assert.match(actorSheetTemplate, /data-component-setting="uiCustomCss"/);
assert.match(actorSheetListeners, /validateSheetUIComponentCss\(component\?\.type, value\)/);
assert.match(actorSheetListeners, /refreshSheetUIInstanceStyles\(sheet, currentRoot\)/);
