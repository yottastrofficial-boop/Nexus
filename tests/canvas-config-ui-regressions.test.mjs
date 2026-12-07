import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const canvas = read("../scripts/sheets/canvas-interactions.js");
const navigation = read("../scripts/sheets/actor-sheet-workspace-navigation.js");
const contextMenu = read("../scripts/core/context-menu.js");
const styles = read("../styles/nexus-v1.0.0.css");
assert.match(canvas, /import \{ showUniversalContextMenu \} from "\.\.\/core\/context-menu\.js"/);
assert.match(canvas, /listen\(canvas, "contextmenu", event =>/);
for (const label of ["Duplicar", "Copiar", "Agrupar seleção", "Desagrupar", "Salvar grupo na Biblioteca", "Excluir"]) {
  assert.ok(canvas.includes(`label: "${label}"`), `Missing context-menu action: ${label}`);
}
assert.match(canvas, /action: \(\) => pasteClipboardComponents\(\)/);
assert.match(navigation, /computedZ[\s\S]*portal\.style\.zIndex/);
assert.match(navigation, /app\.addEventListener\("pointerdown", refreshPosition, true\)/);
assert.match(navigation, /sheet\.bringToFront\?\.\(\)/);
assert.match(navigation, /removeEventListener\("focusin", refreshPosition, true\)/);
const gridRule = styles.lastIndexOf('.nexus-sheet[data-mode="config"] .nexus-canvas[data-grid="true"]');
const legacyConfigOverride = styles.lastIndexOf('.nexus-sheet[data-mode="config"] .nexus-canvas { background-image:none !important; }');
assert.ok(gridRule > legacyConfigOverride, "The final config grid rule must override the legacy blanket rule.");
assert.match(styles.slice(gridRule, gridRule + 500), /radial-gradient/);
assert.match(styles.slice(gridRule, gridRule + 500), /background-size: var\(--nexus-grid-size/);
const headingRule = styles.lastIndexOf(".nexus-canvas .nexus-component-heading");
assert.match(styles.slice(headingRule, headingRule + 350), /background: transparent !important/);
assert.match(styles.slice(headingRule, headingRule + 350), /border-bottom: 0 !important/);
const selectedRule = styles.lastIndexOf(".nexus-canvas .nexus-component.is-selected");
assert.match(styles.slice(selectedRule, selectedRule + 650), /outline: none !important/);
assert.match(styles.slice(selectedRule, selectedRule + 650), /box-shadow: none !important/);
assert.match(styles.slice(selectedRule, selectedRule + 650), /border-color: color-mix/);
console.log("Canvas configuration, rails, context-menu and card-appearance regressions passed.");

assert.match(navigation, /data-canvas-group-action/);
assert.match(navigation, /getCanvasInteractionOwnerId\(sheet, root, app\)/);
assert.match(canvas, /isCanvasInteractionOwnedTarget\(event\.target, \{ root, ownerId: interactionOwnerId \}\)/);
assert.match(canvas, /ownerId: interactionOwnerId/);
assert.match(contextMenu, /menu\.dataset\.nexusContextOwner = String\(ownerId\)\.trim\(\)/);
assert.match(canvas, /listen\(root, "nexus:selection-change", scheduleConnectedCorners\)/);
assert.match(navigation, /sheet\._groupSelection\(root\)/);
assert.match(navigation, /sheet\._ungroupSelection\(root\)/);
assert.match(navigation, /nexus:selection-change/);
assert.match(styles, /Seleção do Canvas: destaque apenas estrutural/);
assert.match(styles, /\.nexus-canvas \.nexus-component\.is-group-inspecting[\s\S]*?border: 0 !important/);
assert.match(styles, /\.nexus-canvas \.nexus-component\.is-group-member[\s\S]*?border: 0 !important/);
assert.match(styles, /\.nexus-canvas \.nexus-group-surface\.is-selected[\s\S]*?box-shadow: none !important/);

assert.match(styles, /\.nexus-canvas \.nexus-component\.nexus-component-corner-square-tl/);
assert.match(styles, /\.nexus-canvas \.nexus-group-surface\.nexus-group-corner-square-bl/);
assert.match(styles, /\.nexus-canvas \.nexus-group-surface\.nexus-group-touching-top/);
