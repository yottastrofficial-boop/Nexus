import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const template = read("../templates/apps/design-studio.hbs");
const script = read("../scripts/apps/design-studio.js");
const styles = read("../styles/nexus-design-system.css");
const legacyStyles = read("../styles/nexus-v1.0.0.css");

test("Design Studio keeps the component preview persistent while customization categories switch", () => {
  assert.match(template, /data-design-customization="palette"/);
  assert.match(template, /data-design-customization="typography"/);
  assert.match(template, /data-design-customization="layout"/);
  assert.match(template, /data-design-customization="accessibility"/);
  assert.match(template, /data-design-customization="advanced"/);
  assert.match(template, /data-design-section-panel="palette"/);
  assert.match(template, /data-design-section-panel="preferences"/);
  assert.match(template, /nexus-design-live-preview/);
  assert.match(script, /this\._selectedCustomization = category\.dataset\.designCustomization/);
  assert.match(script, /panel\.dataset\.designSectionPanel === this\._selectedCustomization/);
  assert.match(script, /this\._selectedComponentType = getSheetUIComponent/);
  assert.doesNotMatch(template, /nexus-design-studio-preview/);
  assert.doesNotMatch(script, /\[data-design-section\]/);
});

test("the persistent preview renders the selected component and its current options", () => {
  assert.match(template, /data-nexus-ui-type="checkbox"/);
  assert.match(template, /data-nexus-ui-type="{{selectedSheetComponent\.id}}"/);
  assert.match(template, /data-variant="{{selectedComponentOptions\.variant}}"/);
  assert.match(template, /data-size="{{selectedComponentOptions\.size}}"/);
  assert.match(template, /data-design-component-css=/);
  assert.match(script, /_applyPreview\(\)/);
  assert.match(styles, /nexus-design-component-preview/);
  assert.doesNotMatch(template, /nexus-design-sample-panel|nexus-design-catalog-item/);
});

