import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const system = JSON.parse(read("../system.json"));
const stable = JSON.parse(read("../manifest.json"));
const styles = system.styles;

assert.deepEqual(stable.styles, styles.slice(0, stable.styles.length),
  "The stable manifest must remain a prefix of the development stylesheet order.");

const index = file => styles.indexOf(file);
assert.ok(index("styles/nexus-v1.0.0.css") === 0);
assert.ok(index("styles/nexus-universal-library.css") < index("styles/nexus-design-system.css"));
assert.ok(index("styles/nexus-design-system.css") < index("styles/nexus-floating-panels.css"));
assert.ok(index("styles/nexus-floating-panels.css") < index("styles/nexus-library-final-overrides.css"));
assert.ok(index("styles/nexus-library-final-overrides.css") < index("styles/nexus-actor-sheet-quality.css"));
 assert.ok(index("styles/nexus-actor-sheet-quality.css") < index("styles/nexus-design-studio.css"));
assert.equal(index("styles/nexus-design-studio.css"), styles.length - 1,
  "The isolated Design Studio layer is appended after the stable stylesheet prefix.");
 assert.equal(index("styles/nexus-actor-sheet-quality.css"), styles.length - 2,
  "Actor-sheet quality remains the final specialized layer before the isolated Studio layer.");

const base = read("../styles/nexus-v1.0.0.css");
const design = read("../styles/nexus-design-system.css");
const floating = read("../styles/nexus-floating-panels.css");
const library = read("../styles/nexus-library-final-overrides.css");
const actor = read("../styles/nexus-actor-sheet-quality.css");

assert.match(base, /\.nexus-alias-search[\s\S]*?\.nexus-alias-search-status/,
  "Alias search must retain a minimal fallback when the optional Design System is disabled.");
assert.match(floating, /html\.nexus-design-system \.nexus-panel-window \.nexus-interaction-add-flow[\s\S]*?cursor: pointer/,
  "The floating-panel layer owns the themed add-flow control.");
assert.doesNotMatch(design, /\.nexus-interaction-(?:flowbar|flow-tools|add-flow|empty-state)/,
  "Feature-specific behavior editor rules must not be duplicated in the global Design System.");
assert.doesNotMatch(design, /html\.nexus-design-system \.nexus-panel-window \.nexus-inspector-(?:tabs|section|field|empty)\b/,
  "Inspector-specific panel rules must not be duplicated in the global Design System.");
assert.doesNotMatch(design, /html\.nexus-design-system \.nexus-panel-window \.nexus-component-editor\b/,
  "The component editor wrapper must remain owned by the floating panel layer.");
assert.match(floating, /html\.nexus-design-system \.nexus-panel-window \.nexus-component-editor\s*\{/,
  "The floating panel layer must own the component editor wrapper.");
assert.match(floating, /nexus-inspector-tabs, \.nexus-data-mode/,
  "Inspector navigation must be owned by the floating editor layer.");
assert.match(library, /html\.nexus-design-system \.nexus-library-application/,
  "The Library final layer must remain explicitly scoped to the Library.");
assert.doesNotMatch(actor, /(^|[},\n])\s*(?:html|body|\.application|\.window-app)\b/m,
  "Actor-sheet quality rules must not become global Foundry overrides.");

console.log("NEXUS CSS layer ownership contract: OK");
