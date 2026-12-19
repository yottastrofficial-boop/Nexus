import test from "node:test";
import assert from "node:assert/strict";
import { compareLibraryResources, normalizeLibrarySortMode } from "../scripts/core/library-resource-order.js";

const sorted = (items, mode) => [...items].sort((a, b) => compareLibraryResources(a, b, mode)).map(item => item.id);
const items = [
  { id: "b", providerId: "p", name: "Bruxo 10", kind: "component", origin: "nexus", sizeBytes: 300, modifiedAt: "2026-03-01T00:00:00Z", tags: ["z"] },
  { id: "a", providerId: "p", name: "bruxo 2", kind: "theme", origin: "world", sizeBytes: 100, modifiedAt: "2026-01-01T00:00:00Z", tags: ["a"] },
  { id: "c", providerId: "p", name: "Ágil", kind: "document", documentType: "Ator", origin: "compendium", sizeBytes: 200, modifiedAt: "2026-02-01T00:00:00Z", tags: [] }
];

test("modo de ordenação inválido volta para nome crescente", () => {
  assert.equal(normalizeLibrarySortMode("x"), "name-asc");
  assert.equal(normalizeLibrarySortMode(undefined), "name-asc");
  assert.equal(normalizeLibrarySortMode("size-desc"), "size-desc");
});

test("nome: ignora acentos e caixa e ordena números naturalmente (2 antes de 10)", () => {
  assert.deepEqual(sorted(items, "name-asc"), ["c", "a", "b"]);
  assert.deepEqual(sorted(items, "name-desc"), ["b", "a", "c"]);
});

test("tamanho e data: asc/desc, ausentes contam como zero", () => {
  assert.deepEqual(sorted(items, "size-asc"), ["a", "c", "b"]);
  assert.deepEqual(sorted(items, "size-desc"), ["b", "c", "a"]);
  assert.deepEqual(sorted(items, "modified-asc"), ["a", "c", "b"]);
  assert.deepEqual(sorted(items, "modified-desc"), ["b", "c", "a"]);
  assert.deepEqual(sorted([{ id: "x", name: "x" }, { id: "y", name: "y", sizeBytes: 5 }], "size-asc"), ["x", "y"]);
});

test("origem, tipo e etiqueta têm critérios próprios", () => {
  assert.deepEqual(sorted(items, "source-asc"), ["c", "b", "a"]);
  assert.deepEqual(sorted(items, "source-desc"), ["a", "b", "c"]);
  assert.deepEqual(sorted(items, "type-asc"), ["c", "b", "a"], "tipo: documentType ('Ator'), kind ('component') e 'Conjunto visual' para temas");
  assert.deepEqual(sorted(items, "tag-asc"), ["c", "a", "b"]);
  assert.deepEqual(sorted(items, "tag-desc"), ["b", "a", "c"]);
});

test("empate cai no nome e depois em provedor e id (ordem estável e determinística)", () => {
  const twins = [
    { id: "2", providerId: "b", name: "Igual", sizeBytes: 1 },
    { id: "1", providerId: "b", name: "Igual", sizeBytes: 1 },
    { id: "9", providerId: "a", name: "Igual", sizeBytes: 1 }
  ];
  assert.deepEqual(sorted(twins, "size-asc"), ["9", "1", "2"]);
  assert.deepEqual(sorted([...twins].reverse(), "size-asc"), ["9", "1", "2"]);
});

test("recursos incompletos não quebram a comparação", () => {
  assert.doesNotThrow(() => compareLibraryResources(undefined, null, "type-asc"));
  assert.equal(compareLibraryResources({}, {}, "modified-desc"), 0);
});
