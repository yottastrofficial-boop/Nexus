import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DEFAULT_DESIGN_THEME,
  normalizeDesignWorldSettings,
  normalizeDesignUserSettings,
  resolveDesignTheme,
  installNexusDesignSystem,
  resolveSheetUIComponentAppearance
} from "../scripts/core/design-system.js";
import { THEME_TOKENS, applyThemeTokens } from "../scripts/core/theme.js";
import { DESIGN_THEME_CHOICES } from "../scripts/core/design-constants.js";
import { DESIGN_FONT_CHOICES } from "../scripts/core/design-profile.js";
import { SYSTEM_UI_COMPONENTS } from "../scripts/core/system-ui-components.js";
import { validateSystemUIComponentCss, buildSystemUIComponentCss } from "../scripts/core/system-ui-custom-css.js";
import { createDesignStudioApplicationClass } from "../scripts/apps/design-studio.js";
import {
  createDefaultDesignProfile,
  applyDesignPreset,
  normalizeDesignProfile,
  getDesignProfileDiagnostics,
  exportDesignProfile,
  importDesignProfile,
  profileToThemeLayout
} from "../scripts/core/design-profile.js";



test("the rebuilt theme catalog contains only the NEXUS base, seven color themes and four style themes", () => {
  assert.deepEqual(Object.keys(DESIGN_THEME_CHOICES), [
    "nexus-dark", "color-red", "color-orange", "color-yellow", "color-green",
    "color-blue", "color-indigo", "color-violet", "style-medieval",
    "style-cosmic-horror", "style-hero", "style-cyberpunk"
  ]);
  assert.deepEqual(Object.keys(THEME_TOKENS).sort(), Object.keys(DESIGN_THEME_CHOICES).sort());
  assert.deepEqual(Object.keys(DESIGN_FONT_CHOICES), ["Inter", "system-ui", "serif", "monospace"]);
  for (const theme of Object.values(THEME_TOKENS)) {
    for (const key of ["panel", "surface", "input", "border", "text", "muted", "hover", "scroll", "windowHeader", "windowContent", "menu", "placeholder", "resourceButton", "canvas", "card", "accent", "highlight", "button"]) {
      assert.match(theme[key], /^#[0-9a-f]{6}$/i, "every preset must define the complete semantic palette");
    }
  }
});

test("component appearance resolves instance overrides before profile defaults", () => {
  const profile = createDefaultDesignProfile();
  profile.componentOptions.checkbox = { variant: "soft", size: "small" };
  assert.deepEqual(resolveSheetUIComponentAppearance(profile, "checkbox"), { variant: "soft", size: "small" });
  assert.deepEqual(resolveSheetUIComponentAppearance(profile, "checkbox", { variant: "outlined", size: "large" }), { variant: "outlined", size: "large" });
  assert.deepEqual(resolveSheetUIComponentAppearance(profile, "checkbox", { variant: "inherit", size: "invalid" }), { variant: "soft", size: "small" });
  assert.deepEqual(resolveSheetUIComponentAppearance(profile, "unknown"), { variant: "standard", size: "medium" });
});

test("legacy theme profiles reset to the NEXUS base during schema migration", () => {
  const legacy = normalizeDesignProfile({
    schemaVersion: 3,
    preset: "medieval",
    palette: { panel: "#ffffff", accent: "#ff00ff" },
    typography: { family: "Georgia" },
    customCss: { panels: ":scope { box-shadow: 0 0 20px #fff; }" }
  });
  assert.equal(legacy.preset, DEFAULT_DESIGN_THEME);
  assert.equal(legacy.palette.panel, THEME_TOKENS[DEFAULT_DESIGN_THEME].panel);
  assert.equal(legacy.palette.accent, THEME_TOKENS[DEFAULT_DESIGN_THEME].accent);
  assert.equal(legacy.typography.family, "Inter");
  assert.equal(legacy.customCss.panels, "");
});

test("theme typography uses its preset font unless a layout explicitly overrides it", () => {
  const values = new Map();
  const element = {
    style: { setProperty(key, value) { values.set(key, value); } },
    dataset: {}
  };
  applyThemeTokens(element, { theme: "style-medieval" });
  assert.equal(values.get("--nexus-font-family"), "serif, sans-serif");
  assert.equal(values.get("--nexus-font-ui"), "serif, sans-serif");
  assert.equal(values.get("--nexus-font-data"), "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace");

  applyThemeTokens(element, { theme: "style-cyberpunk" });
  assert.equal(values.get("--nexus-font-family"), '"Inter", sans-serif');

  applyThemeTokens(element, { theme: "color-blue" });
  assert.equal(values.get("--nexus-font-family"), '"Inter", sans-serif');

  applyThemeTokens(element, { theme: "style-medieval", fontFamily: "Inter" });
  assert.equal(values.get("--nexus-font-family"), '"Inter", sans-serif');

  applyThemeTokens(element, { theme: "style-medieval", fontFamily: "Inter; color: red" });
  assert.equal(values.get("--nexus-font-family"), "serif, sans-serif");
});



test("theme renderer applies custom palette, density, spacing and accessibility tokens", () => {
  const values = new Map();
  const element = { style: { setProperty(key, value) { values.set(key, value); } }, dataset: {} };
  applyThemeTokens(element, {
    theme: "nexus-dark",
    palette: { panel: "#101010", surface: "#bbbbbb", text: "#fefefe", border: "#aaaaaa", accent: "#334455" },
    density: "compact",
    spacing: 1.25,
    radius: "sharp",
    controlHeight: 40,
    lineHeight: 1.6,
    contrast: "high",
    reducedMotion: true
  });
  assert.equal(values.get("--nexus-panel-bg"), "#101010");
  assert.equal(values.get("--nexus-component-buttons-background"), THEME_TOKENS["nexus-dark"].button);
  assert.equal(values.get("--nexus-component-buttons-border-style"), "solid");
  assert.equal(values.get("--nexus-component-buttons-border-width"), "1px");
  assert.equal(values.get("--nexus-panel-text"), "#fefefe");
  assert.equal(values.get("--nexus-panel-border"), "#aaaaaa");
  assert.equal(values.get("--nexus-density-scale"), "0.88");
  assert.equal(values.get("--nexus-radius-small"), "0px");
  assert.equal(values.get("--nexus-control-height"), "40px");
  assert.equal(values.get("--nexus-line-height"), "1.6");
  assert.equal(values.get("--nexus-contrast-border-width"), "2px");
  assert.equal(values.get("--nexus-motion-duration"), "0ms");
  assert.equal(values.get("--nexus-button-secondary-bg"), "#bbbbbb", "Secondary buttons use the active semantic surface.");
  assert.equal(values.get("--nexus-button-secondary-border"), "#aaaaaa", "Secondary buttons use the active semantic border.");
  assert.equal(values.get("--nexus-button-secondary-text"), "#fefefe", "Secondary buttons use the active semantic text.");

  applyThemeTokens(element, {
    theme: "style-medieval",
    palette: { panel: "url(javascript:alert(1))", text: "red", accent: "#abc" },
    canvasColor: "url(https://example.invalid/track)"
  });
  assert.equal(values.get("--nexus-panel-bg"), THEME_TOKENS["style-medieval"].panel);
  assert.equal(values.get("--nexus-panel-text"), THEME_TOKENS["style-medieval"].text);
  assert.equal(values.get("--nexus-panel-accent"), "#aabbcc");
  assert.equal(values.get("--nexus-canvas-color"), THEME_TOKENS["style-medieval"].canvas);
});


test("Design Studio uses ApplicationV2, exposes allowed scopes and blocks unauthorized users", async () => {
  class FakeApplicationV2 {
    static DEFAULT_OPTIONS = {};
    async _prepareContext() { return { baseContext: true }; }
    _canRender() { return true; }
    async _onRender() {}
    async _onClose() {}
  }
  const design = {
    getProfile: () => createDefaultDesignProfile("color-indigo"),
    canEditScope: scope => scope === "user",
    saveProfile: async profile => profile,
    preview() {},
    clearPreview() {}
  };
  const Application = createDesignStudioApplicationClass({
    ApplicationV2: FakeApplicationV2,
    HandlebarsApplicationMixin: Base => class extends Base {},
    design
  });
  const app = new Application();
  const context = await app._prepareContext();
  assert.equal(context.baseContext, true);
  assert.equal(context.profile.preset, "color-indigo");
  assert.equal(context.targetOptions.length, 1);
  assert.equal(context.targetOptions[0].value, "user");
  assert.equal(context.systemComponentGroups.length, 8);
  assert.equal(context.selectedSystemComponent.id, "button");
  assert.equal(context.selectedSystemComponentProperties.length, 5);
  assert.ok(context.selectedSystemComponentProperties.every(property => property.role === undefined || property.key === undefined || ["variant", "disabled", "loading", "startIcon", "endIcon"].includes(property.key)));
  assert.equal(context.selectedSystemComponentOptions.variant, "contained");
  assert.ok(context.presetChoices.some(choice => choice.value === "style-cyberpunk"));
  assert.equal(app._canRender({}), true);

  const denied = createDesignStudioApplicationClass({
    ApplicationV2: FakeApplicationV2,
    HandlebarsApplicationMixin: Base => class extends Base {},
    design: { ...design, canEditScope: () => false }
  });
  assert.equal(new denied()._canRender({}), false);
});

test("design profiles normalize values, reject unsafe CSS payloads and preserve schema", () => {
  const profile = normalizeDesignProfile({
    preset: "style-medieval",
    name: "  Minha campanha  ",
    palette: { panel: "url(javascript:alert(1))", text: "#fff", accent: "#12abef" },
    typography: { family: "url(https://example.invalid/font)", baseSize: 99, secondarySize: null, lineHeight: 0.2 },
    layout: { density: "extreme", radius: "sharp", spacing: null, controlHeight: 100 },
    accessibility: { contrast: "high", reducedMotion: true }
  });
  assert.equal(profile.preset, "style-medieval");
  assert.equal(profile.name, "Minha campanha");
  assert.equal(profile.palette.panel, THEME_TOKENS["style-medieval"].panel);
  assert.equal(profile.palette.text, "#ffffff");
  assert.equal(profile.typography.family, "serif");
  assert.equal(profile.typography.baseSize, 18);
  assert.equal(profile.typography.secondarySize, 11);
  assert.equal(profile.typography.lineHeight, 1.2);
  assert.equal(profile.layout.density, "comfortable");
  assert.equal(profile.layout.radius, "sharp");
  assert.equal(profile.layout.spacing, 1);
  assert.equal(profile.layout.controlHeight, 44);
  assert.equal(profile.accessibility.contrast, "high");
  assert.equal(profile.accessibility.reducedMotion, true);
  assert.equal(profile.components.buttons.background, THEME_TOKENS["style-medieval"].button);
  assert.equal(profile.components.buttons.borderStyle, "solid");
  const customized = normalizeDesignProfile({ preset: "style-medieval", components: { buttons: { background: "#abc", borderStyle: "invalid", borderWidth: 99, radius: -5 } } });
  assert.equal(customized.components.buttons.background, "#aabbcc");
  assert.equal(customized.components.buttons.borderStyle, "solid");
  assert.equal(customized.components.buttons.borderWidth, 4);
  assert.equal(customized.components.buttons.radius, 0);
});

test("design profile diagnostics calculate text contrast and imports use a versioned safe envelope", () => {
  const dark = createDefaultDesignProfile("nexus-dark");
  const report = getDesignProfileDiagnostics(dark);
  assert.equal(report.checks.length, 4);
  assert.ok(report.checks.every(check => Number.isFinite(check.ratio)));
  const serialized = exportDesignProfile(dark);
  assert.deepEqual(importDesignProfile(serialized), normalizeDesignProfile(dark));
  assert.throws(() => importDesignProfile('{"format":"OTHER","profile":{}}'), /incompatível/);
  assert.throws(() => importDesignProfile(JSON.stringify({ format: "NEXUS-DESIGN/1", profile: { schemaVersion: 99 } })), /versão mais recente/);
  assert.throws(() => importDesignProfile("x".repeat(64 * 1024 + 1)), /64 KB/);
  assert.throws(() => importDesignProfile("{invalid"), /JSON válido/);
});

test("profile-to-layout maps custom tokens to the existing theme renderer contract", () => {
  const profile = createDefaultDesignProfile("style-cyberpunk");
  profile.typography.family = "monospace";
  profile.palette.panel = "#112233";
  profile.typography.baseSize = 15;
  profile.layout.density = "spacious";
  profile.layout.controlHeight = 40;
  profile.accessibility.reducedMotion = true;
  const layout = profileToThemeLayout(profile);
  assert.equal(layout.theme, "style-cyberpunk");
  assert.equal(layout.palette.panel, "#112233");
  assert.equal(layout.fontFamily, "monospace");
  assert.equal(layout.fontSize, 15);
  assert.equal(layout.density, "spacious");
  assert.equal(layout.controlHeight, 40);
  assert.equal(layout.reducedMotion, true);
  assert.deepEqual(layout.components, profile.components);
});


test("design system restores pre-existing inline CSS tokens when uninstalled", () => {
  const values = new Map([["--nexus-panel-bg", "#abcdef"]]);
  const root = {
    style: {
      setProperty(key, value) { values.set(key, value); },
      getPropertyValue(key) { return values.get(key) ?? ""; },
      getPropertyPriority() { return ""; },
      removeProperty(key) { values.delete(key); }
    },
    dataset: { theme: "external-theme" },
    classList: { values: new Set(), add(value) { this.values.add(value); }, remove(value) { this.values.delete(value); } }
  };
  let ready;
  const hooks = { once(name, callback) { if (name === "ready") ready = callback; }, on() { return "hook"; }, off() {} };
  const gameRef = {
    user: { isGM: true },
    settings: {
      settings: new Map(),
      register(namespace, key, config) { this.settings.set(namespace + "." + key, config); },
      get(namespace, key) { return this.settings.get(namespace + "." + key)?.default; }
    }
  };
  const design = installNexusDesignSystem({
    gameRef,
    documentRef: { documentElement: root },
    hooks,
    themeTokens: THEME_TOKENS,
    applyThemeTokens
  });
  ready();
  assert.notEqual(values.get("--nexus-panel-bg"), "#abcdef");
  assert.notEqual(root.dataset.theme, "external-theme");
  design.uninstall();
  assert.equal(values.get("--nexus-panel-bg"), "#abcdef");
  assert.equal(values.has("--nexus-font-family"), false);
  assert.equal(root.dataset.theme, "external-theme");
});

test("Design System normalizes unknown theme IDs and malformed settings safely", () => {
  assert.deepEqual(normalizeDesignWorldSettings({ theme: "not-a-theme", allowPlayerOverrides: "false" }), {
    schemaVersion: 1,
    theme: DEFAULT_DESIGN_THEME,
    allowPlayerOverrides: true
  });
  assert.deepEqual(normalizeDesignUserSettings({ mode: "invalid", theme: "invalid" }), {
    mode: "world",
    theme: DEFAULT_DESIGN_THEME
  });
});

test("campaign, system and personal theme precedence is explicit", () => {
  assert.deepEqual(resolveDesignTheme(
    { theme: "style-medieval", allowPlayerOverrides: true },
    { mode: "world", theme: "color-yellow" }
  ), { theme: "style-medieval", source: "world", mode: "world", allowPlayerOverrides: true });
  assert.deepEqual(resolveDesignTheme(
    { theme: "style-medieval", allowPlayerOverrides: true },
    { mode: "system", theme: "color-yellow" }
  ), { theme: "nexus-dark", source: "system", mode: "system", allowPlayerOverrides: true });
  assert.deepEqual(resolveDesignTheme(
    { theme: "style-medieval", allowPlayerOverrides: true },
    { mode: "personal", theme: "color-yellow" }
  ), { theme: "color-yellow", source: "user", mode: "personal", allowPlayerOverrides: true });
});

test("campaign can enforce its theme without deleting personal preferences", () => {
  assert.deepEqual(resolveDesignTheme(
    { theme: "style-medieval", allowPlayerOverrides: false },
    { mode: "personal", theme: "color-yellow" }
  ), { theme: "style-medieval", source: "world", mode: "world", allowPlayerOverrides: false });
});

test("installer registers authoritative world settings and per-user preferences", async () => {
  const records = new Map();
  const menus = new Map();
  const values = new Map();
  const handlers = new Map();
  let ready;
  const gameRef = {
    user: { isGM: true },
    settings: {
      settings: records,
      menus,
      registerMenu(namespace, key, config) { menus.set(`${namespace}.${key}`, config); },
      register(namespace, key, config) {
        const id = `${namespace}.${key}`;
        records.set(id, config);
        values.set(id, config.default);
      },
      get(namespace, key) { return values.get(`${namespace}.${key}`); },
      async set(namespace, key, value) {
        values.set(`${namespace}.${key}`, value);
        records.get(`${namespace}.${key}`)?.onChange?.(value);
        return value;
      }
    }
  };
  const root = {
    style: { setProperty() {} },
    dataset: {},
    classList: { values: new Set(), add(value) { this.values.add(value); }, remove(value) { this.values.delete(value); } }
  };
  const hooks = {
    once(name, callback) { if (name === "ready") ready = callback; },
    on(name, callback) { handlers.set(name, callback); return name; },
    off(name) { handlers.delete(name); }
  };
  const applied = [];
  const design = installNexusDesignSystem({
    gameRef,
    documentRef: { documentElement: root },
    hooks,
    themeTokens: THEME_TOKENS,
    applyThemeTokens(element, layout) { applied.push(layout.theme); element.dataset.theme = layout.theme; }
  });

  assert.equal(records.get("nexus.designWorldTheme").scope, "world");
  assert.equal(records.get("nexus.designWorldTheme").config, false);
  assert.equal(records.get("nexus.designAllowPlayerOverrides").scope, "world");
  assert.equal(records.get("nexus.designAllowPlayerOverrides").config, false, "world appearance policy is edited in Design Studio");
  assert.equal(records.get("nexus.designUserMode").scope, "user");
  assert.equal(records.get("nexus.designUserMode").config, false, "personal appearance preference is edited in Design Studio");
  assert.equal(records.get("nexus.designUserTheme").scope, "user");
  assert.equal(records.get("nexus.designUserTheme").config, false);
  assert.equal(records.get("nexus.designWorldProfile").scope, "world");
  assert.equal(records.get("nexus.designUserProfile").scope, "user");
  assert.equal(design.canEditScope("world"), true);
  assert.equal(design.registerStudio(class DesignStudio {}), true);
  assert.equal(menus.get("nexus.designStudio").restricted, false);

  ready();
  assert.equal(root.dataset.nexusTheme, "nexus-dark");
  assert.equal(root.dataset.nexusThemeSource, "world");
  assert.ok(root.classList.values.has("nexus-design-system"));

  const campaignProfile = createDefaultDesignProfile("style-medieval");
  campaignProfile.name = "Campanha de Teste";
  campaignProfile.palette.panel = "#302010";
  await design.saveProfile(campaignProfile, "world");
  assert.equal(design.getProfile("world").name, "Campanha de Teste");
  assert.equal(design.getEffectiveTheme().theme, "style-medieval");
  assert.equal(root.dataset.nexusTheme, "style-medieval");

  const previewProfile = createDefaultDesignProfile("color-yellow");
  design.preview(previewProfile);
  assert.equal(root.dataset.nexusTheme, "color-yellow");
  assert.equal(root.dataset.nexusThemeSource, "preview");
  design.clearPreview();
  assert.equal(root.dataset.nexusTheme, "style-medieval");

  values.set("nexus.designWorldTheme", "style-medieval");
  records.get("nexus.designWorldTheme").onChange("style-medieval");
  assert.equal(root.dataset.nexusTheme, "style-medieval");

  values.set("nexus.designUserMode", "personal");
  values.set("nexus.designUserTheme", "color-yellow");
  design.apply();
  assert.equal(root.dataset.nexusTheme, "color-yellow");
  assert.equal(root.dataset.nexusThemeSource, "user");

  values.set("nexus.designAllowPlayerOverrides", false);
  assert.equal(design.canEditScope("user"), false);
  await assert.rejects(() => design.saveProfile(createDefaultDesignProfile("color-yellow"), "user"), /não permite/);
  design.apply();
  assert.equal(root.dataset.nexusTheme, "style-medieval");
  assert.equal(root.dataset.nexusThemeSource, "world");

  class ActorDirectory {}
  const directoryElement = { classList: { values: new Set(), add(value) { this.values.add(value); } } };
  handlers.get("renderApplicationV2")?.(new ActorDirectory(), directoryElement);
  assert.ok(directoryElement.classList.values.has("nexus-themed-application"));
  assert.ok(directoryElement.classList.values.has("nexus-themed-directory"));

  class ThirdPartyWindow {}
  const thirdPartyElement = { classList: { values: new Set(), add(value) { this.values.add(value); } } };
  handlers.get("renderApplicationV2")?.(new ThirdPartyWindow(), thirdPartyElement);
  assert.equal(thirdPartyElement.classList.values.size, 0);
  assert.ok(handlers.has("updateSetting"), "A sincronização de configurações do mundo deve reaplicar o tema.");
  design.uninstall();
  assert.equal(root.classList.values.has("nexus-design-system"), false);
});


test("NEXUS themes apply consistently to integrated Foundry and NEXUS applications", () => {
  const handlers = new Map();
  const gameRef = { user: { isGM: false }, settings: {
    settings: new Map(),
    register(namespace, key, config) { this.settings.set(`${namespace}.${key}`, config); },
    get(namespace, key) { return this.settings.get(`${namespace}.${key}`)?.default; }
  } };
  const root = { style: { setProperty() {}, getPropertyValue() { return ""; }, getPropertyPriority() { return ""; }, removeProperty() {} }, dataset: {}, classList: { add() {}, remove() {} } };
  const hooks = { once() {}, on(name, callback) { handlers.set(name, callback); return name; }, off() {} };
  const design = installNexusDesignSystem({ gameRef, documentRef: { documentElement: root }, hooks, themeTokens: THEME_TOKENS, applyThemeTokens });
  design.preview(createDefaultDesignProfile("nexus-dark"));
  const render = handlers.get("renderApplicationV2");
  const nativeClasses = new Set();
  render({ constructor: { name: "ActorDirectory" } }, { classList: { add: value => nativeClasses.add(value) } });
  assert.ok(nativeClasses.has("nexus-themed-application"), "Integrated Foundry directories inherit the active NEXUS theme.");
  const nexusClasses = new Set();
  const systemButton = { dataset: {}, closest: () => null };
  const sheetButton = { dataset: {}, closest: selector => selector.includes(".nexus-sheet") ? {} : null };
  render({ constructor: { name: "NexusDesignStudio" } }, {
    classList: { add: value => nexusClasses.add(value) },
    querySelectorAll: () => [systemButton, sheetButton]
  });
  assert.ok(nexusClasses.has("nexus-themed-application"), "NEXUS applications keep their own design surface.");
  assert.equal(systemButton.dataset.nexusSystemUi, "button", "Unbound application buttons enter the system UI domain.");
  assert.equal(sheetButton.dataset.nexusSystemUi, undefined, "Actor-sheet controls remain outside system UI customization.");
  design.uninstall();
});

test("Design System themes native Foundry UI configuration without touching third-party applications", () => {
  const handlers = new Map();
  const gameRef = {
    user: { isGM: false },
    settings: {
      settings: new Map(),
      register(namespace, key, config) { this.settings.set(`${namespace}.${key}`, config); },
      get(namespace, key) { return this.settings.get(`${namespace}.${key}`)?.default; }
    }
  };
  const root = {
    style: { setProperty() {}, getPropertyValue() { return ""; }, getPropertyPriority() { return ""; }, removeProperty() {} },
    dataset: {},
    classList: { add() {}, remove() {} }
  };
  const hooks = {
    once() {},
    on(name, callback) { handlers.set(name, callback); return name; },
    off(name) { handlers.delete(name); }
  };
  installNexusDesignSystem({
    gameRef,
    documentRef: { documentElement: root },
    hooks,
    themeTokens: THEME_TOKENS,
    applyThemeTokens() {}
  });

  const render = handlers.get("renderApplicationV2");
  assert.equal(typeof render, "function");
  for (const name of ["UIConfig", "SettingsConfig"]) {
    const classes = new Set();
    const element = { classList: { add: value => classes.add(value), contains: value => classes.has(value) } };
    render({ constructor: { name } }, element);
    assert.ok(classes.has("nexus-themed-application"), `${name} should inherit the active NEXUS profile.`);
    assert.ok(classes.has("nexus-themed-configuration"), `${name} should be identified as a native configuration surface.`);
  }

  const thirdPartyClasses = new Set();
  const thirdPartyElement = {
    classList: {
      add: value => thirdPartyClasses.add(value),
      contains: value => thirdPartyClasses.has(value)
    }
  };
  render({ constructor: { name: "ThirdPartyConfiguration" } }, thirdPartyElement);
  assert.equal(thirdPartyClasses.size, 0, "Unregistered third-party applications must remain untouched.");
});


test("system UI profile settings are isolated from legacy sheet component settings", () => {
  const legacyCss = `:scope {
  color: #ffffff;
}`;
  const legacy = normalizeDesignProfile({
    schemaVersion: 5,
    componentStyles: { checkbox: legacyCss },
    componentOptions: { checkbox: { variant: "soft", size: "small" } }
  });
  assert.equal(legacy.componentStyles.checkbox, legacyCss);
  assert.deepEqual(legacy.componentOptions.checkbox, { variant: "soft", size: "small" });
  assert.equal(legacy.systemComponentStyles.button, "");
  for (const [key, schema] of Object.entries(SYSTEM_UI_COMPONENTS.button.props)) {
    assert.equal(legacy.systemComponentOptions.button[key], schema.default);
  }

  const profile = normalizeDesignProfile({
    schemaVersion: 6,
    componentStyles: { checkbox: legacyCss },
    componentOptions: { checkbox: { variant: "soft", size: "small" } },
    systemComponentStyles: { button: ":scope { border-radius: 12px; }" },
    systemComponentOptions: { button: { color: "custom", customColor: "#abc", variant: "outlined", size: "large", borderRadius: 48, minWidth: 140, minHeight: 42 } }
  });
  assert.equal(profile.componentStyles.checkbox, legacyCss);
  assert.deepEqual(profile.componentOptions.checkbox, { variant: "soft", size: "small" });
  assert.equal(profile.systemComponentStyles.button, ":scope {\n  border-radius: 12px;\n}");
  assert.equal(profile.systemComponentOptions.button.color, "custom");
  assert.equal(profile.systemComponentOptions.button.customColor, "#aabbcc");
  assert.equal(profile.systemComponentOptions.button.variant, "outlined");
  assert.equal(profile.systemComponentOptions.button.size, "large");
  assert.equal(profile.systemComponentOptions.button.borderRadius, 32);
  assert.equal(profile.systemComponentOptions.button.minWidth, 140);
  assert.equal(profile.systemComponentOptions.button.minHeight, 42);

  const roundTrip = importDesignProfile(exportDesignProfile(profile));
  assert.deepEqual(roundTrip, profile);
});

test("system UI component CSS is scoped to declared slots and supported states", () => {
  const valid = validateSystemUIComponentCss("button", ":scope { border-radius: 12px; }\n:slot(label):state(hover) { color: #ffffff; }");
  assert.equal(valid.valid, true);
  assert.match(valid.css, /border-radius: 12px/);
  assert.equal(validateSystemUIComponentCss("button", ".outside { color: red; }").valid, false);
  assert.equal(validateSystemUIComponentCss("button", ":slot(unknown) { color: red; }").valid, false);
  assert.equal(validateSystemUIComponentCss("button", ":scope { background: url(https://example.invalid/x); }").valid, false);
  assert.equal(validateSystemUIComponentCss("button", ":scope { color: red !important; }").valid, false);
  assert.equal(validateSystemUIComponentCss("button", ":scope:variant(ghost) { color: red; }").valid, false);

  const compiled = buildSystemUIComponentCss({ button: valid.css });
  assert.match(compiled, /data-nexus-system-ui="button"/);
  assert.match(compiled, /data-nexus-ui-slot="label"/);
  assert.doesNotMatch(compiled, /html\s*\{/);
});

test("applying a new preset preserves both sheet and system component customizations", () => {
  const profile = createDefaultDesignProfile("nexus-dark");
  profile.componentStyles.checkbox = `:scope {\n  color: #ffffff;\n}`;
  profile.componentOptions.checkbox = { variant: "soft", size: "small" };
  profile.systemComponentStyles.button = `:scope {\n  border-radius: 10px;\n}`;
  profile.systemComponentOptions.button.variant = "outlined";
  const next = normalizeDesignProfile(applyDesignPreset(profile, "color-blue"));
  assert.equal(next.componentStyles.checkbox, profile.componentStyles.checkbox);
  assert.deepEqual(next.componentOptions.checkbox, profile.componentOptions.checkbox);
  assert.equal(next.systemComponentStyles.button, profile.systemComponentStyles.button);
  assert.equal(next.systemComponentOptions.button.variant, "outlined");
});


test("system button properties affect the live preview without disabling Foundry controls", () => {
  const values = new Map();
  const root = {
    style: { setProperty(key, value) { values.set(key, value); }, getPropertyValue() { return ""; }, getPropertyPriority() { return ""; }, removeProperty() {} },
    dataset: {},
    classList: { add() {}, remove() {} }
  };
  const makeNode = ({ staticExample = false, preview = false } = {}) => ({
    dataset: { nexusSystemUi: "button", ...(staticExample ? { nexusSystemUiStatic: "true" } : {}), ...(preview ? { nexusSystemUiPreview: "true" } : {}), variant: "contained", size: "medium" },
    style: { borderRadius: "", minWidth: "", minHeight: "", width: "", customProperties: new Map(), setProperty(key, value) { this.customProperties.set(key, value); }, removeProperty(key) { this.customProperties.delete(key); } },
    disabled: false,
    attributes: {},
    querySelectorAll() { return []; },
    setAttribute(key, value) { this.attributes[key] = value; },
    removeAttribute(key) { delete this.attributes[key]; }
  });
  const realButton = makeNode();
  const livePreview = makeNode({ preview: true });
  const staticExample = makeNode({ staticExample: true });
  const nodes = [realButton, livePreview, staticExample];
  const documentRef = {
    documentElement: root,
    querySelectorAll(selector) { return selector === "[data-nexus-system-ui]" ? nodes : []; },
    getElementById() { return null; }
  };
  const hooks = { once(name, callback) { if (name === "ready") this.ready = callback; }, on() { return "hook"; }, off() {} };
  const gameRef = {
    user: { isGM: true },
    settings: {
      settings: new Map(),
      register(namespace, key, config) { this.settings.set(namespace + "." + key, config); },
      get(namespace, key) { return this.settings.get(namespace + "." + key)?.default; }
    }
  };
  const design = installNexusDesignSystem({ gameRef, documentRef, hooks, themeTokens: THEME_TOKENS, applyThemeTokens });
  hooks.ready();
  const profile = createDefaultDesignProfile();
  Object.assign(profile.systemComponentOptions.button, {
    variant: "outlined", size: "large", color: "custom", customColor: "#123456", borderRadius: 12,
    minWidth: 140, minHeight: 42, fullWidth: true, disabled: true
  });
  design.preview(profile);
  assert.equal(realButton.disabled, false, "A global appearance profile must not disable real Foundry actions.");
  assert.equal(realButton.dataset.variant, "outlined");
  assert.equal(realButton.dataset.color, "custom");
  assert.equal(realButton.style.customProperties.get("--nexus-system-button-accent"), "#123456");
  assert.equal(realButton.style.borderRadius, "12px");
  assert.equal(realButton.style.minWidth, "140px");
  assert.equal(realButton.style.minHeight, "42px");
  assert.equal(realButton.style.width, "100%");
  assert.equal(livePreview.disabled, true);
  assert.equal(livePreview.dataset.state, "disabled");
  assert.equal(staticExample.dataset.variant, "contained", "Documented comparison examples retain their own variants.");
  assert.equal(staticExample.dataset.size, "medium");

  profile.systemComponentOptions.button.disabled = false;
  profile.systemComponentOptions.button.loading = true;
  design.preview(profile);
  assert.equal(livePreview.disabled, true);
  assert.equal(livePreview.dataset.state, "loading");
  assert.equal(livePreview.attributes["aria-busy"], "true");
  design.uninstall();
});


test("icon button and button group options update only their live previews", () => {
  const root = {
    style: { setProperty() {}, removeProperty() {}, getPropertyValue() { return ""; }, getPropertyPriority() { return ""; } },
    dataset: {}, classList: { add() {}, remove() {} }
  };
  const makeStyle = () => ({
    borderRadius: "", width: "", height: "", minWidth: "", minHeight: "", gap: "",
    customProperties: new Map(),
    setProperty(key, value) { this.customProperties.set(key, value); },
    removeProperty(key) { this.customProperties.delete(key); }
  });
  const iconSlot = { textContent: "＋", dataset: {} };
  const iconButton = {
    dataset: { nexusSystemUi: "icon-button", nexusSystemUiPreview: "true", variant: "standard", size: "medium" },
    style: makeStyle(), disabled: false, attributes: {}, title: "",
    matches(selector) { return selector.includes("button"); },
    querySelector() { return iconSlot; },
    querySelectorAll(selector) { return selector === "[data-nexus-ui-slot]" ? [iconSlot] : []; },
    setAttribute(key, value) { this.attributes[key] = value; },
    removeAttribute(key) { delete this.attributes[key]; }
  };
  const groupButtons = [{ disabled: false, dataset: { nexusUiSlot: "item" } }, { disabled: false, dataset: { nexusUiSlot: "item" } }];
  const group = {
    dataset: { nexusSystemUi: "button-group", nexusSystemUiPreview: "true" },
    style: makeStyle(),
    matches() { return false; },
    querySelectorAll(selector) {
      if (selector === "input,select,textarea,button") return groupButtons;
      if (selector === "[data-nexus-ui-slot]") return groupButtons;
      return [];
    },
    querySelector() { return null; }
  };
  const nodes = [iconButton, group];
  const documentRef = {
    documentElement: root,
    querySelectorAll(selector) { return selector === "[data-nexus-system-ui]" ? nodes : []; },
    getElementById() { return null; }
  };
  const hooks = { once(name, callback) { if (name === "ready") this.ready = callback; }, on() { return "hook"; }, off() {} };
  const gameRef = {
    user: { isGM: true },
    settings: {
      settings: new Map(),
      register(namespace, key, config) { this.settings.set(namespace + "." + key, config); },
      get(namespace, key) { return this.settings.get(namespace + "." + key)?.default; }
    }
  };
  const design = installNexusDesignSystem({ gameRef, documentRef, hooks, themeTokens: THEME_TOKENS, applyThemeTokens });
  hooks.ready();
  const profile = createDefaultDesignProfile();
  Object.assign(profile.systemComponentOptions["icon-button"], {
    icon: "✎", ariaLabel: "Editar registro", tooltip: "Editar", color: "custom",
    customColor: "#123456", minWidth: 44, minHeight: 44, disabled: true
  });
  Object.assign(profile.systemComponentOptions["button-group"], {
    orientation: "vertical", attached: false, spacing: 12, borderRadius: 6, disabled: true
  });
  design.preview(profile);
  assert.equal(iconSlot.textContent, "✎");
  assert.equal(iconButton.attributes["aria-label"], "Editar registro");
  profile.systemComponentOptions["icon-button"].ariaLabel = "";
  design.preview(profile);
  assert.equal(iconButton.attributes["aria-label"], "Ação", "Icon actions always retain a non-empty accessible name.");
  assert.equal(iconButton.title, "Editar");
  assert.equal(iconButton.disabled, true);
  assert.equal(iconButton.style.width, "44px");
  assert.equal(iconButton.style.height, "44px");
  assert.equal(iconButton.style.customProperties.get("--nexus-system-button-accent"), "#123456");
  assert.equal(group.dataset.orientation, "vertical");
  assert.equal(group.dataset.attached, "false");
  assert.equal(group.style.gap, "12px");
  assert.equal(group.style.customProperties.get("--nexus-system-ui-radius"), "6px");
  assert.deepEqual(groupButtons.map(button => button.disabled), [true, true]);
  design.uninstall();
});


test("panel and card surface options update their live preview structure", () => {
  const root = {
    style: { setProperty() {}, removeProperty() {}, getPropertyValue() { return ""; }, getPropertyPriority() { return ""; } },
    dataset: {}, classList: { add() {}, remove() {} }
  };
  const makeSurface = (type, slotNames) => {
    const slots = Object.fromEntries(slotNames.map(name => [name, { hidden: false, dataset: {} }]));
    return {
      dataset: { nexusSystemUi: type, nexusSystemUiPreview: "true" },
      style: { width: "", customProperties: new Map(), setProperty(key, value) { this.customProperties.set(key, value); } },
      matches() { return false; },
      querySelector(selector) {
        const name = selector.match(/data-nexus-ui-slot="([^"]+)"/)?.[1];
        return name ? slots[name] ?? null : null;
      },
      querySelectorAll(selector) {
        if (selector === "[data-nexus-ui-slot]") return Object.values(slots);
        return [];
      },
      slots
    };
  };
  const panel = makeSurface("panel", ["header", "footer", "title", "content"]);
  const card = makeSurface("card", ["media", "header", "content", "actions"]);
  const nodes = [panel, card];
  const documentRef = {
    documentElement: root,
    querySelectorAll(selector) { return selector === "[data-nexus-system-ui]" ? nodes : []; },
    getElementById() { return null; }
  };
  const hooks = { once(name, callback) { if (name === "ready") this.ready = callback; }, on() { return "hook"; }, off() {} };
  const gameRef = {
    user: { isGM: true },
    settings: {
      settings: new Map(),
      register(namespace, key, config) { this.settings.set(namespace + "." + key, config); },
      get(namespace, key) { return this.settings.get(namespace + "." + key)?.default; }
    }
  };
  const design = installNexusDesignSystem({ gameRef, documentRef, hooks, themeTokens: THEME_TOKENS, applyThemeTokens });
  hooks.ready();
  const profile = createDefaultDesignProfile();
  Object.assign(profile.systemComponentOptions.panel, {
    variant: "flat", padding: 24, borderRadius: 14, elevation: "high",
    showHeader: false, showFooter: true, fullWidth: true
  });
  Object.assign(profile.systemComponentOptions.card, {
    variant: "filled", clickable: true, elevation: "medium", padding: 20,
    borderRadius: 10, showMedia: true, showActions: false
  });
  design.preview(profile);
  assert.equal(panel.dataset.variant, "flat");
  assert.equal(panel.dataset.elevation, "high");
  assert.equal(panel.style.customProperties.get("--nexus-surface-padding"), "24px");
  assert.equal(panel.style.customProperties.get("--nexus-system-ui-radius"), "14px");
  assert.equal(panel.style.width, "100%");
  assert.equal(panel.slots.header.hidden, true);
  assert.equal(panel.slots.footer.hidden, false);
  assert.equal(card.dataset.variant, "filled");
  assert.equal(card.dataset.clickable, "true");
  assert.equal(card.dataset.elevation, "medium");
  assert.equal(card.style.customProperties.get("--nexus-surface-padding"), "20px");
  assert.equal(card.style.customProperties.get("--nexus-system-ui-radius"), "10px");
  assert.equal(card.slots.media.hidden, false);
  assert.equal(card.slots.actions.hidden, true);
  design.uninstall();
});


test("menu and tabs navigation properties update the live preview", () => {
  const root = {
    style: { setProperty() {}, removeProperty() {}, getPropertyValue() { return ""; }, getPropertyPriority() { return ""; } },
    dataset: {}, classList: { add() {}, remove() {} }
  };
  const makeStyle = () => ({ customProperties: new Map(), minWidth: "", setProperty(key, value) { this.customProperties.set(key, value); } });
  const icons = [{ hidden: false, dataset: {} }, { hidden: false, dataset: {} }];
  const separators = [{ hidden: true, dataset: {} }];
  const menuSlots = [...icons, ...separators];
  const menu = {
    dataset: { nexusSystemUi: "menu", nexusSystemUiPreview: "true" }, style: makeStyle(),
    matches() { return false; },
    querySelector() { return null; },
    querySelectorAll(selector) {
      if (selector === '[data-nexus-ui-slot="leading"]') return icons;
      if (selector === '[data-nexus-ui-slot="separator"]') return separators;
      if (selector === "[data-nexus-ui-slot]") return menuSlots;
      return [];
    }
  };
  const tabNodes = Array.from({ length: 4 }, (_, index) => ({
    dataset: { tabIndex: String(index) }, attributes: {}, datasetState: {},
    setAttribute(key, value) { this.attributes[key] = value; }
  }));
  const tabs = {
    dataset: { nexusSystemUi: "tabs", nexusSystemUiPreview: "true", selectedIndex: "0" },
    style: makeStyle(), attributes: {},
    matches() { return false; },
    querySelector() { return null; },
    querySelectorAll(selector) { return selector === '[role="tab"]' ? tabNodes : []; },
    setAttribute(key, value) { this.attributes[key] = value; }
  };
  const nodes = [menu, tabs];
  const documentRef = {
    documentElement: root,
    querySelectorAll(selector) { return selector === "[data-nexus-system-ui]" ? nodes : []; },
    getElementById() { return null; }
  };
  const hooks = { once(name, callback) { if (name === "ready") this.ready = callback; }, on() { return "hook"; }, off() {} };
  const gameRef = {
    user: { isGM: true },
    settings: {
      settings: new Map(),
      register(namespace, key, config) { this.settings.set(namespace + "." + key, config); },
      get(namespace, key) { return this.settings.get(namespace + "." + key)?.default; }
    }
  };
  const design = installNexusDesignSystem({ gameRef, documentRef, hooks, themeTokens: THEME_TOKENS, applyThemeTokens });
  hooks.ready();
  const profile = createDefaultDesignProfile();
  Object.assign(profile.systemComponentOptions.menu, { minWidth: 260, itemHeight: 44, showIcons: false, showDividers: true });
  Object.assign(profile.systemComponentOptions.tabs, { orientation: "vertical", selectedIndex: 2, showIndicator: false, fullWidth: true });
  design.preview(profile);
  assert.equal(menu.style.customProperties.get("--nexus-menu-min-width"), "260px");
  assert.equal(menu.style.customProperties.get("--nexus-menu-item-height"), "44px");
  assert.deepEqual(icons.map(slot => slot.hidden), [true, true]);
  assert.deepEqual(separators.map(slot => slot.hidden), [false]);
  assert.equal(tabs.dataset.orientation, "vertical");
  assert.equal(tabs.dataset.selectedIndex, "2");
  assert.equal(tabs.dataset.indicator, "false");
  assert.equal(tabs.dataset.fullWidth, "true");
  assert.equal(tabs.attributes["aria-orientation"], "vertical");
  assert.deepEqual(tabNodes.map(tab => tab.attributes["aria-selected"]), ["false", "false", "true", "false"]);
  assert.deepEqual(tabNodes.map(tab => tab.attributes.tabindex), ["-1", "-1", "0", "-1"]);
  design.uninstall();
});


test("dialog popover and tooltip options update their live preview slots", () => {
  const root = {
    style: { setProperty() {}, removeProperty() {}, getPropertyValue() { return ""; }, getPropertyPriority() { return ""; } },
    dataset: {}, classList: { add() {}, remove() {} }
  };
  const makeNode = (type, slotNames) => {
    const slots = Object.fromEntries(slotNames.map(name => [name, { hidden: false, dataset: {} }]));
    return {
      dataset: { nexusSystemUi: type, nexusSystemUiPreview: "true" },
      style: { customProperties: new Map(), setProperty(key, value) { this.customProperties.set(key, value); } },
      matches() { return false; },
      querySelector(selector) {
        const name = selector.match(/data-nexus-ui-slot="([^"]+)"/)?.[1];
        return name ? slots[name] ?? null : null;
      },
      querySelectorAll(selector) { return selector === "[data-nexus-ui-slot]" ? Object.values(slots) : []; },
      slots
    };
  };
  const dialog = makeNode("dialog", ["backdrop", "close", "actions", "surface"]);
  const popover = makeNode("popover", ["arrow", "surface"]);
  const tooltip = makeNode("tooltip", ["arrow", "content"]);
  const nodes = [dialog, popover, tooltip];
  const documentRef = {
    documentElement: root,
    querySelectorAll(selector) { return selector === "[data-nexus-system-ui]" ? nodes : []; },
    getElementById() { return null; }
  };
  const hooks = { once(name, callback) { if (name === "ready") this.ready = callback; }, on() { return "hook"; }, off() {} };
  const gameRef = {
    user: { isGM: true },
    settings: {
      settings: new Map(),
      register(namespace, key, config) { this.settings.set(namespace + "." + key, config); },
      get(namespace, key) { return this.settings.get(namespace + "." + key)?.default; }
    }
  };
  const design = installNexusDesignSystem({ gameRef, documentRef, hooks, themeTokens: THEME_TOKENS, applyThemeTokens });
  hooks.ready();
  const profile = createDefaultDesignProfile();
  Object.assign(profile.systemComponentOptions.dialog, { width: "large", elevation: "low", showBackdrop: false, showCloseButton: false, showActions: true });
  Object.assign(profile.systemComponentOptions.popover, { placement: "left", borderRadius: 12, showArrow: false });
  Object.assign(profile.systemComponentOptions.tooltip, { placement: "right", delay: 800, maxWidth: 320, showArrow: false });
  design.preview(profile);
  assert.equal(dialog.dataset.width, "large");
  assert.equal(dialog.dataset.elevation, "low");
  assert.equal(dialog.slots.backdrop.hidden, true);
  assert.equal(dialog.slots.close.hidden, true);
  assert.equal(dialog.slots.actions.hidden, false);
  assert.equal(popover.dataset.placement, "left");
  assert.equal(popover.style.customProperties.get("--nexus-system-ui-radius"), "12px");
  assert.equal(popover.slots.arrow.hidden, true);
  assert.equal(tooltip.dataset.placement, "right");
  assert.equal(tooltip.dataset.delay, "800");
  assert.equal(tooltip.style.customProperties.get("--nexus-tooltip-max-width"), "320px");
  assert.equal(tooltip.slots.arrow.hidden, true);
  design.uninstall();
});


