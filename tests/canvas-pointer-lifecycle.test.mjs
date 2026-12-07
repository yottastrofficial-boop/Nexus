import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../scripts/sheets/canvas-interactions.js", import.meta.url), "utf8");

const groupMoveStart = source.indexOf("const beginGroupMove =");
const groupMoveEnd = source.indexOf("canvas.tabIndex = 0;", groupMoveStart);
assert.ok(groupMoveStart >= 0 && groupMoveEnd > groupMoveStart, "Group drag handler must exist");
const groupMove = source.slice(groupMoveStart, groupMoveEnd);
assert.match(groupMove, /type: "group-move"/, "Group drag must create a group-move gesture");
assert.match(groupMove, /pointerId: event\.pointerId/, "Group drag must bind the gesture to its initiating pointer");
assert.match(groupMove, /canvas\.setPointerCapture\(event\.pointerId\)/, "Group drag must retain pointer capture");

const surfaceStart = source.indexOf('if(surface && !component){');
const surfaceEnd = source.indexOf('if(isComponentEffectivelyLocked(component))', surfaceStart);
assert.ok(surfaceStart >= 0 && surfaceEnd > surfaceStart, "Group surface pointer branch must exist");
const surfaceBranch = source.slice(surfaceStart, surfaceEnd);
assert.match(surfaceBranch, /beginGroupMove\(group, p, event\)/,
  "Dragging an unlocked group surface must start the group-move gesture");

const componentStart = source.indexOf('const id=component.dataset.id;');
const componentEnd = source.indexOf('canvas.setPointerCapture(event.pointerId);event.preventDefault();', componentStart);
assert.ok(componentStart >= 0 && componentEnd > componentStart, "Component pointer branch must exist");
const componentBranch = source.slice(componentStart, componentEnd);
assert.match(componentBranch, /selectedGroupMembers[\s\S]*?beginGroupMove\(selectedGroup, p, event\)/,
  "Dragging a member of an explicitly selected group must move its frame and nested manual frames with its components");

assert.match(componentBranch, /const completeSelectedGroup[\s\S]*?if \(completeSelectedGroup\)[\s\S]*?beginGroupMove\(selectedGroup, p, event\)[\s\S]*?event\.preventDefault\(\);\s*clearGestureIntent\(\);\s*return;/,
  "A selected group that cannot move must not fall back to moving only the clicked member");
assert.match(componentBranch, /!isComponentEffectivelyLocked\(el\)/,
  "Locked components must be excluded from ordinary multi-selection movement");

const keyboardStart = source.indexOf("const beginKeyboardMove =");
const keyboardEnd = source.indexOf("const applyKeyboardMoveFrame", keyboardStart);
assert.ok(keyboardStart >= 0 && keyboardEnd > keyboardStart, "Keyboard movement handler must exist");
const keyboardMove = source.slice(keyboardStart, keyboardEnd);
assert.match(keyboardMove, /selectedGroupMembers\.some\(el => isComponentEffectivelyLocked\(el\)\)/,
  "A selected group containing a locked member must not move by keyboard");
assert.match(keyboardMove, /!isComponentEffectivelyLocked\(el\)/,
  "Locked components must be excluded from ordinary keyboard multi-selection movement");
assert.match(source, /if \(!beginKeyboardMove\(\)\) return;/,
  "Rejected keyboard movement must not enqueue a pending gesture");


const finishStart = source.indexOf("const finish=async(event)=>");
const finishEnd = source.indexOf("const restoreCanvasKeyboardFocus", finishStart);
assert.ok(finishStart >= 0 && finishEnd > finishStart, "Pointer gesture finalizer must exist");
const finish = source.slice(finishStart, finishEnd);
assert.match(finish, /cancelAnimationFrame\(pointerMoveFrame\)/,
  "The pending pointer frame must be cancelled before finalization");
assert.match(finish, /processPointerMove\(finalMove\)/,
  "The latest pointer coordinates must be applied before the gesture is saved");
