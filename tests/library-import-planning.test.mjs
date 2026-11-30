import test from "node:test";
import assert from "node:assert/strict";
import {
  buildFoundryLibraryImportPreview,
  buildHybridLibraryDestinationPath,
  classifyFoundryLibraryDocument,
  ensureLibraryFolderPath,
  getFoundryFolderPath
} from "../scripts/core/library-import-planning.js";
import { ensureLibraryDefaultFolders } from "../scripts/core/library-preferences.js";

test("classifica documentos Foundry em destinos canônicos da Biblioteca", () => {
  assert.deepEqual(classifyFoundryLibraryDocument({ documentName: "Actor", type: "npc" }).destinationPath,
    ["Campanha", "Atores", "Non-Player Characters"]);
  assert.deepEqual(classifyFoundryLibraryDocument({ documentName: "Actor", type: "player-character" }).destinationPath,
    ["Campanha", "Atores", "Player Characters"]);
  assert.deepEqual(classifyFoundryLibraryDocument({ documentName: "Scene" }).destinationPath,
    ["Campanha", "Cenas"]);
  assert.deepEqual(classifyFoundryLibraryDocument({ documentName: "JournalEntry" }).destinationPath,
    ["Campanha", "Registros", "Diários"]);
  assert.deepEqual(classifyFoundryLibraryDocument({ documentName: "Item", type: "feature" }).destinationPath,
    ["Campanha", "Itens", "Características"]);
});

test("preserva a hierarquia de origem sem duplicar o segmento da taxonomia", () => {
  const npc = { documentName: "Actor", type: "npc" };
  const result = buildHybridLibraryDestinationPath(npc, ["Non-Player Characters", "Guarda da Cidade"]);
  assert.deepEqual(result.destinationPath,
    ["Campanha", "Atores", "Non-Player Characters", "Guarda da Cidade"]);

  const scene = { documentName: "Scene" };
  const sceneResult = buildHybridLibraryDestinationPath(scene, ["Cenas", "Ruínas"]);
  assert.deepEqual(sceneResult.destinationPath, ["Campanha", "Cenas", "Ruínas"]);
});

test("resolve hierarquia de pastas com proteção contra ciclos", () => {
  const folders = [
    { id: "root", name: "Campanha", folder: null },
    { id: "child", name: "NPCs", folder: "root" },
    { id: "leaf", name: "Guarda", folder: "child" }
  ];
  assert.deepEqual(getFoundryFolderPath(folders[2], folders), ["Campanha", "NPCs", "Guarda"]);
  const cyclic = [
    { id: "a", name: "A", folder: "b" },
    { id: "b", name: "B", folder: "a" }
  ];
  assert.ok(getFoundryFolderPath(cyclic[0], cyclic).length <= 2);
});

test("prévia lista documentos e destinos sem persistir conteúdo", () => {
  const folders = [{ id: "f1", name: "NPCs", folder: null }];
  const preview = buildFoundryLibraryImportPreview({
    mode: "copy",
    folders,
    documents: [
      { id: "a1", uuid: "Actor.a1", documentName: "Actor", type: "npc", name: "Guarda", folder: folders[0] },
      { id: "s1", uuid: "Scene.s1", documentName: "Scene", name: "Ruínas" }
    ]
  });
  assert.equal(preview.total, 2);
  assert.equal(preview.mode, "copy");
  assert.equal(preview.items[0].destinationLabel, "Campanha / Atores / Non-Player Characters / NPCs");
  assert.equal(preview.items[1].destinationLabel, "Campanha / Cenas");
  assert.equal(preview.destinations.length, 2);
});

test("rejeita prévia vazia, modo inválido e documentos sem UUID", () => {
  assert.throws(() => buildFoundryLibraryImportPreview(), /Selecione pelo menos um documento/);
  assert.throws(() => buildFoundryLibraryImportPreview({ mode: "move", documents: [{ uuid: "Actor.a", documentName: "Actor" }] }), /Modo de importação inválido/);
  assert.throws(() => buildFoundryLibraryImportPreview({ documents: [{ documentName: "Actor" }] }), /UUID ou tipo válido/);
});

test("cria e reutiliza caminhos lógicos sem duplicar pastas", () => {
  const base = ensureLibraryDefaultFolders({});
  const first = ensureLibraryFolderPath(base, ["Campanha", "Atores", "Non-Player Characters", "Guarda"], {
    createId: (() => { let id = 0; return () => "test-folder-" + (++id); })()
  });
  const second = ensureLibraryFolderPath(first.preferences, ["Campanha", "Atores", "Non-Player Characters", "Guarda"]);
  assert.equal(first.folderId, second.folderId);
  assert.equal(first.preferences.folders.length, second.preferences.folders.length);
});
