import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheetListeners = read("../scripts/sheets/actor-sheet-listeners.js");
const aliasListeners = read("../scripts/sheets/actor-alias-listeners.js");
const sheetLibraryContext = read("../scripts/sheets/actor-sheet-library-context.js");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const designStudio = read("../scripts/apps/design-studio.js");
const libraryApplication = read("../scripts/library/library-application.js");

assert.match(sheetListeners, /const escapeHtml = value => String\(value \?\? ""\)/,
  "Dynamic HTML values must pass through a dedicated escaping utility.");
assert.doesNotMatch(sheetListeners, /detail\.innerHTML\s*=\s*`[^\n]*\$\{asset\.label\}/,
  "Catalog labels must be inserted as text, not interpolated into HTML.");
assert.doesNotMatch(sheetListeners, /picker\.addEventListener\("cancel"/,
  "The character sheet must not retain file pickers from the removed embedded library.");
assert.match(libraryApplication, /data-library-backup-import-file/,
  "File import belongs to the shared Universal Library application.");
assert.match(sheet, /list\.dataset\.nexusPropertyOwner === String\(this\.id\)\) list\.remove\(\)/,
  "The property picker portal must be removed when its owning sheet closes.");
assert.match(sheet, /finally\s*\{\s*field\.remove\(\)/,
  "Temporary clipboard fields must be removed even if copying fails.");
assert.match(designStudio, /input\.addEventListener\("cancel", cleanupInput/,
  "The design profile import picker must be removed on cancellation.");
assert.match(libraryApplication, /finally\s*\{\s*field\.remove\(\)/,
  "The library clipboard fallback must always remove its temporary textarea.");


const onRenderStart = sheet.indexOf("async _onRender(context, options) {");
const onRenderEnd = sheet.indexOf("  _renderRichMedia(root)", onRenderStart);
const onRenderSource = sheet.slice(onRenderStart, onRenderEnd);
assert.ok(onRenderStart >= 0 && onRenderEnd > onRenderStart,
  "the sheet render lifecycle must remain an identifiable method boundary");
assert.ok(onRenderSource.includes("const generation = (this._nexusRenderGeneration ?? 0) + 1;"),
  "_onRender must own a generation so overlapping render continuations can be invalidated");
assert.equal(onRenderSource.split("if (!isCurrentRender()) return;").length - 1, 3,
  "every asynchronous boundary in _onRender must stop when its render generation becomes stale");
const closeStart = sheet.indexOf("_onClose(options) {");
const closeGeneration = sheet.indexOf("this._nexusRenderGeneration = (this._nexusRenderGeneration ?? 0) + 1;", closeStart);
const closeCleanup = sheet.indexOf("this._nexusRefreshGeneration", closeStart);
assert.ok(closeStart >= 0 && closeGeneration > closeStart && closeGeneration < closeCleanup,
  "closing the sheet must invalidate pending _onRender continuations before cleanup");

assert.ok(sheetListeners.includes("const isCurrentSheetView = () => sheet.rendered === true")
  && sheetListeners.includes("&& sheet._nexusRenderGeneration === renderGeneration;"),
  "listener continuations must only refresh the same live sheet generation");
assert.equal(sheetListeners.split("sheet.render(").length - 1, 1,
  "listener handlers must route refreshes through the guarded render helper");
const aliasRenderGuard = aliasListeners.indexOf("if (!isCurrentSheetView()) return false;");
const aliasRenderCall = aliasListeners.indexOf("await sheet.render({ force: true });", aliasRenderGuard);
assert.ok(aliasRenderGuard >= 0 && aliasRenderCall > aliasRenderGuard,
  "alias persistence must not reopen or refresh a closed or superseded sheet");
assert.equal(sheetLibraryContext.split("sheet._nexusRenderGeneration === renderGeneration").length - 1, 2,
  "both Library-to-sheet update flows must avoid rendering an obsolete sheet generation");


const renderMethodStart = sheet.indexOf("  render(options = {}) {");
const renderMethodEnd = sheet.indexOf("  async _prepareContext(options = {})", renderMethodStart);
const renderMethod = sheet.slice(renderMethodStart, renderMethodEnd);
assert.ok(renderMethod.includes("const uiRestoreGeneration = (this._nexusUiRestoreGeneration ?? 0) + 1;")
  && renderMethod.includes("this._nexusUiRestoreGeneration = uiRestoreGeneration;"),
  "each render request must supersede pending UI restoration callbacks");
assert.ok(renderMethod.includes("if (!isCurrentUiRestore()) return;")
  && renderMethod.indexOf("if (!isCurrentUiRestore()) return;") < renderMethod.indexOf("restoreScrollState(this.element, sheetScrollState);"),
  "a stale restoration callback must not apply captured focus/scroll state");
assert.ok(renderMethod.includes("const scheduleRestore = () => {")
  && renderMethod.indexOf("if (!isCurrentUiRestore()) return;", renderMethod.indexOf("const scheduleRestore = () => {")) > 0,
  "an obsolete render must not schedule a delayed restoration");
assert.ok(sheet.includes("this._nexusUiRestoreGeneration = (this._nexusUiRestoreGeneration ?? 0) + 1;"),
  "closing the sheet must invalidate pending UI restoration callbacks");

console.log("NEXUS DOM lifecycle contract: OK");
