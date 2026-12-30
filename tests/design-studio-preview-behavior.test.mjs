// Behavioral coverage of the Studio previews (replaces source-text checks of the same intent).
// For every one of the 26 components: the preview renders its own root; every catalog option (style AND behavior)
// has a visible effect on what the preview/exported code shows; accessibility attributes survive; and the
// adapter's "preview" mode writes state into native controls. Mini-Handlebars subset + generator: no browser.
import test from "node:test";
import assert from "node:assert/strict";
import { SYSTEM_UI_COMPONENTS } from "../scripts/core/system-ui-components.js";
import { createDefaultDesignProfile, normalizeDesignProfile } from "../scripts/core/design-profile.js";
import { setSystemUIOverride } from "../scripts/core/system-ui-resolver.js";
import { generateSystemUIComponentCode } from "../scripts/core/system-ui-component-code.js";
import { renderPreviewHtml, describePreview, parseHtml, walk } from "./helpers/preview-structure.mjs";

const IDS = Object.keys(SYSTEM_UI_COMPONENTS);

function profileWith(id, key, value, extra = {}) {
  const profile = createDefaultDesignProfile();
  profile.systemComponentOptions[id] = { ...profile.systemComponentOptions[id], ...extra };
  const schema = SYSTEM_UI_COMPONENTS[id].props[key];
  if (key && schema?.role === "style") profile.systemUI = setSystemUIOverride(profile.systemUI, { level: "component", componentId: id }, key, value);
  else if (key) profile.systemComponentOptions[id][key] = value;
  return normalizeDesignProfile(profile);
}
const output = async (id, profile) => {
  const code = generateSystemUIComponentCode(profile, id, { markup: await renderPreviewHtml(id, profile) });
  return code.html + "\n/*css*/\n" + code.css;
};
const alternative = (schema, current) => schema.type === "boolean" ? !current
  : schema.type === "enum" ? schema.values.find(value => value !== current)
  : schema.type === "number" ? (current === schema.max ? schema.min : schema.max)
  : schema.type === "color" ? "#123456" : `${current ?? ""}x`;

test("a prévia de cada um dos 26 componentes renderiza a própria raiz com slots", async () => {
  assert.equal(IDS.length, 26);
  for (const id of IDS) {
    const preview = describePreview(await renderPreviewHtml(id), id);
    assert.ok(preview, `${id}: raiz em modo prévia`);
    assert.ok(preview.attributes.class?.includes("nexus-system-") || id === "button", `${id}: classe NEXUS`);
  }
});

test("nenhuma opção do catálogo é um controle morto: alterá-la muda o HTML ou o CSS gerado", async () => {
  // Pré-condições documentadas: o espaçamento do grupo de botões só existe com os botões desconectados;
  // customColor só vale com a cor "custom".
  const PRECONDITIONS = { "button-group:spacing": { attached: false }, "icon-button:customColor": {}, "chip:customColor": {} };
  const dead = [];
  for (const id of IDS) {
    const base = await output(id, profileWith(id));
    for (const [key, schema] of Object.entries(SYSTEM_UI_COMPONENTS[id].props)) {
      const extra = PRECONDITIONS[`${id}:${key}`] ?? {};
      if (key === "customColor") {
        const profile = createDefaultDesignProfile();
        let ui = setSystemUIOverride(profile.systemUI, { level: "component", componentId: id }, "color", "custom");
        ui = setSystemUIOverride(ui, { level: "component", componentId: id }, "customColor", "#123456");
        profile.systemUI = ui;
        const withBase = createDefaultDesignProfile();
        withBase.systemUI = setSystemUIOverride(withBase.systemUI, { level: "component", componentId: id }, "color", "custom");
        if ((await output(id, normalizeDesignProfile(profile))) === (await output(id, normalizeDesignProfile(withBase)))) dead.push(`${id}.${key}`);
        continue;
      }
      const reference = Object.keys(extra).length ? await output(id, profileWith(id, null, null, extra)) : base;
      const changed = await output(id, profileWith(id, key, alternative(schema, extra[key] ?? schema.default), extra));
      if (changed === reference) dead.push(`${id}.${key}`);
    }
  }
  assert.deepEqual(dead, [], "controles sem efeito visível na prévia/código");
});