assert.match(finish, /event\.pointerId !== gesture\.pointerId/,
  "A second pointer must not finish another pointer's gesture");
assert.match(finish, /lostpointercapture/,
  "Unexpected pointer-capture loss must finalize the active gesture");

assert.match(source, /pointerId:event\.pointerId,historyCaptured:false,moved:false/,
  "Component move/resize gestures must retain their initiating pointer");
assert.match(source, /pointerId:event\.pointerId\}/,
  "Marquee gestures must retain their initiating pointer");


assert.match(source, /const clearGestureIntent = \(\) => \{\s*sheet\._nexusInteractionActive = false;\s*delete canvas\.dataset\.nexusGestureActive;/,
  "Rejected pointer paths must clear temporary gesture intent");
const pointerDownStart = source.indexOf('listen(canvas,"pointerdown"');
const pointerDownEnd = source.indexOf('listen(canvas, "contextmenu"', pointerDownStart);
assert.ok(pointerDownStart >= 0 && pointerDownEnd > pointerDownStart, "Canvas pointerdown handler must exist");
const pointerDown = source.slice(pointerDownStart, pointerDownEnd);
assert.match(pointerDown, /if \(event\.button !== 0\) \{ clearGestureIntent\(\); return; \}/,
  "Right and middle clicks must not start drag gestures");
assert.match(pointerDown, /if\(isComponentEffectivelyLocked\(component\)\) \{ clearGestureIntent\(\); return; \}/,
  "Clicking a locked component must not leave the Canvas in an active gesture state");
assert.match(pointerDown, /setSelection\(\[\.\.\.next\]\);clearGestureIntent\(\);return;/,
  "Modifier-based selection must finish without leaving gesture intent active");
assert.match(pointerDown, /if \(!selected\.length\) \{ clearGestureIntent\(\); return; \}/,
  "An empty move selection must not leave a stale gesture state");

assert.match(source, /const isComponentEffectivelyLocked = element => \{[\s\S]*?isGroupEffectivelyLocked\(ownerId, sheet\._groupHierarchy\)/,
  "Components must inherit the lock state of their owning and ancestor groups");
assert.match(source, /if \(!element\) return false;/,
  "Empty Canvas pointerdowns must remain eligible for marquee selection");
assert.match(groupMove, /groupMembers\.some\(element => isComponentEffectivelyLocked\(element\)\)/,
  "A group cannot move indirectly when any descendant component inherits a group lock");
assert.match(groupResize, /members\.some\(element => isComponentEffectivelyLocked\(element\)\)/,
  "A group cannot resize indirectly when any descendant component inherits a group lock");

assert.match(source, /const hasLockedDescendantGroup = groupId =>/,
  "Group operations must inspect nested groups for inherited lock restrictions");
assert.match(groupMove, /hasLockedDescendantGroup\(group\.id\)/,
  "A parent group containing a locked descendant group must not move by pointer");
const groupResizeStart = source.indexOf("const beginGroupResize =");
const groupResizeEnd = source.indexOf("canvas.tabIndex = 0;", groupResizeStart);
const groupResize = source.slice(groupResizeStart, groupResizeEnd);
assert.match(groupResize, /hasLockedDescendantGroup\(group\.id\)/,
  "A parent group containing a locked descendant group must not resize by pointer");

const keyboardGroupMoveStart = source.indexOf("const beginKeyboardMove =");
const keyboardGroupMoveEnd = source.indexOf("const applyKeyboardMoveFrame", keyboardGroupMoveStart);
assert.match(source.slice(keyboardGroupMoveStart, keyboardGroupMoveEnd), /hasLockedDescendantGroup\(selectedGroup\.id\)/,
  "A parent group containing a locked descendant group must not move by keyboard");
assert.match(source, /if \(!group \|\| group\.locked \|\| hasLockedDescendantGroup\(group\.id\)\) return;/,
  "Keyboard resizing must respect locked descendant groups");

console.log("Canvas pointer lifecycle regressions passed.");
