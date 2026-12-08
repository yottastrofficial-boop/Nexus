import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const play = read("../scripts/sheets/canvas-play-interactions.js");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");

test("play-mode listeners are not installed while the sheet is in editor modes", () => {
  const activationStart = play.indexOf("export function activateCanvasPlayInteractions");
  const activationEnd = play.indexOf("const modifiersOf", activationStart);
  assert.ok(activationStart >= 0 && activationEnd > activationStart);
  const activation = play.slice(activationStart, activationEnd);
  assert.match(activation, /sheet\._nexusPlayCleanup\?\.\(\)/);
  assert.match(activation, /if \(sheet\._mode !== "play"\) return;/,
    "Configuration and Appearance modes must not receive play-mode listeners.");
});

test("pointerdown and delayed hold actions revalidate the active mode", () => {
  const pointerStart = play.indexOf("const onPointerDown=");
  const pointerEnd = play.indexOf("const onPointerUp=", pointerStart);
  assert.ok(pointerStart >= 0 && pointerEnd > pointerStart);
  const pointerDown = play.slice(pointerStart, pointerEnd);
  assert.match(pointerDown, /if\(sheet\._mode!==\"play\"\|\|isControlTarget\(event\)\)return;/,
    "Pointerdown must not start play interactions outside Play mode.");

  const holdStart = play.indexOf("const timers=holdTriggers.map");
  const holdEnd = play.indexOf("},trigger.durationMs));", holdStart);
  assert.ok(holdStart >= 0 && holdEnd > holdStart);
  const holdTimer = play.slice(holdStart, holdEnd);
  assert.match(holdTimer, /if\(sheet\._mode!==\"play\"\)\{clearHoldTimers\(card\.dataset\.id\);return;\}/,
    "A pending hold timer must not execute after leaving Play mode.");
});

test("the sheet cleans up play listeners before activating a new Canvas lifecycle", () => {
  const activationStart = sheet.indexOf("_activateCanvas(html)");
  const activationEnd = sheet.indexOf("\n  }", activationStart);
  assert.ok(activationStart >= 0 && activationEnd > activationStart);
  const activation = sheet.slice(activationStart, activationEnd);
  assert.match(activation, /this\._nexusPlayCleanup\?\.\(\)/);
  assert.match(activation, /activateCanvasPlayInteractions\(this, html\)/);
});

test("a new pointerdown replaces stale click-suppression state for the same card", () => {
  const downStart = play.indexOf("const onPointerDown=");
  const downEnd = play.indexOf("const onPointerUp=", downStart);
  const down = play.slice(downStart, downEnd);
  assert.match(down, /pointerDownFlows\.delete\(card\.dataset\.id\)[\s\S]*?if\(actions\.length\)pointerDownFlows\.set/);
  assert.match(down, /pointerId:event\.pointerId/);
});

test("pointer cancellation clears pending click-suppression state for that pointer", () => {
  const start = play.indexOf("const onDocumentPointerRelease =");
  const end = play.indexOf("document.addEventListener(\"pointerup\"", start);
  assert.ok(start >= 0 && end > start);
  const release = play.slice(start, end);
  assert.match(release, /event\.type === "pointercancel"/);
  assert.match(release, /pending\.pointerId !== event\.pointerId/);
  assert.match(release, /pointerDownFlows\.delete\(id\)/);
});

test("document-level pointer release listeners have matching cleanup", () => {
  assert.match(play, /document\.addEventListener\("pointerup",onDocumentPointerRelease,true\)/);
  assert.match(play, /document\.removeEventListener\("pointerup",onDocumentPointerRelease,true\)/);
  assert.match(play, /document\.addEventListener\("pointercancel",onDocumentPointerRelease,true\)/);
  assert.match(play, /document\.removeEventListener\("pointercancel",onDocumentPointerRelease,true\)/);
});

console.log("Canvas play interaction lifecycle regressions passed.");
