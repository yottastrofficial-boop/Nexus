import assert from "node:assert/strict";
import { createLibraryPreviewFrame, getLibraryPreviewScale } from "../scripts/library/preview-renderer.js";

function createElement(tagName) {
  return {
    nodeType: 1,
    tagName,
    className: "",
    dataset: {},
    children: [],
    style: {
      setProperty(name, value) { this[name] = value; }
    },
    append(child) { this.children.push(child); }
  };
}

globalThis.document = { createElement };
const content = createElement("div");
const frame = createLibraryPreviewFrame(content, {
  contentWidth: 280,
  contentHeight: 200,
  viewportWidth: 64,
  viewportHeight: 64,
  kind: "theme"
});
const stage = frame.children[0];

assert.equal(frame.className, "nexus-library-preview-frame");
assert.equal(stage.className, "nexus-library-scaled-preview-stage");
assert.equal(stage.style.width, "280px");
assert.equal(stage.style.height, "200px");
assert.equal(stage.style.transform, "translate(-50%, -50%) scale(" +
  getLibraryPreviewScale({ contentWidth: 280, contentHeight: 200, viewportWidth: 64, viewportHeight: 64 }) + ")");
assert.equal(stage.children[0], content);
assert.equal(getLibraryPreviewScale({
  contentWidth: 280, contentHeight: 200, viewportWidth: 64, viewportHeight: 64
}), 64 / 280);

console.log("NEXUS scaled preview renderer: OK");