test("alert badge progress and divider properties update live preview state", () => {
  const root = {
    style: { setProperty() {}, removeProperty() {}, getPropertyValue() { return ""; }, getPropertyPriority() { return ""; } },
    dataset: {}, classList: { add() {}, remove() {} }
  };
  const makeNode = (type, names = []) => {
    const slots = Object.fromEntries(names.map(name => [name, { hidden: false, textContent: "", dataset: {} }]));
    return {
      dataset: { nexusSystemUi: type, nexusSystemUiPreview: "true" },
      style: { customProperties: new Map(), setProperty(key, value) { this.customProperties.set(key, value); }, removeProperty(key) { this.customProperties.delete(key); } },
      attributes: {},
      matches() { return false; },
      querySelector(selector) {
        const name = selector.match(/data-nexus-ui-slot="([^"]+)"/)?.[1];
        return name ? slots[name] ?? null : null;
      },
      querySelectorAll(selector) { return selector === "[data-nexus-ui-slot]" ? Object.values(slots) : []; },
      setAttribute(key, value) { this.attributes[key] = value; },
      slots
    };
  };
  const alert = makeNode("alert", ["icon", "action", "close", "message"]);
  const badge = makeNode("badge", ["content"]);
  const progress = makeNode("progress", ["track", "bar", "label"]);
  const divider = makeNode("divider");
  const nodes = [alert, badge, progress, divider];
  const documentRef = {
    documentElement: root,
    querySelectorAll(selector) { return selector === "[data-nexus-system-ui]" ? nodes : []; },
    getElementById() { return null; }
  };
  const hooks = { once(name, callback) { if (name === "ready") this.ready = callback; }, on() { return "hook"; }, off() {} };
  const gameRef = {
    user: { isGM: true },
    settings: {
      settings: new Map(),
      register(namespace, key, config) { this.settings.set(namespace + "." + key, config); },
      get(namespace, key) { return this.settings.get(namespace + "." + key)?.default; }
    }
  };
  const design = installNexusDesignSystem({ gameRef, documentRef, hooks, themeTokens: THEME_TOKENS, applyThemeTokens });
  hooks.ready();
  const profile = createDefaultDesignProfile();
  Object.assign(profile.systemComponentOptions.alert, { severity: "error", showIcon: false, showAction: true, showClose: true });
  Object.assign(profile.systemComponentOptions.badge, { label: "9+", color: "custom", customColor: "#aabbcc" });
  Object.assign(profile.systemComponentOptions.progress, { value: 82, thickness: 8, color: "custom", customColor: "#abcdef", indeterminate: false, showLabel: true });
  Object.assign(profile.systemComponentOptions.divider, { orientation: "vertical", thickness: 3, variant: "inset" });
  design.preview(profile);
  assert.equal(alert.dataset.severity, "error");
  assert.equal(alert.attributes.role, "alert");
  assert.equal(alert.slots.icon.hidden, true);
  assert.equal(alert.slots.action.hidden, false);
  assert.equal(alert.slots.close.hidden, false);
  assert.equal(badge.slots.content.textContent, "9+");
  assert.equal(badge.style.customProperties.get("--nexus-badge-accent"), "#aabbcc");
  assert.equal(progress.dataset.state, "determinate");
  assert.equal(progress.style.customProperties.get("--nexus-progress-value"), "82");
  assert.equal(progress.style.customProperties.get("--nexus-progress-thickness"), "8px");
  assert.equal(progress.style.customProperties.get("--nexus-progress-color"), "#abcdef");
  assert.equal(progress.slots.label.textContent, "82%");
  assert.equal(divider.dataset.orientation, "vertical");
  assert.equal(divider.attributes["aria-orientation"], "vertical");
  assert.equal(divider.style.customProperties.get("--nexus-divider-thickness"), "3px");
  design.uninstall();
});


