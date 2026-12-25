import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const template = read("../templates/actors/actor-sheet.hbs");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
const actorSheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const styles = read("../styles/nexus-floating-panels.css");

for (const control of [
  "data-sheet-ui-custom-enabled",
  "data-sheet-ui-custom-markup",
  "data-sheet-ui-custom-preview",
  "data-sheet-ui-custom-status"
]) assert.ok(template.includes(control), `Inspector must expose ${control}.`);

for (const action of ["undo", "redo", "validate", "reset", "apply"]) {
  assert.ok(template.includes(`data-sheet-ui-custom-action="${action}"`),
    `Inspector must expose the ${action} action.`);
  assert.ok(listeners.includes(`"${action}"`),
    `The ${action} action must have a real listener.`);
}

assert.match(listeners, /new SheetUIComponentEditorDraft\(component\)/);
assert.match(listeners, /draft\.validate\(getSheetUIComponent\(component\.type\)\)/);
assert.match(listeners, /renderSheetUIComponentCustomViewPreview/);
const runtime = read("../scripts/sheets/actor-sheet-ui-runtime.js");
assert.match(runtime, /buildSheetUIComponentCustomViewElement/);
assert.match(runtime, /function renderCustomViewWithDefaultControl/);
assert.match(runtime, /controlSlot\.replaceChildren\(\.\.\.fallbackContent\.childNodes\)/);
assert.match(runtime, /root\.inert = true/);
assert.match(runtime, /buildSheetUIInstanceCss\(\[previewComponent\], scope\)/);
assert.match(runtime, /previewRoot\.dataset\.nexusSheetUiScope = scope/);
assert.match(runtime, /previewCard\.className = "nexus-component nexus-ui-component"/);
assert.match(runtime, /export function renderSheetUIComponentCustomViewPreview/);
assert.match(runtime, /CUSTOM_VIEW_DOM_EVENTS/);
assert.match(runtime, /button\.dataset\.nexusEvent !== interactionEvent/);
assert.match(runtime, /sheet\._runComponentAction\?\.\(component\.id, interactionEvent/);
assert.match(runtime, /sheet\?\._mode !== "play"/);
assert.match(runtime, /button\.dataset\.nexusInteraction/);
assert.match(runtime, /flows\.some\(flow => String\(flow\?\.id/);
assert.match(runtime, /interactionId \? \{ interactionId \} : \{\}/);
const interactions = read("../scripts/core/interactions.js");
assert.match(interactions, /context\.interactionId && flow\?\.id !== String\(context\.interactionId\)/);
assert.match(listeners, /data-sheet-ui-custom-interactions/);
assert.match(listeners, /data-nexus-interaction/);
assert.match(runtime, /\["contextmenu", "rightClick"\]/);
assert.match(runtime, /\["pointerover", "hover"\]/);
assert.match(runtime, /\["keydown", "keyDown"\]/);
assert.match(listeners, /const history = sheet\._captureHistory\(\)/);
assert.match(listeners, /await sheet\._writeLayouts\(layouts, active, \{ history \}\)/);
assert.match(listeners, /target\.ui\.customView =/);
assert.match(listeners, /syncCustomViewEditor\(customViewEditor, component, customViewDraft\)/);
assert.match(actorSheet, /this\._sheetUICustomViewDrafts\?\.get\(one\.id\)/);
assert.match(actorSheet, /customViewDefinition\?\.renderer === "catalog"/);
assert.match(actorSheet, /renderSheetUIComponentCustomViewPreview/);
assert.match(styles, /\.nexus-sheet-ui-custom-actions/);
assert.match(styles, /\.nexus-sheet-ui-custom-preview/);

console.log("NEXUS custom HTML Inspector integration contract: OK");
