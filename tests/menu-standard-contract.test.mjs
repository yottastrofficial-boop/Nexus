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
  assert.match(panelsOnly, new RegExp(`${token}:\\s*\\d+px`), `${token} definido uma única vez`);
  assert.equal((panelsOnly.match(new RegExp(`${token}:`, "g")) ?? []).length, 1);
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
assert.match(v1, /\.nexus-inspector-field :is\(input:not\(\[type="checkbox"\]\),select,textarea\) \{\s*\n\s*width:100%; min-width:0; min-height:var\(--nexus-menu-field-height, 34px\)/);
assert.match(v1, /\.nexus-inspector-subsection > h5 \{\s*\n\s*margin:0; color:var\(--nexus-text-primary/);
console.log("composição de Propriedades ok");
