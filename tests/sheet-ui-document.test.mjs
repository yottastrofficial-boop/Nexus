import assert from "node:assert/strict";
import {
  SHEET_UI_CUSTOM_VIEW_LIMITS,
  SHEET_UI_CUSTOM_VIEW_SCHEMA_VERSION,
  validateSheetUIComponentMarkup,
  normalizeSheetUIComponentCustomView
} from "../scripts/core/sheet-ui-document.js";
import { getSheetUIComponent, normalizeSheetUIComponent } from "../scripts/core/sheet-ui-components.js";

const checkbox = getSheetUIComponent("checkbox");
const validMarkup = '<section class="custom-profile-block"><h3 data-nexus-ui-slot="label">Atributo</h3><p data-nexus-bind="system.attributes.for"></p><div data-nexus-ui-slot="control"></div><small title="Valor atual">Força</small></section>';
const valid = validateSheetUIComponentMarkup(checkbox, validMarkup);
assert.equal(valid.valid, true, valid.error);
assert.match(valid.markup, /data-nexus-bind="attributes\.for"/);
assert.match(valid.markup, /data-nexus-ui-slot="label"/);

assert.equal(validateSheetUIComponentMarkup(checkbox, "").valid, true);
assert.equal(validateSheetUIComponentMarkup(checkbox, "<section><p>Sem slot funcional</p></section>").valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<div data-nexus-ui-slot="control"></div><div data-nexus-ui-slot="control"></div>').valid, false);
const actionMarkup = '<section><button type="button" data-nexus-event="click" aria-label="Abrir">Abrir</button><div data-nexus-ui-slot="control"></div></section>';
assert.equal(validateSheetUIComponentMarkup(checkbox, actionMarkup).valid, true);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<button type="button" data-nexus-event="click" data-nexus-interaction="flow_123" aria-label="Abrir">Abrir</button><div data-nexus-ui-slot="control"></div>').valid, true);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<button type="button" data-nexus-event="click" data-nexus-interaction="flow id" aria-label="Abrir">Abrir</button><div data-nexus-ui-slot="control"></div>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<div data-nexus-interaction="flow_123">Texto</div><div data-nexus-ui-slot="control"></div>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<button type="button" aria-label="Sem evento">Sem evento</button><div data-nexus-ui-slot="control"></div>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<button type="button" data-nexus-event="click">Sem rótulo acessível</button><div data-nexus-ui-slot="control"></div>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<button type="submit" data-nexus-event="click" aria-label="Enviar">Enviar</button><div data-nexus-ui-slot="control"></div>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<button type="button" data-nexus-event="execute" aria-label="Executar">Executar</button><div data-nexus-ui-slot="control"></div>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<button type="button" data-nexus-event="click" aria-label="Ação"><div data-nexus-ui-slot="control"></div></button>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<button type="button" data-nexus-event="click" aria-label="Externa"><button type="button" data-nexus-event="click" aria-label="Interna">Aninhado</button></button><div data-nexus-ui-slot="control"></div>').valid, false);
assert.equal(validateSheetUIComponentMarkup(getSheetUIComponent("button"), '<div data-nexus-ui-slot="control"></div>').valid, false,
  "Components without a control slot must not lose their native action renderer.");
assert.equal(validateSheetUIComponentMarkup(getSheetUIComponent("text-field"), "<p>Texto</p>").valid, false,
  "Legacy renderer types are not enabled for custom markup.");
assert.equal(validateSheetUIComponentMarkup(null, "<p>Texto</p>").valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, "<script>alert(1)</script>").valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<div onclick="alert(1)">X</div>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<div onmouseover="x">X</div>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<div style="position:fixed">X</div>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<img src="https://example.com/a.png">').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<a href="javascript:alert(1)">X</a>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<iframe src="https://example.com"></iframe>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<form><input></form>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<div data-nexus-ui-slot="panel">X</div>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<p data-nexus-bind="system.__proto__.polluted"></p>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<section><p>Sem fechamento</section>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<div class="bad token!">X</div>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<div class="nexus-sheet">X</div>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<div title="A" title="B">X</div>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, '<p>Texto < não escapado</p>').valid, false);
assert.equal(validateSheetUIComponentMarkup(checkbox, "x".repeat(SHEET_UI_CUSTOM_VIEW_LIMITS.maxMarkupLength + 1)).valid, false);
const tooManyBindings = Array.from({ length: SHEET_UI_CUSTOM_VIEW_LIMITS.maxBindings + 1 },
  () => '<span data-nexus-bind="attributes.for">x</span>').join("")
  + '<div data-nexus-ui-slot="control"></div>';
assert.equal(validateSheetUIComponentMarkup(checkbox, tooManyBindings).valid, false);

const tooDeep = "<div>".repeat(SHEET_UI_CUSTOM_VIEW_LIMITS.maxDepth + 1)
  + "X"
  + "</div>".repeat(SHEET_UI_CUSTOM_VIEW_LIMITS.maxDepth + 1);
assert.equal(validateSheetUIComponentMarkup(checkbox, tooDeep).valid, false);

const normalized = normalizeSheetUIComponentCustomView(checkbox, {
  schemaVersion: 999,
  enabled: true,
  markup: validMarkup,
  script: "alert(1)"
});
assert.deepEqual(normalized, {
  schemaVersion: SHEET_UI_CUSTOM_VIEW_SCHEMA_VERSION,
  enabled: true,
  markup: valid.markup
});
assert.equal(normalizeSheetUIComponentCustomView(checkbox, { enabled: true, markup: "<script>x</script>" }), null);
assert.equal(normalizeSheetUIComponentCustomView(checkbox, { enabled: true, markup: "" }), null);

const normalizedComponent = normalizeSheetUIComponent("checkbox", {
  value: true,
  customView: { enabled: true, markup: validMarkup }
});
assert.equal(normalizedComponent.value, true);
assert.deepEqual(normalizedComponent.customView, normalized);
const withoutCustomView = normalizeSheetUIComponent("checkbox", { value: true });
assert.equal(Object.hasOwn(withoutCustomView, "customView"), false);
assert.equal(Object.hasOwn(normalizedComponent.customView, "script"), false);

console.log("NEXUS safe custom-view document contract: OK");
