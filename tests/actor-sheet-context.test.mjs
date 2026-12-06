import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildGroupHierarchy } from "../scripts/core/group-hierarchy.js";
import {
  buildActorSheetCanvasViewModels,
  buildActorSheetComponentBasePresentation,
  buildActorSheetComponentVisualPresentation
} from "../scripts/sheets/actor-sheet-context.js";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const actor = { name: "Explorador" };
const components = [
  { id: "a", type: "text", customLabel: "Texto", z: 2 },
  { id: "b", type: "skillGroup", z: 1 },
  { id: "c", type: "asset-image" }
];
const groups = [
  { id: "root", componentIds: ["a"], hidden: true },
  { id: "child", parentGroupId: "root", componentIds: ["b"], locked: true }
];
const hierarchy = buildGroupHierarchy(groups, components);
let skillRowsCalls = 0;
const view = buildActorSheetCanvasViewModels({
  actor,
  components,
  hierarchy,
  componentDefinitions: { skillGroup: { variant: "skill-group" } },
  getSkillRows: currentActor => {
    assert.equal(currentActor, actor);
    skillRowsCalls++;
    return ["Atletismo"];
  },
  createComponentContext: (component, skillRows) => ({ ...component, skillRows })
});

assert.equal(skillRowsCalls, 1);
assert.deepEqual(view.rendered.map(item => item.id), ["a", "b", "c"]);
assert.equal(view.rendered[0].hidden, true);
assert.equal(view.rendered[0].locked, false);
assert.equal(view.rendered[0].groupId, "root");
assert.equal(view.rendered[1].hidden, true);
assert.equal(view.rendered[1].locked, true);
assert.equal(view.rendered[1].groupId, "child");
assert.deepEqual(view.rendered[1].skillRows, ["Atletismo"]);
assert.equal(view.rendered[2].hidden, false);
assert.equal(view.rendered[2].groupId, "");
assert.equal("layers" in view, false, "The Canvas context must not construct the removed layer-panel view model.");

const base = buildActorSheetComponentBasePresentation(
  { z: -2, stackOrder: 4, fontSize: 90, contentStyle: { bold: true } },
  { layout: { fontSize: 12, fontFamily: "Inter" }, clampValue: (v, min, max) => Math.min(max, Math.max(min, v)) }
);
assert.equal(base.renderZ, -199995);
assert.equal(base.fontSize, 48);
assert.equal(base.fontFamily, "Inter");

const visual = buildActorSheetComponentVisualPresentation(
  { type: "asset-table", rows: 30, columns: 15, cells: ["A"], imageFit: "stretch", imageOpacity: 150 },
  { clampValue: (v, min, max) => Math.min(max, Math.max(min, v)) }
);
assert.equal(visual.rows, 20);
assert.equal(visual.columns, 12);
assert.equal(visual.tableCells.length, 240);
assert.equal(visual.tableCells[0].value, "A");
assert.equal(visual.imageFit, "contain");
assert.equal(visual.imageOpacity, 100);

const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
assert.match(sheet, /from "\.\/actor-sheet-context\.js"/);
assert.doesNotMatch(sheet, /buildActorSheetAliasViewModels|buildActorSheetNativePropertyViewModels|renderSheetInspector/);
assert.match(sheet, /buildActorSheetCanvasViewModels/);
assert.match(listeners, /activateActorSheetSkillListeners/);
assert.match(listeners, /activateActorSheetResourceListeners/);

console.log("Actor Sheet Canvas context projections: OK");
