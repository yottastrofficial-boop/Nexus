import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const template = readFileSync(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
const renderer = readFileSync(new URL("../scripts/core/interactions.js", import.meta.url), "utf8");
const listeners = readFileSync(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");
const floating = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
const legacy = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");

assert.match(template, /data-tool-panel="behavior"/, "Painel Comportamento ausente.");
assert.match(template, /data-interaction-editor/, "O ponto de montagem do editor deve permanecer.");
for (const token of [
  "nexus-interaction-flowbar", "nexus-interaction-search", "nexus-interaction-empty-state",
  "nexus-interaction-flow-summary", "nexus-interaction-flow-issues", "nexus-interaction-trigger-row",
  "nexus-interaction-condition-row", "nexus-interaction-action-sequence",
  "nexus-interaction-action-head", "nexus-interaction-action-config", "nexus-interaction-execution"
]) assert.ok(renderer.includes(token), `O renderizador deve preservar ${token}.`);
for (const hook of [
  "data-interaction-editor", "data-interaction-field", "data-interaction-action", "data-interaction-scope"
]) assert.ok(listeners.includes(hook), `Hook ${hook} deve continuar em uso.`);
for (const hook of [
  "interactionLibrarySelect", "interactionAutogrow", "interactionMediaInput", "interactionMediaPreview"
]) assert.ok(renderer.includes(hook), `Hook dataset.${hook} deve continuar em uso.`);

assert.ok(!legacy.includes(".nexus-interaction-") && !legacy.includes(".nexus-behavior-editor"),
  "O CSS principal não deve conservar camadas antigas do editor de comportamentos.");
assert.ok(!legacy.includes(".nexus-interaction-flowbar") && !legacy.includes(".nexus-interaction-trigger-row"),
  "Os seletores atuais do editor não devem continuar duplicados no CSS principal.");
for (const selector of [
  ".nexus-behavior-editor", ".nexus-interaction-editor", ".nexus-interaction-flowbar",
  ".nexus-interaction-search", ".nexus-interaction-flow", ".nexus-interaction-trigger-row",
  ".nexus-interaction-condition-row", ".nexus-interaction-action-sequence",
  ".nexus-interaction-action-config", ".nexus-interaction-execution"
]) assert.ok(floating.includes(selector), `A fundação consolidada deve definir ${selector}.`);
assert.match(floating, /\.nexus-menu-panel:not\(\.nexus-behavior-editor\):not\(\[data-tool-panel="style"\]\)[\s\S]*?padding: 12px 14px 16px !important;/,
  "O padding padrão não deve ser aplicado ao editor de Comportamento.");
assert.match(floating, /\.nexus-menu-panel:not\(\.nexus-settings-panel\):not\(\.nexus-behavior-editor\):not\(\[data-tool-panel="style"\]\)[\s\S]*?gap: 12px !important;/,
  "O gap padrão não deve ser aplicado ao editor de Comportamento.");
assert.doesNotMatch(floating.slice(floating.indexOf("/* Behavior editor:")), /!important/,
  "A reconstrução não deve depender de novos !important.");
assert.match(legacy, /\.nexus-data-media-preview/,
  "A prévia de mídia compartilhada com o inspetor deve ser preservada.");
assert.match(legacy, /\.nexus-property-presentation-rule/,
  "O editor de apresentação de propriedades deve permanecer preservado.");


const headingRule = floating.match(/\.nexus-interaction-group-heading h6\s*\{[^}]*\}/)?.[0] ?? "";
assert.ok(headingRule, "Os títulos das etapas do fluxo precisam de estilo explícito.");
assert.match(headingRule, /text-transform: none/);
assert.match(headingRule, /letter-spacing: 0/);
assert.match(headingRule, /font-size: var\(--nexus-type-body, 12px\)/);
assert.doesNotMatch(headingRule, /uppercase|\.04em/);
assert.match(renderer, /"Etapa "\+String\(index\+1\)/, "A sequência deve usar numeração natural e legível.");
assert.doesNotMatch(renderer, /Etapa "\+String\(index\+1\)\.padStart\(2,["']0["']\)/, "Evitar zero à esquerda decorativo.");

console.log("NEXUS behavior panel contract: OK");
