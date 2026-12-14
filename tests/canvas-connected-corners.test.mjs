import assert from "node:assert/strict";
import { updateCanvasConnectedCorners } from "../scripts/sheets/canvas-connected-corners.js";

function makeNode(kind, id, rect, { groupId = "", parentGroupId = "", hidden = false } = {}) {
  const classes = new Set();
  return {
    kind,
    rect: { ...rect },
    dataset: { id, groupId: kind === "group" ? id : groupId, parentGroupId },
    hidden,
    classList: {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      contains: name => classes.has(name)
    },
    getBoundingClientRect() {
      return {
        ...this.rect,
        right: this.rect.left + this.rect.width,
        bottom: this.rect.top + this.rect.height
      };
    },
    offsetWidth: rect.width,
    offsetHeight: rect.height,
    style: { width: `${rect.width}px`, height: `${rect.height}px` }
  };
}

function makeCanvas(nodes) {
  return {
    querySelectorAll(selector) {
      if (selector === ".nexus-component") return nodes.filter(node => node.kind === "component");
      if (selector === ".nexus-group-surface") return nodes.filter(node => node.kind === "group");
      return [];
    }
  };
}

const has = (node, corner) => node.classList.contains(`nexus-${node.kind}-corner-square-${corner}`);
const run = nodes => updateCanvasConnectedCorners(makeCanvas(nodes));

// Full shared edge.
{
  const a = makeNode("component", "a", { left: 0, top: 0, width: 100, height: 100 });
  const b = makeNode("component", "b", { left: 100, top: 0, width: 100, height: 100 });
  const result = run([a, b]);
  assert.equal(result.contacts, 1);
  assert.ok(has(a, "tr") && has(a, "br"));
  assert.ok(has(b, "tl") && has(b, "bl"));
}

// A true T-junction: the short edge touches the middle of a longer edge.
{
  const stem = makeNode("component", "stem", { left: 0, top: 0, width: 200, height: 100 });
  const upper = makeNode("component", "upper", { left: 200, top: 20, width: 100, height: 30 });
  const lower = makeNode("component", "lower", { left: 200, top: 50, width: 100, height: 30 });
  run([stem, upper, lower]);
  assert.ok(has(upper, "tl") && has(upper, "bl"));
  assert.ok(has(lower, "tl") && has(lower, "bl"));
  assert.equal(has(stem, "tr"), false);
  assert.equal(has(stem, "br"), false);
}

// Corner-only contact.
{
  const a = makeNode("component", "a", { left: 0, top: 0, width: 100, height: 100 });
  const b = makeNode("component", "b", { left: 100, top: 100, width: 100, height: 100 });
  run([a, b]);
  assert.ok(has(a, "br"));
  assert.ok(has(b, "tl"));
  assert.equal(has(a, "tr"), false);
}

// Four surfaces meeting at one point.
{
  const nw = makeNode("component", "nw", { left: 0, top: 0, width: 100, height: 100 });
  const ne = makeNode("component", "ne", { left: 100, top: 0, width: 100, height: 100 });
  const sw = makeNode("component", "sw", { left: 0, top: 100, width: 100, height: 100 });
  const se = makeNode("component", "se", { left: 100, top: 100, width: 100, height: 100 });
  run([nw, ne, sw, se]);
  assert.ok(has(nw, "br"));
  assert.ok(has(ne, "bl"));
  assert.ok(has(sw, "tr"));
  assert.ok(has(se, "tl"));
}

// Sub-pixel rounding is tolerated, but a visible 1.5px gap is not treated as contact.
{
  const a = makeNode("component", "a", { left: 0, top: 0, width: 100, height: 100 });
  const fractional = makeNode("component", "fractional", { left: 100.5, top: 0, width: 100, height: 100 });
  run([a, fractional]);
  assert.ok(has(a, "tr") && has(fractional, "tl"));

  const separatedA = makeNode("component", "separated-a", { left: 0, top: 0, width: 100, height: 100 });
  const separatedB = makeNode("component", "separated-b", { left: 101.5, top: 0, width: 100, height: 100 });
  run([separatedA, separatedB]);
  assert.equal(has(separatedA, "tr"), false);
  assert.equal(has(separatedB, "tl"), false);
}

// Old contact classes are removed after geometry changes.
{
  const a = makeNode("component", "a", { left: 0, top: 0, width: 100, height: 100 });
  const b = makeNode("component", "b", { left: 100, top: 0, width: 100, height: 100 });
  const canvas = makeCanvas([a, b]);
  updateCanvasConnectedCorners(canvas);
  assert.ok(has(a, "tr"));
  b.rect.left = 104;
  updateCanvasConnectedCorners(canvas);
  assert.equal(has(a, "tr"), false);
}

// A member may meet its own/ancestor frame, but must not square the frame itself.
{
  const outer = makeNode("group", "outer", { left: 0, top: 0, width: 100, height: 100 });
  const inner = makeNode("group", "inner", { left: 0, top: 0, width: 100, height: 100 }, { parentGroupId: "outer" });
  const member = makeNode("component", "member", { left: 0, top: 0, width: 100, height: 100 }, { groupId: "inner" });
  run([outer, inner, member]);
  assert.ok(has(member, "tl") && has(member, "br"));
  assert.equal(has(outer, "tl"), false);
  assert.equal(has(inner, "br"), false);
}

// Independent group frames that touch share square corners at their junction.
{
  const left = makeNode("group", "left", { left: 0, top: 0, width: 100, height: 100 });
  const right = makeNode("group", "right", { left: 100, top: 0, width: 100, height: 100 });
  run([left, right]);
  assert.ok(has(left, "tr") && has(left, "br"));
  assert.ok(has(right, "tl") && has(right, "bl"));
}

// Hidden surfaces never contribute to contact geometry.
{
  const visible = makeNode("component", "visible", { left: 0, top: 0, width: 100, height: 100 });
  const hidden = makeNode("component", "hidden", { left: 100, top: 0, width: 100, height: 100 }, { hidden: true });
  const result = run([visible, hidden]);
  assert.equal(result.surfaces, 1);
  assert.equal(has(visible, "tr"), false);
}

console.log("Canvas connected-corner geometry regressions passed.");
