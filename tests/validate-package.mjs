import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import path from "node:path";
import { getNexusAttributeInitializationUpdates } from "../scripts/core/migration-manager.js";
import { buildGroupHierarchy } from "../scripts/core/group-hierarchy.js";
import { normalizeNexusPropertyPath } from "../scripts/core/property-paths.js";
import { evaluateNexusFormula } from "../scripts/core/formula-engine.js";
import {
  normalizeInteraction, getTriggeredActions, hasKeyboardInteraction,
  applyInteractionEditorCommand, instantiateInteractionTemplate
} from "../scripts/core/interactions.js";
import { getMediaKind } from "../scripts/sheets/actor-sheet-media.js";
import {
  createLibraryDefinition, createLibraryComponentInstance,
  collectLibraryInstanceOverrides, applyLibraryLayoutOverrides
} from "../scripts/core/library-models.js";
import { createNexusLibraryBackup, parseNexusLibraryBackup } from "../scripts/core/library-sharing.js";

const root = process.cwd();
const read = file => readFile(path.join(root, file), "utf8");
const system = JSON.parse(await read("system.json"));
const manifest = JSON.parse(await read("manifest.json"));
const readme = await read("README.md");
const changelog = await read("CHANGELOG.md");
const sheet = await read("scripts/sheets/actor-sheet-v1.0.0.js");
const listeners = await read("scripts/sheets/actor-sheet-listeners.js");
const template = await read("templates/actors/actor-sheet.hbs");
const canvas = await read("scripts/sheets/canvas-interactions.js");
const interactionEngine = await read("scripts/core/interactions.js");
const bootstrap = await read("scripts/nexus-v1.0.0.js");
const libraryApplication = await read("scripts/library/library-application.js");
const legacyStyles = await read("styles/nexus-v1.0.0.css");
const designSystem = await read("styles/nexus-design-system.css");
const libraryStyles = await read("styles/nexus-universal-library.css");

assert.equal(system.id, "nexus");
assert.equal(manifest.id, system.id);
assert.equal(system.version, manifest.version);
assert.equal(system.compatibility.minimum, "14");
assert.equal(system.compatibility.verified, "14.360");
assert.deepEqual(system.styles, manifest.styles, "system.json and manifest.json must expose the same active stylesheets.");
assert.deepEqual(system.esmodules, manifest.esmodules);
assert.ok(!system.styles.includes("styles/nexus-floating-panels.css"));
assert.equal(system.styles.at(-1), "styles/nexus-design-system.css");
assert.ok(readme.includes(`Versão ${system.version}`));
assert.ok(changelog.includes(`## ${system.version} —`));

for (const file of [...system.styles, ...system.esmodules]) {
  await access(path.join(root, file));
}
for (const file of [
  "scripts/sheets/sheet-inspector-renderer.js",
  "scripts/sheets/panel-window.js",
  "scripts/sheets/sheet-tool-registry.js",
  "scripts/sheets/sheet-tool-navigation.js",
  "scripts/sheets/sheet-panel-context.js",
  "scripts/sheets/actor-alias-listeners.js",
  "scripts/sheets/actor-property-picker-listeners.js",
  "scripts/sheets/actor-property-value-listeners.js",
  "scripts/sheets/property-picker-view.js",
  "scripts/core/window-layering.js",
  "styles/nexus-floating-panels.css"
]) {
  await assert.rejects(access(path.join(root, file)), error => error?.code === "ENOENT", `${file} must remain removed.`);
}

assert.doesNotMatch(sheet, /_mountFloatingUI|NexusPanelWindow|_nexusPanelWindows|_nexusFloatingCleanup|data-nexus-floating-for|nexus-floating-tabs|nexus-panel-window|_openFloatingPanel|data-tool-panel|nexus-layout-tabs|_editLayoutTab|_layoutTabPresentation/);
assert.doesNotMatch(listeners, /renderInteractionEditor|renderPropertyPicker|renderPropertyPresentationEditor|handleInteractionAction|handleInteractionFlowTab|inspectorNamespace|data-tool-panel|data-inspector-tab/);
assert.doesNotMatch(interactionEngine, /renderInteractionEditor|renderInteractionMediaPreview|renderPropertyPresentationEditor|nexus-interaction-flowbar|nexus-property-presentation-editor/);
assert.doesNotMatch(template, /data-tool-panel|data-inspector-tab|data-appearance-panel|nexus-panel-source|nexus-component-inspector|nexus-behavior-editor|nexus-layout-tabs|data-layout-tab/);
for (const css of [legacyStyles, designSystem, libraryStyles]) {
  assert.doesNotMatch(css, /nexus-floating|nexus-panel-window|nexus-tool-panel|nexus-layout-tabs/);
}

