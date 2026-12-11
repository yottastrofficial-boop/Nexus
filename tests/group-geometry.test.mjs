import test from "node:test";
import assert from "node:assert/strict";
import {
  getCanvasRelativeBounds,
  getGroupBoundsMap,
  getGroupContentBounds,
  getGroupCompositionBounds,
  normalizeGroupBounds,
  resizeGroupBounds,
  resolveGroupBounds,
  translateGroupBounds,
  translateGroupGeometry,
  getGroupCopyOffset,
  clampGroupMoveDelta
} from "../scripts/core/group-geometry.js";
import { buildGroupHierarchy } from "../scripts/core/group-hierarchy.js";

test("Canvas-relative bounds use rendered geometry and compensate for viewport scaling", () => {
  const canvas = {
    offsetWidth: 400, offsetHeight: 200,
    getBoundingClientRect: () => ({ left: 100, top: 50, width: 800, height: 400 })
  };
  const element = {
    style: { left: "999px", top: "999px", width: "1px", height: "1px" },
    getBoundingClientRect: () => ({ left: 140, top: 90, width: 160, height: 100 })
  };
  assert.deepEqual(getCanvasRelativeBounds(element, canvas), { x: 20, y: 20, w: 80, h: 50 });
});

test("Canvas-relative bounds fall back to layout offsets when DOM rectangles are unavailable", () => {
  assert.deepEqual(
    getCanvasRelativeBounds(
      { offsetLeft: 25, offsetTop: 35, offsetWidth: 120, offsetHeight: 60 },
      { offsetWidth: 800, offsetHeight: 600 }
    ),
    { x: 25, y: 35, w: 120, h: 60 }
  );
});

test("Canvas-relative bounds use layout offsets while the Canvas is not yet visible", () => {
  assert.deepEqual(
    getCanvasRelativeBounds(
      {
        offsetLeft: 30, offsetTop: 45, offsetWidth: 140, offsetHeight: 70,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 })
      },
      {
        offsetWidth: 800, offsetHeight: 600,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 })
      }
    ),
    { x: 30, y: 45, w: 140, h: 70 }
  );
});

test("manual frame expands around content without changing component geometry", () => {
  const content = { x: 100, y: 80, w: 120, h: 60 };
  const manual = { x: 80, y: 60, w: 180, h: 110 };
  assert.deepEqual(resolveGroupBounds({ manualBounds: manual }, content), manual);
  assert.deepEqual(content, { x: 100, y: 80, w: 120, h: 60 });
});

test("content outside a manual frame expands the group instead of clipping members", () => {
  assert.deepEqual(
    resolveGroupBounds({ manualBounds: { x: 20, y: 20, w: 80, h: 60 } }, { x: 10, y: 15, w: 120, h: 90 }),
    { x: 10, y: 15, w: 120, h: 90 }
  );
});

test("nested group frames contribute to their parent bounds", () => {
  const groups = [
    { id: "parent", componentIds: ["a"] },
    { id: "child", parentGroupId: "parent", componentIds: ["b"], manualBounds: { x: 5, y: 5, w: 300, h: 200 } }
  ];
  const components = [
    { id: "a", x: 100, y: 100, w: 40, h: 30 },
    { id: "b", x: 120, y: 120, w: 40, h: 30 }
  ];
  const tree = buildGroupHierarchy(groups, components);
  const bounds = getGroupBoundsMap(groups, components, tree);
  assert.deepEqual(bounds.get("child"), { x: 5, y: 5, w: 300, h: 200 });
  assert.deepEqual(bounds.get("parent"), { x: 5, y: 5, w: 300, h: 200 });
});

