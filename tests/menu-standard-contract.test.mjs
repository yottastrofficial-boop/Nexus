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
