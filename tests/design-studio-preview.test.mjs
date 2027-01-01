import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildSystemUIComponentCss } from "../scripts/core/system-ui-custom-css.js";
import { createDesignStudioApplicationClass } from "../scripts/apps/design-studio.js";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const previewFamilies = ["actions", "inputs", "selection", "surfaces", "navigation", "overlays", "feedback", "structure"];
const template = [read("../templates/apps/design-studio.hbs"), ...previewFamilies.map(name => read("../templates/apps/design-studio/previews/" + name + ".hbs"))].join("\n");
const script = read("../scripts/apps/design-studio.js");
// The appearance adapter lives in system-ui-adapter.js since E1b; both files form the adapter contract.
const designSystem = read("../scripts/core/design-system.js") + "\n" + read("../scripts/core/system-ui-adapter.js");
const styles = [read("../styles/nexus-design-system.css"), read("../styles/nexus-actor-sheet-quality.css")].join("\n");
const legacyStyles = read("../styles/nexus-v1.0.0.css");

test("Design Studio keeps the component preview persistent while customization categories switch", () => {
  assert.match(template, /data-design-customization="palette"/);
  assert.match(template, /data-design-customization="styles"/);
  assert.match(template, /data-design-section-panel="styles"/);
  assert.match(template, /data-design-customization="typography"/);
  assert.match(template, /data-design-customization="layout"/);
  assert.match(template, /data-design-customization="accessibility"/);
  assert.match(template, /data-design-customization="advanced"/);
  assert.match(template, /data-design-section-panel="palette"/);
  assert.match(template, /data-design-section-panel="preferences"/);
  assert.match(template, /nexus-design-live-preview/);
  assert.match(script, /this\._setSelectedCustomization\(category\.dataset\.designCustomization\)/);
  assert.match(script, /panel\.dataset\.designSectionPanel === this\._selectedCustomization/);
  assert.ok(script.includes("_selectScope({ level: \"component\", componentId: d.designScopeComponent ?? d.designComponentItem })"), "clicar num componente passa pelo escopo da árvore");
  assert.doesNotMatch(template, /nexus-design-studio-preview/);
  assert.doesNotMatch(script, /\[data-design-section\]/);
});

test("the persistent preview renders the selected system component and its current properties", () => {
  assert.match(template, /data-nexus-system-ui="button"/);
  assert.match(template, /data-nexus-system-ui-preview="true"/);
  assert.ok(template.includes('data-variant="{{selectedSystemComponentOptions.variant}}" data-size='));
  assert.ok(template.includes('data-size="{{selectedSystemComponentOptions.size}}" data-color='));
  assert.match(template, /data-design-system-component-option=/);
  assert.match(template, /data-design-system-component-css=/);
  assert.match(template, /selectedSystemComponentProperties/);
  assert.match(script, /systemComponentOptions/);
  assert.match(script, /systemComponentStyles/);
  assert.ok(script.includes("_applyPreview()"));
  assert.match(styles, /data-nexus-system-ui="button"/);
  assert.doesNotMatch(template, /selectedSheetComponent|data-nexus-ui-type="checkbox"/);
});


// Os testes de prévia por família (formulários, ações, superfícies, navegação, sobreposições, feedback, janelas)
// foram substituídos por tests/design-studio-preview-behavior.test.mjs, que executa a prévia real e o gerador.
test("native system component styles are scoped to NEXUS application controls", () => {
  for (const type of ["text-field", "textarea", "select", "checkbox", "radio", "switch"]) {
    assert.ok(styles.includes('data-nexus-system-ui="' + type + '"'), "native CSS styles " + type);
  }
  assert.ok(designSystem.includes("markSystemControls('input:not([type])"));
  assert.ok(designSystem.includes(".nexus-sheet, .nexus-canvas, .nexus-component, .nexus-ui-component"));
  assert.ok(designSystem.includes("node.dataset.nexusSystemUiOriginalWidth"));
  assert.ok(designSystem.includes("node.style.accentColor = "));
});


