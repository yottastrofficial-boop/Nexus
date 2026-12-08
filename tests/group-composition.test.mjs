import test from "node:test";
import assert from "node:assert/strict";
import { applyGroupLayouts } from "../scripts/core/group-composition.js";

test("parent layouts reserve the full manually expanded frame of child groups", () => {
  const groups = [
    { id:"parent", layoutMode:"horizontal", layoutOrigin:{x:0,y:0}, padding:0, gap:10, showHeader:false },
    { id:"first", parentGroupId:"parent", componentIds:["a"], manualBounds:{x:0,y:0,w:100,h:50} },
    { id:"second", parentGroupId:"parent", componentIds:["b"] }
  ];
  const components = [
    { id:"a", x:0, y:0, w:50, h:50 },
    { id:"b", x:60, y:0, w:50, h:50 }
  ];
  const result = applyGroupLayouts(groups, components);
  assert.equal(result.components.find(item => item.id === "b").x, 110);
});

test("moving a nested group in its parent translates every descendant manual frame", () => {
  const groups = [
    { id:"parent", layoutMode:"horizontal", layoutOrigin:{x:100,y:80}, padding:0, gap:10, showHeader:false },
    { id:"child", parentGroupId:"parent", componentIds:[] },
    { id:"leaf", parentGroupId:"child", componentIds:["a"], manualBounds:{x:0,y:0,w:100,h:50}, layoutOrigin:{x:10,y:20} },
    { id:"sibling", parentGroupId:"parent", componentIds:["b"] }
  ];
  const components = [
    { id:"a", x:0, y:0, w:50, h:50 },
    { id:"b", x:60, y:0, w:50, h:50 }
  ];
  const result = applyGroupLayouts(groups, components);
  assert.deepEqual(result.groups.find(group => group.id === "leaf").manualBounds, {x:100,y:80,w:100,h:50});
  assert.deepEqual(result.groups.find(group => group.id === "leaf").layoutOrigin, {x:110,y:100});
  assert.equal(result.components.find(item => item.id === "a").x, 100);
  assert.equal(result.components.find(item => item.id === "b").x, 210);
});

test("group layout application remains idempotent with nested manual frames", () => {
  const groups = [
    { id:"parent", layoutMode:"grid", layoutOrigin:{x:20,y:30}, columns:2, padding:5, gap:12 },
    { id:"first", parentGroupId:"parent", componentIds:["a"], manualBounds:{x:0,y:0,w:90,h:60} },
    { id:"second", parentGroupId:"parent", componentIds:["b"], manualBounds:{x:120,y:0,w:100,h:70} }
  ];
  const components = [
    { id:"a", x:10, y:10, w:50, h:40 },
    { id:"b", x:130, y:10, w:60, h:40 }
  ];
  const once = applyGroupLayouts(groups, components);
  const twice = applyGroupLayouts(once.groups, once.components);
  assert.deepEqual(twice.components, once.components);
  assert.deepEqual(twice.groups.map(group => group.manualBounds), once.groups.map(group => group.manualBounds));
});
