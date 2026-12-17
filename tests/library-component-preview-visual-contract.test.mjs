import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const renderer = readFileSync(new URL("../scripts/library/catalog-explorer.js", import.meta.url), "utf8");
const styles = readFileSync(new URL("../styles/nexus-library-final-overrides.css", import.meta.url), "utf8");
const manifest = readFileSync(new URL("../system.json", import.meta.url), "utf8");

test("resource previews derive visible values from normalized configuration", () => {
  assert.ok(renderer.includes("const normalizePreviewRange = (currentValue, maxValue)"));
  assert.ok(renderer.includes("hasConfiguredRange: range.configured"));
  assert.ok(renderer.includes('preview.hasConfiguredRange ? String(preview.current)'));
  assert.ok(!renderer.includes('makeElement("small", "", "32 / 40")'));
  assert.ok(renderer.includes('configured ? model.current + " / " + model.max : "Prévia"'));
});

test("all canonical resource bar and ring variants use the same preview path", () => {
  for (const type of ["resourcemeter", "assetmeter", "resourcebar", "pv", "pm", "pe", "pvbar", "pmbar", "pebar", "pvring", "pmring", "pering", "sheetresource"]) {
    assert.ok(renderer.includes(type), type + " must be recognized by the preview renderer");
  }
  assert.ok(renderer.includes("nexus-library-component-preview-ring"));
  assert.ok(renderer.includes("Math.max(0, Math.min(100, current / max * 100))"));
});

test("component previews have one semantic surface and theme-aware visual states", () => {
  for (const selector of [
    ".nexus-library-component-preview-surface",
    ".nexus-library-component-preview-heading",
    ".nexus-library-component-preview-track",
    ".nexus-library-component-preview-ring",
    ".nexus-library-component-preview-input",
    ".nexus-library-component-preview-value"
  ]) assert.ok(styles.includes(selector), selector);
  assert.ok(styles.includes("--nexus-highlight-color"));
  assert.ok(styles.includes("--nexus-panel-border"));
  assert.ok(manifest.indexOf("styles/nexus-library-final-overrides.css") < manifest.indexOf("styles/nexus-actor-sheet-quality.css"));
});