test("parent content bounds include expanded nested child frames but exclude the parent's own manual frame", () => {
  const groups = [
    { id:"root", manualBounds:{x:0,y:0,w:500,h:400}, componentIds:["root-card"] },
    { id:"child", parentGroupId:"root", componentIds:["child-card"] },
    { id:"leaf", parentGroupId:"child", manualBounds:{x:40,y:30,w:320,h:210}, componentIds:["leaf-card"] }
  ];
  const components = [
    {id:"root-card",x:10,y:10,w:40,h:30},
    {id:"child-card",x:100,y:90,w:60,h:40},
    {id:"leaf-card",x:120,y:100,w:30,h:20}
  ];
  const tree = buildGroupHierarchy(groups, components);
  assert.deepEqual(
    getGroupContentBounds("root", groups, components, tree),
    {x:10,y:10,w:350,h:230},
    "the parent content envelope must include the nested leaf frame, not the parent's own manual frame"
  );
  assert.deepEqual(
    getGroupContentBounds("child", groups, components, tree),
    {x:40,y:30,w:320,h:210}
  );
});

test("resize supports all eight directions and keeps the opposite edge fixed", () => {
  const start = { x: 100, y: 100, w: 200, h: 120 };
  assert.deepEqual(resizeGroupBounds(start, "e", 40, 0, { width: 800, height: 800 }), { x: 100, y: 100, w: 240, h: 120 });
  assert.deepEqual(resizeGroupBounds(start, "w", 40, 0, { width: 800, height: 800 }), { x: 140, y: 100, w: 160, h: 120 });
  assert.deepEqual(resizeGroupBounds(start, "n", 0, -20, { width: 800, height: 800 }), { x: 100, y: 80, w: 200, h: 140 });
  assert.deepEqual(resizeGroupBounds(start, "s", 0, 20, { width: 800, height: 800 }), { x: 100, y: 100, w: 200, h: 140 });
  assert.deepEqual(resizeGroupBounds(start, "se", 25, 15, { width: 800, height: 800 }), { x: 100, y: 100, w: 225, h: 135 });
  assert.deepEqual(resizeGroupBounds(start, "ne", 20, -15, { width: 800, height: 800 }), { x: 100, y: 85, w: 220, h: 135 });
  assert.deepEqual(resizeGroupBounds(start, "sw", -20, 15, { width: 800, height: 800 }), { x: 80, y: 100, w: 220, h: 135 });
  assert.deepEqual(resizeGroupBounds(start, "nw", 20, 15, { width: 800, height: 800 }), { x: 120, y: 115, w: 180, h: 105 });
});

test("resize respects grid, minimum size and canvas limits", () => {
  assert.deepEqual(
    resizeGroupBounds({ x: 100, y: 100, w: 200, h: 120 }, "nw", -17, -13, { width: 800, height: 800 }, { grid: 20 }),
    { x: 80, y: 80, w: 220, h: 140 }
  );
  assert.deepEqual(
    resizeGroupBounds({ x: 0, y: 0, w: 110, h: 80 }, "nw", 1000, 1000, { width: 800, height: 800 }),
    { x: 10, y: 10, w: 100, h: 70 }
  );
  assert.deepEqual(
    resizeGroupBounds({ x:700, y:100, w:100, h:100 }, "e", 200, 0, { width:800, height:800 }),
    { x:700, y:100, w:100, h:100 }
  );
  assert.equal(normalizeGroupBounds({ x: NaN, y: 0, w: 10, h: 10 }), null);
});

test("a saved manual frame survives a relative Library placement round-trip", () => {
  const sourceGroups = [{ id:"root", manualBounds:{ x:-20, y:10, w:260, h:180 } }];
  const sourceComponents = [
    { id:"a", x:0, y:0, w:100, h:60 },
    { id:"b", x:130, y:80, w:80, h:50 }
  ];
  const compositionBounds = getGroupCompositionBounds(sourceGroups, sourceComponents);
  const relative = {
    ...sourceGroups[0].manualBounds,
    x:sourceGroups[0].manualBounds.x - compositionBounds.x,
    y:sourceGroups[0].manualBounds.y - compositionBounds.y
  };
  const relativeGroups = [{ id:"root", manualBounds:relative }];
  const relativeComponents = sourceComponents.map(component => ({
    ...component,
    x:component.x - compositionBounds.x,
    y:component.y - compositionBounds.y
  }));
  const libraryBounds = getGroupCompositionBounds(relativeGroups, relativeComponents);
  const placement = { x:300, y:220 };
  const restored = translateGroupBounds(relative, placement.x - libraryBounds.x, placement.y - libraryBounds.y);
  assert.deepEqual(restored, { x:300, y:230, w:260, h:180 });
});

