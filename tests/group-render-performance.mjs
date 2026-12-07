import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildGroupHierarchy } from "../scripts/core/group-hierarchy.js";
import { iterateCanvasContactPairs } from "../scripts/sheets/canvas-connected-corners.js";
const count = 2500;
const groups = Array.from({ length: count }, (_, index) => ({ id: `depth-${index}`, parentGroupId: index === 0 ? "" : `depth-${index - 1}`, componentIds: [] }));
const hierarchy = buildGroupHierarchy(groups, []);
assert.equal(hierarchy.depthById.get(`depth-${count - 1}`), count - 1);
const renderer = await readFile(new URL("../scripts/sheets/canvas-group-rendering.js", import.meta.url), "utf8");
assert.match(renderer, /hierarchy\.depthById\.get\(String\(id\)\)/);
assert.match(renderer, /groups\.reduce\(\(max,group\)=>Math\.max\(max,depthOf\(group\.id\)\),0\)/);
assert.match(renderer, /isGroupEffectivelyLocked/);
assert.match(renderer, /nexus-group-resize-handle/);
assert.match(renderer, /resolveGroupFrameMap/);
const interactions = await readFile(new URL("../scripts/sheets/canvas-interactions.js", import.meta.url), "utf8");
assert.match(interactions, /sheet\._mode!==?"appearance"/);
assert.match(interactions, /groupLayoutOriginStart/);
const sheet = await readFile(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
assert.match(sheet, /pendingActorRulesInitialization = new WeakMap\(\)/);
assert.match(sheet, /pendingActorRulesInitialization\.get\(actor\)/);
const touchingRects = [
  { left: 0, right: 10, top: 0, bottom: 10 }, { left: 10, right: 20, top: 0, bottom: 10 },
  { left: 0, right: 10, top: 10, bottom: 20 }, { left: 10, right: 20, top: 10, bottom: 20 },
  { left: 100, right: 110, top: 100, bottom: 110 }
];
const pairs = new Set([...iterateCanvasContactPairs(touchingRects)].map(([a,b]) => `${a}:${b}`));
assert.ok(pairs.has("0:1") && pairs.has("0:2") && pairs.has("0:3"));
assert.ok(!pairs.has("0:4"));
const scattered = Array.from({ length: 2000 }, (_, index) => ({ left: index * 20, right: index * 20 + 10, top: (index % 7) * 20, bottom: (index % 7) * 20 + 10 }));
assert.equal([...iterateCanvasContactPairs(scattered)].length, 0);
const contact = await readFile(new URL("../scripts/sheets/canvas-connected-corners.js", import.meta.url), "utf8");
assert.match(contact, /iterateCanvasContactPairs\(rectangles, tolerance\)/);
assert.doesNotMatch(contact, /for \(let i = 0; i < visible\.length; i\+\+\) for \(let j = i \+ 1/);
console.log("Canvas nested-group and contact performance regressions passed.");