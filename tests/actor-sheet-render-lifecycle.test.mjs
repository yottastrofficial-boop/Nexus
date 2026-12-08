import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createSheetRenderLifecycle } from "../scripts/sheets/sheet-render-lifecycle.js";

test("invalidates a pending render when closing begins", () => {
  const lifecycle = createSheetRenderLifecycle();
  const pendingRender = lifecycle.beginRender();

  lifecycle.invalidate();

  assert.equal(lifecycle.isCurrent(pendingRender), false);
});

test("only the newest overlapping render remains current", () => {
  const lifecycle = createSheetRenderLifecycle();
  const firstRender = lifecycle.beginRender();
  const secondRender = lifecycle.beginRender();

  assert.equal(lifecycle.isCurrent(firstRender), false);
  assert.equal(lifecycle.isCurrent(secondRender), true);
});

test("reopening starts a new render generation without reviving old work", () => {
  const lifecycle = createSheetRenderLifecycle();
  const beforeClose = lifecycle.beginRender();

  lifecycle.invalidate();
  const afterReopen = lifecycle.beginRender();

  assert.equal(lifecycle.isCurrent(beforeClose), false);
  assert.equal(lifecycle.isCurrent(afterReopen), true);
});

test("ApplicationV2 render hooks guard every asynchronous preparation boundary", () => {
  const source = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
  const renderStart = source.indexOf("  async _onRender(context, options) {");
  const renderEnd = source.indexOf("  _renderRichMedia(root)", renderStart);
  assert.ok(renderStart >= 0 && renderEnd > renderStart, "O método _onRender deve existir");
  const render = source.slice(renderStart, renderEnd);

  const begin = render.indexOf("this._renderLifecycle.beginRender()");
  const parentRender = render.indexOf("await super._onRender(context, options)");
  const parentGuard = render.indexOf("if (!isCurrentRender()) return;", parentRender);
  const migration = render.indexOf("await this._migrateLegacyActorData()");
  const migrationGuard = render.indexOf("if (!isCurrentRender()) return;", migration);
  const rules = render.indexOf("await this._ensureNexusRulesData()");
  const rulesGuard = render.indexOf("if (!isCurrentRender()) return;", rules);

  assert.ok(begin >= 0 && begin < parentRender, "A geração deve começar antes do primeiro await");
  assert.ok(parentGuard > parentRender && parentGuard < migration, "O resultado do render-base deve ser validado");
  assert.ok(migrationGuard > migration && migrationGuard < rules, "A migração deve ser validada antes de continuar");
  assert.ok(rulesGuard > rules, "A inicialização das regras deve ser validada antes de instalar listeners");
});

test("ApplicationV2 invalidates pending renders before and after teardown", () => {
  const source = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
  const preCloseStart = source.indexOf("  async _preClose(options) {");
  const closeStart = source.indexOf("  _onClose(options)", preCloseStart);
  assert.ok(preCloseStart >= 0 && closeStart > preCloseStart, "O hook _preClose deve existir");
  const preClose = source.slice(preCloseStart, closeStart);

  assert.ok(
    preClose.indexOf("this._renderLifecycle.invalidate()") >= 0
      && preClose.indexOf("this._renderLifecycle.invalidate()") < preClose.indexOf("await super._preClose(options)"),
    "A invalidação deve acontecer antes do fechamento aguardado pelo Foundry"
  );

  const onClose = source.slice(closeStart, source.indexOf("  _activateCanvas(html)", closeStart));
  assert.match(onClose, /^  _onClose\\(options\\) \\{\\s*this\\._renderLifecycle\\.invalidate\\(\\);/,
    "O fechamento final também deve invalidar qualquer continuação restante");
});
