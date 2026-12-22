import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const template = readFileSync(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
const listeners = readFileSync(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");
const floating = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
const legacy = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");

const start = template.indexOf('data-tool-panel="style"');
const end = template.indexOf('data-tool-panel="component"', start);
assert.notEqual(start, -1, "Painel Aparência Global ausente.");
assert.notEqual(end, -1, "Limite do painel Aparência Global ausente.");
const panel = template.slice(start, end);
for (const key of [
  "theme", "canvasColor", "cardColor", "accentColor", "highlightColor", "buttonColor",
  "scrollColor", "windowHeaderColor", "windowContentColor", "menuColor", "placeholderColor",
  "fontFamily", "fontSize", "secondaryFontSize", "valueFontSize"
]) assert.ok(panel.includes('data-layout-setting="' + key + '"') || panel.includes('data-global-typography="' + key + '"'), `Controle ${key} ausente.`);
assert.equal((panel.match(/<nexus-color-picker/g) || []).length, 10, "Os dez seletores de cor devem permanecer.");
assert.ok(listeners.includes('[data-layout-setting]'), "Listener das configurações visuais ausente.");
assert.ok(listeners.includes('[data-global-typography]'), "Listener da tipografia global ausente.");
assert.ok(listeners.includes('global-colors-default') && listeners.includes('global-fonts-default'), "Ações de restauração devem permanecer.");
assert.ok(!legacy.includes(".nexus-global-color-grid"), "Camadas antigas da grade de cores não devem permanecer no CSS principal.");
assert.ok(!legacy.includes('data-tool-panel="style"'), "Overrides antigos do painel style não devem permanecer no CSS principal.");
for (const selector of [
  '[data-tool-panel="style"]', ".nexus-global-color-grid",
  ".nexus-global-color-grid > label", ".nexus-global-color-grid > label > nexus-color-picker"
]) assert.ok(floating.includes(selector), `A fundação consolidada deve definir ${selector}.`);
assert.ok(!floating.slice(0, floating.indexOf("/* Global appearance editor:")).includes(".nexus-global-color-grid"), "A grade de cores não deve herdar o grid genérico de outros painéis.");
assert.ok(!floating.slice(0, floating.indexOf("/* Global appearance editor:")).includes(".nexus-menu-panel :is(label, .nexus-inspector-field)"), "Aparência Global não deve herdar o layout flex vertical genérico dos rótulos.");
assert.match(floating, /\.nexus-tool-panel\[data-tool-panel="style"\] > label\s*\{[\s\S]*?display: grid;/, "Os rótulos de primeiro nível devem manter a grade de duas colunas.");
assert.match(floating, /\.nexus-global-color-grid > label\s*\{[\s\S]*?display: grid;/, "Os rótulos da paleta devem manter a grade de duas colunas.");
assert.match(floating, /\.nexus-menu-panel:not\(\.nexus-settings-panel\):not\(\.nexus-behavior-editor\):not\(\[data-tool-panel="style"\]\)[\s\S]*?gap: 12px !important;/,
  "O gap padrão não deve ser aplicado à Aparência Global.");
assert.match(floating, /\.nexus-menu-panel:not\(\.nexus-behavior-editor\):not\(\[data-tool-panel="style"\]\)[\s\S]*?padding: var\(--nexus-space, 8px\) !important;/,
  "O padding padrão não deve ser aplicado à Aparência Global.");
const appearanceStart = floating.indexOf("/* Global appearance editor:");
const appearanceEnd = floating.indexOf("/* Actor sheet floating page rail:", appearanceStart);
assert.ok(appearanceStart >= 0 && appearanceEnd > appearanceStart, "A camada de Aparência Global deve ter limites explícitos.");
assert.doesNotMatch(floating.slice(appearanceStart, appearanceEnd), /!important/,
  "A reconstrução não deve depender de novos !important.");
// nexus-color-picker é um custom element (tag), não uma classe: o CSS deve selecioná-lo pelo nome do elemento.
const sheetScript = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
assert.match(sheetScript, /customElements\.define\("nexus-color-picker"/, "O seletor de cor deve ser registrado como elemento personalizado.");
const allStyles = ["nexus-v1.0.0", "nexus-design-system", "nexus-floating-panels", "nexus-universal-library", "nexus-actor-sheet-quality"]
  .map(name => readFileSync(new URL(`../styles/${name}.css`, import.meta.url), "utf8")).join("\n");
assert.doesNotMatch(allStyles, /\.nexus-color-picker(?![\w-])/, "O seletor de cor é uma tag; um seletor de classe .nexus-color-picker nunca corresponde a nada.");
assert.match(legacy, /\.nexus-panel-window nexus-color-picker:focus-within\s*\{[^}]*outline:\s*2px solid/,
  "O seletor de cor em janelas de painel deve manter indicador de foco visível para teclado.");


assert.equal((panel.match(/<h3>/g) || []).length, 1, "O painel deve ter um único título principal.");
for (const heading of ["Cores da ficha", "Áreas da interface", "Tipografia"]) {
  assert.ok(panel.includes("<h4>" + heading + "</h4>"), `Grupo visual ausente: ${heading}`);
}
assert.match(panel, /role="group" aria-label="Cores da ficha"/);
assert.match(panel, /role="group" aria-label="Cores da interface do editor"/);
assert.doesNotMatch(panel, /<hr\s*\/?\s*>/, "A hierarquia deve vir dos títulos e espaçamentos, sem divisores redundantes.");
assert.match(floating, /\.nexus-tool-panel\[data-tool-panel="style"\] > h4\s*\{[^}]*text-transform: none/s);
assert.match(floating, /\.nexus-tool-panel\[data-tool-panel="style"\] > h4\s*\{[^}]*letter-spacing: 0/s);

console.log("NEXUS global appearance panel contract: OK");
