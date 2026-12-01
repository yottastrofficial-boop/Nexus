import test from "node:test";
import assert from "node:assert/strict";
import { createExplorerSelectionModel } from "../scripts/core/explorer-selection-model.js";

test("supports single, additive and toggle selection with a stable anchor", () => {
  const selection = createExplorerSelectionModel();
  selection.select(["actor:a"], { anchor: "actor:a" });
  selection.select(["actor:b"], { additive: true });
  assert.deepEqual(selection.getKeys(), ["actor:a", "actor:b"]);
  assert.equal(selection.getAnchor(), "actor:b");
  selection.toggle("actor:a");
  assert.deepEqual(selection.getKeys(), ["actor:b"]);
  assert.equal(selection.getAnchor(), "actor:a");
  selection.toggle("actor:c");
  assert.deepEqual(selection.getKeys(), ["actor:b", "actor:c"]);
});

test("selects contiguous visible ranges in either direction", () => {
  const selection = createExplorerSelectionModel();
  selection.select(["a"], { anchor: "a" });
  selection.selectRange(["a", "b", "c", "d"], "a", "c");
  assert.deepEqual(selection.getKeys(), ["a", "b", "c"]);
  assert.equal(selection.getAnchor(), "c");
  selection.selectRange(["a", "b", "c", "d"], "d", "b");
  assert.deepEqual(selection.getKeys(), ["b", "c", "d"]);
  assert.equal(selection.getAnchor(), "b");
});

test("retains only visible resources and repairs a stale anchor", () => {
  const selection = createExplorerSelectionModel();
  selection.select(["a", "b", "c"], { anchor: "c" });
  assert.deepEqual(selection.retainVisible(["a", "b"]), ["a", "b"]);
  assert.equal(selection.getAnchor(), "b");
  assert.deepEqual(selection.retainVisible(["x"]), []);
  assert.equal(selection.size, 0);
  assert.equal(selection.getAnchor(), "");
});

test("select all replaces selection and clear resets both keys and anchor", () => {
  const selection = createExplorerSelectionModel();
  selection.select(["old"]);
  assert.equal(selection.selectAll(["a", "b", "c"]), 3);
  assert.deepEqual(selection.getKeys(), ["a", "b", "c"]);
  assert.equal(selection.clear(), 0);
  assert.deepEqual(selection.getKeys(), []);
  assert.equal(selection.getAnchor(), "");
});
