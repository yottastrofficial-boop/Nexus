import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildGroupHierarchy } from "../scripts/core/group-hierarchy.js";
import {
  buildActorSheetCanvasViewModels,
  buildActorSheetComponentBasePresentation,
  buildActorSheetComponentVisualPresentation
} from "../scripts/sheets/actor-sheet-context.js";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const manifest = JSON.parse(read("../manifest.json"));
const bootstrap = read("../scripts/nexus-v1.0.0.js");
const sheetModule = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const contextModule = read("../scripts/sheets/actor-sheet-context.js");
const listenerModule = read("../scripts/sheets/actor-sheet-listeners.js");
const listenerDependencies = sheetModule.match(/activateActorSheetListeners\(this, html, \{([\s\S]*?)\}\);/)?.[1] ?? "";

assert.ok(manifest.esmodules.includes("scripts/nexus-v1.0.0.js"));
assert.match(bootstrap, /from "\.\/sheets\/actor-sheet-v1\.0\.0\.js"/);
assert.match(sheetModule, /from "\.\/actor-sheet-context\.js"/);
assert.ok(listenerDependencies.length > 0, "The sheet must expose an explicit listener dependency boundary.");
assert.match(listenerDependencies, /\bNEXUS_SKILLS\b/, "Canvas skill controls keep their rule catalog.");
assert.match(listenerDependencies, /\bclone\b/, "Canvas persistence keeps its clone helper.");
assert.doesNotMatch(listenerDependencies, /renderPropertyPicker|renderInteractionEditor|buildPropertyPickerCatalog/);
assert.doesNotMatch(listenerModule, /actor-property-picker-listeners|actor-property-value-listeners|actor-alias-listeners/);
assert.doesNotMatch(contextModule, /buildActorSheetAliasViewModels|buildActorSheetNativePropertyViewModels|getSheetLayerCollapseState|isSheetLayerGroupSelected/);

const actor = {
  name: "Explorador",
  system: { resources: { pv: { value: 30, max: 60 } }, attributes: { agi: 3 } }
};
const components = [
  { id: "a", type: "text", customLabel: "Texto personalizado" },
  { id: "b", type: "skill-group" },
  { id: "c", type: "asset-image" }
];
const groups = [
  { id: "root", componentIds: ["a"], hidden: true, locked: false },
  { id: "child", parentGroupId: "root", componentIds: ["b"], hidden: false, locked: true }
];
const hierarchy = buildGroupHierarchy(groups, components);
let skillRowsCalls = 0;
const view = buildActorSheetCanvasViewModels({
  actor,
  components,
  hierarchy,
  componentDefinitions: {
    text: { label: "Texto" },
    "skill-group": { label: "Perícias", variant: "skill-group" },
    "asset-image": { label: "Imagem" }
  },
  getSkillRows: currentActor => {
    assert.equal(currentActor, actor);
    skillRowsCalls += 1;
    return ["perícia"];
  },
  createComponentContext: (component, rows) => ({ ...component, skillRows: rows })
});

assert.equal(skillRowsCalls, 1);
assert.deepEqual(view.rendered.map(item => item.id), ["a", "b", "c"]);
assert.equal(view.rendered[0].hidden, true);
assert.equal(view.rendered[0].locked, false);
assert.equal(view.rendered[0].groupId, "root");
assert.equal(view.rendered[1].hidden, true, "nested components inherit hidden state from ancestors");
assert.equal(view.rendered[1].locked, true, "nested components inherit lock state from their owning group");
assert.equal(view.rendered[1].groupId, "child");
assert.deepEqual(view.rendered[1].skillRows, ["perícia"]);
assert.equal(view.rendered[2].hidden, false);
assert.equal(view.rendered[2].locked, false);
assert.equal(view.rendered[2].groupId, "");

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
  type: "asset-table", rows: 30, columns: 15, cells: ["A", "B"],
  imageFit: "stretch", imagePosition: "left", imageOpacity: 150,
  borderRadius: 0, opacity: 0, tokenFrameWidth: -4, previewCurrent: 60, previewMax: 30
}, { clampValue: (value, min, max) => Math.min(max, Math.max(min, value)) });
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

console.log("Actor Sheet Canvas context and component presentation passed.");
