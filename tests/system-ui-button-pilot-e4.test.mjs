import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createDesignStudioApplicationClass } from "../scripts/apps/design-studio.js";
import { createDefaultDesignProfile, normalizeDesignProfile, exportDesignProfile, importDesignProfile, exportDesignTheme, importDesignTheme } from "../scripts/core/design-profile.js";
import { createEmptySystemUI, setSystemUIOverride, resolveSystemUIProp } from "../scripts/core/system-ui-resolver.js";
import { generateSystemUIButtonCode } from "../scripts/core/system-ui-button-code.js";
import { getEffectiveSystemUIOptions } from "../scripts/core/system-ui-adapter.js";
import { compileHandlebarsSubset } from "./helpers/handlebars-subset.mjs";
import { installAdapter, createFakeNode } from "./helpers/system-ui-adapter-matrix.mjs";

const template = readFileSync(new URL("../templates/apps/design-studio.hbs", import.meta.url), "utf8");

class FakeApplicationBase {
  async _prepareContext() { return {}; }
  async _onRender() {}
}

function createStudio(profile) {
  const design = {
    getProfile: () => profile,
    saveProfile: async () => {},
    canEditScope: () => true,
    preview: () => {},
    clearPreview: () => {},
    getEffectiveTheme: () => ({ profile }),
    getPolicy: () => ({}),
    getTargets: () => []
  };
  return createDesignStudioApplicationClass({
    ApplicationV2: FakeApplicationBase,
    HandlebarsApplicationMixin: Base => Base,
    design,
    renderTemplate: async () => '<button type="button" data-nexus-system-ui="button" data-nexus-system-ui-preview="true">Executar ação</button>'
  });
}

function makeProfile() {
  let profile = createDefaultDesignProfile();
  profile.systemUI = createEmptySystemUI();
  profile.systemUI = setSystemUIOverride(profile.systemUI, { level: "family", familyId: "actions" }, "color", "success");
  profile.systemUI = setSystemUIOverride(profile.systemUI, { level: "component", componentId: "button" }, "borderRadius", 14);
  profile.systemUI = setSystemUIOverride(profile.systemUI, { level: "variant", componentId: "button", variant: "contained" }, "disableElevation", true);
  return normalizeDesignProfile(profile);
}

async function prepare(profile, level, componentType = "button") {
  const Studio = createStudio(profile);
  const app = Object.create(Studio.prototype);
  app._draft = profile;
  app._target = "world";
  app._selectedComponentType = componentType;
  app._selectedCustomization = "palette";
  app._systemUILevel = level;
  app._systemUIVariant = "contained";
  app._dirtyFlag = false;
  app._componentSearchQuery = "";
  app._preserveComponentOverrides = true;
  return { Studio, app, context: await Studio.prototype._prepareContext.call(app, {}) };
}

test("Button Studio separates visual cascade controls from behavior options", async () => {
  const profile = makeProfile();
  const { context } = await prepare(profile, "variant");
  const properties = Object.fromEntries(context.selectedSystemUIProperties.map(item => [item.key, item]));
  assert.equal(properties.color.origin, "family");
  assert.equal(properties.color.value, "success");
  assert.equal(properties.borderRadius.origin, "component");
  assert.equal(properties.borderRadius.value, 14);
  assert.equal(properties.disableElevation.origin, "variant");
  assert.equal(properties.disableElevation.value, true);
  assert.ok(context.selectedSystemComponentProperties.every(item => ["variant", "disabled", "loading", "startIcon", "endIcon"].includes(item.key)));
});

test("Button Studio exposes scope, variant, origin and per-property restoration in the rendered template", async () => {
  const profile = makeProfile();
  const { context } = await prepare(profile, "variant");
  const html = compileHandlebarsSubset(template)(context);
  assert.match(html, /data-design-scope-family="actions"/);
  assert.match(html, /data-design-scope-variant="contained"[^>]*aria-pressed="true"/);
  assert.match(html, /nexus-design-system-ui-scope[^>]*>Ações › Button › Preenchido</);
  assert.doesNotMatch(html, /data-design-system-ui-level|data-design-system-ui-variant/, "os selects antigos de escopo foram substituídos pela árvore");
  assert.match(html, /data-design-system-ui-property="disableElevation"/);
  assert.match(html, /Personalizado na variante/);
  assert.match(html, /data-design-system-ui-restore-property="disableElevation"/);
  assert.match(html, /data-design-system-ui-reset-level/);
  assert.doesNotMatch(html, /data-design-system-component-option="button:(?:color|borderRadius|disableElevation)"/);
});

