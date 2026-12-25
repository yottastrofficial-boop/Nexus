import assert from "node:assert/strict";
import {
  createDefaultDesignProfile,
  normalizeDesignProfile,
  exportDesignTheme,
  importDesignTheme,
  importDesignProfile,
  exportDesignThemeCss,
  importDesignThemeCss,
  DESIGN_PROFILE_SCHEMA_VERSION,
  DESIGN_THEME_PACKAGE_FORMAT
} from "../scripts/core/design-profile.js";
import {
  validateSheetUIComponentCss,
  buildSheetUIComponentCss
} from "../scripts/core/design-custom-css.js";

const profile = createDefaultDesignProfile("nexus-dark");
assert.equal(DESIGN_PROFILE_SCHEMA_VERSION, 6);
assert.ok(profile.componentStyles.checkbox === "");
assert.deepEqual(profile.componentOptions.checkbox, { variant: "standard", size: "medium" });
assert.equal(Object.hasOwn(profile.componentStyles, "text-field"), false);
assert.equal(Object.hasOwn(profile.componentStyles, "table"), false);
assert.equal(Object.hasOwn(profile.componentOptions, "text-field"), false);
assert.equal(Object.hasOwn(profile.componentOptions, "table"), false);

profile.name = "Tema de teste externo";
profile.componentStyles.checkbox = ":scope {\n  background-color: #26384b;\n  border-radius: 8px;\n  display: flex;\n  gap: 8px;\n}\n:slot(label) {\n  color: #ffffff;\n}\n:scope:state(checked) {\n  background-color: #315b7d;\n}\n:scope:variant(outlined) {\n  border: 1px solid #78b7e8;\n}\n:scope:size(large) {\n  min-height: 44px;\n}";
profile.componentOptions.checkbox = { variant: "outlined", size: "large" };
profile.systemComponentStyles.button = ":scope { border-radius: 12px; }";
const normalizedSystemCss = `:scope {
  border-radius: 12px;
}`;

const cssPackage = exportDesignThemeCss(profile);
assert.match(cssPackage, /@component checkbox/);
assert.match(cssPackage, /@system-component button/);
const cssImported = importDesignThemeCss(cssPackage, createDefaultDesignProfile("nexus-dark"));
assert.equal(cssImported.componentStyles.checkbox, validateSheetUIComponentCss("checkbox", profile.componentStyles.checkbox).css);
assert.equal(cssImported.systemComponentStyles.button, normalizedSystemCss);
assert.throws(() => importDesignThemeCss("@import url(https://example.com/theme.css);"), /somente blocos @component/);
assert.throws(() => importDesignThemeCss("@component unknown { :scope { color: red; } }"), /Componente desconhecido/);
assert.throws(() => importDesignThemeCss("@component checkbox { body { color: red; } }"), /CSS recusado/);
assert.throws(() => importDesignThemeCss("@system-component button { body { color: red; } }"), /CSS recusado/);
assert.throws(() => importDesignThemeCss("@system-component unknown { :scope { color: red; } }"), /Componente de interface desconhecido/);
assert.throws(() => importDesignThemeCss("@component checkbox { :scope { color: red; }"), /incompleto/);

const packageText = exportDesignTheme(profile);
const parsed = JSON.parse(packageText);
assert.equal(parsed.format, DESIGN_THEME_PACKAGE_FORMAT);
assert.equal(parsed.format, "NEXUS-THEME/1", "The external theme package format remains explicitly versioned.");
assert.equal(parsed.engine, "NEXUS-UI");
const imported = importDesignTheme(packageText);
assert.equal(imported.name, profile.name);
assert.equal(imported.componentStyles.checkbox, validateSheetUIComponentCss("checkbox", profile.componentStyles.checkbox).css);
assert.equal(imported.systemComponentStyles.button, normalizedSystemCss);
assert.deepEqual(imported.componentOptions.checkbox, { variant: "outlined", size: "large" });

