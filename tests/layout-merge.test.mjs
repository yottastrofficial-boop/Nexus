import test from "node:test";
import assert from "node:assert/strict";
import { mergeLayoutSnapshots } from "../scripts/core/layout-merge.js";

const layout = cells => ({
  principal: {
    id: "principal",
    components: [{ id: "table-1", type: "table", cells }]
  }
});

const cellsOf = snapshot => snapshot.principal.components[0].cells;

test("preserva edições concorrentes em células diferentes da mesma tabela", () => {
  const base = layout(["A", "B", "C", "D"]);
  const firstEdit = layout(["A1", "B", "C", "D"]);
  const secondEdit = layout(["A", "B", "C", "D2"]);

  const merged = mergeLayoutSnapshots(base, secondEdit, firstEdit);
  assert.deepEqual(cellsOf(merged), ["A1", "B", "C", "D2"]);
});

test("mantém a edição enviada por último quando duas gravações alteram a mesma célula", () => {
  const base = layout(["A", "B"]);
  const earlier = layout(["A1", "B"]);
  const later = layout(["A2", "B"]);

  const merged = mergeLayoutSnapshots(base, later, earlier);
  assert.deepEqual(cellsOf(merged), ["A2", "B"]);
});

test("preserva a última versão quando a gravação atual não alterou a célula", () => {
  const base = layout(["A", "B"]);
  const desired = layout(["A", "B"]);
  const latest = layout(["A1", "B"]);

  const merged = mergeLayoutSnapshots(base, desired, latest);
  assert.deepEqual(cellsOf(merged), ["A1", "B"]);
});

test("respeita a alteração de tamanho da lista de células", () => {
  const base = layout(["A", "B", "C"]);
  const desired = layout(["A1", "B"]);
  const latest = layout(["A", "B", "C2"]);

  const merged = mergeLayoutSnapshots(base, desired, latest);
  assert.deepEqual(cellsOf(merged), ["A1", "B"]);
});
