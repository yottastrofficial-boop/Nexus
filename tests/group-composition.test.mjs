import assert from "node:assert/strict";
import { applyGroupLayouts, normalizeGroupPresentation } from "../scripts/core/group-composition.js";
import { buildGroupHierarchy } from "../scripts/core/group-hierarchy.js";
const normalized=normalizeGroupPresentation({kind:"section",layoutMode:"invalid",gap:500,padding:-2,columns:0});
assert.equal(normalized.kind,"section");assert.equal(normalized.layoutMode,"free");assert.equal(normalized.gap,120);assert.equal(normalized.padding,0);assert.equal(normalized.columns,2);assert.equal(normalized.showHeader,true);
const groups=[
{id:"root",parentGroupId:"",componentIds:["c"],layoutMode:"horizontal",gap:10,padding:0,showHeader:false,layoutOrigin:{x:5,y:5}},
{id:"child",parentGroupId:"root",componentIds:["b"],layoutMode:"horizontal",gap:5,padding:0,showHeader:false,boundsMode:"manual",x:5,y:5,w:50,h:40,layoutOrigin:{x:5,y:5}},
{id:"grandchild",parentGroupId:"child",componentIds:["a"],layoutMode:"free",boundsMode:"manual",x:8,y:8,w:20,h:20,layoutOrigin:{x:8,y:8}}
];
const components=[{id:"a",x:10,y:10,w:10,h:10},{id:"b",x:30,y:10,w:10,h:10},{id:"c",x:50,y:10,w:10,h:10}];
const first=applyGroupLayouts(groups,components),tree=buildGroupHierarchy(first.groups,first.components);
assert.deepEqual(tree.descendants.get("root"),["c","b","a"]);
const child=first.groups.find(g=>g.id==="child"),grandchild=first.groups.find(g=>g.id==="grandchild");
assert.deepEqual({x:child.x,y:child.y},{x:25,y:5});assert.deepEqual({x:grandchild.x,y:grandchild.y},{x:40,y:5});
assert.deepEqual(child.layoutOrigin,{x:25,y:5});assert.deepEqual(grandchild.layoutOrigin,{x:40,y:5});
const second=applyGroupLayouts(first.groups,first.components);
assert.deepEqual(second.components.map(({id,x,y})=>({id,x,y})),first.components.map(({id,x,y})=>({id,x,y})));
assert.deepEqual(second.groups.map(({id,x,y,layoutOrigin})=>({id,x,y,layoutOrigin})),first.groups.map(({id,x,y,layoutOrigin})=>({id,x,y,layoutOrigin})));
console.log("NEXUS group-composition tests passed.");
