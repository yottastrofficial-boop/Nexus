import { createEmptyNexusLibraryStore, normalizeNexusLibraryStore, migrateLegacyNexusLibrary, mergeNexusLibraryStores, readNexusLibraryCollection, writeNexusLibraryCollection } from "../scripts/core/library-store.js";
import { createEmptyLibraryPreferences, normalizeLibraryPreferences, createLibraryFolder, assignLibraryEntryFolder, toggleLibraryFavorite, recordLibraryRecent, removeLibraryFolder } from "../scripts/core/library-preferences.js";
import { createLibraryDefinition, createLibraryComponentInstance, collectLibraryInstanceOverrides, applyLibraryLayoutOverrides } from "../scripts/core/library-models.js";
import assert from "node:assert/strict";
import { readFile, access, readdir } from "node:fs/promises";
import path from "node:path";
import { getNexusAttributeInitializationUpdates, migrateLegacyActorData } from "../scripts/core/migration-manager.js";
import { mergeLayoutSnapshots } from "../scripts/core/layout-merge.js";
import { NEXUS_SKILLS, NEXUS_ATTRIBUTES, normalizeNexusProficientLevel, getNexusBaseModifier, getNexusAttributeValue, getNexusSkillModifier, getNexusSkillRows, evaluateNexusSkillFormula, getNexusDefaultSkillFormula } from "../scripts/core/skills.js";
import { NEXUS_RULEBOOK_PROPERTY_DEFINITIONS, NEXUS_RULEBOOK_PROPERTY_PATHS, NEXUS_PROPERTY_SCHEMA_VERSION, getNexusRulebookPropertyValue, getNexusDefaultPropertyFormula } from "../scripts/core/property-schema.js";
import { buildPropertyPickerCatalog, findPropertyPickerNode } from "../scripts/core/property-catalog.js";
import { getTriggeredActions, executeTriggeredActions, getComponentInteractions, hasKeyboardInteraction, applyInteractionEditorCommand, applyInteractionEditorChange, instantiateInteractionTemplate, getInteractionLibrary, saveInteractionToLibrary, deleteInteractionFromLibrary, createInteractionFlow, evaluateComponentRepresentation, normalizeComponentRepresentation, normalizeInteractionPropertyPath, normalizeInteraction, findInteractionShortcutConflicts } from "../scripts/core/interactions.js";
import { activateCanvasInteractions } from "../scripts/sheets/canvas-interactions.js";
import { activateCanvasViewport } from "../scripts/sheets/canvas-viewport.js";
import { findBestAlignmentMatch } from "../scripts/core/canvas-geometry.js";
import { evaluateNexusFormula, evaluateNexusCondition, evaluateNexusExpression } from "../scripts/core/formula-engine.js";
import { updateCanvasConnectedCorners } from "../scripts/sheets/canvas-connected-corners.js";
import { createPropertyRegistry } from "../scripts/core/property-registry.js";
import { normalizeNexusPropertyPath, normalizeNexusFormulaIdentifier } from "../scripts/core/property-paths.js";
import { NEXUS_LIBRARY_CATALOG } from "../assets/library/catalog.js";
import { createNexusGroupShareCode, parseNexusGroupShareCode, createNexusLayoutShareCode, parseNexusLayoutShareCode, createNexusSharePackage, parseNexusSharePackage, createNexusLibraryBackup, parseNexusLibraryBackup } from "../scripts/core/library-sharing.js";
import { buildGroupHierarchy, getGroupTreeSnapshot, validateGroupParent } from "../scripts/core/group-hierarchy.js";
import { createListenerScope } from "../scripts/core/listener-scope.js";
import { serializeActorPropertyWrite } from "../scripts/core/actor-property-writes.js";
import { activateActorSheetSkillListeners } from "../scripts/sheets/actor-sheet-skill-listeners.js";
import { activateActorSheetResourceListeners } from "../scripts/sheets/actor-sheet-resource-listeners.js";
import { slugifyActorAlias, isSafeActorAliasKey, normalizeActorAliasDefinition, createUniqueActorAliasKey, moveActorAliasCustomData, replaceActorAliasLayoutReferences, createActorAliasDefaultValue, createActorAliasCopyDefinition, getActorAliasCustomValue } from "../scripts/core/actor-aliases.js";
import { isMediaSource, isImageSource, isVideoSource, isAudioSource, isUsableTokenSource, getMediaKind, DEFAULT_FOUNDRY_TOKEN_IMAGE } from "../scripts/sheets/actor-sheet-media.js";
import { applyGroupLayouts, normalizeGroupPresentation } from "../scripts/core/group-composition.js";

