import assert from "node:assert/strict";
import { createSheetInteractionState } from "../scripts/sheets/sheet-interaction-state.js";

const components = [{ id: "a" }, { id: "b" }];
const groups = [{ id: "group-a" }];
const state = createSheetInteractionState({ getComponents: () => components, getGroups: () => groups });

state.setSelection(["a"]);
assert.deepEqual(state.snapshot().selectedIds, ["a"]);
assert.equal(state.snapshot().selectedGroupId, null);
state.setSelection(["a", "b"], { groupId: "group-a" });
assert.deepEqual(state.snapshot().selectedIds, ["a", "b"]);
assert.equal(state.snapshot().selectedGroupId, "group-a");
assert.equal("inspectorTargetId" in state.snapshot(), false);
assert.equal("activePanelKey" in state.snapshot(), false);

state.setSelection(["a", "missing"]);
assert.deepEqual(state.snapshot().selectedIds, ["a"]);
components.splice(0, 1);
state.reconcile();
assert.deepEqual(state.snapshot().selectedIds, []);
assert.equal(state.snapshot().selectedGroupId, "group-a");

groups.splice(0, 1);
state.reconcile();
assert.equal(state.snapshot().selectedGroupId, null);
state.clear();
assert.deepEqual(state.snapshot().selectedIds, []);
assert.equal(state.snapshot().selectedGroupId, null);

console.log("Canvas selection state contracts passed.");
