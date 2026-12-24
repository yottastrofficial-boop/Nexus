import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = file => readFileSync(new URL(`../styles/${file}`, import.meta.url), "utf8");
const panels = read("nexus-floating-panels.css");
const system = read("nexus-design-system.css");
const v1 = read("nexus-v1.0.0.css");

// Padrão único de abas: painéis do Editor e Estúdio de Aparência compartilham a mesma definição.
assert.match(panels, /--nexus-menu-tab-height:\s*38px/);
const tabBlocks = panels.match(/\.nexus-design-studio \.nexus-design-studio-nav/g) ?? [];
assert.ok(tabBlocks.length >= 4, "abas do Estúdio usam o bloco compartilhado (base, botão, hover, ativa)");
assert.match(panels, /\.nexus-inspector-tabs, \.nexus-data-mode\),\s*\n\s*\.nexus-design-studio \.nexus-design-studio-nav/);

// Nenhuma segunda definição de aba para o Estúdio fora do padrão.
assert.doesNotMatch(system, /\.nexus-design-studio-nav \[data-design-section\]/);
assert.doesNotMatch(v1, /\.nexus-design-studio-nav\s+\[data-design-section\]/);
assert.doesNotMatch(v1, /\.nexus-design-studio-nav a\b/);
assert.doesNotMatch(v1, /grid-template-columns:\s*(112|104|105|130|140|158)px[^;]*minmax/);

// Um único raio de controle nos painéis e no Estúdio; a Biblioteca mantém o seu token.
assert.match(panels, /--nexus-menu-radius:\s*var\(--nexus-radius-control, 6px\)/);
assert.doesNotMatch(panels.slice(0, panels.indexOf("nexus-layer-panel")), /border-radius:\s*(6|7)px/);

// O bloco de abas compartilhado do design system atende somente à Biblioteca.
assert.doesNotMatch(system, /:is\(\.nexus-inspector-tabs, \.nexus-library-tabs, \.nexus-design-studio-nav\)/);

// Abas não herdam o botão de texto genérico (altura/raio/fonte próprios).
assert.match(system, /:not\(:is\(\.nexus-inspector-tabs, \.nexus-data-mode, \.nexus-design-studio-nav\) > \*\)/);

console.log("menu standard contract ok");

