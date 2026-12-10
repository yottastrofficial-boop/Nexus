import test from "node:test";
import assert from "node:assert/strict";
import { orderGroupSurfaces } from "../scripts/sheets/canvas-group-rendering.js";

test("reused group surfaces are painted ancestor-first regardless of previous DOM order", () => {
  const parent = { id:"parent", parentElement:null };
  const child = { id:"child", parentElement:null };
  const sibling = { id:"sibling", parentElement:null };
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
