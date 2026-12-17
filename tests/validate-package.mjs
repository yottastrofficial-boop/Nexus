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
import { buildGroupHierarchy, getGroupTreeSnapshot, validateGroupParent, validateGroupHierarchy, reparentGroup, reorderGroup, moveComponentToGroup, expandComponentSelectionToGroupSubtrees } from "../scripts/core/group-hierarchy.js";
import { removeCanvasComponentsFromLayout } from "../scripts/core/canvas-structure.js";
import { createListenerScope } from "../scripts/core/listener-scope.js";
import { serializeActorPropertyWrite } from "../scripts/core/actor-property-writes.js";
import { activateActorSheetSkillListeners } from "../scripts/sheets/actor-sheet-skill-listeners.js";
import { activateActorSheetResourceListeners } from "../scripts/sheets/actor-sheet-resource-listeners.js";
import { slugifyActorAlias, isSafeActorAliasKey, normalizeActorAliasDefinition, createUniqueActorAliasKey, moveActorAliasCustomData, replaceActorAliasLayoutReferences, createActorAliasDefaultValue, createActorAliasCopyDefinition, getActorAliasCustomValue } from "../scripts/core/actor-aliases.js";
import { isMediaSource, isImageSource, isVideoSource, isAudioSource, isUsableTokenSource, getMediaKind, DEFAULT_FOUNDRY_TOKEN_IMAGE } from "../scripts/sheets/actor-sheet-media.js";
import { applyGroupLayouts, normalizeGroupPresentation } from "../scripts/core/group-composition.js";
import { normalizeGroupFrame, computeGroupFrames, resizeGroupFrame, translateGroupContents } from "../scripts/core/group-geometry.js";
import { buildGroupContainerPlan } from "../scripts/sheets/canvas-group-container-prototype.js";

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

{
  const geometry = computeGroupFrames([
    { id: "visible-parent", componentIds: ["visible", "hidden"] },
    { id: "hidden-child", parentGroupId: "visible-parent", componentIds: [], geometryMode: "fixed", hidden: true, frame: { x: 200, y: 200, w: 100, h: 100 } }
  ], [
    { id: "visible", x: 10, y: 20, w: 40, h: 30 },
    { id: "hidden", x: 500, y: 500, w: 60, h: 60, hidden: true }
  ]);
  assert.deepEqual(geometry.frames.get("visible-parent"), { x: 10, y: 20, w: 40, h: 30 },
    "Membros e subgrupos ocultos não devem ampliar o quadro derivado visível do pai");
  assert.deepEqual(geometry.frames.get("hidden-child"), { x: 200, y: 200, w: 100, h: 100 },
    "Ocultar um grupo não deve apagar sua geometria persistida");
}
// Phase 3: DOM container topology plan (the prototype renderer remains opt-in).
{
  const groups = [
    { id: "root", parentGroupId: "", componentIds: ["a"] },
    { id: "empty", parentGroupId: "root", componentIds: [] },
    { id: "nested", parentGroupId: "root", componentIds: ["b"] }
  ];
  const components = [{ id: "a" }, { id: "b" }, { id: "outside" }];
  const plan = buildGroupContainerPlan(groups, components);
  assert.equal(plan.ok, true);
  assert.equal(plan.roots.length, 2, "O plano deve conter o grupo raiz e o componente sem proprietário");
  const rootNode = plan.roots.find(node => node.kind === "group");
  assert.equal(rootNode.id, "root");
  assert.deepEqual(rootNode.children.map(node => node.id), ["a", "empty", "nested"],
    "Componentes diretos e subgrupos devem ser filhos do container correto");
  assert.equal(rootNode.children.find(node => node.id === "empty").kind, "group",
    "Grupos vazios devem continuar representados como containers");
  assert.equal(plan.roots.find(node => node.id === "outside").kind, "component");

  const childFirst = buildGroupContainerPlan([
    { id: "child", parentGroupId: "root", componentIds: ["b"] },
    { id: "root", parentGroupId: "", componentIds: ["a"] }
  ], [{ id: "a" }, { id: "b" }]);
  assert.equal(childFirst.ok, true);
  assert.deepEqual(childFirst.roots[0].children.map(node => node.id), ["a", "child"],
    "A ordem da hierarquia não deve depender da ordem dos grupos no array persistido");

  const invalid = buildGroupContainerPlan([
    { id: "one", componentIds: ["shared"] },
    { id: "two", componentIds: ["shared"] }
  ], [{ id: "shared" }]);
  assert.equal(invalid.ok, false, "A montagem DOM deve recusar propriedade duplicada em vez de esconder um dos membros");
}
// Phase 2: independent group frames and deterministic nested geometry.
{
  const groups = [
    { id: "outer", parentGroupId: "", componentIds: ["outside-a"], geometryMode: "content" },
    { id: "fixed-child", parentGroupId: "outer", componentIds: ["inside"], geometryMode: "fixed", frame: { x: 100, y: 80, w: 180, h: 120 } },
    { id: "empty-fixed", parentGroupId: "outer", componentIds: [], geometryMode: "fixed", frame: { x: 320, y: 80, w: 90, h: 70 } }
  ];
  const components = [
    { id: "outside-a", x: 10, y: 20, w: 40, h: 30 },
    { id: "inside", x: 130, y: 110, w: 20, h: 20 }
  ];
  const geometry = computeGroupFrames(groups, components);
  assert.deepEqual(geometry.frames.get("fixed-child"), { x: 100, y: 80, w: 180, h: 120 },
    "Um grupo fixo deve conservar seu quadro independente dos membros");
  assert.deepEqual(geometry.frames.get("empty-fixed"), { x: 320, y: 80, w: 90, h: 70 },
    "Um grupo vazio pode manter geometria explícita");
  assert.deepEqual(geometry.frames.get("outer"), { x: 10, y: 20, w: 400, h: 180 },
    "Um grupo baseado em conteúdo deve abranger componentes diretos e quadros dos subgrupos");
  assert.deepEqual(normalizeGroupFrame({ x: 0, y: 0, w: 10, h: 30 }), null,
    "Quadros abaixo do tamanho mínimo devem ser rejeitados");
}
{
  const groups = [{ id: "frame", componentIds: ["a"], frame: { x: 0, y: 0, w: 200, h: 120 } }];
  const components = [{ id: "a", x: 20, y: 30, w: 60, h: 40 }];
  const resized = resizeGroupFrame(groups, "frame", { x: 5, y: 6, w: 300, h: 220 });
  assert.equal(resized.ok, true);
  assert.equal(resized.groups[0].geometryMode, "fixed");
  assert.deepEqual(resized.groups[0].frame, { x: 5, y: 6, w: 300, h: 220 });
  assert.deepEqual(components[0], { id: "a", x: 20, y: 30, w: 60, h: 40 },
    "Redimensionar o quadro não deve escalar nem reposicionar os filhos");
  assert.equal(resizeGroupFrame(groups, "missing", { x: 0, y: 0, w: 80, h: 80 }).ok, false);
}
{
  const groups = [
    { id: "root", parentGroupId: "", componentIds: ["a"], frame: { x: 0, y: 0, w: 100, h: 80 }, geometryMode: "fixed" },
    { id: "nested", parentGroupId: "root", componentIds: ["b"], frame: { x: 20, y: 20, w: 40, h: 40 }, geometryMode: "fixed", layoutOrigin: { x: 24, y: 28 } },
    { id: "sibling", parentGroupId: "", componentIds: ["c"], frame: { x: 200, y: 200, w: 50, h: 50 }, geometryMode: "fixed" }
  ];
  const components = [
    { id: "a", x: 10, y: 10, w: 20, h: 20 },
    { id: "b", x: 30, y: 30, w: 20, h: 20 },
    { id: "c", x: 210, y: 210, w: 20, h: 20 }
  ];
  const moved = translateGroupContents(groups, components, "root", 15, -5);
  assert.equal(moved.ok, true);
  assert.deepEqual(moved.groups.map(group => group.frame), [
    { x: 15, y: -5, w: 100, h: 80 },
    { x: 35, y: 15, w: 40, h: 40 },
    { x: 200, y: 200, w: 50, h: 50 }
  ]);
  assert.deepEqual(moved.groups[1].layoutOrigin, { x: 39, y: 23 });
  assert.deepEqual(moved.components.map(component => [component.x, component.y]), [[25, 5], [45, 25], [210, 210]]);
  assert.deepEqual(groups[0].frame, { x: 0, y: 0, w: 100, h: 80 },
    "A translação deve preservar os objetos originais");
}

// Phase 1: hierarchy validation and safe, immutable ownership operations.
{
  const groups = [
    { id: "root", parentGroupId: "", componentIds: ["alpha"] },
    { id: "child", parentGroupId: "root", componentIds: [] }
  ];
  assert.equal(validateGroupParent(groups, "missing-group", ""), false,
    "A reparenting request must reject a source group that does not exist");
  const valid = validateGroupHierarchy(groups, [{ id: "alpha" }]);
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, []);

  const invalid = validateGroupHierarchy([
    { id: "dup", parentGroupId: "ghost", componentIds: ["x", "x", "missing"] },
    { id: "dup", parentGroupId: "dup", componentIds: ["x"] },
    { id: "other", parentGroupId: "dup", componentIds: ["x"] }
  ], [{ id: "x" }, { id: "x" }]);
  const codes = new Set(invalid.errors.map(error => error.code));
  for (const code of ["duplicate-group-id", "missing-parent", "self-parent", "duplicate-component-reference", "missing-component", "multiple-component-owners", "duplicate-component-id"]) {
    assert.ok(codes.has(code), `A validação deve detectar ${code}`);
  }
  assert.equal(invalid.valid, false);
}
{
  const source = [
    { id: "parent", parentGroupId: "", componentIds: ["member"] },
    { id: "child", parentGroupId: "parent", componentIds: [] },
    { id: "other", parentGroupId: "", componentIds: [] }
  ];
  const movedGroup = reparentGroup(source, "child", "other");
  assert.equal(movedGroup.ok, true);
  assert.equal(movedGroup.groups.find(group => group.id === "child").parentGroupId, "other");
  assert.equal(source.find(group => group.id === "child").parentGroupId, "parent",
    "Reparenting must not mutate the caller's group objects");
  assert.equal(reparentGroup(source, "parent", "child").ok, false,
    "Reparenting must reject cycles");
  assert.equal(reparentGroup(source, "absent", "").ok, false,
    "Reparenting must reject unknown source groups");
}
{
  const source = [
    { id: "root", parentGroupId: "", componentIds: [] },
    { id: "alpha", parentGroupId: "root", componentIds: ["a"] },
    { id: "alpha-child", parentGroupId: "alpha", componentIds: ["ac"] },
    { id: "beta", parentGroupId: "root", componentIds: ["b"] },
    { id: "beta-child", parentGroupId: "beta", componentIds: ["bc"] },
    { id: "outside", parentGroupId: "", componentIds: [] }
  ];
  const reordered = reorderGroup(source, "beta", "alpha", "before");
  assert.equal(reordered.ok, true);
  assert.equal(reordered.changed, true);
  assert.deepEqual(
    buildGroupHierarchy(reordered.groups, [{ id: "a" }, { id: "ac" }, { id: "b" }, { id: "bc" }]).children.get("root"),
    ["beta", "alpha"],
    "Reordenar grupos irmãos deve alterar a ordem da árvore sem achatar a hierarquia"
  );
  assert.equal(reordered.groups.find(group => group.id === "beta-child").parentGroupId, "beta",
    "Os descendentes devem permanecer ligados ao grupo reordenado");
  const unchanged = reorderGroup(reordered.groups, "beta", "alpha", "before");
  assert.equal(unchanged.changed, false, "Uma reordenação já satisfeita deve ser um no-op");
  assert.equal(reorderGroup(source, "root", "alpha", "inside").ok, false,
    "A reordenação não pode criar ciclos");
  const nested = reorderGroup(source, "outside", "root", "inside");
  assert.equal(nested.ok, true);
  assert.equal(nested.groups.find(group => group.id === "outside").parentGroupId, "root");
}

{
  const source = [
    { id: "one", componentIds: ["member", "keep"] },
    { id: "two", componentIds: [] }
  ];
  const moved = moveComponentToGroup(source, "member", "two");
  assert.equal(moved.ok, true);
  assert.deepEqual(moved.groups.map(group => group.componentIds), [["keep"], ["member"]]);
  assert.deepEqual(source.map(group => group.componentIds), [["member", "keep"], []],
    "Changing component ownership must not mutate the caller's group objects");
  const ungrouped = moveComponentToGroup(moved.groups, "member", "");
  assert.deepEqual(ungrouped.groups.map(group => group.componentIds), [["keep"], []]);
  assert.equal(moveComponentToGroup(source, "member", "absent").ok, false);
}
// Phase 0 characterization: preserve the current logical hierarchy contract.
{
  const emptyGroup = { id: "empty-group", parentGroupId: "", componentIds: [] };
  const emptyHierarchy = buildGroupHierarchy([emptyGroup], []);
  assert.deepEqual(emptyHierarchy.roots, ["empty-group"],
    "A hierarquia lógica reconhece grupos vazios; a remoção posterior ocorre na normalização do layout");
  assert.deepEqual(emptyHierarchy.descendants.get("empty-group"), [],
    "Um grupo vazio deve possuir uma lista de descendentes vazia, não indefinida");
  assert.equal(applyGroupLayouts([emptyGroup], []).groups.length, 1,
    "O motor puro de composição não deve descartar grupos vazios");
}
{
  const duplicateOwnership = buildGroupHierarchy([
    { id: "owner-first", componentIds: ["shared"] },
    { id: "owner-second", componentIds: ["shared"] }
  ], [{ id: "shared" }]);
  assert.equal(duplicateOwnership.componentOwner.get("shared"), "owner-first",
    "Caracterização temporária: hoje a primeira atribuição vence silenciosamente; a Fase 1 deve substituir isso por validação explícita");
  assert.deepEqual(duplicateOwnership.directComponents.get("owner-second"), [],
    "A segunda atribuição duplicada é ignorada atualmente e precisa ser reportada, não tratada como regra de domínio");
}
{
  const sourceComponents = [
    { id: "fixed-a", x: 10, y: 10, w: 40, h: 30 },
    { id: "fixed-b", x: 100, y: 80, w: 60, h: 30 }
  ];
  const result = applyGroupLayouts([
    { id: "stack", componentIds: ["fixed-a", "fixed-b"], layoutMode: "horizontal", gap: 8 }
  ], sourceComponents);
  assert.deepEqual(result.components.map(component => [component.id, component.w, component.h]),
    [["fixed-a", 40, 30], ["fixed-b", 60, 30]],
    "A composição não deve redimensionar os componentes para fazê-los caber no grupo");
  assert.deepEqual(sourceComponents.map(component => [component.x, component.y]),
    [[10, 10], [100, 80]],
    "A composição deve operar sobre cópias e preservar a entrada original");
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
  assert.equal(validateGroupParent(groups, "outer", "inner"), false, "A hierarchy must reject cycles");
  assert.equal(validateGroupParent(groups, "inner", ""), true, "A group may be promoted to the root");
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
const propertyResolver = await read("scripts/core/property-resolver.js");
const propertyRuntime = await read("scripts/core/actor-property-runtime.js");
const actorPropertyDefinitions = await read("scripts/core/actor-property-definitions.js");
const template = await read("templates/actors/actor-sheet.hbs");
const skills = await read("scripts/core/skills.js");
const css = await read("styles/nexus-v1.0.0.css");
const floatingPanelCss = await read("styles/nexus-floating-panels.css");
const readme = await read("README.md");
const changelog = (await read("CHANGELOG.md")) + "\n" + (await read("docs/archive/CHANGELOG_PRE_1.0.0.70.md"));
const interactions = await read("scripts/core/interactions.js");
const propertyCatalog = await read("scripts/core/property-catalog.js");
const propertySchema = await read("scripts/core/property-schema.js");
const propertyPickerView = await read("scripts/sheets/property-picker-view.js");
const panelWindow = await read("scripts/sheets/panel-window.js");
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
const requiredDirectListenerDependencies = [
  "isMediaSource",
  "collectPropertyPaths", "getNexusRollAliasEntries", "buildPropertyPickerCatalog", "renderPropertyPicker",
  "getTriggeredActions", "renderInteractionEditor", "saveInteractionToLibrary", "deleteInteractionFromLibrary",
  "renderPropertyPresentationEditor", "getResourceValuePaths", "getTokenImageSource"
];
for (const dependency of requiredDirectListenerDependencies) {
  assert.ok(passedSheetDependencies.has(dependency), `A ficha deve fornecer ${dependency} aos listeners`);
  assert.ok(extractedSheetDependencies.has(dependency), `Os listeners devem extrair ${dependency} das dependências recebidas`);
}
const actorAliasListeners = await read("scripts/sheets/actor-alias-listeners.js");
const actorSheetSkillListeners = await read("scripts/sheets/actor-sheet-skill-listeners.js");
const actorSheetResourceListeners = await read("scripts/sheets/actor-sheet-resource-listeners.js");
assert.match(sheetListeners, /import \{ serializeActorPropertyWrite \} from ["']\.\.\/core\/actor-property-writes\.js["']/,
  "actor-sheet-listeners deve importar a fila de gravação que utiliza");
const propertyValueListeners = await read("scripts/sheets/actor-property-value-listeners.js");
const propertyWriteService = await read("scripts/core/actor-property-write-service.js");
assert.match(sheetListeners, /rawValue !== "" && !Number\.isFinite\(Number\(rawValue\)\)/, "Campos numéricos devem rejeitar entradas inválidas");
assert.match(sheetListeners, /rawValue === "" \? 0 : Number\(rawValue\)/, "Campos numéricos vazios devem ser aceitos e normalizados para zero");
assert.match(sheetListeners, /resourceValueEditor\.schedule\(input/, "A prévia de recursos deve ser agendada imediatamente pelo editor dedicado");
assert.match(sheetListeners, /resourceValueEditor\.dispose\(\)/, "Edições pendentes devem ser descarregadas durante o teardown da ficha");
assert.match(sheetListeners, /focusout\$\{inspectorNamespace\}/, "A edição deve ser persistida ao perder o foco");
const actorPropertyWrites = await read("scripts/core/actor-property-writes.js");
const actorPropertyPickerListeners = await read("scripts/sheets/actor-property-picker-listeners.js");
const specializedListenerContracts = [
  ["actor-property-picker-listeners.js", actorPropertyPickerListeners],
  ["actor-property-value-listeners.js", propertyValueListeners],
  ["actor-alias-listeners.js", actorAliasListeners],
  ["actor-sheet-skill-listeners.js", actorSheetSkillListeners],
  ["actor-sheet-resource-listeners.js", actorSheetResourceListeners]
];
for (const [moduleName, moduleSource] of specializedListenerContracts) {
  const moduleDependencies = moduleSource.match(/const\s*\{([\s\S]*?)\}\s*=\s*dependencies;/)?.[1] ?? "";
  assert.ok(moduleDependencies, `${moduleName} deve declarar suas dependências explicitamente`);
  for (const dependency of dependencyNames(moduleDependencies)) {
    assert.ok(passedSheetDependencies.has(dependency), `${moduleName} exige ${dependency}, mas a ficha não fornece essa dependência`);
  }
}
const canvasInteractions = await read("scripts/sheets/canvas-interactions.js");
const canvasGroupRendering = await read("scripts/sheets/canvas-group-rendering.js");
const canvasViewportSource = await read("scripts/sheets/canvas-viewport.js");
const canvasPlayInteractions = await read("scripts/sheets/canvas-play-interactions.js");
const themeModule = await read("scripts/core/theme.js");
const libraryApplication = await read("scripts/library/library-application.js");
const libraryCatalogExplorer = await read("scripts/library/catalog-explorer.js");
const libraryPreferences = await read("scripts/core/library-preferences.js");
const libraryStore = await read("scripts/core/library-store.js");
const universalLibraryTemplate = await read("templates/library/library.hbs");
const actorSheetRendering = await read("scripts/sheets/actor-sheet-rendering.js");
const sheetCode = [sheet, sheetListeners, canvasInteractions, canvasPlayInteractions, libraryApplication, libraryCatalogExplorer, actorSheetRendering, propertyPickerView, panelWindow, themeModule].join("\n");
{
  const prototype = await readFile(new URL("../scripts/sheets/canvas-group-container-prototype.js", import.meta.url), "utf8");
  assert.match(prototype, /nexus-group-dom-layer/, "O protótipo deve usar uma classe própria, sem reutilizar seletores legados");
  assert.match(prototype, /zIndex:\s*"auto"/, "Wrappers não devem criar stacking contexts próprios");
  assert.match(prototype, /pointerEvents:\s*"none"/, "O plano do wrapper não deve bloquear eventos dos componentes");
  assert.match(prototype, /flattenCanvasGroupContainersPrototype/, "O protótipo deve oferecer restauração para o Canvas plano");
  assert.doesNotMatch(sheetCode, /renderCanvasGroupContainersPrototype/,
    "O renderer experimental não pode ser conectado à ficha de produção nesta fase");
}
assert.match(sheetCode, /validateGroupHierarchy\(layout\.groups, layout\.components\)/,
  "A normalização deve registrar diagnósticos da hierarquia antes de aplicar compatibilidade legada");
assert.doesNotMatch(sheetCode, /layout\.groups\s*=\s*layout\.groups\.filter\(group\s*=>\s*\(hierarchy\.descendants/,
  "A normalização não deve mais eliminar grupos vazios");


assert.match(sheetListeners, /game\.nexus\?\.library\?\.open/, "A ficha deve abrir a Biblioteca Universal compartilhada");
assert.doesNotMatch(template, /data-open-nexus-library|nexus-open-library/, "A ficha não deve exibir o antigo botão de abertura da Biblioteca");
assert.doesNotMatch(template, /nexus-library-panel|data-tool-panel="library"/, "A ficha não deve duplicar a interface da Biblioteca");
assert.doesNotMatch(sheet, /library-view\.js|mountLibraryView|_mountLibrary/, "O adaptador embutido legado deve estar ausente");
assert.doesNotMatch(sheetListeners, /nexus-library-panel|mountLibraryView/, "Os listeners da ficha não devem montar a Biblioteca antiga");
assert.match(libraryApplication, /export function createLibraryApplicationClass/, "A Biblioteca deve ser uma aplicação independente");
assert.match(libraryApplication, /createLibraryCatalogExplorer/, "A janela deve usar o Explorer compartilhado");
assert.match(libraryApplication, /this\._state\.query/, "A pesquisa deve pertencer ao estado da aplicação");
assert.match(libraryApplication, /data-library-backup-export/, "A Biblioteca deve oferecer exportação de backup");
assert.match(libraryApplication, /data-library-backup-import-file/, "A Biblioteca deve oferecer importação de backup");
assert.match(libraryApplication, /createLibraryFolder/, "A Biblioteca deve gerenciar pastas pelo serviço de preferências");
assert.match(libraryApplication, /refreshFolders/, "A árvore de pastas deve ser atualizada após alterações");
assert.match(universalLibraryTemplate, /data-library-generic-items/, "A Biblioteca deve renderizar os recursos do catálogo universal");
assert.match(universalLibraryTemplate, /data-library-generic-details/, "A Biblioteca deve manter o Inspector contextual");
assert.match(libraryCatalogExplorer, /data-library-resource-favorite/, "O Explorer deve expor favoritos por recurso");
assert.match(libraryCatalogExplorer, /getLibraryMediaInsertionSource/, "A inserção de mídia deve validar a origem");
assert.match(libraryPreferences, /toggleLibraryFavorite/, "O serviço de preferências deve preservar favoritos");
assert.match(libraryPreferences, /recordLibraryRecent/, "O serviço de preferências deve preservar recentes");
assert.match(libraryStore, /readNexusLibraryStore/, "O armazenamento universal deve ler a coleção canônica");
assert.match(libraryApplication, /onApplyResource/, "A aplicação deve delegar a inserção ao contexto de origem");
assert.match(libraryApplication, /onUpdateDefinition/, "A aplicação deve delegar atualizações de definições ao serviço compartilhado");
assert.equal(manifest.id, "nexus", "ID do sistema incorreto");
assert.match(manifest.version, /^\d+\.\d+\.\d+\.\d+$/, "Versão do manifesto deve seguir o padrão NEXUS");
assert.ok(readme.includes(`Versão ${stableManifest.version}`), "README deve identificar a versão estável publicada");
assert.ok(changelog.includes(`## ${manifest.version} —`), "CHANGELOG deve preservar a entrada da versão estável publicada");
assert.equal(manifest.compatibility.minimum, "14", "Versão mínima do Foundry incorreta");
assert.match(sheetCode, /activateActorSheetListeners\(this, html/);
assert.match(sheet, /import \{[^}]*evaluateNexusSkillFormula[^}]*\} from "\.\.\/core\/skills\.js"/, "A fórmula de perícia deve estar importada no módulo da ficha");
assert.match(sheet, /this\._refreshBoundComponents\(\);\s*this\._activateCanvas\(\$\(form\)\);/, "O Canvas deve registrar os gatilhos automaticamente após cada renderização da ficha");
assert.match(template, /data-group-parent/, "O Inspector deve expor a escolha de grupo superior");
assert.match(template,/data-group-setting="layoutMode"/);
assert.match(template,/data-group-setting="kind"/);
assert.match(sheet,/applyGroupLayouts\(layout\.groups,\s*layout\.components\)/);
assert.match(sheetListeners, /validateGroupParent\(groups, groupId, parentId\)/, "A mudança de grupo superior deve rejeitar ciclos");
assert.match(sheet, /createNexusSharePackage, parseNexusSharePackage/, "A ficha deve utilizar o formato unificado de pacotes");
assert.match(sheet, /async _prepareContext\(options = \{\}\) \{\s*\/\/ O modo padrão é estado real da ficha, não apenas fallback de apresentação\.\s*if \(this\._mode === "config" \|\| this\._mode === "appearance"\) this\._mode = "edit";\s*this\._mode \?\?= "play";/, "Os modos legados devem ser normalizados antes da preparação, mantendo Padrão como estado inicial");
assert.match(propertyRuntime, /target && typeof target === "object" && Object\.hasOwn\(target, "value"\)/, "Aliases de atributo devem editar o campo value de objetos");
assert.match(propertyRuntime, /Object\.hasOwn\(target, suffix\)/, "Aliases de recurso devem resolver value/max sem substituir o objeto");
assert.match(propertyRuntime, /const lookupPath = normalizePropertyPath\(path\)/, "Caminhos singulares e abreviados devem usar o normalizador canônico");
assert.doesNotMatch(sheet, /data-property-value-path/, "O identificador visual de caminho deve ser removido");
assert.match(propertyWriteService, /resolvedPath\?\.alias && !targetPath/, "Aliases sem caminho físico devem salvar em customData");
assert.match(sheetListeners, /component\.dataPath\s*=\s*path;/, "O componente deve preservar o identificador do alias");
assert.match(sheetListeners, /!resolved\?\.path && !resolved\?\.alias/, "O editor deve aceitar aliases sem caminho físico em Actor.system");
assert.doesNotMatch(css, /nexus-property-value-panel/, "O campo de valor não deve criar um painel separado");
assert.match(template, /nexus-property-value-field[\s\S]*data-property-value/, "O valor deve permanecer no campo integrado do Inspector");
assert.match(propertyPickerView, /nexus-property-option-heading/, "O seletor deve organizar nome e caminho em linhas separadas");
assert.match(sheet, /textRow\)textRow\.hidden=!one/, "Conteúdo deve estar disponível para qualquer card selecionado");
assert.match(sheet, /dataRow\)dataRow\.hidden=!one/, "Propriedade relacionada deve estar disponível para qualquer card selecionado");
assert.match(sheet, /_mountFloatingUI/, "A ficha deve montar os trilhos flutuantes externos do editor");
assert.match(sheet, /NexusPanelWindow/, "Cada ferramenta deve abrir em uma janela ApplicationV2 independente");
assert.match(sheet, /data-nexus-floating-for/, "O portal flutuante deve pertencer à ficha que o criou");
assert.match(template, /data-appearance-panel="settings"/, "O painel de configurações deve estar acessível pela barra lateral interna");
assert.match(template, /data-appearance-panel="behavior"/, "O editor de comportamento deve estar acessível pela barra lateral interna");
assert.match(floatingPanelCss, /\.nexus-interaction-add-flow\s*\{[^}]*cursor:\s*pointer/s, "O botão de adicionar comportamento deve indicar interação sem depender de !important");
assert.match(canvasPlayInteractions, /onPointerMove[\s\S]*card\.style\.setProperty\("cursor", "pointer", "important"\)/, "Cards com gatilhos devem exibir a mãozinha no Modo Padrão");
assert.equal(normalizeNexusPropertyPath("for.value"), "attributes.for.value");
assert.equal(normalizeNexusPropertyPath("attribute.for.value"), "attributes.for.value");
assert.equal(normalizeNexusPropertyPath("resource.pv.value"), "resources.pv.value");
assert.equal(normalizeNexusPropertyPath("skill.athletics.value"), "skills.athletics.value");
assert.equal(normalizeNexusPropertyPath("system.attributes.for.value"), "attributes.for.value");
assert.equal(normalizeNexusPropertyPath("attributes.body.for.value"), "attributes.for.value");
assert.equal(normalizeNexusPropertyPath("skills.for.athletics.value"), "skills.athletics.value");
assert.equal(normalizeNexusPropertyPath("skills.atletismo.value"), "skills.athletics.value");
assert.equal(normalizeNexusPropertyPath("level"), "identity.level");
assert.equal(normalizeNexusPropertyPath("combat.mb"), "progression.mb.value", "O caminho legado combat.mb deve apontar para o MB armazenado");
assert.equal(normalizeNexusPropertyPath("combat.mb.value"), "progression.mb.value", "O caminho legado combat.mb.value deve apontar para o MB armazenado");
assert.equal(normalizeNexusPropertyPath("__proto__.polluted"), "");
assert.match(sheet, /const captureScrollState = owner/, "A ficha deve capturar a rolagem de todos os contêineres encontrados");
assert.match(sheet, /".nexus-native-panel-content"/, "A rolagem do conteúdo nativo dos painéis deve ser preservada");
assert.match(sheet, /".nexus-tool-panel"/, "A rolagem dos painéis de ferramentas deve ser preservada");
assert.match(sheet, /restoreScrollState\(this.element, sheetScrollState\)/, "A rolagem da ficha principal deve ser restaurada após renderização");
assert.match(sheet, /restoreScrollState\(element, state.scroll\)/, "A rolagem das janelas flutuantes deve ser restaurada após renderização");
assert.match(sheetCode, /buildPropertyPickerCatalog/);
assert.match(sheetCode, /renderPropertyPicker/);
assert.match(sheetCode, /activateCanvasInteractions/);
assert.match(sheetListeners, /game\.nexus\?\.library\?\.open/, "A ficha deve abrir a Biblioteca Universal pelo serviço global");
assert.doesNotMatch(sheet, /library-view\.js|mountLibraryView|_mountLibrary/, "A ficha não deve carregar o adaptador legado");
assert.ok(sheet.length < 300000, "A ficha principal deve permanecer como fachada modular, não como arquivo monolítico");
assert.doesNotMatch(sheetCode, /data-property-list-expand|propertyListExpand/, "O controle antigo de expandir/reduzir deve ser removido");
assert.match(canvasInteractions, /export function activateCanvasInteractions/);
assert.match(canvasInteractions, /deactivateInteraction/);
assert.match(sheetCode, /resolveSheetFocusTarget\(\{ selectedIds: this\._selectedIds, focusTargetId: this\._componentEditorTargetId, components \}\)/, "O foco deve ser resolvido pelo controlador compartilhado e validar o alvo atual");
assert.match(canvasInteractions, /insidePropertyPicker/, "Cliques no portal do seletor não podem limpar o alvo de edição");
assert.match(actorPropertyPickerListeners, /data-property-category/);
assert.match(propertyCatalog, /NEXUS_SKILLS/);
assert.match(propertyCatalog, /modifier/);
assert.match(propertyPickerView, /propertyCategory/, "O seletor hierárquico deve marcar as opções de categoria");
assert.doesNotMatch(propertyPickerView, /Valor atual:|nexus-property-option-value/, "O seletor não deve exibir uma prévia de valor");
assert.doesNotMatch(sheetListeners, /getValue: path => resolveNexusBinding\(sheet.actor, path\)\.value/, "O seletor não deve calcular prévias de valores que não são exibidas");
assert.doesNotMatch(propertyCatalog.match(/const DERIVED_SKILL_FIELDS = new Set\(\[[\s\S]*?\]\);/)?.[0] ?? "", /proficientLevel/, "Proficiência numérica não pode ser classificada como campo derivado");
assert.match(propertyPickerView, /createButton\("", "nexus-property-option"/, "As opções não devem duplicar o rótulo no texto do botão");
assert.match(propertyPickerView, /heading\.append\(title\)/, "O nome deve ocupar a primeira linha do item");
assert.match(propertyPickerView, /button\.append\(heading, code\)/, "O caminho deve ficar abaixo do nome");
assert.match(css, /nexus-property-option-name[\s\S]*nexus-property-option-path/, "O seletor deve exibir nome e caminho em duas linhas compactas");
assert.match(propertyPickerView, /category\.append\(heading, arrow\)/, "Categorias devem exibir apenas título e indicador de navegação");
assert.match(actorPropertyPickerListeners, /pointerdown.*data-property-category/s, "Navegar nas categorias deve manter o foco no campo de origem");
assert.match(sheetListeners, /const drawerScroll = \{ top: drawer\?\.scrollTop/, "O estado de rolagem do drawer interno deve ser capturado antes da atualização");
assert.match(sheetListeners, /currentDrawer\.scrollTop = drawerScroll\.top/, "O estado de rolagem do drawer deve ser restaurado após renderizações");
assert.match(themeModule, /--nexus-button-active-bg/);
assert.match(themeModule, /--nexus-canvas-scroll-bg/);
assert.match(sheet, /NEXUS_RULEBOOK_PROPERTY_DEFINITIONS/);
assert.equal(NEXUS_PROPERTY_SCHEMA_VERSION, 4);
const registryFixture = createPropertyRegistry({ core: [{ id: "nexus.core.level", path: "identity.level", label: "Nível", type: "number" }], native: [{ id: "nexus.core.level", key: "identity.level", targetPath: "identity.level", label: "Nível do personagem", type: "number" }], custom: [{ id: "custom-1", key: "custom.stealth", label: "Furtividade extra", type: "number", formula: "des + mb", calculationMode: "formula" }], external: ["details.reputation"] });
assert.equal(registryFixture.getByPath("identity.level")?.label, "Nível do personagem");
assert.equal(registryFixture.getById("custom-1")?.calculationMode, "formula");
assert.equal(registryFixture.resolve("details.reputation")?.origin, "external");
assert.equal(registryFixture.resolve("__proto__.polluted"), null);
const canonicalRegistry = createPropertyRegistry({
  core: NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
  native: [{ key: "combat.defense.value", type: "string", derived: false, label: "Defesa editável" }]
});
assert.equal(canonicalRegistry.resolve("combat.defense.value")?.readOnly, false, "Propriedades mecânicas do Core devem permanecer valores editáveis, sem cálculo obrigatório");
assert.equal(canonicalRegistry.resolve("combat.defense.value")?.type, "number", "Módulos não podem alterar o tipo de uma propriedade do Core");
assert.equal(canonicalRegistry.resolve("attributes.for.value")?.readOnly, false, "Atributos são valores armazenados e editáveis");
assert.ok(NEXUS_RULEBOOK_PROPERTY_PATHS.includes("skills.stealth.name"));
// Canonical property values and derived data.
const rulebookActor = {
  name: "Ayla",
  system: {
    identity: { level: 5 },
    attributes: { for: 2, des: 1, sab: 0, int: 0, car: 0, von: 0 },
    skills: { stealth: { value: 4, proficientLevel: 1 } },
    resources: { pv: { value: 12, max: 15, temporary: 2 }, pm: { value: 4, max: 8, temporary: 0 }, pe: { value: 6, max: 10, temporary: 0, recovery: { value: 12 } } },
    combat: { defense: { value: 10 }, initiative: { value: 1 }, movement: { value: 6, meters: 9 } },
    progression: { mb: { value: 3 } },
    recovery: { spent: 2, count: { value: 5 }, die: { value: "d8" }, available: { value: 3 } },
    encumbrance: { current: { value: 8 }, base: { value: 5 }, bonus: { value: 4 }, capacity: { value: 9 }, overloaded: { value: false } }
  }
};
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "skills.stealth.name").value, "Furtividade");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "skills.stealth.exib").value, "FUR");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "skills.stealth.value").value, 4);
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "skills.stealth.proficient").value, true);
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "skills.stealth.proficientLevel").value, 1);
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "skills.stealth.proficientLevel").readOnly, false, "Proficiência numérica deve ser editável");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "skills.stealth.proficientLevel").sourcePath, "skills.stealth.proficientLevel", "Proficiência deve apontar para o campo persistido");
assert.equal(normalizeInteractionPropertyPath("system.skills.athletics.proficientLevel"), "skills.athletics.proficientLevel");
assert.equal(normalizeInteractionPropertyPath("@skills.athletics.proficientLevel"), "skills.athletics.proficientLevel");
assert.equal(normalizeInteractionPropertyPath("skills..athletics"), "", "Destinos inválidos devem continuar bloqueados");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "attributes.for.value").value, 2);
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "attributes.for.value").sourcePath, "attributes.for", "Atributos escalares devem gravar no caminho físico existente");
const nestedAttributeActor = { system: { attributes: { for: { value: 7 } }, progression: { mb: { value: 1 } } } };
assert.equal(getNexusRulebookPropertyValue(nestedAttributeActor, "attributes.for.value").value, 7, "Atributos legados aninhados devem ler o campo value");
assert.equal(getNexusRulebookPropertyValue(nestedAttributeActor, "attributes.for.value").sourcePath, "attributes.for.value", "Atributos legados aninhados devem gravar no campo value");
assert.equal(getNexusSkillRows(nestedAttributeActor).find(skill => skill.key === "athletics")?.attributeValue, 7, "Perícias devem ler atributos aninhados sem retornar zero");
assert.equal(evaluateNexusSkillFormula(nestedAttributeActor, "athletics", "for + mb"), 8, "Fórmulas de perícia devem usar o atributo aninhado");
const expressionAttributeActor = {
  system: { identity: { level: 4 }, attributes: { for: 2, des: 3 }, progression: { mb: { value: 2 } }, skills: {} },
  flags: { nexus: { propertyExpressions: { attributes: { for: { value: "{{attributes.des.value + mb}}" } } } } }
};
assert.equal(getNexusSkillRows(expressionAttributeActor).find(skill => skill.key === "athletics")?.attributeValue, 5, "Atributos usados por perícias devem reavaliar expressões vinculadas");
assert.equal(getNexusRulebookPropertyValue(expressionAttributeActor, "attributes.for.value").value, 5, "O registro de propriedades deve exibir o atributo dinâmico calculado");
const derivedExpressionActor = {
  system: { identity: { level: 4 }, attributes: { for: 2, des: 3 }, combat: { defenseModifier: 0 } },
  flags: { nexus: { propertyExpressions: { attributes: { des: { value: "{{attributes.for.value + 1}}" } } } } }
};
assert.equal(getNexusRulebookPropertyValue(derivedExpressionActor, "combat.defense.value").value, undefined, "A propriedade não deve calcular Defesa automaticamente a partir de atributos");


