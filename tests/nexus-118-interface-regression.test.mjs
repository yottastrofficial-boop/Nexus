import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const studio = read("../scripts/apps/design-studio.js");
const init = read("../scripts/nexus-v1.0.0.js");
const dsCss = read("../styles/nexus-design-system.css");
const sheetCss = read("../styles/nexus-v1.0.0.css");
assert.match(sheet,/position: \{ width: 800, height: 800 \}/);
assert.match(sheet,/this\.selection\.select\(ids, components\)/);
assert.match(sheet,/this\.selection\.inspectorTarget\(components\)/);
assert.match(sheet,/this\.selection\.invalidate\(components, this\._currentLayout\?\.groups \?\? \[\]\)/);
assert.match(sheet,/componentPanel\?\.isConnected \? componentPanel/);
assert.match(studio,/design\.application = this;\s*return super\._canRender/);
assert.match(studio,/if \(design\.application === this\) design\.application = null/);
assert.match(init,/registerStudio\(DesignStudioMenuApplication\)/);
assert.doesNotMatch(init,/const DesignStudioMenuApplication = class/);
assert.match(dsCss, /#sidebar-tabs menu > li > button\[role="tab"\]/);
assert.doesNotMatch(dsCss, /#sidebar-tabs > \.sidebar-tab/);
assert.doesNotMatch(dsCss, /#sidebar\s*\{[^}]*display:\s*flex/s);
assert.match(dsCss, /grid-template-columns: minmax\(0, 1fr\) !important/);
assert.match(sheetCss,/\.nexus-sheet\[data-mode="play"\] \.nexus-workspace/);
assert.match(sheetCss,/min-height:0 !important/);
console.log("NEXUS 1.0.0.119 interface regression contracts passed");

// Painel Propriedades/Comportamento/Camadas ressincroniza a seleção ao terminar de abrir.
assert.match(sheet,/\["component", "behavior", "layers"\]\.includes\(key\)\) this\._setSelection\(\$\(this\.element\), \[\.\.\.\(this\._selectedIds \?\? \[\]\)\]\);\s*focusPanelWindow\(instance\)/);

// Estado de seleção/foco: uma única fonte; os nomes legados apenas delegam.
for (const [name, target] of [["_selectedIds", "ids"], ["_selectedGroupId", "groupId"], ["_componentEditorTargetId", "editorTargetId"], ["_activePanelWindowKey", "focusedPanelKey"]]) {
  assert.match(sheet, new RegExp(`get ${name}\\(\\) \\{ return this\\.selection\\.${target}; \\}`), `${name} deve delegar ao estado central`);
}
assert.match(sheet, /get selection\(\) \{ return this\._nexusSelection \?\?= new SheetSelectionState\(\); \}/);
assert.doesNotMatch(sheet, /this\._selectedIds\s*=\s*new Set\(\);\s*this\._selectedGroupId\s*=\s*null;\s*this\._componentEditorTargetId\s*=\s*null;\s*this\._nexusSelection/, "Nenhum estado paralelo de seleção");
