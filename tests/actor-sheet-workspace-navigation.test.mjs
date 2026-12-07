import assert from "node:assert/strict";
import test from "node:test";
import { restoreWorkspaceNavigationNodes } from "../scripts/sheets/actor-sheet-workspace-navigation.js";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const template = read("../templates/actors/actor-sheet.hbs");
const navigation = read("../scripts/sheets/actor-sheet-workspace-navigation.js");
const styles = read("../styles/nexus-v1.0.0.css");

assert.match(sheet, /"nexus-mode-play"\s*:\s*function\(event\)/,
  "Padrão must be a native ApplicationV2 header action.");
assert.match(sheet, /"nexus-mode-config"\s*:\s*function\(event\)/,
  "Configuração must be a native ApplicationV2 header action.");
assert.match(sheet, /action:\s*"nexus-mode-play"[\s\S]*?label:\s*"Padrão"/,
  "Padrão must appear directly in the native header options menu.");
assert.match(sheet, /action:\s*"nexus-mode-config"[\s\S]*?label:\s*"Configuração"/,
  "Configuração must appear directly in the native header options menu.");
assert.doesNotMatch(sheet, /nexus-sheet-options|_toggleModeMenu|modeMenuOpen/,
  "A nested custom options popover must not be used.");
assert.doesNotMatch(template, /nexus-sheet-mode-menu|data-sheet-mode/,
  "The template must not render a second mode-selection menu.");
assert.match(template, /class="nexus-layout-rail" hidden/,
  "The template retains a source container for layout navigation.");
assert.match(template, /data-layout-id=/,
  "Layout choices remain available to the navigation portal.");
assert.match(template, /data-layout-add/,
  "The add-layout action remains available in configuration mode.");
assert.match(navigation, /right\.className = "nexus-sheet-rail nexus-sheet-rail-right"/,
  "The layout rail is rendered as an independent floating rail.");
assert.match(navigation, /document\.body\.append\(portal\)/,
  "The rails remain in a viewport-level portal so they can sit outside the sheet bounds.");
assert.doesNotMatch(navigation, /app\.append\(portal\)/,
  "The portal must not be clipped by the application content box.");
assert.match(navigation, /position: "fixed"/,
  "The rails must use viewport coordinates beside the sheet.");
assert.match(navigation, /right\.append\(\.\.\.layoutNodes\)/,
  "Layout buttons are moved into the visible portal rail.");
assert.match(navigation, /movedNodePositions[\s\S]*?nextSibling: node\.nextSibling/,
  "Moved navigation nodes retain their original DOM positions for re-rendering.");
assert.match(navigation, /restoreWorkspaceNavigationNodes\(movedNodePositions\)/,
  "Navigation cleanup restores source nodes before removing the portal.");
assert.match(navigation, /root\.addEventListener\("nexus:selection-change", refreshCanvasActionState\)[\s\S]*?root\.removeEventListener\("nexus:selection-change", refreshCanvasActionState\)/,
  "The selection-state listener is removed using the same callback during cleanup.");
assert.match(navigation, /const portalAbort = new AbortController\(\)[\s\S]*?portalAbort\.abort\(\)/,
  "All portal listeners are released when navigation is rebuilt or the sheet closes.");
assert.match(styles, /\.nexus-sheet-rail-right\s*\{\s*width:64px;/,
  "The floating layout rail has explicit visible geometry.");
assert.match(styles, /\.nexus-sheet-navigation-portal\s*\{[\s\S]*?position:fixed;[\s\S]*?pointer-events:none;/,
  "The viewport portal does not block the rest of the Foundry interface.");
assert.match(styles, /\.nexus-sheet-rail\s*\{[\s\S]*?display:flex;/,
  "Floating rails explicitly use a visible flex layout.");

test("restores navigation nodes to their original parents after portal teardown", () => {
  const makeParent = () => ({
    children: [],
    append(node) {
      if (node.parentNode) node.parentNode.children = node.parentNode.children.filter(child => child !== node);
      this.children.push(node);
      node.parentNode = this;
    },
    insertBefore(node, reference) {
      if (node.parentNode) node.parentNode.children = node.parentNode.children.filter(child => child !== node);
      const index = this.children.indexOf(reference);
      this.children.splice(index < 0 ? this.children.length : index, 0, node);
      node.parentNode = this;
    }
  });
  const librarySource = makeParent();
  const layoutSource = makeParent();
  const portal = makeParent();
  const libraryButton = { parentNode: librarySource };
  const firstLayoutButton = { parentNode: layoutSource };
  const secondLayoutButton = { parentNode: layoutSource };
  librarySource.children = [libraryButton];
  layoutSource.children = [firstLayoutButton, secondLayoutButton];
  const snapshots = [
    { node: libraryButton, parent: librarySource, nextSibling: null },
    { node: firstLayoutButton, parent: layoutSource, nextSibling: secondLayoutButton },
    { node: secondLayoutButton, parent: layoutSource, nextSibling: null }
  ];
  portal.append(libraryButton);
  portal.append(firstLayoutButton);
  portal.append(secondLayoutButton);
  restoreWorkspaceNavigationNodes(snapshots);
  assert.deepEqual(librarySource.children, [libraryButton]);
  assert.deepEqual(layoutSource.children, [firstLayoutButton, secondLayoutButton]);
  assert.equal(libraryButton.parentNode, librarySource);
  assert.equal(firstLayoutButton.parentNode, layoutSource);
  assert.equal(secondLayoutButton.parentNode, layoutSource);
});

console.log("NEXUS sheet native mode menu and floating layout rail contracts passed.");