test("editing a family value writes the systemUI namespace and leaves sheet appearance data untouched", () => {
  const profile = createDefaultDesignProfile();
  const sheetOptions = structuredClone(profile.componentOptions);
  const sheetStyles = structuredClone(profile.componentStyles);
  const Studio = createStudio(profile);
  const app = Object.create(Studio.prototype);
  app._draft = profile;
  app._selectedComponentType = "button";
  app._systemUILevel = "family";
  app._systemUIVariant = "contained";
  app._dirtyFlag = false;
  app.element = { querySelector: () => null };
  app._applyPreview = () => {};
  app._refreshDiagnostics = () => {};
  const control = { dataset: { designSystemUiProperty: "color" }, value: "error", checked: false };
  const event = { target: { closest: selector => selector === "[data-design-system-ui-property]" ? control : null } };
  Studio.prototype._onProfileInput.call(app, event);
  assert.equal(app._draft.systemUI.families.actions.color, "error");
  assert.deepEqual(app._draft.componentOptions, sheetOptions);
  assert.deepEqual(app._draft.componentStyles, sheetStyles);
  assert.equal(app._dirty, true);
});

test("the rendered scope controls restore one property and reset only the selected level", async () => {
  const profile = makeProfile();
  const { Studio, app } = await prepare(profile, "component");
  const listeners = [];
  const root = {
    addEventListener: (type, callback) => listeners.push({ type, callback }),
    querySelectorAll: () => [],
    querySelector: () => null,
    contains: () => true
  };
  app.element = root;
  app.render = async () => {};
  await Studio.prototype._onRender.call(app, {}, {});
  const restoreButton = { dataset: { designSystemUiRestoreProperty: "borderRadius" } };
  const restoreEvent = {
    target: { closest: selector => selector === "[data-design-system-ui-restore-property]" ? restoreButton : null },
    preventDefault() {}
  };
  for (const listener of listeners.filter(item => item.type === "click")) listener.callback(restoreEvent);
  assert.equal(resolveSystemUIProp(app._draft.systemUI, "button", "borderRadius").origin, "default");
  assert.equal(resolveSystemUIProp(app._draft.systemUI, "button", "color").origin, "family");

  app._systemUILevel = "family";
  const resetButton = { dataset: {} };
  const resetEvent = {
    target: { closest: selector => selector === "[data-design-system-ui-reset-level]" ? resetButton : null },
    preventDefault() {}
  };
  for (const listener of listeners.filter(item => item.type === "click")) listener.callback(resetEvent);
  assert.equal(resolveSystemUIProp(app._draft.systemUI, "button", "color").origin, "default");
  assert.equal(resolveSystemUIProp(app._draft.systemUI, "button", "disableElevation", { variant: "contained" }).origin, "variant");
});

