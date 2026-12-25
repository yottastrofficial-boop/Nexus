import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const template = readFileSync(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
const floating = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
const legacy = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
const listeners = readFileSync(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");
const actorSheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");

const start = template.indexOf('data-tool-panel="component"');
const end = template.indexOf('data-tool-panel="aliases"', start);
assert.notEqual(start, -1, "Painel Propriedades ausente.");
assert.notEqual(end, -1, "Limite final do painel Propriedades ausente.");
const panel = template.slice(start, end);

for (const tab of ["card", "appearance", "advanced"]) {
  assert.ok(panel.includes(`data-inspector-tab="${tab}"`), `A aba ${tab} deve permanecer disponível.`);
  assert.ok(panel.includes(`data-inspector-tab-panel="${tab}"`), `O conteúdo da aba ${tab} deve permanecer disponível.`);
}

const appearanceStart = panel.indexOf('data-inspector-tab-panel="appearance"');
const advancedStart = panel.indexOf('data-inspector-tab-panel="advanced"');
assert.ok(appearanceStart > -1 && advancedStart > appearanceStart,
  "Aparência e Avançado devem manter uma ordem previsível.");
const appearancePanel = panel.slice(appearanceStart, advancedStart);
const advancedPanel = panel.slice(advancedStart);
assert.doesNotMatch(appearancePanel, /data-component-setting="uiCustomCss"/,
  "CSS de instância não deve ficar misturado aos ajustes visuais comuns.");
assert.match(advancedPanel, /data-sheet-ui-advanced-row/);
assert.match(advancedPanel, /data-component-setting="uiCustomCss"/,
  "O CSS da instância deve ficar em Avançado.");
assert.match(advancedPanel, /data-sheet-ui-instance-css-error/);
assert.match(panel, /role="tablist"/);
for (const tab of ["card", "appearance", "advanced"]) {
  assert.match(panel, new RegExp(`role="tab"[^>]*data-inspector-tab="${tab}"`));
  assert.match(panel, new RegExp(`role="tabpanel"[^>]*data-inspector-tab-panel="${tab}"`));
  assert.ok(panel.includes(`aria-controls="nexus-inspector-panel-{{nexus.actor.id}}-${tab}"`));
  assert.ok(panel.includes(`aria-labelledby="nexus-inspector-tab-{{nexus.actor.id}}-${tab}"`));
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
assert.match(listeners, /ArrowRight/);
assert.match(listeners, /ArrowLeft/);
assert.match(listeners, /data-sheet-ui-advanced-row/);
assert.match(actorSheet, /data-sheet-ui-advanced-row/);
assert.match(actorSheet, /aria-selected/);
assert.match(floating, /\\.nexus-inspector-section, \\.nexus-group-inspector-block\\)\\[hidden\\] \\{\\s*display: none !important/);
assert.ok(floating.includes(".nexus-inspector-tabs > [role=\"tab\"]:focus-visible"));
assert.ok(floating.includes(".nexus-inspector-section [data-sheet-ui-instance-css-error].is-invalid"));

assert.ok(!legacy.includes(".nexus-inspector-section {"),
  "O CSS legado não deve continuar definindo superfícies do inspetor.");

const flatRuleMatch = floating.match(/\.nexus-menu-panel :is\(\.nexus-inspector-section, \.nexus-group-inspector-block\)\s*\{[^}]*\}/);
assert.ok(flatRuleMatch, "A regra plana das seções do inspetor deve existir.");
const flatRule = flatRuleMatch[0];
assert.match(flatRule, /border-bottom: 1px solid/);
assert.match(flatRule, /background: transparent/);
assert.doesNotMatch(flatRule, /border: 1px solid|padding: 12px|background: color-mix/,
  "As seções não devem voltar a ser cartões aninhados.");

assert.ok(floating.includes(":not(.nexus-inspector-tabs button):not(.nexus-data-mode button):not(.nexus-field-reset)"),
  "Os botões compactos de restauração não devem herdar dimensões dos botões de ação comuns.");
assert.equal((floating.match(/:not\(\.nexus-field-reset\)/g) || []).length, 3,
  "Regras genéricas de botão base, hover e disabled devem excluir os botões de restauração.");
assert.ok(floating.includes(":not(.nexus-inspector-tabs button):not(.nexus-data-mode button)"),
  "As abas do inspetor devem manter o formato de navegação, sem herdar botões sólidos.");
assert.equal((floating.match(/:not\(\.nexus-inspector-tabs button\):not\(\.nexus-data-mode button\)/g) || []).length, 3,
  "Regras genéricas de botão base, hover e disabled devem excluir as abas.");


const propertyHeadingRules = floating.slice(floating.lastIndexOf("/* Properties inspector:"));
const sectionHeadingRule = propertyHeadingRules.match(/:is\(\.nexus-inspector-section-heading, \.nexus-group-inspector-heading\)[\s\S]*?\{[^}]*\}/)?.[0] ?? "";
const subsectionHeadingRule = propertyHeadingRules.match(/:is\(\.nexus-inspector-subsection h5, \.nexus-group-inspector-block h5\)\s*\{[^}]*\}/)?.[0] ?? "";
assert.ok(sectionHeadingRule, "Os títulos das seções de Propriedades precisam de hierarquia própria.");
assert.match(sectionHeadingRule, /font-size: var\(--nexus-type-body, 12px\)/);
assert.match(sectionHeadingRule, /text-transform: none/);
assert.ok(subsectionHeadingRule, "Os subtítulos de Propriedades precisam de hierarquia própria.");
assert.match(subsectionHeadingRule, /font-size: var\(--nexus-type-body, 12px\)/);
assert.match(subsectionHeadingRule, /letter-spacing: 0/);
assert.match(subsectionHeadingRule, /text-transform: none/);

console.log("NEXUS properties panel contract: OK");
