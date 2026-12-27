import test from "node:test";
import assert from "node:assert/strict";
import {
  DESIGN_PROFILE_SCHEMA_VERSION, DESIGN_PROFILE_FORMAT, DESIGN_THEME_PACKAGE_FORMAT, DESIGN_COMPONENT_CATEGORIES,
  createDefaultDesignProfile, normalizeDesignProfile, migrateDesignProfile, exportDesignProfile, importDesignProfile,
  exportDesignTheme, importDesignTheme, applyDesignPreset
} from "../scripts/core/design-profile.js";
import { validateDesignCss, validateSheetUIComponentCss } from "../scripts/core/design-custom-css.js";
import { validateSystemUIComponentCss } from "../scripts/core/system-ui-custom-css.js";
import { resolveSystemUIProp } from "../scripts/core/system-ui-resolver.js";
import { SYSTEM_UI_COMPONENTS } from "../scripts/core/system-ui-components.js";

const legacyV6 = () => {
  const p = createDefaultDesignProfile("nexus-dark");
  p.schemaVersion = 6; delete p.systemUI;
  p.name = "Antigo";
  p.components.buttons.background = "#112233";
  p.customCss.panels = ":scope { animation-name: nexus-pulse; }";
  p.componentStyles.checkbox = ":scope { animation-name: nexus-pulse; }";
  p.componentOptions.checkbox = { variant: "outlined", size: "large" };
  p.systemComponentStyles.button = ":scope { letter-spacing: 1px; }";
  p.systemComponentOptions.button.color = "error";
  p.systemComponentOptions.button.borderRadius = 12;
  p.systemComponentOptions.button.disabled = true;
  p.systemComponentOptions.ghost = { color: "x" };
  p.systemComponentOptions.card.removedProp = 5;
  p.systemComponentOptions.badge.size = "huge";
  p.customField = { keep: [1, 2] };
  return p;
};

test("formato 8 e engineVersion 2; formatos antigos continuam importáveis", () => {
  assert.equal(DESIGN_PROFILE_SCHEMA_VERSION, 8);
  assert.equal(DESIGN_PROFILE_FORMAT, "NEXUS-DESIGN/8");
  assert.ok(exportDesignProfile(createDefaultDesignProfile()).includes('"format": "NEXUS-DESIGN/8"'));
  assert.equal(JSON.parse(exportDesignTheme(createDefaultDesignProfile())).engineVersion, 2);
  for (const n of [1, 2, 3, 4, 5, 6, 7]) {
    const imported = importDesignProfile({ format: "NEXUS-DESIGN/" + n, profile: { schemaVersion: n, preset: "nexus-dark", name: "v" + n } });
    assert.equal(imported.schemaVersion, 8);
  }
  assert.throws(() => importDesignProfile({ format: "NEXUS-DESIGN/8", profile: { schemaVersion: 9 } }), /mais recente/);
});

test("temas engineVersion 1 e 2 importam; 3 é recusado", () => {
  const profile = createDefaultDesignProfile();
  for (const engineVersion of [1, 2]) {
    assert.equal(importDesignTheme({ format: DESIGN_THEME_PACKAGE_FORMAT, engine: "NEXUS-UI", engineVersion, name: "T", profile }).name, "T");
  }
  assert.throws(() => importDesignTheme({ format: DESIGN_THEME_PACKAGE_FORMAT, engine: "NEXUS-UI", engineVersion: 3, profile }), /mais recente/);
});

test("v6 → v8: não muta entrada, preserva campos antigos e converte estilos antes de limpar o legado", () => {
  const raw = legacyV6();
  const snapshot = JSON.stringify(raw);
  const result = migrateDesignProfile(raw);
  assert.equal(JSON.stringify(raw), snapshot);
  assert.equal(result.fromVersion, 6);
  assert.equal(result.migrated, true);
  const p = result.profile;
  assert.equal(p.schemaVersion, 8);
  assert.deepEqual(Object.keys(p.components), Object.keys(DESIGN_COMPONENT_CATEGORIES));
  assert.equal(p.components.buttons.background, "#112233");
  assert.equal(p.customCss.panels, validateDesignCss(":scope { animation-name: nexus-pulse; }").css);
  assert.equal(p.systemComponentStyles.button, validateSystemUIComponentCss("button", ":scope { letter-spacing: 1px; }").css);
  assert.ok(p.systemComponentStyles.button.includes("letter-spacing"));
  assert.equal(p.systemComponentOptions.button.disabled, true, "behavior permanece no campo legado");
  assert.deepEqual(p.systemUI.components.button, { props: { color: "error", borderRadius: 12 }, variants: {} });
  assert.equal(p.systemUI.components.button.props.disabled, undefined);
  assert.equal(resolveSystemUIProp(p.systemUI, "button", "color").origin, "component");
  assert.equal(resolveSystemUIProp(p.systemUI, "button", "minHeight").origin, "default");
});

test("dados desconhecidos, removidos ou inválidos são preservados e diagnosticados", () => {
  const { profile, diagnostics } = migrateDesignProfile(legacyV6());
  assert.deepEqual(profile.systemUI.orphans.components.ghost, { options: { color: "x" } });
  assert.deepEqual(profile.systemUI.orphans.props.card, { removedProp: 5 });
  assert.deepEqual(profile.systemUI.orphans.props.badge, { size: "huge" });
  assert.deepEqual(profile.systemUI.unknown.profile.customField, { keep: [1, 2] });
  const codes = diagnostics.map(d => d.code);
  for (const code of ["unknown-component", "unknown-prop", "invalid-value", "unknown-top-level"]) assert.ok(codes.includes(code), code);
});

