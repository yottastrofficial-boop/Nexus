import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const template = read("../templates/apps/design-studio.hbs");
const script = read("../scripts/apps/design-studio.js");
const styles = read("../styles/nexus-design-system.css");
const legacyStyles = read("../styles/nexus-v1.0.0.css");

test("Design Studio sections switch inside the application without browser navigation", () => {
  assert.match(template, /role="tablist"/);
  assert.match(template, /role="tabpanel" aria-labelledby="nexus-design-tab-palette"/);
  assert.match(template, /aria-selected="true" tabindex="0"/);
  assert.match(template, /aria-selected="false" tabindex="-1"/);
  assert.match(script, /event\.key === "ArrowRight"/);
  assert.match(script, /event\.key === "ArrowLeft"/);
  assert.match(script, /event\.key === "Home"/);
  assert.match(script, /event\.key === "End"/);
  for (const section of ["palette", "typography", "layout", "accessibility"]) {
    assert.match(template, new RegExp(`data-design-section="${section}"[^>]*role="tab"`));
    assert.match(template, new RegExp(`data-design-section-panel="${section}"`));
  }
  assert.doesNotMatch(template, /<a[^>]+(?:palette|typography|layout|accessibility)/i);
  assert.doesNotMatch(script, /window\.open|location\.href/);
  assert.match(script, /event\.stopPropagation\(\)/);
});

test("theme preview demonstrates the real visual primitives controlled by the profile", () => {
  for (const sample of [
    "nexus-design-sample-panel",
    "nexus-design-sample-container",
    "nexus-design-sample-buttons",
    "nexus-design-sample-type",
    "nexus-design-sample-scroll"
  ]) assert.ok(template.includes(sample), `Missing theme preview sample: ${sample}`);
  assert.match(template, /<button[^>]*>Ação<\/button>/);
  assert.match(template, /<input type="text"/);
  assert.match(template, /<select/);
  assert.match(template, /<textarea/);
  assert.match(styles + legacyStyles, /nexus-design-sample-scroll[\s\S]*?overflow-y:\s*auto/);
  assert.match(legacyStyles, /nexus-design-studio-shell > \.nexus-design-studio-toolbar[\s\S]*?max-height:\s*64px/);
  assert.match(legacyStyles, /nexus-design-studio-toolbar \.nexus-design-studio-target[\s\S]*?min-width:\s*230px/);
  assert.match(legacyStyles, /nexus-design-studio-preview[\s\S]*?overflow-y:auto/);
  assert.match(legacyStyles, /nexus-design-sample-scroll[\s\S]*?scrollbar-gutter:stable/);
  assert.match(legacyStyles, /nexus-design-sample-buttons button\.is-secondary/);
});