test("window and floating panel dimensions and optional slots update correctly", () => {
  const root = {
    style: { setProperty() {}, removeProperty() {}, getPropertyValue() { return ""; }, getPropertyPriority() { return ""; } },
    dataset: {}, classList: { add() {}, remove() {} }
  };
  const makeNode = (type, names) => {
    const slots = Object.fromEntries(names.map(name => [name, { hidden: false, dataset: {} }]));
    return {
      dataset: { nexusSystemUi: type, nexusSystemUiPreview: "true" },
      style: { width: "", minHeight: "", customProperties: new Map(), setProperty(key, value) { this.customProperties.set(key, value); } },
      matches() { return false; },
      querySelector(selector) {
        const name = selector.match(/data-nexus-ui-slot="([^"]+)"/)?.[1];
        return name ? slots[name] ?? null : null;
      },
      querySelectorAll(selector) { return selector === "[data-nexus-ui-slot]" ? Object.values(slots) : []; },
      slots
    };
  };
  const window = makeNode("window", ["header", "controls", "footer", "content"]);
  const panel = makeNode("floating-panel", ["header", "close", "resize-handle", "content"]);
  const nodes = [window, panel];
  const documentRef = {
    documentElement: root,
    querySelectorAll(selector) { return selector === "[data-nexus-system-ui]" ? nodes : []; },
    getElementById() { return null; }
  };
  const hooks = { once(name, callback) { if (name === "ready") this.ready = callback; }, on() { return "hook"; }, off() {} };
  const gameRef = {
    user: { isGM: true },
    settings: {
      settings: new Map(),
      register(namespace, key, config) { this.settings.set(namespace + "." + key, config); },
      get(namespace, key) { return this.settings.get(namespace + "." + key)?.default; }
    }
  };
  const design = installNexusDesignSystem({ gameRef, documentRef, hooks, themeTokens: THEME_TOKENS, applyThemeTokens });
  hooks.ready();
  const profile = createDefaultDesignProfile();
  Object.assign(profile.systemComponentOptions.window, { width: 820, height: 640, borderRadius: 12, showHeader: false, showControls: false, showFooter: true, resizable: false });
  Object.assign(profile.systemComponentOptions["floating-panel"], { placement: "left", width: 360, height: 500, elevation: "high", borderRadius: 14, showHeader: true, showCloseButton: false, resizable: true });
  design.preview(profile);
  assert.equal(window.style.width, "820px");
  assert.equal(window.style.minHeight, "640px");
  assert.equal(window.dataset.resizable, "false");
  assert.equal(window.slots.header.hidden, true);
  assert.equal(window.slots.controls.hidden, true);
  assert.equal(window.slots.footer.hidden, false);
  assert.equal(panel.dataset.placement, "left");
  assert.equal(panel.dataset.elevation, "high");
  assert.equal(panel.style.width, "360px");
  assert.equal(panel.style.minHeight, "500px");
  assert.equal(panel.style.customProperties.get("--nexus-system-ui-radius"), "14px");
  assert.equal(panel.slots.header.hidden, false);
  assert.equal(panel.slots.close.hidden, true);
  assert.equal(panel.slots["resize-handle"].hidden, false);
  design.uninstall();
});


