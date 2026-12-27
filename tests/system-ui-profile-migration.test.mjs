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
import { projectSystemUIToLegacyOptions } from "../scripts/core/system-ui-profile.js";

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

test("formato 7 e engineVersion 2; formatos antigos continuam importáveis", () => {
  assert.equal(DESIGN_PROFILE_SCHEMA_VERSION, 7);
  assert.equal(DESIGN_PROFILE_FORMAT, "NEXUS-DESIGN/7");
  assert.ok(exportDesignProfile(createDefaultDesignProfile()).includes('"format": "NEXUS-DESIGN/7"'));
  assert.equal(JSON.parse(exportDesignTheme(createDefaultDesignProfile())).engineVersion, 2);
  for (const n of [1, 2, 3, 4, 5, 6]) {
    const imported = importDesignProfile({ format: "NEXUS-DESIGN/" + n, profile: { schemaVersion: n, preset: "nexus-dark", name: "v" + n } });
    assert.equal(imported.schemaVersion, 7);
  }
  assert.throws(() => importDesignProfile({ format: "NEXUS-DESIGN/7", profile: { schemaVersion: 8 } }), /mais recente/);
});

test("temas engineVersion 1 e 2 importam; 3 é recusado", () => {
  const profile = createDefaultDesignProfile();
  for (const engineVersion of [1, 2]) {
    assert.equal(importDesignTheme({ format: DESIGN_THEME_PACKAGE_FORMAT, engine: "NEXUS-UI", engineVersion, name: "T", profile }).name, "T");
  }
  assert.throws(() => importDesignTheme({ format: DESIGN_THEME_PACKAGE_FORMAT, engine: "NEXUS-UI", engineVersion: 3, profile }), /mais recente/);
});

test("v6 → v7: não muta entrada, preserva campos antigos e converte só diferenças de estilo", () => {
  const raw = legacyV6();
  const snapshot = JSON.stringify(raw);
  const result = migrateDesignProfile(raw);
  assert.equal(JSON.stringify(raw), snapshot);
  assert.equal(result.fromVersion, 6);
  assert.equal(result.migrated, true);
  const p = result.profile;
  assert.equal(p.schemaVersion, 7);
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
    assert.equal(p.schemaVersion, 7);
  }
  const defaults = normalizeDesignProfile(createDefaultDesignProfile());
  assert.deepEqual(defaults.systemUI.components, {});
  assert.deepEqual(defaults.systemUI.families, {});
});

test("systemUI v7: valida, move inválidos para orphans e mantém família/variante válidas", () => {
  const raw = createDefaultDesignProfile();
  raw.systemUI = {
    families: { actions: { borderRadius: 14, thickness: 2 }, galaxy: { x: 1 } },
    components: {
      button: { props: { color: "pink", minHeight: 40, disabled: true }, variants: { text: { props: { borderRadius: 2 } }, fancy: { props: { color: "error" } } } },
      alien: { props: { a: 1 } }
    },
    orphans: {}, unknown: { note: "keep" }
  };
  // Writers of systemUI must keep the legacy fields consistent (legacy wins while the legacy Studio exists).
  raw.systemComponentOptions = projectSystemUIToLegacyOptions(raw);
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

test("coexistência: legado vence — editar e voltar ao padrão pelo Estúdio legado cria e remove o override", () => {
  let d = createDefaultDesignProfile();
  d.systemComponentOptions.button.borderRadius = 12;
  d = normalizeDesignProfile(d);
  assert.equal(d.systemUI.components.button.props.borderRadius, 12);
  d.systemComponentOptions.button.borderRadius = 8;
  d = normalizeDesignProfile(d);
  assert.deepEqual(d.systemUI.components, {});
  // a family override is untouched by legacy edits of the same component
  d.systemUI.families.actions = { borderRadius: 20 };
  d.systemComponentOptions.button.minHeight = 50;
  d = normalizeDesignProfile(d);
  assert.deepEqual(d.systemUI.families, { actions: { borderRadius: 20 } });
  assert.deepEqual(d.systemUI.components.button.props, { minHeight: 50 });
  // override explícito igual ao padrão continua override
  d.systemUI.components.button.props.color = "primary";
  d.systemComponentOptions = projectSystemUIToLegacyOptions(d);
  assert.equal(normalizeDesignProfile(d).systemUI.components.button.props.color, "primary");
  // um systemUI sem projeção legada é sobrescrito pelo legado (documentado)
  const stale = createDefaultDesignProfile();
  stale.systemUI.components.card = { props: { padding: 30 }, variants: {} };
  assert.equal(normalizeDesignProfile(stale).systemUI.components.card, undefined);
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
