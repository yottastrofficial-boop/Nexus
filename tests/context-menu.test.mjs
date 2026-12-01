import test from "node:test";
import assert from "node:assert/strict";
import { getUniversalMenuFocusIndex, getUniversalContextMenuPlacement } from "../scripts/core/context-menu.js";

test("menu universal navega pelos itens habilitados com setas e extremos", () => {
  assert.equal(getUniversalMenuFocusIndex("ArrowDown", 0, 3), 1);
  assert.equal(getUniversalMenuFocusIndex("ArrowDown", 2, 3), 0);
  assert.equal(getUniversalMenuFocusIndex("ArrowUp", 0, 3), 2);
  assert.equal(getUniversalMenuFocusIndex("ArrowUp", -1, 3), 2);
  assert.equal(getUniversalMenuFocusIndex("Home", 2, 3), 0);
  assert.equal(getUniversalMenuFocusIndex("End", 0, 3), 2);
  assert.equal(getUniversalMenuFocusIndex("Escape", 0, 3), -1);
  assert.equal(getUniversalMenuFocusIndex("ArrowDown", 0, 0), -1);
});


test("menu contextual é posicionado dentro do viewport", () => {
  assert.deepEqual(getUniversalContextMenuPlacement(950, 740, 240, 500, 1000, 768), { left: 752, top: 260 });
  assert.deepEqual(getUniversalContextMenuPlacement(12, 14, 180, 120, 800, 600), { left: 12, top: 14 });
});