test("native NEXUS application controls receive system component styling without sheet leakage", () => {
  const handlers = new Map();
  const root = {
    style: { setProperty() {}, getPropertyValue() { return ""; }, getPropertyPriority() { return ""; }, removeProperty() {} },
    dataset: {}, classList: { add() {}, remove() {} }
  };
  const makeControl = (type, extra = {}) => ({
    dataset: {}, style: { width: "calc(100% - 4px)", borderRadius: "", accentColor: "" },
    disabled: false, checked: false,
    closest() { return null; },
    hasAttribute() { return false; },
    ...extra,
    type
  });
  const textField = makeControl("text");
  const textarea = makeControl("textarea");
  const select = makeControl("select");
  const checkbox = makeControl("checkbox");
  const radio = makeControl("radio");
  const switchControl = makeControl("checkbox", { role: "switch" });
  const sheetField = makeControl("text", { closest(selector) { return selector.includes(".nexus-sheet") ? {} : null; } });
  const controls = [textField, textarea, select, checkbox, radio, switchControl, sheetField];
  const app = {
    classList: { add() {} },
    querySelectorAll(selector) {
      if (selector === 'button:not([data-nexus-ui-type]):not([data-nexus-system-ui]):not([data-nexus-ui-slot])') return [];
      if (selector.startsWith('input:not(')) return [textField, sheetField];
      if (selector.startsWith("textarea")) return [textarea];
      if (selector.startsWith("select")) return [select];
      if (selector.startsWith('input[type="checkbox"][role="switch"]')) return [switchControl];
      if (selector.startsWith('input[type="checkbox"]:not([role="switch"])')) return [checkbox];
      if (selector.includes('input[type="radio"]')) return [radio];
      if (selector === "[data-nexus-system-ui]") return controls.filter(control => control.dataset.nexusSystemUi);
      return [];
    }
  };
  const hooks = { once(name, callback) { if (name === "ready") this.ready = callback; }, on(name, callback) { handlers.set(name, callback); return name; }, off() {} };
  const gameRef = {
    user: { isGM: true },
    settings: {
      settings: new Map(),
      register(namespace, key, config) { this.settings.set(namespace + "." + key, config); },
      get(namespace, key) { return this.settings.get(namespace + "." + key)?.default; }
    }
  };
  const design = installNexusDesignSystem({ gameRef, documentRef: { documentElement: root }, hooks, themeTokens: THEME_TOKENS, applyThemeTokens });
  const profile = createDefaultDesignProfile();
  Object.assign(profile.systemComponentOptions["text-field"], { variant: "filled", size: "small", color: "secondary", fullWidth: true, borderRadius: 12 });
  Object.assign(profile.systemComponentOptions.textarea, { fullWidth: true, borderRadius: 10 });
  Object.assign(profile.systemComponentOptions.select, { variant: "standard", fullWidth: true, borderRadius: 8 });
  Object.assign(profile.systemComponentOptions.checkbox, { color: "success", size: "large", checked: true, disabled: true });
  Object.assign(profile.systemComponentOptions.radio, { color: "secondary", size: "small" });
  Object.assign(profile.systemComponentOptions.switch, { color: "success", size: "large" });
  design.preview(profile);
  const render = handlers.get("renderApplicationV2");
  render({ constructor: { name: "NexusSettingsApplication" } }, app);
  assert.equal(textField.dataset.nexusSystemUi, "text-field");
  assert.equal(textField.dataset.variant, "filled");
  assert.equal(textField.dataset.size, "small");
  assert.equal(textField.style.width, "100%");
  assert.equal(textField.style.borderRadius, "12px");
  assert.equal(textarea.dataset.nexusSystemUi, "textarea");
  assert.equal(textarea.style.width, "100%");
  assert.equal(select.dataset.nexusSystemUi, "select");
  assert.equal(select.dataset.variant, "standard");
  assert.equal(checkbox.dataset.nexusSystemUi, "checkbox");
  assert.equal(checkbox.style.accentColor, "var(--nexus-state-success)");
  assert.equal(checkbox.checked, false, "Global appearance settings must not change a user's selected value.");
  assert.equal(checkbox.disabled, false, "Global appearance settings must not disable real controls.");
  assert.equal(radio.dataset.nexusSystemUi, "radio");
  assert.equal(switchControl.dataset.nexusSystemUi, "switch");
  assert.equal(switchControl.style.accentColor, "var(--nexus-state-success)");
  assert.equal(sheetField.dataset.nexusSystemUi, undefined);
  design.uninstall();
});


