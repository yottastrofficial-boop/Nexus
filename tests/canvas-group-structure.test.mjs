import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const actorSheet = await readFile(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const interactions = await readFile(new URL("../scripts/sheets/canvas-interactions.js", import.meta.url), "utf8");
const renderer = await readFile(new URL("../scripts/sheets/canvas-group-rendering.js", import.meta.url), "utf8");
const template = await readFile(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
const css = await readFile(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");

const deleteStart = actorSheet.indexOf("async _deleteComponents(ids)");
const duplicateStart = actorSheet.indexOf("async _duplicateComponents(ids)");
const newLayoutStart = actorSheet.indexOf("async _newLayout()", duplicateStart);
assert.ok(deleteStart >= 0 && duplicateStart > deleteStart && newLayoutStart > duplicateStart);
const deleteMethod = actorSheet.slice(deleteStart, duplicateStart);
const duplicateMethod = actorSheet.slice(duplicateStart, newLayoutStart);
assert.match(deleteMethod, /buildGroupHierarchy\(layout\.groups, layout\.components\)/,
  "Deleting a member must validate groups against the complete remaining hierarchy");
assert.match(deleteMethod, /remainingHierarchy\.descendants\.get\(String\(group\.id\)\)/,
  "A parent group with no direct members must survive while it still has descendants");
assert.doesNotMatch(deleteMethod, /group\.componentIds\.length >= 2/,
  "Group retention must not depend on direct member count");
assert.match(duplicateMethod, /hierarchy\.descendants\.get\(String\(group\.id\)\)/,
  "Duplicating a selection must copy complete descendant trees");
assert.match(duplicateMethod, /groupIdMap\.get\(String\(group\.parentGroupId/,
  "Duplicated subgroups must remap their parent IDs");
assert.match(duplicateMethod, /group\.componentIds \?\? \[\]/,
  "Duplicated groups must remap their direct component IDs");
assert.match(actorSheet, /group\.frame = \{ x: left - 8, y: top - 8, w: right - left \+ 16, h: bottom - top \+ 16 \}/,
  "New groups must receive a usable independent frame");

assert.match(interactions, /renderCanvasGroups\(sheet, root\)/,
  "The interaction controller must use the same renderer as initial sheet rendering");
assert.doesNotMatch(interactions, /group-resize-disabled/,
  "The disabled group-resize path must not remain in the active Canvas");
assert.match(interactions, /type: "group-resize"/,
  "Group resize must be a first-class gesture");
assert.match(interactions, /group\.frame=\{x:gesture\.groupFrameStart\.x\+mx/,
  "Moving a group must move its independent frame");
assert.match(interactions, /clearGestureIntent\(\); return;/,
  "Pointer paths that do not capture a gesture must clear temporary interaction state");
assert.match(renderer, /getCanvasGroupFrame\(group, members\.map\(getElementRect\), getCanvasGroupPadding\(group\)\)/,
  "Group rendering must preserve frame geometry while containing its members");
assert.match(renderer, /handle\.dataset\.groupResize = direction/,
  "Group resize handles must be rendered");
assert.match(template, /class="nexus-resize nw" data-resize-handle="nw"/,
  "Components must expose resize affordances in appearance mode");
assert.match(css, /\.nexus-group-resize\.se[\s\S]*?cursor:nwse-resize/,
  "Group resize handles must have directional cursors");

console.log("NEXUS Canvas group structure regressions passed.");

const ungroupStart = actorSheet.indexOf("async _ungroupSelection(html)");
const ungroupEnd = actorSheet.indexOf("async _resetGlobalAppearance(kind)", ungroupStart);
const ungroupMethod = actorSheet.slice(ungroupStart, ungroupEnd);
assert.match(ungroupMethod, /explicitGroupId[\s\S]*?\? \[hierarchy\.groupById\.get\(explicitGroupId\)\]/,
  "Explicitly ungrouping a parent must preserve its nested subgroups");
assert.match(ungroupMethod, /resolveSelectedGroupOperations\(ids, groups, layout\.components \?\? \[\]\)/,
  "Implicit multi-selection ungrouping must use the shared outermost-group resolver");
assert.match(ungroupMethod, /operations\.selectedGroups/,
  "Ungrouping must preserve nested subgroups when only the parent is selected");
assert.match(renderer, /sheet\._selectedGroupId[\s\S]*?surface\.classList\.add\("is-selected"\)/,
  "Selected group outlines must survive a surface re-render");

assert.match(duplicateMethod, /duplicatedRoots\.length === 1 \? duplicatedRoots\[0\]\.id : null/,
  "Duplicating multiple independent group roots must not pretend that one is the sole selected group");
assert.match(interactions, /pastedRoots\.length === 1 \? pastedRoots\[0\]\.id : null/,
  "Pasting multiple independent group roots must keep the combined selection neutral");

const addGroupStart = actorSheet.indexOf("async _addSavedGroupToCanvas");
const addGroupEnd = actorSheet.indexOf("async _ungroupSelection", addGroupStart);
const addGroupMethod = actorSheet.slice(addGroupStart, addGroupEnd);
assert.match(addGroupMethod, /copy\.frame = \{ \.\.\.copy\.frame, x: origin\.x \+ Number\(copy\.frame\.x\), y: origin\.y \+ Number\(copy\.frame\.y\) \}/,
  "Inserting a saved group must translate relative frames to the new Canvas position");
assert.match(addGroupMethod, /Math\.max\(70, Number\(item\.w\)/,
  "Saved group insertion must respect the component minimum width");
assert.match(actorSheet, /copy\.frame = \{ \.\.\.copy\.frame, x: Number\(copy\.frame\.x\) - left, y: Number\(copy\.frame\.y\) - top \}/,
  "Saving a group to the Library must store frame coordinates relative to its members");

assert.match(interactions, /disabled: !groupOperations\.canGroup/,
  "The context menu must disable grouping when the selection is already one complete group");
assert.match(interactions, /groupOperations\.canUngroup/,
  "The context menu must enable ungrouping for complete nested group selections");
assert.match(actorSheet, /this\._selectedGroupId = duplicatedRoots\.length === 1 \? duplicatedRoots\[0\]\.id : null/,
  "Duplicating multiple group roots must not select one root as if it were the only group");

const saveCanvasStart = actorSheet.indexOf("async _saveCanvas(html, touchedIds = [])");
const saveCanvasEnd = actorSheet.indexOf("async _newLayout()", saveCanvasStart);
const saveCanvasMethod = actorSheet.slice(saveCanvasStart, saveCanvasEnd);
assert.match(saveCanvasMethod, /c\.w = Math\.max\(70,/);
assert.match(saveCanvasMethod, /c\.h = Math\.max\(60,/,
  "Persisted component geometry must use the same minimum as the DOM and resize engine");