// Attribute initialization must preserve legacy nested storage and metadata.
{
  const updates = getNexusAttributeInitializationUpdates({
    attributes: {
      for: { value: 7, customLabel: "Força preservada" },
      des: { value: "", customLabel: "Destreza preservada" },
      sab: 0, int: 1, car: 2, von: 3
    }
  });
  assert.deepEqual(updates, { "system.attributes.des.value": 0 },
    "Atributos aninhados devem inicializar somente o campo value, sem substituir o objeto");
  assert.deepEqual(
    getNexusAttributeInitializationUpdates({ attributes: { for: 2, des: 3, sab: 0, int: 1, car: 2, von: 3 } }),
    {},
    "Atributos escalares válidos não devem receber atualizações desnecessárias"
  );
  assert.deepEqual(
    getNexusAttributeInitializationUpdates({ attributes: { for: undefined, des: 3, sab: 0, int: 1, car: 2, von: 3 } }),
    { "system.attributes.for": 0 },
    "Atributos escalares ausentes devem continuar recebendo o valor padrão"
  );
}

// Nested group hierarchy regression tests.
assert.equal(getMediaKind("https://i.imgur.com/fNhOxpm.jpeg"), "image", "URLs diretas de imagem devem ser classificadas");
assert.equal(getMediaKind("https://cdn.example.test/track.mp3?token=abc"), "audio", "URLs de áudio assinadas devem ser classificadas sem query string");
assert.equal(getMediaKind("https://cdn.example.test/clip.webm#t=2"), "video", "URLs de vídeo com fragmentos devem ser classificadas");
assert.equal(getMediaKind("https://example.test/page"), "", "URLs sem tipo conhecido não devem ser tratadas como mídia");

