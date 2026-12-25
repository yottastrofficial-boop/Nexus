import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SHEET_UI_COMPONENTS } from "../scripts/core/sheet-ui-components.js";
import { buildSheetUIComponentCss } from "../scripts/core/design-custom-css.js";
import { createDefaultDesignProfile, exportDesignThemeCss, importDesignThemeCss } from "../scripts/core/design-profile.js";

const studio = readFileSync(new URL("../scripts/apps/design-studio.js", import.meta.url), "utf8");
const template = readFileSync(new URL("../templates/apps/design-studio.hbs", import.meta.url), "utf8");
const system = readFileSync(new URL("../scripts/core/design-system.js", import.meta.url), "utf8");
const styles = readFileSync(new URL("../styles/nexus-design-system.css", import.meta.url), "utf8");
const menuFoundation = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../system.json", import.meta.url), "utf8"));
const sheet = readFileSync(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");

assert.ok(Object.keys(SHEET_UI_COMPONENTS).length >= 60);
assert.doesNotMatch(template, /data-design-section-panel="component-library"|data-design-component-select/);
assert.match(template, /data-design-component-option=/);
const stylesPanelStart = template.indexOf('data-design-section-panel="components"');
const cssPanelStart = template.indexOf('data-design-section-panel="advanced"');
assert.ok(stylesPanelStart >= 0 && cssPanelStart > stylesPanelStart);
assert.ok(template.indexOf("data-design-component-option=") > stylesPanelStart
  && template.indexOf("data-design-component-option=") < cssPanelStart,
  "variant and size controls belong to the Styles category");
assert.ok(template.indexOf("data-design-component-css=") > cssPanelStart,
  "component-specific CSS belongs to the CSS category");
assert.match(template, /data-design-component-css=/);
assert.match(template, /data-nexus-ui-type="checkbox"/);
assert.match(template, /data-nexus-ui-type="combobox"/);
assert.match(template, /data-nexus-ui-type="accordion"/);
assert.match(template, /selectedSheetComponent\.behavior "text"/);
assert.match(template, /selectedSheetComponent\.behavior "single-select"/);
assert.match(template, /selectedSheetComponent\.behavior "date-range"/);
assert.match(template, /selectedSheetComponent\.behavior "dialog"/);
assert.match(template, /selectedSheetComponent\.behavior "collection"/);
assert.match(template, /selectedSheetComponent\.behavior "tree"/);
assert.match(template, /selectedSheetComponent\.behavior "container"/);
assert.match(template, /selectedSheetComponent\.behavior "calendar"/);

assert.match(sheet, /class="nexus-component nexus-ui-component/);
assert.match(sheet, /data-nexus-ui-type="{{component.type}}"/);
assert.match(sheet, /data-nexus-ui-slot="control"/);
assert.match(sheet, /data-nexus-ui-slot="table"/);
assert.match(studio, /validateSheetUIComponentCss/);
assert.match(studio, /importDesignThemeCss/);
assert.match(studio, /exportDesignThemeCss/);
assert.match(studio, /action === "import-theme"/);
assert.match(studio, /action === "import-theme-css"/);
assert.match(studio, /action === "export-theme-css"/);
assert.match(system, /buildSheetUIComponentCss\(resolved\.profile\.componentStyles\)/);
assert.match(styles, /data-variant="outlined"/);
assert.match(styles, /data-size="large"/);
assert.doesNotMatch(styles, /nexus-design-component-library|nexus-design-component-summary|nexus-design-preview-components|nexus-design-studio-nav|nexus-design-sample-type|nexus-design-sample-panel|nexus-design-sample-container/, "The old gallery and horizontal tab styles must not remain in the active design system.");
assert.doesNotMatch(menuFoundation, /nexus-design-global-actions|nexus-design-studio-nav/);
assert.ok(manifest.styles.at(-1) === "styles/nexus-actor-sheet-quality.css");
assert.match(menuFoundation, /--nexus-menu-control-height: clamp\(28px, var\(--nexus-control-height, 34px\), 44px\)/);
assert.match(menuFoundation, /--nexus-menu-tab-height: 38px/);
assert.match(menuFoundation, /inset 0 -2px var\(--nexus-highlight-color/);
assert.match(menuFoundation, /--nexus-menu-selected/);
assert.match(menuFoundation, /\.nexus-layer-row\.active/);
assert.match(menuFoundation, /prefers-reduced-motion: reduce/);


const profile = createDefaultDesignProfile();
profile.componentStyles.accordion = ":scope { border-radius: 8px; }";
const css = exportDesignThemeCss(profile);
assert.match(css, /@component accordion/);
assert.equal(importDesignThemeCss(css, createDefaultDesignProfile()).componentStyles.accordion, ":scope {\n  border-radius: 8px;\n}");

console.log("NEXUS Design Studio component-library integration contract: OK");

assert.match(template, /nexus-design-studio-components/);
assert.match(template, /nexus-design-studio-customizations/);
assert.match(template, /data-design-customization="palette"/);
assert.match(template, /data-design-component-item=/);
assert.match(template, /data-design-component-search/);
assert.match(studio, /data-design-customization/);
assert.match(studio, /data-design-component-search/);
assert.match(studio, /runtimeOnly: true/);
assert.doesNotMatch(studio, /data-design-component-select/);
assert.ok(studio.includes("this._selectedComponentType = nextType"));
assert.match(menuFoundation, /Design Studio three-panel workspace/);

assert.match(template, /nexus-design-live-preview/);
assert.match(template, /data-design-component-item=/);
assert.match(template, /data-design-component-search/);
assert.match(template, /nexus-design-component-preview/);
assert.ok(template.indexOf('nexus-design-live-preview') < template.indexOf('data-design-section-panel="palette"'));
assert.doesNotMatch(template, /nexus-design-studio-preview/);
assert.match(menuFoundation, /nexus-design-live-preview/);

const handlebarsOpenBlocks = (template.match(/{{#(?:if|unless|each|with)\b/g) ?? []).length;
const handlebarsCloseBlocks = (template.match(/{{\/(?:if|unless|each|with)}}/g) ?? []).length;
assert.equal(handlebarsOpenBlocks, handlebarsCloseBlocks, "Design Studio Handlebars blocks must be balanced");
