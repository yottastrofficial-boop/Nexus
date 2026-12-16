import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const libraryCss = readFileSync(new URL("../styles/nexus-universal-library.css", import.meta.url), "utf8");
const designSystemCss = readFileSync(new URL("../styles/nexus-design-system.css", import.meta.url), "utf8");
const floatingPanelsCss = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
const libraryTemplate = readFileSync(new URL("../templates/library/library.hbs", import.meta.url), "utf8");
const libraryApplication = readFileSync(new URL("../scripts/library/library-application.js", import.meta.url), "utf8");

const layoutContractStart = libraryCss.lastIndexOf("NEXUS 1.0.0.255 — authoritative Explorer layout contract");
assert.ok(layoutContractStart >= 0, "The final authoritative Explorer layout contract must exist.");
const finalLibraryLayout = libraryCss.slice(layoutContractStart);

assert.match(finalLibraryLayout, /\.nexus-library-panel\s*\{[\s\S]*?display:\s*grid\s*!important[\s\S]*?grid-template-rows:\s*auto auto auto minmax\(0, 1fr\)/,
  "The Library shell must remain a grid with explicit toolbar and workspace tracks; it must not regress to flex-column.");
assert.match(finalLibraryLayout, /\.nexus-library-body\s*\{[\s\S]*?display:\s*grid\s*!important[\s\S]*?grid-template-columns:\s*minmax\(160px,[\s\S]*?minmax\(0, 1fr\)/,
  "The Library navigation and resource workspace must occupy adjacent columns.");
assert.match(finalLibraryLayout, /\.nexus-library-workspace\s*\{[\s\S]*?display:\s*grid\s*!important[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\) 6px minmax\(200px/,
  "The resource list, resize handle and Inspector must occupy three adjacent desktop columns.");
assert.match(finalLibraryLayout, /\.nexus-library-details\s*\{[\s\S]*?grid-column:\s*3\s*!important[\s\S]*?grid-row:\s*1\s*!important/,
  "The Inspector must stay in the third desktop column, not below the resource list.");
assert.match(finalLibraryLayout, /@media \(max-width: 760px\)[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)[\s\S]*?grid-row:\s*3\s*!important/,
  "Only narrow viewports may stack the Inspector into a lower pane.");

assert.match(finalLibraryLayout, /\.nexus-library-new-menu:not\(\[hidden\]\)[\s\S]*?display:\s*grid\s*!important[\s\S]*?pointer-events:\s*auto\s*!important/,
  "The create menu must be visible and interactive when opened.");
assert.match(finalLibraryLayout, /\.nexus-library-actions-menu\[open\][\s\S]*?z-index:\s*1000\s*!important/,
  "The overflow menu must be layered above the Explorer.");
assert.match(finalLibraryLayout, /\.nexus-library-actions-popover button\s*\{[\s\S]*?pointer-events:\s*auto\s*!important/,
  "Overflow actions must remain clickable.");

assert.match(libraryTemplate, /data-library-create-new-toggle/);
assert.match(libraryTemplate, /data-library-create-new-menu hidden/);
assert.match(libraryTemplate, /<details class="nexus-library-actions-menu">/);
assert.match(libraryApplication, /createToggle\?\.addEventListener\("click"/);
assert.match(libraryApplication, /actionsMenu\.addEventListener\("keydown"/);
assert.match(designSystemCss, /\.nexus-panel-window \.nexus-menu-panel/);
assert.match(floatingPanelsCss, /\.nexus-panel-window/);

console.log("NEXUS Library and menu layout regression contract: OK");
