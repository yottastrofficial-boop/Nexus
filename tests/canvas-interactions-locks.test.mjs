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

const sheetSource = await readFile(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const ungroupMethod = sheetSource.slice(sheetSource.indexOf("async _ungroupSelection"), sheetSource.indexOf("async _resetGlobalAppearance"));
assert.match(ungroupMethod, /getGroupsForUngroup\(layout\.groups \?\? \[\], ids, this\._selectedGroupId, hierarchy\)/,
  "the sheet must prioritize the explicit group selection over the full descendant component selection");
const reorderMethod = sheetSource.slice(sheetSource.indexOf("async _reorderLayer"), sheetSource.indexOf("async _setLayerParent"));
assert.ok(reorderMethod.indexOf("if (!reparented.ok) return;") < reorderMethod.indexOf("this._captureHistory()"),
  "failed group reparenting must not add an undo entry");
const componentReorderBranch = reorderMethod.slice(reorderMethod.indexOf("} else {"));
assert.ok(componentReorderBranch.indexOf("if (!reassigned.ok) return;") < componentReorderBranch.indexOf("this._captureHistory()"),
  "failed component reassignment must not add an undo entry");
const setParentMethod = sheetSource.slice(sheetSource.indexOf("async _setLayerParent"), sheetSource.indexOf("async _saveCanvas"));
assert.ok(setParentMethod.indexOf("if (!result.ok)") >= 0 && setParentMethod.indexOf("if (!result.ok)") < setParentMethod.indexOf("this._captureHistory()"),
  "failed batch layer moves must be rejected before an undo entry is captured");

const batchSheetSource = sheetSource.slice(sheetSource.indexOf("async _setLayerParent"), sheetSource.indexOf("async _saveCanvas"));
assert.match(batchSheetSource, /reparentGroups\(nextGroups, requestedGroupIds, destinationId\)/,
  "batch layer moves must use the atomic hierarchy helper");
assert.match(batchSheetSource, /carriedComponentIds/,
  "selected components inside moved groups must remain attached to their selected ancestor");
assert.ok(batchSheetSource.indexOf("if (!groupChanged && !componentChanged) return false;") < batchSheetSource.indexOf("this._captureHistory()"),
  "no-op batch moves must not create undo entries");
