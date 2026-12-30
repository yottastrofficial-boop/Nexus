// Behavioral tests of the generic HTML/CSS generator (scripts/core/system-ui-component-code.js).
// They run the REAL generator on the REAL Studio preview markup (mini-Handlebars subset, no browser) and
// inspect the HTML/CSS it produces. Visual fidelity in Foundry 14.360 remains a manual homologation step.
import test from "node:test";
import assert from "node:assert/strict";
import { SYSTEM_UI_COMPONENTS } from "../scripts/core/system-ui-components.js";
import { createDefaultDesignProfile, normalizeDesignProfile } from "../scripts/core/design-profile.js";
import { validateSystemUIComponentCss } from "../scripts/core/system-ui-custom-css.js";
import { setSystemUIOverride } from "../scripts/core/system-ui-resolver.js";
import { buildSystemUICssBlocks, generateSystemUIComponentCode, generateSystemUIGenericCode, parseSystemUIMarkup } from "../scripts/core/system-ui-component-code.js";
import { renderPreviewHtml, parseHtml, describePreview, walk } from "./helpers/preview-structure.mjs";

const IDS = Object.keys(SYSTEM_UI_COMPONENTS);
const GENERIC_IDS = IDS.filter(id => id !== "button");

async function generate(id, mutate = () => {}) {
  const profile = createDefaultDesignProfile();
  mutate(profile);
  const normalized = normalizeDesignProfile(profile);
  const markup = await renderPreviewHtml(id, normalized);
  return { code: generateSystemUIComponentCode(normalized, id, { markup }), markup, profile: normalized };
}
const element = (html, predicate) => { let found = null; walk(parseHtml(html), node => { if (!found && predicate(node)) found = node; }); return found; };
const slotOf = (html, name) => element(html, node => node.attributes["data-nexus-ui-slot"] === name);
const withOptions = (id, options) => profile => { profile.systemComponentOptions[id] = { ...profile.systemComponentOptions[id], ...options }; };

test("a estrutura gerada é a da prévia real nos 25 componentes genéricos (tags, slots e ordem)", async () => {
  for (const id of GENERIC_IDS) {
    const { code, markup } = await generate(id);
    const preview = describePreview(markup, id);
    const generated = describePreview(code.html.replace('data-nexus-system-ui="' + id + '"', 'data-nexus-system-ui="' + id + '" data-nexus-system-ui-preview="true"'), id);
    assert.ok(generated, `${id}: o HTML gerado tem a raiz do componente`);
    assert.equal(generated.tag, preview.tag, `${id}: tag da raiz`);
    assert.deepEqual(generated.slots.map(s => [s.slot, s.tag]), preview.slots.map(s => [s.slot, s.tag]), `${id}: slots, tags e ordem`);
    assert.doesNotMatch(code.html, /data-nexus-system-ui-preview|data-nexus-system-ui-static/, `${id}: sem marcadores internos da prévia`);
    assert.ok(code.css.length > 0 && code.note);
  }
});

test("o código gerado nunca carrega atributos data-* vazios nem é gerado sem a prévia", async () => {
  for (const id of GENERIC_IDS) assert.doesNotMatch((await generate(id)).code.html, /data-[a-z-]+=""/, id);
  assert.throws(() => generateSystemUIGenericCode(createDefaultDesignProfile(), "checkbox", { markup: "<i>preview</i>" }), /prévia/);
  assert.throws(() => generateSystemUIGenericCode(createDefaultDesignProfile(), "inexistente", { markup: "" }), /não existe/);
});

test("text-field: input nativo mantém type, value, placeholder e disabled", async () => {
  const input = slotOf((await generate("text-field", withOptions("text-field", { placeholder: "Seu nome", disabled: true }))).code.html, "input");
  assert.equal(input.tag, "input");
  assert.equal(input.attributes.type, "text");
  assert.equal(input.attributes.value, "Exemplo de texto");
  assert.equal(input.attributes.placeholder, "Seu nome");
  assert.ok("disabled" in input.attributes);
  const enabled = slotOf((await generate("text-field", withOptions("text-field", { disabled: false }))).code.html, "input");
  assert.ok(!("disabled" in enabled.attributes));
});