test("legacy compositions with missing coordinates retain a valid placement rectangle", () => {
  assert.deepEqual(getGroupCompositionBounds([], [{ id:"legacy", w:100, h:50 }]), {x:0,y:0,w:100,h:50});
});

test("manual frames translate and composition bounds include their expansion", () => {
  assert.deepEqual(
    translateGroupBounds({ x: 20, y: 30, w: 200, h: 100 }, 15, -5),
    { x: 35, y: 25, w: 200, h: 100 }
  );
  assert.deepEqual(
    getGroupCompositionBounds(
      [{ manualBounds: { x: -10, y: -5, w: 250, h: 160 } }],
      [{ id: "a", x: 0, y: 0, w: 100, h: 60 }]
    ),
    { x: -10, y: -5, w: 250, h: 160 }
  );
});


test("group geometry translation preserves manual frames and automatic layout origins", () => {
  assert.deepEqual(
    translateGroupGeometry({
      id:"nested",
      manualBounds:{x:10,y:20,w:180,h:100},
      layoutOrigin:{x:24,y:36}
    }, 40, -10),
    {
      id:"nested",
      manualBounds:{x:50,y:10,w:180,h:100},
      layoutOrigin:{x:64,y:26}
    }
  );
});

test("composition duplication uses one bounded offset near Canvas edges", () => {
  assert.deepEqual(
    getGroupCopyOffset({x:640,y:120,w:160,h:100},{width:800,height:800},20),
    {x:-20,y:20}
  );
  assert.deepEqual(
    getGroupCopyOffset({x:20,y:20,w:160,h:100},{width:800,height:800},20),
    {x:20,y:20}
  );
});


test("group movement keeps the entire expanded frame inside the Canvas", () => {
  assert.deepEqual(
    clampGroupMoveDelta(50, -80, {x:700,y:100,w:100,h:100}, {width:800,height:800}),
    {x:0,y:-80}
  );
  assert.deepEqual(
    clampGroupMoveDelta(-200, 200, {x:100,y:100,w:100,h:100}, {width:800,height:800}),
    {x:-100,y:200}
  );
});

test("visible parent bounds exclude descendants hidden by inherited group state", () => {
  const groups = [
    { id: "visible-parent", componentIds: ["visible-card"] },
    { id: "hidden-child", parentGroupId: "visible-parent", hidden: true, componentIds: ["hidden-card"] }
  ];
  const components = [
    { id: "visible-card", x: 10, y: 10, w: 100, h: 50 },
    { id: "hidden-card", x: 400, y: 400, w: 100, h: 50 }
  ];
  const visibleBounds = getGroupBoundsMap(groups, components, null, { visibleOnly: true });
  assert.deepEqual(visibleBounds.get("visible-parent"), { x: 10, y: 10, w: 100, h: 50 });
  assert.equal(visibleBounds.has("hidden-child"), false);
});


test("composition bounds include expanded manual frames at every nested level", () => {
  const groups = [
    { id:"root", manualBounds:{x:100,y:100,w:180,h:120} },
    { id:"middle", parentGroupId:"root", manualBounds:{x:70,y:60,w:260,h:190} },
    { id:"leaf", parentGroupId:"middle", manualBounds:{x:20,y:15,w:340,h:240} }
  ];
  const components = [{id:"card",x:120,y:110,w:80,h:50}];
  assert.deepEqual(
    getGroupCompositionBounds(groups, components),
    {x:20,y:15,w:340,h:240},
    "outer composition placement must include the widest nested manual frame"
  );
});
