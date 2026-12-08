import assert from "node:assert/strict";
import { mergeLayoutSnapshots } from "../scripts/core/layout-merge.js";

const base = {
  groups: [
    { id: "a", name: "A", x: 0 },
    { id: "b", name: "B", x: 10 },
    { id: "c", name: "C", x: 20 }
  ]
};

const desiredReorder = {
  groups: [
    { id: "b", name: "B", x: 10 },
    { id: "a", name: "A", x: 0 },
    { id: "c", name: "C", x: 20 }
  ]
};
const latestContentChange = {
  groups: [
    { id: "a", name: "A", x: 0 },
    { id: "b", name: "B", x: 10 },
    { id: "c", name: "C atualizado", x: 20 }
  ]
};
const reordered = mergeLayoutSnapshots(base, desiredReorder, latestContentChange);
assert.deepEqual(reordered.groups.map(group => group.id), ["b", "a", "c"], "a submitted reorder must survive unrelated concurrent property changes");
assert.equal(reordered.groups.find(group => group.id === "c").name, "C atualizado", "concurrent edits to separate group properties must remain");

const latestReorder = {
  groups: [
    { id: "c", name: "C", x: 20 },
    { id: "a", name: "A", x: 0 },
    { id: "b", name: "B", x: 10 }
  ]
};
const desiredContentChange = {
  groups: [
    { id: "a", name: "A editado", x: 0 },
    { id: "b", name: "B", x: 10 },
    { id: "c", name: "C", x: 20 }
  ]
};
const latestOrderWins = mergeLayoutSnapshots(base, desiredContentChange, latestReorder);
assert.deepEqual(latestOrderWins.groups.map(group => group.id), ["c", "a", "b"], "latest concurrent order must survive when the submitted edit did not reorder");
assert.equal(latestOrderWins.groups.find(group => group.id === "a").name, "A editado");

const bothReordered = mergeLayoutSnapshots(base, desiredReorder, latestReorder);
assert.deepEqual(bothReordered.groups.map(group => group.id), ["b", "a", "c"], "the submitted order wins when both writers reorder the same collection");

const desiredInsertion = {
  groups: [
    { id: "a", name: "A", x: 0 },
    { id: "new", name: "Novo", x: 5 },
    { id: "b", name: "B", x: 10 },
    { id: "c", name: "C", x: 20 }
  ]
};
const insertion = mergeLayoutSnapshots(base, desiredInsertion, latestContentChange);
assert.deepEqual(insertion.groups.map(group => group.id), ["a", "new", "b", "c"], "the submitted position of a newly inserted item must be preserved");

console.log("NEXUS layout merge ordering: tests passed.");
