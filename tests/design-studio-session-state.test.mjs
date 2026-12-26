import test from "node:test";
import assert from "node:assert/strict";
import { createDesignStudioApplicationClass } from "../scripts/apps/design-studio.js";

test("reopening the Studio restores the last component and customization in the current session", () => {
  const design = { getProfile() {}, saveProfile() {}, canEditScope: () => true };
  const Application = createDesignStudioApplicationClass({
    ApplicationV2: class {},
    HandlebarsApplicationMixin: Base => class extends Base {},
    design
  });

  const first = new Application();
  assert.equal(first._selectedComponentType, "button");
  assert.equal(first._selectedCustomization, "palette");

  assert.equal(first._setSelectedComponentType("progress"), true);
  assert.equal(first._setSelectedCustomization("typography"), true);

  const reopened = new Application();
  assert.equal(reopened._selectedComponentType, "progress");
  assert.equal(reopened._selectedCustomization, "typography");
});

test("invalid session selections fall back safely and cannot replace the last valid state", () => {
  const design = { getProfile() {}, saveProfile() {}, canEditScope: () => true };
  const Application = createDesignStudioApplicationClass({
    ApplicationV2: class {},
    HandlebarsApplicationMixin: Base => class extends Base {},
    design
  });

  const app = new Application();
  assert.equal(app._setSelectedComponentType("not-a-component"), false);
  assert.equal(app._setSelectedCustomization("not-a-category"), false);
  assert.equal(Application.lastSelectedComponentType, "button");
  assert.equal(Application.lastSelectedCustomization, "palette");

  Application.lastSelectedComponentType = "not-a-component";
  Application.lastSelectedCustomization = "not-a-category";
  const reopened = new Application();
  assert.equal(reopened._selectedComponentType, "button");
  assert.equal(reopened._selectedCustomization, "palette");
});