test("textarea: rows, placeholder, disabled e conteúdo são preservados", async () => {
  const { code } = await generate("textarea", withOptions("textarea", { rows: 7, disabled: true }));
  const control = slotOf(code.html, "control");
  assert.equal(control.tag, "textarea");
  assert.equal(control.attributes.rows, "7");
  assert.equal(control.attributes.placeholder, "Digite uma descrição...", "o placeholder da prévia é preservado");
  assert.ok("disabled" in control.attributes);
  assert.ok(control.text.length > 0, "o texto de demonstração continua dentro do textarea");
  assert.match(code.html, /<\/textarea>/);
});

test("select: o elemento nativo mantém as opções, a selecionada e disabled", async () => {
  const { code } = await generate("select", withOptions("select", { disabled: true, clearable: true }));
  const trigger = slotOf(code.html, "trigger");
  assert.equal(trigger.tag, "select");
  assert.ok("disabled" in trigger.attributes);
  const options = [];
  walk(trigger.children, node => { if (node.tag === "option") options.push(node); });
  assert.deepEqual(options.map(o => o.text), ["Limpar seleção", "Opção de exemplo", "Outra opção"]);
  assert.ok("selected" in options[1].attributes, "a opção selecionada continua selecionada");
});

test("checkbox: type, checked e disabled seguem as opções", async () => {
  const on = slotOf((await generate("checkbox", withOptions("checkbox", { checked: true, disabled: true }))).code.html, "control");
  assert.equal(on.attributes.type, "checkbox");
  assert.ok("checked" in on.attributes && "disabled" in on.attributes);
  const off = slotOf((await generate("checkbox", withOptions("checkbox", { checked: false, disabled: false }))).code.html, "control");
  assert.equal(off.attributes.type, "checkbox");
  assert.ok(!("checked" in off.attributes) && !("disabled" in off.attributes));
});

test("radio: type radio, name e checked seguem as opções", async () => {
  const on = slotOf((await generate("radio", withOptions("radio", { checked: true }))).code.html, "control");
  assert.equal(on.attributes.type, "radio");
  assert.equal(on.attributes.name, "nexus-system-radio-preview");
  assert.ok("checked" in on.attributes);
  assert.ok(!("checked" in slotOf((await generate("radio", withOptions("radio", { checked: false }))).code.html, "control").attributes));
});

test("switch: role switch, checked e a aninhação track > thumb continuam", async () => {
  const { code } = await generate("switch", withOptions("switch", { checked: true }));
  const control = slotOf(code.html, "control");
  assert.deepEqual([control.attributes.type, control.attributes.role], ["checkbox", "switch"]);
  assert.ok("checked" in control.attributes);
  const track = slotOf(code.html, "track");
  assert.equal(track.children[0]?.attributes["data-nexus-ui-slot"], "thumb", "o thumb fica dentro do track");
});

test("slider: type range, min, max, step e value refletem as opções", async () => {
  const control = slotOf((await generate("slider", withOptions("slider", { min: 10, max: 80, step: 5, value: 35 }))).code.html, "control");
  assert.equal(control.attributes.type, "range");
  assert.deepEqual([control.attributes.min, control.attributes.max, control.attributes.step, control.attributes.value], ["10", "80", "5", "35"]);
  const output = slotOf((await generate("slider", withOptions("slider", { min: 10, max: 80, step: 5, value: 35 }))).code.html, "value");
  assert.equal(output.text, "35");
});

test("controles nativos: o raio do campo vai para o CSS do elemento nativo, não só da raiz", async () => {
  for (const id of ["text-field", "textarea", "select"]) {
    const { code } = await generate(id, profile => { profile.systemUI = setSystemUIOverride(profile.systemUI, { level: "component", componentId: id }, "borderRadius", 12); });
    assert.match(code.css, /border-radius: 12px;/, id);
  }
});

