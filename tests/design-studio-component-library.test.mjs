// Component library + customization contract of the Appearance Studio, verified by RUNNING the Studio, the
// adapter and the CSS compiler (mini-Handlebars subset, recording nodes; no browser). Static checks remain only
// where the subject is a stylesheet or the catalog data itself.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SYSTEM_UI_COMPONENTS } from "../scripts/core/system-ui-components.js";
import { createDefaultDesignProfile, normalizeDesignProfile } from "../scripts/core/design-profile.js";
import { validateSystemUIComponentCss, buildSystemUIComponentCss } from "../scripts/core/system-ui-custom-css.js";
import { applySystemUIAppearance } from "../scripts/core/system-ui-adapter.js";
import { createDesignStudioApplicationClass } from "../scripts/apps/design-studio.js";
import { compileHandlebarsSubset } from "./helpers/handlebars-subset.mjs";
import { createFakeNode } from "./helpers/system-ui-adapter-matrix.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const mainTemplate = read("../templates/apps/design-studio.hbs");
class FakeBase { async _prepareContext() { return {}; } async _onRender() {} }

async function openStudio(componentId = "button") {
  const profile = normalizeDesignProfile(createDefaultDesignProfile());
  const design = { getProfile: () => profile, saveProfile: async () => {}, canEditScope: () => true, preview() {}, clearPreview() {}, getEffectiveTheme: () => ({ profile }), getPolicy: () => ({}), getTargets: () => [] };
  const Studio = createDesignStudioApplicationClass({
    ApplicationV2: FakeBase, HandlebarsApplicationMixin: Base => Base, design,
    renderTemplate: async (path, context) => compileHandlebarsSubset(read("../templates/apps/design-studio/previews/" + path.split("/").at(-1)))(context)
  });
  const app = Object.create(Studio.prototype);
  Object.assign(app, { _draft: profile, _target: "world", _selectedComponentType: componentId, _selectedCustomization: "palette", _systemUILevel: "component", _systemUIVariant: "contained", _previewVariants: {}, _dirtyFlag: false, _cssValidity: new Map() });
  app._applyPreview = () => {};
  app._refreshDiagnostics = () => {};
  const context = await Studio.prototype._prepareContext.call(app, {});
  return { app, context, html: compileHandlebarsSubset(mainTemplate)(context) };
}

test("catálogo: contratos de dados do Button, Icon Button e Button Group", () => {
  assert.ok(Object.keys(SYSTEM_UI_COMPONENTS).length >= 20);
  assert.deepEqual(SYSTEM_UI_COMPONENTS["icon-button"].variants, ["standard", "contained", "outlined", "text"]);
  assert.deepEqual(SYSTEM_UI_COMPONENTS["button-group"].props.orientation.values, ["horizontal", "vertical"]);
  assert.equal(SYSTEM_UI_COMPONENTS["icon-button"].props.ariaLabel.default, "Adicionar");
  assert.equal(SYSTEM_UI_COMPONENTS["icon-button"].props.tooltip.default, "Adicionar");
  assert.equal(SYSTEM_UI_COMPONENTS["button-group"].props.attached.default, true);
  assert.equal(SYSTEM_UI_COMPONENTS["button-group"].props.spacing.default, 8);
  assert.deepEqual(SYSTEM_UI_COMPONENTS.button.variants, ["text", "contained", "outlined"]);
  assert.deepEqual(SYSTEM_UI_COMPONENTS.button.sizes, ["small", "medium", "large"]);
});

test("Studio renderizado: lista os 26 componentes, busca, controles de opção e CSS, sem resquícios das fichas", async () => {
  const { html } = await openStudio("button");
  assert.equal((html.match(/data-design-component-item="[^"]+"/g) ?? []).length, 26);
  assert.match(html, /data-design-component-search/);
  assert.match(html, /data-design-system-component-option="button:/);
  assert.match(html, /<textarea[^>]*data-design-system-component-css="button"/);
  assert.doesNotMatch(html, /selectedSheetComponent|data-design-component-option=|data-design-component-css=/);
});

test("Studio: editar opção e CSS grava no perfil; CSS inválido é rejeitado sem gravar", async () => {
  const { app } = await openStudio("button");
  const option = (key, value) => app._onProfileInput({ target: { closest: selector => (selector.includes("data-design-system-component-option") ? { dataset: { designSystemComponentOption: `button:${key}` }, value } : null) } });
  const css = value => app._onProfileInput({ target: { closest: selector => (selector.includes("data-design-system-component-css") && !selector.includes("error") ? { dataset: { designSystemComponentCss: "button" }, value } : null) } });
  option("variant", "outlined");
  assert.equal(app._draft.systemComponentOptions.button.variant, "outlined");
  css(":scope { border-radius: 12px; }");
  assert.match(app._draft.systemComponentStyles.button, /border-radius: 12px/);
  css(".global { color: red; }");
  assert.match(app._draft.systemComponentStyles.button, /border-radius: 12px/, "o CSS inválido não substitui o válido");
});

test("CSS do componente: escopado, e slots permitidos por componente", () => {
  const profile = createDefaultDesignProfile();
  profile.systemComponentStyles.button = ":scope { border-radius: 12px; }";
  assert.equal(validateSystemUIComponentCss("button", profile.systemComponentStyles.button).valid, true);
  assert.match(buildSystemUIComponentCss(profile.systemComponentStyles), /\[data-nexus-system-ui="button"\]/);
  assert.equal(validateSystemUIComponentCss("button", ".global { color: red; }").valid, false);
  assert.equal(validateSystemUIComponentCss("icon-button", ":slot(icon) { color: #ffffff; }").valid, true);
  assert.equal(validateSystemUIComponentCss("button-group", ":slot(item) { color: #ffffff; }").valid, true);
});

test("adapter: nós estáticos não são tocados e o modo prévia escreve estado", () => {
  const profile = normalizeDesignProfile(createDefaultDesignProfile());
  const apply = dataset => { const node = createFakeNode({ nexusSystemUi: "checkbox", ...dataset }); applySystemUIAppearance({ matches: () => false, querySelectorAll: () => [node] }, profile); return node; };
  const staticNode = apply({ nexusSystemUiStatic: "true", variant: "keep" });
  assert.equal(staticNode.dataset.variant, "keep", "o exemplo estático mantém a variante");
  assert.equal(staticNode.dataset.state, undefined, "e não recebe estado de prévia");
  const live = apply({});
  const preview = apply({ nexusSystemUiPreview: "true" });
  assert.equal(preview.dataset.state, "default", "a prévia recebe estado");
  assert.equal(live.dataset.state, undefined, "o modo vivo nunca escreve estado");
});

test("estilos: seletores NEXUS do Button (variante e tamanho) e do layout do Estúdio existem", () => {
  const styles = [read("../styles/nexus-design-system.css"), read("../styles/nexus-actor-sheet-quality.css")].join("\n");
  assert.match(styles, /data-nexus-system-ui="button"/);
  assert.match(styles, /data-variant="outlined"/);
  assert.match(styles, /data-size="large"/);
  assert.match(styles, /nexus-design-studio-layout/);
  assert.match(styles, /nexus-design-live-preview/);
  assert.match(read("../templates/actors/actor-sheet.hbs"), /data-nexus-ui-type="{{component.type}}"/);
});
