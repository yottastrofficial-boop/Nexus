import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles/nexus-design-system.css", import.meta.url), "utf8");
const legacyCss = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");

test("generic Foundry wrappers do not all become painted cards", () => {
  const rule = css.match(/\/\* Theme semantic tokens do not turn every wrapper[\s\S]*?\.directory-header\s*\{[^}]*\}/)?.[0] ?? "";
  assert.ok(rule, "The generic surface policy must remain explicit.");
  assert.match(rule, /:is\(\.panel, \.card\)/);
  assert.match(rule, /:is\(\.directory-list, \.directory-header\)/);
  assert.doesNotMatch(rule, /background(?:-color)?\s*:/,
    "Generic panels, cards and directory wrappers must retain component-owned surfaces.");
  assert.match(rule, /\.directory-header\s*\{[^}]*border-color:/);
});

test("semantic theme surfaces remain available to components that explicitly own them", () => {
  assert.match(css, /--nexus-ui-surface:\s*var\(--nexus-panel-surface/);
  assert.match(css, /--nexus-ui-field:\s*var\(--nexus-field-bg/);
  assert.match(css, /\.nexus-library-filter-wrap\s*\{[^}]*background:\s*var\(--nexus-ui-surface\)/s);
  assert.match(css, /\.nexus-library-component-preview\s*\{[^}]*background:\s*var\(--nexus-ui-field\)/s);
});

test("Library resource preview metadata stays above microtext sizing", () => {
  const preview = css.match(/\.nexus-library-resource-meter-card-preview\s*\{([^}]*)\}/)?.[1] ?? "";
  const metadata = css.match(/\.nexus-library-resource-meter-card-preview > small\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(preview, /font-size:\s*9px/);
  assert.match(metadata, /font-size:\s*9px/);
});

test("compact Library and proficiency controls avoid 8px and 9px micro-labels", () => {
  assert.match(legacyCss, /\.nexus-library-asset small\s*\{[^}]*font:\s*10px\/1\.3/s);
  assert.match(legacyCss, /\.nexus-proficiency-control button\s*\{[^}]*font:600 9px\/1\.2/s);
  assert.match(legacyCss, /\.nexus-panel-window \.nexus-component-reset,[\s\S]*?font:600 10px\/1\.2 system-ui,sans-serif !important/);
});

test("keyboard-focused fields use a clear, theme-aware focus ring", () => {
  const rule = css.match(/\/\* Keyboard navigation: fields need[\s\S]*?:focus-visible\s*\{[^}]*\}/)?.[0] ?? "";
  assert.ok(rule, "A dedicated field focus-visible rule must exist.");
  assert.match(rule, /outline:\s*2px solid var\(--nexus-focus-ring, var\(--nexus-ui-accent\)\)/);
  assert.match(rule, /outline-offset:\s*2px/);
  assert.match(rule, /border-color:\s*var\(--nexus-focus-ring, var\(--nexus-ui-accent\)\)/);
});

test("actor sheet editor rail is a compact navigation surface, not a card stack", () => {
  const rail = css.match(/\/\* Actor sheet chrome:[\s\S]*?\.nexus-sidebar-right button:is\([^)]*\)\s*\{[^}]*\}/)?.[0] ?? "";
  assert.ok(rail, "The actor sheet editor rail must have an explicit visual contract.");
  assert.match(rail, /align-items:\s*center/);
  assert.match(rail, /width:\s*36px/);
  assert.match(rail, /background:\s*transparent/);
  assert.match(rail, /\.active, \.selected, \[aria-pressed="true"\], \[aria-current="page"\]/);
  assert.doesNotMatch(rail, /\.nexus-canvas|\.nexus-sheet-element/,
    "The chrome refinement must not override user-authored canvas components.");
});
