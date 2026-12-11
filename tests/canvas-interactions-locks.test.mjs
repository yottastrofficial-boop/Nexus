import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getMovableCanvasElements } from "../scripts/sheets/canvas-interactions.js";

const makeElement = (id, { hidden = false, classes = [] } = {}) => ({
  dataset: { id },
  hidden,
  classList: { contains: name => classes.includes(name) }
});
const movable = makeElement("movable");
const locked = makeElement("locked", { classes: ["is-locked"] });
const inheritedLocked = makeElement("inherited-locked", { classes: ["is-locked"] });
const hiddenAttribute = makeElement("hidden-attribute", { hidden: true });
const hiddenClass = makeElement("hidden-class", { classes: ["is-layer-hidden"] });
const unselected = makeElement("unselected");

assert.deepEqual(
  getMovableCanvasElements(
    [movable, locked, inheritedLocked, hiddenAttribute, hiddenClass, unselected],
    new Set(["movable", "locked", "inherited-locked", "hidden-attribute", "hidden-class"])
  ),
  [movable],
  "keyboard movement must include only selected, visible and effectively unlocked elements"
);
assert.deepEqual(
  getMovableCanvasElements([locked, hiddenAttribute], new Set(["locked", "hidden-attribute"])),
  [],
  "a fully locked/hidden selection must produce no movable elements"
);
assert.deepEqual(
  getMovableCanvasElements([movable, locked], ["movable", "locked"]),
  [movable],
  "the helper must accept iterable selection IDs as well as a Set"
);

const source = await readFile(new URL("../scripts/sheets/canvas-interactions.js", import.meta.url), "utf8");
const begin = source.slice(source.indexOf("const beginKeyboardMove"), source.indexOf("const applyKeyboardMoveFrame"));
assert.match(begin, /getMovableCanvasElements\(keyboardMoveAllElements, sheet\._selectedIds\)/,
  "keyboard movement must use the shared eligibility filter");
assert.ok(begin.indexOf("getMovableCanvasElements") < begin.indexOf("sheet._captureHistory()"),
  "blocked keyboard movement must be rejected before history is captured");
assert.match(source, /if \(!beginKeyboardMove\(\)\) return false/,
  "keyboard movement queue must stop when no selected element is eligible");

console.log("Canvas interaction lock/visibility regressions passed.");
