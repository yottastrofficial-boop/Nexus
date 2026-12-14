import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getMovableCanvasElements, getMovableGroupElements, getMovableGroupSubtreeIds } from "../scripts/sheets/canvas-interactions.js";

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

const group = { id: "parent", locked: false, hidden: false };
const lockedGroup = { id: "locked-parent", locked: true, hidden: false };
const hiddenGroup = { id: "hidden-parent", locked: false, hidden: true };
const childGroup = { id: "child", locked: false, hidden: false };
assert.deepEqual(
  getMovableGroupElements(group, [], [movable, locked, hiddenClass]),
  [movable],
  "a group move must retain eligible descendants while leaving individually locked/hidden members selected but stationary"
);
assert.deepEqual(
  getMovableGroupElements(group, [childGroup, lockedGroup], [movable]),
  [],
  "a locked ancestor must prevent movement of the entire descendant group"
);
assert.deepEqual(
  getMovableGroupElements(group, [hiddenGroup], [movable]),
  [],
  "a hidden ancestor must prevent movement of the entire descendant group"
);
assert.deepEqual(
  getMovableGroupElements({ ...group, locked: true }, [], [movable]),
  [],
  "a locked group must not move any descendants"
);
assert.deepEqual(
  getMovableGroupElements({ ...group, hidden: true }, [], [movable]),
  [],
  "a hidden group must not move any descendants"
);
assert.deepEqual(
  getMovableGroupElements(group, [], [locked, hiddenClass]),
  [],
  "a group with no eligible descendants must be a no-op"
);

const source = await readFile(new URL("../scripts/sheets/canvas-interactions.js", import.meta.url), "utf8");
const groupMove = source.slice(source.indexOf("const beginGroupMove"), source.indexOf('canvas.tabIndex = 0'));
assert.match(groupMove, /getMovableGroupElements\(group, ancestors, groupMembers\)/,
  "group pointer movement must use the same effective visibility/lock policy as keyboard movement");
