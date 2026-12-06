import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createSheetInteractionState } from "../scripts/sheets/sheet-interaction-state.js";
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
assert.deepEqual([...state.selectedIds], ["component-a"]);
state.setSelection([]);
assert.deepEqual([...state.selectedIds], []);
state.setSelection(["component-a", "component-b"]);
assert.deepEqual([...state.selectedIds], ["component-a", "component-b"]);
assert.equal("inspectorTargetId" in state.snapshot(), false);
assert.equal("activePanelKey" in state.snapshot(), false);

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
const template = read("../templates/actors/actor-sheet.hbs");
const interactions = read("../scripts/core/interactions.js");
const library = read("../scripts/library/library-application.js");
const workspaceCoordinator = read("../scripts/core/workspace-window-coordinator.js");
const nexus = read("../scripts/nexus-v1.0.0.js");
const canvas = read("../scripts/sheets/canvas-interactions.js");
const play = read("../scripts/sheets/canvas-play-interactions.js");

assert.match(sheet, /_syncScopedThemeSurfaces\(layout = this\._currentLayout \?\? DEFAULT_LAYOUT\)/);
assert.match(sheet, /this\._mode \?\?= "appearance"/, "The stripped sheet should open in Canvas editing mode.");
assert.match(sheet, /activateCanvasViewport\(this, html\)/);
assert.match(sheet, /activateCanvasPlayInteractions\(this, html\)/);
assert.match(sheet, /activateCanvasInteractions\(this, html/);
assert.doesNotMatch(sheet, /_componentEditorTargetId|_openFloatingPanel|NexusPanelWindow/);
assert.doesNotMatch(template, /#each nexus\.themeChoices|data-tool-panel|nexus-floating/);
assert.doesNotMatch(listeners, /_componentEditorTargetId|data-inspector-tab|data-tool-panel/);
assert.doesNotMatch(canvas, /contextmenu|_openFloatingPanel|NexusPanelWindow/);
assert.match(play, /getTriggeredActions\(component,name,context\)/);
assert.match(interactions, /addFlowButton/);
assert.match(listeners, /sheet\._openUniversalLibrary\s*=\s*\(\)\s*=>[\s\S]*?createActorSheetLibraryContext\(sheet\)/);
assert.match(nexus, /_nexusOpenPromise/);
assert.match(library, /this\._workspaceRuntime\?\.applications\.get\(this\._workspaceWindowId\) === this/);
assert.match(library, /dragend alone also fires for Escape\/cancel and must never create a window/);
assert.match(workspaceCoordinator, /const pending = opening\.get\(id\)/);

console.log("Actor Sheet Canvas regression checks passed.");
