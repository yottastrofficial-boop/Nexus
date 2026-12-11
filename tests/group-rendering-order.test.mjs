import test from "node:test";
import assert from "node:assert/strict";
import { orderGroupSurfaces } from "../scripts/sheets/canvas-group-rendering.js";

test("reused group surfaces are painted ancestor-first regardless of previous DOM order", () => {
  const parent = { id:"parent", parentElement:null, style:{zIndex:""} };
  const child = { id:"child", parentElement:null, style:{zIndex:""} };
  const sibling = { id:"sibling", parentElement:null, style:{zIndex:""} };
  const children = [child, sibling, parent];
  const canvas = {
    append(element) {
      const previous = children.indexOf(element);
      if (previous >= 0) children.splice(previous, 1);
      children.push(element);
      element.parentElement = this;
    }
  };
  const groups = [child, sibling, parent];
  const hierarchy = { depthById:new Map([["parent",0],["child",1],["sibling",0]]) };
  const surfaces = new Map([["parent",parent],["child",child],["sibling",sibling]]);

  const ordered = orderGroupSurfaces(canvas, groups, hierarchy, surfaces);

  assert.deepEqual(ordered, ["sibling","parent","child"]);
  assert.deepEqual(children, [sibling,parent,child]);
  assert.deepEqual(
    [parent.style.zIndex, sibling.style.zIndex, child.style.zIndex],
    ["0", "0", "0"],
    "group hierarchy must be ordered in the DOM, with every group surface kept in the same background stacking layer"
  );
});

test("surface ordering remains safe when a hierarchy entry has no rendered surface", () => {
  const parent = { id:"parent", parentElement:null };
  const children = [];
  const canvas = { append(element) { children.push(element); element.parentElement = this; } };
  const hierarchy = { depthById:new Map([["parent",0],["hidden-child",1]]) };

  assert.deepEqual(
    orderGroupSurfaces(canvas, [{id:"hidden-child"},{id:"parent"}], hierarchy, new Map([["parent",parent]])),
    ["parent"]
  );
  assert.deepEqual(children, [parent]);
});


test("already ordered surfaces are not re-appended during an unchanged render", () => {
  const parent = { id:"parent", parentElement:null };
  const child = { id:"child", parentElement:null };
  const sibling = { id:"sibling", parentElement:null };
  const children = [parent, sibling, child];
  let appendCalls = 0;
  const canvas = {
    children,
    append(element) {
      appendCalls++;
      const previous = children.indexOf(element);
      if (previous >= 0) children.splice(previous, 1);
      children.push(element);
      element.parentElement = this;
    }
  };
  parent.parentElement = canvas;
  sibling.parentElement = canvas;
  child.parentElement = canvas;
  const groups = [child, parent, sibling];
  const hierarchy = { depthById:new Map([["parent",0],["child",1],["sibling",0]]) };
  const surfaces = new Map([["parent",parent],["child",child],["sibling",sibling]]);

  assert.deepEqual(orderGroupSurfaces(canvas, groups, hierarchy, surfaces), ["parent","sibling","child"]);
  assert.equal(appendCalls, 0, "a correct DOM order must not generate childList mutations");
  assert.deepEqual(children, [parent,sibling,child]);
});


