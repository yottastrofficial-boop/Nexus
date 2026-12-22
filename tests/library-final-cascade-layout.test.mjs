import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const system = JSON.parse(read("../system.json"));
const css = read("../styles/nexus-library-final-overrides.css");
const template = read("../templates/library/library.hbs");

const libraryStyleIndex = system.styles.indexOf("styles/nexus-library-final-overrides.css");
const actorSheetStyleIndex = system.styles.indexOf("styles/nexus-actor-sheet-quality.css");
assert.ok(libraryStyleIndex >= 0 && actorSheetStyleIndex === system.styles.length - 1 && libraryStyleIndex < actorSheetStyleIndex,
  "The final Library cascade must load after legacy/design-system styles and before the final actor-sheet quality layer.");

const body = css.slice(css.indexOf(".nexus-library-application .nexus-library-body {"));
assert.match(body, /grid-template-columns:\s*var\(--nexus-library-navigation-width,[\s\S]*?minmax\(0, 1fr\)/);
assert.match(body, /grid-template-rows:\s*minmax\(0, 1fr\)/);
assert.match(css, /\.nexus-library-operation-footer\s*\{[\s\S]*?grid-column:\s*1 \/ -1[\s\S]*?grid-row:\s*6/);
assert.match(css, /\.nexus-library-workspace\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\) 6px var\(--nexus-library-inspector-width/);
assert.match(css, /\.nexus-library-commandbar\s*\{[\s\S]*?z-index:\s*60[\s\S]*?overflow:\s*visible/);
assert.match(css, /\.nexus-library-new-menu:not\(\[hidden\]\)\s*\{/);
assert.match(css, /\.nexus-library-actions-popover\s*\{/);
assert.match(read('../styles/nexus-universal-library.css'), /\.nexus-universal-context-submenu\s*\{[\s\S]*?position:\s*fixed[\s\S]*?max-height:\s*calc\(100vh - 16px\)/);
assert.match(css, /@media \(max-width: 760px\)[\s\S]*?grid-template-rows:\s*auto minmax\(0, 1fr\)/);
assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.nexus-library-operation-footer\s*\{[\s\S]*?grid-row:\s*6/);

assert.match(template, /<section class="nexus-library-operation-footer"[^>]*data-library-operation-footer/);
assert.match(template, /<section class="nexus-library-section-panel[^"]*"[\s\S]*?<\/section>\s*<\/div>\s*<section class="nexus-library-operation-footer"/,
  "The operation footer must be a direct child of the shell grid, not nested inside the body grid.");


const libraryTypography = css.slice(css.lastIndexOf("/* Menus suspensos da Biblioteca"));
const actionHeading = libraryTypography.match(/\.nexus-library-actions-popover > strong\s*\{[^}]*\}/)?.[0] ?? "";
const menuButtons = libraryTypography.match(/:is\(\.nexus-library-new-menu, \.nexus-library-actions-popover\) button\s*\{[^}]*\}/)?.[0] ?? "";
const operationPath = css.match(/\.nexus-library-operation-summary span\s*\{[^}]*\}/)?.[0] ?? "";
assert.ok(actionHeading, "O menu de ações precisa de título de grupo legível.");
assert.match(actionHeading, /font-size: var\(--nexus-popup-font-size, 12px\)/);
assert.doesNotMatch(css + read("../styles/nexus-universal-library.css"), /actions-popover > strong\s*\{[^}]*text-transform: uppercase/);
assert.match(menuButtons, /font-size: var\(--nexus-popup-font-size, 12px\)/);
assert.match(operationPath, /font-size: 11px/);


assert.equal((css.match(/\.nexus-library-operation-summary span\s*\{/g) ?? []).length, 1);
assert.equal((css.match(/\.nexus-library-component-preview-surface\s*\{/g) ?? []).length, 1);
assert.equal((css.match(/\.nexus-library-component-preview-value\s*\{/g) ?? []).length, 1);
assert.match(css, /\.nexus-library-component-preview-surface\s*\{[^}]*min-height: 76px;[^}]*padding: var\(--nexus-space, 8px\);[^}]*nexus-radius-panel/);
assert.match(css, /\.nexus-library-component-preview-value\s*\{[^}]*font-size: 21px;[^}]*line-height: 1\.2/);

console.log("NEXUS final library cascade and footer layout: OK");


const visualHierarchy = css.slice(css.lastIndexOf("/* Library typography follows"));
assert.match(visualHierarchy, /\.nexus-library-section-tabs > button[\s\S]*?font-size: 12px !important/);
assert.match(visualHierarchy, /\.nexus-library-custom-folder-heading[\s\S]*?font-size: 11px !important[\s\S]*?text-transform: none !important/);
assert.match(visualHierarchy, /\.nexus-library-generic-item strong,[\s\S]*?font-size: 12px !important/);
assert.match(visualHierarchy, /\.nexus-library-generic-item small,[\s\S]*?font-size: 11px !important/);
assert.match(visualHierarchy, /\.nexus-library-detail-placeholder p[\s\S]*?font-size: 12px/);
assert.match(visualHierarchy, /@media \(max-width: 900px\)[\s\S]*?flex-wrap: wrap !important/);
const narrow = visualHierarchy.slice(visualHierarchy.indexOf("@media (max-width: 760px)"));
assert.match(narrow, /\.nexus-library-section-tabs\s*\{[\s\S]*?display: flex !important[\s\S]*?overflow-x: auto !important/);
assert.match(narrow, /\.nexus-library-section-panel\s*\{[\s\S]*?grid-row: 2 !important/);
assert.match(narrow, /\.nexus-library-details\s*\{[\s\S]*?grid-row: 3 !important/);

assert.match(visualHierarchy, /\.nexus-library-section-heading strong\s*\{[\s\S]*?font-size: 13px !important/);
assert.match(narrow, /\.nexus-library-custom-folders\s*\{[\s\S]*?display: block !important[\s\S]*?max-height: 64px !important/,
  "The nested folder tree must remain a vertical tree with its own bounded scroll area on narrow windows.");
assert.match(narrow, /\[data-library-app-collections\]\s*\{[\s\S]*?flex-direction: row !important/);
