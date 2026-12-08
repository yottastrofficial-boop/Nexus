import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const interactions = readFileSync(new URL("../scripts/sheets/canvas-interactions.js", import.meta.url), "utf8");
const sheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");

test("pointer cancellation restores component geometry and group metadata without saving", () => {
  const start = interactions.indexOf("const cancelPointerGesture = () => {");
  const end = interactions.indexOf("\n    };", start);
  assert.ok(start >= 0 && end > start);
  const cancel = interactions.slice(start, end);
  assert.match(cancel, /start\.inlineStyle/);
  assert.match(cancel, /groupStateSnapshots/);
  assert.match(cancel, /restoreGroupState\(snapshot\.group, snapshot\.state\)/);
  assert.match(cancel, /selectionBox\.hidden = true/);
  assert.match(cancel, /sizeReadout\.hidden = true/);
  assert.match(cancel, /canvas\.releasePointerCapture\(active\.pointerId\)/);
  assert.doesNotMatch(cancel, /saveAfterGesture|_saveCanvas/);
});

test("pointercancel and unexpected pointer-capture loss roll back the active gesture", () => {
  assert.match(interactions, /listen\(canvas, "pointercancel", event => \{[\s\S]*?cancelPointerGesture\(\)/);
  assert.match(interactions, /listen\(canvas, "lostpointercapture", event => \{[\s\S]*?cancelPointerGesture\(\)/);
});

test("pointerup applies its final coordinates before committing", () => {
  const start = interactions.indexOf("const finish = async event => {");
  const end = interactions.indexOf("listen(canvas, \"pointerup\", finish)", start);
  assert.ok(start >= 0 && end > start);
  const finish = interactions.slice(start, end);
  assert.match(finish, /event\?\.type === "pointerup"[\s\S]*?processPointerMove\(finalMove\)/);
});

test("cancelled marquee selection restores the original selection and group", () => {
  assert.match(interactions, /originalGroupId:sheet\._selectedGroupId\?\?null/);
  assert.match(interactions, /active\.type === "marquee"[\s\S]*?active\.originalGroupId[\s\S]*?setSelection\(\[\.\.\.active\.original\]\)/);
});

test("cancelled pointer gestures remove only their own history entry", () => {
  assert.match(interactions, /gesture\.historyEntry = sheet\._captureHistory\(\)/);
  assert.match(interactions, /sheet\._undoStack\.indexOf\(active\.historyEntry\)/);
  assert.match(interactions, /sheet\._undoStack\.splice\(historyIndex, 1\)/);
  assert.match(sheet, /const entry = \{ layouts: clone\(layouts\), active \};[\s\S]*?return entry;/);
});

test("Canvas teardown rolls back the active pointer gesture before aborting listeners", () => {
  const start = interactions.indexOf("sheet._nexusKeyCleanup = () => {");
  const end = interactions.indexOf("\n    };", start);
  assert.ok(start >= 0 && end > start);
  const cleanup = interactions.slice(start, end);
  assert.match(cleanup, /cancelPointerGesture\(\);[\s\S]*?listenerScope\.abort\(\)/);
});
