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

assert.match(styles, /A seleção muda apenas o contorno; os estilos próprios dos membros são preservados/);
const visualRecovery = styles.slice(styles.lastIndexOf("/* A seleção muda apenas o contorno; os estilos próprios dos membros são preservados. */"));
const individualSelection = visualRecovery.match(/\.nexus-canvas \.nexus-component\.is-selected:not\(\.is-group-selected-member\)[^{]*\{[^}]*\}/)?.[0] ?? "";
assert.match(individualSelection, /outline: 1px solid var\(--nexus-highlight-color/);
assert.match(individualSelection, /border-color: var\(--nexus-highlight-color/);
assert.doesNotMatch(individualSelection, /(^|[;{])\s*(?:background(?:-color)?|color)\s*:/);

const groupMemberStyle = visualRecovery.match(/\.nexus-canvas \.nexus-component\.is-group-member,\s*\.nexus-canvas \.nexus-component\.is-group-member:hover\s*\{[^}]*\}/)?.[0] ?? "";
assert.match(groupMemberStyle, /background: var\(--nexus-component-bg, transparent\)/);
assert.match(groupMemberStyle, /border-color: var\(--nexus-component-border, transparent\)/);
assert.match(groupMemberStyle, /border-radius: var\(--nexus-component-radius, 0px\)/);

const selectedGroupMember = visualRecovery.match(/\.nexus-canvas \.nexus-component\.is-group-member\.is-selected:not\(\.is-group-selected-member\)[^{]*\{[^}]*\}/)?.[0] ?? "";
assert.match(selectedGroupMember, /outline: 1px solid var\(--nexus-highlight-color/);
assert.doesNotMatch(selectedGroupMember, /background(?:-color)?\s*:/);

const groupSelectedRule = visualRecovery.match(/\.nexus-canvas \.nexus-group-surface\.is-selected\s*\{[^}]*\}/)?.[0] ?? "";
assert.match(groupSelectedRule, /outline: 1px solid var\(--nexus-highlight-color/);
assert.match(groupSelectedRule, /box-shadow: none !important/);
assert.match(visualRecovery, /\.nexus-canvas \.nexus-group-resize-handle[\s\S]*?width: 6px !important/);

const actorSheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
assert.match(actorSheet, /is-group-selected-member/);
assert.match(actorSheet, /selectedAsGroupMember/);

assert.match(navigation, /data-canvas-group-action/);
assert.match(navigation, /getCanvasInteractionOwnerId\(sheet, root, app\)/);
assert.match(canvas, /isCanvasInteractionOwnedTarget\(event\.target, \{ root, ownerId: interactionOwnerId \}\)/);
assert.match(canvas, /ownerId: interactionOwnerId/);
assert.match(contextMenu, /menu\.dataset\.nexusContextOwner = String\(ownerId\)\.trim\(\)/);
assert.match(canvas, /listen\(root, "nexus:selection-change", scheduleConnectedCorners\)/);
assert.match(navigation, /sheet\._groupSelection\(root\)/);
assert.match(navigation, /sheet\._ungroupSelection\(root\)/);
assert.match(navigation, /nexus:selection-change/);

assert.match(styles, /\.nexus-canvas \.nexus-component\.nexus-component-corner-square-tl/);
assert.match(styles, /\.nexus-canvas \.nexus-group-surface\.nexus-group-corner-square-bl/);
assert.match(styles, /\.nexus-canvas \.nexus-group-surface\.nexus-group-touching-top/);

console.log("Canvas configuration, rails, context-menu and card-appearance regressions passed.");
