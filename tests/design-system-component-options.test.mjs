import assert from "node:assert/strict";
import { installNexusDesignSystem } from "../scripts/core/design-system.js";
import { createDefaultDesignProfile } from "../scripts/core/design-profile.js";
import { THEME_TOKENS, applyThemeTokens } from "../scripts/core/theme.js";

const component = { dataset: { nexusUiType: "checkbox" } };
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
const design = installNexusDesignSystem({ gameRef, documentRef, hooks: {}, themeTokens: THEME_TOKENS, applyThemeTokens });
const profile = createDefaultDesignProfile("nexus-dark");
profile.componentOptions.checkbox = { variant: "outlined", size: "large" };
design.preview(profile);
assert.equal(component.dataset.variant, "outlined");
assert.equal(component.dataset.size, "large");

const lateComponent = { dataset: { nexusUiType: "checkbox" } };
const appRoot = {
  classList: { add() {}, contains() { return false; } },
  querySelectorAll(selector) { return selector === ".nexus-ui-component[data-nexus-ui-type]" ? [lateComponent] : []; }
};
design.installStudio(class Example {});
design.preview(profile);
assert.equal(lateComponent.dataset.variant, undefined, "a later component receives options through the render hook, not a stale preview");
design.uninstall();
console.log("NEXUS live component option synchronization contract: OK");
