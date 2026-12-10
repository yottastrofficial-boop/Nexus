import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createSheetInteractionState } from "../scripts/sheets/sheet-interaction-state.js";
import { resolveSheetFocusTarget } from "../scripts/sheets/sheet-focus-controller.js";
import { shouldUseLocalTheme } from "../scripts/core/theme.js";

const globalThemeEnvironment = {
  root: { classList: { contains: name => name === "nexus-design-system" } },
  design: { getEffectiveTheme: () => ({ allowPlayerOverrides: true }) }
};
assert.equal(shouldUseLocalTheme({ theme: "linux", canvasColor: "#8fc7ef" }, globalThemeEnvironment), false,
  "retired preset IDs must not force stale local colors over the active Design System");
assert.equal(shouldUseLocalTheme({ theme: "style-medieval" }, globalThemeEnvironment), true,
  "a supported local preset should remain a valid sheet-level override");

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
const template = readFileSync(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
const interactions = readFileSync(new URL("../scripts/core/interactions.js", import.meta.url), "utf8");
const canvasInteractions = readFileSync(new URL("../scripts/sheets/canvas-interactions.js", import.meta.url), "utf8");
const groupRendering = readFileSync(new URL("../scripts/sheets/canvas-group-rendering.js", import.meta.url), "utf8");
const sheetListeners = readFileSync(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");
const groupGeometry = readFileSync(new URL("../scripts/core/group-geometry.js", import.meta.url), "utf8");
const groupHierarchy = readFileSync(new URL("../scripts/core/group-hierarchy.js", import.meta.url), "utf8");
const librarySheetTransfer = readFileSync(new URL("../scripts/sheets/library-sheet-drag-transfer.js", import.meta.url), "utf8");
const propertyValueListeners = readFileSync(new URL("../scripts/sheets/actor-property-value-listeners.js", import.meta.url), "utf8");
const legacyStyles = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
const library = readFileSync(new URL("../scripts/library/library-application.js", import.meta.url), "utf8");
const workspaceCoordinator = readFileSync(new URL("../scripts/core/workspace-window-coordinator.js", import.meta.url), "utf8");
const nexus = readFileSync(new URL("../scripts/nexus-v1.0.0.js", import.meta.url), "utf8");

assert.match(sheet, /targetId:\s*normalizedSelection\.length\s*===\s*0\s*\?\s*this\._componentEditorTargetId\s*:\s*undefined/,
  "sheet selection bridge must preserve the inspector target when visual selection is cleared");
assert.match(sheet, /previousTargetIsValid = components\.some\(component => String\(component\?\.id \?\? ""\) === String\(previousInspectorTarget \?\? ""\)\)/,
  "clearing visual selection must preserve only a component that still exists in the active layout");
assert.match(sheet, /getGroupCompositionBounds/,
  "group Library snapshots must include expanded surface bounds in relative coordinates");
assert.match(sheet, /normalizeGroupBounds/,
  "legacy layout normalization must validate optional manual group frames");
assert.match(sheet, /const minX = members\.reduce/,
  "saving non-free groups must recalculate the content origin without undefined geometry values");
assert.match(canvasInteractions, /movingGroups[\s\S]*?getGroupBoundsMap[\s\S]*?clampGroupMoveDelta/,
  "keyboard movement must clamp the full selected group frame to Canvas limits");
assert.match(canvasInteractions, /const markGestureActive = \(\) =>/,
  "the Canvas must enter gesture state only after a real gesture begins");
assert.match(canvasInteractions, /if\(pointerMoveFrame\)[\s\S]*?processPointerMove\(latest\)/,
  "pointerup must flush the last queued movement before persisting the gesture");
assert.match(canvasInteractions, /Object\.assign\(group, translateGroupGeometry\(group, dx, dy\)\)/,
  "keyboard movement must translate both manual group frames and automatic layout origins");
assert.match(canvasInteractions, /type==="group-resize"/,
  "group resize must be a distinct gesture and must not reuse component scaling");
assert.match(canvasInteractions, /const cancelGesture = event =>[\s\S]*?restoreGroupGeometryState\(cancelled\.groupGeometryStart\)/,
  "pointer cancellation must roll back group frames and member geometry rather than committing a partial gesture.");
assert.match(canvasInteractions, /listen\(canvas,"pointercancel",cancelGesture\)/,
  "pointercancel must have a rollback path distinct from pointerup.");
assert.match(sheet, /this\._redoStack = \[\]/,
  "cancelled gestures must restore the pre-gesture redo stack without mutating its original reference.");
assert.match(canvasInteractions, /edgeAt\(resizeSurface,event\)/,
  "group resizing must use the actual group border and corners as the hit target");
assert.match(canvasInteractions, /import \{ renderCanvasGroups \} from "\.\/canvas-group-rendering\.js"/,
  "the interaction controller must delegate group surfaces to the shared renderer");
assert.doesNotMatch(canvasInteractions, /const renderGroups = \(\) => \{[\s\S]{0,900}createElement\("div"\)/,
  "the gesture controller must not contain a second group surface renderer");
assert.match(groupRendering, /nexus-group-container/,
  "legacy group wrappers must be normalized by the shared renderer before current interactions run");
assert.match(canvasInteractions, /findGroupSurfaceAtEdge[\s\S]*?parentById/,
  "nested groups must resolve resize edges through their ancestor surfaces when a child card receives the pointer event.");
assert.doesNotMatch(canvasInteractions, /nexus-group-resize-handle/,
  "group resizing must not depend on separate button handles");
assert.doesNotMatch(groupRendering, /nexus-group-resize-handle/,
  "the shared renderer must not inject separate group resize buttons");
assert.match(sheet, /resolveStructuralSelection\(/,
  "group creation must use the canonical structural selection resolver");
assert.match(sheet, /structuralSelection\.groupIds[\s\S]*?coveredComponents = new Set\(structuralSelection\.coveredComponentIds\)/,
  "selected parent and child groups must collapse to independent structural roots without flattening their hierarchy.");
assert.match(sheet, /const parentCandidates = \[[\s\S]*?\];\s*const commonParent = parentCandidates\.length && parentCandidates\.every/,
  "root-level selections must remain represented when determining the new group's parent.");
assert.match(sheet, /const inheritsGlobalTheme = !shouldUseLocalTheme\(layout\)/,
  "the sheet theme selector must reflect the effective theme inheritance policy, not only whether the theme ID is retired.");
assert.match(sheet, /selected: inheritsGlobalTheme && String\(profile\.id\) === String\(effectiveProfileId\)/,
  "a saved global profile must not appear selected while a local sheet theme overrides it.");
assert.match(sheet, /getGroupBoundsMap\(layout\.groups, measuredLayoutComponents, nextHierarchy, \{ visibleOnly: true \}\)\.get\(id\)/,
  "new group bounds must include expanded child-group frames measured from the live Canvas geometry.");
assert.match(groupHierarchy, /export function getExplicitlySelectedGroups\(/,
  "explicit group selection semantics must be covered by a reusable hierarchy helper");
assert.match(sheetListeners, /clearFrameChain\(group\.parentGroupId\)/,
  "changing a group's parent must invalidate stale manual frames on affected ancestor containers");
assert.match(sheetListeners, /\["kind","layoutMode","gap","padding","columns","align","showHeader"\]/,
  "changing group geometry settings must clear manual frames before auto-layout recalculates the contents");
assert.match(groupRendering, /getGroupBoundsMap/ ,
  "the shared group renderer must resolve nested frames from content and manual bounds");
assert.match(groupRendering, /nexus-component-containers-background/,
  "group surfaces without an explicit background must inherit the active card category theme.");
assert.match(groupRendering, /nexus-component-containers-border/,
  "group surfaces without an explicit border must inherit the active card category theme.");
assert.match(groupGeometry, /resolveGroupBounds/ ,
  "group geometry must combine content bounds with the optional manual frame");
assert.match(librarySheetTransfer, /getGroupCompositionBounds/ ,
  "Library drag transfers must include expanded group surfaces in relative composition bounds");
assert.match(propertyValueListeners, /writePropertyExpressionInQueue/ ,
  "the property editor must not re-enter the Actor write queue when persisting formulas");
assert.doesNotMatch(legacyStyles, /nexus-group-resize-handle/ ,
  "the legacy visual system must style the independent group resize handles");
assert.match(sheet, /_syncScopedThemeSurfaces\(layout = this\._currentLayout \?\? DEFAULT_LAYOUT\)/,
  "the sheet must implement the scoped-theme synchronization method invoked by layout updates and Design System hooks");
assert.match(sheet, /if\s*\(key\s*===\s*"library"\)[\s\S]*?_openUniversalLibrary/,
  "the floating Library rail action must open the Universal Library");
assert.match(listeners, /sheet\._openUniversalLibrary\s*=\s*\(\)\s*=>[\s\S]*?createActorSheetLibraryContext\(sheet\)/,
  "the sheet must provide the current Universal Library context");
assert.match(listeners, /const targetId = selectedIds\.length === 1 \? selectedIds\[0\] : selectedIds\.length === 0 \? sheet\._componentEditorTargetId : null/,
  "Library definition updates should use the persistent inspector target when canvas selection is empty");
assert.match(listeners, /const id = sheet\._componentEditorTargetId \?\? \[\.\.\.\(sheet\._selectedIds \?\? \[\]\)\]\[0\]/,
  "resource-value edits should resolve the persistent inspector target");
assert.equal((listeners.match(/const id = getInspectorComponentId\(\);/g) ?? []).length, 3,
  "resource value writes and component reset actions must use the exact inspector target, never the first item in a multi-selection");
assert.match(listeners, /const componentId = String\(control\.dataset\.componentId \|\| editor\?\.dataset\.componentId \|\| sheet\._componentEditorTargetId/,
  "interaction editor commands must resolve a stable component target and report missing targets");
assert.match(interactions, /addFlowButton=btn\("\+","add-flow","",\{componentId:String\(component\.id\?\?"\"\)\}\)/,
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
for (const legacy of ['value="linux"', 'value="light"', 'value="steam"', 'value="pixel-art"']) {
  assert.equal(template.includes(legacy), false, `legacy theme option ${legacy} must not remain in the active editor`);
}

console.log("Actor sheet editor regression checks passed.");
