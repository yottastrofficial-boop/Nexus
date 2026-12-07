import test from "node:test";
import assert from "node:assert/strict";
import { getCanvasContactAssignments, iterateCanvasContactPairs } from "../scripts/sheets/canvas-connected-corners.js";

const entry = (scope, left, top, right, bottom) => ({
  scope,
  rect: { left, top, right, bottom, width: right - left, height: bottom - top }
});
const names = set => [...set].sort();

test("flattens only the two corners that meet corner-to-corner", () => {
  const result = getCanvasContactAssignments([
    entry("root", 0, 0, 100, 100),
    entry("root", 100, 100, 200, 200)
  ]);
  assert.deepEqual(names(result.assignments[0].corners), ["br"]);
  assert.deepEqual(names(result.assignments[1].corners), ["tl"]);
  assert.equal(result.contacts, 1);
});

test("flattens both corners when a component corner meets the middle of another border", () => {
  const result = getCanvasContactAssignments([
    entry("root", 0, 0, 100, 100),
    entry("root", 100, 25, 200, 75)
  ]);
  assert.deepEqual(names(result.assignments[0].corners), []);
  assert.deepEqual(names(result.assignments[1].corners), ["bl", "tl"]);
  assert.equal(result.contacts, 1);
});

test("records shared side contact and squares only the touching endpoints", () => {
  const result = getCanvasContactAssignments([
    entry("root", 0, 0, 100, 100),
    entry("root", 100, 0, 200, 100)
  ]);
  assert.deepEqual(names(result.assignments[0].corners), ["br", "tr"]);
  assert.deepEqual(names(result.assignments[1].corners), ["bl", "tl"]);
  assert.ok(result.assignments[0].sides.has("right"));
  assert.ok(result.assignments[1].sides.has("left"));
});

test("keeps separate group ownership scopes independent", () => {
  const result = getCanvasContactAssignments([
    entry("component-group:alpha", 0, 0, 100, 100),
    entry("component-group:beta", 100, 100, 200, 200)
  ]);
  assert.deepEqual(names(result.assignments[0].corners), []);
  assert.deepEqual(names(result.assignments[1].corners), []);
  assert.equal(result.contacts, 0);
});

test("allows members of the same group to share connected corners", () => {
  const result = getCanvasContactAssignments([
    entry("component-group:alpha", 0, 0, 100, 100),
    entry("component-group:alpha", 100, 100, 200, 200)
  ]);
  assert.deepEqual(names(result.assignments[0].corners), ["br"]);
  assert.deepEqual(names(result.assignments[1].corners), ["tl"]);
});

test("top-level group surfaces share the outer contact scope with loose components", () => {
  const result = getCanvasContactAssignments([
    entry("canvas-surfaces", 0, 0, 100, 100),
    entry("canvas-surfaces", 100, 100, 200, 200)
  ]);
  assert.deepEqual(names(result.assignments[0].corners), ["br"]);
  assert.deepEqual(names(result.assignments[1].corners), ["tl"]);
});

test("nested group surfaces compare only with sibling group surfaces", () => {
  const result = getCanvasContactAssignments([
    entry("group-children:parent-a", 0, 0, 100, 100),
    entry("group-children:parent-a", 100, 100, 200, 200),
    entry("group-children:parent-b", 200, 200, 300, 300)
  ]);
  assert.deepEqual(names(result.assignments[0].corners), ["br"]);
  assert.deepEqual(names(result.assignments[1].corners), ["tl"]);
  assert.deepEqual(names(result.assignments[2].corners), []);
});

test("the sweep only returns pairs whose bounding boxes can contact", () => {
  const pairs = [...iterateCanvasContactPairs([
    { left: 0, top: 0, right: 10, bottom: 10 },
    { left: 11, top: 11, right: 20, bottom: 20 },
    { left: 100, top: 100, right: 110, bottom: 110 }
  ], 1)];
  assert.deepEqual(pairs, [[0, 1]]);
});