test("native NEXUS surfaces receive explicit system component options without changing sheet content or window geometry", () => {
  const handlers = new Map();
  const makeNode = (extra = {}) => ({
    dataset: {},
    style: {
      width: "auto",
      height: "auto",
      customProperties: new Map(),
      setProperty(key, value) { this.customProperties.set(key, value); },
      getPropertyValue() { return ""; },
      getPropertyPriority() { return ""; },
      removeProperty(key) { this.customProperties.delete(key); }
    },
    closest() { return null; },
    hasAttribute() { return false; },
    querySelectorAll() { return []; },
    ...extra
  });
  const panel = makeNode();
  const card = makeNode();
  const menu = makeNode();
  const tabs = makeNode();
  const popover = makeNode();
  const dialog = makeNode();
  const floatingPanel = makeNode();
  const badge = makeNode();
  const divider = makeNode();
  const sheetCard = makeNode({ closest(selector) { return selector.includes(".nexus-sheet") ? {} : null; } });
  const root = makeNode({
    style: {
      width: "900px",
      height: "600px",
      customProperties: new Map(),
      setProperty(key, value) { this.customProperties.set(key, value); },
      removeProperty(key) { this.customProperties.delete(key); }
    },
    classList: { add() {}, remove() {} },
    matches(selector) { return selector.includes(".nexus-library-application"); }
  });
  const surfaceSelectors = new Map([
    [".nexus-component-inspector, .nexus-settings-panel, .nexus-library-section-panel, .nexus-library-details", [panel]],
    [".nexus-library-generic-card, .nexus-library-resource-preview-summary", [card, sheetCard]],
    [".nexus-menu-panel, .nexus-library-new-menu, .nexus-library-actions-popover", [menu]],
    [".nexus-library-tabs, .nexus-library-inspector-tabs", [tabs]],
    [".nexus-library-list-filter-popover", [popover]],
    [".nexus-system-dialog", [dialog]],
    [".nexus-panel-window, .nexus-library-application", []],
    [".nexus-tool-panel", [floatingPanel]],
    [".nexus-library-shortcut-badge", [badge]],
    [".nexus-library-commandbar-separator", [divider]]
  ]);
  const allNodes = [root, panel, card, menu, tabs, popover, dialog, floatingPanel, badge, divider, sheetCard];
  root.querySelectorAll = selector => {
    if (selector === "[data-nexus-system-ui]") return allNodes.filter(node => node.dataset.nexusSystemUi);
    return surfaceSelectors.get(selector) ?? [];
  };
  const documentRef = {
    documentElement: makeNode({ classList: { add() {}, remove() {} }, dataset: {} }),
    querySelectorAll() { return []; },
    getElementById() { return null; }
  };
  const hooks = {
    once(name, callback) { if (name === "ready") this.ready = callback; },
    on(name, callback) { handlers.set(name, callback); return name; },
    off() {}
  };
  const gameRef = {
    user: { isGM: true },
    settings: {
      settings: new Map(),
      register(namespace, key, config) { this.settings.set(namespace + "." + key, config); },
      get(namespace, key) { return this.settings.get(namespace + "." + key)?.default; }
    }
  };
  const design = installNexusDesignSystem({ gameRef, documentRef, hooks, themeTokens: THEME_TOKENS, applyThemeTokens });
  const profile = createDefaultDesignProfile();
  Object.assign(profile.systemComponentOptions.panel, { borderRadius: 14, padding: 22, elevation: "high" });
  Object.assign(profile.systemComponentOptions.card, { borderRadius: 12, padding: 18, elevation: "medium" });
  Object.assign(profile.systemComponentOptions.menu, { minWidth: 280, itemHeight: 42, showIcons: false, showDividers: true });
  Object.assign(profile.systemComponentOptions.tabs, { orientation: "vertical", fullWidth: true, showIndicator: false });
  Object.assign(profile.systemComponentOptions.popover, { borderRadius: 10, elevation: "high" });
  Object.assign(profile.systemComponentOptions.dialog, { variant: "alert", width: "full", elevation: "low" });
  Object.assign(profile.systemComponentOptions.window, { width: 1200, height: 800, borderRadius: 16 });
  Object.assign(profile.systemComponentOptions["floating-panel"], { width: 580, height: 700, borderRadius: 12, elevation: "high" });
  Object.assign(profile.systemComponentOptions.badge, { color: "custom", customColor: "#aabbcc" });
  Object.assign(profile.systemComponentOptions.divider, { orientation: "vertical", thickness: 4 });
  design.preview(profile);

  const render = handlers.get("renderApplicationV2");
  render({ constructor: { name: "NexusLibraryApplication" } }, root);

  assert.equal(root.dataset.nexusSystemUi, "window");
  assert.equal(panel.dataset.nexusSystemUi, "panel");
  assert.equal(card.dataset.nexusSystemUi, "card");
  assert.equal(menu.dataset.nexusSystemUi, "menu");
  assert.equal(tabs.dataset.nexusSystemUi, "tabs");
  assert.equal(popover.dataset.nexusSystemUi, "popover");
  assert.equal(dialog.dataset.nexusSystemUi, "dialog");
  assert.equal(floatingPanel.dataset.nexusSystemUi, "floating-panel");
  assert.equal(badge.dataset.nexusSystemUi, "badge");
  assert.equal(divider.dataset.nexusSystemUi, "divider");
  assert.equal(sheetCard.dataset.nexusSystemUi, undefined, "Sheet content must remain outside system component customization.");

  assert.equal(panel.style.customProperties.get("--nexus-system-ui-radius"), "14px");
  assert.equal(panel.style.customProperties.get("--nexus-system-ui-padding"), "22px");
  assert.equal(card.style.customProperties.get("--nexus-system-ui-radius"), "12px");
  assert.equal(menu.style.customProperties.get("--nexus-popup-min-width"), "280px");
  assert.equal(menu.style.customProperties.get("--nexus-popup-item-height"), "42px");
  assert.equal(menu.dataset.showIcons, "false");
  assert.equal(menu.dataset.showDividers, "true");
  assert.equal(tabs.dataset.orientation, "vertical");
  assert.equal(tabs.dataset.indicator, "false");
  assert.equal(tabs.dataset.fullWidth, "true");
  assert.equal(popover.style.customProperties.get("--nexus-system-ui-radius"), "10px");
  assert.equal(dialog.dataset.variant, "alert");
  assert.equal(dialog.dataset.elevation, "low");
  assert.equal(dialog.style.width, "auto", "Dialog width remains managed by Foundry ApplicationV2.");
  assert.equal(root.style.customProperties.get("--nexus-system-ui-radius"), "16px");
  assert.equal(floatingPanel.style.customProperties.get("--nexus-system-ui-radius"), "12px");
  assert.equal(badge.style.customProperties.get("--nexus-badge-accent"), "#aabbcc");
  assert.equal(divider.dataset.orientation, "vertical");
  assert.equal(divider.style.customProperties.get("--nexus-divider-thickness"), "4px");

  assert.equal(root.style.width, "900px", "Window width remains managed by Foundry ApplicationV2.");
  assert.equal(root.style.height, "600px", "Window height remains managed by Foundry ApplicationV2.");
  assert.equal(floatingPanel.style.width, "auto", "Floating panel geometry is not overwritten.");
  assert.equal(floatingPanel.style.height, "auto", "Floating panel geometry is not overwritten.");
  design.uninstall();
});


