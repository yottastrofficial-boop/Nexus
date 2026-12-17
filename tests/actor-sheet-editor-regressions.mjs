import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createSheetInteractionState } from "../scripts/sheets/sheet-interaction-state.js";
import { isCanvasGesturePointer, restoreCanvasGestureStart } from "../scripts/sheets/canvas-interactions.js";
import { resolveSheetFocusTarget } from "../scripts/sheets/sheet-focus-controller.js";
import { shouldUseLocalTheme } from "../scripts/core/theme.js";
import { resolveInspectorContext } from "../scripts/sheets/inspector-context.js";

const globalThemeEnvironment = {
  root: { classList: { contains: name => name === "nexus-design-system" } },
  design: { getEffectiveTheme: () => ({ allowPlayerOverrides: true }) }
};
assert.equal(shouldUseLocalTheme({ theme: "linux", canvasColor: "#8fc7ef" }, globalThemeEnvironment), false,
  "retired preset IDs must not force stale local colors over the active Design System");
assert.equal(shouldUseLocalTheme({ theme: "style-medieval" }, globalThemeEnvironment), true,
  "a supported local preset should remain a valid sheet-level override");

assert.equal(resolveInspectorContext({ selectedIds: ["component-a", "component-b"] }).kind, "multiple-components",
  "the inspector context must describe multi-selection without selecting an arbitrary component");
assert.equal(resolveInspectorContext({ selectedGroup: { id: "group-a", name: "Grupo A" }, selectedIds: ["component-a"] }).label, "Grupo A",
  "a selected group must take precedence over its descendant component selection");
assert.equal(resolveInspectorContext().kind, "empty",
  "the inspector must expose a clear empty context when nothing is selected");





const components = [{ id: "component-a" }, { id: "component-b" }];
const state = createSheetInteractionState({ getComponents: () => components, getGroups: () => [] });

state.setSelection(["component-a"]);
assert.equal(state.inspectorTargetId, "component-a", "single selection should become the inspector target");
state.setSelection([], { targetId: state.inspectorTargetId });
assert.deepEqual([...state.selectedIds], [], "clearing visual selection should clear selected IDs");
assert.equal(state.inspectorTargetId, "component-a", "clearing visual selection should preserve the inspector target");
assert.equal(resolveSheetFocusTarget({
  selectedIds: state.selectedIds,
  focusTargetId: state.inspectorTargetId,
  components
})?.id, "component-a", "the inspector should continue resolving its previous component after canvas blur");

state.setSelection(["component-b"]);
assert.equal(state.inspectorTargetId, "component-b", "selecting another component should replace the inspector target");
state.setSelection(["component-a", "component-b"]);
assert.equal(state.inspectorTargetId, null, "multi-selection must not silently target one component");

const sheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const listeners = readFileSync(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");
const sheetLibraryContext = readFileSync(new URL("../scripts/sheets/actor-sheet-library-context.js", import.meta.url), "utf8");
const aliasListeners = readFileSync(new URL("../scripts/sheets/actor-alias-listeners.js", import.meta.url), "utf8");
const aliasSearch = readFileSync(new URL("../scripts/sheets/alias-search.js", import.meta.url), "utf8");
const template = readFileSync(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
const canvasInteractions = readFileSync(new URL("../scripts/sheets/canvas-interactions.js", import.meta.url), "utf8");
const groupRenderer = readFileSync(new URL("../scripts/sheets/canvas-group-rendering.js", import.meta.url), "utf8");
const connectedCorners = readFileSync(new URL("../scripts/sheets/canvas-connected-corners.js", import.meta.url), "utf8");
const canvasStyles = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
const fallbackStyles = canvasStyles;
assert.match(fallbackStyles, /\.nexus-alias-search[\s\S]*?\.nexus-alias-search-status/,
  "data property search controls must remain styled when the optional Design System is disabled");
const interactions = readFileSync(new URL("../scripts/core/interactions.js", import.meta.url), "utf8");
const library = readFileSync(new URL("../scripts/library/library-application.js", import.meta.url), "utf8");
const workspaceCoordinator = readFileSync(new URL("../scripts/core/workspace-window-coordinator.js", import.meta.url), "utf8");
const nexus = readFileSync(new URL("../scripts/nexus-v1.0.0.js", import.meta.url), "utf8");
const panelWindow = readFileSync(new URL("../scripts/sheets/panel-window.js", import.meta.url), "utf8");
const contextMenu = readFileSync(new URL("../scripts/core/context-menu.js", import.meta.url), "utf8");

assert.ok(template.includes('data-alias-list-search="custom"') && template.includes('data-alias-list-search="native"'),
  "the data editor must expose independent search fields for custom and native properties");
assert.ok(aliasListeners.includes('bindAliasListSearch("custom", "[data-alias-select]")') &&
  aliasListeners.includes('bindAliasListSearch("native", "[data-native-property-select]")'),
  "both property lists must use the shared search interaction");
assert.ok(aliasListeners.includes('option.hidden = !matches') && aliasListeners.includes('event.key === "Escape"'),
  "search must filter options in place and allow clearing with Escape");
assert.ok(aliasSearch.includes("toLocaleLowerCase") && aliasSearch.includes("matchesAliasSearch"),
  "data property matching must be case-insensitive and isolated from persistence");


const layerFilterSource = readFileSync(new URL("../scripts/sheets/layer-filter.js", import.meta.url), "utf8");
assert.ok(template.includes("data-layer-search") && template.includes("data-layer-search-status") && template.includes("data-layer-empty"),
  "the organization panel must expose hierarchy search, result status and an empty state");
assert.ok(listeners.includes("filterLayerEntries(entries, layerSearch.value)"),
  "the hierarchy search must use the tested ancestor-aware filter model");
assert.ok(listeners.includes("folder.hidden = !result.visibleIds.has(id)"),
  "filtering must hide irrelevant rows without rebuilding or mutating the hierarchy");
assert.ok(layerFilterSource.includes("for (const ancestorId of ancestors)"),
  "a matching descendant must keep all ancestor groups visible");
assert.ok(listeners.includes("hiddenByCollapsedAncestor") && listeners.includes("sheet._collapsedLayerGroups?.has(id)"),
  "clearing a hierarchy search must restore the user's collapsed-group state");
assert.ok(listeners.includes("if (layerSearch?.value) layerSearch.dispatchEvent"),
  "changing group expansion during a search must reapply the active filter");

assert.match(sheet, /groupCanvasNodes\(groups, components, layout, nodeRefs, groupDefinition\)/,
  "group creation must use the atomic structural transaction and preserve mixed sibling order");
assert.ok(sheet.includes("const selectedGroupIds = new Set([...requestedGroupIds].filter(id => groupsById.has(id)))"),
  "empty groups must remain in the structural selection even with no component descendants");
assert.match(sheet, /groupIds: \[\.\.\.selectedGroupIds\]/,
  "the selection bridge must preserve multiple selected groups");
assert.match(listeners, /const nextGroups = new Set\(sheet\._selectedGroupIds \?\? \[\]\)/,
  "the layer tree must support additive multi-group selection");
assert.match(sheet, /this\._selectedGroupIds\?\.has\(String\(group\.id\)\)/,
  "empty selected groups must display an active selection state");
assert.match(sheet, /if \(nodeRefs\.length < 2\)/,
  "group creation must count selected groups as well as selected components");
assert.match(sheet, /async _createEmptyGroup\(\)/,
  "the hierarchy must support creating empty organizational groups");
assert.match(sheet, /childOrder: \[\]/,
  "new empty groups must initialize an explicit empty child order");
assert.match(listeners, /data-action="create-empty-group"/,
  "the hierarchy panel must route empty-group creation through a delegated click handler");
assert.match(listeners, /document\.addEventListener\("click", createGroupClickHandler, true\)/,
  "empty-group creation must work when the control is ported outside the sheet root");
assert.match(panelWindow, /this\.element\?\.setAttribute\("data-nexus-floating-for", String\(this\.sheet\?\.id \?\? ""\)\)/,
  "the independent ApplicationV2 panel window must expose its owning sheet identity to delegated actions");
assert.match(listeners, /await sheet\._createEmptyGroup\(\)/,
  "the delegated create-group control must invoke the sheet creation transaction");
assert.match(listeners, /Falha ao criar grupo no Canvas/,
  "empty-group creation failures must be surfaced instead of failing silently");
assert.match(template, /data-action="create-empty-group"/,
  "the hierarchy panel must provide a visible create-group control");
assert.match(sheet, /buildCanvasStructure\(layout\.groups, components, layout\)/,
  "the layer panel must use the ordered mixed Canvas structure");
assert.match(sheet, /Este grupo está oculto ou bloqueado e não pode ser movido/,
  "hierarchy drag and drop must respect inherited hidden and locked states");
assert.match(sheet, /O grupo de destino está oculto ou bloqueado/,
  "hidden or locked groups must reject hierarchy drops");
assert.match(sheet, /async _moveCanvasNode\(nodeRef, destinationGroupId = "", index = undefined\)/,
  "the sheet must persist structural node moves through one transaction");
assert.match(listeners, /addEventListener\("dragstart"/,
  "the layer tree must support dragging components and groups");
assert.match(listeners, /dropPlacement = ratio < 0\.5 \? "before" : "after"/,
  "group rows must expose before/inside/after drop zones so sibling groups can be reordered");
assert.match(listeners, /dropPlacement === "inside"/,
  "the center drop zone of a group must create a nested relationship");
assert.match(sheet, /value\.type === "group" \|\| value\.type === "component"/,
  "layout import must remap typed rootOrder and childOrder references");
assert.match(sheet, /base\.rootOrder = remapReferences\(base\.rootOrder \?\? \[\]\)/,
  "layout import must remap the mixed root order");
assert.match(listeners, /addEventListener\("drop"/,
  "the layer tree must support dropping nodes into groups and between siblings");
assert.match(listeners, /sheet\._moveCanvasNode\?\.\(node, destination, index\)/,
  "drop operations must use the canonical Canvas node movement transaction");
assert.match(template, /draggable="true" data-layer-node-type="{{layer\.kind}}" data-layer-node-id="{{layer\.id}}"/,
  "layer rows must expose stable typed identities to drag and drop");
assert.doesNotMatch(listeners, /removeAttr\("draggable"\)/,
  "the listener setup must not silently disable the layer tree's drag-and-drop interaction");
assert.match(sheet, /normalizeGroupSelection\(/,
  "the sheet must delegate visual-to-structural selection normalization to the canonical hierarchy helper");
assert.match(template, /<summary>[\s\S]*<span>Adicionar<\/span>[\s\S]*data-action="add-component" data-type="custom-card"[\s\S]*data-action="create-empty-group"/,
  "the layer Add menu must expose both custom-card and group creation actions");
assert.match(sheet, /getUniqueGroupDefinitions\(layout\.groups/,
  "the active layout normalizer must deduplicate group IDs before rendering and persistence");
assert.match(sheet, /targetId:\s*normalizedSelection\.length\s*===\s*0\s*\?\s*this\._componentEditorTargetId\s*:\s*undefined/,
  "sheet selection bridge must preserve the inspector target when visual selection is cleared");
assert.match(sheet, /previousTargetIsValid = components\.some\(component => String\(component\?\.id \?\? ""\) === String\(previousInspectorTarget \?\? ""\)\)/,
  "clearing visual selection must preserve only a component that still exists in the active layout");
assert.match(sheet, /_syncScopedThemeSurfaces\(layout = this\._currentLayout \?\? DEFAULT_LAYOUT\)/,
  "the sheet must implement the scoped-theme synchronization method invoked by layout updates and Design System hooks");
assert.match(sheet, /if\s*\(key\s*===\s*"library"\)[\s\S]*?_openUniversalLibrary/,
  "the floating Library rail action must open the Universal Library");
assert.match(listeners, /sheet\._openUniversalLibrary\s*=\s*\(\)\s*=>[\s\S]*?createActorSheetLibraryContext\(sheet\)/,
  "the sheet must provide the current Universal Library context");
assert.match(sheetLibraryContext, /const targetId = selectedIds\.length === 1 \? selectedIds\[0\] : selectedIds\.length === 0 \? sheet\._componentEditorTargetId : null/,
  "Library definition updates should use the persistent inspector target when canvas selection is empty");
assert.match(listeners, /const id = sheet\._componentEditorTargetId \?\? \[\.\.\.\(sheet\._selectedIds \?\? \[\]\)\]\[0\]/,
  "resource-value edits should resolve the persistent inspector target");
assert.equal((listeners.match(/const id = getInspectorComponentId\(\);/g) ?? []).length, 3,
  "resource value writes and component reset actions must use the exact inspector target, never the first item in a multi-selection");
assert.match(listeners, /const componentId = String\(control\.dataset\.componentId \|\| editor\?\.dataset\.componentId \|\| sheet\._componentEditorTargetId/,
  "interaction editor commands must resolve a stable component target and report missing targets");
assert.match(interactions, /addFlowButton=btn\("Adicionar comportamento","add-flow","",\{componentId:String\(component\.id\?\?"\"\)\}\)/,
  "the add-flow control must carry its component identity explicitly");
assert.match(nexus, /_nexusOpenPromise/,
  "concurrent public Library opens must share a single in-flight application render");
assert.match(library, /this\._workspaceRuntime\?\.applications\.get\(this\._workspaceWindowId\) === this/,
  "closing an obsolete Library instance must not unregister its replacement");
assert.match(library, /dragend alone also fires for Escape\/cancel and must never create a window/,
  "dragend alone must never detach a tab after cancellation");
assert.match(workspaceCoordinator, /const pending = opening\.get\(id\)/,
  "closing a workspace window must await any in-flight application creation");
assert.match(template, /#each nexus\.themeChoices/,
  "the theme selector must be generated from the current Design System and Library choices");
assert.doesNotMatch(canvasInteractions, /_mode\s*!==?\s*["']appearance["']|_mode\s*===?\s*["']appearance["']/,
  "Canvas interaction guards must use the normalized edit/play modes, not the retired appearance mode");
assert.match(canvasInteractions, /beginGroupMove\(group,\s*p,\s*event\)/,
  "pointer interaction on a group surface must start the group-move gesture");
assert.match(canvasInteractions, /isOwnedSheetInteractionTarget\(event\.target, sheet\.id\)[\s\S]*?insidePanel \|\| insideOwnedFloatingPanel/,
  "pointerdown inside this sheet's portaled ApplicationV2 panel must preserve Canvas selection until the panel action runs");
assert.match(canvasInteractions, /ownerId: sheet\.id/,
  "the Canvas context menu must carry the owning sheet identity so grouping actions do not clear selection");
assert.match(contextMenu, /ownerId = null[\s\S]*?menu\.dataset\.nexusSheetInteractionOwner = String\(ownerId\)/,
  "the shared context menu must expose its optional owning sheet identity");
assert.match(canvasInteractions, /renderCanvasGroups\(sheet,\s*root\)/,
  "edit mode must use the canonical group renderer instead of maintaining a second renderer");
assert.match(groupRenderer, /sheet\._mode\s*!==\s*["']edit["']/,
  "group surfaces must remain interactive in the normalized edit mode");
assert.match(groupRenderer, /owner\.backgroundColor\s*\?\?/,
  "group members must inherit their owning group's configured background");
assert.match(groupRenderer, /group\.backgroundColor\s*\?\?/,
  "group surfaces must preserve their configured background after canonical rendering");
assert.match(groupRenderer, /group\.borderColor\s*\?\?/,
  "group surfaces must preserve their configured border color after canonical rendering");
assert.doesNotMatch(canvasInteractions, /Number\.isFinite\(group\.(?:x|y|w|h)\)/,
  "alignment must derive group bounds from live members, not stale persisted coordinates");
assert.doesNotMatch(groupRenderer, /Object\.assign\(group,\s*\{\s*x/,
  "rendering must not mutate persisted group geometry as a side effect");
assert.match(connectedCorners, /canvas.querySelectorAll\(".nexus-component"\)/,
  "Canvas components must participate in connected-corner geometry");
assert.match(connectedCorners, /canvas.querySelectorAll\(".nexus-group-surface"\)/,
  "Group surfaces must participate in connected-corner geometry");
const finalGroupStyles = canvasStyles.slice(canvasStyles.lastIndexOf("/* NEXUS Canvas — superfícies hierárquicas"));
assert.ok(canvasStyles.includes(".nexus-canvas .nexus-component.is-selected") && canvasStyles.includes("outline: 2px solid var(--nexus-highlight-color"),
  "selected components must have a clearly visible highlight outline in edit mode");
assert.match(finalGroupStyles, /border-color: var\(--nexus-component-border/,
  "group members must retain their configured border/divider by default");
for (const legacy of ['value="linux"', 'value="light"', 'value="steam"', 'value="pixel-art"']) {
  assert.equal(template.includes(legacy), false, `legacy theme option ${legacy} must not remain in the active editor`);
}

assert.match(sheet, /moveCanvasNodes\(/,
  "the layer-parent command must use the canonical multi-node move transaction");
assert.match(sheet, /ungroupCanvasNodes\(/,
  "ungrouping must preserve mixed child order through the structural transaction");


assert.match(canvasInteractions, /pointerId:event\.pointerId/,
  "every pointer gesture must retain the ID of its initiating pointer");
assert.match(canvasInteractions, /listen\(canvas,"pointerup",finish\)[\s\S]*?listen\(canvas,"pointercancel",cancel\)/,
  "pointerup must commit while pointercancel follows the rollback path");
assert.match(canvasInteractions, /if \(!isCanvasGesturePointer\(gesture, event\)\) return;/,
  "foreign pointer events must not mutate or terminate the active gesture");

const pointerGesture = { pointerId: 7 };
assert.equal(isCanvasGesturePointer(pointerGesture, { pointerId: 7 }), true,
  "only the pointer that started a Canvas gesture may continue it");
assert.equal(isCanvasGesturePointer(pointerGesture, { pointerId: 8 }), false,
  "secondary pointers must not mutate an active Canvas gesture");
assert.equal(isCanvasGesturePointer(pointerGesture, {}), false,
  "events without the owning pointer ID must not finish a gesture");
const visualNode = { style: { left: "90px", top: "80px", width: "40px", height: "30px" } };
restoreCanvasGestureStart({ starts: [{ el: visualNode, x: 10, y: 20, w: 100, h: 60 }] });
assert.deepEqual(visualNode.style, { left: "10px", top: "20px", width: "100px", height: "60px" },
  "canceling a pointer gesture must restore the exact starting card geometry");
console.log("Actor sheet editor regression checks passed.");

 
assert.match(listeners, /setAttribute\("aria-expanded", String\(!collapsed\)\)/,
  "collapsing a layer group must keep its expanded state accessible");
assert.match(template, /nexus-layer-order-controls/,
  "the layer panel must expose grouped, icon-led ordering controls");
assert.match(template, /fa-eye-slash/);
assert.match(template, /fa-lock-open/);

 
assert.match(sheet, /hasCustomBorder/,
  "grouped component rendering must distinguish explicit border customization from transparent defaults");
assert.match(sheet, /inheritedHiddenOnly: !!state\.inheritedHidden && !state\.ownHidden/,
  "a layer hidden only by an ancestor must be distinguished from its own hidden state");
assert.match(sheet, /inheritedLockedOnly: !!state\.inheritedLocked && !state\.ownLocked/,
  "a layer locked only by an ancestor must be distinguished from its own lock state");
assert.match(template, /layer\.inheritedHiddenOnly\}\}disabled/,
  "visibility controls inherited exclusively from an ancestor must be disabled");
assert.match(template, /layer\.inheritedLockedOnly\}\}disabled/,
  "lock controls inherited exclusively from an ancestor must be disabled");
assert.match(template, /component\.hasCustomBorder/,
  "the component template must only apply a custom border variable when one is explicitly visible");
assert.match(canvasStyles, /nexus-component\.is-group-member:not\(\.has-custom-border\):not\(\.is-selected\)/,
  "group members must retain a visible group-colored border when no custom border is set");

assert.ok(sheet.includes('group.geometryMode === "fixed" && (normalizeGroupFrame(group.frame) || normalizeGroupFrame(group))'),
  "saving Canvas components must preserve valid explicit and legacy fixed group frames");
const duplicateMethod = sheet.slice(sheet.indexOf("async _duplicateComponents"), sheet.indexOf("async _newLayout"));
assert.ok(duplicateMethod.includes("createGroupClipboardPayload"),
  "component duplication must use the hierarchy-aware clipboard snapshot");
assert.ok(duplicateMethod.includes("remapGroupClipboardPayload"),
  "duplicated groups must receive remapped IDs and internal references");
assert.ok(duplicateMethod.indexOf("if (!payload.components.length && !payload.groups.length) return;") < duplicateMethod.indexOf("this._captureHistory()"),
  "invalid duplication requests must not create a meaningless undo entry");
assert.ok(duplicateMethod.includes("getGroupClipboardTranslation(remapped, layout, offset)") && duplicateMethod.includes("translateGroupFrame(group, dx, dy)"),
  "duplicated fixed group frames must move with their copied cards");
const restoreHistoryMethod = sheet.slice(sheet.indexOf("async _restoreHistory"), sheet.indexOf("_beginLayerRename"));
assert.ok(restoreHistoryMethod.includes("this._selectedGroupIds = new Set();"),
  "undo/redo must clear multi-group structural selection together with component and single-group selection");
assert.ok(restoreHistoryMethod.indexOf("this._selectedGroupIds = new Set();") < restoreHistoryMethod.indexOf("this.render({ force: true })"),
  "history restoration must clear stale group selection before rerendering the Canvas");
assert.ok(restoreHistoryMethod.includes('this._writeLayouts(clone(state.layouts), state.active, { render: false })'),
  "history restoration should defer rendering until the stale selections have been cleared");


const movedRoot = { id: "root", frame: { x: 40, y: 50, w: 200, h: 120 }, layoutOrigin: { x: 44, y: 54 }, transient: true };
const movedNested = { id: "nested", geometryMode: "fixed", x: 70, y: 80, w: 100, h: 70 };
restoreCanvasGestureStart({
  type: "group-move",
  groupTargets: [movedRoot, movedNested],
  groupSnapshot: [
    { id: "root", frame: { x: 10, y: 20, w: 200, h: 120 }, layoutOrigin: { x: 14, y: 24 } },
    { id: "nested", geometryMode: "fixed", x: 30, y: 40, w: 100, h: 70 }
  ]
});
assert.deepEqual(movedRoot, {
  id: "root", frame: { x: 10, y: 20, w: 200, h: 120 }, layoutOrigin: { x: 14, y: 24 }
}, "canceling group movement must restore every affected group frame and layout origin");
assert.deepEqual(movedNested, {
  id: "nested", geometryMode: "fixed", x: 30, y: 40, w: 100, h: 70
}, "canceling group movement must restore nested fixed frames");


