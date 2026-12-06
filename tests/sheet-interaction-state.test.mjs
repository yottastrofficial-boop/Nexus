import assert from "node:assert/strict";
import { createSheetInteractionState } from "../scripts/sheets/sheet-interaction-state.js";

const components = [{ id: "a" }, { id: "b" }];
const groups = [{ id: "g" }];
const state = createSheetInteractionState({ getComponents: () => components, getGroups: () => groups });

state.setSelection(["a"]);
assert.deepEqual(state.snapshot().selectedIds, ["a"]);
assert.equal(state.snapshot().componentTargetId, "a");
state.setSelection(["a", "b"]);
assert.equal(state.snapshot().componentTargetId, null);
state.setSelection(["a"], { groupId: "g" });
assert.equal(state.snapshot().selectedGroupId, "g");

components.splice(0, 1);
state.reconcile();
assert.deepEqual(state.snapshot().selectedIds, []);
assert.equal(state.snapshot().componentTargetId, null);

state.setSelection(["b"]);
state.setSelection([], { targetId: "b" });
assert.deepEqual(state.snapshot().selectedIds, []);
assert.equal(state.snapshot().componentTargetId, "b");
state.reconcile();
assert.equal(state.snapshot().componentTargetId, "b");
components.splice(0, 1);
state.reconcile();
assert.equal(state.snapshot().componentTargetId, null);
state.clear();
assert.equal(state.snapshot().componentTargetId, null);
assert.equal("activePanelKey" in state.snapshot(), false);
console.log("Canvas interaction state contracts passed");