test("Library DialogV2 factories attach NEXUS classes and do not style unrelated dialogs", () => {
  const library = readFileSync(new URL("../scripts/library/library-application.js", import.meta.url), "utf8");
  assert.match(library, /const withNexusDialogClasses = options =>/);
  assert.match(library, /"nexus", "nexus-system-dialog"/);
  assert.ok((library.match(/openNexusInputDialog\(/g) ?? []).length >= 10);
  assert.ok((library.match(/openNexusConfirmDialog\(/g) ?? []).length >= 3);
  assert.equal((library.match(/DialogV2\.input\(\{/g) ?? []).length, 0);
  assert.equal((library.match(/DialogV2\.confirm\(\{/g) ?? []).length, 0);
});


test("system component CSS targets both ApplicationV2 roots and nested native surfaces", () => {
  const css = buildSystemUIComponentCss({
    window: ":scope { border-radius: 12px; }",
    dialog: ":scope { border-radius: 10px; }"
  });
  assert.match(css, /nexus-design-surface\)\[data-nexus-system-ui="window"\]/);
  assert.match(css, /nexus-design-surface\) \[data-nexus-system-ui="window"\]/);
  assert.match(css, /nexus-design-surface\)\[data-nexus-system-ui="dialog"\]/);
  assert.match(css, /border-radius: 12px/);
  assert.match(css, /border-radius: 10px/);
});


test("Estúdio mantém catálogo isolado e possui prévia e exemplos para os 22 componentes do sistema", () => {
  const previewFamilies = ["actions", "inputs", "selection", "surfaces", "navigation", "overlays", "feedback", "structure"];
  const template = [
    readFileSync(new URL("../templates/apps/design-studio.hbs", import.meta.url), "utf8"),
    ...previewFamilies.map(name => readFileSync(new URL("../templates/apps/design-studio/previews/" + name + ".hbs", import.meta.url), "utf8"))
  ].join("\\n");
  const studio = readFileSync(new URL("../scripts/apps/design-studio.js", import.meta.url), "utf8");
  const components = Object.values(SYSTEM_UI_COMPONENTS);
  assert.equal(components.length, 22);
  assert.match(template, /selectedSystemComponent\.examples/);
  for (const component of components) {
    assert.ok(Array.isArray(component.examples) && component.examples.length > 0, component.id + " must provide at least one documented example.");
    assert.ok(template.includes('data-nexus-system-ui="' + component.id + '"'), component.id + " must have a dedicated preview in the Estúdio template.");
  }
  assert.doesNotMatch(studio, /getSheetUIComponent|SHEET_UI_COMPONENTS|selectedSheetComponent|sheetComponentOptions|sheetComponentStyles/);
  assert.doesNotMatch(template, /getSheetUIComponent|SHEET_UI_COMPONENTS|selectedSheetComponent|sheetComponentOptions|sheetComponentStyles/);
  assert.match(studio, /systemComponentOptions/);
  assert.match(studio, /systemComponentStyles/);
});
