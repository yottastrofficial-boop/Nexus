import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const template = read("../templates/actors/actor-sheet.hbs");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
const canvas = read("../scripts/sheets/canvas-interactions.js");
const play = read("../scripts/sheets/canvas-play-interactions.js");
const styles = read("../styles/nexus-v1.0.0.css");

test("the legacy sheet menus, panels and hidden navigation are structurally absent", () => {
  assert.doesNotMatch(template, /data-tool-panel|nexus-panel-source|nexus-appearance-drawer|nexus-component-inspector|nexus-layout-tabs-source|data-layout-tab/);
  assert.doesNotMatch(sheet, /SHEET_CANVAS_ONLY_MODE|_mountFloatingUI|_openFloatingPanel|NexusPanelWindow|renderSheetInspector|_nexusPanelWindows|_openAppearancePanels/);
  assert.doesNotMatch(listeners, /data-tool-panel|nexus-component-inspector|nexus-behavior-editor|data-inspector-tab|data-layer-|showUniversalContextMenu|_mountFloatingUI/);
  assert.doesNotMatch(canvas, /Propriedades|openProperties|sheet-panel-context|_openFloatingPanel|_nexusPanelWindows/);
  assert.match(canvas, /showUniversalContextMenu/, "The new Canvas context menu uses the shared universal menu, not a legacy panel.");
});

test("the Canvas remains the active editable surface and retains its saved state", () => {
  assert.match(template, /class="nexus-canvas"/);
  assert.match(styles, /\.nexus-workspace \{ display:block !important; width:100%; height:100%;/,
    "The Canvas must occupy the full sheet after the legacy header and sidebars are removed.");
  assert.match(sheet, /this\._mode = "play"/);
  assert.match(sheet, /async _readLayouts\(\)/);
  assert.match(sheet, /async _writeLayouts\(/);
  assert.match(sheet, /async _saveCanvas\(/);
  assert.match(sheet, /if \(this\._mode !== "config"\) return;/, "The editor tools must be enabled only in Configuration mode.");
  assert.match(sheet, /async _switchLayout\(id\)/);
  assert.match(canvas, /beginGroupResize/);
  assert.match(canvas, /type:"marquee"/);
  assert.match(canvas, /gesture=\{type:edge\?"resize":"move"/, "Componentes continuam usando gestos de movimento e redimensionamento.");
  assert.match(canvas, /_deleteComponents/);
  assert.match(canvas, /_duplicateComponents/);
  assert.match(canvas, /ArrowLeft/);
});

test("configured component actions remain available alongside Canvas editing", () => {
  assert.doesNotMatch(play, /_mode\s*!==\s*"play"/);
  assert.match(play, /stop\(event,"click"/);
  assert.match(play, /stop\(event,"doubleClick"/);
  assert.match(sheet, /activateCanvasPlayInteractions\(this, html\)/);
});
