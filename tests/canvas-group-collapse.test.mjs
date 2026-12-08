import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getCollapsedGroupVisibility } from "../scripts/sheets/canvas-group-rendering.js";
import { normalizeGroupPresentation } from "../scripts/core/group-composition.js";

const groups = [
  { id: "root", parentGroupId: "", kind: "section", showHeader: true, collapsed: true, componentIds: ["a"] },
  { id: "child", parentGroupId: "root", kind: "container", componentIds: ["b"] },
  { id: "nested", parentGroupId: "child", kind: "section", showHeader: true, collapsed: true, componentIds: ["c"] },
  { id: "independent", parentGroupId: "", kind: "section", showHeader: false, collapsed: true, componentIds: ["d"] }
];
const components = ["a", "b", "c", "d"].map(id => ({ id }));

test("a collapsed section hides its descendant components and nested group surfaces only", () => {
  const state = getCollapsedGroupVisibility(groups, components);
  assert.deepEqual([...state.collapsedGroupIds], ["root", "nested"]);
  assert.deepEqual([...state.hiddenGroupIds], ["child", "nested"]);
  assert.deepEqual([...state.hiddenComponentIds], ["a", "b", "c"]);
});

test("a section without a visible header cannot remain collapsed", () => {
  const state = getCollapsedGroupVisibility([groups[3]], [{ id: "d" }]);
  assert.deepEqual([...state.collapsedGroupIds], []);
  assert.deepEqual([...state.hiddenGroupIds], []);
  assert.deepEqual([...state.hiddenComponentIds], []);
});

test("expanded sections preserve all descendants", () => {
  const expanded = groups.map(group => ({ ...group, collapsed: false }));
  const state = getCollapsedGroupVisibility(expanded, components);
  assert.deepEqual([...state.hiddenGroupIds], []);
  assert.deepEqual([...state.hiddenComponentIds], []);
});

test("only visible section headers can persist a collapsed state", () => {
  assert.equal(normalizeGroupPresentation({ kind: "section", showHeader: true, collapsed: true }).collapsed, true);
  assert.equal(normalizeGroupPresentation({ kind: "section", showHeader: false, collapsed: true }).collapsed, false);
  assert.equal(normalizeGroupPresentation({ kind: "container", showHeader: true, collapsed: true }).collapsed, false);
});

test("Canvas interactions reuse the canonical group renderer instead of maintaining a competing renderer", async () => {
  const source = await readFile(new URL("../scripts/sheets/canvas-interactions.js", import.meta.url), "utf8");
  const styles = await readFile(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
  assert.ok(source.includes('import { renderCanvasGroups } from "./canvas-group-rendering.js"'));
  assert.ok(source.includes("const renderGroups = () => {\n      const state = renderCanvasGroups(sheet, root);"));
  assert.equal(source.includes('const surface = document.createElement("div")'), false,
    "Canvas interactions must not create a second implementation of group surfaces");
  assert.match(styles, /\\.nexus-group-collapse-toggle\\s*\\{[^}]*pointer-events\\s*:\\s*auto/s,
    "The collapse button must remain a pointer target inside the non-interactive group heading");
});
