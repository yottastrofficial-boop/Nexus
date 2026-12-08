import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../scripts/sheets/canvas-interactions.js", import.meta.url), "utf8");

test("Canvas teardown cancels keyboard movement instead of committing it", () => {
  const cleanupStart = source.indexOf("sheet._nexusKeyCleanup = () => {");
  const cleanupEnd = source.indexOf("\n    };", cleanupStart);
  assert.ok(cleanupStart >= 0 && cleanupEnd > cleanupStart);
  const cleanup = source.slice(cleanupStart, cleanupEnd);
  assert.match(cleanup, /cancelPointerGesture\(\);[\s\S]*?cancelKeyboardMove\(\);[\s\S]*?cancelAnimationFrame\(cornerFrame\);[\s\S]*?sizeReadout\.remove\(\);[\s\S]*?listenerScope\.abort\(\)/);
  assert.doesNotMatch(cleanup, /flushKeyboardMove/);
});

test("keyboard cancellation restores component and group snapshots without saving", () => {
  const start = source.indexOf("const cancelKeyboardMove = () => {");
  const end = source.indexOf("const keyboardMoveKeyUp", start);
  assert.ok(start >= 0 && end > start);
  const cancel = source.slice(start, end);
  assert.match(cancel, /cancelAnimationFrame\(keyboardMoveFrame\)/);
  assert.match(cancel, /item\.inlineStyle/);
  assert.match(cancel, /keyboardMoveGroupStateSnapshots/);
  assert.match(cancel, /restoreGroupState\(snapshot\.group, snapshot\.state\)/);
  assert.match(cancel, /sheet\._undoStack\.splice\(historyIndex, 1\)/);
  assert.match(cancel, /renderGroups\(\)[\s\S]*?setSelection\(/);
  assert.doesNotMatch(cancel, /saveAfterGesture|_saveCanvas|flushKeyboardMove/);
});

test("keyboard movement snapshots all group metadata and exact component inline styles", () => {
  assert.match(source, /keyboardMoveGroupStateSnapshots = \(sheet\._activeGroups \?\? \[\]\)\.map\(group =>/);
  assert.match(source, /inlineStyle: \{ left: el\.style\.left, top: el\.style\.top, width: el\.style\.width, height: el\.style\.height \}/);
});

test("a keyboard movement clamped to zero does not create a saved change", () => {
  assert.match(source, /const dx = clamp\(keyboardMoveDeltaX[\s\S]*?if \(dx === 0 && dy === 0\) return;/);
  assert.match(source, /if \(!touched\.length && keyboardMoveHistoryEntry[\s\S]*?sheet\._undoStack\.splice\(historyIndex, 1\)/);
});

console.log("Canvas keyboard cancellation regressions passed.");
