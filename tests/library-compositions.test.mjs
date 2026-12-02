import test from "node:test";
import assert from "node:assert/strict";
import {
  createLibraryComposition,
  duplicateLibraryComposition,
  validateLibraryCompositionGraph
} from "../scripts/core/library-compositions.js";
import { normalizeNexusLibraryStore, NEXUS_LIBRARY_COLLECTIONS } from "../scripts/core/library-store.js";

const referenceEntry = (id, name, mode = "reference") => ({
  id,
  name,
  mode,
  kind: "resource",
  reference: { providerId: "foundry-documents", id: "Actor." + id },
  folderPath: ["Campanha", "Atores"]
});

test("Composition valida e normaliza referências tipadas", () => {
  const composition = createLibraryComposition({
    id: "vila-valdora",
    name: "Vila de Valdora",
    entries: [
      referenceEntry("npc-1", "Guarda", "copy"),
      { id: "sub-1", kind: "composition", compositionId: "mercado", name: "Mercado",
        mode: "reference", reference: { providerId: "nexus-library", id: "mercado" } }
    ]
  });
  assert.equal(composition.kind, "content-composition");
  assert.equal(composition.entries[0].mode, "copy");
  assert.equal(composition.entries[1].kind, "composition");
  assert.deepEqual(composition.entries[0].folderPath, ["Campanha", "Atores"]);
});

test("Composition rejeita referências incompletas e IDs duplicados", () => {
  assert.throws(() => createLibraryComposition({ id: "x", name: "X", entries: [{ name: "Sem referência" }] }), /referência estável/);
  assert.throws(() => createLibraryComposition({
    id: "x", name: "X",
    entries: [referenceEntry("same", "Um"), referenceEntry("same", "Dois")]
  }), /identificadores de item duplicados/);
});

test("valida composições aninhadas e rejeita ciclos", () => {
  const a = createLibraryComposition({
    id: "a", name: "A",
    entries: [{ id: "to-b", kind: "composition", compositionId: "b", name: "B", reference: { providerId: "nexus-library", id: "b" } }]
  });
  const b = createLibraryComposition({ id: "b", name: "B", entries: [referenceEntry("resource", "Recurso")] });
  assert.deepEqual(validateLibraryCompositionGraph([a, b]), { valid: true, count: 2 });
  const cycle = createLibraryComposition({
    id: "b", name: "B",
    entries: [{ id: "to-a", kind: "composition", compositionId: "a", name: "A", reference: { providerId: "nexus-library", id: "a" } }]
  });
  assert.throws(() => validateLibraryCompositionGraph([a, cycle]), /circular/);
});

test("duplica composição com identidade nova sem alterar referências externas", () => {
  const original = createLibraryComposition({
    id: "original", name: "Original", entries: [referenceEntry("actor-1", "NPC")]
  });
  const duplicate = duplicateLibraryComposition(original, { id: "copy" });
  assert.equal(duplicate.id, "copy");
  assert.notEqual(duplicate.entries[0].id, original.entries[0].id);
  assert.deepEqual(duplicate.entries[0].reference, original.entries[0].reference);
  assert.equal(original.id, "original");
});

test("Library Store v2 migra sem perda para a coleção Composições v3", () => {
  const store = normalizeNexusLibraryStore({
    schemaVersion: 2,
    collections: {
      groups: [{ id: "legacy-group", name: "Grupo antigo", components: [] }],
      components: [{ id: "component-1", name: "Barra" }]
    }
  });
  assert.ok(NEXUS_LIBRARY_COLLECTIONS.includes("compositions"));
  assert.equal(store.collections.groups[0].id, "legacy-group");
  assert.equal(store.collections.components[0].id, "component-1");
  assert.deepEqual(store.collections.compositions, []);
  assert.equal(store.schemaVersion, 4);
});
