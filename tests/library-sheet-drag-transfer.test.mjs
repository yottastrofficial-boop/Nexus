import test from "node:test";
import assert from "node:assert/strict";
import { createSheetLibraryDragPayload } from "../scripts/sheets/library-sheet-drag-transfer.js";

const types = { text: { label: "Texto" }, image: { label: "Imagem" } };

test("component drag serializes reusable settings without sheet identity or coordinates", () => {
  const payload = createSheetLibraryDragPayload({
    layout: { components: [{ id: "c-1", type: "text", customLabel: "Meu Card", x: 45, y: 90, z: 2, stackOrder: 4, w: 200, h: 80, text: "Conteúdo" }] },
    componentId: "c-1",
    componentTypes: types
  });
  assert.equal(payload.format, "NEXUS-SHEET-RESOURCE");
  assert.equal(payload.items[0].kind, "component");
  assert.equal(payload.items[0].name, "Meu Card");
  assert.equal(payload.items[0].settings.id, undefined);
  assert.equal(payload.items[0].settings.x, undefined);
  assert.equal(payload.items[0].settings.w, 200);
});

test("dragging a member of a selected group exports the full nested composition", () => {
  const layout = {
    components: [
      { id: "c-1", type: "text", x: 30, y: 40, w: 100, h: 40, text: "A" },
      { id: "c-2", type: "text", x: 140, y: 80, w: 100, h: 40, text: "B" }
    ],
    groups: [
      { id: "g-1", name: "Grupo", parentGroupId: "", componentIds: ["c-1"], x: 30, y: 40, w: 210, h: 80 },
      { id: "g-2", name: "Subgrupo", parentGroupId: "g-1", componentIds: ["c-2"], x: 140, y: 80, w: 100, h: 40 }
    ]
  };
  const hierarchy = {
    descendants: new Map([["g-1", ["c-1", "c-2"]]]),
    parentById: new Map([["g-1", ""], ["g-2", "g-1"]])
  };
  const payload = createSheetLibraryDragPayload({
    layout, componentId: "c-1", selectedGroupId: "g-1", hierarchy, componentTypes: types
  });
  const group = payload.items[0];
  assert.equal(group.kind, "group");
  assert.equal(group.components.length, 2);
  assert.equal(group.components[0].x, 0);
  assert.equal(group.components[0].y, 0);
  assert.equal(group.groups[0].parentGroupId, "");
  assert.equal(group.groups[1].parentGroupId, "g-1");
  assert.equal(group.components[0].id, undefined);
});

test("drag payload rejects prototype keys and missing component IDs", () => {
  assert.throws(() => createSheetLibraryDragPayload({
    layout: { components: [{ id: "c-1", type: "text", constructor: "bad" }] },
    componentId: "c-1", componentTypes: types
  }), /chave proibida/i);
  assert.equal(createSheetLibraryDragPayload({ layout: { components: [] }, componentId: "missing", componentTypes: types }), null);
});

test("resource bar drag preserves binding paths, icon and presentation settings", () => {
  const settings = {
    currentPath: "resources.pv.value",
    maxPath: "resources.pv.max",
    sheetContent1: "Vitalidade",
    sheetContent2: "identity.token.img",
    sheetColor: "#d94b4b",
    sheetTrackColor: "#101820",
    sheetOrientation: "vertical",
    w: 220,
    h: 180
  };
  const payload = createSheetLibraryDragPayload({
    layout: { components: [{ id: "resource-1", type: "sheet-resource", x: 10, y: 20, ...settings }] },
    componentId: "resource-1",
    componentTypes: { "sheet-resource": { label: "Indicador de recurso" } }
  });
  assert.equal(payload.items[0].type, "sheet-resource");
  const transferredSettings = { ...payload.items[0].settings };
  delete transferredSettings.type;
  assert.deepEqual(transferredSettings, settings);
});

test("group drag serializes manual frames relative to the full composition bounds", () => {
  const layout = {
    components: [
      { id:"c-1", type:"text", x:30, y:40, w:100, h:40, text:"A" },
      { id:"c-2", type:"text", x:140, y:80, w:100, h:40, text:"B" }
    ],
    groups: [
      { id:"g-1", name:"Grupo", parentGroupId:"", componentIds:["c-1"], manualBounds:{x:10,y:20,w:300,h:200}, layoutOrigin:{x:30,y:40} },
      { id:"g-2", name:"Subgrupo", parentGroupId:"g-1", componentIds:["c-2"], manualBounds:{x:130,y:70,w:130,h:70}, layoutOrigin:{x:140,y:80} }
    ]
  };
  const hierarchy = {
    descendants:new Map([["g-1",["c-1","c-2"]]]),
    parentById:new Map([["g-1",""],["g-2","g-1"]])
  };
  const payload = createSheetLibraryDragPayload({
    layout, componentId:"c-1", selectedGroupId:"g-1", hierarchy, componentTypes:types
  });
  const group = payload.items[0];
  assert.deepEqual(group.groups[0].manualBounds,{x:0,y:0,w:300,h:200});
  assert.deepEqual(group.groups[1].manualBounds,{x:120,y:50,w:130,h:70});
  assert.deepEqual(group.groups[0].layoutOrigin,{x:20,y:20});
  assert.deepEqual(group.groups[1].layoutOrigin,{x:130,y:60});
  assert.deepEqual(group.groupSettings.layoutOrigin,{x:20,y:20});
  assert.equal(group.components[0].x,20);
  assert.equal(group.components[0].y,20);
  assert.equal(group.components[1].x,130);
  assert.equal(group.components[1].y,60);
});
