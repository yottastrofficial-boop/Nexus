import assert from "node:assert/strict";
import { SheetUIComponentEditorDraft } from "../scripts/core/sheet-ui-custom-view-editor.js";
import { getSheetUIComponent } from "../scripts/core/sheet-ui-components.js";

const component = {
  id: "component-1",
  type: "checkbox",
  ui: { customView: {
    schemaVersion: 1,
    enabled: false,
    markup: '<section class="custom-root"><p>Original</p><div data-nexus-ui-slot="control"></div></section>'
  } }
};
const draft = new SheetUIComponentEditorDraft(component, { historyLimit: 3 });
assert.equal(draft.isDirty, false);
assert.equal(draft.canUndo, false);
const emptyDraft = new SheetUIComponentEditorDraft({
  id: "component-empty",
  type: "checkbox",
  ui: { customView: { enabled: false, markup: "" } }
});
emptyDraft.update({ enabled: true });
assert.equal(emptyDraft.validate(getSheetUIComponent("checkbox")).valid, false,
  "An enabled custom view must contain non-empty markup.");

draft.update({ markup: '<section class="custom-root"><p>Alterado</p><div data-nexus-ui-slot="control"></div></section>' });
assert.equal(draft.isDirty, true);
assert.equal(draft.canUndo, true);
assert.equal(draft.validate(getSheetUIComponent("checkbox")).valid, true);

draft.update({ enabled: true });
assert.equal(draft.value.enabled, true);
assert.equal(draft.undo().enabled, false);
assert.equal(draft.value.markup.includes("Alterado"), true);
assert.equal(draft.redo().enabled, true);

draft.update({ markup: "<script>alert(1)</script>" });
const invalidCommit = draft.commit(getSheetUIComponent("checkbox"));
assert.equal(invalidCommit.saved, false);
assert.match(invalidCommit.error, /não permitido/i);
assert.equal(draft.isDirty, true);

draft.undo();
const committed = draft.commit(getSheetUIComponent("checkbox"));
assert.equal(committed.saved, true);
assert.equal(committed.value.enabled, true);
assert.equal(draft.isDirty, false);
assert.equal(draft.canUndo, false);

draft.update({ markup: '<section class="custom-root"><p>Outro</p><div data-nexus-ui-slot="control"></div></section>' });
draft.reset();
assert.equal(draft.isDirty, false);
assert.equal(draft.value.markup, committed.value.markup);

const bounded = new SheetUIComponentEditorDraft(component, { historyLimit: 2 });
bounded.update({ markup: '<div data-nexus-ui-slot="control"></div><p>Um</p>' });
bounded.update({ markup: '<div data-nexus-ui-slot="control"></div><p>Dois</p>' });
bounded.update({ markup: '<div data-nexus-ui-slot="control"></div><p>Três</p>' });
assert.equal(bounded.undoStack.length, 2);

console.log("NEXUS custom-view editor draft: OK");
