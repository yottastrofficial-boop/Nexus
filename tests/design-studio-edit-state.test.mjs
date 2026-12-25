import test from "node:test";
import assert from "node:assert/strict";
import { createDesignStudioApplicationClass } from "../scripts/apps/design-studio.js";
import { createDefaultDesignProfile } from "../scripts/core/design-profile.js";

function makeApp() {
  class FakeApplicationV2 { async close() { this.closed = true; return this; } }
  const Application = createDesignStudioApplicationClass({
    ApplicationV2: FakeApplicationV2,
    HandlebarsApplicationMixin: Base => class extends Base {},
    design: { getProfile() {}, saveProfile() {}, preview() {} }
  });
  const app = Object.create(Application.prototype);
  const status = { dataset: {}, textContent: "" };
  const save = { disabled: false };
  const discard = { disabled: false };
  app.element = {
    querySelectorAll: s => s === "[data-design-edit-state]" ? [status] : [],
    querySelector: s => s === '[data-design-action="save"]' ? save : s === '[data-design-action="discard"]' ? discard : null
  };
  app._draft = createDefaultDesignProfile();
  app._dirty = false;
  return { app, status, save, discard };
}

test("indicator is Salvo only when nothing is pending", () => {
  const { app, status, save, discard } = makeApp();
  assert.equal(app._editState, "saved");
  assert.equal(status.dataset.state, "saved");
  assert.equal(save.disabled, true);
  assert.equal(discard.disabled, true);
  app._dirty = true;
  assert.equal(status.dataset.state, "applied");
  assert.match(status.textContent, /não salvo/);
  assert.equal(save.disabled, false);
  app._dirty = false;
  assert.equal(status.textContent, "Salvo");
});

test("invalid CSS shows Rascunho, keeps the last valid draft and clears when fixed", () => {
  const { app, status } = makeApp();
  app._applyPreview = () => {};
  app._draft.customCss = { buttons: ":scope {\n  color: #ffffff;\n}" };
  const input = value => ({ value, dataset: { designCssPath: "buttons" } });
  const fire = value => app._onProfileInput({ target: { closest: s => s === "[data-design-css-path]" ? input(value) : null } });
  fire(":scope { color: ");
  assert.equal(app._editState, "draft");
  assert.equal(status.dataset.state, "draft");
  assert.match(app._draft.customCss.buttons, /#ffffff/, "last valid CSS is preserved");
  fire(":scope { color: #000000; }");
  assert.equal(app._editState, "applied");
  assert.equal(app._dirty, true);
});

test("close asks for confirmation while changes are pending and keeps the studio open on refusal", async () => {
  const { app } = makeApp();
  let asked = 0;
  globalThis.foundry = { applications: { api: { DialogV2: { confirm: async () => { asked += 1; return false; } } } } };
  try {
    app._dirty = true;
    await app.close();
    assert.equal(asked, 1);
    assert.equal(app.closed, undefined);
    app._dirty = false;
    await app.close();
    assert.equal(asked, 1, "no prompt when saved");
    assert.equal(app.closed, true);
  } finally { delete globalThis.foundry; }
});
