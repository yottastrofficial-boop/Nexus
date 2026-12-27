// E1b: the adapter consumes the E1a resolver (single source of truth) and keeps legacy options working.
import test from "node:test";
import assert from "node:assert/strict";
import { createDefaultDesignProfile, normalizeDesignProfile } from "../scripts/core/design-profile.js";
import { projectSystemUIToLegacyOptions } from "../scripts/core/system-ui-profile.js";
import { setSystemUIOverride, clearSystemUIOverride, resetSystemUILevel, resolveSystemUIComponent } from "../scripts/core/system-ui-resolver.js";
import { getEffectiveSystemUIOptions } from "../scripts/core/system-ui-adapter.js";
import { installAdapter, createFakeNode } from "./helpers/system-ui-adapter-matrix.mjs";

const apply = (design, profile, id, dataset = {}) => {
  design.preview(profile);
  const node = createFakeNode({ nexusSystemUi: id, ...dataset });
  design.applySystemUIOptionsTo({ matches: () => false, querySelectorAll: () => [node] });
  return node;
};
const withDesign = fn => async () => { const design = installAdapter(); try { await fn(design); } finally { design.uninstall(); } };
const profileWith = mutate => { const p = createDefaultDesignProfile(); mutate(p); return normalizeDesignProfile(p); };
const sync = p => { p.systemComponentOptions = projectSystemUIToLegacyOptions(p); return normalizeDesignProfile(p); };

test("1. só padrão do catálogo", withDesign(design => {
  const node = apply(design, createDefaultDesignProfile(), "button");
  assert.equal(node.style.borderRadius, "8px");
  assert.equal(node.style.minHeight, "36px");
}));

test("2. raio global é aplicado ao Button piloto, não aos outros componentes ainda", withDesign(design => {
  const node = apply(design, profileWith(p => { p.layout.radius = "sharp"; }), "button");
  assert.equal(node.style.borderRadius, "2px");
  assert.equal(apply(design, profileWith(p => { p.layout.radius = "sharp"; }), "icon-button").style.borderRadius, "8px");
}));

test("3. valor de família atinge a família e só ela", withDesign(design => {
  const profile = profileWith(p => { p.systemUI.families.actions = { borderRadius: 20 }; });
  assert.equal(apply(design, profile, "button").style.borderRadius, "20px");
  assert.equal(apply(design, profile, "icon-button").style.borderRadius, "20px");
  assert.equal(apply(design, profile, "card").style.custom.get("--nexus-system-ui-radius"), "8px");
}));

test("4. valor de componente (via Estúdio legado) e 6. específico vence o geral", withDesign(design => {
  const profile = profileWith(p => { p.systemUI.families.actions = { borderRadius: 20 }; p.systemComponentOptions.button.borderRadius = 3; });
  assert.equal(apply(design, profile, "button").style.borderRadius, "3px");
  assert.equal(apply(design, profile, "icon-button").style.borderRadius, "20px");
}));

test("5. valor de variante vence componente, só na variante ativa", withDesign(design => {
  const make = variant => profileWith(p => {
    p.systemComponentOptions.button.borderRadius = 12;
    p.systemComponentOptions.button.variant = variant;
    p.systemUI.components.button = { props: { borderRadius: 12 }, variants: { outlined: { props: { borderRadius: 2 } } } };
  });
  assert.equal(apply(design, make("outlined"), "button").style.borderRadius, "2px");
  assert.equal(apply(design, make("text"), "button").style.borderRadius, "12px");
}));

test("7. alterar o nível geral não apaga o override específico", withDesign(design => {
  let profile = profileWith(p => { p.systemComponentOptions.button.color = "success"; });
  profile = normalizeDesignProfile({ ...profile, systemUI: { ...profile.systemUI, families: { actions: { color: "error" } } } });
  assert.equal(apply(design, profile, "button").dataset.color, "success");
  assert.equal(apply(design, profile, "icon-button").dataset.color, "error");
}));

test("8/9. restaurar propriedade e nível (helpers puros + projeção legada)", withDesign(design => {
  let profile = createDefaultDesignProfile();
  profile.systemUI = setSystemUIOverride(profile.systemUI, { level: "component", componentId: "button" }, "borderRadius", 14);
  profile = sync(profile);
  assert.equal(apply(design, profile, "button").style.borderRadius, "14px");
  profile.systemUI = clearSystemUIOverride(profile.systemUI, { level: "component", componentId: "button" }, "borderRadius");
  profile = sync(profile);
  assert.equal(apply(design, profile, "button").style.borderRadius, "8px");
  profile.systemUI = setSystemUIOverride(setSystemUIOverride(profile.systemUI, { level: "component", componentId: "button" }, "borderRadius", 5), { level: "component", componentId: "button" }, "minHeight", 50);
  profile = sync(profile);
  assert.equal(apply(design, profile, "button").style.minHeight, "50px");
  profile.systemUI = resetSystemUILevel(profile.systemUI, { level: "component", componentId: "button" });
  profile = sync(profile);
  const node = apply(design, profile, "button");
  assert.deepEqual([node.style.borderRadius, node.style.minHeight], ["8px", "36px"]);
}));