test("valores visuais da cascata chegam ao código: cor como atributo público, medidas como CSS", async () => {
  const base = await generate("chip");
  const colored = await generate("chip", profile => { profile.systemUI = setSystemUIOverride(profile.systemUI, { level: "component", componentId: "chip" }, "color", "success"); });
  assert.match(base.code.html, /data-color="primary"/);
  assert.match(colored.code.html, /data-color="success"/);
  const padded = await generate("chip", profile => { profile.systemUI = setSystemUIOverride(profile.systemUI, { level: "component", componentId: "chip" }, "padding", 21); });
  assert.notEqual(padded.code.css, base.code.css, "uma medida visual altera o CSS gerado");
  assert.match(padded.code.css, /21px/);
});

test("CSS: slots repetidos idênticos viram um bloco; diferentes usam :nth-child e não vazam para os irmãos", () => {
  const build = mutate => {
    const [root] = parseSystemUIMarkup('<nav data-nexus-system-ui="menu"><button data-nexus-ui-slot="item"></button><button data-nexus-ui-slot="item"></button><button data-nexus-ui-slot="item"></button></nav>');
    mutate(root.children);
    return buildSystemUICssBlocks(root, '[data-nexus-system-ui="menu"]');
  };
  const same = build(items => items.forEach(item => { item.style.setProperty("--item-gap", "4px"); }));
  assert.equal(same.length, 1, "três itens idênticos geram um único bloco");
  assert.match(same[0], /^\[data-nexus-system-ui="menu"\] \[data-nexus-ui-slot="item"\] \{/);
  const different = build(items => { items.forEach(item => item.style.setProperty("--item-gap", "4px")); items[1].style.setProperty("--item-gap", "9px"); });
  assert.equal(different.length, 3);
  assert.ok(different.some(block => /:nth-child\(2\) \{[^}]*9px/.test(block)));
  assert.ok(different.every(block => /:nth-child\(\d\)/.test(block)), "nenhum bloco genérico vaza o valor para os irmãos");
});

test("CSS personalizado válido é escopado ao componente; inválido é descartado", async () => {
  const good = await generate("badge", profile => { profile.systemComponentStyles = { badge: ":scope { letter-spacing: 1px; }" }; });
  assert.match(good.code.css, /\[data-nexus-system-ui="badge"\]\s*\{[^}]*letter-spacing: 1px/);
  const bad = await generate("badge", profile => { profile.systemComponentStyles = { badge: "body { display:none }" }; });
  assert.doesNotMatch(bad.code.css, /display:\s*none/);
});

test("o analisador do gerador lança em seletor não suportado em vez de ignorar em silêncio", () => {
  const [root] = parseSystemUIMarkup('<div data-nexus-system-ui="x"><span data-nexus-ui-slot="a"></span></div>');
  assert.equal(root.querySelectorAll('[data-nexus-ui-slot="a"]').length, 1);
  assert.throws(() => root.querySelectorAll("div > span"), /Seletor não suportado/);
});

test("em todos os 26 componentes, cada slot citado no CSS exportado existe no HTML exportado e o CSS personalizado por slot tem alvo", async () => {
  for (const id of IDS) {
    const slotsInHtml = new Set([...(await generate(id)).code.html.matchAll(/data-nexus-ui-slot="([^"]+)"/g)].map(match => match[1]));
    // Todo slot do catálogo que a prévia renderiza deve estar no HTML exportado, para o CSS por slot (:slot(x)) funcionar.
    const preview = describePreview(await renderPreviewHtml(id), id);
    // O Button omite os ícones vazios (a prévia só os mantém ocultos); com ícones definidos eles têm slot (teste abaixo).
    for (const { slot } of preview.slots.filter(item => !(id === "button" && /-icon$/.test(item.slot)))) assert.ok(slotsInHtml.has(slot), `${id}: slot ${slot} da prévia ausente no HTML exportado`);
    // Só slots que o catálogo permite no CSS personalizado (o validador decide).
    const target = preview.slots.find(item => slotsInHtml.has(item.slot) && validateSystemUIComponentCss(id, `:slot(${item.slot}) { opacity: 1; }`).valid)?.slot;
    const { code } = await generate(id, profile => { profile.systemComponentStyles = { [id]: `:scope { outline-offset: 1px; }${target ? ` :slot(${target}) { opacity: 1; }` : ""}` }; });
    for (const match of code.css.matchAll(/data-nexus-ui-slot="([^"]+)"/g)) assert.ok(slotsInHtml.has(match[1]), `${id}: o CSS cita o slot ${match[1]}, que não existe no HTML`);
    if (target) assert.match(code.css, new RegExp(`data-nexus-ui-slot="${target}"`), `${id}: CSS por slot compilado`);
  }
  const withIcons = generateSystemUIComponentCode(normalizeDesignProfile((() => { const p = createDefaultDesignProfile(); p.systemComponentOptions.button = { ...p.systemComponentOptions.button, startIcon: "★", endIcon: "→" }; return p; })()), "button").html;
  assert.match(withIcons, /data-nexus-ui-slot="leading-icon"[^>]*>★</);
  assert.match(withIcons, /data-nexus-ui-slot="trailing-icon"[^>]*>→</);
});

// --- parseSystemUIMarkup: strict structure (unbalanced / invalid markup must throw, never be guessed) ---
test("parser: balanced nested markup builds the expected tree", () => {
  const [root] = parseSystemUIMarkup('<div class="a"><span>ok</span><p>x</p></div>');
  assert.equal(root.tag, "div");
  assert.deepEqual(root.children.map(child => child.tag), ["span", "p"]);
  assert.equal(root.children[0].textContent, "ok");
});

test("parser: unclosed tags throw", () => {
  assert.throws(() => parseSystemUIMarkup("<div><span>texto</div>"), /fechad|inesperad|aberta/i);
  assert.throws(() => parseSystemUIMarkup("<div><span>"), /aberta|fechad/i);
  assert.throws(() => parseSystemUIMarkup("<div>"), /aberta|fechad/i);
});

test("parser: closing tags that do not match throw", () => {
  assert.throws(() => parseSystemUIMarkup("<div></span></div>"), /fechamento|inesperad/i);
  assert.throws(() => parseSystemUIMarkup("<div><span></div></span>"), /fechamento|inesperad/i);
  assert.throws(() => parseSystemUIMarkup("</div>"), /fechamento|inesperad/i);
  assert.throws(() => parseSystemUIMarkup("<div></div></div>"), /fechamento|inesperad/i);
});

test("parser: void elements need no closing tag and a closing tag for them is invalid", () => {
  const [root] = parseSystemUIMarkup('<label><input type="checkbox" checked><hr><br/><span>t</span></label>');
  assert.deepEqual(root.children.map(child => child.tag), ["input", "hr", "br", "span"]);
  assert.equal(root.children[0].attributes.type, "checkbox");
  assert.throws(() => parseSystemUIMarkup('<div><input></input></div>'), /fechamento|inesperad/i);
});

test("parser: self-closing syntax closes non-void tags too", () => {
  const [root] = parseSystemUIMarkup('<div><span data-x="1"/><b>t</b></div>');
  assert.deepEqual(root.children.map(child => child.tag), ["span", "b"]);
  assert.equal(root.children[0].children.length, 0);
});

test("parser: invalid or empty markup throws instead of returning an empty tree", () => {
  assert.throws(() => parseSystemUIMarkup(""), /vazi|nenhum/i);
  assert.throws(() => parseSystemUIMarkup("   \n  "), /vazi|nenhum/i);
  assert.throws(() => parseSystemUIMarkup("só texto"), /vazi|nenhum|elemento/i);
  assert.throws(() => parseSystemUIMarkup("<div <span>"), /inválid|aberta|fechad|malformad/i);
  assert.throws(() => parseSystemUIMarkup('<div class="x'), /inválid|malformad|aberta|fechad/i);
});

test("parser: comments and attributes containing > or tag-like text do not confuse structure", () => {
  const [root] = parseSystemUIMarkup('<div title="a > b" data-k=\'<i>\'><!-- <b> --><span>x</span></div>');
  assert.equal(root.attributes.title, "a > b");
  assert.deepEqual(root.children.map(child => child.tag), ["span"]);
});

test("parser: every real Studio preview of the 26 components parses strictly", async () => {
  for (const id of IDS) {
    const markup = await renderPreviewHtml(id, normalizeDesignProfile(createDefaultDesignProfile()));
    assert.doesNotThrow(() => parseSystemUIMarkup(markup), id);
  }
});
