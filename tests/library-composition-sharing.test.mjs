import test from "node:test";
import assert from "node:assert/strict";
import { createLibraryComposition } from "../scripts/core/library-compositions.js";
import { createNexusSharePackage, parseNexusSharePackage, createNexusLibraryBackup, parseNexusLibraryBackup } from "../scripts/core/library-sharing.js";

const composition = createLibraryComposition({
  id: "valdora",
  name: "Vila de Valdora",
  description: "Conjunto reutilizável de conteúdo.",
  entries: [
    {
      id: "npc-1",
      name: "Guarda",
      mode: "reference",
      reference: { providerId: "foundry-documents", id: "Actor.guard", uuid: "Actor.guard", documentName: "Actor" }
    }
  ]
});

test("pacote de compartilhamento preserva composição e referências", () => {
  const code = createNexusSharePackage("composition", composition);
  const parsed = parseNexusSharePackage(code);
  assert.equal(parsed.kind, "composition");
  assert.equal(parsed.payload.id, "valdora");
  assert.equal(parsed.payload.entries[0].reference.id, "Actor.guard");
});

test("backup completo preserva coleção de composições", () => {
  const code = createNexusLibraryBackup({ name: "Biblioteca", compositions: [composition] }, ["text"]);
  const parsed = parseNexusLibraryBackup(code, ["text"]);
  assert.equal(parsed.collections.compositions.length, 1);
  assert.equal(parsed.collections.compositions[0].name, "Vila de Valdora");
});

test("composição não aceita referência para tipo de documento bloqueado", () => {
  assert.throws(() => createLibraryComposition({
    id: "blocked",
    name: "Composição",
    entries: [{
      id: "entry",
      name: "Documento",
      reference: { providerId: "foundry-documents", id: "Compendium.example.document", documentName: "Item" }
    }]
  }), /não pode ser incluído/);
});
