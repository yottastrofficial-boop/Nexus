import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildGroupHierarchy } from "../scripts/core/group-hierarchy.js";
import {
  buildActorSheetAliasViewModels,
  buildActorSheetNativePropertyViewModels,
  buildActorSheetCanvasViewModels,
  getSheetLayerCollapseState,
  buildActorSheetComponentBasePresentation,
  buildActorSheetComponentVisualPresentation
} from "../scripts/sheets/actor-sheet-context.js";

const getPath = (object, path) => String(path ?? "").split(".").filter(Boolean)
  .reduce((value, key) => value == null ? undefined : value[key], object);

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const manifest = JSON.parse(read("../manifest.json"));
const bootstrap = read("../scripts/nexus-v1.0.0.js");
const sheetModule = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const listenerModule = read("../scripts/sheets/actor-sheet-listeners.js");
const listenerDependencies = sheetModule.match(/activateActorSheetListeners\(this, html, \{([\s\S]*?)\}\);/)?.[1] ?? "";
const sheetImports = sheetModule.slice(0, sheetModule.indexOf("const resolveFormulaIdentifier"));
assert.ok(listenerDependencies.length > 0, "The sheet must expose an explicit listener dependency boundary.");
assert.match(listenerDependencies, /\bNEXUS_SKILLS\b/, "The skill listener still receives its rule catalog.");
assert.match(listenerDependencies, /\bclone\b/, "Nested value and alias listeners still receive the clone helper.");
assert.doesNotMatch(listenerDependencies, /\b(?:NEXUS_LIBRARY_CATALOG|THEME_PALETTES|deleteInteractionFromLibrary|createSheetResourcePreview|fitSheetResourcePreview)\b/);
assert.doesNotMatch(listenerModule, /writeNexusLibraryCollection/);
assert.doesNotMatch(sheetImports, /\b(?:isSheetLayerGroupSelected|setPreviewContent|getGroupDescendantComponentIds|createNexusGroupShareCode|deleteInteractionFromLibrary|createSheetResourcePreview|fitSheetResourcePreview)\b/);
assert.ok(manifest.esmodules.includes("scripts/nexus-v1.0.0.js"));
assert.match(bootstrap, /from "\.\/sheets\/actor-sheet-v1\.0\.0\.js"/);
assert.match(sheetModule, /from "\.\/actor-sheet-context\.js"/);

const storedResource = { value: 20, max: 40, custom: "preservado" };
const externalResource = { value: 30, max: 60 };
const actor = {
  name: "Explorador",
  system: {
    resources: { pv: { value: 30, max: 60 }, pe: { value: 8, max: 12 } },
    attributes: { agi: 3, for: 2 },
    enabled: true
  }
};
const customAliasData = {
  resources: { pv: { value: { checkbonus: "+2", roll: "1d20" } } },
  attributes: { agi: { checkbonus: "+1", roll: "1d20+1" } }
};

const aliases = buildActorSheetAliasViewModels({
  actor,
  definitions: [
    { id: "pv", key: "resources.pv", label: "Pontos de Vida", category: "resources", targetPath: "resources.pv", calculationMode: "direct" },
    { id: "agi", key: "attributes.agi", label: "Agilidade", category: "attributes", calculationMode: "direct" },
    { id: "formula", key: "combat.mb", label: "Modificador Base", category: "combat", calculationMode: "formula" },
    { id: "toggle", key: "enabled", label: "Ativo", category: "other", calculationMode: "direct" }
  ],
  customAliasData,
  getCustomAliasValue: (_data, alias) => alias.id === "pv" ? storedResource : alias.id === "agi" ? 3 : alias.id === "toggle" ? true : undefined,
  resolveBinding: (_actor, path) => ({
    value: path === "resources.pv" ? externalResource : path === "combat.mb" ? 4 : undefined
  })
});

assert.equal(aliases[0].shortKey, "pv");
assert.equal(aliases[0].isResource, true);
assert.equal(aliases[0].isAttribute, false);
assert.equal(aliases[0].editorMode, "numeric");
assert.equal(aliases[0].isNumeric, true);
assert.equal(aliases[0].percentage, 50);
assert.deepEqual(aliases[0].value, {
  value: 30, max: 60, custom: "preservado", name: "Pontos de Vida", exibicao: "Pontos de Vida"
});
assert.equal(aliases[0].scalarValue, "");
assert.equal(aliases[1].isAttribute, true);
assert.equal(aliases[1].value.value, 3);
assert.equal(aliases[1].percentage, 0);
assert.equal(aliases[2].scalarValue, 4);
assert.equal(aliases[3].editorMode, "toggle");
assert.equal(aliases[3].isNumeric, false);

