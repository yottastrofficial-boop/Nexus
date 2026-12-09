import assert from "node:assert/strict";
import { getCanvasCornerContactClasses } from "../scripts/sheets/canvas-connected-corners.js";

const rect = (left, top, width, height) => ({
  left, top, right: left + width, bottom: top + height, width, height
});

const adjacent = getCanvasCornerContactClasses([
  rect(0, 0, 100, 100),
  rect(100, 0, 100, 100)
]);
assert.equal(adjacent.contacts, 1);
assert.deepEqual([...adjacent.classes[0]].sort(), ["corner-square-br", "corner-square-tr", "touching-right"]);
assert.deepEqual([...adjacent.classes[1]].sort(), ["corner-square-bl", "corner-square-tl", "touching-left"]);

const partialEdge = getCanvasCornerContactClasses([
  rect(0, 0, 100, 100),
  rect(100, 35, 100, 40)
]);
assert.equal(partialEdge.contacts, 1);
assert.deepEqual([...partialEdge.classes[0]].filter(name => name.startsWith("corner-square")), [], "uncovered corners on the larger card must remain rounded");
assert.deepEqual([...partialEdge.classes[1]].sort(), ["corner-square-bl", "corner-square-tl", "touching-left"]);

const cornerContact = getCanvasCornerContactClasses([
  rect(0, 0, 100, 100),
  rect(100, 100, 80, 80)
]);
assert.equal(cornerContact.contacts, 1);
assert.deepEqual([...cornerContact.classes[0]], ["corner-square-br"]);
assert.deepEqual([...cornerContact.classes[1]], ["corner-square-tl"]);

const separated = getCanvasCornerContactClasses([
  rect(0, 0, 100, 100),
  rect(104, 0, 100, 100)
], 2.5);
assert.equal(separated.contacts, 0);
assert.deepEqual([...separated.classes[0]], []);
assert.deepEqual([...separated.classes[1]], []);

console.log("NEXUS Canvas connected corners: tests passed.");
