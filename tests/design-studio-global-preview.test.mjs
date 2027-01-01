// Integration: the Studio's GLOBAL controls (palette, typography, radius, density) reach what the preview renders.
// Real Studio class + real design service (installAdapter) + real adapter + real generator, no browser:
// controls are driven through the Studio's own input listener, and the result is checked as RESOLVED values
// (tokens resolved through var() chains, CSS rules of the preview, generated code) — not just "a token exists".
// Painted pixels in Foundry 14.360 remain a manual homologation step.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createDesignStudioApplicationClass } from "../scripts/apps/design-studio.js";
import { createDefaultDesignProfile, normalizeDesignProfile } from "../scripts/core/design-profile.js";
import { generateSystemUIComponentCode } from "../scripts/core/system-ui-component-code.js";
import { installAdapter } from "./helpers/system-ui-adapter-matrix.mjs";
import { renderPreviewHtml } from "./helpers/preview-structure.mjs";

const quality = readFileSync(new URL("../styles/nexus-actor-sheet-quality.css", import.meta.url), "utf8");
class FakeBase { async _prepareContext() { return {}; } async _onRender() {} }

function setup() {
  const real = installAdapter();
  const profile = normalizeDesignProfile(createDefaultDesignProfile());
  const design = new Proxy(real, { get: (target, key) => ({ getProfile: () => profile, saveProfile: async () => {}, canEditScope: () => true, getEffectiveTheme: () => ({ profile }), getPolicy: () => ({}), getTargets: () => [] })[key] ?? target[key] });
  const Studio = createDesignStudioApplicationClass({ ApplicationV2: FakeBase, HandlebarsApplicationMixin: Base => Base, design, renderTemplate: async () => "" });
  const app = Object.create(Studio.prototype);
  Object.assign(app, { _draft: profile, _target: "world", _selectedComponentType: "card", _selectedCustomization: "palette", _systemUILevel: "component", _systemUIVariant: "outlined", _previewVariants: {}, _dirtyFlag: false });
  app.render = async () => {};
  const listeners = [];
  app.element = { addEventListener: (type, callback) => listeners.push({ type, callback }), querySelectorAll: () => [], querySelector: () => null, contains: () => true };
  const ready = Studio.prototype._onRender.call(app, {}, {});
  // The Studio's own handler for [data-design-path] controls.
  const input = async (path, value, type = "text") => {
    await ready;
    const control = { dataset: { designPath: path }, value, type };
    for (const listener of listeners.filter(item => item.type === "input")) listener.callback({ target: { closest: selector => (selector === "[data-design-path]" ? control : null) } });
  };
  const tokens = () => Object.fromEntries([...real.rootStyle.custom, ...Object.entries(real.rootStyle).filter(([, v]) => typeof v === "string")]);
  return { real, app, input, tokens, Studio };
}

/** Resolves var(--x, fallback) chains against the root tokens, like the browser would. */
function resolveVars(value, tokens, depth = 0) {
  if (depth > 8) return value;
  return String(value).replace(/var\(\s*(--[\w-]+)\s*(?:,\s*((?:[^()]|\([^()]*\))*))?\)/g, (_, name, fallback) => (name in tokens ? resolveVars(tokens[name], tokens, depth + 1) : resolveVars(fallback ?? "", tokens, depth + 1)));
}
const declaration = (css, property, selector = "") => new RegExp(`${selector}[^{]*\\{[^}]*?${property}:\\s*([^;}]+)`).exec(css)?.[1]?.trim();
const generated = async (app, id) => {
  const profile = app._viewProfile();
  return generateSystemUIComponentCode(profile, id, { markup: await renderPreviewHtml(id, profile) });
};

test("paleta: o controle global de destaque muda o token e a cor primária que o código/prévia do Button resolvem", async () => {
  const { app, input, tokens, real } = setup();
  const before = (await generated(app, "button")).css;
  assert.equal(resolveVars(declaration(before, "background"), tokens()).trim(), "#68c5d8", "cor padrão do perfil: primário usa o destaque ciano");
  await input("palette.highlight", "#00ff00", "color");
  assert.equal(app._dirty, true);
  assert.equal(tokens()["--nexus-highlight-color"], "#00ff00");
  const after = (await generated(app, "button")).css;
  assert.equal(resolveVars(declaration(after, "background"), tokens()).trim(), "#00ff00", "o fundo renderizado do botão é a nova cor");
  assert.equal(resolveVars(declaration(after, "border"), tokens()).includes("#00ff00"), true);
  real.clearPreview();
  assert.equal(tokens()["--nexus-highlight-color"], "#68c5d8", "cancelar a prévia devolve a paleta salva");
});