test("acessibilidade da prévia: nomes acessíveis, papéis e relações ARIA", async () => {
  const attrs = async (id, slot) => {
    const preview = describePreview(await renderPreviewHtml(id), id);
    return slot ? preview.slots.find(item => item.slot === slot)?.attributes : preview.attributes;
  };
  const icon = await attrs("icon-button");
  assert.equal(icon["aria-label"], "Adicionar");
  assert.equal(icon.title, "Adicionar");
  assert.equal((await attrs("button-group"))["role"], "group");
  assert.ok((await attrs("button-group"))["aria-label"]);
  assert.equal((await attrs("slider", "control"))["aria-label"], "Valor");
  assert.equal((await attrs("chip", "control"))["aria-label"], "Selecionar Categoria");
  assert.equal((await attrs("chip", "remove"))["aria-label"], "Remover Categoria");
  assert.equal((await attrs("switch", "control")).role, "switch");
  assert.equal((await attrs("tabs"))["role"], "tablist");
  assert.equal((await attrs("alert"))["role"], "status");
  assert.equal((await attrs("tooltip", "content")).role, "tooltip");
  assert.equal((await attrs("tooltip", "trigger"))["aria-describedby"], (await attrs("tooltip", "content")).id);
  assert.equal((await attrs("popover", "trigger"))["aria-controls"], (await attrs("popover", "surface")).id);
  assert.equal((await attrs("divider"))["role"], "separator");
  assert.ok((await attrs("dialog", "close"))["aria-label"]);
  assert.ok((await attrs("floating-panel"))["aria-label"]);
});

test("estado nos controles nativos: erro vira aria-invalid e desabilitado chega ao controle certo", async () => {
  for (const [id, slot] of [["text-field", "input"], ["textarea", "control"], ["select", "trigger"]]) {
    const html = await renderPreviewHtml(id, profileWith(id, "error", true));
    const control = describePreview(html, id).slots.find(item => item.slot === slot);
    assert.equal(control.attributes["aria-invalid"], "true", `${id}: erro`);
    const code = generateSystemUIComponentCode(profileWith(id, "error", true), id, { markup: html }).html;
    assert.match(code, /aria-invalid="true"/, `${id}: o código exportado também marca o erro`);
  }
  // button-group desabilita todos os botões; os outros componentes só o primeiro controle nativo.
  const group = profileWith("button-group", "disabled", true);
  const markup = await renderPreviewHtml("button-group", group);
  const code = generateSystemUIComponentCode(group, "button-group", { markup }).html;
  assert.equal((code.match(/<button[^>]*\bdisabled\b/g) ?? []).length, 3);
});

test("elementos opcionais respeitam as opções: rodapé do painel, mídia do card, fechar do alerta e texto auxiliar do checkbox", async () => {
  const hidden = async (id, slot, profile) => describePreview(await renderPreviewHtml(id, profile), id).slots.find(item => item.slot === slot)?.attributes.hidden;
  const out = async (id, profile) => generateSystemUIComponentCode(profile, id, { markup: await renderPreviewHtml(id, profile) }).html;
  const slotHidden = (html, slot) => /hidden/.test(new RegExp(`<[^>]*data-nexus-ui-slot="${slot}"[^>]*>`).exec(html)?.[0] ?? "");
  assert.equal(slotHidden(await out("panel", profileWith("panel", "showFooter", false)), "footer"), true);
  assert.equal(slotHidden(await out("panel", profileWith("panel", "showFooter", true)), "footer"), false);
  assert.equal(slotHidden(await out("card", profileWith("card", "showMedia", true)), "media"), false);
  assert.equal(slotHidden(await out("card", profileWith("card", "showMedia", false)), "media"), true);
  assert.equal(slotHidden(await out("alert", profileWith("alert", "showClose", true)), "close"), false);
  assert.equal(slotHidden(await out("alert", profileWith("alert", "showClose", false)), "close"), true);
  assert.equal(slotHidden(await out("checkbox", profileWith("checkbox", "helperText", "Ajuda")), "helper"), false);
  assert.equal(slotHidden(await out("checkbox", profileWith("checkbox", "helperText", "")), "helper"), true);
  assert.match(await out("checkbox", profileWith("checkbox", "helperText", "Ajuda")), />Ajuda<\/small>/);
});

test("abas: selectedIndex move aria-selected e tabindex, e o Studio oferece a opção", async () => {
  const states = async index => {
    const markup = await renderPreviewHtml("tabs", profileWith("tabs", "selectedIndex", index));
    const tabs = [];
    walk(parseHtml(markup), node => { if (node.attributes.role === "tab") tabs.push(node); });
    // A prévia renderizada traz o estado inicial; o adapter (via código gerado) aplica o selectedIndex.
    const html = generateSystemUIComponentCode(profileWith("tabs", "selectedIndex", index), "tabs", { markup }).html;
    const out = [];
    walk(parseHtml(html), node => { if (node.attributes.role === "tab") out.push([node.attributes["aria-selected"], node.attributes.tabindex]); });
    return out;
  };
  const second = await states(1);
  assert.equal(second.length, 4, "quatro abas na prévia");
  assert.deepEqual(second.map(([selected]) => selected), ["false", "true", "false", "false"]);
  assert.deepEqual(second.map(([, tabindex]) => tabindex), ["-1", "0", "-1", "-1"]);
  assert.deepEqual((await states(3)).map(([selected]) => selected), ["false", "false", "false", "true"]);
});