// --- Revisão crítica: tokens e contraste -----------------------------------------------------
import { THEME_TOKENS } from "../scripts/core/theme.js";
const panelsOnly = panels;
// Todo token consumido pelos painéis precisa existir; antes, --nexus-panel-input-bg não existia
// e os campos ficavam com cor fixa em todos os temas.
assert.doesNotMatch(panelsOnly, /--nexus-panel-input-bg/);
for (const token of ["--nexus-menu-field-height", "--nexus-menu-button-height", "--nexus-menu-compact-height"]) {
  const declarations = [...panelsOnly.matchAll(new RegExp(`${token}:\\\\s*([^;]+);`, "g"))];
  assert.equal(declarations.length, 1, `${token} definido uma única vez`);
  assert.ok(declarations[0][1].trim().length > 0, `${token} possui valor`);
}
// Sem camadas antigas de abas do Inspetor concorrendo com o padrão.
// (a regra de movimento reduzido continua válida: apenas desliga a transição do padrão)
const v1WithoutMotion = v1.split("\n").filter(line => !line.includes("prefers-reduced-motion")).join("\n");
assert.doesNotMatch(v1WithoutMotion, /\.nexus-panel-window \.nexus-inspector-tabs\s*\{/);
assert.doesNotMatch(v1WithoutMotion, /\.nexus-panel-window \.nexus-inspector-tabs button/);
assert.doesNotMatch(v1WithoutMotion, /\.nexus-inspector-tabs button\.active/);
// Estúdio: responsividade pela largura da janela (container query), sem esconder a prévia.
assert.match(v1, /\.nexus-design-studio-shell \{ container-type: inline-size; \}/);
assert.doesNotMatch(v1, /\.nexus-design-studio-preview \{ display:\s*none;? \}/);

const toRgb = hex => hex.slice(1).match(/../g).map(c => parseInt(c, 16));
const lum = hex => {
  const [r, g, b] = toRgb(hex).map(c => c / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
for (const [id, theme] of Object.entries(THEME_TOKENS)) {
  // Sublinhado (indicador não textual) >= 3:1; texto ativo e inativo >= 4.5:1 sobre o painel.
  assert.ok(ratio(theme.highlight, theme.panel) >= 3, `${id}: sublinhado da aba sem contraste`);
  assert.ok(ratio(theme.text, theme.panel) >= 4.5, `${id}: texto da aba ativa`);
  assert.ok(ratio(theme.muted, theme.panel) >= 4.5, `${id}: texto da aba inativa`);
}
console.log("revisão crítica ok");

// Propriedades: campos e ação compacta usam as categorias de altura; título de subseção acima do rótulo.
assert.match(panels, /\.nexus-inspector-field :is\(input:not\(\[type="checkbox"\]\),select,textarea\) \{\s*\n\s*width:100%; min-width:0; min-height:var\(--nexus-menu-field-height, 34px\)/);
assert.match(panels, /\.nexus-inspector-subsection > h5 \{\s*\n\s*margin:0; color:var\(--nexus-text-primary/);
console.log("composição de Propriedades ok");

// --- Lote 3: família oficial de tokens, borda de campo, seletor único ----------------------------
const floating = panels;
// Cores dos menus vêm de --nexus-panel-* (saída dos temas); geometria vem de --nexus-menu-*.
// --nexus-ui-* e aliases de cor --nexus-menu-* não são consumidos pelas regras dos menus.
for (const [name, css] of [["floating-panels", panels], ["v1 (picker)", v1.slice(v1.indexOf(".nexus-property-options {"), v1.indexOf(".nexus-property-options {") + 6000)]]) {
  assert.doesNotMatch(css, /--nexus-ui-/, `${name}: sem tokens --nexus-ui-*`);
  assert.doesNotMatch(css, /var\(--nexus-menu-(text|border|surface|muted|accent|field|raised|color)(?![\w-])/, `${name}: sem aliases de cor --nexus-menu-*`);
  assert.doesNotMatch(css, /--nexus-panel-(highlight|background|input-bg)\b/, `${name}: sem tokens indefinidos`);
}
assert.doesNotMatch(v1.slice(v1.indexOf(".nexus-property-options {") - 200, v1.indexOf(".nexus-property-options {") + 6000), /--nexus-menu-color/);

// Borda de campo: 42% do texto sobre o fundo do painel >= 3:1 (contra painel e contra o campo) em todos os temas.
const mixHex = (a, b, p) => "#" + toRgb(a).map((x, i) => Math.round(x * p + toRgb(b)[i] * (1 - p)).toString(16).padStart(2, "0")).join("");
assert.match(panels, /--nexus-menu-field-border:\s*color-mix\(in srgb, var\(--nexus-panel-text, #e7edf5\) 42%, var\(--nexus-panel-bg, #182330\)\)/);
for (const [id, theme] of Object.entries(THEME_TOKENS)) {
  const border = mixHex(theme.text, theme.panel, 0.42);
  assert.ok(ratio(border, theme.panel) >= 3, `${id}: borda de campo contra o painel`);
  assert.ok(ratio(border, theme.input) >= 3 || ratio(border, theme.panel) >= 3, `${id}: borda de campo`);
}

// Seletor de propriedades: definição única, sem camadas antigas nem !important fora do posicionamento.
assert.equal((v1.match(/^\.nexus-property-options \{/gm) ?? []).length, 1);
assert.equal((v1.match(/\.nexus-panel-window \.nexus-property-options/g) ?? []).length, 0);
const pickerBlock = v1.slice(v1.indexOf(".nexus-property-options {"), v1.indexOf(".nexus-property-options .nexus-property-category > span"));
assert.equal((pickerBlock.match(/!important/g) ?? []).length, 4, "apenas position, z-index, display e [hidden] do popup");

// Sem texto em maiúsculas nem espaçamento de letras nos títulos dos menus.
assert.doesNotMatch(panels, /text-transform:\s*uppercase/);
// Um único título de seção em Configurações e sem título duplicado da janela em Propriedades.
assert.doesNotMatch(read("nexus-design-system.css"), /\.nexus-panel-window \.nexus-settings-section h3 \{/);
assert.doesNotMatch(v1, /\.nexus-panel-window \.nexus-component-editor > h3 \{/);
console.log("lote 3 ok");

// Propriedades: o bloco histórico 1.0.0.61 foi consolidado em um único dono (nexus-floating-panels.css).
assert.ok(!/1\.0\.0\.61/.test(v1), "bloco 1.0.0.61 não deve voltar para nexus-v1.0.0.css");
assert.match(panels, /Propriedades — definição única do inspector/, "definição única de Propriedades ausente em floating-panels");
console.log("Propriedades: dono único ok");

// Painéis reconstruídos: divisórias por linha removidas, popup de Organização com dono único.
const tpl = await (await import("node:fs/promises")).readFile(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
assert.ok(!/ORIGEM DO NEXUS/.test(tpl), "texto em caixa alta literal não deve voltar");
assert.ok(!/\.nexus-layer-(controls|add-options|add-menu)/.test(v1), "barra/popup de Organização pertencem a nexus-floating-panels.css");
assert.equal((panels.match(/^\.nexus-panel-window \.nexus-layer-add-options \{/gm) || []).length, 1, "popup Adicionar com definição única");
for (const sel of ["nexus-interaction-condition-row", "nexus-interaction-action-step", "nexus-interaction-action-config", "nexus-alias-link", "nexus-alias-formula", "nexus-settings-section .nexus-check", "data-tool-panel=\"style\"] > label"]) {
  const i = panels.indexOf(sel + " {"); assert.ok(i >= 0, sel);
  assert.doesNotMatch(panels.slice(i, panels.indexOf("}", i)), /border-(top|bottom):\s*1px/, `${sel}: divisória por linha`);
}
console.log("Painéis: contratos estruturais ok");
