import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheetListeners = read("../scripts/sheets/actor-sheet-listeners.js");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const designStudio = read("../scripts/apps/design-studio.js");
const libraryApplication = read("../scripts/library/library-application.js");

assert.doesNotMatch(sheetListeners, /detail\.innerHTML\s*=\s*`[^\n]*\$\{asset\.label\}/,
  "Catalog labels must be inserted as text, not interpolated into HTML.");
assert.doesNotMatch(sheetListeners, /showUniversalContextMenu|data-tool-panel|nexus-floating/);
assert.match(libraryApplication, /data-library-backup-import-file/);
assert.match(sheet, /finally\s*\{\s*field\.remove\(\)/,
  "Temporary clipboard fields must be removed even if copying fails.");
assert.match(designStudio, /input\.addEventListener\("cancel", cleanupInput/);
assert.match(libraryApplication, /finally\s*\{\s*field\.remove\(\)/,
  "The library clipboard fallback must always remove its temporary textarea.");
assert.doesNotMatch(sheet, /_nexusInspectorNamespace|_nexusInlineUiController|data-nexus-property-owner/);

console.log("NEXUS DOM lifecycle contract: OK");
