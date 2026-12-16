import test from "node:test";
import assert from "node:assert/strict";
import { filterLayerEntries } from "../scripts/sheets/layer-filter.js";

const entries = [
  { id: "g1", label: "Atributos", depth: 0, kind: "group" },
  { id: "c1", label: "Força", depth: 1, kind: "component" },
  { id: "c2", label: "Destreza", depth: 1, kind: "component" },
  { id: "g2", label: "Inventário", depth: 0, kind: "group" },
  { id: "g3", label: "Armas", depth: 1, kind: "group" },
  { id: "c3", label: "Espada", depth: 2, kind: "component" }
];

test("layer search keeps matching entries and their ancestor groups", () => {
  const result = filterLayerEntries(entries, "espada");
  assert.deepEqual([...result.visibleIds], ["g2", "g3", "c3"]);
  assert.deepEqual([...result.matchingIds], ["c3"]);
  assert.equal(result.matchingCount, 1);
  assert.equal(result.totalCount, 6);
});

test("layer search is case-insensitive and trims the query", () => {
  const result = filterLayerEntries(entries, "  FORÇA ");
  assert.deepEqual([...result.visibleIds], ["g1", "c1"]);
});

test("empty layer search restores every row", () => {
  const result = filterLayerEntries(entries, " ");
  assert.deepEqual([...result.visibleIds], entries.map(entry => entry.id));
  assert.equal(result.matchingCount, 6);
});
