import assert from "node:assert/strict";
import { createDesignStudioApplicationClass } from "../scripts/apps/design-studio.js";

const deepFreeze = value => {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const nested of Object.values(value)) deepFreeze(nested);
  return Object.freeze(value);
};

class FakeApplicationV2 {
  static DEFAULT_OPTIONS = deepFreeze({
    classes: ["application"],
    position: { width: 600, height: 400 }
  });

  constructor(options = {}) {
    // Mirrors ApplicationV2 normalizing nested position fields in-place.
    const defaults = this.constructor.DEFAULT_OPTIONS;
    const merged = {
      ...defaults,
      ...options,
      position: options.position ?? defaults.position
    };
    Object.assign(merged.position, { minWidth: 200, minHeight: 120 });
    this.options = merged;
  }
}

const HandlebarsApplicationMixin = Base => class extends Base {};
// Simulate a Foundry clone helper that returns frozen data instead of a
// fresh mutable tree. ApplicationV2 must never receive those frozen branches.
globalThis.foundry = { utils: { deepClone: value => deepFreeze(value) } };

const design = {
  getProfile: () => ({ preset: "nexus-dark" }),
  saveProfile: async () => true,
  canEditScope: () => true
};

const NexusDesignStudio = createDesignStudioApplicationClass({
  ApplicationV2: FakeApplicationV2,
  HandlebarsApplicationMixin,
  design
});

const frozenMenuOptions = deepFreeze({
  position: { width: 1024, height: 720 },
  window: { title: "Menu" }
});

// Foundry submenu configuration can carry custom-prototype option objects;
// they must also be converted to mutable plain configuration objects.
const customPosition = Object.create(Object.freeze({ inheritedFlag: true }));
customPosition.width = 980;
customPosition.height = 700;
const frozenCustomPrototypeOptions = deepFreeze(Object.assign(Object.create(Object.freeze({ menuSource: true })), {
  position: customPosition,
  window: { title: "Custom menu" }
}));

const inheritedSubmenuPrototype = Object.freeze({
  position: deepFreeze({ width: 880, height: 640 }),
  window: deepFreeze({ title: "Inherited submenu" })
});
const inheritedFrozenSubmenuOptions = Object.freeze(Object.create(inheritedSubmenuPrototype));
const nonEnumerablePrototype = {};
Object.defineProperty(nonEnumerablePrototype, "position", {
  value: deepFreeze({ width: 760, height: 540 }),
  enumerable: false
});
const nonEnumerableFrozenOptions = Object.freeze(Object.create(Object.freeze(nonEnumerablePrototype)));

assert.doesNotThrow(() => new NexusDesignStudio(frozenMenuOptions));
assert.doesNotThrow(() => new NexusDesignStudio(frozenCustomPrototypeOptions));
assert.doesNotThrow(() => new NexusDesignStudio(inheritedFrozenSubmenuOptions));
assert.doesNotThrow(() => new NexusDesignStudio(nonEnumerableFrozenOptions));
const nonEnumerableInstance = new NexusDesignStudio(nonEnumerableFrozenOptions);
assert.equal(nonEnumerableInstance.options.position.width, 1100, "The studio owns its window geometry and ignores submenu position.");
assert.equal(Object.isFrozen(nonEnumerableInstance.options.position), false);
const inheritedInstance = new NexusDesignStudio(inheritedFrozenSubmenuOptions);
assert.equal(inheritedInstance.options.position.width, 1100, "Inherited submenu options must not override studio defaults.");
assert.equal(Object.isFrozen(inheritedInstance.options.position), false);
const instance = new NexusDesignStudio(frozenMenuOptions);
assert.equal(Object.isFrozen(instance.options.position), false);
assert.equal(instance.options.position.minWidth, 200);
assert.equal(instance.options.position.width, 1100, "Frozen submenu options are ignored entirely.");
assert.equal(Object.isFrozen(instance.options.window), false);
assert.notEqual(instance.options.window, frozenMenuOptions.window,
  "Nested submenu options must be deeply cloned before ApplicationV2 mutates them.");
const firstDefaults = NexusDesignStudio.DEFAULT_OPTIONS;
const secondDefaults = NexusDesignStudio.DEFAULT_OPTIONS;
assert.notEqual(firstDefaults.position, secondDefaults.position,
  "Each ApplicationV2 defaults access must receive a fresh mutable position object.");
assert.equal(Object.isFrozen(NexusDesignStudio.DEFAULT_OPTIONS.position), false);
assert.equal(NexusDesignStudio.DEFAULT_OPTIONS.position.minWidth, undefined);
assert.equal(NexusDesignStudio.DEFAULT_OPTIONS.position.minHeight, undefined);
assert.equal(NexusDesignStudio.DEFAULT_OPTIONS.position.width, 1100);
assert.equal(NexusDesignStudio.DEFAULT_OPTIONS.position.height, 760);
delete globalThis.foundry;
console.log("Design Studio accepts frozen Foundry submenu options.");
