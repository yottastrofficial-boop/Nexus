import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const interactions = await read("../scripts/sheets/canvas-interactions.js");
const sheet = await read("../scripts/sheets/actor-sheet-v1.0.0.js");

test("pointer gesture cancellation runs before listener scope teardown", () => {
  const cleanupStart = interactions.indexOf("sheet._nexusKeyCleanup = () => {");
  const cleanupEnd = interactions.indexOf("\n    };", cleanupStart);
  assert.ok(cleanupStart >= 0 && cleanupEnd > cleanupStart);
  const cleanup = interactions.slice(cleanupStart, cleanupEnd);
  assert.match(cleanup, /cancelPointerGesture\(\);[\s\S]*?listenerScope\.abort\(\)/,
    "An active gesture must be rolled back while its controller and DOM are still available.");
});

test("cancellation stops pending pointer frames and releases pointer capture", () => {
  const start = interactions.indexOf("const cancelPointerGesture = () => {");
  const end = interactions.indexOf("sheet._nexusKeyCleanup = () => {", start);
  assert.ok(start >= 0 && end > start);
  const cancel = interactions.slice(start, end);
  assert.match(cancel, /cancelAnimationFrame\(pointerMoveFrame\)/);
  assert.match(cancel, /latestPointerMove = null/);
  assert.match(cancel, /canvas\.releasePointerCapture\(active\.pointerId\)/);
  assert.match(cancel, /gesture = null/);
});

test("cancellation restores component geometry and group frame state", () => {
  const start = interactions.indexOf("const cancelPointerGesture = () => {");
  const end = interactions.indexOf("sheet._nexusKeyCleanup = () => {", start);
  const cancel = interactions.slice(start, end);
  assert.match(cancel, /start\.inlineStyle/);
  assert.match(cancel, /restoreGroupState\(active\.group, active\.groupStateStart\)/);
  assert.match(cancel, /restoreGroupState\(item\.group, item\.groupStateStart\)/);
  assert.match(cancel, /selectionBox\.hidden = true/);
  assert.match(cancel, /sizeReadout\.hidden = true/);
  assert.match(cancel, /clearGuides\(\)/);
});

test("cancelled marquee selection restores the selection captured at pointerdown", () => {
  assert.match(interactions, /originalGroupId:sheet\._selectedGroupId\?\?null/);
  const start = interactions.indexOf("const cancelPointerGesture = () => {");
  const end = interactions.indexOf("sheet._nexusKeyCleanup = () => {", start);
  assert.match(interactions.slice(start, end), /active\.type === "marquee"[\s\S]*?setSelection\(\[\.\.\.active\.original\], active\.originalGroupId\)/);
});

test("cancelled pointer gestures remove only their own undo snapshot", () => {
  const start = interactions.indexOf("const cancelPointerGesture = () => {");
  const end = interactions.indexOf("sheet._nexusKeyCleanup = () => {", start);
  const cancel = interactions.slice(start, end);
  assert.match(interactions, /gesture\.historyEntry = sheet\._captureHistory\(\)/);
  assert.match(cancel, /sheet\._undoStack\.indexOf\(active\.historyEntry\)/);
  assert.match(cancel, /sheet\._undoStack\.splice\(historyIndex, 1\)/);
  assert.match(sheet, /const entry = \{ layouts: clone\(layouts\), active \};[\s\S]*?return entry;/);
});

test("cancellation never saves the unfinished pointer gesture", () => {
  const start = interactions.indexOf("const cancelPointerGesture = () => {");
  const end = interactions.indexOf("sheet._nexusKeyCleanup = () => {", start);
  const cancel = interactions.slice(start, end);
  assert.doesNotMatch(cancel, /saveAfterGesture|_saveCanvas/);
  assert.match(cancel, /renderGroups\(\)[\s\S]*?setSelection\(/);
});

console.log("Canvas pointer cancellation regressions passed.");

test("Canvas teardown disposes group geometry observers after rollback", () => {
  const cleanupStart = interactions.indexOf("sheet._nexusKeyCleanup = () => {");
  const cleanupEnd = interactions.indexOf("\\n    };", cleanupStart);
  assert.ok(cleanupStart >= 0 && cleanupEnd > cleanupStart);
  const cleanup = interactions.slice(cleanupStart, cleanupEnd);
  assert.match(cleanup, /cancelPointerGesture\\(\\);[\\s\\S]*?sheet\\._nexusGroupObserverCleanup\\?\\.\\(\\);[\\s\\S]*?sheet\\._nexusGroupObserverCleanup = null;[\\s\\S]*?listenerScope\\.abort\\(\\)/,
    "Observers reattached during gesture rollback must not outlive the Canvas lifecycle.");
});
