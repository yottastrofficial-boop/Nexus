import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const system = JSON.parse(read("../system.json"));
const css = read("../styles/nexus-library-final-overrides.css");
const template = read("../templates/library/library.hbs");

assert.equal(system.styles.at(-1), "styles/nexus-library-final-overrides.css",
  "The final library cascade must load after every legacy and design-system stylesheet.");

const body = css.slice(css.indexOf(".nexus-library-application .nexus-library-body {"));
assert.match(body, /grid-template-columns:\s*minmax\(190px,[\s\S]*?minmax\(0, 1fr\)/);
assert.match(body, /grid-template-rows:\s*minmax\(0, 1fr\)/);
assert.match(css, /\.nexus-library-operation-footer\s*\{[\s\S]*?grid-column:\s*1 \/ -1[\s\S]*?grid-row:\s*6/);
assert.match(css, /\.nexus-library-workspace\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\) 6px minmax\(200px/);
assert.match(css, /\.nexus-library-commandbar\s*\{[\s\S]*?z-index:\s*60[\s\S]*?overflow:\s*visible/);
assert.match(css, /\.nexus-library-new-menu:not\(\[hidden\]\)\s*\{/);
assert.match(css, /\.nexus-library-actions-popover\s*\{/);
assert.match(css, /\.nexus-universal-context-menu \.nexus-universal-context-submenu\s*\{/);
assert.match(css, /@media \(max-width: 760px\)[\s\S]*?grid-template-rows:\s*minmax\(0, 1fr\)/);
assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.nexus-library-operation-footer\s*\{[\s\S]*?grid-row:\s*6/);

assert.match(template, /<section class="nexus-library-operation-footer"[^>]*data-library-operation-footer/);
assert.match(template, /<section class="nexus-library-section-panel[^"]*"[\s\S]*?<\/section>\s*<\/div>\s*<section class="nexus-library-operation-footer"/,
  "The operation footer must be a direct child of the shell grid, not nested inside the body grid.");

console.log("NEXUS final library cascade and footer layout: OK");