{
  const groups = [
    { id: "outer", componentIds: ["a"] },
    { id: "inner", parentGroupId: "outer", componentIds: ["b"] }
  ];
  const hierarchy = buildGroupHierarchy(groups, [{ id: "a" }, { id: "b" }, { id: "c" }]);
  assert.deepEqual(hierarchy.descendants.get("outer"), ["a", "b"]);
  assert.deepEqual(hierarchy.directComponents.get("outer"), ["a"]);
  assert.equal(hierarchy.parentById.get("inner"), "outer");
  assert.equal(hierarchy.rows.find(row => row.id === "inner").depth, 1);
  assert.equal(hierarchy.rows.find(row => row.id === "c").depth, 0);
  
  
}
{
  const cyclic = buildGroupHierarchy([
    { id: "cycle-a", parentGroupId: "cycle-b" },
    { id: "cycle-b", parentGroupId: "cycle-a" }
  ], []);
  assert.deepEqual(cyclic.roots, ["cycle-a"], "A hierarquia corrompida deve ser reparada de forma determinística");
  assert.equal(cyclic.parentById.get("cycle-a"), "");
  assert.equal(cyclic.parentById.get("cycle-b"), "cycle-a");
}
{
  const count = 2500;
  const deepGroups = Array.from({ length: count }, (_, index) => ({
    id: `deep-${index}`,
    parentGroupId: index === 0 ? "" : `deep-${index - 1}`,
    componentIds: index === count - 1 ? ["deep-component"] : []
  }));
  const deepComponents = [{ id: "deep-component", type: "custom-card", x: 0, y: 0, w: 20, h: 20 }];
  const deepHierarchy = buildGroupHierarchy(deepGroups, deepComponents);
  assert.equal(deepHierarchy.rows.filter(row => row.kind === "group").length, count,
    "Hierarquias profundas devem ser percorridas sem recursão de pilha");
  assert.equal(deepHierarchy.depthById.get(`deep-${count - 1}`), count - 1,
    "A profundidade dos grupos deve ser calculada uma única vez");
  assert.deepEqual(deepHierarchy.descendants.get("deep-0"), ["deep-component"]);
  assert.equal(applyGroupLayouts(deepGroups, deepComponents).groups.length, count,
    "A composição visual também deve suportar hierarquias profundas sem recalcular cadeias de ancestrais");
  const deepSnapshot = getGroupTreeSnapshot("deep-0", deepGroups, deepComponents);
  let snapshotDepth = 0, snapshotCursor = deepSnapshot;
  while (snapshotCursor?.groups?.length) {
    snapshotDepth++;
    snapshotCursor = snapshotCursor.groups[0];
  }
  assert.equal(snapshotDepth, count - 1, "Snapshots profundos devem ser construídos sem recursão");
}
{
 const legacy=normalizeGroupPresentation({id:"legacy",name:"Grupo antigo"});assert.equal(legacy.kind,"container");assert.equal(legacy.layoutMode,"free");
 const groups=[{id:"root",name:"Perícias",componentIds:[],kind:"section",layoutMode:"grid",columns:2,gap:10,padding:8},{id:"inner",name:"Força",parentGroupId:"root",componentIds:["a","b"],layoutMode:"horizontal",gap:6}];
 const components=[{id:"a",x:10,y:10,w:40,h:30},{id:"b",x:100,y:80,w:60,h:30},{id:"outside",x:220,y:20,w:50,h:30}];
 const result=applyGroupLayouts(groups,components),a=result.components.find(x=>x.id==="a"),b=result.components.find(x=>x.id==="b");
 assert.ok(b.x>a.x);assert.ok(a.y>=38&&b.y>=38);assert.equal(result.components.find(x=>x.id==="outside").x,220);assert.equal(components[0].x,10);
 const repeated=applyGroupLayouts(result.groups,result.components);assert.deepEqual(repeated.components.map(x=>[x.id,x.x,x.y]),result.components.map(x=>[x.id,x.x,x.y]));
}
{
  const source = {
    name: "Grupo externo",
    groupSettings: { backgroundColor: "#123456" },
    components: [
      { sourceId: "a", type: "custom-card", x: 0, y: 0, w: 120, h: 60 },
      { sourceId: "b", type: "custom-card", x: 140, y: 0, w: 120, h: 60 }
    ],
    groups: [
      { id: "root", name: "Grupo externo", parentGroupId: "", componentIds: ["a"] },
      { id: "nested", name: "Grupo interno", parentGroupId: "root", componentIds: ["b"] }
    ]
  };
  const code = createNexusGroupShareCode(source);
  const parsed = parseNexusGroupShareCode(code, ["custom-card"]);
  assert.equal(parsed.groups.length, 2);
  assert.equal(parsed.groups.find(group => group.id === "nested").parentGroupId, "root");
  assert.deepEqual(parsed.groups.find(group => group.id === "root").componentIds, ["a"]);
}
{
  const layout = {
    name: "Ficha compartilhada", width: 900, height: 700, canvasColor: "#111111",
    components: [{ id: "cmp-a", type: "custom-card", x: 10, y: 20, w: 120, h: 60, interactions: [{ event: "click" }] }],
    groups: [{ id: "grp-a", componentIds: ["cmp-a"], parentGroupId: "" }],
    links: []
  };
  const code = createNexusLayoutShareCode(layout);
  const parsed = parseNexusLayoutShareCode(code, ["custom-card"]);
  assert.equal(parsed.layout.width, 900);
  assert.equal(parsed.layout.components[0].id, "cmp-a");
  assert.equal(parsed.layout.groups[0].componentIds[0], "cmp-a");
}

