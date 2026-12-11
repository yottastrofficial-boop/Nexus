import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildGroupHierarchy, getGroupContainerPlan } from "../scripts/core/group-hierarchy.js";

const groups = [
  { id: "root", name: "Container principal", parentGroupId: "", componentIds: ["a"] },
  { id: "nested", name: "Subcontainer", parentGroupId: "root", componentIds: ["b"] },
  { id: "deep", name: "Container interno", parentGroupId: "nested", componentIds: ["c"] }
];
const components = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "loose" }];
const hierarchy = buildGroupHierarchy(groups, components);
const plan = getGroupContainerPlan(hierarchy);

assert.deepEqual(plan, [
  { id: "root", parentGroupId: "", depth: 0, componentIds: ["a"] },
  { id: "nested", parentGroupId: "root", depth: 1, componentIds: ["b"] },
  { id: "deep", parentGroupId: "nested", depth: 2, componentIds: ["c"] }
], "The DOM plan must preserve parentage, depth and direct component ownership.");
assert.deepEqual(hierarchy.descendants.get("root"), ["a", "b", "c"]);
assert.equal(hierarchy.componentOwner.has("loose"), false, "Unassigned components remain at the Canvas root.");

const renderer = await readFile(new URL("../scripts/sheets/canvas-group-rendering.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../styles/nexus-canvas-groups.css", import.meta.url), "utf8");
assert.match(renderer, /getGroupContainerPlan\(hierarchy\)/);
assert.match(renderer, /className = "nexus-group-container"/);
assert.match(renderer, /\(parentContainer \?\? canvas\)\.append\(container\)/);
assert.match(renderer, /container\.append\(component\)/);
assert.ok(renderer.indexOf("canvas.append(component)") < renderer.indexOf("container.remove()"),
  "Existing card nodes must be restored before the previous container tree is removed.");
assert.match(styles, /\.nexus-canvas \.nexus-group-container\s*\{[\s\S]*?position:\s*absolute[\s\S]*?inset:\s*0/);
assert.match(styles, /pointer-events:\s*none/);
assert.match(styles, /overflow:\s*visible/);

console.log("NEXUS canvas group containers: hierarchy and DOM containment contracts passed.");
