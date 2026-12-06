import assert from "node:assert/strict";
import { buildGroupHierarchy } from "../scripts/core/group-hierarchy.js";
import {
  buildActorSheetCanvasViewModels,
  buildActorSheetComponentBasePresentation,
  buildActorSheetComponentVisualPresentation
} from "../scripts/sheets/actor-sheet-context.js";

const actor = { name: "Explorador" };
const components = [
  { id: "a", type: "text", customLabel: "Texto personalizado" },
  { id: "b", type: "skillGroup" },
  { id: "c", type: "asset-image", hidden: false, locked: false }
];
const groups = [
  { id: "root", name: "Grupo principal", componentIds: ["a"], hidden: true, locked: false },
  { id: "child", name: "Subgrupo", parentGroupId: "root", componentIds: ["b"], hidden: false, locked: true }
];
const hierarchy = buildGroupHierarchy(groups, components);
let skillRowsCalls = 0;
const view = buildActorSheetCanvasViewModels({
  actor,
  components,
  hierarchy,
  componentDefinitions: {
    text: { label: "Texto" },
    skillGroup: { label: "Perícias", variant: "skill-group" },
    "asset-image": { label: "Imagem" }
  },
  getSkillRows: currentActor => {
    assert.equal(currentActor, actor);
    skillRowsCalls += 1;
    return ["perícia"];
  },
  createComponentContext: (component, skillRows) => ({ ...component, skillRows })
});

assert.deepEqual(Object.keys(view), ["rendered"], "the Canvas projection must not build the removed layer-tree UI");
assert.equal(skillRowsCalls, 1);
assert.equal(view.rendered[0].customLabel, "Texto personalizado");
assert.equal(view.rendered[0].hidden, true, "components inherit hidden state from their owning group");
assert.equal(view.rendered[0].locked, false);
assert.equal(view.rendered[0].groupId, "root");
assert.equal(view.rendered[1].hidden, true, "nested components inherit hidden state from every ancestor");
assert.equal(view.rendered[1].locked, true, "nested components inherit lock state from their immediate group");
assert.equal(view.rendered[1].groupId, "child");
assert.equal(view.rendered[1].skillRows[0], "perícia");
assert.equal(view.rendered[2].hidden, false);
assert.equal(view.rendered[2].locked, false);
assert.equal(view.rendered[2].groupId, "");
assert.deepEqual(components.map(component => component.id), ["a", "b", "c"]);
assert.deepEqual(groups.map(group => group.componentIds), [["a"], ["b"]]);

let unnecessarySkillRowsCalls = 0;
const noSkills = buildActorSheetCanvasViewModels({
  actor,
  components: [{ id: "only", type: "text" }],
  hierarchy: buildGroupHierarchy([], [{ id: "only", type: "text" }]),
  componentDefinitions: { text: { label: "Texto" } },
  getSkillRows: () => { unnecessarySkillRowsCalls += 1; return []; },
  createComponentContext: component => component
});
assert.equal(noSkills.rendered.length, 1);
assert.equal(unnecessarySkillRowsCalls, 0, "skill rows should only be prepared when the Canvas has a skill-group component");

const basePresentation = buildActorSheetComponentBasePresentation({
  z: -2, stackOrder: 4, fontSize: 90, contentStyle: { bold: true }, headingStyle: { italic: true }
}, {
  layout: { fontSize: 12, fontFamily: "Inter" },
  normalizeTextStyle: value => ({ ...value, normalized: true }),
  clampValue: (value, min, max) => Math.min(max, Math.max(min, value))
});
assert.equal(basePresentation.z, -2);
assert.equal(basePresentation.renderZ, -199995);
assert.equal(basePresentation.fontSize, 48);
assert.equal(basePresentation.fontFamily, "Inter");
assert.equal(basePresentation.labelPosition, "top-left");
assert.equal(basePresentation.contentStyle.normalized, true);
assert.equal(basePresentation.headingStyle.normalized, true);

const visualPresentation = buildActorSheetComponentVisualPresentation({
  type: "asset-table",
  rows: 30,
  columns: 15,
  cells: ["A", "B"],
  imageFit: "stretch",
  imagePosition: "left",
  imageOpacity: 150,
  borderRadius: 0,
  opacity: 0,
  tokenFrameWidth: -4,
  previewCurrent: 60,
  previewMax: 30
}, {
  clampValue: (value, min, max) => Math.min(max, Math.max(min, value))
});
assert.equal(visualPresentation.rows, 20);
assert.equal(visualPresentation.columns, 12);
assert.equal(visualPresentation.tableCells.length, 240);
assert.equal(visualPresentation.tableCells[0].value, "A");
assert.equal(visualPresentation.tableCells[2].value, "");
assert.equal(visualPresentation.imageFit, "contain");
assert.equal(visualPresentation.imagePosition, "left");
assert.equal(visualPresentation.imageOpacity, 100);
assert.equal(visualPresentation.hasBorderRadius, true);
assert.equal(visualPresentation.hasOpacity, true);
assert.equal(visualPresentation.tokenFrameWidth, 0);
assert.equal(visualPresentation.previewCurrent, 60);
assert.equal(visualPresentation.previewMax, 30);
assert.equal(visualPresentation.previewPercent, 100);

console.log("Actor Sheet context: Canvas projections and component presentation passed.");