// Unified package round-trip tests for individual components, nested groups and layouts.
{
  const componentCode = createNexusSharePackage("component", {
    label: "Proficiência",
    type: "custom-card",
    settings: { customLabel: "Proficiência", text: "{{skills.for.athletics.proficientLevel}}", w: 180, h: 52, borderRadius: 8 }
  }, ["custom-card"]);
  const component = parseNexusSharePackage(componentCode, ["custom-card"]);
  assert.equal(component.kind, "component");
  assert.equal(component.payload.settings.text, "{{skills.for.athletics.proficientLevel}}");
  assert.equal(component.payload.settings.w, 180);

  const groupCode = createNexusSharePackage("group", {
    name: "Perícia",
    groupSettings: { backgroundColor: "#18202b" },
    components: [
      { sourceId: "proficiency", type: "custom-card", x: 0, y: 0, w: 48, h: 48 },
      { sourceId: "name", type: "custom-card", x: 54, y: 0, w: 140, h: 48 }
    ],
    groups: [
      { id: "root", name: "Perícia", parentGroupId: "", componentIds: [] },
      { id: "identity", name: "Identificação", parentGroupId: "root", componentIds: ["name"] },
      { id: "level", name: "Proficiência", parentGroupId: "root", componentIds: ["proficiency"] }
    ]
  }, ["custom-card"]);
  const group = parseNexusSharePackage(groupCode, ["custom-card"]);
  assert.equal(group.kind, "group");
  assert.equal(group.payload.groups.length, 3);
  assert.equal(group.payload.groups.find(item => item.id === "level").parentGroupId, "root");

  const layoutCode = createNexusSharePackage("layout", {
    name: "Modelo de perícias",
    layout: {
      name: "Modelo de perícias", width: 900, height: 700,
      components: [{ id: "skill-card", type: "custom-card", x: 10, y: 20, w: 180, h: 52 }],
      groups: [{ id: "skills", name: "Perícias", parentGroupId: "", componentIds: ["skill-card"] }],
      links: []
    }
  }, ["custom-card"]);
  const layout = parseNexusSharePackage(layoutCode, ["custom-card"]);
  assert.equal(layout.kind, "layout");
  assert.equal(layout.payload.groups[0].name, "Perícias");
  assert.throws(() => parseNexusSharePackage(componentCode, ["asset-text"]), /não está disponível/, "Pacotes devem rejeitar tipos ausentes no sistema de destino");
}

// Geometry regression tests for the Canvas smart-alignment search.
const geometrySource = { x: 0, y: 0, w: 20, h: 20 };
const geometryTargets = [
  { x: 100, y: 0, w: 20, h: 20 },
  { x: 26, y: 40, w: 20, h: 20 }
];
assert.deepEqual(
  findBestAlignmentMatch([geometrySource], geometryTargets, "x", 7),
  { delta: 6, pos: 26, distance: 20, labelAt: 30 },
  "Smart alignment must select the nearest target anchor and preserve gap labels"
);
assert.equal(
  findBestAlignmentMatch([geometrySource], [{ x: 40, y: 40, w: 20, h: 20 }], "x", 7),
  null,
  "Smart alignment must ignore targets outside tolerance"
);
assert.deepEqual(
  findBestAlignmentMatch([{ x: 0, y: 0, w: 20, h: 20 }], [
    { x: 26, y: 40, w: 20, h: 20 },
    { x: 26, y: 60, w: 20, h: 20 }
  ], "x", 7),
  { delta: 6, pos: 26, distance: 20, labelAt: 30 },
  "Equal alignment anchors must keep the first target's tie-breaking order"
);