assert.match(groupMove, /setSelection\(groupMembers\.map/ ,
  "mixed group selection must retain locked/hidden members in the visual selection");
assert.match(groupMove, /const starts = movableMembers\.map/,
  "only eligible descendants may enter the group movement gesture");
assert.match(source, /const clearPointerIntent = \(\) =>/,
  "selection-only pointer paths must have a shared gesture-state cleanup");
const pointerDown = source.slice(source.indexOf('listen(canvas,"pointerdown"'), source.indexOf("let lastCursorTarget"));
assert.match(pointerDown, /setSelection\(\[\.\.\.next\]\);\s*clearPointerIntent\(\)/,
  "modifier-clicking a group must not leave the Canvas in an active gesture state");
assert.match(pointerDown, /if\(component\?\.classList\.contains\("is-locked"\)\) \{ clearPointerIntent\(\); return; \}/,
  "clicking a locked component must clear the transient pointer state");

const begin = source.slice(source.indexOf("const beginKeyboardMove"), source.indexOf("const applyKeyboardMoveFrame"));
assert.match(begin, /getMovableCanvasElements\(keyboardMoveAllElements, sheet\._selectedIds\)/,
  "keyboard movement must use the shared eligibility filter");
assert.ok(begin.indexOf("getMovableCanvasElements") < begin.indexOf("sheet._captureHistory()"),
  "blocked keyboard movement must be rejected before history is captured");
assert.match(source, /if \(!beginKeyboardMove\(\)\) return false/,
  "keyboard movement queue must stop when no selected element is eligible");

console.log("Canvas interaction lock/visibility regressions passed.");

const rendererSource = await readFile(new URL("../scripts/sheets/canvas-group-rendering.js", import.meta.url), "utf8");
assert.match(rendererSource, /getEffectiveGroupFlags\(group\.id, hierarchy\)/,
  "nested group surfaces must use inherited visibility and lock state");
assert.match(rendererSource, /surface\.hidden = effectiveState\.hidden/,
  "a group surface must be hidden when any ancestor is hidden");

const sheetSource = await readFile(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const structureSource = await readFile(new URL("../scripts/core/canvas-structure.js", import.meta.url), "utf8");
const ungroupMethod = sheetSource.slice(sheetSource.indexOf("async _ungroupSelection"), sheetSource.indexOf("async _resetGlobalAppearance"));
assert.match(ungroupMethod, /explicitlySelectedGroups/,
  "ungrouping must prioritize explicit structural group selection over descendant components");
assert.match(ungroupMethod, /ungroupCanvasNodes\(groups, components, layout, selectedGroups\.map/,
  "ungrouping must commit the promoted mixed children through the canonical order transaction");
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
assert.match(batchSheetSource, /moveCanvasNodes\(groups, components, layout, nodeRefs, destinationId\)/,
  "batch layer moves must use the canonical mixed-node structural transaction");
assert.match(structureSource, /coveredComponents/,
  "components inside selected groups must move with their selected ancestor instead of being detached");
assert.match(batchSheetSource, /result\.movedComponentIds/,
  "the layer command must validate direct component moves separately from carried descendants");
assert.ok(batchSheetSource.indexOf("if (!result.changed) return false;") < batchSheetSource.indexOf("this._captureHistory()"),
  "no-op batch moves must not create undo entries");

const groupGeometryImport = source.slice(0, source.indexOf("export function activateCanvasInteractions"));
assert.ok(groupGeometryImport.includes("computeGroupFrames, translateGroupContents, normalizeGroupFrame"),
  "Canvas gestures must use canonical group geometry for both live bounds and fixed-frame translation");
assert.ok(source.includes("const groupStart = frameMap.get(String(group.id))"),
  "group movement must use the canonical frame, not only the bounds of movable cards");
assert.ok(source.includes("if (!starts.length && !hasFixedFrame) return false"),
  "an empty fixed group must remain movable even without descendant components");
assert.ok(source.includes("translateGroupContents(gesture.groupSnapshot, [], gesture.group.id, mx, my, sheet._groupHierarchy)"),
  "moving a group must translate its nested fixed frames by the same delta as its movable cards");
assert.ok(source.includes("const { frames } = computeGroupFrames(activeGroups, geometryComponents, sheet._groupHierarchy)"),
  "live group surfaces must respect fixed frames and content-derived frames through one geometry model");

assert.ok(source.includes("const beginGroupResize = (group, direction, p, event) =>"),
  "fixed group frames must expose a dedicated pointer-resize gesture");
assert.ok(source.includes('type: "group-resize", pointerId: event.pointerId, direction, start: p'),
  "group resizing must be modeled as a separate gesture from card resizing");
assert.ok(source.includes("resizeGroupFrame(sheet._activeGroups ?? [], g.id, box)"),
  "pointer resizing must persist through the canonical fixed-frame operation");
assert.ok(source.includes('event.target?.closest?.(".nexus-group-resize-handle")'),
  "resize handles must be recognized before generic button interactions are ignored");
assert.ok(source.includes('event.target?.closest?.(".nexus-group-resize-handle")') && source.includes('["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]'),
  "group resize handles must support keyboard arrow adjustments");

assert.ok(source.includes("computeGroupFrames(sheet._activeGroups ?? [], geometryComponents, sheet._groupHierarchy)"),
  "pointer and keyboard group gestures must reuse the cached hierarchy instead of rebuilding it per frame");

assert.ok(source.includes('if (gesture.type === "group-move" || gesture.type === "group-resize")')
  && source.includes('for (const member of membersByGroupId.get(String(gesture.group.id)) ?? []) excluded.add(member.dataset.id)'),
  "group alignment must ignore its own descendants and only snap against external Canvas elements");

const nestedGroupTree = {
  children: new Map([
    ["parent", ["open-child", "locked-child"]],
    ["open-child", ["open-grandchild"]],
    ["locked-child", ["locked-grandchild"]],
    ["open-grandchild", []],
    ["locked-grandchild", []]
  ])
};
const nestedGroupRecords = [
  { id: "parent" },
  { id: "open-child", geometryMode: "fixed" },
  { id: "open-grandchild", geometryMode: "fixed" },
  { id: "locked-child", geometryMode: "fixed", locked: true },
  { id: "locked-grandchild", geometryMode: "fixed" }
];
assert.deepEqual(
  [...getMovableGroupSubtreeIds("parent", nestedGroupTree, nestedGroupRecords)].sort(),
  ["open-child", "open-grandchild", "parent"],
  "a locked nested group must stop movement propagation to its frame and all deeper descendants"
);
assert.deepEqual(
  [...getMovableGroupSubtreeIds("locked-child", nestedGroupTree, nestedGroupRecords)],
  [],
  "a locked group cannot initiate a movable structural subtree"
);

assert.ok(source.includes("getMovableGroupSubtreeIds(group.id, sheet._groupHierarchy, sheet._activeGroups ?? [])"),
  "ancestor group movement must calculate which nested group frames are eligible to move");
assert.ok(source.includes("filter(item => movableGroupIds.has(String(item.id)))"),
  "locked and hidden nested group frames must be excluded from the translated group snapshot");
const pasteMethod = source.slice(source.indexOf("const pasteClipboardComponents"), source.indexOf("const cutSelectedComponents"));
assert.ok(pasteMethod.includes("remapGroupClipboardPayload(clipboard"),
  "pasting must remap group and component IDs while preserving their internal hierarchy");
assert.ok(pasteMethod.includes("getGroupClipboardTranslation(remapped, layout, offset)") && pasteMethod.includes("translateGroupFrame(group, dx, dy)"),
  "pasted fixed group frames must move with their copied cards");
assert.ok(pasteMethod.includes("if (!copies.length && !groupCopies.length) return false;"),
  "clipboard paste must support group-only payloads while rejecting empty payloads");
assert.ok(pasteMethod.indexOf("if (!layout) return false;") < pasteMethod.indexOf("sheet._captureHistory()"),
  "a failed paste without an active layout must not create an undo entry");
assert.ok(source.includes('!sheet._clipboard?.groups?.length'),
  "keyboard paste must accept group-only clipboard payloads, including empty fixed groups");
