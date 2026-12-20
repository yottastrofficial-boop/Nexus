import test from "node:test";
import assert from "node:assert/strict";
import { getUniversalMenuFocusIndex } from "../scripts/core/context-menu.js";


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
