import assert from "node:assert/strict";
import { isCanvasGesturePointer } from "../scripts/sheets/canvas-interactions.js";
import { getCanvasCornerContactClasses } from "../scripts/sheets/canvas-connected-corners.js";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const groupRenderer = read("../scripts/sheets/canvas-group-rendering.js");
const corners = read("../scripts/sheets/canvas-connected-corners.js");
const interactions = read("../scripts/sheets/canvas-interactions.js");
const rendering = read("../scripts/sheets/actor-sheet-rendering.js");
const media = read("../scripts/sheets/actor-sheet-media.js");
const actorSheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const styles = read("../styles/nexus-v1.0.0.css");
const designSystemStyles = read("../styles/nexus-design-system.css");
const template = read("../templates/actors/actor-sheet.hbs");


assert.match(actorSheet, /label: "Edição".*?_setMode\("edit"\)/);
assert.doesNotMatch(actorSheet, /nexus-(?:config|appearance)-mode/);
assert.doesNotMatch(interactions, /sheet\._mode\s*!==?\s*"appearance"|sheet\._mode\s*===\s*"appearance"/);
assert.doesNotMatch(actorSheet, /this\._mode\s*!==?\s*"appearance"|_setMode\("appearance"\)/);
assert.doesNotMatch(template, /nexus\.mode "(?:appearance|config)"/);
assert.match(template, /nexus\.mode "edit"/);
assert.match(actorSheet, /this\._mode === "config" \|\| this\._mode === "appearance"/);
assert.match(actorSheet, /\["edit", "config", "appearance"\]\.includes\(mode\)/);
assert.match(styles, /\.nexus-sheet\[data-mode="edit"\] \.nexus-canvas \.nexus-component\.is-selected:not\(\.is-group-member\)/);
assert.doesNotMatch(styles, /data-mode="(?:appearance|config)"/);
assert.match(styles, /data-mode="edit"/);
assert.doesNotMatch(styles + designSystemStyles, /(?:touching-|contact-cut-).*border-(?:top|right|bottom|left)-color:\\s*transparent/,
  "Neither stylesheet may hide any component or group border at a contact.");

const horizontalContacts = getCanvasCornerContactClasses([
  { left: 0, top: 0, right: 100, bottom: 100 },
  { left: 100, top: 0, right: 200, bottom: 100 }
], 0.1);
assert.ok(!horizontalContacts.classes[0].has("touching-right"), "the anchor keeps its right border");
assert.ok(!horizontalContacts.classes[1].has("touching-left"), "the receiving card keeps its left border");
const verticalContacts = getCanvasCornerContactClasses([
  { left: 0, top: 0, right: 100, bottom: 100 },
  { left: 0, top: 100, right: 100, bottom: 200 }
], 0.1);
assert.ok(!verticalContacts.classes[0].has("touching-bottom"), "the anchor keeps its bottom border");
assert.ok(!verticalContacts.classes[1].has("touching-top"), "the receiving card keeps its top border");
const isolatedCornerContact = getCanvasCornerContactClasses([
  { left: 0, top: 0, right: 100, bottom: 100 },
  { left: 100, top: 40, right: 200, bottom: 140 }
], 0.1);
assert.ok(isolatedCornerContact.classes[1].has("corner-square-tl"),
  "the receiving upper-left corner must be squared when it touches the anchor side");
assert.ok(isolatedCornerContact.classes[0].has("corner-square-br"),
  "the anchor bottom-right corner must also be evaluated independently against the receiving side");
for (const corner of ["tr", "br", "bl"]) {
  assert.ok(!isolatedCornerContact.classes[1].has(`corner-square-${corner}`),
    `an isolated upper-left contact must preserve the ${corner} radius`);
}
assert.equal([...isolatedCornerContact.classes[1]].filter(name => name.startsWith("corner-square-")).length, 1,
  "corner adjustments must remain independent instead of flattening the entire component");
assert.equal([...isolatedCornerContact.classes[0]].filter(name => name.startsWith("corner-square-")).length, 1,
  "the anchor must also square only its corner that actually touches the other component");

const diagonalCornerContact = getCanvasCornerContactClasses([
  { left: 0, top: 0, right: 100, bottom: 100 },
  { left: 100, top: 100, right: 200, bottom: 200 }
], 0.1);
assert.ok(diagonalCornerContact.classes[0].has("corner-square-br"),
  "a diagonal contact must square the first component's bottom-right corner");
assert.ok(diagonalCornerContact.classes[1].has("corner-square-tl"),
  "a diagonal contact must square the second component's top-left corner");
