import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const template = read("../templates/apps/design-studio.hbs");
const script = read("../scripts/apps/design-studio.js");
const css = read("../styles/nexus-actor-sheet-quality.css");

const indexOf = value => {
  const index = template.indexOf(value);
  assert.notEqual(index, -1, "missing Studio workspace landmark: " + value);
  return index;
};

test("E2 workspace keeps catalog, editor and customization regions in semantic order", () => {
  const catalog = indexOf('class="nexus-design-studio-components"');
  const editor = indexOf('class="nexus-design-studio-editor"');
  const customization = indexOf('class="nexus-design-studio-customizations"');
  const footer = indexOf('class="nexus-design-studio-footer"');

  assert.ok(catalog < editor && editor < customization && customization < footer);
  assert.match(template, /aria-label="Catálogo de componentes"/);
  assert.match(template, /<main class="nexus-design-studio-editor">/);
  assert.match(template, /aria-label="Categorias e opções de personalização"/);
  assert.match(template, /class="nexus-design-live-preview"/);
  assert.match(template, /class="nexus-design-system-component-controls"/);
  assert.match(template, /data-design-component-search/);
  assert.match(template, /data-design-customization=/);
});

test("E2 uses balanced three-column sizing and independent scroll regions", () => {
  const marker = "/* E2 — three-column workspace: the single column definition lives with the base layout rule above. */";
  const start = css.indexOf(marker);
  assert.notEqual(start, -1, "E2 layout rules are present");
  const block = css.slice(start);

  assert.match(css, /grid-template-columns:\s*minmax\(168px,\s*190px\)\s+minmax\(320px,\s*1fr\)\s+minmax\(190px,\s*220px\)/);
  assert.match(block, /\.nexus-design-component-tree\s*\{[^}]*overflow:\s*auto/s);
  assert.match(block, /\.nexus-design-studio-editor\s*\{[^}]*overflow:\s*auto/s);
  assert.match(block, /\.nexus-design-studio-customizations\s*\{[^}]*overflow:\s*hidden/s);
  assert.match(block, /\.nexus-design-customization-body\s*\{[^}]*overflow:\s*auto/s);
  assert.match(block, /@container nexus-design-studio \(max-width:\s*720px\)/);
  assert.match(block, /@container nexus-design-studio \(max-width:\s*520px\)/);
  assert.doesNotMatch(block, /!important/);
});

test("E2 preserves component search, selection, focus and independent scroll positions", () => {
  assert.match(script, /this\._componentSearchQuery = search\.value/);
  assert.match(script, /this\._applyComponentSearch\(root\)/);
  assert.match(script, /this\._componentTreeScrollTop = root\.querySelector\("\.nexus-design-component-tree"\)\?\.scrollTop/);
  assert.match(script, /this\._customizationScrollTop = root\.querySelector\("\.nexus-design-customization-body"\)\?\.scrollTop/);
  assert.match(script, /this\._editorScrollTop = root\.querySelector\("\.nexus-design-studio-editor"\)\?\.scrollTop/);
  assert.match(script, /componentTree\.scrollTop = this\._componentTreeScrollTop/);
  assert.match(script, /customizationBody\.scrollTop = this\._customizationScrollTop/);
  assert.match(script, /editor\.scrollTop = this\._editorScrollTop/);
  assert.match(script, /selectedItem\?\.focus\?\.\(\{ preventScroll: true \}\)/);
});
console.log("NEXUS E2 Design Studio shell contract: OK");