for (const attribute of NEXUS_ATTRIBUTES) {
  const scalar = { system: { attributes: { [attribute.key]: 3 } } };
  assert.equal(getNexusRulebookPropertyValue(scalar, `attributes.${attribute.key}.value`).value, 3, `Atributo ${attribute.key} deve ser lido como número`);
}
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "attributes.for.exib").value, "FOR");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "resources.pv.name").value, "Pontos de Vida");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "progression.mb.value").value, 3, "O MB deve ser lido do valor atualmente armazenado");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "progression.mb.value").readOnly, false, "O MB deve ser um valor editável, sem cálculo obrigatório");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "progression.mb.value").formulaEditable, undefined, "A propriedade não deve receber fórmula predefinida");
assert.equal(getNexusBaseModifier(rulebookActor), 3, "O cálculo-base de MB continua disponível para as regras de perícias sem preencher o editor");
assert.equal(getNexusDefaultPropertyFormula("progression.mb.value"), "", "O sistema não deve preencher fórmulas globais no editor de propriedades");
assert.equal(getNexusRulebookPropertyValue({ system: { identity: { level: 5 }, progression: { mb: { value: 1 } } } }, "progression.mb.value").value, 1, "Um valor manual de MB não deve ser substituído pelo nível");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "recovery.die.value").value, "d8", "O dado de recuperação deve ser lido do valor armazenado");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "resources.pe.recovery.value").value, 12, "A recuperação de PE deve ser lida do valor armazenado");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "combat.defense.value").value, 10, "A Defesa deve preservar o valor armazenado");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "combat.initiative.value").value, 1, "A Iniciativa deve preservar o valor armazenado");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "combat.movement.meters").value, 9, "Metros deve ser lido do valor armazenado");
const legacyStoredPropertyActor = {
  system: {
    combat: { defense: 15, initiative: 3, mb: 2, ddr: 4, desl: 5 },
    recovery: { count: 4, die: "d6", available: 3 },
    resources: { pe: { recovery: 8 } },
    encumbrance: { base: 5, bonus: 2, capacity: 7, current: 8, overloaded: true }
  }
};
assert.equal(getNexusRulebookPropertyValue(legacyStoredPropertyActor, "progression.mb.value").value, 2);
assert.equal(getNexusRulebookPropertyValue(legacyStoredPropertyActor, "progression.mb.value").sourcePath, "combat.mb");
assert.equal(getNexusRulebookPropertyValue(legacyStoredPropertyActor, "combat.defense.value").value, 15);
assert.equal(getNexusRulebookPropertyValue(legacyStoredPropertyActor, "combat.initiative.value").value, 3);
assert.equal(getNexusRulebookPropertyValue(legacyStoredPropertyActor, "combat.movement.value").value, 5);
assert.equal(getNexusRulebookPropertyValue(legacyStoredPropertyActor, "recovery.count.value").value, 4);
assert.equal(getNexusRulebookPropertyValue(legacyStoredPropertyActor, "recovery.die.value").value, "d6");
assert.equal(getNexusRulebookPropertyValue(legacyStoredPropertyActor, "recovery.available.value").value, 3);
assert.equal(getNexusRulebookPropertyValue(legacyStoredPropertyActor, "resources.pe.recovery.value").value, 8);
assert.equal(getNexusRulebookPropertyValue(legacyStoredPropertyActor, "encumbrance.capacity.value").value, 7);
const nestedMovementActor = { system: { combat: { movement: { value: 7 } } } };
assert.equal(getNexusRulebookPropertyValue(nestedMovementActor, "combat.movement.value").value, 7);
assert.equal(getNexusRulebookPropertyValue(nestedMovementActor, "combat.movement.value").sourcePath, "combat.movement.value", "A edição deve preservar o formato aninhado do deslocamento");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "recovery.count.value").value, 5, "A quantidade de dados de recuperação deve ser lida do valor armazenado");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "recovery.available.value").value, 3, "Dados disponíveis devem ser lidos do valor armazenado");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "encumbrance.base.value").value, 5, "A carga base deve ser lida do valor armazenado");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "encumbrance.bonus.value").value, 4, "O bônus de carga deve ser lido do valor armazenado");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "encumbrance.capacity.value").value, 9, "A capacidade deve ser lida do valor armazenado");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "encumbrance.overloaded.value").value, false, "O estado de carga excedida deve ser lido do valor armazenado");
const customMbActor = {
  system: { identity: { level: 4 }, attributes: { for: 2 }, skills: { athletics: { proficientLevel: 1, formula: "{{attributes.for.value + (mb * proficientLevel)}}" } } },
  flags: { nexus: { propertyExpressions: { progression: { mb: { value: "{{attributes.for.value + 1}}" } } } } }
};
assert.equal(getNexusBaseModifier(customMbActor), 3, "O MB deve respeitar sua fórmula personalizada");
const customMbAttributeActor = {
  system: { identity: { level: 4 }, attributes: { for: 2, des: 1 } },
  flags: { nexus: { propertyExpressions: {
    progression: { mb: { value: "{{attributes.for.value + 1}}" } },
    attributes: { des: { value: "{{mb + 1}}" } }
  } } }
};
assert.equal(getNexusAttributeValue(customMbAttributeActor, "des"), 4, "Fórmulas de atributos devem usar o MB personalizado atual");
const cyclicFormulaActor = {
  system: { identity: { level: 4 }, attributes: { for: 2, des: 1 } },
  flags: { nexus: { propertyExpressions: {
    progression: { mb: { value: "{{attributes.des.value + 1}}" } },
    attributes: { des: { value: "{{mb + 1}}" } }
  } } }
};
assert.ok(Number.isFinite(getNexusBaseModifier(cyclicFormulaActor)), "Ciclos entre propriedades devem terminar com fallback seguro");
assert.equal(getNexusSkillRows(customMbActor).find(skill => skill.key === "athletics")?.value, 5, "Uma fórmula explicitamente configurada deve usar os valores atuais");
customMbActor.system.attributes.for = 4;
assert.equal(getNexusSkillRows(customMbActor).find(skill => skill.key === "athletics")?.value, 9, "Fórmulas explícitas devem reavaliar dependências atuais sem salvar snapshots");
const skillWithoutFormula = { system: { identity: { level: 10 }, attributes: { for: 5 }, skills: { athletics: { proficientLevel: 3 } } } };
assert.equal(getNexusSkillRows(skillWithoutFormula).find(skill => skill.key === "athletics")?.value, 0, "Perícias sem valor ou fórmula explícitos não devem receber cálculo predefinido");
assert.equal(getNexusBaseModifier(skillWithoutFormula), 0, "MB ausente deve permanecer sem cálculo predefinido");
assert.equal(getNexusRulebookPropertyValue(customMbActor, "resources.pe.recovery.value").value, undefined, "A propriedade de recuperação de PE não deve ser calculada pelo MB");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "combat.defense.value").value, 10);
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "combat.initiative.value").value, 1);
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "combat.movement.value").value, 6);
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "combat.movement.meters").value, 9);
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "recovery.count.value").value, 5);
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "recovery.die.value").value, "d8");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "recovery.available.value").value, 3);
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "resources.pe.recovery.value").value, 12);
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "encumbrance.capacity.value").value, 9);
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "encumbrance.current.value").value, 8);
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "encumbrance.overloaded.value").value, false);
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "identity.name").value, "Ayla");
assert.equal(getNexusRulebookPropertyValue(rulebookActor, "unregistered.path").matched, false);

