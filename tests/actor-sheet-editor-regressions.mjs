import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createSheetInteractionState } from "../scripts/sheets/sheet-interaction-state.js";
import { normalizeSheetSelection, resolveSheetGroupTarget } from "../scripts/sheets/sheet-focus-controller.js";
import { shouldUseLocalTheme } from "../scripts/core/theme.js";

const globalThemeEnvironment = {
  root: { classList: { contains: name => name === "nexus-design-system" } },
  design: { getEffectiveTheme: () => ({ allowPlayerOverrides: true }) }
};
assert.equal(shouldUseLocalTheme({ theme: "linux", canvasColor: "#8fc7ef" }, globalThemeEnvironment), false);
assert.equal(shouldUseLocalTheme({ theme: "style-medieval" }, globalThemeEnvironment), true);

const components = [{ id: "component-a" }, { id: "component-b" }];
const state = createSheetInteractionState({ getComponents: () => components, getGroups: () => [] });
state.setSelection(["component-a"]);
assert.equal(state.focusedComponentId, "component-a");
assert.deepEqual(normalizeSheetSelection(["component-a", "missing"], components), ["component-a"]);
assert.equal(resolveSheetGroupTarget({ selectedIds: ["component-a"], groups: [] }), null);
state.setSelection(["component-a", "component-b"]);
assert.equal(state.focusedComponentId, null);

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
const template = read("../templates/actors/actor-sheet.hbs");
const interactions = read("../scripts/core/interactions.js");
const library = read("../scripts/library/library-application.js");
const workspaceCoordinator = read("../scripts/core/workspace-window-coordinator.js");
const nexus = read("../scripts/nexus-v1.0.0.js");

assert.match(sheet, /_syncScopedThemeSurfaces\(layout = this\._currentLayout \?\? DEFAULT_LAYOUT\)/);
assert.match(sheet, /_mountLayoutNavigation\(\$\(form\)\)/);
assert.match(sheet, /_duplicateLayout\(layoutId\)/);
assert.match(template, /data-sheet-mode="play"/);
assert.match(template, /data-sheet-mode="config"/);
assert.match(sheet, /data-sheet-library/);
assert.match(listeners, /sheet\._openUniversalLibrary\s*=\s*\(\)\s*=>[\s\S]*?createActorSheetLibraryContext\(sheet\)/);
assert.match(interactions, /addFlowButton=btn\("\\+","add-flow","",\{componentId:String\(component\.id\?\?"\"\)\}\)/);
assert.match(nexus, /_nexusOpenPromise/);
assert.match(library, /this\._workspaceRuntime\?\.applications\.get\(this\._workspaceWindowId\) === this/);
assert.match(library, /dragend alone also fires for Escape\/cancel and must never create a window/);
assert.match(workspaceCoordinator, /const pending = opening\.get\(id\)/);
console.log("Actor sheet navigation and Canvas regression checks passed.");
