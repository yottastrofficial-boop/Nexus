// Structure (container, border, tab style): family-level defaults that need no variant.
import { renderPreviewHtml } from "./helpers/preview-structure.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { createDefaultDesignProfile, normalizeDesignProfile } from "../scripts/core/design-profile.js";
import { createEmptySystemUI, resolveSystemUIProp, setSystemUIOverride } from "../scripts/core/system-ui-resolver.js";
import { SYSTEM_UI_COMPONENTS, SYSTEM_UI_STRUCTURE_CONTROLS, resolveSystemUIButtonStructure } from "../scripts/core/system-ui-components.js";
import { generateSystemUIButtonCode } from "../scripts/core/system-ui-button-code.js";
import { generateSystemUIComponentCode } from "../scripts/core/system-ui-component-code.js";
import { installAdapter } from "./helpers/system-ui-adapter-matrix.mjs";

const withFamily = (familyId, prop, value) => {
  const base = normalizeDesignProfile(createDefaultDesignProfile());
  return normalizeDesignProfile({ ...base, systemUI: setSystemUIOverride(createEmptySystemUI(), { level: "family", familyId }, prop, value) });
};

test("os controles de estrutura apontam para props visuais reais da família", () => {
  for (const [familyId, prop] of SYSTEM_UI_STRUCTURE_CONTROLS) {
    const owners = Object.values(SYSTEM_UI_COMPONENTS).filter(def => def.category === familyId && def.props[prop]);
    assert.ok(owners.length > 0, `${familyId}.${prop}`);
    assert.ok(owners.every(def => def.props[prop].role === "style" && def.props[prop].group === "structure"));
  }
});

test("estrutura do botão: auto segue a variante; container/border explícitos a sobrescrevem", () => {
  assert.deepEqual({ ...resolveSystemUIButtonStructure({ variant: "contained" }) }, { filled: true, solid: true });
  assert.deepEqual({ ...resolveSystemUIButtonStructure({ variant: "outlined" }) }, { filled: false, solid: true });
  assert.deepEqual({ ...resolveSystemUIButtonStructure({ variant: "text" }) }, { filled: false, solid: false });
  assert.deepEqual({ ...resolveSystemUIButtonStructure({ variant: "text", container: "filled", border: "solid" }) }, { filled: true, solid: true });
  assert.deepEqual({ ...resolveSystemUIButtonStructure({ variant: "contained", container: "none", border: "none" }) }, { filled: false, solid: false });
});

test("o padrão de família vale para Button e Botão de ícone; componente e variante ainda sobrescrevem", () => {
  const profile = withFamily("actions", "container", "none");
  for (const id of ["button", "icon-button"]) {
    const resolved = resolveSystemUIProp(profile.systemUI, id, "container");
    assert.deepEqual([resolved.value, resolved.origin], ["none", "family"], id);
  }
  const override = setSystemUIOverride(profile.systemUI, { level: "component", componentId: "button", familyId: "actions" }, "container", "filled");
  assert.equal(resolveSystemUIProp(override, "button", "container").value, "filled");
  assert.equal(resolveSystemUIProp(override, "icon-button", "container").value, "none");
});

test("o código do Button reflete contêiner e borda independentemente da variante", () => {
  const css = profile => generateSystemUIButtonCode(profile).css;
  const textButton = normalizeDesignProfile({ ...withFamily("actions", "container", "filled"), systemComponentOptions: { button: { variant: "text" } } });
  assert.match(css(textButton), /background: var\(--nexus-highlight-color[^;]*;/, "text + contêiner preenchido ganha fundo (primário = destaque)");
  const contained = normalizeDesignProfile({ ...withFamily("actions", "container", "none"), systemComponentOptions: { button: { variant: "contained" } } });
  assert.match(css(contained), /background: transparent;/);
  const noBorder = normalizeDesignProfile({ ...withFamily("actions", "border", "none"), systemComponentOptions: { button: { variant: "outlined" } } });
  assert.match(css(noBorder), /border: 1px solid transparent;/);
  assert.match(generateSystemUIButtonCode(noBorder).html, /data-border="none"/);
});

test("o adaptador só escreve estrutura quando difere do padrão e remove ao restaurar", async () => {
  const design = installAdapter();
  // O código genérico parte da prévia real do componente.
  const attr = async (profile, id) => generateSystemUIComponentCode(profile, id, { markup: await renderPreviewHtml(id, profile) }).html;
  try {
    const base = normalizeDesignProfile(createDefaultDesignProfile());
    assert.doesNotMatch(await attr(base, "icon-button"), /data-container|data-border/);
    assert.doesNotMatch(await attr(base, "tabs"), /data-tab-style/);
    assert.match(await attr(withFamily("actions", "border", "solid"), "icon-button"), /data-border="solid"/);
    for (const style of ["pill", "box", "plain"]) assert.match(await attr(withFamily("navigation", "tabStyle", style), "tabs"), new RegExp(`data-tab-style="${style}"`));
    assert.doesNotMatch(await attr(withFamily("navigation", "tabStyle", "underline"), "tabs"), /data-tab-style/);
  } finally { design.uninstall(); }
});
