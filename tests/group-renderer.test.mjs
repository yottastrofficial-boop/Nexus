import assert from "node:assert/strict";
import { renderCanvasGroups } from "../scripts/sheets/canvas-group-rendering.js";

const makeClassList = () => {
  const values = new Set();
  return {
    add: (...names) => names.forEach(name => values.add(name)),
    remove: (...names) => names.forEach(name => values.delete(name)),
    contains: name => values.has(name)
  };
};
const makeStyle = initial => ({
  ...initial,
  setProperty(name, value) { this[name] = value; },
  removeProperty(name) { delete this[name]; }
});
const component = (id, rect) => ({
  dataset: { id },
  style: makeStyle({ left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px`, zIndex: "4" }),
  classList: makeClassList(),
  hidden: false,
  offsetWidth: rect.w,
  offsetHeight: rect.h,
  getBoundingClientRect: () => ({
    left: rect.x, top: rect.y, right: rect.x + rect.w, bottom: rect.y + rect.h,
    width: rect.w, height: rect.h
  })
});
const components = [component("card-a", { x: 10, y: 20, w: 100, h: 80 })];
const surfaces = [];
const canvas = {
  dataset: {},
  querySelectorAll(selector) {
    if (selector === ".nexus-component") return components;
    if (selector === ".nexus-group-surface") return [...surfaces];
    return [];
  },
  append(surface) { surfaces.push(surface); }
};
const root = { querySelector: selector => selector === ".nexus-canvas" ? canvas : null };
const previousDocument = globalThis.document;
globalThis.document = {
  createElement() {
    const surface = {
      dataset: {},
      style: makeStyle({}),
      classList: makeClassList(),
      children: [],
      setAttribute() {},
      append(child) { this.children.push(child); },
      remove() {
        const index = surfaces.indexOf(this);
        if (index >= 0) surfaces.splice(index, 1);
      }
    };
    return surface;
  }
};

try {
  const sheet = {
    _mode: "edit",
    _currentLayout: {
      cardColor: "#273443",
      groups: [
        { id: "content-parent", kind: "container", componentIds: ["card-a"], childOrder: [{ type: "component", id: "card-a" }, { type: "group", id: "fixed-empty" }] },
        { id: "fixed-empty", kind: "section", parentGroupId: "content-parent", componentIds: [], geometryMode: "fixed", frame: { x: 200, y: 150, w: 240, h: 180 }, showHeader: true },
        { id: "content-empty", kind: "folder", componentIds: [] }
      ]
    }
  };

  const result = renderCanvasGroups(sheet, root);
  assert.equal(result.rendered, 2, "the fixed empty group and content parent should render; empty content group should not");
  const fixed = result.groupSurfacesById.get("fixed-empty");
  assert.ok(fixed, "fixed empty groups must have a surface");
  assert.equal(fixed.style.left, "200px");
  assert.equal(fixed.style.top, "150px");
  assert.equal(fixed.style.width, "240px");
  assert.equal(fixed.style.height, "180px");
  assert.equal(fixed.children.length, 9, "section headings and eight resize handles must be available on empty fixed groups");
  const handles = fixed.children.filter(child => child.className === "nexus-group-resize-handle");
  assert.equal(handles.length, 8, "edit-mode group surfaces must expose all eight resize directions");
  assert.deepEqual(handles.map(handle => handle.dataset.direction), ["n", "ne", "e", "se", "s", "sw", "w", "nw"]);

  const parent = result.groupSurfacesById.get("content-parent");
  assert.ok(parent, "content parent with a fixed child must render");
  assert.equal(parent.style.left, "10px");
  assert.equal(parent.style.top, "20px");
  assert.equal(parent.style.width, "430px");
  assert.equal(parent.style.height, "310px");
  assert.equal(result.groupSurfacesById.has("content-empty"), false,
    "empty content groups must not receive an invented frame");

  // Re-rendering must replace, not duplicate, the previous surfaces.
  const second = renderCanvasGroups(sheet, root);
  assert.equal(second.rendered, 2);
  assert.equal(surfaces.length, 2);
} finally {
  if (previousDocument === undefined) delete globalThis.document;
  else globalThis.document = previousDocument;
}

console.log("Canvas group renderer regressions passed.");