test("menu: showIcons e showDividers escondem os slots correspondentes no código exportado", async () => {
  const slotsHidden = async (key, value, slot) => {
    const profile = profileWith("menu", key, value);
    const html = generateSystemUIComponentCode(profile, "menu", { markup: await renderPreviewHtml("menu", profile) }).html;
    return [...html.matchAll(new RegExp(`<[^>]*data-nexus-ui-slot="${slot}"[^>]*>`, "g"))].map(match => /\bhidden\b/.test(match[0]));
  };
  assert.ok((await slotsHidden("showIcons", false, "leading")).every(Boolean));
  assert.ok((await slotsHidden("showIcons", true, "leading")).every(hidden => !hidden));
  assert.ok((await slotsHidden("showDividers", false, "separator")).every(Boolean));
  assert.ok((await slotsHidden("showDividers", true, "separator")).every(hidden => !hidden));
});

test("toda classe de prévia renderizada tem regra de estilo no CSS do sistema (template e CSS não divergem)", async () => {
  const { readFileSync } = await import("node:fs");
  const css = ["../styles/nexus-design-system.css", "../styles/nexus-actor-sheet-quality.css", "../styles/nexus-v1.0.0.css"].map(path => readFileSync(new URL(path, import.meta.url), "utf8")).join("\n");
  const missing = [];
  for (const id of IDS) {
    const preview = describePreview(await renderPreviewHtml(id), id);
    const rootClass = preview.attributes.class?.split(/\s+/).find(name => name.startsWith("nexus-system-"));
    if (rootClass && !css.includes("." + rootClass)) missing.push(`${id}: .${rootClass}`);
  }
  assert.deepEqual(missing, []);
});

// ---- Prévia obsoleta: opções que mudam a marcação ------------------------------------------------
import { PREVIEW_STRUCTURAL_OPTIONS } from "../scripts/apps/design-studio.js";

test("a lista de opções estruturais é exatamente o conjunto cuja edição sem re-render deixaria prévia/código obsoletos", async () => {
  const stale = {};
  for (const id of IDS.filter(item => item !== "button")) {
    const baseMarkup = await renderPreviewHtml(id, profileWith(id));
    for (const [key, schema] of Object.entries(SYSTEM_UI_COMPONENTS[id].props)) {
      if (key === "customColor") continue;
      const profile = profileWith(id, key, alternative(schema, schema.default));
      // O que o Studio faz ao editar (adapter sobre a marcação já renderizada) x o que uma renderização nova mostraria.
      const edited = generateSystemUIComponentCode(profile, id, { markup: baseMarkup });
      const fresh = generateSystemUIComponentCode(profile, id, { markup: await renderPreviewHtml(id, profile) });
      if (edited.html !== fresh.html || edited.css !== fresh.css) (stale[id] ??= []).push(key);
    }
  }
  const sorted = object => Object.fromEntries(Object.entries(object).sort().map(([id, keys]) => [id, [...keys].sort()]));
  assert.deepEqual(sorted(PREVIEW_STRUCTURAL_OPTIONS), sorted(stale));
});

// Checkbox, radio and switch: the clickable area is the wrapping <label>, which must stay >= 24x24 CSS px.
test("checkbox, radio e switch: a área clicável (label) tem ao menos 24px e envolve o controle", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../styles/nexus-design-system.css", import.meta.url), "utf8");
  const rule = css.match(/\.nexus-system-choice-preview,\s*html\.nexus-design-system[^{]*\.nexus-system-switch-preview\s*\{([^}]*)\}/);
  assert.ok(rule, "regra base compartilhada das áreas de escolha");
  assert.match(rule[1], /min-height:\s*24px/);
  assert.match(rule[1], /min-width:\s*24px/);
  for (const id of ["checkbox", "radio", "switch"]) {
    const html = await renderPreviewHtml(id, normalizeDesignProfile(createDefaultDesignProfile()));
    assert.match(html, new RegExp(`<label[^>]*data-nexus-system-ui="${id}"[\\s\\S]*<input`), `${id}: o controle está dentro do label clicável`);
  }
});
