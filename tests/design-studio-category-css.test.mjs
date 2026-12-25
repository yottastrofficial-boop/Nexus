import test from "node:test";
import assert from "node:assert/strict";
import { createDesignStudioApplicationClass } from "../scripts/apps/design-studio.js";
import { createDefaultDesignProfile } from "../scripts/core/design-profile.js";

test("category CSS editor validates, stores and previews scoped profile CSS", () => {
  class FakeApplicationV2 {}
  const Application = createDesignStudioApplicationClass({
    ApplicationV2: FakeApplicationV2,
    HandlebarsApplicationMixin: Base => class extends Base {},
    design: { getProfile() {}, saveProfile() {} }
  });
  const app = Object.create(Application.prototype);
  app._draft = createDefaultDesignProfile();
  app._dirty = false;
  let previews = 0;
  let errorSelector = "";
  const errorNode = {
    textContent: "",
    classList: { toggle(name, active) { this[name] = active; } }
  };
  app.element = {
    querySelector(selector) {
      errorSelector = selector;
      return errorNode;
    }
  };
  app._applyPreview = () => { previews += 1; };

  const input = { value: ":scope { color: #ffffff; }", dataset: { designCssPath: "buttons" } };
  app._onProfileInput({ target: { closest: selector => selector === "[data-design-css-path]" ? input : null } });

  assert.equal(app._draft.customCss.buttons, ":scope {\n  color: #ffffff;\n}");
  assert.equal(app._dirty, true);
  assert.equal(previews, 1);
  assert.equal(errorSelector, '[data-design-css-error="buttons"]');
  assert.match(errorNode.textContent, /CSS válido/);
  assert.equal(errorNode.classList["is-invalid"], false);
});

test("category CSS editor rejects unsafe selectors without replacing the last valid draft", () => {
  class FakeApplicationV2 {}
  const Application = createDesignStudioApplicationClass({
    ApplicationV2: FakeApplicationV2,
    HandlebarsApplicationMixin: Base => class extends Base {},
    design: { getProfile() {}, saveProfile() {} }
  });
  const app = Object.create(Application.prototype);
  app._draft = createDefaultDesignProfile();
  app._draft.customCss.buttons = ":scope { color: #ffffff; }";
  app._dirty = false;
  let previews = 0;
  const errorNode = {
    textContent: "",
    classList: { toggle(name, active) { this[name] = active; } }
  };
  app.element = { querySelector: () => errorNode };
  app._applyPreview = () => { previews += 1; };

  const input = { value: "body { color: red; }", dataset: { designCssPath: "buttons" } };
  app._onProfileInput({ target: { closest: selector => selector === "[data-design-css-path]" ? input : null } });

  assert.equal(app._draft.customCss.buttons, ":scope { color: #ffffff; }");
  assert.equal(app._dirty, false);
  assert.equal(previews, 0);
  assert.match(errorNode.textContent, /Seletor não permitido/);
  assert.equal(errorNode.classList["is-invalid"], true);
});

test("category CSS editor ignores categories outside the shared design schema", () => {
  class FakeApplicationV2 {}
  const Application = createDesignStudioApplicationClass({
    ApplicationV2: FakeApplicationV2,
    HandlebarsApplicationMixin: Base => class extends Base {},
    design: { getProfile() {}, saveProfile() {} }
  });
  const app = Object.create(Application.prototype);
  app._draft = createDefaultDesignProfile();
  app._dirty = false;
  let previews = 0;
  app._applyPreview = () => { previews += 1; };

  const input = { value: ":scope { color: #ffffff; }", dataset: { designCssPath: "unknown" } };
  app._onProfileInput({ target: { closest: selector => selector === "[data-design-css-path]" ? input : null } });

  assert.equal(app._draft.customCss.unknown, undefined);
  assert.equal(app._dirty, false);
  assert.equal(previews, 0);
});