// Projections must not mutate the Actor values or custom alias payloads.
assert.deepEqual(storedResource, { value: 20, max: 40, custom: "preservado" });
assert.deepEqual(externalResource, { value: 30, max: 60 });

const nativeProperties = buildActorSheetNativePropertyViewModels({
  actor,
  definitions: [
    { id: "name", key: "name", targetPath: "name", category: "identity" },
    { id: "pv", key: "resources.pv.value", targetPath: "resources.pv.value", category: "resources" },
    { id: "agi", key: "attributes.agi", targetPath: "attributes.agi", category: "attributes" },
    { id: "enabled", key: "enabled", targetPath: "enabled", category: "other" }
  ],
  customAliasData,
  getPath
});

assert.equal(nativeProperties[0].currentValue, "Explorador");
assert.equal(nativeProperties[0].editorMode, "text");
assert.equal(nativeProperties[1].currentValue, 30);
assert.equal(nativeProperties[1].maxValue, 60);
assert.equal(nativeProperties[1].hasMaxValue, true);
assert.equal(nativeProperties[1].isResource, true);
assert.equal(nativeProperties[1].checkbonus, "+2");
assert.equal(nativeProperties[1].roll, "1d20");
assert.equal(nativeProperties[2].currentValue, 3);
assert.equal(nativeProperties[2].isAttribute, true);
assert.equal(nativeProperties[2].checkbonus, "+1");
assert.equal(nativeProperties[3].currentValue, true);
assert.equal(nativeProperties[3].editorMode, "toggle");
assert.equal(nativeProperties[3].hasMaxValue, false);


const canvasComponents = [
  { id: "a", type: "text", customLabel: "Texto personalizado", z: 10, stackOrder: 3, layerImage: "https://cdn.example.test/a.png" },
  { id: "b", type: "skillGroup", z: 5, stackOrder: 2, layerImage: "javascript:alert(1)" },
  { id: "c", type: "asset-image", z: 1, stackOrder: 1, hidden: false, locked: false }
];
const canvasGroups = [
  { id: "root", name: "Grupo principal", componentIds: ["a"], hidden: true, locked: false, layerImage: "https://cdn.example.test/group.png" },
  { id: "child", name: "Subgrupo", parentGroupId: "root", componentIds: ["b"], hidden: false, locked: true }
];
const hierarchy = buildGroupHierarchy(canvasGroups, canvasComponents);
let skillRowsCalls = 0;
const createComponentContext = (component, rows) => ({ ...component, skillRows: rows });
const canvasView = buildActorSheetCanvasViewModels({
  actor,
  components: canvasComponents,
  hierarchy,
  collapsedGroupIds: new Set(),
  componentDefinitions: {
    text: { label: "Texto" },
    skillGroup: { label: "Perícias", variant: "skill-group" },
    "asset-image": { label: "Imagem" }
  },
  isImageSource: value => /^https:\/\//.test(String(value ?? "")),
  getSkillRows: currentActor => {
    assert.equal(currentActor, actor);
    skillRowsCalls += 1;
    return ["perícia"];
  },
  createComponentContext
});

assert.equal(skillRowsCalls, 1);
assert.deepEqual(canvasView.layers.map(layer => layer.id), ["root", "a", "child", "b", "c"]);
assert.equal(canvasView.layers[0].kind, "group");
assert.equal(canvasView.layers[0].z, 5);
assert.equal(canvasView.layers[0].stackOrder, 2);
assert.equal(canvasView.layers[0].image, "https://cdn.example.test/group.png");
assert.equal(canvasView.layers[1].label, "Texto personalizado");
assert.equal(canvasView.layers[1].image, "https://cdn.example.test/a.png");
assert.equal(canvasView.layers[2].locked, true);
assert.equal(canvasView.layers[3].image, "");
assert.equal(canvasView.rendered[0].hidden, true);
assert.equal(canvasView.rendered[0].locked, false);
assert.equal(canvasView.rendered[0].groupId, "root");
assert.equal(canvasView.rendered[1].hidden, true);
assert.equal(canvasView.rendered[1].locked, true);
assert.equal(canvasView.layers.find(layer => layer.id === "a").inheritedHidden, true,
  "component layer rows must expose visibility inherited from their owning group");
assert.equal(canvasView.layers.find(layer => layer.id === "b").inheritedHidden, true,
  "nested component rows must inherit hidden state from all ancestors");
assert.equal(canvasView.layers.find(layer => layer.id === "b").inheritedLocked, true,
  "nested component rows must expose lock state inherited from their group");
