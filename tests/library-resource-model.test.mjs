import test from "node:test";
import assert from "node:assert/strict";
import {
  createLibraryResourceDefinition,
  deriveIndependentLibraryResource,
  createLibraryResourceReference,
  createLibraryResourceInstance,
  resolveLibraryResourceReference,
  updateLibraryResourceDefinition
} from "../scripts/core/library-resource-model.js";

const base = () => createLibraryResourceDefinition({
  id: "base-template",
  mode: "base",
  kind: "document",
  type: "text",
  name: "Modelo original",
  content: { text: "Versão inicial", metadata: { category: "lore" } }
});

test("Modelo Base possui identidade e conteúdo próprios", () => {
  const resource = base();
  assert.equal(resource.mode, "base");
  assert.equal(resource.id, "base-template");
  assert.equal(resource.content.text, "Versão inicial");
});

test("Modelo Compartilhado tem identidade própria e aceita várias instâncias", () => {
  const shared = createLibraryResourceDefinition({
    id: "shared-template",
    mode: "shared",
    kind: "document",
    type: "text",
    name: "Modelo compartilhado",
    content: { text: "Conteúdo comum" },
    provenance: { sourceId: "base-template", sourceVersion: 1 }
  });
  const first = createLibraryResourceInstance({ id: "view-1", definitionId: shared.id });
  const second = createLibraryResourceInstance({ id: "view-2", definitionId: shared.id });
  assert.equal(first.definitionId, second.definitionId);
  assert.equal(first.id === second.id, false);
});

test("Referência resolve o destino atual sem guardar uma cópia do conteúdo", () => {
  const shared = createLibraryResourceDefinition({
    id: "shared-live", mode: "shared", kind: "document", type: "text",
    name: "Documento vivo", content: { text: "Atual" }
  });
  const reference = createLibraryResourceReference({
    id: "ref-1", targetId: shared.id, display: { compact: true }
  });
  const resolved = resolveLibraryResourceReference(reference, id => id === shared.id ? shared : null);
  assert.equal(resolved.status, "resolved");
  assert.equal(resolved.target.content.text, "Atual");
  assert.equal(Object.hasOwn(reference, "content"), false);
  assert.deepEqual(resolved.display, { compact: true });
});

test("Referência quebrada informa indisponibilidade sem criar cópia silenciosa", () => {
  const reference = createLibraryResourceReference({ id: "ref-missing", targetId: "deleted-resource" });
  const resolved = resolveLibraryResourceReference(reference, () => null);
  assert.equal(resolved.status, "unavailable");
  assert.equal(resolved.targetId, "deleted-resource");
});

test("Derivação independente clona o estado atual e não herda atualizações", () => {
  const original = base();
  const derived = deriveIndependentLibraryResource(original, { id: "derived-template" });
  const changedOriginal = updateLibraryResourceDefinition(original, { text: "Alterado na origem" });
  assert.equal(derived.content.text, "Versão inicial");
  assert.equal(changedOriginal.content.text, "Alterado na origem");
  assert.equal(derived.id, "derived-template");
  assert.deepEqual(derived.provenance, { sourceId: "base-template", sourceVersion: 1 });
});

test("Atualizar uma definição preserva seu ID e avança sua versão", () => {
  const shared = createLibraryResourceDefinition({
    id: "shared-edit", mode: "shared", kind: "document", type: "text",
    name: "Compartilhado", content: { text: "v1" }
  });
  const updated = updateLibraryResourceDefinition(shared, { text: "v2" });
  assert.equal(updated.id, shared.id);
  assert.equal(updated.version, 2);
  assert.equal(updated.content.text, "v2");
  assert.equal(shared.content.text, "v1");
});

test("Dados não serializáveis e identidades vazias são rejeitados", () => {
  assert.throws(() => createLibraryResourceDefinition({
    id: "", mode: "base", kind: "document", type: "text", name: "Inválido"
  }));
  const circular = {};
  circular.self = circular;
  assert.throws(() => createLibraryResourceDefinition({
    id: "bad", mode: "base", kind: "document", type: "text", name: "Inválido", content: circular
  }));
});
