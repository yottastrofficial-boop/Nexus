import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const template = readFileSync(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
const floating = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
const legacy = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
const sheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");

const settingsPanel = template.match(/<section class="nexus-tool-panel nexus-settings-panel[\\s\\S]*?<\\/section>/)?.[0];
assert.ok(settingsPanel, "Painel de configurações ausente.");
assert.match(settingsPanel, /aria-labelledby="nexus-settings-heading"/);
assert.match(settingsPanel, /<h3 id="nexus-settings-heading">Organização<\\/h3>/);
assert.doesNotMatch(settingsPanel, /nexus-settings-rail|nexus-settings-drawer|data-settings-section=/,
  "A categoria única não deve manter navegação ou drawer redundante.");

for (const key of ["gridEnabled", "snapEnabled", "gridSize", "guidesEnabled"]) {
  assert.match(settingsPanel, new RegExp(`data-layout-setting="${key}"`), `Configuração ${key} ausente.`);
}

assert.doesNotMatch(legacy, /\\.nexus-settings-(?:rail|drawer|section)/,
  "Estilos legados específicos de navegação/drawer/seção devem permanecer removidos.");
assert.doesNotMatch(floating, /\\.nexus-settings-(?:rail|drawer)/,
  "O novo painel não deve reintroduzir rail ou drawer.");
assert.match(floating, /\\.nexus-settings-panel[\\s\\S]*?overflow: auto;/,
  "O próprio painel deve controlar sua rolagem.");
assert.match(floating, /\\.nexus-settings-section \\.nexus-check[\\s\\S]*?flex-direction: row;/,
  "As preferências booleanas devem permanecer em linhas horizontais.");
assert.match(sheet, /"\\.nexus-tool-panel", "\\.nexus-appearance-drawer", "\\.nexus-settings-panel"/,
  "O estado de rolagem deve capturar o painel de configurações.");
assert.doesNotMatch(sheet, /querySelectorAll\\("\\[data-settings-section\\]"\\)/,
  "Não deve restar listener de navegação de categorias removida.");

console.log("NEXUS editor settings panel contract: OK");
