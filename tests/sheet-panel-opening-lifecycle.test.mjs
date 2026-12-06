import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const windowSource = readFileSync(new URL("../scripts/sheets/panel-window.js", import.meta.url), "utf8");
const mountStart = source.indexOf("  _mountFloatingUI(html) {");
const closeStart = source.indexOf("  _onClose(options)", mountStart);
assert.ok(mountStart >= 0 && closeStart > mountStart, "Workspace mount and sheet teardown hooks must exist");
const mount = source.slice(mountStart, closeStart);

assert.match(mount, /this\._nexusPanelOpenPromises \?\?= new Map\(\)/,
  "Each sheet must own a pending-open registry.");
assert.match(mount, /const pendingOpen = this\._nexusPanelOpenPromises\.get\(panelKey\)/,
  "Opening a panel must check for an in-flight render.");
assert.match(mount, /if \(pendingOpen\) await pendingOpen/,
  "Repeated requests for an opening panel must await the same render.");
assert.match(mount, /if \(pendingOpen\) \{\s*await pendingOpen;\s*return openPanel\(key, \{ focus \}\);/s,
  "A new window must wait until a closing or stale opening generation settles.");
assert.match(mount, /this\._nexusPanelOpenPromises\.set\(panelKey, opening\)/,
  "The in-flight render promise must be registered before another request can create a window.");
assert.match(mount, /finally\(\(\) => \{\s*if \(this\._nexusPanelOpenPromises\.get\(panelKey\) === opening\) \{\s*this\._nexusPanelOpenPromises\.delete\(panelKey\)/s,
  "Only the promise that owns a panel key may clear its pending state.");
assert.match(mount, /const panelKey = key;/,
  "Each tool key must retain its own ApplicationV2 window identity.");
assert.doesNotMatch(mount, /\["layers", "behavior"\]\.includes\(key\) \? "component" : key/,
  "Layers and behavior must not be aliased to the properties window.");
assert.match(mount, /editorPanelKeys = \["component", "layers", "behavior"\]/,
  "The three contextual editors must have independent, coordinated placement.");
assert.match(mount, /this\._nexusFloatingPanels = panels/,
  "Closed editor panels must remain reachable for selection and rendering updates.");
assert.match(mount, /if \(focus\) \{\s*focusPanelWindow\(instance\);\s*syncFloatingUiFocus\(false\);\s*\}/s,
  "Restoring an open panel without focus must not steal keyboard focus.");
assert.match(mount, /if \(this\._nexusPanelWindows\.get\(panelKey\) !== instance\) \{\s*instance\.close\(\);\s*return null;/s,
  "A stale window that finishes after replacement must close itself.");

const teardown = source.slice(closeStart, source.indexOf("  _activateCanvas(html)", closeStart));
assert.match(teardown, /this\._nexusPanelOpenPromises\?\.clear\?\.\(\)/,
  "Closing the owning sheet must release all pending panel-open references.");

assert.match(windowSource, /this\._enterContent\.removeEventListener\("keydown", this\._enterHandler, true\)/,
  "Re-rendering a panel must remove its previous local Enter listener.");
assert.match(windowSource, /window\.removeEventListener\("keydown", this\._escapeHandler, true\)/,
  "Re-rendering and closing a panel must remove its previous global Escape listener.");
assert.match(windowSource, /\["component", "layers", "behavior"\]\.includes\(this\.panelKey\)/,
  "All contextual editors must refresh against the canonical selection when mounted.");
assert.match(windowSource, /this\.element\.dataset\.nexusPanelKey = this\.panelKey/,
  "The ApplicationV2 window must expose its independent panel identity.");
assert.match(windowSource, /this\.sheet\?\._onPanelWindowClosed\(this\.panelKey, this\)/,
  "A closed ApplicationV2 panel must release its owning sheet registry entry.");

console.log("NEXUS floating-panel opening lifecycle contracts: OK");
