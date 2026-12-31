// The customization cascade (family > component > global > default) must reach the GLOBAL buttons, fields and menus
// (Foundry windows, sheets, panels and the sidebar), not only elements marked data-nexus-system-ui.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createDefaultDesignProfile, normalizeDesignProfile, profileToThemeLayout } from "../scripts/core/design-profile.js";
import { getSystemUIThemeTokens, SYSTEM_UI_THEME_TOKENS, setSystemUIOverride } from "../scripts/core/system-ui-resolver.js";
import { applyThemeTokens } from "../scripts/core/theme.js";

const withOverride = (target, prop, value, profile = createDefaultDesignProfile()) =>
  normalizeDesignProfile({ ...profile, systemUI: setSystemUIOverride(normalizeDesignProfile(profile).systemUI, target, prop, value) });
const fakeElement = () => { const props = {}; return { props, style: { setProperty: (k, v) => { props[k] = v; }, getPropertyValue: k => props[k] ?? "" }, dataset: {}, classList: { add() {}, remove() {}, contains: () => false } }; };

test("sem personalização, nenhum token muda a aparência atual (todos caem no fallback do CSS)", () => {
  const tokens = getSystemUIThemeTokens(normalizeDesignProfile(createDefaultDesignProfile()));
  assert.deepEqual(Object.keys(tokens).sort(), Object.keys(SYSTEM_UI_THEME_TOKENS).sort());
  for (const [name, value] of Object.entries(tokens)) assert.equal(value, "initial", name);
});

test("o raio do Button definido na família Ações chega aos botões globais; a altura não é um token global", () => {
  const profile = withOverride({ level: "family", familyId: "actions" }, "borderRadius", 3);
  assert.equal(getSystemUIThemeTokens(profile)["--nexus-ui-button-radius"], "3px");
  // A altura do Button não é global: botões de ícone e controles especializados têm dimensões próprias (etapa própria).
  assert.equal(Object.hasOwn(getSystemUIThemeTokens(withOverride({ level: "family", familyId: "actions" }, "minHeight", 44)), "--nexus-ui-button-height"), false);
  assert.doesNotMatch(readFileSync(new URL("../styles/nexus-design-system.css", import.meta.url), "utf8"), /--nexus-ui-button-height/);
});

test("o componente vence a família e a variante nunca altera botões globais", () => {
  let profile = withOverride({ level: "family", familyId: "actions" }, "borderRadius", 3);
  profile = withOverride({ level: "component", componentId: "button" }, "borderRadius", 10, profile);
  assert.equal(getSystemUIThemeTokens(profile)["--nexus-ui-button-radius"], "10px");
  const variantOnly = withOverride({ level: "variant", componentId: "button", variant: "outlined" }, "borderRadius", 1);
  assert.equal(getSystemUIThemeTokens(variantOnly)["--nexus-ui-button-radius"], "initial");
});

test("campos, seletores, painéis e menus seguem seus próprios componentes", () => {
  let profile = withOverride({ level: "component", componentId: "text-field" }, "borderRadius", 2);
  profile = withOverride({ level: "component", componentId: "select" }, "borderRadius", 4, profile);
  profile = withOverride({ level: "component", componentId: "panel" }, "borderRadius", 12, profile);
  profile = withOverride({ level: "component", componentId: "menu" }, "itemHeight", 28, profile);
  profile = withOverride({ level: "component", componentId: "menu" }, "minWidth", 220, profile);
  const tokens = getSystemUIThemeTokens(profile);
  assert.equal(tokens["--nexus-ui-field-radius"], "2px");
  assert.equal(tokens["--nexus-ui-select-radius"], "4px");
  assert.equal(tokens["--nexus-ui-panel-radius"], "12px");
  assert.equal(tokens["--nexus-menu-item-height"], "28px");
  assert.equal(tokens["--nexus-menu-min-width"], "220px");
});

test("applyThemeTokens grava os tokens e os devolve ao fallback quando a personalização é removida", () => {
  const el = fakeElement();
  applyThemeTokens(el, profileToThemeLayout(withOverride({ level: "family", familyId: "actions" }, "borderRadius", 3)));
  assert.equal(el.props["--nexus-ui-button-radius"], "3px");
  applyThemeTokens(el, profileToThemeLayout(createDefaultDesignProfile()));
  assert.equal(el.props["--nexus-ui-button-radius"], "initial", "sem valor residual");
});

test("valores inseguros no layout nunca viram token", () => {
  const el = fakeElement();
  applyThemeTokens(el, { systemUITokens: { "--nexus-ui-button-radius": "3px; background:red", "--evil": "1px", "--nexus-menu-item-height": "28px" } });
  assert.equal(el.props["--nexus-ui-button-radius"], undefined);
  assert.equal(el.props["--evil"], undefined);
  assert.equal(el.props["--nexus-menu-item-height"], "28px");
});

test("o CSS global (botões, campos, menus e barra lateral) consome os tokens com fallback", () => {
  const css = readFileSync(new URL("../styles/nexus-design-system.css", import.meta.url), "utf8");
  for (const name of Object.keys(SYSTEM_UI_THEME_TOKENS)) assert.match(css, new RegExp(`var\\(${name},`), `${name} é consumido`);
  const chat = css.slice(css.indexOf("#sidebar #chat .chat-log :is(.chat-message, .message)"));
  assert.match(chat.slice(0, 700), /border-radius:\s*var\(--nexus-ui-panel-radius,/, "as mensagens do chat da barra lateral seguem o painel");
  assert.match(css, /#sidebar \.tab\.sidebar-tab\.nexus-themed-application/, "as abas da barra lateral são aplicações NEXUS e recebem a regra global de botões");
});
