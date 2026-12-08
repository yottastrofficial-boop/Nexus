import test from "node:test";
import assert from "node:assert/strict";
import { observeCanvasConnectedCorners } from "../scripts/sheets/canvas-connected-corners.js";

test("geometry observers track dynamically inserted and removed Canvas surfaces", () => {
  const original = new Map(["ResizeObserver", "MutationObserver", "requestAnimationFrame", "cancelAnimationFrame"]
    .map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const resizeInstances = [];
  const mutationInstances = [];
  const cancelledFrames = [];
  let nextFrame = 0;

  class FakeResizeObserver {
    constructor(callback) { this.callback = callback; this.observed = new Set(); this.unobserved = new Set(); this.disconnected = false; resizeInstances.push(this); }
    observe(node) { this.observed.add(node); }
    unobserve(node) { this.observed.delete(node); this.unobserved.add(node); }
    disconnect() { this.disconnected = true; this.observed.clear(); }
  }
  class FakeMutationObserver {
    constructor(callback) { this.callback = callback; this.disconnected = false; mutationInstances.push(this); }
    observe() {}
    disconnect() { this.disconnected = true; }
    trigger() { this.callback([]); }
  }

  Object.defineProperties(globalThis, {
    ResizeObserver: { configurable: true, writable: true, value: FakeResizeObserver },
    MutationObserver: { configurable: true, writable: true, value: FakeMutationObserver },
    requestAnimationFrame: { configurable: true, writable: true, value: () => ++nextFrame },
    cancelAnimationFrame: { configurable: true, writable: true, value: id => cancelledFrames.push(id) }
  });

  try {
    const componentA = {}, componentB = {}, groupA = {}, groupB = {};
    let components = [componentA];
    let groups = [groupA];
    const canvas = {
      dataset: {},
      querySelectorAll(selector) {
        if (selector === ".nexus-component") return components;
        if (selector === ".nexus-group-surface") return groups;
        return [];
      }
    };

    const cleanup = observeCanvasConnectedCorners(canvas);
    const resize = resizeInstances[0];
    const mutation = mutationInstances[0];
    assert.ok(resize.observed.has(componentA));
    assert.ok(resize.observed.has(groupA));

    components = [componentB];
    groups = [groupA, groupB];
    mutation.trigger();
    assert.ok(resize.unobserved.has(componentA), "removed component must be detached from ResizeObserver");
    assert.ok(resize.observed.has(componentB), "new component must be observed without a full sheet render");
    assert.ok(resize.observed.has(groupB), "new group surface must be observed");

    groups = [groupB];
    mutation.trigger();
    assert.ok(resize.unobserved.has(groupA), "removed group surface must be detached from ResizeObserver");

    cleanup();
    assert.equal(resize.disconnected, true);
    assert.equal(mutation.disconnected, true);
    assert.ok(cancelledFrames.length > 0, "pending geometry work must be cancelled during cleanup");
  } finally {
    for (const [key, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});
