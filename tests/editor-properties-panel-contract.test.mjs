import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const template = readFileSync(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
const floating = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
const legacy = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
const listeners = readFileSync(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");

const start = template.indexOf('data-tool-panel="component"');
const end = template.indexOf('data-tool-panel="aliases"', start);
assert.notEqual(start, -1, "Painel Propriedades ausente.");
assert.notEqual(end, -1, "Limite final do painel Propriedades ausente.");
const panel = template.slice(start, end);

for (const tab of ["card", "appearance", "advanced"]) {
  assert.ok(panel.includes(`data-inspector-tab="${tab}"`), `A aba ${tab} deve permanecer disponível.`);
  assert.ok(panel.includes(`data-inspector-tab-panel="${tab}"`), `O conteúdo da aba ${tab} deve permanecer disponível.`);
}
for (const hook of [
  "data-inspector-context", "data-component-setting=", "data-component-reset=",
  "data-component-setting-reset=", "data-property-presentation-editor",
  "data-component-path-input", "data-property-value", "data-group-inspector",
  "data-group-setting=", "data-group-parent", "data-component-technical-id",
  "data-component-technical-type", "data-interaction-editor"
]) assert.ok(panel.includes(hook), `O painel deve preservar o controle ${hook}.`);

for (const hook of [
  "[data-inspector-tab]", "[data-component-setting]", "[data-component-reset]",
  "[data-component-setting-reset]", "[data-group-setting]"
]) assert.ok(listeners.includes(hook), `A lógica do editor deve preservar ${hook}.`);

assert.ok(!legacy.includes(".nexus-inspector-section {"),
  "O CSS legado não deve continuar definindo superfícies do inspetor.");

const flatSelector = `.nexus-inspector-section,
  .nexus-group-inspector-block`;
const flatRuleStart = floating.indexOf(flatSelector);
assert.notEqual(flatRuleStart, -1, "A regra plana das seções do inspetor deve existir.");
const flatRuleOpen = floating.indexOf("{", flatRuleStart);
const flatRuleEnd = floating.indexOf("}", flatRuleOpen);
const flatRule = floating.slice(flatRuleOpen, flatRuleEnd + 1);
assert.match(flatRule, /border-bottom: 1px solid/);
assert.match(flatRule, /background: transparent/);
assert.doesNotMatch(flatRule, /border: 1px solid|padding: 12px|background: color-mix/,
  "As seções não devem voltar a ser cartões aninhados.");

assert.ok(floating.includes(":not(.nexus-inspector-tabs button):not(.nexus-data-mode button):not(.nexus-field-reset)"),
  "Os botões compactos de restauração não devem herdar dimensões dos botões de ação comuns.");
assert.equal((floating.match(/:not\\(\\.nexus-field-reset\\)/g) || []).length, 3,
  "Regras genéricas de botão base, hover e disabled devem excluir os botões de restauração.");
assert.ok(floating.includes(":not(.nexus-inspector-tabs button):not(.nexus-data-mode button)"),
  "As abas do inspetor devem manter o formato de navegação, sem herdar botões sólidos.");
assert.equal((floating.match(/:not\(\.nexus-inspector-tabs button\):not\(\.nexus-data-mode button\)/g) || []).length, 3,
  "Regras genéricas de botão base, hover e disabled devem excluir as abas.");

console.log("NEXUS properties panel contract: OK");
