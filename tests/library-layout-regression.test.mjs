import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const libraryCss = readFileSync(new URL("../styles/nexus-universal-library.css", import.meta.url), "utf8");
const designSystemCss = readFileSync(new URL("../styles/nexus-design-system.css", import.meta.url), "utf8");
const floatingPanelsCss = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
const libraryTemplate = readFileSync(new URL("../templates/library/library.hbs", import.meta.url), "utf8");
const libraryApplication = readFileSync(new URL("../scripts/library/library-application.js", import.meta.url), "utf8");

const layoutContractStart = libraryCss.lastIndexOf("NEXUS 1.0.0.256 — restored Explorer V2 composition");
assert.ok(layoutContractStart >= 0, "The restored Explorer V2 layout contract must exist.");
const finalLibraryLayout = libraryCss.slice(layoutContractStart);

assert.match(finalLibraryLayout, /\.nexus-library-panel\s*\{[\s\S]*?display:\s*grid\s*!important[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)\s*!important[\s\S]*?grid-template-rows:\s*auto auto auto auto minmax\(0, 1fr\)/,
  "The outer Library shell must own five vertical tracks for tabs, navigation, commands, filters and workspace.");
assert.match(finalLibraryLayout, /\.nexus-library-tabs\s*\{[\s\S]*?grid-row:\s*1\s*!important/);
assert.match(finalLibraryLayout, /\.nexus-library-navigation-bar\s*\{[\s\S]*?grid-row:\s*2\s*!important/);
assert.match(finalLibraryLayout, /\.nexus-library-commandbar\s*\{[\s\S]*?grid-row:\s*3\s*!important/);
assert.match(finalLibraryLayout, /\.nexus-library-body\s*\{[\s\S]*?grid-row:\s*5\s*!important[\s\S]*?grid-template-columns:\s*minmax\(176px,[\s\S]*?minmax\(0, 1fr\)/,
  "The Library body must place navigation and resource workspace in adjacent columns.");
assert.match(finalLibraryLayout, /\.nexus-library-workspace\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\) 6px minmax\(200px/,
  "The resource list, resize handle and Inspector must occupy three adjacent desktop columns.");
assert.match(finalLibraryLayout, /\.nexus-library-details\s*\{[\s\S]*?grid-column:\s*3\s*!important[\s\S]*?grid-row:\s*1\s*!important/,
  "The Inspector must stay in the third desktop column.");
assert.match(finalLibraryLayout, /@media \(max-width: 760px\)[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)[\s\S]*?grid-row:\s*3\s*!important/,
  "Only narrow viewports may stack the Inspector into a lower pane.");

assert.match(finalLibraryLayout, /\.nexus-library-commandbar\s*\{[\s\S]*?flex-wrap:\s*wrap\s*!important[\s\S]*?overflow:\s*visible\s*!important/,
  "The command bar must wrap instead of clipping its own dropdown menus.");
assert.match(finalLibraryLayout, /\.nexus-library-commandbar\s*\{[\s\S]*?z-index:\s*30\s*!important/,
  "The command bar menus must paint above the Library body.");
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


const authoritativeLayoutStart = libraryCss.lastIndexOf("NEXUS 1.0.0.259 — authoritative Explorer layout and menu surfaces.");
assert.ok(authoritativeLayoutStart >= 0, "The 1.0.0.258 authoritative layout must exist.");
const authoritativeLayout = libraryCss.slice(authoritativeLayoutStart);
assert.match(authoritativeLayout, /grid-template-columns:\\s*minmax\\(200px, var\\(--nexus-library-navigation-width, 200px\\)\\) 6px minmax\\(0, 1fr\\)/,
  "The navigation rail must use its own 200px width token.");
assert.match(authoritativeLayout, /grid-template-columns:\s*minmax\(0, 1fr\) 6px minmax\(200px, var\(--nexus-library-inspector-width, 200px\)\)/,
  "The Inspector must use an independent 200px width token.");
assert.match(libraryApplication, /setProperty\("--nexus-library-sidebar-width", navigationWidth\)/,
  "The current and historical navigation width tokens must stay synchronized.");
assert.match(libraryApplication, /navigation: clampPanelWidth\(this\._libraryPanelSizes\?\.navigation, 200, 180, 360\)/);
assert.match(libraryApplication, /inspector: clampPanelWidth\(this\._libraryPanelSizes\?\.inspector, 200, 200, 460\)/);
