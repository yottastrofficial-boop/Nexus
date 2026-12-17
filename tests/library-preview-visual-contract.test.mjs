import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const css = read("../styles/nexus-library-final-overrides.css");
const system = JSON.parse(read("../system.json"));
const libraryStyleIndex = system.styles.indexOf("styles/nexus-library-final-overrides.css");
const actorSheetStyleIndex = system.styles.indexOf("styles/nexus-actor-sheet-quality.css");
assert.ok(libraryStyleIndex >= 0 && actorSheetStyleIndex === system.styles.length - 1 && libraryStyleIndex < actorSheetStyleIndex,
  "Library preview overrides must load in the Library layer before the final actor-sheet quality layer.");

const round = css.slice(css.lastIndexOf("/* Round 23 — previews are content"));
assert.ok(round.length > 0, "A camada final de prévias deve existir.");
const resourcePreview = round.match(/\.nexus-library-resource-preview \{[^}]*\}/)?.[0] ?? "";
assert.match(resourcePreview, /padding:\s*0 !important/);
assert.match(resourcePreview, /border:\s*0 !important/);
assert.match(resourcePreview, /background:\s*transparent !important/);
assert.match(resourcePreview, /box-shadow:\s*none !important/);

const componentFrame = round.match(/\.nexus-library-component-preview \{[^}]*\}/)?.[0] ?? "";
assert.match(componentFrame, /border:\s*0 !important/);
assert.match(componentFrame, /background:\s*transparent !important/);
const componentSurface = round.match(/\.nexus-library-component-preview-surface \{[^}]*\}/)?.[0] ?? "";
assert.match(componentSurface, /border-radius:\s*var\(--nexus-radius-panel/);
assert.match(round, /\.nexus-library-resource-preview-facts \{[^}]*font-size:\s*11px/);
assert.match(round, /\.nexus-library-resource-preview-facts dt \{[^}]*font-size:\s*11px/);
assert.match(round, /\.nexus-library-resource-preview-facts dd \{[^}]*font-size:\s*11px/);
assert.match(round, /\.nexus-library-generic-resource-preview-name \{[^}]*font-size:\s*12px/);
assert.match(round, /\.nexus-library-generic-resource-preview-type \{[^}]*font-size:\s*11px/);
assert.match(round, /@media \(max-width: 760px\)[\s\S]*?\.nexus-library-resource-preview-facts/);

console.log("NEXUS library preview visual contract: OK");
