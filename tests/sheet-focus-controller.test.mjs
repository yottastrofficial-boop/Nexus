import assert from "node:assert/strict";
import { normalizeSheetSelection, resolveSheetFocusTarget, resolveSheetGroupTarget } from "../scripts/sheets/sheet-focus-controller.js";
const components = [{ id: "a", type: "text" }, { id: "b", type: "resource" }];
assert.deepEqual(normalizeSheetSelection(["a","a","missing","","b"],components),["a","b"]);
assert.deepEqual(normalizeSheetSelection(new Set(["b","a"]),components),["b","a"]);
assert.deepEqual(normalizeSheetSelection(["old"],components),[]);
assert.equal(resolveSheetFocusTarget({selectedIds:["b"],focusTargetId:"a",components}),components[1]);
assert.equal(resolveSheetFocusTarget({selectedIds:["a"],focusTargetId:"a",components,selectedGroup:{id:"group-a"}}),null,
  "an explicit group selection must take precedence over its single selected component");
assert.equal(resolveSheetFocusTarget({selectedIds:["a","b"],focusTargetId:"a",components}),null);
assert.equal(resolveSheetFocusTarget({selectedIds:[],focusTargetId:"a",components}),components[0]);
assert.equal(resolveSheetFocusTarget({selectedIds:[],focusTargetId:"deleted",components}),null);
console.log("sheet-focus-controller: selection and target resolution passed");

const singleGroup = { id: "single" };
const multiGroup = { id: "multi" };
const emptyGroup = { id: "empty" };
const groups = [singleGroup, multiGroup, emptyGroup];
const descendants = new Map([
  ["single", ["a"]],
  ["multi", ["a", "b"]],
  ["empty", []]
]);
assert.equal(resolveSheetGroupTarget({ selectedIds: ["a"], groups, descendants }), null,
  "selecting a single component must not implicitly select its one-member group");
assert.equal(resolveSheetGroupTarget({ selectedIds: ["a"], explicitGroupId: "single", groups, descendants }), singleGroup,
  "clicking a group row must explicitly select its one-member group");
assert.equal(resolveSheetGroupTarget({ selectedIds: ["a", "b"], groups, descendants }), multiGroup,
  "a multi-selection matching a group's descendants may resolve to that group");
assert.equal(resolveSheetGroupTarget({ selectedIds: [], explicitGroupId: "empty", groups, descendants }), emptyGroup,
  "an explicitly selected empty group must remain addressable");