assert.equal(canvasView.layers.find(layer => layer.id === "child").inheritedHidden, true,
  "nested group rows must expose hidden state inherited from their parent");

assert.equal(canvasView.rendered[1].groupId, "child");
assert.equal(canvasView.rendered[1].skillRows[0], "perícia");
assert.equal(canvasView.rendered[2].hidden, false);
assert.equal(canvasView.rendered[2].locked, false);
assert.equal(canvasView.rendered[2].groupId, "");

const collapsedView = buildActorSheetCanvasViewModels({
  actor,
  components: canvasComponents,
  hierarchy,
  collapsedGroupIds: new Set(["root"]),
  componentDefinitions: {
    text: { label: "Texto" },
    skillGroup: { label: "Perícias", variant: "skill-group" },
    "asset-image": { label: "Imagem" }
  },
  isImageSource: value => /^https:\/\//.test(String(value ?? "")),
  getSkillRows: () => ["perícia"],
  createComponentContext
});
assert.deepEqual(collapsedView.layers.map(layer => layer.id), ["root", "a", "child", "b", "c"]);
assert.deepEqual(collapsedView.layers.map(layer => layer.hiddenByAncestor), [false, true, true, true, false]);
assert.equal(collapsedView.layers[0].collapsed, true);
const nestedCollapsedView = buildActorSheetCanvasViewModels({
  actor,
  components: canvasComponents,
  hierarchy,
  collapsedGroupIds: new Set(["child"]),
  componentDefinitions: {
    text: { label: "Texto" },
    skillGroup: { label: "Perícias", variant: "skill-group" },
    "asset-image": { label: "Imagem" }
  },
  isImageSource: value => /^https:\/\//.test(String(value ?? "")),
  getSkillRows: () => ["perícia"],
  createComponentContext
});
assert.deepEqual(nestedCollapsedView.layers.map(layer => layer.id), ["root", "a", "child", "b", "c"],
  "collapsing a nested group must preserve its own state without hiding its parent or siblings");
assert.deepEqual(nestedCollapsedView.layers.map(layer => layer.hiddenByAncestor), [false, false, false, true, false]);
assert.deepEqual(canvasGroups.map(group => group.componentIds), [["a"], ["b"]]);
assert.deepEqual(canvasComponents.map(component => component.id), ["a", "b", "c"]);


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

console.log("Actor Sheet context projections: aliases, properties, Canvas, and component presentation passed.");



const selectionComponents = [{ id: "solo" }, { id: "a" }, { id: "b" }];
const selectionGroups = [
  { id: "single-group", componentIds: ["solo"] },
  { id: "multi-group", componentIds: ["a", "b"] },
  { id: "empty-group", componentIds: [] }
];
const selectionHierarchy = buildGroupHierarchy(selectionGroups, selectionComponents);
const selectedLayers = buildActorSheetCanvasViewModels({
  actor, components: selectionComponents, hierarchy: selectionHierarchy,
  selectedIds: ["a", "b"], selectedGroupId: null
}).layers;
assert.equal(selectedLayers.find(layer => layer.id === "a").selected, true);
assert.equal(selectedLayers.find(layer => layer.id === "single-group").selected, false,
  "a one-member group must not inherit selection from its component row");
assert.equal(selectedLayers.find(layer => layer.id === "multi-group").selected, true,
  "a group matching the full multi-selection must be highlighted after a render");
assert.equal(selectedLayers.find(layer => layer.id === "empty-group").selected, false,
  "empty groups must not all become active after a render");
const selectedEmptyGroupLayers = buildActorSheetCanvasViewModels({
  actor, components: selectionComponents, hierarchy: selectionHierarchy,
  selectedIds: [], selectedGroupId: "empty-group"
}).layers;
assert.equal(selectedEmptyGroupLayers.find(layer => layer.id === "empty-group").selected, true,
  "an explicitly selected empty group must remain highlighted after a render");

assert.deepEqual(getSheetLayerCollapseState([
  { id: "root", kind: "group", depth: 0 },
  { id: "a", kind: "component", depth: 1 },
  { id: "child", kind: "group", depth: 1 },
  { id: "b", kind: "component", depth: 2 },
  { id: "sibling", kind: "component", depth: 0 }
], new Set(["root", "child"])), [
  { id: "root", hiddenByAncestor: false, collapsed: true },
  { id: "a", hiddenByAncestor: true, collapsed: false },
  { id: "child", hiddenByAncestor: true, collapsed: true },
  { id: "b", hiddenByAncestor: true, collapsed: false },
  { id: "sibling", hiddenByAncestor: false, collapsed: false }
], "nested collapse state must remain correct even while an ancestor is collapsed");
