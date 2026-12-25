import assert from "node:assert/strict";
import { installNexusDesignSystem } from "../scripts/core/design-system.js";
import { createDefaultDesignProfile } from "../scripts/core/design-profile.js";
import { THEME_TOKENS, applyThemeTokens } from "../scripts/core/theme.js";

const componentSlot = { dataset: { nexusUiSlot: "control" } };
const component = { dataset: { nexusUiType: "checkbox" }, querySelectorAll() { return [componentSlot]; } };
const documentRef = {
  documentElement: {
    style: { setProperty() {}, getPropertyValue() { return ""; }, getPropertyPriority() { return ""; }, removeProperty() {} },
    dataset: {},
    classList: { add() {}, remove() {} }
  },
  querySelectorAll(selector) { return selector === ".nexus-ui-component[data-nexus-ui-type]" ? [component] : []; },
  getElementById() { return null }
};
const records = new Map();
const values = new Map();
const gameRef = {
  user: { isGM: true },
  settings: {
    settings: records,
    register(namespace, key, config) { records.set(namespace + "." + key, config); values.set(namespace + "." + key, config.default); },
    get(namespace, key) { return values.get(namespace + "." + key); },
    async set(namespace, key, value) { values.set(namespace + "." + key, value); records.get(namespace + "." + key)?.onChange?.(value); }
  }
};
const handlers = new Map();
const hooks = {
  once() {},
  on(name, callback) { handlers.set(name, callback); return name; },
  off(name) { handlers.delete(name); }
};
const design = installNexusDesignSystem({ gameRef, documentRef, hooks, themeTokens: THEME_TOKENS, applyThemeTokens });
const profile = createDefaultDesignProfile("nexus-dark");
profile.componentOptions.checkbox = { variant: "outlined", size: "large" };
design.preview(profile);
assert.equal(component.dataset.variant, "outlined");
assert.equal(component.dataset.size, "large");
assert.equal(componentSlot.dataset.variant, "outlined");
assert.equal(componentSlot.dataset.size, "large");

const lateComponent = { dataset: { nexusUiType: "checkbox" } };
const appRoot = {
  classList: { values: new Set(["nexus"]), add(value) { this.values.add(value); }, contains(value) { return this.values.has(value); } },
  querySelectorAll(selector) { return selector === ".nexus-ui-component[data-nexus-ui-type]" ? [lateComponent] : []; }
};
handlers.get("renderApplicationV2")?.({ constructor: { name: "NexusActorSheet" } }, appRoot);
assert.equal(lateComponent.dataset.variant, "outlined");
assert.equal(lateComponent.dataset.size, "large");
design.uninstall();
console.log("NEXUS live component option synchronization contract: OK");
