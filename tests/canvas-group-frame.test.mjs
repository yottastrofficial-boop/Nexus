import test from "node:test";
import assert from "node:assert/strict";
import { resolveGroupFrameRect, resolveGroupFrameMap, setManualGroupFrame } from "../scripts/core/group-frame-geometry.js";

const members = [
  { x: 20, y: 30, w: 100, h: 50 },
  { x: 180, y: 90, w: 60, h: 40 }
];

test("legacy groups continue deriving their frame from visible member geometry", () => {
  assert.deepEqual(resolveGroupFrameRect({ id: "legacy", x: 0, y: 0, w: 10, h: 10 }, members), {
    x: 20, y: 30, w: 220, h: 100
  });
});

test("manual group frames remain independent from member geometry", () => {
  assert.deepEqual(resolveGroupFrameRect({
    id: "manual", boundsMode: "manual", x: 5, y: 8, w: 400, h: 260
  }, members), { x: 5, y: 8, w: 400, h: 260 });
});

test("invalid manual frame data safely falls back to content bounds", () => {
  assert.deepEqual(resolveGroupFrameRect({
    boundsMode: "manual", x: 5, y: 8, w: 0, h: 260
  }, members), { x: 20, y: 30, w: 220, h: 100 });
});

test("manual resizing changes only the group frame and preserves member records", () => {
  const group = { id: "g", name: "Grupo" };
  const before = structuredClone(members);
  assert.equal(setManualGroupFrame(group, { x: 10, y: 15, w: 360, h: 220 }), true);
  assert.deepEqual(group, {
    id: "g", name: "Grupo", boundsMode: "manual", x: 10, y: 15, w: 360, h: 220
  });
  assert.deepEqual(members, before);
});

test("manual frame setter rejects invalid rectangles without partial mutation", () => {
  const group = { id: "g", boundsMode: "manual", x: 1, y: 2, w: 30, h: 40 };
  const before = structuredClone(group);
  assert.equal(setManualGroupFrame(group, { x: 4, y: 5, w: -1, h: 60 }), false);
  assert.deepEqual(group, before);
});

test("automatic parent frames include visible nested manual subgroup frames", () => {
  const groups = [
    { id: "root", componentIds: ["loose"] },
    { id: "child", parentGroupId: "root", componentIds: ["middle"] },
    { id: "grandchild", parentGroupId: "child", componentIds: ["deep"], boundsMode: "manual", x: 0, y: 0, w: 300, h: 200 }
  ];
  const visibleRects = [
    { id: "loose", x: 400, y: 50, w: 40, h: 30 },
    { id: "middle", x: 350, y: 50, w: 40, h: 30 },
    { id: "deep", x: 50, y: 60, w: 30, h: 30 }
  ];

  const frames = resolveGroupFrameMap(groups, visibleRects);
  assert.deepEqual(frames.get("grandchild"), { x: 0, y: 0, w: 300, h: 200 });
  assert.deepEqual(frames.get("child"), { x: 0, y: 0, w: 390, h: 200 });
  assert.deepEqual(frames.get("root"), { x: 0, y: 0, w: 440, h: 200 });
});

test("hidden nested groups do not contribute a stale manual frame to visible parents", () => {
  const groups = [
    { id: "root", componentIds: ["loose"] },
    { id: "child", parentGroupId: "root", componentIds: ["hidden"], boundsMode: "manual", x: 0, y: 0, w: 300, h: 200 }
  ];
  const frames = resolveGroupFrameMap(groups, [
    { id: "loose", x: 400, y: 50, w: 40, h: 30 }
  ]);

  assert.equal(frames.has("child"), false);
  assert.deepEqual(frames.get("root"), { x: 400, y: 50, w: 40, h: 30 });
});

test("a manual parent frame remains independent from larger nested subgroup frames", () => {
  const groups = [
    { id: "root", componentIds: ["loose"], boundsMode: "manual", x: 20, y: 30, w: 80, h: 60 },
    { id: "child", parentGroupId: "root", componentIds: ["nested"], boundsMode: "manual", x: 0, y: 0, w: 300, h: 200 }
  ];
  const frames = resolveGroupFrameMap(groups, [
    { id: "loose", x: 40, y: 50, w: 20, h: 20 },
    { id: "nested", x: 60, y: 70, w: 20, h: 20 }
  ]);

  assert.deepEqual(frames.get("child"), { x: 0, y: 0, w: 300, h: 200 });
  assert.deepEqual(frames.get("root"), { x: 20, y: 30, w: 80, h: 60 });
});