test("10. comportamento fora da cascata: opções efetivas só recebem estilo do resolvedor", () => {
  const profile = profileWith(p => { p.systemComponentOptions.button.disabled = true; p.systemUI.components.button = { props: { disabled: false, borderRadius: 4 }, variants: {} }; });
  const effective = getEffectiveSystemUIOptions(profile, "button");
  assert.equal(effective.disabled, true, "behavior vem do campo legado");
  assert.equal(profile.systemUI.orphans.props.button.disabled, false, "behavior em systemUI vai para orphans");
  const resolved = resolveSystemUIComponent(profile.systemUI, "button");
  assert.equal("disabled" in resolved.values, false);
});

test("11/12. propriedade e componente desconhecidos: preservados, nunca aplicados", withDesign(design => {
  const profile = profileWith(p => {
    p.systemUI.components.button = { props: { glow: 9 }, variants: {} };
    p.systemUI.components.ghost = { props: { color: "error" }, variants: {} };
  });
  assert.equal(profile.systemUI.orphans.props.button.glow, 9);
  assert.deepEqual(profile.systemUI.orphans.components.ghost, { props: { color: "error" }, variants: {} });
  const node = apply(design, profile, "ghost");
  assert.deepEqual(node.dataset, { nexusSystemUi: ["ghost"][0] });
  assert.equal(getEffectiveSystemUIOptions(profile, "button").glow, undefined);
}));

test("pré-visualização e aplicação real resolvem o mesmo valor de estilo", withDesign(design => {
  const profile = profileWith(p => { p.systemUI.families.surfaces = { borderRadius: 18, padding: 22 }; });
  const live = apply(design, profile, "panel");
  const preview = apply(design, profile, "panel", { nexusSystemUiPreview: "true" });
  assert.equal(live.style.custom.get("--nexus-system-ui-radius"), preview.style.custom.get("--nexus-system-ui-radius"));
  assert.equal(live.style.custom.get("--nexus-system-ui-radius"), "18px");
  assert.equal(preview.style.custom.get("--nexus-surface-padding"), "22px");
  assert.equal(live.style.custom.get("--nexus-system-ui-padding"), "22px");
}));

test("nós estáticos e controles reais mantêm o próprio estado", withDesign(design => {
  const profile = profileWith(p => { p.systemComponentOptions.button.disabled = true; p.systemComponentOptions.button.variant = "outlined"; });
  assert.equal(apply(design, profile, "button", { nexusSystemUiStatic: "true", variant: "keep" }).dataset.variant, "keep");
  assert.equal(apply(design, profile, "button").disabled, false);
}));

test("integridade da ficha: componentOptions/componentStyles intactos após adaptador e salvamento", withDesign(async design => {
  const profile = createDefaultDesignProfile();
  profile.componentOptions.checkbox = { variant: "outlined", size: "large" };
  profile.componentStyles.checkbox = ":scope { animation-name: nexus-pulse; }";
  const normalized = normalizeDesignProfile(profile);
  const before = JSON.stringify([normalized.componentOptions, normalized.componentStyles, normalized.components]);
  profile.systemComponentOptions.button.borderRadius = 3;
  profile.systemUI.families.actions = { borderRadius: 20 };
  const next = normalizeDesignProfile(profile);
  for (const id of ["button", "card", "tabs", "window"]) apply(design, next, id);
  apply(design, next, "button", { nexusSystemUiPreview: "true" });
  await design.saveProfile(next, "world");
  const saved = design.getProfile("world");
  assert.equal(JSON.stringify([saved.componentOptions, saved.componentStyles, saved.components]), before);
  assert.equal("systemUI" in saved.componentOptions, false);
}));

test("nós da ficha (data-nexus-ui-type) não são tocados pelo adaptador do sistema", withDesign(design => {
  const sheetNode = createFakeNode({ nexusUiType: "checkbox", variant: "standard" });
  const before = sheetNode.snapshot();
  design.preview(createDefaultDesignProfile());
  design.applySystemUIOptionsTo({ matches: () => false, querySelectorAll: selector => selector === "[data-nexus-system-ui]" ? [] : [sheetNode] });
  assert.equal(sheetNode.snapshot(), before);
}));
