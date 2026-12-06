import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SHEET_TOOL_NAVIGATION } from "../scripts/sheets/sheet-tool-navigation.js";
import { SHEET_TOOL_PANEL_KEYS } from "../scripts/sheets/sheet-tool-registry.js";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const template = read("../templates/actors/actor-sheet.hbs");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
const aliases = read("../scripts/sheets/actor-alias-listeners.js");
const skills = read("../scripts/sheets/actor-sheet-skill-listeners.js");
const resources = read("../scripts/sheets/actor-sheet-resource-listeners.js");
const library = read("../scripts/library/library-application.js");
const libraryTemplate = read("../templates/library/library.hbs");
const backup = read("../scripts/library/library-backup-service.js");

test("all six sheet panels are registered once and exposed by the seven-tool navigation", () => {
  const panelKeys = [...template.matchAll(/data-tool-panel="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual([...new Set(panelKeys)].sort(), [...SHEET_TOOL_PANEL_KEYS].sort());
  assert.deepEqual(SHEET_TOOL_NAVIGATION.map(item => item.key), [
    "settings", "style", "component", "library", "layers", "aliases", "behavior"
  ]);
  assert.equal(SHEET_TOOL_NAVIGATION.filter(item => item.action === "library").length, 1);
});

test("settings and appearance controls use the current sheet update pipeline", () => {
  for (const key of ["gridEnabled", "snapEnabled", "gridSize", "guidesEnabled"]) {
    assert.match(template, new RegExp("data-layout-setting=\"" + key + "\""));
  }
  assert.doesNotMatch(template, /data-layout-setting="(?:width|height)"/);
  assert.match(template, /data-global-typography=/);
  assert.match(listeners, /\[data-layout-setting\]/);
  assert.match(listeners, /\[data-global-typography\]/);
  assert.match(sheet, /_updateLayoutSetting/);
  assert.match(sheet, /_updateGlobalTypography/);
});

test("component properties, contextual behavior and data bindings keep their specialized handlers", () => {
  assert.match(template, /data-inspector-tab=/);
  assert.match(template, /data-component-setting=/);
  assert.match(template, /data-interaction-editor/);
  assert.match(listeners, /activateActorPropertyValueListeners\(/);
  assert.match(listeners, /activateActorPropertyPickerListeners\(/);
  assert.match(listeners, /persistInteractionEditor/);
  assert.match(listeners, /data-interaction-action/);
});

test("organization tree and commands remain connected to Canvas operations", () => {
  for (const selector of ["data-layer-select", "data-layer-group", "data-layer-visibility", "data-layer-lock"]) {
    assert.ok(template.includes(selector), "missing layer control: " + selector);
  }
  assert.match(listeners, /\[data-layer-visibility\]/);
  assert.match(listeners, /\[data-layer-lock\]/);
  assert.match(listeners, /\[data-layer-command\]/);
  assert.match(listeners, /_toggleLayerState/);
});

test("alias editor uses its dedicated serialized listener module", () => {
  for (const selector of ["data-alias-create", "data-alias-select", "data-alias-field", "data-native-property-select", "data-native-property-field"]) {
    assert.ok(template.includes(selector), "missing alias control: " + selector);
  }
  assert.match(listeners, /activateActorAliasListeners\(/);
  assert.match(aliases, /bindSerialized\("\[data-alias-create\]"/);
  assert.match(aliases, /bindSerialized\("\[data-native-property-field\]"/);
});

test("skill and resource controls remain delegated to focused listener modules", () => {
  assert.match(template, /data-skill-roll=/);
  assert.match(template, /data-skill-proficient-level=/);
  assert.match(template, /data-resource-slider/);
  assert.match(listeners, /activateActorSheetSkillListeners\(/);
  assert.match(listeners, /activateActorSheetResourceListeners\(/);
  assert.match(skills, /\[data-skill-roll\]/);
  assert.match(resources, /\[data-resource-slider\]/);
});

test("the migrated Library remains a separate application with sheet transfer and backup services", () => {
  assert.doesNotMatch(template, /data-tool-panel="library"/);
  assert.match(sheet, /data-sheet-tool-library/);
  assert.match(listeners, /_openUniversalLibrary/);
  assert.match(listeners, /createActorSheetLibraryContext/);
  assert.match(library, /saveSheetResourceToLibrary/);
  assert.match(library, /createLibraryComposition/);
  assert.match(libraryTemplate, /data-library-search/);
  assert.match(libraryTemplate, /data-library-generic-items/);
  assert.match(backup, /const exportCode/);
  assert.match(backup, /const importCode/);
});
