import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const template = readFileSync(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
const floating = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
const legacy = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
const listeners = readFileSync(new URL("../scripts/sheets/actor-alias-listeners.js", import.meta.url), "utf8");

const start = template.indexOf('data-tool-panel="aliases"');
const end = template.indexOf('data-tool-panel="layers"', start);
assert.notEqual(start, -1, "Painel Estrutura de Dados ausente.");
assert.notEqual(end, -1, "Limite final do painel Estrutura de Dados ausente.");
const panel = template.slice(start, end);

assert.match(panel, /<nav class="nexus-data-mode"/);
assert.match(panel, /data-alias-mode="custom"/);
assert.match(panel, /data-alias-mode="native"/);
assert.match(panel, /<details class="nexus-alias-create">[\s\S]*?<summary>[\s\S]*?Criar campo próprio[\s\S]*?<\/summary>/,
  "A criação de campo próprio deve ser recolhível.");
assert.match(panel, /data-alias-new-name/);
assert.match(panel, /data-alias-new-type/);
assert.match(panel, /data-alias-value-type/);
assert.match(panel, /data-alias-source/);
assert.match(panel, /data-alias-target/);
assert.match(panel, /data-alias-create/);
assert.match(panel, /data-alias-list-search="custom"/);
assert.match(panel, /data-alias-select/);
assert.match(panel, /data-alias-field="calculationMode"/);
assert.match(panel, /data-alias-field="formula"/);
assert.match(panel, /data-alias-field="targetPath"/);
assert.match(panel, /data-alias-copy/);
assert.match(panel, /data-alias-reset/);
assert.match(panel, /data-alias-delete/);
assert.match(panel, /data-alias-list-search="native"/);
assert.match(panel, /data-native-property-select/);
assert.match(panel, /data-native-property-field=/);
assert.match(panel, /data-native-property-reset/);

for (const hook of [
  "[data-alias-create]", "[data-alias-list-search=", "[data-alias-select]",
  "[data-alias-mode]", "[data-alias-field]", "[data-alias-copy]",
  "[data-alias-reset]", "[data-alias-delete]", "[data-native-property-select]",
  "[data-native-property-field]", "[data-native-property-reset]"
]) assert.ok(listeners.includes(hook), `Listener deve preservar ${hook}`);

for (const obsolete of [
  ".nexus-alias-manager", ".nexus-data-mode", ".nexus-alias-create",
  ".nexus-alias-existing", ".nexus-alias-card", ".nexus-alias-formula"
]) assert.ok(!legacy.includes(obsolete), `Estilo legado ainda define ${obsolete}`);

const sharedMenuStylesStart = floating.indexOf("/* NEXUS 1.0.0.259");
const genericSurfaceStart = floating.indexOf(
  "html.nexus-design-system .nexus-panel-window .nexus-menu-panel :is(",
  sharedMenuStylesStart
);
assert.notEqual(genericSurfaceStart, -1, "A regra compartilhada de superfícies deve continuar identificável.");
const genericSurfaceEnd = floating.indexOf(") {", genericSurfaceStart);
const genericSurfaceSelectors = floating.slice(genericSurfaceStart, genericSurfaceEnd);
assert.doesNotMatch(genericSurfaceSelectors, /nexus-alias-(?:existing|create|formula|empty)/,
  "Estrutura de Dados não deve herdar cartões genéricos de outros painéis.");

assert.match(floating, /\.nexus-alias-manager[\s\S]*?overflow-y: auto;/,
  "A rolagem deve pertencer ao painel de dados.");
assert.ok(floating.includes(":not(.nexus-inspector-tabs button):not(.nexus-data-mode button)"),
  "As abas Campos próprios/Dados do sistema devem manter a apresentação de navegação.");
assert.ok(floating.includes(":not(.nexus-alias-search input)"),
  "A pesquisa de aliases deve preservar a dimensão e o preenchimento compactos definidos pelo painel.");
assert.match(floating, /\.nexus-alias-create > summary[\s\S]*?cursor: pointer;/,
  "A seção de criação deve ser claramente interativa.");
assert.match(floating, /\.nexus-alias-card[\s\S]*?background: transparent;/,
  "A edição deve usar superfície plana, sem cartão aninhado.");
assert.doesNotMatch(floating, /,\s*\)\s*\{/,
  "Não deve haver lista de seletores com vírgula final.");

let depth = 0;
for (const char of floating) {
  if (char === "{") depth++;
  if (char === "}") depth--;
  assert.ok(depth >= 0, "Bloco CSS fechado antes da abertura.");
}
assert.equal(depth, 0, "Blocos CSS devem estar balanceados.");


const dataSourceLabel = floating.match(/\.nexus-alias-native-source span\s*\{[^}]*\}/)?.[0] ?? "";
const dataSourcePath = floating.match(/\.nexus-alias-native-source code\s*\{[^}]*\}/)?.[0] ?? "";
const dataActionMeta = floating.match(/\.nexus-alias-card-actions small\s*\{[^}]*\}/)?.[0] ?? "";
const dataActionButtons = floating.match(/\.nexus-alias-card-actions button\s*\{[^}]*\}/)?.[0] ?? "";
assert.match(dataSourceLabel, /font-size: var\(--nexus-type-meta, 11px\)/);
assert.match(dataSourcePath, /font-size: var\(--nexus-type-meta, 11px\)/);
assert.match(dataActionMeta, /font-size: var\(--nexus-type-meta, 11px\)/);
// Altura vem do token compartilhado do botão de menu (padrão visual), não de um 30px local.
assert.match(dataActionButtons, /min-height: var\(--nexus-menu-button-height\)/);
assert.match(dataActionButtons, /font-size: var\(--nexus-type-meta, 11px\)/);
assert.match(floating, /\.nexus-alias-search-status\s*\{[^}]*font-size: var\(--nexus-type-meta, 11px\)/s);
assert.match(floating, /\.nexus-alias-formula small\s*\{[^}]*font-size: var\(--nexus-type-meta, 11px\)/s);

console.log("NEXUS editor data panel contract: OK");