test("tipografia: o tamanho base chega à fonte renderizada da prévia", async () => {
  const { input, tokens } = setup();
  const rule = declaration(quality, "font-size", "html\\.nexus-design-system \\.nexus-design-component-preview,\\s*html\\.nexus-design-system \\.nexus-design-component-preview \\[data-nexus-system-ui\\]");
  assert.equal(resolveVars(rule, tokens()), "13px", "tamanho padrão do perfil");
  await input("typography.baseSize", "18", "range");
  assert.equal(tokens()["--nexus-font-size"], "18px");
  assert.equal(resolveVars(rule, tokens()), "18px", "a prévia renderiza com o novo tamanho");
  const family = declaration(quality, "font-family", "html\\.nexus-design-system \\.nexus-design-component-preview,\\s*html\\.nexus-design-system \\.nexus-design-component-preview \\[data-nexus-system-ui\\]");
  assert.match(family, /^var\(--nexus-font-ui/, "a família da prévia vem do perfil, não do cromo");
});

test("raio: o controle global chega a todos os componentes que o herdam e não aos que têm raio próprio", async () => {
  const { app, input, tokens } = setup();
  const radii = async () => ({
    button: declaration((await generated(app, "button")).css, "border-radius"),
    panel: declaration((await generated(app, "panel")).css, "--nexus-system-ui-radius"),
    card: declaration((await generated(app, "card")).css, "--nexus-system-ui-radius"),
    field: declaration((await generated(app, "text-field")).css, "border-radius")
  });
  assert.deepEqual(await radii(), { button: "8px", panel: "8px", card: "8px", field: "6px" });
  await input("layout.radius", "sharp");
  assert.equal(tokens()["--nexus-radius-panel"], "0px", "token do tema");
  assert.equal(tokens()["--nexus-radius-small"], "0px", "painéis (tema) e componentes (catálogo) leem o mesmo valor para sharp");
  assert.deepEqual(await radii(), { button: "0px", panel: "0px", card: "0px", field: "6px" });
  await input("layout.radius", "soft");
  assert.deepEqual(await radii(), { button: "5px", panel: "5px", card: "5px", field: "6px" });
});

test("densidade: compacta e espaçosa escalam o espaçamento interno herdado e preservam overrides", async () => {
  const { app, input, tokens } = setup();
  const padding = async id => declaration((await generated(app, id)).css, id === "card" ? "--nexus-surface-padding" : "--nexus-system-ui-chip-padding");
  assert.ok([undefined, "1"].includes(tokens()["--nexus-density-scale"]), "densidade confortável é a escala neutra");
  const base = { card: await padding("card"), chip: await padding("chip") };
  assert.deepEqual(base, { card: "16px", chip: "8px" });
  await input("layout.density", "compact");
  assert.equal(tokens()["--nexus-density-scale"], "0.88");
  assert.deepEqual({ card: await padding("card"), chip: await padding("chip") }, { card: "14px", chip: "7px" });
  await input("layout.density", "spacious");
  assert.equal(tokens()["--nexus-density-scale"], "1.14");
  assert.deepEqual({ card: await padding("card"), chip: await padding("chip") }, { card: "18px", chip: "9px" });
  // Um override explícito do usuário vence a densidade.
  const { setSystemUIOverride } = await import("../scripts/core/system-ui-resolver.js");
  app._draft.systemUI = setSystemUIOverride(app._draft.systemUI, { level: "component", componentId: "card" }, "padding", 30);
  assert.equal(await padding("card"), "30px");
  await input("layout.density", "comfortable");
  assert.equal(await padding("card"), "30px");
  assert.equal(await padding("chip"), "8px", "voltar a confortável restaura o padrão do catálogo");
});

test("fechar o Estúdio limpa a prévia global", async () => {
  const { app, input, tokens, Studio } = setup();
  await input("palette.button", "#ff00ff", "color");
  assert.equal(tokens()["--nexus-button-color"], "#ff00ff");
  app._previewing = true;
  await Studio.prototype._onClose.call(app, {}).catch(() => {});
  assert.equal(tokens()["--nexus-button-color"], "#2b3743");
});