test("idempotência e round-trip preservam tudo, inclusive desconhecidos", () => {
  const first = migrateDesignProfile(legacyV6()).profile;
  assert.deepEqual(normalizeDesignProfile(first), first);
  assert.deepEqual(normalizeDesignProfile(normalizeDesignProfile(first)), first);
  const round = importDesignProfile(exportDesignProfile(first));
  assert.deepEqual(round, first);
  const viaTheme = importDesignTheme(exportDesignTheme(first));
  assert.deepEqual(viaTheme.systemUI, first.systemUI);
});

test("perfis incompletos e lixo não quebram; padrão não cria overrides", () => {
  for (const raw of [null, undefined, "x", 5, [], {}, { schemaVersion: 6 }, { schemaVersion: 7, systemUI: 5 }, { systemUI: { components: { button: 3 }, families: [] } }]) {
    const p = normalizeDesignProfile(raw);
    assert.equal(p.schemaVersion, 8);
  }
  const defaults = normalizeDesignProfile(createDefaultDesignProfile());
  assert.deepEqual(defaults.systemUI.components, {});
  assert.deepEqual(defaults.systemUI.families, {});
  for (const [id, definition] of Object.entries(SYSTEM_UI_COMPONENTS)) {
    for (const [key, schema] of Object.entries(definition.props)) {
      if (schema.role === "style") assert.equal(Object.hasOwn(defaults.systemComponentOptions[id], key), false, id + "." + key + " visual option must not be duplicated");
    }
  }
});

test("systemUI v8: valida, move inválidos para orphans e mantém família/variante válidas", () => {
  const raw = createDefaultDesignProfile();
  raw.systemUI = {
    families: { actions: { borderRadius: 14, thickness: 2 }, galaxy: { x: 1 } },
    components: {
      button: { props: { color: "pink", minHeight: 40, disabled: true }, variants: { text: { props: { borderRadius: 2 } }, fancy: { props: { color: "error" } } } },
      alien: { props: { a: 1 } }
    },
    orphans: {}, unknown: { note: "keep" }
  };
  const p = normalizeDesignProfile(raw);
  assert.deepEqual(p.systemUI.families, { actions: { borderRadius: 14 } });
  assert.deepEqual(p.systemUI.components.button, { props: { minHeight: 40 }, variants: { text: { props: { borderRadius: 2 } } } });
  assert.deepEqual(p.systemUI.orphans.components.alien, { props: { a: 1 } });
  assert.deepEqual(p.systemUI.orphans.families.galaxy, { x: 1 });
  assert.equal(p.systemUI.orphans.props.button.color, "pink");
  assert.equal(p.systemUI.orphans.props.button.disabled, true);
  assert.equal(p.systemUI.orphans.props["family:actions"].thickness, 2);
  assert.deepEqual(p.systemUI.orphans.variants.button.fancy, { props: { color: "error" } });
  assert.equal(p.systemUI.unknown.note, "keep");
  assert.deepEqual(normalizeDesignProfile(p), p);
});

test("migração schema 7 → 8: systemUI prevalece, estilos duplicados saem e comportamentos ficam", () => {
  const raw = createDefaultDesignProfile();
  raw.schemaVersion = 7;
  raw.systemUI.components.button = { props: { borderRadius: 14 }, variants: {} };
  raw.systemComponentOptions.button.borderRadius = 3;
  raw.systemComponentOptions.button.disabled = true;
  const result = migrateDesignProfile(raw);
  assert.equal(result.fromVersion, 7);
  assert.equal(result.migrated, true);
  assert.equal(result.profile.schemaVersion, 8);
  assert.equal(result.profile.systemUI.components.button.props.borderRadius, 14);
  assert.equal(Object.hasOwn(result.profile.systemComponentOptions.button, "borderRadius"), false);
  assert.equal(result.profile.systemComponentOptions.button.disabled, true);
  assert.equal(normalizeDesignProfile(result.profile).systemUI.components.button.props.borderRadius, 14);
});

test("integridade da ficha: componentOptions, componentStyles e components não mudam", () => {
  const raw = legacyV6();
  const p = normalizeDesignProfile(raw);
  const base = normalizeDesignProfile({ ...raw, schemaVersion: 6 });
  assert.deepEqual(p.componentOptions, base.componentOptions);
  assert.deepEqual(p.componentStyles, base.componentStyles);
  assert.deepEqual(p.components, base.components);
  assert.equal(p.componentOptions.checkbox.variant, "outlined");
  assert.equal(p.componentStyles.checkbox, validateSheetUIComponentCss("checkbox", ":scope { animation-name: nexus-pulse; }").css);
  assert.ok(p.componentStyles.checkbox.includes("nexus-pulse"));
  assert.equal("systemUI" in p.componentOptions, false);
});

test("applyDesignPreset preserva overrides systemUI", () => {
  const p = migrateDesignProfile(legacyV6()).profile;
  const next = applyDesignPreset(p, "style-cyberpunk");
  assert.deepEqual(next.systemUI, p.systemUI);
});

test("tamanho: perfil padrão continua dentro do limite de importação", () => {
  assert.ok(exportDesignProfile(createDefaultDesignProfile()).length < 64 * 1024);
});
