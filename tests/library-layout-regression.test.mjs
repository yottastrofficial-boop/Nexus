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

// Estrutura (grid/colunas/linhas) agora é verificada pela cascata real em
// tests/library-layout-cascade.test.mjs; aqui ficam apenas contratos de menus.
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


assert.ok(!libraryApplication.includes("--nexus-library-sidebar-width"),
  "The historical sidebar width token was removed; navigation width has a single token.");
assert.match(libraryApplication, /navigation: clampPanelWidth\(this\._libraryPanelSizes\?\.navigation, 200, 180, 360\)/);
assert.match(libraryApplication, /inspector: clampPanelWidth\(this\._libraryPanelSizes\?\.inspector, 200, 200, 460\)/);
