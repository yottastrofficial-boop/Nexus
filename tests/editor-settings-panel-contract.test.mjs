import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const template = readFileSync(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
const floating = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
const legacy = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
const sheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");

const start = template.indexOf('class="nexus-tool-panel nexus-settings-panel');
assert.notEqual(start, -1, "Painel de configurações ausente.");
const end = template.indexOf("</section>", start);
const settingsPanel = template.slice(start, end);

assert.ok(settingsPanel.includes('aria-label="Configurações do editor"'));
assert.ok(settingsPanel.includes("<h3>Grade e alinhamento</h3>"));
assert.doesNotMatch(settingsPanel, /nexus-settings-rail|nexus-settings-drawer|data-settings-section=|data-settings-panel=/,
  "A categoria única não deve manter navegação ou drawer redundante.");

for (const key of ["gridEnabled", "snapEnabled", "gridSize", "guidesEnabled"]) {
  assert.ok(settingsPanel.includes('data-layout-setting="' + key + '"'), "Configuração " + key + " ausente.");
}

assert.doesNotMatch(legacy, /\.nexus-settings-(?:rail|drawer|section)/,
  "Estilos legados específicos do painel devem permanecer removidos.");
assert.doesNotMatch(floating.split("/* Editor settings:")[0], /\.nexus-settings-section/,
  "A seção não deve herdar estilos genéricos de cartão.");
assert.doesNotMatch(floating, /\.nexus-settings-(?:rail|drawer)/,
  "O painel não deve reintroduzir rail ou drawer.");
assert.match(floating, /\.nexus-menu-panel:not\(\.nexus-settings-panel\):not\(\.nexus-behavior-editor\):not\(\[data-tool-panel="style"\]\)[\s\S]*?gap: 12px !important;/,
  "O espaçamento padrão não deve sobrepor o layout próprio de Configurações.");
assert.match(floating, /\.nexus-settings-panel[\s\S]*?overflow: auto;/,
  "O próprio painel deve controlar sua rolagem.");
assert.match(floating, /\.nexus-settings-section \.nexus-check[\s\S]*?flex-direction: row;/,
  "As preferências booleanas devem permanecer em linhas horizontais.");
assert.ok(sheet.includes('".nexus-tool-panel", ".nexus-appearance-drawer", ".nexus-settings-panel"'),
  "O estado de rolagem deve capturar o painel de configurações.");
assert.doesNotMatch(sheet, /querySelectorAll\("\[data-settings-section\]"\)/,
  "Não deve restar listener de navegação de categorias removida.");

console.log("NEXUS editor settings panel contract: OK");
