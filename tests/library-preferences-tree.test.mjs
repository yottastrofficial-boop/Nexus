import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeLibraryPreferences,
  moveLibraryFolder,
  createLibraryFolder
} from "../scripts/core/library-preferences.js";

const preferences = () => ({
  schemaVersion: 5,
  baseTaxonomyVersion: 5,
  folders: [
    { id: "root", name: "Raiz", collection: "", parentId: "" },
    { id: "a", name: "A", collection: "", parentId: "root" },
    { id: "b", name: "B", collection: "", parentId: "a" },
    { id: "other", name: "Outra", collection: "", parentId: "" },
    { id: "same", name: "A", collection: "", parentId: "other" },
    { id: "scoped", name: "Escopada", collection: "assets", parentId: "" }
  ]
});

test("normaliza árvore da Biblioteca sem perder pastas e repara ciclos", () => {
  const raw = preferences();
  raw.folders[0].parentId = "b";
  const normalized = normalizeLibraryPreferences(raw);
  assert.equal(normalized.folders.length, 6);
  assert.equal(normalized.folders.find(folder => folder.id === "root").parentId, "");
  assert.equal(normalized.folders.find(folder => folder.id === "b").parentId, "a");
  assert.equal(normalizeLibraryPreferences(normalized).folders.length, 6);
});

test("move pasta pessoal usando invariantes compartilhadas do Tree Model", () => {
  const moved = moveLibraryFolder(preferences(), "a", "");
  assert.equal(moved.folders.find(folder => folder.id === "a").parentId, "");
  assert.equal(moved.folders.find(folder => folder.id === "b").parentId, "a");
});

test("rejeita ciclos, escopos incompatíveis e nomes duplicados", () => {
  assert.throws(() => moveLibraryFolder(preferences(), "a", "b"), /própria hierarquia/);
  assert.throws(() => moveLibraryFolder(preferences(), "a", "scoped"), /mesma coleção/);
  assert.throws(() => moveLibraryFolder(preferences(), "a", "other"), /nome no destino/);
});

test("criação continua validando escopo e unicidade no mesmo pai", () => {
  assert.throws(() => createLibraryFolder(preferences(), {
    id: "new", name: "Nova", collection: "", parentId: "scoped"
  }), /não pertence/);
  assert.throws(() => createLibraryFolder(preferences(), {
    id: "new", name: "A", collection: "", parentId: "root"
  }), /Já existe/);
});
