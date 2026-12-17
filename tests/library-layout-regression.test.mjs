import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const manifest = JSON.parse(read("../system.json"));
const finalCss = read("../styles/nexus-library-final-overrides.css");
const universalCss = read("../styles/nexus-universal-library.css");
const template = read("../templates/library/library.hbs");
const application = read("../scripts/library/library-application.js");

assert.ok(manifest.styles.indexOf("styles/nexus-library-final-overrides.css") >= 0 &&
  manifest.styles.indexOf("styles/nexus-actor-sheet-quality.css") === manifest.styles.length - 1 &&
  manifest.styles.indexOf("styles/nexus-library-final-overrides.css") < manifest.styles.indexOf("styles/nexus-actor-sheet-quality.css"),
  "The Library cascade must load after shared styles and before the final actor-sheet-only layer.");
assert.match(finalCss, /\.nexus-library-panel\s*\{[\s\S]*?grid-template-rows: auto auto auto auto minmax\(0, 1fr\) auto/);
assert.match(finalCss, /\.nexus-library-body\s*\{[\s\S]*?grid-template-columns: minmax\(190px,[\s\S]*?minmax\(0, 1fr\)/);
assert.match(finalCss, /\.nexus-library-workspace\s*\{[\s\S]*?grid-template-columns: minmax\(0, 1fr\) 6px minmax\(200px/);
assert.match(finalCss, /\.nexus-library-operation-footer\s*\{[\s\S]*?grid-column: 1 \/ -1[\s\S]*?grid-row: 6/);
assert.match(finalCss, /\.nexus-library-new-menu:not\(\[hidden\]\)[\s\S]*?z-index: 10000/);
assert.match(finalCss, /\.nexus-library-actions-popover\s*\{[\s\S]*?position: absolute/);
assert.match(finalCss, /\.nexus-universal-context-menu\s*\{[\s\S]*?max-height: calc\(100vh - 16px\)[\s\S]*?overflow: auto/);

const firstNarrow = finalCss.indexOf("@media (max-width: 760px)");
const narrowStart = finalCss.indexOf("@media (max-width: 760px)", firstNarrow + 1);
const narrowEnd = finalCss.indexOf("@media (max-width: 760px)", narrowStart + 1);
const narrow = finalCss.slice(narrowStart, narrowEnd > narrowStart ? narrowEnd : finalCss.length);
assert.match(narrow, /\.nexus-library-section-tabs\s*\{[\s\S]*?display: flex !important[\s\S]*?overflow-x: auto !important/,
  "Smart views and personal folders must remain accessible in narrow windows.");
assert.match(narrow, /\.nexus-library-section-panel\s*\{[\s\S]*?grid-row: 2 !important/);
assert.match(narrow, /\.nexus-library-custom-folders\s*\{[\s\S]*?display: block !important[\s\S]*?max-height: 64px !important/,
  "The nested folder tree must not be flattened into a horizontal flex row.");
assert.match(narrow, /\.nexus-library-workspace\s*\{[\s\S]*?grid-template-rows: minmax\(160px, 1fr\) 6px minmax\(120px, \.65fr\)/);
assert.match(finalCss, /@media \(max-width: 900px\)[\s\S]*?\.nexus-library-commandbar\s*\{[\s\S]*?flex-wrap: wrap !important/);

for (const hook of [
  "data-library-create-new-toggle", "data-library-create-new-menu hidden",
  "data-library-smart-view", "data-library-app-folders", "data-library-app-collections",
  "data-library-generic-items", "data-library-generic-details",
  'data-library-resize="sidebar"', 'data-library-resize="inspector"',
  "data-library-operation-footer", "data-op-confirm", "data-op-cancel"
]) assert.ok(template.includes(hook), "The Library template must preserve " + hook);

assert.match(application, /createToggle\?\.addEventListener\("click"/);
assert.match(application, /actionsMenu\.addEventListener\("keydown"/);
assert.match(application, /setProperty\("--nexus-library-sidebar-width", navigationWidth\)/);
assert.match(application, /navigation: clampPanelWidth\(this\._libraryPanelSizes\?\.navigation, 200, 180, 360\)/);
assert.match(application, /inspector: clampPanelWidth\(this\._libraryPanelSizes\?\.inspector, 200, 200, 460\)/);
assert.ok(universalCss.includes("NEXUS 1.0.0.259 — authoritative Explorer layout and menu surfaces."),
  "The universal stylesheet remains the component-style layer; final overrides own the effective layout.");

console.log("NEXUS Library layout and responsive navigation contract: OK");