test("Tabs pilot edits only visual props through the cascade and keeps navigation behavior separate", async () => {
  let profile = createDefaultDesignProfile();
  profile.systemUI = setSystemUIOverride(profile.systemUI, { level: "family", familyId: "navigation" }, "fullWidth", true);
  profile = normalizeDesignProfile(profile);

  const { Studio, app, context } = await prepare(profile, "family", "tabs");
  assert.equal(context.selectedSystemUIEnabled, true);
  assert.deepEqual(context.selectedSystemUIProperties.map(item => item.key), ["fullWidth", "tabStyle"]);
  assert.deepEqual(context.selectedSystemComponentProperties.map(item => item.key).sort(), ["orientation", "selectedIndex", "showIndicator", "variant"].sort());
  assert.equal(context.selectedSystemUIProperties[0].origin, "family");
  const html = compileHandlebarsSubset(template)(context);
  assert.match(html, /nexus-design-system-ui-scope[^>]*>Navegação</);
  assert.match(html, /data-design-system-ui-property="fullWidth"/);
  assert.match(html, /data-design-system-component-option="tabs:orientation"/);

  const control = { dataset: { designSystemUiProperty: "fullWidth" }, type: "checkbox", checked: false, value: "" };
  const event = { target: { closest: selector => selector === "[data-design-system-ui-property]" ? control : null } };
  Studio.prototype._onProfileInput.call(app, event);
  assert.equal(app._draft.systemUI.families.navigation.fullWidth, false);
  assert.equal(Object.hasOwn(app._draft.systemComponentOptions.tabs, "fullWidth"), false);

  const effectiveTabs = getEffectiveSystemUIOptions(app._draft, "tabs");
  assert.equal(effectiveTabs.orientation, "horizontal");
  const design = installAdapter();
  try {
    design.preview(app._draft);
    const liveNode = createFakeNode({ nexusSystemUi: "tabs" });
    design.applySystemUIOptionsTo({ matches: () => false, querySelectorAll: () => [liveNode] });
    assert.equal(liveNode.dataset.fullWidth, "false");
    assert.equal(liveNode.dataset.orientation, "horizontal");

    const previewNode = createFakeNode({ nexusSystemUi: "tabs", nexusSystemUiPreview: "true" });
    design.applySystemUIOptionsTo({ matches: () => false, querySelectorAll: () => [previewNode] });
    assert.equal(previewNode.dataset.fullWidth, "false");
    assert.equal(previewNode.dataset.orientation, "horizontal");
    assert.equal(previewNode.attributes["aria-orientation"], "horizontal");
  } finally {
    design.uninstall();
  }
});

test("Button effective options, preview and generated code share the same cascade", () => {
  const profile = makeProfile();
  const effective = getEffectiveSystemUIOptions(profile, "button");
  const generated = generateSystemUIButtonCode(profile);
  assert.equal(effective.color, "success");
  assert.equal(effective.borderRadius, 14);
  assert.equal(effective.disableElevation, true);
  assert.match(generated.css, /border-radius: 14px/);
  assert.match(generated.css, /var\(--nexus-state-success/);
  assert.match(generated.css, /box-shadow: none/);
});

test("Button inherits the global radius only when no more specific override exists", () => {
  const profile = createDefaultDesignProfile();
  profile.layout.radius = "sharp";
  profile.systemComponentOptions.button.variant = "contained";
  const normalized = normalizeDesignProfile(profile);
  const effective = getEffectiveSystemUIOptions(normalized, "button");
  const generated = generateSystemUIButtonCode(normalized);
  assert.equal(resolveSystemUIProp(normalized.systemUI, "button", "borderRadius", { variant: "contained", globals: { "layout.radius": 0 } }).value, 0);
  assert.equal(effective.borderRadius, 0);
  assert.match(generated.css, /border-radius: 0px/);
});

test("saving and reopening world/user profiles preserves Button cascade data", async () => {
  const design = installAdapter();
  try {
    const profile = makeProfile();
    await design.saveProfile(profile, "world");
    await design.saveProfile(profile, "user");
    const world = design.getProfile("world");
    const user = design.getProfile("user");
    assert.deepEqual(world.systemUI, profile.systemUI);
    assert.deepEqual(user.systemUI, profile.systemUI);
    assert.deepEqual(world.componentOptions, profile.componentOptions);
    assert.deepEqual(user.componentStyles, profile.componentStyles);
  } finally {
    design.uninstall();
  }
});

test("profile and theme export/import preserve Button cascade and legacy sheet data", () => {
  const profile = makeProfile();
  const profileRoundTrip = importDesignProfile(exportDesignProfile(profile));
  const themeRoundTrip = importDesignTheme(exportDesignTheme(profile));
  assert.deepEqual(profileRoundTrip.systemUI, profile.systemUI);
  assert.deepEqual(themeRoundTrip.systemUI, profile.systemUI);
  assert.deepEqual(profileRoundTrip.componentOptions, profile.componentOptions);
  assert.deepEqual(profileRoundTrip.componentStyles, profile.componentStyles);
  assert.deepEqual(themeRoundTrip.componentOptions, profile.componentOptions);
  assert.deepEqual(themeRoundTrip.componentStyles, profile.componentStyles);
});
