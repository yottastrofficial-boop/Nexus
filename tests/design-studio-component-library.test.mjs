import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SYSTEM_UI_COMPONENTS } from "../scripts/core/system-ui-components.js";
import { createDefaultDesignProfile } from "../scripts/core/design-profile.js";
import { validateSystemUIComponentCss, buildSystemUIComponentCss } from "../scripts/core/system-ui-custom-css.js";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const studio = read("../scripts/apps/design-studio.js");
const previewFamilies = ["actions", "inputs", "selection", "surfaces", "navigation", "overlays", "feedback", "structure"];
const template = [read("../templates/apps/design-studio.hbs"), ...previewFamilies.map(name => read("../templates/apps/design-studio/previews/" + name + ".hbs"))].join("\n");
// The appearance adapter lives in system-ui-adapter.js since E1b; both files form the adapter contract.
const designSystem = read("../scripts/core/design-system.js") + "\n" + read("../scripts/core/system-ui-adapter.js");
const styles = [read("../styles/nexus-design-system.css"), read("../styles/nexus-actor-sheet-quality.css")].join("\n");
const menuFoundation = read("../styles/nexus-floating-panels.css");
const studioStyles = read("../styles/nexus-actor-sheet-quality.css");
const sheet = read("../templates/actors/actor-sheet.hbs");

assert.ok(Object.keys(SYSTEM_UI_COMPONENTS).length >= 20);
assert.ok(SYSTEM_UI_COMPONENTS.button);
assert.ok(SYSTEM_UI_COMPONENTS["icon-button"]);
assert.ok(SYSTEM_UI_COMPONENTS["button-group"]);
assert.deepEqual(SYSTEM_UI_COMPONENTS["icon-button"].variants, ["standard", "contained", "outlined", "text"]);
assert.deepEqual(SYSTEM_UI_COMPONENTS["button-group"].props.orientation.values, ["horizontal", "vertical"]);
assert.equal(SYSTEM_UI_COMPONENTS["icon-button"].props.ariaLabel.default, "Adicionar");
assert.equal(SYSTEM_UI_COMPONENTS["icon-button"].props.tooltip.default, "Adicionar");
assert.equal(SYSTEM_UI_COMPONENTS["button-group"].props.attached.default, true);
assert.equal(SYSTEM_UI_COMPONENTS["button-group"].props.spacing.default, 8);
assert.match(template, /data-nexus-system-ui="icon-button"/);
assert.match(template, /data-nexus-system-ui="button-group"/);

assert.deepEqual(SYSTEM_UI_COMPONENTS.button.variants, ["text", "contained", "outlined"]);
assert.deepEqual(SYSTEM_UI_COMPONENTS.button.sizes, ["small", "medium", "large"]);

assert.match(template, /systemComponentGroups/);
assert.match(template, /data-design-component-item=/);
assert.match(template, /data-design-component-search/);
assert.match(template, /nexus-system-button-docs/);
assert.match(template, /data-nexus-system-ui="button"/);
assert.match(template, /data-nexus-system-ui-preview="true"/);
assert.match(template, /data-design-system-component-option=/);
assert.match(template, /data-design-system-component-css=/);
assert.match(template, /selectedSystemComponentProperties/);
assert.doesNotMatch(template, /selectedSheetComponent|selectedComponentOptions|data-design-component-option=|data-design-component-css=/);

assert.match(studio, /validateSystemUIComponentCss/);
assert.match(studio, /systemComponentOptions/);
assert.match(studio, /systemComponentStyles/);
assert.match(studio, /data-design-system-component-option/);
assert.match(studio, /data-design-system-component-css/);
assert.doesNotMatch(studio, /getSheetUIComponent|validateSheetUIComponentCss|data-design-component-option/);

assert.match(designSystem, /buildSystemUIComponentCss\(resolved\.profile\.systemComponentStyles\)/);
assert.match(designSystem, /applySystemUIOptions\(documentRef, resolved\.profile\)/);
assert.match(designSystem, /\.nexus-sheet, \.nexus-canvas, \.nexus-component, \.nexus-ui-component/);
assert.match(designSystem, /nexusSystemUiStatic === "true"/);
assert.match(designSystem, /nexusSystemUiPreview === "true"/);

assert.match(styles, /data-nexus-system-ui="button"/);
assert.match(styles, /data-variant="outlined"/);
assert.match(styles, /data-size="large"/);
assert.match(studioStyles, /nexus-design-studio-layout/);
assert.match(studioStyles, /nexus-design-live-preview/);
assert.match(sheet, /data-nexus-ui-type="{{component.type}}"/);

const profile = createDefaultDesignProfile();
profile.systemComponentStyles.button = ":scope { border-radius: 12px; }";
profile.systemComponentOptions.button.variant = "outlined";
assert.equal(profile.systemComponentOptions.button.variant, "outlined");
assert.equal(validateSystemUIComponentCss("button", profile.systemComponentStyles.button).valid, true);
assert.match(buildSystemUIComponentCss(profile.systemComponentStyles), /data-nexus-system-ui="button"/);
assert.equal(validateSystemUIComponentCss("button", ".global { color: red; }").valid, false);
assert.equal(validateSystemUIComponentCss("icon-button", ":slot(icon) { color: #ffffff; }").valid, true);
assert.equal(validateSystemUIComponentCss("button-group", ":slot(item) { color: #ffffff; }").valid, true);

console.log("NEXUS system UI component catalog and customization contract: OK");
