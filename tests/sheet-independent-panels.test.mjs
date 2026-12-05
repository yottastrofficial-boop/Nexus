import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { THEME_TOKENS } from "../scripts/core/theme.js";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const renderer = read("../scripts/sheets/sheet-inspector-renderer.js");
const panelWindow = read("../scripts/sheets/panel-window.js");
const registry = read("../scripts/sheets/sheet-tool-registry.js");
const context = read("../scripts/sheets/sheet-panel-context.js");
const css = read("../styles/nexus-floating-panels.css");
const template = read("../templates/actors/actor-sheet.hbs");
const libraryCss = read("../styles/nexus-universal-library.css");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");

const relativeLuminance = hex => {
  const channels = hex.match(/[0-9a-f]{2}/gi).map(value => parseInt(value, 16) / 255);
  const linear = channels.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
};
const contrastRatio = (foreground, background) => {
  const a = relativeLuminance(foreground), b = relativeLuminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};
for (const [themeId, theme] of Object.entries(THEME_TOKENS)) {
  for (const surface of ["panel", "surface", "input"]) {
    assert.ok(contrastRatio(theme.text, theme[surface]) >= 4.5,
      `Theme ${themeId} must keep normal text readable on ${surface}.`);
  }
}

assert.doesNotMatch(sheet, /createSheetInspectorWorkspace/,
  "Propriedades, Camadas e Comportamento must not be wrapped in a shared tab container.");
assert.match(sheet, /this\._nexusFloatingPanels = panels/,
  "The sheet must retain the original panel roots after removing the source drawer.");
assert.match(sheet, /const panelKey = key;/,
  "Every lateral tool button must preserve its own panel identity.");
assert.match(sheet, /editorPanelKeys = \["component", "layers", "behavior"\]/,
  "Contextual editors must be positioned as three independent windows.");
assert.match(sheet, /this\._nexusPanelWindows\.set\(panelKey, instance\)/);
assert.match(sheet, /ownsPanel && \["component", "layers", "behavior"\]/,
  "Closing one editor must not clear the target while another remains open.");

for (const key of ["component", "layers", "behavior"]) {
  assert.match(registry, new RegExp(`key: "${key}".*width: 400, height: 600`),
    `${key} must use the 400x600 window geometry`);
}
assert.match(renderer, /sheet\._nexusFloatingPanels\?\.get\("behavior"\)/,
  "Behavior rendering must resolve its own root after DOM reparenting.");
assert.match(renderer, /sheet\._nexusFloatingPanels\?\.get\("component"\)/,
  "Properties rendering must remain available while its window is closed.");
assert.match(panelWindow, /\["component", "layers", "behavior"\]\.includes\(this\.panelKey\)/,
  "All contextual panels must refresh from the canonical sheet selection.");
assert.match(panelWindow, /this\.element\.dataset\.nexusPanelKey = this\.panelKey/);
assert.match(context, /\["component", "layers", "behavior"\]/,
  "Canvas keyboard guards must recognize all independent editor windows.");
assert.match(css, /min-width: 0 !important/,
  "The panel root must not force a minimum width beyond the ApplicationV2 geometry.");
assert.match(css, /min-height: 0 !important/,
  "The panel root must not add its own 600px minimum below the window header.");
assert.match(css, /max-height: calc\\(100vh - 16px\\)/,
  "Panel windows must remain bounded by the available viewport height.");
assert.doesNotMatch(css, /min-height:\\s*600px/,
  "A 600px minimum on the panel root would make the outer window taller than requested.");
assert.match(css, /font-size: 12px/, "Panel inputs must remain readable at the standardized window size.");
assert.match(css, /font-size: 11px/, "Panel labels and buttons must use the improved minimum type scale.");
assert.match(css, /var\(--nexus-panel-text/, "Panel text must inherit the active theme tokens.");
assert.match(css, /var\(--nexus-panel-surface/, "Panel surfaces must inherit the active theme tokens.");
assert.match(css, /var\(--nexus-panel-input/, "Panel fields must inherit the active theme tokens.");
assert.match(css, /data-nexus-panel-key="layers"/);
assert.match(css, /data-nexus-panel-key="behavior"/);
const bindHandlersAt = listeners.indexOf('for (const root of currentRoot?.querySelectorAll?.(".nexus-behavior-editor, .nexus-component-inspector")');
const mountFloatingUiAt = listeners.indexOf("sheet._mountFloatingUI(html)");
assert.ok(bindHandlersAt >= 0 && mountFloatingUiAt > bindHandlersAt,
  "Behavior action handlers must be attached before the original panel roots are reparented.");
assert.match(listeners, /button\.dataset\.interactionAction\);/,
  "The behavior action listener must dispatch the selected flow command.");
console.log("Independent sheet panels and 400x600 geometry contracts passed.");


for (const [key, phrase] of [
  ["style", "Personalize o tema, as cores e a tipografia da ficha."],
  ["component", "Edite os dados, a apresentação e os detalhes do elemento selecionado."],
  ["behavior", "Configure os fluxos, gatilhos, condições e ações deste componente."],
  ["aliases", "Crie campos próprios ou personalize como os dados do sistema são apresentados."],
  ["layers", "Organize a hierarquia, a ordem, a visibilidade e o bloqueio dos elementos."]
]) {
  const panelAt = template.indexOf(`data-tool-panel="${key}"`);
  assert.ok(panelAt >= 0, `The ${key} panel must remain in the template.`);
  assert.ok(template.slice(panelAt, panelAt + 500).includes(phrase),
    `The ${key} panel must provide a clear contextual description.`);
}
assert.match(template, /Configurações do editor[\\s\\S]{0,180}Ajuste a grade/,
  "Settings must explain the scope of its controls.");
assert.match(libraryCss, /nexus-library-application[\\s\\S]{0,220}max-height: calc\\(100vh - 24px\\)/,
  "The Universal Library must remain an independent, viewport-bounded application.");
