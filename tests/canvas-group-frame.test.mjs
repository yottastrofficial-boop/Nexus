import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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


// Persistence and visual selection contracts for the live Actor Sheet.
const actorSheetSource = await readFile(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const saveStart = actorSheetSource.indexOf("async _saveCanvas(html, touchedIds = [])");
const saveEnd = actorSheetSource.indexOf("_setSelection(html, ids", saveStart);
assert.ok(saveStart >= 0 && saveEnd > saveStart, "Canvas persistence method must exist");
const saveMethod = actorSheetSource.slice(saveStart, saveEnd);
assert.match(saveMethod, /resolveGroupFrameMap\(/,
  "Saving the Canvas must resolve frames from the canonical hierarchy and nested manual frames");
assert.match(saveMethod, /const frame = frameRects\.get\(String\(group\.id\)\)/,
  "Each saved group must use the canonical resolved frame");
assert.match(saveMethod, /if \(frame\) Object\.assign\(group, frame\)/,
  "Manual frames must be preserved while automatic parent frames include nested manual frames");
assert.doesNotMatch(saveMethod, /Object\.assign\(group, \{ z:minZ, x:minX, y:minY, w:maxX-minX, h:maxY-minY \}\)/,
  "Saving must not overwrite manually resized group frames with component-only bounds");

const selectionStart = actorSheetSource.indexOf("_setSelection(html, ids");
const selectionEnd = actorSheetSource.indexOf("_selectAll(html)", selectionStart);
const selectionMethod = actorSheetSource.slice(selectionStart, selectionEnd);
assert.match(selectionMethod, /classList\.toggle\("is-group-selected-member", memberSelected\)/,
  "Selecting an entire group must mark its members so individual borders do not create internal dividers");
assert.match(selectionMethod, /const inspectingMember = selected && !!relatedGroup && !resolvedGroup/,
  "Full-group selection must not apply the individual-member inspection outline to every child");
assert.match(selectionMethod, /classList\.toggle\("is-group-inspecting", inspectingMember\)/,
  "Only a single selected member should receive the individual inspection outline");

const interactionsSource = await readFile(new URL("../scripts/sheets/canvas-interactions.js", import.meta.url), "utf8");
const setSelectionStart = interactionsSource.indexOf("const setSelection =");
const setSelectionEnd = interactionsSource.indexOf("const openComponentInspector", setSelectionStart);
const setSelectionMethod = interactionsSource.slice(setSelectionStart, setSelectionEnd);
assert.match(setSelectionMethod, /surface\.classList\.toggle\("is-selected", explicitlySelected\)/,
  "A group surface should receive the selected outline only when the group itself is selected");
assert.doesNotMatch(setSelectionMethod, /hasSelectedMember/,
  "Selecting one child must not turn every ancestor group surface into a competing selected outline");

const css = await readFile(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
const finalGroupSelectionStyles = css.slice(css.lastIndexOf("/* Ajustes de geometria, seleção e molduras recuperados"));
assert.match(finalGroupSelectionStyles, /\.nexus-canvas \.nexus-component\.is-group-member,[\s\S]*?background: transparent !important;[\s\S]*?border-color: transparent !important;[\s\S]*?border-radius: 0 !important;/,
  "Grouped components must not reintroduce individual backgrounds, borders, or rounded card corners");
assert.match(finalGroupSelectionStyles, /\.nexus-canvas \.nexus-component\.is-group-selected-member[\s\S]*?background: transparent !important;[\s\S]*?border-color: transparent !important;/,
  "Whole-group selection must preserve the shared surface without individual member borders");
assert.match(finalGroupSelectionStyles, /\.nexus-canvas \.nexus-component\.is-group-inspecting[\s\S]*?outline: 1px dashed[\s\S]*?background: transparent !important;/,
  "Inspecting a grouped member must use an outline without painting an individual card surface");


// Related members use a subtle outline while the shared group surface remains authoritative.
const relatedSelectionCss = await readFile(new URL("../styles/nexus-canvas-selection.css", import.meta.url), "utf8");
const systemManifest = JSON.parse(await readFile(new URL("../system.json", import.meta.url), "utf8"));
assert.match(selectionMethod, /const related = !selected && relatedComponentIds\.has\(el\.dataset\.id\)/,
  "Only unselected members related to the active component should receive the sibling state");
assert.match(selectionMethod, /classList\.toggle\("is-group-related", related\)/,
  "The sheet must apply the related-member state used by the isolated Canvas stylesheet");
assert.ok(systemManifest.styles.indexOf("styles/nexus-canvas-selection.css") > systemManifest.styles.indexOf("styles/nexus-design-system.css")
  && systemManifest.styles.indexOf("styles/nexus-canvas-selection.css") < systemManifest.styles.indexOf("styles/nexus-floating-panels.css"),
  "Canvas selection overrides must load after the Design System while preserving the floating panels stylesheet as the final layer");
assert.match(relatedSelectionCss, /\.nexus-component\.is-group-member\.is-group-related:not\(\.is-selected\):not\(\.is-group-selected-member\)/,
  "The related-member contour must not affect the active member or whole-group selection");
assert.match(relatedSelectionCss, /outline: 1px solid color-mix\(/,
  "Related members should receive a subtle translucent outline");
assert.match(relatedSelectionCss, /background: transparent !important;[\s\S]*?border-color: transparent !important;[\s\S]*?box-shadow: none !important;/,
  "Related members must not paint individual card backgrounds, borders, or shadows");
