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
assert.equal(state.focusedComponentId, "component-a", "single selection should become the focused component");
state.setSelection([], { targetId: state.focusedComponentId });
assert.deepEqual([...state.selectedIds], [], "clearing visual selection should clear selected IDs");
assert.equal(state.focusedComponentId, "component-a", "clearing visual selection should preserve the focused component");
assert.equal(resolveSheetFocusTarget({
  selectedIds: state.selectedIds,
  focusTargetId: state.focusedComponentId,
  components
})?.id, "component-a", "the inspector should continue resolving its previous component after canvas blur");

state.setSelection(["component-b"]);
assert.equal(state.focusedComponentId, "component-b", "selecting another component should replace the focused component");
state.setSelection(["component-a", "component-b"]);
assert.equal(state.focusedComponentId, null, "multi-selection must not silently target one component");

const sheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const listeners = readFileSync(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");
const template = readFileSync(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
const interactions = readFileSync(new URL("../scripts/core/interactions.js", import.meta.url), "utf8");
const library = readFileSync(new URL("../scripts/library/library-application.js", import.meta.url), "utf8");
const workspaceCoordinator = readFileSync(new URL("../scripts/core/workspace-window-coordinator.js", import.meta.url), "utf8");
const nexus = readFileSync(new URL("../scripts/nexus-v1.0.0.js", import.meta.url), "utf8");

assert.match(sheet, /targetId:\s*normalizedSelection\.length\s*===\s*0\s*\?\s*this\._focusedComponentId\s*:\s*undefined/,
  "sheet selection bridge must preserve the focused component when visual selection is cleared");
assert.match(sheet, /previousTargetIsValid = components\.some\(component => String\(component\?\.id \?\? ""\) === String\(previousInspectorTarget \?\? ""\)\)/,
  "clearing visual selection must preserve only a component that still exists in the active layout");
assert.match(sheet, /_syncScopedThemeSurfaces\(layout = this\._currentLayout \?\? DEFAULT_LAYOUT\)/,
  "the sheet must implement the scoped-theme synchronization method invoked by layout updates and Design System hooks");
assert.doesNotMatch(sheet, /if\s*\(key\s*===\s*"library"\)[\s\S]*?_openUniversalLibrary/,
  "the retired left-rail Library launcher must not remain in the sheet");
assert.match(sheet, /class="nexus-floating-library"/,
  "the independent right-rail Library mount point must remain available for the new navigation");
assert.match(listeners, /sheet\._openUniversalLibrary\s*=\s*\(\)\s*=>[\s\S]*?createActorSheetLibraryContext\(sheet\)/,
  "the sheet must provide the current Universal Library context");
assert.match(listeners, /const targetId = selectedIds\.length === 1 \? selectedIds\[0\] : selectedIds\.length === 0 \? sheet\._focusedComponentId : null/,
  "Library definition updates should use the persistent focused component when canvas selection is empty");
assert.match(listeners, /const id = sheet\._focusedComponentId \?\? \[\.\.\.\(sheet\._selectedIds \?\? \[\]\)\]\[0\]/,
  "resource-value edits should resolve the persistent focused component");
assert.equal((listeners.match(/const id = getInspectorComponentId\(\);/g) ?? []).length, 3,
  "resource value writes and component reset actions must use the exact focused component, never the first item in a multi-selection");
assert.match(listeners, /const componentId = String\(control\.dataset\.componentId \|\| editor\?\.dataset\.componentId \|\| sheet\._focusedComponentId/,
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
console.log("Actor sheet editor regression checks passed.");
