import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../scripts/sheets/canvas-interactions.js", import.meta.url), "utf8");

test("Canvas teardown cancels keyboard movement instead of committing it", () => {
  const start = source.indexOf("sheet._nexusKeyCleanup = () => {");
  const end = source.indexOf("\n    };", start);
  assert.ok(start >= 0 && end > start);
  const cleanup = source.slice(start, end);
  assert.match(cleanup, /cancelPointerGesture\(\);[\s\S]*?cancelKeyboardMove\(\);[\s\S]*?listenerScope\.abort\(\)/);
  assert.doesNotMatch(cleanup, /flushKeyboardMove/);
});

test("keyboard cancellation restores exact component and group snapshots without saving", () => {
  const start = source.indexOf("const cancelKeyboardMove = () => {");
  const end = source.indexOf("const keyboardMoveKeyUp", start);
  assert.ok(start >= 0 && end > start);
  const cancel = source.slice(start, end);
  assert.match(cancel, /cancelAnimationFrame\(keyboardMoveFrame\)/);
  assert.match(cancel, /item\.inlineStyle/);
  assert.match(cancel, /keyboardMoveGroupStateSnapshots/);
  assert.match(cancel, /restoreGroupState\(snapshot\.group, snapshot\.state\)/);
  assert.match(cancel, /sheet\._undoStack\.splice\(historyIndex, 1\)/);
  assert.doesNotMatch(cancel, /saveAfterGesture|_saveCanvas|flushKeyboardMove/);
});

test("keyboard movement does not create history when clamped to zero", () => {
  assert.match(source, /if \(dx === 0 && dy === 0\) return;/);
  assert.match(source, /if \(!touched\.length && keyboardMoveHistoryEntry[\s\S]*?sheet\._undoStack\.splice\(historyIndex, 1\)/);
});

test("keyboard movement captures inline styles and group metadata before editing", () => {
  assert.match(source, /keyboardMoveHistoryEntry = sheet\._captureHistory\(\)/);
  assert.match(source, /keyboardMoveGroupStateSnapshots = captureActiveGroupStates\(\)/);
  assert.match(source, /inlineStyle: \{ left: el\.style\.left, top: el\.style\.top, width: el\.style\.width, height: el\.style\.height \}/);
});
