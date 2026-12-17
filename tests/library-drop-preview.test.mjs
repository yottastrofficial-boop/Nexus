import assert from "node:assert/strict";
import {
  getLibraryDropDimensions,
  getLibraryDropPreviewGeometry,
  getLibraryDropPosition,
  readLibraryDragPreview,
  setActiveLibraryDragPreview,
  clearActiveLibraryDragPreview
} from "../scripts/core/library-drop-preview.js";

const componentTypes = {
  panel: { w: 260, h: 140 },
  portrait: { w: 120, h: 180 }
};

assert.deepEqual(getLibraryDropDimensions({ type: "panel" }, componentTypes), {
  width: 260, height: 140
});
assert.deepEqual(getLibraryDropDimensions({ type: "panel", settings: { w: 310, h: 90 } }, componentTypes), {
  width: 310, height: 90
});
assert.deepEqual(getLibraryDropDimensions({
  kind: "group",
  components: [
    { type: "panel", x: 10, y: 20, w: 200, h: 100 },
    { type: "portrait", x: 250, y: -10 }
  ]
}, componentTypes), {
  width: 360, height: 180
});
assert.deepEqual(getLibraryDropDimensions({ w: "invalid", h: Infinity }), {
  width: 220, height: 120
});

const rect = { left: 50, top: 30, width: 400, height: 200 };
const geometry = getLibraryDropPreviewGeometry({
  canvasRect: rect,
  clientX: 250,
  clientY: 130,
  layoutWidth: 800,
  layoutHeight: 400,
  dimensions: { width: 200, height: 100 }
});
assert.deepEqual(geometry, { width: 100, height: 50, left: 200, top: 100 });

const edgeGeometry = getLibraryDropPreviewGeometry({
  canvasRect: rect,
  clientX: 50,
  clientY: 30,
  layoutWidth: 800,
  layoutHeight: 400,
  dimensions: { width: 1200, height: 800 }
});
assert.equal(edgeGeometry.width, 400);
assert.equal(edgeGeometry.height, 200);
assert.equal(edgeGeometry.left, 200);
assert.equal(edgeGeometry.top, 100);

assert.deepEqual(getLibraryDropPosition({
  canvasRect: rect,
  clientX: 250,
  clientY: 130,
  layoutWidth: 800,
  layoutHeight: 400,
  dimensions: { width: 200, height: 100 }
}), { x: 300, y: 150 });
assert.deepEqual(getLibraryDropPosition({
  canvasRect: rect,
  clientX: 450,
  clientY: 230,
  layoutWidth: 800,
  layoutHeight: 400,
  dimensions: { width: 200, height: 100 }
}), { x: 600, y: 300 });

const payload = { resources: [{ name: "Painel", type: "panel" }, { name: "Retrato" }] };
assert.deepEqual(readLibraryDragPreview({
  getData: mime => mime === "application/x-nexus-library-resource" ? JSON.stringify(payload) : ""
}), { entry: payload.resources[0], count: 2 });
setActiveLibraryDragPreview(payload);
assert.deepEqual(readLibraryDragPreview({ getData: () => "" }), { entry: payload.resources[0], count: 2 },
  "Same-document metadata must remain available while DataTransfer is protected during dragover.");
clearActiveLibraryDragPreview();
assert.equal(readLibraryDragPreview({ getData: () => "not-json" }), null);
assert.equal(readLibraryDragPreview({ getData: () => "x".repeat(1048577) }), null);

console.log("NEXUS Canvas library drop preview: OK");
