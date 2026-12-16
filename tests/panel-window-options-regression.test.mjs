import assert from "node:assert/strict";

const deepFreeze = value => {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) deepFreeze(child);
  return Object.freeze(value);
};

class FakeApplicationV2 {
  static DEFAULT_OPTIONS = deepFreeze({
    classes: ["application"],
    position: { width: 640, height: 480 },
    window: { frame: true, resizable: true }
  });

  _initializeApplicationOptions(options = {}) {
    // Simulate a Foundry V14 mixin merge that exposes frozen nested defaults.
    return deepFreeze({
      ...this.constructor.DEFAULT_OPTIONS,
      ...options,
      classes: [...(this.constructor.DEFAULT_OPTIONS.classes ?? []), ...(options.classes ?? [])],
      position: { ...this.constructor.DEFAULT_OPTIONS.position, ...(options.position ?? {}) },
      window: { ...this.constructor.DEFAULT_OPTIONS.window, ...(options.window ?? {}) }
    });
  }

  constructor(options = {}) {
    this.options = this._initializeApplicationOptions(options);
    // This mirrors the failing internal ApplicationV2 position normalization.
    Object.assign(this.options.position, { minWidth: 320, minHeight: 240 });
  }

  async _onRender() {}
  async close() {}
  get rendered() { return false; }
}

globalThis.foundry = {
  applications: {
    api: {
      ApplicationV2: FakeApplicationV2,
      HandlebarsApplicationMixin: Base => class extends Base {}
    }
  },
  utils: {}
};

const { NexusPanelWindow } = await import("../scripts/sheets/panel-window.js");

const panel = new NexusPanelWindow({
  sheet: { id: "actor-test" },
  key: "component",
  panel: {},
  title: "Componentes",
  width: 420,
  height: 560,
  left: 20,
  top: 30
});

assert.equal(Object.isFrozen(panel.options), false);
assert.equal(Object.isFrozen(panel.options.position), false);
assert.equal(panel.options.position.minWidth, 320);
assert.equal(panel.options.position.minHeight, 240);
assert.equal(panel.options.position.width, 420);
assert.equal(panel.options.position.height, 560);
assert.equal(panel.options.position.left, 20);
assert.equal(panel.options.position.top, 30);
assert.equal(panel.options.window.resizable, false);
assert.ok(panel.options.classes.includes("nexus-panel-window"));

console.log("NEXUS panel ApplicationV2 mutable-options regression: OK");