test("Stage F keeps category navigation and its active editor together in the right column", () => {
  const mainStart = template.indexOf('<main class="nexus-design-studio-editor">');
  const mainEnd = template.indexOf("</main>", mainStart);
  const asideStart = template.indexOf('<aside class="nexus-design-studio-customizations"');
  const asideEnd = template.indexOf("</aside>", asideStart);
  assert.ok(mainStart >= 0 && mainEnd > mainStart && asideStart > mainEnd);
  const center = template.slice(mainStart, mainEnd);
  const right = template.slice(asideStart, asideEnd);
  assert.match(center, /nexus-design-live-preview/);
  assert.match(center, /nexus-design-system-component-controls/);
  assert.doesNotMatch(center, /nexus-design-customization-body|data-design-section-panel/);
  assert.match(right, /data-design-customization="palette"/);
  assert.match(right, /data-design-section-panel="palette"/);
  assert.match(right, /data-design-preset/);
  assert.match(right, /data-design-section-panel="styles"/);
  assert.match(styles, /Stage F — category controls live in the right column/);
  assert.match(styles, /grid-template-columns:\s*minmax\(168px,\s*190px\)\s+minmax\(320px,\s*1fr\)\s+minmax\(190px,\s*220px\)/);
  assert.match(styles, /\.nexus-design-customization-body \{[\s\S]*overflow: auto/);
});

test("component selection preserves catalog search and scroll state across the preview rerender", () => {
  assert.match(template, /value="{{componentSearchQuery}}" data-design-component-search/);
  assert.match(script, /componentSearchQuery: this\._componentSearchQuery/);
  assert.match(script, /this\._componentSearchQuery = root\.querySelector\("\[data-design-component-search\]"\)\?\.value/);
  assert.match(script, /this\._componentTreeScrollTop = root\.querySelector\("\.nexus-design-component-tree"\)\?\.scrollTop/);
  assert.match(script, /this\._applyComponentSearch\(root\)/);
  assert.match(script, /componentTree\.scrollTop = this\._componentTreeScrollTop/);
  assert.match(script, /selectedItem\?\.focus\?\.\(\{ preventScroll: true \}\)/);
});

test("preview rendering uses the Foundry V14 Handlebars API and reports failures visibly", () => {
  const bootstrap = read("../scripts/nexus-v1.0.0.js");
  assert.match(bootstrap, /foundry\.applications\.handlebars\?\.renderTemplate/);
  assert.match(script, /Não foi possível carregar a prévia deste componente/);
  assert.match(template, /previewError/);
  assert.match(script, /typeof renderTemplate !== "function"/);
});


test("global family style editor exposes only supported profile paths", () => {
  assert.match(template, /data-design-customization="styles"/);
  assert.match(template, /data-design-section-panel="styles"/);
  assert.match(template, /data-design-path="components\.\{\{key\}\}\.background"/);
  assert.match(template, /data-design-path="components\.\{\{key\}\}\.text"/);
  assert.match(template, /data-design-path="components\.\{\{key\}\}\.borderStyle"/);
  assert.match(template, /data-design-path="components\.\{\{key\}\}\.borderWidth"/);
  assert.match(template, /data-design-path="components\.\{\{key\}\}\.radius"/);
  assert.match(template, /\{\{#each \.\.\/\.\.\/borderStyleChoices\}\}/);
  assert.match(script, /componentStyleCategories: Object\.entries\(DESIGN_COMPONENT_CATEGORIES\)/);
  assert.match(script, /borderStyleChoices: Object\.entries\(DESIGN_BORDER_STYLE_CHOICES\)/);
  assert.match(styles, /nexus-design-style-categories/);
});


test("active customization category survives template rerenders", () => {
  assert.match(script, /selectedCustomization: this\._selectedCustomization/);
  assert.match(script, /this\._setSelectedCustomization\(category\.dataset\.designCustomization\)/);
  assert.match(template, /eq selectedCustomization "styles"/);
  assert.match(template, /unless \(eq selectedCustomization "styles"\)/);
});


test("component CSS can style preview descendants but cannot target the Studio root", () => {
  const compiled = buildSystemUIComponentCss({ button: ":scope { display: none; }" });
  assert.match(compiled, /:not\(\.nexus-design-studio\)/);
  assert.match(compiled, /\[data-nexus-system-ui="button"\]:not\(\.nexus-design-studio\)/);
  assert.doesNotMatch(compiled, /\.nexus-design-studio\[data-nexus-system-ui="button"\]/);
});


test("catalog search helper filters component items and hides empty families", () => {
  const Studio = createDesignStudioApplicationClass({
    ApplicationV2: class {},
    HandlebarsApplicationMixin: Base => class extends Base {},
    design: { getProfile: () => ({}), saveProfile: () => {}, canEditScope: () => true },
    renderTemplate: async () => ""
  });
  const app = new Studio();
  const items = [
    { dataset: { label: "Botão", designComponentItem: "button" }, hidden: false },
    { dataset: { label: "Campo de texto", designComponentItem: "text-field" }, hidden: false }
  ];
  const toggle = { attrs: {}, setAttribute(name, value) { this.attrs[name] = value; } };
  const list = { hidden: true };
  const family = {
    hidden: false,
    dataset: { designNavGroup: "surfaces" },
    querySelectorAll: selector => selector === "[data-design-component-item]" ? items : [],
    querySelector: selector => selector === "[data-design-group-toggle]" ? toggle : selector === ".nexus-design-component-group-items" ? list : null
  };
  const search = { value: "campo" };
  const root = {
    querySelector: selector => selector === "[data-design-component-search]" ? search : null,
    querySelectorAll: selector => selector === ".nexus-design-component-family" ? [family] : []
  };

  app._applyComponentSearch(root);
  assert.equal(items[0].hidden, true);
  assert.equal(items[1].hidden, false);
  assert.equal(family.hidden, false);
  assert.equal(list.hidden, false, "a busca revela o grupo que estava recolhido");
  assert.equal(toggle.attrs["aria-expanded"], "true");
  assert.equal(app._groups().has("surfaces"), false, "a busca não altera o estado salvo pelo usuário");

  search.value = "";
  app._applyComponentSearch(root);
  assert.equal(list.hidden, true, "sem busca, o grupo volta a recolhido");
  assert.equal(toggle.attrs["aria-expanded"], "false");
  assert.equal(items[0].hidden, false);

  search.value = "não existe";
  app._applyComponentSearch(root);
  assert.equal(items[0].hidden, true);
  assert.equal(items[1].hidden, true);
  assert.equal(family.hidden, true);
});


test("button preview avoids a second copy of the configured state and localizes variants", () => {
  assert.doesNotMatch(template, /nexus-system-button-current/);
  assert.match(template, /Prévia configurada/);
  assert.match(template, />Texto<\/span>/);
  assert.match(template, />Preenchido<\/span>/);
  assert.match(template, />Contornado<\/span>/);
});


test("category controls expose their active panel relationship to assistive technology", () => {
  const categoryIds = ["palette", "styles", "typography", "layout", "accessibility", "advanced", "preferences"];
  for (const id of categoryIds) {
    assert.match(template, new RegExp(`data-design-customization="${id}"[^>]*aria-controls="nexus-design-${id}"`));
    assert.match(template, new RegExp(`id="nexus-design-${id}" data-design-section-panel="${id}" role="region" aria-label="`));
  }
  assert.match(template, /<nav class="nexus-design-customization-nav" aria-label="Tipos de personalização">/);
  assert.match(template, /role="group" aria-label="Selecionar categoria de personalização"/);
  assert.match(template, /data-design-action="target"[^>]*aria-label="Carregar perfil do destino"/);
});

test("icon-only library actions have contextual accessible names", () => {
  for (const action of ["duplicate-library", "rename-library", "export-library", "delete-library"]) {
    assert.match(template, new RegExp(`data-design-action="${action}"[^>]*aria-label="`));
  }
  assert.match(template, /fa-copy" aria-hidden="true"/);
});


test("verified obsolete Design Studio preview and catalog selectors are removed", () => {
  const obsolete = [
    "nexus-design-preview-card", "nexus-design-preview-top", "nexus-design-preview-dot",
    "nexus-design-preview-content", "nexus-design-preview-stats", "nexus-design-preview-progress",
    "nexus-design-preview-actions", "nexus-design-preview-note", "nexus-design-preview-components",
    "nexus-design-preview-sample", "nexus-design-preview-label", "nexus-design-preview-heading",
    "nexus-design-sample-panel", "nexus-design-sample-container", "nexus-design-sample-buttons",
    "nexus-design-sample-type", "nexus-design-sample-scroll", "nexus-design-sample-state",
    "nexus-design-category-filter", "nexus-design-catalog-item", "nexus-design-catalog-heading",
    "nexus-design-catalog-item-head", "nexus-design-catalog-sample", "nexus-design-catalog-button",
    "nexus-design-catalog-panel", "nexus-design-catalog-container", "nexus-design-catalog-highlight",
    "nexus-design-catalog-input", "nexus-design-studio-preview", "nexus-design-studio-nav",
    "nexus-design-studio-mark", "nexus-design-component-code", "nexus-design-component-global"
  ];
  for (const selector of obsolete) assert.doesNotMatch(styles, new RegExp("\\." + selector + "(?![\\w-])"));
  assert.match(styles, /\.nexus-design-live-preview/);
  assert.match(styles, /\.nexus-design-studio-components/);
  assert.match(styles, /\.nexus-design-studio-customizations/);
});

test("component catalog search has a programmatic accessible name", () => {
  assert.match(template, /type="search" aria-label="Buscar componentes"/);
});
