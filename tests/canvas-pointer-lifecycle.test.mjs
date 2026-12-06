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
const surfaceEnd = source.indexOf('if(component?.classList.contains("is-locked"))', surfaceStart);
assert.ok(surfaceStart >= 0 && surfaceEnd > surfaceStart, "Group surface pointer branch must exist");
const surfaceBranch = source.slice(surfaceStart, surfaceEnd);
assert.match(surfaceBranch, /beginGroupMove\(group, p, event\)/,
  "Dragging an unlocked group surface must start the group-move gesture");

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

console.log("Canvas pointer lifecycle regressions passed.");

const groupResizeStart = source.indexOf("const beginGroupResize =");
const groupResizeEnd = source.indexOf("canvas.tabIndex = 0;", groupResizeStart);
assert.ok(groupResizeStart >= 0 && groupResizeEnd > groupResizeStart, "Group resize handler must exist");
const groupResize = source.slice(groupResizeStart, groupResizeEnd);
assert.match(groupResize, /type: "group-resize"/, "Group resize must be a distinct pointer gesture");
assert.match(groupResize, /group\.frame \?\?= \{ \.\.\.frame \}/, "Group frame is initialized independently from child geometry");
assert.match(source, /data-group-resize/, "Group renderer exposes resize handles");
assert.match(source, /resizeCanvasGroupFrame\(gesture\.groupStart/, "Group resize uses bounded geometry");
assert.doesNotMatch(source, /group-resize-disabled/, "Disabled group-resize code is removed");
assert.match(source, /clearGestureIntent\(\); return;/, "Selection-only and blocked pointer paths clear temporary gesture state");

const template = await readFile(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
assert.match(template, /class="nexus-resize nw" data-resize-handle="nw"/, "Component resize affordances must be present in appearance mode");
assert.match(template, /class="nexus-resize se" data-resize-handle="se"/, "Corner resize affordances must be present");
const renderer = await readFile(new URL("../scripts/sheets/canvas-group-rendering.js", import.meta.url), "utf8");
assert.match(renderer, /handle\.dataset\.groupResize = direction/, "Group frame must expose resize handles");
assert.match(renderer, /hasLockedAncestor\(group\.id\) \|\| hasLockedDescendant\(group\.id\)/, "Group surfaces must reflect inherited lock state");

const pointerDownStart = source.indexOf('listen(canvas,"pointerdown"');
const pointerDownBody = source.slice(pointerDownStart, pointerDownStart + 900);
assert.match(pointerDownBody, /if\(event\.button !== 0\)return;/, "Right and middle clicks must reach context menus without starting drag gestures");
