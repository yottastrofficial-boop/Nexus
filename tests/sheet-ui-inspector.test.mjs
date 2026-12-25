import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  SHEET_UI_COMPONENT_INSPECTOR_GROUPS,
  SHEET_UI_COMPONENT_RUNTIME_TYPES,
  getSheetUIComponent,
  getSheetUIComponentInspectorFields,
  getSheetUIComponentInspectorGroups
} from "../scripts/core/sheet-ui-components.js";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const actorSheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const template = read("../templates/actors/actor-sheet.hbs");

for (const type of SHEET_UI_COMPONENT_RUNTIME_TYPES) {
  const fields = getSheetUIComponentInspectorFields(type);
  const groups = getSheetUIComponentInspectorGroups(type);
  assert.equal(new Set(fields).size, fields.length, `${type} must not expose duplicate Inspector fields.`);
  assert.ok(groups.every(group => Object.hasOwn(SHEET_UI_COMPONENT_INSPECTOR_GROUPS, group)),
    `${type} must resolve only declared Inspector groups.`);
  for (const field of fields) {
    assert.ok(Object.values(SHEET_UI_COMPONENT_INSPECTOR_GROUPS).some(groupFields => groupFields.includes(field)),
      `${type} field ${field} must belong to an Inspector group.`);
  }
}

assert.deepEqual(getSheetUIComponentInspectorFields("text-field"), [],
  "Legacy text fields must not inherit catalog Inspector fields.");
assert.deepEqual(getSheetUIComponentInspectorFields("table"), [],
  "Legacy tables must not inherit catalog Inspector fields.");
assert.deepEqual(getSheetUIComponentInspectorFields("unknown-component"), []);

assert.ok(getSheetUIComponentInspectorFields("select").includes("options"));
assert.ok(getSheetUIComponentInspectorInspectorGroups?.("select") ?? true);
assert.ok(getSheetUIComponentInspectorFields("number-field").includes("range"));
assert.ok(getSheetUIComponentInspectorFields("textarea").includes("rows"));
assert.ok(getSheetUIComponentInspectorFields("image").includes("media"));
assert.ok(getSheetUIComponentInspectorFields("list").includes("selectable"));

for (const group of ["content", "options", "behavior", "constraints", "media"]) {
  assert.match(template, new RegExp(`data-sheet-ui-property-group="${group}"`),
    `The Inspector template must provide the ${group} group.`);
}
assert.equal((template.match(/data-sheet-ui-property-group=/g) ?? []).length, 5,
  "The Inspector must keep one compact container for each property group.");

assert.match(actorSheet, /getSheetUIComponentInspectorFields\(one\?\.type\)/);
assert.match(actorSheet, /group\.hidden = !Array\.from\(group\.children\)/);
assert.match(actorSheet, /textRow\.hidden=!one \|\| !!uiDefinition/);
assert.doesNotMatch(actorSheet, /SHEET_UI_COMPONENT_RUNTIME_TYPES/,
  "The actor sheet must not maintain a second runtime-type visibility list.");
assert.doesNotMatch(actorSheet, /\["combobox","select","multi-select"/,
  "The actor sheet must not duplicate catalog type lists.");

for (const field of ["uiHelper", "uiText", "uiMin", "uiMax", "uiStep", "uiRows", "uiSource", "uiAlt"]) {
  const occurrences = actorSheet.match(new RegExp(`\\["${field}", one\\.ui\\?\\.props`,"g")) ?? [];
  assert.equal(occurrences.length, 1, `${field} must be hydrated exactly once.`);
}
assert.equal((actorSheet.match(/\[\["uiRequired", "required"\], \["uiReadOnly", "readOnly"\]\]/g) ?? []).length, 1,
  "required and readOnly state must be synchronized once.");

console.log("NEXUS contextual sheet Inspector contract: OK");
