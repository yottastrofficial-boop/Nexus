import assert from "node:assert/strict";
import { createSheetInteractionState } from "../scripts/sheets/sheet-interaction-state.js";
const components=[{id:"a"},{id:"b"}],groups=[{id:"g",componentIds:["a","b"]}];
const state=createSheetInteractionState({getComponents:()=>components,getGroups:()=>groups});
state.setSelection(["a"]);assert.deepEqual(state.snapshot().selectedIds,["a"]);assert.equal(state.snapshot().inspectorTargetId,"a");
state.setSelection(["a","b"]);assert.equal(state.snapshot().inspectorTargetId,null);
state.setSelection(["a","b"],{groupId:"g"});assert.equal(state.snapshot().selectedGroupId,"g");
state.setSelection(["a"]);
state.setActivePanel("component");assert.equal(state.snapshot().activePanelKey,"component");
components.splice(0,1);state.reconcile();assert.deepEqual(state.snapshot().selectedIds,[]);assert.equal(state.snapshot().inspectorTargetId,null);

state.setSelection(["b"]);
state.setSelection([], { targetId: "b" });
assert.deepEqual(state.snapshot().selectedIds, []);
assert.equal(state.snapshot().inspectorTargetId, "b");
state.reconcile();
assert.equal(state.snapshot().inspectorTargetId, "b");
components.splice(0, 1);
state.reconcile();
assert.equal(state.snapshot().inspectorTargetId, null);
state.clear();assert.equal(state.snapshot().activePanelKey,null);
components.push({id:"a"},{id:"b"});

state.setGroupSelection(["g"]);
assert.deepEqual(state.snapshot().selectedGroupIds, ["g"], "a group with descendant content remains selectable");
assert.deepEqual(state.snapshot().selectedGroupIds, ["g"], "explicit group selection API preserves structural identity");
state.clearGroupSelection();
assert.deepEqual(state.snapshot().selectedGroupIds, [], "explicit group selection clearing is independent of component selection");

state.selectedGroupIds = ["g"];
assert.deepEqual(state.snapshot().selectedGroupIds, ["g"]);
assert.equal(state.snapshot().selectedGroupId, "g");
state.setSelection(["b"], { groupIds: [] });
assert.deepEqual(state.snapshot().selectedGroupIds, [],
  "component-only selection must not implicitly retain or promote a group");
state.setSelection(["a", "b"], { groupIds: ["g"] });
assert.deepEqual(state.snapshot().selectedGroupIds, ["g"],
  "an explicitly selected group must remain selected with all its descendants");
state.setSelection(["a"], { groupIds: ["g"] });
assert.deepEqual(state.snapshot().selectedGroupIds, ["g"],
  "an explicit group selection must remain structural even when its visual component selection is partial");


state.setGroupSelection(["g"]);
state.setSelection([], { groupIds: ["g"] });
assert.deepEqual(state.snapshot().selectedGroupIds, ["g"],
  "the interaction state must preserve explicit group identity independently from component highlighting");

state.selectedGroupIds = ["g"];
groups.splice(0, 1);
assert.deepEqual([...state.selectedGroupIds], [],
  "group selections from a previous layout must not leak into a layout without that group");
assert.equal(state.selectedGroupId, null);


console.log("Sheet interaction state contracts passed");