assert.ok(NEXUS_RULEBOOK_PROPERTY_PATHS.includes("skills.stealth.exib"));
assert.ok(NEXUS_RULEBOOK_PROPERTY_PATHS.includes("skills.stealth.value"));
assert.ok(NEXUS_RULEBOOK_PROPERTY_DEFINITIONS.some(definition => definition.path === "combat.defense.value" && !definition.derived));
assert.match(sheet, /normalizeNexusProficientLevel/);
assert.match(sheet, /synchronizedSettings/);
assert.match(sheet, /this\._updateLayoutSetting\(\{/);
assert.match(libraryApplication, /createLibraryThemeApplicationAdapter/);
assert.match(template, /type="number"[^>]*data-skill-proficient-level/);
assert.doesNotMatch(template, /type="checkbox"[^>]*data-skill-proficient-level/);
assert.doesNotMatch(template, /skill\.opposed/);
assert.doesNotMatch(css, /is-opposed/);

assert.equal(NEXUS_ATTRIBUTES.length, 6, "O sistema deve ter seis atributos-base");
assert.deepEqual(
  NEXUS_ATTRIBUTES.map(attribute => attribute.nucleus),
  ["body", "body", "mind", "mind", "soul", "soul"],
  "Os seis atributos devem permanecer agrupados em Corpo, Mente e Alma"
);
const groupedProperties = buildPropertyPickerCatalog({
  paths: [
    "attributes.for", "attributes.des", "attributes.car",
    "skills.athletics.name", "skills.athletics.exib", "skills.athletics.value",
    "skills.athletics.proficientLevel", "skills.athletics.proficient", "skills.athletics.opposed"
  ]
});
const attributeRoot = findPropertyPickerNode(groupedProperties, "attributes");
assert.deepEqual([...attributeRoot.children.keys()].sort(), ["body", "mind", "soul"], "Atributos devem exibir somente os três núcleos no primeiro nível");
const soulGroup = findPropertyPickerNode(groupedProperties, "attributes.soul");
assert.equal(soulGroup.entry, null, "Alma deve ser um grupo, não um atributo numérico independente");
assert.ok(soulGroup.children.has("car") && soulGroup.children.has("von"), "Carisma e Vontade devem ficar dentro de Alma");
assert.ok(!groupedProperties.entries.some(entry => entry.path === "attributes.soul"), "O antigo caminho agregado de Alma não deve ser sugerido");
const athleticsGroup = findPropertyPickerNode(groupedProperties, "skills.for.athletics");
assert.ok(["name", "exib", "value", "proficientLevel", "description"].every(field => athleticsGroup.children.has(field)), "Perícias devem expor proficiência como propriedade numérica editável");
assert.ok(!athleticsGroup.children.has("opposed") && !athleticsGroup.children.has("proficient"), "Estados booleanos e opposed não devem aparecer no seletor editável");
assert.ok(!groupedProperties.entries.some(entry => entry.path === "skills.athletics.opposed"), "O estado opposed não deve ser oferecido como propriedade");
assert.match(css, /\.nexus-panel-window \.window-header/);
assert.match(css, /\.nexus-sheet \.nexus-canvas-scroll/);
assert.match(panelWindow, /export class NexusPanelWindow/);
assert.match(panelWindow, /animate: options\.animate \?\? false/, "Janelas devem fechar sem a animação longa padrão");
assert.match(themeModule, /export const applyThemeTokens/);
assert.match(actorSheetRendering, /export function renderActorSheetRichMedia/);
assert.match(actorSheetRendering, /export function renderActorSheetAdaptiveContent/);
assert.match(actorSheetRendering, /IntersectionObserver/, "Áudio e vídeo devem usar carregamento sob demanda");
assert.match(actorSheetRendering, /nexusLazyMediaSrc/, "A fonte de mídia deve ser adiada até a aproximação da viewport");
assert.match(actorSheetRendering, /const assetTextNodes = \[\.\.\.root\.querySelectorAll\("\.nexus-asset-text"\)\]/, "Os nós de texto rico devem ser coletados uma vez por renderização");
assert.match(actorSheetRendering, /const expressionTextNodes = \[\.\.\.root\.querySelectorAll\("\[data-nexus-expression-text\]:not\(\.nexus-asset-text\)"\)\]/, "Os wrappers de expressão devem ser reutilizados entre atualizações");
const richRefreshStart = actorSheetRendering.indexOf("sheet._refreshRichExpressions = componentIds => {");
const richRefreshEnd = actorSheetRendering.indexOf("\n    };", richRefreshStart);
assert.ok(richRefreshStart >= 0 && richRefreshEnd > richRefreshStart, "O atualizador de expressões deve existir");
assert.doesNotMatch(actorSheetRendering.slice(richRefreshStart, richRefreshEnd), /querySelectorAll/, "Atualizações reativas não devem pesquisar novamente todo o DOM");
assert.match(canvasViewportSource, /const scheduleFitCanvas = \(\) => \{/);
assert.match(canvasViewportSource, /if \(pendingFrame\) return/);
assert.match(canvasViewportSource, /if \(scale === lastScale\) return/);
assert.match(css, /@media \(prefers-reduced-motion: reduce\)/, "A interface deve respeitar movimento reduzido");
assert.match(sheet, /renderActorSheetRichMedia\(this, root/);
const propertyTree = buildPropertyPickerCatalog({
  paths: ["attributes.for", "attributes.for.value", "attributes.for.name", "attributes.body", "attributes.for.checkbonus", "skills.athletics.value", "skills.atletismo.value", "skills.athletics.proficientLevel", "skills.atletismo.proficientLevel", "identity.name", "identity.level"]
});
assert.equal(propertyTree.root.children.get("attributes").label, "Atributos");
assert.equal(propertyTree.root.children.get("skills").label, "Perícias");
assert.equal(propertyTree.root.children.get("skills").children.get("for").children.get("athletics").label, "Atletismo");
assert.equal(propertyTree.entries.filter(entry => entry.path === "skills.athletics.value").length, 1, "Chaves legadas de perícia devem ser canonicalizadas sem duplicação");
assert.equal(propertyTree.entries.some(entry => entry.path === "skills.athletics.name"), true, "Metadados de perícia devem ser propriedades selecionáveis");
assert.equal(propertyTree.entries.some(entry => entry.path === "skills.athletics.proficientLevel"), true, "Proficiência numérica deve ser uma propriedade selecionável");
assert.equal(propertyTree.entries.some(entry => entry.path === "skills.athletics.proficient"), false, "O estado booleano derivado não deve ser editável");
assert.equal(propertyTree.entries.some(entry => entry.path === "attributes.body.checkbonus"), false, "Configuração de núcleos legados não deve aparecer como propriedade");
assert.equal(propertyTree.entries.find(entry => entry.path === "attributes.for.value").label, "Valor");
assert.equal(propertyTree.entries.find(entry => entry.path === "attributes.for.name").label, "Nome");
assert.equal(propertyTree.entries.some(entry => entry.path === "identity.name"), false, "O nome do Actor não deve duplicar identity.name");
const canonicalIdentityAndLoad = buildPropertyPickerCatalog({ paths: ["identity.token.img", "identity.token.border", "token.img", "token.border", "encumbrance.current", "encumbrance.base.value", "encumbrance.bonus.value", "encumbrance.capacity.value", "encumbrance.current.value", "encumbrance.overloaded.value"] });
assert.equal(canonicalIdentityAndLoad.entries.some(entry => ["token.img", "token.border", "encumbrance.current"].includes(entry.path)), false, "Aliases de token e carga legada não devem aparecer duplicados");
assert.equal(canonicalIdentityAndLoad.entries.some(entry => entry.path === "identity.token.img"), true, "A imagem do token deve permanecer dentro de Identidade");
const loadGroup = findPropertyPickerNode(canonicalIdentityAndLoad, "encumbrance");
assert.deepEqual([...loadGroup.children.keys()].sort(), ["base", "bonus", "capacity", "current", "overloaded"], "Carga deve exibir propriedades diretamente em um único grupo");
assert.ok([...loadGroup.children.values()].every(node => node.entry && node.children.size === 0), "Carga não deve criar subgrupos de propriedade única");
assert.equal(findPropertyPickerNode(propertyTree, "progression").children.get("level").entry.path, "identity.level", "Nível deve ficar em Progressão sem mudar o caminho salvo");
assert.equal(manifest.compatibility.verified, "14.360", "A versão verificada deve corresponder ao build 360 do Foundry V14");
assert.match(manifest.manifest, /raw\.githubusercontent\.com\/yottastrofficial-boop\/Nexus\/main\/manifest\.json$/,
  "O manifesto embutido deve apontar para o canal estável de atualizações");
assert.equal(stableManifest.id, manifest.id, "O manifesto estável deve identificar o mesmo sistema");
assert.match(stableManifest.version, /^\d+\.\d+\.\d+\.\d+$/, "O manifesto estável deve manter uma versão válida");
assert.match(stableManifest.manifest, /raw\.githubusercontent\.com\/yottastrofficial-boop\/Nexus\/main\/manifest\.json$/);
assert.ok(stableManifest.download.endsWith(`/releases/download/v${stableManifest.version}/nexus.zip`),
  "O manifesto estável só pode apontar para o pacote da própria versão");
const releasePublishIndex = releaseWorkflow.indexOf("Publish GitHub Release");
const releaseAssetCheckIndex = releaseWorkflow.indexOf("Verify published package asset");
const stableManifestPublishIndex = releaseWorkflow.indexOf("Publish stable Foundry manifest after the package is available");
assert.ok(releasePublishIndex >= 0 && releaseAssetCheckIndex > releasePublishIndex && stableManifestPublishIndex > releaseAssetCheckIndex,
  "O manifesto estável só pode ser atualizado depois da publicação e verificação do ZIP");
assert.match(releaseWorkflow, /STATE.*uploaded/);

const entrypoint = await read("scripts/nexus-v1.0.0.js");
const actorLifecycle = await read("scripts/core/actor-document-lifecycle.js");
const libraryCatalog = await read("assets/library/catalog.js");
assert.match(entrypoint, /installNexusActorDocumentLifecycle\(/, "Bootstrap deve instalar o lifecycle de documentos Actor");
assert.match(actorLifecycle, /register\("preCreateActor"/, "Criação de Actor NEXUS precisa configurar o token de protótipo");
assert.match(actorLifecycle, /prototypeToken\.actorLink = true/, "Tokens de protótipo NEXUS devem ser vinculados por padrão");
assert.match(actorLifecycle, /texture: \{ src: actor\.img \|\| defaultTokenImage \}/, "O token de protótipo precisa de uma imagem utilizável");
assert.match(actorLifecycle, /register\("preCreateToken"/, "Criação de Token NEXUS precisa preservar o vínculo com o Actor");
assert.match(actorLifecycle, /token\.updateSource\(changes\)/, "A criação do Token deve aplicar os dados corrigidos");
assert.equal(libraryCatalog.match(/type: "sheet-resource"/g)?.length, 1, "A biblioteca deve conter apenas a barra de vida");
assert.match(libraryCatalog, /label: "Barra de recurso"/, "A biblioteca deve manter a barra de recurso sem rótulo visual");
assert.match(libraryCatalog, /currentPath: ""/, "A barra neutra não deve vincular automaticamente o recurso PV");
assert.match(libraryCatalog, /maxPath: ""/, "A barra neutra não deve vincular automaticamente o máximo de PV");
assert.match(libraryCatalog, /themes: \[\]/, "A limpeza deve remover os temas de demonstração da biblioteca");
assert.match(libraryApplication, /refreshFolders/, "A árvore de pastas deve ser gerenciada pela aplicação universal");
assert.match(libraryApplication, /createLibraryFolder/, "A Biblioteca Universal deve criar pastas pelo serviço compartilhado");
assert.doesNotMatch(sheetCode, /\["standard", "Padrão do sistema · provisório"/, "Pastas antigas não devem permanecer hard-coded");


for (const file of [...(manifest.esmodules ?? []), ...(manifest.styles ?? []), ...(manifest.languages ?? []).map(item => item.path)]) {
  await exists(file);
}

const collectJavaScript = async directory => {
  const entries = await readdir(path.join(root, directory), { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relative = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectJavaScript(relative));
    else if (entry.isFile() && entry.name.endsWith(".js")) files.push(relative);
  }
  return files;
};
for (const file of [...await collectJavaScript("scripts"), ...await collectJavaScript("assets")]) {
  const source = await read(file);
  for (const match of source.matchAll(/(?:from\s*|import\s*)["']([^"']+)["']/g)) {
    const specifier = match[1];
    if (specifier.startsWith(".")) await exists(path.relative(root, path.resolve(root, path.dirname(file), specifier)));
  }
}

const actorSheetStart = sheet.indexOf("class NexusActorSheet");
const prepareStart = sheet.indexOf("async _prepareContext(options = {})", actorSheetStart);
const migrationStart = sheet.indexOf("async _migrateLegacyActorData()", prepareStart);
assert.ok(actorSheetStart >= 0 && prepareStart > actorSheetStart && migrationStart > prepareStart, "Ciclo de preparação/migração da ficha não localizado");
const prepareContext = sheet.slice(prepareStart, migrationStart);
assert.doesNotMatch(prepareContext, /\.setFlag\(|\.update\(/, "_prepareContext não deve gravar dados persistentes");
assert.match(sheetCode, /const migrated = await this\._migrateLegacyActorData\(\)/, "Migração controlada não está ligada ao ciclo de renderização");
assert.match(sheetCode, /if \(migrated\) \{[\s\S]*?this\._scheduleNexusRefresh\(\)/, "A ficha deve agendar uma única atualização após migrar dados legados");
assert.match(sheet, /_nexusRulesDataPromise/, "A inicialização de atributos e perícias deve compartilhar operações simultâneas");
assert.match(sheet, /this\.actor\.update\(updates, \{ render: false \}\)/, "A inicialização não deve provocar uma renderização automática redundante");
assert.match(sheet, /_scheduleNexusRefresh\(\)[\s\S]*?if \(this\._nexusRefreshScheduled\) return/, "As atualizações posteriores à migração devem ser coalescidas");
assert.match(sheet, /if \(this\.rendered\) void this\.render\(\{ force: true \}\)/, "O refresh agendado deve respeitar o estado de renderização da ApplicationV2");
assert.match(sheet, /_nexusRefreshGeneration = \(this\._nexusRefreshGeneration \?\? 0\) \+ 1/, "O fechamento deve invalidar refreshes pendentes");
assert.match(sheet, /this\._nexusFloatingCleanup\?\.\(\{ preserveWindows: false \}\)/, "O fechamento deve desmontar o portal de ferramentas flutuantes");
assert.match(sheet, /document\.removeEventListener\("pointerdown", onDocumentPointerDown, true\)/, "Os listeners globais do portal devem ser removidos no cleanup");
assert.match(sheet, /document\.removeEventListener\("focusin", onDocumentFocusIn, true\)/, "O listener de foco do portal deve ser removido no cleanup");
assert.match(sheet, /resizeObserver\?\.disconnect\(\)/, "O observador de tamanho deve ser desconectado no cleanup");
assert.match(sheet, /floatingTabs\?\.addEventListener\("click"/, "A navegação flutuante de layouts deve pertencer ao portal da ficha");
assert.match(migrationManager, /actor\.update\(updates, \{ render: false \}\)/, "A migração deve evitar renderização automática durante a gravação");
assert.match(migrationManager, /pendingActorMigrations = new WeakMap\(\)/, "Migrações concorrentes do mesmo Actor devem compartilhar uma única operação");


// Exercise the legacy migration manager with a minimal Actor-like document.
const fakeActor = {
  flags: { nexus: {
    activeLayout: "layout-inexistente",
    aliases: [{ id: "alias-1", key: "old.key", targetPath: null }],
    customData: { old: { key: 17 } }
  }},
  writes: 0,
  getFlag(scope, key) { return this.flags[scope]?.[key]; },
  async setFlag(scope, key, value) {
    this.flags[scope] ??= {};
    this.flags[scope][key] = structuredClone(value);
    this.writes++;
  }
};
const getSafePath = (object, keyPath) => String(keyPath).split(".").reduce((value, key) => value?.[key], object);
const setSafePath = (object, keyPath, value) => {
  const parts = String(keyPath).split(".");
  const leaf = parts.pop();
  let target = object;
  for (const part of parts) target = target[part] ??= {};
  target[leaf] = value;
};
const normalizedAliases = [{ id: "alias-1", key: "new.key", legacyKeys: ["old.key"], targetPath: null }];
const migrationDependencies = {
  actor: fakeActor,
  readLayouts: async () => ({ principal: {} }),
  getAliasDefinitions: () => normalizedAliases,
  getCustomAliasData: actor => actor.getFlag("nexus", "customData") ?? {},
  normalizeAliasDefinition: raw => ({ ...raw, key: "new.key", legacyKeys: [...(raw.legacyKeys ?? []), raw.key] }),
  invalidateAliasDefinitionCache: () => {},
  clone: value => structuredClone(value)
};
const firstMigration = await migrateLegacyActorData(migrationDependencies);
assert.equal(firstMigration.changed, true, "Primeira migração deve sinalizar alteração");
assert.equal(fakeActor.getFlag("nexus", "activeLayout"), "principal");
assert.equal(getSafePath(fakeActor.getFlag("nexus", "customData"), "new.key"), 17);
assert.equal(getSafePath(fakeActor.getFlag("nexus", "customData"), "old.key"), undefined);
assert.equal(fakeActor.getFlag("nexus", "aliases")[0].key, "new.key");
assert.deepEqual(fakeActor.getFlag("nexus", "aliases")[0].legacyKeys, ["old.key"], "O caminho antigo deve continuar resolvível por layouts salvos");
assert.equal(firstMigration.aliasDataConflicts, 0);
assert.equal(firstMigration.propertySchemaVersion, NEXUS_PROPERTY_SCHEMA_VERSION);
assert.equal(firstMigration.schemaVersionMigrated, true);
assert.equal(fakeActor.getFlag("nexus", "propertySchemaVersion"), NEXUS_PROPERTY_SCHEMA_VERSION, "A versão do esquema deve ser registrada após a migração");
const migrationWriteCount = fakeActor.writes;
const secondMigration = await migrateLegacyActorData(migrationDependencies);
assert.equal(secondMigration.changed, false, "Migração repetida não deve sinalizar alteração");
assert.equal(secondMigration.schemaVersionMigrated, false, "A versão do esquema não deve ser gravada novamente");

assert.equal(fakeActor.writes, migrationWriteCount, "Migração repetida não deve gravar novamente");

// Concurrent sheets for one Actor must share the same in-flight migration.
{
  let releaseMigration;
  let signalLayoutRead;
  const migrationGate = new Promise(resolve => { releaseMigration = resolve; });
  const layoutReadStarted = new Promise(resolve => { signalLayoutRead = resolve; });
  let layoutReads = 0;
  const concurrentActor = {
    flags: { nexus: { activeLayout: "principal", aliases: [], propertySchemaVersion: NEXUS_PROPERTY_SCHEMA_VERSION } },
    getFlag(scope, key) { return this.flags[scope]?.[key]; },
    async setFlag(scope, key, value) { this.flags[scope] ??= {}; this.flags[scope][key] = structuredClone(value); }
  };
  const concurrentDependencies = {
    actor: concurrentActor,
    readLayouts: async () => { layoutReads++; signalLayoutRead(); await migrationGate; return { principal: {} }; },
    getAliasDefinitions: () => [],
    getCustomAliasData: () => ({}),
    normalizeAliasDefinition: value => value,
    invalidateAliasDefinitionCache: () => {},
    clone: value => structuredClone(value)
  };
  const first = migrateLegacyActorData(concurrentDependencies);
  const second = migrateLegacyActorData(concurrentDependencies);
  // Migration now enters the shared Actor write queue before beginning its reads.
  await layoutReadStarted;
  assert.equal(layoutReads, 1, "Duas fichas do mesmo Actor não devem iniciar migrações simultâneas");
  releaseMigration();
  const [firstResult, secondResult] = await Promise.all([first, second]);
  assert.strictEqual(firstResult, secondResult, "As fichas devem compartilhar o resultado da mesma migração");
  assert.equal(layoutReads, 1, "A migração compartilhada deve ler os layouts uma única vez");
}


// Property migration normalizes legacy proficiency fields but preserves manually stored mechanical values.
const legacyPropertyActor = {
  system: {
    identity: { level: 4 },
    attributes: { des: 1 },
    skills: {
      athletics: { proficientLevel: 1 },
      furtividade: { opposed: true }
    },
    combat: { defense: 15, initiative: 3, movement: 6, mb: 2, ddr: 4, desl: 5 },
    progression: { mb: { value: 2 } },
    recovery: { spent: 1, count: 4, die: "d6", available: 3 },
    encumbrance: { current: 8, base: 5, bonus: 2, capacity: 7, overloaded: true },
    resources: { pv: { value: 12, max: 12 }, pe: { value: 5, max: 10, recovery: 8 } }
  },
  flags: { nexus: { activeLayout: "principal", aliases: [], customData: {}, nativeProperties: [{ id: "core.resource.pv", label: "PV antigo" }] } },
  updateCount: 0,
  getFlag(scope, key) { return this.flags[scope]?.[key]; },
  async setFlag(scope, key, value) {
    this.flags[scope] ??= {};
    this.flags[scope][key] = structuredClone(value);
  },
  async update(changes) {
    for (const [path, value] of Object.entries(changes)) {
      const parts = path.split(".");
      const leaf = parts.pop();
      let target = this;
      for (const part of parts) target = target[part] ??= {};
      target[leaf] = structuredClone(value);
    }
    this.updateCount++;
  }
};

const conflictingAliasActor = {
  flags: { nexus: { activeLayout: "principal", aliases: [{ id: "alias-conflict", key: "old.key", label: "Conflito" }], customData: { old: { key: 17 }, new: { key: 99 } } } },
  writes: 0,
  getFlag(scope, key) { return this.flags[scope]?.[key]; },
  async setFlag(scope, key, value) { this.flags[scope] ??= {}; this.flags[scope][key] = structuredClone(value); this.writes++; }
};
const conflictMigrationDependencies = {
  actor: conflictingAliasActor,
  readLayouts: async () => ({ principal: {} }),
  getAliasDefinitions: () => [{ id: "alias-conflict", key: "new.key", legacyKeys: ["old.key"], targetPath: "" }],
  getCustomAliasData: actor => actor.getFlag("nexus", "customData") ?? {},
  normalizeAliasDefinition: raw => ({ ...raw, key: "new.key", legacyKeys: [...(raw.legacyKeys ?? []), raw.key] }),
  invalidateAliasDefinitionCache: () => {},
  clone: value => structuredClone(value)
};
const conflictMigration = await migrateLegacyActorData(conflictMigrationDependencies);
assert.equal(conflictMigration.aliasDataConflicts, 1, "A colisão de dados precisa ser informada");
assert.deepEqual(conflictingAliasActor.getFlag("nexus", "customData"), { old: { key: 17 }, new: { key: 99 } }, "A migração não deve sobrescrever nenhum dos dois payloads");
assert.deepEqual(conflictingAliasActor.getFlag("nexus", "aliases")[0].legacyKeys, ["old.key"]);
const conflictWrites = conflictingAliasActor.writes;
const repeatedConflictMigration = await migrateLegacyActorData(conflictMigrationDependencies);
assert.equal(repeatedConflictMigration.changed, false, "Uma colisão já identificada não deve provocar migração repetida");
assert.equal(repeatedConflictMigration.aliasDataConflicts, 0);
assert.equal(conflictingAliasActor.writes, conflictWrites, "A migração de conflito deve permanecer idempotente");

const propertyMigrationDependencies = {
  actor: legacyPropertyActor,
  readLayouts: async () => ({ principal: {} }),
  getAliasDefinitions: () => [],
  getCustomAliasData: actor => actor.getFlag("nexus", "customData") ?? {},
  normalizeAliasDefinition: raw => raw,
  invalidateAliasDefinitionCache: () => {},
  clone: value => structuredClone(value)
};
const propertyMigration = await migrateLegacyActorData(propertyMigrationDependencies);
assert.equal(propertyMigration.propertiesMigrated, true);
assert.equal(legacyPropertyActor.getFlag("nexus", "propertySchemaVersion"), NEXUS_PROPERTY_SCHEMA_VERSION, "Actors legados devem receber a versão do esquema após a normalização");
assert.equal(legacyPropertyActor.system.skills.athletics.proficientLevel, 1);
assert.equal(legacyPropertyActor.system.skills.athletics.proficient, undefined);
assert.equal(legacyPropertyActor.system.skills.stealth.proficientLevel, -1, "A antiga marcação opposed deve migrar para nível negativo");
assert.equal(legacyPropertyActor.system.skills.stealth.proficient, undefined);
assert.equal(legacyPropertyActor.system.skills.furtividade, undefined);
assert.equal(legacyPropertyActor.system.combat.defenseModifier, undefined, "A migração não deve inventar modificadores mecânicos");
assert.equal(legacyPropertyActor.system.combat.defense, 15, "A migração deve preservar a Defesa manual");
assert.equal(legacyPropertyActor.system.combat.mb, 2, "A migração deve preservar MB manual legado");
assert.equal(legacyPropertyActor.system.combat.ddr, 4, "A migração deve preservar DdR manual legado");
assert.equal(legacyPropertyActor.system.combat.desl, 5, "A migração deve preservar DESL legado");
assert.equal(legacyPropertyActor.system.combat.initiative, 3, "A migração deve preservar Iniciativa manual");
assert.equal(legacyPropertyActor.system.combat.movement, 6);
assert.equal(legacyPropertyActor.system.progression.mb.value, 2, "O MB salvo deve ser preservado");
assert.equal(legacyPropertyActor.system.resources.pv.temporary, 0);
assert.equal(legacyPropertyActor.system.resources.pe.recovery, 8, "A migração deve preservar recuperação de PE manual");
assert.deepEqual(legacyPropertyActor.system.conditions, []);
assert.deepEqual(legacyPropertyActor.system.recovery, { spent: 1, count: 4, die: "d6", available: 3 }, "A migração deve preservar todos os valores de recuperação");
assert.deepEqual(legacyPropertyActor.system.encumbrance, { current: 8, base: 5, bonus: 2, capacity: 7, overloaded: true }, "A migração deve preservar os valores de carga");
assert.equal(legacyPropertyActor.flags.nexus.nativeProperties[0].label, "PV antigo", "Definições nativas existentes não devem ser apagadas");
const propertyMigrationWrites = legacyPropertyActor.updateCount;
const repeatedPropertyMigration = await migrateLegacyActorData(propertyMigrationDependencies);
assert.equal(repeatedPropertyMigration.propertiesMigrated, false);
assert.equal(legacyPropertyActor.updateCount, propertyMigrationWrites, "Migração de propriedades não deve regravar dados canônicos");


// Three-way persistence merge: preserve edits to separate components and
// layout properties made after the original read snapshot.
const baseLayouts = {
  principal: {
    id: "principal", width: 800,
    components: [
      { id: "component-a", x: 0, y: 0, text: "A" },
      { id: "component-b", x: 10, y: 10, text: "B" }
    ],
    groups: [], links: []
  }
};
const desiredLayouts = structuredClone(baseLayouts);
desiredLayouts.principal.components[0].x = 30;
const latestLayouts = structuredClone(baseLayouts);
latestLayouts.principal.components[1].y = 50;
latestLayouts.principal.width = 920;
const mergedLayouts = mergeLayoutSnapshots(baseLayouts, desiredLayouts, latestLayouts);
assert.equal(mergedLayouts.principal.components.find(item => item.id === "component-a").x, 30);
assert.equal(mergedLayouts.principal.components.find(item => item.id === "component-b").y, 50);
assert.equal(mergedLayouts.principal.width, 920);

// Explicit collection reordering must survive the three-way persistence merge,
// while unrelated edits and concurrently added records remain intact.
{
  const base = {
    principal: {
      id: "principal",
      components: [{ id: "a" }, { id: "b" }, { id: "c" }],
      groups: [{ id: "g1", name: "Um" }, { id: "g2", name: "Dois" }, { id: "g3", name: "Três" }]
    }
  };
  const desired = structuredClone(base);
  desired.principal.components = [desired.principal.components[1], desired.principal.components[0], desired.principal.components[2]];
  desired.principal.groups = [desired.principal.groups[1], desired.principal.groups[0], desired.principal.groups[2]];
  const latest = structuredClone(base);
  latest.principal.components[1].label = "B atualizado";
  latest.principal.groups[2].name = "Três atualizado";
  latest.principal.groups.push({ id: "g4", name: "Quatro" });
  const merged = mergeLayoutSnapshots(base, desired, latest);
  assert.deepEqual(merged.principal.components.map(item => item.id), ["b", "a", "c"],
    "Uma reordenação explícita de componentes deve sobreviver à mesclagem");
  assert.equal(merged.principal.components.find(item => item.id === "b").label, "B atualizado",
    "A reordenação não deve descartar edições concorrentes nos componentes");
  assert.deepEqual(merged.principal.groups.map(item => item.id), ["g2", "g1", "g3", "g4"],
    "A ordem desejada dos grupos deve ser preservada e grupos concorrentes novos devem continuar presentes");
  assert.equal(merged.principal.groups.find(item => item.id === "g3").name, "Três atualizado",
    "A reordenação não deve descartar edições concorrentes nos grupos");
  const noReorder = mergeLayoutSnapshots(base, base, latest);
  assert.deepEqual(noReorder.principal.groups.map(item => item.id), ["g1", "g2", "g3", "g4"],
    "Sem reordenação solicitada, a ordem mais recente deve prevalecer");
}

// Layer selection expands only to the nearest owning group's subtree.
{
  const groups = [
    { id: "root", componentIds: ["root-member"] },
    { id: "child", parentGroupId: "root", componentIds: ["child-member"] },
    { id: "grandchild", parentGroupId: "child", componentIds: ["deep-member"] },
    { id: "sibling", parentGroupId: "root", componentIds: ["sibling-member"] }
  ];
  const hierarchy = buildGroupHierarchy(groups, [
    { id: "root-member" }, { id: "child-member" }, { id: "deep-member" }, { id: "sibling-member" }, { id: "loose" }
  ]);
  assert.deepEqual([...expandComponentSelectionToGroupSubtrees(["child-member"], hierarchy)].sort(),
    ["child-member", "deep-member"],
    "Um membro de subgrupo deve mover seu subgrupo inteiro sem arrastar os membros diretos do pai");
  assert.deepEqual([...expandComponentSelectionToGroupSubtrees(["root-member"], hierarchy)].sort(),
    ["child-member", "deep-member", "root-member", "sibling-member"],
    "Um membro direto do grupo pai deve mover toda a subárvore desse grupo");
  assert.deepEqual([...expandComponentSelectionToGroupSubtrees(["loose"], hierarchy)], ["loose"],
    "Componentes sem grupo devem continuar sendo movidos individualmente");
}

const changeLayerMethod = sheetCode.slice(sheetCode.indexOf("async _changeLayer(direction)"), sheetCode.indexOf("async _reorderLayer("));
assert.match(changeLayerMethod, /normalizeGroupSelection/);
assert.match(changeLayerMethod, /reorderCanvasNodes/,
  "A ordenação visual deve delegar a reordenação ao modelo hierárquico de irmãos");
assert.ok(changeLayerMethod.indexOf("if (!result.changed)") < changeLayerMethod.indexOf("this._captureHistory()"),
  "Uma reordenação sem efeito não deve criar uma entrada de histórico");
const reorderLayerMethod = sheetCode.slice(sheetCode.indexOf("async _reorderLayer("), sheetCode.indexOf("async _setLayerParent("));
assert.match(reorderLayerMethod, /reorderGroup\(layout\.groups, sourceGroup\.id, targetGroup\.id, placement\)/,
  "A operação de camada deve atualizar a ordem dos grupos irmãos na coleção persistida");
assert.match(reorderLayerMethod, /const groupsChanged = JSON\.stringify\(nextGroups\) !== JSON\.stringify\(layout\.groups\)/,
  "Uma mudança estrutural de ordem deve ser reconhecida mesmo sem componentes visuais no grupo");
assert.ok(changeLayerMethod.indexOf("if (!result.changed)") < changeLayerMethod.indexOf("this._captureHistory()"),
  "Uma reordenação sem efeito não deve criar uma entrada de histórico");
const historyMethod = sheetCode.slice(sheetCode.indexOf("  _captureHistory() {"), sheetCode.indexOf("  _beginLayerRename("));
assert.match(historyMethod, /layoutPendingSnapshots/,
  "O histórico deve considerar gravações de layout já enfileiradas");
assert.ok(historyMethod.indexOf("await this._writeLayouts") < historyMethod.indexOf("stack.pop()"),
  "Undo/redo só deve consumir a entrada depois que a restauração persistir");
assert.match(sheetCode, /removeCanvasComponentsFromLayout\(layout, valid\)/, "Excluir cartões deve limpar todas as referências estruturais persistidas");
assert.match(sheetCode, /layoutPendingSnapshots\.set\(queueKey, pendingSnapshot\)/,
  "A fila de persistência deve publicar o snapshot lógico pendente");
assert.match(sheetCode, /pendingSnapshot\.layouts = clone\(normalized\)/,
  "O snapshot pendente deve ser atualizado com o estado efetivamente mesclado");
const saveCanvasStart = sheetCode.indexOf("async _saveCanvas(");
const saveCanvasEnd = sheetCode.indexOf("  _setSelection(", saveCanvasStart);
const saveCanvasMethod = sheetCode.slice(saveCanvasStart, saveCanvasEnd);
assert.match(saveCanvasMethod, /buildCanvasStructure\(layout\.groups, layout\.components \?\? \[\], layout\)/,
  "O salvamento do Canvas deve normalizar a ordem estrutural antes de persistir");
assert.match(saveCanvasMethod, /layout\.rootOrder = structure\.roots\.map/,
  "O salvamento deve persistir a ordem mista da raiz");
assert.match(saveCanvasMethod, /group\.childOrder = children\.map/,
  "O salvamento deve persistir a ordem mista dos filhos de cada grupo");
assert.doesNotMatch(saveCanvasMethod, /const visualOrder =/,
  "O salvamento não deve reconstruir a hierarquia a partir de uma pilha global");
assert.doesNotMatch(changeLayerMethod, /component\.stackOrder = index/,
  "Reordenar camadas não deve mais gravar uma segunda fonte de empilhamento");

assert.match(sheetCode, /layoutReadSnapshots\.set\(layouts/);
assert.match(sheetCode, /mergeLayoutSnapshots\(snapshot\.layouts, layouts, latest\)/);
assert.match(sheetCode, /layoutWriteQueues\.get\(queueKey\)/);

assert.match(sheetCode, /hasBorderRadius: component\.borderRadius !== undefined && component\.borderRadius !== null/);
assert.match(sheetCode, /hasOpacity: component\.opacity !== undefined && component\.opacity !== null/);
assert.match(template, /#if component\.hasBorderRadius/);
assert.match(template, /#if component\.hasOpacity/);
assert.match(template, /min="0" max="100" data-component-setting="opacity"/);
assert.match(sheetCode, /component\.opacity=clamp\(Number\.isFinite\(opacity\)\?opacity:100,0,100\)/);

assert.match(sheetCode, /\[data-component-local-value\]/);
assert.match(sheetCode, /component\.localValue = String\(input\.value/);
assert.match(sheetCode, /"text","localValue","placeholder"/);
assert.match(template, /data-component-local-value data-component-id="{{component\.id}}"/);
assert.match(template, /{{component\.localValue}}/);

assert.match(sheetCode, /\[data-table-cell\]/);
assert.match(sheetCode, /component\.cells\[index\] = String\(input\.value\)/);
assert.match(sheetCode, /querySelectorAll\("\[data-component-custom-binding\]"\)/);
assert.equal((template.match(/data-component-custom-binding/g) ?? []).length, 2);

const blockOpen = (template.match(/\{\{#(?:if|unless|each|with)\b/g) ?? []).length;
const blockClose = (template.match(/\{\{\/(?:if|unless|each|with)\}\}/g) ?? []).length;
assert.equal(blockOpen, blockClose, "Blocos Handlebars não estão balanceados");

let depth = 0;
let inComment = false;
let quote = "";
let escaped = false;
for (let index = 0; index < css.length; index++) {
  const char = css[index];
  const next = css[index + 1];
  if (inComment) {
    if (char === "*" && next === "/") { inComment = false; index++; }
    continue;
  }
  if (quote) {
    if (escaped) { escaped = false; continue; }
    if (char === "\\") { escaped = true; continue; }
    if (char === quote) quote = "";
    continue;
  }
  if (char === "/" && next === "*") { inComment = true; index++; continue; }
  if (char === '"' || char === "'") { quote = char; continue; }
  if (char === "{") depth++;
  if (char === "}") depth--;
  assert.ok(depth >= 0, "CSS fecha um bloco antes de abri-lo");
}
assert.equal(depth, 0, "CSS contém bloco não fechado");

assert.ok(readme.includes(`Versão ${stableManifest.version}`));
assert.match(changelog, /## 1\.0\.0\.\d+/, "O changelog deve conter cabeçalhos de versão");
assert.match(sheetCode, /async _rollComponent\(componentId, config = \{\}\)/, "Componentes devem executar rolagens configuradas com configuração contextual");
assert.match(sheetCode, /new Roll\(formula, getNexusRollData\(this\.actor\)\)/, "A rolagem deve usar os dados do Actor");
assert.match(sheetCode, /component\.actionType = \["roll","proficiency","resource-slider","toggle-component"\]\.includes\(input\.value\)/, "A ação deve aceitar os tipos contextuais suportados");
assert.match(template, /data-action-type="{{component.actionType}}"/, "O card deve expor sua ação configurada");
assert.match(sheetCode, /if \(!sheet\._selectedIds\.has\(id\)\) setSelection\(\[id\]\)/, "Clicar em um membro já selecionado deve preservar a seleção existente para movimentação");
assert.match(sheetCode, /_saveSelectedGroupToLibrary\(\)/, "Grupos devem poder ser salvos na Biblioteca");
assert.match(sheetCode, /_addSavedGroupToCanvas\(groupId(?:, overrides = \{\})?(?:, position = null)?\)/, "Grupos salvos devem poder ser inseridos no Canvas");
assert.match(sheetCode, /showPopover\(\)/, "O seletor de cores deve abrir na camada superior");
assert.match(template, /data-text-style-command="align-left"/, "O Inspector deve oferecer ferramentas de alinhamento por ícones");
assert.match(propertySchema, /exib: "PV"/, "A propriedade PV deve possuir abreviação própria");
assert.match(propertySchema, /NEXUS_ATTRIBUTES\.flatMap/, "Os seis atributos reais devem gerar propriedades nativas com abreviações próprias");
assert.doesNotMatch(sheetCode, /exib:"CORPO"/, "Corpo deve ser grupo, não propriedade numérica independente");
assert.doesNotMatch(template, /nexus-field-hint/, "Hints redundantes devem ser removidas");

assert.match(template, /data-interaction-editor/, "O editor de fluxos deve existir no template");

assert.match(template, /data-tool-panel="behavior"/, "Comportamento deve possuir um painel independente");
assert.match(template, /data-tool-panel="settings"/, "Configurações deve possuir um painel independente");
assert.doesNotMatch(template, /data-inspector-tab-panel="behavior"/, "Comportamento não deve permanecer dentro do Inspector");
assert.match(template, /class="nexus-settings-section"[\s\S]*?<h3>Organização<\/h3>/, "Configurações deve manter a seção de organização e seus controles");
assert.doesNotMatch(template, /data-settings-section=/, "Uma única seção não deve receber navegação redundante.");
assert.match(template, /data-appearance-panel="behavior"/, "A navegação interna deve abrir o painel Comportamento");
assert.match(template, /data-appearance-panel="settings"/, "A navegação interna deve abrir o painel Configurações");
assert.match(sheetCode, /this\._openFloatingPanel/, "A seleção deve ativar o painel flutuante de propriedades");
assert.match(css, /\.nexus-sheet\[data-mode="edit"\] \.nexus-workspace\.nexus-workspace-clean[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/, "A ficha deve recuperar toda a largura após remover as barras laterais internas");
assert.match(sheetCode, /nexus-behavior-editor \[data-interaction-action\]/, "As ações do editor devem funcionar fora do Inspector");
assert.match(sheetCode, /rememberedTab\) \? "card" : rememberedTab/, "O Inspector deve restaurar somente abas existentes");
assert.match(css, /nexus-appearance-rail/, "Configurações deve reutilizar a navegação lateral compartilhada da ficha");
assert.match(floatingPanelCss, /\.nexus-interaction-action-config\s*\{/, "O editor ampliado deve distribuir as configurações em colunas na camada proprietária de painéis flutuantes");
assert.match(interactions, /el\("details","nexus-interaction-flow"\)/, "Cada comportamento deve ser apresentado em um cartão expansível");
assert.match(interactions, /nexus-interaction-condition-row/, "As regras devem permitir editar propriedade, comparação e valor em campos próprios");

assert.match(changelog, /Grupos e camadas/, "O changelog deve documentar as melhorias da hierarquia de grupos");
assert.match(changelog, /Biblioteca de layouts completos/, "O changelog deve documentar o compartilhamento de layouts completos");
assert.match(css, /nexus-library-saved-groups/);

assert.match(actorLifecycle, /register\("preUpdateActor"/, "A atualização do retrato deve preservar a distinção entre Actor e Token");
assert.match(sheetCode, /classList\.toggle\("is-selected", selected\)/, "A seleção deve aplicar diretamente o estado visual final");
assert.match(sheetCode, /classList\.toggle\("is-group-inspecting", memberSelected \|\| \(selected && !!relatedGroup\)\)/, "A inspeção de grupos deve acompanhar o estado final da seleção");
assert.match(sheetCode, /const liveCanvas = sheet\.element\?\.querySelector\?\./, "Os atalhos devem consultar o Canvas atual");
assert.match(sheetCode, /_setComponentTextStyle\(componentId, target, key, value\)/, "A formatação deve ser aplicada ao conteúdo e ao título");
assert.match(template, /data-text-style-target="content"/, "A formatação deve permitir selecionar o conteúdo");
assert.match(template, /data-text-style-target="heading"/, "A formatação deve permitir selecionar o título");
assert.ok(interactions.includes("INTERACTION_ACTIONS"), "Ações devem ser definidas pelo motor, não pelo seletor antigo");
assert.ok(!template.includes("data-action-config="), "Configurações antigas do seletor rígido devem ser removidas");
assert.match(template, /data-resource-slider/, "A barra arrastável deve ser renderizada");
assert.match(template, /data-proficiency-level/, "O marcador deve oferecer os quatro níveis");
assert.match(template, /data-actor-portrait/, "O retrato do Actor deve ser editável separadamente");
assert.match(css, /nexus-text-toolbar/);
assert.match(css, /nexus-proficiency-control/);
assert.match(css, /nexus-resource-slider-control/);
assert.match(actorSheetResourceListeners, /html\.find\("\[data-resource-slider\]"\)\.on\("change"/, "O slider deve persistir o valor ao terminar o arraste");
assert.match(sheetCode, /const selectedGroupComponentIds = new Set\(\[\.\.\.selectedGroupIds\]\.flatMap\(id => hierarchy\.directComponents\.get\(id\)/, "A seleção explícita de grupo deve destacar somente os componentes diretamente pertencentes aos grupos selecionados");
assert.match(sheetCode, /const components = Array\.isArray\(layout\.components\)[\s\S]*?buildGroupHierarchy\([\s\S]*?Array\.isArray\(layout\.groups\)[\s\S]*?components\)/, "O contexto da ficha deve obter grupos e componentes do layout antes de montar a hierarquia");
assert.match(sheetCode, /_nexusCanvasKeyboardFocus/, "O Canvas deve preservar o contexto de atalhos após rerender");
assert.match(sheetCode, /_syncActorPortraitFromToken\(componentId\)/, "O retrato do Actor deve poder receber explicitamente a imagem do token");
assert.match(template, /data-sync-token-portrait/, "O Inspector deve oferecer sincronização explícita do retrato");
assert.match(sheetCode, /content\?\.querySelectorAll\("\.nexus-asset-text/, "A tipografia deve alcançar conteúdo interno e valores derivados");
assert.match(css, /nexus-sync-token-portrait/, "O comando de sincronização do retrato deve ter estilo próprio");
console.log("NEXUS 1.0.0.7: validações estáticas aprovadas.");

assert.match(sheetCode, /expandNexusRollAliases\(this\.actor, expandNexusPropertyExpressions\(formula, this\.actor\)\)/, "Fórmulas devem aceitar referências {{propriedade}} e aliases curtos como @DES");
assert.match(sheetCode, /keyboardMoveHistoryCaptured/, "Movimentos por setas devem compartilhar um único snapshot de histórico");
assert.match(sheetCode, /requestAnimationFrame\(applyKeyboardMoveFrame\)/, "Movimentos repetidos por teclado devem ser aplicados por frame");
assert.match(sheetCode, /keyboardMoveKeyUp/, "A movimentação deve persistir ao soltar a tecla");
assert.doesNotMatch(sheetCode, /scheduleKeyboardMoveSave/, "A movimentação não deve depender de debounce por repetição de tecla");
assert.match(libraryCatalogExplorer, /getLibraryResourcePreviewModel/, "O Explorer deve construir prévias tipadas para os recursos");
assert.match(css, /nexus-library-saved-group-card/, "A miniatura de grupo deve representar os cards membros");
assert.match(css, /\.nexus-group-surface \{ min-width:0; min-height:0;/, "Grupos pequenos não devem impor altura mínima artificial");
console.log("NEXUS 1.0.0.7: regressões de desempenho, aliases e prévias de grupos verificadas.");

assert.ok(interactions.includes("formula.length>500") || sheetCode.includes("formula.length > 500"), "Fórmulas devem ter limite de tamanho");
assert.ok(interactions.includes('"roll"'), "O motor deve oferecer a ação de rolagem");
assert.ok(sheetCode.includes("renderInteractionEditor(interactionEditor, one"), "O editor deve restaurar os fluxos salvos");
assert.ok(sheetCode.includes("applyInteractionEditorChange"), "O Inspector deve persistir as configurações de cada ação");
assert.match(sheetCode, /rollAliases/, "As sugestões devem incluir aliases curtos de exibição");
assert.match(sheetCode, /popover="manual"/, "O seletor de cores deve evitar fechamento automático durante ajustes");
assert.match(sheetCode, /this\._outsideAttached/, "O seletor deve restaurar o detector externo ao reconectar");
assert.match(sheetCode, /keyboardMoveAllElements/, "A atualização dos limites de grupos deve reutilizar os nós já consultados");
assert.match(libraryCatalogExplorer, /gridMode = members\.length > 8 \|\| scale < 0\.12/, "Composições grandes ou muito dispersas devem usar miniatura em grade");
assert.match(libraryCatalogExplorer, /renderLibraryResourcePreview/, "As prévias devem ser renderizadas pelo Explorer compartilhado");
console.log("NEXUS 1.0.0.7: regressões de Inspector, fórmulas, interação e biblioteca verificadas.");

assert.match(sheetCode, /getNexusRollAliasEntries/, "Atalhos podem ser derivados do nome exibido quando não houver abreviação explícita");
assert.match(sheetCode, /new Roll\(formula, getNexusRollData\(this\.actor\)\)/, "Campos próprios devem integrar os dados entregues à rolagem");
assert.match(actorPropertyPickerListeners, /focusin\$\{inspectorNamespace\}/, "O visualizador deve abrir ao receber foco no campo de fórmula ou vínculo");
assert.match(actorPropertyPickerListeners, /formulaExpression\?\.\[1\]/, "O filtro de fórmula deve reconhecer expressões {{propriedade}} sob o cursor");
assert.match(sheetCode, /root \+ "\.value"/, "Aliases de atributos e recursos devem resolver o valor numérico, não o objeto inteiro");
assert.match(canvasInteractions, /keyboardMoveAllElements = elements\(\);[\s\S]*?syncGroupBounds\(false\)/, "O movimento por teclado deve sincronizar os limites dos grupos após deslocar os componentes");
assert.match(canvasInteractions, /listen\(canvas,\s*"pointermove",[\s\S]*?syncGroupBounds\(false\)/, "Movimentos por ponteiro devem sincronizar os limites dos grupos durante o gesto");
assert.match(libraryCatalogExplorer, /scale < 0\.12/, "Grupos muito espalhados devem alternar para uma miniatura em grade legível");

assert.match(sheetCode, /getActorSkillRows\(this\.actor\)/, "O grupo deve usar perícias oficiais calculadas pelo runtime compartilhado");
assert.match(sheetCode, /async _ensureNexusRulesData\(\)/, "Actors existentes devem receber os novos campos sem perder dados");
assert.match(sheetCode, /new foundry\.data\.operators\.ForcedDeletion\(\)/, "A migração deve usar ForcedDeletion ao remover chaves legadas de perícias");
assert.match(actorPropertyDefinitions, /legacySkillPaths/, "O provedor não deve redescobrir caminhos de perícias legadas");
assert.doesNotMatch(template, /Digite @ para consultar|Os quatro nomes são rótulos configuráveis|Exibe uma barra arrastável|Ao clicar neste card no modo de jogo/, "Dicas instrutivas do Inspector devem ser removidas");
const propertyValueField = template.match(/<label[^>]*data-property-value-row[\s\S]*?<\/label>/)?.[0] ?? "";
assert.doesNotMatch(propertyValueField, /placeholder=|title=/, "O campo Valor não deve exibir dicas ou tooltips instrutivos");
assert.match(sheetCode, /async _rollSkill\(skillKey\)/, "As perícias devem executar testes");
assert.match(sheetCode, /async _setSkillProficientLevel\(skillKey, rawLevel\)/, "A proficiência deve aceitar níveis numéricos assinados");
assert.match(skills, /key: "athletics", legacyKey: "atletismo"/);
assert.match(skills, /key: "instinct", legacyKey: "instinto"/);
assert.equal(NEXUS_SKILLS.length, 18, "O catálogo deve conter 18 perícias");
assert.equal(new Set(NEXUS_SKILLS.map(skill => skill.key)).size, 18, "As chaves técnicas das perícias devem ser únicas");
assert.match(template, /data-skill-roll/);
assert.match(template, /data-skill-proficient-level/);
assert.ok(sheetCode.includes("executeTriggeredActions(component, eventName"), "Eventos de componentes devem passar pelo executor de interações");
assert.match(template, /data-has-click-interaction/);
assert.match(interactions, /triggers:source\.map\(normalizeTrigger\)/);
assert.match(interactions, /flow\.actions/);
assert.ok(interactions.includes("toggle-component"), "Ações antigas devem continuar compatíveis");
assert.match(sheetCode, /_toggleTargetComponent/);
assert.match(actorSheetResourceListeners, /setResourceFromTrack/);
console.log(`NEXUS ${manifest.version}: catálogo canônico, proficiência assinada e sincronização de temas verificados.`);


// Proficiency is stored independently; skill totals require an explicit value or formula.
const negativeSkillActor = {
  system: {
    identity: { level: 4 },
    attributes: { for: -5, des: 0, sab: 0 },
    progression: { mb: { value: 2 } },
    skills: {
      athletics: { proficientLevel: 0, formula: "{{attributes.for.value}}" },
      stealth: { proficientLevel: -3, formula: "{{attributes.des.value - mb}}" },
      perception: { proficientLevel: 2, formula: "{{attributes.sab.value + mb}}" }
    }
  }
};
assert.equal(getNexusSkillModifier(negativeSkillActor, "athletics").modifier, -5, "Atributos negativos devem permanecer negativos");
assert.equal(getNexusSkillModifier(negativeSkillActor, "stealth").modifier, -2, "Nível negativo deve subtrair MB uma única vez, preservando a magnitude no dado");
assert.equal(getNexusSkillModifier(negativeSkillActor, "perception").modifier, 2, "Nível positivo deve adicionar MB uma única vez");
assert.equal(getNexusSkillModifier(negativeSkillActor, "stealth").proficientLevel, -3);
assert.equal(getNexusSkillModifier(negativeSkillActor, "perception").proficientLevel, 2);
assert.equal(normalizeNexusProficientLevel(-9), -9);
assert.equal(normalizeNexusProficientLevel(9), 9);
assert.equal(normalizeNexusProficientLevel(0), 0);
assert.equal(getNexusSkillModifier(negativeSkillActor, "stealth").value, -2);
assert.equal(getNexusSkillModifier(negativeSkillActor, "stealth").exib, "FUR");
const legacySkillRows = getNexusSkillRows({ system: { skills: { atletismo: { proficient: true } } } });
assert.equal(legacySkillRows.find(skill => skill.key === "athletics").proficient, true, "Dados antigos devem ser lidos durante a migração");
assert.equal(legacySkillRows.find(skill => skill.key === "athletics").value, 0, "Proficiência não deve gerar bônus automático sem fórmula ou valor armazenado");
assert.equal(normalizeNexusProficientLevel(-1), -1, "Níveis negativos devem ser preservados");
assert.equal(legacySkillRows.find(skill => skill.key === "athletics").name, "Atletismo");
assert.match(propertyWriteService, /if \(kind === "number"\) \{\s*if \(String\(value\)\.trim\(\) === ""\) value = 0;[\s\S]*?value = Number\(value\);\s*\}/, "Propriedades numéricas vazias devem assumir zero e números finitos, inclusive negativos, devem ser preservados");
assert.match(propertyWriteService, /const expression = typeof value === "string"[\s\S]*?kind === "number" && typeof calculated !== "number"/, "Propriedades numéricas também devem aceitar expressões cujo resultado seja numérico");

// Trigger -> Action -> Configuration pipeline.
const legacyRollActions = getTriggeredActions({ actionType: "roll", rollFormula: "1d20 + 3" }, "click");
assert.equal(legacyRollActions.length, 1);
assert.equal(legacyRollActions[0].type, "roll");
assert.equal(legacyRollActions[0].config.formula, "1d20 + 3");
const executedActions = [];
await executeTriggeredActions({
  interactions: [{
    id: "test-click",
    trigger: { event: "click" },
    actions: [
      { type: "toggle", config: { targetId: "target-1" } },
      { type: "roll", config: { formula: "1d20 + @DES" } }
    ]
  }]
}, "click", async action => executedActions.push(action.type));
assert.deepEqual(executedActions, ["toggle", "roll"], "As ações devem executar em sequência");
assert.equal(getTriggeredActions({
  interactions: [{ trigger: { event: "hover" }, actions: [{ type: "roll", config: {} }] }]
}, "click").length, 0, "Um trigger diferente não deve executar no clique");
assert.equal(evaluateNexusCondition("true AND true", () => undefined), true);
assert.equal(evaluateNexusCondition("true AND false", () => undefined), false);
assert.equal(evaluateNexusCondition("true OR false", () => undefined), true);
assert.equal(evaluateNexusCondition("NOT false", () => undefined), true);
assert.equal(evaluateNexusCondition("true XOR true", () => undefined), false);
assert.equal(evaluateNexusCondition("true XOR false", () => undefined), true);
assert.equal(evaluateNexusCondition("true NAND true", () => undefined), false);
assert.equal(evaluateNexusCondition("true NOR false", () => undefined), false);
assert.equal(evaluateNexusCondition("(@resources.pv.value >= 10) AND NOT (@resources.pm.value > 5)", path => ({ "resources.pv.value": 12, "resources.pm.value": 3 }[path])), true);
assert.equal(evaluateNexusCondition("true && !false || false", () => undefined), true);
assert.equal(evaluateNexusCondition("true AND 3", () => undefined), null, "Operadores lógicos devem exigir operandos booleanos");
assert.equal(evaluateNexusCondition("true OR false AND false", () => undefined), true, "AND deve ter precedência sobre OR");
assert.equal(evaluateNexusCondition("NOT (true AND false)", () => undefined), true, "Parênteses devem agrupar expressões booleanas");
assert.equal(evaluateNexusCondition("false NOR false", () => undefined), true);
assert.equal(evaluateNexusCondition("true NAND false", () => undefined), true);

console.log("NEXUS: proficiência assinada, valores negativos e pipeline de interações verificados.");

const multiFlowComponent = { interactions: [{
  id: "multi", name: "Fluxo múltiplo", enabled: true,
  triggers: [{ id: "t1", event: "click" }, { id: "t2", event: "doubleClick" }],
  conditions: [{ id: "c1", path: "identity.level", operator: "greaterOrEqual", value: "3" }],
  conditionJoin: "all",
  actions: [{ id: "a1", type: "update", config: { path: "resources.pv.value", operation: "add", value: "2" } }, { id: "a2", type: "roll", config: { formula: "1d20" } }],
  execution: { onError: "continue" }
}] };
const conditionActor = { system: { identity: { level: 4 } } };
assert.equal(getTriggeredActions(multiFlowComponent, "click", { actor: conditionActor }).length, 2);
assert.equal(normalizeInteraction({ actions: [{ type: "roll", name: "Ataque especial" }] }).actions[0].name, "Ataque especial",
  "O nome personalizado da ação deve ser preservado na normalização");
const emptyBehaviorFlow=createInteractionFlow();
assert.deepEqual(emptyBehaviorFlow.triggers,[],"Um novo fluxo deve começar sem gatilhos");
assert.deepEqual(emptyBehaviorFlow.conditions,[],"Um novo fluxo deve começar sem condições");
assert.deepEqual(emptyBehaviorFlow.actions,[],"Um novo fluxo deve começar sem ações");
assert.equal(normalizeInteraction(multiFlowComponent.interactions[0]).conditions[0].expression, "@identity.level >= 3",
  "Condições antigas devem ser convertidas para expressões sem perder o operador");
assert.equal(getTriggeredActions({ interactions: [{ triggers: [{ event: "click" }], conditions: [{ expression: "" }], actions: [{ type: "roll" }] }] }, "click").length, 1,
  "Condições vazias devem ser ignoradas durante a configuração");
assert.equal(getTriggeredActions(multiFlowComponent, "doubleClick", { actor: conditionActor }).length, 2);
assert.equal(getTriggeredActions(multiFlowComponent, "click", { actor: { system: { identity: { level: 1 } } } }).length, 0);
const expressionConditionFlow = { interactions: [{
  id: "expression-condition", triggers: [{ event: "click" }],
  conditions: [{ expression: "@resources.pv.value >= 10" }],
  actions: [{ type: "execute", config: { operation: "notify" } }]
}] };
assert.equal(getTriggeredActions(expressionConditionFlow, "click", { actor: { system: { resources: { pv: { value: 12 } } } } }).length, 1,
  "Condições devem avaliar expressões booleanas no formato do motor de regras");
assert.equal(getTriggeredActions(expressionConditionFlow, "click", { actor: { system: { resources: { pv: { value: 9 } } } } }).length, 0,
  "Condições por expressão devem bloquear ações quando a comparação for falsa");
assert.equal(getTriggeredActions({ interactions: [{ triggers: [{ event: "click" }], conditions: [{ expression: "@mb >= 2" }], actions: [{ type: "roll" }] }] }, "click", { actor: { system: { progression: { mb: { value: 3 } } } } }).length, 1,
  "Condições devem resolver os mesmos aliases canônicos de propriedades usados pelas fórmulas");
assert.equal(getTriggeredActions({ interactions: [{ triggers: [{ event: "click" }], conditions: [{ expression: '@name == "Teste"' }], actions: [{ type: "roll" }] }] }, "click", { actor: { name: "Teste", system: {} } }).length, 1,
  "Condições também devem resolver propriedades nativas do Actor fora de system");
assert.equal(getTriggeredActions({ interactions: [{ triggers: [{ event: "click" }], conditions: [{ expression: "@resources.pv.value >= 10" }], actions: [{ type: "roll" }] }] }, "click", { actor: { system: { resources: { pv: { value: "" } } } } }).length, 0,
  "Valores vazios não devem satisfazer comparações numéricas por acidente");
const editorDraft = { interactions: [] };
applyInteractionEditorCommand(editorDraft, "add-flow");
const flowId = editorDraft.interactions[0].id;
applyInteractionEditorCommand(editorDraft, "add-trigger", { interactionId: flowId });
applyInteractionEditorCommand(editorDraft, "add-action", { interactionId: flowId });
assert.equal(editorDraft.interactions[0].triggers.length, 1, "Adicionar gatilho deve criar somente um gatilho no fluxo vazio");
assert.equal(editorDraft.interactions[0].conditions[0]?.expression, undefined);
applyInteractionEditorCommand(editorDraft, "add-condition", { interactionId: flowId });
const conditionIndex = editorDraft.interactions[0].conditions.length - 1;
applyInteractionEditorChange(editorDraft, { interactionId: flowId, scope: "condition", conditionIndex, field: "expression" }, "@identity.level >= 5");
assert.equal(editorDraft.interactions[0].conditions[conditionIndex].expression, "@identity.level >= 5",
  "O Inspector deve persistir a expressão integral da condição");
applyInteractionEditorChange(editorDraft, { interactionId: flowId, scope: "condition", conditionIndex, field: "expression" }, "");
assert.equal(editorDraft.interactions[0].conditions[conditionIndex].expression, "", "Uma condição deve poder ser deixada vazia durante a edição");
assert.equal(editorDraft.interactions[0].actions.length, 1);
applyInteractionEditorCommand(editorDraft, "add-action", { interactionId: flowId });
assert.equal(editorDraft.interactions[0].actions.length, 2);
applyInteractionEditorChange(editorDraft, { interactionId: flowId, scope: "trigger", triggerIndex: 0, field: "event" }, "rightClick");
assert.equal(editorDraft.interactions[0].triggers[0].event, "rightClick");
applyInteractionEditorCommand(editorDraft, "move-action", { interactionId: flowId, actionIndex: 0, direction: 1 });
assert.equal(editorDraft.interactions[0].actions[1].type, "roll");
assert.equal(getComponentInteractions(multiFlowComponent)[0].execution.onError, "continue");
assert.ok(sheetCode.includes("renderInteractionEditor(interactionEditor, one"));
assert.ok(sheetCode.includes("data-interaction-action"));
assert.ok(template.includes("data-interaction-editor"));
assert.ok(!template.includes('data-component-setting="actionType"'));
assert.ok(canvasInteractions.includes('listen(canvas,"contextmenu"'), "O menu contextual deve usar o escopo de listeners descartável");
assert.ok(canvasPlayInteractions.includes('["pointerover",onPointerOver]'));
assert.ok(sheetCode.includes("_executeComponentAction"));
assert.match(sheet, /normalizeInteractionPropertyPath\(config\.path\)/, "Ação update deve normalizar caminhos canônicos");
assert.match(sheet, /await roll\.evaluate\(\)/, "Rolagens assíncronas devem usar a API atual do Foundry");
assert.doesNotMatch(sheet, /evaluate\(\{\s*async:\s*true\s*\}\)/, "A opção async removida não pode ser usada");
assert.match(sheetListeners, /await sheet\._writeLayouts\(layouts, active, \{ render: false \}\)/, "Editar um fluxo não deve reconstruir a ficha inteira");
assert.match(sheetListeners, /behaviorEditor\.dataset\.activeInteractionId = activeInteractionId;[\s\S]*?renderInteractionEditor\(behaviorEditor/, "A aba ativa deve ser restaurada antes de redesenhar o editor");
assert.match(propertyWriteService, /const updatePath = actorRootPath \? updateTargetPath : "system\." \+ updateTargetPath/, "Propriedades do documento devem ser gravadas fora de Actor.system");
console.log("NEXUS 1.0.0.15: editor visual de interações validado.");

assert.ok(!template.includes('data-inspector-tab="behavior"'), "Comportamento deve ser acessado pelo painel independente");
assert.ok(template.includes('data-inspector-tab="advanced"'), "O Inspector deve expor a área avançada");
assert.ok(sheetCode.includes('["card", "appearance", "advanced"]'), "As três áreas restantes do Inspector devem ser navegáveis");


// Reusable behavior library: cloned flows receive independent identifiers.
const templateClone=instantiateInteractionTemplate(editorDraft.interactions[0]);
assert.notEqual(templateClone.id,editorDraft.interactions[0].id);
assert.notEqual(templateClone.actions[0].id,editorDraft.interactions[0].actions[0].id);
assert.ok(!interactions.includes("add-skill-roll"), "O editor não deve oferecer um fluxo especial de rolagem de perícia");
assert.ok(!interactions.includes("＋ Rolagem de perícia"), "O editor deve manter apenas a criação de fluxos comuns");
assert.ok(!interactions.includes("data-interaction-view"), "O editor não deve duplicar a navegação com modos Cartões/Lista");
for (const panel of ["settings", "style", "component", "layers", "aliases", "behavior"]) {
  assert.ok(template.includes(`data-appearance-panel="${panel}"`), `The inline rail must expose the ${panel} panel`);
  assert.ok(template.includes(`data-tool-panel="${panel}"`), `The inline drawer must contain the ${panel} panel`);
}
assert.ok(sheetCode.includes("_mountFloatingUI") && sheetCode.includes("NexusPanelWindow"), "Painéis devem abrir em janelas flutuantes independentes");
assert.match(libraryApplication, /position: \{ width: 900, height: 600 \}/, "A Biblioteca Universal deve manter sua dimensão grande independente dos menus do editor");
assert.ok(template.includes('data-appearance-panel="settings" title="Configurações do editor" aria-label="Configurações do editor"><i class="fa-solid fa-gear"'), "Configurações deve ter ícone próprio");
assert.ok(template.includes('data-appearance-panel="component" title="Propriedades" aria-label="Propriedades"><i class="fa-solid fa-sliders"'), "Propriedades deve usar o ícone de controles");
assert.ok(template.includes('data-appearance-panel="aliases" title="Estrutura de dados" aria-label="Estrutura de dados"><i class="fa-solid fa-diagram-project"'), "Estrutura de dados deve ter ícone semântico");
assert.ok(template.includes('data-appearance-panel="behavior" title="Comportamento" aria-label="Comportamento"><i class="fa-solid fa-bolt"'), "Comportamento deve ter ícone semântico");
assert.match(sheetCode, /gesture=\{type:"marquee",pointerId:event\.pointerId,start:p,additive:mod,original:new Set\(sheet\._selectedIds\)\}/, "O arraste de seleção deve preservar a seleção original e o ponteiro de origem até a conclusão do gesto");
assert.ok(sheetCode.includes('if (["component", "behavior"].includes(key))') && sheetCode.includes("if (!editorPanelsOpen && this.element?.isConnected)"), "A seleção deve ser limpa quando a última janela de edição for fechada");
assert.ok(sheetCode.includes("nextControl?.focus({ preventScroll: true })"), "O editor deve preservar o foco após atualizar um campo");
assert.ok(css.includes("min-height:38px"), "Os controles do editor devem ter dimensões legíveis");
assert.match(floatingPanelCss, /\.nexus-interaction-condition-row\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1\.2fr\)/, "As regras devem distribuir propriedade, comparação, valor e remoção em uma linha compacta");
assert.ok(interactions.includes("nexus-interaction-condition-group"), "Condições devem possuir grupo dedicado");
assert.ok(interactions.includes('el("details","nexus-interaction-flow")'), "Os comportamentos devem ser apresentados em cartões expansíveis");
assert.ok(interactions.includes("panel.dataset.interactionFlowPanel"), "Cada cartão deve preservar a identidade do comportamento correspondente");
assert.doesNotMatch(interactions,/summary\.textContent="QUANDO/, "O resumo textual QUANDO/SE/ENTÃO deve ser removido");
assert.ok(floatingPanelCss.includes(".nexus-interaction-group-heading h6"), "Os títulos compactos dos grupos devem ter estilo próprio");
assert.ok(floatingPanelCss.includes(".nexus-interaction-trigger-row"), "As interações devem ter linhas compactas e alinhadas");
assert.ok(css.includes(".nexus-library-flow-details"), "A Biblioteca deve reservar uma área de detalhes para fluxos");
assert.ok(css.includes(".nexus-component.nexus-component-corner-square-br"), "O arredondamento deve ser controlado por classes de cantos individuais");
assert.match(floatingPanelCss, /grid-template-columns:\s*minmax\(0,\s*1\.2fr\)\s+minmax\(74px,\s*\.8fr\)\s+minmax\(0,\s*\.9fr\)\s+auto/, "Os campos das regras devem manter proporções compactas");
assert.ok(css.includes("width:min(400px,calc(100vw - 24px))"), "Painéis compactos devem compartilhar largura");
assert.ok(css.includes("width:min(400px,calc(100vw - 24px))"), "Estrutura de dados deve usar largura compacta padronizada");
assert.match(floatingPanelCss, /\.nexus-interaction-action-head\s*\{[\s\S]*?display:\s*grid/, "Cabeçalho da ação deve alinhar título, ativo e ferramentas");
assert.ok(css.includes("width:min(900px,calc(100vw - 24px))"), "Comportamento e Biblioteca devem compartilhar a mesma largura");
assert.match(interactions,/condition-row/, "Condição deve renderizar linha sem legendas redundantes");
assert.match(interactions,/control\("input",pathValue/,"A propriedade da regra deve ser digitável diretamente");
assert.match(interactions,/Propriedade a verificar/,"O campo da propriedade deve possuir nome acessível");
assert.match(interactions,/dataset\.interactionAutogrow/,"Condições e fórmulas devem permitir expansão de até cinco linhas");
assert.match(interactions,/dataset\.interactionPropertyInput/,"Campos de texto de ações devem oferecer o buscador de propriedades");
assert.match(interactions,/dataset\.rollFormulaInput/,"Fórmulas devem oferecer o buscador de propriedades e aliases");
assert.match(interactions,/nexus-interaction-trigger-tools/,"Controles de gatilho devem compartilhar uma área de ferramentas alinhada");

assert.match(floatingPanelCss,/\.nexus-interaction-action-config\s*\{[\s\S]*?display:\s*grid/, "As configurações de cada ação devem usar uma grade compacta");
assert.match(floatingPanelCss,/\.nexus-tool-panel\[data-tool-panel="style"\] \.nexus-global-color-grid\s*\{[\s\S]*?display:\s*flex;[\s\S]*?flex-direction:\s*column/, "Aparência deve manter controles de cor em lista alinhada na camada de painéis flutuantes");
assert.ok(css.includes("height:min(600px,calc(100vh - 24px))"), "Comportamento e Biblioteca devem compartilhar a mesma altura");
const fakeLibraryActor={
  flags:{nexus:{}},
  getFlag(scope,key){return this.flags[scope]?.[key];},
  async setFlag(scope,key,value){this.flags[scope]??={};this.flags[scope][key]=structuredClone(value);}
};
const savedSettings={};
globalThis.game={settings:{
  get(scope,key){return savedSettings[scope+"."+key]??[];},
  async set(scope,key,value){savedSettings[scope+"."+key]=structuredClone(value);}
}};
await saveInteractionToLibrary(fakeLibraryActor,editorDraft.interactions[0]);
assert.equal(getInteractionLibrary(fakeLibraryActor).length,1);
assert.equal(getInteractionLibrary(fakeLibraryActor)[0].flow.actions[0].config.formula,"1d20");
const savedFlowId = getInteractionLibrary(fakeLibraryActor)[0].id;
await deleteInteractionFromLibrary(fakeLibraryActor,savedFlowId);
assert.equal(getInteractionLibrary(fakeLibraryActor).length,0,"Fluxos salvos devem poder ser excluídos da biblioteca");
assert.equal(fakeLibraryActor.flags.nexus.interactionLibrary,undefined,"A biblioteca pessoal não deve ficar presa ao Actor");
delete globalThis.game;
assert.match(sheetCode,/config\.mode === "skill"/);
assert.match(sheetCode,/getInteractionLibrary\(this\.actor\)/);
assert.match(interactions,/nexus-interaction-flow-content/);
assert.match(interactions,/Salvar na biblioteca/);
assert.match(floatingPanelCss,/nexus-interaction-flow-summary/);
assert.match(css,/nexus-library-assets \.nexus-library-preview-stage/);
assert.doesNotMatch(template,/<option value="fill">Esticar<\/option>/);
console.log("NEXUS: biblioteca de fluxos, modelo de rolagem de perícia e proporção de assets verificados.");

assert.ok(interactions.includes("nexus-interaction-action-title"), "Título das ações deve possuir contêiner próprio");
assert.ok(interactions.includes("fa-arrow-up") && interactions.includes("fa-trash"), "Controles das ações devem usar ícones semânticos");
assert.match(floatingPanelCss, /\.nexus-interaction-action-title\s*\{[\s\S]*?width:\s*100%[\s\S]*?min-width:\s*0/, "Título das ações deve ter largura e quebra de linha controladas");
assert.match(floatingPanelCss, /\.nexus-alias-create\s*\{[\s\S]*?border:\s*0;[\s\S]*?background:\s*transparent/, "Estrutura de dados deve evitar painéis aninhados redundantes na camada de painéis flutuantes");
assert.ok(css.includes("width:min(400px,calc(100vw - 24px))"), "Estrutura de dados deve usar largura compacta padronizada");

assert.ok(css.includes(':has(.nexus-library-panel) {'), "Biblioteca deve possuir dimensionamento próprio");
assert.ok(css.includes('grid-template-columns:minmax(0,1fr) minmax(240px,270px)'), "Biblioteca deve reservar largura estável para a prévia sem comprimir a lista");
assert.ok(css.includes(".nexus-library-folders button.active"), "Pastas da Biblioteca devem ter navegação visual própria");
assert.ok(css.includes("grid-template-columns:68px minmax(0,1fr)"), "Cartões da Biblioteca devem usar miniatura e conteúdo lado a lado");
assert.doesNotMatch(css, /:has\(\.nexus-tool-panel:not\(\.nexus-behavior-editor\):not\(\.nexus-alias-manager\)\)/, "Dimensionamento compacto não pode atingir genericamente a Biblioteca");
assert.match(floatingPanelCss, /\.nexus-global-color-grid > label\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\) minmax\(112px, 140px\)/, "Seletores de cor devem usar linhas consistentes com largura útil na camada de Aparência");

assert.ok(!template.includes("nexus-behavior-header"), "O cabeçalho redundante do painel Comportamento deve ser removido");
assert.match(interactions,/nexus-interaction-trigger-row/, "Gatilhos devem usar seletor direto dentro de cartão");
assert.match(interactions,/evaluateNexusCondition/, "Condições devem usar o avaliador de expressões lógicas");
assert.match(interactions,/nexus-interaction-action-active/, "O estado Ativa deve ficar junto ao título da ação");
assert.match(sheetCode,/--nexus-state-success/, "Temas devem expor cores semânticas de estado");
assert.match(css,/--nexus-scrollbar-thumb-hover/, "Temas devem centralizar estados das barras de rolagem");
assert.match(floatingPanelCss, /\.nexus-global-color-grid > label\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\) minmax\(112px, 140px\)/, "Color pickers devem ter distribuição previsível");

assert.match(interactions,/nexus-interaction-trigger-row/, "Gatilhos devem usar cartões com borda própria");
assert.match(interactions,/collectInteractionPropertyPaths/, "Editor deve descobrir propriedades do ator para condições");
assert.match(interactions,/nexus-interaction-action-active/, "Estado ativo deve ficar junto ao título da ação");
assert.match(interactions,/nexus-interaction-condition-row/, "Condições devem usar linha sem rótulos redundantes");
assert.match(css,/nexus-library-preview-stage\{display:grid!important;place-items:center!important;width:100%!important/, "Miniaturas da Biblioteca devem usar área ampliada");
assert.match(css,/nexus-library-saved-group-preview\{position:relative!important;width:100%!important;height:104px!important/, "Composições salvas devem ter prévia ampliada");

assert.match(interactions,/expression:""/,"Novas condições começam com a expressão vazia");
assert.doesNotMatch(interactions,/expression\.placeholder/,"Campos de condição não devem exibir placeholders");
assert.ok(actorPropertyPickerListeners.includes("templateExpression=!formulaMode&&!propertyMode?before.match"),"Campos de texto reconhecem a abertura de expressão {{");
assert.match(actorSheetRendering,/renderExpressionText\(node, true\)/,"Conteúdo deve reconhecer URLs diretas mesmo quando possui vínculo com propriedade");
assert.match(actorSheetRendering,/String\(binding\.value\)\.trim\(\)/,"URLs de mídia vindas de propriedades devem remover espaços invisíveis antes de renderizar");
assert.ok(actorSheetRendering.includes('const source=String(value??"").trim()'),"O renderer deve normalizar espaços antes de construir a URL segura");
assert.ok(actorSheetRendering.includes("allowPlainUrls ?") && actorSheetRendering.includes("https?:"),"O renderer deve localizar URLs HTTP(S) sem exigir {{...}}");
assert.match(sheet,/const directMediaSource = isMediaSource\(wrappedDataMedia\?\.\[1\] \?\? genericRaw\)/,"Componentes de imagem e token devem aceitar uma origem de mídia direta");
assert.match(sheetListeners, /const directMediaSource=\["asset-image","token"\]\.includes\(component\.type\)/, "O Inspector deve aceitar mídia direta em caminhos de imagem e token");

assert.match(sheetListeners, /save-library-component/, "A ficha deve manter a ação de salvar um componente na coleção compartilhada");
assert.match(sheet, /async _saveSelectedLibraryComponent/, "A persistência de componentes deve continuar no serviço da ficha");
assert.match(libraryCatalogExplorer, /data-library-resource/, "O Explorer deve apresentar recursos registrados, incluindo fluxos");
assert.match(sheetCode,/_deleteSavedLibraryGroup/,"Grupos pessoais devem poder ser excluídos");
assert.match(css,/nexus-library-tree-heading/,"A navegação deve ter hierarquia visual de pastas");
assert.match(css,/nexus-library-metadata-editor/,"O inspector deve compartilhar estilo de edição");
assert.match(sheet,/applyLibraryLayoutOverrides/,"A ficha deve aplicar overrides somente à cópia do layout");
assert.match(css,/nexus-library-layout-overrides/,"Os controles de override devem seguir o padrão visual do inspector");
assert.match(css,/nexus-library-workspace\s*\{[\s\S]*grid-template-columns: minmax\(0,1fr\) minmax\(225px,275px\)/,"Todas as categorias devem manter grade central e inspector em colunas independentes");
assert.match(sheet,/async _saveLibraryDefinitionFromTemplate/,"A ficha deve salvar configurações de cards como definições reutilizáveis");
assert.match(sheet,/writeNexusLibraryCollection\(game\.user, "components"/,"Cards devem ser persistidos no armazenamento unificado");
assert.match(sheet,/writeNexusLibraryCollection\(game\.user, "groups"/,"Blocos e grupos devem ser persistidos no armazenamento unificado");
assert.match(sheet,/writeNexusLibraryCollection\(game\.user, "layouts"/,"Configurações completas de ficha devem ser persistidas no armazenamento unificado");
assert.match(css,/aspect-ratio:1 \/ 1 !important/,"Os cartões da Biblioteca devem ter prévias quadradas");
assert.match(css,/overflow:auto !important; overscroll-behavior:contain/,"As grades devem rolar independentemente para evitar cortes");
assert.doesNotMatch(template, /data-open-nexus-library|nexus-open-library/, "A ficha não deve exibir o antigo botão de abertura da Biblioteca");
assert.match(libraryApplication, /data-library-backup-export/, "A aplicação deve expor exportação de backup");




assert.match(css,/nexus-library-generic-item\.is-selected/,"Itens genéricos devem ter estado de seleção consistente");

assert.match(actorPropertyPickerListeners,/propertyPickerId/,"A ficha deve reutilizar um único seletor de propriedades");
assert.doesNotMatch(interactions,/property\.dataset\.interactionPropertyInput/,"Condições por expressão não devem depender de um seletor de caminho separado");
assert.match(sheetCode,/expandNexusPropertyExpressions/,"Fórmulas devem resolver referências de propriedades");
assert.match(interactions,/dataset\.rollFormulaInput/,"Campos de fórmula do editor de fluxos devem usar o buscador compartilhado");
assert.doesNotMatch(interactions,/const list=el\("div","nexus-property-options"\)/,"O editor de fluxos não deve criar um segundo buscador de propriedades");
assert.match(css,/nexus-library-personal-preview/,"Itens pessoais devem usar miniaturas quadradas");
assert.match(css,/nexus-property-options-toolbar/,"O buscador de propriedades deve oferecer navegação hierárquica e pesquisa");


const canvasGroups = await readFile(new URL("../scripts/sheets/canvas-group-rendering.js", import.meta.url), "utf8");
const canvasCorners = await readFile(new URL("../scripts/sheets/canvas-connected-corners.js", import.meta.url), "utf8");
assert.match(sheetCode,/if \(this\._mode !== "edit"\) \{[\s\S]*?renderCanvasGroups\(this, root\)/,"Grupos devem ser renderizados no Modo Padrão pelo mesmo renderer compartilhado.");
assert.doesNotMatch(sheetCode,/renderCanvasGroups\(this, form\)/,"A ficha não deve renderizar os mesmos grupos duas vezes no modo de aparência.");
assert.match(canvasGroups,/nexus-group-surface/,"O renderizador compartilhado deve criar a superfície visual do grupo");
assert.match(canvasGroups,/depthOf\(group\.id\) > 0\) surface\.classList\.add\("is-nested"\)/,"Grupos internos devem ser identificados para evitar bordas sobrepostas");
assert.match(canvasGroups,/canvas\.append\(surface\)/,"As superfícies visuais dos grupos devem ser desenhadas no Canvas");
assert.doesNotMatch(canvasGroups,/nexus-group-container|container\.append\(component\)|canvas\.append\(component\)/,"O renderer de grupos não deve reparentar componentes nem alterar sua árvore DOM");
assert.match(css,/\.nexus-group-surface\.is-nested:not\(\.is-folder\)/,"Grupos aninhados devem ter contorno deslocado sem duplicar a borda do pai");
assert.match(canvasGroups,/is-group-member/,"O renderizador compartilhado deve marcar os componentes pertencentes a grupos");
assert.match(canvasInteractions,/const renderGroups = \(\) => \{/,"A interação do Canvas deve reconstruir as superfícies conforme o fluxo de grupos da versão 1.0.0.185");
assert.match(canvasGroupRendering,/sheet\._activeGroups = groups/,"O renderizador canônico deve manter a referência dos grupos ativos do layout");

assert.ok(css.includes(".nexus-group-surface.is-static"),"Superfícies de grupo no Modo Padrão não devem bloquear controles");


assert.equal(evaluateNexusFormula("(nivel + mb) * 2", key => ({ nivel: 3, mb: 2 })[key]), 10, "Fórmulas devem respeitar parênteses e precedência aritmética");
assert.equal(evaluateNexusFormula("des + mb", key => ({ des: 4, mb: 2 })[key]), 6, "Fórmulas devem resolver propriedades numéricas");
assert.equal(evaluateNexusFormula("nivel / 0", key => ({ nivel: 3 })[key]), null, "Divisão por zero deve ser rejeitada");
assert.equal(evaluateNexusFormula("constructor + 1", () => 1), null, "Referências inseguras devem ser rejeitadas");
assert.equal(evaluateNexusFormula("nivel - mb", key => ({ nivel: 5, mb: 2 })[key]), 3);
assert.equal(normalizeNexusFormulaIdentifier("level"), "identity.level", "O atalho level deve apontar para o nível do personagem");
assert.equal(normalizeNexusFormulaIdentifier("nivel"), "identity.level", "O atalho nivel deve continuar aceito em português");
assert.equal(normalizeNexusFormulaIdentifier("mb"), "progression.mb.value", "O atalho mb deve apontar para a propriedade MB armazenada");
assert.equal(normalizeNexusFormulaIdentifier("for"), "attributes.for.value", "O atalho for deve apontar para o valor do atributo");
const formulaResolutionActor = {
  system: {
    identity: { level: 5 },
    attributes: { for: 2 },
    progression: { mb: { value: 3 } },
    skills: { athletics: { proficientLevel: 1 } }
  }
};
const resolveFormulaTestProperty = identifier => {
  const path = normalizeNexusFormulaIdentifier(identifier);
  const rulebookValue = getNexusRulebookPropertyValue(formulaResolutionActor, path);
  if (rulebookValue.matched) return rulebookValue.value;
  return path.split(".").reduce((value, key) => value?.[key], formulaResolutionActor.system);
};
assert.equal(
  evaluateNexusExpression("attributes.for.value + (mb * skills.athletics.proficientLevel)", resolveFormulaTestProperty),
  5,
  "Expressões devem resolver atributos, MB e nível de proficiência pela mesma normalização"
);
assert.equal(
  evaluateNexusExpression("ceil(level/2)", resolveFormulaTestProperty),
  3,
  "Funções matemáticas devem aceitar atalhos como level"
);
assert.equal(evaluateNexusFormula("ceil(level / 2)", key => ({ level: 5 })[key]), 3, "ceil deve permanecer disponível no avaliador seguro");
assert.equal(evaluateNexusFormula("empty + mb", key => ({ empty: "", mb: 4 })[key]), 4, "Um campo numérico vazio deve valer zero em uma soma");
assert.equal(evaluateNexusFormula("empty * mb", key => ({ empty: "", mb: 4 })[key]), 0, "Um campo numérico vazio deve valer zero em uma multiplicação");
assert.equal(evaluateNexusFormula("empty - mb", key => ({ empty: "", mb: 4 })[key]), -4, "Um campo numérico vazio deve valer zero em uma subtração");
assert.match(sheet, /calculationMode === "formula"/);
assert.match(template, /data-alias-field="formula"/);
assert.match(propertyCatalog, /createPropertyRegistry/);
assert.match(sheet, /normalizeNexusFormulaIdentifier/, "Fórmulas devem usar um normalizador compartilhado de identificadores");
assert.ok(css.includes(".nexus-panel-window .nexus-component-editor > h3") && css.includes("display:flex !important"), "O Inspector deve exibir seu cabeçalho de forma clara");
assert.ok(css.includes(".nexus-panel-window .nexus-inspector-tab-panel:not([hidden])"), "As abas do Inspector devem organizar o conteúdo em painéis");
assert.ok(css.includes(".nexus-panel-window .nexus-data-binding"), "O vínculo de dados deve ter uma área visual própria");
assert.match(propertyWriteService, /runtime\.resolve\(actor, resolveFormulaIdentifier\(identifier\), 1\)/, "A validação de fórmulas deve normalizar atalhos antes de resolver propriedades");
assert.match(propertyResolver, /evaluateExpression\(formulaSource/, "Interpolação {{...}} deve calcular expressões no resolvedor contextual extraído");


const proficiencyAsset = NEXUS_LIBRARY_CATALOG.assets.find(item => item.key === "core-skill-proficiency");
assert.equal(proficiencyAsset, undefined, "O marcador de proficiência não deve ser oferecido como asset independente na Biblioteca");
const neutralResourceBar = NEXUS_LIBRARY_CATALOG.assets.find(item => item.key === "core-health-bar");
assert.equal(neutralResourceBar.template.currentPath, "", "A barra genérica não deve vir vinculada a PV ou outro recurso");
assert.equal(neutralResourceBar.template.maxPath, "", "O valor máximo da barra genérica deve ser configurado na instância");
assert.equal(neutralResourceBar.template.sheetCode, "", "A barra genérica não deve carregar o código PV por padrão");
assert.equal(neutralResourceBar.template.sheetContent1, "", "A barra genérica não deve exibir rótulo");
const formulaTestActor = { system: { identity: { level: 4 }, attributes: { for: 3 }, combat: { mb: 2 }, skills: { athletics: { proficientLevel: 2 } } } };
assert.equal(evaluateNexusSkillFormula(formulaTestActor, "athletics", "{{attributes.for.value}} + ({{combat.mb * skills.athletics.proficientLevel}})"), 7, "A fórmula com interpolação em cada parcela deve calcular corretamente");
assert.equal(evaluateNexusSkillFormula(formulaTestActor, "athletics", "@FOR + (@MB*{{skills.athletics.proficientLevel}})"), 7, "Atalhos @FOR e @MB devem funcionar em fórmulas de perícia");
assert.equal(evaluateNexusSkillFormula(formulaTestActor, "athletics", "{{attributes.for.value + (combat.mb * skills.athletics.proficientLevel)}}"), 7, "A expressão completa entre chaves deve calcular corretamente");
assert.equal(evaluateNexusSkillFormula(formulaTestActor, "athletics", "força + (mb * proficiencia)"), 5, "O atalho de proficiência deve continuar aplicando apenas o sinal do nível");
assert.match(template, /data-skill-proficiency-toggle/, "O marcador deve expor o controle de alternância");
assert.match(actorSheetSkillListeners, /_setSkillProficientLevel\(skill\.key, nextLevel\)/, "O marcador deve atualizar a proficiência da perícia vinculada");
assert.match(sheetCode, /propertyValueInput\.dataset\.propertyKind = propertyType/, "O campo deve preservar o tipo real da propriedade");
assert.doesNotMatch(sheet, /skillValueMatch/, "O valor da perícia deve ser um campo armazenado, não um atalho para fórmula predefinida");
assert.ok(sheet.includes('propertyPath.match(/^skills\\.([a-zA-Z0-9_-]+)\\.formula$/)'), "O caminho explícito .formula também deve abrir o editor");
assert.doesNotMatch(sheet, /MB é calculado automaticamente pelo nível/);
assert.doesNotMatch(sheetCode, /data-property-value-hint/);
assert.match(sheet, /propertyFormulaMode \? \(storedExpression \?\? effectivePath\.formula \?\?/);
assert.match(propertyWriteService, /from "\.\/actor-property-writes\.js"/, "O escritor deve usar a fila central de gravação serializada");
assert.match(sheetListeners, /persist: async \(\{ id, path, value \}\) => serializeActorPropertyWrite\(sheet\.actor, async \(\) => \{/, "Edições de recursos devem compartilhar a mesma fila de persistência");
assert.match(sheet, /async _updateSystemValue\(input\) \{[\s\S]*?actorPropertyWriteService\.write\(this\.actor, path, value, kind\)/, "Campos de dados e sliders devem usar o serviço comum de gravação");
assert.match(sheet, /async _setSkillProficientLevel\(skillKey, rawLevel\) \{[\s\S]*?actorPropertyWriteService\.write\(/, "Alterações de proficiência devem usar o serviço comum de gravação");
assert.match(sheet, /action\?\.type === "update"[\s\S]*?return serializeActorPropertyWrite\(this\.actor/, "Actions de interação também devem serializar alterações de propriedades");
assert.match(sheetListeners, /data-config-current-value[\s\S]*?serializeActorPropertyWrite\(sheet\.actor/, "Valores de recursos no Inspector devem compartilhar a fila");
assert.match(actorAliasListeners, /const bindSerialized = \(selector, eventName, handler\)/,
  "Mutations do editor de aliases devem passar pelo binder serializado");
for (const selector of ["[data-alias-create]", "[data-native-property-field]", "[data-native-property-reset]", "[data-alias-field]", "[data-alias-copy]", "[data-alias-reset]", "[data-alias-delete]"]) {
  assert.ok(actorAliasListeners.includes(`bindSerialized("${selector}"`),
    `A operação ${selector} deve compartilhar a fila de gravação do Actor`);
}
assert.doesNotMatch(sheetListeners, /propertyExpressionQueues = new WeakMap/, "A fila não deve serializar apenas fórmulas e deixar valores manuais concorrentes");
assert.match(actorPropertyWrites, /Falha ao salvar uma propriedade do Actor/, "Falhas de autosave devem ser registradas e notificadas");
assert.match(propertyWriteService, /writePropertyExpressionInQueue\(actor, path, String\(value\)\)/,
  "formula writes must join the existing Actor transaction instead of nesting the write queue");
assert.ok(sheet.includes('skills.${legacyProficiency[1]}.proficientLevel'), "O caminho legado de proficiência deve depender do nível numérico persistido");
assert.doesNotMatch(sheetCode, /propertyValueInput\.type = "number"/, "O campo não deve bloquear expressões por usar input numérico");
assert.match(sheetCode, /const inputValue = skillFormulaMode \? skillFormula[\s\S]*?propertyFormulaMode \? \(storedExpression \?\? effectivePath\.formula \?\?/, "O editor deve exibir apenas expressões salvas manualmente, sem preencher fórmulas padrão");
assert.match(sheetCode, /skillProficiencyLevel: skillProficiency\?\.proficientLevel/, "Cards devem observar o nível numérico da perícia");
assert.match(template, /component\.proficiencyIcon/, "O ícone do card deve refletir dinamicamente o nível de proficiência");
assert.match(actorSheetSkillListeners, /event\.shiftKey \? -1 : 1/, "Shift+clique deve reduzir o nível de proficiência");
assert.match(actorSheetSkillListeners, /event\.altKey \? 0/, "Alt+clique deve redefinir a proficiência");
assert.match(template, /skill\.formatted/, "O valor calculado da perícia deve permanecer visível sem rolagem");
assert.match(css, /nexus-skill-proficiency-toggle/, "O marcador deve possuir estilo circular próprio");


// Behavior representation rules and event-driven formula refresh.
const expressionValues = { level: 5, mb: 3, "identity.level": 5 };
const resolveExpressionValue = key => expressionValues[key];
assert.equal(evaluateNexusFormula("level % 2", resolveExpressionValue), 1, "O operador módulo deve calcular o resto");
assert.equal(evaluateNexusExpression("min(5, ceil(4 / 2))", () => undefined), 2, "Funções matemáticas seguras devem funcionar nas fórmulas");
assert.equal(evaluateNexusExpression("if(5 <= 6, 'd8', 'd10')", () => undefined), "d8", "A função if deve permitir fórmulas condicionais seguras");
assert.equal(getNexusDefaultSkillFormula("athletics"), "", "Perícias não devem receber fórmulas globais predefinidas");
assert.equal(getNexusSkillRows(formulaTestActor).find(skill => skill.key === "athletics")?.formula, "", "A fórmula da perícia deve permanecer vazia até ser definida manualmente");
assert.equal(getNexusSkillRows(formulaTestActor).find(skill => skill.key === "athletics")?.value, 0, "Perícias sem valor ou fórmula explícitos não recebem cálculo padrão");
assert.equal(evaluateNexusFormula("@level + @mb", resolveExpressionValue), 8, "Referências com @ devem funcionar nas fórmulas do editor");
assert.equal(evaluateNexusCondition("@level > @mb", resolveExpressionValue), true, "Referências com @ devem funcionar nas condições");
assert.equal(evaluateNexusCondition("{{@level}} >= 5", resolveExpressionValue), true, "Referências entre chaves devem funcionar dentro de comparações");
assert.equal(evaluateNexusCondition("{{@level >= 5}}", resolveExpressionValue), true, "Expressões completas entre chaves devem funcionar nas condições");
assert.equal(evaluateNexusCondition("level > mb", resolveExpressionValue), true, "Condições devem aceitar comparações numéricas");
assert.equal(evaluateNexusCondition("(level + mb) >= 8", resolveExpressionValue), true, "Comparações devem respeitar parênteses e precedência");
assert.equal(evaluateNexusCondition("level < mb", resolveExpressionValue), false);
assert.equal(evaluateNexusCondition("level / 0 > mb", resolveExpressionValue), null, "Condições inválidas devem falhar com segurança");

const representationComponent = {
  id: "representation-card",
  representation: {
    enabled: true,
    sourcePath: "identity.level",
    rules: [{ id: "rule-1", condition: "level > mb", icon: "✦", label: "Superior", output: "level + mb" }]
  }
};
const representationResult = evaluateComponentRepresentation(representationComponent.representation, resolveExpressionValue);
assert.equal(representationResult.active, true);
assert.equal(representationResult.sourceValue, 5);
assert.equal(representationResult.value, 8);
assert.equal(representationResult.icon, "✦");
assert.equal(normalizeComponentRepresentation({ rules: [{}] }).rules[0].name, "Regra 1");
const mixedRepresentation = evaluateComponentRepresentation({
  enabled: true, sourcePath: "identity.level",
  rules: [{ name: "Nível avançado", condition: "{{@level}} >= 5", content: "Nível {{@level}} (@level) · total {{@level + @mb}}" }]
}, resolveExpressionValue);
assert.equal(mixedRepresentation?.content, "Nível 5 (5) · total 8", "O conteúdo deve aceitar referências com chaves, @ simples e fórmulas");
const truthyRepresentation = evaluateComponentRepresentation({
  enabled: true, sourcePath: "identity.level",
  rules: [{ condition: "@level", content: "Ativo" }]
}, resolveExpressionValue);
assert.equal(truthyRepresentation?.content, "Ativo", "Uma referência direta pode ser usada como condição de presença");
assert.equal(evaluateComponentRepresentation({ ...representationComponent.representation, rules: [{ condition: "level < mb" }] }, resolveExpressionValue), null, "Sem regra compatível, a apresentação original deve permanecer");

// Dynamic proficiency presentation: every signed stage must select exactly its rule.
const proficiencyStages = [-2, -1, 0, 1, 2];
let currentProficiency = 0;
const resolveProficiency = key => key === "proficiency" ? currentProficiency : undefined;
const proficiencyPresentation = {
  enabled: true,
  sourcePath: "proficiency",
  rules: proficiencyStages.map(level => ({
    id: "stage-" + level,
    condition: "proficiency == " + level,
    content: "{{icon:fa-solid fa-star}} Estágio {{proficiency}}"
  }))
};
for (const level of proficiencyStages) {
  currentProficiency = level;
  const result = evaluateComponentRepresentation(proficiencyPresentation, resolveProficiency);
  assert.equal(result?.ruleId, "stage-" + level, "Cada nível de proficiência deve selecionar sua regra, inclusive valores negativos e zero");
  assert.equal(result?.content, "{{icon:fa-solid fa-star}} Estágio " + level, "O conteúdo da regra deve acompanhar o valor atual");
}

// A matching condition with an unresolved/empty interpolation must not hide
// the original property value or leave the card visually empty.
currentProficiency = 0;
const emptyInterpolationFallback = evaluateComponentRepresentation({
  enabled: true,
  sourcePath: "proficiency",
  rules: [{ id: "fallback", condition: "proficiency == 0", content: "{{missing.property}}" }]
}, resolveProficiency);
assert.equal(emptyInterpolationFallback?.content, "0", "Conteúdo vazio deve recuar para o valor da propriedade de origem");

// The selected presentation path must be retained when the component has no
// explicit dataPath, and virtual aliases must invalidate from their real source.
assert.match(sheet, /component\?\.dataPath \|\| presentation\?\.sourcePath \|\| COMPONENTS\[component\?\.type\]\?\.path/, "A fonte explícita da regra deve ser respeitada antes do caminho padrão");
assert.match(sheet, /binding\?\.sourcePath/, "Dependências virtuais devem observar seu caminho persistido real");
assert.match(sheet, /persistedLayouts/, "A persistência deve atualizar o snapshot em memória com o merge consolidado");


const representationDraft = { id: "representation-editor", representation: { enabled: false, sourcePath: "", rules: [] }, interactions: [] };
applyInteractionEditorCommand(representationDraft, "add-representation-rule", { interactionId: representationDraft.id });
assert.equal(representationDraft.representation.rules.length, 1);
applyInteractionEditorChange(representationDraft, { scope: "representation", interactionId: representationDraft.id, field: "enabled" }, true);
applyInteractionEditorChange(representationDraft, { scope: "representation", interactionId: representationDraft.id, field: "sourcePath" }, "{{identity.level}}");
applyInteractionEditorChange(representationDraft, { scope: "representationRule", interactionId: representationDraft.id, ruleIndex: 0, field: "condition" }, "level > mb");
applyInteractionEditorChange(representationDraft, { scope: "representationRule", interactionId: representationDraft.id, ruleIndex: 0, field: "output" }, "level + mb");
assert.equal(representationDraft.representation.enabled, true);
assert.equal(representationDraft.representation.sourcePath, "identity.level");
assert.equal(representationDraft.representation.rules[0].condition, "level > mb");
assert.equal(representationDraft.representation.rules[0].name, "Regra 1");
applyInteractionEditorChange(representationDraft, { scope: "propertyPresentationRule", ruleIndex: 0, field: "name" }, "Minha regra");
assert.equal(representationDraft.propertyPresentation.rules[0].name, "Minha regra");
applyInteractionEditorCommand(representationDraft, "add-property-rule", { sourcePath: "identity.level" });
applyInteractionEditorCommand(representationDraft, "move-property-rule", { ruleIndex: 1, direction: -1 });
assert.equal(representationDraft.propertyPresentation.rules[0].name, "Regra 2", "A ordem das regras deve ser editável e persistida");
assert.equal(representationDraft.representation.rules[0].output, "level + mb");
assert.match(interactions, /renderPropertyPresentationEditor/, "As regras de apresentação devem integrar o painel Propriedades");
assert.match(sheetCode, /Hooks\.on\("updateActor"/, "A atualização reativa deve responder a eventos reais do Actor");
assert.ok(sheetListeners.indexOf("const inspectorNamespace =") < sheetListeners.indexOf("$(document).on(`input${inspectorNamespace}`"), "O namespace do Inspector deve ser inicializado antes do primeiro listener delegado");
assert.ok(sheetListeners.indexOf("$(document).off(inspectorNamespace)") < sheetListeners.indexOf("$(document).on(`input${inspectorNamespace}`"), "Listeners antigos devem ser removidos antes do registro dos novos");
assert.equal((sheetListeners.match(/\$\(document\)\.off\(inspectorNamespace\)/g) ?? []).length, 1, "O namespace não deve ser limpo novamente depois de registrar o primeiro listener");
assert.ok(sheetListeners.includes("on(`input${inspectorNamespace}`"), "A edição do conteúdo das regras deve atualizar a prévia durante a digitação");
assert.ok(sheetListeners.includes("sheet._refreshBoundComponents?.()"), "A prévia das regras deve ser recalculada sem alterar propriedades do Actor");
assert.match(sheetCode, /_refreshRichExpressions\?\.\(refreshedComponentIds\)/, "Somente os componentes afetados devem reavaliar suas expressões");
assert.match(sheetCode, /_componentDependsOnActorChanges/, "A invalidação deve comparar as dependências com os caminhos alterados");
assert.match(actorSheetRendering, /nexusExpressionSource/, "O renderizador deve preservar a expressão original para reavaliação");
assert.match(template, /nexus-property-representation/, "Componentes devem renderizar a representação selecionada");
assert.match(template, /<span class="nexus-property-representation-value">\{\{component\.representationContent\}\}<\/span>/, "O template deve exibir o campo representationContent produzido pelo avaliador");
assert.doesNotMatch(template, /component\.representation(?:Value|Icon|Label)/, "O template não deve depender de campos de representação que não existem no contexto");
assert.match(sheet, /this\._renderRichMedia\(form\);\s*this\._refreshBoundComponents\(\);/, "A primeira renderização deve usar o mesmo atualizador das regras reativas");
assert.doesNotMatch(css, /font-size:\s*min\(var\(--nexus-component-font-size/, "O conteúdo não deve reduzir a fonte automaticamente conforme a dimensão do card");
assert.match(css, /\.nexus-property-representation-value\s*\{[^}]*font-size:1em;/s, "O texto da representação deve respeitar o tamanho tipográfico do conteúdo");
assert.match(css, /nexus-component\.has-representation/, "A representação deve substituir apenas a saída visual do componente");

 
// Group sharing: full card configuration, presentation rules and interactions survive export/import.
const sharedGroupFixture = {
  name: "Perícias",
  groupSettings: { backgroundColor: "#172331", borderColor: "#52647b", borderRadius: 12 },
  components: [
    { id: "old-1", type: "asset-text", x: 0, y: 0, w: 160, h: 44, text: "Atletismo", propertyPresentation: { enabled: true, sourcePath: "skills.athletics.value", rules: [{ condition: "@level > 2", content: "{{icon:fa-solid fa-star}} {{@level}}" }] }, interactions: [{ id: "flow-1", enabled: true, triggers: [{ event: "click" }], actions: [{ id: "action-1", type: "roll", config: { formula: "1d20" } }] }] },
    { id: "old-2", type: "asset-image", x: 170, y: 0, w: 80, h: 80, imageFit: "contain", imagePosition: "center" }
  ]
};
const sharedGroupCode = createNexusGroupShareCode(sharedGroupFixture);
assert.ok(sharedGroupCode.startsWith("NEXUS-GROUP/2"), "O código de grupo deve identificar o formato e sua versão");
const importedGroupFixture = parseNexusGroupShareCode(sharedGroupCode, ["asset-text", "asset-image"]);
assert.equal(importedGroupFixture.name, "Perícias");
assert.deepEqual(importedGroupFixture.groupSettings, sharedGroupFixture.groupSettings);
assert.equal(importedGroupFixture.components[0].propertyPresentation.rules[0].content, "{{icon:fa-solid fa-star}} {{@level}}");
assert.deepEqual(importedGroupFixture.components[0].interactions, sharedGroupFixture.components[0].interactions);
assert.equal(importedGroupFixture.components[1].imageFit, "contain");
assert.equal(Object.hasOwn(importedGroupFixture.components[0], "id"), false, "IDs antigos não devem ser reutilizados ao importar um grupo");
assert.ok(importedGroupFixture.components.every(component => typeof component.sourceId === "string" && component.sourceId), "Cada componente importado deve receber um sourceId estável");
assert.equal(importedGroupFixture.groups.length, 1, "Grupos sem árvore explícita devem receber um grupo raiz compatível");
assert.deepEqual(importedGroupFixture.groups[0].componentIds, ["old-1", "old-2"], "O grupo raiz legado deve manter todos os componentes");
const legacyGroupCode = "NEXUS-GROUP/1\n" + JSON.stringify({
  format: "nexus-group", version: 1, name: "Grupo legado",
  components: [{ id: "legacy-a", type: "asset-text", x: 0, y: 0, w: 120, h: 40 }]
});
const legacyGroup = parseNexusGroupShareCode(legacyGroupCode, ["asset-text"]);
assert.equal(legacyGroup.groups[0].name, "Grupo legado");
assert.deepEqual(legacyGroup.groups[0].componentIds, ["legacy-a"], "NEXUS-GROUP/1 deve criar vínculo de membro válido");
const plainGroupJson = sharedGroupCode.slice("NEXUS-GROUP/2\n".length);
const importedPlainJson = parseNexusGroupShareCode(plainGroupJson, ["asset-text", "asset-image"]);
assert.equal(importedPlainJson.groups.length, 1, "JSON puro deve manter a estrutura de grupo");
assert.deepEqual(importedPlainJson.groups[0].componentIds, ["old-1", "old-2"], "JSON puro deve preservar todos os vínculos");
assert.throws(() => parseNexusGroupShareCode(sharedGroupCode, ["asset-text"]), /não está disponível/, "Tipos de componentes desconhecidos devem ser rejeitados");
assert.throws(() => parseNexusGroupShareCode('NEXUS-GROUP/1\\n{"format":"nexus-group","version":2,"components":[]}', ["asset-text"]), /versão de compartilhamento/, "Versões de compartilhamento incompatíveis devem ser rejeitadas");
assert.match(sheet, /groups: imported\.groups/, "A importação deve persistir a hierarquia de subgrupos, não apenas os componentes");
assert.match(sheet, /_exportSavedGroupFile\(groupId\)/, "A Biblioteca deve exportar grupos como arquivo JSON");
assert.match(sheetListeners, /event\.ctrlKey \|\| event\.metaKey \|\| event\.shiftKey/, "A árvore de camadas deve permitir selecionar vários grupos completos");
assert.match(canvasInteractions, /if \(group && mod\)/, "O Canvas deve permitir selecionar grupos completos por modificador");
assert.match(sheetListeners, /sheet\._selectedGroupId=groupId;sheet\._setSelection\(html,sheet\._groupHierarchy/, "O duplo clique deve selecionar todos os descendentes do grupo correto");

// Property presentation v1.0.0.37.
assert.equal(evaluateNexusCondition("@level=5", resolveExpressionValue), true, "Single = must act as equality");
assert.equal(evaluateNexusCondition("@level==5", resolveExpressionValue), true, "Double == remains supported");
assert.match(interactions, /renderPropertyPresentationEditor/, "Presentation rules must live in the Properties editor");
assert.match(interactions, /propertyPresentationRule/, "Presentation rules must be persisted independently from interaction flows");
assert.match(interactions, /content: rule\?\.content === undefined/, "Unified content must preserve legacy output compatibility");
assert.match(sheetCode, /representationContent/, "Rendering must use a single mixed content field");
assert.match(sheet, /https\?:/, "URLs de mídia devem ser reconhecidas sem marcador explícito");
assert.ok(sheet.includes("standaloneIcon"), "Classes Font Awesome isoladas devem ser reconhecidas automaticamente");
assert.ok(sheet.includes("image.style[key] = rawValue"), "Tokens de imagem devem aceitar dimensões personalizadas seguras");
assert.ok(sheet.includes("is-media-only"), "Mídia isolada deve receber layout próprio para ocupar o card");
assert.match(css, /nexus-property-representation\.is-media-only \.nexus-property-representation-image/, "Imagens isoladas devem preencher o espaço disponível sem distorção");
assert.match(css, /font-size:min\(100cqw,100cqh\)/, "Ícones Font Awesome isolados devem acompanhar a menor dimensão interna do card");
assert.match(css, /\.nexus-property-representation\.is-media-only \.nexus-property-representation-image[\s\S]*?width:100%[\s\S]*?height:100%/, "Imagens isoladas devem preencher a área disponível preservando a proporção");
assert.match(css, /object-fit:contain/, "Imagens das representações devem preservar a proporção");
assert.match(template, /data-property-presentation-editor/, "The editor must be mounted in the Properties panel");
assert.match(template, /data-property-alias-conflicts/, "The Properties panel must expose ambiguity warnings");
assert.match(css, /nexus-component\.is-group-member,\.nexus-component\.is-group-member:hover/, "Grouped cards must share one rounded surface");
assert.ok(css.includes('.nexus-sheet[data-mode="play"] .nexus-component:not(.is-group-member)'), "A borda padrão deve permanecer visível fora do modo de aparência");
assert.ok(css.includes('border:1px solid var(--nexus-component-border,#52647b) !important;'), "A borda deve respeitar a cor personalizada e um fallback visível");
assert.ok(interactions.includes('nexus-property-presentation-rule-name'), "As regras devem permitir nomes próprios");
assert.ok(interactions.includes('move-property-rule'), "A ordem das regras deve ser editável");
const propertyEditorStart = interactions.indexOf("export function renderPropertyPresentationEditor(");
const propertyEditorEnd = interactions.indexOf("\n}", propertyEditorStart);
const propertyEditorSource = interactions.slice(propertyEditorStart, propertyEditorEnd);
assert.ok(!propertyEditorSource.includes("placeholder"), "O editor de regras não deve exibir placeholders");
assert.ok(sheetCode.includes('const presentation = component.propertyPresentation ?? component.representation'), "A atualização reativa deve observar as regras novas e legadas");


// v1.0.0.40 — expressão tipada, comparadores e contatos geométricos.
const values40={level:5,mb:3,label:"NEXUS",portrait:"systems/nexus/assets/portrait.webp"};
const resolver40=(key,options={})=>options.display?(key==="label"?"Nome exibido":values40[key]):values40[key];
assert.equal(evaluateNexusExpression("2 + 2 + 2",resolver40),6);
assert.equal(evaluateNexusExpression('"2" + "2" + "2"',resolver40),"222");
assert.equal(evaluateNexusExpression('"NEXUS" + " RPG"',resolver40),"NEXUS RPG");
assert.equal(evaluateNexusExpression("@label",resolver40),"Nome exibido");
assert.equal(evaluateNexusExpression("label",resolver40),"NEXUS");
assert.equal(evaluateNexusCondition("@level == 5",resolver40),true);
assert.equal(evaluateNexusCondition("{{level}} == 5",resolver40),true);
assert.equal(evaluateNexusCondition("5 = 5",resolver40),true);
assert.equal(evaluateNexusCondition("5 != 3",resolver40),true);
assert.equal(evaluateNexusCondition("5 > 3",resolver40),true);
assert.equal(evaluateNexusCondition("3 < 5",resolver40),true);
assert.equal(evaluateNexusCondition("5 >= 5",resolver40),true);
assert.equal(evaluateNexusCondition("5 <= 5",resolver40),true);
assert.equal(evaluateNexusCondition('"NEXUS" == "NEXUS"',resolver40),true);
assert.equal(evaluateNexusCondition('"NEXUS" != "RPG"',resolver40),true);
assert.equal(evaluateNexusFormula('"2" + "2"',resolver40),null);
const typed40=evaluateComponentRepresentation({enabled:true,sourcePath:"level",rules:[{condition:"{{level}} == 5",content:'Exibido: @label · bruto: {{label}} · soma: {{2 + 2 + 2}} · texto: {{"2" + "2" + "2"}} · {{image:@portrait}}'}]},resolver40);
assert.equal(typed40?.content,'Exibido: Nome exibido · bruto: NEXUS · soma: 6 · texto: 222 · {{image:systems/nexus/assets/portrait.webp}}');

const textSemantics40=evaluateComponentRepresentation({enabled:true,sourcePath:"level",rules:[{condition:"{{level}} == 5",content:'Literal: "1"+"1" · expressão textual: {{"1"+"1"}} · expressão numérica: {{1+1}} · literal repetido: "1"+"1"="1"+"1"'}]},resolver40);
assert.equal(textSemantics40?.content,'Literal: "1"+"1" · expressão textual: 11 · expressão numérica: 2 · literal repetido: "1"+"1"="1"+"1"',"Somente o conteúdo delimitado por chaves deve ser avaliado; texto fora delas permanece literal");
assert.equal(evaluateNexusExpression('{{"1"+"1"}}',resolver40),"11","Concatenação de strings entre chaves deve preservar o tipo textual");
assert.equal(evaluateNexusExpression('{{"texto"}}',resolver40),"texto","Expressões com literal textual entre chaves devem retornar a string sem aspas");
assert.equal(evaluateNexusExpression('"texto"',resolver40),"texto","Literais textuais entre aspas devem ser aceitos sem chaves");
assert.equal(evaluateNexusExpression("{{1+1}}",resolver40),2,"Soma de números entre chaves deve permanecer numérica");


assert.match(canvasGroups,/observeCanvasConnectedCorners/,"O renderer da .185 deve observar os contatos visuais dos componentes");
assert.ok(!sheetListeners.includes("persistInteractionEditor(control, null, { render: false, captureHistory: false })"),"Regras de apresentação não devem gravar a cada tecla e interromper a digitação");
assert.ok(!sheetListeners.includes("capturedInteractionInputHistory"),"O histórico de edição de regras não deve ser capturado a cada tecla");
assert.ok(sheet.includes("async _writeLayouts(layouts, active, { render = true } = {})"), "A supressão de renderização deve ser opcional para não afetar outros comandos");
assert.ok(sheetListeners.includes("await sheet._writeLayouts(layouts, active, { render: false })"), "Editar fluxos e condições deve salvar sem renderização integral da ficha");
assert.ok(sheet.includes("labelSuffix") && sheet.includes("NON_ROLL_PROPERTY_SUFFIXES.has(labelSuffix)"), "Rótulos genéricos também devem ser excluídos dos atalhos");

assert.ok(sheetListeners.includes("render: !isPresentationField"), "Alterações de condição e conteúdo não devem reconstruir o editor");
assert.doesNotMatch(sheetListeners, /pendingPropertyValueSaves/, "Valores de propriedades não devem ser salvos por debounce durante a digitação");
assert.doesNotMatch(sheetListeners, /baseModifierPath/, "O Inspector deve permitir valores manuais para MB como qualquer outra propriedade");
assert.doesNotMatch(sheet, /formulaEditable: true/, "O Core não deve marcar propriedades mecânicas com fórmulas predefinidas");
assert.match(propertyWriteService, /if \(typeof existingExpression === "string"\)[\s\S]*?writePropertyExpressionInQueue\(actor, path, null\)/, "A fórmula anterior deve ser removida somente após a gravação do novo valor");
assert.match(propertyWriteService, /quotedValue = evaluateExpression\(trimmedValue/, "Literais textuais entre aspas devem ser interpretados pelo motor seguro");
assert.match(sheet, /addPropertyFormulaDependencies\(component\.dataPath\)/, "Dependências de propriedades devem vir de fórmulas explicitamente configuradas");
assert.match(sheet, /scanExpressions\(component\)/, "Expressões dos cards devem registrar suas dependências atuais");
assert.match(sheet, /for \(const dependency of \[\.\.\.dependencies\]\) addPropertyFormulaDependencies\(dependency\)/, "Cards devem acompanhar dependências transitivas de propriedades com fórmula");
assert.doesNotMatch(sheet, /Perícias sem fórmula manual devem atualizar quando o MB mudar/, "O Core não deve impor dependências mecânicas a propriedades sem fórmula");
assert.doesNotMatch(sheet, /getNexusDefaultSkillFormula|getNexusDefaultPropertyFormula/, "A ficha não deve consultar fórmulas padrão globais");
assert.match(propertyWriteService, /kind === "number"[\s\S]*String\(value\)\.trim\(\) === ""\) value = 0/, "Valores numéricos vazios devem ser aceitos como zero");
assert.match(propertyWriteService, /kind === "string"/, "Expressões devem validar o resultado de acordo com o tipo textual");
assert.match(template, /<small data-component-property-name/, "O nome da propriedade deve aparecer como indicador discreto abaixo do caminho");
assert.match(template, /data-property-value-label>Valor:/, "O campo editável deve usar o rótulo compacto Valor");
assert.match(css, /nexus-data-binding-inline/, "O vínculo deve usar o layout compacto de nome e caminho");
assert.match(propertyWriteService, /String\(value\)\.trim\(\) === ""\) value = 0/, "Campos numéricos vazios devem ser persistidos como zero");
assert.ok(propertyValueListeners.includes("$(document).on(`input${inspectorNamespace}`, \"[data-property-value]\""), "O editor deve receber eventos depois de ser movido para a janela flutuante");
assert.ok(propertyValueListeners.includes("$(document).on(`change${inspectorNamespace}`, \"[data-property-value]\""), "O salvamento de propriedades deve ser delegado ao documento");
assert.match(propertyWriteService, /serializeActorPropertyWrite\(actor, async \(\) => \{/ , "Escritas de propriedades devem compartilhar a fila por Actor");
assert.match(sheet, /_refreshBoundComponentsSafely\(changes = null, previewValues = null\)[\s\S]*?catch \(error\)[\s\S]*?A gravação foi concluída/, "Falhas de atualização visual não devem ser reportadas como falhas de persistência");
assert.ok(propertyValueListeners.includes("sheet._refreshBoundComponentsSafely()"), "O Inspector deve atualizar prévias sem confundir falhas visuais com falhas de gravação");
assert.match(sheetListeners, /persist: async \(\{ id, path, value \}\) => serializeActorPropertyWrite\(sheet\.actor, async \(\) => \{/, "Persistência de recursos deve ser serializada por Actor");
assert.match(sheetListeners, /rollback: \(\) => sheet\._refreshBoundComponentsSafely\(\)/, "Falhas de persistência devem restaurar a visualização canônica");
assert.ok(sheetListeners.includes("$(document).on(`change${inspectorNamespace}`, \"[data-config-current-value], [data-config-max-value]\""), "PV/PM/PE atuais e máximos devem salvar também na janela flutuante");
assert.ok(sheetListeners.includes("isSheetOwnedControl(input)"), "Eventos globais devem ser isolados à ficha e às suas janelas");
assert.ok(sheetListeners.includes("resourceValueEditor.schedule(input"), "Valores de recursos devem atualizar a prévia durante a digitação sem Enter");
assert.ok(sheet.includes("RESERVED_ROLL_ALIAS_TOKENS") && sheet.includes("NON_ROLL_PROPERTY_SUFFIXES"), "Identificadores genéricos não devem virar atalhos de rolagem");
assert.ok(sheet.includes("byDisplay") && sheet.includes("targets.size === 1"), "Atalhos repetidos para o mesmo caminho não devem gerar ambiguidade falsa");
assert.match(css, /\.nexus-resize\.nw \{ left:-9px; top:-9px;/, "A alça noroeste não deve cobrir a borda superior esquerda do card");



assert.ok(sheet.includes("new foundry.data.operators.ForcedDeletion()"),"A migração das perícias deve usar o operador de remoção do Foundry V14");
assert.ok(![".-=proficient",".-=proficiency",".-=opposed","skills.-="].some(token=>sheet.includes(token)),"A migração das perícias não deve usar mais a sintaxe legada -= do Foundry");

const formulaSkillActor = { system: { identity: { level: 4 }, attributes: { for: 4 }, progression: { mb: { value: 2 } }, skills: { athletics: { proficientLevel: -1, formula: "{{força+(mb*proficiencia)}}", description: "Descrição personalizada de Atletismo." } } } };
const formulaAthletics = getNexusSkillRows(formulaSkillActor).find(skill => skill.key === "athletics");
assert.equal(formulaAthletics.value, 2);
assert.equal(formulaAthletics.description, "Descrição personalizada de Atletismo.");
assert.equal(evaluateNexusSkillFormula(formulaSkillActor, "athletics", "força + (mb * proficiencia)"), 2);
assert.equal(evaluateNexusSkillFormula(formulaSkillActor, "athletics", "força / 0"), null);
const fullPathSkillFormula = "{{attributes.for.value + (combat.mb * sign(skills.athletics.proficientLevel))}}";
assert.equal(evaluateNexusSkillFormula(formulaSkillActor, "athletics", fullPathSkillFormula), 2, "Fórmulas de perícia devem resolver caminhos completos e funções matemáticas");
formulaSkillActor.system.skills.athletics.formula = fullPathSkillFormula;
assert.equal(getNexusSkillRows(formulaSkillActor).find(skill => skill.key === "athletics").value, 2, "O valor exibido da perícia deve usar a fórmula validada no Inspector");
formulaSkillActor.system.skills.athletics.proficientLevel = 1;
assert.equal(evaluateNexusSkillFormula(formulaSkillActor, "athletics", fullPathSkillFormula), 6, "O sinal da proficiência deve alterar o bônus sem multiplicar sua magnitude");
assert.equal(evaluateNexusSkillFormula(formulaSkillActor, "athletics", "{{ceil(level / 2)}}"), 2, "Atalhos de nível devem funcionar em fórmulas de perícia");
const propertyPickerWithoutFormulaInternals = buildPropertyPickerCatalog();
assert.equal(propertyPickerWithoutFormulaInternals.entries.some(entry => entry.path === "skills.athletics.formula"), false, "A fórmula é configuração interna do Valor da perícia, não uma propriedade separada no seletor");
assert.equal(getNexusRulebookPropertyValue(formulaSkillActor, "skills.athletics.description").readOnly, false);
assert.equal(getNexusRulebookPropertyValue(formulaSkillActor, "skills.athletics.value").sourcePath, "skills.athletics.value");
assert.equal(getNexusRulebookPropertyValue(formulaSkillActor, "skills.athletics.formula").readOnly, false);
assert.equal(getNexusRulebookPropertyValue(formulaSkillActor, "skills.athletics.description").value, "Descrição personalizada de Atletismo.");
const modifierFlow = { interactions: [{ id: "modifier-flow", triggers: [{ event: "click", modifiers: ["ctrl", "shift"] }], actions: [{ type: "update", config: { path: "resources.pv.value", value: "1" } }] }] };
assert.equal(getTriggeredActions(modifierFlow, "click", { modifiers: ["shift", "ctrl"] }).length, 1);
assert.equal(getTriggeredActions(modifierFlow, "click", { modifiers: ["shift"] }).length, 0);
assert.equal(normalizeInteraction({ triggers: [{ event: "middleClick" }], actions: [] }).triggers[0].event, "middleClick");
assert.deepEqual(normalizeInteraction({ triggers: [{ event: "click", modifiers: ["alt", "shift", "invalid"] }], actions: [] }).triggers[0].modifiers, ["shift", "alt"]);
assert.doesNotMatch(interactions, /modifierOptions/, "O editor não deve oferecer um seletor genérico de modificadores");
assert.match(interactions, /nexus-interaction-keycap/, "Atalhos devem ser exibidos como teclas no próprio botão");
assert.match(interactions, /findInteractionShortcutConflicts/, "O editor deve identificar conflitos de atalhos no Canvas");
assert.match(interactions, /duplicate-flow/, "O editor deve permitir duplicar fluxos");
assert.match(interactions, /nexus-interaction-flow-name-input/, "O nome do comportamento deve ser editável diretamente no cartão");
assert.match(interactions, /nexus-interaction-flow-enabled/, "O estado ativo do fluxo deve ficar na barra de ferramentas");

assert.match(interactions, /nexus-interaction-action-order/, "Ações devem exibir sua ordem separada do título");
assert.doesNotMatch(interactions, /Todas \(E\)|Qualquer \(OU\)/, "A interface não deve expor o seletor Todas/Qualquer");
assert.match(interactions, /\["hold","Segurar"\]/, "O editor deve oferecer gatilho de pressionamento prolongado");
assert.match(interactions, /\["keyDown","Atalho personalizado"\]/, "O editor deve identificar atalhos personalizados");
assert.match(interactions, /data-interaction-media-preview|interactionMediaPreview/, "Valores de ações devem oferecer prévia de mídia");
const holdFlow = normalizeInteraction({ triggers: [{ event: "hold", durationMs: 850 }], actions: [{ type: "roll", config: { formula: "1d20" } }] });
assert.equal(holdFlow.triggers[0].durationMs, 850);
assert.equal(getTriggeredActions({ interactions: [holdFlow] }, "hold", { durationMs: 849 }).length, 0, "Segurar abaixo da duração configurada não deve disparar");
assert.equal(getTriggeredActions({ interactions: [holdFlow] }, "hold", { durationMs: 850 }).length, 1, "Segurar pelo tempo configurado deve disparar");
assert.equal(normalizeInteraction({ triggers: [{ event: "hold", durationMs: 9000 }] }).triggers[0].durationMs, 5000, "Duração de hold deve respeitar o limite superior");
assert.doesNotMatch(interactions, /nexus-interaction-group-help/, "A explicação removida não deve ser renderizada no editor de gatilhos");
assert.match(interactions, /clear-key/);
assert.match(canvasPlayInteractions, /middleClick/);
assert.match(canvasPlayInteractions, /pointerDown/);
assert.match(canvasPlayInteractions, /trigger\.event===\"hold\"/, "O Canvas deve agendar gatilhos de pressionamento prolongado");
assert.match(sheetCode, /getTriggeredActions, renderInteractionEditor/, "O listener da ficha deve receber as funções de interação que utiliza");
const capturedKeyFlow = normalizeInteraction({ triggers: [{ event: "keyDown", key: "k", modifiers: ["alt"] }], actions: [{ type: "roll", config: { formula: "1d20" } }] });
assert.equal(getTriggeredActions({ interactions: [capturedKeyFlow] }, "keyDown", { key: "K", modifiers: ["alt"] }).length, 1, "Gatilhos de teclado devem comparar tecla sem diferenciar maiúsculas");
assert.equal(getTriggeredActions({ interactions: [capturedKeyFlow] }, "keyDown", { key: "K", modifiers: ["ctrl"] }).length, 0, "Gatilhos de teclado devem exigir os modificadores configurados");
assert.match(interactions, /capture-key/, "O editor deve oferecer captura direta de tecla");
assert.match(interactions, /Atalho personalizado/, "O editor deve identificar atalhos de teclado personalizados");
assert.match(interactions, /nexus-interaction-keycap/, "O editor deve exibir a combinação capturada no próprio botão");
const keyboardOnlyComponent = { interactions: [{ enabled: true, triggers: [{ event: "keyDown", key: "k", modifiers: ["ctrl"] }], actions: [{ enabled: true, type: "roll", config: { formula: "1d20" } }] }] };
assert.equal(hasKeyboardInteraction(keyboardOnlyComponent), true, "Componentes com gatilho de teclado devem ser navegáveis por foco");
assert.equal(hasKeyboardInteraction({ interactions: [{ triggers: [{ event: "focus" }], actions: [{ type: "roll" }] }] }), true, "Componentes com gatilho de foco devem receber tabindex para executar o fluxo");
assert.equal(hasKeyboardInteraction({ interactions: [{ triggers: [{ event: "blur" }], actions: [{ type: "roll" }] }] }), true, "Componentes com gatilho de perda de foco devem receber tabindex para executar o fluxo");
assert.equal(hasKeyboardInteraction({ interactions: [{ triggers: [{ event: "keyDown", key: "" }], actions: [{ type: "roll" }] }] }), false, "Gatilho de teclado sem tecla definida não deve ficar ativo como atalho universal");
assert.equal(getTriggeredActions({ interactions: [{ triggers: [{ event: "keyDown", key: "" }], actions: [{ type: "roll" }] }] }, "keyDown", { key: "x" }).length, 0, "Gatilhos de teclado sem tecla configurada devem ser ignorados");
assert.match(canvasPlayInteractions, /card\.focus\?\.\(\{preventScroll:true\}\)/, "Clicar em componente com atalho deve dar foco para receber a tecla");
assert.match(canvasPlayInteractions, /event\.repeat/, "Segurar uma tecla não deve repetir a ação em sequência");
assert.match(template, /component\.isInteractive/, "Componentes com gatilho de teclado devem receber foco por teclado");
assert.match(sheetListeners, /capturedModifiers/, "A captura deve salvar os modificadores junto da tecla");
assert.match(sheetListeners, /renderInteractionMediaPreview/, "A prévia de mídia deve atualizar enquanto o valor é editado");
assert.match(template, /data-component-media-preview[\s\S]*data-property-alias-conflicts/, "A prévia principal deve ficar logo abaixo do campo de valor e antes das regras");
assert.match(actorSheetRendering, /renderFontAwesomeTokens/, "Tokens de classes Font Awesome devem ser renderizados como elementos de ícone");
const mediaModule = await readFile(new URL("../scripts/sheets/actor-sheet-media.js", import.meta.url), "utf8");
assert.ok(mediaModule.includes("duotone)\\s+fa-"), "O parser de Font Awesome deve usar espaço em branco real entre as classes");
assert.match(actorSheetRendering, /createMedia\(token,token,false,"auto"\)/, "URLs de mídia coladas diretamente devem ser incorporadas automaticamente");
assert.match(template, /<small data-component-property-name/, "O nome da propriedade deve ser um indicador pequeno abaixo do caminho");
assert.doesNotMatch(canvasGroupRendering, /nexus-group-handle|data-group-handle/, "Grupos não devem renderizar alças ou cabeçalhos que consumam espaço");
assert.doesNotMatch(canvasInteractions, /data-group-handle/, "A seleção de grupos não deve depender de alças visuais");
assert.match(canvasGroupRendering, /buildGroupHierarchy/, "As superfícies devem respeitar a hierarquia de grupos");
assert.match(canvasInteractions, /membersByGroupId = new Map\(\)/,
  "O controlador da versão 1.0.0.185 deve construir seu índice local de membros por grupo.");
assert.match(canvasGroupRendering, /hierarchy\.descendants\.get\(String\(group\.id\)\)/,
  "Movimentar um grupo deve incluir todos os descendentes calculados pela hierarquia canônica.");

assert.match(canvasPlayInteractions, /focusin/);
assert.match(canvasPlayInteractions, /getTriggeredActions\(component,name,context\)/, "A execução deve consultar os gatilhos atuais e aplicar filtros de deduplicação");
assert.match(template, /<textarea rows="1" data-property-value/);
assert.match(sheetCode, /skillFormulaMode/);
assert.match(sheet, /valueLabel\.textContent = "Valor"/);
assert.doesNotMatch(sheet, /Fórmula da perícia|Fórmula da propriedade|Valor\/Conteúdo da propriedade/);
assert.doesNotMatch(propertyPickerView, /Valor atual:|nexus-property-option-value/);
assert.match(propertyPickerView, /canonicalQuery/);
assert.match(sheetListeners, /normalizeNexusPropertyPath\(rawPath\)/);
assert.match(template, /Caminho da propriedade/);
assert.match(propertyWriteService, /const skillFormulaMatch = path\.match/);
assert.match(propertyWriteService, /evaluateSkillFormula\(actor, skillFormulaMatch\[1\], String\(value\)\)/);
assert.match(propertyWriteService, /runtime\.resolve\(actor, resolveFormulaIdentifier\(identifier\), 1\)\.value/);
assert.match(propertyValueListeners, /\$\(document\)\.on\(`input\$\{inspectorNamespace\}`, "\[data-property-value\]"/);
assert.match(css, /max-height:\s*none !important/);
assert.match(css, /overflow-y:\s*hidden !important/);
assert.match(propertyValueListeners, /Math\.min\(input\.scrollHeight, maxHeight\)/);
assert.match(propertyValueListeners, /input\.scrollHeight > maxHeight \? "auto" : "hidden"/);
assert.match(css, /nexus-property-option-name[\s\S]*nexus-property-option-path/, "O seletor deve exibir somente nome e caminho");
assert.doesNotMatch(css, /1\.0\.0\.56 — layout isolado/, "O CSS antigo do buscador deve ser removido");

assert.match(sheet, /propertyExpressions/, "O resolvedor deve avaliar expressões persistidas por propriedade");
assert.ok(sheet.includes('flags.nexus.propertyExpressions'), "Expressões persistidas devem invalidar componentes dependentes");
assert.doesNotMatch(sheet, /dependencies\.add\("identity\.level"\)/, "O Core não deve impor atualização por nível a propriedades sem fórmula");
assert.match(sheet, /addExpression\(formula\)/, "Referências de fórmulas explícitas devem determinar as dependências dinâmicas");
assert.match(actorPropertyWrites, /setFlag\("nexus", "propertyExpressions"/, "Expressões devem ser persistidas nas flags do ator");
assert.ok(propertyWriteService.includes("evaluateExpression(expression[1].trim()"), "O salvamento deve validar expressões antes de persistir");
assert.match(canvasInteractions, /preDeleteToken/, "A exclusão de tokens deve ser protegida enquanto os painéis estiverem abertos");
assert.match(canvasInteractions, /hasDirectlyActiveToken/, "Tokens controlados devem continuar podendo ser excluídos diretamente");
assert.match(canvasInteractions, /editorPanelsOpen/, "A proteção de teclado deve considerar todos os painéis abertos");
assert.match(canvasInteractions, /editorPanelsOpen && isTypingTarget/, "Delete/Backspace em campos de texto não deve alcançar atalhos do canvas da cena");

assert.match(sheet, /is-group-related/, "Selecionar um componente deve destacar discretamente os demais membros do grupo");
assert.match(sheet, /this\._libraryAssetScope = "personal"/, "Salvar grupos deve direcionar a Biblioteca para Meus itens");
assert.match(template, /data-group-setting-block="layout"/, "O Inspector de grupo deve separar configurações de organização");
assert.match(template, /data-group-setting-block="section"/, "O Inspector deve apresentar opções específicas para Seções");
assert.match(sheet, /data-group-member-count/, "O Inspector deve resumir a quantidade de membros e subgrupos");
assert.match(canvasGroupRendering, /is-group-related/, "O renderizador canônico deve limpar os estados visuais temporários de grupo");
assert.match(canvasGroupRendering, /nexus-group-heading/, "Seções devem renderizar cabeçalho no Canvas");
assert.match(css, /\.nexus-component\.is-group-related/, "Membros relacionados devem usar destaque sutil");
assert.match(css, /\.nexus-group-inspector-block/, "O Inspector de grupos deve usar blocos visuais organizados");


// Full-library backup round-trip covers every Library section and keeps data inert.
{
  const backup = createNexusLibraryBackup({
    name: "Biblioteca de teste",
    components: [{ id: "saved-card", label: "Card pessoal", type: "custom-card", settings: { customLabel: "Card pessoal", text: "Texto" } }],
    groups: [{
      name: "Grupo salvo",
      groupSettings: { backgroundColor: "#223344" },
      components: [{ sourceId: "member-a", type: "custom-card", x: 0, y: 0, w: 120, h: 60 }],
      groups: [{ id: "root", name: "Grupo salvo", parentGroupId: "", componentIds: ["member-a"] }]
    }],
    layouts: [{
      name: "Layout salvo",
      layout: { name: "Layout salvo", width: 900, height: 700, components: [{ id: "cmp-a", type: "custom-card", x: 10, y: 20, w: 120, h: 60 }], groups: [], links: [] }
    }],
    assets: [{ key: "asset-test", type: "custom-card", label: "Asset de teste", template: { customLabel: "Teste" } }],
    themes: { "tema-teste": { canvasColor: "#111111", cardColor: "#222222", accentColor: "#333333", highlightColor: "#444444", buttonColor: "#555555" } },
    flows: [{ id: "flow-test", name: "Fluxo teste", flow: { name: "Fluxo teste", triggers: [], conditions: [], actions: [] } }]
  }, ["custom-card"]);
  const parsed = parseNexusLibraryBackup(backup, ["custom-card"]);
  assert.equal(parsed.name, "Biblioteca de teste");
  assert.equal(parsed.collections.components[0].label, "Card pessoal");
  assert.equal(parsed.collections.groups[0].groups[0].componentIds[0], "member-a");
  assert.equal(parsed.collections.layouts[0].layout.width, 900);
  assert.equal(parsed.collections.assets[0].key, "asset-test");
  assert.equal(parsed.collections.themes["tema-teste"].canvasColor, "#111111");
  assert.equal(parsed.collections.flows[0].id, "flow-test");
  assert.throws(() => parseNexusLibraryBackup(backup.replace("nexus-library", "other-library"), ["custom-card"]));
}


// A single primary pointer gesture must not execute one flow twice when that
// flow listens to both pointerDown and click. Independent click flows remain active.
{
  const component = {
    id: "gesture-card",
    interactions: [
      {
        id: "shared-flow",
        enabled: true,
        triggers: [{ id: "down", event: "pointerDown" }, { id: "click", event: "click" }],
        conditions: [],
        actions: [{ id: "shared-action", type: "execute", enabled: true, config: { operation: "notify", message: "once" } }]
      },
      {
        id: "click-only-flow",
        enabled: true,
        triggers: [{ id: "click-only", event: "click" }],
        conditions: [],
        actions: [{ id: "click-only-action", type: "execute", enabled: true, config: { operation: "notify", message: "click" } }]
      }
    ]
  };
  const pointerActions = getTriggeredActions(component, "pointerDown");
  const skipInteractionIds = [...new Set(pointerActions.map(action => action.interactionId))];
  assert.deepEqual(skipInteractionIds, ["shared-flow"]);
  assert.deepEqual(getTriggeredActions(component, "click", { skipInteractionIds }).map(action => action.interactionId), ["click-only-flow"]);
  const executed = [];
  await executeTriggeredActions(component, "click", async action => executed.push(action.id), { skipInteractionIds });
  assert.deepEqual(executed, ["click-only-action"]);
}


// Listener scope regression tests: all registered listeners must be removed together.
{
  const scope = createListenerScope();
  const target = new EventTarget();
  let calls = 0;
  assert.equal(scope.listen(target, "nexus-test", () => calls++), true);
  target.dispatchEvent(new Event("nexus-test"));
  assert.equal(calls, 1, "A listener must run before its scope is aborted");
  scope.abort();
  assert.equal(scope.aborted, true);
  target.dispatchEvent(new Event("nexus-test"));
  assert.equal(calls, 1, "Aborting the scope must remove its listeners");
  assert.equal(scope.listen(target, "nexus-test", () => calls++), false, "An aborted scope must reject new listeners");
  scope.abort();
  assert.equal(calls, 1, "Aborting an already aborted scope must be safe");
}


// Actor property writes must execute sequentially per Actor.
{
  const actor = {};
  const order = [];
  let releaseFirst;
  const firstGate = new Promise(resolve => { releaseFirst = resolve; });
  let signalStarted;
  const started = new Promise(resolve => { signalStarted = resolve; });
  const first = serializeActorPropertyWrite(actor, async () => {
    order.push("first-start");
    signalStarted();
    await firstGate;
    order.push("first-end");
  });
  const second = serializeActorPropertyWrite(actor, async () => {
    order.push("second");
  });
  await started;
  assert.deepEqual(order, ["first-start"], "A segunda gravação deve aguardar a primeira");
  releaseFirst();
  await Promise.all([first, second]);
  assert.deepEqual(order, ["first-start", "first-end", "second"], "As gravações devem preservar a ordem por Actor");

  let releaseActorWrite;
  const actorWriteGate = new Promise(resolve => { releaseActorWrite = resolve; });
  let actorWriteStarted;
  const actorStarted = new Promise(resolve => { actorWriteStarted = resolve; });
  const actorOne = {};
  const actorTwo = {};
  const independent = [];
  const blocked = serializeActorPropertyWrite(actorOne, async () => {
    independent.push("actor-one-start");
    actorWriteStarted();
    await actorWriteGate;
    independent.push("actor-one-end");
  });
  const queued = serializeActorPropertyWrite(actorOne, async () => independent.push("actor-one-next"));
  const parallel = serializeActorPropertyWrite(actorTwo, async () => independent.push("actor-two"));
  await actorStarted;
  await parallel;
  assert.deepEqual(independent, ["actor-one-start", "actor-two"], "A fila de um Actor não deve bloquear outro Actor");
  releaseActorWrite();
  await Promise.all([blocked, queued]);
  assert.deepEqual(independent, ["actor-one-start", "actor-two", "actor-one-end", "actor-one-next"]);

  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    await assert.rejects(serializeActorPropertyWrite(actorOne, async () => { throw new Error("simulated write failure"); }));
    let recovered = false;
    await serializeActorPropertyWrite(actorOne, async () => { recovered = true; });
    assert.equal(recovered, true, "Uma falha não pode bloquear gravações posteriores");
  } finally {
    console.error = originalConsoleError;
  }
}


// Media source classification is shared by sheet previews and token rendering.
{
  assert.equal(isMediaSource("https://cdn.example.test/file?id=123"), true, "Signed HTTP URLs may omit a visible extension");
  assert.equal(isMediaSource("portraits/hero.webp"), true, "Local image paths with supported extensions are accepted");
  assert.equal(isMediaSource("{{identity.portrait}}"), false, "Unresolved property expressions are not media sources");
  assert.equal(isMediaSource("javascript:alert(1)"), false, "Executable schemes are not media sources");
  assert.equal(isImageSource("portraits/hero.webp"), true);
  assert.equal(isVideoSource("movies/scene.webm"), true);
  assert.equal(isAudioSource("audio/theme.ogg"), true);
  assert.equal(isUsableTokenSource(DEFAULT_FOUNDRY_TOKEN_IMAGE), false, "The generic Foundry silhouette is not a custom token image");
  assert.equal(isUsableTokenSource("portraits/hero.webp"), true);
}


// Property picker UI must stay isolated from the general Actor sheet listener.
assert.match(sheetListeners, /activateActorPropertyPickerListeners\(sheet, inspectorNamespace/, "A ficha deve delegar o autocomplete de propriedades ao módulo especializado");
assert.match(actorPropertyPickerListeners, /data-property-path-option/, "O módulo especializado deve manter a seleção de caminhos");
assert.match(actorPropertyPickerListeners, /buildPropertyPickerCatalog/, "O catálogo de propriedades deve ser injetado no controlador");

assert.match(sheetListeners, /activateActorAliasListeners/, "A ficha deve delegar a gestão de aliases ao controlador especializado");
assert.match(sheetListeners, /activateActorSheetSkillListeners\(sheet, html, dependencies\)/,
  "A ficha deve delegar eventos de perícia e proficiência ao controlador especializado");

assert.match(sheetListeners, /activateActorSheetResourceListeners\(sheet, html, dependencies\)/,
  "A ficha deve delegar controles de recursos ao controlador especializado");
for (const selector of ["[data-resource-slider]", ".nexus-sheet-resource-track", ".nexus-asset-meter-track"]) {
  assert.ok(actorSheetResourceListeners.includes(selector), `O controlador de recursos deve manter ${selector}`);
}
assert.match(actorSheetResourceListeners, /await sheet\._updateSystemValue\(input\)/,
  "A persistência dos sliders deve continuar centralizada na ficha");

{
  const handlers = new Map();
  const fakeHtml = { find(selector) { return { on(eventName, callback) { handlers.set(`${selector}:${eventName}`, callback); return this; } }; } };
  const calls = [];
  const fakeSheet = {
    actor: {}, _mode: "play",
    _rollSkill: key => calls.push(["roll", key]),
    _setSkillProficientLevel: async (key, level) => calls.push(["skill-level", key, level]),
    _setProficiencyLevel: (id, level) => calls.push(["component-level", id, level]),
    _runComponentAction: async (id, eventName) => calls.push(["component-action", id, eventName])
  };
  activateActorSheetSkillListeners(fakeSheet, fakeHtml, {
    NEXUS_SKILLS: [{ key: "athletics" }],
    getNexusSkillModifier: () => ({ proficientLevel: 1 })
  });
  handlers.get("[data-skill-roll]:click")({
    currentTarget: { dataset: { skillRoll: "athletics" } },
    preventDefault() {}, stopPropagation() {}
  });
  await handlers.get("[data-skill-proficiency-toggle]:click")({
    currentTarget: { dataset: { skillProficiencyToggle: "athletics" }, closest: () => ({ dataset: { id: "component-1" } }) },
    altKey: false, shiftKey: true, preventDefault() {}, stopPropagation() {}
  });
  handlers.get("[data-proficiency-level]:click")({
    currentTarget: { dataset: { proficiencyLevel: "2" }, closest: () => ({ dataset: { id: "component-2" } }) },
    preventDefault() {}, stopPropagation() {}
  });
  assert.deepEqual(calls, [
    ["roll", "athletics"],
    ["skill-level", "athletics", 0],
    ["component-action", "component-1", "click"],
    ["component-level", "component-2", 2]
  ], "Os controles de perícia devem encaminhar rolagens e alterações aos métodos da ficha");
}
{
  const handlers = new Map();
  const fakeHtml = { find(selector) { return { on(eventName, callback) { handlers.set(`${selector}:${eventName}`, callback); return this; } }; } };
  const updates = [];
  const fakeSheet = { _mode: "play", _currentLayout: { components: [] }, _updateSystemValue: async input => updates.push(input.dataset.systemPath) };
  activateActorSheetResourceListeners(fakeSheet, fakeHtml, { clamp: (value, min, max) => Math.max(min, Math.min(max, value)), updateSheetResourcePreview: () => {} });
  await handlers.get("[data-resource-slider]:change")({ currentTarget: { dataset: { systemPath: "resources.pv.value" } } });
  assert.deepEqual(updates, ["resources.pv.value"], "O controlador de recursos deve delegar a persistência à ficha");
}
for (const selector of ["[data-skill-roll]", "[data-skill-proficient-level]", "[data-proficiency-level]", "[data-skill-proficiency-toggle]"]) {
  assert.ok(actorSheetSkillListeners.includes(selector), `O controlador de perícias deve manter ${selector}`);
}
assert.match(actorSheetSkillListeners, /const \{ NEXUS_SKILLS, getNexusSkillModifier \} = dependencies/,
  "O controlador de perícias deve receber explicitamente as dependências que utiliza");
assert.match(actorAliasListeners, /data-alias-copy/, "O controlador de aliases deve manter o fluxo de cópia");
assert.match(actorAliasListeners, /data-alias-reset/, "O controlador de aliases deve manter o fluxo de restauração");



// Actor alias key utilities share collision and safety rules across create/copy/rename.
{
  assert.equal(slugifyActorAlias("Força de Vontade"), "forca_de_vontade");
  assert.equal(slugifyActorAlias(""), "novo");
  assert.equal(isSafeActorAliasKey("system.attributes.for"), "attributes.for");
  assert.equal(isSafeActorAliasKey("custom.__proto__.value"), "");
  const normalizedLegacyAlias = normalizeActorAliasDefinition({
    id: "legacy-alias", category: "attributes", key: "attributes.attributes.agi",
    label: "Agilidade", type: "attribute", legacyKeys: []
  });
  assert.equal(normalizedLegacyAlias.key, "attributes.agi");
  assert.deepEqual(normalizedLegacyAlias.legacyKeys, ["attributes.attributes.agi"]);
  const prefixedAlias = normalizeActorAliasDefinition({ id: "prefixed", category: "attributes", key: "actor.attributes.agi" });
  assert.equal(prefixedAlias.key, "attributes.agi");
  assert.deepEqual(prefixedAlias.legacyKeys, [], "Prefixos de acesso não devem virar chaves legadas duplicadas");
  assert.equal(normalizeActorAliasDefinition({ category: "custom", key: "custom.__proto__.value" }, () => "new-id"), null);
  assert.equal(normalizeActorAliasDefinition({ category: "custom", key: "custom.novo" }, () => "generated-id").id, "generated-id");
  const aliases = [{ id: "a", key: "custom.poder", legacyKeys: ["custom.antigo"] }];
  const natives = [{ id: "n", key: "resources.pv", legacyKeys: ["resources.vida"] }];
  assert.equal(createUniqueActorAliasKey("custom", "Poder", aliases, natives), "custom.poder_2");
  assert.equal(createUniqueActorAliasKey("custom", "Antigo", aliases, natives), "custom.antigo_2");
  assert.equal(createUniqueActorAliasKey("custom", "PV", aliases, natives), "custom.pv");
  assert.equal(createUniqueActorAliasKey("custom", "Poder", aliases, natives, "a"), "custom.poder");
  assert.equal(createUniqueActorAliasKey("invalid.category", "Poder", aliases, natives), "");
  const legacyPayload = { attributes: { old: { value: 18 }, current: { value: 22 } } };
  assert.deepEqual(getActorAliasCustomValue(legacyPayload, { key: "attributes.current", legacyKeys: ["attributes.old"] }), { value: 22 },
    "O caminho canônico deve ter prioridade sobre dados legados");
  assert.deepEqual(getActorAliasCustomValue(legacyPayload, { key: "attributes.missing", legacyKeys: ["attributes.old"] }), { value: 18 },
    "O payload legado deve continuar legível quando a migração encontrar conflito");
  assert.equal(getActorAliasCustomValue(legacyPayload, { key: "attributes.missing", legacyKeys: [] }), undefined);
  assert.equal(getActorAliasCustomValue(legacyPayload, { key: "attributes.missing", legacyKeys: "attributes.old" }), undefined,
    "Uma lista de chaves legadas malformada deve ser ignorada");
  const customData = { custom: { old: { value: 12 } } };
  assert.deepEqual(moveActorAliasCustomData(customData, "custom.old", "custom.new"), { status: "moved", changed: true });
  assert.deepEqual(customData.custom.new, { value: 12 });
  assert.equal(customData.custom.old, undefined);
  assert.deepEqual(moveActorAliasCustomData(customData, "custom.new", "custom.newer"), { status: "moved", changed: true });
  customData.custom.blocked = "keep";
  assert.deepEqual(moveActorAliasCustomData(customData, "custom.newer", "custom.blocked"), { status: "conflict", changed: false });
  assert.equal(customData.custom.blocked, "keep");
  assert.deepEqual(moveActorAliasCustomData(null, "custom.old", "custom.new"), { status: "invalid", changed: false });
  assert.deepEqual(moveActorAliasCustomData(customData, "custom.missing", "custom.new"), { status: "missing", changed: false });
  const nestedSource = { custom: { branch: { value: 3 } } };
  assert.deepEqual(moveActorAliasCustomData(nestedSource, "custom.branch", "custom.branch.child"), { status: "conflict", changed: false });
  assert.deepEqual(nestedSource, { custom: { branch: { value: 3 } } }, "A conflict must not partially mutate the source");
  const nestedDestination = { custom: { branch: { value: 3 } } };
  assert.deepEqual(moveActorAliasCustomData(nestedDestination, "custom.branch.value", "custom.branch"), { status: "conflict", changed: false });
  assert.deepEqual(nestedDestination, { custom: { branch: { value: 3 } } }, "An overlapping destination must preserve the original tree");
  const defaults = [
    createActorAliasDefaultValue({ type: "attribute", label: "Força" }),
    createActorAliasDefaultValue({ type: "resource", label: "PV" }),
    createActorAliasDefaultValue({ type: "number" }),
    createActorAliasDefaultValue({ type: "boolean" }),
    createActorAliasDefaultValue({ type: "text" })
  ];
  assert.deepEqual(defaults, [
    { name: "Força", exib: "Força", exibicao: "Força", value: 0, checkbonus: 0, roll: "" },
    { name: "PV", exib: "PV", exibicao: "PV", value: 0, max: 0 },
    0, false, ""
  ]);
  const copy = createActorAliasCopyDefinition({ id: "source", key: "custom.old", label: "Antigo", type: "number", source: "actor", targetPath: "attributes.for" }, "custom.antigo_copy", "copy-id");
  assert.deepEqual(copy, { id: "copy-id", key: "custom.antigo_copy", label: "Antigo (cópia)", type: "number", source: "custom", targetPath: "" });
  assert.equal(createActorAliasCopyDefinition(null, "custom.x", "id"), null);
  const layouts = { main: { components: [
    { dataPath: "custom.old.value" },
    { currentPath: "attribute.old.value" },
    { maxPath: "resources.old.max" },
    { customBinding: "unrelated.path" }
  ] } };
  assert.equal(replaceActorAliasLayoutReferences(layouts, "custom.old", "custom.new"), 1);
  assert.equal(replaceActorAliasLayoutReferences(layouts, "attributes.old", "attributes.new"), 1);
  assert.equal(replaceActorAliasLayoutReferences(layouts, "resources.old", "resources.new"), 1);
  assert.deepEqual(layouts.main.components.map(item => item.dataPath ?? item.currentPath ?? item.maxPath ?? item.customBinding), [
    "custom.new.value", "attribute.new.value", "resources.new.max", "unrelated.path"
  ]);
}

// A newer Actor schema must never be rewritten by an older NEXUS release.
const futureActor = { name: "Actor futuro", flags: { nexus: { propertySchemaVersion: NEXUS_PROPERTY_SCHEMA_VERSION + 1 } }, writes: 0, getFlag(scope, key) { return this.flags[scope]?.[key]; }, async setFlag() { this.writes++; } };
const futureMigration = await migrateLegacyActorData({ actor: futureActor, readLayouts: async () => { throw new Error("Não deve ler layouts de esquema futuro"); }, getAliasDefinitions: () => [], getCustomAliasData: () => ({}), normalizeAliasDefinition: value => value, invalidateAliasDefinitionCache: () => {}, clone: value => structuredClone(value) });
assert.equal(futureMigration.futureSchema, true, "Um esquema futuro deve ser protegido de migração por código antigo");
assert.equal(futureMigration.changed, false);
assert.equal(futureActor.writes, 0, "Um esquema futuro não deve receber gravações");

/* Keyboard shortcut conflict detection: same key/modifier/phase conflicts across Canvas components. */
{
  const source = { id:"source", customLabel:"Sombra", interactions:[{ id:"flow-a", triggers:[{ id:"key-a", event:"keyDown", key:"C", modifiers:["shift"] }], actions:[{ type:"roll" }] }] };
  const duplicate = { id:"duplicate", customLabel:"Outra habilidade", interactions:[{ id:"flow-b", triggers:[{ id:"key-b", event:"keyDown", key:"c", modifiers:["shift"] }], actions:[{ type:"roll" }] }] };
  const differentModifier = { id:"other", customLabel:"Outra tecla", interactions:[{ id:"flow-c", triggers:[{ id:"key-c", event:"keyDown", key:"C", modifiers:[] }], actions:[{ type:"roll" }] }] };
  const trigger = source.interactions[0].triggers[0];
  const conflicts = findInteractionShortcutConflicts([source,duplicate,differentModifier],"source","flow-a","key-a",trigger);
  assert.equal(conflicts.length,1);
  assert.equal(conflicts[0].componentLabel,"Outra habilidade");
  assert.equal(findInteractionShortcutConflicts([source,duplicate],"source","flow-a","key-a",{event:"keyUp",key:"C",modifiers:["shift"]}).length,0);
}


/* Unified library store: legacy migration, collection preservation and safe conflict handling. */
{
  const legacy = migrateLegacyNexusLibrary({
    libraryComponents: [{ id:"old-component", sourceId:"component:health", type:"pv", label:"Vida", settings:{ color:"#d94b4b" } }],
    libraryGroups: [{ id:"old-group", sourceId:"group:combat", name:"Combate" }],
    libraryLayouts: [{ id:"old-layout", sourceId:"layout:pc", name:"Personagem", layout:{ components:[], groups:[] } }],
    libraryThemes: [{ id:"old-theme", sourceId:"theme:dark-custom", name:"Escuro", palette:{ canvasColor:"#101010" } }],
    libraryRules: [{ id:"rule-1", sourceId:"rule:damage", name:"Dano", expression:"1d6" }],
    interactionLibrary: [{ id:"flow-1", name:"Ao clicar", flow:{ id:"flow-1", triggers:[], conditions:[], actions:[] } }]
  });
  assert.equal(legacy.schemaVersion, 4);
  assert.equal(legacy.collections.components.length, 1);
  assert.equal(legacy.collections.groups.length, 1);
  assert.equal(legacy.collections.layouts.length, 1);
  assert.equal(legacy.collections.themes.length, 1);
  assert.equal(legacy.collections.rules.length, 1);
  assert.equal(legacy.collections.flows.length, 1);
  const incoming = createEmptyNexusLibraryStore();
  incoming.collections.components.push({ id:"imported", sourceId:"component:health", label:"Vida atualizada", settings:{ color:"#00ff00" } });
  incoming.collections.components.push({ id:"new", sourceId:"component:mana", label:"Mana", settings:{ color:"#3366ff" } });
  const skipped = mergeNexusLibraryStores(legacy, incoming);
  assert.equal(skipped.store.collections.components.length, 2);
  assert.equal(skipped.report.skipped.components, 1);
  assert.equal(skipped.report.added.components, 1);
  const replaced = mergeNexusLibraryStores(legacy, incoming, { conflictMode:"replace" });
  assert.equal(replaced.store.collections.components.find(item=>item.sourceId==="component:health").label,"Vida atualizada");
  assert.equal(replaced.report.replaced.components,1);
  const duplicated = mergeNexusLibraryStores(legacy, incoming, { conflictMode:"duplicate", createId:(collection,index)=>`copy-${index}` });
  assert.equal(duplicated.store.collections.components.length,3);
  assert.equal(duplicated.report.added.components,2);
  assert.throws(()=>normalizeNexusLibraryStore({collections:{components:"inválido"}}),/precisa ser uma lista/);
  assert.throws(()=>normalizeNexusLibraryStore({collections:{components:[{value:Infinity}]}}),/número inválido/);
}


/* Library repository writes cards and blocks to one canonical store while keeping legacy readers working. */
{
  const flags = { nexus: { libraryComponents: [{ id:"legacy-card", type:"custom-card", settings:{ text:"old" } }] } };
  const user = {
    getFlag(scope,key) { return flags[scope]?.[key]; },
    async setFlag(scope,key,value) { flags[scope] ??= {}; flags[scope][key] = structuredClone(value); return value; }
  };
  const initial = readNexusLibraryCollection(user,"components");
  assert.equal(initial.migrated,true);
  assert.equal(initial.entries[0].id,"legacy-card");
  const cards = [...initial.entries,{ id:"new-card", type:"custom-card", settings:{ text:"saved card", w:240, h:120 } }];
  await writeNexusLibraryCollection(user,"components",cards);
  assert.equal(flags.nexus.libraryStore.collections.components.length,2);
  assert.equal(flags.nexus.libraryComponents.length,2);
  const blocks = [{ id:"block-1", name:"Bloco", components:[{type:"custom-card",text:"A"}], groups:[{id:"root"}] }];
  await writeNexusLibraryCollection(user,"groups",blocks);
  assert.deepEqual(readNexusLibraryCollection(user,"groups").entries,blocks);
  assert.deepEqual(flags.nexus.libraryGroups,blocks);
}

/* Library organization: custom folders, favorites, recent history and safe reassignment. */
{
  let preferences = createEmptyLibraryPreferences();
  const created = createLibraryFolder(preferences, { id: "folder-assets", name: "Meus medidores", collection: "assets" });
  preferences = created.preferences;
  assert.equal(created.folder.name, "Meus medidores");
  assert.throws(() => createLibraryFolder(preferences, { id: "duplicate", name: "meus medidores", collection: "assets" }), /Já existe uma pasta/);
  preferences = assignLibraryEntryFolder(preferences, "assets", "meter-1", "folder-assets");
  assert.equal(preferences.assignments["assets:meter-1"], "folder-assets");
  assert.throws(() => assignLibraryEntryFolder(preferences, "media", "portrait-1", "folder-assets"), /não pertence/);
  const globalFolder = createLibraryFolder(preferences, { id: "folder-global", name: "Compartilhados" });
  preferences = assignLibraryEntryFolder(globalFolder.preferences, "media", "portrait-1", "folder-global");
  assert.equal(preferences.assignments["media:portrait-1"], "folder-global",
    "Pastas livres devem aceitar itens de coleções diferentes");
  preferences = toggleLibraryFavorite(preferences, "assets", "meter-1");
  assert.ok(preferences.favorites.includes("assets:meter-1"));
  preferences = toggleLibraryFavorite(preferences, "assets", "meter-1");
  assert.equal(preferences.favorites.includes("assets:meter-1"), false);
  preferences = recordLibraryRecent(preferences, "assets", "meter-1");
  preferences = recordLibraryRecent(preferences, "media", "portrait-1");
  preferences = recordLibraryRecent(preferences, "assets", "meter-1");
  assert.deepEqual(preferences.recent.slice(0, 2), ["assets:meter-1", "media:portrait-1"]);
  preferences = removeLibraryFolder(preferences, "folder-assets");
  assert.equal(preferences.assignments["assets:meter-1"], undefined,
    "Excluir uma pasta deve limpar a associação sem excluir o item da coleção");
  preferences = removeLibraryFolder(preferences, "folder-global");
  assert.equal(preferences.assignments["media:portrait-1"], undefined);
  assert.equal(preferences.folders.length, 0);
  const malformed = normalizeLibraryPreferences({ schemaVersion: 1, folders: [{ id: "__proto__", name: "Bad" }], favorites: ["x", "x", 2], recent: ["assets:a"] });
  assert.deepEqual(malformed.favorites, ["x"]);
  assert.deepEqual(malformed.recent, ["assets:a"]);
}

/* Saved layouts remain immutable when inspector overrides are applied to a new Actor layout. */
{
  const source = { id:"saved", name:"Modelo", width:1200, height:700, canvasColor:"#111111", components:[{id:"original"}] };
  const customized = applyLibraryLayoutOverrides(source, { name:"Minha ficha", width:1500, height:900, canvasColor:"#222222" });
  assert.equal(customized.name,"Minha ficha");
  assert.equal(customized.width,1500);
  assert.equal(customized.height,900);
  assert.equal(customized.canvasColor,"#222222");
  assert.equal(source.name,"Modelo");
  assert.equal(source.width,1200);
  assert.equal(source.canvasColor,"#111111");
  assert.throws(()=>applyLibraryLayoutOverrides(source,{canvasColor:"red"}),/cor canvasColor é inválida/);
  assert.equal(applyLibraryLayoutOverrides(source,{width:9000}).width,5000);
}

/* Library definitions are immutable models; Actor instances own their overrides. */
{
  const definition = createLibraryDefinition({
    id:"definition-health", type:"sheet-resource", label:"Barra de Vida", version:3,
    settings:{ sheetContent1:"PV", sheetColor:"#d94b4b", currentPath:"resources.pv.value", w:220, h:58, x:12, y:14 }
  });
  assert.equal(Object.hasOwn(definition.settings,"x"),false);
  const instance = createLibraryComponentInstance(definition,{
    id:"instance-health", position:{x:120,y:80},
    overrides:{sheetContent1:"Vida",sheetColor:"#22aa66"}
  });
  assert.equal(instance.id,"instance-health");
  assert.equal(instance.x,120);
  assert.equal(instance.sheetContent1,"Vida");
  assert.equal(instance.sheetColor,"#22aa66");
  assert.equal(instance.libraryDefinitionId,"definition-health");
  assert.equal(instance.libraryDefinitionVersion,3);
  assert.equal(definition.settings.sheetContent1,"PV");
  assert.equal(definition.settings.sheetColor,"#d94b4b");
  assert.deepEqual(instance.libraryOverrides,{sheetContent1:"Vida",sheetColor:"#22aa66"});
  assert.deepEqual(collectLibraryInstanceOverrides(definition,instance),{sheetContent1:"Vida",sheetColor:"#22aa66"});
  assert.throws(()=>createLibraryComponentInstance({id:"broken",type:"x"}),/definição do componente é inválida/);
}

/* Version 3 library backups include complete visual profiles and all reusable collections. */
{
  const backupCode = createNexusLibraryBackup({
    name:"Biblioteca de teste",
    components:[], groups:[], layouts:[], assets:[], themes:{}, flows:[],
    templates:[{ id:"template-1", sourceId:"template:pc", name:"Personagem" }],
    media:[{ id:"media-1", sourceId:"media:portrait", name:"Retrato", path:"portraits/hero.webp" }],
    styles:[{ id:"style-1", sourceId:"style:card", name:"Cartão", tokens:{ radius:"8px" } }],
    properties:[{ id:"property-1", name:"Foco", path:"system.custom.focus" }],
    rules:[{ id:"rule-1", sourceId:"rule:damage", name:"Dano", expression:"1d6" }],
    behaviors:[{ id:"behavior-1", sourceId:"behavior:inspect", name:"Inspecionar", flow:{ triggers:[], conditions:[], actions:[] } }],
    functions:[{ id:"function-1", name:"Dobro", operation:"multiply" }]
  }, ["pv"]);
  assert.match(backupCode,/NEXUS-LIBRARY\/4/);
  const restored = parseNexusLibraryBackup(backupCode,["pv"]);
  assert.equal(restored.collections.templates.length,1);
  assert.equal(restored.collections.media.length,1);
  assert.equal(restored.collections.styles.length,1);
  assert.equal(restored.collections.properties.length,1);
  assert.equal(restored.collections.rules.length,1);
  assert.equal(restored.collections.behaviors.length,1);
  assert.equal(restored.collections.functions.length,1);
  const version2Code = backupCode.replace("NEXUS-LIBRARY/4","NEXUS-LIBRARY/2").replace('"version": 4','"version": 2');
  assert.equal(parseNexusLibraryBackup(version2Code,["pv"]).collections.rules.length,1);
  const version3Code = backupCode.replace("NEXUS-LIBRARY/4","NEXUS-LIBRARY/3").replace('"version": 4','"version": 3');
  assert.equal(parseNexusLibraryBackup(version3Code,["pv"]).collections.rules.length,1);
  const legacyCode = backupCode.replace("NEXUS-LIBRARY/4","NEXUS-LIBRARY/1").replace('"version": 4','"version": 1');
  assert.equal(parseNexusLibraryBackup(legacyCode,["pv"]).collections.rules.length,1);
}

assert.match(css,/nexus-library-asset-meta strong[\s\S]*white-space:normal!important/,"Os títulos dos cartões devem permanecer visíveis em até duas linhas");

assert.match(css,/v1\.0\.0\.86[\s\S]*?\.nexus-library-asset\s*\{[\s\S]*?grid-template-columns:minmax\(0,1fr\)\s*!important;[\s\S]*?grid-template-rows:minmax\(0,1fr\) auto\s*!important;/,"Cards de assets devem usar uma única coluna para manter o título abaixo da prévia");
assert.match(css,/\.nexus-library-asset > \.nexus-library-preview-stage\s*\{[\s\S]*?grid-column:1\s*!important;[\s\S]*?grid-row:1\s*!important;/,"A prévia deve ocupar a primeira linha do card");
assert.match(css,/\.nexus-library-asset > \.nexus-library-asset-meta\s*\{[\s\S]*?grid-column:1\s*!important;[\s\S]*?grid-row:2\s*!important;/,"O título deve ocupar a segunda linha do card");

assert.match(css,/data-view-mode="list"/,"A visualização em lista deve possuir layout próprio");
assert.match(css,/data-card-size="large"/,"A grade deve permitir miniaturas maiores");

assert.doesNotMatch(template,/Todas as origens|<option[^>]*>Todos os itens/,"A interface não deve exibir filtros genéricos textuais");
assert.match(css,/nexus-library-generic-preview/,"Os cartões genéricos devem usar a mesma área de prévia padronizada");
assert.match(template,/role="meter" aria-valuemin="0" aria-valuemax="{{component.max}}"/,"A barra de recurso deve expor seus valores acessíveis sem renderizar texto");
assert.match(css,/background:#8994a3!important/,"A barra de recurso deve usar preenchimento neutro");
const resourceBarMarkup = template.slice(template.indexOf('{{else if (eq component.sheetVariant "resource")}}'), template.indexOf('{{else if (eq component.sheetVariant "derived")}}'));
assert.match(resourceBarMarkup,/nexus-sheet-resource-label[\s\S]*?nexus-sheet-resource-icon[\s\S]*?nexus-sheet-resource-values/,"A barra de recurso deve renderizar rótulo, ícone e valores sincronizados.");
const resourceBarDefinition = NEXUS_LIBRARY_CATALOG.assets.find(asset => asset.type === "sheet-resource");
assert.ok(resourceBarDefinition, "A Biblioteca deve manter a definição do componente de barra");
assert.deepEqual(resourceBarDefinition.tags, ["recurso", "barra", "indicador"]);
assert.equal(resourceBarDefinition.template.sheetContent1, "");
assert.equal(resourceBarDefinition.template.sheetContent2, "");
assert.equal(resourceBarDefinition.template.sheetColor, "#8994a3");
assert.equal(resourceBarDefinition.template.sheetTrackColor, "#293443");
assert.equal(resourceBarDefinition.template.sheetOrientation, "horizontal");
assert.match(css,/scrollbar-gutter:stable/,"A Biblioteca deve reservar espaço para a barra de rolagem");
assert.match(css,/\.application\.nexus-window \{ min-width: 800px !important; \}/,"A janela deve manter apenas a largura mínima, sem impor altura mínima que bloqueie a minimização");
assert.doesNotMatch(css,/\.application\.nexus-window \{ min-width: 800px !important; min-height: 800px !important; \}/,"A janela não deve impor altura mínima fixa ao estado minimizado");
assert.match(css,/nexus-library-detail-tabs/,"O Inspector deve possuir navegação lateral compacta");
assert.match(css,/nexus-library-generic-items\[data-view-mode="list"\]/,"A lista deve possuir apresentação própria");


{
  const source = {
    components: [{ id: "keep" }, { id: "keep-b" }, { id: "remove-a" }, { id: "remove-b" }],
    groups: [{
      id: "root",
      componentIds: ["keep", "keep-b", "remove-a"],
      childOrder: [
        { type: "component", id: "keep" },
        { type: "component", id: "keep-b" },
        { type: "group", id: "nested" },
        { type: "component", id: "remove-a" }
      ]
    }, {
      id: "nested",
      parentGroupId: "root",
      componentIds: ["remove-b"],
      childOrder: [{ type: "component", id: "remove-b" }]
    }],
    rootOrder: [
      { type: "group", id: "root" },
      { type: "component", id: "remove-b" }
    ],
    links: [
      { id: "link-valid", members: ["keep", "keep-b", "remove-a"] },
      { id: "link-invalid", members: ["remove-a", "remove-b"] }
    ]
  };
  const cleaned = removeCanvasComponentsFromLayout(source, ["remove-a", "remove-b"]);
  assert.deepEqual(cleaned.components, [{ id: "keep" }, { id: "keep-b" }]);
  assert.deepEqual(cleaned.groups[0].componentIds, ["keep", "keep-b"]);
  assert.deepEqual(cleaned.groups[0].childOrder, [
    { type: "component", id: "keep" },
    { type: "component", id: "keep-b" },
    { type: "group", id: "nested" }
  ]);
  assert.deepEqual(cleaned.groups[1].componentIds, []);
  assert.deepEqual(cleaned.groups[1].childOrder, []);
  assert.deepEqual(cleaned.rootOrder, [{ type: "group", id: "root" }]);
  assert.deepEqual(cleaned.links, [{ id: "link-valid", members: ["keep", "keep-b"] }]);
  assert.equal(source.components.length, 4, "A limpeza estrutural não deve mutar o layout original");
}
