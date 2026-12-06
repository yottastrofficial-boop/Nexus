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
assert.equal(state.componentTargetId, "component-a", "single selection should become the focused component target");
state.setSelection([], { targetId: state.componentTargetId });
assert.deepEqual([...state.selectedIds], [], "clearing visual selection should clear selected IDs");
assert.equal(state.componentTargetId, "component-a", "clearing visual selection should preserve the current component target");
assert.equal(resolveSheetFocusTarget({
  selectedIds: state.selectedIds,
  focusTargetId: state.componentTargetId,
  components
})?.id, "component-a", "the Canvas may retain its last valid component target after focus changes");

state.setSelection(["component-b"]);
assert.equal(state.componentTargetId, "component-b", "selecting another component should replace the target");
state.setSelection(["component-a", "component-b"]);
assert.equal(state.componentTargetId, null, "multi-selection must not silently target one component");

const sheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const listeners = readFileSync(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");
assert.doesNotMatch(sheet, /_openFloatingPanel|_mountFloatingUI|renderSheetInspector/);
assert.doesNotMatch(listeners, /nexus-component-inspector|data-inspector-tab|_openFloatingPanel/);