const built = buildSheetUIComponentCss(imported.componentStyles, { checkbox: { variant: "standard", size: "medium" } });
assert.match(built, /data-nexus-ui-type="checkbox"/);
assert.match(built, /data-nexus-ui-slot="label"/);
assert.match(built, /data-state="checked"/);
assert.match(built, /border: 1px solid #78b7e8/);
assert.match(built, /min-height: 44px/);
assert.match(built, /nexus-design-studio/);

assert.equal(validateSheetUIComponentCss("checkbox", ":scope { position: fixed; }").valid, false);
assert.equal(validateSheetUIComponentCss("checkbox", ":scope { pointer-events: none; }").valid, false);
assert.equal(validateSheetUIComponentCss("checkbox", ":scope { background: url(https://example.com/x); }").valid, false);
assert.equal(validateSheetUIComponentCss("checkbox", ":scope:variant(other) { color: #fff; }").valid, false);
assert.equal(validateSheetUIComponentCss("checkbox", ":scope:size(huge) { color: #fff; }").valid, false);
assert.throws(() => importDesignTheme(JSON.stringify({
  format: DESIGN_THEME_PACKAGE_FORMAT,
  engine: "NEXUS-UI",
  engineVersion: 1,
  profile: { ...profile, componentStyles: { checkbox: "body { color: red; }" } }
})), /estilos recusados/);
assert.throws(() => importDesignTheme(JSON.stringify({
  format: DESIGN_THEME_PACKAGE_FORMAT,
  engine: "NEXUS-UI",
  engineVersion: 1,
  profile: { ...profile, componentStyles: { "unknown-component": ":scope { color: red; }" } }
})), /Componente desconhecido/);
assert.throws(() => importDesignTheme(JSON.stringify({
  format: DESIGN_THEME_PACKAGE_FORMAT,
  engine: "NEXUS-UI",
  engineVersion: 2,
  profile
})), /versão mais recente/);
assert.throws(() => importDesignTheme(JSON.stringify({
  format: DESIGN_THEME_PACKAGE_FORMAT,
  engine: "NEXUS-UI",
  engineVersion: "unknown",
  profile
})), /Versão do motor visual NEXUS inválida/);

const legacy = normalizeDesignProfile({
  schemaVersion: 4,
  preset: "nexus-dark",
  name: "Tema legado",
  palette: profile.palette,
  components: profile.components,
  customCss: profile.customCss
});
assert.equal(legacy.name, "Tema legado");
assert.equal(legacy.palette.panel, profile.palette.panel);
assert.equal(legacy.componentStyles.checkbox, "");
assert.equal(legacy.componentOptions.checkbox.variant, "standard");


// NEXUS-DESIGN/5 remains importable after the schema-6 system-component split.
// Sheet component data is preserved; system component data is initialized from
// schema-6 defaults instead of being read from the sheet customization domain.
const {
  systemComponentStyles: _legacySystemStyles,
  systemComponentOptions: _legacySystemOptions,
  ...legacyV5Profile
} = profile;
legacyV5Profile.schemaVersion = 5;
legacyV5Profile.componentStyles = { checkbox: profile.componentStyles.checkbox };
legacyV5Profile.componentOptions = { checkbox: profile.componentOptions.checkbox };
const importedV5 = importDesignProfile({
  format: "NEXUS-DESIGN/5",
  profile: legacyV5Profile
});
assert.equal(importedV5.schemaVersion, 6);
assert.equal(importedV5.componentStyles.checkbox, validateSheetUIComponentCss("checkbox", profile.componentStyles.checkbox).css);
assert.deepEqual(importedV5.componentOptions.checkbox, profile.componentOptions.checkbox);
assert.equal(importedV5.systemComponentStyles.button, "");
assert.equal(importedV5.systemComponentOptions.button.variant, "contained");

// Explicitly exercise the published NEXUS-THEME/1 package contract rather
// than relying only on the exported format constant.
const importedThemeV1 = importDesignTheme(JSON.stringify({
  format: "NEXUS-THEME/1",
  engine: "NEXUS-UI",
  engineVersion: 1,
  name: profile.name,
  profile
}));
assert.equal(importedThemeV1.name, profile.name);
assert.equal(importedThemeV1.systemComponentStyles.button, normalizedSystemCss);

console.log("NEXUS external theme package and component styling contracts: OK");
