import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeExplorerTree,
  getExplorerTreeChildren,
  getExplorerTreePath,
  getExplorerTreeSubtreeIds,
  validateExplorerTreeMove,
  moveExplorerTreeNode,
  createExplorerTreeIndex
} from "../scripts/core/explorer-tree-model.js";

const sample = () => [
  { id: "root", name: "Raiz", collection: "" },
  { id: "a", name: "A", collection: "", parentId: "root" },
  { id: "b", name: "B", collection: "", parentId: "a" },
  { id: "other", name: "Outra raiz", collection: "" },
  { id: "scoped", name: "Escopada", collection: "assets" }
];

test("normaliza referências inválidas, escopos e ciclos sem descartar nós", () => {
  const source = [
    { id: "a", name: "A", parentId: "b", collection: "" },
    { id: "b", name: "B", parentId: "a", collection: "" },
    { id: "bad", name: "Inválida", parentId: "missing", collection: "" },
    { id: "scope", name: "Escopo", parentId: "other-scope", collection: "x" },
    { id: "duplicate", name: "Primeiro" },
    { id: "duplicate", name: "Duplicado" }
  ];
  const normalized = normalizeExplorerTree(source);
  assert.equal(normalized.length, 5);
  assert.equal(normalized[0].parentId, "");
  assert.equal(normalized[2].parentId, "");
  assert.equal(normalized[3].parentId, "");
  assert.equal(normalized[4].name, "Primeiro");
  assert.equal(source[0].parentId, "b", "não deve mutar a origem");
});

test("consulta filhos, caminho e descendentes em ordem hierárquica", () => {
  const nodes = sample();
  assert.deepEqual(getExplorerTreeChildren(nodes, "root").map(node => node.id), ["a"]);
  assert.deepEqual(getExplorerTreePath(nodes, "b").map(node => node.id), ["root", "a", "b"]);
  assert.deepEqual(getExplorerTreeSubtreeIds(nodes, "a"), ["a", "b"]);
});

test("valida movimentos e impede ciclos, mudança de escopo e nomes duplicados", () => {
  const nodes = [...sample(), { id: "same", name: "Outra raiz", collection: "", parentId: "root" }];
  assert.equal(validateExplorerTreeMove(nodes, "a", "b").reason, "descendant-parent");
  assert.equal(validateExplorerTreeMove(nodes, "a", "scoped").reason, "scope-mismatch");
  assert.equal(validateExplorerTreeMove(nodes, "other", "root").reason, "duplicate-name");
  assert.equal(validateExplorerTreeMove(nodes, "a", "other").valid, true);
  assert.equal(validateExplorerTreeMove(nodes, "missing", "").reason, "missing-node");
});

test("move é imutável e só altera o parentId do nó solicitado", () => {
  const nodes = sample();
  const result = moveExplorerTreeNode(nodes, "a", "other");
  assert.equal(result.moved, true);
  assert.equal(result.node.parentId, "other");
  assert.equal(nodes.find(node => node.id === "a").parentId, "root");
  assert.equal(result.nodes.find(node => node.id === "b").parentId, "a");
  const rejected = moveExplorerTreeNode(nodes, "a", "b");
  assert.equal(rejected.moved, false);
  assert.equal(rejected.nodes, nodes);
});

test("índice oferece acesso rápido a nós, filhos, caminhos e subárvores", () => {
  const index = createExplorerTreeIndex(sample());
  assert.equal(index.get("a").name, "A");
  assert.deepEqual(index.childrenOf("a").map(node => node.id), ["b"]);
  assert.deepEqual(index.pathOf("b").map(node => node.id), ["root", "a", "b"]);
  assert.deepEqual(index.subtreeIds("a"), ["a", "b"]);
  assert.deepEqual(index.roots.map(node => node.id), ["root", "other", "scoped"]);
});