assert.equal([...diagonalCornerContact.classes[0]].filter(name => name.startsWith("corner-square-")).length, 1);
assert.equal([...diagonalCornerContact.classes[1]].filter(name => name.startsWith("corner-square-")).length, 1);

const partialSideContact = getCanvasCornerContactClasses([
  { left: 0, top: 0, right: 100, bottom: 200 },
  { left: 100, top: 0, right: 200, bottom: 100 }
], 0.1);
assert.ok(!partialSideContact.classes[0].has("touching-right"));
assert.ok(!partialSideContact.classes[1].has("touching-left"),
  "a partial contact must never suppress the receiving card's border");
assert.ok(partialSideContact.classes[1].has("corner-square-tl"));
assert.ok(partialSideContact.classes[1].has("corner-square-bl"));

assert.match(groupRenderer, /existingSurfaces\s*=\s*new Map/);
assert.match(groupRenderer, /existingSurfaces\.get\(String\(group\.id\)\)/);
assert.doesNotMatch(groupRenderer, /querySelectorAll\("\.nexus-group-surface"\)\.forEach\(surface\s*=>\s*surface\.remove\(\)\)/);

assert.match(groupRenderer, /componentHiddenByGroup\.get\(componentId\)/);
assert.match(groupRenderer, /componentLockedByGroup\.get\(componentId\)/);
assert.match(groupRenderer, /effectiveHiddenById\.get\(String\(group\.id\)\)/);
assert.match(interactions, /is-group-locked/);
assert.match(styles, /\.nexus-component\.is-group-hidden\s*\{[\s\S]*?display:\s*none/);

assert.match(corners, /canvas\.querySelectorAll\("\.nexus-component"\)/);
assert.match(corners, /canvas\.querySelectorAll\("\.nexus-group-surface"\)/);
assert.match(corners, /item\.prefix \+ className/);
assert.match(corners, /getCanvasCornerContactClasses/);
assert.match(corners, /pointTouchesBorder/);

assert.match(interactions, /directComponent\s*\?\?\s*elements\(\)\.map/);
assert.match(interactions, /el\.getBoundingClientRect\(\)/);
assert.match(interactions, /selectionBox = document\.createElement\("div"\)/);
assert.match(interactions, /clickGroup: group/);
assert.match(interactions, /event\.altKey/);

assert.match(rendering, /nexusRenderedSignature/);
assert.match(rendering, /if \(node\.dataset\.nexusRenderedSignature === signature\) return/);
assert.match(media, /nexusPreviewContent === content/);
assert.match(actorSheet, /if \(element\.textContent !== next\) element\.textContent = next/);

assert.ok(styles.includes('.nexus-sheet[data-mode="edit"] .nexus-canvas .nexus-component.is-group-member') && styles.includes("border-color: var(--nexus-component-border"), "Grouped cards must preserve their configured border color.");
assert.match(styles, /\.nexus-component\.nexus-component-corner-square-tl/);
assert.match(styles, /\.nexus-component\.is-group-member\.nexus-component-corner-square-tl/,
  "grouped components must retain corner overrides independently of explicit border color");

const pointerGesture = { pointerId: 17 };
assert.equal(isCanvasGesturePointer(pointerGesture, { pointerId: 17 }), true,
  "The active gesture must accept events from its owning pointer");
assert.equal(isCanvasGesturePointer(pointerGesture, { pointerId: 18 }), false,
  "A second pointer must not move or finish another pointer gesture");
assert.equal(isCanvasGesturePointer(pointerGesture, {}), false,
  "Events without the owning pointer identity must not mutate a gesture");
assert.match(interactions, /event\.button !== 0 \|\| event\.isPrimary === false/,
  "Only the primary pointer and primary mouse button may start a Canvas gesture");
assert.equal((interactions.match(/pointerId:\s*event\.pointerId/g) ?? []).length, 5,
  "Every Canvas gesture type must record the pointer that initiated it");
assert.match(interactions, /if \(event\?\.type === "pointerup" && gesture\) processPointerMove\(event\)/,
  "The final pointerup coordinates must be applied before the gesture is committed");
assert.match(interactions, /listen\(canvas,"lostpointercapture",cancelGesture\)/,
  "Unexpected pointer-capture loss must roll back and clean up the active gesture");


const actorSelection = read("../scripts/sheets/actor-sheet-v1.0.0.js");
assert.match(actorSelection, /get _selectedGroupIds\(\) \{ return this\._interactionState\?\.selectedGroupIds/);
assert.match(actorSelection, /descendants\.every\(componentId => this\._selectedIds\.has\(componentId\)\)/,
  "only explicitly selected groups whose full descendant set is selected may remain active");
assert.doesNotMatch(actorSelection, /groups\.find\(group => \{ const ids = hierarchy\.descendants/,
  "selecting all components individually must not implicitly promote their group");

assert.ok(interactions.includes("const retainedGroupIds = [...(sheet._selectedGroupIds ?? [])].filter(groupId => {")
  && interactions.includes("descendants.every(componentId => next.has(String(componentId)))")
  && interactions.includes("sheet._selectedGroupIds = new Set(retainedGroupIds)"),
  "component modifier selection must preserve complete explicitly selected groups and discard only groups made incomplete by toggling a descendant");
assert.match(interactions, /sheet\._selectedGroupId = nextGroupIds\.size === 1[\s\S]*?sheet\._selectedGroupIds = nextGroupIds/,
  "additive group selection must not clear the multi-group set when the singular selection is null");
assert.match(interactions, /setSelection\(\[\.\.\.next\]\);[\s\S]*?event\.preventDefault\(\);\s*event\.stopPropagation\(\);/,
  "modifier selection must finish as one isolated Canvas gesture before other handlers run");
assert.match(interactions, /if \(!sheet\._selectedIds\.has\(component\.dataset\.id\)\) \{[\s\S]*?setSelection\(\[component\.dataset\.id\]\);\s*\}/,
  "opening a context menu on an already selected component must preserve the full selection and group identity");
assert.match(interactions, /const selectedGroupId = groupSurface \? groupId : \(sheet\._selectedGroupId \|\| ""\)/,
  "a component's owner group must not be treated as selected when the context menu is opened on the component");
assert.match(interactions, /selectedGroupIdsAtMenuOpen = \[\.\.\.\(sheet\._selectedGroupIds/);
assert.match(interactions, /resolveGroupContextMenuSelection\(\{[\s\S]*?selectedGroupIds: \[\.\.\.\(sheet\._selectedGroupIds/,
  "opening a group context menu must resolve selection through the hierarchy helper and preserve an existing multi-selection");
assert.match(interactions, /sheet\._selectedGroupIds = new Set\(selection\.groupIds\)/,
  "the context menu must retain all explicitly selected groups returned by the selection resolver");
assert.match(interactions, /setSelection\(selection\.componentIds\)/,
  "the context menu must apply the full component selection returned by the selection resolver");
assert.match(interactions, /componentIds: ids, groupIds: selectedGroupIdsAtMenuOpen, groupId: selectedGroupIdAtMenuOpen/,
  "grouping must receive the exact selection captured by the context menu");
assert.match(actorSheet, /async _groupSelection\(html, selection = \{\}\)/,
  "group creation must accept a stable selection snapshot");
assert.match(actorSheet, /validSelectedIds = new Set\(\[\.\.\.selectedIds\]\.filter\(id => componentById\.has\(id\)\)\)/,
  "group creation must validate selected IDs against the active layout");
assert.match(actorSheet, /manualBounds: \{ x: frameX, y: frameY, w: Math\.max\(1, frameRight - frameX\), h: Math\.max\(1, frameBottom - frameY\) \}/,
  "new groups must have a visible persistent frame around their members");
assert.match(actorSheet, /_writeLayouts\(layouts, active, \{ render: false \}\)/,
  "group creation must persist before rendering the final selection");
assert.match(actorSheet, /Object\.assign\(group, nextBounds\);[\s\S]*?this\._captureHistory\(\);[\s\S]*?_writeLayouts\(layouts, active, \{ render: false \}\)/,
  "undo history must be captured only after the proposed group hierarchy is validated");
assert.match(actorSheet, /Grupo criado\. Os componentes agora pertencem a uma composição\./,
  "successful group creation must provide user feedback");

assert.match(interactions, /const members = hierarchyForUngroup\?\.descendants\?\.get\(String\(group\.id\)\) \?\? \[\];\s*return members\.length >= 2 && members\.every/ ,
  "ungroup availability must use nested descendants without implicitly ungrouping a lone member");
assert.match(interactions, /Defer selection changes until the pointer actually moves/,
  "a click on empty Canvas must preserve selection until a marquee drag begins");
assert.match(interactions, /selectionModeChanged \|\| next\.length !== current\.size/,
  "the first marquee movement must refresh visuals even when it covers the same components");
assert.match(interactions, /if\(gesture\.type==="marquee"\)\{[\s\S]*?sheet\._selectedGroupIds = new Set\(\)/,
  "a real marquee drag must clear explicit group selection before selecting components");

console.log("NEXUS Canvas interaction stability contract: OK");
