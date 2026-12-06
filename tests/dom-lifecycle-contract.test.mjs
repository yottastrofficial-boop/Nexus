import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheetListeners = read("../scripts/sheets/actor-sheet-listeners.js");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const designStudio = read("../scripts/apps/design-studio.js");
const libraryApplication = read("../scripts/library/library-application.js");

assert.doesNotMatch(sheetListeners, /picker\.addEventListener\("cancel"|inspectorNamespace|nexus-property-picker/,
  "The character sheet must not retain event handlers from the removed property picker.");
assert.doesNotMatch(sheet, /nexusPropertyOwner|data-property-picker|nexus-property-picker|_mountFloatingUI|NexusPanelWindow/,
  "The removed property picker and floating panel roots must not be mounted or retained.");
assert.match(libraryApplication, /data-library-backup-import-file/,
  "File import belongs to the shared Universal Library application.");
assert.match(sheet, /finally\s*\{\s*field\.remove\(\)/,
  "Temporary clipboard fields must be removed even if copying fails.");
assert.match(designStudio, /input\.addEventListener\("cancel", cleanupInput/,
  "The design profile import picker must be removed on cancellation.");
assert.match(libraryApplication, /finally\s*\{\s*field\.remove\(\)/,
  "The library clipboard fallback must always remove its temporary textarea.");
assert.doesNotMatch(sheetListeners, /detail\.innerHTML\s*=\s*`[^\n]*\$\{asset\.label\}/,
  "Catalog labels must be inserted as text, not interpolated into HTML.");

console.log("NEXUS DOM lifecycle contract: OK");