// Runtime smoke tests for the Canvas controller's early lifecycle guards.
assert.doesNotThrow(() => activateCanvasInteractions({}, [], {}), "A render without a root element must exit safely");
assert.doesNotThrow(() => activateCanvasInteractions({}, [{ querySelector: () => null }], {}), "A render without a Canvas must exit safely");

// Runtime regression: viewport resize requests are coalesced into one animation frame.
{
  const previous = {
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
    ResizeObserver: globalThis.ResizeObserver
  };
  const frames = new Map();
  let nextFrame = 1;
  let resizeCallback = null;
  let disconnected = false;
  let zoomWrites = 0;
  const canvasStyle = {
    zoom: "",
    setProperty() {}
  };
  const canvas = {
    dataset: { layoutWidth: "800", layoutHeight: "800" },
    style: canvasStyle,
    isConnected: true
  };
  Object.defineProperty(canvasStyle, "zoom", {
    get() { return this._zoom ?? ""; },
    set(value) { this._zoom = value; zoomWrites += 1; }
  });
  const stage = { clientWidth: 800, clientHeight: 600, isConnected: true };
  const themeTarget = { dataset: {}, style: { setProperty() {} } };
  const appWindow = { style: { setProperty() {} } };
  const rootElement = {
    querySelector(selector) {
      if (selector === ".nexus-canvas") return canvas;
      if (selector === ".nexus-canvas-stage") return stage;
      if (selector === ".nexus-sheet") return themeTarget;
      return null;
    },
    closest() { return appWindow; }
  };
  const viewportSheet = {};
  globalThis.requestAnimationFrame = callback => {
    const id = nextFrame++;
    frames.set(id, callback);
    return id;
  };
  globalThis.cancelAnimationFrame = id => frames.delete(id);
  globalThis.ResizeObserver = class {
    constructor(callback) { resizeCallback = callback; }
    observe() {}
    disconnect() { disconnected = true; }
  };
  try {
    activateCanvasViewport(viewportSheet, [rootElement]);
    assert.equal(frames.size, 1, "Initial viewport fitting must schedule one frame");
    resizeCallback?.();
    viewportSheet._fitNexusCanvas();
    assert.equal(frames.size, 1, "Repeated resize notifications must share one pending frame");
    const [firstId, firstCallback] = frames.entries().next().value;
    frames.delete(firstId);
    firstCallback();
    assert.equal(canvas.style.zoom, "1", "A small viewport must scroll instead of scaling the Canvas below 800px.");
    assert.equal(canvas.style.width, "800px");
    assert.equal(canvas.style.height, "800px");
    assert.equal(zoomWrites, 1, "Initial fitting must write zoom once");

    resizeCallback?.();
    const [secondId, secondCallback] = frames.entries().next().value;
    frames.delete(secondId);
    secondCallback();
    assert.equal(zoomWrites, 1, "Unchanged scale must not rewrite the zoom style");

    viewportSheet._fitNexusCanvas();
    assert.equal(frames.size, 1);
    viewportSheet._nexusViewportCleanup();
    assert.equal(frames.size, 0, "Cleanup must cancel a pending viewport frame");
    assert.equal(disconnected, true, "Cleanup must disconnect ResizeObserver");
    assert.equal(viewportSheet._fitNexusCanvas, null);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
}

const root = process.cwd();
const read = file => readFile(path.join(root, file), "utf8");
const exists = async file => access(path.join(root, file));
const manifest = JSON.parse(await read("system.json"));
const stableManifest = JSON.parse(await read("manifest.json"));
const releaseWorkflow = await read(".github/workflows/release.yml");
const sheet = await read("scripts/sheets/actor-sheet-v1.0.0.js");
const actorSheetContext = await read("scripts/sheets/actor-sheet-context.js");
const propertyResolver = await read("scripts/core/property-resolver.js");
const actorAliases = await read("scripts/core/actor-aliases.js");
const actorPropertyDefinitions = await read("scripts/core/actor-property-definitions.js");
const actorPropertyService = await read("scripts/core/actor-property-service.js");
const bootstrap = await read("scripts/nexus-v1.0.0.js");
const template = await read("templates/actors/actor-sheet.hbs");
const skills = await read("scripts/core/skills.js");
const css = await read("styles/nexus-v1.0.0.css");
const readme = await read("README.md");
const changelog = (await read("CHANGELOG.md")) + "\n" + (await read("docs/archive/CHANGELOG_PRE_1.0.0.70.md"));
assert.ok(bootstrap.includes('registerLazyService("actor.properties"') && bootstrap.includes("createNexusActorPropertyService"), "game.nexus.properties deve ser registrado como serviço público lazy");
assert.ok(sheet.includes("export const createNexusActorPropertyService"), "A ficha deve expor a composição canônica do serviço de propriedades");
assert.ok(sheet.includes("service?.read ? service.read(actor, options)"), "O seletor deve consumir o Read Model pela fachada pública");
assert.ok(sheet.includes("propertyService.subscribe(this.actor"), "A ficha deve observar alterações pela API pública");
assert.ok(sheet.includes("this._nexusPropertyUnsubscribe?.()"), "A inscrição de reatividade deve ser encerrada no teardown da ficha");
assert.ok(actorPropertyService.includes("serializeActorPropertyWrite"), "A fachada deve serializar gravações por Actor");
assert.ok(actorPropertyService.includes("nexusPropertyUpdated"), "A fachada deve publicar eventos de alteração de propriedades");
assert.ok(actorPropertyService.includes("binding.readOnly || (binding.virtual"), "A fachada deve bloquear gravações em propriedades virtuais/somente leitura");

const interactions = await read("scripts/core/interactions.js");
const propertyCatalog = await read("scripts/core/property-catalog.js");
const propertySchema = await read("scripts/core/property-schema.js");
const sheetListeners = await read("scripts/sheets/actor-sheet-listeners.js");
const migrationManager = await read("scripts/core/migration-manager.js");
const mediaImport = sheet.split("\n").find(line => line.startsWith("import {") && line.includes("actor-sheet-media.js")) ?? "";
assert.ok(mediaImport.includes("isMediaSource"), "A ficha deve importar isMediaSource antes de repassá-lo aos listeners");
const sheetDependencyBlock = sheet.match(/activateActorSheetListeners\(this, html, \{([\s\S]*?)\}\);/)?.[1] ?? "";
assert.ok(sheetDependencyBlock, "A ficha deve declarar o contrato de dependências dos listeners");
const dependencyNames = source => [...source.matchAll(/\b([A-Za-z_$][\w$]*)\b/g)].map(match => match[1]);
const passedSheetDependencies = new Set(dependencyNames(sheetDependencyBlock));
const listenerDependencyBlock = sheetListeners.match(/const\s*\{([\s\S]*?)\}\s*=\s*dependencies;/)?.[1] ?? "";
const extractedSheetDependencies = new Set(dependencyNames(listenerDependencyBlock));
for (const dependency of extractedSheetDependencies) {
  assert.ok(passedSheetDependencies.has(dependency), `Os listeners extraem ${dependency}, mas a ficha não o fornece`);
}
const requiredDirectListenerDependencies = ["COMPONENTS", "isMediaSource", "isVideoSource", "isImageSource"];
for (const dependency of requiredDirectListenerDependencies) {
  assert.ok(passedSheetDependencies.has(dependency), `A ficha deve fornecer ${dependency} aos listeners`);
  assert.ok(extractedSheetDependencies.has(dependency), `Os listeners devem extrair ${dependency} das dependências recebidas`);
}
const actorSheetSkillListeners = await read("scripts/sheets/actor-sheet-skill-listeners.js");
const actorSheetResourceListeners = await read("scripts/sheets/actor-sheet-resource-listeners.js");
