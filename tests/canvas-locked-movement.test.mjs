import test from "node:test";
import assert from "node:assert/strict";
import { getMovableCanvasElements } from "../scripts/sheets/canvas-interactions.js";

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
