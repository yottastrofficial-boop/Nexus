import test from "node:test";
import assert from "node:assert/strict";
import { applyGroupLayouts, normalizeGroupPresentation } from "../scripts/core/group-composition.js";

const makeComponents = () => [
  { id: "a", x: 0, y: 0, w: 40, h: 20 },
  { id: "b", x: 0, y: 0, w: 30, h: 10 },
  { id: "c", x: 0, y: 0, w: 20, h: 30 }
];

test("free layout preserves member geometry and does not create a layout origin", () => {
  const source = makeComponents();
  source[0].x = 17;
  source[0].y = 29;
  const result = applyGroupLayouts([{ id: "g", componentIds: ["a", "b", "c"], layoutMode: "free" }], source);
  assert.deepEqual(result.components.map(item => [item.id, item.x, item.y, item.w, item.h]), [
    ["a", 17, 29, 40, 20],
    ["b", 0, 0, 30, 10],
    ["c", 0, 0, 20, 30]
  ]);
  assert.equal(result.groups[0].layoutOrigin, undefined);
});

test("horizontal stack uses stable order, spacing and cross-axis alignment without scaling", () => {
  const result = applyGroupLayouts([{
    id: "g", componentIds: ["a", "b", "c"], layoutMode: "horizontal",
    layoutOrigin: { x: 10, y: 20 }, padding: 5, gap: 10, align: "center"
  }], makeComponents());
  assert.deepEqual(result.components.map(item => [item.id, item.x, item.y]), [
    ["a", 15, 30], ["b", 65, 35], ["c", 105, 25]
  ]);
  assert.deepEqual(result.components.map(item => [item.w, item.h]), [[40, 20], [30, 10], [20, 30]]);
});

test("vertical stack positions members from top to bottom with centered cross-axis alignment", () => {
  const result = applyGroupLayouts([{
    id: "g", componentIds: ["a", "b", "c"], layoutMode: "vertical",
    layoutOrigin: { x: 10, y: 20 }, padding: 5, gap: 10, align: "center"
  }], makeComponents());
  assert.deepEqual(result.components.map(item => [item.id, item.x, item.y]), [
    ["a", 15, 25], ["b", 20, 55], ["c", 25, 75]
  ]);
});

test("grid layout fills rows in reading order and keeps the final partial row", () => {
  const result = applyGroupLayouts([{
    id: "g", componentIds: ["a", "b", "c"], layoutMode: "grid",
    columns: 2, layoutOrigin: { x: 10, y: 20 }, padding: 5, gap: 10
  }], makeComponents());
  assert.deepEqual(result.components.map(item => [item.id, item.x, item.y]), [
    ["a", 15, 25], ["b", 65, 25], ["c", 15, 55]
  ]);
});

test("reapplying the same layout is idempotent", () => {
  const first = applyGroupLayouts([{
    id: "g", componentIds: ["a", "b", "c"], layoutMode: "grid",
    columns: 2, layoutOrigin: { x: 10, y: 20 }, padding: 5, gap: 10, align: "center"
  }], makeComponents());
  const second = applyGroupLayouts(first.groups, first.components);
  assert.deepEqual(
    second.components.map(item => [item.id, item.x, item.y, item.w, item.h]),
    first.components.map(item => [item.id, item.x, item.y, item.w, item.h])
  );
  assert.deepEqual(second.groups[0].layoutOrigin, first.groups[0].layoutOrigin);
});

test("section defaults to a visible header and includes its height in the content origin", () => {
  const presentation = normalizeGroupPresentation({ id: "s", kind: "section", name: "Defesa" });
  assert.equal(presentation.showHeader, true);
  assert.equal(presentation.title, "Defesa");
  const result = applyGroupLayouts([{
    id: "s", kind: "section", componentIds: ["a"],
    layoutMode: "vertical", layoutOrigin: { x: 10, y: 20 }, padding: 5
  }], makeComponents());
  assert.deepEqual([result.components[0].x, result.components[0].y], [15, 53]);
});

test("presentation settings are bounded and invalid values fall back safely", () => {
  const value = normalizeGroupPresentation({
    id: "g", kind: "unknown", layoutMode: "unknown", gap: 500,
    padding: -10, columns: 99, align: "fill", showHeader: "yes"
  });
  assert.equal(value.kind, "container");
  assert.equal(value.layoutMode, "free");
  assert.equal(value.gap, 120);
  assert.equal(value.padding, 0);
  assert.equal(value.columns, 12);
  assert.equal(value.align, "start");
  assert.equal(value.borderWidth, 1);
  assert.equal(value.showHeader, false);
});
