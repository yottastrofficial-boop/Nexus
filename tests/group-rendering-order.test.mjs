import test from "node:test";
import assert from "node:assert/strict";
import { orderGroupSurfaces } from "../scripts/sheets/canvas-group-rendering.js";
import { cleanupCanvasGroupGeometry } from "../scripts/sheets/canvas-group-rendering.js";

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


test("group geometry cleanup disconnects the active observer and clears sheet references", () => {
  let cleanupCalls = 0;
  let disconnectCalls = 0;
  const sheet = {
    _groupGeometryObserver: { disconnect() { disconnectCalls++; } },
    _groupGeometryCleanup() {
      cleanupCalls++;
      this._groupGeometryObserver?.disconnect();
    }
  };

  cleanupCanvasGroupGeometry(sheet);

  assert.equal(cleanupCalls, 1, "the registered cleanup must run exactly once");
  assert.equal(disconnectCalls, 1, "the active observer must be disconnected");
  assert.equal(sheet._groupGeometryCleanup, null);
  assert.equal(sheet._groupGeometryObserver, null);
});

test("group geometry cleanup safely handles a stale observer without a cleanup callback", () => {
  let disconnectCalls = 0;
  const sheet = {
    _groupGeometryObserver: { disconnect() { disconnectCalls++; } },
    _groupGeometryCleanup: null
  };

  cleanupCanvasGroupGeometry(sheet);
  cleanupCanvasGroupGeometry(sheet);

  assert.equal(disconnectCalls, 1, "fallback cleanup must be safe and idempotent");
  assert.equal(sheet._groupGeometryObserver, null);
});
