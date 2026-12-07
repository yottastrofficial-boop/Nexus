import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const rule = (css, selector) => {
  const start = css.indexOf(selector);
  if (start < 0) return "";
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  return open >= 0 && close > open ? css.slice(open + 1, close) : "";
};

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

const headingStyle = rule(styles, ".nexus-canvas .nexus-component-heading");
assert.ok(headingStyle.includes("background: transparent !important"));
assert.ok(headingStyle.includes("border-bottom: 0 !important"));

const marker = "/* A seleção muda apenas o contorno; os estilos próprios dos membros são preservados. */";
assert.ok(styles.includes(marker));
const visualRecovery = styles.slice(styles.lastIndexOf(marker));

const individualSelection = rule(visualRecovery, ".nexus-canvas .nexus-component.is-selected:not(.is-group-selected-member)");
assert.ok(individualSelection.includes("outline: 1px solid var(--nexus-highlight-color"));
assert.ok(individualSelection.includes("border-color: var(--nexus-highlight-color"));
assert.doesNotMatch(individualSelection, /(^|[;{])\s*(?:background(?:-color)?|color)\s*:/);

const groupMemberStyle = rule(visualRecovery, ".nexus-canvas .nexus-component.is-group-member,");
assert.ok(groupMemberStyle.includes("background: var(--nexus-component-bg, transparent)"));
assert.ok(groupMemberStyle.includes("border-color: var(--nexus-component-border, transparent)"));
assert.ok(groupMemberStyle.includes("border-radius: var(--nexus-component-radius, 0px)"));

const selectedGroupMember = rule(visualRecovery, ".nexus-canvas .nexus-component.is-group-member.is-selected:not(.is-group-selected-member)");
assert.ok(selectedGroupMember.includes("outline: 1px solid var(--nexus-highlight-color"));
assert.doesNotMatch(selectedGroupMember, /background(?:-color)?\s*:/);

const groupSelectedStyle = rule(visualRecovery, ".nexus-canvas .nexus-group-surface.is-selected");
assert.ok(groupSelectedStyle.includes("outline: 1px solid var(--nexus-highlight-color"));
assert.ok(groupSelectedStyle.includes("box-shadow: none !important"));
assert.ok(visualRecovery.includes(".nexus-canvas .nexus-group-resize-handle"));
assert.ok(visualRecovery.includes("width: 6px !important"));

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

assert.ok(styles.includes(".nexus-canvas .nexus-component.nexus-component-corner-square-tl"));
assert.ok(styles.includes(".nexus-canvas .nexus-group-surface.nexus-group-corner-square-bl"));
assert.ok(styles.includes(".nexus-canvas .nexus-group-surface.nexus-group-touching-top"));

console.log("Canvas configuration, rails, context-menu and card-appearance regressions passed.");