assert.match(template, /class="nexus-canvas"/);
for (const method of [
  "async _readLayouts()", "async _writeLayouts(", "async _saveCanvas(",
  "async _switchLayout(id)", "_addSavedLibraryComponent(", "_addSavedGroupToCanvas(",
  "async _updateSystemValue(", "async _setSkillProficientLevel("
]) assert.ok(sheet.includes(method), `The Canvas must preserve ${method}.`);
assert.ok(sheet.includes("export const createNexusActorPropertyService"));
assert.match(sheet, /applyGroupLayouts\(/);
assert.match(sheet, /executeTriggeredActions/);
assert.match(canvas, /beginGroupMove/);
assert.match(canvas, /beginGroupResize/);
assert.match(canvas, /type:"marquee"/);
assert.match(listeners, /createActorSheetLibraryContext/);
assert.match(listeners, /application\/x-nexus-library-resource/);
assert.match(listeners, /activateActorSheetSkillListeners/);
assert.match(listeners, /activateActorSheetResourceListeners/);
assert.match(libraryApplication, /createLibraryCatalogExplorer/);
assert.doesNotMatch(libraryApplication, /NEXUS-SHEET-RESOURCE|application\\/x-nexus-sheet-resource|saveSheetResourceToLibrary/);
assert.doesNotMatch(libraryStyles, /nexus-sheet-library-context-menu|is-sheet-resource-drop-target/);
assert.match(bootstrap, /registerLazyService\("actor\.properties"/);
assert.match(bootstrap, /registerMenu\("nexus", "universalLibrary"/);

const attributeUpdates = getNexusAttributeInitializationUpdates({
  attributes: {
    for: { value: 7, customLabel: "Força preservada" },
    des: { value: "", customLabel: "Destreza preservada" },
    sab: 0, int: 1, car: 2, von: 3
  }
});
assert.deepEqual(attributeUpdates, { "system.attributes.des.value": 0 });

assert.equal(getMediaKind("https://cdn.example.test/track.mp3?token=abc"), "audio");
assert.equal(getMediaKind("https://cdn.example.test/clip.webm#t=2"), "video");
assert.equal(getMediaKind("https://example.test/page"), "");

const hierarchy = buildGroupHierarchy(
  [{ id: "outer", componentIds: ["a"] }, { id: "inner", parentGroupId: "outer", componentIds: ["b"] }],
  [{ id: "a" }, { id: "b" }, { id: "c" }]
);
assert.deepEqual(hierarchy.descendants.get("outer"), ["a", "b"]);
assert.deepEqual(hierarchy.directComponents.get("outer"), ["a"]);
assert.equal(hierarchy.parentById.get("inner"), "outer");

assert.equal(normalizeNexusPropertyPath("for.value"), "attributes.for.value");
assert.equal(normalizeNexusPropertyPath("resource.pv.value"), "resources.pv.value");
assert.equal(evaluateNexusFormula("ceil(level / 2)", key => ({ level: 5 })[key]), 3);

const clickFlow = normalizeInteraction({
  id: "flow-click", name: "Ação", enabled: true,
  triggers: [{ id: "trigger-click", event: "click" }],
  conditions: [],
  actions: [{ id: "action-roll", type: "roll", config: { formula: "1d20" } }]
});
assert.equal(getTriggeredActions({ interactions: [clickFlow] }, "click").length, 1);
const keyboardFlow = normalizeInteraction({
  id: "flow-key", triggers: [{ id: "trigger-key", event: "keyDown", key: "k", modifiers: ["ctrl"] }],
  conditions: [], actions: [{ id: "action-key", type: "roll", config: { formula: "1d20" } }]
});
assert.equal(hasKeyboardInteraction({ interactions: [keyboardFlow] }), true);

const draft = { id: "component-flow-test", interactions: [] };
assert.equal(applyInteractionEditorCommand(draft, "add-flow", { componentId: draft.id }), true);
assert.equal(draft.interactions.length, 1);
const clonedFlow = instantiateInteractionTemplate(draft.interactions[0]);
assert.notEqual(clonedFlow.id, draft.interactions[0].id);

const definition = createLibraryDefinition({
  id: "definition-health", type: "sheet-resource", label: "Barra de Vida", version: 3,
  settings: { sheetContent1: "PV", sheetColor: "#d94b4b", currentPath: "resources.pv.value", w: 220, h: 58, x: 12, y: 14 }
});
const instance = createLibraryComponentInstance(definition, {
  id: "instance-health", position: { x: 120, y: 80 },
  overrides: { sheetContent1: "Vida", sheetColor: "#22aa66" }
});
assert.equal(instance.id, "instance-health");
assert.equal(instance.x, 120);
assert.equal(instance.sheetContent1, "Vida");
assert.equal(instance.libraryDefinitionId, "definition-health");
assert.deepEqual(collectLibraryInstanceOverrides(definition, instance), { sheetContent1: "Vida", sheetColor: "#22aa66" });
const customized = applyLibraryLayoutOverrides(
  { id: "saved", name: "Modelo", width: 1200, height: 700, canvasColor: "#111111", components: [] },
  { name: "Minha ficha", width: 1500, height: 900, canvasColor: "#222222" }
);
assert.equal(customized.name, "Minha ficha");
assert.equal(customized.width, 1500);

const backupCode = createNexusLibraryBackup({
  name: "Biblioteca de teste", components: [], groups: [], layouts: [], assets: [], themes: {}, flows: [],
  templates: [{ id: "template-1", sourceId: "template:pc", name: "Personagem" }],
  media: [{ id: "media-1", sourceId: "media:portrait", name: "Retrato", path: "portraits/hero.webp" }],
  styles: [{ id: "style-1", sourceId: "style:card", name: "Cartão", tokens: { radius: "8px" } }],
  properties: [{ id: "property-1", name: "Foco", path: "system.custom.focus" }],
  rules: [{ id: "rule-1", sourceId: "rule:damage", name: "Dano", expression: "1d6" }],
  behaviors: [{ id: "behavior-1", sourceId: "behavior:inspect", name: "Inspecionar", flow: { triggers: [], conditions: [], actions: [] } }],
  functions: [{ id: "function-1", name: "Dobro", operation: "multiply" }]
}, ["pv"]);
const restored = parseNexusLibraryBackup(backupCode, ["pv"]);
assert.equal(restored.collections.templates.length, 1);
assert.equal(restored.collections.media.length, 1);
assert.equal(restored.collections.styles.length, 1);

console.log("NEXUS package, Canvas, property, interaction and Library contracts: OK");
