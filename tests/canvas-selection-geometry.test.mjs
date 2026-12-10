import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const styles = read("../styles/nexus-v1.0.0.css");
const designSystemStyles = read("../styles/nexus-design-system.css");
const actorSheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const groupRenderer = read("../scripts/sheets/canvas-group-rendering.js");
const template = read("../templates/actors/actor-sheet.hbs");
const uncommentedStyles = styles.replace(/\/\*[\s\S]*?\*\//g, "");
const rules = [...uncommentedStyles.matchAll(/([^{}]+)\{([^{}]*)\}/g)];

function lastRule(selector) {
  const matches = rules.filter(match => match[1].split(",").some(part => part.trim() === selector));
  assert.ok(matches.length, `Missing CSS rule for ${selector}`);
  return matches.at(-1)[2];
}

const groupMemberBase = lastRule(".nexus-sheet[data-mode=\"edit\"] .nexus-canvas .nexus-component.is-group-member");
const selectedMember = lastRule(".nexus-sheet[data-mode=\"edit\"] .nexus-canvas .nexus-component.is-group-member.is-selected:not(.is-group-selection-member)");
const groupSelectedMember = lastRule(".nexus-sheet[data-mode=\"edit\"] .nexus-canvas .nexus-component.is-group-member.is-group-selection-member");
const relatedMember = lastRule(".nexus-sheet[data-mode=\"edit\"] .nexus-canvas .nexus-component.is-group-member.is-group-related");
const selectedComponent = lastRule(".nexus-sheet[data-mode=\"edit\"] .nexus-canvas .nexus-component.is-selected:not(.is-group-member)");

assert.match(groupMemberBase, /box-sizing:\s*border-box\s*!important/);
assert.match(groupMemberBase, /border-width:\s*1px\s*!important/);
assert.match(groupMemberBase, /border-style:\s*solid\s*!important/);
assert.match(groupMemberBase, /border-color:\s*var\(--nexus-component-border,\s*var\(--nexus-group-border/);
assert.match(selectedMember, /border-color:\s*var\(--nexus-component-border/);
assert.doesNotMatch(groupSelectedMember, /border-color:\s*transparent/);
assert.match(relatedMember, /border-color:\s*var\(--nexus-component-border/);
assert.doesNotMatch(selectedMember, /border:\s*1px\s+solid/i,
  "Selection must not introduce a new border box.");
assert.match(selectedComponent, /background:\s*var\(--nexus-component-bg/);
assert.match(selectedComponent, /border-color:\s*var\(--nexus-component-border/);
assert.match(selectedComponent, /box-shadow:\s*inset 0 0 0 1px/);
assert.match(designSystemStyles, /nexus-component\.is-selected:not\(\.is-group-member\)[\s\S]*?border-color:\s*var\(--nexus-component-border/,
  "the Design System must preserve the standalone selection border highlight");
assert.doesNotMatch(selectedComponent, /padding\s*:|width\s*:|height\s*:/i,
  "Selection must not alter the component's content box or dimensions.");

assert.match(actorSheet, /el\.classList\.toggle\("is-group-selection-member", memberSelected\)/);
assert.match(groupRenderer, /"is-group-selection-member"/);
assert.match(styles, /\.nexus-sheet:is\(\[data-mode="play"\],\[data-mode="edit"\]\) \.nexus-canvas \.nexus-component\.is-group-member\s*\{[\s\S]*?border-color:\s*var\(--nexus-component-border,\s*var\(--nexus-group-border/);
assert.doesNotMatch(styles, /(?:touching-(?:top|right|bottom|left)|contact-cut-(?:top|right|bottom|left))[^{}]*\{[^{}]*border-(?:top|right|bottom|left)-color:\s*transparent/,
  "Canvas contacts must never hide any component or group border side");
assert.doesNotMatch(designSystemStyles, /(?:touching-(?:top|right|bottom|left)|contact-cut-(?:top|right|bottom|left))[^{}]*\{[^{}]*border-(?:top|right|bottom|left)-color:\s*transparent/,
  "Design System must preserve all contact borders");
assert.match(styles, /\.nexus-component\.is-group-member\[style\*="--nexus-component-border"\]:not\(\.is-group-selection-member\)/,
  "explicit component border customization remains an exception in both modes");
assert.match(designSystemStyles, /\.nexus-component\.is-group-member\s*\{\s*border-color:\s*var\(--nexus-component-border,\s*var\(--nexus-group-border/,
  "Design System preserves configured group-member border colors");
assert.doesNotMatch(styles, /\.nexus-component\.is-group-member\.nexus-component-touching-(?:top|right|bottom|left)\s*\{/,
  "A partial edge contact must not square both corners of that side.");

// Padrão and Edição share one component shell and one geometry contract.
// Only the field/control presentation changes with the active mode.
assert.match(template, /<form class="nexus-sheet" data-mode="{{nexus\.mode}}"/);
assert.match(template, /<div class="nexus-canvas"[^>]*>/);
assert.match(template, /<article class="nexus-component[\s\S]*?data-id="{{component\.id}}"[\s\S]*?left:{{component\.x}}px;top:{{component\.y}}px;width:{{component\.w}}px;height:{{component\.h}}px/);
assert.match(template, /\{\{#if \(eq nexus\.mode "edit"\)\}\}<input type="number" data-system-path="{{component\.path}}\.value"/);
assert.match(template, /\{\{else\}\}<strong>{{component\.value}}<\/strong>/);
assert.match(template, /\{\{#if \(eq \.\.\/nexus\.mode "play"\)\}\}/,
  "Padrão keeps runtime-only component controls separate from editing controls");
assert.match(groupRenderer, /surface\.classList\.toggle\("is-static", sheet\._mode !== "edit"\)/,
  "group surfaces remain part of the shared render tree while interaction state changes by mode");
assert.doesNotMatch(styles, /\.nexus-sheet\[data-mode="edit"\] \.nexus-canvas \.nexus-component\.is-group-member\[style\*="--nexus-component-border"\]\s*\{\s*border\s*:/,
  "An inline border override must not force an unselected group-member border to show.");


// Group actions must use the full hierarchy, not only direct componentIds,
// and context-menu actions must receive the selection captured when opened.
const canvasInteractions = read("../scripts/sheets/canvas-interactions.js");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
assert.ok(canvasInteractions.includes("hierarchyForUngroup?.descendants?.get(String(group.id))"), "Ungroup availability must include nested descendants");
  "Ungroup availability must include nested descendants");
assert.ok(canvasInteractions.includes("sheet._ungroupSelection($(root), ungroupSelectionAtMenuOpen)"), "Context-menu ungroup must use the captured selection");
  "Context-menu ungroup must use the captured group/component selection");
assert.ok(listeners.includes('action === "ungroup-selection"') && listeners.includes("groupIds: [...(sheet._selectedGroupIds"), "Toolbar ungroup must pass an explicit selection snapshot");
  "Toolbar ungroup must pass an explicit selection snapshot");

console.log("NEXUS Canvas selection geometry contract: OK");
