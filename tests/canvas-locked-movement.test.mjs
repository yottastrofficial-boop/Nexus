import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getMovableCanvasElements } from "../scripts/sheets/canvas-interactions.js";

const interactionSource = readFileSync(new URL("../scripts/sheets/canvas-interactions.js", import.meta.url), "utf8");

const element = (id, locked = false) => ({
  dataset: { id },
  classList: { contains: name => name === "is-locked" && locked }
});

test("locked Canvas elements never enter a movement gesture", () => {
  const unlocked = element("free");
  const locked = element("locked", true);
  const inheritedLocked = element("inherited", true);
  const selected = new Set(["free", "locked", "inherited", "missing"]);

  assert.deepEqual(
    getMovableCanvasElements([unlocked, locked, inheritedLocked], selected),
    [unlocked],
    "Directly locked and inherited-locked components must remain stationary"
  );
});

test("movement filtering preserves the selection when every selected element is locked", () => {
  const locked = element("locked", true);
  assert.deepEqual(
    getMovableCanvasElements([locked], new Set(["locked"])),
    [],
    "A selection with no movable elements must not start a gesture"
  );
});

test("pointer and keyboard movement share the locked-element filter", () => {
  assert.match(interactionSource, /const selected=getMovableCanvasElements\(elements\(\),sheet\._selectedIds\)/);
  assert.match(interactionSource, /keyboardMoveElements = getMovableCanvasElements\(keyboardMoveAllElements, sheet\._selectedIds\)/);
});
