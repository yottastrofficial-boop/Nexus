import assert from "node:assert/strict";
import { createDesignStudioApplicationClass } from "../scripts/apps/design-studio.js";

class FakeApplicationV2 {
  static DEFAULT_OPTIONS = { classes: ["application"], position: { width: 600, height: 400 } };
  static RENDER_STATES = { CLOSED: 0, NONE: 2, RENDERING: 3, RENDERED: 4 };
  constructor(options = {}) { this.options = { ...options }; this.state = 2; this.fronted = 0; }
  get rendered() { return this.state === 4; }
  bringToFront() { this.fronted += 1; }
  async render() { if (this._canRender({}) === false) return this; this.state = 4; return this; }
  _canRender() { return true; }
  async _onClose() { this.state = 0; }
  async close() { await this._onClose({}); }
}
const mixin = Base => class extends Base {};
const design = { getProfile: () => ({ preset: "nexus-dark" }), saveProfile: async () => true, canEditScope: () => true, application: null };
const Studio = createDesignStudioApplicationClass({ ApplicationV2: FakeApplicationV2, HandlebarsApplicationMixin: mixin, design });

// Constructing (as the Settings menu does) must not hijack the singleton.
const first = new Studio();
assert.equal(design.application, null, "Construir não assume o singleton");
await first.render({ force: true });
assert.equal(design.application, first, "A primeira renderização assume o singleton");

// A second click on the Settings menu builds another instance: it must defer to the open one.
const second = new Studio();
await second.render(true);
assert.equal(design.application, first, "Instância duplicada não substitui a aberta");
assert.equal(second.rendered, false, "Instância duplicada não renderiza");
assert.equal(first.fronted, 1, "A janela aberta vem para a frente");

// After closing, a new instance can open again and the singleton is released first.
await first.close();
assert.equal(design.application, null, "Fechar libera o singleton");
const third = new Studio();
await third.render({ force: true });
assert.equal(third.rendered, true);
assert.equal(design.application, third);

// A never-rendered stale reference must not block opening.
design.application = new Studio();
const fourth = new Studio();
await fourth.render({ force: true });
assert.equal(fourth.rendered, true, "Referência antiga sem renderização não bloqueia a abertura");
assert.equal(design.application, fourth);

// Permission denial leaves the singleton untouched.
design.canEditScope = () => false;
const denied = new Studio();
const before = design.application;
await denied.render(true);
assert.equal(design.application, before, "Sem permissão, o singleton não muda");
console.log("Design Studio singleton lifecycle: OK");
